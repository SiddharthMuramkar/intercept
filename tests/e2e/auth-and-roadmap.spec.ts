import { expect, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { CCAR_F_EXAM_GUIDE_PDF_URL } from "@/core/roadmap/topics";
import { createDbClient } from "@/db/client";
import { upsertLearnerLessonProgress } from "@/db/repositories/learner-progress";
import { resolveOrCreateLearner } from "@/db/rls";
import { learners } from "@/db/schema";
import {
  getE2EAdminDatabaseUrl,
  getE2EAppDatabaseUrl,
  getE2EBaseUrl,
  seedAuthCookie,
} from "./helpers/auth-seed";

test.describe("Intercept App Shell, WorkOS Auth, RLS & Open 6-Topic Roadmap", () => {
  test("GET /api/health returns 200 without auth while /api/* returns 401 JSON and / redirects to WorkOS AuthKit", async ({
    request,
  }) => {
    const baseUrl = getE2EBaseUrl();

    const healthRes = await request.get(`${baseUrl}/api/health`, { maxRedirects: 0 });
    expect(healthRes.status()).toBe(200);
    const healthJson = await healthRes.json();
    expect(healthJson).toMatchObject({ status: "ok", database: "ok" });

    // Unauthenticated /api/* MUST return 401 JSON (never 302 HTML)
    for (const apiPath of ["/api/me", "/api/roadmap"]) {
      const apiRes = await request.get(`${baseUrl}${apiPath}`, { maxRedirects: 0 });
      expect(apiRes.status()).toBe(401);
      expect(apiRes.headers()["content-type"]).toContain("application/json");
      const body = await apiRes.json();
      expect(body.error).toBe("unauthenticated");
    }

    // Unauthenticated protected browser route redirects to WorkOS AuthKit with runtime WORKOS_REDIRECT_URI
    const homeRes = await request.get(`${baseUrl}/`, { maxRedirects: 0 });
    expect([302, 307]).toContain(homeRes.status());
    const location = homeRes.headers().location ?? "";
    expect(location).toContain("api.workos.com/user_management/authorize");
    expect(location).toContain(encodeURIComponent(`${baseUrl}/callback`));
  });

  test("unverified WorkOS email is rejected from /api/me (401 JSON, zero learners row) and routed to /auth/verify-email", async ({
    browser,
  }) => {
    const baseUrl = getE2EBaseUrl();
    const context = await browser.newContext();
    try {
      await seedAuthCookie(context, {
        workosUserId: "user_e2e_unverified",
        email: "unverified-e2e@example.com",
        emailVerified: false,
      });

      const meRes = await context.request.get(`${baseUrl}/api/me`, { maxRedirects: 0 });
      expect(meRes.status()).toBe(401);
      const meBody = await meRes.json();
      expect(meBody.error).toBe("email_verification_required");

      // Confirm zero `learners` row was provisioned in Postgres
      const adminDb = createDbClient(getE2EAdminDatabaseUrl());
      try {
        const rows = await adminDb.db
          .select()
          .from(learners)
          .where(eq(learners.workosUserId, "user_e2e_unverified"));
        expect(rows).toHaveLength(0);
      } finally {
        await adminDb.close();
      }

      const page = await context.newPage();
      await page.goto(`${baseUrl}/`);
      await expect(page).toHaveURL(/\/auth\/verify-email$/);
      await expect(
        page.getByRole("heading", { name: "Verify your email to enter Intercept" }),
      ).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test("verified Learner lands directly on Obsidian 6-Topic CCAR-F v1.2 roadmap with open navigation, PDF link, and RLS-isolated progress", async ({
    browser,
  }) => {
    const baseUrl = getE2EBaseUrl();
    const contextA = await browser.newContext();
    const contextB = await browser.newContext();

    try {
      const { setCookieHeader } = await seedAuthCookie(contextA, {
        workosUserId: "user_e2e_verified_alpha",
        email: "alpha-e2e@example.com",
        emailVerified: true,
      });
      expect(setCookieHeader).toContain("Max-Age=2592000");
      expect(setCookieHeader.toLowerCase()).toContain("samesite=lax");
      expect(setCookieHeader).toContain("HttpOnly");

      await seedAuthCookie(contextB, {
        workosUserId: "user_e2e_verified_beta",
        email: "beta-e2e@example.com",
        emailVerified: true,
      });

      // Provision Learner A and persist 1 completed Lesson under non-superuser intercept_app RLS
      const appDb = createDbClient(getE2EAppDatabaseUrl());
      try {
        const learnerA = await resolveOrCreateLearner(appDb.db, {
          workosUserId: "user_e2e_verified_alpha",
          emailVerifiedAt: new Date("2026-12-22T06:00:00.000Z"),
        });
        await upsertLearnerLessonProgress(appDb.db, learnerA.learnerId, {
          topicId: "topic-1-agentic-architecture",
          lessonId: "lesson-1-1",
          status: "completed",
        });
      } finally {
        await appDb.close();
      }

      // Learner A lands directly on "/" with zero baseline diagnostic gate
      const pageA = await contextA.newPage();
      await pageA.goto(`${baseUrl}/`);
      await expect(pageA).toHaveURL(`${baseUrl}/`);
      await expect(
        pageA.getByRole("heading", { name: "Claude Certified Architect – Foundations" }),
      ).toBeVisible();

      // Verify Pi Field Guide Obsidian + Warm Sand visual tokens & font variables
      const tokens = await pageA.evaluate(() => {
        const rootStyle = getComputedStyle(document.documentElement);
        const bodyStyle = getComputedStyle(document.body);
        return {
          bgCanvas: rootStyle.getPropertyValue("--bg-canvas").trim(),
          accentSand: rootStyle.getPropertyValue("--accent-sand").trim(),
          borderInteractive: rootStyle.getPropertyValue("--border-interactive").trim(),
          bodyBg: bodyStyle.backgroundColor,
          hasSerifVar: rootStyle.getPropertyValue("--font-instrument-serif").trim().length > 0,
          hasSansVar: rootStyle.getPropertyValue("--font-geist").trim().length > 0,
          hasMonoVar: rootStyle.getPropertyValue("--font-jetbrains-mono").trim().length > 0,
        };
      });
      expect(tokens.bgCanvas).toBe("#0d0f14");
      expect(tokens.accentSand).toBe("#f0d2a0");
      expect(tokens.borderInteractive).toBe("#616a80");
      expect(tokens.bodyBg).toBe("rgb(13, 15, 20)");
      expect(tokens.hasSerifVar).toBe(true);
      expect(tokens.hasSansVar).toBe(true);
      expect(tokens.hasMonoVar).toBe(true);

      // Verify all 6 CCAR-F v1.2 Topics render with completion indicator for Learner A
      await expect(pageA.locator('[data-testid^="topic-card-"]')).toHaveCount(6);
      await expect(pageA.getByTestId("overall-completion")).toContainText("1 / 36 Lessons");

      // Verify optional external link to official CCAR-F v1.2 Exam Guide PDF
      const pdfLink = pageA.getByTestId("exam-guide-pdf-link");
      await expect(pdfLink).toHaveAttribute("href", CCAR_F_EXAM_GUIDE_PDF_URL);
      await expect(pdfLink).toHaveAttribute("target", "_blank");
      await expect(pdfLink).toHaveAttribute("rel", /noopener/);

      // Verify open non-punitive navigation: jump directly into Topic 6 without completing Topics 1–5
      await pageA.getByTestId("topic-card-6").getByRole("link", { name: "Open Topic" }).click();
      await expect(pageA).toHaveURL(/\/topics\/topic-6-exam-scenarios$/);
      await expect(
        pageA.getByText("Exam Scenario 4: Developer Productivity with Claude"),
      ).toBeVisible();
      await expect(pageA.getByText("Exam Scenario 6: Structured Data Extraction")).toBeVisible();

      // Lesson 1.1 seed appears on the Topic 1 roadmap after curriculum:sync
      await pageA.goto(`${baseUrl}/topics/topic-1-agentic-architecture`);
      await expect(pageA.getByTestId("topic-lesson-lesson-1-1")).toBeVisible();
      await expect(
        pageA.getByText("Design and implement agentic loops for autonomous task execution"),
      ).toBeVisible();
      await expect(pageA.getByTestId("lesson-verified-badge-lesson-1-1")).toContainText(
        "Verified · 4 Test items",
      );

      // Verify Learner B sees strictly 0 / 36 Lessons (RLS cross-Learner isolation in live UI)
      const pageB = await contextB.newPage();
      await pageB.goto(`${baseUrl}/`);
      await expect(pageB.getByTestId("overall-completion")).toContainText("0 / 36 Lessons");
    } finally {
      await contextA.close();
      await contextB.close();
    }
  });
});
