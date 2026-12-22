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

  it("renders at most 3 calm Up Next action cards linking directly to /drills or /learn#lesson-widget", () => {
    const overview = computeRoadmapOverview([]);
    render(
      <RoadmapView
        overview={overview}
        upNextCards={[
          {
            id: "regressed:MIS-LOOP-01",
            kind: "regressed_misconception",
            priorityTier: 1,
            title: "Branch on stop_reason",
            reason: "Regressed flag",
            metaLabel: "D1 · Regressed",
            ctaLabel: "Open Widget Refresher",
            href: "/learn/lesson-1-1#lesson-widget",
          },
          {
            id: "scenario:S4",
            kind: "unpracticed_scenario",
            priorityTier: 4,
            title: "Scenario 4: Developer Productivity with Claude",
            reason: "0 official samples",
            metaLabel: "S4 · 0 official samples",
            ctaLabel: "Drill S4 (5 items)",
            href: "/drills?scenario=S4&mode=quick_5",
          },
          {
            id: "scenario:S6",
            kind: "unpracticed_scenario",
            priorityTier: 4,
            title: "Scenario 6: Structured Data Extraction",
            reason: "0 official samples",
            metaLabel: "S6 · 0 official samples",
            ctaLabel: "Drill S6 (5 items)",
            href: "/drills?scenario=S6&mode=quick_5",
          },
          {
            id: "scenario:S1",
            kind: "unpracticed_scenario",
            priorityTier: 4,
            title: "Should be capped",
            reason: "Overflow",
            metaLabel: "S1",
            ctaLabel: "Drill S1",
            href: "/drills?scenario=S1&mode=quick_5",
          },
        ]}
      />,
    );

    expect(screen.getAllByTestId(/^up-next-card-/)).toHaveLength(3);
    expect(screen.getByRole("link", { name: "Open Widget Refresher" }).getAttribute("href")).toBe(
      "/learn/lesson-1-1#lesson-widget",
    );
    expect(screen.getByRole("link", { name: "Drill S4 (5 items)" }).getAttribute("href")).toBe(
      "/drills?scenario=S4&mode=quick_5",
    );
    expect(screen.queryByText("Should be capped")).toBeNull();
  });
});
