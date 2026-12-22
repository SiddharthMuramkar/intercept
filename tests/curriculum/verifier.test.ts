import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import type { FullCurriculumDataset } from "@/curriculum/keys-loader";
import {
  CONCEPT_IDS,
  CONCEPTS,
  EXAM_SCENARIO_IDS,
  EXAM_SCENARIOS,
  type ExamDomainId,
  type LESSON_IDS,
  MISCONCEPTION_IDS,
  MISCONCEPTIONS,
  MOCK_BLOCK_DOMAIN_BUDGETS,
  type MockBlockId,
  TASK_STATEMENT_IDS,
  TASK_STATEMENTS,
  TOPIC_IDS,
  TOPICS_CATALOG,
  WIDGET_ENGINE_IDS,
  type WidgetEngineId,
} from "@/curriculum/registries";
import type {
  AssessmentItemKey,
  AssessmentItemPublic,
  LessonPublic,
  OptionLetter,
  TopicPublic,
} from "@/curriculum/schema";
import {
  computeShingleJaccard,
  scanBuildArtifactsForKeyLeakage,
  scanSourceForKeyLeakage,
  simulateComplementaryMockPairings,
  validateMockSittingAllocation,
  verifyCurriculum,
} from "@/curriculum/verifier";
import { TutorWidgetCommandSchema, type WidgetEngine } from "@/widgets/contract";

function must<T>(value: T | undefined, label: string): T {
  if (value === undefined) {
    throw new Error(`Unexpected undefined value in test fixture: ${label}`);
  }
  return value;
}

function makeSyntheticWidgetEngine(
  kind: WidgetEngineId,
): WidgetEngine<{ id: string }, { broken: boolean }> {
  return {
    kind,
    configSchema: z.object({ id: z.string() }),
    commandSchema: TutorWidgetCommandSchema,
    init(_cfg, presetId = "reset") {
      return { broken: presetId === "broken" };
    },
    reduce(state) {
      return state;
    },
    applyTutorCommand(state, cmd, cfg) {
      if (cmd.type === "loadPreset") {
        if (!["reset", "broken", "reference_fix"].includes(cmd.presetId)) {
          return { nextState: state, label: "Invalid", applied: false, reason: "Unknown preset" };
        }
        return { nextState: this.init(cfg, cmd.presetId), label: cmd.presetId, applied: true };
      }
      return { nextState: state, label: "No-op", applied: false };
    },
    serializeForTutor(state, cfg, mode) {
      return {
        widgetId: cfg.id,
        engineKind: kind,
        mode,
        stepIndex: 0,
        totalSteps: 2,
        activePreset: state.broken ? "broken" : "reference_fix",
        simplerViewActive: false,
        summary: `Engine ${kind} state broken=${String(state.broken)}`,
        metrics: { broken: state.broken },
        brokenInvariants: state.broken ? [{ code: "BROKEN", message: "Invariant violated" }] : [],
        diffFromInitial: [],
        recentActions: [],
        tutorPolicy: mode === "lesson" ? "full-coaching" : "disabled",
      };
    },
    evaluateGoal(state) {
      return {
        passed: !state.broken,
        score: state.broken ? 0 : 1,
        diagnostics: [state.broken ? "Broken preset fails" : "Fixed preset passes"],
      };
    },
    describeForA11y(state) {
      return `Synthetic ${kind} accessibility summary broken=${String(state.broken)}.`;
    },
    listValidTargets() {
      return {
        nodeIds: ["n1"],
        fileIds: ["f1.ts"],
        presetIds: ["reset", "broken", "reference_fix"],
        maxStepIndex: 1,
      };
    },
  };
}

