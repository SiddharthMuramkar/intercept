// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryView } from "@/components/memory-view";
import type { LearnerMemoryOverview } from "@/lib/memory/memory-view-service";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const SAMPLE_OVERVIEW: LearnerMemoryOverview = {
  domains: [
    {
      examDomain: "D1",
      name: "Agentic Architecture & Orchestration",
      weightPercent: 27,
      totalConcepts: 20,
      reviewedConcepts: 3,
      dueConcepts: 1,
      bands: { unseen: 17, fragile: 1, developing: 1, solid: 1, exam_ready: 0 },
    },
  ],
  dueConcepts: [
    {
      conceptId: "d1.loop.stop_reason_control",
      title: "Branching agentic loops on stop_reason",
      examDomain: "D1",
      band: "fragile",
      retrievability: 0.62,
      accuracyEma: 0.55,
      reps: 2,
      stability: 3.1,
      dueAt: "2026-12-21T00:00:00.000Z",
      isDue: true,
      parentLessonId: "lesson-1-1",
    },
  ],
  trackedConcepts: [],
  misconceptions: [
    {
      code: "MIS-LOOP-01",
      title: "Checking assistant text instead of stop_reason",
      conceptId: "d1.loop.stop_reason_control",
      examDomain: "D1",
      remediationHint: "Branch on response.stop_reason.",
      status: "active",
      evidenceSource: "assessment",
      observationCount: 2,
      streakCount: 0,
      lastObservedAt: "2026-12-22T10:00:00.000Z",
      remediatedAt: null,
      parentLessonId: "lesson-1-1",
    },
    {
      code: "MIS-LOOP-02",
      title: "Splitting parallel tool_result blocks",
      conceptId: "d1.loop.tool_result_appending",
      examDomain: "D1",
      remediationHint: "Bundle all tool_result blocks into one user message.",
      status: "active",
      evidenceSource: "tutor_chat",
      observationCount: 1,
      streakCount: 0,
      lastObservedAt: "2026-12-22T11:00:00.000Z",
      remediatedAt: null,
      parentLessonId: "lesson-1-1",
    },
  ],
  recentSummaries: [
    {
      tutorSessionId: "00000000-0000-0000-0000-000000000010",
      scopeType: "lesson",
      lessonId: "lesson-1-1",
      examDomain: 1,
      summaryText: "Reviewed stop_reason termination rules.",
      strengths: ["Clear mental model"],
      weakSpots: [],
      recommendedNext: "Run S4 drill.",
      compactedRetry: false,
      endedAt: "2026-12-22T11:30:00.000Z",
    },
  ],
  upNextCards: [],
};

describe("MemoryView", () => {
  it("renders per-domain Mastery Bands, due Concepts, distinguished assessment vs tutor_chat badges, and fires dismiss", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith("/dismiss")) {
        return new Response(
          JSON.stringify({ code: "MIS-LOOP-02", status: "dismissed_by_learner" }),
          {
            status: 200,
            headers: { "content-type": "application/json" },
          },
        );
      }
      return new Response(
        JSON.stringify({
          ...SAMPLE_OVERVIEW,
          misconceptions: SAMPLE_OVERVIEW.misconceptions.map((m) =>
            m.code === "MIS-LOOP-02" ? { ...m, status: "dismissed_by_learner" } : m,
          ),
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<MemoryView initialOverview={SAMPLE_OVERVIEW} />);

    expect(screen.getByTestId("domain-card-D1")).toBeTruthy();
    expect(screen.getByTestId("due-concept-d1.loop.stop_reason_control")).toBeTruthy();
    expect(screen.getByTestId("evidence-badge-assessment").textContent).toContain("assessment");
    expect(screen.getByTestId("evidence-badge-tutor-chat").textContent).toContain("tutor_chat");
    expect(screen.getByTestId("session-summaries-list").textContent).toContain(
      "Reviewed stop_reason termination rules.",
    );

    fireEvent.click(screen.getByTestId("dismiss-misconception-MIS-LOOP-02"));

    await waitFor(() => {
      expect(screen.getByTestId("misconception-row-MIS-LOOP-02").getAttribute("data-status")).toBe(
        "dismissed_by_learner",
      );
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/memory/misconceptions/MIS-LOOP-02/dismiss",
      expect.objectContaining({ method: "POST" }),
    );
  });
});
