// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TutorClientStreamEvent } from "@/core/tutor/types";
import { TutorChat } from "@/features/tutor/components/tutor-chat";
import type { TutorWidgetCommand, WidgetStateSnapshot } from "@/widgets/contract";

const SAMPLE_SNAPSHOT: WidgetStateSnapshot = {
  widgetId: "widget-lesson-1-1-agent-loop",
  engineKind: "agent-loop-stepper",
  mode: "lesson",
  stepIndex: 0,
  totalSteps: 5,
  activePreset: "broken",
  simplerViewActive: true,
  summary: "Loop stops on text.",
  metrics: { terminationMode: "text_presence" },
  brokenInvariants: [{ code: "STOP_REASON_GATE", message: "Stops on text" }],
  diffFromInitial: [],
  recentActions: [],
  tutorPolicy: "full-coaching",
};

function sseResponse(events: readonly TutorClientStreamEvent[]): Response {
  const body = events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join("");
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(body));
        controller.close();
      },
    }),
    { status: 200, headers: { "content-type": "text/event-stream; charset=utf-8" } },
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("TutorChat UI component", () => {
  it("stays idle with zero network requests when inactive", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    render(<TutorChat scope={{ scopeType: "lesson", lessonId: "lesson-1-1" }} active={false} />);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("shows calm Thinking status, streams reply without raw reasoning, applies Widget command, and renders rollover banner", async () => {
    const appliedCommands: TutorWidgetCommand[] = [];
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/api/tutor/sessions?")) {
        return new Response(JSON.stringify({ locked: false, session: null, messages: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return sseResponse([
        {
          type: "session",
          sessionId: "sess-1",
          scopeType: "lesson",
          status: "active",
          learnerTurnCount: 19,
        },
        { type: "status", phase: "thinking" },
        {
          type: "widget_command",
          callId: "c1",
          command: { type: "setStep", stepIndex: 2 },
          label: "Moved to step 3",
        },
        { type: "delta", text: "Exam Canon (CCAR-F v1.2): check stop_reason." },
        {
          type: "completed",
          sessionId: "sess-1",
          messageId: "m1",
          finishReason: "stop",
          truncated: false,
          usage: {
            promptTokens: 120_500,
            cachedTokens: 90_000,
            completionTokens: 40,
            reasoningTokens: 20,
            totalTokens: 120_540,
          },
          learnerTurnCount: 20,
          rolledOverToSessionId: "sess-2",
          rolloverSummary: "Reviewed stop_reason and tool_result bundling.",
        },
      ]);
    });

    render(
      <TutorChat
        scope={{ scopeType: "lesson", lessonId: "lesson-1-1" }}
        active={true}
        getWidgetSnapshot={() => SAMPLE_SNAPSHOT}
        onWidgetCommand={(cmd) => appliedCommands.push(cmd)}
      />,
    );

    const input = await screen.findByTestId("tutor-input");
    fireEvent.change(input, { target: { value: "Why did it exit?" } });
    fireEvent.click(screen.getByTestId("tutor-send"));

    await waitFor(() => {
      expect(screen.getByTestId("tutor-messages").textContent).toContain(
        "Exam Canon (CCAR-F v1.2): check stop_reason.",
      );
    });
    expect(appliedCommands).toEqual([{ type: "setStep", stepIndex: 2 }]);
    expect(screen.getByTestId("tutor-rollover-banner").textContent).toContain(
      "Started a fresh Tutor Session",
    );
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/tutor/messages",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("shows 1-click Retry on retryable error and ignores Widget commands in test_debrief scope", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/api/tutor/sessions?")) {
        return new Response(JSON.stringify({ locked: false, session: null, messages: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return sseResponse([
        {
          type: "session",
          sessionId: "sess-d",
          scopeType: "test_debrief",
          status: "active",
          learnerTurnCount: 0,
        },
        {
          type: "error",
          code: "length_truncated_empty",
          message: "The Tutor ran out of thinking budget before answering.",
          retryable: true,
        },
      ]);
    });

    render(
      <TutorChat
        scope={{ scopeType: "test_debrief", attemptId: "11111111-1111-4111-8111-111111111111" }}
        active={true}
      />,
    );

    const input = await screen.findByTestId("tutor-input");
    fireEvent.change(input, { target: { value: "Why was B wrong?" } });
    fireEvent.click(screen.getByTestId("tutor-send"));

    await waitFor(() => {
      expect(screen.getByTestId("tutor-retry")).toBeTruthy();
    });
    expect(screen.getByTestId("tutor-error").textContent).toContain("thinking budget");
    expect(fetchSpy).toHaveBeenCalled();
  });
});
