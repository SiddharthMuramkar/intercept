import "server-only";

import { PgBoss } from "pg-boss";
import type { AppTransaction } from "@/db/rls";
import {
  type ExtractionReason,
  enqueueSessionExtractionTx,
  ensureWorkerQueues,
} from "@/worker/queues";

export interface TutorExtractionEnqueuer {
  enqueueInTx(
    tx: AppTransaction,
    input: {
      readonly learnerId: string;
      readonly tutorSessionId: string;
      readonly reason: ExtractionReason;
    },
  ): Promise<{ readonly enqueued: boolean; readonly jobId: string | null }>;
}

let cachedProducer: { url: string; ready: Promise<PgBoss>; instance: PgBoss } | null = null;

function getRuntimePgBossProducer(): Promise<PgBoss> | null {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    return null;
  }
  if (cachedProducer && cachedProducer.url === url) {
    return cachedProducer.ready;
  }

  const instance = new PgBoss({
    connectionString: url,
    schema: "pgboss",
    createSchema: false,
    supervise: false,
    schedule: false,
    registerInstance: false,
  });

  const ready = instance
    .start()
    .then(async (boss) => {
      await ensureWorkerQueues(boss);
      return boss;
    })
    .catch((err) => {
      if (cachedProducer?.instance === instance) {
        cachedProducer = null;
      }
      throw err;
    });

  cachedProducer = { url, ready, instance };
  return ready;
}

/**
 * Runtime-only transactional `pg-boss` producer wired into Tutor Session boundary
 * transactions (`explicit_close`, `debrief_close`, `rollover`, `lesson_switch`).
 * Does NOT spawn polling workers inside Next.js.
 */
export function getRuntimeExtractionEnqueuer(): TutorExtractionEnqueuer {
  return {
    async enqueueInTx(tx, input) {
      const ready = getRuntimePgBossProducer();
      if (!ready) {
        return { enqueued: false, jobId: null };
      }
      const boss = await ready;
      return enqueueSessionExtractionTx(boss, tx, input);
    },
  };
}

export async function closeRuntimePgBossProducer(): Promise<void> {
  if (!cachedProducer) return;
  const current = cachedProducer;
  cachedProducer = null;
  const boss = await current.ready.catch(() => current.instance);
  await boss.stop({ graceful: false }).catch(() => {});
}
