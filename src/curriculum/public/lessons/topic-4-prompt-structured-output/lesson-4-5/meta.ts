import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-4-5",
  topicId: "topic-4-prompt-structured-output",
  sortOrder: 5,
  slug: "batch-processing-strategies",
  title: "Design efficient batch processing strategies",
  subtitle:
    "Separate blocking and multi-turn workflows on the Sync API from async Message Batches workloads with SLA cadence planning, custom_id correlation, and selective retries.",
  estimatedMinutes: 8,
  examDomain: "D4",
  taskStatementId: "4.5",
  taskStatementIds: ["4.5"],
  examScenarioId: "S4",
  primaryConceptIds: [
    "d4.batch.sync_vs_batch_latency_fit",
    "d4.batch.sla_submission_cadence",
    "d4.batch.custom_id_correlation_selective_retry",
    "d4.batch.pre_batch_sync_sample_refinement",
  ],
  widgetEngineId: "batch-vs-realtime-calculator",
  testItemIds: ["item-test-4-5-01", "item-test-4-5-02", "item-test-4-5-03", "item-test-4-5-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
