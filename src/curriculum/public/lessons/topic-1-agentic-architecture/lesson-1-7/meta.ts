import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-1-7",
  topicId: "topic-1-agentic-architecture",
  sortOrder: 7,
  slug: "session-state-resumption-forking",
  title: "Manage session state, resumption, and forking",
  subtitle:
    "Use named --resume for multi-part work, branch experiments safely with fork_session without assuming disk rollback, inform resumed sessions of external edits, and start fresh with structured summaries when prior outputs go stale.",
  estimatedMinutes: 8,
  examDomain: "D1",
  taskStatementId: "1.7",
  taskStatementIds: ["1.7"],
  examScenarioId: "S2",
  primaryConceptIds: [
    "d1.sessions.named_session_resumption",
    "d1.sessions.fork_session_branching",
    "d1.sessions.modified_file_targeted_reanalysis",
    "d1.sessions.stale_state_fresh_summary",
  ],
  widgetEngineId: "orchestration-graph-lab",
  testItemIds: ["item-test-1-7-01", "item-test-1-7-02", "item-test-1-7-03", "item-test-1-7-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
