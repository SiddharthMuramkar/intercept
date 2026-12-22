/**
 * Intercept — Deterministic Widget Engine Contract (ADR-0001)
 *
 * Shared isomorphic contract implemented by all 12 Widget engines (#20, #29-#33)
 * and verified deterministically inside `curriculum:verify`.
 *
 * Mirrors: `src/widgets/contract.ts`
 * Zero `eval()`, zero iframes, zero CopilotKit/AG-UI runtime, framework-free.
 */

import { z } from "zod";
import { WIDGET_ENGINE_IDS, type WidgetEngineId } from "@/curriculum/registries";

export const WidgetEngineIdSchema = z.enum(WIDGET_ENGINE_IDS);

export const WidgetModeSchema = z.enum(["lesson", "review"]);
export type WidgetMode = z.infer<typeof WidgetModeSchema>;

export const MANDATORY_WIDGET_PRESETS = ["reset", "broken", "reference_fix"] as const;
export type MandatoryWidgetPresetId = (typeof MANDATORY_WIDGET_PRESETS)[number];

export const MAX_TUTOR_SNAPSHOT_TOKENS = 400 as const;

/**
 * Deterministic token estimator used by CI and runtime guards to keep
 * `WidgetStateSnapshot` strictly <= 400 tokens (conservative ~3.5 chars/token upper bound).
 */
export function estimateSnapshotTokens(snapshot: WidgetStateSnapshot): number {
  const serialized = JSON.stringify(snapshot);
  return Math.ceil(serialized.length / 3.5);
}

// ============================================================================
// 1. ALLOWLISTED TUTOR -> WIDGET COMMANDS (6 Locked Commands, ADR-0001)
// ============================================================================

export const HighlightNodeCommandSchema = z
  .object({
    type: z.literal("highlightNode"),
    nodeId: z.string().min(1),
    reason: z.string().max(160).optional(),
  })
  .strict();

export const FocusLineRangeCommandSchema = z
  .object({
    type: z.literal("focusLineRange"),
    fileId: z.string().min(1),
    startLine: z.number().int().min(1),
    endLine: z.number().int().min(1),
    reason: z.string().max(160).optional(),
  })
  .strict();

export const LoadPresetCommandSchema = z
  .object({
    type: z.literal("loadPreset"),
    presetId: z.string().min(1),
    reason: z.string().max(160).optional(),
  })
  .strict();

export const SetStepCommandSchema = z
  .object({
    type: z.literal("setStep"),
    stepIndex: z.number().int().min(0),
    reason: z.string().max(160).optional(),
  })
  .strict();

export const ShowSimplerViewCommandSchema = z
  .object({
    type: z.literal("showSimplerView"),
    active: z.boolean(),
    reason: z.string().max(160).optional(),
  })
  .strict();

export const ApplyConfigPatchCommandSchema = z
  .object({
    type: z.literal("applyConfigPatch"),
    patch: z
      .record(z.string().min(1), z.union([z.string(), z.number(), z.boolean(), z.null()]))
      .refine((obj) => Object.keys(obj).length > 0, {
        message: "applyConfigPatch.patch must contain at least one key",
      }),
    reason: z.string().max(160).optional(),
  })
  .strict();

export const TutorWidgetCommandSchema = z
  .discriminatedUnion("type", [
    HighlightNodeCommandSchema,
    FocusLineRangeCommandSchema,
    LoadPresetCommandSchema,
    SetStepCommandSchema,
    ShowSimplerViewCommandSchema,
    ApplyConfigPatchCommandSchema,
  ])
  .superRefine((cmd, ctx) => {
    if (cmd.type === "focusLineRange" && cmd.endLine < cmd.startLine) {
      ctx.addIssue({
        code: "custom",
        path: ["endLine"],
        message: `endLine (${cmd.endLine}) must be >= startLine (${cmd.startLine})`,
      });
    }
  });

export type TutorWidgetCommand = z.infer<typeof TutorWidgetCommandSchema>;

// ============================================================================
// 2. INLINE LESSON <WidgetRef> CROSS-LINK TARGETS
// ============================================================================

export const WidgetRefTargetSchema = z
  .discriminatedUnion("kind", [
    z
      .object({
        kind: z.literal("node"),
        id: z.string().min(1),
        label: z.string().min(1).optional(),
      })
      .strict(),
    z
      .object({
        kind: z.literal("lines"),
        fileId: z.string().min(1),
        startLine: z.number().int().min(1),
        endLine: z.number().int().min(1),
        label: z.string().min(1).optional(),
      })
      .strict(),
    z
      .object({
        kind: z.literal("step"),
        stepIndex: z.number().int().min(0),
        label: z.string().min(1).optional(),
      })
      .strict(),
    z
      .object({
        kind: z.literal("preset"),
        presetId: z.string().min(1),
        label: z.string().min(1).optional(),
      })
      .strict(),
  ])
  .superRefine((target, ctx) => {
    if (target.kind === "lines" && target.endLine < target.startLine) {
      ctx.addIssue({
        code: "custom",
        path: ["endLine"],
        message: "WidgetRef lines endLine must be >= startLine",
      });
    }
  });

