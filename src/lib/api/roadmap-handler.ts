import { NextResponse } from "next/server";
import type { AuthPort } from "@/core/ports/auth";
import { type Clock, SystemClock } from "@/core/ports/clock";
import { computeRoadmapOverview } from "@/core/roadmap/topics";
import type { AppDb } from "@/db/client";
import { getLearnerLessonProgress } from "@/db/repositories/learner-progress";
import { resolveVerifiedLearner } from "@/lib/auth/resolve-learner";

export async function handleRoadmapGet(deps: {
  auth: AuthPort;
  db: AppDb;
  clock?: Clock;
}): Promise<NextResponse> {
  const resolved = await resolveVerifiedLearner(
    deps.auth,
    deps.db,
    deps.clock ?? new SystemClock(),
  );

  if (!resolved.ok) {
    return NextResponse.json(
      {
        error: resolved.code,
        message:
          resolved.code === "email_verification_required"
            ? "A verified email address is required before accessing Intercept."
            : resolved.code === "learner_suspended"
              ? "This Learner record is currently suspended."
              : "Authentication is required to access this endpoint.",
      },
      {
        status: resolved.status,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }

  const progress = await getLearnerLessonProgress(deps.db, resolved.learner.learnerId);
  const overview = computeRoadmapOverview(progress);

  return NextResponse.json(overview, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
