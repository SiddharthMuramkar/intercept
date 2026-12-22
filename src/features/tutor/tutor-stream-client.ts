/**
 * Framework-free client SSE parser & stream consumer for `/api/tutor/messages`.
 * Defense-in-depth: strips any `reasoning_content` / `reasoningContent` property if present.
 */

import type { TutorClientStreamEvent } from "@/core/tutor/types";

function stripReasoning(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripReasoning);
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === "reasoning_content" || k === "reasoningContent") {
        continue;
      }
      out[k] = stripReasoning(v);
    }
    return out;
  }
  return value;
}

export function parseSseBuffer(buffer: string): {
  readonly events: TutorClientStreamEvent[];
  readonly remainder: string;
} {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const blocks = normalized.split("\n\n");
  const remainder = blocks.pop() ?? "";
  const events: TutorClientStreamEvent[] = [];

  for (const block of blocks) {
    if (!block.trim()) continue;
    const dataLines: string[] = [];
    for (const line of block.split("\n")) {
      if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length === 0) continue;
    const rawJson = dataLines.join("\n");
    try {
      const parsed = stripReasoning(JSON.parse(rawJson)) as TutorClientStreamEvent;
      if (parsed && typeof parsed === "object" && typeof parsed.type === "string") {
        events.push(parsed);
      }
    } catch {
      // Ignore malformed keepalive or partial SSE comment frame.
    }
  }

  return { events, remainder };
}

export async function consumeTutorSseStream(
  response: Response,
  onEvent: (event: TutorClientStreamEvent) => void,
): Promise<void> {
  if (!response.body) {
    throw new Error("Tutor stream response contained no body.");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parsed = parseSseBuffer(buffer);
      buffer = parsed.remainder;
      for (const event of parsed.events) {
        onEvent(event);
      }
    }
    buffer += decoder.decode();
    if (buffer.trim().length > 0) {
      const tail = parseSseBuffer(`${buffer}\n\n`);
      for (const event of tail.events) {
        onEvent(event);
      }
    }
  } finally {
    reader.releaseLock();
  }
}
