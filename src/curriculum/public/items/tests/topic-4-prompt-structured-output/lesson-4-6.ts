import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-4-6-01",
    pool: "test",
    lessonId: "lesson-4-6",
    scenarioId: "S2",
    scenarioBrief:
      "A coding agent generates a complex billing refactor and then immediately runs a follow-up turn in the same session asking itself to 'carefully review the code you just wrote for subtle bugs.'",
    stem: "The self-review repeatedly stamps its own output as clean—even when subtle idempotency bugs ship to staging. Why does this pattern fail and what architecture fixes it?",
    options: {
      A: "Raise temperature inside the same session so Claude produces more varied self-critique prose.",
      B: "Ask the same session to vote on its own diff three times and publish the majority verdict.",
      C: "Same-session review anchors to prior choices; launch a fresh review instance with diff and criteria.",
      D: "Append 'be brutally honest about your mistakes' at the end of the author session transcript.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-4-6-02",
    pool: "test",
    lessonId: "lesson-4-6",
    scenarioId: "S5",
    scenarioBrief:
      "A repository averages 24-file pull requests touching shared TypeScript types, API routes, and UI consumers.",
    stem: "Pasting all 24 diffs into one massive review prompt produces contradictory comments and misses renamed-field mismatches between file 2 and file 21. What review decomposition solves this?",
    options: {
      A: "Use a larger window and paste the entire untouched codebase beside all 24 diffs in one call.",
      B: "Run focused per-file passes plus a separate cross-file integration pass for shared contracts.",
      C: "Review only the first three alphabetically sorted files to keep prompt length under budget.",
      D: "Merge every changed file into one flattened text blob with all filenames stripped out first.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-4-6-03",
    pool: "test",
    lessonId: "lesson-4-6",
    scenarioId: "S2",
    scenarioBrief:
      "An automated multi-pass reviewer emits 18 candidate findings per PR, roughly one-third of which turn out to be already guarded by upstream middleware or unrelated callers.",
    stem: "How should the team reduce noisy blocking PR comments while still surfacing genuinely verified defects promptly?",
    options: {
      A: "Add a verification pass inspecting callers per candidate finding with calibrated confidence routing.",
      B: "Drop every finding produced by the cross-file pass and post only local per-file syntax remarks.",
      C: "Post all 18 raw findings as blocking errors and let PR authors refute false alarms manually.",
      D: "Suppress any finding mentioning middleware because shared security helpers are typically right.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-4-6-04",
    pool: "test",
    lessonId: "lesson-4-6",
    scenarioId: "S2",
    scenarioBrief:
      "An engineering team builds a generator-verifier loop where a fresh reviewer instance checks generated migration scripts against strict safety rubrics and returns structured feedback.",
    stem: "On ambiguous migrations where reviewer feedback conflicts with an existing schema constraint, the loop alternates edits back and forth without converging. Which safeguard belongs in the architecture?",
    options: {
      A: "Remove the verifier pass completely whenever a generated migration exceeds 20 lines of SQL.",
      B: "Let the loop run indefinitely until both instances coincidentally emit identical text output.",
      C: "Pass the generator's discarded brainstorming history to the verifier so it stops disagreeing.",
      D: "Set a max-iteration cap and escalate unresolved conflicts to a human with structured caveats.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
