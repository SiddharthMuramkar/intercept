import type { OptionLetter } from "@/core/assessment/option-order";
import type { DrillCandidateItem } from "@/core/drills/selection";
import type { AssessmentItemKey, AssessmentItemPublic, AssessmentPool } from "@/curriculum/schema";
import { AssessmentItemKeySchema, AssessmentItemPublicSchema } from "@/curriculum/schema";

export interface MisconceptionInfo {
  readonly code: string;
  readonly conceptId: string;
  readonly title: string;
  readonly remediationHint: string;
  readonly allowSingleItemFallback: boolean;
}

/**
 * Port to the authored curriculum used by Assessment services. The public half is
 * client-safe; `getKey` and `getDrillCandidates` (which reads server-only domain/concept
 * metadata) must never be reachable from client modules (see `static-catalog.ts`).
 */
export interface AssessmentCatalog {
  /** Verified Test items for a Lesson, in authored order. */
  getLessonTestItems(lessonId: string): readonly AssessmentItemPublic[];
  /** Verified Strict Mock Exam items (`pool === "mock"`), in registration order. */
  getMockItems(): readonly AssessmentItemPublic[];
  /** Verified items strictly belonging to the requested Assessment pool. */
  getPoolItems(pool: AssessmentPool): readonly AssessmentItemPublic[];
  /**
   * Verified Scenario Drill candidates with server-only domain/concept metadata for
   * filtering and weak-Concept prioritization. Strictly excludes `test` and `mock` pools.
   */
  getDrillCandidates(): readonly DrillCandidateItem[];
  getPublicItem(itemId: string): AssessmentItemPublic | undefined;
  getKey(itemId: string): AssessmentItemKey | undefined;
  getMisconception(code: string): MisconceptionInfo | undefined;
}

export interface CatalogSources {
  readonly publicItems: readonly unknown[];
  readonly keys: readonly unknown[];
  readonly misconceptions: readonly MisconceptionInfo[];
}

export function createAssessmentCatalog(sources: CatalogSources): AssessmentCatalog {
  const publicById = new Map<string, AssessmentItemPublic>();
  const byLesson = new Map<string, AssessmentItemPublic[]>();
  const byPool: Record<AssessmentPool, AssessmentItemPublic[]> = {
    test: [],
    drill: [],
    mock: [],
  };
  for (const raw of sources.publicItems) {
    const item = AssessmentItemPublicSchema.parse(raw);
    if (item.status !== "verified") {
      continue;
    }
    publicById.set(item.itemId, item);
    byPool[item.pool].push(item);
    if (item.pool === "test" && item.lessonId !== undefined) {
      byLesson.set(item.lessonId, [...(byLesson.get(item.lessonId) ?? []), item]);
    }
  }

  const keyById = new Map<string, AssessmentItemKey>();
  for (const raw of sources.keys) {
    const key = AssessmentItemKeySchema.parse(raw);
    keyById.set(key.itemId, key);
  }

  const drillCandidates: DrillCandidateItem[] = [];
  for (const item of byPool.drill) {
    const key = keyById.get(item.itemId);
    if (!key) continue;
    drillCandidates.push({
      itemId: item.itemId,
      pool: "drill",
      status: item.status,
      scenarioId: item.scenarioId,
      examDomain: key.examDomain,
      primaryConceptId: key.primaryConceptId,
    });
  }

  const misconceptionByCode = new Map(sources.misconceptions.map((m) => [m.code, m] as const));

  return {
    getLessonTestItems: (lessonId) => byLesson.get(lessonId) ?? [],
    getMockItems: () => byPool.mock,
    getPoolItems: (pool) => byPool[pool],
    getDrillCandidates: () => drillCandidates,
    getPublicItem: (itemId) => publicById.get(itemId),
    getKey: (itemId) => keyById.get(itemId),
    getMisconception: (code) => misconceptionByCode.get(code),
  };
}

export type { OptionLetter };
