import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { loadFullCurriculum } from "@/curriculum/keys-loader";
import { loadPublicCurriculum } from "@/curriculum/loader";
import { CONCEPTS, isAllowlistedSourceUrl, MISCONCEPTIONS } from "@/curriculum/registries";
import {
  MAX_TUTOR_SNAPSHOT_TOKENS,
  runWidgetContractDryRun,
  type WidgetEngine,
} from "@/widgets/contract";
import { engine as batchEngine } from "@/widgets/engines/batch-vs-realtime-calculator/engine";
import { engine as comparatorEngine } from "@/widgets/engines/prompt-output-comparator/engine";
import { engine as schemaEngine } from "@/widgets/engines/schema-retry-pipeline/engine";

const TOPIC_4_ID = "topic-4-prompt-structured-output";
const TOPIC_4_LESSON_IDS = [
  "lesson-4-1",
  "lesson-4-2",
  "lesson-4-3",
  "lesson-4-4",
  "lesson-4-5",
  "lesson-4-6",
] as const;

const ENGINES: Readonly<Record<string, WidgetEngine>> = {
  "prompt-output-comparator": comparatorEngine as unknown as WidgetEngine,
  "schema-retry-pipeline": schemaEngine as unknown as WidgetEngine,
  "batch-vs-realtime-calculator": batchEngine as unknown as WidgetEngine,
};

