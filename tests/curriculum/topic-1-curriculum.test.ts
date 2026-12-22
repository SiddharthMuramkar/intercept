import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { loadFullCurriculum } from "@/curriculum/keys-loader";
import { CONCEPTS, DISTRACTOR_ARCHETYPE_IDS, MISCONCEPTIONS } from "@/curriculum/registries";
import { runWidgetContractDryRun } from "@/widgets/contract";
import { getWidgetModule } from "@/widgets/registry";

const TOPIC_1_LESSONS = [
  "lesson-1-1",
  "lesson-1-2",
  "lesson-1-3",
  "lesson-1-4",
  "lesson-1-5",
  "lesson-1-6",
  "lesson-1-7",
] as const;

describe("Topic 1 (Agentic Architecture & Orchestration) complete curriculum coverage", () => {
  it("ships all 7 verified Lessons with registered Widgets, Break/Fix dry-runs, and dated Runtime Notes", async () => {
    const data = await loadFullCurriculum();
    for (const lessonId of TOPIC_1_LESSONS) {
      const lesson = data.lessons.find((l) => l.lessonId === lessonId);
      expect(lesson, lessonId).toBeDefined();
      expect(lesson?.status).toBe("verified");
      expect(lesson?.runtimeNotes.length).toBeGreaterThanOrEqual(1);
      expect(lesson?.widgetRefTargets.length).toBeGreaterThanOrEqual(2);

      const mod = lesson ? getWidgetModule(lesson.widgetEngineId) : null;
      expect(mod, `widget module for ${lessonId}`).not.toBeNull();
      if (lesson && mod) {
        const dryRun = runWidgetContractDryRun(
          mod.engine,
          lesson.widgetConfig.engineConfig,
          lesson.widgetConfig.goalSpec,
        );
        expect(dryRun.errors, `${lessonId} dry-run`).toEqual([]);
        expect(dryRun.passed).toBe(true);
      }
    }

    const lesson13 = data.lessons.find((l) => l.lessonId === "lesson-1-3");
    const taskAgentNote = lesson13?.runtimeNotes.find((n) => n.id === "RN-18");
    expect(taskAgentNote?.runtimeBehavior).toMatch(/Agent/);
    expect(taskAgentNote?.examTruth).toMatch(/Task/);
  });

  it("ships 28 balanced Test items covering every D1 Concept, all 7 Distractor Archetypes, and every D1 Misconception >= 2x", async () => {
    const data = await loadFullCurriculum();
    const topic1Ids = new Set<string>(TOPIC_1_LESSONS);
    const items = data.items.filter(
      (i) => i.pool === "test" && i.lessonId && topic1Ids.has(i.lessonId),
    );
    expect(items).toHaveLength(28);

    const letters = { A: 0, B: 0, C: 0, D: 0 };
    const archetypes = new Set<string>();
    const primaryConcepts = new Set<string>();
    const misconceptionHits = new Map<string, number>();

    for (const item of items) {
      const key = data.keyByItemId.get(item.itemId);
      expect(key, item.itemId).toBeDefined();
      if (!key) continue;
      letters[key.correctOption] += 1;
      archetypes.add(key.distractorArchetype);
      primaryConcepts.add(key.primaryConceptId);
      for (const code of Object.values(key.distractorMisconceptions)) {
        if (code) {
          misconceptionHits.set(code, (misconceptionHits.get(code) ?? 0) + 1);
        }
      }
      // Ensure winningRationale never opens verbatim with the Concept registry title
      const conceptTitle = CONCEPTS[key.primaryConceptId].title.toLowerCase();
      expect(
        key.winningRationale.toLowerCase().startsWith(conceptTitle.slice(0, 32)),
        `${item.itemId} winningRationale copies concept title prefix`,
      ).toBe(false);
    }

    // Exact 25% balance inside Topic 1 (7 each of A/B/C/D)
    expect(letters).toEqual({ A: 7, B: 7, C: 7, D: 7 });

    // Every distractor archetype represented
    for (const da of DISTRACTOR_ARCHETYPE_IDS) {
      expect(archetypes.has(da), `missing archetype ${da}`).toBe(true);
    }

    // Every D1 Concept covered as primary
    const d1ConceptIds = Object.values(CONCEPTS)
      .filter((c) => c.examDomain === "D1")
      .map((c) => c.id);
    for (const cId of d1ConceptIds) {
      expect(primaryConcepts.has(cId), `uncovered D1 concept ${cId}`).toBe(true);
    }

    // Every D1 Misconception hit at least twice across Topic 1 distractors
    const d1MisCodes = Object.values(MISCONCEPTIONS)
      .filter((m) => m.examDomain === "D1")
      .map((m) => m.code);
    for (const code of d1MisCodes) {
      expect(misconceptionHits.get(code) ?? 0, `D1 misconception ${code}`).toBeGreaterThanOrEqual(
        2,
      );
    }
  });
});
