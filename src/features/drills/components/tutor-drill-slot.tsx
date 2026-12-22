"use client";

import { Lock, MessageCircleQuestion } from "lucide-react";
import { TutorChat } from "@/features/tutor/components/tutor-chat";

/**
 * Tutor surface inside the Scenario Drill workspace: locked while the current item is
 * unanswered and immediately unlocked for single-item debrief coaching once submitted.
 * Widget mutations stay disabled during debriefs (`tools: []` enforced server-side).
 */
export function TutorDrillSlot({
  locked,
  drillId,
  itemId,
}: {
  readonly locked: boolean;
  readonly drillId: string;
  readonly itemId: string;
}) {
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
          Submit your answer for this question to unlock distractor-by-distractor rationales and
          Tutor debrief coaching.
        </p>
      ) : (
        <section
          aria-label="Tutor debrief"
          data-testid="tutor-debrief-slot"
          className="mt-2 space-y-3 rounded-[var(--radius-sm)] border border-dashed border-[var(--border-interactive)] p-3 text-[13px] leading-[1.6] text-[var(--ink-secondary)]"
        >
          <p>
            This drill item is graded. Ask the Tutor to walk through why any option was right or
            wrong. Widget actions stay disabled during debriefs.
          </p>
          <TutorChat
            key={`${drillId}:${itemId}`}
            scope={{ scopeType: "drill_debrief", drillId, itemId }}
            active={true}
          />
        </section>
      )}
    </aside>
  );
}
