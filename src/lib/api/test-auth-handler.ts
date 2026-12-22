import { type NextRequest, NextResponse } from "next/server";
import { isE2EAuthSeedEnabled, validateE2ESeedRequest } from "@/core/auth/e2e-seed-guard";
import { type Clock, SystemClock } from "@/core/ports/clock";
import {
  type AuthRuntimeEnv,
  getCookieMaxAgeSeconds,
  getCookieSameSite,
  getWorkosRedirectUri,
  isSecureOriginUrl,
} from "@/lib/auth/config";
import { E2E_SESSION_COOKIE_NAME, signE2ESessionCookie } from "@/lib/auth/e2e-session";

export async function handleTestAuthSeedPost(
  request: NextRequest,
  options?: { env?: AuthRuntimeEnv; clock?: Clock },
): Promise<NextResponse> {
  const env = options?.env ?? process.env;
  const clock = options?.clock ?? new SystemClock();

  if (process.env.NODE_ENV === "production" || !isE2EAuthSeedEnabled(env)) {
    return NextResponse.json(
      { error: "not_found" },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "invalid_json", message: "Request body must be valid JSON." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = validateE2ESeedRequest(body);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "invalid_payload", message: parsed.error },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const cookieValue = signE2ESessionCookie(parsed.value, env, clock);
  const maxAge = getCookieMaxAgeSeconds(env);
  const sameSite = getCookieSameSite(env);
  const secure = isSecureOriginUrl(getWorkosRedirectUri(env));

  const response = NextResponse.json(
    {
      ok: true,
      workosUserId: parsed.value.workosUserId,
      emailVerified: parsed.value.emailVerified,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );

  response.cookies.set(E2E_SESSION_COOKIE_NAME, cookieValue, {
    httpOnly: true,
    sameSite,
    secure,
    path: "/",
    maxAge,
  });

  return response;
}

export async function handleTestAuthClearPost(options?: {
  env?: AuthRuntimeEnv;
}): Promise<NextResponse> {
  const env = options?.env ?? process.env;

  if (process.env.NODE_ENV === "production" || !isE2EAuthSeedEnabled(env)) {
    return NextResponse.json(
      { error: "not_found" },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const response = NextResponse.json(
    { ok: true },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );

  response.cookies.set(E2E_SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: getCookieSameSite(env),
    secure: isSecureOriginUrl(getWorkosRedirectUri(env)),
    path: "/",
    maxAge: 0,
  });

  return response;
}
