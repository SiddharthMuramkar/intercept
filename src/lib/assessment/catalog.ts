import type { OptionLetter } from "@/core/assessment/option-order";
import type { AssessmentItemKey, AssessmentItemPublic } from "@/curriculum/schema";
import { AssessmentItemKeySchema, AssessmentItemPublicSchema } from "@/curriculum/schema";

export interface MisconceptionInfo {
  readonly code: string;
  readonly conceptId: string;
  readonly title: string;
  readonly remediationHint: string;
  readonly allowSingleItemFallback: boolean;
}

/**
 * Port to the authored curriculum used by the Test service. The public half is
 * client-safe; `getKey` returns server-only answer keys and must never be reachable from
 * client modules (see `static-catalog.ts`).
 */
export interface AssessmentCatalog {
  /** Verified Test items for a Lesson, in authored order. */
  getLessonTestItems(lessonId: string): readonly AssessmentItemPublic[];
  /** Verified Strict Mock Exam items (`pool === "mock"`), in registration order. */
  getMockItems(): readonly AssessmentItemPublic[];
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
  const mockItems: AssessmentItemPublic[] = [];
  for (const raw of sources.publicItems) {
    const item = AssessmentItemPublicSchema.parse(raw);
    if (item.status !== "verified") {
      continue;
    }
    publicById.set(item.itemId, item);
    if (item.pool === "test" && item.lessonId !== undefined) {
      byLesson.set(item.lessonId, [...(byLesson.get(item.lessonId) ?? []), item]);
    } else if (item.pool === "mock") {
      mockItems.push(item);
    }
  }

  const keyById = new Map<string, AssessmentItemKey>();
  for (const raw of sources.keys) {
    const key = AssessmentItemKeySchema.parse(raw);
    keyById.set(key.itemId, key);
  }

  const misconceptionByCode = new Map(sources.misconceptions.map((m) => [m.code, m] as const));

  return {
    getLessonTestItems: (lessonId) => byLesson.get(lessonId) ?? [],
    getMockItems: () => mockItems,
    getPublicItem: (itemId) => publicById.get(itemId),
    getKey: (itemId) => keyById.get(itemId),
    getMisconception: (code) => misconceptionByCode.get(code),
  };
}

export type { OptionLetter };
