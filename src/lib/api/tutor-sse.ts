import type { TutorClientStreamEvent } from "@/core/tutor/types";

function stripReasoningKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripReasoningKeys);
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === "reasoning_content" || k === "reasoningContent") {
        continue;
      }
      out[k] = stripReasoningKeys(v);
    }
    return out;
  }
  return value;
}

export function formatSseEvent(event: TutorClientStreamEvent): string {
  const safePayload = stripReasoningKeys(event);
  return `event: ${event.type}\ndata: ${JSON.stringify(safePayload)}\n\n`;
}

export const SSE_RESPONSE_HEADERS = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  Connection: "keep-alive",
  "X-Accel-Buffering": "no",
} as const;

export function createTutorSseResponse(
  initialEvents: readonly TutorClientStreamEvent[],
  iterator: AsyncGenerator<TutorClientStreamEvent>,
  abortController: AbortController,
): Response {
  const encoder = new TextEncoder();
  let closed = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const safeEnqueue = (event: TutorClientStreamEvent) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(formatSseEvent(event)));
        } catch {
          closed = true;
          abortController.abort();
        }
      };

      try {
        for (const ev of initialEvents) {
          safeEnqueue(ev);
        }

        while (!closed) {
          const next = await iterator.next();
          if (next.done) {
            break;
          }
          safeEnqueue(next.value);
        }
      } catch {
        if (!closed && !abortController.signal.aborted) {
          safeEnqueue({
            type: "error",
            code: "stream_error",
            message: "The Tutor stream ended unexpectedly. Please retry.",
            retryable: true,
          });
        }
      } finally {
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // Stream already closed by client disconnect.
          }
        }
        await iterator.return(undefined).catch(() => undefined);
      }
    },
    cancel() {
      closed = true;
      abortController.abort();
      void iterator.return(undefined).catch(() => undefined);
    },
  });

  return new Response(stream, {
    status: 200,
    headers: SSE_RESPONSE_HEADERS,
  });
}
