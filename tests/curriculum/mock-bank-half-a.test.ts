import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { loadFullCurriculum } from "@/curriculum/keys-loader";
import { loadPublicCurriculum } from "@/curriculum/loader";
import {
  DISTRACTOR_ARCHETYPE_IDS,
  EXAM_DOMAIN_IDS,
  EXAM_SCENARIOS,
  type ExamDomainId,
  type ExamScenarioId,
  isAllowlistedSourceUrl,
  MOCK_BLOCK_DOMAIN_BUDGETS,
} from "@/curriculum/registries";
import type { OptionLetter } from "@/curriculum/schema";
import {
  simulateComplementaryMockPairings,
  type VerifiedMockItemDescriptor,
  verifyCurriculum,
} from "@/curriculum/verifier";

const HALF_A_SCENARIOS: readonly ExamScenarioId[] = ["S1", "S2", "S3"];
const HALF_B_SCENARIOS: readonly ExamScenarioId[] = ["S4", "S5", "S6"];
const OPTION_LETTERS: readonly OptionLetter[] = ["A", "B", "C", "D"];

const EXPECTED_HALF_A_TOTALS: Readonly<Record<ExamDomainId, number>> = {
  D1: 16,
  D2: 11,
  D3: 12,
  D4: 12,
  D5: 9,
};

function emptyDomainCounts(): Record<ExamDomainId, number> {
  return { D1: 0, D2: 0, D3: 0, D4: 0, D5: 0 };
}

function buildSimulatedHalfBDescriptors(): VerifiedMockItemDescriptor[] {
  const descriptors: VerifiedMockItemDescriptor[] = [];
  for (const scenarioId of HALF_B_SCENARIOS) {
    const scenario = EXAM_SCENARIOS[scenarioId];
    for (const mockBlock of scenario.allowedMockBlocks) {
      const budget = MOCK_BLOCK_DOMAIN_BUDGETS[mockBlock];
      const halfTag = mockBlock.endsWith("half1") ? "h1" : "h2";
      let seq = 0;
      for (const examDomain of EXAM_DOMAIN_IDS) {
        for (let i = 0; i < budget[examDomain]; i += 1) {
          seq += 1;
          descriptors.push({
            itemId: `item-mock-${scenarioId.toLowerCase()}-${halfTag}-sim-${String(seq).padStart(2, "0")}`,
            scenarioId,
            mockBlock,
            examDomain,
          });
        }
      }
    }
  }
  return descriptors;
}

