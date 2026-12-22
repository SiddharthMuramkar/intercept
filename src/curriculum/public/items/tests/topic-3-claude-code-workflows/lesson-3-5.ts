import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-3-5-01",
    pool: "test",
    lessonId: "lesson-3-5",
    scenarioId: "S2",
    scenarioBrief:
      "An engineer asks Claude to write a currency-formatting helper using vague instructions ('make it clean, handle edge cases nicely, match finance conventions'). Output keeps formatting negative cents and zero values inconsistently.",
    stem: "Which prompt revision produces reliable formatting on the next pass?",
    options: {
      A: "Repeat the same paragraph in uppercase with stronger adjectives such as 'CRITICAL' and 'ZERO MISTAKES ALLOWED' at the top.",
      B: "Provide 2–3 concrete input/output examples covering positive values, negative refunds, zero amounts, and rounding edge cases.",
      C: "Delete all formatting instructions so Claude invents its own canonical convention from training defaults without constraints.",
      D: "Move the adjective-heavy description into a `Stop` hook so Claude rereads the exact same vague text after every turn.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-3-5-02",
    pool: "test",
    lessonId: "lesson-3-5",
    scenarioId: "S2",
    scenarioBrief:
      "A team is refactoring a discount-stacking engine with subtle promotional rules. Earlier prose-only prompts introduced regressions on combined coupons that went unnoticed until manual QA days later.",
    stem: "Which iterative refinement approach anchors progress directly against objective pass/fail feedback—and what safeguard applies if paired with a `Stop` hook?",
    options: {
      A: "Write upfront failing tests covering stacking rules, iterate against real failures, and check `stop_hook_active` inside any `Stop` hook.",
      B: "Ask Claude to generate code first without tests, then write permissive tests afterward that echo whatever output the code returned.",
      C: "Run an unguarded `Stop` hook that blocks indefinitely until every lint warning disappears, ignoring `stop_hook_active` completely.",
      D: "Rely on `suppressOutput: true` in the hook JSON so failing test logs vanish cleanly from both the transcript and feedback loop.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-3-5-03",
    pool: "test",
    lessonId: "lesson-3-5",
    scenarioId: "S2",
    scenarioBrief:
      "Product requests an offline-queue sync feature for a warehouse tablet app, leaving conflict resolution, partial-retry behavior, and clock-skew handling completely unspecified.",
    stem: "Which iterative workflow surfaces hidden edge cases and failure modes *before* Claude writes implementation files?",
    options: {
      A: "Generate the full production implementation immediately in one shot and ask product reviewers to spot missing edge cases afterward.",
      B: "Enable `bypassPermissions` so Claude chooses conflict-resolution policies autonomously while editing files without pausing to ask.",
      C: "Split the vague ticket across five parallel coding subagents so each subagent guesses its own independent retry contract.",
      D: "Use the interview pattern: ask Claude to surface ambiguous edge cases and failure modes upfront before modifying any source files.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-3-5-04",
    pool: "test",
    lessonId: "lesson-3-5",
    scenarioId: "S2",
    scenarioBrief:
      "After reviewing a feature PR, an engineer spots three *coupled* issues inside the invoice parser (shared return type, caller handling, and unit-test expectations) plus one *unrelated* typo in the README header.",
    stem: "How should the engineer structure feedback turns for the clearest, lowest-rework iteration?",
    options: {
      A: "Send each of the four issues as four separate one-line turns in arbitrary order so Claude discovers the shared return type gradually.",
      B: "Combine all coupled issues together with the README typo and tell Claude to resolve them only inside a `PostToolUse` script.",
      C: "Batch the three interacting invoice-parser issues into one detailed turn, and handle the unrelated README typo separately.",
      D: "Refuse to describe the caller impact and let Claude deduce the coupled contract changes by running `git log` repeatedly.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
