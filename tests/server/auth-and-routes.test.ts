import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AuthenticatedIdentity, AuthPort } from "@/core/ports/auth";
import { VirtualClock } from "@/core/ports/clock";
import { createDbClient } from "@/db/client";
import { upsertLearnerLessonProgress } from "@/db/repositories/learner-progress";
import { learners } from "@/db/schema";
import { handleHealthGet } from "@/lib/api/health-handler";
import { handleMeGet } from "@/lib/api/me-handler";
import { handleRoadmapGet } from "@/lib/api/roadmap-handler";
import { handleTestAuthSeedPost } from "@/lib/api/test-auth-handler";
import {
  E2E_SESSION_COOKIE_NAME,
  signE2ESessionCookie,
  verifyE2ESessionCookie,
} from "@/lib/auth/e2e-session";
import { resolveVerifiedLearner } from "@/lib/auth/resolve-learner";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";

const TEST_COOKIE_SECRET = "intercept_test_cookie_password_32_bytes_min_ok";

function fakeAuthPort(identity: AuthenticatedIdentity | null): AuthPort {
  return {
    async getAuthenticatedIdentity() {
      return identity;
    },
    async getSignInUrl() {
      return "https://api.workos.com/user_management/authorize?provider=authkit";
    },
  };
}

describe("Server Auth, E2E Cookie Seeder & API Route Seams (Real PG18)", () => {
  let pg: EphemeralPg18;
  let appClient: ReturnType<typeof createDbClient>;
  let adminClient: ReturnType<typeof createDbClient>;

  beforeAll(async () => {
    pg = await startEphemeralPg18();
    appClient = createDbClient(pg.appUrl);
    adminClient = createDbClient(pg.adminUrl);
  });

  afterAll(async () => {
    await appClient?.close();
    await adminClient?.close();
    await pg?.stop();
  });

  describe("Verified-email enforcement before Learner provisioning", () => {
    it("rejects unverified email with 401 and provisions ZERO learners rows", async () => {
      const clock = new VirtualClock(new Date("2026-12-22T03:00:00.000Z"));
      const auth = fakeAuthPort({
        workosUserId: "user_unverified_01",
        email: "unverified@example.com",
        emailVerified: false,
      });

      const result = await resolveVerifiedLearner(auth, appClient.db, clock);
      expect(result).toEqual({
        ok: false,
        code: "email_verification_required",
        status: 401,
      });

      const rows = await adminClient.db
        .select()
        .from(learners)
        .where(eq(learners.workosUserId, "user_unverified_01"));
      expect(rows).toHaveLength(0);
    });

    it("provisions verified Learner once and blocks suspended Learner with 403", async () => {
      const clock = new VirtualClock(new Date("2026-12-22T03:10:00.000Z"));
      const auth = fakeAuthPort({
        workosUserId: "user_verified_suspend_test",
        email: "verified@example.com",
        emailVerified: true,
      });

      const first = await resolveVerifiedLearner(auth, appClient.db, clock);
      expect(first.ok).toBe(true);
      if (!first.ok) {
        return;
      }

      await adminClient.db
        .update(learners)
        .set({ status: "suspended" })
        .where(eq(learners.learnerId, first.learner.learnerId));

      const afterSuspend = await resolveVerifiedLearner(auth, appClient.db, clock);
      expect(afterSuspend).toEqual({
        ok: false,
        code: "learner_suspended",
        status: 403,
      });
    });
  });

  describe("E2E auth cookie seeder & production hard-disable", () => {
    it("signs and verifies cookies in non-production and rejects tampered values", () => {
      const env = {
        NODE_ENV: "test",
        ALLOW_E2E_AUTH_SEED: "true",
        WORKOS_COOKIE_PASSWORD: TEST_COOKIE_SECRET,
      };
      const clock = new VirtualClock(new Date("2026-12-22T04:00:00.000Z"));

      const token = signE2ESessionCookie(
        {
          workosUserId: "user_e2e_alpha",
          email: "alpha@example.com",
          emailVerified: true,
        },
        env,
        clock,
      );
      expect(token).toBeTruthy();

      const verified = verifyE2ESessionCookie(token, env, clock);
      expect(verified).toEqual({
        workosUserId: "user_e2e_alpha",
        email: "alpha@example.com",
        emailVerified: true,
        sessionId: "e2e",
      });

      // Tampered signature must fail verification
      const tampered = `${token.slice(0, -4)}AAAA`;
      expect(verifyE2ESessionCookie(tampered, env, clock)).toBeNull();
    });

    it("refuses to sign, verify, or serve /api/test-auth/seed in production mode even when ALLOW_E2E_AUTH_SEED=true", async () => {
      const prodEnv = {
        NODE_ENV: "production",
        ALLOW_E2E_AUTH_SEED: "true",
        WORKOS_COOKIE_PASSWORD: TEST_COOKIE_SECRET,
      };
      const devEnv = {
        NODE_ENV: "development",
        ALLOW_E2E_AUTH_SEED: "true",
        WORKOS_COOKIE_PASSWORD: TEST_COOKIE_SECRET,
      };
      const clock = new VirtualClock(new Date("2026-12-22T04:05:00.000Z"));

      const validDevCookie = signE2ESessionCookie(
        {
          workosUserId: "user_prod_reject",
          email: "prod@example.com",
          emailVerified: true,
        },
        devEnv,
        clock,
      );

      // Even a validly signed cookie MUST be ignored in production
      expect(verifyE2ESessionCookie(validDevCookie, prodEnv, clock)).toBeNull();

      // Signing MUST throw in production
      expect(() =>
        signE2ESessionCookie(
          {
            workosUserId: "user_prod_reject",
            email: "prod@example.com",
            emailVerified: true,
          },
          prodEnv,
          clock,
        ),
      ).toThrow();

      // POST /api/test-auth/seed MUST return 404 in production
      const req = new NextRequest("http://localhost:3000/api/test-auth/seed", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          workosUserId: "user_prod_reject",
          email: "prod@example.com",
          emailVerified: true,
        }),
      });
      const prodRes = await handleTestAuthSeedPost(req, { env: prodEnv, clock });
      expect(prodRes.status).toBe(404);
      expect(prodRes.headers.get("set-cookie")).toBeNull();

      // In development with ALLOW_E2E_AUTH_SEED=true, sets 30-day SameSite=Lax HttpOnly cookie
      const devReq = new NextRequest("http://localhost:3000/api/test-auth/seed", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          workosUserId: "user_dev_seed",
          email: "dev@example.com",
          emailVerified: true,
        }),
      });
      const devRes = await handleTestAuthSeedPost(devReq, { env: devEnv, clock });
      expect(devRes.status).toBe(200);
      const setCookie = devRes.headers.get("set-cookie") ?? "";
      expect(setCookie).toContain(`${E2E_SESSION_COOKIE_NAME}=`);
      expect(setCookie).toContain("HttpOnly");
      expect(setCookie).toContain("Max-Age=2592000");
      expect(setCookie.toLowerCase()).toContain("samesite=lax");
    });
  });

  describe("API Route Handlers (/api/health, /api/me, /api/roadmap)", () => {
    it("GET /api/health returns 200 when PostgreSQL SELECT 1 succeeds and 503 on DB failure", async () => {
      const okRes = await handleHealthGet(appClient.pool);
      expect(okRes.status).toBe(200);
      const okJson = await okRes.json();
      expect(okJson.status).toBe("ok");
      expect(okJson.database).toBe("ok");

      const deadClient = createDbClient("postgres://intercept_app:bad@127.0.0.1:1/dead", {
        connectionTimeoutMillis: 300,
      });
      try {
        const failRes = await handleHealthGet(deadClient.pool, 500);
        expect(failRes.status).toBe(503);
        const failJson = await failRes.json();
        expect(failJson.status).toBe("unhealthy");
      } finally {
        await deadClient.close();
      }
    });

    it("GET /api/me returns 401 JSON when unauthenticated and 200 JSON with Learner metadata when verified", async () => {
      const clock = new VirtualClock(new Date("2026-12-22T05:00:00.000Z"));
      const unauthRes = await handleMeGet({
        auth: fakeAuthPort(null),
        db: appClient.db,
        clock,
      });
      expect(unauthRes.status).toBe(401);
      expect(unauthRes.headers.get("content-type")).toContain("application/json");
      const unauthBody = await unauthRes.json();
      expect(unauthBody.error).toBe("unauthenticated");

      const okRes = await handleMeGet({
        auth: fakeAuthPort({
          workosUserId: "user_me_ok",
          email: "me@example.com",
          emailVerified: true,
        }),
        db: appClient.db,
        clock,
      });
      expect(okRes.status).toBe(200);
      const okBody = await okRes.json();
      expect(okBody.learnerId).toBeTruthy();
      expect(okBody.status).toBe("active");
      expect(okBody.blueprintVersion).toBe("1.2");
    });

    it("GET /api/roadmap returns 6 CCAR-F v1.2 Topics with RLS-isolated completion indicators per Learner", async () => {
      const clock = new VirtualClock(new Date("2026-12-22T05:15:00.000Z"));
      const authA = fakeAuthPort({
        workosUserId: "user_roadmap_a",
        email: "roadmap-a@example.com",
        emailVerified: true,
      });
      const authB = fakeAuthPort({
        workosUserId: "user_roadmap_b",
        email: "roadmap-b@example.com",
        emailVerified: true,
      });

      const resolvedA = await resolveVerifiedLearner(authA, appClient.db, clock);
      expect(resolvedA.ok).toBe(true);
      if (!resolvedA.ok) {
        return;
      }

      await upsertLearnerLessonProgress(appClient.db, resolvedA.learner.learnerId, {
        topicId: "topic-1-agentic-architecture",
        lessonId: "lesson-1-1",
        status: "completed",
      });

      const resA = await handleRoadmapGet({ auth: authA, db: appClient.db, clock });
      expect(resA.status).toBe(200);
      const bodyA = await resA.json();
      expect(bodyA.topics).toHaveLength(6);
      expect(bodyA.completedLessons).toBe(1);
      expect(bodyA.topics[0].completedLessons).toBe(1);

      const resB = await handleRoadmapGet({ auth: authB, db: appClient.db, clock });
      expect(resB.status).toBe(200);
      const bodyB = await resB.json();
      expect(bodyB.topics).toHaveLength(6);
      expect(bodyB.completedLessons).toBe(0);
      expect(bodyB.topics[0].completedLessons).toBe(0);
    });
  });
});
