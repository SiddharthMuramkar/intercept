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

export interface TutorSseLifecycleHooks {
  readonly onEvent?: (event: TutorClientStreamEvent) => void | Promise<void>;
  readonly onFinalize?: (outcome: {
    readonly completed: boolean;
    readonly errorCode: string | null;
    readonly aborted: boolean;
    readonly streamedAnyText: boolean;
    readonly threw: boolean;
  }) => void | Promise<void>;
}

export function createTutorSseResponse(
  initialEvents: readonly TutorClientStreamEvent[],
  iterator: AsyncGenerator<TutorClientStreamEvent>,
  abortController: AbortController,
  hooks?: TutorSseLifecycleHooks,
): Response {
  const encoder = new TextEncoder();
  let closed = false;
  let finalized = false;
  let completed = false;
  let errorCode: string | null = null;
  let streamedAnyText = false;
  let threw = false;

  const finalizeOnce = async () => {
    if (finalized) return;
    finalized = true;
    try {
      await hooks?.onFinalize?.({
        completed,
        errorCode,
        aborted: abortController.signal.aborted,
        streamedAnyText,
        threw,
      });
    } catch {
      // Never throw unhandled errors from stream teardown.
    }
  };

  const observeEvent = async (event: TutorClientStreamEvent) => {
    if (event.type === "delta") {
      streamedAnyText = true;
    } else if (event.type === "completed") {
      completed = true;
    } else if (event.type === "error") {
      errorCode = event.code;
    }
    try {
      await hooks?.onEvent?.(event);
    } catch {
      // Observers never break SSE delivery.
    }
  };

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
          await observeEvent(ev);
          safeEnqueue(ev);
        }

        while (!closed) {
          const next = await iterator.next();
          if (next.done) {
            break;
          }
          await observeEvent(next.value);
          safeEnqueue(next.value);
        }
      } catch {
        threw = true;
        if (!closed && !abortController.signal.aborted) {
          const errEv: TutorClientStreamEvent = {
            type: "error",
            code: "stream_error",
            message: "The Tutor stream ended unexpectedly. Please retry.",
            retryable: true,
          };
          await observeEvent(errEv);
          safeEnqueue(errEv);
        }
      } finally {
        await iterator.return(undefined).catch(() => undefined);
        await finalizeOnce();
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // Stream already closed by client disconnect.
          }
        }
      }
    },
    cancel() {
      closed = true;
      abortController.abort();
      void iterator
        .return(undefined)
        .catch(() => undefined)
        .finally(() => {
          void finalizeOnce();
        });
    },
  });

  return new Response(stream, {
    status: 200,
    headers: SSE_RESPONSE_HEADERS,
  });
}
