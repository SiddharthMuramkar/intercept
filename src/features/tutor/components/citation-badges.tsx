"use client";

import { ExternalLink } from "lucide-react";
import { sanitizeCitationUrl } from "@/core/rag/allowlist";
import type { TutorCitation } from "@/core/rag/types";

const BADGE_STYLE_BY_SOURCE: Record<TutorCitation["sourceType"], string> = {
  exam_guide: "border-[var(--accent-sand-dim)] bg-[var(--bg-elevated)] text-[var(--accent-sand)]",
  cached_official_docs:
    "border-[var(--border-interactive)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]",
  live_web:
    "border-[var(--status-emerald,var(--accent-sand-dim))] bg-[var(--bg-elevated)] text-[var(--ink-primary)]",
  lesson_prose: "border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]",
  runtime_note:
    "border-[var(--border-interactive)] bg-[var(--bg-canvas)] text-[var(--accent-sand)]",
  misconception: "border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]",
};

export function CitationBadges({ citations }: { readonly citations: readonly TutorCitation[] }) {
  if (citations.length === 0) {
    return null;
  }

  return (
    <section
      data-testid="tutor-citations"
      aria-label="Sources"
      className="mt-2 flex flex-wrap gap-1.5"
    >
      {citations.map((citation) => {
        const safeUrl = sanitizeCitationUrl(citation.url);
        const badgeStyle = BADGE_STYLE_BY_SOURCE[citation.sourceType];
        const key = `${citation.sourceType}:${citation.id}`;

        const content = (
          <>
            <span className="font-medium">{citation.badge}</span>
            <span className="text-[var(--ink-muted)]" aria-hidden="true">
              ·
            </span>
            <span className="font-metrics text-[10px] text-[var(--ink-muted)]">
              {citation.verifiedAt}
            </span>
            {safeUrl ? (
              <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-75" aria-hidden="true" />
            ) : null}
          </>
        );

        if (safeUrl) {
          return (
            <a
              key={key}
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={citation.title}
              data-source-type={citation.sourceType}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] leading-[1.4] transition-colors hover:border-[var(--accent-sand)] ${badgeStyle}`}
            >
              {content}
            </a>
          );
        }

        return (
          <span
            key={key}
            title={citation.title}
            data-source-type={citation.sourceType}
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] leading-[1.4] ${badgeStyle}`}
          >
            {content}
          </span>
        );
      })}
    </section>
  );
}
