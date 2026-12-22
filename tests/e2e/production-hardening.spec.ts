import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { E2E_COOKIE_PASSWORD, getFreeLocalhostPort, waitForHttpHealth } from "./global-setup";
import { getE2EAppDatabaseUrl } from "./helpers/auth-seed";

test.describe("Production Standalone Build Hardening", () => {
  test("hard-disables /api/test-auth/seed in production mode, enforces /api/* 401 JSON, and uses runtime WORKOS_REDIRECT_URI", async () => {
    const standaloneEntry = path.resolve(process.cwd(), ".next/standalone/server.js");
    expect(
      fs.existsSync(standaloneEntry),
      "Run `pnpm build` before E2E to verify standalone production output",
    ).toBe(true);

    const staticSrc = path.resolve(process.cwd(), ".next/static");
    const staticDest = path.resolve(process.cwd(), ".next/standalone/.next/static");
    if (fs.existsSync(staticSrc) && !fs.existsSync(staticDest)) {
      fs.cpSync(staticSrc, staticDest, { recursive: true });
    }

    const prodPort = await getFreeLocalhostPort();
    const prodOrigin = `http://127.0.0.1:${prodPort}`;
    const runtimeExternalOrigin = "https://intercept-runtime-check.example.test";
    const runtimeRedirectUri = `${runtimeExternalOrigin}/callback`;

    const prodServer = spawn(process.execPath, [standaloneEntry], {
      cwd: path.resolve(process.cwd(), ".next/standalone"),
      env: {
        ...process.env,
        NODE_ENV: "production",
        ALLOW_E2E_AUTH_SEED: "true", // Deliberately enabled to verify production hard-refuses it
        HOSTNAME: "127.0.0.1",
        PORT: String(prodPort),
        DATABASE_URL: getE2EAppDatabaseUrl(),
        APP_URL: runtimeExternalOrigin,
        WORKOS_REDIRECT_URI: runtimeRedirectUri,
        WORKOS_CLIENT_ID: "client_prod_runtime_check",
        WORKOS_API_KEY: "sk_test_prod_runtime_check",
        WORKOS_COOKIE_PASSWORD: E2E_COOKIE_PASSWORD,
        WORKOS_COOKIE_MAX_AGE: "2592000",
        WORKOS_COOKIE_SAMESITE: "lax",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });

    try {
      await waitForHttpHealth(`${prodOrigin}/api/health`, prodServer, 30_000);

      // 1. Public health succeeds against real PG18 as non-superuser intercept_app
      const healthRes = await fetch(`${prodOrigin}/api/health`);
      expect(healthRes.status).toBe(200);
      expect(await healthRes.json()).toMatchObject({ status: "ok", database: "ok" });

      // 2. E2E auth seeder MUST refuse with 404 in production even when ALLOW_E2E_AUTH_SEED=true
      const seedRes = await fetch(`${prodOrigin}/api/test-auth/seed`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          workosUserId: "user_should_be_blocked",
          email: "blocked@example.com",
          emailVerified: true,
        }),
      });
      expect(seedRes.status).toBe(404);
      expect(seedRes.headers.get("set-cookie")).toBeNull();

      // 3. Unauthenticated /api/* (even with a forged E2E cookie) returns 401 JSON (never 302 HTML)
      const meRes = await fetch(`${prodOrigin}/api/me`, {
        redirect: "manual",
        headers: {
          cookie: "intercept-e2e-session=forged.signature",
        },
      });
      expect(meRes.status).toBe(401);
      expect(meRes.headers.get("content-type")).toContain("application/json");
      expect(await meRes.json()).toMatchObject({ error: "unauthenticated" });

      // 4. Protected browser document navigation redirects to WorkOS AuthKit carrying runtime-injected WORKOS_REDIRECT_URI (zero build-time URLs)
      const pageRes = await fetch(`${prodOrigin}/`, {
        redirect: "manual",
        headers: {
          accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
      });
      expect([302, 307]).toContain(pageRes.status);
      const location = pageRes.headers.get("location") ?? "";
      expect(location).toContain("api.workos.com/user_management/authorize");
      expect(location).toContain(encodeURIComponent(runtimeRedirectUri));
      const setCookies = pageRes.headers.getSetCookie();
      expect(
        setCookies.some(
          (cookie) =>
            cookie.includes("HttpOnly") &&
            cookie.includes("SameSite=Lax") &&
            cookie.includes("Secure"),
        ),
      ).toBe(true);
    } finally {
      if (prodServer.exitCode === null) {
        prodServer.kill("SIGTERM");
        await new Promise<void>((resolve) => {
          const timer = setTimeout(() => {
            if (prodServer.exitCode === null) {
              prodServer.kill("SIGKILL");
            }
            resolve();
          }, 5_000);
          prodServer.once("exit", () => {
            clearTimeout(timer);
            resolve();
          });
        });
      }
    }
  });
});
