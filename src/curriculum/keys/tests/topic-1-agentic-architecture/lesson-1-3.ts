import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-1-3-01",
    correctOption: "C",
    winningRationale:
      'Under CCAR-F v1.2, a coordinator must explicitly list "Task" inside allowedTools alongside its AgentDefinition map in order to invoke subagents; without it, the coordinator falls back to doing the research itself.',
    distractorRationales: {
      A: "Incorrect (DA-4): AgentDefinition has no spawnable boolean flag; spawning authority belongs on the coordinator's allowedTools list.",
      B: "Incorrect (DA-4): Subagents may legitimately hold WebSearch in their scoped tools array; removing it breaks their search capability.",
      C: 'Correct: Including "Task" in coordinator allowedTools grants the coordinator permission to spawn the defined subagents.',
      D: "Incorrect (DA-4): Local AgentDefinitions do not require an external mcp_spawn_server entry in .mcp.json.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-ORCH-03",
      B: "MIS-ORCH-03",
      D: "MIS-ORCH-03",
    },
    primaryConceptId: "d1.subagents.task_tool_spawning",
    secondaryConceptIds: ["d1.orchestration.hub_and_spoke_routing"],
    taskStatementId: "1.3",
    examDomain: "D1",
    sourceRefs: [
      "https://code.claude.com/docs/en/agent-sdk/subagents",
      "https://code.claude.com/docs/en/agent-sdk/typescript",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-1-3-02",
    correctOption: "A",
    winningRationale:
      "Passing complete structured findings together with provenance metadata (URL, publication date, record ID, excerpt) gives the isolated downstream subagent verifiable evidence to reconcile conflicts instead of inventing citations.",
    distractorRationales: {
      A: "Correct: Explicit structured content and provenance metadata preserve accuracy and conflict visibility across isolated subagent boundaries.",
      B: "Incorrect (DA-4): Subagents should receive structured data explicitly through the delegation prompt, not scrape internal transcripts via shell commands.",
      C: "Incorrect (DA-3): Raising temperature increases fabrication risk when essential evidence is absent from the prompt.",
      D: "Incorrect (DA-5): Tightening the writer prompt cannot recover source dates and URLs stripped out by the upstream handoff.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      B: "MIS-ORCH-01",
      C: "MIS-ORCH-01",
      D: "MIS-ORCH-01",
    },
    primaryConceptId: "d1.subagents.explicit_context_passing",
    secondaryConceptIds: ["d1.orchestration.isolated_subagent_context"],
    taskStatementId: "1.3",
    examDomain: "D1",
    sourceRefs: [
      "https://code.claude.com/docs/en/agent-sdk/subagents",
      "https://www.anthropic.com/engineering/multi-agent-research-system",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-1-3-03",
    correctOption: "D",
    winningRationale:
      "Because the three regulatory lookups have no data dependencies between them, emitting all three Task tool_use blocks in one coordinator response runs them concurrently and reduces wall-clock latency to the slowest single branch.",
    distractorRationales: {
      A: "Incorrect (DA-7): Shrinking max_tokens truncates regulatory substance while keeping all three sequential round-trips.",
      B: "Incorrect (DA-2): Spinning up three disconnected coordinators discards unified hub synthesis, error handling, and shared observability.",
      C: "Incorrect (DA-7): Folding three independent tracks into one agent eliminates parallelism and bloats a single context window.",
      D: "Correct: Single-turn parallel Task fan-out executes independent subagents simultaneously under coordinator control.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-ORCH-02",
      B: "MIS-ORCH-02",
      C: "MIS-ORCH-02",
    },
    primaryConceptId: "d1.subagents.parallel_turn_fanout",
    secondaryConceptIds: ["d1.orchestration.hub_and_spoke_routing"],
    taskStatementId: "1.3",
    examDomain: "D1",
    sourceRefs: [
      "https://www.anthropic.com/engineering/multi-agent-research-system",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-1-3-04",
    correctOption: "B",
    winningRationale:
      "Goal-oriented delegation communicates objectives, scope limits, output structure, and quality standards, empowering the specialist subagent to pivot queries when primary literature uses alternate nomenclature.",
    distractorRationales: {
      A: "Incorrect (DA-7): Expanding a brittle hardcoded query script still breaks whenever new chemical aliases appear.",
      B: "Correct: Defining clear goals and quality criteria leverages the subagent's adaptive search reasoning across unexpected terminology.",
      C: "Incorrect (DA-3): Self-reported 1-to-10 confidence scores are mis-calibrated proxies that do not verify recall or citation quality.",
      D: "Incorrect (DA-1): Imposing a tight 3-call limit truncates adaptive exploration before alternate terms can be tried.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      A: "MIS-ORCH-04",
      C: "MIS-ORCH-04",
      D: "MIS-LOOP-01",
    },
    primaryConceptId: "d1.subagents.goal_oriented_delegation",
    secondaryConceptIds: ["d1.subagents.explicit_context_passing"],
    taskStatementId: "1.3",
    examDomain: "D1",
    sourceRefs: [
      "https://www.anthropic.com/engineering/multi-agent-research-system",
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-21",
  },
];
