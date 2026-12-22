"use client";

import { RotateCcw, Send, Square } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AiStatusBanner } from "@/components/quotas/ai-status-banner";
import {
  buildQuotaErrorBanner,
  buildStatusBannerFromGlobalAi,
  isQuotaOrDegradedCode,
} from "@/core/quotas/banner-model";
import type { AiStatusBannerModel, GlobalAiStatusSummary } from "@/core/quotas/types";
import type { RetrievalFallbackNotice, TutorCitation } from "@/core/rag/types";
import type {
  PublicTutorMessage,
  PublicTutorSession,
  TutorClientStreamEvent,
  TutorModeHint,
} from "@/core/tutor/types";
import { consumeTutorSseStream } from "@/features/tutor/tutor-stream-client";
import type { TutorWidgetCommand, WidgetStateSnapshot } from "@/widgets/contract";
import { CitationBadges } from "./citation-badges";

export type TutorChatScope =
  | { readonly scopeType: "lesson"; readonly lessonId: string }
  | { readonly scopeType: "test_debrief"; readonly attemptId: string }
  | { readonly scopeType: "drill_debrief"; readonly drillId: string; readonly itemId: string }
  | { readonly scopeType: "mock_debrief"; readonly mockSessionId: string };

export interface TutorChatEscalation {
  readonly snapshot: WidgetStateSnapshot;
  readonly atMs: number;
}

interface ChatMessageItem {
  readonly id: string;
  readonly role: "user" | "assistant";
  readonly content: string;
  readonly truncated?: boolean;
  readonly escalated?: boolean;
  readonly citations?: readonly TutorCitation[];
}

interface RetryPayload {
  readonly message: string;
  readonly modeHint?: TutorModeHint;
  readonly widgetSnapshot?: WidgetStateSnapshot | null;
  readonly escalatedFromSimplerView?: boolean;
}

const STATUS_LABEL: Record<"thinking" | "running_tool" | "streaming", string> = {
  thinking: "Thinking…",
  running_tool: "Updating Widget…",
  streaming: "Writing…",
};

function scopeQueryString(scope: TutorChatScope): string {
  if (scope.scopeType === "lesson") {
    return `scopeType=lesson&lessonId=${encodeURIComponent(scope.lessonId)}`;
  }
  if (scope.scopeType === "mock_debrief") {
    return `scopeType=mock_debrief&mockSessionId=${encodeURIComponent(scope.mockSessionId)}`;
  }
  if (scope.scopeType === "drill_debrief") {
    return `scopeType=drill_debrief&drillId=${encodeURIComponent(scope.drillId)}&itemId=${encodeURIComponent(scope.itemId)}`;
  }
  return `scopeType=test_debrief&attemptId=${encodeURIComponent(scope.attemptId)}`;
}

