import { and, eq, sql } from "drizzle-orm";
import type { AppDb } from "@/db/client";
import { assessmentItems, lessons } from "@/db/schema/curriculum";

export interface SyncedLessonSummary {
  readonly lessonId: string;
  readonly status: string;
  readonly verifiedTestItemCount: number;
}

/**
 * Returns synced Lesson status & verified Test item counts for a Topic.
 * Reads exclusively from client-safe metadata tables (`lessons`, `assessment_items`),
 * never exposing answer keys.
 */
export async function getSyncedTopicLessonCatalog(
  db: AppDb,
  topicId: string,
): Promise<ReadonlyMap<string, SyncedLessonSummary>> {
  const syncedLessons = await db
    .select({
      lessonId: lessons.lessonId,
      status: lessons.status,
    })
    .from(lessons)
    .where(eq(lessons.topicId, topicId));

  if (syncedLessons.length === 0) {
    return new Map();
  }

  const testCounts = await db
    .select({
      lessonId: assessmentItems.lessonId,
      count: sql<number>`count(*)::int`,
    })
    .from(assessmentItems)
    .where(and(eq(assessmentItems.pool, "test"), eq(assessmentItems.status, "verified")))
    .groupBy(assessmentItems.lessonId);

  const countByLesson = new Map<string, number>();
  for (const row of testCounts) {
    if (row.lessonId) {
      countByLesson.set(row.lessonId, row.count);
    }
  }

  const map = new Map<string, SyncedLessonSummary>();
  for (const row of syncedLessons) {
    map.set(row.lessonId, {
      lessonId: row.lessonId,
      status: row.status,
      verifiedTestItemCount: countByLesson.get(row.lessonId) ?? 0,
    });
  }
  return map;
}
