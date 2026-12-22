"use client";

import { Flag } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import type {
  DebriefItemView,
  DisplayLetter,
  InProgressAttemptView,
  SubmittedAttemptView,
  TestItemView,
} from "@/lib/assessment/views";
import { TutorTestSlot } from "./tutor-test-slot";

const LETTERS: readonly DisplayLetter[] = ["A", "B", "C", "D"];

interface TestRunnerProps {
  readonly lessonId: string;
  readonly lessonTitle: string;
  readonly itemCount: number;
  readonly hasInProgressAttempt: boolean;
}

type Phase =
  | { kind: "intro" }
  | { kind: "starting" }
  | { kind: "active"; attempt: InProgressAttemptView }
  | { kind: "submitting"; attempt: InProgressAttemptView }
  | { kind: "debrief"; result: SubmittedAttemptView };

async function request<T>(url: string, init: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { "content-type": "application/json" },
    cache: "no-store",
  });
  const payload = (await response.json().catch(() => null)) as
    | (T & { message?: string })
    | { message?: string }
    | null;
  if (!response.ok) {
    const message =
      payload && "message" in payload && typeof payload.message === "string"
        ? payload.message
        : "Something went wrong. Please try again.";
    throw new Error(message);
  }
  return payload as T;
}

export function TestRunner(props: TestRunnerProps) {
  const [phase, setPhase] = useState<Phase>({ kind: "intro" });
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<Record<string, DisplayLetter>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});

  const begin = useCallback(async () => {
    setError(null);
    setPhase({ kind: "starting" });
    try {
      const attempt = await request<InProgressAttemptView>("/api/tests/attempts", {
        method: "POST",
        body: JSON.stringify({ lessonId: props.lessonId }),
      });
      setSelected({});
      setFlagged(Object.fromEntries(attempt.flaggedItemIds.map((id) => [id, true])));
      setIndex(0);
      setPhase({ kind: "active", attempt });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start the Test.");
      setPhase({ kind: "intro" });
    }
  }, [props.lessonId]);

  const submit = useCallback(
    async (attempt: InProgressAttemptView) => {
      setError(null);
      setPhase({ kind: "submitting", attempt });
      try {
        const result = await request<SubmittedAttemptView>(
          `/api/tests/attempts/${attempt.attemptId}/submit`,
          {
            method: "POST",
            body: JSON.stringify({
              answers: attempt.items.map((item) => ({
                itemId: item.itemId,
                selected: selected[item.itemId],
                flagged: flagged[item.itemId] === true,
              })),
            }),
          },
        );
        setPhase({ kind: "debrief", result });
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not submit the Test.");
        setPhase({ kind: "active", attempt });
      }
    },
    [selected, flagged],
  );

  const toggleFlag = useCallback(
    async (attemptId: string, itemId: string) => {
      const previous = flagged[itemId] === true;
      const next = !previous;
      setError(null);
      setFlagged((prev) => ({ ...prev, [itemId]: next }));
      try {
        const updated = await request<{ flaggedItemIds: string[] }>(
          `/api/tests/attempts/${attemptId}`,
          {
            method: "PATCH",
            body: JSON.stringify({ itemId, flagged: next }),
          },
        );
        setFlagged(Object.fromEntries(updated.flaggedItemIds.map((id) => [id, true])));
      } catch (cause) {
        setFlagged((prev) => ({ ...prev, [itemId]: previous }));
        setError(cause instanceof Error ? cause.message : "Could not save Flag for Review.");
      }
    },
    [flagged],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6" data-testid="test-runner">
      {error ? (
        <p
          role="alert"
          className="rounded-[var(--radius-md)] border border-[var(--status-coral)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)]"
        >
          {error}
        </p>
      ) : null}

      {phase.kind === "intro" || phase.kind === "starting" ? (
        <div className="space-y-4">
          <header className="space-y-2">
            <p className="font-metrics text-xs uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
              Lesson Test
            </p>
            <h1 className="font-display text-[28px] text-[var(--ink-primary)]">
              {props.lessonTitle}
            </h1>
            <p className="max-w-[62ch] text-sm leading-[1.6] text-[var(--ink-secondary)]">
              {props.itemCount} exam-style questions, one Exam Scenario each. Choose a single option
              per question; you can Flag for Review and move back and forth before you submit. The
              Tutor is locked during the attempt, and answers are revealed with full rationale only
              after you submit. Retake as often as you like — option order is reshuffled.
            </p>
          </header>
          <button
            type="button"
            onClick={begin}
            disabled={phase.kind === "starting"}
            className="inline-flex min-h-[40px] items-center rounded-[var(--radius-md)] bg-[var(--accent-sand)] px-4 text-sm font-medium text-[var(--ink-on-sand)] hover:bg-[var(--accent-sand-hover)] disabled:opacity-60"
          >
            {props.hasInProgressAttempt ? "Resume Test" : "Begin Test"}
          </button>
          {props.hasInProgressAttempt ? <TutorTestSlot locked /> : null}
        </div>
      ) : null}

      {phase.kind === "active" || phase.kind === "submitting" ? (
        <ActiveAttempt
          attempt={phase.attempt}
          index={index}
          setIndex={setIndex}
          selected={selected}
          setSelected={setSelected}
          flagged={flagged}
          onToggleFlag={(itemId) => toggleFlag(phase.attempt.attemptId, itemId)}
          submitting={phase.kind === "submitting"}
          onSubmit={() => submit(phase.attempt)}
        />
      ) : null}

      {phase.kind === "debrief" ? (
        <Debrief result={phase.result} onRetake={begin} lessonTitle={props.lessonTitle} />
      ) : null}
    </div>
  );
}

