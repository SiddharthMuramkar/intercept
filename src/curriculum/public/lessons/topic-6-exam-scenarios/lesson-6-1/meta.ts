import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-6-1",
  topicId: "topic-6-exam-scenarios",
  sortOrder: 1,
  slug: "scenario-1-customer-support-agent",
  title: "Exam Scenario 1: Customer Support Resolution Agent",
  subtitle:
    "Synthesize D1 agentic orchestration, D2 MCP tool contracts, and D5 context plus escalation discipline into a single multi-constraint customer support resolution architecture.",
  estimatedMinutes: 10,
  examDomain: null,
  taskStatementId: null,
  taskStatementIds: ["1.1", "1.4", "1.5", "2.1", "2.2", "2.3", "5.1", "5.2"],
  examScenarioId: "S1",
  primaryConceptIds: [
    "d1.workflows.programmatic_prerequisite_gates",
    "d1.hooks.pre_tool_policy_interception",
    "d2.errors.structured_error_taxonomy",
    "d5.context.pinned_case_facts_block",
    "d5.escalation.explicit_human_and_policy_triggers",
  ],
  widgetEngineId: "hook-lifecycle-sandbox",
  testItemIds: ["item-test-6-1-01", "item-test-6-1-02", "item-test-6-1-03", "item-test-6-1-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
