import { getPool } from "@/db/client";
import { handleHealthGet } from "@/lib/api/health-handler";

export const dynamic = "force-dynamic";

export async function GET() {
  return handleHealthGet(getPool(), 2_000);
}
