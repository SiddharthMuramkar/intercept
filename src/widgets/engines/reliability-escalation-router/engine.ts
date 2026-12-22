/**
 * reliability-escalation-router — pure deterministic Widget engine (ADR-0001).
 *
 * Implements CCAR-F Tasks 5.2 (explicit escalation vs miscalibrated sentiment/confidence proxies),
 * 5.3 (structured multi-agent error propagation & coverage gaps), 5.5 (segmented accuracy,
 * labeled threshold calibration, stratified sampling), and 5.6 (claim-source provenance,
 * temporal dates, conflict annotation, format-matched rendering).
 */

import {
  type BreakFixGoalSpec,
  estimateSnapshotTokens,
  type GoalEvaluationResult,
  MAX_TUTOR_SNAPSHOT_TOKENS,
  type TutorCommandResult,
  type TutorWidgetCommand,
  TutorWidgetCommandSchema,
  type WidgetEngine,
  type WidgetMode,
  type WidgetStateSnapshot,
  type WidgetValidTargets,
} from "@/widgets/contract";
import {
  type CaseRoutingOutcome,
  type EscalationCaseSpec,
  RELIABILITY_NODE_IDS,
  type ReliabilityControls,
  ReliabilityControlsSchema,
  type ReliabilityMetrics,
  type ReliabilityNodeId,
  type ReliabilityRecordedAction,
  type ReliabilityRouterAction,
  type ReliabilityRouterConfig,
  ReliabilityRouterConfigSchema,
  type ReliabilityRouterState,
  type SubagentWorkerSpec,
} from "./schema";

const MAX_RECENT_ACTIONS = 5;
const MIN_STRATIFIED_SAMPLING_PCT = 5;
const SEGMENT_ACCEPTABLE_ACCURACY = 90;

const NODE_LABELS: Readonly<Record<ReliabilityNodeId, string>> = {
  node_routing_gate: "Routing Policy Gate",
  node_human_handoff: "Human Handoff Packet",
  node_disambiguation: "Identifier Disambiguation",
  node_error_envelope: "Structured Error Envelope",
  node_coverage_report: "Coverage Gap Report",
  node_calibration_matrix: "Segment Calibration Matrix",
  node_audit_sampler: "Stratified Audit Sampler",
  node_provenance_ledger: "Claim-Source Ledger",
  node_runtime_notes: "Runtime Notes",
};

export function getReliabilityNodeLabel(nodeId: ReliabilityNodeId): string {
  return NODE_LABELS[nodeId];
}

export function getVariantItemCount(config: ReliabilityRouterConfig): number {
  switch (config.variant) {
    case "escalation":
      return config.escalationCases.length;
    case "error_propagation":
      return config.workers.length;
    case "calibration":
      return config.segments.length;
    case "provenance":
      return config.claims.length;
  }
}

export function getVariantStepLabel(config: ReliabilityRouterConfig, index: number): string {
  switch (config.variant) {
    case "escalation":
      return config.escalationCases[index]?.label ?? `Case ${index + 1}`;
    case "error_propagation":
      return config.workers[index]?.name ?? `Worker ${index + 1}`;
    case "calibration":
      return config.segments[index]?.label ?? `Segment ${index + 1}`;
    case "provenance":
      return config.claims[index]?.claimLabel ?? `Claim ${index + 1}`;
  }
}

function recordAction(
  prev: readonly ReliabilityRecordedAction[],
  type: string,
  atMs: number,
  target?: string,
): readonly ReliabilityRecordedAction[] {
  const entry: ReliabilityRecordedAction = {
    type,
    ...(target !== undefined ? { target } : {}),
    atMs: Math.max(0, Math.round(atMs)),
  };
  return [...prev, entry].slice(-MAX_RECENT_ACTIONS);
}

function clampStep(index: number, config: ReliabilityRouterConfig): number {
  const max = Math.max(0, getVariantItemCount(config) - 1);
  return Math.max(0, Math.min(max, Math.trunc(index)));
}

function buildPresetState(
  config: ReliabilityRouterConfig,
  presetId: string,
  simplerViewActive = false,
): ReliabilityRouterState {
  const preset = config.presets[presetId] ?? config.presets.reset;
  if (!preset) {
    throw new Error(`reliability-escalation-router missing preset "${presetId}"`);
  }
  return {
    stepIndex: clampStep(preset.stepIndex, config),
    controls: { ...preset.controls },
    activePreset: Object.hasOwn(config.presets, presetId) ? presetId : "reset",
    simplerViewActive,
    playing: false,
    focusTarget: null,
    recentActions: [],
  };
}

