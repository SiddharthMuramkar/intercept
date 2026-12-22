import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-3-6-01",
    correctOption: "A",
    winningRationale:
      "Non-interactive CI requires `-p`/`--print` so Claude exits cleanly instead of hanging on stdin. Pairing `--output-format json` with `--json-schema` exposes `.structured_output`, and checking `.is_error` catches API errors even when `subtype` reports `success`.",
    distractorRationales: {
      A: "Correct: `-p`, `--output-format json`, `--json-schema`, `dontAsk`, and checking `! .is_error` make headless parsing reliable.",
      B: "Incorrect (DA-4): `CLAUDE_HEADLESS=true`, `--batch`, and `--format strict` are fabricated flags that do not exist.",
      C: "Incorrect (DA-6): Piping `yes` into an interactive session leaves prompts unhandled and breaks clean unattended automation.",
      D: "Incorrect (DA-5): An API error can set `is_error: true` while `subtype` remains `'success'`, so skipping `.is_error` silently passes failures.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      B: "MIS-CI-01",
      C: "MIS-CI-01",
      D: "MIS-CI-01",
    },
    primaryConceptId: "d3.ci.headless_print_and_json_schema",
    secondaryConceptIds: ["d3.ci.turn_and_budget_caps"],
    taskStatementId: "3.6",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/headless",
      "https://code.claude.com/docs/en/cli-reference",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-3-6-02",
    correctOption: "D",
    winningRationale:
      "In headless CI, `--bare` disables auto-discovery AND skips hooks passed via `--settings` or `--plugin-dir` (and ignores OAuth login). Print mode also has no default turn limit, so `--max-turns` and `--max-budget-usd` are mandatory bounds on unattended runs.",
    distractorRationales: {
      A: "Incorrect (DA-4): `--bare` does not enforce a 5-turn cap, and `CLAUDE_MAX_TOKENS` is not the turn/budget guardrail flag.",
      B: "Incorrect (DA-5): `--settings` hooks do NOT run under `--bare`, and `bypassPermissions` widens blast radius unnecessarily.",
      C: "Incorrect (DA-4): `--max-turns` and `--max-budget-usd` are active CCAR-F v1.2 print-mode caps, not deprecated aliases.",
      D: "Correct: `--bare` skips `--settings` hooks and OAuth, and omitting `--max-turns`/`--max-budget-usd` risks runaway loops and spend.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-CI-02",
      B: "MIS-CI-02",
      C: "MIS-CI-02",
    },
    primaryConceptId: "d3.ci.turn_and_budget_caps",
    secondaryConceptIds: ["d3.ci.headless_print_and_json_schema"],
    taskStatementId: "3.6",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/headless",
      "https://code.claude.com/docs/en/cli-reference",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-3-6-03",
    correctOption: "B",
    winningRationale:
      "CCAR-F v1.2 separates `REVIEW.md` (repository instructions strictly for code review) from general `CLAUDE.md`, and distinguishes `--append-system-prompt` (preserves built-in defaults and git status) from `--system-prompt` (replaces them).",
    distractorRationales: {
      A: "Incorrect (DA-7): `--system-prompt` *replaces* built-in defaults and drops git status instead of appending.",
      B: "Correct: `REVIEW.md` isolates PR review guidance and `--append-system-prompt` keeps built-in defaults and git status intact.",
      C: "Incorrect (DA-5): `~/.claude/CLAUDE.md` is personal rather than repo-shared, and dropping budget caps invites runaway CI spend.",
      D: "Incorrect (DA-7): Replacing defaults via `--system-prompt` discards safety guidance, and PR review rules belong in `REVIEW.md`.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CI-02",
      C: "MIS-CI-02",
      D: "MIS-CI-02",
    },
    primaryConceptId: "d3.ci.system_prompt_flags_and_review_md",
    secondaryConceptIds: ["d3.ci.turn_and_budget_caps"],
    taskStatementId: "3.6",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/headless",
      "https://code.claude.com/docs/en/github-actions",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-3-6-04",
    correctOption: "C",
    winningRationale:
      "Reviewing code in a separate, fresh session avoids authoring confirmation bias, and supplying prior PR findings (or existing tests for test-generation runs) lets follow-up CI passes emit only net-new issues without duplicates.",
    distractorRationales: {
      A: "Incorrect (DA-6): Continuing the authoring session carries forward confirmation bias and skips deduplicating prior PR comments.",
      B: "Incorrect (DA-5): Passing `GITHUB_TOKEN` prevents GitHub from triggering downstream CI workflows on Claude's commits.",
      C: "Correct: An independent session plus injected prior findings removes self-review bias and stops duplicate comments.",
      D: "Incorrect (DA-3): Asking developers to manually deduplicate plain-text CI logs fails to solve repeat comment noise.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-CI-03",
      B: "MIS-CI-03",
      D: "MIS-CI-03",
    },
    primaryConceptId: "d3.ci.independent_review_and_deduplication",
    secondaryConceptIds: ["d3.ci.headless_print_and_json_schema"],
    taskStatementId: "3.6",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/github-actions",
      "https://code.claude.com/docs/en/headless",
    ],
    verifiedAt: "2026-12-21",
  },
];
