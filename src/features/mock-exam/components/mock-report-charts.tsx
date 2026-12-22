"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EXAM_DOMAIN_IDS, type ExamDomainId } from "@/core/mock-exam/constants";
import type {
  DomainScoreBucket,
  ReadinessHistoryPoint,
  ScenarioScoreBucket,
} from "@/core/mock-exam/scoring";
import { EXAM_DOMAINS, EXAM_SCENARIOS } from "@/curriculum/registries";

interface DomainChartProps {
  readonly domainBreakdown: Readonly<Record<ExamDomainId, DomainScoreBucket>>;
  readonly scenarioBreakdown: readonly ScenarioScoreBucket[];
  readonly history: readonly ReadinessHistoryPoint[];
}

export function MockReportCharts({
  domainBreakdown,
  scenarioBreakdown,
  history,
}: DomainChartProps) {
  const domainData = EXAM_DOMAIN_IDS.map((domain) => {
    const b = domainBreakdown[domain];
    return {
      label: `${domain} (${EXAM_DOMAINS[domain].weightPercent}%)`,
      name: EXAM_DOMAINS[domain].name,
      accuracyPct: Math.round(b.accuracy * 100),
      correct: b.correct,
      total: b.total,
    };
  });

  const scenarioData = scenarioBreakdown.map((s) => ({
    label: s.scenarioId,
    name: EXAM_SCENARIOS[s.scenarioId].name,
    accuracyPct: Math.round(s.accuracy * 100),
    correct: s.correct,
    total: s.total,
  }));

  const trendData = history.map((point) => ({
    label: `#${point.sittingNumber}`,
    score: point.score,
    blueprint: `v${point.blueprintVersion}`,
  }));

  return (
    <div className="grid gap-4 lg:grid-cols-2" data-testid="mock-report-charts">
      <section className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <h3 className="font-display text-[20px] text-[var(--ink-primary)]">
          Exam Domain Breakdown
        </h3>
        <p className="mb-4 text-xs text-[var(--ink-muted)]">
          Accuracy percentage per weighted CCAR-F v1.2 Exam Domain (target ≥ 75%).
        </p>
        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={domainData} layout="vertical" margin={{ left: 16, right: 24 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#202532" horizontal={false} />
              <XAxis
                type="number"
                domain={[0, 100]}
                tick={{ fill: "#969db0", fontSize: 11 }}
                tickFormatter={(v) => `${v}%`}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={82}
                tick={{ fill: "#c5cad6", fontSize: 11 }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#13161e",
                  borderColor: "#2d3445",
                  color: "#e8e5dd",
                  fontSize: "12px",
                }}
                formatter={(
                  value: unknown,
                  _name: unknown,
                  item: { payload?: { correct?: number; total?: number; name?: string } },
                ) => [
                  `${String(value)}% (${item.payload?.correct ?? 0}/${item.payload?.total ?? 0})`,
                  item.payload?.name ?? "Accuracy",
                ]}
              />
              <ReferenceLine x={75} stroke="#f0d2a0" strokeDasharray="4 4" />
              <Bar dataKey="accuracyPct" radius={[0, 4, 4, 0]}>
                {domainData.map((entry) => (
                  <Cell key={entry.label} fill={entry.accuracyPct >= 75 ? "#72cca0" : "#e8b96a"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <h3 className="font-display text-[20px] text-[var(--ink-primary)]">
          Exam Scenario Breakdown
        </h3>
        <p className="mb-4 text-xs text-[var(--ink-muted)]">
          Performance across the four sampled CCAR-F production Exam Scenarios.
        </p>
        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={scenarioData} margin={{ left: 0, right: 16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#202532" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: "#c5cad6", fontSize: 12 }} />
              <YAxis
                domain={[0, 100]}
                tick={{ fill: "#969db0", fontSize: 11 }}
                tickFormatter={(v) => `${v}%`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#13161e",
                  borderColor: "#2d3445",
                  color: "#e8e5dd",
                  fontSize: "12px",
                }}
                formatter={(
                  value: unknown,
                  _name: unknown,
                  item: { payload?: { correct?: number; total?: number; name?: string } },
                ) => [
                  `${String(value)}% (${item.payload?.correct ?? 0}/${item.payload?.total ?? 0})`,
                  item.payload?.name ?? "Scenario",
                ]}
              />
              <ReferenceLine y={75} stroke="#f0d2a0" strokeDasharray="4 4" />
              <Bar dataKey="accuracyPct" fill="#89afe6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {trendData.length >= 2 ? (
        <section className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-2">
          <h3 className="font-display text-[20px] text-[var(--ink-primary)]">
            Strict Mock Readiness Trend
          </h3>
          <p className="mb-4 text-xs text-[var(--ink-muted)]">
            Simulated Readiness Score progression across uncontaminated Strict Mock Exams only.
            Repeat Practice Mocks never appear on this curve.
          </p>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData} margin={{ left: 8, right: 24, top: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#202532" />
                <XAxis dataKey="label" tick={{ fill: "#c5cad6", fontSize: 12 }} />
                <YAxis domain={[100, 1000]} tick={{ fill: "#969db0", fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#13161e",
                    borderColor: "#2d3445",
                    color: "#e8e5dd",
                    fontSize: "12px",
                  }}
                />
                <ReferenceLine
                  y={720}
                  stroke="#f0d2a0"
                  strokeDasharray="4 4"
                  label={{ value: "720 target", fill: "#f0d2a0", fontSize: 11, position: "right" }}
                />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="#72cca0"
                  strokeWidth={2}
                  dot={{ r: 5, fill: "#f0d2a0" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      ) : null}
    </div>
  );
}

export function MockTrendChart({
  history,
}: {
  readonly history: readonly ReadinessHistoryPoint[];
}) {
  if (history.length < 2) return null;
  const trendData = history.map((point) => ({
    label: `Sitting #${point.sittingNumber}`,
    score: point.score,
  }));

  return (
    <div className="h-[190px] w-full" data-testid="mock-hub-trend-chart">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={trendData} margin={{ left: 0, right: 24, top: 8, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#202532" />
          <XAxis dataKey="label" tick={{ fill: "#c5cad6", fontSize: 11 }} />
          <YAxis domain={[100, 1000]} tick={{ fill: "#969db0", fontSize: 11 }} />
          <Tooltip
            contentStyle={{
              backgroundColor: "#13161e",
              borderColor: "#2d3445",
              color: "#e8e5dd",
              fontSize: "12px",
            }}
          />
          <ReferenceLine y={720} stroke="#f0d2a0" strokeDasharray="4 4" />
          <Line
            type="monotone"
            dataKey="score"
            stroke="#72cca0"
            strokeWidth={2}
            dot={{ r: 4, fill: "#f0d2a0" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
