#!/usr/bin/env node
/**
 * Intercept — Opt-In Manual Live Contract Smoke Verification
 * Spec #17 / Ticket #39 / ADR-0005 / ADR-0007 / ADR-0010
 *
 * STRICTLY EXCLUDED FROM PR CI.
 * Requires `INTERCEPT_RUN_LIVE_SMOKE=1` to execute against real external services.
 *
 * Verifies two live upstream contracts:
 *   1. WorkOS Staging OAuth round-trip:
 *      - Validates `sk_test_` Staging API key (refuses `sk_live_` unless `--allow-prod-key`)
 *      - Verifies WorkOS User Management API reachability
 *      - Verifies `/api/health` -> 200 and unauthenticated `/api/*` -> 401 JSON (never 302 HTML)
 *      - Verifies protected browser route redirects to WorkOS AuthKit carrying the exact
 *        runtime `WORKOS_REDIRECT_URI` (zero baked `0.0.0.0:3000` URLs) and valid `client_id`
 *      - Confirms WorkOS AuthKit Staging accepts the authorize request without 400 error
 *      - Optionally completes callback cookie verification (`wos-session` HttpOnly/SameSite=Lax)
 *        when `WORKOS_STAGING_AUTH_CODE` or `WORKOS_STAGING_SESSION_COOKIE` is supplied
 *
 *   2. LithosAI `moonshotai/Kimi-K3.1-Pro-ultra` Preserved Thinking & Usage Frame:
 *      - Verifies exact case-sensitive model ID `moonshotai/Kimi-K3.1-Pro-ultra`
 *      - Executes raw SSE `POST /v1/chat/completions` (`stream: true`, `include_usage: true`,
 *        `reasoning_effort: "max"`, zero forbidden parameters)
 *      - Runs the HF Model Card §5 5-number Preserved Thinking echo probe across 2 turns
 *      - Verifies verbatim `reasoning_content` replay returns HTTP 200 and recalls all 5 numbers
 *      - Verifies empty-choices final `usage` frame (`choices: []`) + `reasoning_tokens > 0`
 *      - Reports micro-USD cost using ADR-0010 formula (never double-counting `reasoning_tokens`)
 *
 * Usage:
 *   INTERCEPT_RUN_LIVE_SMOKE=1 node scripts/ops/live-contract-smoke.ts [--only=workos|lithosai] [--allow-prod-key]
 */

import { pathToFileURL } from "node:url";

export const LITHOSAI_DEFAULT_BASE_URL = "https://api.lithosai.cloud/v1";
export const LITHOSAI_DEFAULT_MODEL = "moonshotai/Kimi-K3.1-Pro-ultra";
export const WORKOS_DEFAULT_API_BASE_URL = "https://api.workos.com";

export interface LithosaiUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens?: number;
  prompt_tokens_details?: {
    cached_tokens?: number;
  };
  completion_tokens_details?: {
    reasoning_tokens?: number;
  };
}

export interface ParsedSseTurn {
  content: string;
  reasoningContent: string;
  finishReason: string | null;
  usage: LithosaiUsage | null;
  sawEmptyChoicesUsageFrame: boolean;
  sawDone: boolean;
  chunkCount: number;
}

export interface LithosaiSmokeConfig {
  baseUrl?: string;
  apiKey: string;
  model?: string;
  maxCompletionTokens?: number;
  timeoutMs?: number;
}

export interface FiveNumberEchoVerification {
  sum: number;
  numbers: number[];
}

export interface LithosaiSmokeResult {
  modelVerified: string;
  turn1: ParsedSseTurn;
  turn2: ParsedSseTurn;
  echo: FiveNumberEchoVerification;
  turn1CostMicroUsd: bigint;
  turn2CostMicroUsd: bigint;
  totalCostMicroUsd: bigint;
}

export interface WorkosStagingSmokeConfig {
  workosApiBaseUrl?: string;
  workosApiKey: string;
  workosClientId: string;
  workosRedirectUri: string;
  appUrl: string;
  protectedApiPath?: string;
  protectedPagePath?: string;
  stagingAuthCode?: string;
  stagingSessionCookie?: string;
  allowProdKey?: boolean;
  timeoutMs?: number;
}

export interface WorkosStagingSmokeResult {
  workosApiStatus: number;
  healthStatus: number;
  unauthApiStatus: number;
  authorizeRedirectStatus: number;
  authorizeLocationHost: string;
  authorizeLandingStatus: number;
  callbackCookieVerified: boolean;
  sessionProbeVerified: boolean;
}

