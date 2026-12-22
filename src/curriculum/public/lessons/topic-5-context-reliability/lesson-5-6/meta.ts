import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-5-6",
  topicId: "topic-5-context-reliability",
  sortOrder: 6,
  slug: "provenance-and-uncertainty-synthesis",
  title: "Preserve information provenance and handle uncertainty in multi-source synthesis",
  subtitle:
    "Preserve structured claim-source-date mappings across synthesis steps, annotate conflicting credible figures as contested instead of picking one arbitrarily, and match output format to data type.",
  estimatedMinutes: 8,
  examDomain: "D5",
  taskStatementId: "5.6",
  taskStatementIds: ["5.6"],
  examScenarioId: "S3",
  primaryConceptIds: [
    "d5.provenance.claim_source_mapping_preservation",
    "d5.provenance.temporal_conflict_annotation",
    "d5.provenance.format_matched_synthesis_rendering",
  ],
  widgetEngineId: "reliability-escalation-router",
  testItemIds: ["item-test-5-6-01", "item-test-5-6-02", "item-test-5-6-03", "item-test-5-6-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
