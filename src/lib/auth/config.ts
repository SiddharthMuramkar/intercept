export const DEFAULT_COOKIE_MAX_AGE_SECONDS = 2_592_000; // 30 days
export const DEFAULT_COOKIE_SAMESITE = "lax" as const;

export interface AuthRuntimeEnv {
  NODE_ENV?: string;
  APP_URL?: string;
  WORKOS_REDIRECT_URI?: string;
  WORKOS_COOKIE_PASSWORD?: string;
  WORKOS_COOKIE_MAX_AGE?: string;
  WORKOS_COOKIE_SAMESITE?: string;
  ALLOW_E2E_AUTH_SEED?: string;
}

export function getAppUrl(env: AuthRuntimeEnv = process.env): string {
  const raw = env.APP_URL?.trim();
  if (raw) {
    return raw.replace(/\/+$/, "");
  }
  return "http://localhost:3000";
}

export function getWorkosRedirectUri(env: AuthRuntimeEnv = process.env): string {
  const raw = env.WORKOS_REDIRECT_URI?.trim();
  if (raw) {
    return raw;
  }
  return `${getAppUrl(env)}/callback`;
}

export function getCookieMaxAgeSeconds(env: AuthRuntimeEnv = process.env): number {
  const parsed = Number.parseInt(env.WORKOS_COOKIE_MAX_AGE ?? "", 10);
  if (Number.isFinite(parsed) && parsed > 0) {
    return parsed;
  }
  return DEFAULT_COOKIE_MAX_AGE_SECONDS;
}

export function getCookieSameSite(env: AuthRuntimeEnv = process.env): "lax" | "strict" | "none" {
  const raw = env.WORKOS_COOKIE_SAMESITE?.trim().toLowerCase();
  if (raw === "strict" || raw === "none" || raw === "lax") {
    return raw;
  }
  return DEFAULT_COOKIE_SAMESITE;
}

export function isSecureOriginUrl(url: string): boolean {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return true;
  }
}

export function getCookiePassword(env: AuthRuntimeEnv = process.env): string {
  const password = env.WORKOS_COOKIE_PASSWORD ?? "";
  if (password.length < 32) {
    throw new Error("WORKOS_COOKIE_PASSWORD must be configured with at least 32 characters.");
  }
  return password;
}
