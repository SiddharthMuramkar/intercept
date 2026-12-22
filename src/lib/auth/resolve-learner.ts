import { validateVerifiedIdentity } from "@/core/auth/policy";
import type { AuthenticatedIdentity, AuthPort, LearnerRecord } from "@/core/ports/auth";
import { type Clock, SystemClock } from "@/core/ports/clock";
import type { AppDb } from "@/db/client";
import { resolveOrCreateLearner } from "@/db/rls";

export type ResolvedLearnerResult =
  | {
      ok: true;
      learner: LearnerRecord;
      identity: AuthenticatedIdentity;
    }
  | {
      ok: false;
      code: "unauthenticated" | "email_verification_required";
      status: 401;
    }
  | {
      ok: false;
      code: "learner_suspended";
      status: 403;
    };

export async function resolveVerifiedLearner(
  auth: AuthPort,
  db: AppDb,
  clock: Clock = new SystemClock(),
): Promise<ResolvedLearnerResult> {
  const identity = await auth.getAuthenticatedIdentity();
  const verification = validateVerifiedIdentity(identity);

  if (!verification.ok) {
    return verification;
  }

  const learner = await resolveOrCreateLearner(db, {
    workosUserId: verification.identity.workosUserId,
    emailVerifiedAt: clock.now(),
  });

  if (learner.status === "suspended") {
    return {
      ok: false,
      code: "learner_suspended",
      status: 403,
    };
  }

  return {
    ok: true,
    learner,
    identity: verification.identity,
  };
}