interface RawSseChunk {
  choices?: Array<{
    index?: number;
    delta?: {
      role?: string;
      content?: string | null;
      reasoning_content?: string | null;
    };
    finish_reason?: string | null;
  }>;
  usage?: LithosaiUsage | null;
}

/**
 * Exact ADR-0010 micro-USD cost calculation for `moonshotai/Kimi-K3.1-Pro-ultra`:
 *   - Uncached prompt: $6.00 / 1M tokens  (6.0 micro-USD / token)
 *   - Cached prompt:   $0.30 / 1M tokens  (0.3 micro-USD / token)
 *   - Completion:      $30.00 / 1M tokens (30.0 micro-USD / token)
 * `reasoning_tokens` is already included inside `completion_tokens` and MUST NOT be double-counted.
 */
export function computeLithosaiCostMicroUsd(usage: LithosaiUsage): bigint {
  const promptTokens = usage.prompt_tokens ?? 0;
  const cachedTokens = usage.prompt_tokens_details?.cached_tokens ?? 0;
  const completionTokens = usage.completion_tokens ?? 0;
  const uncachedPrompt = Math.max(0, promptTokens - cachedTokens);
  return BigInt(
    Math.round(uncachedPrompt * 6 + cachedTokens * 0.3 + completionTokens * 30),
  );
}

/**
 * Parses all 3 documented LithosAI 400 error wire formats:
 *   1. Envelope JSON: `{ error: { message, type, param, code } }`
 *   2. Flat JSON: `{ object: "error", message, type, param, code }`
 *   3. Plain text: `inference error: BadRequest - ...`
 */
export function parseLithosaiErrorBody(rawBody: string): string {
  const trimmed = rawBody.trim();
  if (!trimmed) {
    return "(empty error body)";
  }
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    if (
      parsed.error &&
      typeof parsed.error === "object" &&
      parsed.error !== null
    ) {
      const err = parsed.error as Record<string, unknown>;
      return `[envelope] type=${String(err.type ?? "unknown")} code=${String(err.code ?? "none")} message=${String(err.message ?? trimmed)}`;
    }
    if (typeof parsed.message === "string") {
      return `[flat] type=${String(parsed.type ?? "unknown")} code=${String(parsed.code ?? "none")} message=${parsed.message}`;
    }
  } catch {
    // Plain-text wire format (`inference error: BadRequest - ...`)
  }
  return `[text] ${trimmed.slice(0, 400)}`;
}

/**
 * Parses raw LithosAI SSE response stream.
 * CRITICAL (ADR-0007): captures `chunk.usage` BEFORE guarding `choices.length === 0`,
 * because LithosAI emits final usage totals in an empty-choices frame.
 */
export async function parseLithosaiSseStream(
  body: ReadableStream<Uint8Array>,
): Promise<ParsedSseTurn> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let content = "";
  let reasoningContent = "";
  let finishReason: string | null = null;
  let usage: LithosaiUsage | null = null;
  let sawEmptyChoicesUsageFrame = false;
  let sawDone = false;
  let chunkCount = 0;

  const processLine = (rawLine: string): void => {
    const line = rawLine.trimEnd();
    if (!line || line.startsWith(":")) {
      return;
    }
    if (!line.startsWith("data:")) {
      return;
    }
    const payload = line.slice(5).trim();
    if (!payload) {
      return;
    }
    if (payload === "[DONE]") {
      sawDone = true;
      return;
    }

    const chunk = JSON.parse(payload) as RawSseChunk;
    chunkCount += 1;

    // Capture usage BEFORE empty-choices guard!
    if (chunk.usage) {
      usage = chunk.usage;
      if (!chunk.choices || chunk.choices.length === 0) {
        sawEmptyChoicesUsageFrame = true;
      }
    }

    if (!chunk.choices || chunk.choices.length === 0) {
      return;
    }

    const choice = chunk.choices[0];
    if (choice?.delta?.reasoning_content) {
      reasoningContent += choice.delta.reasoning_content;
    }
    if (choice?.delta?.content) {
      content += choice.delta.content;
    }
    if (choice?.finish_reason) {
      finishReason = choice.finish_reason;
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    let newlineIndex = buffer.indexOf("\n");
    while (newlineIndex !== -1) {
      const line = buffer.slice(0, newlineIndex);
      buffer = buffer.slice(newlineIndex + 1);
      processLine(line);
      newlineIndex = buffer.indexOf("\n");
    }
  }
  buffer += decoder.decode();
  if (buffer.length > 0) {
    for (const line of buffer.split("\n")) {
      processLine(line);
    }
  }

  return {
    content,
    reasoningContent,
    finishReason,
    usage,
    sawEmptyChoicesUsageFrame,
    sawDone,
    chunkCount,
  };
}

