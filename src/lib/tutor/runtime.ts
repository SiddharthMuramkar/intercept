import "server-only";

import type { Clock } from "@/core/ports/clock";
import type { TutorModelPort } from "@/core/ports/tutor-model";
import { LITHOSAI_BASE_URL, LITHOSAI_TUTOR_MODEL } from "@/core/tutor/constants";
import { LithosAiError } from "@/core/tutor/errors";
import { createLithosAiAdapter } from "@/core/tutor/lithosai-adapter";
import { type AppDb, getDb, getPool } from "@/db/client";
import { recordAiCallTelemetry } from "@/db/repositories/observability";
import { getRegisteredLesson } from "@/features/lesson/server/lesson-registry";
import type { LessonTutorContext, TestDebriefTutorContext } from "@/lib/api/tutor-handler";
import { getStaticAssessmentCatalog } from "@/lib/assessment/static-catalog";
import { getTestAttempt } from "@/lib/assessment/test-service";
import { getRuntimeMockExamCatalog } from "@/lib/mock-exam/runtime-catalog";
import { getMockExamSession } from "@/lib/mock-exam/service";
import { getRuntimeLogger } from "@/lib/observability/logger";
import { evaluateAndDispatchOpsAlerts } from "@/lib/observability/ops-monitor";

export { resolveDrillDebriefTutorContext } from "@/lib/drills/drill-debrief-context";

/**
 * Runtime-only LithosAI adapter factory (reads env dynamically on every call so
 * zero URLs or keys are ever baked into Docker images at build time).
 */
export function getRuntimeLithosAiAdapter(options?: {
  readonly maxPreFirstChunkRetries?: number;
}): TutorModelPort {
  const apiKey = process.env.LITHOSAI_API_KEY?.trim() ?? "";
  if (!apiKey) {
    const missingKeyError = () =>
      new LithosAiError({
        message: "LITHOSAI_API_KEY is not configured.",
        kind: "unauthorized",
        httpStatus: 401,
        retryable: false,
      });
    return {
      streamCompletion() {
        return {
          [Symbol.asyncIterator]() {
            return {
              next() {
                return Promise.reject(missingKeyError());
              },
            };
          },
        };
      },
      async completeJson() {
        throw missingKeyError();
      },
    };
  }
  const baseUrl = process.env.LITHOSAI_BASE_URL?.trim() || LITHOSAI_BASE_URL;
  const model = process.env.LITHOSAI_MODEL?.trim() || LITHOSAI_TUTOR_MODEL;
  const logger = getRuntimeLogger();
  return createLithosAiAdapter({
    apiKey,
    baseUrl,
    model,
    ...(options?.maxPreFirstChunkRetries !== undefined
      ? { maxPreFirstChunkRetries: options.maxPreFirstChunkRetries }
      : {}),
    onCallComplete: async (event) => {
      try {
        await recordAiCallTelemetry(getDb(), event);
      } catch (error) {
        logger.warn("Failed to persist LithosAI call telemetry", {
          purpose: event.purpose,
          err: error instanceof Error ? error.message : String(error),
        });
      }
      if (event.httpStatus === 401) {
        void evaluateAndDispatchOpsAlerts({
          db: getDb(),
          pool: getPool(),
          logger,
        }).catch(() => undefined);
      }
    },
  });
}

/**
 * Builds the deterministic, client-safe Lesson canon prefix and valid Widget targets.
 * Contains strictly public Lesson metadata, Break/Fix goal criteria, and dated Runtime Notes.
 */
export async function resolveLessonTutorContext(
  lessonId: string,
): Promise<LessonTutorContext | null> {
  const lesson = getRegisteredLesson(lessonId);
  if (!lesson) {
    return null;
  }
  const { meta, widgetConfig, runtimeNotes } = lesson;

  const lines: string[] = [
    `[Exam Canon (CCAR-F v${meta.blueprintVersion})]`,
    `Lesson ${meta.lessonId}: ${meta.title}`,
    `Subtitle: ${meta.subtitle}`,
    `Exam Domain: ${meta.examDomain ?? "cross-cutting"} | Task Statement: ${meta.taskStatementId ?? "n/a"} | Scenario: ${meta.examScenarioId ?? "n/a"}`,
    `Concepts: ${meta.primaryConceptIds.join(", ")}`,
    `Widget: ${widgetConfig.title} (engine: ${widgetConfig.engineId})`,
    `Simplified summary: ${widgetConfig.simplerViewSummary}`,
    `Break/Fix Goal: ${widgetConfig.goalSpec.title} — ${widgetConfig.goalSpec.successCriteriaSummary}`,
    `Checks: ${widgetConfig.goalSpec.checks.map((c) => `${c.code}: ${c.description}`).join(" | ")}`,
    `Valid Presets: ${widgetConfig.presets.map((p) => p.id).join(", ")}`,
    `Valid Nodes: ${widgetConfig.crossLinkTargets.nodeIds.join(", ")}`,
    `Valid Files: ${widgetConfig.crossLinkTargets.fileIds.join(", ")}`,
    `Step Range: 0..${Math.max(0, widgetConfig.crossLinkTargets.stepCount - 1)}`,
  ];

  if (runtimeNotes.length > 0) {
    lines.push("", "[Live Runtime Notes — strictly excluded from exam grading]");
    for (const note of runtimeNotes) {
      lines.push(
        `- ${note.id} (verified ${note.verifiedAt}): Exam truth: ${note.examTruth} | Live runtime: ${note.runtimeBehavior}`,
      );
    }
  }

  return {
    contextPrefix: lines.join("\n"),
    validTargets: {
      nodeIds: widgetConfig.crossLinkTargets.nodeIds,
      fileIds: widgetConfig.crossLinkTargets.fileIds,
      presetIds: widgetConfig.presets.map((p) => p.id),
      maxStepIndex: Math.max(0, widgetConfig.crossLinkTargets.stepCount - 1),
    },
  };
}

