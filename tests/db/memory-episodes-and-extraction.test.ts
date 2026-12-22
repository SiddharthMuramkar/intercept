import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { RAG_EMBEDDING_DIM } from "@/core/rag/constants";
import { buildFrozenLearnerMemorySnapshot } from "@/core/tutor/prompt-builder";
import { createDbClient } from "@/db/client";
import {
  listRecentSessionSummaries,
  persistSessionExtraction,
  retrieveRelevantEpisodes,
} from "@/db/repositories/memory-episodes";
import { loadFrozenLearnerMemorySnapshot } from "@/db/repositories/tutor-sessions";
import { resolveOrCreateLearner, withLearnerTx } from "@/db/rls";
import {
  concepts,
  learnerEpisodes,
  learnerMisconceptionEvents,
  learnerMisconceptions,
  misconceptions,
  tutorSessionSummaries,
  tutorSessions,
} from "@/db/schema";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";

function unitVec(hotIndex: number): number[] {
  const v = new Array<number>(RAG_EMBEDDING_DIM).fill(0);
  v[hotIndex] = 1;
  return v;
}

describe("Memory episodes store, vector/fallback retrieval, extraction guards & frozen snapshot", () => {
  let pg: EphemeralPg18;
  let appClient: ReturnType<typeof createDbClient>;
  let adminClient: ReturnType<typeof createDbClient>;
  let learnerAId: string;
  let learnerBId: string;
  let sessionA1Id: string;
  let sessionA2Id: string;
  let sessionB1Id: string;

  beforeAll(async () => {
    pg = await startEphemeralPg18();
    appClient = createDbClient(pg.appUrl);
    adminClient = createDbClient(pg.adminUrl);

    await adminClient.db
      .insert(concepts)
      .values([
        {
          conceptId: "d1.loop.stop_reason_control",
          examDomain: 1,
          taskStatementIds: ["1.1"],
          title: "stop_reason control",
          status: "verified",
        },
        {
          conceptId: "d2.mcp.structured_error_contract",
          examDomain: 2,
          taskStatementIds: ["2.2"],
          title: "Structured MCP error contract",
          status: "verified",
        },
      ])
      .onConflictDoNothing();

    await adminClient.db
      .insert(misconceptions)
      .values([
        {
          code: "MIS-LOOP-01",
          examDomain: 1,
          conceptId: "d1.loop.stop_reason_control",
          distractorArchetype: "DA-1",
          title: "Checking text instead of stop_reason",
          remediationHint: "Branch on response.stop_reason.",
          status: "verified",
        },
        {
          code: "MIS-LOOP-02",
          examDomain: 1,
          conceptId: "d1.loop.stop_reason_control",
          distractorArchetype: "DA-2",
          title: "Splitting parallel tool_result blocks",
          remediationHint: "Bundle all tool_result blocks into one user message.",
          status: "verified",
        },
        {
          code: "MIS-MCP-01",
          examDomain: 2,
          conceptId: "d2.mcp.structured_error_contract",
          distractorArchetype: "DA-3",
          title: "Swallowing MCP isError details",
          remediationHint: "Return structured retryable/error details.",
          status: "verified",
        },
      ])
      .onConflictDoNothing();

    const verifiedAt = new Date("2026-12-22T04:00:00.000Z");
    learnerAId = (
      await resolveOrCreateLearner(appClient.db, {
        workosUserId: "user_ep_a",
        emailVerifiedAt: verifiedAt,
      })
    ).learnerId;
    learnerBId = (
      await resolveOrCreateLearner(appClient.db, {
        workosUserId: "user_ep_b",
        emailVerifiedAt: verifiedAt,
      })
    ).learnerId;

    const createSession = (learnerId: string, lessonId: string, snapshot: string) =>
      withLearnerTx(appClient.db, learnerId, async (tx) => {
        const [row] = await tx
          .insert(tutorSessions)
          .values({
            learnerId,
            scopeType: "lesson",
            lessonId,
            frozenMemorySnapshot: snapshot,
            status: "closed",
            closedAt: verifiedAt,
            lastActivityAt: verifiedAt,
          })
          .returning({ id: tutorSessions.tutorSessionId });
        if (!row) throw new Error("Failed to create session");
        return row.id;
      });

    sessionA1Id = await createSession(
      learnerAId,
      "lesson-1-1",
      '{"concepts":[],"misconceptions":[]}',
    );
    sessionA2Id = await createSession(
      learnerAId,
      "lesson-2-2",
      '{"concepts":[],"misconceptions":[]}',
    );
    sessionB1Id = await createSession(
      learnerBId,
      "lesson-1-1",
      '{"concepts":[],"misconceptions":[]}',
    );
  });

  afterAll(async () => {
    await appClient?.close();
    await adminClient?.close();
    await pg?.stop();
  });

  it("persists summaries, episodes, and inferred tutor_chat misconceptions without overwriting assessment or dismissed_by_learner", async () => {
    const t0 = new Date("2026-12-22T04:10:00.000Z");
    const t1 = new Date("2026-12-22T04:20:00.000Z");

    // Seed an assessment-verified remediated row AND a dismissed_by_learner row for Learner A.
    await withLearnerTx(appClient.db, learnerAId, async (tx) => {
      await tx.insert(learnerMisconceptions).values([
        {
          learnerId: learnerAId,
          code: "MIS-LOOP-01",
          status: "remediated",
          evidenceSource: "assessment",
          observationCount: 2,
          streak: [],
          firstObservedAt: t0,
          lastObservedAt: t0,
          remediatedAt: t0,
        },
        {
          learnerId: learnerAId,
          code: "MIS-LOOP-02",
          status: "dismissed_by_learner",
          evidenceSource: "tutor_chat",
          observationCount: 1,
          streak: [],
          firstObservedAt: t0,
          lastObservedAt: t0,
        },
      ]);
    });

    const extraction = {
      summaryText: "Worked through stop_reason and MCP structured error contracts.",
      strengths: ["Understood retryable flag semantics"],
      weakSpots: ["Needed reminder on isError payload shape"],
      recommendedNext: "Run a quick S4 Scenario Drill.",
      inferredMisconceptions: [
        { code: "MIS-LOOP-01", confidence: "high" as const, evidenceExcerpt: "checked text" },
        { code: "MIS-LOOP-02", confidence: "medium" as const, evidenceExcerpt: "split blocks" },
        { code: "MIS-MCP-01", confidence: "high" as const, evidenceExcerpt: "ignored isError" },
      ],
      episodes: [
        {
          kind: "confusion" as const,
          conceptId: "d1.loop.stop_reason_control",
          misconceptionCode: "MIS-LOOP-01",
          summary: "Struggled with stop_reason vs text presence.",
          evidenceExcerpt: "Why not inspect text?",
        },
        {
          kind: "breakthrough" as const,
          conceptId: "d2.mcp.structured_error_contract",
          misconceptionCode: "MIS-MCP-01",
          summary: "Clarified MCP isError structured error fields.",
          evidenceExcerpt: "Oh, isError keeps recovery deterministic.",
        },
      ],
    };

    // Persist twice to confirm idempotency
    await persistSessionExtraction(appClient.db, {
      learnerId: learnerAId,
      tutorSessionId: sessionA1Id,
      scopeType: "lesson",
      lessonId: "lesson-1-1",
      examDomain: 1,
      extractionModel: "moonshotai/Kimi-K3.1-Pro-ultra",
      compactedRetry: false,
      endedAt: t1,
      now: t1,
      output: extraction,
      episodeEmbeddings: [unitVec(0), unitVec(1)],
      embeddingModel: "Qwen/Qwen3-Embedding-0.6B",
    });

    await persistSessionExtraction(appClient.db, {
      learnerId: learnerAId,
      tutorSessionId: sessionA1Id,
      scopeType: "lesson",
      lessonId: "lesson-1-1",
      examDomain: 1,
      extractionModel: "moonshotai/Kimi-K3.1-Pro-ultra",
      compactedRetry: false,
      endedAt: t1,
      now: t1,
      output: extraction,
      episodeEmbeddings: [unitVec(0), unitVec(1)],
      embeddingModel: "Qwen/Qwen3-Embedding-0.6B",
    });

    // Verify assessment-verified & dismissed_by_learner were strictly preserved!
    await withLearnerTx(appClient.db, learnerAId, async (tx) => {
      const misRows = await tx.select().from(learnerMisconceptions);
      const byCode = new Map(misRows.map((r) => [r.code, r] as const));

      expect(byCode.get("MIS-LOOP-01")).toMatchObject({
        status: "remediated",
        evidenceSource: "assessment",
        observationCount: 2,
      });
      expect(byCode.get("MIS-LOOP-02")).toMatchObject({
        status: "dismissed_by_learner",
        evidenceSource: "tutor_chat",
        observationCount: 1,
      });
      expect(byCode.get("MIS-MCP-01")).toMatchObject({
        status: "active",
        evidenceSource: "tutor_chat",
      });

      const eps = await tx
        .select()
        .from(learnerEpisodes)
        .where(eq(learnerEpisodes.tutorSessionId, sessionA1Id));
      expect(eps).toHaveLength(2);

      const summaries = await tx
        .select()
        .from(tutorSessionSummaries)
        .where(eq(tutorSessionSummaries.tutorSessionId, sessionA1Id));
      expect(summaries).toHaveLength(1);

      const [sess] = await tx
        .select()
        .from(tutorSessions)
        .where(eq(tutorSessions.tutorSessionId, sessionA1Id));
      expect(sess?.extractionStatus).toBe("completed");
      expect(sess?.extractionSkipReason).toBeNull();

      const events = await tx
        .select()
        .from(learnerMisconceptionEvents)
        .where(
          and(
            eq(learnerMisconceptionEvents.learnerId, learnerAId),
            eq(learnerMisconceptionEvents.code, "MIS-MCP-01"),
          ),
        );
      expect(events.length).toBeGreaterThanOrEqual(1);
      expect(events[0]?.eventType).toBe("inferred_observed");
    });
  });

  it("retrieves episodes via vector similarity and falls back cleanly to concept_id/recency when TEI is unavailable", async () => {
    const t2 = new Date("2026-12-22T04:30:00.000Z");

    // Persist an episode with NULL embedding (simulating TEI outage during extraction)
    await persistSessionExtraction(appClient.db, {
      learnerId: learnerAId,
      tutorSessionId: sessionA2Id,
      scopeType: "lesson",
      lessonId: "lesson-2-2",
      examDomain: 2,
      extractionModel: "moonshotai/Kimi-K3.1-Pro-ultra",
      compactedRetry: false,
      endedAt: t2,
      now: t2,
      output: {
        summaryText: "TEI-down session summary on MCP errors.",
        strengths: [],
        weakSpots: ["MCP retry semantics"],
        recommendedNext: null,
        inferredMisconceptions: [],
        episodes: [
          {
            kind: "confusion",
            conceptId: "d2.mcp.structured_error_contract",
            misconceptionCode: null,
            summary: "Asked how to surface retryable errors without throwing.",
            evidenceExcerpt: null,
          },
        ],
      },
      episodeEmbeddings: [null],
      embeddingModel: null,
    });

    // Seed an episode for Learner B with matching vector — must NEVER leak to Learner A!
    await persistSessionExtraction(appClient.db, {
      learnerId: learnerBId,
      tutorSessionId: sessionB1Id,
      scopeType: "lesson",
      lessonId: "lesson-1-1",
      examDomain: 1,
      extractionModel: "moonshotai/Kimi-K3.1-Pro-ultra",
      compactedRetry: false,
      endedAt: t2,
      now: t2,
      output: {
        summaryText: "Learner B secret summary.",
        strengths: [],
        weakSpots: [],
        recommendedNext: null,
        inferredMisconceptions: [],
        episodes: [
          {
            kind: "analogy_worked",
            conceptId: "d1.loop.stop_reason_control",
            misconceptionCode: null,
            summary: "LEARNER_B_SECRET_EPISODE",
            evidenceExcerpt: null,
          },
        ],
      },
      episodeEmbeddings: [unitVec(0)],
      embeddingModel: "Qwen/Qwen3-Embedding-0.6B",
    });

    // Vector similarity search for Learner A matching unitVec(1) surfaces breakthrough MCP episode first
    const vecHits = await retrieveRelevantEpisodes(appClient.db, learnerAId, {
      queryVector: unitVec(1),
      limit: 3,
    });
    expect(vecHits.mode).toBe("vector_plus_recency");
    expect(vecHits.episodes[0]?.summary).toContain("Clarified MCP isError");
    expect(vecHits.episodes.some((e) => e.summary.includes("LEARNER_B_SECRET"))).toBe(false);

    // Fallback when TEI is unavailable (queryVector = null) still retrieves concept-filtered & null-embedding episodes
    const fallbackHits = await retrieveRelevantEpisodes(appClient.db, learnerAId, {
      queryVector: null,
      conceptIds: ["d2.mcp.structured_error_contract"],
      limit: 3,
    });
    expect(fallbackHits.mode).toBe("fallback_concept_recency");
    expect(fallbackHits.episodes.map((e) => e.summary)).toContain(
      "Asked how to surface retryable errors without throwing.",
    );
    expect(fallbackHits.episodes.some((e) => e.summary.includes("LEARNER_B_SECRET"))).toBe(false);

    const summariesA = await listRecentSessionSummaries(appClient.db, learnerAId, 3);
    expect(summariesA.length).toBeGreaterThanOrEqual(2);
    expect(summariesA.some((s) => s.summaryText.includes("Learner B secret"))).toBe(false);
  });

  it("feeds extracted summaries and episodes into future frozen session-start snapshots without mutating existing sessions", async () => {
    const now = new Date("2026-12-22T05:00:00.000Z");

    const snap1 = await loadFrozenLearnerMemorySnapshot(appClient.db, learnerAId, now);
    const snap2 = await loadFrozenLearnerMemorySnapshot(appClient.db, learnerAId, now);
    expect(snap1).toBe(snap2);

    const parsed = JSON.parse(snap1) as {
      recentSummaries?: Array<{ summaryText: string }>;
      episodes?: Array<{ summary: string }>;
      misconceptions: Array<{ code: string; source: string; status: string }>;
    };
    expect(parsed.recentSummaries?.length).toBeGreaterThanOrEqual(1);
    expect(parsed.episodes?.length).toBeGreaterThanOrEqual(1);
    expect(parsed.misconceptions.some((m) => m.code === "MIS-MCP-01")).toBe(true);
    // Existing closed/active session snapshot remains completely unchanged!
    await withLearnerTx(appClient.db, learnerAId, async (tx) => {
      const [sess] = await tx
        .select()
        .from(tutorSessions)
        .where(eq(tutorSessions.tutorSessionId, sessionA1Id));
      expect(sess?.frozenMemorySnapshot).toBe('{"concepts":[],"misconceptions":[]}');
    });

    // Core snapshot builder remains byte-stable with optional summaries/episodes and no ISO timestamps.
    const manual = buildFrozenLearnerMemorySnapshot({
      now,
      concepts: [],
      misconceptions: [],
      recentSummaries: [
        {
          scopeType: "lesson",
          lessonId: "lesson-1-1",
          summaryText: "Reviewed stop_reason branching.",
          recommendedNext: "Practice S1.",
        },
      ],
      relevantEpisodes: [
        {
          kind: "breakthrough",
          conceptId: "d1.loop.stop_reason_control",
          summary: "Branch strictly on stop_reason.",
        },
      ],
    });
    expect(manual).not.toMatch(/2026-\d{2}-\d{2}T/);
    expect(manual).toContain("Reviewed stop_reason branching.");
  });
});
