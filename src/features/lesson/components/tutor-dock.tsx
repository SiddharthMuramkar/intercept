"use client";

import { ChevronDown, ChevronUp, MessageCircleQuestion } from "lucide-react";
import { useLessonStore } from "@/features/lesson/context";
import { TutorChat } from "@/features/tutor/components/tutor-chat";

/**
 * Tutor drawer docked below the Lesson prose: houses the ⌘\ toggle, the Tap-2 escalation
 * slot carrying the simplified Widget snapshot, and the streaming Tutor conversation.
 */
export function TutorDock({
  forceOpen = false,
  locked = false,
}: {
  forceOpen?: boolean;
  /** Locked while a Test attempt is in progress. */
  locked?: boolean;
}) {
  const lessonId = useLessonStore((s) => s.lessonId);
  const tutorOpen = useLessonStore((s) => s.tutorOpen);
  const toggle = useLessonStore((s) => s.toggleTutor);
  const escalation = useLessonStore((s) => s.escalation);
  const snapshotForTutor = useLessonStore((s) => s.snapshotForTutor);
  const applyTutorCommand = useLessonStore((s) => s.applyTutorCommand);
  const open = forceOpen || locked || tutorOpen;
  return (
    <aside
      aria-label="Tutor"
      data-pane="tutor"
      data-testid="tutor-dock"
      data-open={open}
      data-locked={locked}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: pane is a focus target for F6 cycling
      tabIndex={0}
      className="shrink-0 border-t border-[var(--border-default)] bg-[var(--bg-surface)]"
    >
      {forceOpen ? (
        <h2 className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-[var(--ink-primary)]">
          <MessageCircleQuestion className="h-4 w-4 text-[var(--accent-sand)]" aria-hidden="true" />
          Tutor
        </h2>
      ) : (
        <h2 className="m-0">
          <button
            type="button"
            data-testid="tutor-toggle"
            aria-expanded={open}
            aria-controls="tutor-panel"
            aria-keyshortcuts="Control+\ Meta+\"
            onClick={toggle}
            className="flex min-h-[44px] w-full items-center justify-between gap-2 px-4 text-sm font-medium text-[var(--ink-primary)]"
          >
            <span className="flex items-center gap-2">
              <MessageCircleQuestion
                className="h-4 w-4 text-[var(--accent-sand)]"
                aria-hidden="true"
              />
              Tutor
            </span>
            {open ? (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </h2>
      )}
      <div
        id="tutor-panel"
        hidden={!open}
        className="max-h-[40vh] space-y-3 overflow-y-auto px-4 pb-4"
      >
        {locked ? (
          <p
            data-testid="tutor-locked"
            className="text-[13px] leading-[1.6] text-[var(--ink-secondary)]"
          >
            The Tutor is locked while a Test attempt is in progress. Submit your Test to unlock it
            for a debrief.
          </p>
        ) : null}
        <p hidden={locked} className="text-[13px] leading-[1.6] text-[var(--ink-secondary)]">
          The Tutor answers questions about this Lesson and can point at parts of the Widget for
          you. Every Tutor action on the Widget shows a one-click Undo.
        </p>
        <section
          hidden={locked}
          aria-label="Tutor escalation"
          data-testid="tutor-escalation-slot"
          data-escalated={escalation !== null}
          aria-live="polite"
          className="rounded-[var(--radius-md)] border border-dashed border-[var(--border-interactive)] p-3"
        >
          {escalation ? (
            <div className="space-y-2">
              <p className="text-[13px] text-[var(--ink-primary)]">
                Escalated from Simpler View. The Tutor receives exactly what you were looking at.
              </p>
              <details>
                <summary className="min-h-[24px] cursor-pointer text-xs text-[var(--accent-sand)]">
                  Widget snapshot sent with this question
                </summary>
                <pre
                  data-testid="tutor-escalation-snapshot"
                  className="font-metrics mt-2 max-h-48 overflow-auto rounded-[var(--radius-sm)] bg-[var(--bg-terminal)] p-2 text-[11px] leading-[1.5] text-[var(--ink-secondary)]"
                >
                  {JSON.stringify(escalation.snapshot, null, 2)}
                </pre>
              </details>
            </div>
          ) : (
            <p className="text-xs text-[var(--ink-muted)]">
              Tap “I don't understand” twice to bring the Tutor in with your simplified Widget.
            </p>
          )}
        </section>
        {!locked ? (
          <TutorChat
            scope={{ scopeType: "lesson", lessonId }}
            active={open}
            escalation={escalation}
            getWidgetSnapshot={snapshotForTutor}
            onWidgetCommand={applyTutorCommand}
          />
        ) : null}
      </div>
    </aside>
  );
}
