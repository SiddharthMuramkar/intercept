import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  ACTIVE_BLUEPRINT_VERSION,
  CONCEPT_IDS,
  CONCEPTS,
  DISTRACTOR_ARCHETYPE_IDS,
  EXAM_DOMAIN_IDS,
  EXAM_DOMAINS,
  EXAM_SCENARIO_IDS,
  EXAM_SCENARIOS,
  FULL_MOCK_BANK_DOMAIN_VECTOR,
  isAllowlistedSourceUrl,
  MISCONCEPTION_IDS,
  MISCONCEPTIONS,
  MOCK_BLOCK_DOMAIN_BUDGETS,
  OFFICIAL_EXAM_GUIDE_V1_2_URL,
  STRICT_MOCK_DOMAIN_VECTOR,
  TASK_STATEMENT_IDS,
  TASK_STATEMENTS,
  TOPIC_IDS,
  WIDGET_ENGINE_IDS,
} from "@/curriculum/registries";
import {
  AssessmentItemKeySchema,
  AssessmentItemPublicSchema,
  LessonMetaSchema,
  RuntimeNoteSchema,
  WidgetConfigSchema,
} from "@/curriculum/schema";
import {
  runWidgetContractDryRun,
  TutorWidgetCommandSchema,
  type WidgetEngine,
} from "@/widgets/contract";

