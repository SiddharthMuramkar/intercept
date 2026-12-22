"use client";

import { Undo2, X } from "lucide-react";
import { domAnimation, LazyMotion, m } from "motion/react";
import { BUTTON_QUIET } from "@/features/lesson/components/widget-chrome";
import { useLessonStore } from "@/features/lesson/context";

/** Attributed 1-click Undo toast shown after every Tutor-driven Widget command. */
export function UndoToast() {
  const toast = useLessonStore((s) => s.runtime.toast);
  const undo = useLessonStore((s) => s.undoTutor);
  const dismiss = useLessonStore((s) => s.dismiss);
  return (
    <LazyMotion features={domAnimation}>
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4">
        {toast ? (
          <m.div
            key={toast.id}
            role="status"
            data-testid="undo-toast"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto flex max-w-[min(92vw,520px)] items-center gap-3 rounded-[var(--radius-md)] border border-[var(--accent-sand-dim)] bg-[var(--bg-elevated)] px-3 py-2 shadow-lg"
          >
            <span className="text-sm text-[var(--ink-primary)]">
              <span className="font-metrics mr-2 text-[11px] uppercase tracking-[0.06em] text-[var(--accent-sand)]">
                {toast.attribution}
              </span>
              {toast.label}
            </span>
            {toast.undoable ? (
              <button
                type="button"
                data-testid="undo-button"
                onClick={undo}
                className={BUTTON_QUIET}
              >
                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                Undo
              </button>
            ) : null}
            <button
              type="button"
              data-testid="toast-dismiss"
              aria-label="Dismiss notification"
              onClick={dismiss}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </m.div>
        ) : null}
      </div>
    </LazyMotion>
  );
}
