import { getSignInUrl } from "@workos-inc/authkit-nextjs";
import { type NextRequest, NextResponse } from "next/server";
import { getWorkosRedirectUri } from "@/lib/auth/config";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const returnTo = request.nextUrl.searchParams.get("returnTo") ?? "/";
  const safeReturnTo = returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/";

  const signInUrl = await getSignInUrl({
    redirectUri: getWorkosRedirectUri(),
    returnTo: safeReturnTo,
  });

  return NextResponse.redirect(signInUrl, 307);
}
