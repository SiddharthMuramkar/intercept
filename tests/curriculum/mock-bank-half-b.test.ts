import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { loadFullCurriculum } from "@/curriculum/keys-loader";
import { loadPublicCurriculum } from "@/curriculum/loader";
import {
  ACTIVE_BLUEPRINT_VERSION,
  DISTRACTOR_ARCHETYPE_IDS,
  EXAM_DOMAIN_IDS,
  EXAM_SCENARIOS,
  type ExamDomainId,
  type ExamScenarioId,
  MOCK_BLOCK_DOMAIN_BUDGETS,
  type MockBlockId,
  STRICT_MOCK_DOMAIN_VECTOR,
} from "@/curriculum/registries";
import {
  type AssessmentItemKey,
  AssessmentItemKeySchema,
  type AssessmentItemPublic,
  AssessmentItemPublicSchema,
  type OptionLetter,
} from "@/curriculum/schema";
import {
  scanSourceForKeyLeakage,
  simulateComplementaryMockPairings,
  type VerifiedMockItemDescriptor,
  verifyCurriculum,
} from "@/curriculum/verifier";

const OPTION_LETTERS: readonly OptionLetter[] = ["A", "B", "C", "D"];
const FORBIDDEN_PUBLIC_KEY_FIELDS = [
  "correctOption",
  "winningRationale",
  "distractorRationales",
  "distractorMisconceptions",
  "allowOutOfScopeDistractor",
] as const;

function countDomains(keys: readonly AssessmentItemKey[]): Record<ExamDomainId, number> {
  const counts: Record<ExamDomainId, number> = { D1: 0, D2: 0, D3: 0, D4: 0, D5: 0 };
  for (const key of keys) {
    counts[key.examDomain] += 1;
  }
  return counts;
}

function countOptions(keys: readonly AssessmentItemKey[]): Record<OptionLetter, number> {
  const counts: Record<OptionLetter, number> = { A: 0, B: 0, C: 0, D: 0 };
  for (const key of keys) {
    counts[key.correctOption] += 1;
  }
  return counts;
}

function maxConsecutiveKeyRun(
  items: readonly AssessmentItemPublic[],
  keyById: ReadonlyMap<string, AssessmentItemKey>,
): number {
  let maxRun = 0;
  let streak = 0;
  let prev: OptionLetter | null = null;
  for (const item of items) {
    const key = keyById.get(item.itemId);
    if (!key) continue;
    if (key.correctOption === prev) {
      streak += 1;
    } else {
      prev = key.correctOption;
      streak = 1;
    }
    if (streak > maxRun) {
      maxRun = streak;
    }
  }
  return maxRun;
}

