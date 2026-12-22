import "server-only";

import type { Clock } from "@/core/ports/clock";
import type { AppDb } from "@/db/client";
import type { DrillDebriefTutorContext } from "@/lib/api/tutor-handler";
import { getStaticAssessmentCatalog } from "@/lib/assessment/static-catalog";
import { getScenarioDrill } from "@/lib/drills/drill-service";

/**
 * Loads post-answer Scenario Drill debrief context for ONE specific submitted item under RLS.
 * Strictly refuses to expose keys, rationales, or unanswered items from the drill.
 */
export async function resolveDrillDebriefTutorContext(
  db: AppDb,
  clock: Clock,
  learnerId: string,
  drillId: string,
  itemId: string,
): Promise<DrillDebriefTutorContext | null> {
  const drill = await getScenarioDrill(
    { db, clock, catalog: getStaticAssessmentCatalog() },
    { learnerId, drillId },
  );
  if (!drill) {
    return null;
  }
  const item = drill.items.find((entry) => entry.itemId === itemId);
  if (!item) {
    return null;
  }
  if (item.status !== "submitted" || !item.debrief) {
    return { status: "unanswered" };
  }

  const lines: string[] = [
    `[Exam Canon (CCAR-F v1.2)] Submitted Scenario Drill Debrief — ${item.scenarioId} (${item.itemId})`,
    "Widget mutations are DISABLED during debriefs. Coach strictly from this single graded item below.",
    "",
    `Result: ${item.debrief.isCorrect ? "CORRECT" : "INCORRECT"}${item.debrief.flagged ? " [Flagged]" : ""}`,
    `Exam Scenario Brief: ${item.scenarioBrief}`,
    `Stem: ${item.stem}`,
    `Chosen: ${item.debrief.chosen} | Correct: ${item.debrief.correct}`,
    `Winning Rationale: ${item.debrief.correctRationale}`,
    `Option A: ${item.debrief.optionRationales.A}`,
    `Option B: ${item.debrief.optionRationales.B}`,
    `Option C: ${item.debrief.optionRationales.C}`,
    `Option D: ${item.debrief.optionRationales.D}`,
  ];
  if (item.debrief.misconception) {
    lines.push(
      `Misconception Triggered: ${item.debrief.misconception.code} — ${item.debrief.misconception.title}. Remediation: ${item.debrief.misconception.remediationHint}`,
    );
  }
  if (item.debrief.isNovelTransfer) {
    lines.push("FSRS-7 Credit: Easy (novel Exam Scenario transfer).");
  }

  return {
    status: "submitted",
    contextPrefix: lines.join("\n"),
  };
}
