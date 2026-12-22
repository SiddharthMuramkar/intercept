import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-5-1",
  topicId: "topic-5-context-reliability",
  sortOrder: 1,
  slug: "conversation-context-preservation",
  title: "Manage conversation context, sliding windows, and tool-definition overhead",
  subtitle:
    "Pin exact transactional facts outside summarized history, trim bloated tool outputs, counter lost-in-the-middle recall decay, and bound sliding windows plus tool-definition context (v1.2).",
  estimatedMinutes: 9,
  examDomain: "D5",
  taskStatementId: "5.1",
  taskStatementIds: ["5.1"],
  examScenarioId: "S1",
  primaryConceptIds: [
    "d5.context.pinned_case_facts_block",
    "d5.context.tool_output_trimming_and_summaries",
    "d5.context.lost_in_the_middle_ordering",
    "d5.context.sliding_windows_and_tool_overhead",
  ],
  widgetEngineId: "context-window-budgeter",
  testItemIds: ["item-test-5-1-01", "item-test-5-1-02", "item-test-5-1-03", "item-test-5-1-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
