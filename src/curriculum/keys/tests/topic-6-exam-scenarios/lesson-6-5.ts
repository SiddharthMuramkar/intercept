import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-6-5-01",
    correctOption: "A",
    winningRationale:
      "Hardened CCAR-F v1.2 CI pipelines pair -p/--print (no stdin hang) with --bare omitted when --settings hooks must execute, --append-system-prompt plus REVIEW.md to preserve defaults while isolating review criteria, dontAsk + --max-turns + --max-budget-usd caps, --json-schema, and jq .is_error checks (since API errors can keep subtype: 'success').",
    distractorRationales: {
      A: "Correct: Passing -p, dropping --bare for hooks, layering --append-system-prompt + REVIEW.md, capping turns/budget under dontAsk, and checking .is_error hardens every layer.",
      B: "Incorrect (DA-4): --bare skips --settings hooks, bypassPermissions widens blast radius dangerously, and subtype == 'success' misses .is_error API failures.",
      C: "Incorrect (DA-6): Dropping --json-schema breaks deterministic parsing, overriding GITHUB_TOKEN suppresses follow-up Action checks, and longer timeouts fail to cap spend.",
      D: "Incorrect (DA-5): Piping 'yes' interactively is brittle, deleting hooks drops deterministic guards, and mixing PR review instructions into CLAUDE.md conflates scopes.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      B: "MIS-CI-02",
      C: "MIS-CI-01",
      D: "MIS-CI-01",
    },
    primaryConceptId: "d3.ci.headless_print_and_json_schema",
    secondaryConceptIds: ["d3.ci.turn_and_budget_caps", "d3.ci.system_prompt_flags_and_review_md"],
    taskStatementId: "3.6",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/headless",
      "https://code.claude.com/docs/en/github-actions",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-6-5-02",
    correctOption: "B",
    winningRationale:
      "Reducing false positives in automated code review requires explicit report-vs-skip rules anchored to severity tiers, 2–4 targeted few-shot examples demonstrating ambiguous judgment calls, and temporarily disabling noisy categories while tuning them—never vague prose instructions.",
    distractorRationales: {
      A: "Incorrect (DA-1): Vague conservatism phrases leave the boundary between style nit and real defect undefined and barely shift precision.",
      B: "Correct: Explicit report/skip criteria, code-anchored severities, targeted few-shot examples, and noisy-category triage raise signal-to-noise cleanly.",
      C: "Incorrect (DA-3): Truncating output length hides useful evidence on real bugs without teaching the reviewer what to skip.",
      D: "Incorrect (DA-6): Blindly hiding medium findings discards legitimate bugs while never addressing underlying dismissal patterns.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-PROMPT-01",
      C: "MIS-PROMPT-01",
      D: "MIS-PROMPT-02",
    },
    primaryConceptId: "d4.prompting.explicit_report_skip_criteria",
    secondaryConceptIds: [
      "d4.fewshot.targeted_ambiguous_examples",
      "d4.prompting.noisy_category_triage",
    ],
    taskStatementId: "4.1",
    examDomain: "D4",
    sourceRefs: [
      "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/multishot-prompting",
      "https://platform.claude.com/docs/en/test-and-evaluate/develop-tests",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-6-5-03",
    correctOption: "C",
    winningRationale:
      "Authors carry confirmation bias into self-review. Running an independent fresh reviewer session with dedicated per-file and cross-file passes catches both local bugs and interface mismatches, while supplying prior PR findings explicitly deduplicates repeat pushes.",
    distractorRationales: {
      A: "Incorrect (DA-5): Same-session self-review rationalizes its own bugs, and wiping review threads destroys developer audit history.",
      B: "Incorrect (DA-7): Brute-forcing consensus votes inside the authoring context still shares original blind spots and wastes tokens.",
      C: "Correct: Fresh independent review, per-file plus cross-file passes, and prior-finding deduplication maximize defect recall with zero duplicate spam.",
      D: "Incorrect (DA-6): Skipping the cross-file pass misses multi-module mismatches, and omitting prior findings recreates duplicate comments.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-REVIEW-01",
      B: "MIS-REVIEW-02",
      D: "MIS-CI-03",
    },
    primaryConceptId: "d4.review.independent_fresh_reviewer",
    secondaryConceptIds: [
      "d4.review.per_file_and_cross_file_passes",
      "d3.ci.independent_review_and_deduplication",
    ],
    taskStatementId: "4.6",
    examDomain: "D4",
    sourceRefs: [
      "https://www.anthropic.com/engineering/building-effective-agents",
      "https://code.claude.com/docs/en/github-actions",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-6-5-04",
    correctOption: "D",
    winningRationale:
      "Latency requirements split CI workloads cleanly: blocking pre-merge checks require synchronous responses, whereas non-blocking overnight sweeps over 1,800 files fit Message Batches API—correlated out of order via custom_id, retried selectively for failures only, and tuned on a small sync sample before launching the batch.",
    distractorRationales: {
      A: "Incorrect (DA-7): Message Batches API is asynchronous and unsuitable for blocking pre-merge gates that developers wait on interactively.",
      B: "Incorrect (DA-7): Running 1,800 unrelated files synchronously on every PR blocks merges and saturates CI compute needlessly.",
      C: "Incorrect (DA-6): Tying overnight audits to a manual laptop session with no correlation IDs breaks repeatability and loses failed files.",
      D: "Correct: Synchronous pre-merge gates paired with custom_id-keyed Message Batches overnight sweeps match latency SLA to execution model.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-BATCH-01",
      B: "MIS-BATCH-01",
      C: "MIS-BATCH-02",
    },
    primaryConceptId: "d4.batch.sync_vs_batch_latency_fit",
    secondaryConceptIds: [
      "d4.batch.custom_id_correlation_selective_retry",
      "d4.batch.pre_batch_sync_sample_refinement",
    ],
    taskStatementId: "4.5",
    examDomain: "D4",
    sourceRefs: [
      "https://platform.claude.com/docs/en/build-with-claude/batch-processing",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
];
