import { createHash } from "node:crypto";
import { z } from "zod";
import type { TutorWireMessage } from "@/core/ports/tutor-model";
import type { TutorScopeType } from "@/core/tutor/types";
import type { MisconceptionRecord } from "./misconception-machine";

export const EXTRACTION_DEFAULT_MAX_COMPLETION_TOKENS = 32_768 as const;
export const EXTRACTION_COMPACTED_MAX_COMPLETION_TOKENS = 49_152 as const;
export const EXTRACTION_IDLE_TIMEOUT_MS = 10 * 60 * 1_000;
export const EXTRACTION_REASONING_PRUNE_AGE_MS = 24 * 60 * 60 * 1_000;
export const EXTRACTION_MAX_EPISODES = 6 as const;
export const EXTRACTION_MAX_EXCERPT_CHARS = 320 as const;

export const EPISODE_KINDS = [
  "struggle",
  "breakthrough",
  "misconception_hint",
  "question",
  "synthesis",
] as const;
export type EpisodeKind = (typeof EPISODE_KINDS)[number];

export interface ExtractionTranscriptMessage {
  readonly role: "user" | "assistant" | "tool";
  readonly content: string | null;
}

export interface InferredMisconceptionItem {
  readonly code: string;
  readonly confidence: "low" | "medium" | "high";
  readonly evidenceExcerpt: string;
}

export interface ExtractedEpisodeItem {
  readonly kind: EpisodeKind;
  readonly conceptId: string | null;
  readonly misconceptionCode: string | null;
  readonly summary: string;
  readonly evidenceExcerpt: string | null;
}

export interface SessionExtractionOutput {
  readonly summaryText: string;
  readonly strengths: readonly string[];
  readonly weakSpots: readonly string[];
  readonly recommendedNext: string | null;
  readonly inferredMisconceptions: readonly InferredMisconceptionItem[];
  readonly episodes: readonly ExtractedEpisodeItem[];
}

export type InferredMisconceptionMergeDecision =
  | { readonly action: "reject_unknown_code"; readonly code: string }
  | { readonly action: "preserve_dismissed"; readonly existing: MisconceptionRecord }
  | { readonly action: "preserve_assessment"; readonly existing: MisconceptionRecord }
  | { readonly action: "insert_inferred"; readonly record: MisconceptionRecord }
  | { readonly action: "increment_inferred"; readonly record: MisconceptionRecord };

const RawExtractionSchema = z
  .object({
    summaryText: z.string().trim().min(1).max(1_200),
    strengths: z.array(z.string().trim().min(1).max(240)).max(6),
    weakSpots: z.array(z.string().trim().min(1).max(240)).max(6),
    recommendedNext: z.string().trim().min(1).max(320).nullable(),
    inferredMisconceptions: z
      .array(
        z
          .object({
            code: z.string().trim().min(1).max(64),
            confidence: z.enum(["low", "medium", "high"]),
            evidenceExcerpt: z.string().trim().min(1).max(EXTRACTION_MAX_EXCERPT_CHARS),
          })
          .strict(),
      )
      .max(6),
    episodes: z
      .array(
        z
          .object({
            kind: z.enum(EPISODE_KINDS),
            conceptId: z.string().trim().min(1).max(120).nullable(),
            misconceptionCode: z.string().trim().min(1).max(64).nullable(),
            summary: z.string().trim().min(1).max(400),
            evidenceExcerpt: z.string().trim().min(1).max(EXTRACTION_MAX_EXCERPT_CHARS).nullable(),
          })
          .strict(),
      )
      .max(EXTRACTION_MAX_EPISODES),
  })
  .strict();

