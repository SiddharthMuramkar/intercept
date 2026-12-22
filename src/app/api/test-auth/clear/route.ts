import { handleTestAuthClearPost } from "@/lib/api/test-auth-handler";

export const dynamic = "force-dynamic";

export async function POST() {
  return handleTestAuthClearPost();
}
