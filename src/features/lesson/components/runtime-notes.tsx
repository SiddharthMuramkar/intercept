import { ExternalLink, History } from "lucide-react";
import type { RuntimeNote } from "@/curriculum/schema";

/**
 * Dated Runtime Notes: live-platform behavior that may differ from exam canon. Rendered
 * with a dashed amber treatment, separate from the exam-canon prose above it.
 */
export function RuntimeNotes({ notes }: { notes: readonly RuntimeNote[] }) {
  if (notes.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="runtime-notes-heading" data-testid="runtime-notes" className="mt-10">
      <h2
        id="runtime-notes-heading"
        className="font-metrics flex items-center gap-2 text-[11px] uppercase tracking-[0.06em] text-[var(--status-amber)]"
      >
        <History className="h-3.5 w-3.5" aria-hidden="true" />
        Runtime Notes · not exam canon
      </h2>
      <ul className="mt-3 space-y-3">
        {notes.map((note) => (
          <li
            key={note.id}
            data-testid={`runtime-note-${note.id}`}
            className="space-y-3 rounded-[var(--radius-md)] border border-dashed border-[var(--status-amber)]/60 bg-[var(--bg-surface)] p-4"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-metrics text-xs text-[var(--status-amber)]">{note.id}</span>
              <h3 className="text-sm font-medium text-[var(--ink-primary)]">{note.title}</h3>
            </div>
            <div>
              <p className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                Exam truth (CCAR-F v{note.examBlueprintVersion})
              </p>
              <p className="mt-1 text-[13px] leading-[1.6] text-[var(--ink-secondary)]">
                {note.examTruth}
              </p>
            </div>
            <div>
              <p className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--status-amber)]">
                Live runtime behavior
              </p>
              <p className="mt-1 text-[13px] leading-[1.6] text-[var(--ink-secondary)]">
                {note.runtimeBehavior}
              </p>
            </div>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-muted)]">
              <span>
                Verified{" "}
                <time dateTime={note.verifiedAt} data-testid={`runtime-note-date-${note.id}`}>
                  {note.verifiedAt}
                </time>
              </span>
              <a
                href={note.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid={`runtime-note-source-${note.id}`}
                className="inline-flex min-h-[24px] items-center gap-1 text-[var(--status-cobalt)] underline-offset-2 hover:underline"
              >
                Primary source
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
