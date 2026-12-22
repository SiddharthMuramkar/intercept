import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { MOCK_EXAM_DURATION_MS, READINESS_DISCLAIMER } from "@/core/mock-exam/constants";
import { VirtualClock } from "@/core/ports/clock";
import { loadFullCurriculum } from "@/curriculum/keys-loader";
import { MISCONCEPTIONS } from "@/curriculum/registries";
import { type AppDb, createDbClient } from "@/db/client";
import { resolveOrCreateLearner, withLearnerTx } from "@/db/rls";
import {
  conceptReviewLog,
  learnerConceptState,
  learnerItemExposure,
  mockExamItems,
} from "@/db/schema";
import { syncCurriculumToDatabase } from "@/db/sync/curriculum-sync";
import { createAssessmentCatalog } from "@/lib/assessment/catalog";
import {
  getMockExamItem,
  getMockExamOverview,
  getMockExamSession,
  hasActiveMockExamSession,
  MockExamError,
  saveMockExamAnswer,
  startMockExam,
  submitMockExam,
} from "@/lib/mock-exam/service";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";
import { loadMockExamFixture120, seedMockFixtureMetadata } from "../helpers/seed-mock-fixture";

describe("mock-exam server service (real PG18)", () => {
  let pg: EphemeralPg18;
  let adminClient: ReturnType<typeof createDbClient>;
  let appClient: ReturnType<typeof createDbClient>;
  let adminDb: AppDb;
  let appDb: AppDb;
  let catalog: ReturnType<typeof createAssessmentCatalog>;
  let keyByItemId: Map<string, ReturnType<typeof loadMockExamFixture120>["keys"][number]>;

  beforeAll(async () => {
    pg = await startEphemeralPg18();
    adminClient = createDbClient(pg.adminUrl);
    appClient = createDbClient(pg.appUrl);
    adminDb = adminClient.db;
    appDb = appClient.db;

    const full = await loadFullCurriculum();
    await syncCurriculumToDatabase(adminDb, full);
    const fixture = loadMockExamFixture120();
    await seedMockFixtureMetadata(adminDb, fixture);
    keyByItemId = new Map(fixture.keys.map((k) => [k.itemId, k]));

    catalog = createAssessmentCatalog({
      publicItems: fixture.publicItems,
      keys: fixture.keys,
      misconceptions: Object.values(MISCONCEPTIONS).map((m) => ({
        code: m.code,
        conceptId: m.conceptId,
        title: m.title,
        remediationHint: m.remediationHint,
        allowSingleItemFallback: m.allowSingleItemFallback,
      })),
    });
  });

  afterAll(async () => {
    await appClient?.pool.end();
    await adminClient?.pool.end();
    await pg?.stop();
  });

  async function createLearner(tag: string) {
    const l = await resolveOrCreateLearner(appDb, {
      workosUserId: `workos_mock_svc_${tag}`,
      emailVerifiedAt: new Date("2026-12-01T00:00:00Z"),
    });
    return l.learnerId;
  }

  function makeSeedGenerator() {
    let n = 0;
    return () => {
      n += 1;
      return `seed-${n}`;
    };
  }

  it("delivers items on demand (zero stems upfront), records learner_item_exposure immediately, autosaves answers + flags, enforces 120-min countdown, and leaks zero keys pre-submit", async () => {
    const learnerId = await createLearner("full_flow");
    const clock = new VirtualClock(new Date("2026-12-10T10:00:00Z"));
    const deps = { db: appDb, clock, catalog, newSeed: makeSeedGenerator() };

    const started = await startMockExam(deps, { learnerId });
    expect(started.status).toBe("in_progress");
    expect(started.mode).toBe("strict");
    expect(started.slots).toHaveLength(60);
    expect(started.expiresAt).toBe(
      new Date(clock.now().getTime() + MOCK_EXAM_DURATION_MS).toISOString(),
    );
    // Start payload must carry zero stems, options, itemIds, rationales, or MIS codes.
    const startedJson = JSON.stringify(started);
    expect(startedJson).not.toContain("fixture-secret-rationale");
    expect(startedJson).not.toContain("item-mock-");
    expect(startedJson).not.toContain("MIS-");

    // Zero exposures written before any item is actually delivered!
    const preDeliveryExposures = await withLearnerTx(appDb, learnerId, (tx) =>
      tx.select().from(learnerItemExposure),
    );
    expect(preDeliveryExposures).toHaveLength(0);

    // Active lock check returns true while in_progress and before expiresAt.
    expect(await hasActiveMockExamSession(appDb, learnerId, clock)).toBe(true);

    // Fetch position 1 on demand -> immediately records exposure for item 1 ONLY.
    const item1 = await getMockExamItem(deps, {
      learnerId,
      sessionId: started.sessionId,
      position: 1,
    });
    expect(item1.position).toBe(1);
    expect(item1.options.A.length).toBeGreaterThan(5);
    const item1Json = JSON.stringify(item1);
    expect(item1Json).not.toContain("fixture-secret-rationale");
    expect(item1Json).not.toContain("correctOption");
    expect(item1Json).not.toContain("MIS-");

    const afterOneExposures = await withLearnerTx(appDb, learnerId, (tx) =>
      tx.select().from(learnerItemExposure),
    );
    expect(afterOneExposures).toHaveLength(1);
    expect(afterOneExposures[0]?.pool).toBe("mock");
    expect(afterOneExposures[0]?.displayPosition).toBe(1);

    // Autosave answer & Flag for Review persist across clock advance and reload.
    await saveMockExamAnswer(deps, {
      learnerId,
      sessionId: started.sessionId,
      position: 1,
      selectedDisplay: "B",
      flagged: true,
    });
    clock.advanceMs(5 * 60 * 1000); // 5 minutes later

    const reloaded = await getMockExamSession(deps, { learnerId, sessionId: started.sessionId });
    expect(reloaded?.status).toBe("in_progress");
    if (reloaded?.status === "in_progress") {
      // expiresAt does NOT pause or reset on reload!
      expect(reloaded.expiresAt).toBe(started.expiresAt);
      expect(reloaded.answeredCount).toBe(1);
      expect(reloaded.flaggedCount).toBe(1);
      expect(reloaded.slots[0]).toEqual({
        position: 1,
        delivered: true,
        answered: true,
        flagged: true,
      });
      expect(JSON.stringify(reloaded)).not.toContain("item-mock-");
    }

    const reloadedItem1 = await getMockExamItem(deps, {
      learnerId,
      sessionId: started.sessionId,
      position: 1,
    });
    expect(reloadedItem1.selectedDisplay).toBe("B");
    expect(reloadedItem1.flagged).toBe(true);
    // Fetching the same item again must NOT duplicate exposure.
    const dedupedExposures = await withLearnerTx(appDb, learnerId, (tx) =>
      tx.select().from(learnerItemExposure),
    );
    expect(dedupedExposures).toHaveLength(1);
  });

  it("on abandon or timeout scores unanswered as 0 while updating FSRS-7 ONLY for answered items (zero Again penalties on untouched Concepts)", async () => {
    const learnerId = await createLearner("timeout_abandon");
    const clock = new VirtualClock(new Date("2026-12-10T10:00:00Z"));
    const deps = { db: appDb, clock, catalog, newSeed: makeSeedGenerator() };

    const session = await startMockExam(deps, { learnerId });
    // Deliver and answer ONLY positions 1, 2, 3. Leave 57 unanswered.
    for (let pos = 1; pos <= 3; pos += 1) {
      await getMockExamItem(deps, { learnerId, sessionId: session.sessionId, position: pos });
      await saveMockExamAnswer(deps, {
        learnerId,
        sessionId: session.sessionId,
        position: pos,
        selectedDisplay: "A",
        flagged: false,
      });
    }

    // Advance past 120-min countdown to trigger automatic timeout finalization.
    clock.advanceMs(MOCK_EXAM_DURATION_MS + 1000);
    expect(await hasActiveMockExamSession(appDb, learnerId, clock)).toBe(false);

    const reportView = await getMockExamSession(deps, { learnerId, sessionId: session.sessionId });
    expect(reportView?.status).toBe("timed_out");
    if (reportView?.status !== "timed_out") return;

    expect(reportView.report.answeredCount).toBe(3);
    expect(reportView.report.unansweredCount).toBe(57);
    expect(reportView.report.memoryReviewCount).toBe(3);
    expect(reportView.report.scoreTotal).toBe(60);
    expect(reportView.report.disclaimer).toBe(READINESS_DISCLAIMER);

    // Check PG18 concept_review_log: ONLY the 3 answered items emitted reviews (no Again penalties for 57 unanswered!).
    const reviews = await withLearnerTx(appDb, learnerId, (tx) =>
      tx.select().from(conceptReviewLog),
    );
    const primaryReviews = reviews.filter((r) => r.role === "primary");
    expect(primaryReviews).toHaveLength(3);
    expect(reviews.every((r) => r.sourcePool === "mock")).toBe(true);

    // Also verify explicit abandon path on a fresh learner.
    const learner2 = await createLearner("abandon");
    const clock2 = new VirtualClock(new Date("2026-12-10T10:00:00Z"));
    const deps2 = { db: appDb, clock: clock2, catalog, newSeed: makeSeedGenerator() };
    const s2 = await startMockExam(deps2, { learnerId: learner2 });
    await getMockExamItem(deps2, { learnerId: learner2, sessionId: s2.sessionId, position: 1 });
    const abandoned = await submitMockExam(deps2, {
      learnerId: learner2,
      sessionId: s2.sessionId,
      mode: "abandon",
    });
    expect(abandoned.status).toBe("abandoned");
    expect(abandoned.report.scoreCorrect).toBe(0);
    expect(abandoned.report.unansweredCount).toBe(60);
    expect(abandoned.readiness.weightedRetention).toBeNull();
    expect(abandoned.readiness.staleness.isStale).toBe(false);
    expect(abandoned.readiness.staleness.reasons).toEqual([]);
    const reviews2 = await withLearnerTx(appDb, learner2, (tx) =>
      tx.select().from(conceptReviewLog),
    );
    expect(reviews2).toHaveLength(0);
  });

  it("runs Sitting #1 → zero-overlap Sitting #2 (All 6 Exam Scenarios verified) → Sitting #3 Repeat Practice Mock with explicit confirmation, reshuffled options, and strict readiness exclusion", async () => {
    const learnerId = await createLearner("three_sittings");
    const clock = new VirtualClock(new Date("2026-12-10T10:00:00Z"));
    const deps = { db: appDb, clock, catalog, newSeed: makeSeedGenerator() };

    const answerAllAndSubmit = async (sessionId: string, correctFractionTarget: number) => {
      const targetCorrect = Math.round(60 * correctFractionTarget);
      const assigned = await withLearnerTx(appDb, learnerId, (tx) =>
        tx.select().from(mockExamItems).where(eq(mockExamItems.mockSessionId, sessionId)),
      );
      const orderByPos = new Map(assigned.map((a) => [a.position, a]));

      for (let pos = 1; pos <= 60; pos += 1) {
        await getMockExamItem(deps, { learnerId, sessionId, position: pos });
        const row = orderByPos.get(pos);
        const key = row ? keyByItemId.get(row.itemId) : undefined;
        if (!row || !key) throw new Error(`Missing row/key at position ${pos}`);
        const order = row.optionOrder as readonly ("A" | "B" | "C" | "D")[];
        const correctIdx = order.indexOf(key.correctOption);
        const letters = ["A", "B", "C", "D"] as const;
        const displayChoice =
          pos <= targetCorrect ? letters[correctIdx] : letters[(correctIdx + 1) % 4];
        if (!displayChoice) throw new Error(`Missing option letter for ${correctIdx}`);
        await saveMockExamAnswer(deps, {
          learnerId,
          sessionId,
          position: pos,
          selectedDisplay: displayChoice,
          flagged: false,
        });
      }
      return submitMockExam(deps, { learnerId, sessionId, mode: "submit" });
    };

    // Sitting #1: ~70% correct
    const s1 = await startMockExam(deps, { learnerId });
    expect(s1.mode).toBe("strict");
    const s1Report = await answerAllAndSubmit(s1.sessionId, 0.7);
    expect(s1Report.readiness.coverage.state).toBe("partial");
    expect(s1Report.readiness.coverage.label).toBe("4 of 6 Exam Scenarios tested");
    const s1Score = s1Report.readiness.latestScore ?? -1;
    expect(s1Score).toBeGreaterThanOrEqual(100);
    expect(s1Score).toBeLessThanOrEqual(1000);

    // Sitting #2: exact zero-overlap complement!
    clock.advanceMs(24 * 60 * 60 * 1000);
    const s2 = await startMockExam(deps, { learnerId });
    expect(s2.mode).toBe("strict");
    const s2Report = await answerAllAndSubmit(s2.sessionId, 0.8);
    expect(s2Report.readiness.coverage.state).toBe("verified");
    expect(s2Report.readiness.coverage.label).toBe(
      "All 6 Exam Scenarios verified (120 unseen items)",
    );
    const s2Score = s2Report.readiness.latestScore ?? -1;
    expect(s2Score).toBeGreaterThan(s1Score);

    const s1Ids = new Set(s1Report.items.map((i) => i.itemId));
    const s2Ids = new Set(s2Report.items.map((i) => i.itemId));
    expect([...s2Ids].filter((id) => s1Ids.has(id))).toHaveLength(0);
    expect(new Set([...s1Ids, ...s2Ids]).size).toBe(120);

    // Sitting #3 without confirmation MUST fail closed with repeat_confirmation_required.
    clock.advanceMs(24 * 60 * 60 * 1000);
    await expect(startMockExam(deps, { learnerId })).rejects.toMatchObject({
      code: "repeat_confirmation_required",
    });

    // Overview reflects exhausted fresh stock.
    const overviewBefore = await getMockExamOverview(deps, { learnerId });
    expect(overviewBefore.unseenMockItems).toBe(0);
    expect(overviewBefore.requiresRepeatConfirmation).toBe(true);
    expect(overviewBefore.readiness.latestScore).toBe(s2Score);

    // Sitting #3 WITH explicit confirmation -> Repeat Practice Mock, reshuffled options, excluded from readiness!
    const s3 = await startMockExam(deps, { learnerId, confirmRepeatPractice: true });
    expect(s3.mode).toBe("repeat_practice");

    // Verify option orders for every item in Sitting #3 differ from the learner's prior sitting.
    const prevOrders = new Map<string, string>();
    const allPriorRows = await withLearnerTx(appDb, learnerId, (tx) =>
      tx.select().from(mockExamItems),
    );
    for (const row of allPriorRows) {
      if (row.mockSessionId !== s3.sessionId) {
        prevOrders.set(row.itemId, (row.optionOrder as string[]).join(""));
      }
    }
    const s3Rows = allPriorRows.filter((r) => r.mockSessionId === s3.sessionId);
    for (const row of s3Rows) {
      expect((row.optionOrder as string[]).join("")).not.toBe(prevOrders.get(row.itemId));
    }

    const s3Report = await answerAllAndSubmit(s3.sessionId, 1.0);
    expect(s3Report.mode).toBe("repeat_practice");
    expect(s3Report.report.scoreCorrect).toBe(60);
    expect(s3Report.report.simulatedReadinessScore).toBeNull();
    expect(s3Report.report.weightedAccuracy).toBeNull();
    // Readiness score & history stay strictly at Sitting #2's score (100% repeat practice excluded!).
    expect(s3Report.readiness.latestScore).toBe(s2Score);
    expect(s3Report.readiness.history).toHaveLength(2);
    expect(s3Report.readiness.history.map((h) => h.sessionId)).toEqual([
      s1.sessionId,
      s2.sessionId,
    ]);
  });

  it("throws insufficient_mock_bank when bank has fewer than 60 items", async () => {
    const learnerId = await createLearner("empty_bank");
    const emptyCatalog = createAssessmentCatalog({
      publicItems: [],
      keys: [],
      misconceptions: [],
    });
    const deps = { db: appDb, clock: new VirtualClock(new Date()), catalog: emptyCatalog };
    await expect(startMockExam(deps, { learnerId })).rejects.toBeInstanceOf(MockExamError);
    await expect(startMockExam(deps, { learnerId })).rejects.toMatchObject({
      code: "insufficient_mock_bank",
    });
  });

  it("computes prior seenScenariosByConcept so Strict Mock only grants Easy transfer on novel Exam Scenarios", async () => {
    const learnerId = await createLearner("novel_scenario_transfer");
    const clock = new VirtualClock(new Date("2026-12-10T10:00:00Z"));
    const deps = { db: appDb, clock, catalog, newSeed: makeSeedGenerator() };
    const started = await startMockExam(deps, { learnerId });

    const assigned = await withLearnerTx(appDb, learnerId, (tx) =>
      tx.select().from(mockExamItems).where(eq(mockExamItems.mockSessionId, started.sessionId)),
    );
    const sameTarget = assigned.find((r) => r.position === 1);
    const novelTarget = assigned.find((r) => {
      if (r.position === 1) return false;
      const k1 = sameTarget ? keyByItemId.get(sameTarget.itemId) : undefined;
      const k2 = keyByItemId.get(r.itemId);
      return k1 && k2 && k2.primaryConceptId !== k1.primaryConceptId;
    });
    if (!sameTarget || !novelTarget) throw new Error("Missing distinct-concept mock items");
    const sameKey = keyByItemId.get(sameTarget.itemId);
    const novelKey = keyByItemId.get(novelTarget.itemId);
    if (!sameKey || !novelKey) throw new Error("Missing mock keys");

    const allFixture = loadMockExamFixture120().publicItems;
    const priorSameItem = allFixture.find(
      (i) => i.itemId !== sameTarget.itemId && i.scenarioId === sameTarget.scenarioId,
    );
    const priorNovelItem = allFixture.find(
      (i) => i.itemId !== novelTarget.itemId && i.scenarioId !== novelTarget.scenarioId,
    );
    if (!priorSameItem || !priorNovelItem) throw new Error("Missing prior fixture items");

    const priorAt = new Date("2026-12-08T10:00:00Z");
    await withLearnerTx(appDb, learnerId, async (tx) => {
      for (const [conceptId, sourceItemId] of [
        [sameKey.primaryConceptId, priorSameItem.itemId],
        [novelKey.primaryConceptId, priorNovelItem.itemId],
      ] as const) {
        await tx
          .insert(learnerConceptState)
          .values({
            learnerId,
            conceptId,
            reps: 1,
            stability: 2,
            stabilityFast: 2,
            difficulty: 5,
            accuracyEma: 1,
            dueAt: clock.now(),
            lastReviewAt: priorAt,
          })
          .onConflictDoNothing();
        await tx.insert(conceptReviewLog).values({
          learnerId,
          conceptId,
          sourceItemId,
          sourcePool: "mock",
          role: "primary",
          rating: 3,
          isCorrect: true,
          fastOnly: false,
          elapsedDays: 0,
          stabilityBefore: 0,
          stabilityAfter: 2,
          stabilityFastBefore: 0,
          stabilityFastAfter: 2,
          dueAfter: clock.now(),
          reviewedAt: priorAt,
        });
      }
    });

    const letters = ["A", "B", "C", "D"] as const;
    for (const [row, key] of [
      [sameTarget, sameKey],
      [novelTarget, novelKey],
    ] as const) {
      await getMockExamItem(deps, {
        learnerId,
        sessionId: started.sessionId,
        position: row.position,
      });
      const order = row.optionOrder as readonly ("A" | "B" | "C" | "D")[];
      const displayChoice = letters[order.indexOf(key.correctOption)] ?? "A";
      await saveMockExamAnswer(deps, {
        learnerId,
        sessionId: started.sessionId,
        position: row.position,
        selectedDisplay: displayChoice,
        flagged: false,
      });
    }

    await submitMockExam(deps, { learnerId, sessionId: started.sessionId, mode: "submit" });
    const logs = await withLearnerTx(appDb, learnerId, (tx) =>
      tx.select().from(conceptReviewLog).where(eq(conceptReviewLog.attemptId, started.sessionId)),
    );
    const sameLog = logs.find((l) => l.sourceItemId === sameTarget.itemId && l.role === "primary");
    const novelLog = logs.find(
      (l) => l.sourceItemId === novelTarget.itemId && l.role === "primary",
    );
    expect(sameLog?.rating).toBe(3); // Same scenario -> Good, NOT Easy transfer
    expect(novelLog?.rating).toBe(4); // Novel scenario -> Easy transfer
  });
});
