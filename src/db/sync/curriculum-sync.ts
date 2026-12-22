import { and, eq, ne, notInArray, sql } from "drizzle-orm";
import type { FullCurriculumDataset } from "@/curriculum/keys-loader";
import { computeContentHash } from "@/curriculum/loader";
import {
  CONCEPT_IDS,
  CONCEPTS,
  EXAM_DOMAINS,
  EXAM_SCENARIOS,
  MISCONCEPTION_IDS,
  MISCONCEPTIONS,
  type MockBlockId,
} from "@/curriculum/registries";
import type { AssessmentItemKey, AssessmentItemPublic } from "@/curriculum/schema";
import type { AppDb } from "@/db/client";
import { assessmentItems, concepts, lessons, misconceptions, topics } from "@/db/schema/curriculum";

export interface TableSyncCounts {
  readonly upserted: number;
  readonly unchanged: number;
  readonly retired: number;
}

export interface CurriculumSyncResult {
  readonly topics: TableSyncCounts;
  readonly lessons: TableSyncCounts;
  readonly concepts: TableSyncCounts;
  readonly misconceptions: TableSyncCounts;
  readonly assessmentItems: TableSyncCounts;
}

function parseMockBlockColumns(mockBlock?: MockBlockId): {
  mockScenarioType: "A" | "B" | null;
  mockBlock: "half-1" | "half-2" | null;
} {
  if (!mockBlock) {
    return { mockScenarioType: null, mockBlock: null };
  }
  const mockScenarioType = mockBlock.startsWith("typeA") ? "A" : "B";
  const half = mockBlock.endsWith("half1") ? "half-1" : "half-2";
  return { mockScenarioType, mockBlock: half };
}

function arraysEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Topologically orders Assessment Items so any item referenced by `supersedesId`
 * is upserted before the item that supersedes it.
 */
function orderItemsBySupersedes(
  items: readonly AssessmentItemPublic[],
  keyByItemId: ReadonlyMap<string, AssessmentItemKey>,
): AssessmentItemPublic[] {
  const byId = new Map(items.map((item) => [item.itemId, item]));
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const ordered: AssessmentItemPublic[] = [];

  const visit = (item: AssessmentItemPublic): void => {
    if (visited.has(item.itemId)) return;
    if (visiting.has(item.itemId)) {
      throw new Error(`Circular supersedesId chain detected at itemId "${item.itemId}"`);
    }
    visiting.add(item.itemId);
    const key = keyByItemId.get(item.itemId);
    if (key?.supersedesId) {
      const parent = byId.get(key.supersedesId);
      if (parent) {
        visit(parent);
      }
    }
    visiting.delete(item.itemId);
    visited.add(item.itemId);
    ordered.push(item);
  };

  for (const item of items) {
    visit(item);
  }
  return ordered;
}

/**
 * Idempotently syncs code-first curriculum records into PostgreSQL inside a single
 * ACID transaction.
 *
 * Invariants (ADR-0006, ADR-0009):
 * - NEVER executes `DELETE` on any curriculum table referenced by Learner history.
 * - Omitted records are soft-retired (`status = 'retired'`).
 * - Answer keys and distractor rationales stay strictly in server-only TS modules
 *   and are NEVER written to `assessment_items` or `rag_chunks`.
 */
