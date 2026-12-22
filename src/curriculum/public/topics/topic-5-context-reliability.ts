import type { TopicPublic } from "@/curriculum/schema";

export const topic: TopicPublic = {
  topicId: "topic-5-context-reliability",
  sortOrder: 5,
  slug: "context-reliability",
  title: "Context Management & Reliability",
  subtitle:
    "Sliding windows & tool-definition overhead (v1.2), explicit escalation triggers, multi-agent error propagation, codebase memory, and provenance.",
  examDomain: "D5",
  weightPercent: 15,
  lessonIds: ["lesson-5-1", "lesson-5-2", "lesson-5-3", "lesson-5-4", "lesson-5-5", "lesson-5-6"],
  blueprintVersion: "1.2",
  status: "verified",
};
