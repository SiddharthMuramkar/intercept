import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-3-5-01",
    correctOption: "B",
    winningRationale:
      "Two to three concrete input/output examples covering edge cases (negatives, zeros, rounding boundaries) eliminate ambiguity far more reliably than repeating abstract prose adjectives.",
    distractorRationales: {
      A: "Incorrect (DA-1): Uppercase adjectives add emphasis without defining exact negative-sign, zero, or rounding outputs.",
      B: "Correct: Concrete input/output pairs including edge cases specify the contract unambiguously.",
      C: "Incorrect (DA-3): Removing all constraints lets the model drift unpredictably from finance conventions.",
      D: "Incorrect (DA-2): Re-injecting vague prose inside a `Stop` hook repeats the same underspecified prompt.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-CC-08",
      C: "MIS-CC-08",
      D: "MIS-CC-08",
    },
    primaryConceptId: "d3.iteration.concrete_io_examples",
    secondaryConceptIds: ["d3.iteration.test_driven_refinement"],
    taskStatementId: "3.5",
    examDomain: "D3",
    sourceRefs: ["https://code.claude.com/docs/en/hooks-guide"],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-3-5-02",
    correctOption: "A",
    winningRationale:
      "Upfront failing tests turn subjective goals into deterministic pass/fail signals for iterative refinement. When automating verification inside a `Stop` hook, inspecting `stop_hook_active` avoids infinite continuation loops (built-in cap: 8 continuations).",
    distractorRationales: {
      A: "Correct: Upfront TDD tests drive concrete fixes, and checking `stop_hook_active` guards `Stop` hooks against infinite loops.",
      B: "Incorrect (DA-3): Writing tests afterward to mirror existing implementation behavior masks regressions instead of catching them.",
      C: "Incorrect (DA-6): Ignoring `stop_hook_active` loops repeatedly until hitting the safety cap or wasting turns.",
      D: "Incorrect (DA-4): In Claude Code hooks, `suppressOutput` is explicitly documented as having no effect.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      B: "MIS-CC-08",
      C: "MIS-CC-08",
      D: "MIS-CC-08",
    },
    primaryConceptId: "d3.iteration.test_driven_refinement",
    secondaryConceptIds: ["d3.config.enforcement_triad_selection"],
    taskStatementId: "3.5",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/hooks",
      "https://code.claude.com/docs/en/hooks-guide",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-3-5-03",
    correctOption: "D",
    winningRationale:
      "The interview pattern asks clarifying questions about failure modes, conflict handling, and retry trade-offs upfront before writing code, preventing expensive implementation based on unstated guesses.",
    distractorRationales: {
      A: "Incorrect (DA-6): Coding first from an ambiguous spec bakes undocumented assumptions into production files.",
      B: "Incorrect (DA-6): `bypassPermissions` removes confirmation prompts without resolving missing product requirements.",
      C: "Incorrect (DA-7): Parallel coding subagents working from vague requirements produce incompatible retry contracts.",
      D: "Correct: Clarifying conflict resolution, retries, and clock skew upfront prevents rework before edits begin.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-CC-08",
      B: "MIS-CC-07",
      C: "MIS-CC-08",
    },
    primaryConceptId: "d3.iteration.interview_clarification_pattern",
    secondaryConceptIds: ["d3.workflows.plan_mode_complex_changes"],
    taskStatementId: "3.5",
    examDomain: "D3",
    sourceRefs: ["https://code.claude.com/docs/en/permission-modes"],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-3-5-04",
    correctOption: "C",
    winningRationale:
      "Batching interacting issues (shared return type, caller updates, and tests) in one coherent turn prevents thrashing across dependent files, while unrelated issues like a README typo belong in a separate focused pass.",
    distractorRationales: {
      A: "Incorrect (DA-7): Drip-feeding coupled contract defects one turn at a time triggers partial rewrites and rework.",
      B: "Incorrect (DA-4): `PostToolUse` normalizes tool outputs; it is not a channel for instructing code-review fixes.",
      C: "Correct: Batch coupled parser changes together in one detailed turn and keep the unrelated README edit separate.",
      D: "Incorrect (DA-3): Withholding known caller impact forces wasted discovery turns on facts the reviewer already knows.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CC-08",
      B: "MIS-CC-08",
      D: "MIS-CC-08",
    },
    primaryConceptId: "d3.iteration.batched_vs_sequential_feedback",
    secondaryConceptIds: ["d3.iteration.concrete_io_examples"],
    taskStatementId: "3.5",
    examDomain: "D3",
    sourceRefs: ["https://code.claude.com/docs/en/hooks-guide"],
    verifiedAt: "2026-12-21",
  },
];
