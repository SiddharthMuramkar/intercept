import { describe, expect, it } from "vitest";
import {
  buildSessionExtractionJsonSchema,
  buildSessionExtractionMessages,
  computeEpisodeContentHash,
  EXTRACTION_COMPACTED_MAX_COMPLETION_TOKENS,
  EXTRACTION_DEFAULT_MAX_COMPLETION_TOKENS,
  mergeInferredMisconception,
  parseSessionExtractionOutput,
  shouldSkipExtraction,
} from "@/core/memory/extraction";
import {
  applyLearnerDismissal,
  applyLearnerMisconceptionReset,
  type MisconceptionRecord,
} from "@/core/memory/misconception-machine";
import { CONCEPT_IDS, MISCONCEPTION_IDS } from "@/curriculum/registries";

describe("Session-boundary extraction contract & closed MIS-* safety guards", () => {
  it("constrains JSON Schema strictly to the closed MISCONCEPTION_IDS enum with no additional properties", () => {
    const schema = buildSessionExtractionJsonSchema(MISCONCEPTION_IDS);
    expect(schema.additionalProperties).toBe(false);

    const properties = schema.properties as Record<string, Record<string, unknown>>;
    const inferredItems = properties.inferredMisconceptions?.items as Record<string, unknown>;
    const inferredProps = inferredItems.properties as Record<string, Record<string, unknown>>;
    expect(inferredProps.code?.enum).toEqual([...MISCONCEPTION_IDS]);
    expect(inferredItems.additionalProperties).toBe(false);

    const episodeItems = properties.episodes?.items as Record<string, unknown>;
    const episodeProps = episodeItems.properties as Record<string, Record<string, unknown>>;
    const misAnyOf = episodeProps.misconceptionCode?.anyOf as Array<Record<string, unknown>>;
    expect(misAnyOf[0]?.enum).toEqual([...MISCONCEPTION_IDS]);
    expect(misAnyOf[1]?.type).toBe("null");
  });

  it("rejects unknown MIS-* codes and drops unrecognised conceptIds cleanly", () => {
    const validMis = MISCONCEPTION_IDS[0];
    const validConcept = CONCEPT_IDS[0];
    if (!validMis || !validConcept) {
      throw new Error("Expected non-empty registries");
    }

    const ok = parseSessionExtractionOutput(
      JSON.stringify({
        summaryText: "Learner practiced stop_reason branching.",
        strengths: ["Recognized end_turn vs tool_use"],
        weakSpots: ["Still tempted to parse assistant prose"],
        recommendedNext: "Run a quick S1 Scenario Drill.",
        inferredMisconceptions: [
          {
            code: validMis,
            confidence: "medium",
            evidenceExcerpt: "Maybe I can just check if text is empty.",
          },
        ],
        episodes: [
          {
            kind: "confusion",
            conceptId: validConcept,
            misconceptionCode: validMis,
            summary: "Hesitated on stop_reason termination rules.",
            evidenceExcerpt: "Checking text seemed easier.",
          },
          {
            kind: "analogy_worked",
            conceptId: "d9.fake.nonexistent",
            misconceptionCode: null,
            summary: "Asked about streaming retries.",
            evidenceExcerpt: "When is it safe to retry?",
          },
        ],
      }),
      MISCONCEPTION_IDS,
      CONCEPT_IDS,
    );

    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.value.inferredMisconceptions).toHaveLength(1);
      expect(ok.value.episodes[0]?.conceptId).toBe(validConcept);
      expect(ok.value.episodes[1]?.conceptId).toBeNull();
    }

    const rejected = parseSessionExtractionOutput(
      JSON.stringify({
        summaryText: "Summary",
        strengths: [],
        weakSpots: [],
        recommendedNext: null,
        inferredMisconceptions: [
          {
            code: "MIS-INVENTED-999",
            confidence: "high",
            evidenceExcerpt: "Hallucinated trap.",
          },
        ],
        episodes: [],
      }),
      MISCONCEPTION_IDS,
      CONCEPT_IDS,
    );
    expect(rejected.ok).toBe(false);
  });

  it("never clears assessment-verified flags and never overwrites dismissed_by_learner", () => {
    const code = MISCONCEPTION_IDS[0];
    if (!code) throw new Error("Missing misconception code");
    const now = new Date("2026-12-22T05:00:00.000Z");

    const allowed = new Set<string>(MISCONCEPTION_IDS);

    // Rejects unknown code
    expect(mergeInferredMisconception(null, { code: "MIS-NOPE-01", now }, allowed).action).toBe(
      "reject_unknown_code",
    );

    // Inserts fresh tutor_chat row
    const inserted = mergeInferredMisconception(null, { code, now }, allowed);
    expect(inserted.action).toBe("insert_inferred");
    if (inserted.action === "insert_inferred") {
      expect(inserted.record).toMatchObject({
        status: "active",
        evidenceSource: "tutor_chat",
        observationCount: 1,
        streak: [],
      });
    }

    // Increments existing tutor_chat row
    const incremented = mergeInferredMisconception(
      {
        status: "active",
        evidenceSource: "tutor_chat",
        observationCount: 2,
        streak: [],
        remediatedAt: null,
      },
      { code, now },
      allowed,
    );
    expect(incremented.action).toBe("increment_inferred");
    if (incremented.action === "increment_inferred") {
      expect(incremented.record.observationCount).toBe(3);
      expect(incremented.record.evidenceSource).toBe("tutor_chat");
    }

    // Never overwrites dismissed_by_learner (for either source!)
    for (const source of ["assessment", "tutor_chat"] as const) {
      const dismissed: MisconceptionRecord = {
        status: "dismissed_by_learner",
        evidenceSource: source,
        observationCount: 1,
        streak: [],
        remediatedAt: null,
      };
      const decision = mergeInferredMisconception(dismissed, { code, now }, allowed);
      expect(decision.action).toBe("preserve_dismissed");
    }

    // Never clears, downgrades, or mutates assessment-verified rows (active, regressed, remediated)
    for (const status of ["active", "regressed", "remediated"] as const) {
      const verified: MisconceptionRecord = {
        status,
        evidenceSource: "assessment",
        observationCount: 2,
        streak: status === "active" ? [{ itemId: "item-test-1-1-01", at: now.toISOString() }] : [],
        remediatedAt: status === "remediated" ? now.toISOString() : null,
      };
      const decision = mergeInferredMisconception(verified, { code, now }, allowed);
      expect(decision.action).toBe("preserve_assessment");
    }
  });

  it("applies auditable Learner dismiss and reset transitions cleanly", () => {
    const now = new Date("2026-12-22T05:10:00.000Z");
    const active: MisconceptionRecord = {
      status: "regressed",
      evidenceSource: "assessment",
      observationCount: 3,
      streak: [{ itemId: "item-test-1-1-01", at: "2026-12-21T00:00:00.000Z" }],
      remediatedAt: null,
    };

    const dismissed = applyLearnerDismissal(active, now);
    expect(dismissed.record.status).toBe("dismissed_by_learner");
    expect(dismissed.record.evidenceSource).toBe("assessment");
    expect(dismissed.event).toEqual({
      type: "dismissed",
      from: "regressed",
      to: "dismissed_by_learner",
    });

    const reset = applyLearnerMisconceptionReset(dismissed.record, now);
    expect(reset.record.status).toBe("active");
    expect(reset.record.streak).toEqual([]);
    expect(reset.record.remediatedAt).toBeNull();
    expect(reset.record.evidenceSource).toBe("assessment");
    expect(reset.event).toEqual({
      type: "reset",
      from: "dismissed_by_learner",
      to: "active",
    });
  });

  it("omits reasoning_content, compacts transcripts for 49_152-token retry, skips empty sessions, and hashes episodes deterministically", () => {
    expect(EXTRACTION_DEFAULT_MAX_COMPLETION_TOKENS).toBe(32_768);
    expect(EXTRACTION_COMPACTED_MAX_COMPLETION_TOKENS).toBe(49_152);

    expect(shouldSkipExtraction([{ role: "user", content: "hi" }])).toEqual({
      skip: true,
      reason: "insufficient_turns",
    });
    expect(
      shouldSkipExtraction([
        { role: "user", content: "Why check stop_reason?" },
        { role: "assistant", content: "Branch explicitly on response.stop_reason." },
      ]),
    ).toEqual({ skip: false, reason: null });

    const longTranscript = Array.from({ length: 16 }, (_, i) => ({
      role: (i % 2 === 0 ? "user" : "assistant") as "user" | "assistant",
      content: `Turn ${i}: ${"x".repeat(800)}`,
      reasoningContent: `SECRET_REASONING_${i}`,
    }));

    const fullMsgs = buildSessionExtractionMessages({
      scopeType: "lesson",
      lessonId: "lesson-1-1",
      transcript: [
        ...longTranscript,
        { role: "tool", content: JSON.stringify({ hugePayload: "z".repeat(4000) }) },
      ],
      compact: false,
    });
    const compactMsgs = buildSessionExtractionMessages({
      scopeType: "lesson",
      lessonId: "lesson-1-1",
      transcript: [
        ...longTranscript,
        { role: "tool", content: JSON.stringify({ hugePayload: "z".repeat(4000) }) },
      ],
      compact: true,
    });

    const fullJoined = fullMsgs.map((m) => m.content ?? "").join("\n");
    const compactJoined = compactMsgs.map((m) => m.content ?? "").join("\n");
    expect(fullJoined).not.toContain("SECRET_REASONING_");
    expect(compactJoined).not.toContain("SECRET_REASONING_");
    expect(compactJoined).not.toContain("hugePayload");
    expect(compactJoined.length).toBeLessThan(fullJoined.length);

    expect(computeEpisodeContentHash("confusion", "Check stop_reason.", "MIS-LOOP-01")).toBe(
      computeEpisodeContentHash("confusion", "  check stop_reason. ", "MIS-LOOP-01"),
    );
  });
});