export function buildSessionExtractionJsonSchema(
  allowedMisconceptionCodes: readonly string[],
): Record<string, unknown> {
  const misEnum = [...allowedMisconceptionCodes];
  return {
    type: "object",
    additionalProperties: false,
    required: [
      "summaryText",
      "strengths",
      "weakSpots",
      "recommendedNext",
      "inferredMisconceptions",
      "episodes",
    ],
    properties: {
      summaryText: {
        type: "string",
        description: "Concise 1-3 sentence summary of what the Learner worked on and grasped.",
      },
      strengths: {
        type: "array",
        items: { type: "string" },
        description: "Up to 6 demonstrated strengths.",
      },
      weakSpots: {
        type: "array",
        items: { type: "string" },
        description: "Up to 6 areas requiring follow-up practice.",
      },
      recommendedNext: {
        anyOf: [{ type: "string" }, { type: "null" }],
        description: "One calm concrete next step (Lesson Widget or Scenario Drill).",
      },
      inferredMisconceptions: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["code", "confidence", "evidenceExcerpt"],
          properties: {
            code: {
              type: "string",
              enum: misEnum,
              description:
                "Closed CCAR-F v1.2 Misconception code observed in the Tutor transcript.",
            },
            confidence: {
              type: "string",
              enum: ["low", "medium", "high"],
            },
            evidenceExcerpt: {
              type: "string",
              description: "Short quote/paraphrase from the Learner's turns supporting the flag.",
            },
          },
        },
      },
      episodes: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["kind", "conceptId", "misconceptionCode", "summary", "evidenceExcerpt"],
          properties: {
            kind: {
              type: "string",
              enum: [...EPISODE_KINDS],
            },
            conceptId: {
              anyOf: [{ type: "string" }, { type: "null" }],
            },
            misconceptionCode: {
              anyOf: [{ type: "string", enum: misEnum }, { type: "null" }],
            },
            summary: { type: "string" },
            evidenceExcerpt: {
              anyOf: [{ type: "string" }, { type: "null" }],
            },
          },
        },
      },
    },
  };
}

export function parseSessionExtractionOutput(
  rawJson: string,
  allowedMisconceptionCodes: readonly string[],
  allowedConceptIds: readonly string[],
):
  | { readonly ok: true; readonly value: SessionExtractionOutput }
  | { readonly ok: false; readonly reason: string } {
  let decoded: unknown;
  try {
    decoded = JSON.parse(rawJson);
  } catch {
    return { ok: false, reason: "invalid_json" };
  }

  const parsed = RawExtractionSchema.safeParse(decoded);
  if (!parsed.success) {
    return { ok: false, reason: "schema_validation_failed" };
  }

  const allowedMis = new Set(allowedMisconceptionCodes);
  const allowedConcepts = new Set(allowedConceptIds);

  for (const item of parsed.data.inferredMisconceptions) {
    if (!allowedMis.has(item.code)) {
      return { ok: false, reason: `unknown_misconception_code:${item.code}` };
    }
  }
  for (const ep of parsed.data.episodes) {
    if (ep.misconceptionCode !== null && !allowedMis.has(ep.misconceptionCode)) {
      return { ok: false, reason: `unknown_episode_misconception_code:${ep.misconceptionCode}` };
    }
  }

  // Deduplicate inferred misconceptions by code keeping highest confidence.
  const confidenceRank = { low: 1, medium: 2, high: 3 } as const;
  const dedupedMis = new Map<string, InferredMisconceptionItem>();
  for (const item of parsed.data.inferredMisconceptions) {
    const prev = dedupedMis.get(item.code);
    if (!prev || confidenceRank[item.confidence] > confidenceRank[prev.confidence]) {
      dedupedMis.set(item.code, item);
    }
  }

  return {
    ok: true,
    value: {
      summaryText: parsed.data.summaryText,
      strengths: parsed.data.strengths,
      weakSpots: parsed.data.weakSpots,
      recommendedNext: parsed.data.recommendedNext,
      inferredMisconceptions: [...dedupedMis.values()],
      episodes: parsed.data.episodes.map((ep) => ({
        kind: ep.kind,
        // Drop unknown conceptIds rather than failing the whole extraction on a minor naming slip.
        conceptId: ep.conceptId && allowedConcepts.has(ep.conceptId) ? ep.conceptId : null,
        misconceptionCode: ep.misconceptionCode,
        summary: ep.summary,
        evidenceExcerpt: ep.evidenceExcerpt,
      })),
    },
  };
}

/**
 * Skips sessions lacking at least one non-empty Learner message and one Assistant reply.
 */
export function shouldSkipExtraction(transcript: readonly ExtractionTranscriptMessage[]): {
  readonly skip: boolean;
  readonly reason: string | null;
} {
  const hasUser = transcript.some(
    (m) => m.role === "user" && typeof m.content === "string" && m.content.trim().length > 0,
  );
  const hasAssistant = transcript.some(
    (m) => m.role === "assistant" && typeof m.content === "string" && m.content.trim().length > 0,
  );
  if (!hasUser || !hasAssistant) {
    return { skip: true, reason: "insufficient_turns" };
  }
  return { skip: false, reason: null };
}