function ActiveAttempt(props: {
  attempt: InProgressAttemptView;
  index: number;
  setIndex: (next: number) => void;
  selected: Record<string, DisplayLetter>;
  setSelected: (next: Record<string, DisplayLetter>) => void;
  flagged: Record<string, boolean>;
  onToggleFlag: (itemId: string) => void;
  submitting: boolean;
  onSubmit: () => void;
}) {
  const { attempt, index, selected, flagged } = props;
  const item = attempt.items[index] as TestItemView;
  const unanswered = attempt.items.filter((i) => selected[i.itemId] === undefined).length;
  const isFlagged = flagged[item.itemId] === true;
  const last = index === attempt.items.length - 1;

  return (
    <div className="space-y-4">
      <nav aria-label="Questions" className="flex flex-wrap items-center gap-2">
        {attempt.items.map((entry, position) => (
          <button
            key={entry.itemId}
            type="button"
            aria-label={`Question ${position + 1}`}
            aria-current={position === index ? "step" : undefined}
            data-answered={selected[entry.itemId] !== undefined}
            data-flagged={flagged[entry.itemId] === true}
            onClick={() => props.setIndex(position)}
            className={`min-h-[36px] min-w-[36px] rounded-[var(--radius-sm)] border px-2 text-sm ${
              position === index
                ? "border-[var(--accent-sand)] text-[var(--accent-sand)]"
                : "border-[var(--border-default)] text-[var(--ink-secondary)]"
            }`}
          >
            {position + 1}
            {flagged[entry.itemId] === true ? <span aria-hidden="true">⚑</span> : null}
          </button>
        ))}
        <span className="text-xs text-[var(--ink-muted)]" data-testid="progress">
          {attempt.items.length - unanswered} / {attempt.items.length} answered
        </span>
      </nav>

      <div className="grid gap-4 lg:grid-cols-2">
        <section
          aria-label="Exam Scenario"
          data-testid="exam-scenario-pane"
          // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable read-only region
          tabIndex={0}
          className="max-h-[70vh] space-y-3 overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
        >
          <h2 className="text-sm font-medium text-[var(--ink-primary)]">Exam Scenario</h2>
          <p className="text-sm leading-[1.6] text-[var(--ink-secondary)]">{item.scenarioBrief}</p>
          {item.artifactExhibit ? (
            <figure className="space-y-1">
              <figcaption className="text-xs text-[var(--ink-muted)]">
                {item.artifactExhibit.title}
                {item.artifactExhibit.filename ? ` · ${item.artifactExhibit.filename}` : ""}
              </figcaption>
              <pre
                data-testid="exhibit"
                className="font-metrics max-h-[40vh] overflow-auto rounded-[var(--radius-sm)] bg-[var(--bg-terminal)] p-3 text-[12px] leading-[1.5] text-[var(--ink-secondary)]"
              >
                {item.artifactExhibit.content}
              </pre>
            </figure>
          ) : null}
        </section>

        <section
          aria-label="Question"
          data-testid="question-pane"
          className="space-y-4 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
        >
          <h2 className="text-sm font-medium text-[var(--ink-primary)]">
            Question {index + 1} of {attempt.items.length}
          </h2>
          <p className="text-[15px] leading-[1.6] text-[var(--ink-primary)]">{item.stem}</p>
          <fieldset className="space-y-2">
            <legend className="sr-only">Choose one answer</legend>
            {LETTERS.map((letter) => (
              <label
                key={letter}
                className={`flex min-h-[44px] cursor-pointer items-start gap-3 rounded-[var(--radius-md)] border p-3 text-sm leading-[1.5] ${
                  selected[item.itemId] === letter
                    ? "border-[var(--accent-sand)] bg-[var(--bg-elevated)]"
                    : "border-[var(--border-default)]"
                }`}
              >
                <input
                  type="radio"
                  name={`answer-${item.itemId}`}
                  value={letter}
                  checked={selected[item.itemId] === letter}
                  onChange={() => props.setSelected({ ...selected, [item.itemId]: letter })}
                  className="mt-1"
                />
                <span>
                  <span className="font-metrics mr-2 text-[var(--accent-sand-dim)]">{letter}</span>
                  {item.options[letter]}
                </span>
              </label>
            ))}
          </fieldset>
          <button
            type="button"
            aria-pressed={isFlagged}
            onClick={() => props.onToggleFlag(item.itemId)}
            className="inline-flex min-h-[36px] items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] px-3 text-sm text-[var(--ink-secondary)] aria-pressed:border-[var(--accent-sand)] aria-pressed:text-[var(--accent-sand)]"
          >
            <Flag className="h-4 w-4" aria-hidden="true" />
            Flag for Review
          </button>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => props.setIndex(index - 1)}
              className="min-h-[36px] rounded-[var(--radius-sm)] border border-[var(--border-default)] px-3 text-sm disabled:opacity-40"
            >
              Previous
            </button>
            {last ? null : (
              <button
                type="button"
                onClick={() => props.setIndex(index + 1)}
                className="min-h-[36px] rounded-[var(--radius-sm)] border border-[var(--border-default)] px-3 text-sm"
              >
                Next
              </button>
            )}
            <button
              type="button"
              disabled={unanswered > 0 || props.submitting}
              onClick={props.onSubmit}
              className="min-h-[36px] rounded-[var(--radius-md)] bg-[var(--accent-sand)] px-4 text-sm font-medium text-[var(--ink-on-sand)] disabled:opacity-40"
            >
              Submit Test
            </button>
          </div>
          {unanswered > 0 ? (
            <p className="text-xs text-[var(--ink-muted)]">
              {unanswered} unanswered — answer every question to submit.
            </p>
          ) : null}
        </section>
      </div>

      <TutorTestSlot locked />
    </div>
  );
}

