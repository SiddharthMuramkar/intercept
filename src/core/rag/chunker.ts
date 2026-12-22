/**
 * Heading-aware Markdown/MDX chunker for Hybrid RAG ingestion (ADR-0003).
 *
 * Invariants:
 * - Splits along h1/h2/h3 boundaries and tracks full `headingPath`.
 * - Never splits inside fenced code blocks (``` or ~~~).
 * - Splits oversized Markdown tables only between rows, repeating header + separator rows.
 * - Strips inline MDX `<WidgetRef>` JSX wrappers while retaining readable labels.
 * - Computes deterministic SHA-256 `contentHash` over normalized chunk content.
 */

import { createHash } from "node:crypto";
import { buildCodeIdText, extractCodeIdentifiers } from "./identifiers";
import type { RagChunkInput, RagSourceKind } from "./types";

export interface ChunkMarkdownInput {
  readonly sourceKind: RagSourceKind;
  readonly sourceKey: string;
  readonly docVersion: string;
  readonly title: string;
  readonly url: string | null;
  readonly license: string;
  readonly attribution: string;
  readonly examDomain: number | null;
  readonly taskStatement: string | null;
  readonly verifiedAt: string;
  readonly content: string;
  readonly maxChunkChars?: number;
  readonly overlapChars?: number;
}

export function computeChunkContentHash(payload: {
  readonly sourceKind: RagSourceKind;
  readonly sourceKey: string;
  readonly docVersion: string;
  readonly headingPath: string;
  readonly body: string;
}): string {
  const canonical = JSON.stringify({
    sourceKind: payload.sourceKind,
    sourceKey: payload.sourceKey,
    docVersion: payload.docVersion,
    headingPath: payload.headingPath,
    body: payload.body.trim(),
  });
  return createHash("sha256").update(canonical).digest("hex");
}

function stripMdxTags(raw: string): string {
  // Replace `<WidgetRef ...>label</WidgetRef>` with `label` and self-closing `<WidgetRef label="..." />` with label.
  let out = raw.replace(
    /<WidgetRef\b([^>]*?)>([\s\S]*?)<\/WidgetRef>/g,
    (_m, attrs: string, inner: string) => {
      const trimmed = inner.trim();
      if (trimmed) return trimmed;
      const labelMatch = attrs.match(/\blabel\s*=\s*(?:"([^"]*)"|'([^']*)')/);
      return labelMatch?.[1] ?? labelMatch?.[2] ?? "";
    },
  );
  out = out.replace(/<WidgetRef\b([^>]*?)\/>/g, (_m, attrs: string) => {
    const labelMatch = attrs.match(/\blabel\s*=\s*(?:"([^"]*)"|'([^']*)')/);
    return labelMatch?.[1] ?? labelMatch?.[2] ?? "";
  });
  // Drop ESM import/export lines that may appear in MDX outside code fences.
  out = out.replace(/^(?:import|export)\s+.*$/gm, "");
  return out;
}

type Block =
  | { readonly kind: "prose"; readonly text: string }
  | { readonly kind: "code"; readonly text: string }
  | {
      readonly kind: "table";
      readonly headerLines: readonly string[];
      readonly rows: readonly string[];
    };

interface Section {
  readonly headingPath: string;
  readonly blocks: Block[];
}

function isTableRow(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.startsWith("|") && trimmed.endsWith("|") && trimmed.length >= 3;
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  return /^\|[\s:|-]+\|$/.test(trimmed);
}

