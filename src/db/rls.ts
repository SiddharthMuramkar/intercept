import { sql } from "drizzle-orm";
import type { Pool } from "pg";
import { z } from "zod";
import type { LearnerRecord, LearnerStatus } from "@/core/ports/auth";
import type { AppDb } from "./client";

const UuidSchema = z.string().uuid();

export type AppTransaction = Parameters<Parameters<AppDb["transaction"]>[0]>[0];

/**
 * Executes a Drizzle transaction scoped via transaction-local PostgreSQL RLS
 * (`SET LOCAL app.current_learner_id`), guaranteeing fail-closed isolation across
 * pooled connections.
 */
export async function withLearnerTx<T>(
  db: AppDb,
  learnerId: string,
  fn: (tx: AppTransaction) => Promise<T>,
): Promise<T> {
  const validLearnerId = UuidSchema.parse(learnerId);

  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.current_learner_id', ${validLearnerId}, true)`);
    return fn(tx);
  });
}

interface ResolveLearnerRow {
  learner_id: string;
  workos_user_id: string;
  status: LearnerStatus;
  email_verified_at: Date | string;
  created_at: Date | string;
  updated_at: Date | string;
}

/**
 * Resolves or provisions a verified Learner by `workos_user_id` via the
 * SECURITY DEFINER bootstrap function without granting broad SELECT on `learners`.
 */
export async function resolveOrCreateLearner(
  db: AppDb,
  params: { workosUserId: string; emailVerifiedAt: Date },
): Promise<LearnerRecord> {
  const workosUserId = z.string().min(1).max(200).parse(params.workosUserId);
  const emailVerifiedIso = params.emailVerifiedAt.toISOString();

  const result = await db.execute(
    sql`SELECT learner_id, workos_user_id, status, email_verified_at, created_at, updated_at
        FROM resolve_or_create_learner(${workosUserId}, ${emailVerifiedIso}::timestamptz)`,
  );

  const row = result.rows[0] as ResolveLearnerRow | undefined;
  if (!row) {
    throw new Error("resolve_or_create_learner returned no row");
  }

  return {
    learnerId: row.learner_id,
    workosUserId: row.workos_user_id,
    status: row.status,
    emailVerifiedAt: new Date(row.email_verified_at),
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export interface DatabaseHealthResult {
  ok: boolean;
  latencyMs: number;
  error?: string;
}

export async function checkDatabaseHealth(
  pool: Pool,
  timeoutMs = 2_000,
): Promise<DatabaseHealthResult> {
  const startedAt = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const queryPromise = pool.query("SELECT 1 AS alive");
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error(`PostgreSQL health probe timed out after ${timeoutMs}ms`));
      }, timeoutMs);
    });

    await Promise.race([queryPromise, timeoutPromise]);
    return { ok: true, latencyMs: Date.now() - startedAt };
  } catch (error) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      error: error instanceof Error ? error.message : "Unknown database health error",
    };
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}
