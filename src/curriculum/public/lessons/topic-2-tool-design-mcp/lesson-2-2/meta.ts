import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-2-2",
  topicId: "topic-2-tool-design-mcp",
  sortOrder: 2,
  slug: "structured-mcp-error-responses",
  title: "Implement structured error responses for MCP tools",
  subtitle:
    "Separate MCP isError failures from valid empty results, return errorCategory and isRetryable metadata, and retry transient errors locally before escalating.",
  estimatedMinutes: 8,
  examDomain: "D2",
  taskStatementId: "2.2",
  taskStatementIds: ["2.2"],
  examScenarioId: "S1",
  primaryConceptIds: [
    "d2.errors.mcp_is_error_signaling",
    "d2.errors.structured_error_taxonomy",
    "d2.errors.empty_result_vs_access_failure",
    "d2.errors.bounded_local_retry_propagation",
  ],
  widgetEngineId: "mcp-protocol-inspector",
  testItemIds: ["item-test-2-2-01", "item-test-2-2-02", "item-test-2-2-03", "item-test-2-2-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
