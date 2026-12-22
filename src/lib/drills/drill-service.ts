import { randomUUID } from "node:crypto";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import {
  authoredLetterAt,
  createOptionOrder,
  displayLetterOf,
  isOptionLetter,
  type OptionOrder,
} from "@/core/assessment/option-order";
import {
  DRILL_DOMAIN_IDS,
  DRILL_MODES,
  DRILL_SCENARIO_IDS,
  type DrillExamDomainId,
  type DrillExamScenarioId,
  type DrillMode,
  domainIdToNumber,
  numberToDomainId,
  PACE_TIMER_30_MIN_SECONDS,
  rankWeakDomains,
  selectDrillItems,
} from "@/core/drills/selection";
import type { Clock } from "@/core/ports/clock";
import { CONCEPTS } from "@/curriculum/registries";
import type { AppDb } from "@/db/client";
import { withLearnerTx } from "@/db/rls";
import {
  learnerConceptState,
  learnerItemExposure,
  scenarioDrillAnswers,
  scenarioDrills,
} from "@/db/schema";
import type { AssessmentCatalog } from "@/lib/assessment/catalog";
import {
  buildItemView,
  gradeAndPersistMemoryBatch,
  lockLearnerMemory,
  readMemorySummary,
  readOrders,
} from "@/lib/assessment/memory-updater";
import type { DisplayLetter } from "@/lib/assessment/views";
import type {
  DrillItemDebriefView,
  DrillItemView,
  DrillLauncherMetaView,
  DrillSessionView,
  DrillSubmitItemResponse,
} from "./views";

export type DrillErrorCode =
  | "no_drill_items"
  | "drill_not_found"
  | "item_not_in_drill"
  | "item_already_answered"
  | "invalid_submission";

export class DrillError extends Error {
  constructor(
    readonly code: DrillErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "DrillError";
  }
}

export interface DrillServiceDeps {
  readonly db: AppDb;
  readonly clock: Clock;
  readonly catalog: AssessmentCatalog;
  readonly newSeed?: () => string;
}

function buildDrillView(
  catalog: AssessmentCatalog,
  drill: typeof scenarioDrills.$inferSelect,
  answers: readonly (typeof scenarioDrillAnswers.$inferSelect)[],
): DrillSessionView {
  const orders = readOrders(drill.optionOrders);
  const answerByItem = new Map(answers.map((a) => [a.itemId, a] as const));

  const items: DrillItemView[] = drill.itemIds.map((itemId, index) => {
    const publicItem = catalog.getPublicItem(itemId);
    const order = orders[itemId];
    if (!publicItem || !order) {
      throw new Error(`Drill ${drill.drillId} references unavailable item ${itemId}`);
    }
    if (publicItem.pool !== "drill") {
      throw new Error(`Pool isolation violated: drill ${drill.drillId} references ${itemId}`);
    }
    const base = buildItemView(publicItem, order, index + 1);
    const answer = answerByItem.get(itemId);
    if (!answer) {
      return {
        ...base,
        scenarioId: publicItem.scenarioId,
        status: "unanswered",
      };
    }

    const key = catalog.getKey(itemId);
    if (!key || !isOptionLetter(answer.selectedDisplay)) {
      throw new Error(`Drill ${drill.drillId} cannot reconstruct debrief for ${itemId}`);
    }
    const chosenAuthored = authoredLetterAt(order, answer.selectedDisplay);
    const misconceptionCode = answer.isCorrect
      ? undefined
      : key.distractorMisconceptions[chosenAuthored];
    const misconception = misconceptionCode
      ? catalog.getMisconception(misconceptionCode)
      : undefined;

    const debrief: DrillItemDebriefView = {
      chosen: answer.selectedDisplay,
      correct: displayLetterOf(order, key.correctOption),
      isCorrect: answer.isCorrect,
      flagged: answer.flagged,
      rating: answer.rating,
      isNovelTransfer: answer.isNovelTransfer,
      fastOnly: answer.fastOnly,
      optionRationales: {
        A: key.distractorRationales[order[0]],
        B: key.distractorRationales[order[1]],
        C: key.distractorRationales[order[2]],
        D: key.distractorRationales[order[3]],
      },
      correctRationale: key.winningRationale,
      misconception: misconception
        ? {
            code: misconception.code,
            title: misconception.title,
            remediationHint: misconception.remediationHint,
          }
        : null,
      memory: readMemorySummary(answer.memorySummary),
      answeredAt: answer.answeredAt.toISOString(),
    };

    return {
      ...base,
      scenarioId: publicItem.scenarioId,
      status: "submitted",
      debrief,
    };
  });

  return {
    drillId: drill.drillId,
    mode: drill.mode as DrillMode,
    targetCount: drill.targetCount as 5 | 15,
    itemCount: drill.itemCount,
    filterScenario: (drill.filterScenario as DrillExamScenarioId | null) ?? null,
    filterDomain: drill.filterDomain !== null ? numberToDomainId(drill.filterDomain) : null,
    status: drill.status as "in_progress" | "completed",
    paceTimerSeconds: drill.paceTimerSeconds,
    startedAt: drill.startedAt.toISOString(),
    completedAt: drill.completedAt?.toISOString() ?? null,
    answeredCount: drill.answeredCount,
    correctCount: drill.correctCount,
    items,
  };
}

