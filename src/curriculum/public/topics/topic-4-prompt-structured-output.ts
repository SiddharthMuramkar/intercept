import type { TopicPublic } from "@/curriculum/schema";

export const topic: TopicPublic = {
  topicId: "topic-4-prompt-structured-output",
  sortOrder: 4,
  slug: "prompt-structured-output",
  title: "Prompt Engineering & Structured Output",
  subtitle:
    "Explicit precision criteria, targeted few-shot examples, tool-use JSON schemas, validation retry loops, Message Batches, and multi-pass review.",
  examDomain: "D4",
  weightPercent: 20,
  lessonIds: ["lesson-4-1", "lesson-4-2", "lesson-4-3", "lesson-4-4", "lesson-4-5", "lesson-4-6"],
  blueprintVersion: "1.2",
  status: "verified",
};
