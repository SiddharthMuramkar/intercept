import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { SystemClock } from "@/core/ports/clock";
import { createDbClient, type DbClient } from "@/db/client";
import {
  handleCronReasoningPruneGet,
  handleCronTelemetryRollupGet,
  handleCronWorkerGet,
} from "@/lib/api/cron-handler";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";

let pg: EphemeralPg18;
let appClient: DbClient;

beforeAll(async () => {
  pg = await startEphemeralPg18();
  appClient = createDbClient(pg.appUrl, { max: 8 });
}, 120_000);

afterAll(async () => {
  await appClient.close();
  await pg.stop();
});

describe("Vercel Cron routes (/api/cron/*)", () => {
  it("rejects missing, invalid, or unconfigured CRON_SECRET with 401 JSON", async () => {
    const noHeader = new NextRequest("http://127.0.0.1:3000/api/cron/worker");
    const wrongHeader = new NextRequest("http://127.0.0.1:3000/api/cron/worker", {
      headers: { authorization: "Bearer wrong-secret" },
    });
    const validHeader = new NextRequest("http://127.0.0.1:3000/api/cron/worker", {
      headers: { authorization: "Bearer test-cron-secret" },
    });

    const r1 = await handleCronWorkerGet(noHeader, {
      db: appClient.db,
      pool: appClient.pool,
      databaseUrl: pg.appUrl,
      cronSecret: "test-cron-secret",
    });
    expect(r1.status).toBe(401);
    expect(r1.headers.get("cache-control")).toBe("no-store");

    const r2 = await handleCronWorkerGet(wrongHeader, {
      db: appClient.db,
      pool: appClient.pool,
      databaseUrl: pg.appUrl,
      cronSecret: "test-cron-secret",
    });
    expect(r2.status).toBe(401);

    const r3 = await handleCronWorkerGet(validHeader, {
      db: appClient.db,
      pool: appClient.pool,
      databaseUrl: pg.appUrl,
      cronSecret: "",
    });
    expect(r3.status).toBe(401);

    const r4 = await handleCronReasoningPruneGet(noHeader, {
      db: appClient.db,
      cronSecret: "test-cron-secret",
    });
    expect(r4.status).toBe(401);

    const r5 = await handleCronTelemetryRollupGet(wrongHeader, {
      db: appClient.db,
      cronSecret: "test-cron-secret",
    });
    expect(r5.status).toBe(401);
  });

  it("executes worker heartbeat, idle sweep, and alert evaluation when authorized", async () => {
    const req = new NextRequest("http://127.0.0.1:3000/api/cron/worker", {
      headers: { authorization: "Bearer test-cron-secret" },
    });
    const runAlertSweep = vi.fn().mockResolvedValue(undefined);

    const res = await handleCronWorkerGet(req, {
      db: appClient.db,
      pool: appClient.pool,
      databaseUrl: pg.appUrl,
      clock: new SystemClock(),
      cronSecret: "test-cron-secret",
      model: null,
      runAlertSweep,
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      idleSweep: { scanned: number; queued: number };
      extraction: { drained: number; skippedUnconfigured: boolean };
      alertsEvaluated: boolean;
    };
    expect(body.ok).toBe(true);
    expect(body.idleSweep).toEqual({ scanned: 0, queued: 0 });
    expect(body.extraction.drained).toBe(0);
    expect(body.extraction.skippedUnconfigured).toBe(true);
    expect(body.alertsEvaluated).toBe(true);
    expect(runAlertSweep).toHaveBeenCalledOnce();
  });

  it("executes reasoning-prune and telemetry-rollup crons when authorized", async () => {
    const headers = { authorization: "Bearer test-cron-secret" };

    const pruneRes = await handleCronReasoningPruneGet(
      new NextRequest("http://127.0.0.1:3000/api/cron/reasoning-prune", { headers }),
      { db: appClient.db, cronSecret: "test-cron-secret" },
    );
    expect(pruneRes.status).toBe(200);
    const pruneBody = (await pruneRes.json()) as { ok: boolean; prunedSessions: number };
    expect(pruneBody.ok).toBe(true);
    expect(pruneBody.prunedSessions).toBe(0);

    const rollupRes = await handleCronTelemetryRollupGet(
      new NextRequest("http://127.0.0.1:3000/api/cron/telemetry-rollup", { headers }),
      { db: appClient.db, cronSecret: "test-cron-secret" },
    );
    expect(rollupRes.status).toBe(200);
    const rollupBody = (await rollupRes.json()) as { ok: boolean; rolledUpGroups: number };
    expect(rollupBody.ok).toBe(true);
    expect(rollupBody.rolledUpGroups).toBe(0);
  });
});
