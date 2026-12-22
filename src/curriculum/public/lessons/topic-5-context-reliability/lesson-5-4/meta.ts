import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-5-4",
  topicId: "topic-5-context-reliability",
  sortOrder: 4,
  slug: "large-codebase-context-management",
  title: "Manage context effectively in large codebase exploration",
  subtitle:
    "Prevent long-session 'typical patterns' drift with isolated discovery subagents, persistent scratchpad files, phase summaries, crash-recovery manifests, and targeted /compact.",
  estimatedMinutes: 8,
  examDomain: "D5",
  taskStatementId: "5.4",
  taskStatementIds: ["5.4"],
  examScenarioId: "S4",
  primaryConceptIds: [
    "d5.exploration.context_degradation_mitigation",
    "d5.exploration.scratchpad_and_phase_summaries",
    "d5.exploration.crash_recovery_manifests",
  ],
  widgetEngineId: "context-window-budgeter",
  testItemIds: ["item-test-5-4-01", "item-test-5-4-02", "item-test-5-4-03", "item-test-5-4-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