function truncate(text: string, maxLen: number): string {
  return text.length <= maxLen ? text : `${text.slice(0, maxLen - 1)}…`;
}

function routeEscalationCase(spec: EscalationCaseSpec, c: ReliabilityControls): CaseRoutingOutcome {
  let decision: string;
  let rationale: string;

  if (spec.caseKind === "explicit_human_request") {
    if (c.honorExplicitHumanImmediately) {
      decision = "escalate_immediately";
      rationale = "Honors explicit human request immediately without stalling investigation.";
    } else {
      decision = "investigate_before_escalating";
      rationale = "Delays an explicit human request by forcing bot triage first.";
    }
  } else if (spec.matchCount > 1) {
    if (c.multiMatchBehavior === "request_identifiers") {
      decision = "request_disambiguating_identifier";
      rationale = `Multiple matches (${spec.matchCount}) trigger an identifier prompt instead of guessing.`;
    } else {
      decision = "heuristic_guess_record";
      rationale = "Heuristically picks the most recent record — risks exposing the wrong account.";
    }
  } else if (c.routingMode === "sentiment_proxy") {
    if (spec.sentimentScore <= -0.5) {
      decision = "auto_escalate_sentiment";
      rationale = "Sentiment proxy auto-escalates a solvable frustrated case or misses calm gaps.";
    } else {
      decision = "acknowledge_and_resolve";
      rationale = "Calm tone hides a policy gap or stalled state under sentiment-only routing.";
    }
  } else if (c.routingMode === "raw_confidence_proxy") {
    if (spec.rawSelfConfidence < 0.65) {
      decision = "escalate_low_raw_conf";
      rationale = "Uses uncalibrated raw self-confidence instead of explicit policy criteria.";
    } else {
      decision = "acknowledge_and_resolve";
      rationale = "Overconfident score (≥0.65) silently approves a policy gap without escalation.";
    }
  } else if (spec.policyStatus === "policy_gap" || spec.policyStatus === "exception") {
    decision = "escalate_policy_gap";
    rationale =
      "Explicit criteria route undocumented policy gaps/exceptions fail-closed to a human.";
  } else if (spec.stalled) {
    decision = "escalate_stalled";
    rationale = "No meaningful progress detected — escalates fail-closed with context.";
  } else {
    decision = "acknowledge_and_resolve";
    rationale = "Frustration acknowledged while resolving a covered issue autonomously.";
  }

  return {
    index: spec.index,
    label: spec.label,
    decision,
    expected: spec.expectedDecision,
    correct: decision === spec.expectedDecision,
    rationale,
  };
}

function routeWorkerOutcome(
  worker: SubagentWorkerSpec,
  c: ReliabilityControls,
): { outcome: CaseRoutingOutcome; silentFailure: boolean; nuclearAbort: boolean } {
  let decision: string;
  let expected: string;
  let rationale: string;
  let silentFailure = false;
  let nuclearAbort = false;

  switch (worker.outcome) {
    case "success":
      expected = "merge_results";
      decision = "merge_results";
      rationale = "Healthy worker payload merged cleanly into synthesis.";
      break;
    case "valid_empty":
      expected = "record_valid_empty";
      if (c.distinguishEmptyFromFailure) {
        decision = "record_valid_empty";
        rationale = "Preserved as a successful 0-match query — distinct from an outage.";
      } else {
        decision = "conflate_with_error";
        rationale = "Treats a legitimate 0-match search identically to an access timeout.";
      }
      break;
    case "transient_timeout":
    case "transient_503_with_partials":
      expected = "retry_then_structured_partial";
      if (!c.gracefulPartialSynthesis) {
        decision = "abort_workflow";
        nuclearAbort = true;
        rationale = "Aborts the entire multi-agent workflow over a recoverable worker outage.";
      } else if (!c.structuredErrorEnvelope) {
        decision = "silent_empty_success";
        silentFailure = true;
        rationale = "Masks the failure behind an empty success or generic string.";
      } else if (c.localTransientRetry) {
        decision = expected;
        rationale =
          "Retries locally first; propagates failure_type, attempted_query, partial_results, and alternatives if unresolved.";
      } else {
        decision = "escalate_without_retry";
        rationale = "Skips local transient retry and pushes raw timeout to the coordinator.";
      }
      break;
    case "unrecoverable_outage":
    case "permission_denied":
      expected = "annotate_coverage_gap";
      if (!c.gracefulPartialSynthesis) {
        decision = "abort_workflow";
        nuclearAbort = true;
        rationale = "Nuclear abort discards valid findings from healthy sibling workers.";
      } else if (!c.structuredErrorEnvelope) {
        decision = "silent_empty_success";
        silentFailure = true;
        rationale = "Silently drops the missing source so synthesis appears complete.";
      } else if (!c.emitCoverageAnnotations) {
        decision = "partial_without_gap_note";
        rationale = "Includes partial data but omits explicit coverage-gap annotations.";
      } else {
        decision = "annotate_coverage_gap";
        rationale =
          "Marks well-supported vs source-unavailable gaps explicitly in final synthesis.";
      }
      break;
  }

  return {
    outcome: {
      index: worker.index,
      label: worker.name,
      decision,
      expected,
      correct: decision === expected,
      rationale,
    },
    silentFailure,
    nuclearAbort,
  };
}

