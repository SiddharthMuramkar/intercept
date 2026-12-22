"use client";

import { Lock, MessageCircleQuestion } from "lucide-react";
import { TutorChat } from "@/features/tutor/components/tutor-chat";

/**
 * Tutor surface on the Test page: locked while an attempt is active (no hints, no
 * Widget access) and a debrief conversation after submission (Widget mutations disabled).
 */
export function TutorTestSlot({ locked, attemptId }: { locked: boolean; attemptId?: string }) {
  return (
    <aside
      aria-label="Tutor"
      data-pane="tutor"
      data-testid="tutor-dock"
      data-locked={locked}
      className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
    >
      <h2 className="flex items-center gap-2 text-sm font-medium text-[var(--ink-primary)]">
        {locked ? (
          <Lock className="h-4 w-4 text-[var(--ink-muted)]" aria-hidden="true" />
        ) : (
          <MessageCircleQuestion className="h-4 w-4 text-[var(--accent-sand)]" aria-hidden="true" />
        )}
        Tutor
      </h2>
      {locked ? (
        <p
          data-testid="tutor-locked"
          className="mt-2 text-[13px] leading-[1.6] text-[var(--ink-secondary)]"
        >
          The Tutor is locked while a Test attempt is in progress so your answers reflect what you
          can do unaided. It unlocks for a debrief as soon as you submit.
        </p>
      ) : (
        <section
          aria-label="Tutor debrief"
          data-testid="tutor-debrief-slot"
          className="mt-2 space-y-3 rounded-[var(--radius-sm)] border border-dashed border-[var(--border-interactive)] p-3 text-[13px] leading-[1.6] text-[var(--ink-secondary)]"
        >
          <p>
            Your Test is graded. Ask the Tutor to walk through any question or distractor rationale.
            Widget actions stay disabled during debriefs.
          </p>
          {attemptId ? (
            <TutorChat scope={{ scopeType: "test_debrief", attemptId }} active={true} />
          ) : null}
        </section>
      )}
    </aside>
  );
}
