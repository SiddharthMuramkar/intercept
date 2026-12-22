import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { assembleMockExam, type MockPoolItemDescriptor } from "@/core/mock-exam/assembly";
import { type ExamDomainId, STRICT_MOCK_DOMAIN_VECTOR } from "@/curriculum/registries";
import {
  type AssessmentItemKey,
  AssessmentItemKeySchema,
  type AssessmentItemPublic,
  AssessmentItemPublicSchema,
} from "@/curriculum/schema";
import { simulateComplementaryMockPairings } from "@/curriculum/verifier";

interface MockFixtureFile {
  publicItems: AssessmentItemPublic[];
  keys: AssessmentItemKey[];
}

function loadMockFixture(): MockFixtureFile {
  const raw = fs.readFileSync(
    path.resolve(process.cwd(), "tests/fixtures/mock-exam-120.json"),
    "utf8",
  );
  return JSON.parse(raw) as MockFixtureFile;
}

function toPoolDescriptors(
  fixture: MockFixtureFile,
  overrides?: {
    exposed?: ReadonlyMap<string, { lastExposedAt: Date; everMissed: boolean }>;
    previousOrders?: ReadonlyMap<
      string,
      readonly [
        "A" | "B" | "C" | "D",
        "A" | "B" | "C" | "D",
        "A" | "B" | "C" | "D",
        "A" | "B" | "C" | "D",
      ]
    >;
  },
): MockPoolItemDescriptor[] {
  const keyById = new Map(fixture.keys.map((k) => [k.itemId, k]));
  return fixture.publicItems.map((pub) => {
    const key = keyById.get(pub.itemId);
    if (!key || !pub.mockBlock) {
      throw new Error(`Invalid fixture item ${pub.itemId}`);
    }
    const exp = overrides?.exposed?.get(pub.itemId);
    return {
      itemId: pub.itemId,
      pool: pub.pool,
      scenarioId: pub.scenarioId,
      mockBlock: pub.mockBlock,
      examDomain: key.examDomain,
      lastExposedAt: exp?.lastExposedAt ?? null,
      everMissed: exp?.everMissed ?? false,
      previousOptionOrder: overrides?.previousOrders?.get(pub.itemId),
    };
  });
}

function domainCounts(items: readonly { examDomain: ExamDomainId }[]) {
  const counts: Record<ExamDomainId, number> = { D1: 0, D2: 0, D3: 0, D4: 0, D5: 0 };
  for (const item of items) {
    counts[item.examDomain] += 1;
  }
  return counts;
}

