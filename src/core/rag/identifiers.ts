/**
 * Dual lexical identifier extraction & normalization for `fts_code` (`simple` tsvector)
 * and `pg_trgm` matching. Preserves exact CLI flags (`--max-budget-usd`), PascalCase hooks
 * (`PreToolUse`), snake_case fields (`stop_reason`), and config filenames (`CLAUDE.md`)
 * alongside split sub-tokens so both exact and partial queries match.
 */

const CLI_FLAG_RE = /--[a-zA-Z0-9][a-zA-Z0-9_-]*/g;
const DOC_FILE_RE = /\b[A-Z][A-Z0-9_.-]*\.(?:md|json|yaml|yml|ts|js|sh)\b/g;
const SNAKE_OR_DOT_RE = /\b[a-zA-Z_][a-zA-Z0-9_]*(?:_[a-zA-Z0-9]+)+\b/g;
const CAMEL_OR_PASCAL_RE = /\b(?:[A-Z][a-z0-9]+){2,}\b|\b[a-z]+[A-Z][a-zA-Z0-9]*\b/g;

function splitIdentifierTokens(token: string): string[] {
  const withoutDashes = token.replace(/^-+/, "");
  const parts = withoutDashes
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/[_./-]+/g, " ")
    .toLowerCase()
    .split(/\s+/)
    .filter((p) => p.length > 0);
  return parts;
}

export function extractCodeIdentifiers(text: string): string[] {
  const seen = new Set<string>();
  const add = (value: string) => {
    const trimmed = value.trim();
    if (trimmed.length >= 2 && trimmed.length <= 80) {
      seen.add(trimmed);
    }
  };

  for (const match of text.matchAll(CLI_FLAG_RE)) {
    add(match[0]);
  }
  for (const match of text.matchAll(DOC_FILE_RE)) {
    add(match[0]);
  }
  for (const match of text.matchAll(SNAKE_OR_DOT_RE)) {
    add(match[0]);
  }
  for (const match of text.matchAll(CAMEL_OR_PASCAL_RE)) {
    add(match[0]);
  }

  return [...seen];
}

/**
 * Builds the `code_id_text` column value indexed by both `fts_code` (`simple`)
 * and `pg_trgm` GIN. Combines raw exact identifiers and split lowercase sub-tokens.
 */
export function buildCodeIdText(text: string, preExtracted?: readonly string[]): string {
  const ids = preExtracted ?? extractCodeIdentifiers(text);
  const tokens: string[] = [];
  const seen = new Set<string>();

  const push = (t: string) => {
    if (t && !seen.has(t)) {
      seen.add(t);
      tokens.push(t);
    }
  };

  for (const id of ids) {
    push(id);
    for (const part of splitIdentifierTokens(id)) {
      push(part);
    }
  }

  // Also capture backtick-wrapped inline expressions (e.g. `claude -p`, `output_config.format`).
  for (const match of text.matchAll(/`([^`\n]{2,64})`/g)) {
    const inner = match[1]?.trim();
    if (!inner) continue;
    push(inner);
    for (const part of splitIdentifierTokens(inner)) {
      push(part);
    }
  }

  return tokens.join(" ");
}

/** Extracts query-side identifier tokens for the `fts_code` / `code_identifiers` leg. */
export function extractQueryCodeTerms(query: string): {
  readonly rawIdentifiers: readonly string[];
  readonly normalizedTerms: string;
} {
  const ids = extractCodeIdentifiers(query);
  const normalized = buildCodeIdText(query, ids);
  return {
    rawIdentifiers: ids,
    normalizedTerms: normalized.length > 0 ? normalized : query.trim(),
  };
}