describe("Strict Mock Exam Bank — Half A (Exam Scenarios S1–S3, 60 Verified Assessment Items)", () => {
  it("loads 60 sanitized public Strict Mock Exam items across S1–S3 with zero answer-key fields", async () => {
    const pub = await loadPublicCurriculum();
    const halfAItems = pub.items.filter(
      (item) => item.pool === "mock" && HALF_A_SCENARIOS.includes(item.scenarioId),
    );

    expect(halfAItems).toHaveLength(60);

    const seenIds = new Set<string>();
    for (const item of halfAItems) {
      expect(item.status).toBe("verified");
      expect(item.blueprintVersion).toBe("1.2");
      expect(item.lessonId).toBeUndefined();
      expect(item.mockBlock).toBeDefined();
      expect(seenIds.has(item.itemId)).toBe(false);
      seenIds.add(item.itemId);

      const allowedBlocks = EXAM_SCENARIOS[item.scenarioId].allowedMockBlocks;
      expect(allowedBlocks).toContain(item.mockBlock);

      // Client-safe public payload must carry zero server-only fields
      expect("correctOption" in item).toBe(false);
      expect("winningRationale" in item).toBe(false);
      expect("distractorRationales" in item).toBe(false);
      expect("distractorMisconceptions" in item).toBe(false);
      expect("sourceRefs" in item).toBe(false);
    }

    // 20 items per scenario: 10 in half1 and 10 in half2
    for (const scenarioId of HALF_A_SCENARIOS) {
      const scenarioItems = halfAItems.filter((item) => item.scenarioId === scenarioId);
      expect(scenarioItems).toHaveLength(20);
      const [half1Block, half2Block] = EXAM_SCENARIOS[scenarioId].allowedMockBlocks;
      expect(scenarioItems.filter((item) => item.mockBlock === half1Block)).toHaveLength(10);
      expect(scenarioItems.filter((item) => item.mockBlock === half2Block)).toHaveLength(10);
    }
  });

  it("satisfies exact Type-B (S1) and Type-A (S2, S3) block budgets summing to 16/11/12/12/9 and pairs cleanly with Half B", async () => {
    const full = await loadFullCurriculum();
    const halfAItems = full.items.filter(
      (item) => item.pool === "mock" && HALF_A_SCENARIOS.includes(item.scenarioId),
    );
    expect(halfAItems).toHaveLength(60);

    const halfATotals = emptyDomainCounts();
    const halfADescriptors: VerifiedMockItemDescriptor[] = [];

    for (const scenarioId of HALF_A_SCENARIOS) {
      const scenario = EXAM_SCENARIOS[scenarioId];
      const scenarioTotals = emptyDomainCounts();

      for (const block of scenario.allowedMockBlocks) {
        const blockItems = halfAItems.filter(
          (item) => item.scenarioId === scenarioId && item.mockBlock === block,
        );
        const blockCounts = emptyDomainCounts();
        for (const item of blockItems) {
          const key = full.keyByItemId.get(item.itemId);
          expect(key).toBeDefined();
          if (!key) continue;
          blockCounts[key.examDomain] += 1;
          scenarioTotals[key.examDomain] += 1;
          halfATotals[key.examDomain] += 1;
          halfADescriptors.push({
            itemId: item.itemId,
            scenarioId,
            mockBlock: block,
            examDomain: key.examDomain,
          });
        }
        expect(blockCounts).toEqual(MOCK_BLOCK_DOMAIN_BUDGETS[block]);
      }

      expect(scenarioTotals).toEqual(scenario.mockDomainTotals);
    }

    expect(halfATotals).toEqual(EXPECTED_HALF_A_TOTALS);

    const simulatedHalfB = buildSimulatedHalfBDescriptors();
    expect(simulatedHalfB).toHaveLength(60);
    const sim = simulateComplementaryMockPairings([...halfADescriptors, ...simulatedHalfB]);
    expect(sim.errors).toEqual([]);
    expect(sim.ok).toBe(true);
    expect(sim.validPairingCount).toBeGreaterThan(0);
  });

  it("maintains balanced A/B/C/D keys, allowlisted sourceRefs, all 7 Distractor Archetypes, and complete rationales", async () => {
    const full = await loadFullCurriculum();
    const halfAItems = full.items.filter(
      (item) => item.pool === "mock" && HALF_A_SCENARIOS.includes(item.scenarioId),
    );
    expect(halfAItems).toHaveLength(60);

    const globalKeyCounts: Record<OptionLetter, number> = { A: 0, B: 0, C: 0, D: 0 };
    const seenArchetypes = new Set<string>();

    for (const scenarioId of HALF_A_SCENARIOS) {
      const scenarioKeyCounts: Record<OptionLetter, number> = { A: 0, B: 0, C: 0, D: 0 };
      const scenarioItems = halfAItems.filter((item) => item.scenarioId === scenarioId);

      for (const item of scenarioItems) {
        const key = full.keyByItemId.get(item.itemId);
        expect(key).toBeDefined();
        if (!key) continue;

        globalKeyCounts[key.correctOption] += 1;
        scenarioKeyCounts[key.correctOption] += 1;
        seenArchetypes.add(key.distractorArchetype);

        expect(key.sourceRefs.length).toBeGreaterThanOrEqual(1);
        for (const url of key.sourceRefs) {
          expect(isAllowlistedSourceUrl(url)).toBe(true);
        }

        for (const letter of OPTION_LETTERS) {
          expect(key.distractorRationales[letter].length).toBeGreaterThanOrEqual(20);
        }
        expect(key.distractorMisconceptions[key.correctOption]).toBeUndefined();
      }

      expect(scenarioKeyCounts).toEqual({ A: 5, B: 5, C: 5, D: 5 });
    }

    for (const letter of OPTION_LETTERS) {
      const share = globalKeyCounts[letter] / 60;
      expect(share).toBeGreaterThanOrEqual(0.22);
      expect(share).toBeLessThanOrEqual(0.28);
    }

    for (const archetype of DISTRACTOR_ARCHETYPE_IDS) {
      expect(seenArchetypes.has(archetype)).toBe(true);
    }
  });

  it("physically blocks importing every Half A server-only mock key file outside react-server runtime", () => {
    for (const scenarioId of HALF_A_SCENARIOS) {
      const keyFile = path.resolve(
        process.cwd(),
        `src/curriculum/keys/mocks/${scenarioId.toLowerCase()}.ts`,
      );
      expect(fs.existsSync(keyFile)).toBe(true);

      let failedAsExpected = false;
      let combinedOutput = "";
      try {
        execFileSync("pnpm", ["exec", "tsx", "-e", `import(${JSON.stringify(keyFile)})`], {
          encoding: "utf8",
          stdio: "pipe",
        });
      } catch (error) {
        failedAsExpected = true;
        const err = error as { stderr?: string; stdout?: string; message?: string };
        combinedOutput = `${err.stderr ?? ""}${err.stdout ?? ""}${err.message ?? ""}`;
      }

      expect(failedAsExpected).toBe(true);
      expect(combinedOutput).toContain("This module cannot be imported from a Client Component");
    }
  });

  it("passes full curriculum verification with zero errors (disjointness, Jaccard < 0.75, §17, stale lint, IP hygiene, key balance)", async () => {
    const full = await loadFullCurriculum();
    const report = verifyCurriculum(full, { release: false });
    expect(report.issues.filter((i) => i.severity === "error")).toEqual([]);
    expect(report.ok).toBe(true);
  });
});
