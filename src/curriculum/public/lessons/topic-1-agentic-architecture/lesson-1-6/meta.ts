import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-1-6",
  topicId: "topic-1-agentic-architecture",
  sortOrder: 6,
  slug: "task-decomposition-strategies",
  title: "Design task decomposition strategies for complex workflows",
  subtitle:
    "Match decomposition shape to work structure: fixed prompt chaining for predictable multi-aspect work, adaptive exploration for open investigations, and per-file plus cross-file passes for large reviews.",
  estimatedMinutes: 8,
  examDomain: "D1",
  taskStatementId: "1.6",
  taskStatementIds: ["1.6"],
  examScenarioId: "S2",
  primaryConceptIds: [
    "d1.decomposition.prompt_chaining_pipelines",
    "d1.decomposition.adaptive_open_investigation",
    "d1.decomposition.multipass_code_review_split",
  ],
  widgetEngineId: "orchestration-graph-lab",
  testItemIds: ["item-test-1-6-01", "item-test-1-6-02", "item-test-1-6-03", "item-test-1-6-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
