import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-1-4",
  topicId: "topic-1-agentic-architecture",
  sortOrder: 4,
  slug: "multi-step-enforcement-and-handoffs",
  title: "Implement multi-step workflows with enforcement and handoff patterns",
  subtitle:
    "Replace probabilistic prompt reminders with programmatic prerequisite gates, decompose multi-concern requests cleanly, and assemble structured handoffs for human agents without transcripts.",
  estimatedMinutes: 8,
  examDomain: "D1",
  taskStatementId: "1.4",
  taskStatementIds: ["1.4"],
  examScenarioId: "S1",
  primaryConceptIds: [
    "d1.workflows.programmatic_prerequisite_gates",
    "d1.workflows.multi_concern_decomposition",
    "d1.workflows.structured_human_handoff",
  ],
  widgetEngineId: "hook-lifecycle-sandbox",
  testItemIds: ["item-test-1-4-01", "item-test-1-4-02", "item-test-1-4-03", "item-test-1-4-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
