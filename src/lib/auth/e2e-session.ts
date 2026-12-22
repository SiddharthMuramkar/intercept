import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { type E2ESeedPayload, isE2EAuthSeedEnabled } from "@/core/auth/e2e-seed-guard";
import type { AuthenticatedIdentity } from "@/core/ports/auth";
import { type Clock, SystemClock } from "@/core/ports/clock";
import { type AuthRuntimeEnv, getCookieMaxAgeSeconds, getCookiePassword } from "./config";

export const E2E_SESSION_COOKIE_NAME = "intercept-e2e-session";

const SignedPayloadSchema = z.object({
  workosUserId: z.string().min(1).max(200),
  email: z.string().email().max(320),
  emailVerified: z.boolean(),
  exp: z.number().int().positive(),
});

function computeSignature(encodedPayload: string, secret: string): string {
  return createHmac("sha256", secret).update(encodedPayload).digest("base64url");
}

function isAllowedInRuntime(env: AuthRuntimeEnv): boolean {
  // Compile-time constant guard ensures Next.js production builds never activate E2E seeding.
  if (process.env.NODE_ENV === "production") {
    return false;
  }
  return isE2EAuthSeedEnabled(env);
}

export function signE2ESessionCookie(
  payload: Pick<E2ESeedPayload, "workosUserId" | "email" | "emailVerified">,
  env: AuthRuntimeEnv = process.env,
  clock: Clock = new SystemClock(),
): string {
  if (!isAllowedInRuntime(env)) {
    throw new Error("E2E auth seeding is disabled in this environment.");
  }

  const secret = getCookiePassword(env);
  const maxAgeSeconds = getCookieMaxAgeSeconds(env);
  const exp = clock.now().getTime() + maxAgeSeconds * 1000;

  const encodedPayload = Buffer.from(
    JSON.stringify({
      workosUserId: payload.workosUserId,
      email: payload.email,
      emailVerified: payload.emailVerified,
      exp,
    }),
    "utf8",
  ).toString("base64url");

  const signature = computeSignature(encodedPayload, secret);
  return `${encodedPayload}.${signature}`;
}

export function verifyE2ESessionCookie(
  rawCookieValue: string | undefined,
  env: AuthRuntimeEnv = process.env,
  clock: Clock = new SystemClock(),
): AuthenticatedIdentity | null {
  if (!rawCookieValue || !isAllowedInRuntime(env)) {
    return null;
  }

  const secret = env.WORKOS_COOKIE_PASSWORD ?? "";
  if (secret.length < 32) {
    return null;
  }

  const dotIndex = rawCookieValue.indexOf(".");
  if (dotIndex <= 0 || dotIndex !== rawCookieValue.lastIndexOf(".")) {
    return null;
  }

  const encodedPayload = rawCookieValue.slice(0, dotIndex);
  const providedSig = rawCookieValue.slice(dotIndex + 1);
  const expectedSig = computeSignature(encodedPayload, secret);

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsedJson = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));
    const parsed = SignedPayloadSchema.safeParse(parsedJson);
    if (!parsed.success) {
      return null;
    }
    if (parsed.data.exp <= clock.now().getTime()) {
      return null;
    }
    return {
      workosUserId: parsed.data.workosUserId,
      email: parsed.data.email,
      emailVerified: parsed.data.emailVerified,
      sessionId: "e2e",
    };
  } catch {
    return null;
  }
}