function deterministicRng(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("mock-exam stratified assembly (ADR-0008)", () => {
  it("keeps the 120-item fixture strictly under tests/fixtures/ and validates all 108 complementary pairings", () => {
    for (const relDir of ["src/curriculum/public/items/mocks", "src/curriculum/keys/mocks"]) {
      const absDir = path.resolve(process.cwd(), relDir);
      if (!fs.existsSync(absDir)) continue;
      for (const entry of fs.readdirSync(absDir)) {
        const content = fs.readFileSync(path.join(absDir, entry), "utf8");
        expect(content, `${relDir}/${entry} must not contain fixture text`).not.toContain(
          "fixture-secret-rationale",
        );
      }
    }

    const fixture = loadMockFixture();
    expect(fixture.publicItems).toHaveLength(120);
    expect(fixture.keys).toHaveLength(120);

    for (const pub of fixture.publicItems) {
      expect(() => AssessmentItemPublicSchema.parse(pub)).not.toThrow();
    }
    for (const key of fixture.keys) {
      expect(() => AssessmentItemKeySchema.parse(key)).not.toThrow();
    }

    const keyById = new Map(fixture.keys.map((k) => [k.itemId, k]));
    const sim = simulateComplementaryMockPairings(
      fixture.publicItems.map((p) => {
        const key = keyById.get(p.itemId);
        if (!p.mockBlock || !key) {
          throw new Error(`Incomplete fixture item ${p.itemId}`);
        }
        return {
          itemId: p.itemId,
          scenarioId: p.scenarioId,
          mockBlock: p.mockBlock,
          examDomain: key.examDomain,
        };
      }),
    );
    expect(sim.ok).toBe(true);
    expect(sim.validPairingCount).toBe(108);
  });

  it("assembles Sitting #1 in exact 20+20+10+10 / 16-11-12-12-9 proportions and Sitting #2 as the exact zero-overlap fresh complement covering all 6 Exam Scenarios", () => {
    const fixture = loadMockFixture();
    const pool = toPoolDescriptors(fixture);

    const s1 = assembleMockExam({
      pool,
      allowRepeatPractice: false,
      rng: deterministicRng(101),
      seedBase: "sitting-1",
    });
    expect(s1.kind).toBe("assembled");
    if (s1.kind !== "assembled") return;

    expect(s1.mode).toBe("strict");
    expect(s1.items).toHaveLength(60);
    expect(s1.reusedItemCount).toBe(0);
    expect(s1.sampledScenarios).toHaveLength(4);
    expect(new Set(s1.sampledScenarios).size).toBe(4);
    expect(domainCounts(s1.items)).toEqual(STRICT_MOCK_DOMAIN_VECTOR);

    // Check 20+20+10+10 scenario distribution
    const s1ScenarioCounts = new Map<string, number>();
    for (const item of s1.items) {
      s1ScenarioCounts.set(item.scenarioId, (s1ScenarioCounts.get(item.scenarioId) ?? 0) + 1);
    }
    expect([...s1ScenarioCounts.values()].sort((a, b) => b - a)).toEqual([20, 20, 10, 10]);

    // Check positions 1..60 unique & contiguous
    expect(s1.items.map((i) => i.position)).toEqual(
      Array.from({ length: 60 }, (_, idx) => idx + 1),
    );

    // Sitting #2: mark all 60 items from Sitting #1 as exposed
    const exposedAfterS1 = new Map(
      s1.items.map((item) => [
        item.itemId,
        { lastExposedAt: new Date("2026-12-01T10:00:00Z"), everMissed: false },
      ]),
    );
    const s2 = assembleMockExam({
      pool: toPoolDescriptors(fixture, { exposed: exposedAfterS1 }),
      allowRepeatPractice: false,
      rng: deterministicRng(202),
      seedBase: "sitting-2",
    });
    expect(s2.kind).toBe("assembled");
    if (s2.kind !== "assembled") return;

    expect(s2.mode).toBe("strict");
    expect(s2.items).toHaveLength(60);
    expect(s2.reusedItemCount).toBe(0);
    expect(domainCounts(s2.items)).toEqual(STRICT_MOCK_DOMAIN_VECTOR);

    const s2ScenarioCounts = new Map<string, number>();
    for (const item of s2.items) {
      s2ScenarioCounts.set(item.scenarioId, (s2ScenarioCounts.get(item.scenarioId) ?? 0) + 1);
    }
    expect([...s2ScenarioCounts.values()].sort((a, b) => b - a)).toEqual([20, 20, 10, 10]);

    // Zero overlap and full 120-item / 6-scenario coverage
    const s1Ids = new Set(s1.items.map((i) => i.itemId));
    const s2Ids = new Set(s2.items.map((i) => i.itemId));
    const overlap = [...s2Ids].filter((id) => s1Ids.has(id));
    expect(overlap).toHaveLength(0);
    expect(new Set([...s1Ids, ...s2Ids]).size).toBe(120);
    expect(new Set([...s1.sampledScenarios, ...s2.sampledScenarios]).size).toBe(6);
  });

  it("excludes non-mock pool items (test and drill) strictly from Mock Exam assembly", () => {
    const fixture = loadMockFixture();
    const contaminated: MockPoolItemDescriptor[] = [
      ...toPoolDescriptors(fixture),
      {
        itemId: "item-test-1-1-01",
        pool: "test",
        scenarioId: "S1",
        mockBlock: "typeB-half1",
        examDomain: "D1",
        lastExposedAt: null,
        everMissed: false,
      },
      {
        itemId: "item-drill-s1-01",
        pool: "drill",
        scenarioId: "S1",
        mockBlock: "typeB-half1",
        examDomain: "D1",
        lastExposedAt: null,
        everMissed: false,
      },
    ];

    const result = assembleMockExam({
      pool: contaminated,
      allowRepeatPractice: false,
      rng: deterministicRng(77),
      seedBase: "pool-check",
    });
    expect(result.kind).toBe("assembled");
    if (result.kind !== "assembled") return;
    expect(result.items.every((i) => i.itemId.startsWith("item-mock-"))).toBe(true);
    expect(result.totalMockPoolCount).toBe(120);
  });

  it("forces explicit Repeat Practice confirmation when even one item exposure prevents a 100%-unseen strict draw", () => {
    const fixture = loadMockFixture();
    // Expose 1 item in every block of every scenario? Even exposing 1 item in S1 half1 + 1 in S2 half1 + 1 in S3 half1 + 1 in S4 half1 + 1 in S5 half1 + 1 in S6 half1 breaks all strict draws.
    const exposed = new Map<string, { lastExposedAt: Date; everMissed: boolean }>();
    for (const s of ["s1", "s2", "s3", "s4", "s5", "s6"]) {
      exposed.set(`item-mock-${s}-h1-01`, {
        lastExposedAt: new Date("2026-12-01T10:00:00Z"),
        everMissed: false,
      });
    }

    const blocked = assembleMockExam({
      pool: toPoolDescriptors(fixture, { exposed }),
      allowRepeatPractice: false,
      rng: deterministicRng(1),
      seedBase: "blocked",
    });
    expect(blocked.kind).toBe("requires_repeat_confirmation");
    if (blocked.kind !== "requires_repeat_confirmation") return;
    expect(blocked.unseenCount).toBe(114);
    expect(blocked.totalMockPoolCount).toBe(120);
  });

  it("in Repeat Practice Mock mode prioritizes unseen, then missed, then least-recently-seen items, and reshuffles option orders", () => {
    const fixture = loadMockFixture();
    const s1 = assembleMockExam({
      pool: toPoolDescriptors(fixture),
      allowRepeatPractice: false,
      rng: deterministicRng(11),
      seedBase: "rp-s1",
    });
    expect(s1.kind).toBe("assembled");
    if (s1.kind !== "assembled") return;

    const oldDate = new Date("2026-10-01T10:00:00Z");
    const recentDate = new Date("2026-12-20T10:00:00Z");
    const exposed = new Map<string, { lastExposedAt: Date; everMissed: boolean }>();
    const previousOrders = new Map<
      string,
      readonly [
        "A" | "B" | "C" | "D",
        "A" | "B" | "C" | "D",
        "A" | "B" | "C" | "D",
        "A" | "B" | "C" | "D",
      ]
    >();

    // Mark all 120 items exposed: most are recently seen & correct; pick 1 specific item per scenario block to be old+missed.
    const priorityIds = new Set<string>();
    for (const item of fixture.publicItems) {
      exposed.set(item.itemId, { lastExposedAt: recentDate, everMissed: false });
    }
    for (const item of s1.items) {
      previousOrders.set(item.itemId, item.optionOrder);
    }

    // Mark a blueprint-valid 16/11/12/12/9 block set (S1=TypeB full, S2=TypeA full, S3=TypeA half1, S5=TypeA half2)
    // as old + missed so Repeat Practice strictly prefers it over recent correct items.
    const oldMissedScenarioBlocks = new Set([
      "S1::typeB-half1",
      "S1::typeB-half2",
      "S2::typeA-half1",
      "S2::typeA-half2",
      "S3::typeA-half1",
      "S5::typeA-half2",
    ]);
    for (const item of fixture.publicItems) {
      if (oldMissedScenarioBlocks.has(`${item.scenarioId}::${item.mockBlock}`)) {
        exposed.set(item.itemId, { lastExposedAt: oldDate, everMissed: true });
        priorityIds.add(item.itemId);
      }
    }

    const repeat = assembleMockExam({
      pool: toPoolDescriptors(fixture, { exposed, previousOrders }),
      allowRepeatPractice: true,
      rng: deterministicRng(33),
      seedBase: "rp-s3",
    });
    expect(repeat.kind).toBe("assembled");
    if (repeat.kind !== "assembled") return;

    expect(repeat.mode).toBe("repeat_practice");
    expect(repeat.items).toHaveLength(60);
    expect(domainCounts(repeat.items)).toEqual(STRICT_MOCK_DOMAIN_VECTOR);
    expect(repeat.reusedItemCount).toBe(60);

    // Every single one of the 60 old+missed priority items should be picked over recent correct items.
    const selectedIds = new Set(repeat.items.map((i) => i.itemId));
    for (const id of priorityIds) {
      expect(selectedIds.has(id), `expected priority item ${id}`).toBe(true);
    }

    // Every reused item that had a previous option order must have a DIFFERENT shuffled order.
    for (const item of repeat.items) {
      const prev = previousOrders.get(item.itemId);
      if (prev) {
        expect(item.optionOrder.join("")).not.toBe(prev.join(""));
      }
    }
  });
});
