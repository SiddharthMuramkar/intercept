// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LessonStoreProvider } from "@/features/lesson/context";
import { createLessonStore } from "@/features/lesson/store";
import { engine as budgeterEngine } from "@/widgets/engines/context-window-budgeter/engine";
import { ContextWindowBudgeterView } from "@/widgets/engines/context-window-budgeter/view";
import { engine as routerEngine } from "@/widgets/engines/reliability-escalation-router/engine";
import { ReliabilityEscalationRouterView } from "@/widgets/engines/reliability-escalation-router/view";
import { getWidgetModule } from "@/widgets/registry";

afterEach(cleanup);

const BUDGETER_CONFIG = {
  widgetId: "widget-ui-5-1",
  variant: "conversation" as const,
  title: "Support Context Budget",
  windowBudgetTokens: 100_000,
  systemPromptTokens: 2_500,
  avgToolSchemaTokens: 600,
  rawToolOutputTokensPerCall: 5_000,
  trimmedToolOutputTokensPerCall: 500,
  historyTokensPerTurn: 1_500,
  retrievalTokensPerTurn: 2_000,
  caseFactsTokens: 600,
  steps: [
    {
      index: 0,
      turnNumber: 1,
      label: "Turn 1",
      description: "Initial intake.",
      toolCallsSoFar: 1,
      retrievedDocsSoFar: 1,
      summarizationPasses: 0,
    },
    {
      index: 1,
      turnNumber: 12,
      label: "Turn 12",
      description: "Long session.",
      toolCallsSoFar: 12,
      retrievedDocsSoFar: 8,
      summarizationPasses: 2,
    },
  ],
  trackedFacts: [
    {
      id: "f1",
      label: "Claim ID",
      exactValue: "CLM-4410",
      softenedValue: "a claim",
      introducedAtTurn: 1,
    },
  ],
  files: [
    {
      fileId: "ctx.ts",
      filename: "ctx.ts",
      language: "typescript",
      lines: ["pinFacts();", "trimOutputs();"],
    },
  ],
  presets: {
    reset: {
      label: "Reset",
      description: "Baseline",
      stepIndex: 0,
      controls: {
        registeredToolCount: 8,
        pinCaseFacts: true,
        trimToolOutputs: true,
        slidingWindowEnabled: true,
        slidingWindowTurns: 6,
        summaryFirstHeaders: true,
        subagentIsolation: true,
        scratchpadEnabled: false,
        phaseSummaryEnabled: false,
        crashRecoveryManifest: false,
        compactApplied: false,
      },
    },
    broken: {
      label: "Load Broken State",
      description: "Broken",
      stepIndex: 1,
      controls: {
        registeredToolCount: 55,
        pinCaseFacts: false,
        trimToolOutputs: false,
        slidingWindowEnabled: false,
        slidingWindowTurns: 20,
        summaryFirstHeaders: false,
        subagentIsolation: false,
        scratchpadEnabled: false,
        phaseSummaryEnabled: false,
        crashRecoveryManifest: false,
        compactApplied: false,
      },
    },
    reference_fix: {
      label: "Load Reference Fix",
      description: "Fixed",
      stepIndex: 1,
      controls: {
        registeredToolCount: 8,
        pinCaseFacts: true,
        trimToolOutputs: true,
        slidingWindowEnabled: true,
        slidingWindowTurns: 6,
        summaryFirstHeaders: true,
        subagentIsolation: true,
        scratchpadEnabled: false,
        phaseSummaryEnabled: false,
        crashRecoveryManifest: false,
        compactApplied: false,
      },
    },
  },
  runtimeNotes: [],
};

const BUDGETER_GOAL = {
  id: "goal-ui-5-1",
  title: "Repair Context Pipeline",
  prompt: "Enable pinned case facts and sliding windows.",
  successCriteriaSummary: "Pinned facts on.",
  checks: [
    {
      code: "PIN_CASE_FACTS",
      description: "Pin exact facts",
      field: "pinCaseFacts",
      expected: true,
    },
  ],
};

