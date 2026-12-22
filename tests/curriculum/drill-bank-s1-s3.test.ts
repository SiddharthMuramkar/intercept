import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadPublicCurriculum } from "@/curriculum/loader";
import {
  CONCEPTS,
  EXAM_SCENARIOS,
  isAllowlistedSourceUrl,
  TASK_STATEMENTS,
} from "@/curriculum/registries";
import type { OptionLetter } from "@/curriculum/schema";
import { computeShingleJaccard } from "@/curriculum/verifier";

const FORBIDDEN_PUBLIC_FIELDS = [
  "correctOption",
  "winningRationale",
  "distractorRationales",
  "distractorMisconceptions",
  "allowOutOfScopeDistractor",
] as const;

interface KeySummaryRecord {
  itemId: string;
  correctOption: OptionLetter;
  distractorArchetype: string;
  examDomain: string;
  taskStatementId: string;
  primaryConceptId: string;
  secondaryConceptIds: string[];
  sourceRefs: string[];
  verifiedAt: string;
  winningRationale: string;
  distractorRationales: Record<OptionLetter, string>;
  distractorMisconceptions: Partial<Record<OptionLetter, string>>;
}

function loadFullCurriculumViaReactServer(): {
  keys: KeySummaryRecord[];
  activeItemsCount: number;
  verifyOk: boolean;
  verifyIssues: Array<{ code: string; severity: string; message: string; target?: string }>;
} {
  const script = `
    (async () => {
      const { loadFullCurriculum } = await import("./src/curriculum/keys-loader.ts");
      const { verifyCurriculum } = await import("./src/curriculum/verifier.ts");
      const full = await loadFullCurriculum();
      const report = verifyCurriculum(full, { release: false });
      console.log(JSON.stringify({
        keys: full.keys.filter((k) => k.itemId.startsWith("item-drill-s1-") || k.itemId.startsWith("item-drill-s2-") || k.itemId.startsWith("item-drill-s3-")),
        activeItemsCount: report.summary.activeItemsCount,
        verifyOk: report.ok,
        verifyIssues: report.issues,
      }));
    })();
  `;
  const stdout = execFileSync("pnpm", ["exec", "tsx", "--conditions=react-server", "-e", script], {
    encoding: "utf8",
    cwd: process.cwd(),
    stdio: "pipe",
    maxBuffer: 10 * 1024 * 1024,
  }).trim();
  return JSON.parse(stdout) as {
    keys: KeySummaryRecord[];
    activeItemsCount: number;
    verifyOk: boolean;
    verifyIssues: Array<{ code: string; severity: string; message: string; target?: string }>;
  };
}

function countByLetter(
  keys: readonly { correctOption: OptionLetter }[],
): Record<OptionLetter, number> {
  const counts: Record<OptionLetter, number> = { A: 0, B: 0, C: 0, D: 0 };
  for (const k of keys) {
    counts[k.correctOption] += 1;
  }
  return counts;
}

function maxConsecutiveRun(keys: readonly { correctOption: OptionLetter }[]): number {
  let prev: OptionLetter | null = null;
  let run = 0;
  let maxRun = 0;
  for (const k of keys) {
    if (k.correctOption === prev) {
      run += 1;
    } else {
      prev = k.correctOption;
      run = 1;
    }
    if (run > maxRun) maxRun = run;
  }
  return maxRun;
}