export async function syncCurriculumToDatabase(
  db: AppDb,
  dataset: FullCurriculumDataset,
): Promise<CurriculumSyncResult> {
  return db.transaction(async (tx) => {
    // 1. Sync Topics
    const existingTopics = await tx.select().from(topics);
    const existingTopicsById = new Map(existingTopics.map((r) => [r.topicId, r]));
    let topicsUpserted = 0;
    let topicsUnchanged = 0;
    const activeTopicIds: string[] = [];

    for (const topic of dataset.topics) {
      activeTopicIds.push(topic.topicId);
      const examDomainNum = topic.examDomain ? EXAM_DOMAINS[topic.examDomain].domainNumber : null;
      const existing = existingTopicsById.get(topic.topicId);

      if (
        existing &&
        existing.sortOrder === topic.sortOrder &&
        existing.examDomain === examDomainNum &&
        existing.title === topic.title &&
        existing.blueprintVersion === topic.blueprintVersion &&
        existing.status === topic.status
      ) {
        topicsUnchanged += 1;
        continue;
      }

      await tx
        .insert(topics)
        .values({
          topicId: topic.topicId,
          sortOrder: topic.sortOrder,
          examDomain: examDomainNum,
          title: topic.title,
          blueprintVersion: topic.blueprintVersion,
          status: topic.status,
        })
        .onConflictDoUpdate({
          target: topics.topicId,
          set: {
            sortOrder: topic.sortOrder,
            examDomain: examDomainNum,
            title: topic.title,
            blueprintVersion: topic.blueprintVersion,
            status: topic.status,
            updatedAt: sql`now()`,
          },
        });
      topicsUpserted += 1;
    }

    const retiredTopics =
      activeTopicIds.length > 0
        ? await tx
            .update(topics)
            .set({ status: "retired", updatedAt: sql`now()` })
            .where(and(notInArray(topics.topicId, activeTopicIds), ne(topics.status, "retired")))
            .returning({ id: topics.topicId })
        : [];

    // 2. Sync Lessons
    const existingLessons = await tx.select().from(lessons);
    const existingLessonsById = new Map(existingLessons.map((r) => [r.lessonId, r]));
    let lessonsUpserted = 0;
    let lessonsUnchanged = 0;
    const activeLessonIds: string[] = [];

    for (const lesson of dataset.lessons) {
      activeLessonIds.push(lesson.lessonId);
      const examDomainNum = lesson.examDomain ? EXAM_DOMAINS[lesson.examDomain].domainNumber : null;
      const examScenarioSlug = EXAM_SCENARIOS[lesson.examScenarioId].slug;
      const contentHash = computeContentHash({
        lessonId: lesson.lessonId,
        contentVersion: lesson.contentVersion,
        title: lesson.title,
        subtitle: lesson.subtitle,
        widgetConfig: lesson.widgetConfig,
        lessonMdx: lesson.lessonMdx,
        simplerViewMdx: lesson.simplerViewMdx,
        runtimeNotes: lesson.runtimeNotes,
      });

      const existing = existingLessonsById.get(lesson.lessonId);
      if (
        existing &&
        existing.topicId === lesson.topicId &&
        existing.sortOrder === lesson.sortOrder &&
        existing.slug === lesson.slug &&
        existing.title === lesson.title &&
        existing.examDomain === examDomainNum &&
        existing.taskStatementId === lesson.taskStatementId &&
        existing.examScenario === examScenarioSlug &&
        existing.widgetEngineId === lesson.widgetEngineId &&
        existing.contentHash === contentHash &&
        existing.blueprintVersion === lesson.blueprintVersion &&
        existing.status === lesson.status
      ) {
        lessonsUnchanged += 1;
        continue;
      }

      await tx
        .insert(lessons)
        .values({
          lessonId: lesson.lessonId,
          topicId: lesson.topicId,
          sortOrder: lesson.sortOrder,
          slug: lesson.slug,
          title: lesson.title,
          examDomain: examDomainNum,
          taskStatementId: lesson.taskStatementId,
          examScenario: examScenarioSlug,
          widgetEngineId: lesson.widgetEngineId,
          contentHash,
          blueprintVersion: lesson.blueprintVersion,
          status: lesson.status,
        })
        .onConflictDoUpdate({
          target: lessons.lessonId,
          set: {
            topicId: lesson.topicId,
            sortOrder: lesson.sortOrder,
            slug: lesson.slug,
            title: lesson.title,
            examDomain: examDomainNum,
            taskStatementId: lesson.taskStatementId,
            examScenario: examScenarioSlug,
            widgetEngineId: lesson.widgetEngineId,
            contentHash,
            blueprintVersion: lesson.blueprintVersion,
            status: lesson.status,
            updatedAt: sql`now()`,
          },
        });
      lessonsUpserted += 1;
    }

    const retiredLessons =
      activeLessonIds.length > 0
        ? await tx
            .update(lessons)
            .set({ status: "retired", updatedAt: sql`now()` })
            .where(
              and(notInArray(lessons.lessonId, activeLessonIds), ne(lessons.status, "retired")),
            )
            .returning({ id: lessons.lessonId })
        : await tx
            .update(lessons)
            .set({ status: "retired", updatedAt: sql`now()` })
            .where(ne(lessons.status, "retired"))
            .returning({ id: lessons.lessonId });

    // 3. Sync Closed Concepts Registry
    const existingConcepts = await tx.select().from(concepts);
    const existingConceptsById = new Map(existingConcepts.map((r) => [r.conceptId, r]));
    let conceptsUpserted = 0;
    let conceptsUnchanged = 0;
    const activeConceptIds: string[] = [];

    for (const conceptId of CONCEPT_IDS) {
      activeConceptIds.push(conceptId);
      const def = CONCEPTS[conceptId];
      const examDomainNum = EXAM_DOMAINS[def.examDomain].domainNumber;
      const tsIds = [...def.taskStatementIds];
      const replacedByIds = def.replacedById ? [def.replacedById] : [];
      const existing = existingConceptsById.get(conceptId);

      if (
        existing &&
        existing.examDomain === examDomainNum &&
        arraysEqual(existing.taskStatementIds, tsIds) &&
        existing.title === def.title &&
        existing.blueprintVersion === def.blueprintVersion &&
        existing.status === def.status &&
        arraysEqual(existing.replacedByIds, replacedByIds)
      ) {
        conceptsUnchanged += 1;
        continue;
      }

      await tx
        .insert(concepts)
        .values({
          conceptId,
          examDomain: examDomainNum,
          taskStatementIds: tsIds,
          title: def.title,
          blueprintVersion: def.blueprintVersion,
          status: def.status,
          replacedByIds,
        })
        .onConflictDoUpdate({
          target: concepts.conceptId,
          set: {
            examDomain: examDomainNum,
            taskStatementIds: tsIds,
            title: def.title,
            blueprintVersion: def.blueprintVersion,
            status: def.status,
            replacedByIds,
            updatedAt: sql`now()`,
          },
        });
      conceptsUpserted += 1;
    }

    const retiredConcepts =
      activeConceptIds.length > 0
        ? await tx
            .update(concepts)
            .set({ status: "retired", updatedAt: sql`now()` })
            .where(
              and(notInArray(concepts.conceptId, activeConceptIds), ne(concepts.status, "retired")),
            )
            .returning({ id: concepts.conceptId })
        : [];

    // 4. Sync Closed Misconceptions Registry
    const existingMis = await tx.select().from(misconceptions);
    const existingMisByCode = new Map(existingMis.map((r) => [r.code, r]));
    let misUpserted = 0;
    let misUnchanged = 0;
    const activeMisCodes: string[] = [];

    for (const code of MISCONCEPTION_IDS) {
      activeMisCodes.push(code);
      const def = MISCONCEPTIONS[code];
      const examDomainNum = EXAM_DOMAINS[def.examDomain].domainNumber;
      const replacedByIds = def.replacedById ? [def.replacedById] : [];
      const existing = existingMisByCode.get(code);

      if (
        existing &&
        existing.examDomain === examDomainNum &&
        existing.conceptId === def.conceptId &&
        existing.distractorArchetype === def.distractorArchetype &&
        existing.title === def.title &&
        existing.remediationHint === def.remediationHint &&
        existing.allowSingleItemFallback === def.allowSingleItemFallback &&
        existing.blueprintVersion === def.blueprintVersion &&
        existing.status === def.status &&
        arraysEqual(existing.replacedByIds, replacedByIds)
      ) {
        misUnchanged += 1;
        continue;
      }

      await tx
        .insert(misconceptions)
        .values({
          code,
          examDomain: examDomainNum,
          conceptId: def.conceptId,
          distractorArchetype: def.distractorArchetype,
          title: def.title,
          remediationHint: def.remediationHint,
          allowSingleItemFallback: def.allowSingleItemFallback,
          blueprintVersion: def.blueprintVersion,
          status: def.status,
          replacedByIds,
        })
        .onConflictDoUpdate({
          target: misconceptions.code,
          set: {
            examDomain: examDomainNum,
            conceptId: def.conceptId,
            distractorArchetype: def.distractorArchetype,
            title: def.title,
            remediationHint: def.remediationHint,
            allowSingleItemFallback: def.allowSingleItemFallback,
            blueprintVersion: def.blueprintVersion,
            status: def.status,
            replacedByIds,
            updatedAt: sql`now()`,
          },
        });
      misUpserted += 1;
    }

    const retiredMis =
      activeMisCodes.length > 0
        ? await tx
            .update(misconceptions)
            .set({ status: "retired", updatedAt: sql`now()` })
            .where(
              and(
                notInArray(misconceptions.code, activeMisCodes),
                ne(misconceptions.status, "retired"),
              ),
            )
            .returning({ id: misconceptions.code })
        : [];

    // 5. Sync Assessment Items (metadata ONLY — never answer keys or rationales, never rag_chunks!)
    const existingItems = await tx.select().from(assessmentItems);
    const existingItemsById = new Map(existingItems.map((r) => [r.itemId, r]));
    let itemsUpserted = 0;
    let itemsUnchanged = 0;
    const orderedItems = orderItemsBySupersedes(dataset.items, dataset.keyByItemId);
    const syncedItemIds: string[] = [];

    for (const item of orderedItems) {
      const key = dataset.keyByItemId.get(item.itemId);
      if (!key) {
        throw new Error(
          `Cannot sync Assessment Item "${item.itemId}": missing server-only key metadata`,
        );
      }
      syncedItemIds.push(item.itemId);

      const examDomainNum = EXAM_DOMAINS[key.examDomain].domainNumber;
      const examScenarioSlug = EXAM_SCENARIOS[item.scenarioId].slug;
      const { mockScenarioType, mockBlock } = parseMockBlockColumns(item.mockBlock);
      const secondaryConceptIds = [...key.secondaryConceptIds];
      const supersedesId = key.supersedesId ?? null;
      const lessonId = item.lessonId ?? null;
      const contentHash = computeContentHash({
        itemId: item.itemId,
        contentVersion: item.contentVersion,
        supersedesId,
        pool: item.pool,
        lessonId,
        examDomain: examDomainNum,
        taskStatementId: key.taskStatementId,
        examScenario: examScenarioSlug,
        mockScenarioType,
        mockBlock,
        primaryConceptId: key.primaryConceptId,
        secondaryConceptIds,
        blueprintVersion: item.blueprintVersion,
        status: item.status,
        scenarioBrief: item.scenarioBrief,
        artifactExhibit: item.artifactExhibit ?? null,
        stem: item.stem,
        options: item.options,
      });

      const existing = existingItemsById.get(item.itemId);
      if (
        existing &&
        existing.contentVersion === item.contentVersion &&
        existing.supersedesId === supersedesId &&
        existing.pool === item.pool &&
        existing.lessonId === lessonId &&
        existing.examDomain === examDomainNum &&
        existing.taskStatementId === key.taskStatementId &&
        existing.examScenario === examScenarioSlug &&
        existing.mockScenarioType === mockScenarioType &&
        existing.mockBlock === mockBlock &&
        existing.primaryConceptId === key.primaryConceptId &&
        arraysEqual(existing.secondaryConceptIds, secondaryConceptIds) &&
        existing.blueprintVersion === item.blueprintVersion &&
        existing.status === item.status &&
        existing.contentHash === contentHash
      ) {
        itemsUnchanged += 1;
        continue;
      }

      await tx
        .insert(assessmentItems)
        .values({
          itemId: item.itemId,
          contentVersion: item.contentVersion,
          supersedesId,
          pool: item.pool,
          lessonId,
          examDomain: examDomainNum,
          taskStatementId: key.taskStatementId,
          examScenario: examScenarioSlug,
          mockScenarioType,
          mockBlock,
          primaryConceptId: key.primaryConceptId,
          secondaryConceptIds,
          blueprintVersion: item.blueprintVersion,
          status: item.status,
          contentHash,
        })
        .onConflictDoUpdate({
          target: assessmentItems.itemId,
          set: {
            contentVersion: item.contentVersion,
            supersedesId,
            pool: item.pool,
            lessonId,
            examDomain: examDomainNum,
            taskStatementId: key.taskStatementId,
            examScenario: examScenarioSlug,
            mockScenarioType,
            mockBlock,
            primaryConceptId: key.primaryConceptId,
            secondaryConceptIds,
            blueprintVersion: item.blueprintVersion,
            status: item.status,
            contentHash,
            updatedAt: sql`now()`,
          },
        });
      itemsUpserted += 1;
    }

    // Soft-retire any DB assessment_items omitted from the current codebase (NEVER DELETE!)
    const retiredItems =
      syncedItemIds.length > 0
        ? await tx
            .update(assessmentItems)
            .set({ status: "retired", updatedAt: sql`now()` })
            .where(
              and(
                notInArray(assessmentItems.itemId, syncedItemIds),
                ne(assessmentItems.status, "retired"),
              ),
            )
            .returning({ id: assessmentItems.itemId })
        : await tx
            .update(assessmentItems)
            .set({ status: "retired", updatedAt: sql`now()` })
            .where(eq(assessmentItems.status, "verified"))
            .returning({ id: assessmentItems.itemId });

    return {
      topics: {
        upserted: topicsUpserted,
        unchanged: topicsUnchanged,
        retired: retiredTopics.length,
      },
      lessons: {
        upserted: lessonsUpserted,
        unchanged: lessonsUnchanged,
        retired: retiredLessons.length,
      },
      concepts: {
        upserted: conceptsUpserted,
        unchanged: conceptsUnchanged,
        retired: retiredConcepts.length,
      },
      misconceptions: {
        upserted: misUpserted,
        unchanged: misUnchanged,
        retired: retiredMis.length,
      },
      assessmentItems: {
        upserted: itemsUpserted,
        unchanged: itemsUnchanged,
        retired: retiredItems.length,
      },
    };
  });
}
