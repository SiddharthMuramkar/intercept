import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-4-5-01",
    correctOption: "A",
    winningRationale:
      "Message Batches trades latency guarantees (up to 24-hour window, no SLA, single-turn only) for lower async cost class. Blocking pre-merge gates and multi-turn tool calls belong on the Sync API, while overnight bulk scans fit Batches.",
    distractorRationales: {
      A: "Correct: Matching each workload to its latency and turn-shape requirement prevents blocked PR merges while capturing async batch benefits.",
      B: "Incorrect (DA-2): Sizing blocking CI workflows around typical completion ignores the no-SLA 24-hour max window.",
      C: "Incorrect (DA-7): Routing a blocking gate to Batches stalls developers while forfeiting async benefits on overnight work.",
      D: "Incorrect (DA-6): Message Batches does not support pausing mid-request for interactive multi-turn client tool loops.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      B: "MIS-BATCH-01",
      C: "MIS-BATCH-01",
      D: "MIS-BATCH-01",
    },
    primaryConceptId: "d4.batch.sync_vs_batch_latency_fit",
    secondaryConceptIds: ["d4.batch.sla_submission_cadence"],
    taskStatementId: "4.5",
    examDomain: "D4",
    sourceRefs: [
      "https://platform.claude.com/docs/en/build-with-claude/batch-processing",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-4-5-02",
    correctOption: "C",
    winningRationale:
      "SLA planning must use the full 24-hour maximum processing window plus retry buffer: 4h cadence + 24h max window + 2h retry buffer equals the 30-hour deadline.",
    distractorRationales: {
      A: "Incorrect (DA-2): Historical averages do not create a latency SLA; a 24h cadence yields up to 50h turnaround.",
      B: "Incorrect (DA-2): A 12h cadence plus 24h max window already reaches 36h before retries even start.",
      C: "Correct: 4h + 24h + 2h = 30h keeps worst-case completion inside the SLA commitment.",
      D: "Incorrect (DA-7): Weekly submission misses the 30-hour contract completely.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      A: "MIS-BATCH-01",
      B: "MIS-BATCH-01",
      D: "MIS-BATCH-01",
    },
    primaryConceptId: "d4.batch.sla_submission_cadence",
    secondaryConceptIds: ["d4.batch.sync_vs_batch_latency_fit"],
    taskStatementId: "4.5",
    examDomain: "D4",
    sourceRefs: ["https://platform.claude.com/docs/en/build-with-claude/batch-processing"],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-4-5-03",
    correctOption: "D",
    winningRationale:
      "Batch `.jsonl` outputs arrive out of order, so zipping by array index silently corrupts records. Correlating by `custom_id`, selectively retrying only failed IDs, and chunking oversized inputs eliminates both data corruption and wasted rework.",
    distractorRationales: {
      A: "Incorrect (DA-6): Input sorting never makes asynchronous `.jsonl` output preserve submission order.",
      B: "Incorrect (DA-7): Resubmitting 19,940 succeeded items wastes huge effort on already-completed work.",
      C: "Incorrect (DA-6): Retrying context-exceeded documents unchanged guarantees repeated failures.",
      D: "Correct: Keying by `custom_id` fixes correlation while targeted retry plus chunking handles both failure classes cleanly.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-BATCH-02",
      B: "MIS-BATCH-02",
      C: "MIS-BATCH-02",
    },
    primaryConceptId: "d4.batch.custom_id_correlation_selective_retry",
    secondaryConceptIds: ["d4.batch.pre_batch_sync_sample_refinement"],
    taskStatementId: "4.5",
    examDomain: "D4",
    sourceRefs: [
      "https://platform.claude.com/docs/en/build-with-claude/batch-processing",
      "https://platform.claude.com/docs/en/api/http/messages/batches?version=2026-10-21",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-4-5-04",
    correctOption: "B",
    winningRationale:
      "Refining prompts and schemas synchronously on a small representative sample catches formatting ambiguities and prompt bugs in seconds before queueing 40,000 async requests.",
    distractorRationales: {
      A: "Incorrect (DA-2): Splitting an unvalidated prompt across four batches still burns all 40,000 items on broken instructions.",
      B: "Correct: Small synchronous sample validation protects turnaround time and rework before launching bulk async runs.",
      C: "Incorrect (DA-1): Self-reporting instructions do not replace inspecting real extraction output beforehand.",
      D: "Incorrect (DA-7): Permanently running bulk overnight jobs synchronously forfeits Message Batches benefits.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-BATCH-02",
      C: "MIS-BATCH-02",
      D: "MIS-BATCH-01",
    },
    primaryConceptId: "d4.batch.pre_batch_sync_sample_refinement",
    secondaryConceptIds: ["d4.batch.sync_vs_batch_latency_fit"],
    taskStatementId: "4.5",
    examDomain: "D4",
    sourceRefs: [
      "https://platform.claude.com/docs/en/build-with-claude/batch-processing",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
];