/**
 * Loads post-submission Test debrief context under RLS.
 * Strictly refuses to expose item keys or rationales if the attempt is still `in_progress`.
 */
export async function resolveTestDebriefTutorContext(
  db: AppDb,
  clock: Clock,
  learnerId: string,
  attemptId: string,
): Promise<TestDebriefTutorContext | null> {
  const attempt = await getTestAttempt(
    { db, clock, catalog: getStaticAssessmentCatalog() },
    { learnerId, attemptId },
  );
  if (!attempt) {
    return null;
  }
  if (attempt.status !== "submitted") {
    return { status: "in_progress" };
  }

  const lines: string[] = [
    `[Exam Canon (CCAR-F v1.2)] Submitted Lesson Test Debrief — Lesson ${attempt.lessonId}`,
    `Score: ${attempt.correctCount}/${attempt.itemCount}`,
    "Widget mutations are DISABLED during debriefs. Coach strictly from the graded items below.",
  ];

  for (const item of attempt.items) {
    lines.push(
      "",
      `Question ${item.position} (${item.itemId}): ${item.isCorrect ? "CORRECT" : "INCORRECT"}${item.flagged ? " [Flagged]" : ""}`,
      `Stem: ${item.stem}`,
      `Chosen: ${item.chosen} | Correct: ${item.correct}`,
      `Winning Rationale: ${item.correctRationale}`,
      `Option A: ${item.optionRationales.A}`,
      `Option B: ${item.optionRationales.B}`,
      `Option C: ${item.optionRationales.C}`,
      `Option D: ${item.optionRationales.D}`,
    );
    if (item.misconception) {
      lines.push(
        `Misconception Triggered: ${item.misconception.code} — ${item.misconception.title}. Remediation: ${item.misconception.remediationHint}`,
      );
    }
  }

  return {
    status: "submitted",
    contextPrefix: lines.join("\n"),
  };
}

/**
 * Loads post-finalization Mock Exam debrief context under RLS.
 * Strictly refuses to expose item keys or rationales while `in_progress`.
 */
export async function resolveMockDebriefTutorContext(
  db: AppDb,
  clock: Clock,
  learnerId: string,
  mockSessionId: string,
): Promise<TestDebriefTutorContext | null> {
  const session = await getMockExamSession(
    { db, clock, catalog: getRuntimeMockExamCatalog() },
    { learnerId, sessionId: mockSessionId },
  );
  if (!session) {
    return null;
  }
  if (session.status === "in_progress") {
    return { status: "in_progress" };
  }

  const modeLabel =
    session.mode === "strict"
      ? "Strict Mock Exam"
      : "Repeat Practice Mock (excluded from Simulated Readiness Score)";
  const lines: string[] = [
    `[Exam Canon (CCAR-F v${session.blueprintVersion})] Finalized ${modeLabel} Debrief`,
    `Status: ${session.status} | Score: ${session.report.scoreCorrect}/${session.report.scoreTotal} (Answered: ${session.report.answeredCount}, Unanswered: ${session.report.unansweredCount})`,
    session.report.simulatedReadinessScore !== null
      ? `Simulated Readiness Score: ${session.report.simulatedReadinessScore} / 1000`
      : "Simulated Readiness Score: excluded (Repeat Practice Mock)",
    "Widget mutations are DISABLED during debriefs. Coach strictly from the graded items below.",
  ];

  for (const item of session.items) {
    const statusText =
      item.selectedDisplay === null ? "UNANSWERED" : item.isCorrect ? "CORRECT" : "INCORRECT";
    lines.push(
      "",
      `Q${item.position} (${item.itemId} · ${item.scenarioId} · ${item.examDomain}): ${statusText}${item.flagged ? " [Flagged]" : ""}`,
      `Chosen: ${item.selectedDisplay ?? "none"} | Correct: ${item.correctDisplay}`,
      `Winning Rationale: ${item.correctRationale}`,
    );
    if (item.misconception) {
      lines.push(
        `Misconception: ${item.misconception.code} — ${item.misconception.title}. Remediation: ${item.misconception.remediationHint}`,
      );
    }
  }

  return {
    status: "submitted",
    contextPrefix: lines.join("\n"),
  };
}
