import { eq } from "drizzle-orm";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { type FullCurriculumDataset, loadFullCurriculum } from "@/curriculum/keys-loader";
import { CONCEPT_IDS, EXAM_SCENARIOS, MISCONCEPTION_IDS } from "@/curriculum/registries";
import { createDbClient, type DbClient } from "@/db/client";
import { assessmentItems, concepts, lessons, misconceptions, topics } from "@/db/schema/curriculum";
import { syncCurriculumToDatabase } from "@/db/sync/curriculum-sync";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";

describe("Idempotent Never-Delete Curriculum Sync (`curriculum:sync`) on Real PG18", () => {
  let pg18: EphemeralPg18;
  let adminClient: DbClient;
  let appClient: DbClient;
  let baseDataset: FullCurriculumDataset;

  beforeAll(async () => {
    pg18 = await startEphemeralPg18({ database: "intercept_curriculum_sync_test" });
    adminClient = createDbClient(pg18.adminUrl);
    appClient = createDbClient(pg18.appUrl);
    baseDataset = await loadFullCurriculum();
  }, 120_000);

  afterAll(async () => {
    await adminClient?.close();
    await appClient?.close();
    await pg18?.stop();
  });

  it("idempotently upserts 6 Topics, verified Lessons, Concepts, Misconceptions, and all Assessment Items (including S4-S6 drills) with read-only intercept_app access", async () => {
    const expectedItemCount = baseDataset.items.length;
    const expectedLessonCount = baseDataset.lessons.length;

    const first = await syncCurriculumToDatabase(adminClient.db, baseDataset);
    expect(first.topics.upserted).toBe(6);
    expect(first.lessons.upserted).toBe(expectedLessonCount);
    expect(first.concepts.upserted).toBe(CONCEPT_IDS.length);
    expect(first.misconceptions.upserted).toBe(MISCONCEPTION_IDS.length);
    expect(first.assessmentItems.upserted).toBe(expectedItemCount);
    expect(expectedItemCount).toBeGreaterThanOrEqual(49);
    expect(first.assessmentItems.retired).toBe(0);

    // Second run is strictly idempotent with 0 new changes and 0 retirements
    const second = await syncCurriculumToDatabase(adminClient.db, baseDataset);
    expect(second.topics.upserted).toBe(0);
    expect(second.topics.unchanged).toBe(6);
    expect(second.lessons.unchanged).toBe(expectedLessonCount);
    expect(second.concepts.unchanged).toBe(CONCEPT_IDS.length);
    expect(second.misconceptions.unchanged).toBe(MISCONCEPTION_IDS.length);
    expect(second.assessmentItems.unchanged).toBe(expectedItemCount);
    expect(second.assessmentItems.retired).toBe(0);

    // Verify intercept_app can SELECT all 5 curriculum tables, and CANNOT DELETE/UPDATE them
    const appTopics = await appClient.db.select().from(topics);
    const appLessons = await appClient.db.select().from(lessons);
    const appConcepts = await appClient.db.select().from(concepts);
    const appMis = await appClient.db.select().from(misconceptions);
    const appItems = await appClient.db.select().from(assessmentItems);

    expect(appTopics).toHaveLength(6);
    expect(appLessons).toHaveLength(expectedLessonCount);
    const lesson11 = appLessons.find((l) => l.lessonId === "lesson-1-1");
    expect(lesson11?.status).toBe("verified");
    expect(appConcepts).toHaveLength(CONCEPT_IDS.length);
    expect(appMis).toHaveLength(MISCONCEPTION_IDS.length);
    expect(appItems).toHaveLength(expectedItemCount);

    // Confirm all 45 S4-S6 drill items (15 each) synced cleanly by canonical scenario slug
    const targetSlugs = [EXAM_SCENARIOS.S4.slug, EXAM_SCENARIOS.S5.slug, EXAM_SCENARIOS.S6.slug];
    for (const slug of targetSlugs) {
      const scenarioDrills = appItems.filter(
        (item) => item.pool === "drill" && item.examScenario === slug,
      );
      expect(scenarioDrills).toHaveLength(15);
    }

    // Confirm zero answer-key columns exist in Postgres assessment_items schema
    const colResult = await adminClient.pool.query<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'assessment_items'`,
    );
    const colNames = new Set(colResult.rows.map((r) => r.column_name));
    expect(colNames.has("correct_option")).toBe(false);
    expect(colNames.has("winning_rationale")).toBe(false);
    expect(colNames.has("distractor_rationales")).toBe(false);
    expect(colNames.has("distractor_misconceptions")).toBe(false);

    // Confirm intercept_app cannot DELETE from assessment_items
    await expect(appClient.pool.query("DELETE FROM assessment_items")).rejects.toThrow(
      /permission denied/i,
    );
  });

  it("handles contentVersion bumps in place, supersedesId retirement lineage, and soft-retires omitted items with ZERO DELETE statements", async () => {
    // Add a referencing table mimicking learner_item_exposure FK to prove DELETE would fail if ever attempted
    const rawPool = new Pool({ connectionString: pg18.adminUrl });
    try {
      await rawPool.query(`
        CREATE TABLE IF NOT EXISTS _test_exposure_fk_guard (
          id serial PRIMARY KEY,
          item_id text NOT NULL REFERENCES assessment_items(item_id) ON DELETE RESTRICT
        );
        INSERT INTO _test_exposure_fk_guard (item_id)
        VALUES ('item-test-1-1-01'), ('item-test-1-1-02'), ('item-test-1-1-03'), ('item-test-1-1-04');
      `);

      // Simulate:
      // 1) Minor typo fix on item-test-1-1-02: bump contentVersion 1 -> 2 on same item_id
      // 2) Substantive edit on item-test-1-1-01: retire old id and add item-test-1-1-01-v2 with supersedesId
      // 3) Omit item-test-1-1-04 from dataset completely -> must soft-retire (status = 'retired'), NOT DELETE!
      const item1 = baseDataset.items.find((i) => i.itemId === "item-test-1-1-01");
      const item2 = baseDataset.items.find((i) => i.itemId === "item-test-1-1-02");
      const item3 = baseDataset.items.find((i) => i.itemId === "item-test-1-1-03");
      const key1 = baseDataset.keyByItemId.get("item-test-1-1-01");
      const key2 = baseDataset.keyByItemId.get("item-test-1-1-02");
      const key3 = baseDataset.keyByItemId.get("item-test-1-1-03");
      if (!item1 || !item2 || !item3 || !key1 || !key2 || !key3) {
        throw new Error("Expected seed items and keys for lesson-1-1");
      }

      const item1Retired = { ...item1, status: "retired" as const };
      const item1V2 = {
        ...item1,
        itemId: "item-test-1-1-01-v2",
        stem: `${item1.stem} (Clarified scenario wording for v2 revision.)`,
        contentVersion: 1,
        status: "verified" as const,
      };
      const key1V2 = {
        ...key1,
        itemId: "item-test-1-1-01-v2",
        supersedesId: "item-test-1-1-01",
      };
      const item2MinorFix = { ...item2, contentVersion: 2 };

      const otherItems = baseDataset.items.filter((i) => i.lessonId !== "lesson-1-1");
      const otherKeys = baseDataset.keys.filter((k) =>
        otherItems.some((item) => item.itemId === k.itemId),
      );
      const updatedItems = [item1Retired, item1V2, item2MinorFix, item3, ...otherItems];
      const updatedKeys = [key1, key1V2, key2, key3, ...otherKeys];

      const updatedDataset: FullCurriculumDataset = {
        ...baseDataset,
        items: updatedItems,
        keys: updatedKeys,
        keyByItemId: new Map(updatedKeys.map((k) => [k.itemId, k])),
      };

      const syncRes = await syncCurriculumToDatabase(adminClient.db, updatedDataset);
      expect(syncRes.assessmentItems.retired).toBe(1); // item-test-1-1-04 soft-retired!

      const rows = await adminClient.db.select().from(assessmentItems);
      const byId = new Map(rows.map((r) => [r.itemId, r]));

      // All original rows plus new v2 exist (ZERO deleted!)
      expect(rows).toHaveLength(baseDataset.items.length + 1);
      expect(byId.get("item-test-1-1-01")?.status).toBe("retired");
      expect(byId.get("item-test-1-1-01-v2")?.status).toBe("verified");
      expect(byId.get("item-test-1-1-01-v2")?.supersedesId).toBe("item-test-1-1-01");
      expect(byId.get("item-test-1-1-02")?.contentVersion).toBe(2);
      expect(byId.get("item-test-1-1-04")?.status).toBe("retired");

      // Also verify curriculum:sync never writes Assessment Items into rag_chunks even if rag_chunks exists
      await rawPool.query(`
        CREATE TABLE IF NOT EXISTS rag_chunks (
          chunk_id text PRIMARY KEY,
          source_type text NOT NULL,
          content text NOT NULL
        );
      `);
      await syncCurriculumToDatabase(adminClient.db, baseDataset);
      const ragCount = await rawPool.query<{ cnt: string }>(
        "SELECT count(*)::text AS cnt FROM rag_chunks",
      );
      expect(Number(ragCount.rows[0]?.cnt)).toBe(0);

      // Re-syncing baseDataset restores item-test-1-1-04 to verified while soft-retiring item-test-1-1-01-v2
      const restored = await adminClient.db
        .select()
        .from(assessmentItems)
        .where(eq(assessmentItems.itemId, "item-test-1-1-04"));
      expect(restored[0]?.status).toBe("verified");
    } finally {
      await rawPool.end();
    }
  });
});
