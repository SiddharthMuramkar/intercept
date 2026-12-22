import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CCAR_F_ROADMAP_TOPICS } from "@/core/roadmap/topics";
import { extractWidgetRefsFromMdx, loadPublicCurriculum } from "@/curriculum/loader";
import {
  CONCEPTS,
  EXAM_SCENARIO_IDS,
  EXAM_SCENARIOS,
  WIDGET_ENGINE_IDS,
} from "@/curriculum/registries";
import { MAX_TUTOR_SNAPSHOT_TOKENS, runWidgetContractDryRun } from "@/widgets/contract";
import { getWidgetModule } from "@/widgets/registry";

const TOPIC_6_ID = "topic-6-exam-scenarios";
const TOPIC_6_LESSON_IDS = [
  "lesson-6-1",
  "lesson-6-2",
  "lesson-6-3",
  "lesson-6-4",
  "lesson-6-5",
  "lesson-6-6",
] as const;

describe("Topic 6 (The 6 Production Exam Scenarios) integrity & cross-domain synthesis", () => {
  it("loads all 6 verified synthesis Lessons matching roadmap stubs, registered in lesson-registry.ts, showcasing all 12 Widget engines, with over-indexed S4 & S6 depth and passing dry-runs", async () => {
    const pub = await loadPublicCurriculum();
    const topic6 = pub.topics.find((t) => t.topicId === TOPIC_6_ID);
    expect(topic6?.status).toBe("verified");
    expect(topic6?.examDomain).toBeNull();
    expect(topic6?.weightPercent).toBeNull();

    const roadmapTopic6 = CCAR_F_ROADMAP_TOPICS.find((t) => t.topicId === TOPIC_6_ID);
    expect(roadmapTopic6).toBeDefined();

    const registrySource = fs.readFileSync(
      path.resolve(process.cwd(), "src/features/lesson/server/lesson-registry.ts"),
      "utf8",
    );

    const referencedEngines = new Set<string>();
    const runtimeNoteIds = new Set<string>();
    const lessonLengths: Record<string, number> = {};

    for (let idx = 0; idx < TOPIC_6_LESSON_IDS.length; idx += 1) {
      const lessonId = TOPIC_6_LESSON_IDS[idx];
      const scenarioId = EXAM_SCENARIO_IDS[idx];
      if (!lessonId || !scenarioId) continue;
      const scenario = EXAM_SCENARIOS[scenarioId];
      const lesson = pub.lessons.find((l) => l.lessonId === lessonId);
      const stub = roadmapTopic6?.lessons.find((l) => l.lessonId === lessonId);

      expect(lesson, `missing lesson ${lessonId}`).toBeDefined();
      expect(stub, `missing roadmap stub ${lessonId}`).toBeDefined();
      if (!lesson || !stub) continue;

      expect(lesson.status).toBe("verified");
      expect(lesson.examDomain).toBeNull();
      expect(lesson.taskStatementId).toBeNull();
      expect(lesson.examScenarioId).toBe(scenarioId);
      expect(lesson.slug).toBe(stub.slug);
      expect(lesson.widgetEngineId).toBe(stub.widgetEngineId);
      expect(lesson.taskStatementIds.length).toBeGreaterThanOrEqual(
        scenario.mappedTaskStatements.length,
      );
      expect(registrySource, `${lessonId} missing from lesson-registry.ts`).toContain(
        `${TOPIC_6_ID}/${lessonId}/meta`,
      );

      expect(lesson.runtimeNotes.length).toBeGreaterThanOrEqual(1);
      for (const note of lesson.runtimeNotes) {
        expect(note.scope).toBe("runtime-note");
        expect(note.id).toMatch(/^RN-6\d{2}$/);
        expect(note.verifiedAt).toBe("2026-12-21");
        expect(runtimeNoteIds.has(note.id), `duplicate RN id ${note.id}`).toBe(false);
        runtimeNoteIds.add(note.id);
      }

      expect(lesson.simplerViewMdx.trim().length).toBeGreaterThan(250);
      const refs = extractWidgetRefsFromMdx(lesson.lessonMdx);
      expect(refs.length, `${lessonId} needs >=4 WidgetRef pills`).toBeGreaterThanOrEqual(4);

      lessonLengths[lessonId] = lesson.lessonMdx.length;
      referencedEngines.add(lesson.widgetEngineId);
      for (const engineId of WIDGET_ENGINE_IDS) {
        if (lesson.lessonMdx.includes(engineId)) {
          referencedEngines.add(engineId);
        }
      }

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

    // All 12 production Widget engines are composed/synthesized across Topic 6
    expect([...referencedEngines].sort()).toEqual([...WIDGET_ENGINE_IDS].sort());

    // Zero-sample Exam Scenarios (S4 = 6.4, S6 = 6.6) are explicitly over-indexed on depth
    const s1 = lessonLengths["lesson-6-1"] ?? 0;
    const s2 = lessonLengths["lesson-6-2"] ?? 0;
    const s3 = lessonLengths["lesson-6-3"] ?? 0;
    const s5 = lessonLengths["lesson-6-5"] ?? 0;
    const avgSampled = (s1 + s2 + s3 + s5) / 4;
    expect(lessonLengths["lesson-6-4"] ?? 0).toBeGreaterThan(avgSampled * 1.25);
    expect(lessonLengths["lesson-6-6"] ?? 0).toBeGreaterThan(avgSampled * 1.25);

    const lesson64 = pub.lessons.find((l) => l.lessonId === "lesson-6-4");
    const lesson66 = pub.lessons.find((l) => l.lessonId === "lesson-6-6");
    expect(lesson64?.runtimeNotes.length ?? 0).toBeGreaterThanOrEqual(2);
    expect(lesson66?.runtimeNotes.length ?? 0).toBeGreaterThanOrEqual(2);
  });

  it("exposes 24 client-safe Topic 6 Test items (4 per Lesson) with balanced per-item option lengths and zero leaked key fields", async () => {
    const pub = await loadPublicCurriculum();
    const topic6Items = pub.items.filter((i) =>
      TOPIC_6_LESSON_IDS.includes(i.lessonId as (typeof TOPIC_6_LESSON_IDS)[number]),
    );
    expect(topic6Items).toHaveLength(24);
    for (const lessonId of TOPIC_6_LESSON_IDS) {
      const lessonItems = topic6Items.filter((i) => i.lessonId === lessonId);
      expect(lessonItems).toHaveLength(4);
      const scenarioIndex = TOPIC_6_LESSON_IDS.indexOf(lessonId);
      const expectedScenario = EXAM_SCENARIO_IDS[scenarioIndex];
      for (const item of lessonItems) {
        expect(item.scenarioId).toBe(expectedScenario);
      }
    }
    for (const item of topic6Items) {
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
      ).toBeLessThanOrEqual(1.85);
    }
  });

  it("enforces server-only guards, 6A/6B/6C/6D key balance, zero consecutive duplicates, ~1.0 winner length ratio, cross-domain coverage, all 7 archetypes, >=2 sourceRefs, and zero 48-char overlaps", () => {
    for (const lessonId of TOPIC_6_LESSON_IDS) {
      const keyPath = path.resolve(
        process.cwd(),
        `src/curriculum/keys/tests/${TOPIC_6_ID}/${lessonId}.ts`,
      );
      const firstLine = fs.readFileSync(keyPath, "utf8").split(/\r?\n/, 1)[0]?.trim();
      expect(firstLine, `${lessonId} key file must start with import "server-only";`).toBe(
        'import "server-only";',
      );
    }

    const registriesRaw = fs.readFileSync(
      path.resolve(process.cwd(), "src/curriculum/registries.ts"),
      "utf8",
    );

    const script = `
      (async () => {
        const { loadFullCurriculum } = await import("./src/curriculum/keys-loader.ts");
        const full = await loadFullCurriculum();
        const topic6Keys = full.keys
          .filter((k) => k.itemId.startsWith("item-test-6-"))
          .sort((a, b) => a.itemId.localeCompare(b.itemId));
        const itemById = new Map(full.items.map((i) => [i.itemId, i]));
        const letterCounts = { A: 0, B: 0, C: 0, D: 0 };
        const perLesson = {};
        const domainsByLesson = {};
        const allDomains = new Set();
        const misCodes = new Set();
        const archetypes = new Set();
        const sequence = [];
        const rationalePrefixes = [];
        const publicTexts = [];
        let winLenSum = 0;
        let distLenSum = 0;
        let distCount = 0;
        for (const k of topic6Keys) {
          letterCounts[k.correctOption] += 1;
          sequence.push(k.correctOption);
          const lessonKey = k.itemId.slice(0, 13);
          perLesson[lessonKey] = perLesson[lessonKey] || [];
          perLesson[lessonKey].push(k.correctOption);
          domainsByLesson[lessonKey] = domainsByLesson[lessonKey] || [];
          domainsByLesson[lessonKey].push(k.examDomain);
          allDomains.add(k.examDomain);
          archetypes.add(k.distractorArchetype);
          for (const code of Object.values(k.distractorMisconceptions)) {
            misCodes.add(code);
          }
          rationalePrefixes.push({ id: k.itemId, field: "win", prefix: k.winningRationale.slice(0, 48) });
          for (const opt of ["A", "B", "C", "D"]) {
            rationalePrefixes.push({ id: k.itemId, field: opt, prefix: k.distractorRationales[opt].slice(0, 48) });
          }
          const item = itemById.get(k.itemId);
          if (item) {
            publicTexts.push(item.scenarioBrief, item.stem, item.options.A, item.options.B, item.options.C, item.options.D);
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
          count: topic6Keys.length,
          letterCounts,
          sequence,
          perLesson,
          domainsByLesson,
          allDomains: [...allDomains].sort(),
          secondaryConcepts: topic6Keys.map((k) => ({ id: k.itemId, sec: k.secondaryConceptIds })),
          misCount: misCodes.size,
          archetypes: [...archetypes].sort(),
          rationalePrefixes,
          publicJoined: publicTexts.join("\\n"),
          avgWinLen: winLenSum / Math.max(1, topic6Keys.length),
          avgDistLen: distLenSum / Math.max(1, distCount),
          shortSourceRefs: topic6Keys.filter((k) => k.sourceRefs.length < 2).map((k) => k.itemId),
          wrongVerifiedAt: topic6Keys.filter((k) => k.verifiedAt !== "2026-12-21").map((k) => k.itemId),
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
      sequence: string[];
      perLesson: Record<string, string[]>;
      domainsByLesson: Record<string, string[]>;
      allDomains: string[];
      secondaryConcepts: { id: string; sec: string[] }[];
      misCount: number;
      archetypes: string[];
      rationalePrefixes: { id: string; field: string; prefix: string }[];
      publicJoined: string;
      avgWinLen: number;
      avgDistLen: number;
      shortSourceRefs: string[];
      wrongVerifiedAt: string[];
    };

    expect(parsed.count).toBe(24);
    expect(parsed.shortSourceRefs).toEqual([]);
    expect(parsed.wrongVerifiedAt).toEqual([]);
    expect(parsed.letterCounts).toEqual({ A: 6, B: 6, C: 6, D: 6 });

    for (const [lessonPrefix, letters] of Object.entries(parsed.perLesson)) {
      expect([...letters].sort(), lessonPrefix).toEqual(["A", "B", "C", "D"]);
    }
    for (let i = 1; i < parsed.sequence.length; i += 1) {
      expect(parsed.sequence[i], `consecutive duplicate correctOption at index ${i}`).not.toBe(
        parsed.sequence[i - 1],
      );
    }

    // Cross-domain synthesis: every scenario spans >=2 Exam Domains; all 5 domains represented
    expect(parsed.allDomains).toEqual(["D1", "D2", "D3", "D4", "D5"]);
    for (const [lessonPrefix, domains] of Object.entries(parsed.domainsByLesson)) {
      expect(
        new Set(domains).size,
        `${lessonPrefix} should span >=2 Exam Domains`,
      ).toBeGreaterThanOrEqual(2);
    }
    for (const entry of parsed.secondaryConcepts) {
      expect(entry.sec.length, `${entry.id} needs >=1 secondary Concept`).toBeGreaterThanOrEqual(1);
      for (const cid of entry.sec) {
        expect(cid in CONCEPTS, `unknown concept ${cid}`).toBe(true);
      }
    }

    expect(parsed.misCount).toBeGreaterThanOrEqual(15);
    expect(parsed.archetypes).toEqual(["DA-1", "DA-2", "DA-3", "DA-4", "DA-5", "DA-6", "DA-7"]);

    const lenRatio = parsed.avgWinLen / parsed.avgDistLen;
    expect(
      lenRatio,
      `winner/distractor avg len ratio ${lenRatio.toFixed(2)}`,
    ).toBeGreaterThanOrEqual(0.88);
    expect(lenRatio, `winner/distractor avg len ratio ${lenRatio.toFixed(2)}`).toBeLessThanOrEqual(
      1.15,
    );

    for (const entry of parsed.rationalePrefixes) {
      if (entry.prefix.length >= 25) {
        expect(
          registriesRaw.includes(entry.prefix),
          `${entry.id}.${entry.field} 48-char prefix overlaps registries.ts: "${entry.prefix}"`,
        ).toBe(false);
        expect(
          parsed.publicJoined.includes(entry.prefix),
          `${entry.id}.${entry.field} 48-char prefix overlaps public items: "${entry.prefix}"`,
        ).toBe(false);
      }
    }
  });
});
