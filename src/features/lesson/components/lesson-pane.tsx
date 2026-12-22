"use client";

import { BookOpen, HelpCircle, Undo2 } from "lucide-react";
import type { ReactNode } from "react";
import { BUTTON_QUIET } from "@/features/lesson/components/widget-chrome";
import { useLessonStore } from "@/features/lesson/context";

export interface LessonPaneProps {
  readonly title: string;
  readonly subtitle: string;
  readonly estimatedMinutes: number;
  readonly taskStatementId: string | null;
  readonly blueprintVersion: string;
  readonly prose: ReactNode;
  readonly simplerProse: ReactNode;
  readonly runtimeNotes: ReactNode;
}

/** Lesson prose: exam canon, the Simpler View swap, and the "I don't understand" control. */
export function LessonProse(props: LessonPaneProps) {
  const simplerViewActive = useLessonStore((s) => s.runtime.widget.simplerViewActive);
  const tapDontUnderstand = useLessonStore((s) => s.tapDontUnderstand);
  const exitSimplerView = useLessonStore((s) => s.exitSimplerView);
  const escalated = useLessonStore((s) => s.escalation !== null);

  return (
    <article
      aria-labelledby="lesson-title"
      data-testid="lesson-prose"
      data-simpler-view={simplerViewActive}
      className="mx-auto max-w-[68ch] px-5 py-6 sm:px-8"
    >
      <p id="widget-ref-hint" className="sr-only">
        Cross-link: highlights the matching part of the Widget.
      </p>
      <header className="space-y-2 border-b border-[var(--border-subtle)] pb-5">
        <div className="flex flex-wrap items-center gap-2">
          {props.taskStatementId ? (
            <span className="font-metrics text-xs text-[var(--accent-sand-dim)]">
              Task {props.taskStatementId}
            </span>
          ) : null}
          <span className="font-metrics inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-terminal)] px-2 py-0.5 text-[11px] text-[var(--ink-secondary)]">
            <BookOpen className="h-3 w-3" aria-hidden="true" />
            Exam canon · CCAR-F v{props.blueprintVersion}
          </span>
          <span className="font-metrics text-xs text-[var(--ink-muted)]">
            {props.estimatedMinutes} min
          </span>
        </div>
        <h1
          id="lesson-title"
          className="font-display text-[28px] leading-[1.15] text-[var(--ink-primary)]"
        >
          {props.title}
        </h1>
        <p className="text-sm leading-[1.6] text-[var(--ink-secondary)]">{props.subtitle}</p>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            data-testid="dont-understand"
            aria-keyshortcuts="Shift+?"
            onClick={tapDontUnderstand}
            className={BUTTON_QUIET}
          >
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            {simplerViewActive
              ? escalated
                ? "Tutor notified"
                : "Still lost? Ask the Tutor"
              : "I don't understand"}
          </button>
          {simplerViewActive ? (
            <button
              type="button"
              data-testid="back-to-full-lesson"
              onClick={exitSimplerView}
              className={BUTTON_QUIET}
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              Back to full Lesson
            </button>
          ) : null}
        </div>
      </header>
      <div data-testid="lesson-body" data-view={simplerViewActive ? "simpler" : "full"}>
        {simplerViewActive ? (
          <div>
            <p className="font-metrics mt-4 text-[11px] uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
              Simpler View
            </p>
            {props.simplerProse}
          </div>
        ) : (
          props.prose
        )}
      </div>
      {props.runtimeNotes}
    </article>
  );
}
