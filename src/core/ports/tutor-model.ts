export interface TutorToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

export type TutorMessageRole = "system" | "user" | "assistant" | "tool";

export interface TutorWireMessage {
  role: TutorMessageRole;
  content: string | null;
  reasoning_content?: string | null;
  tool_calls?: TutorToolCall[];
  tool_call_id?: string;
}

export interface TutorToolSchema {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
    strict?: boolean;
  };
}

export interface TutorCompletionRequest {
  messages: TutorWireMessage[];
  tools?: TutorToolSchema[];
  maxCompletionTokens: number;
  responseFormat?: {
    type: "json_schema";
    json_schema: {
      name: string;
      strict: true;
      schema: Record<string, unknown>;
    };
  };
  signal?: AbortSignal;
  /** Local observability metadata — strictly never serialized onto outbound wire payloads. */
  telemetry?: {
    purpose?: "tutor_turn" | "tutor_tool_step" | "session_extraction" | "billing_probe";
    turnIndex?: number | null;
  };
}

export interface TutorUsage {
  promptTokens: number;
  cachedTokens: number;
  completionTokens: number;
  reasoningTokens: number;
  totalTokens: number;
}

export type TutorStreamEvent =
  | { type: "thinking_started" }
  | { type: "content_delta"; text: string }
  | { type: "tool_call_complete"; toolCall: TutorToolCall }
  | {
      type: "completed";
      content: string | null;
      reasoningContent: string | null;
      toolCalls: TutorToolCall[];
      finishReason: string | null;
      usage: TutorUsage | null;
    };

export interface TutorCompletionResult {
  content: string | null;
  reasoningContent: string | null;
  toolCalls: TutorToolCall[];
  finishReason: string | null;
  usage: TutorUsage | null;
  httpStatus: number;
  ttfbMs: number;
  ttltMs: number;
}

export interface TutorModelPort {
  streamCompletion(request: TutorCompletionRequest): AsyncIterable<TutorStreamEvent>;
  completeJson(request: TutorCompletionRequest): Promise<TutorCompletionResult>;
}