function assertScenarioPackContract(
  scenarioId: ExamScenarioId,
  half1Block: MockBlockId,
  half2Block: MockBlockId,
  items: readonly AssessmentItemPublic[],
  keys: readonly AssessmentItemKey[],
  keyById: ReadonlyMap<string, AssessmentItemKey>,
): void {
  const scenarioItems = items.filter(
    (item) => item.pool === "mock" && item.scenarioId === scenarioId,
  );
  expect(scenarioItems, `${scenarioId} must have exactly 20 mock items`).toHaveLength(20);

  const half1Items = scenarioItems.filter((item) => item.mockBlock === half1Block);
  const half2Items = scenarioItems.filter((item) => item.mockBlock === half2Block);
  expect(half1Items, `${scenarioId} ${half1Block} must have 10 items`).toHaveLength(10);
  expect(half2Items, `${scenarioId} ${half2Block} must have 10 items`).toHaveLength(10);

  const half1Keys = half1Items.map((item) => {
    const k = keyById.get(item.itemId);
    expect(k, `missing key for ${item.itemId}`).toBeDefined();
    return k as AssessmentItemKey;
  });
  const half2Keys = half2Items.map((item) => {
    const k = keyById.get(item.itemId);
    expect(k, `missing key for ${item.itemId}`).toBeDefined();
    return k as AssessmentItemKey;
  });

  expect(countDomains(half1Keys)).toEqual(MOCK_BLOCK_DOMAIN_BUDGETS[half1Block]);
  expect(countDomains(half2Keys)).toEqual(MOCK_BLOCK_DOMAIN_BUDGETS[half2Block]);

  const scenarioKeys = keys.filter((key) =>
    scenarioItems.some((item) => item.itemId === key.itemId),
  );
  expect(scenarioKeys).toHaveLength(20);
  expect(countDomains(scenarioKeys)).toEqual(EXAM_SCENARIOS[scenarioId].mockDomainTotals);

  for (const item of scenarioItems) {
    expect(AssessmentItemPublicSchema.safeParse(item).success).toBe(true);
    expect(item.status).toBe("verified");
    expect(item.blueprintVersion).toBe(ACTIVE_BLUEPRINT_VERSION);
    for (const forbidden of FORBIDDEN_PUBLIC_KEY_FIELDS) {
      expect(forbidden in item, `${item.itemId} leaked ${forbidden} into public payload`).toBe(
        false,
      );
    }
  }

  for (const key of scenarioKeys) {
    expect(AssessmentItemKeySchema.safeParse(key).success).toBe(true);
    expect(key.sourceRefs.length).toBeGreaterThanOrEqual(1);
    const wrongOpts = OPTION_LETTERS.filter((opt) => opt !== key.correctOption);
    for (const opt of wrongOpts) {
      expect(
        key.distractorMisconceptions[opt],
        `${key.itemId} wrong option ${opt} should map to a MIS-* code`,
      ).toBeDefined();
    }
  }

  expect(countOptions(scenarioKeys)).toEqual({ A: 5, B: 5, C: 5, D: 5 });
  expect(maxConsecutiveKeyRun(scenarioItems, keyById)).toBeLessThanOrEqual(3);

  const expectedPrefix = `item-mock-${scenarioId.toLowerCase()}-`;
  for (const item of scenarioItems) {
    expect(item.itemId.startsWith(expectedPrefix)).toBe(true);
  }

  // Ensure every domain total matches expected keys from EXAM_DOMAIN_IDS
  const totals = countDomains(scenarioKeys);
  const sum = EXAM_DOMAIN_IDS.reduce((acc, d) => acc + totals[d], 0);
  expect(sum).toBe(20);
}