function Debrief(props: {
  result: SubmittedAttemptView;
  lessonTitle: string;
  onRetake: () => void;
}) {
  const { result } = props;
  const percent = useMemo(
    () => Math.round((result.correctCount / Math.max(1, result.itemCount)) * 100),
    [result.correctCount, result.itemCount],
  );
  return (
    <div className="space-y-6" data-testid="test-debrief">
      <header className="space-y-2">
        <p className="font-metrics text-xs uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
          Test debrief
        </p>
        <h1 className="font-display text-[28px] text-[var(--ink-primary)]">{props.lessonTitle}</h1>
        <p data-testid="score" className="text-lg text-[var(--ink-primary)]">
          Score {result.correctCount} / {result.itemCount} ({percent}%)
        </p>
        <div className="flex flex-wrap gap-3">
          <a
            href={result.lessonHref}
            className="inline-flex min-h-[40px] items-center rounded-[var(--radius-md)] bg-[var(--accent-sand)] px-4 text-sm font-medium text-[var(--ink-on-sand)]"
          >
            Review in the Lesson Widget
          </a>
          <button
            type="button"
            onClick={props.onRetake}
            className="inline-flex min-h-[40px] items-center rounded-[var(--radius-md)] border border-[var(--border-default)] px-4 text-sm"
          >
            Retake Test
          </button>
        </div>
      </header>

      <section
        aria-label="Learner Memory update"
        data-testid="memory-summary"
        className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 text-sm text-[var(--ink-secondary)]"
      >
        <h2 className="mb-2 font-medium text-[var(--ink-primary)]">Learner Memory</h2>
        <ul className="space-y-1">
          {result.memory.concepts.map((concept) => (
            <li key={concept.conceptId}>
              <span className="font-metrics">{concept.conceptId}</span>: {concept.bandBefore} →{" "}
              {concept.bandAfter}
              {concept.reviews.some((review) => review.fastOnly)
                ? " (quick retake — long-term schedule unchanged)"
                : ""}
            </li>
          ))}
          {result.memory.misconceptions.map((update) => (
            <li key={`${update.code}-${update.event}`}>
              {update.title}: {update.event.replace("_", " ")} ({update.statusAfter})
            </li>
          ))}
        </ul>
      </section>

      <div className="space-y-6">
        {result.items.map((item) => (
          <DebriefItem key={item.itemId} item={item} />
        ))}
      </div>

      <TutorTestSlot locked={false} attemptId={result.attemptId} />
    </div>
  );
}

