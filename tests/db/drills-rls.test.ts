import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { loadFullCurriculum } from "@/curriculum/keys-loader";
import { createDbClient, type DbClient } from "@/db/client";
import { resolveOrCreateLearner, withLearnerTx } from "@/db/rls";
import { scenarioDrillAnswers, scenarioDrills, tutorSessions } from "@/db/schema";
import { syncCurriculumToDatabase } from "@/db/sync/curriculum-sync";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";

async function expectPermissionDenied(run: () => Promise<unknown>): Promise<void> {
  try {
    await run();
  } catch (error) {
    const messages: string[] = [];
    for (let e: unknown = error; e instanceof Error; e = e.cause) messages.push(e.message);
    expect(messages.join(" | ")).toMatch(/permission denied/);
    return;
  }
  throw new Error("expected the statement to be rejected with permission denied");
}

const NOW = new Date("2026-12-22T12:00:00.000Z");

describe("Scenario Drills tables enforce FORCE RLS and least-privilege grants on real PG18", () => {
  let pg: EphemeralPg18;
  let admin: DbClient;
  let app: DbClient;
  let alice: string;
  let bob: string;
  let aliceDrillId: string;
  let drillItemId: string;

  beforeAll(async () => {
    pg = await startEphemeralPg18({ database: "intercept_drills_rls" });
    admin = createDbClient(pg.adminUrl);
    app = createDbClient(pg.appUrl);
    const dataset = await loadFullCurriculum();
    await syncCurriculumToDatabase(admin.db, dataset);
    const sampleDrillItem = dataset.items.find(
      (i) => i.pool === "drill" && i.status === "verified",
    );
    if (!sampleDrillItem) {
      throw new Error("Expected at least one verified drill item");
    }
    drillItemId = sampleDrillItem.itemId;

    alice = (
      await resolveOrCreateLearner(app.db, {
        workosUserId: "user_drill_alice",
        emailVerifiedAt: NOW,
      })
    ).learnerId;
    bob = (
      await resolveOrCreateLearner(app.db, { workosUserId: "user_drill_bob", emailVerifiedAt: NOW })
    ).learnerId;

    await withLearnerTx(app.db, alice, async (tx) => {
      const [drill] = await tx
        .insert(scenarioDrills)
        .values({
          learnerId: alice,
          mode: "quick_5",
          targetCount: 5,
          itemCount: 1,
          filterScenario: sampleDrillItem.scenarioId,
          itemIds: [drillItemId],
          optionOrders: { [drillItemId]: ["A", "B", "C", "D"] },
          paceTimerSeconds: 1800,
          startedAt: NOW,
        })
        .returning({ drillId: scenarioDrills.drillId });
      aliceDrillId = drill?.drillId ?? "";

      await tx.insert(scenarioDrillAnswers).values({
        drillId: aliceDrillId,
        learnerId: alice,
        itemId: drillItemId,
        selectedDisplay: "A",
        selectedOption: "A",
        isCorrect: true,
        rating: 3,
        isNovelTransfer: false,
        fastOnly: false,
        memorySummary: { concepts: [], misconceptions: [] },
        answeredAt: NOW,
      });

      await tx.insert(tutorSessions).values({
        learnerId: alice,
        scopeType: "drill_debrief",
        drillId: aliceDrillId,
        drillItemId,
        frozenMemorySnapshot: "{}",
        lastActivityAt: NOW,
        createdAt: NOW,
      });
    });
  }, 120_000);

  afterAll(async () => {
    await admin?.close();
    await app?.close();
    await pg?.stop();
  });

  it("enables and forces RLS on scenario_drills and scenario_drill_answers", async () => {
    const res = await admin.pool.query<{
      relname: string;
      relrowsecurity: boolean;
      relforcerowsecurity: boolean;
    }>(
      `SELECT relname, relrowsecurity, relforcerowsecurity
       FROM pg_class
       WHERE relname IN ('scenario_drills', 'scenario_drill_answers')
       ORDER BY relname`,
    );
    expect(res.rows).toEqual([
      { relname: "scenario_drill_answers", relrowsecurity: true, relforcerowsecurity: true },
      { relname: "scenario_drills", relrowsecurity: true, relforcerowsecurity: true },
    ]);
  });

  it("isolates scenario_drills, scenario_drill_answers, and drill_debrief tutor sessions across Learners", async () => {
    const aliceVisible = await withLearnerTx(app.db, alice, async (tx) => ({
      drills: await tx.select().from(scenarioDrills),
      answers: await tx.select().from(scenarioDrillAnswers),
      tutor: await tx.select().from(tutorSessions),
    }));
    expect(aliceVisible.drills).toHaveLength(1);
    expect(aliceVisible.answers).toHaveLength(1);
    expect(aliceVisible.tutor.filter((s) => s.scopeType === "drill_debrief")).toHaveLength(1);

    const bobVisible = await withLearnerTx(app.db, bob, async (tx) => ({
      drills: await tx.select().from(scenarioDrills),
      answers: await tx.select().from(scenarioDrillAnswers),
      tutor: await tx.select().from(tutorSessions),
    }));
    expect(bobVisible.drills).toHaveLength(0);
    expect(bobVisible.answers).toHaveLength(0);
    expect(bobVisible.tutor).toHaveLength(0);

    // Without app.current_learner_id set, intercept_app sees 0 rows.
    const unset = await app.db.select().from(scenarioDrills);
    expect(unset).toHaveLength(0);

    // Bob cannot forge a row belonging to Alice.
    await expect(
      withLearnerTx(app.db, bob, (tx) =>
        tx.insert(scenarioDrills).values({
          learnerId: alice,
          mode: "quick_5",
          targetCount: 5,
          itemCount: 1,
          itemIds: [drillItemId],
          optionOrders: { [drillItemId]: ["A", "B", "C", "D"] },
        }),
      ),
    ).rejects.toThrow();
  });

  it("keeps scenario_drill_answers append-only and blocks DELETE on scenario_drills", async () => {
    await expectPermissionDenied(() =>
      withLearnerTx(app.db, alice, (tx) =>
        tx.execute(sql`DELETE FROM scenario_drills WHERE drill_id = ${aliceDrillId}`),
      ),
    );
    await expectPermissionDenied(() =>
      withLearnerTx(app.db, alice, (tx) =>
        tx.execute(
          sql`UPDATE scenario_drill_answers SET is_correct = false WHERE drill_id = ${aliceDrillId}`,
        ),
      ),
    );
    await expectPermissionDenied(() =>
      withLearnerTx(app.db, alice, (tx) =>
        tx.execute(sql`DELETE FROM scenario_drill_answers WHERE drill_id = ${aliceDrillId}`),
      ),
    );
  });
});
