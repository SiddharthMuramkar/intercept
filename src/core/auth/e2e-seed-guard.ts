import { z } from "zod";

export interface SeedGuardEnv {
  NODE_ENV?: string;
  ALLOW_E2E_AUTH_SEED?: string;
}

export const E2ESeedPayloadSchema = z.object({
  workosUserId: z.string().min(1).max(200),
  email: z.string().email().max(320),
  emailVerified: z.boolean().default(true),
  status: z.enum(["active", "suspended"]).optional(),
});

export type E2ESeedPayload = z.infer<typeof E2ESeedPayloadSchema>;

/**
 * Hard-disabled whenever NODE_ENV === "production", regardless of ALLOW_E2E_AUTH_SEED.
 */
export function isE2EAuthSeedEnabled(env: SeedGuardEnv): boolean {
  if (env.NODE_ENV === "production") {
    return false;
  }
  return env.ALLOW_E2E_AUTH_SEED === "true";
}

export function validateE2ESeedRequest(
  input: unknown,
): { ok: true; value: E2ESeedPayload } | { ok: false; error: string } {
  const result = E2ESeedPayloadSchema.safeParse(input);
  if (!result.success) {
    return {
      ok: false,
      error: result.error.issues.map((issue) => issue.message).join("; "),
    };
  }
  return { ok: true, value: result.data };
}