function DebriefItem({ item }: { item: DebriefItemView }) {
  return (
    <article
      data-testid={`debrief-item-${item.itemId}`}
      className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
    >
      <h2 className="text-sm font-medium text-[var(--ink-primary)]">
        Question {item.position} · {item.isCorrect ? "Correct" : "Incorrect"}
        {item.flagged ? " · Flagged for Review" : ""}
      </h2>
      <p className="text-sm text-[var(--ink-secondary)]">{item.stem}</p>
      <ul className="space-y-2">
        {LETTERS.map((letter) => (
          <li
            key={letter}
            data-correct={letter === item.correct}
            data-chosen={letter === item.chosen}
            className={`rounded-[var(--radius-sm)] border p-3 text-sm ${
              letter === item.correct
                ? "border-[var(--status-emerald)]"
                : letter === item.chosen
                  ? "border-[var(--status-coral)]"
                  : "border-[var(--border-default)]"
            }`}
          >
            <p className="text-[var(--ink-primary)]">
              <span className="font-metrics mr-2 text-[var(--accent-sand-dim)]">{letter}</span>
              {item.options[letter]}
              {letter === item.correct ? <strong> · Correct answer</strong> : null}
              {letter === item.chosen ? <strong> · Your answer</strong> : null}
            </p>
            <p className="mt-1 text-[13px] leading-[1.6] text-[var(--ink-secondary)]">
              {item.optionRationales[letter]}
            </p>
          </li>
        ))}
      </ul>
      <p className="text-[13px] leading-[1.6] text-[var(--ink-secondary)]">
        {item.correctRationale}
      </p>
      {item.misconception ? (
        <p
          data-testid={`debrief-misconception-${item.itemId}`}
          className="rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] p-3 text-[13px] leading-[1.6] text-[var(--ink-secondary)]"
        >
          <strong className="text-[var(--ink-primary)]">{item.misconception.title}.</strong>{" "}
          {item.misconception.remediationHint}
        </p>
      ) : null}
    </article>
  );
}
