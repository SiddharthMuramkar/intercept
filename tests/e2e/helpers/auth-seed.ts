import { type BrowserContext, expect } from "@playwright/test";

export interface SeedLearnerOptions {
  workosUserId: string;
  email: string;
  emailVerified?: boolean;
}

export function getE2EBaseUrl(): string {
  const baseUrl = process.env.PLAYWRIGHT_BASE_URL;
  if (!baseUrl) {
    throw new Error("PLAYWRIGHT_BASE_URL is not set — globalSetup did not run.");
  }
  return baseUrl;
}

export function getE2EAppDatabaseUrl(): string {
  const url = process.env.E2E_APP_DATABASE_URL;
  if (!url) {
    throw new Error("E2E_APP_DATABASE_URL is not set — globalSetup did not run.");
  }
  return url;
}

export function getE2EAdminDatabaseUrl(): string {
  const url = process.env.E2E_ADMIN_DATABASE_URL;
  if (!url) {
    throw new Error("E2E_ADMIN_DATABASE_URL is not set — globalSetup did not run.");
  }
  return url;
}

/**
 * Seeds a non-production authenticated cookie directly into a Playwright BrowserContext
 * via POST /api/test-auth/seed. Hard-disabled in production builds.
 */
export async function seedAuthCookie(
  context: BrowserContext,
  options: SeedLearnerOptions,
): Promise<{ setCookieHeader: string }> {
  const baseUrl = getE2EBaseUrl();
  const response = await context.request.post(`${baseUrl}/api/test-auth/seed`, {
    data: {
      workosUserId: options.workosUserId,
      email: options.email,
      emailVerified: options.emailVerified ?? true,
    },
  });

  expect(response.status()).toBe(200);
  const setCookieHeader = response.headers()["set-cookie"] ?? "";
  return { setCookieHeader };
}