export function TutorChat({
  scope,
  active = true,
  getWidgetSnapshot,
  onWidgetCommand,
  escalation = null,
}: {
  readonly scope: TutorChatScope;
  readonly active?: boolean;
  readonly getWidgetSnapshot?: () => WidgetStateSnapshot;
  readonly onWidgetCommand?: (command: TutorWidgetCommand) => void;
  readonly escalation?: TutorChatEscalation | null;
}) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [statusPhase, setStatusPhase] = useState<"thinking" | "running_tool" | "streaming" | null>(
    null,
  );
  const [error, setError] = useState<{
    code: string;
    message: string;
    retryable: boolean;
  } | null>(null);
  const [lastRetryPayload, setLastRetryPayload] = useState<RetryPayload | null>(null);
  const [rolloverNotice, setRolloverNotice] = useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<RetrievalFallbackNotice | null>(null);
  const [aiStatusBanner, setAiStatusBanner] = useState<AiStatusBannerModel | null>(null);
  const [turnCount, setTurnCount] = useState(0);
  const [hydrated, setHydrated] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const sentEscalationRef = useRef<number | null>(null);
  const streamDraftIdRef = useRef<string | null>(null);
  const seqCounterRef = useRef(0);

  const nextLocalId = useCallback((prefix: string) => {
    seqCounterRef.current += 1;
    return `${prefix}-${seqCounterRef.current}`;
  }, []);

  // Abort any in-flight SSE stream on unmount.
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Hydrate existing active Tutor Session lazily only when the drawer/slot is active.
  useEffect(() => {
    if (!active || hydrated) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/tutor/sessions?${scopeQueryString(scope)}`, {
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          locked?: boolean;
          session: PublicTutorSession | null;
          messages: PublicTutorMessage[];
          aiStatus?: GlobalAiStatusSummary;
        };
        if (cancelled) return;
        setAiStatusBanner(buildStatusBannerFromGlobalAi(data.aiStatus));
        if (abortRef.current || seqCounterRef.current > 0) return;
        if (data.session) {
          setSessionId(data.session.tutorSessionId);
          setTurnCount(data.session.learnerTurnCount);
          if (data.session.rolloverSummary) {
            setRolloverNotice(data.session.rolloverSummary);
          }
          setMessages(
            data.messages
              .filter(
                (m): m is PublicTutorMessage & { role: "user" | "assistant" } =>
                  (m.role === "user" || m.role === "assistant") && typeof m.content === "string",
              )
              .map((m) => ({
                id: m.tutorMessageId,
                role: m.role,
                content: m.content ?? "",
                truncated: m.truncated,
                escalated: m.escalatedFromSimplerView,
                citations: m.citations ?? [],
              })),
          );
        }
      } catch {
        // Offline/transient hydration failures keep the UI usable.
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [active, hydrated, scope]);

  const sendTurn = useCallback(
    async (payload: RetryPayload) => {
      const trimmed = payload.message.trim();
      if (!trimmed || streaming) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setError(null);
      setFallbackNotice(null);
      setStreaming(true);
      setStatusPhase("thinking");
      setLastRetryPayload(payload);

      const userLocalId = nextLocalId("user");
      const assistantLocalId = nextLocalId("assistant");
      streamDraftIdRef.current = assistantLocalId;

      setMessages((prev) => [
        ...prev,
        {
          id: userLocalId,
          role: "user",
          content: trimmed,
          escalated: payload.escalatedFromSimplerView,
        },
      ]);

      const snapshot =
        scope.scopeType === "lesson"
          ? payload.widgetSnapshot !== undefined
            ? payload.widgetSnapshot
            : getWidgetSnapshot
              ? getWidgetSnapshot()
              : null
          : undefined;

      const body =
        scope.scopeType === "lesson"
          ? {
              ...(sessionId ? { sessionId } : {}),
              scopeType: "lesson" as const,
              lessonId: scope.lessonId,
              message: trimmed,
              ...(snapshot ? { widgetSnapshot: snapshot } : {}),
              ...(payload.escalatedFromSimplerView ? { escalatedFromSimplerView: true } : {}),
              ...(payload.modeHint ? { modeHint: payload.modeHint } : {}),
            }
          : scope.scopeType === "mock_debrief"
            ? {
                ...(sessionId ? { sessionId } : {}),
                scopeType: "mock_debrief" as const,
                mockSessionId: scope.mockSessionId,
                message: trimmed,
                ...(payload.modeHint ? { modeHint: payload.modeHint } : {}),
              }
            : scope.scopeType === "drill_debrief"
              ? {
                  ...(sessionId ? { sessionId } : {}),
                  scopeType: "drill_debrief" as const,
                  drillId: scope.drillId,
                  itemId: scope.itemId,
                  message: trimmed,
                  ...(payload.modeHint ? { modeHint: payload.modeHint } : {}),
                }
              : {
                  ...(sessionId ? { sessionId } : {}),
                  scopeType: "test_debrief" as const,
                  attemptId: scope.attemptId,
                  message: trimmed,
                  ...(payload.modeHint ? { modeHint: payload.modeHint } : {}),
                };

      try {
        const res = await fetch("/api/tutor/messages", {
          method: "POST",
          headers: { "content-type": "application/json" },
          cache: "no-store",
          signal: controller.signal,
          body: JSON.stringify(body),
        });

        if (!res.ok) {
          const errJson = (await res.json().catch(() => null)) as {
            error?: string;
            message?: string;
            retryAfterSeconds?: number;
          } | null;
          const headerRetryAfter = Number.parseInt(res.headers.get("retry-after") ?? "", 10);
          const retryAfterSeconds =
            typeof errJson?.retryAfterSeconds === "number"
              ? errJson.retryAfterSeconds
              : Number.isFinite(headerRetryAfter) && headerRetryAfter > 0
                ? headerRetryAfter
                : null;
          const errorCode = errJson?.error ?? `http_${res.status}`;
          if (isQuotaOrDegradedCode(errorCode)) {
            const banner = buildQuotaErrorBanner(errorCode, retryAfterSeconds);
            if (
              errorCode === "global_ai_budget_exhausted" ||
              errorCode === "lithosai_billing_latched" ||
              errorCode === "tutor_manual_pause"
            ) {
              setAiStatusBanner(banner);
            }
            setError({
              code: errorCode,
              message: banner.message,
              retryable: banner.retryable,
            });
          } else {
            setError({
              code: errorCode,
              message: errJson?.message ?? "The Tutor could not answer right now. Please retry.",
              retryable:
                res.status !== 409 ||
                (errJson?.error !== "tutor_locked_active_test" &&
                  errJson?.error !== "tutor_locked_active_mock"),
            });
          }
          setMessages((prev) => prev.filter((m) => m.id !== userLocalId));
          return;
        }

        let accumulatedText = "";
        let assistantAdded = false;

        const handleEvent = (event: TutorClientStreamEvent) => {
          switch (event.type) {
            case "session":
              setSessionId(event.sessionId);
              setTurnCount(event.learnerTurnCount);
              if (event.rolloverSummary) {
                setRolloverNotice(event.rolloverSummary);
              }
              break;
            case "status":
              setStatusPhase(event.phase);
              break;
            case "delta":
              accumulatedText += event.text;
              setStatusPhase("streaming");
              if (!assistantAdded) {
                assistantAdded = true;
                setMessages((prev) => [
                  ...prev,
                  { id: assistantLocalId, role: "assistant", content: accumulatedText },
                ]);
              } else {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantLocalId ? { ...m, content: accumulatedText } : m,
                  ),
                );
              }
              break;
            case "widget_command":
              // Strictly ignore Widget commands outside Lesson scope.
              if (scope.scopeType === "lesson" && onWidgetCommand) {
                onWidgetCommand(event.command);
              }
              break;
            case "citations":
              setFallbackNotice(event.fallbackNotice);
              if (event.citations.length > 0) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantLocalId ? { ...m, citations: event.citations } : m,
                  ),
                );
              }
              break;
            case "completed":
              setTurnCount(event.learnerTurnCount);
              if (event.truncated) {
                setMessages((prev) =>
                  prev.map((m) => (m.id === assistantLocalId ? { ...m, truncated: true } : m)),
                );
              }
              if (event.rolledOverToSessionId) {
                setSessionId(event.rolledOverToSessionId);
                setRolloverNotice(
                  event.rolloverSummary ??
                    "Started a fresh Tutor Session carrying forward your summary and Learner Memory.",
                );
              }
              break;
            case "error":
              if (isQuotaOrDegradedCode(event.code)) {
                const banner = buildQuotaErrorBanner(event.code, null);
                if (event.code === "lithosai_billing_latched") {
                  setAiStatusBanner(banner);
                }
                setError({
                  code: event.code,
                  message: banner.message,
                  retryable: banner.retryable,
                });
              } else {
                setError({
                  code: event.code,
                  message: event.message,
                  retryable: event.retryable,
                });
              }
              if (!assistantAdded) {
                setMessages((prev) => prev.filter((m) => m.id !== userLocalId));
              }
              break;
          }
        };

        await consumeTutorSseStream(res, handleEvent);
      } catch (cause) {
        if (controller.signal.aborted) {
          setStatusPhase(null);
        } else {
          setError({
            code: "network_error",
            message:
              cause instanceof Error
                ? "Connection interrupted. Click Retry to try again."
                : "Could not reach the Tutor.",
            retryable: true,
          });
          setMessages((prev) => prev.filter((m) => m.id !== userLocalId));
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        streamDraftIdRef.current = null;
        setStreaming(false);
        setStatusPhase(null);
      }
    },
    [getWidgetSnapshot, nextLocalId, onWidgetCommand, scope, sessionId, streaming],
  );

  // Tap-2 "I don't understand" escalation carries the exact simplified Widget snapshot.
  useEffect(() => {
    if (!active || !escalation || scope.scopeType !== "lesson") return;
    if (sentEscalationRef.current === escalation.atMs) return;
    sentEscalationRef.current = escalation.atMs;
    void sendTurn({
      message: "I'm still stuck on this Simpler View. Walk me through what I'm seeing.",
      widgetSnapshot: escalation.snapshot,
      escalatedFromSimplerView: true,
      modeHint: "explain",
    });
  }, [active, escalation, scope.scopeType, sendTurn]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message || streaming) return;
    setDraft("");
    void sendTurn({ message });
  };

  const handleNewSession = async () => {
    if (streaming) {
      abortRef.current?.abort();
    }
    const closingId = sessionId;
    setSessionId(null);
    setMessages([]);
    setRolloverNotice(null);
    setFallbackNotice(null);
    setError(null);
    setTurnCount(0);
    setLastRetryPayload(null);
    if (closingId) {
      await fetch(`/api/tutor/sessions/${encodeURIComponent(closingId)}/close`, {
        method: "POST",
        cache: "no-store",
      }).catch(() => undefined);
    }
  };

  const lastMessage = messages[messages.length - 1];

  return (
    <div className="space-y-3" data-testid="tutor-chat">
      {aiStatusBanner ? <AiStatusBanner banner={aiStatusBanner} /> : null}

      {rolloverNotice ? (
        <div
          role="status"
          data-testid="tutor-rollover-banner"
          className="rounded-[var(--radius-sm)] border border-[var(--accent-sand-dim)] bg-[var(--bg-elevated)] px-3 py-2 text-xs leading-[1.5] text-[var(--ink-secondary)]"
        >
          <strong className="text-[var(--accent-sand)]">Started a fresh Tutor Session</strong>{" "}
          carrying forward your summary and Learner Memory.
        </div>
      ) : null}

      <div
        data-testid="tutor-messages"
        aria-live="polite"
        className="max-h-56 space-y-2 overflow-y-auto pr-1"
      >
        {messages.map((msg) => (
          <article
            key={msg.id}
            data-role={msg.role}
            className={`rounded-[var(--radius-sm)] px-3 py-2 text-[13px] leading-[1.6] whitespace-pre-wrap ${
              msg.role === "user"
                ? "ml-6 border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]"
                : "mr-2 border border-[var(--border-subtle,var(--border-default))] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]"
            }`}
          >
            <p className="font-metrics mb-1 text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              {msg.role === "user"
                ? msg.escalated
                  ? "You · Escalated from Simpler View"
                  : "You"
                : "Tutor"}
            </p>
            <div>{msg.content}</div>
            {msg.role === "assistant" && msg.citations && msg.citations.length > 0 ? (
              <CitationBadges citations={msg.citations} />
            ) : null}
            {msg.truncated ? (
              <p className="mt-1.5 text-xs text-[var(--accent-sand)]">
                Response reached the output cap.
              </p>
            ) : null}
          </article>
        ))}

        {streaming && statusPhase ? (
          <p
            role="status"
            data-testid="tutor-status"
            className="text-xs italic text-[var(--accent-sand)]"
          >
            {STATUS_LABEL[statusPhase]}
          </p>
        ) : null}
      </div>

      {fallbackNotice ? (
        <div
          role="status"
          data-testid="rag-fallback-notice"
          data-fallback-scope={fallbackNotice.scope}
          className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-elevated)] px-3 py-1.5 text-[11px] leading-[1.45] text-[var(--ink-muted)]"
        >
          {fallbackNotice.message}
        </div>
      ) : null}

      {error && error.code !== aiStatusBanner?.code ? (
        isQuotaOrDegradedCode(error.code) ? (
          <div data-testid="tutor-error">
            <AiStatusBanner
              testId="tutor-quota-banner"
              banner={
                buildQuotaErrorBanner(error.code, null).code === error.code
                  ? {
                      tone:
                        error.code === "global_ai_budget_exhausted" ||
                        error.code === "lithosai_billing_latched" ||
                        error.code === "tutor_manual_pause" ||
                        error.code === "tutor_unavailable"
                          ? "degraded"
                          : "info",
                      code: error.code,
                      message: error.message,
                      retryable: error.retryable,
                    }
                  : buildQuotaErrorBanner(error.code, null)
              }
              onRetry={
                error.retryable && lastRetryPayload ? () => void sendTurn(lastRetryPayload) : null
              }
            />
          </div>
        ) : (
          <div
            role="alert"
            data-testid="tutor-error"
            className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--status-coral)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--ink-primary)]"
          >
            <span>{error.message}</span>
            {error.retryable && lastRetryPayload ? (
              <button
                type="button"
                data-testid="tutor-retry"
                onClick={() => void sendTurn(lastRetryPayload)}
                className="inline-flex min-h-[28px] items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--accent-sand-dim)] px-2 text-xs text-[var(--accent-sand)]"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Retry
              </button>
            ) : null}
          </div>
        )
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="tutor-explain-chip"
          disabled={streaming}
          onClick={() =>
            void sendTurn({
              message: draft.trim() || "Just explain this directly.",
              modeHint: "explain",
            })
          }
          className="min-h-[30px] rounded-[var(--radius-sm)] border border-[var(--border-interactive)] px-2.5 text-xs text-[var(--ink-secondary)] hover:border-[var(--accent-sand-dim)] hover:text-[var(--ink-primary)] disabled:opacity-50"
        >
          Just explain it
        </button>

        {lastMessage?.role === "assistant" && lastMessage.truncated && !streaming ? (
          <button
            type="button"
            data-testid="tutor-continue"
            onClick={() =>
              void sendTurn({
                message: "Continue where you left off concisely.",
                modeHint: "explain",
              })
            }
            className="min-h-[30px] rounded-[var(--radius-sm)] border border-[var(--accent-sand-dim)] px-2.5 text-xs text-[var(--accent-sand)]"
          >
            Continue
          </button>
        ) : null}

        {sessionId ? (
          <button
            type="button"
            data-testid="tutor-new-session"
            onClick={() => void handleNewSession()}
            className="ml-auto min-h-[30px] rounded-[var(--radius-sm)] border border-[var(--border-default)] px-2.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            New session
          </button>
        ) : null}

        {turnCount > 0 ? (
          <span
            className="font-metrics text-[11px] text-[var(--ink-muted)]"
            data-testid="tutor-turn-count"
          >
            Turn {turnCount}/20
          </span>
        ) : null}
      </div>

      <form onSubmit={handleSubmit} className="flex items-end gap-2">
        <label htmlFor={`tutor-input-${scope.scopeType}`} className="sr-only">
          Ask the Tutor
        </label>
        <textarea
          id={`tutor-input-${scope.scopeType}`}
          data-testid="tutor-input"
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSubmit(e);
            }
          }}
          placeholder={
            scope.scopeType === "lesson"
              ? "Ask about this Lesson or Widget…"
              : "Ask why an option was right or wrong…"
          }
          className="min-h-[44px] flex-1 resize-none rounded-[var(--radius-md)] border border-[var(--border-interactive)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-sand)] focus:outline-none"
        />
        {streaming ? (
          <button
            type="button"
            data-testid="tutor-stop"
            onClick={() => abortRef.current?.abort()}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--accent-sand-dim)] bg-[var(--bg-elevated)] px-3 text-xs font-medium text-[var(--accent-sand)]"
          >
            <Square className="h-3.5 w-3.5" aria-hidden="true" />
            Stop
          </button>
        ) : (
          <button
            type="submit"
            data-testid="tutor-send"
            disabled={!draft.trim()}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--accent-sand)] px-3 text-xs font-medium text-[var(--ink-on-sand)] hover:bg-[var(--accent-sand-hover)] disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Send
          </button>
        )}
      </form>
    </div>
  );
}
