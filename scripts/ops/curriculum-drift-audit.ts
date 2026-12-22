#!/usr/bin/env -S tsx --conditions=react-server
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { loadServerCurriculumKeys } from "@/curriculum/keys-loader";
import { loadPublicCurriculum } from "@/curriculum/loader";
import { OFFICIAL_EXAM_GUIDE_V1_2_URL } from "@/curriculum/registries";

export const DRIFT_AUDIT_MARKER = "<!-- intercept-curriculum-drift-audit -->";
export const BASELINE_COMMENT_START = "<!-- intercept-drift-baseline:start";
export const BASELINE_COMMENT_END = "intercept-drift-baseline:end -->";
export const RUNTIME_NOTE_MAX_AGE_DAYS = 90;

const MS_PER_DAY = 86_400_000;
const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_CONCURRENCY = 6;
const DEFAULT_MAX_RETRIES = 1;
const GET_FALLBACK_STATUSES = new Set([403, 405, 501]);

export type UrlAuditClassification =
  "ok" | "etag_changed" | "http_4xx" | "http_5xx" | "timeout" | "network_error";

export interface RuntimeNoteAuditInput {
  readonly id: string;
  readonly lessonId: string;
  readonly title: string;
  readonly verifiedAt: string;
  readonly sourceUrl: string;
  readonly additionalSourceUrls?: readonly string[];
}

export interface AgedRuntimeNote {
  readonly id: string;
  readonly lessonId: string;
  readonly title: string;
  readonly verifiedAt: string;
  readonly sourceUrl: string;
  readonly ageDays: number;
}

export interface UrlAuditResult {
  readonly url: string;
  readonly methodUsed: "HEAD" | "GET";
  readonly status: number | null;
  readonly etag: string | null;
  readonly previousEtag?: string;
  readonly etagChanged: boolean;
  readonly classification: UrlAuditClassification;
  readonly error?: string;
}

export interface DriftAuditReport {
  readonly generatedAt: string;
  readonly nowDate: string;
  readonly maxAgeDays: number;
  readonly totalUrlsChecked: number;
  readonly totalRuntimeNotesChecked: number;
  readonly hasFindings: boolean;
  readonly urlChecks: readonly UrlAuditResult[];
  readonly agedRuntimeNotes: readonly AgedRuntimeNote[];
  readonly nextBaselineEtags: Readonly<Record<string, string>>;
}

export interface ProbeUrlsOptions {
  readonly fetchImpl?: typeof fetch;
  readonly timeoutMs?: number;
  readonly concurrency?: number;
  readonly maxRetries?: number;
  readonly baselineEtags?: Readonly<Record<string, string>>;
}

export interface RunDriftAuditOptions {
  readonly now?: Date;
  readonly maxAgeDays?: number;
  readonly curriculumRootDir?: string;
  readonly baselineEtags?: Readonly<Record<string, string>>;
  readonly fetchImpl?: typeof fetch;
  readonly timeoutMs?: number;
  readonly concurrency?: number;
  readonly maxRetries?: number;
  readonly skipNetwork?: boolean;
}

function normalizeHttpUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    parsed.hash = "";
    return parsed.toString();
  } catch {
    return null;
  }
}

export function collectCitedUrls(input: {
  readonly runtimeNotes: readonly RuntimeNoteAuditInput[];
  readonly extraUrls?: readonly string[];
  readonly itemSourceRefs?: readonly (readonly string[])[];
}): string[] {
  const unique = new Set<string>();
  const add = (candidate: string): void => {
    const normalized = normalizeHttpUrl(candidate);
    if (normalized) {
      unique.add(normalized);
    }
  };

  for (const url of input.extraUrls ?? []) {
    add(url);
  }
  for (const note of input.runtimeNotes) {
    add(note.sourceUrl);
    for (const extra of note.additionalSourceUrls ?? []) {
      add(extra);
    }
  }
  for (const refs of input.itemSourceRefs ?? []) {
    for (const ref of refs) {
      add(ref);
    }
  }

  return [...unique].sort((a, b) => a.localeCompare(b));
}