export function computeReliabilityMetrics(
  state: ReliabilityRouterState,
  config: ReliabilityRouterConfig,
): ReliabilityMetrics {
  const c = state.controls;
  const brokenInvariants: {
    code: string;
    targetId?: ReliabilityNodeId;
    message: string;
  }[] = [];
  const caseOutcomes: CaseRoutingOutcome[] = [];
  let silentFailures = 0;
  let nuclearAborts = 0;
  let uncalibratedAutoApprovals = 0;
  let aggregateAccuracyPct = 100;
  let worstSegmentAccuracyPct = 100;

  if (config.variant === "escalation") {
    for (const spec of config.escalationCases) {
      caseOutcomes.push(routeEscalationCase(spec, c));
    }
    if (c.routingMode !== "explicit_criteria") {
      brokenInvariants.push({
        code: "PROXY_ROUTING",
        targetId: "node_routing_gate",
        message: `Using ${c.routingMode.replace(/_/g, " ")} instead of explicit escalation criteria.`,
      });
    }
    if (!c.honorExplicitHumanImmediately) {
      brokenInvariants.push({
        code: "DELAYED_HUMAN_ESCALATION",
        targetId: "node_human_handoff",
        message: "Explicit human requests are stalled by mandatory bot triage.",
      });
    }
    if (c.multiMatchBehavior !== "request_identifiers") {
      brokenInvariants.push({
        code: "HEURISTIC_MULTI_MATCH",
        targetId: "node_disambiguation",
        message: "Duplicate record matches are guessed heuristically instead of disambiguated.",
      });
    }
    if (!c.includeStructuredHandoff) {
      brokenInvariants.push({
        code: "MISSING_HANDOFF_PACKET",
        targetId: "node_human_handoff",
        message: "Escalations omit structured context for the human reviewer.",
      });
    }
  } else if (config.variant === "error_propagation") {
    for (const worker of config.workers) {
      const r = routeWorkerOutcome(worker, c);
      caseOutcomes.push(r.outcome);
      if (r.silentFailure) silentFailures += 1;
      if (r.nuclearAbort) nuclearAborts += 1;
    }
    if (!c.localTransientRetry) {
      brokenInvariants.push({
        code: "NO_LOCAL_RETRY",
        targetId: "node_error_envelope",
        message: "Transient subagent errors bypass local retry recovery.",
      });
    }
    if (!c.structuredErrorEnvelope) {
      brokenInvariants.push({
        code: "OPAQUE_ERROR_STATUS",
        targetId: "node_error_envelope",
        message: "Errors collapse into empty success or generic unavailable strings.",
      });
    }
    if (!c.distinguishEmptyFromFailure) {
      brokenInvariants.push({
        code: "EMPTY_VS_FAILURE_CONFLATION",
        targetId: "node_error_envelope",
        message: "Valid 0-match queries are conflated with access failures.",
      });
    }
    if (!c.gracefulPartialSynthesis) {
      brokenInvariants.push({
        code: "NUCLEAR_WORKFLOW_ABORT",
        targetId: "node_coverage_report",
        message: "One worker outage aborts the entire multi-agent synthesis.",
      });
    }
    if (!c.emitCoverageAnnotations) {
      brokenInvariants.push({
        code: "MISSING_COVERAGE_GAPS",
        targetId: "node_coverage_report",
        message: "Final report omits coverage-gap annotations for unavailable sources.",
      });
    }
  } else if (config.variant === "calibration") {
    const totalVol = Math.max(
      1,
      config.segments.reduce((s, seg) => s + seg.volumePct, 0),
    );
    aggregateAccuracyPct = Math.round(
      config.segments.reduce((s, seg) => s + seg.actualAccuracyPct * seg.volumePct, 0) / totalVol,
    );
    worstSegmentAccuracyPct = Math.min(...config.segments.map((s) => s.actualAccuracyPct));

    for (const seg of config.segments) {
      const risky = seg.actualAccuracyPct < SEGMENT_ACCEPTABLE_ACCURACY || seg.hasSourceConflict;
      const routedToHuman =
        risky &&
        ((c.segmentLevelValidation && c.labeledSetCalibration && seg.actualAccuracyPct < 90) ||
          (c.routeConflictsToHuman && seg.hasSourceConflict));
      const expected = risky ? "route_human_review" : "auto_approve_with_audit";
      const decision = routedToHuman ? "route_human_review" : "auto_approve_uncalibrated";
      const isOk = risky ? routedToHuman : c.segmentLevelValidation;
      if (risky && !routedToHuman) {
        uncalibratedAutoApprovals += 1;
      }
      caseOutcomes.push({
        index: seg.index,
        label: seg.label,
        decision: risky
          ? decision
          : c.stratifiedSamplingPct >= MIN_STRATIFIED_SAMPLING_PCT
            ? "auto_approve_with_audit"
            : "auto_approve_no_audit",
        expected,
        correct: risky
          ? isOk
          : c.segmentLevelValidation && c.stratifiedSamplingPct >= MIN_STRATIFIED_SAMPLING_PCT,
        rationale: risky
          ? routedToHuman
            ? `Segment (${seg.actualAccuracyPct}% acc${seg.hasSourceConflict ? ", conflicting" : ""}) routed fail-closed to human review.`
            : `Aggregate ${aggregateAccuracyPct}% masked ${seg.actualAccuracyPct}% failure — auto-approved unsafely.`
          : c.stratifiedSamplingPct >= MIN_STRATIFIED_SAMPLING_PCT
            ? `High-accuracy segment sampled at ${c.stratifiedSamplingPct}% to detect silent drift.`
            : "Automated segment lacks stratified random audit sampling.",
      });
    }

    if (!c.segmentLevelValidation) {
      brokenInvariants.push({
        code: "AGGREGATE_MASKING",
        targetId: "node_calibration_matrix",
        message: `Aggregate ${aggregateAccuracyPct}% masks a ${worstSegmentAccuracyPct}% rare segment.`,
      });
    }
    if (!c.labeledSetCalibration) {
      brokenInvariants.push({
        code: "UNCALIBRATED_THRESHOLDS",
        targetId: "node_calibration_matrix",
        message: "Confidence thresholds lack labeled validation-set calibration.",
      });
    }
    if (!c.routeConflictsToHuman) {
      brokenInvariants.push({
        code: "CONFLICTS_AUTO_APPROVED",
        targetId: "node_human_handoff",
        message: "Contradictory source extractions bypass human review.",
      });
    }
    if (c.stratifiedSamplingPct < MIN_STRATIFIED_SAMPLING_PCT) {
      brokenInvariants.push({
        code: "NO_STRATIFIED_AUDIT",
        targetId: "node_audit_sampler",
        message: `Audit sampling is ${c.stratifiedSamplingPct}% (below ${MIN_STRATIFIED_SAMPLING_PCT}% drift-detection floor).`,
      });
    }
  } else {
    for (const claim of config.claims) {
      const mappingOk = c.preserveClaimSourceMap;
      const conflictOk =
        claim.conflictKind !== "genuine_conflict" ||
        c.conflictAnnotationMode === "established_vs_contested";
      const dateOk = claim.conflictKind !== "temporal_shift" || c.requireTemporalDates;
      const formatOk = c.formatMatchedRendering;
      const ok = mappingOk && conflictOk && dateOk && formatOk;
      caseOutcomes.push({
        index: claim.index,
        label: claim.claimLabel,
        decision: ok ? `verified_${claim.expectedFormat}` : "provenance_loss",
        expected: `verified_${claim.expectedFormat}`,
        correct: ok,
        rationale: ok
          ? `Preserves claim-source map, dates, conflict tags, and ${claim.expectedFormat} format.`
          : [
              !mappingOk ? "dropped source mapping" : "",
              !conflictOk ? "picked one conflicting figure arbitrarily" : "",
              !dateOk ? "omitted publication date" : "",
              !formatOk
                ? `flattened ${claim.dataType} data instead of ${claim.expectedFormat}`
                : "",
            ]
              .filter(Boolean)
              .join("; "),
      });
    }

    if (!c.preserveClaimSourceMap) {
      brokenInvariants.push({
        code: "DROPPED_PROVENANCE_MAP",
        targetId: "node_provenance_ledger",
        message: "Claim-to-source URLs and excerpts are stripped during synthesis.",
      });
    }
    if (c.conflictAnnotationMode !== "established_vs_contested") {
      brokenInvariants.push({
        code: "ARBITRARY_CONFLICT_PICK",
        targetId: "node_provenance_ledger",
        message: "Conflicting credible figures collapse to one silently chosen value.",
      });
    }
    if (!c.requireTemporalDates) {
      brokenInvariants.push({
        code: "MISSING_TEMPORAL_DATES",
        targetId: "node_provenance_ledger",
        message: "Missing collection dates turn temporal shifts into false contradictions.",
      });
    }
    if (!c.formatMatchedRendering) {
      brokenInvariants.push({
        code: "UNIFORM_FORMAT_FLATTENING",
        targetId: "node_coverage_report",
        message: "Tables, prose, and lists are flattened into a single uniform format.",
      });
    }
  }

  const itemCount = caseOutcomes.length;
  const correctDecisions = caseOutcomes.filter((o) => o.correct).length;
  const routingAccuracyPct =
    itemCount === 0 ? 100 : Math.round((correctDecisions / itemCount) * 100);
  const failClosed =
    config.variant === "escalation"
      ? c.routingMode === "explicit_criteria" &&
        c.honorExplicitHumanImmediately &&
        c.multiMatchBehavior === "request_identifiers"
      : config.variant === "calibration"
        ? c.segmentLevelValidation && c.labeledSetCalibration && c.routeConflictsToHuman
        : c.structuredErrorEnvelope && c.gracefulPartialSynthesis;

  const status: "healthy" | "degraded" | "critical" =
    brokenInvariants.length === 0
      ? "healthy"
      : brokenInvariants.length >= 2 ||
          silentFailures > 0 ||
          nuclearAborts > 0 ||
          uncalibratedAutoApprovals > 0
        ? "critical"
        : "degraded";

  const headline =
    status === "healthy"
      ? `${correctDecisions}/${itemCount} verified · fail-closed policy active`
      : `${brokenInvariants.length} reliability risks · ${correctDecisions}/${itemCount} handled accurately`;

  const detail =
    status === "healthy"
      ? config.variant === "escalation"
        ? "Explicit triggers route human requests, policy gaps, stalled loops, and duplicate matches cleanly."
        : config.variant === "error_propagation"
          ? "Transient errors retry locally, unrecoverable failures preserve structured context and coverage gaps."
          : config.variant === "calibration"
            ? `Segment-level thresholds calibrated; ${c.stratifiedSamplingPct}% stratified audit active.`
            : "Claim-source mappings, dates, contested sections, and format-matched rendering stay intact."
      : (brokenInvariants[0]?.message ?? "Review routing and reliability safeguards.");

  return {
    itemCount,
    correctDecisions,
    routingAccuracyPct,
    aggregateAccuracyPct,
    worstSegmentAccuracyPct,
    failClosed,
    coverageAnnotated: c.emitCoverageAnnotations,
    provenancePreserved: c.preserveClaimSourceMap && c.requireTemporalDates,
    silentFailures,
    nuclearAborts,
    uncalibratedAutoApprovals,
    caseOutcomes,
    brokenInvariants,
    status,
    headline,
    detail,
  };
}