describe("Strict Mock Exam Bank — Half B (Exam Scenarios 4–6)", () => {
  it("Slice 1: S4 (Type-B) provides 20 verified items split (3,2,2,2,1)+(3,1,2,2,2) with isolated server-only keys", async () => {
    const pub = await loadPublicCurriculum();
    const full = await loadFullCurriculum();

    assertScenarioPackContract(
      "S4",
      "typeB-half1",
      "typeB-half2",
      pub.items,
      full.keys,
      full.keyByItemId,
    );

    const keyFile = path.resolve(process.cwd(), "src/curriculum/keys/mocks/s4.ts");
    expect(fs.existsSync(keyFile)).toBe(true);

    const leakage = scanSourceForKeyLeakage(path.resolve(process.cwd(), "src"));
    expect(leakage).toEqual([]);

    // Confirm Layer-2 runtime guard rejects importing the S4 key file without react-server
    let threw = false;
    let stderr = "";
    try {
      execFileSync("pnpm", ["exec", "tsx", "-e", `import(${JSON.stringify(keyFile)})`], {
        encoding: "utf8",
        stdio: "pipe",
      });
    } catch (error) {
      threw = true;
      const err = error as { stderr?: string; stdout?: string; message?: string };
      stderr = `${err.stderr ?? ""}${err.stdout ?? ""}${err.message ?? ""}`;
    }
    expect(threw).toBe(true);
    expect(stderr).toContain("This module cannot be imported from a Client Component module");

    const report = verifyCurriculum(full, { release: false });
    expect(report.issues.filter((i) => i.severity === "error")).toEqual([]);
  });

  it("Slice 2: S5 (Type-A) provides 20 verified items split (3,2,2,2,1)+(2,2,2,2,2) with isolated server-only keys", async () => {
    const pub = await loadPublicCurriculum();
    const full = await loadFullCurriculum();

    assertScenarioPackContract(
      "S5",
      "typeA-half1",
      "typeA-half2",
      pub.items,
      full.keys,
      full.keyByItemId,
    );

    const keyFile = path.resolve(process.cwd(), "src/curriculum/keys/mocks/s5.ts");
    expect(fs.existsSync(keyFile)).toBe(true);

    let threw = false;
    let stderr = "";
    try {
      execFileSync("pnpm", ["exec", "tsx", "-e", `import(${JSON.stringify(keyFile)})`], {
        encoding: "utf8",
        stdio: "pipe",
      });
    } catch (error) {
      threw = true;
      const err = error as { stderr?: string; stdout?: string; message?: string };
      stderr = `${err.stderr ?? ""}${err.stdout ?? ""}${err.message ?? ""}`;
    }
    expect(threw).toBe(true);
    expect(stderr).toContain("This module cannot be imported from a Client Component module");

    const report = verifyCurriculum(full, { release: false });
    expect(report.issues.filter((i) => i.severity === "error")).toEqual([]);
  });

  it("Slice 3: S6 (Type-A) completes Half B (60 items, 16/11/12/12/9, 25% key balance, all 7 DA, valid complementary pairings)", async () => {
    const pub = await loadPublicCurriculum();
    const full = await loadFullCurriculum();

    assertScenarioPackContract(
      "S6",
      "typeA-half1",
      "typeA-half2",
      pub.items,
      full.keys,
      full.keyByItemId,
    );

    const keyFile = path.resolve(process.cwd(), "src/curriculum/keys/mocks/s6.ts");
    expect(fs.existsSync(keyFile)).toBe(true);

    let threw = false;
    let stderr = "";
    try {
      execFileSync("pnpm", ["exec", "tsx", "-e", `import(${JSON.stringify(keyFile)})`], {
        encoding: "utf8",
        stdio: "pipe",
      });
    } catch (error) {
      threw = true;
      const err = error as { stderr?: string; stdout?: string; message?: string };
      stderr = `${err.stderr ?? ""}${err.stdout ?? ""}${err.message ?? ""}`;
    }
    expect(threw).toBe(true);
    expect(stderr).toContain("This module cannot be imported from a Client Component module");

    // Combined Half B (additive: strictly scoped to S4/S5/S6 in pool="mock")
    const halfBItems = pub.items.filter(
      (item) =>
        item.pool === "mock" &&
        (item.scenarioId === "S4" || item.scenarioId === "S5" || item.scenarioId === "S6"),
    );
    expect(halfBItems).toHaveLength(60);

    const halfBKeys = halfBItems.map((item) => {
      const k = full.keyByItemId.get(item.itemId);
      expect(k, `missing key for ${item.itemId}`).toBeDefined();
      return k as AssessmentItemKey;
    });

    expect(countDomains(halfBKeys)).toEqual(STRICT_MOCK_DOMAIN_VECTOR);
    expect(countOptions(halfBKeys)).toEqual({ A: 15, B: 15, C: 15, D: 15 });

    const seenArchetypes = new Set(halfBKeys.map((k) => k.distractorArchetype));
    for (const archetypeId of DISTRACTOR_ARCHETYPE_IDS) {
      expect(
        seenArchetypes.has(archetypeId),
        `Half B should cover Distractor Archetype ${archetypeId}`,
      ).toBe(true);
    }

    // Confirm zero-official-sample scenarios (S4 and S6) cover all of their mapped Task Statements
    for (const scenarioId of ["S4", "S6"] as const) {
      const scenarioPrimaryTs = new Set(
        halfBItems
          .filter((item) => item.scenarioId === scenarioId)
          .map((item) => full.keyByItemId.get(item.itemId)?.taskStatementId)
          .filter((ts): ts is NonNullable<typeof ts> => ts !== undefined),
      );
      for (const expectedTs of EXAM_SCENARIOS[scenarioId].mappedTaskStatements) {
        expect(
          scenarioPrimaryTs.has(expectedTs),
          `${scenarioId} missing primary item for mapped Task Statement ${expectedTs}`,
        ).toBe(true);
      }
    }

    // Simulate full 120-item complementary 2-sitting pairings using real Half B + synthetic Half A
    const realHalfBDescriptors: VerifiedMockItemDescriptor[] = halfBItems.map((item) => {
      const key = full.keyByItemId.get(item.itemId);
      if (!key || !item.mockBlock) {
        throw new Error(`Expected key and mockBlock for ${item.itemId}`);
      }
      return {
        itemId: item.itemId,
        scenarioId: item.scenarioId,
        mockBlock: item.mockBlock,
        examDomain: key.examDomain,
      };
    });

    const syntheticHalfADescriptors: VerifiedMockItemDescriptor[] = [];
    for (const sId of ["S1", "S2", "S3"] as const) {
      const scenario = EXAM_SCENARIOS[sId];
      scenario.allowedMockBlocks.forEach((blockId, halfIdx) => {
        const budget = MOCK_BLOCK_DOMAIN_BUDGETS[blockId];
        let seq = 1;
        for (const dom of EXAM_DOMAIN_IDS) {
          for (let count = 0; count < budget[dom]; count += 1) {
            syntheticHalfADescriptors.push({
              itemId: `sim-${sId.toLowerCase()}-h${halfIdx + 1}-${String(seq).padStart(2, "0")}`,
              scenarioId: sId,
              mockBlock: blockId,
              examDomain: dom,
            });
            seq += 1;
          }
        }
      });
    }

    const simulation = simulateComplementaryMockPairings([
      ...syntheticHalfADescriptors,
      ...realHalfBDescriptors,
    ]);
    expect(simulation.errors).toEqual([]);
    expect(simulation.ok).toBe(true);
    expect(simulation.validPairingCount).toBeGreaterThan(0);

    const report = verifyCurriculum(full, { release: false });
    expect(report.issues.filter((i) => i.severity === "error")).toEqual([]);
  });

  it("combines with Half A (S1–S3) into the real 120-item production Mock Exam bank with 108 valid complementary pairings and zero duplicate IDs", async () => {
    const full = await loadFullCurriculum();
    const itemIds = full.items.map((item) => item.itemId);
    expect(new Set(itemIds).size).toBe(itemIds.length);

    const mockItems = full.items.filter(
      (item) => item.pool === "mock" && item.status === "verified",
    );
    expect(mockItems).toHaveLength(120);

    const descriptors: VerifiedMockItemDescriptor[] = mockItems.map((item) => {
      const key = full.keyByItemId.get(item.itemId);
      if (!key || !item.mockBlock) {
        throw new Error(`Expected key and mockBlock for ${item.itemId}`);
      }
      return {
        itemId: item.itemId,
        scenarioId: item.scenarioId,
        mockBlock: item.mockBlock,
        examDomain: key.examDomain,
      };
    });

    const simulation = simulateComplementaryMockPairings(descriptors);
    expect(simulation.errors).toEqual([]);
    expect(simulation.ok).toBe(true);
    expect(simulation.validPairingCount).toBe(108);

    const mockKeys = mockItems.map((item) => {
      const k = full.keyByItemId.get(item.itemId);
      if (!k) throw new Error(`Missing key for ${item.itemId}`);
      return k;
    });
    expect(countDomains(mockKeys)).toEqual({ D1: 32, D2: 22, D3: 24, D4: 24, D5: 18 });
  });
});