function buildCompleteReleaseFixture(): {
  dataset: FullCurriculumDataset;
  widgetEngines: Map<WidgetEngineId, WidgetEngine>;
} {
  const letters: readonly OptionLetter[] = ["A", "B", "C", "D"];
  const topics: TopicPublic[] = TOPIC_IDS.map((topicId) => {
    const t = TOPICS_CATALOG[topicId];
    return {
      topicId,
      sortOrder: t.sortOrder,
      slug: t.slug,
      title: t.title,
      subtitle: `Verified subtitle for ${t.title} covering architectural decisions.`,
      examDomain: t.examDomain,
      weightPercent: t.weightPercent,
      lessonIds: [...t.lessonIds],
      blueprintVersion: "1.2",
      status: "verified",
    };
  });

  const items: AssessmentItemPublic[] = [];
  const keys: AssessmentItemKey[] = [];
  const lessons: LessonPublic[] = [];

  const conceptsByDomain = new Map<ExamDomainId, (typeof CONCEPT_IDS)[number][]>();
  const misByDomain = new Map<ExamDomainId, (typeof MISCONCEPTION_IDS)[number][]>();
  for (const cId of CONCEPT_IDS) {
    const dom = CONCEPTS[cId].examDomain;
    const arr = conceptsByDomain.get(dom) ?? [];
    arr.push(cId);
    conceptsByDomain.set(dom, arr);
  }
  for (const mCode of MISCONCEPTION_IDS) {
    const dom = MISCONCEPTIONS[mCode].examDomain;
    const arr = misByDomain.get(dom) ?? [];
    arr.push(mCode);
    misByDomain.set(dom, arr);
  }

  const conceptCursor = new Map<ExamDomainId, number>();
  const misCursor = new Map<ExamDomainId, number>();
  let globalIdx = 0;

  const nextConceptForDomain = (dom: ExamDomainId) => {
    const list = must(conceptsByDomain.get(dom), `concepts for ${dom}`);
    const cur = conceptCursor.get(dom) ?? 0;
    conceptCursor.set(dom, cur + 1);
    return must(list[cur % list.length], `concept at ${cur}`);
  };

  const nextMisForDomain = (dom: ExamDomainId) => {
    const list = must(misByDomain.get(dom), `misconceptions for ${dom}`);
    const cur = misCursor.get(dom) ?? 0;
    misCursor.set(dom, cur + 1);
    return must(list[cur % list.length], `misconception at ${cur}`);
  };

  const pushItem = (params: {
    itemId: string;
    pool: "test" | "drill" | "mock";
    lessonId?: (typeof LESSON_IDS)[number];
    scenarioId: (typeof EXAM_SCENARIO_IDS)[number];
    mockBlock?: MockBlockId;
    examDomain: ExamDomainId;
    taskStatementId?: (typeof TASK_STATEMENT_IDS)[number];
    letterIdx: number;
  }) => {
    globalIdx += 1;
    const uniqueToken = `uniqalpha${globalIdx} uniqbeta${globalIdx * 7} uniqgamma${globalIdx * 13} uniqdelta${globalIdx * 19} uniqeps${globalIdx * 23}`;
    const correctOption = must(letters[params.letterIdx % 4], "correctOption");
    const wrongOption = must(letters[(params.letterIdx + 1) % 4], "wrongOption");
    const primaryConceptId = nextConceptForDomain(params.examDomain);
    const taskStatementId =
      params.taskStatementId ?? must(CONCEPTS[primaryConceptId].taskStatementIds[0], "tsId");
    const misCode = nextMisForDomain(params.examDomain);

    items.push({
      itemId: params.itemId,
      pool: params.pool,
      ...(params.lessonId ? { lessonId: params.lessonId } : {}),
      scenarioId: params.scenarioId,
      ...(params.mockBlock ? { mockBlock: params.mockBlock } : {}),
      scenarioBrief: `Production architecture brief ${uniqueToken} in scenario ${params.scenarioId}.`,
      stem: `Engineering incident stem ${uniqueToken} requiring an architectural decision for task ${taskStatementId}?`,
      options: {
        A: `Option alpha architectural proposal ${uniqueToken} choice one for domain ${params.examDomain}.`,
        B: `Option bravo architectural proposal ${uniqueToken} choice two for domain ${params.examDomain}.`,
        C: `Option charlie architectural proposal ${uniqueToken} choice three for domain ${params.examDomain}.`,
        D: `Option delta architectural proposal ${uniqueToken} choice four for domain ${params.examDomain}.`,
      },
      status: "verified",
      contentVersion: 1,
      blueprintVersion: "1.2",
    });

    keys.push({
      itemId: params.itemId,
      correctOption,
      winningRationale: `Authoritative winning rationale ${uniqueToken} proving why option ${correctOption} satisfies CCAR-F v1.2.`,
      distractorRationales: {
        A: `Detailed rationale for option A on ${params.itemId} referencing ${uniqueToken}.`,
        B: `Detailed rationale for option B on ${params.itemId} referencing ${uniqueToken}.`,
        C: `Detailed rationale for option C on ${params.itemId} referencing ${uniqueToken}.`,
        D: `Detailed rationale for option D on ${params.itemId} referencing ${uniqueToken}.`,
      },
      distractorArchetype: "DA-1",
      distractorMisconceptions: {
        [wrongOption]: misCode,
      },
      primaryConceptId,
      secondaryConceptIds: [],
      taskStatementId,
      examDomain: params.examDomain,
      sourceRefs: ["https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons"],
      verifiedAt: "2026-12-21",
    });
  };

  let lessonGlobal = 0;
  for (const topicId of TOPIC_IDS) {
    const topicMeta = TOPICS_CATALOG[topicId];
    topicMeta.lessonIds.forEach((lessonId, idx) => {
      lessonGlobal += 1;
      const isTopic6 = topicId === "topic-6-exam-scenarios";
      const tsId = isTopic6 ? null : must(TASK_STATEMENT_IDS[lessonGlobal - 1], "tsId");
      const examDomain = isTopic6 || !tsId ? null : TASK_STATEMENTS[tsId].examDomain;
      const scenarioId = isTopic6
        ? must(EXAM_SCENARIO_IDS[idx], "scenarioId")
        : must(EXAM_SCENARIO_IDS[lessonGlobal % 6], "scenarioId");
      const engineId = must(
        WIDGET_ENGINE_IDS[(lessonGlobal - 1) % WIDGET_ENGINE_IDS.length],
        "engineId",
      );
      const testItemIds: string[] = [];

      for (let q = 0; q < 4; q += 1) {
        const itemId = `item-test-${topicMeta.sortOrder}-${idx + 1}-0${q + 1}`;
        testItemIds.push(itemId);
        const primaryDomains = EXAM_SCENARIOS[scenarioId].primaryDomains;
        const itemDomain: ExamDomainId =
          examDomain ?? must(primaryDomains[q % primaryDomains.length], "itemDomain");
        pushItem({
          itemId,
          pool: "test",
          lessonId,
          scenarioId,
          examDomain: itemDomain,
          ...(tsId ? { taskStatementId: tsId } : {}),
          letterIdx: q,
        });
      }

      lessons.push({
        lessonId,
        topicId,
        sortOrder: idx + 1,
        slug: `slug-${lessonId}`,
        title: `Verified Lesson Title for ${lessonId}`,
        subtitle: `Architectural walkthrough subtitle for ${lessonId} covering CCAR-F v1.2.`,
        estimatedMinutes: 8,
        examDomain,
        taskStatementId: tsId,
        taskStatementIds: tsId
          ? [tsId]
          : [...EXAM_SCENARIOS[scenarioId].mappedTaskStatements.slice(0, 2)],
        examScenarioId: scenarioId,
        primaryConceptIds: [must(CONCEPT_IDS[(lessonGlobal - 1) % CONCEPT_IDS.length], "concept")],
        widgetEngineId: engineId,
        testItemIds,
        blueprintVersion: "1.2",
        contentVersion: 1,
        status: "verified",
        widgetConfig: {
          widgetId: `widget-${lessonId}`,
          engineId,
          title: `Widget for ${lessonId}`,
          simplerViewSummary: `Simplified summary for ${lessonId} showing core controls.`,
          presets: [
            { id: "reset", label: "Reset", description: "Baseline preset" },
            { id: "broken", label: "Broken", description: "Broken state preset" },
            { id: "reference_fix", label: "Reference Fix", description: "Fixed state preset" },
          ],
          goalSpec: {
            id: `goal-${lessonId}`,
            title: `Fix ${lessonId}`,
            prompt: `Repair the broken state in ${lessonId}.`,
            successCriteriaSummary: `Passes deterministic checks in ${lessonId}.`,
            checks: [{ code: "PASS", description: "Passes goal check" }],
          },
          crossLinkTargets: { nodeIds: ["n1"], fileIds: ["f1.ts"], stepCount: 2 },
          engineConfig: { id: `widget-${lessonId}` },
        },
        lessonMdx: `## Architectural Overview for ${lessonId}\n\nInspect <WidgetRef kind="node" id="n1">Primary Node</WidgetRef> and <WidgetRef kind="preset" presetId="broken">Broken Preset</WidgetRef> to validate the CCAR-F v1.2 behavior thoroughly.`,
        simplerViewMdx: `## Everyday Analogy for ${lessonId}\n\nThink of this lesson like a clear checklist where every single step is verified before continuing to the next stage.`,
        runtimeNotes: [],
        widgetRefTargets: [
          { kind: "node", id: "n1", label: "Primary Node" },
          { kind: "preset", presetId: "broken", label: "Broken Preset" },
        ],
      });
    });
  }

  let drillIdx = 0;
  for (const sId of EXAM_SCENARIO_IDS) {
    const domains: readonly ExamDomainId[] = ["D1", "D2", "D3", "D4", "D5"];
    for (let i = 1; i <= 15; i += 1) {
      drillIdx += 1;
      const dom = must(domains[(drillIdx - 1) % domains.length], "drill domain");
      pushItem({
        itemId: `item-drill-${sId.toLowerCase()}-${String(i).padStart(2, "0")}`,
        pool: "drill",
        scenarioId: sId,
        examDomain: dom,
        letterIdx: drillIdx,
      });
    }
  }

  let mockIdx = 0;
  for (const sId of EXAM_SCENARIO_IDS) {
    const scenario = EXAM_SCENARIOS[sId];
    for (const block of scenario.allowedMockBlocks) {
      const halfTag = block.endsWith("half1") ? "h1" : "h2";
      const budget = MOCK_BLOCK_DOMAIN_BUDGETS[block];
      let seq = 0;
      for (const dom of ["D1", "D2", "D3", "D4", "D5"] as const) {
        for (let k = 0; k < budget[dom]; k += 1) {
          seq += 1;
          mockIdx += 1;
          pushItem({
            itemId: `item-mock-${sId.toLowerCase()}-${halfTag}-${String(seq).padStart(2, "0")}`,
            pool: "mock",
            scenarioId: sId,
            mockBlock: block,
            examDomain: dom,
            letterIdx: mockIdx,
          });
        }
      }
    }
  }

  const keyByItemId = new Map(keys.map((k) => [k.itemId, k]));
  const widgetEngines = new Map<WidgetEngineId, WidgetEngine>(
    WIDGET_ENGINE_IDS.map((id) => [id, makeSyntheticWidgetEngine(id)]),
  );

  return {
    dataset: {
      rootDir: process.cwd(),
      topics,
      lessons,
      items,
      itemFiles: [{ filePath: "synthetic-items.ts", items }],
      keys,
      keyFiles: [{ filePath: "synthetic-keys.ts", items: keys }],
      keyByItemId,
    },
    widgetEngines,
  };
}