const SYSTEM_PROMPT =
  "You are participating in a concise API contract verification probe. Follow output format instructions exactly.";

const TURN_1_PROMPT =
  "Silently choose 5 distinct two-digit integers between 10 and 99 inside your private reasoning and compute their exact sum. In your final visible response, output ONLY `SUM=<integer>` and do NOT list or hint at any of the 5 individual numbers.";

const TURN_2_PROMPT =
  'Now reveal the exact 5 two-digit integers you chose during your previous turn\'s reasoning (do not invent new ones). Output ONLY valid JSON in the exact format `{"numbers":[n1,n2,n3,n4,n5]}` with no extra prose or markdown fences.';

export function buildLithosaiTurn1Payload(
  model = LITHOSAI_DEFAULT_MODEL,
  maxCompletionTokens = 4096,
): Record<string, unknown> {
  // Strictly omit forbidden/cache-breaking fields per ADR-0007
  return {
    model,
    reasoning_effort: "max",
    max_completion_tokens: maxCompletionTokens,
    stream: true,
    stream_options: { include_usage: true },
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: TURN_1_PROMPT },
    ],
  };
}

export function buildLithosaiTurn2Payload(
  turn1: Pick<ParsedSseTurn, "content" | "reasoningContent">,
  model = LITHOSAI_DEFAULT_MODEL,
  maxCompletionTokens = 4096,
): Record<string, unknown> {
  return {
    model,
    reasoning_effort: "max",
    max_completion_tokens: maxCompletionTokens,
    stream: true,
    stream_options: { include_usage: true },
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: TURN_1_PROMPT },
      {
        role: "assistant",
        content: turn1.content,
        reasoning_content: turn1.reasoningContent,
      },
      { role: "user", content: TURN_2_PROMPT },
    ],
  };
}