function parseIsoUtcMidnight(dateStr: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    throw new Error(`Invalid ISO date (expected YYYY-MM-DD): "${dateStr}"`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Date.UTC(year, month - 1, day);
}

function formatUtcDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function findAgedRuntimeNotes(
  notes: readonly RuntimeNoteAuditInput[],
  now: Date,
  maxAgeDays = RUNTIME_NOTE_MAX_AGE_DAYS,
): AgedRuntimeNote[] {
  const todayUtc = parseIsoUtcMidnight(formatUtcDate(now));
  const aged: AgedRuntimeNote[] = [];

  for (const note of notes) {
    const verifiedUtc = parseIsoUtcMidnight(note.verifiedAt);
    const ageDays = Math.floor((todayUtc - verifiedUtc) / MS_PER_DAY);
    if (ageDays > maxAgeDays) {
      aged.push({
        id: note.id,
        lessonId: note.lessonId,
        title: note.title,
        verifiedAt: note.verifiedAt,
        sourceUrl: note.sourceUrl,
        ageDays,
      });
    }
  }

  return aged.sort((a, b) => b.ageDays - a.ageDays || a.id.localeCompare(b.id));
}

function extractEtagMap(parsed: unknown): Record<string, string> {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {};
  }
  const record = parsed as Record<string, unknown>;
  const source =
    record.nextBaselineEtags && typeof record.nextBaselineEtags === "object"
      ? (record.nextBaselineEtags as Record<string, unknown>)
      : record.etags && typeof record.etags === "object"
        ? (record.etags as Record<string, unknown>)
        : record;

  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(source)) {
    if (typeof value === "string" && value.trim().length > 0 && normalizeHttpUrl(key)) {
      out[key] = value.trim();
    }
  }
  return out;
}

export function parseBaselineEtags(raw: string): Record<string, string> {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {};
  }

  const startIdx = trimmed.indexOf(BASELINE_COMMENT_START);
  if (startIdx !== -1) {
    const afterStart = trimmed.slice(startIdx + BASELINE_COMMENT_START.length);
    const endIdx = afterStart.indexOf(BASELINE_COMMENT_END);
    if (endIdx !== -1) {
      const jsonText = afterStart.slice(0, endIdx).trim();
      try {
        return extractEtagMap(JSON.parse(jsonText));
      } catch {
        return {};
      }
    }
  }

  try {
    return extractEtagMap(JSON.parse(trimmed));
  } catch {
    return {};
  }
}

function isTimeoutError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  return (
    error.name === "TimeoutError" ||
    error.name === "AbortError" ||
    /timed? ?out|abort/i.test(error.message)
  );
}

async function performSingleRequest(
  fetchImpl: typeof fetch,
  url: string,
  method: "HEAD" | "GET",
  timeoutMs: number,
): Promise<{ status: number; etag: string | null }> {
  const response = await fetchImpl(url, {
    method,
    redirect: "follow",
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      "user-agent": "intercept-curriculum-drift-audit/1.0 (+github-actions)",
    },
  });
  const etagHeader = response.headers.get("etag");
  const etag = etagHeader && etagHeader.trim().length > 0 ? etagHeader.trim() : null;
  if (response.body) {
    await response.body.cancel().catch(() => undefined);
  }
  return { status: response.status, etag };
}

function classifyHttpStatus(
  status: number,
  etag: string | null,
  previousEtag: string | undefined,
): { classification: UrlAuditClassification; etagChanged: boolean } {
  if (status >= 200 && status < 400) {
    const etagChanged = previousEtag !== undefined && etag !== null && etag !== previousEtag;
    return {
      classification: etagChanged ? "etag_changed" : "ok",
      etagChanged,
    };
  }
  if (status >= 400 && status < 500) {
    return { classification: "http_4xx", etagChanged: false };
  }
  return { classification: "http_5xx", etagChanged: false };
}

function isRetryableFailure(
  classification: UrlAuditClassification,
  status: number | null,
): boolean {
  if (classification === "network_error" || classification === "timeout") {
    return true;
  }
  if (classification === "http_5xx") {
    return true;
  }
  return status === 429;
}

