"use client";

import { ArrowLeft, CheckCircle2, Clock, Flag, XCircle } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { computePaceTimerState, DRILL_MODES } from "@/core/drills/selection";
import type { DisplayLetter } from "@/lib/assessment/views";
import type { DrillItemView, DrillSessionView, DrillSubmitItemResponse } from "@/lib/drills/views";
import { TutorDrillSlot } from "./tutor-drill-slot";

const LETTERS: readonly DisplayLetter[] = ["A", "B", "C", "D"];

const RATING_LABELS: Readonly<Record<number, string>> = {
  1: "Again",
  2: "Hard",
  3: "Good",
  4: "Easy",
};

function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function DrillWorkspace({ initialDrill }: { readonly initialDrill: DrillSessionView }) {
  const [drill, setDrill] = useState<DrillSessionView>(initialDrill);
  const [index, setIndex] = useState(() => {
    const firstUnanswered = initialDrill.items.findIndex((item) => item.status === "unanswered");
    return Math.max(firstUnanswered, 0);
  });
  const [selectedByItem, setSelectedByItem] = useState<Record<string, DisplayLetter>>({});
  const [flaggedByItem, setFlaggedByItem] = useState<Record<string, boolean>>({});
  const [submittingItemId, setSubmittingItemId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (drill.paceTimerSeconds === null || drill.status === "completed") {
      return;
    }
    const timer = window.setInterval(() => setNowMs(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [drill.paceTimerSeconds, drill.status]);

  const paceState = useMemo(
    () =>
      computePaceTimerState({
        startedAt: new Date(drill.startedAt),
        paceTimerSeconds: drill.paceTimerSeconds,
        now: new Date(drill.completedAt ?? nowMs),
      }),
    [drill.completedAt, drill.paceTimerSeconds, drill.startedAt, nowMs],
  );

  const currentItem = drill.items[index] as DrillItemView | undefined;

  const submitCurrent = useCallback(
    async (item: DrillItemView) => {
      const selected = selectedByItem[item.itemId];
      if (!selected) return;
      setError(null);
      setSubmittingItemId(item.itemId);
      try {
        const response = await fetch(
          `/api/drills/${encodeURIComponent(drill.drillId)}/items/${encodeURIComponent(item.itemId)}/submit`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            cache: "no-store",
            body: JSON.stringify({
              selected,
              flagged: flaggedByItem[item.itemId] === true,
            }),
          },
        );
        const payload = (await response.json().catch(() => null)) as
          | (DrillSubmitItemResponse & { message?: string })
          | { message?: string }
          | null;
        if (!response.ok || !payload || !("drill" in payload)) {
          throw new Error(
            payload && "message" in payload && typeof payload.message === "string"
              ? payload.message
              : "Could not submit your answer. Please try again.",
          );
        }
        setDrill(payload.drill);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not submit your answer.");
      } finally {
        setSubmittingItemId(null);
      }
    },
    [drill.drillId, flaggedByItem, selectedByItem],
  );

  if (!currentItem) {
    return null;
  }

  const filterLabel = drill.filterScenario
    ? `Exam Scenario ${drill.filterScenario}`
    : drill.filterDomain
      ? `Exam Domain ${drill.filterDomain}`
      : "All Exam Scenarios";

  const selected = selectedByItem[currentItem.itemId];
  const isFlagged = flaggedByItem[currentItem.itemId] === true;
  const isSubmitted = currentItem.status === "submitted" && currentItem.debrief !== undefined;
  const isSubmitting = submittingItemId === currentItem.itemId;
  const accuracyPct = Math.round((drill.correctCount / Math.max(1, drill.itemCount)) * 100);

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6" data-testid="drill-workspace">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/drills"
              className="inline-flex items-center gap-1 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Drills
            </Link>
            <span aria-hidden="true" className="text-[var(--ink-muted)]">
              ·
            </span>
            <span className="font-metrics text-xs uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
              {DRILL_MODES[drill.mode].label} ({drill.itemCount} items)
            </span>
            <span aria-hidden="true" className="text-[var(--ink-muted)]">
              ·
            </span>
            <span className="text-xs text-[var(--ink-secondary)]">{filterLabel}</span>
          </div>
          <p className="font-metrics text-xs text-[var(--ink-muted)]" data-testid="drill-progress">
            {drill.answeredCount} / {drill.itemCount} answered · {drill.correctCount} correct
          </p>
        </div>

        {paceState.enabled ? (
          <div
            data-testid="drill-pace-timer"
            data-expired={paceState.expired}
            className={`inline-flex items-center gap-2 rounded-[var(--radius-sm)] border px-3 py-1.5 font-metrics text-xs ${
              paceState.expired
                ? "border-[var(--accent-sand)] bg-[var(--bg-elevated)] text-[var(--accent-sand)]"
                : "border-[var(--border-default)] bg-[var(--bg-terminal)] text-[var(--ink-secondary)]"
            }`}
          >
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {paceState.expired ? (
              <span>Pace target reached — continue at your own pace</span>
            ) : (
              <span>Pace timer (optional) · {formatClock(paceState.remainingSeconds)} left</span>
            )}
          </div>
        ) : (
          <span className="font-metrics text-xs text-[var(--ink-muted)]">Untimed pacing</span>
        )}
      </header>

      {drill.status === "completed" ? (
        <section
          data-testid="drill-summary-banner"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--status-emerald)] bg-[var(--bg-surface)] px-4 py-3"
        >
          <div>
            <h2 className="text-sm font-medium text-[var(--ink-primary)]">
              Scenario Drill Complete — {drill.correctCount} / {drill.itemCount} ({accuracyPct}%)
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Review any question below and coach with the Tutor on distractor rationales.
            </p>
          </div>
          <Link
            href="/drills"
            className="inline-flex min-h-[36px] items-center rounded-[var(--radius-md)] bg-[var(--accent-sand)] px-4 text-xs font-medium text-[var(--ink-on-sand)] hover:bg-[var(--accent-sand-hover)]"
          >
            Start Another Drill
          </Link>
        </section>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="rounded-[var(--radius-md)] border border-[var(--status-coral)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)]"
        >
          {error}
        </p>
      ) : null}

      <nav aria-label="Questions" className="flex flex-wrap items-center gap-2">
        {drill.items.map((entry, position) => {
          const itemStatus =
            entry.status === "submitted"
              ? entry.debrief?.isCorrect
                ? "correct"
                : "incorrect"
              : "unanswered";
          const current = position === index;
          return (
            <button
              key={entry.itemId}
              type="button"
              aria-label={`Question ${position + 1}`}
              aria-current={current ? "step" : undefined}
              data-status={itemStatus}
              data-flagged={flaggedByItem[entry.itemId] === true || entry.debrief?.flagged === true}
              onClick={() => setIndex(position)}
              className={`min-h-[36px] min-w-[36px] rounded-[var(--radius-sm)] border px-2 font-metrics text-xs ${
                current
                  ? "border-[var(--accent-sand)] bg-[var(--bg-elevated)] text-[var(--accent-sand)]"
                  : itemStatus === "correct"
                    ? "border-[var(--status-emerald)] text-[var(--status-emerald)]"
                    : itemStatus === "incorrect"
                      ? "border-[var(--status-coral)] text-[var(--status-coral)]"
                      : "border-[var(--border-default)] text-[var(--ink-secondary)]"
              }`}
            >
              {position + 1}
              {flaggedByItem[entry.itemId] === true || entry.debrief?.flagged === true ? (
                <span aria-hidden="true"> ⚑</span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="grid gap-4 lg:grid-cols-2">
        <section
          aria-label="Exam Scenario"
          data-testid="exam-scenario-pane"
          // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable read-only region
          tabIndex={0}
          className="max-h-[72vh] space-y-3 overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-[var(--ink-primary)]">
              Exam Scenario · {currentItem.scenarioId}
            </h2>
          </div>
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
              <pre
                data-testid="exhibit"
                className="font-metrics max-h-[42vh] overflow-auto rounded-[var(--radius-sm)] bg-[var(--bg-terminal)] p-3 text-[12px] leading-[1.5] text-[var(--ink-secondary)]"
              >
                {currentItem.artifactExhibit.content}
              </pre>
            </figure>
          ) : null}
        </section>

        <section
          aria-label="Question"
          data-testid="question-pane"
          className="space-y-4 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-[var(--ink-primary)]">
              Question {index + 1} of {drill.itemCount}
            </h2>
            {isSubmitted && currentItem.debrief ? (
              <span
                data-testid="drill-fsrs-rating"
                className="font-metrics rounded-[var(--radius-sm)] border border-[var(--border-interactive)] bg-[var(--bg-terminal)] px-2 py-0.5 text-[11px] text-[var(--accent-sand)]"
              >
                FSRS-7: {RATING_LABELS[currentItem.debrief.rating] ?? "Reviewed"}
                {currentItem.debrief.isNovelTransfer ? " · Novel scenario transfer" : ""}
                {currentItem.debrief.fastOnly ? " · Anti-cramming fast update" : ""}
              </span>
            ) : null}
          </div>

          <p className="text-[15px] leading-[1.6] text-[var(--ink-primary)]">{currentItem.stem}</p>

          {!isSubmitted ? (
            <>
              <fieldset className="space-y-2">
                <legend className="sr-only">Choose one answer</legend>
                {LETTERS.map((letter) => (
                  <label
                    key={letter}
                    className={`flex min-h-[44px] cursor-pointer items-start gap-3 rounded-[var(--radius-md)] border p-3 text-sm leading-[1.5] ${
                      selected === letter
                        ? "border-[var(--accent-sand)] bg-[var(--bg-elevated)]"
                        : "border-[var(--border-default)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`answer-${currentItem.itemId}`}
                      value={letter}
                      checked={selected === letter}
                      onChange={() =>
                        setSelectedByItem((prev) => ({ ...prev, [currentItem.itemId]: letter }))
                      }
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
                  aria-pressed={isFlagged}
                  onClick={() =>
                    setFlaggedByItem((prev) => ({ ...prev, [currentItem.itemId]: !isFlagged }))
                  }
                  className="inline-flex min-h-[36px] items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] px-3 text-sm text-[var(--ink-secondary)] aria-pressed:border-[var(--accent-sand)] aria-pressed:text-[var(--accent-sand)]"
                >
                  <Flag className="h-4 w-4" aria-hidden="true" />
                  Flag for Review
                </button>

                <button
                  type="button"
                  data-testid="submit-drill-answer"
                  disabled={!selected || isSubmitting}
                  onClick={() => void submitCurrent(currentItem)}
                  className="min-h-[38px] rounded-[var(--radius-md)] bg-[var(--accent-sand)] px-4 text-sm font-medium text-[var(--ink-on-sand)] hover:bg-[var(--accent-sand-hover)] disabled:opacity-40"
                >
                  {isSubmitting ? "Grading…" : "Submit Answer"}
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4" data-testid="drill-item-debrief">
              <div
                className={`flex items-center gap-2 rounded-[var(--radius-sm)] border px-3 py-2 text-sm ${
                  currentItem.debrief?.isCorrect
                    ? "border-[var(--status-emerald)] text-[var(--status-emerald)]"
                    : "border-[var(--status-coral)] text-[var(--status-coral)]"
                }`}
              >
                {currentItem.debrief?.isCorrect ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {currentItem.debrief?.isCorrect ? "Correct" : "Incorrect"}
                  {currentItem.debrief?.flagged ? " · Flagged for Review" : ""}
                </span>
              </div>

              <ul className="space-y-2">
                {LETTERS.map((letter) => {
                  const isCorrectOpt = letter === currentItem.debrief?.correct;
                  const isChosenOpt = letter === currentItem.debrief?.chosen;
                  return (
                    <li
                      key={letter}
                      data-correct={isCorrectOpt}
                      data-chosen={isChosenOpt}
                      className={`rounded-[var(--radius-sm)] border p-3 text-sm ${
                        isCorrectOpt
                          ? "border-[var(--status-emerald)]"
                          : isChosenOpt
                            ? "border-[var(--status-coral)]"
                            : "border-[var(--border-default)]"
                      }`}
                    >
                      <p className="text-[var(--ink-primary)]">
                        <span className="font-metrics mr-2 text-[var(--accent-sand-dim)]">
                          {letter}
                        </span>
                        {currentItem.options[letter]}
                        {isCorrectOpt ? <strong> · Correct answer</strong> : null}
                        {isChosenOpt ? <strong> · Your answer</strong> : null}
                      </p>
                      <p className="mt-1 text-[13px] leading-[1.6] text-[var(--ink-secondary)]">
                        {currentItem.debrief?.optionRationales[letter]}
                      </p>
                    </li>
                  );
                })}
              </ul>

              <p className="text-[13px] leading-[1.6] text-[var(--ink-secondary)]">
                {currentItem.debrief?.correctRationale}
              </p>

              {currentItem.debrief?.misconception ? (
                <p
                  data-testid="drill-misconception"
                  className="rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] p-3 text-[13px] leading-[1.6] text-[var(--ink-secondary)]"
                >
                  <strong className="text-[var(--ink-primary)]">
                    {currentItem.debrief.misconception.title}.
                  </strong>{" "}
                  {currentItem.debrief.misconception.remediationHint}
                </p>
              ) : null}

              {currentItem.debrief && currentItem.debrief.memory.concepts.length > 0 ? (
                <div
                  data-testid="drill-memory-summary"
                  className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-terminal)] p-3 text-xs text-[var(--ink-secondary)]"
                >
                  <p className="font-metrics mb-1 uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                    Learner Memory Update
                  </p>
                  <ul className="space-y-1">
                    {currentItem.debrief.memory.concepts.map((concept) => (
                      <li key={concept.conceptId}>
                        <span className="font-metrics">{concept.conceptId}</span>:{" "}
                        {concept.bandBefore} → {concept.bandAfter}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => setIndex((prev) => Math.max(0, prev - 1))}
              className="min-h-[36px] rounded-[var(--radius-sm)] border border-[var(--border-default)] px-3 text-sm disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={index >= drill.itemCount - 1}
              onClick={() => setIndex((prev) => Math.min(drill.itemCount - 1, prev + 1))}
              className="min-h-[36px] rounded-[var(--radius-sm)] border border-[var(--border-default)] px-3 text-sm disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </section>
      </div>

      <TutorDrillSlot locked={!isSubmitted} drillId={drill.drillId} itemId={currentItem.itemId} />
    </div>
  );
}