describe("Topic 4 Curriculum (Lessons 4.1–4.6, 3 Widget Engines, 24 Test Items)", () => {
  it("loads all 6 verified Topic 4 Lessons and passes Widget dry-run contracts on every Lesson config", async () => {
    const pub = await loadPublicCurriculum();
    const topic4 = pub.topics.find((t) => t.topicId === TOPIC_4_ID);
    expect(topic4).toBeDefined();
    expect(topic4?.status).toBe("verified");
    expect(topic4?.examDomain).toBe("D4");
    expect(topic4?.weightPercent).toBe(20);

    for (const lessonId of TOPIC_4_LESSON_IDS) {
      const lesson = pub.lessons.find((l) => l.lessonId === lessonId);
      expect(lesson, `missing ${lessonId}`).toBeDefined();
      expect(lesson?.status).toBe("verified");
      expect(lesson?.examDomain).toBe("D4");
      expect(lesson?.widgetRefTargets.length).toBeGreaterThanOrEqual(2);
      expect(lesson?.runtimeNotes.length).toBeGreaterThanOrEqual(1);
      for (const note of lesson?.runtimeNotes ?? []) {
        expect(note.scope).toBe("runtime-note");
        expect(isAllowlistedSourceUrl(note.sourceUrl)).toBe(true);
      }

      if (!lesson) {
        throw new Error(`Expected ${lessonId} to be loaded`);
      }
      const engine = ENGINES[lesson.widgetEngineId];
      if (!engine) {
        throw new Error(`unmapped engine for ${lessonId}`);
      }
      const dryRun = runWidgetContractDryRun(
        engine,
        lesson.widgetConfig.engineConfig,
        lesson.widgetConfig.goalSpec,
      );
      expect(dryRun.errors, `${lessonId} dry-run errors`).toEqual([]);
      expect(dryRun.passed).toBe(true);
      for (const tokens of Object.values(dryRun.snapshotTokens)) {
        expect(tokens).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
      }
    }

    // Lesson 4.2 and 4.6 explicitly cover adaptive vs manual extended thinking Runtime Notes
    const lesson42Notes = pub.lessons.find((l) => l.lessonId === "lesson-4-2")?.runtimeNotes ?? [];
    const lesson46Notes = pub.lessons.find((l) => l.lessonId === "lesson-4-6")?.runtimeNotes ?? [];
    expect(lesson42Notes.some((n) => /adaptive/i.test(n.runtimeBehavior))).toBe(true);
    expect(lesson46Notes.some((n) => /adaptive/i.test(n.runtimeBehavior))).toBe(true);
  });

  it("verifies 24 original sanitized Topic 4 Test items with balanced A/B/C/D keys, full D4 concept & MIS-* coverage, and zero §17 math", async () => {
    const pub = await loadPublicCurriculum();
    const full = await loadFullCurriculum();

    const topic4Items = pub.items.filter(
      (i) =>
        i.pool === "test" &&
        TOPIC_4_LESSON_IDS.includes(i.lessonId as (typeof TOPIC_4_LESSON_IDS)[number]),
    );
    expect(topic4Items).toHaveLength(24);

    // Client-safe public payload carries zero key fields
    for (const item of topic4Items) {
      expect(item.status).toBe("verified");
      expect("correctOption" in item).toBe(false);
      expect("winningRationale" in item).toBe(false);
      expect("distractorRationales" in item).toBe(false);
      expect("distractorMisconceptions" in item).toBe(false);
      const serialized = JSON.stringify(item);
      expect(serialized).not.toMatch(
        /\$\/MTok|per million tokens|cache_control|ttl:\s*["']1h["']|ITPM|OTPM/i,
      );
    }

    const topic4Keys = topic4Items.map((i) => {
      const key = full.keyByItemId.get(i.itemId);
      if (!key) {
        throw new Error(`missing key for ${i.itemId}`);
      }
      return key;
    });

    // Exact 6/6/6/6 (25%) balance across Topic 4
    const counts = { A: 0, B: 0, C: 0, D: 0 };
    const coveredConcepts = new Set<string>();
    const coveredMisconceptions = new Set<string>();
    const coveredArchetypes = new Set<string>();

    for (const key of topic4Keys) {
      counts[key.correctOption] += 1;
      expect(key.sourceRefs.length).toBeGreaterThanOrEqual(1);
      for (const ref of key.sourceRefs) {
        expect(isAllowlistedSourceUrl(ref), `disallowed ref ${ref} on ${key.itemId}`).toBe(true);
      }
      coveredConcepts.add(key.primaryConceptId);
      for (const sec of key.secondaryConceptIds) {
        coveredConcepts.add(sec);
      }
      coveredArchetypes.add(key.distractorArchetype);
      for (const mis of Object.values(key.distractorMisconceptions)) {
        if (mis) coveredMisconceptions.add(mis);
      }
      for (const letter of ["A", "B", "C", "D"] as const) {
        expect(key.distractorRationales[letter].length).toBeGreaterThan(15);
      }
    }

    expect(counts).toEqual({ A: 6, B: 6, C: 6, D: 6 });

    // Every Domain 4 concept and misconception is exercised
    const d4Concepts = Object.values(CONCEPTS)
      .filter((c) => c.examDomain === "D4")
      .map((c) => c.id);
    for (const conceptId of d4Concepts) {
      expect(coveredConcepts.has(conceptId), `uncovered D4 concept ${conceptId}`).toBe(true);
    }
    const d4Mis = Object.values(MISCONCEPTIONS)
      .filter((m) => m.examDomain === "D4")
      .map((m) => m.code);
    for (const mis of d4Mis) {
      expect(coveredMisconceptions.has(mis), `uncovered D4 misconception ${mis}`).toBe(true);
    }

    // Diverse Distractor Archetypes used across Topic 4
    expect(coveredArchetypes.size).toBeGreaterThanOrEqual(5);

    // Every Topic 4 lesson has 4 items with <=2 identical keys
    for (const lessonId of TOPIC_4_LESSON_IDS) {
      const lessonKeys = topic4Items
        .filter((i) => i.lessonId === lessonId)
        .map((i) => {
          const key = full.keyByItemId.get(i.itemId);
          if (!key) {
            throw new Error(`missing key for ${i.itemId}`);
          }
          return key;
        });
      expect(lessonKeys).toHaveLength(4);
      const localCounts = { A: 0, B: 0, C: 0, D: 0 };
      for (const k of lessonKeys) {
        localCounts[k.correctOption] += 1;
      }
      for (const n of Object.values(localCounts)) {
        expect(n).toBeLessThanOrEqual(2);
      }
    }
  });
});
