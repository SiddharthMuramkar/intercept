import { NextResponse } from "next/server";
import type { Pool } from "pg";
import { checkDatabaseHealth } from "@/db/rls";

export async function handleHealthGet(pool: Pool, timeoutMs = 2_000): Promise<NextResponse> {
  const dbHealth = await checkDatabaseHealth(pool, timeoutMs);

  if (!dbHealth.ok) {
    return NextResponse.json(
      {
        status: "unhealthy",
        database: "unhealthy",
        latencyMs: dbHealth.latencyMs,
      },
      {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }

  return NextResponse.json(
    {
      status: "ok",
      database: "ok",
      latencyMs: dbHealth.latencyMs,
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