const ROUTER_CONFIG = {
  widgetId: "widget-ui-5-2",
  variant: "escalation" as const,
  title: "Escalation Policy Router",
  escalationCases: [
    {
      index: 0,
      label: "Explicit human request",
      caseKind: "explicit_human_request" as const,
      description: "Caller demands a human agent immediately.",
      sentimentScore: -0.2,
      rawSelfConfidence: 0.9,
      policyStatus: "covered" as const,
      matchCount: 1,
      stalled: false,
      expectedDecision: "escalate_immediately" as const,
    },
    {
      index: 1,
      label: "Policy gap",
      caseKind: "policy_gap" as const,
      description: "Caller asks for an uncovered waiver.",
      sentimentScore: 0.1,
      rawSelfConfidence: 0.85,
      policyStatus: "policy_gap" as const,
      matchCount: 1,
      stalled: false,
      expectedDecision: "escalate_policy_gap" as const,
    },
  ],
  workers: [],
  segments: [],
  claims: [],
  files: [
    {
      fileId: "router.ts",
      filename: "router.ts",
      language: "typescript",
      lines: ["if (explicitHuman) return escalate();", "return resolve();"],
    },
  ],
  presets: {
    reset: {
      label: "Reset",
      description: "Healthy baseline",
      stepIndex: 0,
      controls: {
        routingMode: "explicit_criteria" as const,
        honorExplicitHumanImmediately: true,
        multiMatchBehavior: "request_identifiers" as const,
        includeStructuredHandoff: true,
        localTransientRetry: true,
        structuredErrorEnvelope: true,
        distinguishEmptyFromFailure: true,
        gracefulPartialSynthesis: true,
        emitCoverageAnnotations: true,
        segmentLevelValidation: true,
        labeledSetCalibration: true,
        routeConflictsToHuman: true,
        stratifiedSamplingPct: 10,
        preserveClaimSourceMap: true,
        conflictAnnotationMode: "established_vs_contested" as const,
        requireTemporalDates: true,
        formatMatchedRendering: true,
      },
    },
    broken: {
      label: "Load Broken State",
      description: "Sentiment proxy",
      stepIndex: 1,
      controls: {
        routingMode: "sentiment_proxy" as const,
        honorExplicitHumanImmediately: false,
        multiMatchBehavior: "heuristic_most_recent" as const,
        includeStructuredHandoff: false,
        localTransientRetry: false,
        structuredErrorEnvelope: false,
        distinguishEmptyFromFailure: false,
        gracefulPartialSynthesis: false,
        emitCoverageAnnotations: false,
        segmentLevelValidation: false,
        labeledSetCalibration: false,
        routeConflictsToHuman: false,
        stratifiedSamplingPct: 0,
        preserveClaimSourceMap: false,
        conflictAnnotationMode: "pick_single_value" as const,
        requireTemporalDates: false,
        formatMatchedRendering: false,
      },
    },
    reference_fix: {
      label: "Load Reference Fix",
      description: "Explicit criteria",
      stepIndex: 1,
      controls: {
        routingMode: "explicit_criteria" as const,
        honorExplicitHumanImmediately: true,
        multiMatchBehavior: "request_identifiers" as const,
        includeStructuredHandoff: true,
        localTransientRetry: true,
        structuredErrorEnvelope: true,
        distinguishEmptyFromFailure: true,
        gracefulPartialSynthesis: true,
        emitCoverageAnnotations: true,
        segmentLevelValidation: true,
        labeledSetCalibration: true,
        routeConflictsToHuman: true,
        stratifiedSamplingPct: 10,
        preserveClaimSourceMap: true,
        conflictAnnotationMode: "established_vs_contested" as const,
        requireTemporalDates: true,
        formatMatchedRendering: true,
      },
    },
  },
  runtimeNotes: [],
};

const ROUTER_GOAL = {
  id: "goal-ui-5-2",
  title: "Fix Escalation Policy",
  prompt: "Switch to explicit criteria.",
  successCriteriaSummary: "Explicit criteria active.",
  checks: [
    {
      code: "EXPLICIT_CRITERIA",
      description: "Use explicit escalation criteria",
      field: "routingMode",
      expected: "explicit_criteria",
    },
  ],
};

