import { eq } from "drizzle-orm";
import type { LessonProgressRecord, LessonProgressStatus } from "@/core/roadmap/topics";
import type { AppDb } from "../client";
import { withLearnerTx } from "../rls";
import { learnerLessonProgress } from "../schema";

export async function getLearnerLessonProgress(
  db: AppDb,
  learnerId: string,
): Promise<LessonProgressRecord[]> {
  return withLearnerTx(db, learnerId, async (tx) => {
    const rows = await tx
      .select({
        topicId: learnerLessonProgress.topicId,
        lessonId: learnerLessonProgress.lessonId,
        status: learnerLessonProgress.status,
      })
      .from(learnerLessonProgress)
      .where(eq(learnerLessonProgress.learnerId, learnerId));

    return rows.map((row) => ({
      topicId: row.topicId,
      lessonId: row.lessonId,
      status: row.status as LessonProgressStatus,
    }));
  });
}

export async function upsertLearnerLessonProgress(
  db: AppDb,
  learnerId: string,
  input: {
    topicId: string;
    lessonId: string;
    status: LessonProgressStatus;
  },
): Promise<void> {
  const now = new Date();
  await withLearnerTx(db, learnerId, async (tx) => {
    await tx
      .insert(learnerLessonProgress)
      .values({
        learnerId,
        topicId: input.topicId,
        lessonId: input.lessonId,
        status: input.status,
        lastVisitedAt: now,
        completedAt: input.status === "completed" ? now : null,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [learnerLessonProgress.learnerId, learnerLessonProgress.lessonId],
        set: {
          topicId: input.topicId,
          status: input.status,
          lastVisitedAt: now,
          completedAt: input.status === "completed" ? now : null,
          updatedAt: now,
        },
      });
  });
}
