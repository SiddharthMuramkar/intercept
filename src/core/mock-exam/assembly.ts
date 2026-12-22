import { createOptionOrder, type OptionOrder } from "@/core/assessment/option-order";
import {
  EXAM_DOMAIN_IDS,
  EXAM_SCENARIO_IDS,
  EXAM_SCENARIOS,
  type ExamDomainId,
  type ExamScenarioId,
  MOCK_BLOCK_DOMAIN_BUDGETS,
  MOCK_EXAM_ITEM_COUNT,
  type MockBlockId,
  type MockSittingMode,
  STRICT_MOCK_DOMAIN_VECTOR,
} from "./constants";

export interface MockPoolItemDescriptor {
  readonly itemId: string;
  readonly pool: "test" | "drill" | "mock";
  readonly scenarioId: ExamScenarioId;
  readonly mockBlock: MockBlockId;
  readonly examDomain: ExamDomainId;
  readonly lastExposedAt: Date | null;
  readonly everMissed: boolean;
  readonly previousOptionOrder?: OptionOrder;
}

export interface MockSittingAllocation {
  readonly fullScenarios: readonly [ExamScenarioId, ExamScenarioId];
  readonly half1Scenario: ExamScenarioId;
  readonly half2Scenario: ExamScenarioId;
}

export interface AssembledMockItem {
  readonly position: number;
  readonly itemId: string;
  readonly scenarioId: ExamScenarioId;
  readonly mockBlock: MockBlockId;
  readonly examDomain: ExamDomainId;
  readonly optionOrder: OptionOrder;
  readonly isRepeatExposure: boolean;
}

export type MockAssemblyResult =
  | {
      readonly kind: "assembled";
      readonly mode: MockSittingMode;
      readonly allocation: MockSittingAllocation;
      readonly sampledScenarios: readonly ExamScenarioId[];
      readonly items: readonly AssembledMockItem[];
      readonly unseenCount: number;
      readonly reusedItemCount: number;
      readonly totalMockPoolCount: number;
    }
  | {
      readonly kind: "requires_repeat_confirmation";
      readonly unseenCount: number;
      readonly totalMockPoolCount: number;
      readonly reason: string;
    }
  | {
      readonly kind: "insufficient_mock_bank";
      readonly availableCount: number;
      readonly reason: string;
    };

export interface AssembleMockExamInput {
  readonly pool: readonly MockPoolItemDescriptor[];
  readonly allowRepeatPractice: boolean;
  readonly rng?: () => number;
  readonly seedBase: string;
}

type DomainVector = Record<ExamDomainId, number>;

function emptyDomainVector(): DomainVector {
  return { D1: 0, D2: 0, D3: 0, D4: 0, D5: 0 };
}

function addDomainVector(acc: DomainVector, delta: Readonly<Record<ExamDomainId, number>>): void {
  for (const domain of EXAM_DOMAIN_IDS) {
    acc[domain] += delta[domain];
  }
}

function matchesStrictBlueprintVector(v: Readonly<Record<ExamDomainId, number>>): boolean {
  return EXAM_DOMAIN_IDS.every((domain) => v[domain] === STRICT_MOCK_DOMAIN_VECTOR[domain]);
}

