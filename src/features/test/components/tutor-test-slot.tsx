import { Lock, MessageCircleQuestion } from "lucide-react";

/**
 * Tutor surface on the Test page: locked while an attempt is active (no hints, no
 * Widget access) and a debrief slot after submission for the Tutor to attach to.
 */
export function TutorTestSlot({ locked }: { locked: boolean }) {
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
          className="mt-2 rounded-[var(--radius-sm)] border border-dashed border-[var(--border-interactive)] p-3 text-[13px] leading-[1.6] text-[var(--ink-secondary)]"
        >
          Your Test is graded. The Tutor can walk through any item with you once the debrief
          conversation ships.
        </section>
      )}
    </aside>
  );
}
