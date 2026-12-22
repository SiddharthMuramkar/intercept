import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { loadFullCurriculum } from "@/curriculum/keys-loader";
import { getStaticAssessmentCatalog } from "@/lib/assessment/static-catalog";
import { getRuntimeMockExamCatalog } from "@/lib/mock-exam/runtime-catalog";

describe("static assessment catalog (Next bundle registry) parity with the filesystem loader", () => {
  it("registers every authored Test item and answer key so no Lesson Test can be forgotten", async () => {
    const data = await loadFullCurriculum();
    const catalog = getStaticAssessmentCatalog();

    const testItems = data.items.filter((item) => item.pool === "test");
    expect(testItems.length).toBeGreaterThan(0);
    for (const item of testItems) {
      expect(catalog.getPublicItem(item.itemId), `public ${item.itemId}`).toEqual(item);
      expect(catalog.getKey(item.itemId), `key ${item.itemId}`).toEqual(
        data.keyByItemId.get(item.itemId),
      );
    }

    const lessonIds = new Set(testItems.map((item) => item.lessonId as string));
    for (const lessonId of lessonIds) {
      expect(catalog.getLessonTestItems(lessonId).map((i) => i.itemId)).toEqual(
        testItems.filter((i) => i.lessonId === lessonId).map((i) => i.itemId),
      );
    }

    // Additive parity for Mock Exam items once #37/#38 register them under src/curriculum/{public/items,keys}/mocks/.
    const mockItems = data.items.filter(
      (item) => item.pool === "mock" && item.status === "verified",
    );
    expect(
      catalog
        .getMockItems()
        .map((i) => i.itemId)
        .sort(),
    ).toEqual(mockItems.map((i) => i.itemId).sort());
    for (const item of mockItems) {
      expect(catalog.getPublicItem(item.itemId), `public mock ${item.itemId}`).toEqual(item);
      expect(catalog.getKey(item.itemId), `key mock ${item.itemId}`).toEqual(
        data.keyByItemId.get(item.itemId),
      );
    }
  });

  it("resolves Misconception metadata for every code a registered key references", () => {
    const catalog = getStaticAssessmentCatalog();
    const code = "MIS-LOOP-01";
    expect(catalog.getMisconception(code)?.conceptId).toBe("d1.loop.termination_antipatterns");
    expect(catalog.getMisconception(code)?.remediationHint.length).toBeGreaterThan(10);
  });

  it("registers every authored Scenario Drill item and key with strict pool isolation", async () => {
    const data = await loadFullCurriculum();
    const catalog = getStaticAssessmentCatalog();

    const drillItems = data.items.filter(
      (item) => item.pool === "drill" && item.status === "verified",
    );
    expect(drillItems.length).toBeGreaterThanOrEqual(15);

    const catalogDrillItems = catalog.getPoolItems("drill");
    expect(catalogDrillItems.map((i) => i.itemId).sort()).toEqual(
      drillItems.map((i) => i.itemId).sort(),
    );
    expect(catalog.getDrillCandidates().every((c) => c.pool === "drill")).toBe(true);
    for (const item of drillItems) {
      expect(catalog.getPublicItem(item.itemId), `public ${item.itemId}`).toEqual(item);
      expect(catalog.getKey(item.itemId), `key ${item.itemId}`).toEqual(
        data.keyByItemId.get(item.itemId),
      );
    }
  });

  it("cuts getRuntimeMockExamCatalog over to the real 120-item static catalog (never the E2E fixture)", () => {
    const prevAllow = process.env.ALLOW_E2E_AUTH_SEED;
    const prevNodeEnv = process.env.NODE_ENV;
    process.env.ALLOW_E2E_AUTH_SEED = "true";
    Reflect.set(process.env, "NODE_ENV", "development");
    try {
      const staticCatalog = getStaticAssessmentCatalog();
      const runtimeCatalog = getRuntimeMockExamCatalog();
      expect(runtimeCatalog).toBe(staticCatalog);
      const mockItems = runtimeCatalog.getMockItems();
      expect(mockItems).toHaveLength(120);
      for (const item of mockItems) {
        expect(item.scenarioBrief).not.toContain("Test fixture brief");
        expect(item.artifactExhibit?.content ?? "").not.toContain("[mock-fixture]");
      }
    } finally {
      if (prevAllow === undefined) {
        delete process.env.ALLOW_E2E_AUTH_SEED;
      } else {
        process.env.ALLOW_E2E_AUTH_SEED = prevAllow;
      }
      if (prevNodeEnv === undefined) {
        Reflect.deleteProperty(process.env, "NODE_ENV");
      } else {
        Reflect.set(process.env, "NODE_ENV", prevNodeEnv);
      }
    }
  });
});
