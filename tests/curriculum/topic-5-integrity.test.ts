import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CCAR_F_ROADMAP_TOPICS } from "@/core/roadmap/topics";
import { extractWidgetRefsFromMdx, loadPublicCurriculum } from "@/curriculum/loader";
import { CONCEPT_IDS, CONCEPTS, MISCONCEPTION_IDS, MISCONCEPTIONS } from "@/curriculum/registries";
import { MAX_TUTOR_SNAPSHOT_TOKENS, runWidgetContractDryRun } from "@/widgets/contract";
import { getWidgetModule } from "@/widgets/registry";

const TOPIC_5_LESSON_IDS = [
  "lesson-5-1",
  "lesson-5-2",
  "lesson-5-3",
  "lesson-5-4",
  "lesson-5-5",
  "lesson-5-6",
] as const;

describe("Topic 5 (Domain 5) — additive curriculum, widget & server-key integrity", () => {
  it("loads all 6 Topic 5 Lessons matching roadmap slugs, registered in Lesson workspace, with valid WidgetRef targets and Runtime Notes", async () => {
    const pub = await loadPublicCurriculum();
    const topic5 = pub.topics.find((t) => t.topicId === "topic-5-context-reliability");
    expect(topic5?.status).toBe("verified");
    expect(topic5?.examDomain).toBe("D5");

    const roadmapTopic5 = CCAR_F_ROADMAP_TOPICS.find(
      (t) => t.topicId === "topic-5-context-reliability",
    );
    expect(roadmapTopic5).toBeDefined();

    const registrySource = fs.readFileSync(
      path.resolve(process.cwd(), "src/features/lesson/server/lesson-registry.ts"),
      "utf8",
    );

    for (const lessonId of TOPIC_5_LESSON_IDS) {
      const lesson = pub.lessons.find((l) => l.lessonId === lessonId);
      const stub = roadmapTopic5?.lessons.find((l) => l.lessonId === lessonId);
      expect(lesson, `missing lesson ${lessonId}`).toBeDefined();
      expect(stub, `missing roadmap stub ${lessonId}`).toBeDefined();
      if (!lesson || !stub) continue;

      expect(lesson.status).toBe("verified");
      expect(lesson.slug).toBe(stub.slug);
      expect(lesson.widgetEngineId).toBe(stub.widgetEngineId);
      expect(registrySource, `${lessonId} missing from lesson-registry.ts`).toContain(
        `topic-5-context-reliability/${lessonId}/meta`,
      );
      expect(lesson.runtimeNotes.length).toBeGreaterThanOrEqual(1);
      expect(lesson.runtimeNotes.every((rn) => rn.scope === "runtime-note")).toBe(true);

      const refs = extractWidgetRefsFromMdx(lesson.lessonMdx);
      expect(refs.length).toBeGreaterThanOrEqual(3);

      const widgetMod = getWidgetModule(lesson.widgetEngineId);
      expect(widgetMod).not.toBeNull();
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
  });

  it("exposes 24 client-safe Topic 5 Test items (4 per Lesson) with zero leaked answer-key fields", async () => {
    const pub = await loadPublicCurriculum();
    const topic5Items = pub.items.filter((i) =>
      TOPIC_5_LESSON_IDS.includes(i.lessonId as (typeof TOPIC_5_LESSON_IDS)[number]),
    );
    expect(topic5Items).toHaveLength(24);
    for (const lessonId of TOPIC_5_LESSON_IDS) {
      expect(topic5Items.filter((i) => i.lessonId === lessonId)).toHaveLength(4);
    }
    for (const item of topic5Items) {
      expect(item.pool).toBe("test");
      expect(item.status).toBe("verified");
      expect("correctOption" in item).toBe(false);
      expect("winningRationale" in item).toBe(false);
      expect("distractorRationales" in item).toBe(false);
      expect("distractorMisconceptions" in item).toBe(false);
    }
  });

  it("covers all 20 D5 Concepts, all 8 D5 Misconceptions (>=2x), all 7 Distractor Archetypes, and balanced 6/6/6/6 keys", () => {
    const d5Concepts = CONCEPT_IDS.filter((id) => CONCEPTS[id].examDomain === "D5");
    const d5Mis = MISCONCEPTION_IDS.filter((code) => MISCONCEPTIONS[code].examDomain === "D5");

    const script = `
      (async () => {
        const { loadFullCurriculum } = await import("./src/curriculum/keys-loader.ts");
        const full = await loadFullCurriculum();
        const topic5Keys = full.keys.filter((k) => k.itemId.startsWith("item-test-5-"));
        const letterCounts = { A: 0, B: 0, C: 0, D: 0 };
        const conceptHits = new Set();
        const misCounts = {};
        const archetypes = new Set();
        for (const k of topic5Keys) {
          letterCounts[k.correctOption] += 1;
          conceptHits.add(k.primaryConceptId);
          for (const sec of k.secondaryConceptIds) conceptHits.add(sec);
          archetypes.add(k.distractorArchetype);
          for (const code of Object.values(k.distractorMisconceptions)) {
            misCounts[code] = (misCounts[code] || 0) + 1;
          }
        }
        console.log(JSON.stringify({
          count: topic5Keys.length,
          letterCounts,
          conceptHits: [...conceptHits],
          misCounts,
          archetypes: [...archetypes].sort(),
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
      conceptHits: string[];
      misCounts: Record<string, number>;
      archetypes: string[];
    };

    expect(parsed.count).toBe(24);
    expect(parsed.letterCounts).toEqual({ A: 6, B: 6, C: 6, D: 6 });
    for (const cid of d5Concepts) {
      expect(parsed.conceptHits, `missing concept ${cid}`).toContain(cid);
    }
    for (const code of d5Mis) {
      expect(parsed.misCounts[code] ?? 0, `misconception ${code} count`).toBeGreaterThanOrEqual(2);
    }
    expect(parsed.archetypes).toEqual(["DA-1", "DA-2", "DA-3", "DA-4", "DA-5", "DA-6", "DA-7"]);
  });
});