async function probeSingleUrl(
  url: string,
  options: Required<Omit<ProbeUrlsOptions, "baselineEtags">> & {
    baselineEtags: Readonly<Record<string, string>>;
  },
): Promise<UrlAuditResult> {
  const previousEtag = options.baselineEtags[url];
  let lastResult: UrlAuditResult = {
    url,
    methodUsed: "HEAD",
    status: null,
    etag: null,
    ...(previousEtag !== undefined ? { previousEtag } : {}),
    etagChanged: false,
    classification: "network_error",
    error: "No probe attempt executed",
  };

  for (let attempt = 0; attempt <= options.maxRetries; attempt += 1) {
    let methodUsed: "HEAD" | "GET" = "HEAD";
    try {
      let res = await performSingleRequest(options.fetchImpl, url, "HEAD", options.timeoutMs);
      const shouldFallbackToGet =
        GET_FALLBACK_STATUSES.has(res.status) ||
        (res.status >= 200 && res.status < 300 && res.etag === null);

      if (shouldFallbackToGet) {
        methodUsed = "GET";
        res = await performSingleRequest(options.fetchImpl, url, "GET", options.timeoutMs);
      }

      const { classification, etagChanged } = classifyHttpStatus(
        res.status,
        res.etag,
        previousEtag,
      );
      lastResult = {
        url,
        methodUsed,
        status: res.status,
        etag: res.etag,
        ...(previousEtag !== undefined ? { previousEtag } : {}),
        etagChanged,
        classification,
      };

      if (!isRetryableFailure(classification, res.status)) {
        return lastResult;
      }
    } catch (error) {
      const timeout = isTimeoutError(error);
      lastResult = {
        url,
        methodUsed,
        status: null,
        etag: null,
        ...(previousEtag !== undefined ? { previousEtag } : {}),
        etagChanged: false,
        classification: timeout ? "timeout" : "network_error",
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  return lastResult;
}

export async function probeUrls(
  urls: readonly string[],
  options: ProbeUrlsOptions = {},
): Promise<UrlAuditResult[]> {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const timeoutMs = Math.max(50, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const concurrency = Math.max(
    1,
    Math.min(options.concurrency ?? DEFAULT_CONCURRENCY, urls.length || 1),
  );
  const maxRetries = Math.max(0, options.maxRetries ?? DEFAULT_MAX_RETRIES);
  const baselineEtags = options.baselineEtags ?? {};

  const results = new Array<UrlAuditResult>(urls.length);
  let cursor = 0;

  const workers = Array.from({ length: concurrency }, async () => {
    while (cursor < urls.length) {
      const idx = cursor;
      cursor += 1;
      const targetUrl = urls[idx];
      if (!targetUrl) {
        continue;
      }
      results[idx] = await probeSingleUrl(targetUrl, {
        fetchImpl,
        timeoutMs,
        concurrency,
        maxRetries,
        baselineEtags,
      });
    }
  });

  await Promise.all(workers);
  return results;
}

function escapeMarkdownCell(text: string): string {
  return text.replaceAll("|", "\\|").replaceAll("\n", " ").trim();
}

export function renderDriftAuditMarkdown(report: DriftAuditReport): string {
  const brokenUrls = report.urlChecks.filter(
    (u) => u.classification !== "ok" && u.classification !== "etag_changed",
  );
  const changedEtags = report.urlChecks.filter((u) => u.classification === "etag_changed");

  const lines: string[] = [
    DRIFT_AUDIT_MARKER,
    "# Monthly Curriculum Primary-Source Drift Audit",
    "",
    `- **Generated at**: \`${report.generatedAt}\` (reference date \`${report.nowDate}\`)`,
    `- **Public URLs checked**: ${report.totalUrlsChecked}`,
    `- **Runtime Notes checked**: ${report.totalRuntimeNotesChecked} (max age: ${report.maxAgeDays} days)`,
    `- **Status**: ${report.hasFindings ? "Drift / aging findings detected — manual review required" : "Clean — no broken links, ETag changes, or aged Runtime Notes"}`,
    `- **Summary**: ${brokenUrls.length} unreachable/error URL(s), ${changedEtags.length} ETag change(s), ${report.agedRuntimeNotes.length} Runtime Note(s) older than ${report.maxAgeDays} days`,
    "",
    "> Public URLs, HTTP statuses, ETags, and Runtime Note dates only. No answer keys, rationales, or distractor misconceptions are included, and no automated curriculum edits are performed.",
    "",
  ];

  if (brokenUrls.length > 0) {
    lines.push("## Broken / Error URLs", "");
    lines.push("| URL | Method | Status | Classification | Detail |");
    lines.push("| --- | --- | --- | --- | --- |");
    for (const item of brokenUrls) {
      lines.push(
        `| ${escapeMarkdownCell(item.url)} | ${item.methodUsed} | ${item.status ?? "—"} | \`${item.classification}\` | ${escapeMarkdownCell(item.error ?? "—")} |`,
      );
    }
    lines.push("");
  }

  if (changedEtags.length > 0) {
    lines.push("## Changed ETags", "");
    lines.push("| URL | Method | Status | Previous ETag | Current ETag |");
    lines.push("| --- | --- | --- | --- | --- |");
    for (const item of changedEtags) {
      lines.push(
        `| ${escapeMarkdownCell(item.url)} | ${item.methodUsed} | ${item.status ?? "—"} | \`${escapeMarkdownCell(item.previousEtag ?? "—")}\` | \`${escapeMarkdownCell(item.etag ?? "—")}\` |`,
      );
    }
    lines.push("");
  }

  if (report.agedRuntimeNotes.length > 0) {
    lines.push(`## Runtime Notes Older Than ${report.maxAgeDays} Days`, "");
    lines.push("| Note | Lesson | Verified At | Age | Title | Source URL |");
    lines.push("| --- | --- | --- | --- | --- | --- |");
    for (const note of report.agedRuntimeNotes) {
      lines.push(
        `| \`${note.id}\` | \`${note.lessonId}\` | \`${note.verifiedAt}\` | ${note.ageDays}d | ${escapeMarkdownCell(note.title)} | ${escapeMarkdownCell(note.sourceUrl)} |`,
      );
    }
    lines.push("");
  }

  lines.push("<details>", "<summary>All checked primary-source URLs</summary>", "");
  lines.push("| URL | Method | Status | ETag | Classification |");
  lines.push("| --- | --- | --- | --- | --- |");
  for (const item of report.urlChecks) {
    lines.push(
      `| ${escapeMarkdownCell(item.url)} | ${item.methodUsed} | ${item.status ?? "—"} | \`${escapeMarkdownCell(item.etag ?? "—")}\` | \`${item.classification}\` |`,
    );
  }
  lines.push("", "</details>", "");

  lines.push(
    BASELINE_COMMENT_START,
    JSON.stringify({ nextBaselineEtags: report.nextBaselineEtags }),
    BASELINE_COMMENT_END,
  );

  return `${lines.join("\n")}\n`;
}

export async function runCurriculumDriftAudit(
  options: RunDriftAuditOptions = {},
): Promise<{ report: DriftAuditReport; markdown: string }> {
  const now = options.now ?? new Date();
  const maxAgeDays = options.maxAgeDays ?? RUNTIME_NOTE_MAX_AGE_DAYS;
  const curriculumRootDir =
    options.curriculumRootDir ?? path.resolve(process.cwd(), "src/curriculum");

  const pub = await loadPublicCurriculum(curriculumRootDir);
  // Strictly project sourceRefs URLs only; discard every key/rationale/misconception field immediately.
  const { keys } = await loadServerCurriculumKeys(curriculumRootDir);
  const itemSourceRefs = keys.map((k) => [...k.sourceRefs]);

  const runtimeNotes: RuntimeNoteAuditInput[] = [];
  for (const lesson of pub.lessons) {
    for (const note of lesson.runtimeNotes) {
      runtimeNotes.push({
        id: note.id,
        lessonId: lesson.lessonId,
        title: note.title,
        verifiedAt: note.verifiedAt,
        sourceUrl: note.sourceUrl,
        ...(note.additionalSourceUrls
          ? { additionalSourceUrls: [...note.additionalSourceUrls] }
          : {}),
      });
    }
  }

  const urls = collectCitedUrls({
    runtimeNotes,
    extraUrls: [OFFICIAL_EXAM_GUIDE_V1_2_URL],
    itemSourceRefs,
  });

  const baselineEtags = options.baselineEtags ?? {};
  const agedRuntimeNotes = findAgedRuntimeNotes(runtimeNotes, now, maxAgeDays);
  const urlChecks = options.skipNetwork
    ? urls.map<UrlAuditResult>((url) => ({
        url,
        methodUsed: "HEAD",
        status: null,
        etag: null,
        ...(baselineEtags[url] !== undefined ? { previousEtag: baselineEtags[url] } : {}),
        etagChanged: false,
        classification: "ok",
      }))
    : await probeUrls(urls, {
        fetchImpl: options.fetchImpl,
        timeoutMs: options.timeoutMs,
        concurrency: options.concurrency,
        maxRetries: options.maxRetries,
        baselineEtags,
      });

  const nextBaselineEtags: Record<string, string> = {};
  for (const url of urls) {
    const check = urlChecks.find((c) => c.url === url);
    const chosen = check?.etag ?? baselineEtags[url];
    if (chosen) {
      nextBaselineEtags[url] = chosen;
    }
  }

  const hasUrlFindings =
    !options.skipNetwork && urlChecks.some((check) => check.classification !== "ok");
  const report: DriftAuditReport = {
    generatedAt: now.toISOString(),
    nowDate: formatUtcDate(now),
    maxAgeDays,
    totalUrlsChecked: urls.length,
    totalRuntimeNotesChecked: runtimeNotes.length,
    hasFindings: hasUrlFindings || agedRuntimeNotes.length > 0,
    urlChecks,
    agedRuntimeNotes,
    nextBaselineEtags,
  };

  return {
    report,
    markdown: renderDriftAuditMarkdown(report),
  };
}

function getArgValue(args: readonly string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx === -1) return undefined;
  return args[idx + 1];
}

function getNumericArg(args: readonly string[], flag: string): number | undefined {
  const raw = getArgValue(args, flag);
  if (raw === undefined) return undefined;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Invalid positive numeric value for ${flag}: "${raw}"`);
  }
  return Math.floor(parsed);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const nowRaw = getArgValue(args, "--now");
  const now = nowRaw ? new Date(parseIsoUtcMidnight(nowRaw)) : new Date();
  const maxAgeDays = getNumericArg(args, "--max-age-days") ?? RUNTIME_NOTE_MAX_AGE_DAYS;
  const concurrency = getNumericArg(args, "--concurrency") ?? DEFAULT_CONCURRENCY;
  const timeoutMs = getNumericArg(args, "--timeout-ms") ?? DEFAULT_TIMEOUT_MS;
  const skipNetwork = args.includes("--skip-network");

  const baselinePath = getArgValue(args, "--baseline");
  const baselineMdPath = getArgValue(args, "--baseline-markdown");
  let baselineEtags: Record<string, string> = {};
  if (baselinePath && fs.existsSync(baselinePath)) {
    baselineEtags = {
      ...baselineEtags,
      ...parseBaselineEtags(fs.readFileSync(baselinePath, "utf8")),
    };
  }
  if (baselineMdPath && fs.existsSync(baselineMdPath)) {
    baselineEtags = {
      ...baselineEtags,
      ...parseBaselineEtags(fs.readFileSync(baselineMdPath, "utf8")),
    };
  }

  const { report, markdown } = await runCurriculumDriftAudit({
    now,
    maxAgeDays,
    concurrency,
    timeoutMs,
    baselineEtags,
    skipNetwork,
  });

  const outJson = getArgValue(args, "--out-json");
  const outMd = getArgValue(args, "--out-md");

  if (outJson) {
    fs.mkdirSync(path.dirname(path.resolve(outJson)), { recursive: true });
    fs.writeFileSync(outJson, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  }
  if (outMd) {
    fs.mkdirSync(path.dirname(path.resolve(outMd)), { recursive: true });
    fs.writeFileSync(outMd, markdown, "utf8");
  }

  if (!outJson && !outMd) {
    console.log(markdown);
  } else {
    console.info(
      `[curriculum-drift-audit] Checked ${report.totalUrlsChecked} URLs and ${report.totalRuntimeNotesChecked} Runtime Notes ` +
        `(aged=${report.agedRuntimeNotes.length}, hasFindings=${report.hasFindings})`,
    );
  }
}

const isEntrypoint =
  typeof process.argv[1] === "string" &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isEntrypoint) {
  main().catch((error) => {
    console.error("[curriculum-drift-audit] Fatal error:", error);
    process.exit(1);
  });
}
