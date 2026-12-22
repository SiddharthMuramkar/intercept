import { describe, expect, it } from "vitest";
import { isE2EAuthSeedEnabled, validateE2ESeedRequest } from "@/core/auth/e2e-seed-guard";
import { evaluateRouteAccess, validateVerifiedIdentity } from "@/core/auth/policy";
import { SystemClock, VirtualClock } from "@/core/ports/clock";

describe("Core Auth Policy & E2E Seed Guard", () => {
  describe("evaluateRouteAccess", () => {
    it("allows public /api/health without authentication", () => {
      expect(evaluateRouteAccess("/api/health", null)).toEqual({
        decision: "allow",
      });
    });

    it("allows WorkOS login, callback, logout, and auth status routes without session", () => {
      expect(evaluateRouteAccess("/login", null)).toEqual({ decision: "allow" });
      expect(evaluateRouteAccess("/callback", null)).toEqual({ decision: "allow" });
      expect(evaluateRouteAccess("/logout", null)).toEqual({ decision: "allow" });
      expect(evaluateRouteAccess("/auth/verify-email", null)).toEqual({
        decision: "allow",
      });
      expect(evaluateRouteAccess("/auth/suspended", null)).toEqual({
        decision: "allow",
      });
    });

    it("returns 401 JSON decision (never redirect) for unauthenticated /api/* requests", () => {
      expect(evaluateRouteAccess("/api/me", null)).toEqual({
        decision: "json_error",
        status: 401,
        code: "unauthenticated",
        message: "Authentication is required to access this endpoint.",
      });
      expect(evaluateRouteAccess("/api/roadmap", null)).toEqual({
        decision: "json_error",
        status: 401,
        code: "unauthenticated",
        message: "Authentication is required to access this endpoint.",
      });
    });

    it("redirects unauthenticated browser routes to WorkOS sign-in", () => {
      expect(evaluateRouteAccess("/", null)).toEqual({
        decision: "redirect_signin",
      });
      expect(evaluateRouteAccess("/topics/topic-1-agentic-architecture", null)).toEqual({
        decision: "redirect_signin",
      });
    });

    it("enforces verified email on both /api/* (401 JSON) and browser routes (redirect to verify-email)", () => {
      const unverified = {
        workosUserId: "user_01UNVERIFIED",
        email: "learner@example.com",
        emailVerified: false,
      };

      expect(evaluateRouteAccess("/api/me", unverified)).toEqual({
        decision: "json_error",
        status: 401,
        code: "email_verification_required",
        message: "A verified email address is required before accessing Intercept.",
      });

      expect(evaluateRouteAccess("/", unverified)).toEqual({
        decision: "redirect_verify_email",
        location: "/auth/verify-email",
      });
    });

    it("allows authenticated verified identities on protected routes and APIs", () => {
      const verified = {
        workosUserId: "user_01VERIFIED",
        email: "architect@example.com",
        emailVerified: true,
      };

      expect(evaluateRouteAccess("/", verified)).toEqual({ decision: "allow" });
      expect(evaluateRouteAccess("/api/me", verified)).toEqual({ decision: "allow" });
    });
  });

  describe("validateVerifiedIdentity", () => {
    it("rejects null or unverified identities", () => {
      expect(validateVerifiedIdentity(null)).toEqual({
        ok: false,
        code: "unauthenticated",
        status: 401,
      });
      expect(
        validateVerifiedIdentity({
          workosUserId: "user_1",
          email: "test@example.com",
          emailVerified: false,
        }),
      ).toEqual({
        ok: false,
        code: "email_verification_required",
        status: 401,
      });
    });

    it("accepts verified identities", () => {
      const identity = {
        workosUserId: "user_1",
        email: "test@example.com",
        emailVerified: true,
      };
      expect(validateVerifiedIdentity(identity)).toEqual({
        ok: true,
        identity,
      });
    });
  });

  describe("isE2EAuthSeedEnabled (hard-disabled in production)", () => {
    it("ALWAYS returns false when NODE_ENV is production even if ALLOW_E2E_AUTH_SEED=true", () => {
      expect(
        isE2EAuthSeedEnabled({
          NODE_ENV: "production",
          ALLOW_E2E_AUTH_SEED: "true",
        }),
      ).toBe(false);
    });

    it("returns false when ALLOW_E2E_AUTH_SEED is missing or not 'true'", () => {
      expect(isE2EAuthSeedEnabled({ NODE_ENV: "development" })).toBe(false);
      expect(
        isE2EAuthSeedEnabled({
          NODE_ENV: "development",
          ALLOW_E2E_AUTH_SEED: "false",
        }),
      ).toBe(false);
      expect(
        isE2EAuthSeedEnabled({
          NODE_ENV: "test",
          ALLOW_E2E_AUTH_SEED: "1",
        }),
      ).toBe(false);
    });

    it("returns true only in non-production when ALLOW_E2E_AUTH_SEED=true", () => {
      expect(
        isE2EAuthSeedEnabled({
          NODE_ENV: "development",
          ALLOW_E2E_AUTH_SEED: "true",
        }),
      ).toBe(true);
      expect(
        isE2EAuthSeedEnabled({
          NODE_ENV: "test",
          ALLOW_E2E_AUTH_SEED: "true",
        }),
      ).toBe(true);
    });

    it("validates seed request payload strictly", () => {
      const parsed = validateE2ESeedRequest({
        workosUserId: "user_e2e_1",
        email: "e2e@example.com",
        emailVerified: true,
      });
      expect(parsed.ok).toBe(true);
      if (parsed.ok) {
        expect(parsed.value.workosUserId).toBe("user_e2e_1");
        expect(parsed.value.emailVerified).toBe(true);
      }

      const invalid = validateE2ESeedRequest({ workosUserId: "" });
      expect(invalid.ok).toBe(false);
    });
  });

  describe("Clock port implementations", () => {
    it("VirtualClock advances deterministically and SystemClock returns current time", () => {
      const virtual = new VirtualClock(new Date("2026-12-22T00:00:00.000Z"));
      expect(virtual.now().toISOString()).toBe("2026-12-22T00:00:00.000Z");
      virtual.advanceMs(60_000);
      expect(virtual.now().toISOString()).toBe("2026-12-22T00:01:00.000Z");

      const system = new SystemClock();
      expect(system.now()).toBeInstanceOf(Date);
    });
  });
});