describe("Scenario Drill Bank — Exam Scenario 1 (Slice 1)", () => {
  it("loads 15 verified client-safe S1 drill items with zero key fields", async () => {
    const pub = await loadPublicCurriculum();
    const s1Items = pub.items.filter(
      (i) => i.pool === "drill" && i.scenarioId === "S1" && i.itemId.startsWith("item-drill-s1-"),
    );

    expect(s1Items).toHaveLength(15);
    expect(s1Items.map((i) => i.itemId)).toEqual(
      Array.from({ length: 15 }, (_, idx) => `item-drill-s1-${String(idx + 1).padStart(2, "0")}`),
    );

    for (const item of s1Items) {
      expect(item.status).toBe("verified");
      expect(item.blueprintVersion).toBe("1.2");
      expect(item.lessonId).toBeUndefined();
      expect(item.mockBlock).toBeUndefined();
      for (const field of FORBIDDEN_PUBLIC_FIELDS) {
        expect(field in item).toBe(false);
      }
    }
  });

  it("blocks importing src/curriculum/keys/drills/s1.ts outside react-server runtime", () => {
    const keyFile = path.resolve(process.cwd(), "src/curriculum/keys/drills/s1.ts");
    expect(fs.existsSync(keyFile)).toBe(true);

    let failed = false;
    let output = "";
    try {
      execFileSync("pnpm", ["exec", "tsx", "-e", `import(${JSON.stringify(keyFile)})`], {
        encoding: "utf8",
        stdio: "pipe",
      });
    } catch (error) {
      failed = true;
      const err = error as { stderr?: string; stdout?: string; message?: string };
      output = `${err.stderr ?? ""}${err.stdout ?? ""}${err.message ?? ""}`;
    }

    expect(failed).toBe(true);
    expect(output).toContain("This module cannot be imported from a Client Component module");
  });

  it("verifies S1 keys, mapped Task Statements, allowlisted sourceRefs, key balance, and zero duplicates", async () => {
    const pub = await loadPublicCurriculum();
    const { keys, verifyOk, verifyIssues } = loadFullCurriculumViaReactServer();
    const s1Keys = keys.filter((k) => k.itemId.startsWith("item-drill-s1-"));

    expect(verifyIssues.filter((i) => i.severity === "error")).toEqual([]);
    expect(verifyOk).toBe(true);
    expect(s1Keys).toHaveLength(15);

    const mappedTs = new Set(EXAM_SCENARIOS.S1.mappedTaskStatements);
    const coveredTs = new Set<string>();
    for (const key of s1Keys) {
      expect(mappedTs.has(key.taskStatementId as never)).toBe(true);
      coveredTs.add(key.taskStatementId);
      expect(TASK_STATEMENTS[key.taskStatementId as keyof typeof TASK_STATEMENTS].examDomain).toBe(
        key.examDomain,
      );
      expect(CONCEPTS[key.primaryConceptId as keyof typeof CONCEPTS].examDomain).toBe(
        key.examDomain,
      );
      expect(key.sourceRefs.length).toBeGreaterThanOrEqual(1);
      for (const ref of key.sourceRefs) {
        expect(isAllowlistedSourceUrl(ref)).toBe(true);
      }
      // Verify no rationale copies a concept title prefix verbatim (>= 40 chars)
      const conceptTitle = CONCEPTS[key.primaryConceptId as keyof typeof CONCEPTS].title;
      if (conceptTitle.length >= 40) {
        expect(key.winningRationale.startsWith(conceptTitle.slice(0, 40))).toBe(false);
      }
      // Ensure rationale strings never appear in matching public item JSON
      const pubItem = pub.items.find((i) => i.itemId === key.itemId);
      expect(pubItem).toBeDefined();
      const pubJson = JSON.stringify(pubItem);
      expect(pubJson).not.toContain(key.winningRationale.slice(0, 48));
      for (const opt of ["A", "B", "C", "D"] as const) {
        expect(pubJson).not.toContain(key.distractorRationales[opt].slice(0, 48));
      }
    }
    // Every S1 mapped Task Statement is covered
    expect([...mappedTs].every((ts) => coveredTs.has(ts))).toBe(true);

    // S1 key distribution: 4/4/4/3 closest possible to 25% on 15 items; max run <= 2
    const counts = countByLetter(s1Keys);
    for (const opt of ["A", "B", "C", "D"] as const) {
      expect(counts[opt]).toBeGreaterThanOrEqual(3);
      expect(counts[opt]).toBeLessThanOrEqual(4);
    }
    expect(maxConsecutiveRun(s1Keys)).toBeLessThanOrEqual(2);

    // No near-duplicate pair against any existing pool item
    for (let i = 0; i < pub.items.length; i += 1) {
      const a = pub.items[i];
      if (!a) continue;
      const textA = [a.stem, a.options.A, a.options.B, a.options.C, a.options.D].join(" ");
      for (let j = i + 1; j < pub.items.length; j += 1) {
        const b = pub.items[j];
        if (!b) continue;
        const textB = [b.stem, b.options.A, b.options.B, b.options.C, b.options.D].join(" ");
        expect(computeShingleJaccard(textA, textB)).toBeLessThan(0.75);
      }
    }
  });
});

