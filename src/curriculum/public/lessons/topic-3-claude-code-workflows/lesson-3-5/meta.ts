import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-3-5",
  topicId: "topic-3-claude-code-workflows",
  sortOrder: 5,
  slug: "iterative-refinement-techniques",
  title: "Apply iterative refinement techniques for progressive improvement",
  subtitle:
    "Combine concrete I/O examples, upfront TDD failure loops, the interview pattern, and batched vs sequential feedback with deterministic enforcement hooks (reusing Hook Lifecycle Sandbox).",
  estimatedMinutes: 9,
  examDomain: "D3",
  taskStatementId: "3.5",
  taskStatementIds: ["3.5"],
  examScenarioId: "S2",
  primaryConceptIds: [
    "d3.iteration.concrete_io_examples",
    "d3.iteration.test_driven_refinement",
    "d3.iteration.interview_clarification_pattern",
    "d3.iteration.batched_vs_sequential_feedback",
  ],
  widgetEngineId: "hook-lifecycle-sandbox",
  testItemIds: ["item-test-3-5-01", "item-test-3-5-02", "item-test-3-5-03", "item-test-3-5-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
