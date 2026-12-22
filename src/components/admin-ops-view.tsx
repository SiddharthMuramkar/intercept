"use client";

import { RefreshCw, ShieldAlert } from "lucide-react";
import { useCallback, useState } from "react";
import type { SubsystemHealthStatus } from "@/core/observability/types";
import type { ResettableBreakerKey } from "@/core/quotas/types";
import type { OpsDashboardPayload } from "@/lib/observability/ops-monitor";

interface AdminOpsViewProps {
  readonly initialData: OpsDashboardPayload;
}

const STATUS_STYLES: Record<SubsystemHealthStatus, string> = {
  healthy:
    "border-[var(--status-emerald)]/40 bg-[var(--status-emerald)]/10 text-[var(--status-emerald)]",
  degraded:
    "border-[var(--status-amber)]/40 bg-[var(--status-amber)]/10 text-[var(--status-amber)]",
  unhealthy:
    "border-[var(--status-coral)]/40 bg-[var(--status-coral)]/10 text-[var(--status-coral)]",
};

const BREAKER_LABELS: Record<string, string> = {
  global_ai_daily: "Global Daily AI Spend",
  lithosai_billing_402: "LithosAI Billing Latch (402)",
  tutor_manual_pause: "Tutor Manual Pause",
  parallel_upstream: "Parallel Live Search",
  tei_local: "TEI Local Embeddings",
};