/**
 * Returns launcher metadata: dynamic pool counts strictly from `pool === "drill"`,
 * weak Exam Domains computed from `learner_concept_state`, and recent drills.
 */
export async function getDrillLauncherMeta(
  deps: DrillServiceDeps,
  input: { learnerId: string },
): Promise<DrillLauncherMetaView> {
  const candidates = deps.catalog.getDrillCandidates();
  const byScenario = Object.fromEntries(DRILL_SCENARIO_IDS.map((s) => [s, 0])) as Record<
    DrillExamScenarioId,
    number
  >;
  const byDomain = Object.fromEntries(DRILL_DOMAIN_IDS.map((d) => [d, 0])) as Record<
    DrillExamDomainId,
    number
  >;

  for (const item of candidates) {
    if (item.pool !== "drill" || item.status !== "verified") continue;
    byScenario[item.scenarioId] += 1;
    byDomain[item.examDomain] += 1;
  }

  return withLearnerTx(deps.db, input.learnerId, async (tx) => {
    const conceptRows = await tx
      .select({
        conceptId: learnerConceptState.conceptId,
        reps: learnerConceptState.reps,
        accuracyEma: learnerConceptState.accuracyEma,
      })
      .from(learnerConceptState)
      .where(eq(learnerConceptState.learnerId, input.learnerId));

    const conceptStates = conceptRows.flatMap((row) => {
      const def = CONCEPTS[row.conceptId as keyof typeof CONCEPTS];
      if (!def) return [];
      return [
        {
          conceptId: row.conceptId,
          examDomain: def.examDomain,
          reps: row.reps,
          accuracyEma: row.accuracyEma,
        },
      ];
    });

    const recent = await tx
      .select()
      .from(scenarioDrills)
      .where(eq(scenarioDrills.learnerId, input.learnerId))
      .orderBy(desc(scenarioDrills.startedAt))
      .limit(10);

    return {
      available: {
        total: candidates.filter((c) => c.pool === "drill" && c.status === "verified").length,
        byScenario,
        byDomain,
      },
      weakDomains: rankWeakDomains({ conceptStates }),
      recentDrills: recent.map((row) => ({
        drillId: row.drillId,
        mode: row.mode as DrillMode,
        filterScenario: (row.filterScenario as DrillExamScenarioId | null) ?? null,
        filterDomain: row.filterDomain !== null ? numberToDomainId(row.filterDomain) : null,
        status: row.status as "in_progress" | "completed",
        paceTimerSeconds: row.paceTimerSeconds,
        itemCount: row.itemCount,
        targetCount: row.targetCount as 5 | 15,
        answeredCount: row.answeredCount,
        correctCount: row.correctCount,
        startedAt: row.startedAt.toISOString(),
        completedAt: row.completedAt?.toISOString() ?? null,
      })),
    };
  });
}

