// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TutorChat } from "@/features/tutor/components/tutor-chat";

describe("TutorChat calm quota & degraded-AI banners", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders a calm degraded-AI banner immediately when GET /api/tutor/sessions reports paused global breaker", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              locked: false,
              session: null,
              messages: [],
              aiStatus: {
                state: "paused",
                reason: "budget_exhausted",
                resetAtIso: "2026-12-23T00:00:00.000Z",
                retryAfterSeconds: 7200,
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          ),
      ),
    );

    render(<TutorChat scope={{ scopeType: "lesson", lessonId: "lesson-1-1" }} active={true} />);

    const banner = await waitFor(() => screen.getByTestId("ai-status-banner"));
    expect(banner.getAttribute("data-ai-code")).toBe("global_ai_budget_exhausted");
    expect(banner.textContent).toContain("00:00 UTC");
    expect(banner.textContent).toContain("Lessons");
    expect(banner.textContent).toContain("Learner Memory");
    expect(banner.textContent).not.toMatch(/\b(503|429|409|402)\b/);
  });

  it("renders a calm soft-shed informational banner when background summaries are deferred", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              locked: false,
              session: null,
              messages: [],
              aiStatus: {
                state: "soft_shed",
                reason: "budget_soft_shed",
                resetAtIso: "2026-12-23T00:00:00.000Z",
                retryAfterSeconds: null,
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          ),
      ),
    );

    render(<TutorChat scope={{ scopeType: "lesson", lessonId: "lesson-1-1" }} active={true} />);

    const banner = await waitFor(() => screen.getByTestId("ai-status-banner"));
    expect(banner.getAttribute("data-ai-code")).toBe("global_ai_soft_shed");
    expect(banner.getAttribute("data-ai-tone")).toBe("info");
    expect(banner.textContent).toContain("00:00 UTC");
  });
});