function formatDuration(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return "—";
  if (ms < 1_000) return `${Math.round(ms)}ms`;
  const seconds = Math.round(ms / 1_000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ${seconds % 60}s`;
}

function formatPct(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return `${value.toFixed(1)}%`;
}

function formatUsd(value: number): string {
  return `$${value.toFixed(value >= 1 ? 2 : 4)}`;
}

function isResettable(key: string): key is ResettableBreakerKey {
  return (
    key === "global_ai_daily" || key === "lithosai_billing_402" || key === "tutor_manual_pause"
  );
}

export function AdminOpsView({ initialData }: AdminOpsViewProps) {
  const [data, setData] = useState<OpsDashboardPayload>(initialData);
  const [refreshing, setRefreshing] = useState(false);
  const [actionKey, setActionKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/admin/ops", { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        setFeedback({
          tone: "error",
          text: body?.message ?? `Failed to refresh ops state (HTTP ${res.status}).`,
        });
        return;
      }
      const next = (await res.json()) as OpsDashboardPayload;
      setData(next);
    } catch {
      setFeedback({ tone: "error", text: "Network error while refreshing operations snapshot." });
    } finally {
      setRefreshing(false);
    }
  }, []);

  const handleResetBreaker = useCallback(
    async (breakerKey: ResettableBreakerKey, overrideCurrentUtcDay = false) => {
      setActionKey(`reset:${breakerKey}`);
      setFeedback(null);
      try {
        const res = await fetch("/api/admin/circuit-breakers/reset", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ breakerKey, overrideCurrentUtcDay }),
        });
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        if (!res.ok) {
          setFeedback({
            tone: "error",
            text: body?.message ?? `Failed to reset ${breakerKey} (HTTP ${res.status}).`,
          });
          return;
        }
        setFeedback({
          tone: "ok",
          text: overrideCurrentUtcDay
            ? `Cleared ${breakerKey} with UTC-day override.`
            : `Reset ${breakerKey} to closed.`,
        });
        await refresh();
      } catch {
        setFeedback({ tone: "error", text: `Network error resetting ${breakerKey}.` });
      } finally {
        setActionKey(null);
      }
    },
    [refresh],
  );

  const handleTestAndResume = useCallback(async () => {
    setActionKey("probe:lithosai_billing_402");
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/ops/test-and-resume", { method: "POST" });
      const body = (await res.json().catch(() => null)) as {
        resumed?: boolean;
        message?: string;
        probe?: { ttltMs?: number; httpStatus?: number | null };
      } | null;
      if (!res.ok || !body?.resumed) {
        setFeedback({
          tone: "error",
          text: body?.message ?? "LithosAI probe failed. Billing latch remains open.",
        });
        await refresh();
        return;
      }
      setFeedback({
        tone: "ok",
        text: `LithosAI probe succeeded (HTTP ${body.probe?.httpStatus ?? 200}, ${body.probe?.ttltMs ?? 0}ms). Billing latch cleared.`,
      });
      await refresh();
    } catch {
      setFeedback({
        tone: "error",
        text: "Network error while running LithosAI Test & Resume probe.",
      });
    } finally {
      setActionKey(null);
    }
  }, [refresh]);

  const subsystemEntries: Array<[string, OpsDashboardPayload["health"]["subsystems"]["postgres"]]> =
    [
      ["Postgres", data.health.subsystems.postgres],
      ["TEI Embeddings", data.health.subsystems.tei],
      ["pg-boss Worker", data.health.subsystems.pgBoss],
      ["Circuit Breakers", data.health.subsystems.circuitBreakers],
      ["Daily Spend", data.health.subsystems.dailySpend],
      ["VPS Disk", data.health.subsystems.disk],
    ];

  const spendBarPct = Math.min(100, Math.max(0, data.spend.utilizationPct));
  const cacheHitLow =
    data.telemetry24h.multiTurnCalls > 0 &&
    data.telemetry24h.multiTurnCacheHitPct !== null &&
    data.telemetry24h.multiTurnCacheHitPct < 60;

  return (
    <div
      data-testid="admin-ops-dashboard"
      className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6"
    >
      <header className="flex flex-col gap-4 border-b border-[var(--border-default)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-4xl leading-none tracking-[-0.01em] text-[var(--ink-primary)]">
              Operations
            </h1>
            <span
              data-testid="ops-overall-status"
              className={`font-metrics inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] uppercase tracking-[0.06em] ${STATUS_STYLES[data.health.status]}`}
            >
              {data.health.status}
            </span>
          </div>
          <p className="text-sm text-[var(--ink-secondary)]">
            Postgres-native telemetry, circuit breakers, queue health, and alert state (zero
            external sidecars).
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-metrics text-xs text-[var(--ink-muted)]">
            Checked {new Date(data.checkedAt).toISOString().replace("T", " ").slice(0, 19)} UTC
          </span>
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={refreshing}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--border-interactive)] bg-[var(--bg-elevated)] px-3 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent-sand-dim)] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      {feedback ? (
        <div
          data-testid="ops-action-feedback"
          role="status"
          className={`rounded-[var(--radius-md)] border px-4 py-3 text-sm ${
            feedback.tone === "ok"
              ? "border-[var(--status-emerald)]/40 bg-[var(--status-emerald)]/10 text-[var(--status-emerald)]"
              : "border-[var(--status-coral)]/40 bg-[var(--status-coral)]/10 text-[var(--status-coral)]"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      {/* Deep Health Subsystems */}
      <section aria-label="Subsystem health" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {subsystemEntries.map(([label, sub]) => (
          <article
            key={label}
            className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-[var(--ink-primary)]">{label}</h2>
              <span
                className={`font-metrics rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.06em] ${STATUS_STYLES[sub.status]}`}
              >
                {sub.status}
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
              {sub.summary}
            </p>
          </article>
        ))}
      </section>

      {/* Spend & 24h Telemetry Summary */}
      <section aria-label="Spend and 24-hour telemetry" className="grid gap-4 md:grid-cols-4">
        <article className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 md:col-span-2">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-xs uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              UTC Daily Spend ({data.spend.utcDate})
            </h2>
            <span className="font-metrics text-xs text-[var(--ink-secondary)]">
              {data.spend.utilizationPct.toFixed(1)}%
            </span>
          </div>
          <p className="font-metrics mt-2 text-2xl text-[var(--ink-primary)]">
            {formatUsd(data.spend.totalUsd)}{" "}
            <span className="text-sm text-[var(--ink-muted)]">
              / {formatUsd(data.spend.budgetUsd)}
            </span>
          </p>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
            <div
              className={`h-full transition-all ${
                data.spend.utilizationPct >= 100
                  ? "bg-[var(--status-coral)]"
                  : data.spend.utilizationPct >= 80
                    ? "bg-[var(--status-amber)]"
                    : "bg-[var(--accent-sand)]"
              }`}
              style={{ width: `${spendBarPct}%` }}
            />
          </div>
          <p className="font-metrics mt-2 text-[11px] text-[var(--ink-muted)]">
            LithosAI {formatUsd(data.spend.lithosaiUsd)} · Parallel{" "}
            {formatUsd(data.spend.parallelUsd)}
          </p>
        </article>

        <article className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
          <h2 className="text-xs uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            24h Calls & Cache Hit
          </h2>
          <p className="font-metrics mt-2 text-2xl text-[var(--ink-primary)]">
            {data.telemetry24h.callCount}{" "}
            <span className="text-xs text-[var(--ink-muted)]">
              ({data.telemetry24h.errorCount} err)
            </span>
          </p>
          <p
            className={`font-metrics mt-2 text-xs ${
              cacheHitLow ? "text-[var(--status-amber)]" : "text-[var(--status-emerald)]"
            }`}
          >
            turn ≥ 2 cache: {formatPct(data.telemetry24h.multiTurnCacheHitPct)} (
            {data.telemetry24h.multiTurnCalls} calls)
          </p>
        </article>

        <article className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
          <h2 className="text-xs uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            24h Latency (p50 / p95)
          </h2>
          <p className="font-metrics mt-2 text-sm text-[var(--ink-primary)]">
            TTFB: {formatDuration(data.telemetry24h.ttfbP50Ms)} /{" "}
            {formatDuration(data.telemetry24h.ttfbP95Ms)}
          </p>
          <p className="font-metrics mt-1 text-sm text-[var(--ink-secondary)]">
            TTLT: {formatDuration(data.telemetry24h.ttltP50Ms)} /{" "}
            {formatDuration(data.telemetry24h.ttltP95Ms)}
          </p>
          <p className="font-metrics mt-2 text-[11px] text-[var(--ink-muted)]">
            Reasoning tok: {data.telemetry24h.reasoningTokens.toLocaleString()}
          </p>
        </article>
      </section>

      {/* Circuit Breakers & Test & Resume */}
      <section className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="font-display text-2xl text-[var(--ink-primary)]">Circuit Breakers</h2>
          <span className="font-metrics text-xs text-[var(--ink-muted)]">
            Public AI state: {data.aiStatus.state}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--ink-muted)]">
                <th className="py-2 pr-4 font-medium">Breaker</th>
                <th className="py-2 pr-4 font-medium">State</th>
                <th className="py-2 pr-4 font-medium">Failures</th>
                <th className="py-2 pr-4 font-medium">Updated</th>
                <th className="py-2 font-medium text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {data.breakers.map((b) => {
                const badgeTone =
                  b.state === "closed"
                    ? STATUS_STYLES.healthy
                    : b.state === "open"
                      ? STATUS_STYLES.unhealthy
                      : STATUS_STYLES.degraded;
                return (
                  <tr key={b.breakerKey} data-testid={`breaker-row-${b.breakerKey}`}>
                    <td className="py-3 pr-4">
                      <div className="font-medium text-[var(--ink-primary)]">
                        {BREAKER_LABELS[b.breakerKey] ?? b.breakerKey}
                      </div>
                      <div className="font-metrics text-[11px] text-[var(--ink-muted)]">
                        {b.breakerKey}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        data-testid={`breaker-state-${b.breakerKey}`}
                        className={`font-metrics rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.06em] ${badgeTone}`}
                      >
                        {b.state}
                      </span>
                    </td>
                    <td className="font-metrics py-3 pr-4 text-[var(--ink-secondary)]">
                      {b.failureCount}
                    </td>
                    <td className="font-metrics py-3 pr-4 text-[var(--ink-muted)]">
                      {new Date(b.updatedAt).toISOString().slice(11, 19)} UTC
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-2">
                        {b.breakerKey === "lithosai_billing_402" ? (
                          <button
                            type="button"
                            data-testid="test-and-resume-button"
                            disabled={actionKey !== null}
                            onClick={() => void handleTestAndResume()}
                            className="inline-flex min-h-[32px] items-center rounded-[var(--radius-md)] bg-[var(--accent-sand)] px-3 text-xs font-medium text-[var(--ink-on-sand)] hover:bg-[var(--accent-sand-hover)] disabled:opacity-60"
                          >
                            {actionKey === "probe:lithosai_billing_402"
                              ? "Probing…"
                              : "Test & Resume"}
                          </button>
                        ) : null}
                        {isResettable(b.breakerKey) && b.breakerKey !== "lithosai_billing_402" ? (
                          <button
                            type="button"
                            data-testid={`reset-breaker-${b.breakerKey}`}
                            disabled={actionKey !== null}
                            onClick={() =>
                              void handleResetBreaker(
                                b.breakerKey as ResettableBreakerKey,
                                b.breakerKey === "global_ai_daily",
                              )
                            }
                            className="inline-flex min-h-[32px] items-center rounded-[var(--radius-md)] border border-[var(--border-interactive)] px-2.5 text-xs text-[var(--ink-primary)] hover:border-[var(--accent-sand-dim)] disabled:opacity-60"
                          >
                            {b.breakerKey === "global_ai_daily" ? "Override Today" : "Reset"}
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Queues/DLQ & Alerts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-display text-2xl text-[var(--ink-primary)]">pg-boss & DLQ</h2>
            <span className="font-metrics text-xs text-[var(--ink-secondary)]">
              DLQ: {data.queueStatus.dlqCount} · Worker:{" "}
              {data.queueStatus.workerHeartbeat.present
                ? data.queueStatus.workerHeartbeat.stale
                  ? "stale"
                  : formatDuration(data.queueStatus.workerHeartbeat.ageMs)
                : "missing"}
            </span>
          </div>

          {data.queueStatus.queues.length === 0 ? (
            <p className="text-xs text-[var(--ink-muted)]">
              {data.queueStatus.schemaReady
                ? "No queued or active pg-boss jobs recorded yet."
                : "pg-boss schema initializes automatically when the worker starts."}
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--ink-muted)]">
                  <th className="py-1.5 pr-3 font-medium">Queue</th>
                  <th className="py-1.5 pr-3 font-medium">State</th>
                  <th className="py-1.5 text-right font-medium">Count</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {data.queueStatus.queues.map((q) => (
                  <tr key={`${q.name}:${q.state}`}>
                    <td className="font-metrics py-2 pr-3 text-[var(--ink-primary)]">{q.name}</td>
                    <td className="font-metrics py-2 pr-3 text-[var(--ink-secondary)]">
                      {q.state}
                    </td>
                    <td className="font-metrics py-2 text-right text-[var(--ink-primary)]">
                      {q.count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {data.queueStatus.dlqJobs.length > 0 ? (
            <div className="mt-4 space-y-2 border-t border-[var(--border-subtle)] pt-3">
              <h3 className="text-xs font-medium text-[var(--status-amber)]">Recent DLQ Jobs</h3>
              <ul className="space-y-1.5">
                {data.queueStatus.dlqJobs.map((job) => (
                  <li
                    key={job.id}
                    className="font-metrics flex items-center justify-between gap-2 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-[11px] text-[var(--ink-secondary)]"
                  >
                    <span className="truncate">
                      {job.id.slice(0, 8)} · {job.state}
                    </span>
                    <span>retries: {job.retryCount}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        <section className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-display text-2xl text-[var(--ink-primary)]">Alert States</h2>
            <span className="font-metrics text-xs text-[var(--ink-muted)]">15m cooldown dedup</span>
          </div>

          {data.alerts.length === 0 ? (
            <p className="text-xs text-[var(--ink-muted)]">No alert transitions recorded yet.</p>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {data.alerts.map((alert) => (
                <li
                  key={alert.alertKey}
                  data-testid={`alert-row-${alert.alertKey}`}
                  className="flex items-start justify-between gap-3 py-2.5 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-metrics font-medium text-[var(--ink-primary)]">
                      {alert.alertKey}
                    </div>
                    {alert.lastSummary ? (
                      <p className="text-[11px] text-[var(--ink-secondary)]">{alert.lastSummary}</p>
                    ) : null}
                  </div>
                  <span
                    className={`font-metrics shrink-0 rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.06em] ${
                      alert.active ? STATUS_STYLES.unhealthy : STATUS_STYLES.healthy
                    }`}
                  >
                    {alert.active ? alert.severity : "clear"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Nightly Daily Rollups */}
      <section className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-display text-2xl text-[var(--ink-primary)]">Daily Rollups (14d)</h2>
          <span className="font-metrics text-xs text-[var(--ink-muted)]">
            00:15 UTC rollup · 90d raw retention
          </span>
        </div>

        {data.dailyRollups.length === 0 ? (
          <p className="text-xs text-[var(--ink-muted)]">No nightly rollup rows aggregated yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--ink-muted)]">
                  <th className="py-2 pr-3 font-medium">UTC Date</th>
                  <th className="py-2 pr-3 font-medium">Provider / Purpose</th>
                  <th className="py-2 pr-3 text-right font-medium">Calls (Err)</th>
                  <th className="py-2 pr-3 text-right font-medium">turn≥2 Cache</th>
                  <th className="py-2 pr-3 text-right font-medium">TTFB p50/p95</th>
                  <th className="py-2 pr-3 text-right font-medium">TTLT p50/p95</th>
                  <th className="py-2 text-right font-medium">Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {data.dailyRollups.map((r) => (
                  <tr key={`${r.utcDate}:${r.provider}:${r.purpose}:${r.model}`}>
                    <td className="font-metrics py-2 pr-3 text-[var(--ink-primary)]">
                      {r.utcDate}
                    </td>
                    <td className="font-metrics py-2 pr-3 text-[var(--ink-secondary)]">
                      {r.provider} · {r.purpose}
                    </td>
                    <td className="font-metrics py-2 pr-3 text-right text-[var(--ink-primary)]">
                      {r.callCount} ({r.errorCount})
                    </td>
                    <td className="font-metrics py-2 pr-3 text-right text-[var(--ink-secondary)]">
                      {formatPct(r.multiTurnCacheHitPct)}
                    </td>
                    <td className="font-metrics py-2 pr-3 text-right text-[var(--ink-secondary)]">
                      {formatDuration(r.ttfbP50Ms)} / {formatDuration(r.ttfbP95Ms)}
                    </td>
                    <td className="font-metrics py-2 pr-3 text-right text-[var(--ink-secondary)]">
                      {formatDuration(r.ttltP50Ms)} / {formatDuration(r.ttltP95Ms)}
                    </td>
                    <td className="font-metrics py-2 text-right text-[var(--accent-sand)]">
                      {formatUsd(r.costUsd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export function AdminOpsDenied() {
  return (
    <div
      data-testid="admin-ops-denied"
      className="mx-auto flex max-w-lg flex-col items-center gap-3 px-6 py-20 text-center"
    >
      <ShieldAlert className="h-8 w-8 text-[var(--status-amber)]" aria-hidden="true" />
      <h1 className="font-display text-3xl text-[var(--ink-primary)]">Operator access required</h1>
      <p className="text-sm text-[var(--ink-secondary)]">
        This operations console is restricted to designated Intercept operators listed in{" "}
        <code className="font-metrics text-[var(--accent-sand-dim)]">ADMIN_WORKOS_USER_IDS</code>.
      </p>
    </div>
  );
}
