// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { RoadmapView } from "@/components/roadmap-view";
import { CCAR_F_EXAM_GUIDE_PDF_URL, computeRoadmapOverview } from "@/core/roadmap/topics";

afterEach(() => {
  cleanup();
});

describe("RoadmapView", () => {
  it("renders all 6 CCAR-F v1.2 Topics, completion indicators, official PDF link, and open navigation with no baseline diagnostic gate", () => {
    const overview = computeRoadmapOverview([
      {
        topicId: "topic-1-agentic-architecture",
        lessonId: "lesson-1-1",
        status: "completed",
      },
    ]);

    render(<RoadmapView overview={overview} />);

    expect(
      screen.getByRole("heading", { name: "Claude Certified Architect – Foundations" }),
    ).toBeTruthy();
    expect(screen.getByTestId("overall-completion").textContent).toContain("1 / 36 Lessons");

    for (let i = 1; i <= 6; i += 1) {
      expect(screen.getByTestId(`topic-card-${i}`)).toBeTruthy();
    }

    const pdfLink = screen.getByTestId("exam-guide-pdf-link");
    expect(pdfLink.getAttribute("href")).toBe(CCAR_F_EXAM_GUIDE_PDF_URL);
    expect(pdfLink.getAttribute("target")).toBe("_blank");

    const openTopicLinks = screen.getAllByRole("link", { name: /Open Topic/i });
    expect(openTopicLinks).toHaveLength(6);
  });
});