/** Enumerates every blueprint-valid 4-scenario `20+20+10+10` allocation (exact 16/11/12/12/9). */
function enumerateValidAllocations(): MockSittingAllocation[] {
  const valid: MockSittingAllocation[] = [];
  const scenarios = [...EXAM_SCENARIO_IDS];

  for (let i = 0; i < scenarios.length; i += 1) {
    for (let j = i + 1; j < scenarios.length; j += 1) {
      const fullA = scenarios[i];
      const fullB = scenarios[j];
      if (!fullA || !fullB) continue;

      const remaining = scenarios.filter((s) => s !== fullA && s !== fullB);
      for (let a = 0; a < remaining.length; a += 1) {
        for (let b = 0; b < remaining.length; b += 1) {
          if (a === b) continue;
          const half1 = remaining[a];
          const half2 = remaining[b];
          if (!half1 || !half2) continue;

          const totals = emptyDomainVector();
          addDomainVector(totals, EXAM_SCENARIOS[fullA].mockDomainTotals);
          addDomainVector(totals, EXAM_SCENARIOS[fullB].mockDomainTotals);
          addDomainVector(
            totals,
            MOCK_BLOCK_DOMAIN_BUDGETS[EXAM_SCENARIOS[half1].allowedMockBlocks[0]],
          );
          addDomainVector(
            totals,
            MOCK_BLOCK_DOMAIN_BUDGETS[EXAM_SCENARIOS[half2].allowedMockBlocks[1]],
          );

          if (matchesStrictBlueprintVector(totals)) {
            valid.push({
              fullScenarios: [fullA, fullB],
              half1Scenario: half1,
              half2Scenario: half2,
            });
          }
        }
      }
    }
  }
  return valid;
}

const VALID_ALLOCATIONS: readonly MockSittingAllocation[] = enumerateValidAllocations();

function requiredBlocks(allocation: MockSittingAllocation): Array<{
  scenarioId: ExamScenarioId;
  mockBlock: MockBlockId;
}> {
  const [fullA, fullB] = allocation.fullScenarios;
  const fullABlocks = EXAM_SCENARIOS[fullA].allowedMockBlocks;
  const fullBBlocks = EXAM_SCENARIOS[fullB].allowedMockBlocks;
  const half1Block = EXAM_SCENARIOS[allocation.half1Scenario].allowedMockBlocks[0];
  const half2Block = EXAM_SCENARIOS[allocation.half2Scenario].allowedMockBlocks[1];
  return [
    { scenarioId: fullA, mockBlock: fullABlocks[0] },
    { scenarioId: fullA, mockBlock: fullABlocks[1] },
    { scenarioId: fullB, mockBlock: fullBBlocks[0] },
    { scenarioId: fullB, mockBlock: fullBBlocks[1] },
    { scenarioId: allocation.half1Scenario, mockBlock: half1Block },
    { scenarioId: allocation.half2Scenario, mockBlock: half2Block },
  ];
}

function shuffleInPlace<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const current = items[i];
    const swap = items[j];
    if (current !== undefined && swap !== undefined) {
      items[i] = swap;
      items[j] = current;
    }
  }
  return items;
}

function bucketKey(scenarioId: ExamScenarioId, mockBlock: MockBlockId): string {
  return `${scenarioId}::${mockBlock}`;
}

function groupByBlockAndDomain(items: readonly MockPoolItemDescriptor[]) {
  const map = new Map<string, MockPoolItemDescriptor[]>();
  for (const item of items) {
    const key = `${bucketKey(item.scenarioId, item.mockBlock)}::${item.examDomain}`;
    const existing = map.get(key);
    if (existing) {
      existing.push(item);
    } else {
      map.set(key, [item]);
    }
  }
  return map;
}

/**
 * Selects exactly the block's domain budget from a bucket, prioritizing:
 * 1) completely unseen items (`lastExposedAt === null`)
 * 2) previously missed items (`everMissed === true`)
 * 3) least-recently-seen (`lastExposedAt` ascending)
 * 4) deterministic random tie-break (`tieBreakRank`)
 */
