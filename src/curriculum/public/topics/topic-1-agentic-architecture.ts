import type { TopicPublic } from "@/curriculum/schema";

export const topic: TopicPublic = {
  topicId: "topic-1-agentic-architecture",
  sortOrder: 1,
  slug: "agentic-architecture",
  title: "Agentic Architecture & Orchestration",
  subtitle:
    "Agent loops, coordinator-subagent delegation, isolated context passing, deterministic hooks, and session management.",
  examDomain: "D1",
  weightPercent: 27,
  lessonIds: [
    "lesson-1-1",
    "lesson-1-2",
    "lesson-1-3",
    "lesson-1-4",
    "lesson-1-5",
    "lesson-1-6",
    "lesson-1-7",
  ],
  blueprintVersion: "1.2",
  status: "verified",
};