function parseSections(rawContent: string, fallbackTitle: string): Section[] {
  const normalized = stripMdxTags(rawContent.replace(/\r\n/g, "\n"));
  const lines = normalized.split("\n");
  const sections: Section[] = [];
  const headingStack: string[] = [];

  let currentBlocks: Block[] = [];
  let proseBuffer: string[] = [];
  let codeFenceMarker: string | null = null;
  let codeBuffer: string[] = [];

  const currentHeadingPath = () =>
    headingStack.length > 0 ? headingStack.join(" > ") : fallbackTitle;

  const flushProse = () => {
    const text = proseBuffer.join("\n").trim();
    proseBuffer = [];
    if (text) {
      currentBlocks.push({ kind: "prose", text });
    }
  };

  const flushSection = () => {
    flushProse();
    if (currentBlocks.length > 0) {
      sections.push({ headingPath: currentHeadingPath(), blocks: currentBlocks });
      currentBlocks = [];
    }
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? "";

    // Fenced code blocks must never be split or parsed for headings/tables.
    const fenceMatch = line.match(/^(\s*)(`{3,}|~{3,})/);
    if (codeFenceMarker) {
      codeBuffer.push(line);
      if (
        fenceMatch?.[2] &&
        fenceMatch[2][0] === codeFenceMarker[0] &&
        fenceMatch[2].length >= codeFenceMarker.length
      ) {
        currentBlocks.push({ kind: "code", text: codeBuffer.join("\n") });
        codeBuffer = [];
        codeFenceMarker = null;
      }
      continue;
    }
    if (fenceMatch?.[2]) {
      flushProse();
      codeFenceMarker = fenceMatch[2];
      codeBuffer = [line];
      continue;
    }

    // Markdown headings h1–h3 define logical sections.
    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch?.[1] && headingMatch[2]) {
      flushSection();
      const level = headingMatch[1].length;
      const headingText = headingMatch[2].trim();
      headingStack.length = Math.min(headingStack.length, level - 1);
      headingStack[level - 1] = headingText;
      continue;
    }

    // Markdown table block (header + separator + data rows).
    const nextLine = lines[i + 1] ?? "";
    if (isTableRow(line) && isTableSeparator(nextLine)) {
      flushProse();
      const headerLines = [line, nextLine];
      const rows: string[] = [];
      i += 2;
      while (i < lines.length && isTableRow(lines[i] ?? "")) {
        rows.push(lines[i] ?? "");
        i += 1;
      }
      i -= 1;
      currentBlocks.push({ kind: "table", headerLines, rows });
      continue;
    }

    proseBuffer.push(line);
  }

  // Close dangling code fence safely if input was malformed.
  if (codeFenceMarker && codeBuffer.length > 0) {
    codeBuffer.push(codeFenceMarker);
    currentBlocks.push({ kind: "code", text: codeBuffer.join("\n") });
  }
  flushSection();
  return sections;
}

function splitLongProse(text: string, maxChars: number, overlapChars: number): string[] {
  if (text.length <= maxChars) return [text];
  const paragraphs = text.split(/\n{2,}/).filter((p) => p.trim().length > 0);
  const parts: string[] = [];
  let current = "";

  for (const para of paragraphs) {
    if (!current) {
      current = para;
      continue;
    }
    if (current.length + 2 + para.length <= maxChars) {
      current += `\n\n${para}`;
    } else {
      parts.push(current);
      const tail =
        overlapChars > 0 ? current.slice(Math.max(0, current.length - overlapChars)).trim() : "";
      current = tail ? `${tail}\n\n${para}` : para;
    }
  }
  if (current.trim()) parts.push(current);
  return parts;
}

function splitTableBlock(
  headerLines: readonly string[],
  rows: readonly string[],
  maxChars: number,
): string[] {
  const headerText = headerLines.join("\n");
  if (rows.length === 0) return [headerText];

  const chunks: string[] = [];
  let currentRows: string[] = [];
  let currentLen = headerText.length;

  for (const row of rows) {
    if (currentRows.length > 0 && currentLen + 1 + row.length > maxChars) {
      chunks.push(`${headerText}\n${currentRows.join("\n")}`);
      currentRows = [row];
      currentLen = headerText.length + 1 + row.length;
    } else {
      currentRows.push(row);
      currentLen += 1 + row.length;
    }
  }
  if (currentRows.length > 0) {
    chunks.push(`${headerText}\n${currentRows.join("\n")}`);
  }
  return chunks;
}

function buildContextPrefix(input: ChunkMarkdownInput, headingPath: string): string {
  const domainTag = input.examDomain ? `Domain ${input.examDomain}` : "Cross-Domain";
  const taskTag = input.taskStatement ? ` > Task ${input.taskStatement}` : "";
  return `[${input.attribution} | ${domainTag}${taskTag} | ${headingPath} (v${input.docVersion})]`;
}

export function buildSingleRagChunk(input: {
  readonly sourceKind: RagSourceKind;
  readonly sourceKey: string;
  readonly docVersion: string;
  readonly title: string;
  readonly url: string | null;
  readonly license: string;
  readonly attribution: string;
  readonly examDomain: number | null;
  readonly taskStatement: string | null;
  readonly headingPath: string;
  readonly contextPrefix: string;
  readonly body: string;
  readonly verifiedAt: string;
}): RagChunkInput {
  const trimmedBody = input.body.trim();
  const combinedForIds = `${input.title} ${input.headingPath} ${trimmedBody}`;
  const codeIdentifiers = extractCodeIdentifiers(combinedForIds);
  const codeIdText = buildCodeIdText(combinedForIds, codeIdentifiers);
  const contentHash = computeChunkContentHash({
    sourceKind: input.sourceKind,
    sourceKey: input.sourceKey,
    docVersion: input.docVersion,
    headingPath: input.headingPath,
    body: trimmedBody,
  });

  return {
    sourceKind: input.sourceKind,
    sourceKey: input.sourceKey,
    docVersion: input.docVersion,
    title: input.title,
    url: input.url,
    license: input.license,
    attribution: input.attribution,
    examDomain: input.examDomain,
    taskStatement: input.taskStatement,
    headingPath: input.headingPath,
    contextPrefix: input.contextPrefix,
    body: trimmedBody,
    codeIdentifiers,
    codeIdText,
    contentHash,
    verifiedAt: input.verifiedAt,
  };
}

export function chunkMarkdownDocument(input: ChunkMarkdownInput): RagChunkInput[] {
  const maxChars = input.maxChunkChars ?? 1_600;
  const overlapChars = input.overlapChars ?? 180;
  const sections = parseSections(input.content, input.title);
  const out: RagChunkInput[] = [];
  const seenHashes = new Set<string>();

  const emitChunk = (headingPath: string, body: string) => {
    const trimmed = body.trim();
    if (!trimmed) return;
    const chunk = buildSingleRagChunk({
      sourceKind: input.sourceKind,
      sourceKey: input.sourceKey,
      docVersion: input.docVersion,
      title: input.title,
      url: input.url,
      license: input.license,
      attribution: input.attribution,
      examDomain: input.examDomain,
      taskStatement: input.taskStatement,
      headingPath,
      contextPrefix: buildContextPrefix(input, headingPath),
      body: trimmed,
      verifiedAt: input.verifiedAt,
    });
    if (!seenHashes.has(chunk.contentHash)) {
      seenHashes.add(chunk.contentHash);
      out.push(chunk);
    }
  };

  for (const section of sections) {
    let buffer = "";
    const flushBuffer = () => {
      if (buffer.trim()) {
        emitChunk(section.headingPath, buffer);
        buffer = "";
      }
    };

    for (const block of section.blocks) {
      if (block.kind === "code") {
        // Keep fenced code blocks completely intact; emit standalone if oversized.
        if (buffer && buffer.length + 2 + block.text.length > maxChars) {
          flushBuffer();
        }
        if (block.text.length > maxChars) {
          flushBuffer();
          emitChunk(section.headingPath, block.text);
        } else {
          buffer = buffer ? `${buffer}\n\n${block.text}` : block.text;
        }
        continue;
      }

      if (block.kind === "table") {
        const tableParts = splitTableBlock(block.headerLines, block.rows, maxChars);
        if (tableParts.length === 1) {
          const single = tableParts[0] ?? "";
          if (buffer && buffer.length + 2 + single.length > maxChars) {
            flushBuffer();
          }
          buffer = buffer ? `${buffer}\n\n${single}` : single;
        } else {
          flushBuffer();
          for (const part of tableParts) {
            emitChunk(section.headingPath, part);
          }
        }
        continue;
      }

      const proseParts = splitLongProse(block.text, maxChars, overlapChars);
      for (const part of proseParts) {
        if (buffer && buffer.length + 2 + part.length > maxChars) {
          flushBuffer();
        }
        buffer = buffer ? `${buffer}\n\n${part}` : part;
      }
    }

    flushBuffer();
  }

  return out;
}