export async function startScenarioDrill(
  deps: DrillServiceDeps,
  input: {
    learnerId: string;
    mode: DrillMode;
    filterScenario?: DrillExamScenarioId | null;
    filterDomain?: DrillExamDomainId | null;
    paceTimerEnabled?: boolean;
  },
): Promise<DrillSessionView> {
  const { learnerId, mode } = input;
  const filterScenario = input.filterScenario ?? null;
  const filterDomain = input.filterDomain ?? null;
  const paceTimerSeconds = input.paceTimerEnabled ? PACE_TIMER_30_MIN_SECONDS : null;
  const seedBase = deps.newSeed?.() ?? randomUUID();

  return withLearnerTx(deps.db, learnerId, async (tx) => {
    await lockLearnerMemory(tx, learnerId);

    const priorExposures = await tx
      .select({ itemId: learnerItemExposure.itemId })
      .from(learnerItemExposure)
      .where(
        and(
          eq(learnerItemExposure.learnerId, learnerId),
          eq(learnerItemExposure.pool, "drill"),
          isNotNull(learnerItemExposure.answeredAt),
        ),
      );
    const answeredItemIds = new Set(priorExposures.map((r) => r.itemId));

    const conceptRows = await tx
      .select({
        conceptId: learnerConceptState.conceptId,
        reps: learnerConceptState.reps,
        accuracyEma: learnerConceptState.accuracyEma,
      })
      .from(learnerConceptState)
      .where(eq(learnerConceptState.learnerId, learnerId));
    const conceptStrengthById = new Map<string, number>();
    for (const row of conceptRows) {
      if (row.reps > 0) {
        conceptStrengthById.set(row.conceptId, row.accuracyEma);
      }
    }

    const selection = selectDrillItems({
      candidates: deps.catalog.getDrillCandidates(),
      mode,
      filterScenario,
      filterDomain,
      answeredItemIds,
      conceptStrengthById,
      seed: seedBase,
    });

    if (selection.selected.length === 0) {
      throw new DrillError(
        "no_drill_items",
        "No verified Scenario Drill items match the selected filter.",
      );
    }

    // Belt-and-suspenders pool isolation check before persistence.
    for (const candidate of selection.selected) {
      const pub = deps.catalog.getPublicItem(candidate.itemId);
      if (pub?.pool !== "drill") {
        throw new Error(`Pool isolation invariant failed for item ${candidate.itemId}`);
      }
    }

    const orders: Record<string, OptionOrder> = {};
    for (const candidate of selection.selected) {
      orders[candidate.itemId] = createOptionOrder(`${seedBase}:${candidate.itemId}`);
    }

    const now = deps.clock.now();
    const [drill] = await tx
      .insert(scenarioDrills)
      .values({
        learnerId,
        mode,
        targetCount: DRILL_MODES[mode].targetCount,
        itemCount: selection.selected.length,
        filterScenario,
        filterDomain: filterDomain ? domainIdToNumber(filterDomain) : null,
        status: "in_progress",
        itemIds: selection.selected.map((i) => i.itemId),
        optionOrders: orders,
        paceTimerSeconds,
        answeredCount: 0,
        correctCount: 0,
        startedAt: now,
      })
      .returning();
    if (!drill) {
      throw new Error("scenario_drills insert returned no row");
    }

    await tx.insert(learnerItemExposure).values(
      selection.selected.map((item, index) => ({
        learnerId,
        itemId: item.itemId,
        attemptId: drill.drillId,
        pool: "drill",
        deliveredAt: now,
        displayPosition: index + 1,
      })),
    );

    return buildDrillView(deps.catalog, drill, []);
  });
}

export async function getScenarioDrill(
  deps: DrillServiceDeps,
  input: { learnerId: string; drillId: string },
): Promise<DrillSessionView | null> {
  return withLearnerTx(deps.db, input.learnerId, async (tx) => {
    const [drill] = await tx
      .select()
      .from(scenarioDrills)
      .where(
        and(
          eq(scenarioDrills.drillId, input.drillId),
          eq(scenarioDrills.learnerId, input.learnerId),
        ),
      )
      .limit(1);
    if (!drill) {
      return null;
    }
    const answers = await tx
      .select()
      .from(scenarioDrillAnswers)
      .where(
        and(
          eq(scenarioDrillAnswers.drillId, input.drillId),
          eq(scenarioDrillAnswers.learnerId, input.learnerId),
        ),
      );
    return buildDrillView(deps.catalog, drill, answers);
  });
}