describe("Topic 5 Widget Views & Registry", () => {
  it("registers both engines in src/widgets/registry.tsx", () => {
    expect(getWidgetModule("context-window-budgeter")?.engine.kind).toBe("context-window-budgeter");
    expect(getWidgetModule("reliability-escalation-router")?.engine.kind).toBe(
      "reliability-escalation-router",
    );
  });

  it("renders ContextWindowBudgeterView with presets, token bar, lost-in-middle heatmap, Break/Fix, and Simpler View", () => {
    const store = createLessonStore({
      lessonId: "lesson-5-1",
      engine: budgeterEngine,
      engineConfig: BUDGETER_CONFIG,
      goalSpec: BUDGETER_GOAL,
      mode: "lesson",
    });
    render(
      <LessonStoreProvider createStore={() => store}>
        <ContextWindowBudgeterView
          config={BUDGETER_CONFIG}
          title={BUDGETER_CONFIG.title}
          simplerViewSummary="Simple summary"
          presets={[
            { id: "reset", label: "Reset", description: "Reset" },
            { id: "broken", label: "Load Broken State", description: "Broken" },
            { id: "reference_fix", label: "Load Reference Fix", description: "Fix" },
          ]}
          goalSpec={BUDGETER_GOAL}
          skipToTestHref="/learn/lesson-5-1/test"
        />
      </LessonStoreProvider>,
    );

    expect(screen.getByTestId("widget-full")).toBeInTheDocument();
    expect(screen.getByTestId("token-stack-bar")).toBeInTheDocument();
    expect(screen.getByTestId("attention-heatmap")).toBeInTheDocument();
    expect(screen.getByTestId("fact-integrity-panel")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("preset-broken"));
    expect(screen.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    expect(screen.getByTestId("fact-integrity-panel")).toHaveTextContent("a claim");

    fireEvent.click(screen.getByTestId("preset-reference_fix"));
    expect(screen.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");
    expect(screen.getByTestId("fact-integrity-panel")).toHaveTextContent("CLM-4410");

    // 0ms Simpler View swap
    act(() => {
      store.getState().tapDontUnderstand();
    });
    expect(screen.getByTestId("widget-simplified")).toBeInTheDocument();
  });

  it("renders ReliabilityEscalationRouterView with preset toggling, playback, and Break/Fix readout", () => {
    const store = createLessonStore({
      lessonId: "lesson-5-2",
      engine: routerEngine,
      engineConfig: ROUTER_CONFIG,
      goalSpec: ROUTER_GOAL,
      mode: "lesson",
    });
    render(
      <LessonStoreProvider createStore={() => store}>
        <ReliabilityEscalationRouterView
          config={ROUTER_CONFIG}
          title={ROUTER_CONFIG.title}
          simplerViewSummary="Simple router summary"
          presets={[
            { id: "reset", label: "Reset", description: "Reset" },
            { id: "broken", label: "Load Broken State", description: "Broken" },
            { id: "reference_fix", label: "Load Reference Fix", description: "Fix" },
          ]}
          goalSpec={ROUTER_GOAL}
          skipToTestHref="/learn/lesson-5-2/test"
        />
      </LessonStoreProvider>,
    );

    expect(screen.getByTestId("widget-full")).toBeInTheDocument();
    expect(screen.getByTestId("routing-matrix")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("preset-broken"));
    expect(screen.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    expect(screen.getByTestId("consequence-readout")).toHaveAttribute("data-status", "critical");

    fireEvent.click(screen.getByTestId("preset-reference_fix"));
    expect(screen.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");
    expect(screen.getByTestId("consequence-readout")).toHaveAttribute("data-status", "healthy");

    act(() => {
      store.getState().tapDontUnderstand();
    });
    expect(screen.getByTestId("widget-simplified")).toBeInTheDocument();
  });
});
