import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CCAR_F_ROADMAP_TOPICS } from "@/core/roadmap/topics";
import { extractWidgetRefsFromMdx, loadPublicCurriculum } from "@/curriculum/loader";
import { CONCEPT_IDS, CONCEPTS, MISCONCEPTION_IDS, MISCONCEPTIONS } from "@/curriculum/registries";
import { MAX_TUTOR_SNAPSHOT_TOKENS, runWidgetContractDryRun } from "@/widgets/contract";
import { getWidgetModule } from "@/widgets/registry";

const TOPIC_3_LESSON_IDS = [
  "lesson-3-1",
  "lesson-3-2",
  "lesson-3-3",
  "lesson-3-4",
  "lesson-3-5",
  "lesson-3-6",
] as const;

describe("Topic 3 (Domain 3 — Claude Code Configuration & Workflows) integrity", () => {
  it("loads all 6 verified Topic 3 Lessons matching roadmap slugs, reusing hook-lifecycle-sandbox for Lesson 3.5, and passing Widget dry-runs", async () => {
    const pub = await loadPublicCurriculum();
    const topic3 = pub.topics.find((t) => t.topicId === "topic-3-claude-code-workflows");
    expect(topic3?.status).toBe("verified");
    expect(topic3?.examDomain).toBe("D3");

    const roadmapTopic3 = CCAR_F_ROADMAP_TOPICS.find(
      (t) => t.topicId === "topic-3-claude-code-workflows",
    );
    expect(roadmapTopic3).toBeDefined();

    const registrySource = fs.readFileSync(
      path.resolve(process.cwd(), "src/features/lesson/server/lesson-registry.ts"),
      "utf8",
    );

    for (const lessonId of TOPIC_3_LESSON_IDS) {
      const lesson = pub.lessons.find((l) => l.lessonId === lessonId);
      const stub = roadmapTopic3?.lessons.find((l) => l.lessonId === lessonId);
      expect(lesson, `missing lesson ${lessonId}`).toBeDefined();
      expect(stub, `missing roadmap stub ${lessonId}`).toBeDefined();
      if (!lesson || !stub) continue;

      expect(lesson.status).toBe("verified");
      expect(lesson.slug).toBe(stub.slug);
      expect(lesson.widgetEngineId).toBe(stub.widgetEngineId);
      expect(registrySource, `${lessonId} missing from lesson-registry.ts`).toContain(
        `topic-3-claude-code-workflows/${lessonId}/meta`,
      );
      expect(lesson.runtimeNotes.length).toBeGreaterThanOrEqual(1);
      expect(lesson.runtimeNotes.every((rn) => rn.scope === "runtime-note")).toBe(true);
      expect(lesson.simplerViewMdx.trim().length).toBeGreaterThan(40);

      const refs = extractWidgetRefsFromMdx(lesson.lessonMdx);
      expect(refs.length, `${lessonId} needs >=3 WidgetRef pills`).toBeGreaterThanOrEqual(3);

      const widgetMod = getWidgetModule(lesson.widgetEngineId);
      expect(widgetMod, `engine ${lesson.widgetEngineId} not registered`).not.toBeNull();
      if (!widgetMod) continue;

      const dryRun = runWidgetContractDryRun(
        widgetMod.engine,
        lesson.widgetConfig.engineConfig,
        lesson.widgetConfig.goalSpec,
      );
      expect(dryRun.errors, `${lessonId} dry-run errors`).toEqual([]);
      expect(dryRun.passed).toBe(true);
      expect(dryRun.snapshotTokens.reset).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
      expect(dryRun.snapshotTokens.broken).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
      expect(dryRun.snapshotTokens.referenceFix).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    }

    const lesson35 = pub.lessons.find((l) => l.lessonId === "lesson-3-5");
    expect(lesson35?.widgetEngineId).toBe("hook-lifecycle-sandbox");
    const cfg35 = lesson35?.widgetConfig.engineConfig as { scenarioMode?: string };
    expect(cfg35.scenarioMode).toBe("enforcement-triad");
  });

  it("exposes 24 client-safe Topic 3 Test items with balanced option lengths and zero leaked key fields", async () => {
    const pub = await loadPublicCurriculum();
    const topic3Items = pub.items.filter((i) =>
      TOPIC_3_LESSON_IDS.includes(i.lessonId as (typeof TOPIC_3_LESSON_IDS)[number]),
    );
    expect(topic3Items).toHaveLength(24);
    for (const lessonId of TOPIC_3_LESSON_IDS) {
      expect(topic3Items.filter((i) => i.lessonId === lessonId)).toHaveLength(4);
    }
    for (const item of topic3Items) {
      expect(item.pool).toBe("test");
      expect(item.status).toBe("verified");
      expect("correctOption" in item).toBe(false);
      expect("winningRationale" in item).toBe(false);
      expect("distractorRationales" in item).toBe(false);
      expect("distractorMisconceptions" in item).toBe(false);

      const lengths = Object.values(item.options).map((opt) => opt.length);
      const minLen = Math.min(...lengths);
      const maxLen = Math.max(...lengths);
      expect(
        maxLen / minLen,
        `${item.itemId} option length ratio (${maxLen}/${minLen})`,
      ).toBeLessThanOrEqual(2.0);
    }
  });

  it("covers all 21 D3 Concepts, all 11 D3 Misconceptions (>=2x), all 7 archetypes, 6A/6B/6C/6D keys, balanced winner lengths, and zero 48-char rationale overlap with registries.ts", () => {
    const d3Concepts = CONCEPT_IDS.filter((id) => CONCEPTS[id].examDomain === "D3");
    const d3Mis = MISCONCEPTION_IDS.filter((code) => MISCONCEPTIONS[code].examDomain === "D3");
    const registriesRaw = fs.readFileSync(
      path.resolve(process.cwd(), "src/curriculum/registries.ts"),
      "utf8",
    );

    const script = `
      (async () => {
        const { loadFullCurriculum } = await import("./src/curriculum/keys-loader.ts");
        const full = await loadFullCurriculum();
        const topic3Keys = full.keys.filter((k) => k.itemId.startsWith("item-test-3-"));
        const itemById = new Map(full.items.map((i) => [i.itemId, i]));
        const letterCounts = { A: 0, B: 0, C: 0, D: 0 };
        const perLesson = {};
        const conceptHits = new Set();
        const misCounts = {};
        const archetypes = new Set();
        const rationalePrefixes = [];
        let winLenSum = 0;
        let distLenSum = 0;
        let distCount = 0;
        for (const k of topic3Keys) {
          letterCounts[k.correctOption] += 1;
          const lessonKey = k.itemId.slice(0, 13);
          perLesson[lessonKey] = perLesson[lessonKey] || [];
          perLesson[lessonKey].push(k.correctOption);
          conceptHits.add(k.primaryConceptId);
          for (const sec of k.secondaryConceptIds) conceptHits.add(sec);
          archetypes.add(k.distractorArchetype);
          for (const code of Object.values(k.distractorMisconceptions)) {
            misCounts[code] = (misCounts[code] || 0) + 1;
          }
          rationalePrefixes.push({ id: k.itemId, field: "win", prefix: k.winningRationale.slice(0, 48) });
          for (const opt of ["A", "B", "C", "D"]) {
            rationalePrefixes.push({ id: k.itemId, field: opt, prefix: k.distractorRationales[opt].slice(0, 48) });
          }
          const item = itemById.get(k.itemId);
          if (item) {
            winLenSum += item.options[k.correctOption].length;
            for (const opt of ["A", "B", "C", "D"]) {
              if (opt !== k.correctOption) {
                distLenSum += item.options[opt].length;
                distCount += 1;
              }
            }
          }
        }
        console.log(JSON.stringify({
          count: topic3Keys.length,
          letterCounts,
          perLesson,
          conceptHits: [...conceptHits],
          misCounts,
          archetypes: [...archetypes].sort(),
          rationalePrefixes,
          avgWinLen: winLenSum / Math.max(1, topic3Keys.length),
          avgDistLen: distLenSum / Math.max(1, distCount),
          missingSourceRefs: topic3Keys.filter((k) => k.sourceRefs.length === 0).map((k) => k.itemId),
        }));
      })();
    `;
    const stdout = execFileSync(
      "pnpm",
      ["exec", "tsx", "--conditions=react-server", "-e", script],
      { encoding: "utf8", cwd: process.cwd(), stdio: "pipe" },
    ).trim();
    const parsed = JSON.parse(stdout) as {
      count: number;
      letterCounts: Record<string, number>;
      perLesson: Record<string, string[]>;
      conceptHits: string[];
      misCounts: Record<string, number>;
      archetypes: string[];
      rationalePrefixes: { id: string; field: string; prefix: string }[];
      avgWinLen: number;
      avgDistLen: number;
      missingSourceRefs: string[];
    };

    expect(parsed.count).toBe(24);
    expect(parsed.missingSourceRefs).toEqual([]);
    expect(parsed.letterCounts).toEqual({ A: 6, B: 6, C: 6, D: 6 });
    for (const [lessonPrefix, letters] of Object.entries(parsed.perLesson)) {
      expect([...letters].sort(), lessonPrefix).toEqual(["A", "B", "C", "D"]);
    }
    for (const cid of d3Concepts) {
      expect(parsed.conceptHits, `missing concept ${cid}`).toContain(cid);
    }
    for (const code of d3Mis) {
      expect(parsed.misCounts[code] ?? 0, `misconception ${code} count`).toBeGreaterThanOrEqual(2);
    }
    expect(parsed.archetypes).toEqual(["DA-1", "DA-2", "DA-3", "DA-4", "DA-5", "DA-6", "DA-7"]);

    const lenRatio = parsed.avgWinLen / parsed.avgDistLen;
    expect(
      lenRatio,
      `winner/distractor avg len ratio ${lenRatio.toFixed(2)}`,
    ).toBeGreaterThanOrEqual(0.8);
    expect(lenRatio, `winner/distractor avg len ratio ${lenRatio.toFixed(2)}`).toBeLessThanOrEqual(
      1.3,
    );

    for (const entry of parsed.rationalePrefixes) {
      if (entry.prefix.length >= 25) {
        expect(
          registriesRaw.includes(entry.prefix),
          `${entry.id}.${entry.field} 48-char prefix overlaps registries.ts: "${entry.prefix}"`,
        ).toBe(false);
      }
    }
  });
});