export async function submitDrillItemAnswer(
  deps: DrillServiceDeps,
  input: {
    learnerId: string;
    drillId: string;
    itemId: string;
    selected: DisplayLetter;
    flagged: boolean;
  },
): Promise<DrillSubmitItemResponse> {
  const { learnerId, drillId, itemId, selected, flagged } = input;
  if (!isOptionLetter(selected)) {
    throw new DrillError("invalid_submission", "Selected option must be A, B, C, or D.");
  }
  const now = deps.clock.now();

  return withLearnerTx(deps.db, learnerId, async (tx) => {
    await lockLearnerMemory(tx, learnerId);

    const [drill] = await tx
      .select()
      .from(scenarioDrills)
      .where(and(eq(scenarioDrills.drillId, drillId), eq(scenarioDrills.learnerId, learnerId)))
      .for("update")
      .limit(1);
    if (!drill) {
      throw new DrillError("drill_not_found", "Scenario Drill not found.");
    }
    if (!drill.itemIds.includes(itemId)) {
      throw new DrillError("item_not_in_drill", "Item does not belong to this Scenario Drill.");
    }

    const publicItem = deps.catalog.getPublicItem(itemId);
    if (publicItem?.pool !== "drill") {
      throw new Error(`Pool isolation invariant failed for drill item ${itemId}`);
    }

    const [existingAnswer] = await tx
      .select({ itemId: scenarioDrillAnswers.itemId })
      .from(scenarioDrillAnswers)
      .where(
        and(
          eq(scenarioDrillAnswers.drillId, drillId),
          eq(scenarioDrillAnswers.learnerId, learnerId),
          eq(scenarioDrillAnswers.itemId, itemId),
        ),
      )
      .limit(1);
    if (existingAnswer) {
      throw new DrillError(
        "item_already_answered",
        "This Scenario Drill item has already been submitted.",
      );
    }

    const orders = readOrders(drill.optionOrders);
    const graded = await gradeAndPersistMemoryBatch(tx, {
      learnerId,
      attemptId: drillId,
      sourcePool: "drill",
      reviewContext: "scenario_drill",
      answers: [{ itemId, selected, flagged }],
      orders,
      catalog: deps.catalog,
      now,
    });
    const answerRow = graded.answers[0];
    if (!answerRow) {
      throw new Error("Grading returned no answer row");
    }

    await tx.insert(scenarioDrillAnswers).values({
      drillId,
      learnerId,
      itemId: answerRow.itemId,
      selectedDisplay: answerRow.selectedDisplay,
      selectedOption: answerRow.selectedOption,
      isCorrect: answerRow.isCorrect,
      flagged: answerRow.flagged,
      rating: answerRow.rating,
      isNovelTransfer: answerRow.isNovelTransfer,
      fastOnly: answerRow.fastOnly,
      memorySummary: graded.memory,
      answeredAt: answerRow.answeredAt,
    });

    const allAnswers = await tx
      .select()
      .from(scenarioDrillAnswers)
      .where(
        and(
          eq(scenarioDrillAnswers.drillId, drillId),
          eq(scenarioDrillAnswers.learnerId, learnerId),
        ),
      );
    const answeredCount = allAnswers.length;
    const correctCount = allAnswers.filter((a) => a.isCorrect).length;
    const completed = answeredCount >= drill.itemCount;

    const [updatedDrill] = await tx
      .update(scenarioDrills)
      .set({
        answeredCount,
        correctCount,
        status: completed ? "completed" : "in_progress",
        completedAt: completed ? now : null,
      })
      .where(eq(scenarioDrills.drillId, drillId))
      .returning();
    if (!updatedDrill) {
      throw new Error("scenario_drills update returned no row");
    }

    const view = buildDrillView(deps.catalog, updatedDrill, allAnswers);
    const item = view.items.find((i) => i.itemId === itemId);
    if (!item) {
      throw new Error(`Submitted item ${itemId} missing from reconstructed drill view`);
    }
    return { drill: view, item };
  });
}

export async function isDrillItemSubmitted(
  db: AppDb,
  learnerId: string,
  drillId: string,
  itemId: string,
): Promise<boolean> {
  const rows = await withLearnerTx(db, learnerId, (tx) =>
    tx
      .select({ itemId: scenarioDrillAnswers.itemId })
      .from(scenarioDrillAnswers)
      .where(
        and(
          eq(scenarioDrillAnswers.learnerId, learnerId),
          eq(scenarioDrillAnswers.drillId, drillId),
          eq(scenarioDrillAnswers.itemId, itemId),
        ),
      )
      .limit(1),
  );
  return rows.length > 0;
}
