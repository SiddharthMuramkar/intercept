import { eq, sql } from "drizzle-orm";
import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { EXTRACTION_COMPACTED_MAX_COMPLETION_TOKENS } from "@/core/memory/extraction";
import { VirtualClock } from "@/core/ports/clock";
import type { EmbeddingPort } from "@/core/ports/embedding";
import type { TutorCompletionRequest, TutorModelPort } from "@/core/ports/tutor-model";
import { createDbClient } from "@/db/client";
import { resolveOrCreateLearner, withLearnerTx } from "@/db/rls";
import {
  concepts,
  learnerEpisodes,
  learnerMisconceptions,
  misconceptions,
  tutorMessages,
  tutorSessionSummaries,
  tutorSessions,
} from "@/db/schema";
import { EXTRACTION_DLQ, EXTRACTION_QUEUE, enqueueSessionExtractionTx } from "@/worker/queues";
import { startMemoryWorker } from "@/worker/runtime";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";

function validExtractionJson(summary: string, misCode: string | null = "MIS-LOOP-01"): string {
  return JSON.stringify({
    summaryText: summary,
    strengths: ["Asked focused clarifying questions"],
    weakSpots: ["Needs practice on stop_reason transitions"],
    recommendedNext: "Run a quick Scenario Drill.",
    inferredMisconceptions: misCode
      ? [{ code: misCode, confidence: "medium", evidenceExcerpt: "checked text instead" }]
      : [],
    episodes: [
      {
        kind: "confusion",
        conceptId: "d1.loop.stop_reason_control",
        misconceptionCode: misCode,
        summary: `Episode for: ${summary}`,
        evidenceExcerpt: "Why not inspect text?",
      },
    ],
  });
}

async function waitFor(fn: () => Promise<boolean>, timeoutMs = 15_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await fn()) return;
    await new Promise((r) => setTimeout(r, 80));
  }
  throw new Error(`Condition not met within ${timeoutMs}ms`);
}