describe("Curriculum Verification Engine (`curriculum:verify`)", () => {
  it("computes exact 5-word shingle Jaccard math at 0.75 vs 11/15 (0.7333) and normalizes punctuation/case", () => {
    const base15 = "w01 w02 w03 w04 w05 w06 w07 w08 w09 w10 w11 w12 w13 w14 w15";
    const ext19 = `${base15} w16 w17 w18 w19`;
    expect(computeShingleJaccard(base15, ext19, 5)).toBeCloseTo(11 / 15, 10);
    expect(computeShingleJaccard(base15, ext19, 5)).toBeLessThan(0.75);

    const base16 = `${base15} w16`;
    const ext20 = `${base16} w17 w18 w19 w20`;
    expect(computeShingleJaccard(base16, ext20, 5)).toBeCloseTo(0.75, 10);

    const raw =
      "Check response.stop_reason === 'end_turn' before exiting the autonomous agentic loop!";
    const norm = "check response stop reason end turn before exiting the autonomous agentic loop";
    expect(computeShingleJaccard(raw, norm)).toBeGreaterThanOrEqual(0.75);
  });

  it("passes --release verification on a complete 36-Lesson / 354-item / 12-Widget fixture and fails --release on partial or draft fixtures", () => {
    const { dataset, widgetEngines } = buildCompleteReleaseFixture();
    expect(dataset.lessons).toHaveLength(36);
    expect(dataset.items).toHaveLength(354);

    const releaseReport = verifyCurriculum(dataset, {
      release: true,
      widgetEngines,
      skipSourceScan: true,
    });
    expect(releaseReport.issues).toEqual([]);
    expect(releaseReport.ok).toBe(true);
    expect(releaseReport.summary.verifiedLessonsCount).toBe(36);
    expect(releaseReport.summary.verifiedItemsCount).toBe(354);
    expect(releaseReport.summary.widgetDryRunsPassed).toBe(36);

    // Removing 1 item must fail --release
    const partial: FullCurriculumDataset = {
      ...dataset,
      items: dataset.items.slice(0, 353),
      keys: dataset.keys.slice(0, 353),
      keyByItemId: new Map(dataset.keys.slice(0, 353).map((k) => [k.itemId, k])),
    };
    const failedRelease = verifyCurriculum(partial, {
      release: true,
      widgetEngines,
      skipSourceScan: true,
    });
    expect(failedRelease.ok).toBe(false);
    expect(failedRelease.issues.some((i) => i.code === "RELEASE_ITEM_COUNT")).toBe(true);
  });

  it("simulates all complementary 20+20+10+10 Strict Mock Exam pairings (16/11/12/12/9 = 60) and rejects invalid Type-B or distorted half-block splits", () => {
    const { dataset, widgetEngines } = buildCompleteReleaseFixture();
    const mockDescriptors = dataset.items
      .filter((i) => i.pool === "mock")
      .map((i) => ({
        itemId: i.itemId,
        scenarioId: i.scenarioId,
        mockBlock: must(i.mockBlock, "mockBlock"),
        examDomain: must(dataset.keyByItemId.get(i.itemId), "mockKey").examDomain,
      }));

    const sim = simulateComplementaryMockPairings(mockDescriptors);
    expect(sim.ok).toBe(true);
    expect(sim.validPairingCount).toBeGreaterThan(0);

    // Invalid sitting: 1 B-full (S1) + 1 A-full (S2) + 1 A-half1 (S3) + 1 B-half2 (S4) -> D1=17, D2=10
    const invalidBFullPlusBHalf2 = validateMockSittingAllocation({
      fullScenarios: ["S1", "S2"],
      half1Scenario: "S3",
      half2Scenario: "S4",
    });
    expect(invalidBFullPlusBHalf2.valid).toBe(false);
    expect(invalidBFullPlusBHalf2.domainTotals).toEqual({ D1: 17, D2: 10, D3: 12, D4: 12, D5: 9 });

    // Valid sitting: 1 B-full (S1) + 1 A-full (S2) + 1 B-half1 (S4) + 1 A-half2 (S5) -> 16/11/12/12/9
    const validAlloc = validateMockSittingAllocation({
      fullScenarios: ["S1", "S2"],
      half1Scenario: "S4",
      half2Scenario: "S5",
    });
    expect(validAlloc.valid).toBe(true);
    expect(validAlloc.domainTotals).toEqual({ D1: 16, D2: 11, D3: 12, D4: 12, D5: 9 });

    // Distorted half-block swap on S2 keeping 20-item scenario total identical -> MUST FAIL!
    const swappedItems = [...dataset.items];
    const idxD5 = swappedItems.findIndex(
      (i) =>
        i.pool === "mock" &&
        i.scenarioId === "S2" &&
        i.mockBlock === "typeA-half1" &&
        dataset.keyByItemId.get(i.itemId)?.examDomain === "D5",
    );
    const idxD1 = swappedItems.findIndex(
      (i) =>
        i.pool === "mock" &&
        i.scenarioId === "S2" &&
        i.mockBlock === "typeA-half2" &&
        dataset.keyByItemId.get(i.itemId)?.examDomain === "D1",
    );
    const s2D5 = must(swappedItems[idxD5], "s2D5");
    const s2D1 = must(swappedItems[idxD1], "s2D1");
    swappedItems[idxD5] = { ...s2D5, mockBlock: "typeA-half2" };
    swappedItems[idxD1] = { ...s2D1, mockBlock: "typeA-half1" };

    const distortedReport = verifyCurriculum(
      { ...dataset, items: swappedItems },
      { release: true, widgetEngines, skipSourceScan: true },
    );
    expect(distortedReport.ok).toBe(false);
    expect(distortedReport.issues.some((i) => i.code === "MOCK_EXAM_BLUEPRINT_MATH")).toBe(true);
  });

  it("hard-blocks near-duplicates, key skew, stale pre-v1.2 claims, §17 leaks (respecting allowOutOfScopeDistractor), official IP fingerprints, and broken WidgetRef targets", () => {
    const { dataset, widgetEngines } = buildCompleteReleaseFixture();

    const defectiveItems = [...dataset.items];
    const defectiveKeys = [...dataset.keys];

    const item0 = must(defectiveItems[0], "item0");
    const item1 = must(defectiveItems[1], "item1");
    const item2 = must(defectiveItems[2], "item2");
    const item3 = must(defectiveItems[3], "item3");
    const item4 = must(defectiveItems[4], "item4");
    const item5 = must(defectiveItems[5], "item5");
    const item6 = must(defectiveItems[6], "item6");
    const key3 = must(defectiveKeys[3], "key3");
    const key4 = must(defectiveKeys[4], "key4");
    const key6 = must(defectiveKeys[6], "key6");

    // Defect 1: Near-duplicate between item 0 and item 1 (Jaccard >= 0.75)
    defectiveItems[1] = {
      ...item1,
      stem: item0.stem,
      options: { ...item0.options },
    };

    // Defect 2: Stale pre-v1.2 claim ('cca-f' lowercase + '$99' + 'passing score of 72%')
    defectiveItems[2] = {
      ...item2,
      stem: `${item2.stem} Note the cca-f exam costs $99 with a passing score of 72%.`,
    };

    // Defect 3: Unannotated §17 out-of-scope in winning option (fine-tuning)
    defectiveItems[3] = {
      ...item3,
      options: {
        ...item3.options,
        [key3.correctOption]: "Fine-tune a custom model with LoRA weights to solve routing.",
      },
    };

    // Valid Exemption 4: Annotated §17 Rule 1 in WRONG distractor (MUST BE ALLOWED!)
    const wrongLetter4: OptionLetter = key4.correctOption === "A" ? "B" : "A";
    defectiveItems[4] = {
      ...item4,
      options: {
        ...item4.options,
        [wrongLetter4]:
          "Fine-tune a custom model using LoRA rather than improving tool descriptions.",
      },
    };
    defectiveKeys[4] = {
      ...key4,
      allowOutOfScopeDistractor: {
        options: [wrongLetter4],
        section17TopicIds: [1],
        reason:
          "DA-2 distractor intentionally contrasting fine-tuning against proper tool descriptions.",
      },
    };

    // Defect 5: Official sample IP fingerprint
    defectiveItems[5] = {
      ...item5,
      stem: "A multi-agent system researching impact of AI on creative industries only covers visual arts.",
    };

    // Defect 6: Non-exemptible §17 Rule 11 ($/MTok pricing) in wrong distractor -> MUST FAIL even if annotated!
    const wrongLetter6: OptionLetter = key6.correctOption === "A" ? "B" : "A";
    defectiveItems[6] = {
      ...item6,
      options: {
        ...item6.options,
        [wrongLetter6]: "Calculate $/MTok pricing and ITPM rate limit tiers before dispatching.",
      },
    };
    defectiveKeys[6] = {
      ...key6,
      allowOutOfScopeDistractor: {
        options: [wrongLetter6],
        section17TopicIds: [11],
        reason: "Attempting disallowed exception on pricing calculations",
      },
    };

    // Defect 7: Broken <WidgetRef> target on Lesson 0
    const defectiveLessons = [...dataset.lessons];
    const lesson0 = must(defectiveLessons[0], "lesson0");
    defectiveLessons[0] = {
      ...lesson0,
      widgetRefTargets: [{ kind: "node", id: "nonexistent_node_xyz" }],
    };

    const report = verifyCurriculum(
      {
        ...dataset,
        lessons: defectiveLessons,
        items: defectiveItems,
        keys: defectiveKeys,
        keyByItemId: new Map(defectiveKeys.map((k) => [k.itemId, k])),
      },
      { release: false, widgetEngines, skipSourceScan: true },
    );

    expect(report.ok).toBe(false);
    const codes = new Set(report.issues.map((i) => i.code));
    expect(codes.has("NEAR_DUPLICATE_ITEM")).toBe(true);
    expect(codes.has("STALE_EXAM_CLAIM")).toBe(true);
    expect(codes.has("SECTION_17_OUT_OF_SCOPE")).toBe(true);
    expect(codes.has("SECTION_17_DISALLOWED_EXCEPTION")).toBe(true);
    expect(codes.has("OFFICIAL_SAMPLE_IP_FINGERPRINT")).toBe(true);
    expect(codes.has("INVALID_WIDGET_REF")).toBe(true);

    // Item 4's explicitly annotated §17 Rule 1 wrong distractor must NOT be flagged!
    expect(
      report.issues.some((i) => i.code === "SECTION_17_OUT_OF_SCOPE" && i.target === item4.itemId),
    ).toBe(false);
  });

  it("scans source files and .next/static build artifacts for server-only answer-key leakage (Layers 1 & 3)", () => {
    const repoIssues = scanSourceForKeyLeakage(path.resolve(process.cwd(), "src"));
    expect(repoIssues).toEqual([]);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "intercept-build-scan-"));
    try {
      const sampleKey: AssessmentItemKey = {
        itemId: "item-test-1-1-01",
        correctOption: "A",
        winningRationale:
          "Unique secret rationale proving stop_reason === 'end_turn' drives autonomous loop exit reliably.",
        distractorRationales: {
          A: "Correct answer rationale with enough length for validation checks.",
          B: "Wrong distractor rationale B explaining why text checks fail early.",
          C: "Wrong distractor rationale C explaining why sentinel strings break.",
          D: "Wrong distractor rationale D explaining why fixed loops truncate.",
        },
        distractorArchetype: "DA-1",
        distractorMisconceptions: { B: "MIS-LOOP-01" },
        primaryConceptId: "d1.loop.stop_reason_control",
        secondaryConceptIds: [],
        taskStatementId: "1.1",
        examDomain: "D1",
        sourceRefs: ["https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons"],
        verifiedAt: "2026-12-21",
      };

      fs.writeFileSync(
        path.join(tmpDir, "clean-chunk.js"),
        'console.log("Client bundle with sanitized stems only");',
      );
      expect(scanBuildArtifactsForKeyLeakage(tmpDir, [sampleKey])).toEqual([]);

      fs.writeFileSync(
        path.join(tmpDir, "leaked-chunk.js"),
        `const leaked = ${JSON.stringify(sampleKey.winningRationale)};`,
      );
      const leakIssues = scanBuildArtifactsForKeyLeakage(tmpDir, [sampleKey]);
      expect(leakIssues.length).toBeGreaterThan(0);
      expect(leakIssues[0]?.code).toBe("BUILD_ARTIFACT_KEY_LEAK");
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("rejects --release when winning options are strictly sole longest on >40% of a pool, while allowing PR mode", () => {
    const { dataset, widgetEngines } = buildCompleteReleaseFixture();
    const biasedItems = dataset.items.map((item, idx) => {
      if (item.pool !== "drill") return item;
      const key = must(dataset.keyByItemId.get(item.itemId), `key for ${item.itemId}`);
      // Make 45/90 (50%) drill items have a strictly sole-longest winning option
      // while keeping the length bump modest so meanWinToLoseLenRatio stays within [0.85, 1.18].
      if (idx % 2 !== 0) return item;
      return {
        ...item,
        options: {
          ...item.options,
          [key.correctOption]: `${item.options[key.correctOption]} detail${idx}`,
        },
      };
    });

    const biasedDataset: FullCurriculumDataset = { ...dataset, items: biasedItems };

    const prReport = verifyCurriculum(biasedDataset, {
      release: false,
      widgetEngines,
      skipSourceScan: true,
    });
    expect(prReport.ok).toBe(true);
    expect(prReport.issues).toEqual([]);

    const releaseReport = verifyCurriculum(biasedDataset, {
      release: true,
      widgetEngines,
      skipSourceScan: true,
    });
    expect(releaseReport.ok).toBe(false);
    expect(
      releaseReport.issues.some(
        (i) =>
          i.code === "RELEASE_OPTION_LENGTH_IMBALANCE" &&
          i.severity === "error" &&
          i.target === "pool:drill" &&
          i.message.includes("sole longest"),
      ),
    ).toBe(true);
  });

  it("rejects --release when winning options are strictly sole shortest on >40% of a pool", () => {
    const { dataset, widgetEngines } = buildCompleteReleaseFixture();
    const biasedItems = dataset.items.map((item, idx) => {
      if (item.pool !== "drill" || idx % 2 !== 0) return item;
      const key = must(dataset.keyByItemId.get(item.itemId), `key for ${item.itemId}`);
      const options = { ...item.options };
      for (const opt of ["A", "B", "C", "D"] as const) {
        if (opt !== key.correctOption) {
          options[opt] = `${options[opt]} alt${idx}`;
        }
      }
      return { ...item, options };
    });

    const releaseReport = verifyCurriculum(
      { ...dataset, items: biasedItems },
      { release: true, widgetEngines, skipSourceScan: true },
    );
    expect(releaseReport.ok).toBe(false);
    expect(
      releaseReport.issues.some(
        (i) =>
          i.code === "RELEASE_OPTION_LENGTH_IMBALANCE" &&
          i.severity === "error" &&
          i.target === "pool:drill" &&
          i.message.includes("sole shortest"),
      ),
    ).toBe(true);
  });

  it("rejects --release when meanWinToLoseLenRatio is above 1.18 or below 0.85 even when sole-longest/shortest <= 40%", () => {
    const { dataset, widgetEngines } = buildCompleteReleaseFixture();

    const makeEqualBaseDrill = (seq: number) => ({
      A: `Option A plan u${seq}a v${seq}b w${seq}c x${seq}d y${seq}e.`,
      B: `Option B plan u${seq}a v${seq}b w${seq}c x${seq}d y${seq}e.`,
      C: `Option C plan u${seq}a v${seq}b w${seq}c x${seq}d y${seq}e.`,
      D: `Option D plan u${seq}a v${seq}b w${seq}c x${seq}d y${seq}e.`,
    });

    const uniqueExtension = (seq: number) =>
      Array.from({ length: 14 }, (_, k) => `tok${seq}p${k}`).join(" ");

    // High ratio (> 1.18): 30/90 (33.3%) drill items have a very long winner; remaining 60 tie.
    let highSeq = 0;
    const highRatioItems = dataset.items.map((item) => {
      if (item.pool !== "drill") return item;
      highSeq += 1;
      const options = makeEqualBaseDrill(highSeq);
      if (highSeq <= 30) {
        const key = must(dataset.keyByItemId.get(item.itemId), `key for ${item.itemId}`);
        options[key.correctOption] = `${options[key.correctOption]} ${uniqueExtension(highSeq)}`;
      }
      return { ...item, options };
    });

    const highReport = verifyCurriculum(
      { ...dataset, items: highRatioItems },
      { release: true, widgetEngines, skipSourceScan: true },
    );
    expect(highReport.ok).toBe(false);
    expect(
      highReport.issues.filter(
        (i) => i.code === "RELEASE_OPTION_LENGTH_IMBALANCE" && i.target === "pool:drill",
      ),
    ).toHaveLength(1);
    expect(
      highReport.issues.some(
        (i) =>
          i.code === "RELEASE_OPTION_LENGTH_IMBALANCE" &&
          i.severity === "error" &&
          i.target === "pool:drill" &&
          i.message.includes("mean win/lose length ratio"),
      ),
    ).toBe(true);

    // Low ratio (< 0.85): 30/90 (33.3%) drill items have very long distractors; remaining 60 tie.
    let lowSeq = 0;
    const lowRatioItems = dataset.items.map((item) => {
      if (item.pool !== "drill") return item;
      lowSeq += 1;
      const options = makeEqualBaseDrill(lowSeq);
      if (lowSeq <= 30) {
        const key = must(dataset.keyByItemId.get(item.itemId), `key for ${item.itemId}`);
        const ext = uniqueExtension(lowSeq);
        for (const opt of ["A", "B", "C", "D"] as const) {
          if (opt !== key.correctOption) {
            options[opt] = `${options[opt]} ${ext}${opt}`;
          }
        }
      }
      return { ...item, options };
    });

    const lowReport = verifyCurriculum(
      { ...dataset, items: lowRatioItems },
      { release: true, widgetEngines, skipSourceScan: true },
    );
    expect(lowReport.ok).toBe(false);
    expect(
      lowReport.issues.filter(
        (i) => i.code === "RELEASE_OPTION_LENGTH_IMBALANCE" && i.target === "pool:drill",
      ),
    ).toHaveLength(1);
    expect(
      lowReport.issues.some(
        (i) =>
          i.code === "RELEASE_OPTION_LENGTH_IMBALANCE" &&
          i.severity === "error" &&
          i.target === "pool:drill" &&
          i.message.includes("mean win/lose length ratio"),
      ),
    ).toBe(true);
  });
});
