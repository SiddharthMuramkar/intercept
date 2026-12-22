import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-5-2",
  topicId: "topic-5-context-reliability",
  sortOrder: 2,
  slug: "escalation-and-ambiguity-resolution",
  title: "Design effective escalation and ambiguity resolution patterns",
  subtitle:
    "Honor explicit human requests immediately, distinguish solvable frustration from policy gaps, reject sentiment and raw confidence proxies, and disambiguate duplicate entity matches.",
  estimatedMinutes: 8,
  examDomain: "D5",
  taskStatementId: "5.2",
  taskStatementIds: ["5.2"],
  examScenarioId: "S1",
  primaryConceptIds: [
    "d5.escalation.explicit_human_and_policy_triggers",
    "d5.escalation.frustration_vs_solvable_resolution",
    "d5.escalation.unreliable_proxy_rejection",
    "d5.escalation.ambiguous_entity_disambiguation",
  ],
  widgetEngineId: "reliability-escalation-router",
  testItemIds: ["item-test-5-2-01", "item-test-5-2-02", "item-test-5-2-03", "item-test-5-2-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