describe("Closed CCAR-F v1.2 Registries", () => {
  it("defines exact Exam Domain weights (27/18/20/20/15) and Strict Mock budgets (16/11/12/12/9)", () => {
    expect(ACTIVE_BLUEPRINT_VERSION).toBe("1.2");
    expect(EXAM_DOMAIN_IDS).toEqual(["D1", "D2", "D3", "D4", "D5"]);

    const weights = EXAM_DOMAIN_IDS.map((id) => EXAM_DOMAINS[id].weightPercent);
    expect(weights).toEqual([27, 18, 20, 20, 15]);
    expect(weights.reduce((a, b) => a + b, 0)).toBe(100);

    const strictBudgets = EXAM_DOMAIN_IDS.map((id) => EXAM_DOMAINS[id].strictMockItemBudget);
    expect(strictBudgets).toEqual([16, 11, 12, 12, 9]);
    expect(strictBudgets.reduce((a, b) => a + b, 0)).toBe(60);
    expect(STRICT_MOCK_DOMAIN_VECTOR).toEqual({ D1: 16, D2: 11, D3: 12, D4: 12, D5: 9 });

    const bankTotals = EXAM_DOMAIN_IDS.map((id) => EXAM_DOMAINS[id].mockBankTotal);
    expect(bankTotals).toEqual([32, 22, 24, 24, 18]);
    expect(bankTotals.reduce((a, b) => a + b, 0)).toBe(120);
    expect(FULL_MOCK_BANK_DOMAIN_VECTOR).toEqual({ D1: 32, D2: 22, D3: 24, D4: 24, D5: 18 });
  });

  it("defines all 30 Task Statements with exact v1.2 additions tagged on 3.1, 3.6, and 5.1", () => {
    expect(TASK_STATEMENT_IDS).toHaveLength(30);
    const v12Added = TASK_STATEMENT_IDS.filter((id) => TASK_STATEMENTS[id].hasV12Additions);
    expect(v12Added).toEqual(["3.1", "3.6", "5.1"]);
  });

  it("defines all 6 Exam Scenarios with S1/S4 as Type-B and S2/S3/S5/S6 as Type-A so Half A and Half B both hit 16/11/12/12/9", () => {
    expect(EXAM_SCENARIO_IDS).toEqual(["S1", "S2", "S3", "S4", "S5", "S6"]);
    expect(EXAM_SCENARIOS.S1.mockScenarioType).toBe("B");
    expect(EXAM_SCENARIOS.S2.mockScenarioType).toBe("A");
    expect(EXAM_SCENARIOS.S3.mockScenarioType).toBe("A");
    expect(EXAM_SCENARIOS.S4.mockScenarioType).toBe("B");
    expect(EXAM_SCENARIOS.S5.mockScenarioType).toBe("A");
    expect(EXAM_SCENARIOS.S6.mockScenarioType).toBe("A");

    expect(EXAM_SCENARIOS.S4.zeroOfficialSamples).toBe(true);
    expect(EXAM_SCENARIOS.S6.zeroOfficialSamples).toBe(true);

    // Sum blocks for Half A (S1-S3) and Half B (S4-S6) independently from MOCK_BLOCK_DOMAIN_BUDGETS
    for (const halfScenarios of [["S1", "S2", "S3"] as const, ["S4", "S5", "S6"] as const]) {
      const totals = { D1: 0, D2: 0, D3: 0, D4: 0, D5: 0 };
      for (const sId of halfScenarios) {
        for (const block of EXAM_SCENARIOS[sId].allowedMockBlocks) {
          const vec = MOCK_BLOCK_DOMAIN_BUDGETS[block];
          for (const d of EXAM_DOMAIN_IDS) {
            totals[d] += vec[d];
          }
        }
      }
      expect(totals).toEqual({ D1: 16, D2: 11, D3: 12, D4: 12, D5: 9 });
    }
  });

  it("defines 7 Distractor Archetypes, 12 Widget engines, 6 Topics aligned with roadmap, ~105 semantic Concepts, and ~50 unique MIS-* Misconceptions", () => {
    expect(DISTRACTOR_ARCHETYPE_IDS).toEqual([
      "DA-1",
      "DA-2",
      "DA-3",
      "DA-4",
      "DA-5",
      "DA-6",
      "DA-7",
    ]);
    expect(WIDGET_ENGINE_IDS).toHaveLength(12);
    expect(TOPIC_IDS).toEqual([
      "topic-1-agentic-architecture",
      "topic-2-tool-design-mcp",
      "topic-3-claude-code-workflows",
      "topic-4-prompt-structured-output",
      "topic-5-context-reliability",
      "topic-6-exam-scenarios",
    ]);

    expect(CONCEPT_IDS.length).toBeGreaterThanOrEqual(90);
    expect(CONCEPT_IDS.length).toBeLessThanOrEqual(120);
    expect(new Set(CONCEPT_IDS).size).toBe(CONCEPT_IDS.length);

    // Every concept slug follows d<1-5>.<area>.<atomic_skill> with zero embedded TS numbers
    const tsCoverage = new Map<string, number>();
    for (const cId of CONCEPT_IDS) {
      expect(cId).toMatch(/^d[1-5]\.[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/);
      expect(cId).not.toMatch(/\.t\d/);
      const def = CONCEPTS[cId];
      expect(cId.startsWith(`d${EXAM_DOMAINS[def.examDomain].domainNumber}.`)).toBe(true);
      for (const tsId of def.taskStatementIds) {
        expect(TASK_STATEMENTS[tsId].examDomain).toBe(def.examDomain);
        tsCoverage.set(tsId, (tsCoverage.get(tsId) ?? 0) + 1);
      }
    }
    for (const tsId of TASK_STATEMENT_IDS) {
      const count = tsCoverage.get(tsId) ?? 0;
      expect(count).toBeGreaterThanOrEqual(3);
      expect(count).toBeLessThanOrEqual(4);
    }

    expect(MISCONCEPTION_IDS.length).toBeGreaterThanOrEqual(45);
    expect(MISCONCEPTION_IDS.length).toBeLessThanOrEqual(55);
    expect(new Set(MISCONCEPTION_IDS).size).toBe(MISCONCEPTION_IDS.length);
    for (const code of MISCONCEPTION_IDS) {
      expect(code).toMatch(/^MIS-[A-Z]+-\d{2}$/);
      const m = MISCONCEPTIONS[code];
      expect(CONCEPTS[m.conceptId].examDomain).toBe(m.examDomain);
      expect(m.remediationHint.length).toBeGreaterThan(20);
    }
  });

  it("enforces strict HTTPS primary-source allowlist and rejects spoofed or stale URLs", () => {
    expect(
      isAllowlistedSourceUrl(
        "https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons",
      ),
    ).toBe(true);
    expect(isAllowlistedSourceUrl("https://code.claude.com/docs/en/hooks")).toBe(true);
    expect(isAllowlistedSourceUrl("https://docs.anthropic.com/en/docs/welcome")).toBe(true);
    expect(
      isAllowlistedSourceUrl("https://www.anthropic.com/engineering/building-effective-agents"),
    ).toBe(true);
    expect(isAllowlistedSourceUrl("https://github.com/anthropics/skills")).toBe(true);
    expect(
      isAllowlistedSourceUrl("https://modelcontextprotocol.io/specification/2026-07-28/changelog"),
    ).toBe(true);
    expect(isAllowlistedSourceUrl(OFFICIAL_EXAM_GUIDE_V1_2_URL)).toBe(true);

    // Reject HTTP, spoofed paths, unrelated domains, and stale exam guide asset IDs
    expect(isAllowlistedSourceUrl("http://code.claude.com/docs/en/hooks")).toBe(false);
    expect(isAllowlistedSourceUrl("https://evil.com/platform.claude.com/docs")).toBe(false);
    expect(isAllowlistedSourceUrl("https://platform.claude.com/billing")).toBe(false);
    expect(isAllowlistedSourceUrl("https://github.com/random/repo")).toBe(false);
    expect(
      isAllowlistedSourceUrl(
        "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1783542750/old.pdf",
      ),
    ).toBe(false);
  });
});

describe("Strict Public vs Server-Only Curriculum Schemas", () => {
  const validPublicItem = {
    itemId: "item-test-1-1-01",
    pool: "test" as const,
    lessonId: "lesson-1-1" as const,
    scenarioId: "S1" as const,
    scenarioBrief:
      "A logistics dispatch agent runs a multi-turn tool loop against shipment tracking MCP tools.",
    stem: "Which exit check cleanly terminates the agent loop once the model finishes all required tool calls?",
    options: {
      A: "Check response.stop_reason === 'end_turn' before exiting the loop.",
      B: "Stop whenever response.content contains any non-empty text block.",
      C: "Scan assistant prose for the keyword FINAL_ANSWER to terminate.",
      D: "Always run exactly five loop iterations regardless of stop_reason.",
    },
    status: "verified" as const,
    contentVersion: 1,
    blueprintVersion: "1.2",
  };

  it("accepts clean client-safe AssessmentItemPublic and strictly rejects leaked key fields", () => {
    expect(AssessmentItemPublicSchema.safeParse(validPublicItem).success).toBe(true);

    const leaked = { ...validPublicItem, correctOption: "A" };
    expect(AssessmentItemPublicSchema.safeParse(leaked).success).toBe(false);

    // Mock item must specify mockBlock matching scenario Type-A/Type-B
    const wrongMockBlock = {
      ...validPublicItem,
      itemId: "item-mock-s1-h1-01",
      pool: "mock" as const,
      lessonId: undefined,
      scenarioId: "S1" as const, // S1 is Type-B
      mockBlock: "typeA-half1" as const,
    };
    expect(AssessmentItemPublicSchema.safeParse(wrongMockBlock).success).toBe(false);
  });

  it("validates AssessmentItemKey invariants and rejects malformed key metadata", () => {
    const validKey = {
      itemId: "item-test-1-1-01",
      correctOption: "A" as const,
      winningRationale:
        "Inspecting response.stop_reason reliably distinguishes active tool_use turns from true end_turn completion.",
      distractorRationales: {
        A: "Correct: stop_reason === 'end_turn' is the authoritative API completion signal.",
        B: "Incorrect: Claude frequently emits explanatory text blocks alongside tool_use blocks.",
        C: "Incorrect: parsing natural-language sentinel strings is brittle and fails when prose varies.",
        D: "Incorrect: fixed iteration counts prematurely truncate complex tasks or waste turns.",
      },
      distractorArchetype: "DA-1" as const,
      distractorMisconceptions: {
        B: "MIS-LOOP-01" as const,
        C: "MIS-LOOP-01" as const,
      },
      primaryConceptId: "d1.loop.stop_reason_control" as const,
      secondaryConceptIds: ["d1.loop.termination_antipatterns" as const],
      taskStatementId: "1.1" as const,
      examDomain: "D1" as const,
      sourceRefs: ["https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons"],
      verifiedAt: "2026-12-21",
    };

    expect(AssessmentItemKeySchema.safeParse(validKey).success).toBe(true);

    // Reject misconception attached to correctOption
    expect(
      AssessmentItemKeySchema.safeParse({
        ...validKey,
        distractorMisconceptions: { A: "MIS-LOOP-01" },
      }).success,
    ).toBe(false);

    // Reject allowOutOfScopeDistractor on correctOption
    expect(
      AssessmentItemKeySchema.safeParse({
        ...validKey,
        allowOutOfScopeDistractor: {
          options: ["A"],
          section17TopicIds: [1],
          reason: "Invalid attempt to exempt winning option",
        },
      }).success,
    ).toBe(false);

    // Reject mismatched domain vs taskStatementId
    expect(
      AssessmentItemKeySchema.safeParse({
        ...validKey,
        examDomain: "D2",
      }).success,
    ).toBe(false);
  });

  it("enforces mandatory presets on WidgetConfig and strict RuntimeNote metadata", () => {
    expect(
      RuntimeNoteSchema.safeParse({
        id: "RN-01",
        title: "Task tool renamed to Agent in late-2026 Claude Code",
        examTruth: "CCAR-F v1.2 specifies Task in coordinator allowedTools.",
        runtimeBehavior:
          "Live Claude Code v2.1.63+ renamed Task to Agent while preserving Task as an alias.",
        verifiedAt: "2026-12-21",
        sourceUrl: "https://code.claude.com/docs/en/agent-sdk/subagents",
        examBlueprintVersion: "1.2",
        scope: "runtime-note",
      }).success,
    ).toBe(true);

    expect(
      WidgetConfigSchema.safeParse({
        widgetId: "widget-lesson-1-1",
        engineId: "agent-loop-stepper",
        title: "Agent Loop Stepper",
        simplerViewSummary: "Watch how stop_reason drives each turn of the agent loop.",
        presets: [
          { id: "reset", label: "Reset", description: "Initial baseline configuration" },
          { id: "broken", label: "Broken", description: "Stops early on assistant prose" },
          // missing reference_fix -> must fail
        ],
        goalSpec: {
          id: "goal-1-1",
          title: "Fix loop termination",
          prompt: "Switch termination check to inspect stop_reason === 'end_turn'.",
          successCriteriaSummary: "Loop completes all tool turns before exiting on end_turn.",
          checks: [{ code: "STOP_REASON_CHECK", description: "Uses stop_reason termination" }],
        },
        crossLinkTargets: { nodeIds: ["n1"], fileIds: ["loop.ts"], stepCount: 3 },
        engineConfig: {},
      }).success,
    ).toBe(false);

    expect(
      LessonMetaSchema.safeParse({
        lessonId: "lesson-1-1",
        topicId: "topic-1-agentic-architecture",
        sortOrder: 1,
        slug: "agentic-loops",
        title: "Design and implement agentic loops for autonomous task execution",
        subtitle: "Drive autonomous tool loops with stop_reason and bundled tool_result turns.",
        estimatedMinutes: 8,
        examDomain: "D1",
        taskStatementId: "1.1",
        taskStatementIds: ["1.1"],
        examScenarioId: "S1",
        primaryConceptIds: ["d1.loop.stop_reason_control"],
        widgetEngineId: "agent-loop-stepper",
        testItemIds: [
          "item-test-1-1-01",
          "item-test-1-1-02",
          "item-test-1-1-03",
          "item-test-1-1-04",
        ],
        blueprintVersion: "1.2",
        contentVersion: 1,
        status: "verified",
      }).success,
    ).toBe(true);
  });
});

describe("Deterministic Widget Contract Dry-Run Harness", () => {
  const sampleConfigSchema = z.object({
    widgetId: z.string(),
    initialStopCheck: z.enum(["stop_reason", "text_presence"]),
  });
  type SampleConfig = z.infer<typeof sampleConfigSchema>;
  interface SampleState {
    stepIndex: number;
    stopCheck: "stop_reason" | "text_presence";
    activePreset: string | null;
    simplerViewActive: boolean;
  }

  const sampleEngine: WidgetEngine<SampleConfig, SampleState> = {
    kind: "agent-loop-stepper",
    configSchema: sampleConfigSchema,
    commandSchema: TutorWidgetCommandSchema,
    init(config, presetId = "reset") {
      if (presetId === "broken") {
        return {
          stepIndex: 0,
          stopCheck: "text_presence",
          activePreset: "broken",
          simplerViewActive: false,
        };
      }
      if (presetId === "reference_fix") {
        return {
          stepIndex: 2,
          stopCheck: "stop_reason",
          activePreset: "reference_fix",
          simplerViewActive: false,
        };
      }
      return {
        stepIndex: 0,
        stopCheck: config.initialStopCheck,
        activePreset: "reset",
        simplerViewActive: false,
      };
    },
    reduce(state) {
      return state;
    },
    applyTutorCommand(state, cmd, config) {
      if (cmd.type === "loadPreset") {
        if (!["reset", "broken", "reference_fix"].includes(cmd.presetId)) {
          return {
            nextState: state,
            label: "Unknown preset",
            applied: false,
            reason: "Unknown presetId",
          };
        }
        return {
          nextState: this.init(config, cmd.presetId),
          label: `Loaded preset ${cmd.presetId}`,
          applied: true,
        };
      }
      return { nextState: state, label: "Ignored", applied: false, reason: "Unsupported" };
    },
    serializeForTutor(state, config, mode) {
      return {
        widgetId: config.widgetId,
        engineKind: "agent-loop-stepper",
        mode,
        stepIndex: state.stepIndex,
        totalSteps: 3,
        activePreset: state.activePreset,
        simplerViewActive: state.simplerViewActive,
        summary: `Stop check is ${state.stopCheck} at step ${state.stepIndex + 1}/3.`,
        metrics: { stopCheck: state.stopCheck },
        brokenInvariants:
          state.stopCheck === "text_presence"
            ? [{ code: "EARLY_STOP", message: "Stops prematurely on text block" }]
            : [],
        diffFromInitial: [],
        recentActions: [],
        tutorPolicy: mode === "lesson" ? "full-coaching" : "disabled",
      };
    },
    evaluateGoal(state) {
      const passed = state.stopCheck === "stop_reason";
      return {
        passed,
        score: passed ? 1 : 0,
        diagnostics: passed ? ["Stop check uses stop_reason."] : ["Still checking text presence."],
      };
    },
    describeForA11y(state) {
      return `Agent Loop Stepper currently using ${state.stopCheck} termination check.`;
    },
    listValidTargets() {
      return {
        nodeIds: ["node_stop_reason"],
        fileIds: ["loop.ts"],
        presetIds: ["reset", "broken", "reference_fix"],
        maxStepIndex: 2,
      };
    },
  };

  it("passes dry-run when broken fails goalSpec, reference_fix passes, snapshot <= 400 tokens, and invalid commands are rejected", () => {
    const result = runWidgetContractDryRun(
      sampleEngine,
      { widgetId: "widget-test", initialStopCheck: "text_presence" },
      {
        id: "goal-stop",
        title: "Use stop_reason",
        prompt: "Switch termination condition to stop_reason.",
        successCriteriaSummary: "Loop checks stop_reason === 'end_turn'.",
        checks: [{ code: "STOP_REASON", description: "Checks stop_reason" }],
      },
    );

    expect(result.passed).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.snapshotTokens.reset).toBeLessThanOrEqual(400);
    expect(result.snapshotTokens.broken).toBeLessThanOrEqual(400);
    expect(result.snapshotTokens.referenceFix).toBeLessThanOrEqual(400);
  });
});