function pickAllocationItems(
  allocation: MockSittingAllocation,
  grouped: ReadonlyMap<string, MockPoolItemDescriptor[]>,
  tieBreakRank: ReadonlyMap<string, number>,
  requireAllUnseen: boolean,
): MockPoolItemDescriptor[] | null {
  const picked: MockPoolItemDescriptor[] = [];
  const blocks = requiredBlocks(allocation);

  for (const { scenarioId, mockBlock } of blocks) {
    const budget = MOCK_BLOCK_DOMAIN_BUDGETS[mockBlock];
    for (const domain of EXAM_DOMAIN_IDS) {
      const needed = budget[domain];
      const candidates = grouped.get(`${bucketKey(scenarioId, mockBlock)}::${domain}`) ?? [];
      const eligible = requireAllUnseen
        ? candidates.filter((item) => item.lastExposedAt === null)
        : candidates;

      if (eligible.length < needed) {
        return null;
      }

      const sorted = [...eligible].sort((a, b) => {
        const aUnseen = a.lastExposedAt === null ? 0 : 1;
        const bUnseen = b.lastExposedAt === null ? 0 : 1;
        if (aUnseen !== bUnseen) return aUnseen - bUnseen;

        if (a.everMissed !== b.everMissed) return a.everMissed ? -1 : 1;

        const aTime = a.lastExposedAt?.getTime() ?? Number.NEGATIVE_INFINITY;
        const bTime = b.lastExposedAt?.getTime() ?? Number.NEGATIVE_INFINITY;
        if (aTime !== bTime) return aTime - bTime;

        return (tieBreakRank.get(a.itemId) ?? 0) - (tieBreakRank.get(b.itemId) ?? 0);
      });

      picked.push(...sorted.slice(0, needed));
    }
  }

  return picked.length === MOCK_EXAM_ITEM_COUNT ? picked : null;
}

/**
 * Scores a Repeat Practice candidate sitting: lower is better.
 * Maximizes unseen count, then previously missed count, then oldest average exposure time.
 */
function repeatCandidateScore(items: readonly MockPoolItemDescriptor[]): [number, number, number] {
  const reusedCount = items.filter((item) => item.lastExposedAt !== null).length;
  const missedCount = items.filter((item) => item.everMissed).length;
  const totalExposureMs = items.reduce(
    (sum, item) => sum + (item.lastExposedAt?.getTime() ?? 0),
    0,
  );
  return [reusedCount, -missedCount, totalExposureMs];
}

function compareScores(a: [number, number, number], b: [number, number, number]): number {
  if (a[0] !== b[0]) return a[0] - b[0];
  if (a[1] !== b[1]) return a[1] - b[1];
  return a[2] - b[2];
}

function finalizeAssembled(input: {
  mode: MockSittingMode;
  allocation: MockSittingAllocation;
  picked: readonly MockPoolItemDescriptor[];
  unseenCount: number;
  totalMockPoolCount: number;
  rng: () => number;
  seedBase: string;
}): MockAssemblyResult {
  const ordered = shuffleInPlace([...input.picked], input.rng);
  const sampledScenarios: ExamScenarioId[] = [
    input.allocation.fullScenarios[0],
    input.allocation.fullScenarios[1],
    input.allocation.half1Scenario,
    input.allocation.half2Scenario,
  ].sort();

  const items: AssembledMockItem[] = ordered.map((item, idx) => ({
    position: idx + 1,
    itemId: item.itemId,
    scenarioId: item.scenarioId,
    mockBlock: item.mockBlock,
    examDomain: item.examDomain,
    optionOrder: createOptionOrder(`${input.seedBase}:${item.itemId}`, item.previousOptionOrder),
    isRepeatExposure: item.lastExposedAt !== null,
  }));

  const reusedItemCount = items.filter((item) => item.isRepeatExposure).length;
  return {
    kind: "assembled",
    mode: input.mode,
    allocation: input.allocation,
    sampledScenarios,
    items,
    unseenCount: input.unseenCount,
    reusedItemCount,
    totalMockPoolCount: input.totalMockPoolCount,
  };
}

/**
 * Stratified `20+20+10+10` Mock Exam assembler (ADR-0008).
 *
 * - Strictly filters to `pool === "mock"` (never touches `test` or `drill` items).
 * - Sitting #1 draws 60 completely unseen items in exact `16/11/12/12/9` proportions.
 * - Sitting #2 draws the exact zero-overlap 60-item complement across remaining blocks.
 * - Any prior exposure breaking 100%-unseen validity forces explicit Repeat Practice confirmation.
 * - Repeat Practice mode prioritizes unseen → previously missed → least-recently-seen items
 *   and reshuffles option order against each item's previous order.
 */
