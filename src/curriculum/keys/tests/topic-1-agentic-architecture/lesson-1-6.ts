import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-1-6-01",
    correctOption: "B",
    winningRationale:
      "When stages are known and repeatable with crisp intermediate schemas, sequential prompt chaining isolates each concern, enables deterministic validation between stages, and avoids unnecessary multi-agent exploration overhead.",
    distractorRationales: {
      A: "Incorrect (DA-7): Unconstrained multi-agent exploration wastes tokens and injects non-determinism into a completely predictable weekly pipeline.",
      B: "Correct: Fixed sequential prompt chaining fits deterministic multi-aspect workflows with stage-by-stage verification.",
      C: "Incorrect (DA-2): Training an RL scheduler solves a non-existent routing problem when the stage order is already fixed.",
      D: "Incorrect (DA-7): Jamming all four distinct tasks into one prompt dilutes attention and blurs where failures occurred.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      A: "MIS-ORCH-02",
      C: "MIS-DECOMP-01",
      D: "MIS-DECOMP-01",
    },
    primaryConceptId: "d1.decomposition.prompt_chaining_pipelines",
    secondaryConceptIds: ["d1.decomposition.multipass_code_review_split"],
    taskStatementId: "1.6",
    examDomain: "D1",
    sourceRefs: ["https://www.anthropic.com/engineering/building-effective-agents"],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-1-6-02",
    correctOption: "A",
    winningRationale:
      "Open-ended debugging in unfamiliar legacy code cannot be scripted up front because each read exposes new callers, queues, and locks. Adaptive decomposition lets the agent dynamically steer follow-up steps based on evidence discovered along the way.",
    distractorRationales: {
      A: "Correct: Incremental adaptive investigation discovers the actual fault path rather than guessing static directories ahead of time.",
      B: "Incorrect (DA-6): Aborting when a hardcoded directory list misses the bug terminates legitimate root-cause analysis prematurely.",
      C: "Incorrect (DA-3): Asking for numeric 1-to-10 confidence before reading code produces ungrounded guesses with zero diagnostic value.",
      D: "Incorrect (DA-7): Stuffing 180,000 lines into one prompt degrades recall and prohibits targeted iterative code navigation.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      B: "MIS-LOOP-01",
      C: "MIS-DECOMP-01",
      D: "MIS-DECOMP-01",
    },
    primaryConceptId: "d1.decomposition.adaptive_open_investigation",
    secondaryConceptIds: ["d1.loop.dynamic_tool_selection"],
    taskStatementId: "1.6",
    examDomain: "D1",
    sourceRefs: ["https://www.anthropic.com/engineering/building-effective-agents"],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-1-6-03",
    correctOption: "D",
    winningRationale:
      "Large multi-file PRs overwhelm single-pass attention, producing contradictions and missed cross-module drift. Separating focused per-file local passes from a dedicated cross-file integration pass restores both local precision and system-wide interface checks.",
    distractorRationales: {
      A: "Incorrect (DA-7): Increasing max_tokens lets the model write more prose without fixing attention dilution across 32 simultaneous diffs.",
      B: "Incorrect (DA-6): Silently approving 22 unreviewed files suppresses defects across most of the pull request.",
      C: "Incorrect (DA-7): Majority voting across five overloaded single-pass reviews wastes 5x tokens while repeating the exact same structural blind spots.",
      D: "Correct: Per-file local passes paired with a dedicated cross-file integration pass catch both local defects and cross-module contract breaks.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-DECOMP-01",
      B: "MIS-DECOMP-01",
      C: "MIS-DECOMP-01",
    },
    primaryConceptId: "d1.decomposition.multipass_code_review_split",
    secondaryConceptIds: ["d1.decomposition.prompt_chaining_pipelines"],
    taskStatementId: "1.6",
    examDomain: "D1",
    sourceRefs: [
      "https://www.anthropic.com/engineering/building-effective-agents",
      "https://www.anthropic.com/engineering/multi-agent-research-system",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-1-6-04",
    correctOption: "C",
    winningRationale:
      "Parallelizing tightly coupled edits sharing evolving type contracts produces conflicting assumptions and wastes multi-agent token overhead. Updating the interface and dependent consumers sequentially under one coordinated chain preserves type consistency.",
    distractorRationales: {
      A: "Incorrect (DA-4): File-system conflict risk stems from coupled code contracts, not an OS restriction on Edit inside macOS.",
      B: "Incorrect (DA-6): Nuking an entire refactored branch on a single recoverable failure discards valid work unnecessarily.",
      C: "Correct: Coupled interface-and-consumer edits belong in a sequential coordinated chain rather than parallel independent subagents.",
      D: "Incorrect (DA-7): Broad shell admin access and blind git merges cannot reconcile semantic contract drift authored in parallel.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-DECOMP-01",
      B: "MIS-DECOMP-01",
      D: "MIS-HOOK-02",
    },
    primaryConceptId: "d1.decomposition.prompt_chaining_pipelines",
    secondaryConceptIds: ["d1.orchestration.dynamic_complexity_dispatch"],
    taskStatementId: "1.6",
    examDomain: "D1",
    sourceRefs: [
      "https://www.anthropic.com/engineering/multi-agent-research-system",
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-21",
  },
];
