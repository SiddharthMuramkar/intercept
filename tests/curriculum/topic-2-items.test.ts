import fs from "node:fs";
import path from "node:path";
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
import { engine as mcpInspectorEngine } from "@/widgets/engines/mcp-protocol-inspector/engine";
import { engine as toolWorkbenchEngine } from "@/widgets/engines/tool-schema-workbench/engine";

const TOPIC_2_ID = "topic-2-tool-design-mcp";
const TOPIC_2_LESSON_IDS = [
  "lesson-2-1",
  "lesson-2-2",
  "lesson-2-3",
  "lesson-2-4",
  "lesson-2-5",
] as const;

const ENGINES: Readonly<Record<string, WidgetEngine>> = {
  "tool-schema-workbench": toolWorkbenchEngine as unknown as WidgetEngine,
  "mcp-protocol-inspector": mcpInspectorEngine as unknown as WidgetEngine,
};

describe("Topic 2 Curriculum (Lessons 2.1–2.5, 2 Widget Engines, 20 Test Items)", () => {
  it("loads all 5 verified Topic 2 Lessons, dated Runtime Notes, and passes Widget dry-run contracts", async () => {
    const pub = await loadPublicCurriculum();
    const topic2 = pub.topics.find((t) => t.topicId === TOPIC_2_ID);
    expect(topic2).toBeDefined();
    expect(topic2?.status).toBe("verified");
    expect(topic2?.examDomain).toBe("D2");
    expect(topic2?.weightPercent).toBe(18);

    for (const lessonId of TOPIC_2_LESSON_IDS) {
      const lesson = pub.lessons.find((l) => l.lessonId === lessonId);
      expect(lesson, `missing ${lessonId}`).toBeDefined();
      if (!lesson) throw new Error(`Expected ${lessonId}`);
      expect(lesson.status).toBe("verified");
      expect(lesson.examDomain).toBe("D2");
      expect(lesson.widgetRefTargets.length).toBeGreaterThanOrEqual(2);
      expect(lesson.runtimeNotes.length).toBeGreaterThanOrEqual(1);
      for (const note of lesson.runtimeNotes) {
        expect(note.scope).toBe("runtime-note");
        expect(
          isAllowlistedSourceUrl(note.sourceUrl),
          `disallowed note URL ${note.sourceUrl}`,
        ).toBe(true);
      }

      const widgetEngine = ENGINES[lesson.widgetEngineId];
      if (!widgetEngine) throw new Error(`unmapped engine for ${lessonId}`);
      const dryRun = runWidgetContractDryRun(
        widgetEngine,
        lesson.widgetConfig.engineConfig,
        lesson.widgetConfig.goalSpec,
      );
      expect(dryRun.errors, `${lessonId} dry-run errors`).toEqual([]);
      expect(dryRun.passed).toBe(true);
      for (const tokens of Object.values(dryRun.snapshotTokens)) {
        expect(tokens).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
      }
    }

    const lesson23Notes = pub.lessons.find((l) => l.lessonId === "lesson-2-3")?.runtimeNotes ?? [];
    expect(
      lesson23Notes.some((n) => /400/.test(n.runtimeBehavior) && /5\.5/.test(n.runtimeBehavior)),
    ).toBe(true);
    const lesson24Notes = pub.lessons.find((l) => l.lessonId === "lesson-2-4")?.runtimeNotes ?? [];
    expect(
      lesson24Notes.some(
        (n) => /stateless/i.test(n.runtimeBehavior) && /2026-07-28/.test(n.runtimeBehavior),
      ),
    ).toBe(true);
  });

  it("verifies 20 original Topic 2 Test items with 5A/5B/5C/5D balance, balanced option lengths, full D2 coverage, and zero leaks", async () => {
    const pub = await loadPublicCurriculum();
    const full = await loadFullCurriculum();
    const registriesSource = fs.readFileSync(
      path.resolve(process.cwd(), "src/curriculum/registries.ts"),
      "utf8",
    );

    // Every Topic 2 key file starts with import "server-only"
    for (const lessonId of TOPIC_2_LESSON_IDS) {
      const keyPath = path.resolve(
        process.cwd(),
        `src/curriculum/keys/tests/${TOPIC_2_ID}/${lessonId}.ts`,
      );
      const firstLine = fs.readFileSync(keyPath, "utf8").split(/\r?\n/)[0]?.trim();
      expect(firstLine, `${lessonId} key file must open with server-only`).toMatch(
        /^import\s+["']server-only["'];?$/,
      );
    }

    const topic2Items = pub.items.filter(
      (i) =>
        i.pool === "test" &&
        TOPIC_2_LESSON_IDS.includes(i.lessonId as (typeof TOPIC_2_LESSON_IDS)[number]),
    );
    expect(topic2Items).toHaveLength(20);

    const publicHaystack = `${registriesSource}\n${JSON.stringify(topic2Items)}`;
    const counts = { A: 0, B: 0, C: 0, D: 0 };
    const coveredConcepts = new Set<string>();
    const coveredMisconceptions = new Set<string>();
    const coveredArchetypes = new Set<string>();

    let strictlyLongestCorrect = 0;
    let totalCorrectLen = 0;
    let totalDistractorLen = 0;

    for (const item of topic2Items) {
      expect(item.status).toBe("verified");
      expect("correctOption" in item).toBe(false);
      expect("winningRationale" in item).toBe(false);
      expect("distractorRationales" in item).toBe(false);
      expect("distractorMisconceptions" in item).toBe(false);
      expect(JSON.stringify(item)).not.toMatch(
        /\$\/MTok|per million tokens|cache_control|ttl:\s*["']1h["']|ITPM|OTPM/i,
      );

      const key = full.keyByItemId.get(item.itemId);
      if (!key) throw new Error(`missing key for ${item.itemId}`);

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

      // 48-char prefix overlap guard against registries.ts & public item text
      const winPrefix = key.winningRationale.slice(0, 48);
      expect(
        publicHaystack.includes(winPrefix),
        `48-char prefix leak for winningRationale on ${key.itemId}`,
      ).toBe(false);
      for (const letter of ["A", "B", "C", "D"] as const) {
        const rat = key.distractorRationales[letter];
        expect(rat.length).toBeGreaterThan(15);
        expect(
          publicHaystack.includes(rat.slice(0, 48)),
          `48-char prefix leak for distractorRationales.${letter} on ${key.itemId}`,
        ).toBe(false);
      }

      // Option-length balance check
      const correctLen = item.options[key.correctOption].length;
      const otherLens = (["A", "B", "C", "D"] as const)
        .filter((l) => l !== key.correctOption)
        .map((l) => item.options[l].length);
      totalCorrectLen += correctLen;
      totalDistractorLen += otherLens.reduce((a, b) => a + b, 0) / 3;
      if (otherLens.every((len) => correctLen > len)) {
        strictlyLongestCorrect += 1;
      }
    }

    expect(counts).toEqual({ A: 5, B: 5, C: 5, D: 5 });
    expect(strictlyLongestCorrect).toBeLessThanOrEqual(8);
    const meanCorrect = totalCorrectLen / 20;
    const meanDistractor = totalDistractorLen / 20;
    expect(meanCorrect / meanDistractor).toBeGreaterThan(0.8);
    expect(meanCorrect / meanDistractor).toBeLessThan(1.2);

    const d2Concepts = Object.values(CONCEPTS)
      .filter((c) => c.examDomain === "D2")
      .map((c) => c.id);
    for (const conceptId of d2Concepts) {
      expect(coveredConcepts.has(conceptId), `uncovered D2 concept ${conceptId}`).toBe(true);
    }
    const d2Mis = Object.values(MISCONCEPTIONS)
      .filter((m) => m.examDomain === "D2")
      .map((m) => m.code);
    for (const mis of d2Mis) {
      expect(coveredMisconceptions.has(mis), `uncovered D2 misconception ${mis}`).toBe(true);
    }
    expect(coveredArchetypes.size).toBeGreaterThanOrEqual(5);
  });
});
