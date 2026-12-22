/**
 * Official Anthropic / Claude Code / Agent SDK / MCP domain allowlist & URL sanitization.
 * Browser-safe (zero `node:*` imports) so both server adapters and UI citation badges
 * enforce the exact same policy.
 */

import {
  CANONICAL_ALLOWLISTED_SOURCE_DOMAINS,
  isAllowlistedSourceUrl,
} from "@/curriculum/registries";

export { CANONICAL_ALLOWLISTED_SOURCE_DOMAINS, isAllowlistedSourceUrl };

export const PARALLEL_INCLUDE_DOMAINS: readonly string[] = [
  ...CANONICAL_ALLOWLISTED_SOURCE_DOMAINS,
];

/**
 * Returns the trimmed URL strictly when it passes HTTPS + official Anthropic/MCP allowlist
 * validation (and rejects stale v1.0/v1.1 Exam Guide IDs, credentials, ports, and non-HTTPS schemes).
 */
export function sanitizeCitationUrl(rawUrl: string | null | undefined): string | null {
  if (typeof rawUrl !== "string") {
    return null;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }
  return isAllowlistedSourceUrl(trimmed) ? trimmed : null;
}

/** Partitions candidate URLs into allowlisted HTTPS official URLs vs rejected URLs. */
export function filterAndValidateOfficialUrls(urls: readonly string[]): {
  readonly allowed: string[];
  readonly rejected: string[];
} {
  const allowed: string[] = [];
  const rejected: string[] = [];
  const seenAllowed = new Set<string>();

  for (const raw of urls) {
    const safe = sanitizeCitationUrl(raw);
    if (safe) {
      if (!seenAllowed.has(safe)) {
        seenAllowed.add(safe);
        allowed.push(safe);
      }
    } else {
      rejected.push(raw);
    }
  }

  return { allowed, rejected };
}