/**
 * Builds the structured extraction prompt. Never includes server-only `reasoning_content`.
 * When `compact` is true (length-truncation retry at `49_152` tokens), drops tool payloads
 * and trims turns aggressively so completion succeeds within budget.
 */
export function buildSessionExtractionMessages(input: {
  readonly scopeType: TutorScopeType;
  readonly lessonId: string | null;
  readonly transcript: readonly ExtractionTranscriptMessage[];
  readonly compact: boolean;
}): TutorWireMessage[] {
  const maxTurnChars = input.compact ? 260 : 1_400;
  const maxMessages = input.compact ? 10 : 40;
  const filtered = input.transcript.filter((m) => {
    if (input.compact && m.role === "tool") return false;
    return typeof m.content === "string" && m.content.trim().length > 0;
  });

  const sliced = filtered.slice(-maxMessages);
  const renderedTurns = sliced.map((m, idx) => {
    const label = m.role === "user" ? "LEARNER" : m.role === "assistant" ? "TUTOR" : "TOOL";
    const text = (m.content ?? "").replace(/\s+/g, " ").trim().slice(0, maxTurnChars);
    return `[${idx + 1} ${label}] ${text}`;
  });

  const compactionInstruction = input.compact
    ? "COMPACT MODE: keep summaryText to 1-2 short sentences, max 2 episodes, and concise strings."
    : "Extract accurate, grounded tutoring episodes and strictly canonical MIS-* misconceptions only when clearly evidenced by the Learner's turns.";

  return [
    {
      role: "system",
      content: `You extract structured cross-session Learner Memory JSON for Intercept (CCAR-F v1.2).
Rules:
- Only emit Misconception codes present in the provided JSON Schema enum.
- Only flag a Misconception when the Learner's own words demonstrate that trap (do not flag merely because the Tutor mentioned it as a warning).
- Output strictly JSON matching the schema. ${compactionInstruction}`,
    },
    {
      role: "user",
      content: [
        `Scope: ${input.scopeType}${input.lessonId ? ` (lesson: ${input.lessonId})` : ""}`,
        "Transcript:",
        ...renderedTurns,
      ].join("\n"),
    },
  ];
}

/**
 * Enforces ADR-0004 safety invariants for session-extracted `tutor_chat` Misconceptions:
 * 1. Codes outside the closed CCAR-F v1.2 `MIS-*` registry are strictly rejected.
 * 2. `dismissed_by_learner` rows are NEVER overwritten by `tutor_chat`.
 * 3. `evidenceSource === "assessment"` rows (`active`, `regressed`, or `remediated`)
 *    are NEVER cleared, downgraded to `tutor_chat`, or stripped of remediation streaks.
 */
export function mergeInferredMisconception(
  existing: MisconceptionRecord | null,
  observation: { readonly code: string; readonly now: Date },
  allowedCodes: ReadonlySet<string>,
): InferredMisconceptionMergeDecision {
  if (!allowedCodes.has(observation.code)) {
    return { action: "reject_unknown_code", code: observation.code };
  }

  if (existing === null) {
    return {
      action: "insert_inferred",
      record: {
        status: "active",
        evidenceSource: "tutor_chat",
        observationCount: 1,
        streak: [],
        remediatedAt: null,
      },
    };
  }

  if (existing.status === "dismissed_by_learner") {
    return { action: "preserve_dismissed", existing };
  }

  if (existing.evidenceSource === "assessment") {
    return { action: "preserve_assessment", existing };
  }

  return {
    action: "increment_inferred",
    record: {
      ...existing,
      status: existing.status === "regressed" ? "regressed" : "active",
      evidenceSource: "tutor_chat",
      observationCount: existing.observationCount + 1,
    },
  };
}

export function computeEpisodeContentHash(
  kind: EpisodeKind,
  summary: string,
  misconceptionCode: string | null,
): string {
  const normalized = `${kind}|${misconceptionCode ?? ""}|${summary.trim().toLowerCase().replace(/\s+/g, " ")}`;
  return createHash("sha256").update(normalized, "utf8").digest("hex");
}
