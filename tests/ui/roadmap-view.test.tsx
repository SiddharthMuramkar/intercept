// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { RoadmapView } from "@/components/roadmap-view";
import { READINESS_DISCLAIMER } from "@/core/mock-exam/constants";
import type { ReadinessSnapshot } from "@/core/mock-exam/scoring";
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

  it("renders live Simulated Readiness states: pre-sitting, partial, and verified with trend, Stale badge, and disclaimer", () => {
    const overview = computeRoadmapOverview([]);
    const unverified: ReadinessSnapshot = {
      coverage: { state: "unverified", label: "Unverified — take a Strict Mock Exam" },
      testedScenarioIds: [],
      uniqueStrictItemCount: 0,
      latestStrictSessionId: null,
      latestScore: null,
      latestStrictFinalizedAt: null,
      blueprintVersion: null,
      trend: null,
      history: [],
      weightedRetention: null,
      staleness: { isStale: false, reasons: [], badgeLabel: null },
      disclaimer: READINESS_DISCLAIMER,
    };

    const { rerender } = render(<RoadmapView overview={overview} readiness={unverified} />);
    expect(screen.getByTestId("roadmap-readiness-coverage").textContent).toBe(
      "Unverified — take a Strict Mock Exam",
    );
    expect(screen.getByTestId("roadmap-readiness-disclaimer").textContent).toBe(
      READINESS_DISCLAIMER,
    );
    expect(screen.queryByTestId("roadmap-readiness-stale-badge")).toBeNull();

    const partial: ReadinessSnapshot = {
      ...unverified,
      coverage: { state: "partial", label: "4 of 6 Exam Scenarios tested" },
      testedScenarioIds: ["S1", "S2", "S3", "S5"],
      uniqueStrictItemCount: 60,
      latestStrictSessionId: "s1",
      latestScore: 680,
      latestStrictFinalizedAt: "2026-12-01T12:00:00Z",
      blueprintVersion: "1.2",
    };
    rerender(<RoadmapView overview={overview} readiness={partial} />);
    expect(screen.getByTestId("roadmap-readiness-score").textContent).toContain("680");
    expect(screen.getByTestId("roadmap-readiness-coverage").textContent).toBe(
      "4 of 6 Exam Scenarios tested",
    );

    const verifiedStale: ReadinessSnapshot = {
      ...partial,
      coverage: { state: "verified", label: "All 6 Exam Scenarios verified (120 unseen items)" },
      testedScenarioIds: ["S1", "S2", "S3", "S4", "S5", "S6"],
      uniqueStrictItemCount: 120,
      latestStrictSessionId: "s2",
      latestScore: 760,
      trend: { previousScore: 680, delta: 80, direction: "up" },
      staleness: { isStale: true, reasons: ["older_than_14_days"], badgeLabel: "Stale" },
    };
    rerender(<RoadmapView overview={overview} readiness={verifiedStale} />);
    expect(screen.getByTestId("roadmap-readiness-score").textContent).toContain("760");
    expect(screen.getByTestId("roadmap-readiness-coverage").textContent).toBe(
      "All 6 Exam Scenarios verified (120 unseen items)",
    );
    expect(screen.getByTestId("roadmap-readiness-trend").textContent).toContain("+80");
    expect(screen.getByTestId("roadmap-readiness-stale-badge").textContent).toBe("Stale");
    expect(screen.getByTestId("roadmap-readiness-card-stale-badge").textContent).toBe("Stale");
  });
});
