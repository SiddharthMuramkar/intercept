"use client";

import { Clock, Flag, Lock } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { DisplayLetter } from "@/lib/assessment/views";
import type {
  FinalizedMockSessionView,
  InProgressMockSessionView,
  MockExamItemView,
  MockSlotSummaryView,
} from "@/lib/mock-exam/views";
import { MockExamReport } from "./mock-exam-report";

const LETTERS: readonly DisplayLetter[] = ["A", "B", "C", "D"];

function formatCountdown(remainingMs: number): string {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, "0")).join(":");
}

export function MockExamRunner({
  initialSession,
}: {
  readonly initialSession: InProgressMockSessionView;
}) {
  const [session, setSession] = useState(initialSession);
  const [slots, setSlots] = useState<MockSlotSummaryView[]>([...initialSession.slots]);
  const [position, setPosition] = useState(1);
  const [currentItem, setCurrentItem] = useState<MockExamItemView | null>(null);
  const [loadingItem, setLoadingItem] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [finalized, setFinalized] = useState<FinalizedMockSessionView | null>(null);
  const [confirmAbandon, setConfirmAbandon] = useState(false);

  // Server-authoritative clock offset (ms): serverNow - clientNow.
  const clockOffsetRef = useRef<number>(new Date(initialSession.serverNow).getTime() - Date.now());
  const expiresAtMs = new Date(session.expiresAt).getTime();
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    Math.max(0, expiresAtMs - (Date.now() + clockOffsetRef.current)),
  );
  const autoFinalizedRef = useRef(false);

  const loadFinalizedReport = useCallback(async () => {
    const res = await fetch(`/api/mocks/sessions/${session.sessionId}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as InProgressMockSessionView | FinalizedMockSessionView;
    if (data.status !== "in_progress") {
      setFinalized(data);
    }
  }, [session.sessionId]);

  // Non-pausable countdown tick.
  useEffect(() => {
    if (finalized) return;
    const id = window.setInterval(() => {
      const next = Math.max(0, expiresAtMs - (Date.now() + clockOffsetRef.current));
      setRemainingMs(next);
      if (next <= 0 && !autoFinalizedRef.current) {
        autoFinalizedRef.current = true;
        void loadFinalizedReport();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [expiresAtMs, finalized, loadFinalizedReport]);

  // On-demand single item fetch (records `learner_item_exposure` immediately server-side).
  useEffect(() => {
    if (finalized) return;
    let cancelled = false;
    setLoadingItem(true);
    setError(null);
    fetch(`/api/mocks/sessions/${session.sessionId}/items/${position}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        const body = (await res.json().catch(() => null)) as
          | (MockExamItemView & { error?: string; message?: string })
          | null;
        if (cancelled) return;
        if (res.status === 409 && body?.error === "session_expired") {
          void loadFinalizedReport();
          return;
        }
        if (!res.ok || !body) {
          setError(body?.message ?? "Could not load this question.");
          setLoadingItem(false);
          return;
        }
        clockOffsetRef.current = new Date(body.serverNow).getTime() - Date.now();
        setCurrentItem(body);
        setSlots((prev) =>
          prev.map((s) => (s.position === body.position ? { ...s, delivered: true } : s)),
        );
        setLoadingItem(false);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Network error while loading question.");
          setLoadingItem(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [finalized, loadFinalizedReport, position, session.sessionId]);

  const persistUpdate = useCallback(
    async (patch: { selectedDisplay?: DisplayLetter | null; flagged?: boolean }) => {
      if (!currentItem || finalized) return;
      const targetPosition = currentItem.position;
      const prevSelected = currentItem.selectedDisplay;
      const prevFlagged = currentItem.flagged;

      setCurrentItem((prev) =>
        prev && prev.position === targetPosition
          ? {
              ...prev,
              selectedDisplay:
                patch.selectedDisplay === undefined ? prev.selectedDisplay : patch.selectedDisplay,
              flagged: patch.flagged === undefined ? prev.flagged : patch.flagged,
            }
          : prev,
      );
      setSlots((prev) =>
        prev.map((s) =>
          s.position === targetPosition
            ? {
                ...s,
                delivered: true,
                answered:
                  patch.selectedDisplay === undefined ? s.answered : patch.selectedDisplay !== null,
                flagged: patch.flagged === undefined ? s.flagged : patch.flagged,
              }
            : s,
        ),
      );
      setSaving(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/mocks/sessions/${session.sessionId}/items/${targetPosition}`,
          {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            cache: "no-store",
            body: JSON.stringify(patch),
          },
        );
        const body = (await res.json().catch(() => null)) as {
          position?: number;
          selectedDisplay?: DisplayLetter | null;
          flagged?: boolean;
          answeredCount?: number;
          flaggedCount?: number;
          serverNow?: string;
          error?: string;
          message?: string;
        } | null;
        if (res.status === 409 && body?.error === "session_expired") {
          void loadFinalizedReport();
          return;
        }
        if (!res.ok || !body) {
          setCurrentItem((prev) =>
            prev && prev.position === targetPosition
              ? { ...prev, selectedDisplay: prevSelected, flagged: prevFlagged }
              : prev,
          );
          setSlots((prev) =>
            prev.map((s) =>
              s.position === targetPosition
                ? {
                    ...s,
                    answered:
                      patch.selectedDisplay === undefined ? s.answered : prevSelected !== null,
                    flagged: patch.flagged === undefined ? s.flagged : prevFlagged,
                  }
                : s,
            ),
          );
          setError(body?.message ?? "Could not autosave your answer.");
          return;
        }
        if (body.serverNow) {
          clockOffsetRef.current = new Date(body.serverNow).getTime() - Date.now();
        }
        setCurrentItem((prev) =>
          prev && prev.position === body.position
            ? {
                ...prev,
                selectedDisplay: body.selectedDisplay ?? null,
                flagged: body.flagged === true,
              }
            : prev,
        );
        setSlots((prev) =>
          prev.map((s) =>
            s.position === body.position
              ? {
                  ...s,
                  delivered: true,
                  answered: body.selectedDisplay !== null && body.selectedDisplay !== undefined,
                  flagged: body.flagged === true,
                }
              : s,
          ),
        );
        if (typeof body.answeredCount === "number" && typeof body.flaggedCount === "number") {
          setSession((prev) => ({
            ...prev,
            answeredCount: body.answeredCount ?? prev.answeredCount,
            flaggedCount: body.flaggedCount ?? prev.flaggedCount,
          }));
        }
      } catch {
        setCurrentItem((prev) =>
          prev && prev.position === targetPosition
            ? { ...prev, selectedDisplay: prevSelected, flagged: prevFlagged }
            : prev,
        );
        setSlots((prev) =>
          prev.map((s) =>
            s.position === targetPosition
              ? {
                  ...s,
                  answered:
                    patch.selectedDisplay === undefined ? s.answered : prevSelected !== null,
                  flagged: patch.flagged === undefined ? s.flagged : prevFlagged,
                }
              : s,
          ),
        );
        setError("Network error while autosaving your answer.");
      } finally {
        setSaving(false);
      }
    },
    [currentItem, finalized, loadFinalizedReport, session.sessionId],
  );

  const finalize = useCallback(
    async (mode: "submit" | "abandon") => {
      setSubmitting(true);
      setError(null);
      try {
        const res = await fetch(`/api/mocks/sessions/${session.sessionId}/${mode}`, {
          method: "POST",
          cache: "no-store",
        });
        const body = (await res.json().catch(() => null)) as
          | (FinalizedMockSessionView & { message?: string })
          | null;
        if (!res.ok || !body || body.status === ("in_progress" as string)) {
          setError(body?.message ?? "Could not finalize Mock Exam.");
          setSubmitting(false);
          return;
        }
        setFinalized(body);
      } catch {
        setError("Network error while finalizing Mock Exam.");
        setSubmitting(false);
      }
    },
    [session.sessionId],
  );

  if (finalized) {
    return <MockExamReport data={finalized} />;
  }

  const answeredCount = slots.filter((s) => s.answered).length;
  const flaggedCount = slots.filter((s) => s.flagged).length;

  return (
    <div
      className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6"
      data-testid="mock-exam-runner"
      data-mode={session.mode}
    >
      {/* Top Bar: Mode badge, non-pausable countdown, actions */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <span
            data-testid="mock-mode-badge"
            className={`font-metrics rounded-[var(--radius-sm)] border px-2.5 py-0.5 text-xs ${
              session.mode === "strict"
                ? "border-[var(--status-emerald)] text-[var(--status-emerald)]"
                : "border-[var(--status-amber)] text-[var(--status-amber)]"
            }`}
          >
            {session.mode === "strict"
              ? "Strict Mock Exam"
              : "Repeat Practice Mock · Excluded from Readiness"}
          </span>
          <span
            className="font-metrics text-xs text-[var(--ink-secondary)]"
            data-testid="mock-progress"
          >
            {answeredCount} / {session.itemCount} answered · {flaggedCount} flagged
            {saving ? " · Saving…" : ""}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <output
            aria-label="Time remaining (non-pausable)"
            data-testid="mock-countdown"
            className={`font-metrics inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border px-2.5 py-1 text-sm ${
              remainingMs < 10 * 60 * 1000
                ? "border-[var(--status-coral)] text-[var(--status-coral)]"
                : "border-[var(--border-default)] text-[var(--accent-sand)]"
            }`}
          >
            <Clock className="h-4 w-4" aria-hidden="true" />
            <span>{formatCountdown(remainingMs)}</span>
          </output>
          <button
            type="button"
            disabled={submitting}
            onClick={() => setConfirmAbandon(true)}
            className="min-h-[36px] rounded-[var(--radius-sm)] border border-[var(--border-default)] px-3 text-xs text-[var(--ink-secondary)] hover:border-[var(--status-coral)] hover:text-[var(--status-coral)]"
          >
            Abandon
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void finalize("submit")}
            data-testid="submit-mock-button"
            className="min-h-[36px] rounded-[var(--radius-md)] bg-[var(--accent-sand)] px-4 text-xs font-medium text-[var(--ink-on-sand)] hover:bg-[var(--accent-sand-hover)] disabled:opacity-60"
          >
            {submitting ? "Submitting…" : "Submit Mock Exam"}
          </button>
        </div>
      </header>

      {error ? (
        <p
          role="alert"
          className="rounded-[var(--radius-md)] border border-[var(--status-coral)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)]"
        >
          {error}
        </p>
      ) : null}

      {confirmAbandon ? (
        <div
          role="dialog"
          aria-modal="true"
          className="rounded-[var(--radius-md)] border border-[var(--status-coral)] bg-[var(--bg-surface)] p-4 text-sm space-y-3"
        >
          <p className="text-[var(--ink-primary)]">
            Abandon this Mock Exam? Unanswered items score 0 on the report, and FSRS-7 Learner
            Memory updates <strong>only for answered items</strong> (zero Again penalties on
            untouched Concepts).
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void finalize("abandon")}
              data-testid="confirm-abandon-button"
              className="min-h-[36px] rounded-[var(--radius-md)] bg-[var(--status-coral)] px-4 text-xs font-medium text-[var(--ink-on-sand)]"
            >
              Confirm Abandon
            </button>
            <button
              type="button"
              onClick={() => setConfirmAbandon(false)}
              className="min-h-[36px] rounded-[var(--radius-md)] border border-[var(--border-default)] px-4 text-xs"
            >
              Keep Going
            </button>
          </div>
        </div>
      ) : null}

      {/* 60-Question On-Demand Navigator */}
      <nav
        aria-label="Mock Exam questions"
        data-testid="mock-navigator"
        className="flex flex-wrap gap-1.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
      >
        {slots.map((slot) => (
          <button
            key={slot.position}
            type="button"
            aria-label={`Question ${slot.position}`}
            aria-current={slot.position === position ? "step" : undefined}
            data-answered={slot.answered}
            data-flagged={slot.flagged}
            onClick={() => setPosition(slot.position)}
            className={`font-metrics min-h-[30px] min-w-[30px] rounded-[var(--radius-sm)] border px-1 text-xs transition-colors ${
              slot.position === position
                ? "border-[var(--accent-sand)] bg-[var(--bg-elevated)] text-[var(--accent-sand)]"
                : slot.flagged
                  ? "border-[var(--status-amber)] text-[var(--status-amber)]"
                  : slot.answered
                    ? "border-[var(--status-emerald)]/60 text-[var(--status-emerald)]"
                    : "border-[var(--border-subtle)] text-[var(--ink-muted)] hover:border-[var(--border-default)]"
            }`}
          >
            {slot.position}
            {slot.flagged ? <span aria-hidden="true">⚑</span> : null}
          </button>
        ))}
      </nav>

      {/* Split Pane: Scenario Left / Single Question Right */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section
          aria-label="Exam Scenario"
          data-testid="mock-scenario-pane"
          // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable read-only region
          tabIndex={0}
          className="max-h-[66vh] space-y-3 overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5"
        >
          {loadingItem || !currentItem ? (
            <div className="h-40 animate-pulse rounded-[var(--radius-sm)] bg-[var(--bg-terminal)]" />
          ) : (
            <>
              <p className="font-metrics text-xs uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
                Exam Scenario {currentItem.scenarioId}
              </p>
              <p className="text-sm leading-[1.6] text-[var(--ink-secondary)]">
                {currentItem.scenarioBrief}
              </p>
              {currentItem.artifactExhibit ? (
                <figure className="space-y-1">
                  <figcaption className="text-xs text-[var(--ink-muted)]">
                    {currentItem.artifactExhibit.title}
                    {currentItem.artifactExhibit.filename
                      ? ` · ${currentItem.artifactExhibit.filename}`
                      : ""}
                  </figcaption>
                  <pre className="font-metrics max-h-[38vh] overflow-auto rounded-[var(--radius-sm)] bg-[var(--bg-terminal)] p-3 text-[12px] leading-[1.5] text-[var(--ink-secondary)]">
                    {currentItem.artifactExhibit.content}
                  </pre>
                </figure>
              ) : null}
            </>
          )}
        </section>

        <section
          aria-label="Question"
          data-testid="mock-question-pane"
          className="space-y-4 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5"
        >
          {loadingItem || !currentItem ? (
            <div className="h-60 animate-pulse rounded-[var(--radius-sm)] bg-[var(--bg-terminal)]" />
          ) : (
            <>
              <h1 className="text-sm font-medium text-[var(--ink-primary)]">
                Question {currentItem.position} of {session.itemCount}
              </h1>
              <p className="text-[15px] leading-[1.6] text-[var(--ink-primary)]">
                {currentItem.stem}
              </p>
              <fieldset className="space-y-2">
                <legend className="sr-only">Choose one answer</legend>
                {LETTERS.map((letter) => (
                  <label
                    key={letter}
                    className={`flex min-h-[44px] cursor-pointer items-start gap-3 rounded-[var(--radius-md)] border p-3 text-sm leading-[1.5] ${
                      currentItem.selectedDisplay === letter
                        ? "border-[var(--accent-sand)] bg-[var(--bg-elevated)]"
                        : "border-[var(--border-default)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`mock-answer-${currentItem.position}`}
                      value={letter}
                      checked={currentItem.selectedDisplay === letter}
                      onChange={() => void persistUpdate({ selectedDisplay: letter })}
                      className="mt-1"
                    />
                    <span>
                      <span className="font-metrics mr-2 text-[var(--accent-sand-dim)]">
                        {letter}
                      </span>
                      {currentItem.options[letter]}
                    </span>
                  </label>
                ))}
              </fieldset>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  aria-pressed={currentItem.flagged}
                  data-testid="flag-for-review-button"
                  onClick={() => void persistUpdate({ flagged: !currentItem.flagged })}
                  className="inline-flex min-h-[36px] items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] px-3 text-sm text-[var(--ink-secondary)] aria-pressed:border-[var(--status-amber)] aria-pressed:text-[var(--status-amber)]"
                >
                  <Flag className="h-4 w-4" aria-hidden="true" />
                  <span>{currentItem.flagged ? "Flagged for Review" : "Flag for Review"}</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={position <= 1}
                    onClick={() => setPosition((p) => Math.max(1, p - 1))}
                    className="min-h-[36px] rounded-[var(--radius-sm)] border border-[var(--border-default)] px-3 text-sm disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={position >= session.itemCount}
                    onClick={() => setPosition((p) => Math.min(session.itemCount, p + 1))}
                    className="min-h-[36px] rounded-[var(--radius-sm)] border border-[var(--border-default)] px-3 text-sm disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Locked Tutor Card */}
      <aside
        aria-label="Tutor"
        data-testid="mock-tutor-locked"
        data-locked="true"
        className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
      >
        <h2 className="flex items-center gap-2 text-sm font-medium text-[var(--ink-primary)]">
          <Lock className="h-4 w-4 text-[var(--ink-muted)]" aria-hidden="true" />
          Tutor locked during Mock Exam
        </h2>
        <p className="mt-1.5 text-[13px] leading-[1.6] text-[var(--ink-secondary)]">
          The Tutor is enforced server-side as locked until you submit or finalize this Mock Exam.
          Once finalized, the post-exam debrief Tutor unlocks with zero Widget mutations.
        </p>
      </aside>
    </div>
  );
}