describe("pg-boss Memory Worker (real PG18, groupConcurrency: 1, DLQ, 49_152 retry, sweeps)", () => {
  let pg: EphemeralPg18;
  let appClient: ReturnType<typeof createDbClient>;
  let adminClient: ReturnType<typeof createDbClient>;
  let learnerA: string;
  let learnerB: string;

  beforeAll(async () => {
    pg = await startEphemeralPg18();
    appClient = createDbClient(pg.appUrl);
    adminClient = createDbClient(pg.adminUrl);

    await adminClient.db
      .insert(concepts)
      .values({
        conceptId: "d1.loop.stop_reason_control",
        examDomain: 1,
        taskStatementIds: ["1.1"],
        title: "stop_reason control",
        status: "verified",
      })
      .onConflictDoNothing();

    await adminClient.db
      .insert(misconceptions)
      .values({
        code: "MIS-LOOP-01",
        examDomain: 1,
        conceptId: "d1.loop.stop_reason_control",
        distractorArchetype: "DA-1",
        title: "Checks text instead of stop_reason",
        remediationHint: "Branch on stop_reason.",
        status: "verified",
      })
      .onConflictDoNothing();

    const verifiedAt = new Date("2026-12-22T04:00:00.000Z");
    learnerA = (
      await resolveOrCreateLearner(appClient.db, {
        workosUserId: "user_worker_a",
        emailVerifiedAt: verifiedAt,
      })
    ).learnerId;
    learnerB = (
      await resolveOrCreateLearner(appClient.db, {
        workosUserId: "user_worker_b",
        emailVerifiedAt: verifiedAt,
      })
    ).learnerId;
  });

  afterAll(async () => {
    await appClient?.close();
    await adminClient?.close();
    await pg?.stop();
  });

  async function seedSessionWithMessages(opts: {
    learnerId: string;
    lastActivityAt: Date;
    status?: "active" | "closed";
    reasoning?: string;
    userText?: string;
  }): Promise<string> {
    return withLearnerTx(appClient.db, opts.learnerId, async (tx) => {
      const [sess] = await tx
        .insert(tutorSessions)
        .values({
          learnerId: opts.learnerId,
          scopeType: "lesson",
          lessonId: "lesson-1-1",
          status: opts.status ?? "closed",
          closedAt: opts.status === "active" ? null : opts.lastActivityAt,
          lastActivityAt: opts.lastActivityAt,
          frozenMemorySnapshot: '{"concepts":[],"misconceptions":[]}',
        })
        .returning({ id: tutorSessions.tutorSessionId });
      if (!sess) throw new Error("Failed to insert session");
      await tx.insert(tutorMessages).values([
        {
          tutorSessionId: sess.id,
          learnerId: opts.learnerId,
          seq: 1,
          role: "user",
          content: opts.userText ?? "Why not check assistant text instead of stop_reason?",
          createdAt: opts.lastActivityAt,
        },
        {
          tutorSessionId: sess.id,
          learnerId: opts.learnerId,
          seq: 2,
          role: "assistant",
          content: "Always check response.stop_reason for deterministic loop control.",
          reasoningContent: opts.reasoning ?? "SECRET_INTERNAL_THOUGHT",
          createdAt: opts.lastActivityAt,
        },
      ]);
      return sess.id;
    });
  }

  it("serializes same-Learner jobs (groupConcurrency: 1), handles 49_152 compacted retry, TEI outage, DLQ, idle sweep, and 24h pruner", async () => {
    const baseNow = new Date("2026-12-22T12:00:00.000Z");
    const clock = new VirtualClock(baseNow);

    // Seed sessions:
    // 1. Two sessions for Learner A (must serialize strictly!)
    const sA1 = await seedSessionWithMessages({
      learnerId: learnerA,
      lastActivityAt: new Date("2026-12-22T11:55:00.000Z"),
      userText: "[[compact-test]] Why not check text?",
    });
    const sA2 = await seedSessionWithMessages({
      learnerId: learnerA,
      lastActivityAt: new Date("2026-12-22T11:56:00.000Z"),
      userText: "[[slow-A2]] Checking stop_reason.",
    });
    // 2. One session for Learner B (may run concurrently with Learner A)
    const sB1 = await seedSessionWithMessages({
      learnerId: learnerB,
      lastActivityAt: new Date("2026-12-22T11:56:00.000Z"),
      userText: "[[slow-B1]] Checking stop_reason.",
    });
    // 3. One session that persistently fails -> DLQ
    const sFail = await seedSessionWithMessages({
      learnerId: learnerB,
      lastActivityAt: new Date("2026-12-22T11:57:00.000Z"),
      userText: "[[always-fail]] Trigger DLQ.",
    });
    // 4. One stale OPEN session inactive >= 10 min -> idle sweep closes & extracts
    const sIdle = await seedSessionWithMessages({
      learnerId: learnerA,
      lastActivityAt: new Date("2026-12-22T11:40:00.000Z"),
      status: "active",
      reasoning: "IDLE_REASONING_TO_PRUNE",
      userText: "Idle session question on stop_reason.",
    });
    // 5. One fresh OPEN session inactive < 10 min -> untouched
    const sFresh = await seedSessionWithMessages({
      learnerId: learnerA,
      lastActivityAt: new Date("2026-12-22T11:58:00.000Z"),
      status: "active",
      reasoning: "FRESH_REASONING_KEEP",
    });
    // 6. One 26h inactive session with unpruned reasoning -> 24h pruner nulls it
    const sOldPrune = await seedSessionWithMessages({
      learnerId: learnerB,
      lastActivityAt: new Date("2026-12-21T09:00:00.000Z"),
      status: "closed",
      reasoning: "OLD_REASONING_26H",
    });

    const activeByLearner = new Map<string, number>();
    let maxSameLearnerConcurrency = 0;
    const compactBudgets: number[] = [];

    const fakeModel: TutorModelPort = {
      streamCompletion() {
        return {
          [Symbol.asyncIterator]() {
            return {
              next() {
                return Promise.reject(new Error("Worker must use completeJson only"));
              },
            };
          },
        };
      },
      async completeJson(req: TutorCompletionRequest) {
        const prompt = req.messages.map((m) => m.content ?? "").join("\n");
        expect(prompt).not.toContain("SECRET_INTERNAL_THOUGHT");

        if (prompt.includes("[[always-fail]]")) {
          throw new Error("Simulated persistent extraction failure");
        }

        if (prompt.includes("[[compact-test]]")) {
          compactBudgets.push(req.maxCompletionTokens);
          if (req.maxCompletionTokens < EXTRACTION_COMPACTED_MAX_COMPLETION_TOKENS) {
            return {
              content: null,
              reasoningContent: null,
              toolCalls: [],
              finishReason: "length",
              usage: null,
              httpStatus: 200,
              ttfbMs: 1,
              ttltMs: 1,
            };
          }
          return {
            content: validExtractionJson("Compacted retry succeeded."),
            reasoningContent: null,
            toolCalls: [],
            finishReason: "stop",
            usage: null,
            httpStatus: 200,
            ttfbMs: 1,
            ttltMs: 1,
          };
        }

        if (prompt.includes("[[slow-A2]]") || prompt.includes("[[slow-B1]]")) {
          const learnerKey = prompt.includes("[[slow-A2]]") ? "A" : "B";
          const next = (activeByLearner.get(learnerKey) ?? 0) + 1;
          activeByLearner.set(learnerKey, next);
          if (next > maxSameLearnerConcurrency) {
            maxSameLearnerConcurrency = next;
          }
          await new Promise((r) => setTimeout(r, 250));
          activeByLearner.set(learnerKey, Math.max(0, (activeByLearner.get(learnerKey) ?? 1) - 1));
        }

        return {
          content: validExtractionJson("Extracted session summary.", "MIS-LOOP-01"),
          reasoningContent: null,
          toolCalls: [],
          finishReason: "stop",
          usage: null,
          httpStatus: 200,
          ttfbMs: 1,
          ttltMs: 1,
        };
      },
    };

    // Simulate TEI outage during extraction — episodes MUST still persist with null embedding!
    const failingTei: EmbeddingPort = {
      async embedTexts() {
        throw new Error("TEI unavailable");
      },
      async checkHealth() {
        return { healthy: false, latencyMs: 5 };
      },
    };

    const worker = await startMemoryWorker({
      databaseUrl: pg.appUrl,
      db: appClient.db,
      model: fakeModel,
      embeddingPort: failingTei,
      clock,
      pollingIntervalSeconds: 0.5,
      extractionRetryLimit: 1,
      extractionRetryDelaySeconds: 0,
      registerSchedules: false,
      localConcurrency: 4,
    });

    const producer = new PgBoss({
      connectionString: pg.appUrl,
      schema: "pgboss",
      createSchema: false,
      supervise: false,
      schedule: false,
      migrate: false,
    });
    await producer.start();

    try {
      // Transactional enqueue for A1 (twice -> singletonKey dedup), A2, B1, and sFail
      for (const [learnerId, sessionId] of [
        [learnerA, sA1],
        [learnerA, sA1],
        [learnerA, sA2],
        [learnerB, sB1],
        [learnerB, sFail],
      ] as const) {
        await withLearnerTx(appClient.db, learnerId, async (tx) => {
          await enqueueSessionExtractionTx(producer, tx, {
            learnerId,
            tutorSessionId: sessionId,
            reason: "explicit_close",
          });
        });
      }

      // Run idle sweep and 24h pruner explicitly
      const idleResult = await worker.runIdleSessionSweep();
      expect(idleResult.queued).toBe(1);
      const pruneResult = await worker.runReasoningPruneSweep();
      expect(pruneResult.prunedSessions).toBeGreaterThanOrEqual(1);

      let lastDebug = "";
      await waitFor(async () => {
        const doneA = await withLearnerTx(appClient.db, learnerA, (tx) =>
          tx
            .select({ id: tutorSessions.tutorSessionId, status: tutorSessions.extractionStatus })
            .from(tutorSessions),
        );
        const doneB = await withLearnerTx(appClient.db, learnerB, (tx) =>
          tx
            .select({ id: tutorSessions.tutorSessionId, status: tutorSessions.extractionStatus })
            .from(tutorSessions),
        );
        const map = new Map([...doneA, ...doneB].map((r) => [r.id, r.status] as const));
        const dlqJobs = await producer.findJobs(EXTRACTION_DLQ);
        lastDebug = JSON.stringify({
          sA1: map.get(sA1),
          sA2: map.get(sA2),
          sB1: map.get(sB1),
          sIdle: map.get(sIdle),
          sFail: map.get(sFail),
          dlq: dlqJobs.length,
        });
        return (
          map.get(sA1) === "completed" &&
          map.get(sA2) === "completed" &&
          map.get(sB1) === "completed" &&
          map.get(sIdle) === "completed" &&
          map.get(sFail) === "failed" &&
          dlqJobs.length >= 1
        );
      }).catch((err) => {
        throw new Error(`${String(err)} | last=${lastDebug}`);
      });

      // Verify per-Learner concurrency never exceeded 1
      expect(maxSameLearnerConcurrency).toBeLessThanOrEqual(1);

      // Verify length truncation triggered compacted retry at 49_152 tokens
      expect(compactBudgets).toContain(EXTRACTION_COMPACTED_MAX_COMPLETION_TOKENS);
      await withLearnerTx(appClient.db, learnerA, async (tx) => {
        const [summaryA1] = await tx
          .select()
          .from(tutorSessionSummaries)
          .where(eq(tutorSessionSummaries.tutorSessionId, sA1));
        expect(summaryA1?.compactedRetry).toBe(true);

        const episodesA1 = await tx
          .select()
          .from(learnerEpisodes)
          .where(eq(learnerEpisodes.tutorSessionId, sA1));
        expect(episodesA1).toHaveLength(1);
        expect(episodesA1[0]?.embedding).toBeNull();

        const misA = await tx.select().from(learnerMisconceptions);
        expect(misA[0]).toMatchObject({
          code: "MIS-LOOP-01",
          evidenceSource: "tutor_chat",
          status: "active",
        });

        // Fresh session stays active with reasoning intact
        const [freshSess] = await tx
          .select()
          .from(tutorSessions)
          .where(eq(tutorSessions.tutorSessionId, sFresh));
        expect(freshSess?.status).toBe("active");
        const freshMsgs = await tx
          .select()
          .from(tutorMessages)
          .where(eq(tutorMessages.tutorSessionId, sFresh));
        expect(freshMsgs.some((m) => m.reasoningContent === "FRESH_REASONING_KEEP")).toBe(true);

        // Idle session was closed and reasoning pruned
        const [idleSess] = await tx
          .select()
          .from(tutorSessions)
          .where(eq(tutorSessions.tutorSessionId, sIdle));
        expect(idleSess?.status).toBe("closed");
        expect(idleSess?.reasoningPrunedAt).not.toBeNull();
      });

      // 24h pruner nulled old reasoning_content
      await withLearnerTx(appClient.db, learnerB, async (tx) => {
        const [oldSess] = await tx
          .select()
          .from(tutorSessions)
          .where(eq(tutorSessions.tutorSessionId, sOldPrune));
        expect(oldSess?.reasoningPrunedAt).not.toBeNull();
        const oldMsgs = await tx
          .select()
          .from(tutorMessages)
          .where(eq(tutorMessages.tutorSessionId, sOldPrune));
        expect(oldMsgs.every((m) => m.reasoningContent === null)).toBe(true);
      });

      // Queue metadata check
      const queueInfo = await producer.getQueue(EXTRACTION_QUEUE);
      expect(queueInfo?.deadLetter).toBe(EXTRACTION_DLQ);

      // Confirm zero pgboss tables leaked into public schema
      const publicBoss = await adminClient.pool.query(
        "SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename LIKE '%boss%'",
      );
      expect(publicBoss.rows).toHaveLength(0);

      // Confirm duplicate send returned null due to exclusive + singletonKey
      const dupJob = await withLearnerTx(appClient.db, learnerA, async (tx) => {
        const first = await producer.send(
          EXTRACTION_QUEUE,
          {
            learnerId: learnerA,
            tutorSessionId: "00000000-0000-0000-0000-000000000001",
            reason: "test",
          },
          { db: (await import("pg-boss")).fromDrizzle(tx, sql), singletonKey: "dup-test-key" },
        );
        const second = await producer.send(
          EXTRACTION_QUEUE,
          {
            learnerId: learnerA,
            tutorSessionId: "00000000-0000-0000-0000-000000000001",
            reason: "test",
          },
          { db: (await import("pg-boss")).fromDrizzle(tx, sql), singletonKey: "dup-test-key" },
        );
        expect(first).toBeTruthy();
        expect(second).toBeNull();
        throw new Error("rollback probe");
      }).catch((e) => e.message);
      expect(dupJob).toBe("rollback probe");
    } finally {
      await producer.stop({ graceful: false });
      await worker.stop();
    }
  });
});
