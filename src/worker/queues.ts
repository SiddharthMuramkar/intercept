import { and, eq, sql } from "drizzle-orm";
import { fromDrizzle, type PgBoss } from "pg-boss";
import { z } from "zod";
import type { AppTransaction } from "@/db/rls";
import { tutorSessions } from "@/db/schema";

export const EXTRACTION_QUEUE = "learner-session-extract" as const;
export const EXTRACTION_DLQ = "learner-session-extract-dlq" as const;
export const IDLE_SWEEP_QUEUE = "tutor-idle-session-sweep" as const;
export const REASONING_PRUNE_QUEUE = "tutor-reasoning-prune" as const;
export const TELEMETRY_ROLLUP_QUEUE = "ai-telemetry-daily-rollup" as const;
export const OPS_ALERT_SWEEP_QUEUE = "ops-alert-sweep" as const;

export const EXTRACTION_REASONS = [
  "lesson_switch",
  "explicit_close",
  "debrief_close",
  "rollover",
  "idle_timeout",
] as const;
export type ExtractionReason = (typeof EXTRACTION_REASONS)[number];

export const ExtractionJobPayloadSchema = z.object({
  learnerId: z.string().uuid(),
  tutorSessionId: z.string().uuid(),
  reason: z.enum(EXTRACTION_REASONS),
});
export type ExtractionJobPayload = z.infer<typeof ExtractionJobPayloadSchema>;

/**
 * Marks `tutor_sessions.extraction_status = 'queued'` (only if currently `'pending'`)
 * and enqueues an extraction job inside the EXACT same Drizzle transaction using
 * `singletonKey = tutorSessionId` (on `policy: "exclusive"`) and `group.id = learnerId`
 * (for `groupConcurrency: 1` per-Learner serialization).
 */
export async function enqueueSessionExtractionTx(
  boss: Pick<PgBoss, "send">,
  tx: AppTransaction,
  payload: ExtractionJobPayload,
): Promise<{ readonly enqueued: boolean; readonly jobId: string | null }> {
  const claimed = await tx
    .update(tutorSessions)
    .set({
      extractionStatus: "queued",
      extractionSkipReason: null,
    })
    .where(
      and(
        eq(tutorSessions.learnerId, payload.learnerId),
        eq(tutorSessions.tutorSessionId, payload.tutorSessionId),
        eq(tutorSessions.extractionStatus, "pending"),
      ),
    )
    .returning({ tutorSessionId: tutorSessions.tutorSessionId });

  if (claimed.length === 0) {
    return { enqueued: false, jobId: null };
  }

  const jobId = await boss.send(EXTRACTION_QUEUE, payload, {
    db: fromDrizzle(tx, sql),
    singletonKey: payload.tutorSessionId,
    group: { id: payload.learnerId },
  });

  return { enqueued: jobId !== null, jobId };
}

export async function ensureWorkerQueues(
  boss: PgBoss,
  options: {
    readonly extractionRetryLimit?: number;
    readonly extractionRetryDelaySeconds?: number;
  } = {},
): Promise<void> {
  const retryLimit = options.extractionRetryLimit ?? 5;
  const retryDelay = options.extractionRetryDelaySeconds ?? 60;

  await boss.createQueue(EXTRACTION_DLQ, {
    policy: "standard",
    deleteAfterSeconds: 60 * 60 * 24 * 30,
  });

  const retryBackoff = retryDelay > 0;
  await boss.createQueue(EXTRACTION_QUEUE, {
    policy: "exclusive",
    deadLetter: EXTRACTION_DLQ,
    retryLimit,
    retryDelay,
    retryBackoff,
    ...(retryBackoff ? { retryDelayMax: Math.max(120, retryDelay * 16) } : {}),
    expireInSeconds: 300,
    deleteAfterSeconds: 60 * 60 * 24 * 7,
  });

  await boss.createQueue(IDLE_SWEEP_QUEUE, {
    policy: "exclusive",
    retryLimit: 1,
    expireInSeconds: 120,
  });

  await boss.createQueue(REASONING_PRUNE_QUEUE, {
    policy: "exclusive",
    retryLimit: 1,
    expireInSeconds: 300,
  });

  await boss.createQueue(TELEMETRY_ROLLUP_QUEUE, {
    policy: "exclusive",
    retryLimit: 2,
    retryDelay: 30,
    expireInSeconds: 600,
  });

  await boss.createQueue(OPS_ALERT_SWEEP_QUEUE, {
    policy: "exclusive",
    retryLimit: 0,
    expireInSeconds: 60,
  });
}