export function assembleMockExam(input: AssembleMockExamInput): MockAssemblyResult {
  const rng = input.rng ?? Math.random;
  const mockOnly = input.pool.filter((item) => item.pool === "mock");
  const totalMockPoolCount = mockOnly.length;

  if (totalMockPoolCount < MOCK_EXAM_ITEM_COUNT) {
    return {
      kind: "insufficient_mock_bank",
      availableCount: totalMockPoolCount,
      reason: `Need at least ${MOCK_EXAM_ITEM_COUNT} mock-pool Assessment Items (found ${totalMockPoolCount}).`,
    };
  }

  const unseenCount = mockOnly.filter((item) => item.lastExposedAt === null).length;
  const grouped = groupByBlockAndDomain(mockOnly);

  const tieBreakIds = shuffleInPlace(
    mockOnly.map((item) => item.itemId),
    rng,
  );
  const tieBreakRank = new Map<string, number>();
  tieBreakIds.forEach((id, idx) => {
    tieBreakRank.set(id, idx);
  });

  // Attempt Strict Mock Exam first: 100% unseen `20+20+10+10` -> `16/11/12/12/9`.
  const strictCandidates: Array<{
    allocation: MockSittingAllocation;
    picked: MockPoolItemDescriptor[];
  }> = [];
  for (const allocation of VALID_ALLOCATIONS) {
    const picked = pickAllocationItems(allocation, grouped, tieBreakRank, true);
    if (picked) {
      strictCandidates.push({ allocation, picked });
    }
  }

  if (strictCandidates.length > 0) {
    const chosen = strictCandidates[Math.floor(rng() * strictCandidates.length)];
    if (!chosen) {
      throw new Error("Expected at least one strict Mock Exam candidate.");
    }
    return finalizeAssembled({
      mode: "strict",
      allocation: chosen.allocation,
      picked: chosen.picked,
      unseenCount,
      totalMockPoolCount,
      rng,
      seedBase: input.seedBase,
    });
  }

  // No 100%-unseen strict sitting is possible with current exposure stock.
  if (!input.allowRepeatPractice) {
    return {
      kind: "requires_repeat_confirmation",
      unseenCount,
      totalMockPoolCount,
      reason:
        "Fresh unseen Mock Exam stock cannot assemble a complete 60-item blueprint-balanced sitting. Confirm Repeat Practice Mock mode to continue.",
    };
  }

  // Repeat Practice Mock: pick the valid `20+20+10+10` allocation with best priority score.
  let best: {
    allocation: MockSittingAllocation;
    picked: MockPoolItemDescriptor[];
    score: [number, number, number];
  } | null = null;

  const shuffledAllocations = shuffleInPlace([...VALID_ALLOCATIONS], rng);
  for (const allocation of shuffledAllocations) {
    const picked = pickAllocationItems(allocation, grouped, tieBreakRank, false);
    if (!picked) continue;
    const score = repeatCandidateScore(picked);
    if (!best || compareScores(score, best.score) < 0) {
      best = { allocation, picked, score };
    }
  }

  if (!best) {
    return {
      kind: "insufficient_mock_bank",
      availableCount: totalMockPoolCount,
      reason:
        "Mock Exam bank does not satisfy a valid 20+20+10+10 blueprint block allocation (16 D1 / 11 D2 / 12 D3 / 12 D4 / 9 D5).",
    };
  }

  return finalizeAssembled({
    mode: "repeat_practice",
    allocation: best.allocation,
    picked: best.picked,
    unseenCount,
    totalMockPoolCount,
    rng,
    seedBase: input.seedBase,
  });
}