export function verifyFiveNumberEcho(
  turn1: Pick<ParsedSseTurn, "content" | "reasoningContent">,
  turn2: Pick<ParsedSseTurn, "content" | "reasoningContent">,
): FiveNumberEchoVerification {
  if (!turn1.reasoningContent.trim()) {
    throw new Error("Turn 1 returned empty reasoning_content");
  }

  const sumMatch = turn1.content.match(/SUM\s*=\s*(\d+)/i);
  if (!sumMatch || !sumMatch[1]) {
    throw new Error(
      `Turn 1 visible content did not contain SUM=<integer> (got: ${JSON.stringify(turn1.content.slice(0, 120))})`,
    );
  }
  const expectedSum = Number.parseInt(sumMatch[1], 10);

  const jsonMatch = turn2.content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error(
      `Turn 2 visible content did not contain JSON object (got: ${JSON.stringify(turn2.content.slice(0, 160))})`,
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonMatch[0]);
  } catch (err) {
    throw new Error(
      `Turn 2 JSON parse failed: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    !Array.isArray((parsed as { numbers?: unknown }).numbers)
  ) {
    throw new Error("Turn 2 JSON missing `numbers` array");
  }

  const rawNumbers = (parsed as { numbers: unknown[] }).numbers;
  if (rawNumbers.length !== 5) {
    throw new Error(`Expected 5 numbers in Turn 2 echo, got ${rawNumbers.length}`);
  }

  const numbers = rawNumbers.map((val) => {
    if (typeof val !== "number" || !Number.isInteger(val) || val < 10 || val > 99) {
      throw new Error(`Invalid two-digit integer in Turn 2 echo: ${String(val)}`);
    }
    return val;
  });

  if (new Set(numbers).size !== 5) {
    throw new Error(`Turn 2 echoed duplicate numbers: ${numbers.join(", ")}`);
  }

  const actualSum = numbers.reduce((acc, n) => acc + n, 0);
  if (actualSum !== expectedSum) {
    throw new Error(
      `Turn 2 echoed numbers [${numbers.join(", ")}] sum to ${actualSum}, expected Turn 1 SUM=${expectedSum}`,
    );
  }

  // Verify each echoed number genuinely appeared in Turn 1's private reasoning_content
  for (const num of numbers) {
    const tokenPattern = new RegExp(`(?<!\\d)${num}(?!\\d)`);
    if (!tokenPattern.test(turn1.reasoningContent)) {
      throw new Error(
        `Preserved Thinking verification failed: echoed number ${num} was absent from Turn 1 reasoning_content`,
      );
    }
  }

  return { sum: expectedSum, numbers };
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function runLithosaiContractSmoke(
  config: LithosaiSmokeConfig,
): Promise<LithosaiSmokeResult> {
  const baseUrl = (config.baseUrl ?? LITHOSAI_DEFAULT_BASE_URL).replace(/\/+$/, "");
  const model = config.model ?? LITHOSAI_DEFAULT_MODEL;
  const maxCompletionTokens = config.maxCompletionTokens ?? 4096;
  const timeoutMs = config.timeoutMs ?? 90_000;

  if (!config.apiKey) {
    throw new Error("LITHOSAI_API_KEY is required for LithosAI live contract smoke");
  }

  // 1. Verify exact case-sensitive model ID registration
  const modelPath = `${baseUrl}/models/${model}`;
  const modelRes = await fetchWithTimeout(
    modelPath,
    {
      method: "GET",
      headers: {
        authorization: `Bearer ${config.apiKey}`,
        accept: "application/json",
      },
    },
    timeoutMs,
  );
  if (!modelRes.ok) {
    const body = await modelRes.text();
    throw new Error(
      `LithosAI GET /models/${model} failed with HTTP ${modelRes.status}: ${parseLithosaiErrorBody(body)}`,
    );
  }
  const modelJson = (await modelRes.json()) as { id?: string };
  if (modelJson.id !== model) {
    throw new Error(
      `Expected exact case-sensitive model ID '${model}', received '${String(modelJson.id)}'`,
    );
  }

  // 2. Turn 1: raw SSE stream with reasoning_effort="max"
  const turn1Res = await fetchWithTimeout(
    `${baseUrl}/chat/completions`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${config.apiKey}`,
        "content-type": "application/json",
        accept: "text/event-stream",
      },
      body: JSON.stringify(buildLithosaiTurn1Payload(model, maxCompletionTokens)),
    },
    timeoutMs,
  );
  if (!turn1Res.ok || !turn1Res.body) {
    const errText = await turn1Res.text();
    throw new Error(
      `LithosAI Turn 1 failed with HTTP ${turn1Res.status}: ${parseLithosaiErrorBody(errText)}`,
    );
  }
  const turn1 = await parseLithosaiSseStream(turn1Res.body);
  if (!turn1.sawDone) {
    throw new Error("LithosAI Turn 1 SSE stream ended without `data: [DONE]`");
  }
  if (!turn1.sawEmptyChoicesUsageFrame || !turn1.usage) {
    throw new Error(
      "LithosAI Turn 1 did not emit the expected empty-choices final `usage` frame",
    );
  }
  if ((turn1.usage.completion_tokens_details?.reasoning_tokens ?? 0) <= 0) {
    throw new Error(
      "LithosAI Turn 1 usage frame reported zero reasoning_tokens under reasoning_effort='max'",
    );
  }

  // 3. Turn 2: verbatim Preserved Thinking replay
  const turn2Res = await fetchWithTimeout(
    `${baseUrl}/chat/completions`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${config.apiKey}`,
        "content-type": "application/json",
        accept: "text/event-stream",
      },
      body: JSON.stringify(
        buildLithosaiTurn2Payload(turn1, model, maxCompletionTokens),
      ),
    },
    timeoutMs,
  );
  if (!turn2Res.ok || !turn2Res.body) {
    const errText = await turn2Res.text();
    throw new Error(
      `LithosAI Turn 2 (Preserved Thinking replay) failed with HTTP ${turn2Res.status}: ${parseLithosaiErrorBody(errText)}`,
    );
  }
  const turn2 = await parseLithosaiSseStream(turn2Res.body);
  if (!turn2.sawDone) {
    throw new Error("LithosAI Turn 2 SSE stream ended without `data: [DONE]`");
  }
  if (!turn2.sawEmptyChoicesUsageFrame || !turn2.usage) {
    throw new Error(
      "LithosAI Turn 2 did not emit the expected empty-choices final `usage` frame",
    );
  }

  const echo = verifyFiveNumberEcho(turn1, turn2);
  const turn1CostMicroUsd = computeLithosaiCostMicroUsd(turn1.usage);
  const turn2CostMicroUsd = computeLithosaiCostMicroUsd(turn2.usage);

  return {
    modelVerified: modelJson.id,
    turn1,
    turn2,
    echo,
    turn1CostMicroUsd,
    turn2CostMicroUsd,
    totalCostMicroUsd: turn1CostMicroUsd + turn2CostMicroUsd,
  };
}

export async function runWorkosStagingSmoke(
  config: WorkosStagingSmokeConfig,
): Promise<WorkosStagingSmokeResult> {
  const workosApiBaseUrl = (
    config.workosApiBaseUrl ?? WORKOS_DEFAULT_API_BASE_URL
  ).replace(/\/+$/, "");
  const appUrl = config.appUrl.replace(/\/+$/, "");
  const protectedApiPath = config.protectedApiPath ?? "/api/learner/memory";
  const protectedPagePath = config.protectedPagePath ?? "/";
  const timeoutMs = config.timeoutMs ?? 20_000;

  if (!config.workosApiKey) {
    throw new Error("WORKOS_API_KEY is required for WorkOS Staging smoke");
  }
  if (!config.allowProdKey && !config.workosApiKey.startsWith("sk_test_")) {
    throw new Error(
      "WorkOS Staging smoke requires a Staging key starting with `sk_test_` (pass `--allow-prod-key` only if explicitly intended)",
    );
  }
  if (!config.workosClientId) {
    throw new Error("WORKOS_CLIENT_ID is required for WorkOS Staging smoke");
  }
  if (!config.workosRedirectUri) {
    throw new Error("WORKOS_REDIRECT_URI is required for WorkOS Staging smoke");
  }

  // 1. Verify WorkOS Staging API key & connectivity
  const apiRes = await fetchWithTimeout(
    `${workosApiBaseUrl}/user_management/users?limit=1`,
    {
      method: "GET",
      headers: {
        authorization: `Bearer ${config.workosApiKey}`,
        accept: "application/json",
      },
    },
    timeoutMs,
  );
  if (!apiRes.ok) {
    throw new Error(
      `WorkOS Staging API probe failed with HTTP ${apiRes.status}`,
    );
  }

  // 2. Verify public `/api/health` stays 200 without auth
  const healthRes = await fetchWithTimeout(
    `${appUrl}/api/health`,
    { method: "GET", redirect: "manual" },
    timeoutMs,
  );
  if (healthRes.status !== 200) {
    throw new Error(
      `GET ${appUrl}/api/health returned HTTP ${healthRes.status} (expected 200)`,
    );
  }

  // 3. Verify unauthenticated `/api/*` returns HTTP 401 JSON (NEVER 302 HTML)
  const unauthApiRes = await fetchWithTimeout(
    `${appUrl}${protectedApiPath}`,
    {
      method: "GET",
      redirect: "manual",
      headers: { accept: "application/json" },
    },
    timeoutMs,
  );
  if (unauthApiRes.status !== 401) {
    throw new Error(
      `Unauthenticated GET ${protectedApiPath} returned HTTP ${unauthApiRes.status} (expected 401 JSON, never 302 redirect)`,
    );
  }
  const apiContentType = unauthApiRes.headers.get("content-type") ?? "";
  if (!apiContentType.toLowerCase().includes("application/json")) {
    throw new Error(
      `Unauthenticated GET ${protectedApiPath} returned content-type '${apiContentType}' (expected application/json)`,
    );
  }

  // 4. Verify unauthenticated browser page redirects cleanly to WorkOS AuthKit with exact runtime redirect_uri
  const pageRes = await fetchWithTimeout(
    `${appUrl}${protectedPagePath}`,
    {
      method: "GET",
      redirect: "manual",
      headers: { accept: "text/html" },
    },
    timeoutMs,
  );
  if (pageRes.status !== 302 && pageRes.status !== 307 && pageRes.status !== 303) {
    throw new Error(
      `Unauthenticated GET ${protectedPagePath} returned HTTP ${pageRes.status} (expected 302/307 redirect to WorkOS AuthKit)`,
    );
  }

  const locationHeader = pageRes.headers.get("location");
  if (!locationHeader) {
    throw new Error("Auth redirect response missing Location header");
  }
  const authorizeUrl = new URL(locationHeader, appUrl);
  const actualRedirectUri = authorizeUrl.searchParams.get("redirect_uri");
  const actualClientId = authorizeUrl.searchParams.get("client_id");
  const responseType = authorizeUrl.searchParams.get("response_type");

  if (!actualRedirectUri) {
    throw new Error("WorkOS authorize redirect URL missing `redirect_uri` query parameter");
  }
  if (actualRedirectUri.includes("0.0.0.0")) {
    throw new Error(
      `WorkOS redirect_uri leaked Docker bind address 0.0.0.0: ${actualRedirectUri}`,
    );
  }
  if (actualRedirectUri !== config.workosRedirectUri) {
    throw new Error(
      `WorkOS redirect_uri mismatch: got '${actualRedirectUri}', expected runtime WORKOS_REDIRECT_URI '${config.workosRedirectUri}'`,
    );
  }
  if (actualClientId !== config.workosClientId) {
    throw new Error(
      `WorkOS client_id mismatch: got '${String(actualClientId)}', expected '${config.workosClientId}'`,
    );
  }
  if (responseType !== "code") {
    throw new Error(
      `WorkOS authorize URL response_type was '${String(responseType)}' (expected 'code')`,
    );
  }

  // 5. Probe WorkOS Staging AuthKit authorize URL to confirm Staging accepts client_id + redirect_uri
  const authorizeLandingRes = await fetchWithTimeout(
    authorizeUrl.toString(),
    { method: "GET", redirect: "manual" },
    timeoutMs,
  );
  if (authorizeLandingRes.status >= 400) {
    throw new Error(
      `WorkOS AuthKit rejected authorize URL with HTTP ${authorizeLandingRes.status} (check Staging redirect URI allowlist)`,
    );
  }

  // 6. Optional round-trip callback / cookie verification
  let callbackCookieVerified = false;
  if (config.stagingAuthCode) {
    const callbackUrl = new URL(config.workosRedirectUri);
    callbackUrl.searchParams.set("code", config.stagingAuthCode);
    const cbRes = await fetchWithTimeout(
      callbackUrl.toString(),
      { method: "GET", redirect: "manual" },
      timeoutMs,
    );
    if (cbRes.status >= 400) {
      throw new Error(`WorkOS callback returned HTTP ${cbRes.status}`);
    }
    const setCookies = cbRes.headers.getSetCookie
      ? cbRes.headers.getSetCookie()
      : [cbRes.headers.get("set-cookie") ?? ""];
    const sessionCookie = setCookies.find((c) => c.includes("wos-session="));
    if (!sessionCookie) {
      throw new Error("WorkOS callback response did not set `wos-session` cookie");
    }
    if (!/httponly/i.test(sessionCookie) || !/samesite=lax/i.test(sessionCookie)) {
      throw new Error(
        "WorkOS `wos-session` cookie missing required HttpOnly or SameSite=Lax attributes",
      );
    }
    callbackCookieVerified = true;
  }

  let sessionProbeVerified = false;
  if (config.stagingSessionCookie) {
    const cookieHeader = config.stagingSessionCookie.includes("wos-session=")
      ? config.stagingSessionCookie
      : `wos-session=${config.stagingSessionCookie}`;
    const authedRes = await fetchWithTimeout(
      `${appUrl}${protectedPagePath}`,
      {
        method: "GET",
        redirect: "manual",
        headers: { cookie: cookieHeader, accept: "text/html" },
      },
      timeoutMs,
    );
    if (authedRes.status !== 200) {
      throw new Error(
        `Authenticated session probe GET ${protectedPagePath} returned HTTP ${authedRes.status} (expected 200)`,
      );
    }
    sessionProbeVerified = true;
  }

  return {
    workosApiStatus: apiRes.status,
    healthStatus: healthRes.status,
    unauthApiStatus: unauthApiRes.status,
    authorizeRedirectStatus: pageRes.status,
    authorizeLocationHost: authorizeUrl.host,
    authorizeLandingStatus: authorizeLandingRes.status,
    callbackCookieVerified,
    sessionProbeVerified,
  };
}

function parseCliArgs(argv: string[]): {
  only: "all" | "workos" | "lithosai";
  allowProdKey: boolean;
  help: boolean;
} {
  let only: "all" | "workos" | "lithosai" = "all";
  let allowProdKey = false;
  let help = false;

  for (const arg of argv) {
    if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg === "--allow-prod-key") {
      allowProdKey = true;
    } else if (arg.startsWith("--only=")) {
      const value = arg.slice("--only=".length);
      if (value !== "workos" && value !== "lithosai" && value !== "all") {
        throw new Error(`Invalid --only value: '${value}' (expected workos, lithosai, or all)`);
      }
      only = value;
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }

  return { only, allowProdKey, help };
}

async function main(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2));
  if (args.help) {
    console.log(
      [
        "Intercept Opt-In Live Contract Smoke Script (excluded from PR CI)",
        "",
        "Usage:",
        "  INTERCEPT_RUN_LIVE_SMOKE=1 node scripts/ops/live-contract-smoke.ts [--only=workos|lithosai] [--allow-prod-key]",
        "",
        "Required env vars:",
        "  WorkOS Staging: WORKOS_API_KEY (sk_test_*), WORKOS_CLIENT_ID, WORKOS_REDIRECT_URI, APP_URL",
        "  LithosAI:       LITHOSAI_API_KEY, [LITHOSAI_BASE_URL=https://api.lithosai.cloud/v1]",
      ].join("\n"),
    );
    return;
  }

  if (process.env.INTERCEPT_RUN_LIVE_SMOKE !== "1") {
    console.error(
      "Refusing to run live upstream contract smoke without explicit opt-in.\n" +
        "Set INTERCEPT_RUN_LIVE_SMOKE=1 to run manually outside PR CI.",
    );
    process.exit(2);
  }

  if (args.only === "all" || args.only === "workos") {
    console.log("[live-smoke] Running WorkOS Staging OAuth contract check...");
    const workosRes = await runWorkosStagingSmoke({
      workosApiBaseUrl: process.env.WORKOS_API_BASE_URL,
      workosApiKey: process.env.WORKOS_API_KEY ?? "",
      workosClientId: process.env.WORKOS_CLIENT_ID ?? "",
      workosRedirectUri: process.env.WORKOS_REDIRECT_URI ?? "",
      appUrl: process.env.APP_URL ?? "http://127.0.0.1:3000",
      protectedApiPath: process.env.SMOKE_PROTECTED_API_PATH,
      protectedPagePath: process.env.SMOKE_PROTECTED_PAGE_PATH,
      stagingAuthCode: process.env.WORKOS_STAGING_AUTH_CODE,
      stagingSessionCookie: process.env.WORKOS_STAGING_SESSION_COOKIE,
      allowProdKey: args.allowProdKey,
    });
    console.log(
      `[live-smoke] WorkOS Staging PASS: api=${workosRes.workosApiStatus} health=${workosRes.healthStatus} unauth_api=${workosRes.unauthApiStatus} auth_redirect=${workosRes.authorizeRedirectStatus}->${workosRes.authorizeLocationHost} landing=${workosRes.authorizeLandingStatus} callback_cookie=${workosRes.callbackCookieVerified} session_probe=${workosRes.sessionProbeVerified}`,
    );
  }

  if (args.only === "all" || args.only === "lithosai") {
    console.log(
      "[live-smoke] Running LithosAI moonshotai/Kimi-K3.1-Pro-ultra Preserved Thinking 5-number echo check...",
    );
    const lithosRes = await runLithosaiContractSmoke({
      baseUrl: process.env.LITHOSAI_BASE_URL,
      apiKey: process.env.LITHOSAI_API_KEY ?? "",
      model: process.env.LITHOSAI_MODEL,
    });
    const turn2Cached =
      lithosRes.turn2.usage?.prompt_tokens_details?.cached_tokens ?? 0;
    const turn1Reasoning =
      lithosRes.turn1.usage?.completion_tokens_details?.reasoning_tokens ?? 0;
    console.log(
      `[live-smoke] LithosAI PASS: model=${lithosRes.modelVerified} empty_choices_usage=true/true echo_numbers=[${lithosRes.echo.numbers.join(",")}] sum=${lithosRes.echo.sum} turn1_reasoning_tokens=${turn1Reasoning} turn2_cached_tokens=${turn2Cached} total_cost_microusd=${lithosRes.totalCostMicroUsd.toString()}`,
    );
  }
}

const invokedPath = process.argv[1];
if (invokedPath && import.meta.url === pathToFileURL(invokedPath).href) {
  main().catch((err) => {
    console.error(
      `[live-smoke] FAILED: ${err instanceof Error ? err.message : String(err)}`,
    );
    process.exit(1);
  });
}
