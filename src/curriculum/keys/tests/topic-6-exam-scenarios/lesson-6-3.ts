import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-6-3-01",
    correctOption: "C",
    winningRationale:
      'In CCAR-F v1.2, spawning subagents requires "Task" in the coordinator\'s allowedTools (renamed Agent in late-2026 SDK releases). Because subagents start with isolated context, the coordinator must emit independent Task calls in one parallel turn using goal-oriented prompts and pass complete cited payloads explicitly to downstream synthesis.',
    distractorRationales: {
      A: 'Incorrect (DA-5): Without "Task" in allowedTools, spawning stays disabled, and alternating turns sacrifices parallel latency savings.',
      B: "Incorrect (DA-7): Giving writer raw search tools breaks least-privilege scoping and wastes turns duplicating already-completed research.",
      C: 'Correct: Adding "Task", parallel single-turn fan-out, goal-oriented delegation, and explicit structured payloads fixes spawning, latency, and citations.',
      D: "Incorrect (DA-5): Subagents never inherit coordinator conversation memory automatically, so writer still lacks upstream findings.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-ORCH-03",
      B: "MIS-TOOL-05",
      D: "MIS-ORCH-01",
    },
    primaryConceptId: "d1.subagents.task_tool_spawning",
    secondaryConceptIds: [
      "d1.subagents.parallel_turn_fanout",
      "d1.subagents.explicit_context_passing",
    ],
    taskStatementId: "1.3",
    examDomain: "D1",
    sourceRefs: [
      "https://code.claude.com/docs/en/agent-sdk/subagents",
      "https://www.anthropic.com/engineering/multi-agent-research-system",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-6-3-02",
    correctOption: "D",
    winningRationale:
      "Hub-and-spoke research coordinators scale efficiently when dispatching subagents dynamically by query complexity, splitting broad questions into non-overlapping breadth partitions, and inspecting returned coverage before launching targeted follow-up passes for missing gaps.",
    distractorRationales: {
      A: "Incorrect (DA-7): Fixed full pipelines waste latency on simple queries and overlapping prompts duplicate hits instead of ensuring full coverage.",
      B: "Incorrect (DA-2): Adding peer-to-peer coordinators fragments observability and obscures gap tracking without solving partitioning.",
      C: "Incorrect (DA-7): Collapsing 12 multi-document regulatory comparisons into one monolithic prompt degrades recall and drops evidence.",
      D: "Correct: Dynamic dispatch, non-overlapping partitions, and hub-owned iterative gap checks optimize both latency and completeness.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-ORCH-04",
      B: "MIS-ORCH-04",
      C: "MIS-ORCH-02",
    },
    primaryConceptId: "d1.orchestration.dynamic_complexity_dispatch",
    secondaryConceptIds: [
      "d1.orchestration.breadth_partitioning_refinement",
      "d1.orchestration.hub_and_spoke_routing",
    ],
    taskStatementId: "1.2",
    examDomain: "D1",
    sourceRefs: [
      "https://www.anthropic.com/engineering/multi-agent-research-system",
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-6-3-03",
    correctOption: "A",
    winningRationale:
      "Resilient multi-agent systems preserve partial successes while propagating structured failure metadata (errorCategory, isRetryable, attempted query, partial findings) back to the coordinator. That enables bounded local retries on transient errors and honest coverage-gap annotations for unresolved branches.",
    distractorRationales: {
      A: "Correct: Structured error envelopes enable targeted retry decisions and explicit coverage-gap annotations without sacrificing healthy branches.",
      B: "Incorrect (DA-6): Masking a timeout as empty success misleads readers into assuming zero customs risk exists.",
      C: "Incorrect (DA-6): Nuclear termination discards verified SEC-filings and news research whenever a single branch encounters an outage.",
      D: "Incorrect (DA-6): Opaque generic strings hide retryability and attempted query context from the coordinator's recovery logic.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      B: "MIS-ERR-01",
      C: "MIS-ERR-01",
      D: "MIS-TOOL-03",
    },
    primaryConceptId: "d5.errors.structured_subagent_propagation",
    secondaryConceptIds: [
      "d5.errors.synthesis_coverage_annotations",
      "d2.errors.bounded_local_retry_propagation",
    ],
    taskStatementId: "5.3",
    examDomain: "D5",
    sourceRefs: [
      "https://www.anthropic.com/engineering/multi-agent-research-system",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/troubleshooting-tool-use",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-6-3-04",
    correctOption: "B",
    winningRationale:
      "When credible sources diverge over time or methodology, synthesis must preserve exact claim-source mappings (URLs, excerpts, publication/collection dates) and present both values transparently—separating well-established facts from contested or evolving figures rather than silently picking or averaging them.",
    distractorRationales: {
      A: "Incorrect (DA-6): Silently dropping the earlier credible survey conceals methodological differences and temporal trend context.",
      B: "Correct: Retaining claim-source provenance with publication dates and separating contested metrics yields auditable synthesis.",
      C: "Incorrect (DA-3): Averaging incompatible dated surveys invents a fabricated 22.5% figure supported by neither underlying primary source.",
      D: "Incorrect (DA-6): Decoupled bibliographies lose claim-level attribution and prevent reviewers from verifying individual statistics.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-PROV-01",
      C: "MIS-PROV-01",
      D: "MIS-PROV-01",
    },
    primaryConceptId: "d5.provenance.temporal_conflict_annotation",
    secondaryConceptIds: [
      "d5.provenance.claim_source_mapping_preservation",
      "d5.provenance.format_matched_synthesis_rendering",
    ],
    taskStatementId: "5.6",
    examDomain: "D5",
    sourceRefs: [
      "https://platform.claude.com/docs/en/build-with-claude/citations",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
];
