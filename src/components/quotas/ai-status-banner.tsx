"use client";

import { Clock, RotateCcw, ShieldAlert } from "lucide-react";
import type { AiStatusBannerModel } from "@/core/quotas/types";

export function AiStatusBanner({
  banner,
  onRetry,
  testId = "ai-status-banner",
}: {
  readonly banner: AiStatusBannerModel;
  readonly onRetry?: (() => void) | null;
  readonly testId?: string;
}) {
  const isDegraded = banner.tone === "degraded";
  const Icon = isDegraded ? ShieldAlert : Clock;

  return (
    <div
      role={isDegraded ? "alert" : "status"}
      data-testid={testId}
      data-ai-tone={banner.tone}
      data-ai-code={banner.code}
      className={`flex flex-wrap items-start justify-between gap-2 rounded-[var(--radius-sm)] border px-3 py-2 text-xs leading-[1.5] ${
        isDegraded
          ? "border-[var(--accent-sand-dim)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]"
          : "border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]"
      }`}
    >
      <div className="flex items-start gap-2">
        <Icon
          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-sand)]"
          aria-hidden="true"
        />
        <span>{banner.message}</span>
      </div>
      {banner.retryable && onRetry ? (
        <button
          type="button"
          data-testid="tutor-retry"
          onClick={onRetry}
          className="inline-flex min-h-[28px] shrink-0 items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--accent-sand-dim)] px-2 text-xs text-[var(--accent-sand)]"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          Retry
        </button>
      ) : null}
    </div>
  );
}
