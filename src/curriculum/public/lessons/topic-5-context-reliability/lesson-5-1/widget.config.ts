import type { WidgetConfig } from "@/curriculum/schema";
import { runtimeNotes } from "./runtime-notes";

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-5-1-context-budgeter",
  engineId: "context-window-budgeter",
  title: "Context Window Budgeter — Case Facts, Sliding Windows & Tool Overhead",
  simplerViewSummary:
    "Watch a long cold-chain freight claim conversation fill up. Toggle pinned case facts, tool output trimming, sliding windows, tool count, and summary-first ordering to keep exact numbers intact inside budget.",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description:
        "Clean Turn 1 baseline with scoped tools, pinned facts, and a tight sliding window.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description:
        "Turn 16 with 58 registered tool definitions, raw 40-field tool outputs, no sliding window, no pinned facts, and buried findings.",
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description:
        "Turn 16 repaired with 9 scoped tools, trimmed outputs, 6-turn sliding window, pinned case facts, and summary-first headers.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-5-1-context-preservation",
    title: "Keep Long-Horizon Conversation Context Accurate & Bounded",
    prompt:
      "The broken support session overflows its context budget, softens exact container IDs and dollar figures after summarization, and drops middle-turn facts. Repair all five controls.",
    successCriteriaSummary:
      "Pinned case facts on, tool outputs trimmed, sliding window on (<= 8 turns), summary-first headers on, and tool definitions scoped (<= 15).",
    checks: [
      {
        code: "PIN_CASE_FACTS",
        description:
          "Exact IDs, amounts, and dates stay pinned in an unsummarized case facts block",
        field: "pinCaseFacts",
        expected: true,
      },
      {
        code: "TRIM_TOOL_OUTPUTS",
        description: "Verbose multi-field tool outputs are trimmed to essential fields",
        field: "trimToolOutputs",
        expected: true,
      },
      {
        code: "SLIDING_WINDOW",
        description: "Sliding window bounds conversation history and retrieved results",
        field: "slidingWindowEnabled",
        expected: true,
      },
      {
        code: "SUMMARY_FIRST",
        description: "Key findings summary sits at the beginning with explicit section headers",
        field: "summaryFirstHeaders",
        expected: true,
      },
      {
        code: "BOUND_TOOL_DEFINITIONS",
        description: "Registered tool definitions stay scoped to <= 15 relevant schemas",
        field: "registeredToolCount",
        expected: 15,
      },
    ],
  },
  crossLinkTargets: {
    nodeIds: [
      "node_system_prompt",
      "node_tool_definitions",
      "node_case_facts",
      "node_sliding_window",
      "node_tool_outputs",
      "node_lost_in_middle",
      "node_runtime_notes",
    ],
    fileIds: ["context-assembler.ts"],
    stepCount: 4,
  },
  engineConfig: {
    widgetId: "widget-lesson-5-1-context-budgeter",
    variant: "conversation",
    title: "Cold-Chain Claim Resolution Context Budget",
    windowBudgetTokens: 100_000,
    systemPromptTokens: 2_800,
    avgToolSchemaTokens: 650,
    rawToolOutputTokensPerCall: 5_200,
    trimmedToolOutputTokensPerCall: 520,
    historyTokensPerTurn: 1_400,
    retrievalTokensPerTurn: 2_400,
    caseFactsTokens: 650,
    steps: [
      {
        index: 0,
        turnNumber: 1,
        label: "Turn 1 — Claim intake",
        description:
          "Shipper opens reefer excursion claim CLD-9021 requesting $42,800 credit for a 4-hour excursion on 2026-11-18.",
        toolCallsSoFar: 1,
        retrievedDocsSoFar: 1,
        summarizationPasses: 0,
      },
      {
        index: 1,
        turnNumber: 5,
        label: "Turn 5 — Manifest & policy lookups",
        description:
          "Agent fetches full sensor logs, customs packets, and tariff rules across several tool calls.",
        toolCallsSoFar: 6,
        retrievedDocsSoFar: 5,
        summarizationPasses: 1,
      },
      {
        index: 2,
        turnNumber: 11,
        label: "Turn 11 — Secondary carrier dispute",
        description:
          "A second shipment line-item (CLD-9084) enters the same thread; progressive summaries compress earlier numbers.",
        toolCallsSoFar: 12,
        retrievedDocsSoFar: 9,
        summarizationPasses: 2,
      },
      {
        index: 3,
        turnNumber: 16,
        label: "Turn 16 — Final settlement synthesis",
        description:
          "Model must cite exact IDs, amounts, dates, and expected reimbursement without re-asking the shipper.",
        toolCallsSoFar: 18,
        retrievedDocsSoFar: 14,
        summarizationPasses: 3,
      },
    ],
    trackedFacts: [
      {
        id: "fact_container",
        label: "Container ID",
        exactValue: "CLD-9021",
        softenedValue: "the refrigerated container",
        introducedAtTurn: 1,
      },
      {
        id: "fact_amount",
        label: "Claimed Amount",
        exactValue: "$42,800",
        softenedValue: "around forty thousand dollars",
        introducedAtTurn: 1,
      },
      {
        id: "fact_date",
        label: "Excursion Date",
        exactValue: "2026-11-18",
        softenedValue: "mid-November",
        introducedAtTurn: 1,
      },
      {
        id: "fact_secondary",
        label: "Secondary Container",
        exactValue: "CLD-9084",
        softenedValue: "another container in the batch",
        introducedAtTurn: 11,
      },
    ],
    files: [
      {
        fileId: "context-assembler.ts",
        filename: "context-assembler.ts",
        language: "typescript",
        lines: [
          "const pinnedFacts = extractCaseFactsBlock(session); // IDs, amounts, dates, expectations",
          "const scopedTools = selectRelevantTools(allTools, taskDomain); // Avoid 50+ schema bloat",
          "const windowTurns = applySlidingWindow(history, { maxTurns: 6 });",
          "const windowDocs = applySlidingWindow(retrievedChunks, { maxItems: 3 });",
          "const compactToolOutputs = projectFields(rawOutputs, ['id', 'status', 'tempDelta', 'date']);",
          "return assemblePrompt({ summaryFirst: true, headers: true, pinnedFacts, windowTurns, windowDocs, compactToolOutputs, tools: scopedTools });",
        ],
      },
    ],
    presets: {
      reset: {
        label: "Reset",
        description: "Baseline Turn 1 with scoped tools and active context safeguards.",
        stepIndex: 0,
        controls: {
          registeredToolCount: 9,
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
        description:
          "Turn 16 overflow with 58 tool schemas, raw outputs, no window, unpinned facts.",
        stepIndex: 3,
        controls: {
          registeredToolCount: 58,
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
        description: "Turn 16 stabilized under budget with 100% exact fact recall.",
        stepIndex: 3,
        controls: {
          registeredToolCount: 9,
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
    runtimeNotes: [...runtimeNotes],
  },
};
