import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { authoredLetterAt, displayLetterOf } from "@/core/assessment/option-order";
import { VirtualClock } from "@/core/ports/clock";
import { loadFullCurriculum } from "@/curriculum/keys-loader";
import type { AssessmentItemKey, AssessmentItemPublic } from "@/curriculum/schema";
import { createDbClient, type DbClient } from "@/db/client";
import { resolveOrCreateLearner, withLearnerTx } from "@/db/rls";
import {
  conceptReviewLog,
  learnerConceptState,
  learnerItemExposure,
  learnerMisconceptionEvents,
  learnerMisconceptions,
} from "@/db/schema";
import { syncCurriculumToDatabase } from "@/db/sync/curriculum-sync";
import { type AssessmentCatalog, createAssessmentCatalog } from "@/lib/assessment/catalog";
import {
  DrillError,
  getDrillLauncherMeta,
  getScenarioDrill,
  isDrillItemSubmitted,
  startScenarioDrill,
  submitDrillItemAnswer,
} from "@/lib/drills/drill-service";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";

const T0 = new Date("2026-12-22T10:00:00.000Z");

describe("Scenario Drill service on real PG18", () => {
  let pg: EphemeralPg18;
  let admin: DbClient;
  let app: DbClient;
  let clock: VirtualClock;
  let catalog: AssessmentCatalog;
  let alice: string;
  let bob: string;
  let syntheticItems: AssessmentItemPublic[];
  let syntheticKeys: AssessmentItemKey[];

  beforeAll(async () => {
    pg = await startEphemeralPg18({ database: "intercept_drill_service" });
    admin = createDbClient(pg.adminUrl);
    app = createDbClient(pg.appUrl);

    const base = await loadFullCurriculum();
    const seedKey = base.keyByItemId.get("item-drill-seed-01");
    if (!seedKey) throw new Error("Expected seed key item-drill-seed-01");

    // Synthetic multi-pool catalog targeting the same Concept across S1, S4, and a mock/test item.
    const mkPub = (
      itemId: string,
      pool: "test" | "drill" | "mock",
      scenarioId: "S1" | "S4" | "S6",
    ): AssessmentItemPublic => ({
      itemId,
      pool,
      ...(pool === "test" ? { lessonId: "lesson-1-1" } : {}),
      ...(pool === "mock" ? { mockBlock: "typeB-half1" } : {}),
      scenarioId,
      scenarioBrief: `Synthetic ${pool} scenario brief for ${itemId} covering stop_reason control.`,
      stem: `Synthetic stem for ${itemId}: which signal controls whether the tool loop terminates cleanly?`,
      options: {
        A: "Check response.stop_reason strictly before dispatching tool calls.",
        B: "Parse assistant prose for apology words before continuing.",
        C: "Default truncated tool JSON fields to empty strings automatically.",
        D: "Ask the model in uppercase to stay well under max_tokens.",
      },
      status: "verified",
      contentVersion: 1,
      blueprintVersion: "1.2",
    });

    const mkKey = (itemId: string): AssessmentItemKey => ({
      ...seedKey,
      itemId,
      correctOption: "A",
      secondaryConceptIds: [],
    });

    syntheticItems = [
      mkPub("item-test-synth-01", "test", "S4"),
      mkPub("item-mock-synth-01", "mock", "S4"),
      mkPub("item-drill-synth-s1-a", "drill", "S1"),
      mkPub("item-drill-synth-s1-b", "drill", "S1"),
      mkPub("item-drill-synth-s4-a", "drill", "S4"),
      mkPub("item-drill-synth-s4-b", "drill", "S4"),
      mkPub("item-drill-synth-s6-a", "drill", "S6"),
    ];
    syntheticKeys = syntheticItems.map((i) => mkKey(i.itemId));

    const mergedItems = [...base.items, ...syntheticItems];
    const mergedKeys = [...base.keys, ...syntheticKeys];
    await syncCurriculumToDatabase(admin.db, {
      ...base,
      items: mergedItems,
      keys: mergedKeys,
      keyByItemId: new Map(mergedKeys.map((k) => [k.itemId, k])),
    });

    catalog = createAssessmentCatalog({
      publicItems: syntheticItems,
      keys: syntheticKeys,
      misconceptions: [
        {
          code: "MIS-LOOP-01",
          conceptId: "d1.loop.termination_antipatterns",
          title: "Loop termination antipattern",
          remediationHint: "Drive loop control directly from stop_reason.",
          allowSingleItemFallback: false,
        },
        {
          code: "MIS-ERR-01",
          conceptId: "d5.errors.graceful_degradation_vs_suppression",
          title: "Silent error suppression",
          remediationHint: "Never silently substitute default values for failures.",
          allowSingleItemFallback: false,
        },
      ],
    });
  }, 120_000);

  afterAll(async () => {
    await admin?.close();
    await app?.close();
    await pg?.stop();
  });

  beforeEach(async () => {
    clock = new VirtualClock(T0);
    const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    alice = (
      await resolveOrCreateLearner(app.db, {
        workosUserId: `user_drill_svc_a_${suffix}`,
        emailVerifiedAt: T0,
      })
    ).learnerId;
    bob = (
      await resolveOrCreateLearner(app.db, {
        workosUserId: `user_drill_svc_b_${suffix}`,
        emailVerifiedAt: T0,
      })
    ).learnerId;
  });

  function deps() {
    return { db: app.db, clock, catalog, newSeed: () => "fixed-seed" };
  }

  function displayChoice(
    drillId: string,
    itemId: string,
    options: Readonly<Record<"A" | "B" | "C" | "D", string>>,
    targetSubstring: string,
  ): "A" | "B" | "C" | "D" {
    const match = (["A", "B", "C", "D"] as const).find((letter) =>
      options[letter].includes(targetSubstring),
    );
    if (!match) {
      throw new Error(`Could not find option "${targetSubstring}" for ${drillId}/${itemId}`);
    }
    return match;
  }

  it("isolates Scenario Drills strictly to pool='drill', strips pre-submit keys, and persists optional 30-min pace timer", async () => {
    const meta = await getDrillLauncherMeta(deps(), { learnerId: alice });
    expect(meta.available.total).toBe(5); // excludes test & mock items!
    expect(meta.available.byScenario.S4).toBe(2);

    const drill = await startScenarioDrill(deps(), {
      learnerId: alice,
      mode: "full_15",
      filterScenario: "S4",
      paceTimerEnabled: true,
    });

    expect(drill.paceTimerSeconds).toBe(1800);
    expect(drill.itemCount).toBe(2);
    expect(drill.targetCount).toBe(15);
    expect(drill.items.map((i) => i.itemId).sort()).toEqual([
      "item-drill-synth-s4-a",
      "item-drill-synth-s4-b",
    ]);

    const raw = JSON.stringify(drill);
    expect(raw).not.toMatch(/correctOption|winningRationale|distractorRationales|MIS-/);

    const exposures = await withLearnerTx(app.db, alice, (tx) =>
      tx.select().from(learnerItemExposure).where(eq(learnerItemExposure.attemptId, drill.drillId)),
    );
    expect(exposures.every((e) => e.pool === "drill")).toBe(true);
    const firstExposureItem = drill.items[0];
    if (!firstExposureItem) throw new Error("Expected first drill item");
    expect(await isDrillItemSubmitted(app.db, alice, drill.drillId, firstExposureItem.itemId)).toBe(
      false,
    );

    // Cross-learner read returns null.
    expect(await getScenarioDrill(deps(), { learnerId: bob, drillId: drill.drillId })).toBeNull();
  });

  it("awards Easy novel-transfer credit ONLY on a fresh unflagged correct answer in a novel Exam Scenario", async () => {
    // 1. Answer first S1 item correctly (unflagged) -> Good (reps 0 -> 1, transferCount 0).
    const s1Drill = await startScenarioDrill(deps(), {
      learnerId: alice,
      mode: "quick_5",
      filterScenario: "S1",
      paceTimerEnabled: false,
    });
    const firstS1 = s1Drill.items[0];
    const secondS1 = s1Drill.items[1];
    if (!firstS1 || !secondS1) throw new Error("Expected two S1 drill items");

    const res1 = await submitDrillItemAnswer(deps(), {
      learnerId: alice,
      drillId: s1Drill.drillId,
      itemId: firstS1.itemId,
      selected: displayChoice(
        s1Drill.drillId,
        firstS1.itemId,
        firstS1.options,
        "response.stop_reason",
      ),
      flagged: false,
    });
    expect(res1.item.debrief?.rating).toBe(3); // Good
    expect(res1.item.debrief?.isNovelTransfer).toBe(false);
    expect(await isDrillItemSubmitted(app.db, alice, s1Drill.drillId, firstS1.itemId)).toBe(true);
    expect(await isDrillItemSubmitted(app.db, alice, s1Drill.drillId, secondS1.itemId)).toBe(false);

    // 2. Answer second S1 item (SAME scenario!) -> Good (NOT Easy!), transferCount stays 0.
    clock.advanceMs(60_000);
    const res2 = await submitDrillItemAnswer(deps(), {
      learnerId: alice,
      drillId: s1Drill.drillId,
      itemId: secondS1.itemId,
      selected: displayChoice(
        s1Drill.drillId,
        secondS1.itemId,
        secondS1.options,
        "response.stop_reason",
      ),
      flagged: false,
    });
    expect(res2.item.debrief?.rating).toBe(3); // Good — same scenario S1
    expect(res2.item.debrief?.isNovelTransfer).toBe(false);
    expect(res2.drill.status).toBe("completed");
    expect(res2.drill.correctCount).toBe(2);

    // 3. Double-submit is rejected.
    await expect(
      submitDrillItemAnswer(deps(), {
        learnerId: alice,
        drillId: s1Drill.drillId,
        itemId: firstS1.itemId,
        selected: "A",
        flagged: false,
      }),
    ).rejects.toThrow(DrillError);

    // 4. Answer fresh S4 item (NOVEL scenario!) unflagged -> Easy (rating 4, transferCount 1).
    const s4Drill = await startScenarioDrill(deps(), {
      learnerId: alice,
      mode: "quick_5",
      filterScenario: "S4",
      paceTimerEnabled: false,
    });
    const firstS4 = s4Drill.items[0];
    const secondS4 = s4Drill.items[1];
    if (!firstS4 || !secondS4) throw new Error("Expected two S4 drill items");

    clock.advanceMs(60_000);
    const res3 = await submitDrillItemAnswer(deps(), {
      learnerId: alice,
      drillId: s4Drill.drillId,
      itemId: firstS4.itemId,
      selected: displayChoice(
        s4Drill.drillId,
        firstS4.itemId,
        firstS4.options,
        "response.stop_reason",
      ),
      flagged: false,
    });
    expect(res3.item.debrief?.rating).toBe(4); // Easy!
    expect(res3.item.debrief?.isNovelTransfer).toBe(true);

    // 5. Answer flagged S6 item -> Hard (rating 2, not novel transfer).
    const s6Drill = await startScenarioDrill(deps(), {
      learnerId: alice,
      mode: "quick_5",
      filterScenario: "S6",
      paceTimerEnabled: false,
    });
    const firstS6 = s6Drill.items[0];
    if (!firstS6) throw new Error("Expected S6 drill item");
    clock.advanceMs(60_000);
    const res4 = await submitDrillItemAnswer(deps(), {
      learnerId: alice,
      drillId: s6Drill.drillId,
      itemId: firstS6.itemId,
      selected: displayChoice(
        s6Drill.drillId,
        firstS6.itemId,
        firstS6.options,
        "response.stop_reason",
      ),
      flagged: true,
    });
    expect(res4.item.debrief?.rating).toBe(2); // Hard
    expect(res4.item.debrief?.isNovelTransfer).toBe(false);

    // 6. Answer second S4 item WRONG (trap option mapped to MIS-LOOP-01) -> Again + Misconception!
    clock.advanceMs(60_000);
    const res5 = await submitDrillItemAnswer(deps(), {
      learnerId: alice,
      drillId: s4Drill.drillId,
      itemId: secondS4.itemId,
      selected: displayChoice(s4Drill.drillId, secondS4.itemId, secondS4.options, "uppercase"),
      flagged: false,
    });
    expect(res5.item.debrief?.isCorrect).toBe(false);
    expect(res5.item.debrief?.rating).toBe(1); // Again
    expect(res5.item.debrief?.misconception?.code).toBe("MIS-LOOP-01");
    expect(res5.item.debrief?.optionRationales.A.length).toBeGreaterThan(15);

    const [conceptState] = await withLearnerTx(app.db, alice, (tx) =>
      tx
        .select()
        .from(learnerConceptState)
        .where(eq(learnerConceptState.conceptId, "d1.loop.stop_reason_control")),
    );
    expect(conceptState?.transferCount).toBe(1);
    expect(conceptState?.reps).toBe(5);

    const logs = await withLearnerTx(app.db, alice, (tx) =>
      tx.select().from(conceptReviewLog).where(eq(conceptReviewLog.sourcePool, "drill")),
    );
    expect(logs).toHaveLength(5);

    const misc = await withLearnerTx(app.db, alice, (tx) =>
      tx.select().from(learnerMisconceptions),
    );
    expect(misc.find((m) => m.code === "MIS-LOOP-01")?.status).toBe("active");
    const miscEvents = await withLearnerTx(app.db, alice, (tx) =>
      tx.select().from(learnerMisconceptionEvents),
    );
    expect(miscEvents.some((e) => e.code === "MIS-LOOP-01" && e.eventType === "observed")).toBe(
      true,
    );

    // Keep unused imports guard clean by checking round-trip letter helper implicitly.
    expect(displayLetterOf(["A", "B", "C", "D"], authoredLetterAt(["A", "B", "C", "D"], "A"))).toBe(
      "A",
    );
  });
});