export type WidgetRefTarget = z.infer<typeof WidgetRefTargetSchema>;

// ============================================================================
// 3. BREAK/FIX GOAL SPEC & EVALUATION RESULT
// ============================================================================

export const BreakFixCheckSchema = z
  .object({
    code: z.string().min(1),
    description: z.string().min(5),
    field: z.string().min(1).optional(),
    expected: z.union([z.string(), z.number(), z.boolean()]).optional(),
  })
  .strict();

export const BreakFixGoalSpecSchema = z
  .object({
    id: z.string().min(3),
    title: z.string().min(4),
    prompt: z.string().min(10),
    successCriteriaSummary: z.string().min(10),
    checks: z.array(BreakFixCheckSchema).min(1),
    params: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export type BreakFixGoalSpec = z.infer<typeof BreakFixGoalSpecSchema>;

export interface GoalEvaluationResult {
  readonly passed: boolean;
  readonly score: number; // 0..1
  readonly diagnostics: readonly string[];
}

// ============================================================================
// 4. BOUNDED WIDGET STATE SNAPSHOT (<= 400 TOKENS FOR USER-TURN SUFFIX)
// ============================================================================

export const WidgetStateSnapshotSchema = z
  .object({
    widgetId: z.string().min(1),
    engineKind: WidgetEngineIdSchema,
    mode: WidgetModeSchema,
    stepIndex: z.number().int().min(0),
    totalSteps: z.number().int().min(1),
    activePreset: z.string().nullable(),
    simplerViewActive: z.boolean(),
    summary: z.string().min(1).max(320),
    metrics: z.record(z.string(), z.union([z.number(), z.string(), z.boolean()])),
    brokenInvariants: z.array(
      z
        .object({
          code: z.string().min(1),
          targetId: z.string().optional(),
          message: z.string().min(1).max(160),
        })
        .strict(),
    ),
    diffFromInitial: z.array(
      z
        .object({
          field: z.string().min(1),
          from: z.string(),
          to: z.string(),
        })
        .strict(),
    ),
    focusTarget: z
      .object({
        kind: z.enum(["node", "edge", "lines", "step"]),
        id: z.string().min(1),
        snippet: z.string().max(120).optional(),
      })
      .strict()
      .optional(),
    recentActions: z
      .array(
        z
          .object({
            type: z.string().min(1),
            target: z.string().optional(),
            atMs: z.number().int().min(0),
          })
          .strict(),
      )
      .max(5),
    tutorPolicy: z.enum(["full-coaching", "disabled"]),
  })
  .strict();

export type WidgetStateSnapshot = z.infer<typeof WidgetStateSnapshotSchema>;

// ============================================================================
// 5. PURE ISOMORPHIC WIDGET ENGINE INTERFACE & UNDO STACK TYPES
// ============================================================================

export interface TutorCommandResult<TState> {
  readonly nextState: TState;
  readonly label: string;
  readonly applied: boolean;
  readonly reason?: string;
}

export interface WidgetUndoEntry<TState> {
  readonly previousState: TState;
  readonly command: TutorWidgetCommand;
  readonly label: string;
  readonly appliedAtMs: number;
}

export interface WidgetValidTargets {
  readonly nodeIds: readonly string[];
  readonly fileIds: readonly string[];
  readonly presetIds: readonly string[];
  readonly maxStepIndex: number;
}

export interface WidgetEngine<
  TConfig = unknown,
  TState = unknown,
  TAction extends { readonly type: string } = { readonly type: string },
> {
  readonly kind: WidgetEngineId;
  readonly configSchema: z.ZodType<TConfig>;
  readonly commandSchema: z.ZodType<TutorWidgetCommand>;

  init(config: TConfig, presetId?: string): TState;
  reduce(state: TState, action: TAction, config: TConfig): TState;
  applyTutorCommand(
    state: TState,
    command: TutorWidgetCommand,
    config: TConfig,
  ): TutorCommandResult<TState>;
  serializeForTutor(state: TState, config: TConfig, mode: WidgetMode): WidgetStateSnapshot;
  evaluateGoal(state: TState, goalSpec: BreakFixGoalSpec, config: TConfig): GoalEvaluationResult;
  describeForA11y(state: TState, config: TConfig): string;
  listValidTargets(config: TConfig): WidgetValidTargets;
}

// ============================================================================
// 6. DETERMINISTIC CI DRY-RUN CONTRACT HARNESS
// ============================================================================

export interface WidgetDryRunResult {
  readonly passed: boolean;
  readonly errors: readonly string[];
  readonly snapshotTokens: {
    readonly reset: number;
    readonly broken: number;
    readonly referenceFix: number;
  };
}

/**
 * Validates any WidgetEngine implementation against a declarative `engineConfig`
 * and `BreakFixGoalSpec`:
 * 1. Config parses under `engine.configSchema`
 * 2. Mandatory presets (`reset`, `broken`, `reference_fix`) exist
 * 3. `Reset -> Load Broken State` fails `evaluateGoal`
 * 4. `Load Reference Fix` passes `evaluateGoal`
 * 5. `serializeForTutor` stays <= 400 tokens across all 3 mandatory presets & conforms to schema
 * 6. Unknown target command is rejected cleanly (`applied === false`) without mutating state
 * 7. `describeForA11y` returns a non-empty summary
 * 8. `init` + `applyTutorCommand` are pure/deterministic
 */
export function runWidgetContractDryRun<TConfig, TState>(
  engine: WidgetEngine<TConfig, TState>,
  rawEngineConfig: unknown,
  goalSpec: BreakFixGoalSpec,
): WidgetDryRunResult {
  const errors: string[] = [];

  const parsedConfig = engine.configSchema.safeParse(rawEngineConfig);
  if (!parsedConfig.success) {
    return {
      passed: false,
      errors: [
        `[${engine.kind}] engineConfig failed schema validation: ${parsedConfig.error.message}`,
      ],
      snapshotTokens: { reset: 0, broken: 0, referenceFix: 0 },
    };
  }
  const config = parsedConfig.data;
  const targets = engine.listValidTargets(config);

  for (const requiredPreset of MANDATORY_WIDGET_PRESETS) {
    if (!targets.presetIds.includes(requiredPreset)) {
      errors.push(
        `[${engine.kind}] Missing mandatory preset "${requiredPreset}" in listValidTargets().presetIds`,
      );
    }
  }

  const resetState = engine.init(config, "reset");
  const resetStateCheck = engine.init(config, "reset");
  if (JSON.stringify(resetState) !== JSON.stringify(resetStateCheck)) {
    errors.push(`[${engine.kind}] init(config, "reset") is non-deterministic`);
  }

  const brokenResult = engine.applyTutorCommand(
    resetState,
    { type: "loadPreset", presetId: "broken" },
    config,
  );
  if (!brokenResult.applied) {
    errors.push(
      `[${engine.kind}] loadPreset("broken") failed: ${brokenResult.reason ?? "unknown"}`,
    );
  }
  const brokenEval = engine.evaluateGoal(brokenResult.nextState, goalSpec, config);
  if (brokenEval.passed) {
    errors.push(
      `[${engine.kind}] Break/Fix invariant violated: "broken" preset unexpectedly passed goalSpec "${goalSpec.id}"`,
    );
  }

  const fixResult = engine.applyTutorCommand(
    brokenResult.nextState,
    { type: "loadPreset", presetId: "reference_fix" },
    config,
  );
  if (!fixResult.applied) {
    errors.push(
      `[${engine.kind}] loadPreset("reference_fix") failed: ${fixResult.reason ?? "unknown"}`,
    );
  }
  const fixEval = engine.evaluateGoal(fixResult.nextState, goalSpec, config);
  if (!fixEval.passed) {
    errors.push(
      `[${engine.kind}] Break/Fix invariant violated: "reference_fix" preset failed goalSpec "${goalSpec.id}": ${fixEval.diagnostics.join("; ")}`,
    );
  }

  const invalidCmdResult = engine.applyTutorCommand(
    resetState,
    { type: "loadPreset", presetId: "__nonexistent_preset_id__" },
    config,
  );
  if (invalidCmdResult.applied) {
    errors.push(`[${engine.kind}] Unknown presetId must return { applied: false }`);
  } else if (JSON.stringify(invalidCmdResult.nextState) !== JSON.stringify(resetState)) {
    errors.push(
      `[${engine.kind}] Rejected Tutor command (applied: false) must leave state unchanged`,
    );
  }

  const snapReset = engine.serializeForTutor(resetState, config, "lesson");
  const snapBroken = engine.serializeForTutor(brokenResult.nextState, config, "lesson");
  const snapFix = engine.serializeForTutor(fixResult.nextState, config, "lesson");

  const tokensReset = estimateSnapshotTokens(snapReset);
  const tokensBroken = estimateSnapshotTokens(snapBroken);
  const tokensFix = estimateSnapshotTokens(snapFix);

  for (const [label, snap, tok] of [
    ["reset", snapReset, tokensReset],
    ["broken", snapBroken, tokensBroken],
    ["reference_fix", snapFix, tokensFix],
  ] as const) {
    const parsedSnap = WidgetStateSnapshotSchema.safeParse(snap);
    if (!parsedSnap.success) {
      errors.push(
        `[${engine.kind}] serializeForTutor(${label}) schema invalid: ${parsedSnap.error.message}`,
      );
    }
    if (tok > MAX_TUTOR_SNAPSHOT_TOKENS) {
      errors.push(
        `[${engine.kind}] serializeForTutor(${label}) exceeds ${MAX_TUTOR_SNAPSHOT_TOKENS} token cap (got ${tok})`,
      );
    }
  }

  const a11y = engine.describeForA11y(resetState, config);
  if (!a11y || a11y.trim().length < 10) {
    errors.push(
      `[${engine.kind}] describeForA11y() must return a descriptive summary (>= 10 chars)`,
    );
  }

  return {
    passed: errors.length === 0,
    errors,
    snapshotTokens: {
      reset: tokensReset,
      broken: tokensBroken,
      referenceFix: tokensFix,
    },
  };
}
