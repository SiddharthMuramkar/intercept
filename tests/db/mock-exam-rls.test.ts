import { and, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { loadFullCurriculum } from "@/curriculum/keys-loader";
import { type AppDb, createDbClient } from "@/db/client";
import { resolveOrCreateLearner, withLearnerTx } from "@/db/rls";
import { mockExamItems, mockExamSessions } from "@/db/schema";
import { syncCurriculumToDatabase } from "@/db/sync/curriculum-sync";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";
import { loadMockExamFixture120, seedMockFixtureMetadata } from "../helpers/seed-mock-fixture";

describe("mock_exam_sessions & mock_exam_items RLS, constraints, and least-privilege grants (real PG18)", () => {
  let pg: EphemeralPg18;
  let adminClient: ReturnType<typeof createDbClient>;
  let appClient: ReturnType<typeof createDbClient>;
  let adminDb: AppDb;
  let appDb: AppDb;
  let learnerAId: string;
  let learnerBId: string;
  let firstItemId: string;

  beforeAll(async () => {
    pg = await startEphemeralPg18();
    adminClient = createDbClient(pg.adminUrl);
    appClient = createDbClient(pg.appUrl);
    adminDb = adminClient.db;
    appDb = appClient.db;

    const dataset = await loadFullCurriculum();
    await syncCurriculumToDatabase(adminDb, dataset);
    const fixture = loadMockExamFixture120();
    await seedMockFixtureMetadata(adminDb, fixture);
    const firstPublic = fixture.publicItems[0];
    if (!firstPublic) throw new Error("Empty mock fixture");
    firstItemId = firstPublic.itemId;

    const a = await resolveOrCreateLearner(appDb, {
      workosUserId: "workos_mock_rls_a",
      emailVerifiedAt: new Date(),
    });
    const b = await resolveOrCreateLearner(appDb, {
      workosUserId: "workos_mock_rls_b",
      emailVerifiedAt: new Date(),
    });
    learnerAId = a.learnerId;
    learnerBId = b.learnerId;
  });

  afterAll(async () => {
    await appClient?.pool.end();
    await adminClient?.pool.end();
    await pg?.stop();
  });

  it("enforces FORCE RLS cross-learner isolation, single active session index, repeat-mode NULL readiness check, and NO DELETE grant", async () => {
    // 1. Learner A inserts an active Strict Mock Exam session + 1 item.
    const created = await withLearnerTx(appDb, learnerAId, async (tx) => {
      const [session] = await tx
        .insert(mockExamSessions)
        .values({
          learnerId: learnerAId,
          mode: "strict",
          status: "in_progress",
          blueprintVersion: "1.2",
          sampledScenarios: ["S1", "S2", "S3", "S5"],
          allocationSummary: {
            fullScenarios: ["S1", "S2"],
            half1Scenario: "S3",
            half2Scenario: "S5",
          },
          startedAt: new Date("2026-12-20T10:00:00Z"),
          expiresAt: new Date("2026-12-20T12:00:00Z"),
        })
        .returning();
      if (!session) throw new Error("Expected mock_exam_sessions row");
      await tx.insert(mockExamItems).values({
        mockSessionId: session.mockSessionId,
        learnerId: learnerAId,
        position: 1,
        itemId: firstItemId,
        scenarioId: "S1",
        mockBlock: "typeB-half1",
        examDomain: "D1",
        optionOrder: ["A", "B", "C", "D"],
      });
      return session;
    });

    // 2. Learner B cannot read or mutate Learner A's session or items.
    const visibleToB = await withLearnerTx(appDb, learnerBId, async (tx) => {
      const sessions = await tx.select().from(mockExamSessions);
      const items = await tx.select().from(mockExamItems);
      return { sessions, items };
    });
    expect(visibleToB.sessions).toHaveLength(0);
    expect(visibleToB.items).toHaveLength(0);

    // 3. Learner B cannot spoof Learner A's learner_id on INSERT (WITH CHECK).
    await expect(
      withLearnerTx(appDb, learnerBId, (tx) =>
        tx.insert(mockExamSessions).values({
          learnerId: learnerAId,
          mode: "strict",
          status: "submitted",
          blueprintVersion: "1.2",
          sampledScenarios: ["S1", "S2", "S3", "S5"],
          allocationSummary: {},
          startedAt: new Date("2026-12-20T10:00:00Z"),
          expiresAt: new Date("2026-12-20T12:00:00Z"),
        }),
      ),
    ).rejects.toThrow();

    // 4. Learner A cannot have two concurrent in_progress Mock Exam sessions (partial unique index).
    await expect(
      withLearnerTx(appDb, learnerAId, (tx) =>
        tx.insert(mockExamSessions).values({
          learnerId: learnerAId,
          mode: "strict",
          status: "in_progress",
          blueprintVersion: "1.2",
          sampledScenarios: ["S1", "S2", "S3", "S5"],
          allocationSummary: {},
          startedAt: new Date("2026-12-20T10:05:00Z"),
          expiresAt: new Date("2026-12-20T12:05:00Z"),
        }),
      ),
    ).rejects.toThrow();

    // 5. Repeat Practice Mock cannot persist a non-null simulated_readiness_score.
    await expect(
      withLearnerTx(appDb, learnerBId, (tx) =>
        tx.insert(mockExamSessions).values({
          learnerId: learnerBId,
          mode: "repeat_practice",
          status: "submitted",
          blueprintVersion: "1.2",
          sampledScenarios: ["S1", "S2", "S3", "S5"],
          allocationSummary: {},
          startedAt: new Date("2026-12-20T10:00:00Z"),
          expiresAt: new Date("2026-12-20T12:00:00Z"),
          simulatedReadinessScore: 720,
          repeatConfirmedAt: new Date("2026-12-20T10:00:00Z"),
        }),
      ),
    ).rejects.toThrow();

    // 6. Repeat Practice Mock requires repeat_confirmed_at.
    await expect(
      withLearnerTx(appDb, learnerBId, (tx) =>
        tx.insert(mockExamSessions).values({
          learnerId: learnerBId,
          mode: "repeat_practice",
          status: "submitted",
          blueprintVersion: "1.2",
          sampledScenarios: ["S1", "S2", "S3", "S5"],
          allocationSummary: {},
          startedAt: new Date("2026-12-20T10:00:00Z"),
          expiresAt: new Date("2026-12-20T12:00:00Z"),
          repeatConfirmedAt: null,
        }),
      ),
    ).rejects.toThrow();

    // 7. intercept_app has NO DELETE privilege on mock_exam_sessions or mock_exam_items.
    await expect(
      withLearnerTx(appDb, learnerAId, (tx) =>
        tx
          .delete(mockExamSessions)
          .where(eq(mockExamSessions.mockSessionId, created.mockSessionId)),
      ),
    ).rejects.toThrow();
    await expect(
      withLearnerTx(appDb, learnerAId, (tx) =>
        tx
          .delete(mockExamItems)
          .where(
            and(
              eq(mockExamItems.mockSessionId, created.mockSessionId),
              eq(mockExamItems.position, 1),
            ),
          ),
      ),
    ).rejects.toThrow();

    // 8. Verify relforcerowsecurity = true on both tables.
    const rlsCheck = await adminDb.execute<{ tablename: string; forcerls: boolean }>(sql`
      SELECT c.relname AS tablename, c.relforcerowsecurity AS forcerls
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname IN ('mock_exam_sessions', 'mock_exam_items')
      ORDER BY c.relname
    `);
    expect(rlsCheck.rows).toEqual([
      { tablename: "mock_exam_items", forcerls: true },
      { tablename: "mock_exam_sessions", forcerls: true },
    ]);
  });
});