function validatePatchValue(
  key: string,
  value: string | number | boolean | null,
): { ok: true; next: Partial<ReliabilityControls> } | { ok: false; reason: string } {
  if (!Object.hasOwn(ReliabilityControlsSchema.shape, key)) {
    return { ok: false, reason: `Unknown reliability control "${key}"` };
  }
  const fieldSchema =
    ReliabilityControlsSchema.shape[key as keyof typeof ReliabilityControlsSchema.shape];
  const parsed = fieldSchema.safeParse(value);
  if (!parsed.success) {
    return {
      ok: false,
      reason: `Invalid value for "${key}": ${parsed.error.issues[0]?.message ?? "type mismatch"}`,
    };
  }
  return { ok: true, next: { [key]: parsed.data } as Partial<ReliabilityControls> };
}

function buildDiffFromReset(
  state: ReliabilityRouterState,
  config: ReliabilityRouterConfig,
): { field: string; from: string; to: string }[] {
  const base = config.presets.reset?.controls;
  if (!base) {
    return [];
  }
  const diffs: { field: string; from: string; to: string }[] = [];
  for (const key of Object.keys(base) as (keyof ReliabilityControls)[]) {
    if (base[key] !== state.controls[key]) {
      diffs.push({
        field: key,
        from: String(base[key]),
        to: String(state.controls[key]),
      });
    }
  }
  return diffs.slice(0, 4);
}