describe("Scenario Drill Bank — Exam Scenario 2 (Slice 2)", () => {
  it("loads 15 verified client-safe S2 drill items with zero key fields", async () => {
    const pub = await loadPublicCurriculum();
    const s2Items = pub.items.filter(
      (i) => i.pool === "drill" && i.scenarioId === "S2" && i.itemId.startsWith("item-drill-s2-"),
    );

    expect(s2Items).toHaveLength(15);
    expect(s2Items.map((i) => i.itemId)).toEqual(
      Array.from({ length: 15 }, (_, idx) => `item-drill-s2-${String(idx + 1).padStart(2, "0")}`),
    );

    for (const item of s2Items) {
      expect(item.status).toBe("verified");
      expect(item.blueprintVersion).toBe("1.2");
      expect(item.lessonId).toBeUndefined();
      expect(item.mockBlock).toBeUndefined();
      for (const field of FORBIDDEN_PUBLIC_FIELDS) {
        expect(field in item).toBe(false);
      }
    }
  });

  it("blocks importing src/curriculum/keys/drills/s2.ts outside react-server runtime", () => {
    const keyFile = path.resolve(process.cwd(), "src/curriculum/keys/drills/s2.ts");
    expect(fs.existsSync(keyFile)).toBe(true);

    let failed = false;
    let output = "";
    try {
      execFileSync("pnpm", ["exec", "tsx", "-e", `import(${JSON.stringify(keyFile)})`], {
        encoding: "utf8",
        stdio: "pipe",
      });
    } catch (error) {
      failed = true;
      const err = error as { stderr?: string; stdout?: string; message?: string };
      output = `${err.stderr ?? ""}${err.stdout ?? ""}${err.message ?? ""}`;
    }

    expect(failed).toBe(true);
    expect(output).toContain("This module cannot be imported from a Client Component module");
  });

  it("verifies S2 keys, mapped Task Statements, allowlisted sourceRefs, and key balance", async () => {
    const pub = await loadPublicCurriculum();
    const { keys, verifyOk, verifyIssues } = loadFullCurriculumViaReactServer();
    const s2Keys = keys.filter((k) => k.itemId.startsWith("item-drill-s2-"));

    expect(verifyIssues.filter((i) => i.severity === "error")).toEqual([]);
    expect(verifyOk).toBe(true);
    expect(s2Keys).toHaveLength(15);

    const mappedTs = new Set(EXAM_SCENARIOS.S2.mappedTaskStatements);
    const coveredTs = new Set<string>();
    for (const key of s2Keys) {
      expect(mappedTs.has(key.taskStatementId as never)).toBe(true);
      coveredTs.add(key.taskStatementId);
      expect(TASK_STATEMENTS[key.taskStatementId as keyof typeof TASK_STATEMENTS].examDomain).toBe(
        key.examDomain,
      );
      expect(CONCEPTS[key.primaryConceptId as keyof typeof CONCEPTS].examDomain).toBe(
        key.examDomain,
      );
      expect(key.sourceRefs.length).toBeGreaterThanOrEqual(1);
      for (const ref of key.sourceRefs) {
        expect(isAllowlistedSourceUrl(ref)).toBe(true);
      }
      const conceptTitle = CONCEPTS[key.primaryConceptId as keyof typeof CONCEPTS].title;
      if (conceptTitle.length >= 40) {
        expect(key.winningRationale.startsWith(conceptTitle.slice(0, 40))).toBe(false);
      }
      const pubItem = pub.items.find((i) => i.itemId === key.itemId);
      expect(pubItem).toBeDefined();
      const pubJson = JSON.stringify(pubItem);
      expect(pubJson).not.toContain(key.winningRationale.slice(0, 48));
      for (const opt of ["A", "B", "C", "D"] as const) {
        expect(pubJson).not.toContain(key.distractorRationales[opt].slice(0, 48));
      }
    }
    expect([...mappedTs].every((ts) => coveredTs.has(ts))).toBe(true);

    const counts = countByLetter(s2Keys);
    for (const opt of ["A", "B", "C", "D"] as const) {
      expect(counts[opt]).toBeGreaterThanOrEqual(3);
      expect(counts[opt]).toBeLessThanOrEqual(4);
    }
    expect(maxConsecutiveRun(s2Keys)).toBeLessThanOrEqual(2);
  });
});

