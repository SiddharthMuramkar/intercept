import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-1-2-01",
    correctOption: "B",
    winningRationale:
      "Centralizing routing, error handling, observability, and synthesis in a coordinator hub prevents circular delegation, keeps latency and failure traces visible in one place, and ensures subagents remain bounded specialists.",
    distractorRationales: {
      A: "Incorrect (DA-2): Adding a custom ML router microservice introduces unnecessary infrastructure and blocks legitimate multi-specialist synthesis on complex queries.",
      B: "Correct: Hub-and-spoke keeps control flow, retries, logging, and aggregation inside the coordinator while specialists report structured findings back to the hub alone.",
      C: "Incorrect (DA-1): Hop limits enforced only via prompt wording remain probabilistic and still scatter observability and error state across peer agents.",
      D: "Incorrect (DA-7): Combining every tool into one monolithic prompt degrades tool-selection accuracy and destroys specialist isolation.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      A: "MIS-ORCH-03",
      C: "MIS-HOOK-01",
      D: "MIS-TOOL-05",
    },
    primaryConceptId: "d1.orchestration.hub_and_spoke_routing",
    secondaryConceptIds: ["d1.orchestration.dynamic_complexity_dispatch"],
    taskStatementId: "1.2",
    examDomain: "D1",
    sourceRefs: [
      "https://www.anthropic.com/engineering/multi-agent-research-system",
      "https://code.claude.com/docs/en/agent-sdk/subagents",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-1-2-02",
    correctOption: "D",
    winningRationale:
      "Spawned subagents execute in isolated context windows with zero automatic access to coordinator messages or sibling results. Passing the actual excerpts, identifiers, and date constraints directly inside the delegation prompt eliminates the ambiguity.",
    distractorRationales: {
      A: "Incorrect (DA-5): Adding few-shot examples to the subagent does not supply the missing runtime filings or date window that were never transmitted.",
      B: "Incorrect (DA-5): Raising turn limits cannot manufacture facts absent from the subagent's isolated context.",
      C: "Incorrect (DA-7): A larger model still cannot read parent-agent messages that were never included in its request payload.",
      D: "Correct: Because context is isolated, every required finding, identifier, and constraint must be passed explicitly when spawning the subagent.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-ORCH-01",
      B: "MIS-ORCH-01",
      C: "MIS-ORCH-01",
    },
    primaryConceptId: "d1.orchestration.isolated_subagent_context",
    secondaryConceptIds: ["d1.subagents.explicit_context_passing"],
    taskStatementId: "1.2",
    examDomain: "D1",
    sourceRefs: [
      "https://code.claude.com/docs/en/agent-sdk/subagents",
      "https://www.anthropic.com/engineering/multi-agent-research-system",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-1-2-03",
    correctOption: "A",
    winningRationale:
      "Tailoring subagent fan-out to query complexity avoids paying multi-agent token and latency overhead on single-fact lookups while still preserving parallel breadth on complex briefings.",
    distractorRationales: {
      A: "Correct: Complexity-aware dispatch invokes only the specialist needed for narrow lookups and reserves parallel multi-subagent fan-out for broad questions.",
      B: "Incorrect (DA-1): Sequential one-per-turn spawning adds unnecessary round-trip latency and stopping on prose keywords ('sufficient') breaks reliable loop termination.",
      C: "Incorrect (DA-3): Keyword-overlap caching returns stale or wrong statutory figures for distinct jurisdictions and coverage windows.",
      D: "Incorrect (DA-7): Executing all five specialists unconditionally wastes tokens and latency when one focused lookup already satisfies the question.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-ORCH-02",
      C: "MIS-ORCH-04",
      D: "MIS-ORCH-02",
    },
    primaryConceptId: "d1.orchestration.dynamic_complexity_dispatch",
    secondaryConceptIds: ["d1.orchestration.hub_and_spoke_routing"],
    taskStatementId: "1.2",
    examDomain: "D1",
    sourceRefs: [
      "https://www.anthropic.com/engineering/multi-agent-research-system",
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-1-2-04",
    correctOption: "C",
    winningRationale:
      "The trace proves upstream task decomposition duplicated setback rules while omitting stormwater, fire-lane, and ADA tracks. Fixing breadth partitioning and adding an iterative coverage-gap check at the coordinator resolves the root cause.",
    distractorRationales: {
      A: "Incorrect (DA-5): Polishing subagent citation prompts cannot cover regulatory tracks the coordinator never assigned.",
      B: "Incorrect (DA-6): Hiding missing-section warnings suppresses genuine compliance gaps instead of fixing decomposition.",
      C: "Correct: Disjoint breadth partitioning paired with coordinator-side gap evaluation fixes the narrow upstream assignment directly.",
      D: "Incorrect (DA-7): Voting among summarizers still operates only on the incomplete upstream evidence already collected.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-ORCH-04",
      B: "MIS-ORCH-04",
      D: "MIS-ORCH-04",
    },
    primaryConceptId: "d1.orchestration.breadth_partitioning_refinement",
    secondaryConceptIds: ["d1.orchestration.hub_and_spoke_routing"],
    taskStatementId: "1.2",
    examDomain: "D1",
    sourceRefs: ["https://www.anthropic.com/engineering/multi-agent-research-system"],
    verifiedAt: "2026-12-21",
  },
];