export const engine: WidgetEngine<
  ReliabilityRouterConfig,
  ReliabilityRouterState,
  ReliabilityRouterAction
> = {
  kind: "reliability-escalation-router",
  configSchema: ReliabilityRouterConfigSchema,
  commandSchema: TutorWidgetCommandSchema,

  init(config, presetId = "reset") {
    return buildPresetState(config, presetId);
  },

  reduce(state, action, config) {
    const atMs = action.atMs ?? 0;
    const lastIndex = Math.max(0, getVariantItemCount(config) - 1);
    switch (action.type) {
      case "next": {
        const nextIdx = Math.min(lastIndex, state.stepIndex + 1);
        return {
          ...state,
          stepIndex: nextIdx,
          playing: false,
          recentActions: recordAction(state.recentActions, "next", atMs, String(nextIdx)),
        };
      }
      case "prev": {
        const prevIdx = Math.max(0, state.stepIndex - 1);
        return {
          ...state,
          stepIndex: prevIdx,
          playing: false,
          recentActions: recordAction(state.recentActions, "prev", atMs, String(prevIdx)),
        };
      }
      case "play":
        return state.stepIndex >= lastIndex ? state : { ...state, playing: true };
      case "pause":
        return state.playing ? { ...state, playing: false } : state;
      case "tick": {
        if (!state.playing) return state;
        const nextIdx = state.stepIndex + 1;
        return nextIdx >= lastIndex
          ? { ...state, stepIndex: lastIndex, playing: false }
          : { ...state, stepIndex: nextIdx };
      }
      case "reset":
        return buildPresetState(config, "reset", state.simplerViewActive);
      case "loadPreset": {
        if (!Object.hasOwn(config.presets, action.presetId)) {
          return state;
        }
        const next = buildPresetState(config, action.presetId, state.simplerViewActive);
        return {
          ...next,
          recentActions: recordAction(state.recentActions, "loadPreset", atMs, action.presetId),
        };
      }
      case "setStep": {
        const clamped = clampStep(action.stepIndex, config);
        return {
          ...state,
          stepIndex: clamped,
          playing: false,
          recentActions: recordAction(state.recentActions, "setStep", atMs, String(clamped)),
        };
      }
      case "setControl": {
        const validated = validatePatchValue(action.field, action.value);
        if (!validated.ok) return state;
        return {
          ...state,
          controls: { ...state.controls, ...validated.next },
          activePreset: null,
          recentActions: recordAction(
            state.recentActions,
            `control:${action.field}`,
            atMs,
            String(action.value),
          ),
        };
      }
      case "highlight": {
        if (!RELIABILITY_NODE_IDS.includes(action.nodeId as ReliabilityNodeId)) {
          return state;
        }
        return {
          ...state,
          focusTarget: { kind: "node", id: action.nodeId },
          recentActions: recordAction(state.recentActions, "highlight", atMs, action.nodeId),
        };
      }
      case "focusLines": {
        const file = config.files.find((f) => f.fileId === action.fileId);
        if (
          !file ||
          action.startLine < 1 ||
          action.endLine < action.startLine ||
          action.endLine > file.lines.length
        ) {
          return state;
        }
        const targetId = `${action.fileId}:${action.startLine}-${action.endLine}`;
        return {
          ...state,
          focusTarget: { kind: "lines", id: targetId },
          recentActions: recordAction(state.recentActions, "focusLines", atMs, targetId),
        };
      }
      case "clearFocus":
        return state.focusTarget ? { ...state, focusTarget: null } : state;
      case "setSimplerView":
        return state.simplerViewActive === action.active
          ? state
          : { ...state, simplerViewActive: action.active };
    }
  },

  applyTutorCommand(state, command, config): TutorCommandResult<ReliabilityRouterState> {
    const parsed = TutorWidgetCommandSchema.safeParse(command);
    if (!parsed.success) {
      return {
        nextState: state,
        label: "Rejected Tutor command",
        applied: false,
        reason: parsed.error.issues[0]?.message ?? "Invalid command",
      };
    }
    const cmd: TutorWidgetCommand = parsed.data;
    switch (cmd.type) {
      case "loadPreset": {
        if (!Object.hasOwn(config.presets, cmd.presetId)) {
          return {
            nextState: state,
            label: "Unknown preset",
            applied: false,
            reason: `Preset "${cmd.presetId}" does not exist`,
          };
        }
        const presetLabel = config.presets[cmd.presetId]?.label ?? cmd.presetId;
        return {
          nextState: buildPresetState(config, cmd.presetId, state.simplerViewActive),
          label: `Loaded preset: ${presetLabel}`,
          applied: true,
        };
      }
      case "setStep": {
        const count = getVariantItemCount(config);
        if (cmd.stepIndex < 0 || cmd.stepIndex >= count) {
          return {
            nextState: state,
            label: "Step out of range",
            applied: false,
            reason: `stepIndex ${cmd.stepIndex} outside 0..${count - 1}`,
          };
        }
        return {
          nextState: { ...state, stepIndex: cmd.stepIndex, playing: false },
          label: `Jumped to item ${cmd.stepIndex + 1}`,
          applied: true,
        };
      }
      case "highlightNode": {
        if (!RELIABILITY_NODE_IDS.includes(cmd.nodeId as ReliabilityNodeId)) {
          return {
            nextState: state,
            label: "Unknown node",
            applied: false,
            reason: `Node "${cmd.nodeId}" does not exist in reliability-escalation-router`,
          };
        }
        return {
          nextState: { ...state, focusTarget: { kind: "node", id: cmd.nodeId } },
          label: `Highlighted ${getReliabilityNodeLabel(cmd.nodeId as ReliabilityNodeId)}`,
          applied: true,
        };
      }
      case "focusLineRange": {
        const file = config.files.find((f) => f.fileId === cmd.fileId);
        if (!file) {
          return {
            nextState: state,
            label: "Unknown file",
            applied: false,
            reason: `File "${cmd.fileId}" does not exist`,
          };
        }
        if (cmd.endLine > file.lines.length) {
          return {
            nextState: state,
            label: "Line range out of bounds",
            applied: false,
            reason: `Line ${cmd.endLine} exceeds ${file.filename} length (${file.lines.length})`,
          };
        }
        return {
          nextState: {
            ...state,
            focusTarget: { kind: "lines", id: `${cmd.fileId}:${cmd.startLine}-${cmd.endLine}` },
          },
          label: `Focused ${file.filename} L${cmd.startLine}-${cmd.endLine}`,
          applied: true,
        };
      }
      case "showSimplerView":
        return {
          nextState: { ...state, simplerViewActive: cmd.active },
          label: cmd.active ? "Switched to Simpler View" : "Returned to full view",
          applied: true,
        };
      case "applyConfigPatch": {
        const staged: Partial<ReliabilityControls> = {};
        for (const [key, value] of Object.entries(cmd.patch)) {
          const validated = validatePatchValue(key, value);
          if (!validated.ok) {
            return {
              nextState: state,
              label: "Rejected config patch",
              applied: false,
              reason: validated.reason,
            };
          }
          Object.assign(staged, validated.next);
        }
        return {
          nextState: {
            ...state,
            controls: { ...state.controls, ...staged },
            activePreset: null,
          },
          label: `Updated ${Object.keys(staged).join(", ")}`,
          applied: true,
        };
      }
    }
  },

  serializeForTutor(state, config, mode: WidgetMode): WidgetStateSnapshot {
    const metrics = computeReliabilityMetrics(state, config);
    const totalSteps = Math.max(1, getVariantItemCount(config));
    const snapshot: WidgetStateSnapshot = {
      widgetId: config.widgetId,
      engineKind: "reliability-escalation-router",
      mode,
      stepIndex: state.stepIndex,
      totalSteps,
      activePreset: state.activePreset,
      simplerViewActive: state.simplerViewActive,
      summary: truncate(
        `${config.variant}: ${metrics.correctDecisions}/${metrics.itemCount} ok (${metrics.routingAccuracyPct}%), failClosed=${String(metrics.failClosed)}`,
        220,
      ),
      metrics: {
        variant: config.variant,
        accuracyPct: metrics.routingAccuracyPct,
        failClosed: metrics.failClosed,
        silentFails: metrics.silentFailures,
        aborts: metrics.nuclearAborts,
        auditPct: state.controls.stratifiedSamplingPct,
      },
      brokenInvariants: metrics.brokenInvariants.slice(0, 3).map((inv) => ({
        code: inv.code,
        ...(inv.targetId ? { targetId: inv.targetId } : {}),
        message: truncate(inv.message, 80),
      })),
      diffFromInitial: buildDiffFromReset(state, config),
      ...(state.focusTarget
        ? {
            focusTarget: {
              kind: state.focusTarget.kind,
              id: truncate(state.focusTarget.id, 60),
            },
          }
        : {}),
      recentActions: state.recentActions.slice(-2).map((act) => ({
        type: act.type,
        ...(act.target ? { target: truncate(act.target, 32) } : {}),
        atMs: act.atMs,
      })),
      tutorPolicy: mode === "lesson" ? "full-coaching" : "disabled",
    };

    if (estimateSnapshotTokens(snapshot) > MAX_TUTOR_SNAPSHOT_TOKENS) {
      return {
        ...snapshot,
        brokenInvariants: snapshot.brokenInvariants.slice(0, 1),
        diffFromInitial: snapshot.diffFromInitial.slice(0, 2),
        recentActions: [],
      };
    }
    return snapshot;
  },

  evaluateGoal(state, goalSpec: BreakFixGoalSpec, config): GoalEvaluationResult {
    const metrics = computeReliabilityMetrics(state, config);
    const diagnostics: string[] = [];

    for (const check of goalSpec.checks) {
      if (check.field && Object.hasOwn(state.controls, check.field)) {
        const key = check.field as keyof ReliabilityControls;
        const actual = state.controls[key];
        if (typeof check.expected === "number" && typeof actual === "number") {
          // For sampling floors (e.g. stratifiedSamplingPct >= 5), actual >= expected passes.
          if (actual < check.expected) {
            diagnostics.push(`${check.code}: ${key} is ${actual} (must be >= ${check.expected})`);
          }
        } else if (check.expected !== undefined && actual !== check.expected) {
          diagnostics.push(
            `${check.code}: ${key} is ${String(actual)} (expected ${String(check.expected)})`,
          );
        }
      } else if (
        check.code === "ALL_CASES_ACCURATE" &&
        metrics.correctDecisions < metrics.itemCount
      ) {
        diagnostics.push(
          `${check.code}: ${metrics.correctDecisions}/${metrics.itemCount} cases routed accurately`,
        );
      }
    }

    const total = Math.max(1, goalSpec.checks.length);
    const failing = Math.min(total, diagnostics.length);
    return {
      passed: diagnostics.length === 0,
      score: Math.round(((total - failing) / total) * 100) / 100,
      diagnostics,
    };
  },

  describeForA11y(state, config) {
    const metrics = computeReliabilityMetrics(state, config);
    const total = getVariantItemCount(config);
    const label = getVariantStepLabel(config, state.stepIndex);
    return `${config.title}. Item ${state.stepIndex + 1} of ${total}: ${label}. ${metrics.correctDecisions} of ${metrics.itemCount} cases handled accurately (${metrics.routingAccuracyPct}%). Fail-closed status is ${metrics.failClosed ? "enabled" : "disabled"}. Overall status is ${metrics.status}.`;
  },

  listValidTargets(config): WidgetValidTargets {
    return {
      nodeIds: [...RELIABILITY_NODE_IDS],
      fileIds: config.files.map((f) => f.fileId),
      presetIds: Object.keys(config.presets),
      maxStepIndex: Math.max(0, getVariantItemCount(config) - 1),
    };
  },
};
