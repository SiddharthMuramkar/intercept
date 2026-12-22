// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TutorCitation } from "@/core/rag/types";
import { OFFICIAL_EXAM_GUIDE_V1_2_URL } from "@/curriculum/registries";
import { CitationBadges } from "@/features/tutor/components/citation-badges";
import { TutorChat } from "@/features/tutor/components/tutor-chat";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("CitationBadges & TutorChat RAG citations UI", () => {
  it("renders clickable Exam Guide v1.2, Cached Official Docs, and Live Web badges with verification dates and rel='noopener noreferrer'", () => {
    const citations: TutorCitation[] = [
      {
        id: "exam-guide:v1.2:d1",
        sourceType: "exam_guide",
        badge: "Exam Guide v1.2",
        title: "Domain 1 Overview",
        url: OFFICIAL_EXAM_GUIDE_V1_2_URL,
        verifiedAt: "2026-12-21",
      },
      {
        id: "cached:hooks",
        sourceType: "cached_official_docs",
        badge: "Cached Official Docs",
        title: "Claude Code Hooks",
        url: "https://code.claude.com/docs/en/hooks",
        verifiedAt: "2026-12-20",
      },
      {
        id: "live:mcp",
        sourceType: "live_web",
        badge: "Live Web",
        title: "MCP Specification",
        url: "https://modelcontextprotocol.io/specification/2026-07-28",
        verifiedAt: "2026-12-22",
      },
      {
        id: "evil:xss",
        sourceType: "live_web",
        badge: "Live Web",
        title: "Spoofed Link",
        url: "javascript:alert(1)",
        verifiedAt: "2026-12-22",
      },
    ];

    render(<CitationBadges citations={citations} />);

    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(3); // javascript: URL MUST NOT render as <a>!
    for (const link of links) {
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
      expect(link.getAttribute("target")).toBe("_blank");
    }

    const container = screen.getByTestId("tutor-citations");
    expect(container.textContent).toContain("Exam Guide v1.2");
    expect(container.textContent).toContain("2026-12-21");
    expect(container.textContent).toContain("Cached Official Docs");
    expect(container.textContent).toContain("2026-12-20");
    expect(container.textContent).toContain("Live Web");
    expect(container.textContent).toContain("2026-12-22");
  });

  it("hydrates persisted citations on reload from GET /api/tutor/sessions", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          locked: false,
          session: {
            tutorSessionId: "sess-h1",
            scopeType: "lesson",
            lessonId: "lesson-1-1",
            attemptId: null,
            status: "active",
            rolloverSummary: null,
            learnerTurnCount: 1,
            lastPromptTokens: 2000,
            lastActivityAt: "2026-12-22T12:00:00.000Z",
          },
          messages: [
            {
              tutorMessageId: "m1",
              seq: 1,
              role: "user",
              content: "Tell me about hooks",
              escalatedFromSimplerView: false,
              citations: [],
              finishReason: null,
              truncated: false,
              createdAt: "2026-12-22T12:00:00.000Z",
            },
            {
              tutorMessageId: "m2",
              seq: 2,
              role: "assistant",
              content: "PreToolUse blocks calls on exit code 2.",
              escalatedFromSimplerView: false,
              citations: [
                {
                  id: "cached:hooks",
                  sourceType: "cached_official_docs",
                  badge: "Cached Official Docs",
                  title: "Claude Code Hooks",
                  url: "https://code.claude.com/docs/en/hooks",
                  verifiedAt: "2026-12-21",
                },
              ],
              finishReason: "stop",
              truncated: false,
              createdAt: "2026-12-22T12:00:01.000Z",
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    render(<TutorChat scope={{ scopeType: "lesson", lessonId: "lesson-1-1" }} active={true} />);

    await waitFor(() => {
      expect(screen.getByTestId("tutor-citations").textContent).toContain("Cached Official Docs");
    });
    expect(screen.getByTestId("tutor-citations").textContent).toContain("2026-12-21");
  });
});
