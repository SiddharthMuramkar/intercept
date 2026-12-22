import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { loadFullCurriculum } from "@/curriculum/keys-loader";
import { loadPublicCurriculum } from "@/curriculum/loader";
import {
  DISTRACTOR_ARCHETYPE_IDS,
  EXAM_SCENARIOS,
  isAllowlistedSourceUrl,
} from "@/curriculum/registries";
import type { OptionLetter } from "@/curriculum/schema";
import { computeShingleJaccard, verifyCurriculum } from "@/curriculum/verifier";

const TARGET_SCENARIOS = ["S4", "S5", "S6"] as const;
const OPTION_LETTERS: readonly OptionLetter[] = ["A", "B", "C", "D"];
const KEY_FILES = [
  "src/curriculum/keys/drills/s4.ts",
  "src/curriculum/keys/drills/s5.ts",
  "src/curriculum/keys/drills/s6.ts",
] as const;

describe("Scenario Drill Bank — Exam Scenarios S4–S6 (45 Verified Assessment Items)", () => {
  it("exposes 45 sanitized verified public Scenario Drill items (15 each for S4, S5, S6) with zero key fields", async () => {
    const pub = await loadPublicCurriculum();
    const drills = pub.items.filter(
      (item) =>
        item.pool === "drill" && (TARGET_SCENARIOS as readonly string[]).includes(item.scenarioId),
    );

    expect(drills).toHaveLength(45);

    for (const scenarioId of TARGET_SCENARIOS) {
      const subset = drills.filter((item) => item.scenarioId === scenarioId);
      expect(subset, `Expected 15 drill items for ${scenarioId}`).toHaveLength(15);

      const expectedIds = Array.from(
        { length: 15 },
        (_, i) => `item-drill-${scenarioId.toLowerCase()}-${String(i + 1).padStart(2, "0")}`,
      );
      expect(subset.map((item) => item.itemId).sort()).toEqual(expectedIds);

      for (const item of subset) {
        expect(item.status).toBe("verified");
        expect(item.blueprintVersion).toBe("1.2");
        expect(item.lessonId).toBeUndefined();
        expect(item.mockBlock).toBeUndefined();
        expect("correctOption" in item).toBe(false);
        expect("winningRationale" in item).toBe(false);
        expect("distractorRationales" in item).toBe(false);
        expect("distractorMisconceptions" in item).toBe(false);
        expect("allowOutOfScopeDistractor" in item).toBe(false);
      }
    }
  });

  it("blocks importing S4–S6 server-only key files outside react-server runtime (Layer 2 defense)", () => {
    for (const relPath of KEY_FILES) {
      const absPath = path.resolve(process.cwd(), relPath);
      expect(fs.existsSync(absPath), `Missing key file ${relPath}`).toBe(true);

      let failedAsExpected = false;
      let output = "";
      try {
        execFileSync("pnpm", ["exec", "tsx", "-e", `import(${JSON.stringify(absPath)})`], {
          encoding: "utf8",
          stdio: "pipe",
        });
      } catch (error) {
        failedAsExpected = true;
        const err = error as { stderr?: string; stdout?: string; message?: string };
        output = `${err.stderr ?? ""}${err.stdout ?? ""}${err.message ?? ""}`;
      }

      expect(failedAsExpected, `Expected ${relPath} to reject non-server import`).toBe(true);
      expect(output).toContain("This module cannot be imported from a Client Component module");
    }
  });

  it("achieves 1:1 server-only keys, 22%-28% A/B/C/D balance, all 7 Distractor Archetypes, allowlisted sourceRefs, and full S4-S6 mapped Task Statement coverage", async () => {
    const full = await loadFullCurriculum();
    const drills = full.items.filter(
      (item) =>
        item.pool === "drill" && (TARGET_SCENARIOS as readonly string[]).includes(item.scenarioId),
    );
    expect(drills).toHaveLength(45);

    const globalCounts: Record<OptionLetter, number> = { A: 0, B: 0, C: 0, D: 0 };
    const archetypesSeen = new Set<string>();
    const coveredTaskStatementsByScenario = new Map<string, Set<string>>();

    for (const scenarioId of TARGET_SCENARIOS) {
      const subset = drills
        .filter((item) => item.scenarioId === scenarioId)
        .sort((a, b) => a.itemId.localeCompare(b.itemId));
      const perScenarioCounts: Record<OptionLetter, number> = { A: 0, B: 0, C: 0, D: 0 };
      const tsSet = new Set<string>();
      let prevLetter: OptionLetter | null = null;
      let streak = 0;

      for (const item of subset) {
        const key = full.keyByItemId.get(item.itemId);
        expect(key, `Missing server key for ${item.itemId}`).toBeDefined();
        if (!key) continue;

        perScenarioCounts[key.correctOption] += 1;
        globalCounts[key.correctOption] += 1;
        archetypesSeen.add(key.distractorArchetype);
        tsSet.add(key.taskStatementId);

        if (key.correctOption === prevLetter) {
          streak += 1;
        } else {
          prevLetter = key.correctOption;
          streak = 1;
        }
        expect(streak, `Consecutive run too long at ${item.itemId}`).toBeLessThanOrEqual(3);

        // Allowlisted primary-source refs and complete A-D rationales
        expect(key.sourceRefs.length).toBeGreaterThanOrEqual(1);
        for (const url of key.sourceRefs) {
          expect(isAllowlistedSourceUrl(url), `Non-allowlisted URL ${url} in ${item.itemId}`).toBe(
            true,
          );
        }
        for (const letter of OPTION_LETTERS) {
          expect(key.distractorRationales[letter].length).toBeGreaterThanOrEqual(20);
        }
        expect(key.distractorMisconceptions[key.correctOption]).toBeUndefined();
      }

      // 15 items cannot satisfy 22%-28% on every letter simultaneously; (4,4,4,3) is mathematically optimal
      const sortedCounts = Object.values(perScenarioCounts).sort((a, b) => a - b);
      expect(sortedCounts, `Optimal per-scenario balance for ${scenarioId}`).toEqual([3, 4, 4, 4]);
      coveredTaskStatementsByScenario.set(scenarioId, tsSet);
    }

    // Across all 45 items, every option letter MUST sit strictly within 22%-28% (10-12 items)
    for (const letter of OPTION_LETTERS) {
      const share = globalCounts[letter] / 45;
      expect(
        share,
        `Global S4-S6 share for ${letter} (${globalCounts[letter]}/45 = ${(share * 100).toFixed(1)}%) out of [22%, 28%]`,
      ).toBeGreaterThanOrEqual(0.22);
      expect(share).toBeLessThanOrEqual(0.28);
    }

    // All 7 canonical Distractor Archetypes represented
    for (const archetype of DISTRACTOR_ARCHETYPE_IDS) {
      expect(archetypesSeen.has(archetype), `Missing Distractor Archetype ${archetype}`).toBe(true);
    }

    // Every mapped Task Statement for S4, S5, and S6 (plus v1.2 additions 3.1, 3.6, 5.1) covered
    for (const scenarioId of TARGET_SCENARIOS) {
      const covered = coveredTaskStatementsByScenario.get(scenarioId) ?? new Set<string>();
      for (const tsId of EXAM_SCENARIOS[scenarioId].mappedTaskStatements) {
        expect(
          covered.has(tsId),
          `Scenario ${scenarioId} missing mapped Task Statement ${tsId}`,
        ).toBe(true);
      }
    }
    const allCoveredTs = new Set<string>();
    for (const set of coveredTaskStatementsByScenario.values()) {
      for (const ts of set) allCoveredTs.add(ts);
    }
    expect(allCoveredTs.has("3.1")).toBe(true);
    expect(allCoveredTs.has("3.6")).toBe(true);
    expect(allCoveredTs.has("5.1")).toBe(true);

    // Zero near-duplicate pairs (5-word shingle Jaccard < 0.75) across all active items
    const activeItems = full.items.filter((i) => i.status !== "retired");
    for (let i = 0; i < activeItems.length; i += 1) {
      const a = activeItems[i];
      if (!a) continue;
      const textA = `${a.stem} ${a.options.A} ${a.options.B} ${a.options.C} ${a.options.D}`;
      for (let j = i + 1; j < activeItems.length; j += 1) {
        const b = activeItems[j];
        if (!b) continue;
        const textB = `${b.stem} ${b.options.A} ${b.options.B} ${b.options.C} ${b.options.D}`;
        const jaccard = computeShingleJaccard(textA, textB);
        expect(
          jaccard,
          `Near-duplicate pair ${a.itemId} <-> ${b.itemId} (Jaccard=${jaccard.toFixed(3)})`,
        ).toBeLessThan(0.75);
      }
    }
  });

  it("passes full PR-mode verifyCurriculum with zero errors and drill pool count >= 45", async () => {
    const full = await loadFullCurriculum();
    const report = verifyCurriculum(full, { release: false });

    expect(report.issues.filter((i) => i.severity === "error")).toEqual([]);
    expect(report.ok).toBe(true);
    expect(report.summary.poolCounts.drill).toBeGreaterThanOrEqual(45);
    expect(report.summary.verifiedItemsCount).toBeGreaterThanOrEqual(49);
  });
});