describe("Scenario Drill Bank — Exam Scenario 3 & Aggregate S1–S3 Invariants (Slice 3)", () => {
  it("loads 15 verified client-safe S3 drill items with zero key fields", async () => {
    const pub = await loadPublicCurriculum();
    const s3Items = pub.items.filter(
      (i) => i.pool === "drill" && i.scenarioId === "S3" && i.itemId.startsWith("item-drill-s3-"),
    );

    expect(s3Items).toHaveLength(15);
    expect(s3Items.map((i) => i.itemId)).toEqual(
      Array.from({ length: 15 }, (_, idx) => `item-drill-s3-${String(idx + 1).padStart(2, "0")}`),
    );

    for (const item of s3Items) {
      expect(item.status).toBe("verified");
      expect(item.blueprintVersion).toBe("1.2");
      expect(item.lessonId).toBeUndefined();
      expect(item.mockBlock).toBeUndefined();
      for (const field of FORBIDDEN_PUBLIC_FIELDS) {
        expect(field in item).toBe(false);
      }
    }
  });

  it("blocks importing src/curriculum/keys/drills/s3.ts outside react-server runtime", () => {
    const keyFile = path.resolve(process.cwd(), "src/curriculum/keys/drills/s3.ts");
    expect(fs.existsSync(keyFile)).toBe(true);

    let failed = false;
    let output = "";
    try {
      execFileSync("pnpm", ["exec", "tsx", "-e", `import(${JSON.stringify(keyFile)})`], {
        encoding: "utf8",
        stdio: "pipe",
      });
    } catch (error) {
      failed = true;
      const err = error as { stderr?: string; stdout?: string; message?: string };
      output = `${err.stderr ?? ""}${err.stdout ?? ""}${err.message ?? ""}`;
    }

    expect(failed).toBe(true);
    expect(output).toContain("This module cannot be imported from a Client Component module");
  });

  it("verifies all 45 S1–S3 items: 1:1 parity, key balance (22%–28%), all 7 Distractor Archetypes, mapped TS, allowlisted refs, and zero duplicates", async () => {
    const pub = await loadPublicCurriculum();
    const { keys, verifyOk, verifyIssues } = loadFullCurriculumViaReactServer();

    expect(verifyIssues.filter((i) => i.severity === "error")).toEqual([]);
    expect(verifyOk).toBe(true);

    const s1ToS3Items = pub.items.filter(
      (i) =>
        i.pool === "drill" &&
        ((i.scenarioId === "S1" && i.itemId.startsWith("item-drill-s1-")) ||
          (i.scenarioId === "S2" && i.itemId.startsWith("item-drill-s2-")) ||
          (i.scenarioId === "S3" && i.itemId.startsWith("item-drill-s3-"))),
    );
    expect(s1ToS3Items).toHaveLength(45);
    expect(keys).toHaveLength(45);

    const s3Keys = keys.filter((k) => k.itemId.startsWith("item-drill-s3-"));
    expect(s3Keys).toHaveLength(15);

    // Every S3 mapped Task Statement covered
    const mappedS3Ts = new Set(EXAM_SCENARIOS.S3.mappedTaskStatements);
    const coveredS3Ts = new Set<string>();
    for (const key of s3Keys) {
      expect(mappedS3Ts.has(key.taskStatementId as never)).toBe(true);
      coveredS3Ts.add(key.taskStatementId);
    }
    expect([...mappedS3Ts].every((ts) => coveredS3Ts.has(ts))).toBe(true);

    // S3 key balance + consecutive run
    const s3Counts = countByLetter(s3Keys);
    for (const opt of ["A", "B", "C", "D"] as const) {
      expect(s3Counts[opt]).toBeGreaterThanOrEqual(3);
      expect(s3Counts[opt]).toBeLessThanOrEqual(4);
    }
    expect(maxConsecutiveRun(s3Keys)).toBeLessThanOrEqual(2);

    // Combined 45-item key balance strictly within 22%-28%
    const totalCounts = countByLetter(keys);
    for (const opt of ["A", "B", "C", "D"] as const) {
      const share = totalCounts[opt] / keys.length;
      expect(share).toBeGreaterThanOrEqual(0.22);
      expect(share).toBeLessThanOrEqual(0.28);
    }

    // All 7 Distractor Archetypes (DA-1..DA-7) represented
    const archetypes = new Set(keys.map((k) => k.distractorArchetype));
    expect(archetypes).toEqual(new Set(["DA-1", "DA-2", "DA-3", "DA-4", "DA-5", "DA-6", "DA-7"]));

    // Per-item sourceRefs, domain alignment, no rationale leaks into public JSON, no concept-title prefix copies
    for (const key of keys) {
      expect(TASK_STATEMENTS[key.taskStatementId as keyof typeof TASK_STATEMENTS].examDomain).toBe(
        key.examDomain,
      );
      expect(CONCEPTS[key.primaryConceptId as keyof typeof CONCEPTS].examDomain).toBe(
        key.examDomain,
      );
      expect(key.sourceRefs.length).toBeGreaterThanOrEqual(1);
      for (const ref of key.sourceRefs) {
        expect(isAllowlistedSourceUrl(ref)).toBe(true);
      }
      const conceptTitle = CONCEPTS[key.primaryConceptId as keyof typeof CONCEPTS].title;
      if (conceptTitle.length >= 40) {
        expect(key.winningRationale.startsWith(conceptTitle.slice(0, 40))).toBe(false);
      }
      const pubItem = s1ToS3Items.find((i) => i.itemId === key.itemId);
      expect(pubItem).toBeDefined();
      const pubJson = JSON.stringify(pubItem);
      expect(pubJson).not.toContain(key.winningRationale.slice(0, 48));
      for (const opt of ["A", "B", "C", "D"] as const) {
        expect(pubJson).not.toContain(key.distractorRationales[opt].slice(0, 48));
      }
    }

    // Disjoint from Test and Mock Exam pools
    const nonDrillIds = new Set(pub.items.filter((i) => i.pool !== "drill").map((i) => i.itemId));
    for (const item of s1ToS3Items) {
      expect(nonDrillIds.has(item.itemId)).toBe(false);
    }

    // Option-length bias guard: correct answer should not routinely be the longest option
    let longestWins = 0;
    for (const key of keys) {
      const pubItem = s1ToS3Items.find((i) => i.itemId === key.itemId);
      expect(pubItem).toBeDefined();
      if (!pubItem) continue;
      const lens = [
        pubItem.options.A.length,
        pubItem.options.B.length,
        pubItem.options.C.length,
        pubItem.options.D.length,
      ];
      const correctLen = pubItem.options[key.correctOption].length;
      const wrongAvg = (lens.reduce((sum, n) => sum + n, 0) - correctLen) / 3;
      expect(correctLen / wrongAvg).toBeGreaterThanOrEqual(0.75);
      expect(correctLen / wrongAvg).toBeLessThanOrEqual(1.35);
      if (correctLen === Math.max(...lens)) {
        longestWins += 1;
      }
    }
    expect(longestWins).toBeLessThanOrEqual(20);

    // Zero near-duplicates across all loaded items (drill + test + mock)
    for (let i = 0; i < pub.items.length; i += 1) {
      const a = pub.items[i];
      if (!a) continue;
      const textA = [a.stem, a.options.A, a.options.B, a.options.C, a.options.D].join(" ");
      for (let j = i + 1; j < pub.items.length; j += 1) {
        const b = pub.items[j];
        if (!b) continue;
        const textB = [b.stem, b.options.A, b.options.B, b.options.C, b.options.D].join(" ");
        expect(computeShingleJaccard(textA, textB)).toBeLessThan(0.75);
      }
    }
  });
});
