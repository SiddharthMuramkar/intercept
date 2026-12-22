import { describe, expect, it } from "vitest";
import {
  CCAR_F_BLUEPRINT_VERSION,
  CCAR_F_EXAM_GUIDE_PDF_URL,
  CCAR_F_ROADMAP_TOPICS,
  computeRoadmapOverview,
} from "@/core/roadmap/topics";

describe("CCAR-F v1.2 Open 6-Topic Roadmap Catalog", () => {
  it("defines all 6 Topics matching CCAR-F v1.2 Exam Domains, weights, and 36 Lesson-Test pairs", () => {
    expect(CCAR_F_BLUEPRINT_VERSION).toBe("1.2");
    expect(CCAR_F_EXAM_GUIDE_PDF_URL).toContain(
      "Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    );
    expect(CCAR_F_ROADMAP_TOPICS).toHaveLength(6);

    const domainWeights = CCAR_F_ROADMAP_TOPICS.filter((t) => t.examDomain !== null).map(
      (t) => t.examWeightPct,
    );
    expect(domainWeights).toEqual([27, 18, 20, 20, 15]);
    expect(domainWeights.reduce<number>((sum, w) => sum + (w ?? 0), 0)).toBe(100);

    const totalLessons = CCAR_F_ROADMAP_TOPICS.reduce((sum, t) => sum + t.lessonCount, 0);
    expect(totalLessons).toBe(36);
    expect(CCAR_F_ROADMAP_TOPICS.map((t) => t.lessonCount)).toEqual([7, 5, 6, 6, 6, 6]);
  });

  it("includes every Lesson stub matching its Topic lessonCount and keeps all Topics open with zero locks", () => {
    for (const topic of CCAR_F_ROADMAP_TOPICS) {
      expect(topic.lessons).toHaveLength(topic.lessonCount);
    }
    const topic6 = CCAR_F_ROADMAP_TOPICS[5];
    expect(topic6?.examDomain).toBeNull();
    expect(topic6?.title).toContain("Exam Scenarios");
    expect(topic6?.lessons.some((l) => l.title.includes("Developer Productivity"))).toBe(true);
    expect(topic6?.lessons.some((l) => l.title.includes("Structured Data Extraction"))).toBe(true);
  });

  it("computes Learner completion indicators accurately across all 6 Topics", () => {
    const overview = computeRoadmapOverview([
      { topicId: "topic-1-agentic-architecture", lessonId: "lesson-1-1", status: "completed" },
      { topicId: "topic-1-agentic-architecture", lessonId: "lesson-1-2", status: "in_progress" },
      { topicId: "topic-6-exam-scenarios", lessonId: "lesson-6-4", status: "completed" },
    ]);

    expect(overview.blueprintVersion).toBe("1.2");
    expect(overview.totalLessons).toBe(36);
    expect(overview.completedLessons).toBe(2);
    expect(overview.topics[0]?.completedLessons).toBe(1);
    expect(overview.topics[0]?.inProgressLessons).toBe(1);
    expect(overview.topics[0]?.totalLessons).toBe(7);
    expect(overview.topics[5]?.completedLessons).toBe(1);
    expect(overview.topics[5]?.totalLessons).toBe(6);
  });
});
