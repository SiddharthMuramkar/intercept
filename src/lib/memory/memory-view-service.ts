import { and, desc, eq, isNotNull } from "drizzle-orm";
import { numberToDomainId } from "@/core/drills/selection";
import { retrievability } from "@/core/memory/fsrs-review";
import { classifyMasteryBand, type MasteryBand } from "@/core/memory/mastery-band";
import {
  applyLearnerDismissal,
  applyLearnerMisconceptionReset,
  isMisconceptionOpen,
  type MisconceptionEvidenceSource,
  type MisconceptionRecord,
  type MisconceptionStatus,
  type StreakEntry,
} from "@/core/memory/misconception-machine";
import { rankUpNextCards, type UpNextCard } from "@/core/memory/up-next-ranker";
import type { TutorScopeType } from "@/core/tutor/types";
import {
  CONCEPTS,
  EXAM_DOMAIN_IDS,
  EXAM_DOMAINS,
  type ExamDomainId,
  type ExamScenarioId,
  MISCONCEPTIONS,
} from "@/curriculum/registries";
import type { AppDb } from "@/db/client";
import { withLearnerTx } from "@/db/rls";
import {
  assessmentItems,
  learnerConceptState,
  learnerItemExposure,
  learnerMisconceptionEvents,
  learnerMisconceptions,
  misconceptions,
  tutorSessionSummaries,
} from "@/db/schema";

export interface DomainMasterySummary {
  readonly examDomain: ExamDomainId;
  readonly name: string;
  readonly weightPercent: number;
  readonly totalConcepts: number;
  readonly reviewedConcepts: number;
  readonly dueConcepts: number;
  readonly bands: Readonly<Record<MasteryBand, number>>;
}

export interface MemoryConceptView {
  readonly conceptId: string;
  readonly title: string;
  readonly examDomain: ExamDomainId;
  readonly band: MasteryBand;
  readonly retrievability: number;
  readonly accuracyEma: number;
  readonly reps: number;
  readonly stability: number;
  readonly dueAt: string;
  readonly isDue: boolean;
  readonly parentLessonId: string | null;
}

export interface MemoryMisconceptionView {
  readonly code: string;
  readonly title: string;
  readonly conceptId: string;
  readonly examDomain: ExamDomainId;
  readonly remediationHint: string;
  readonly status: MisconceptionStatus;
  readonly evidenceSource: MisconceptionEvidenceSource;
  readonly observationCount: number;
  readonly streakCount: number;
  readonly lastObservedAt: string;
  readonly remediatedAt: string | null;
  readonly parentLessonId: string | null;
}

export interface MemorySummaryView {
  readonly tutorSessionId: string;
  readonly scopeType: TutorScopeType;
  readonly lessonId: string | null;
  readonly examDomain: number | null;
  readonly summaryText: string;
  readonly strengths: readonly string[];
  readonly weakSpots: readonly string[];
  readonly recommendedNext: string | null;
  readonly compactedRetry: boolean;
  readonly endedAt: string;
}

export interface LearnerMemoryOverview {
  readonly domains: readonly DomainMasterySummary[];
  readonly dueConcepts: readonly MemoryConceptView[];
  readonly trackedConcepts: readonly MemoryConceptView[];
  readonly misconceptions: readonly MemoryMisconceptionView[];
  readonly recentSummaries: readonly MemorySummaryView[];
  readonly upNextCards: readonly UpNextCard[];
}

function emptyBandCounts(): Record<MasteryBand, number> {
  return { unseen: 0, fragile: 0, developing: 0, solid: 0, exam_ready: 0 };
}

function mapMisconceptionRow(row: typeof learnerMisconceptions.$inferSelect): MisconceptionRecord {
  return {
    status: row.status as MisconceptionStatus,
    evidenceSource: row.evidenceSource as MisconceptionEvidenceSource,
    observationCount: row.observationCount,
    streak: Array.isArray(row.streak) ? (row.streak as StreakEntry[]) : [],
    remediatedAt: row.remediatedAt?.toISOString() ?? null,
  };
}

/**
 * Loads the complete transparent Learner Memory view + deterministic 3-card Up Next strip
 * strictly under FORCE RLS (`withLearnerTx`). Contains zero server-only answer keys.
 */
export async function loadLearnerMemoryOverview(
  db: AppDb,
  learnerId: string,
  now: Date,
): Promise<LearnerMemoryOverview> {
  // Public catalog metadata queries (non-learner tables; SELECT-only for intercept_app).
  const [testLinks, drillDomainRows] = await Promise.all([
    db
      .select({
        conceptId: assessmentItems.primaryConceptId,
        lessonId: assessmentItems.lessonId,
      })
      .from(assessmentItems)
      .where(
        and(
          eq(assessmentItems.pool, "test"),
          eq(assessmentItems.status, "verified"),
          isNotNull(assessmentItems.lessonId),
        ),
      ),
    db
      .select({
        examDomain: assessmentItems.examDomain,
      })
      .from(assessmentItems)
      .where(and(eq(assessmentItems.pool, "drill"), eq(assessmentItems.status, "verified"))),
  ]);

  const lessonByConcept: Record<string, string> = {};
  for (const row of testLinks) {
    if (row.lessonId && !lessonByConcept[row.conceptId]) {
      lessonByConcept[row.conceptId] = row.lessonId;
    }
  }

  const availableDrillDomains = new Set<ExamDomainId>();
  for (const row of drillDomainRows) {
    const id = numberToDomainId(row.examDomain);
    if (id) availableDrillDomains.add(id);
  }

  const learnerData = await withLearnerTx(db, learnerId, async (tx) => {
    const conceptRows = await tx
      .select()
      .from(learnerConceptState)
      .where(eq(learnerConceptState.learnerId, learnerId));

    const misconceptionRows = await tx
      .select({
        code: learnerMisconceptions.code,
        status: learnerMisconceptions.status,
        evidenceSource: learnerMisconceptions.evidenceSource,
        observationCount: learnerMisconceptions.observationCount,
        streak: learnerMisconceptions.streak,
        lastObservedAt: learnerMisconceptions.lastObservedAt,
        remediatedAt: learnerMisconceptions.remediatedAt,
        title: misconceptions.title,
        conceptId: misconceptions.conceptId,
        examDomain: misconceptions.examDomain,
        remediationHint: misconceptions.remediationHint,
      })
      .from(learnerMisconceptions)
      .innerJoin(misconceptions, eq(misconceptions.code, learnerMisconceptions.code))
      .where(eq(learnerMisconceptions.learnerId, learnerId));

    const summaryRows = await tx
      .select()
      .from(tutorSessionSummaries)
      .where(eq(tutorSessionSummaries.learnerId, learnerId))
      .orderBy(desc(tutorSessionSummaries.endedAt))
      .limit(8);

    const practicedScenarioRows = await tx
      .select({
        examScenario: assessmentItems.examScenario,
      })
      .from(learnerItemExposure)
      .innerJoin(assessmentItems, eq(assessmentItems.itemId, learnerItemExposure.itemId))
      .where(
        and(
          eq(learnerItemExposure.learnerId, learnerId),
          isNotNull(learnerItemExposure.answeredAt),
        ),
      );

    return { conceptRows, misconceptionRows, summaryRows, practicedScenarioRows };
  });

  const blockedConceptIds = new Set<string>();
  for (const row of learnerData.misconceptionRows) {
    if (isMisconceptionOpen(row.status as MisconceptionStatus)) {
      blockedConceptIds.add(row.conceptId);
    }
  }

  const conceptById = new Map<string, MemoryConceptView>();
  const domainBands: Record<ExamDomainId, Record<MasteryBand, number>> = {
    D1: emptyBandCounts(),
    D2: emptyBandCounts(),
    D3: emptyBandCounts(),
    D4: emptyBandCounts(),
    D5: emptyBandCounts(),
  };
  const domainDueCounts: Record<ExamDomainId, number> = { D1: 0, D2: 0, D3: 0, D4: 0, D5: 0 };
  const domainTotalConcepts: Record<ExamDomainId, number> = { D1: 0, D2: 0, D3: 0, D4: 0, D5: 0 };
  const domainReviewedConcepts: Record<ExamDomainId, number> = {
    D1: 0,
    D2: 0,
    D3: 0,
    D4: 0,
    D5: 0,
  };

  for (const def of Object.values(CONCEPTS)) {
    domainTotalConcepts[def.examDomain] += 1;
  }

  const trackedConcepts: MemoryConceptView[] = [];
  for (const row of learnerData.conceptRows) {
    const def = CONCEPTS[row.conceptId as keyof typeof CONCEPTS];
    if (!def) continue;

    const r =
      row.reps === 0
        ? 0
        : await retrievability(
            {
              stability: row.stability,
              stabilityFast: row.stabilityFast,
              difficulty: row.difficulty,
              reps: row.reps,
              lastReviewAt: row.lastReviewAt,
            },
            now,
          );
    const band = classifyMasteryBand({
      reps: row.reps,
      accuracyEma: row.accuracyEma,
      retrievability: r,
      stability: row.stability,
      transferCount: row.transferCount,
      misconceptionBlocked: blockedConceptIds.has(row.conceptId),
    });
    const isDue = row.reps > 0 && (row.dueAt.getTime() <= now.getTime() || r < 0.85);

    const view: MemoryConceptView = {
      conceptId: row.conceptId,
      title: def.title,
      examDomain: def.examDomain,
      band,
      retrievability: r,
      accuracyEma: row.accuracyEma,
      reps: row.reps,
      stability: row.stability,
      dueAt: row.dueAt.toISOString(),
      isDue,
      parentLessonId: lessonByConcept[row.conceptId] ?? null,
    };

    conceptById.set(row.conceptId, view);
    trackedConcepts.push(view);
    domainBands[def.examDomain][band] += 1;
    if (row.reps > 0) {
      domainReviewedConcepts[def.examDomain] += 1;
    }
    if (isDue) {
      domainDueCounts[def.examDomain] += 1;
    }
  }

  // Remaining catalog Concepts not yet in `learner_concept_state` count as `unseen`.
  for (const domainId of EXAM_DOMAIN_IDS) {
    const seen =
      domainBands[domainId].fragile +
      domainBands[domainId].developing +
      domainBands[domainId].solid +
      domainBands[domainId].exam_ready +
      domainBands[domainId].unseen;
    domainBands[domainId].unseen += Math.max(0, domainTotalConcepts[domainId] - seen);
  }

  const domains: DomainMasterySummary[] = EXAM_DOMAIN_IDS.map((domainId) => ({
    examDomain: domainId,
    name: EXAM_DOMAINS[domainId].name,
    weightPercent: EXAM_DOMAINS[domainId].weightPercent,
    totalConcepts: domainTotalConcepts[domainId],
    reviewedConcepts: domainReviewedConcepts[domainId],
    dueConcepts: domainDueCounts[domainId],
    bands: domainBands[domainId],
  }));

  const dueConcepts = trackedConcepts
    .filter((c) => c.isDue)
    .sort((a, b) => {
      const weightDiff =
        EXAM_DOMAINS[b.examDomain].weightPercent - EXAM_DOMAINS[a.examDomain].weightPercent;
      if (a.retrievability !== b.retrievability) return a.retrievability - b.retrievability;
      if (weightDiff !== 0) return weightDiff;
      return a.conceptId.localeCompare(b.conceptId);
    });

  const sortedTracked = [...trackedConcepts].sort((a, b) => {
    if (a.isDue !== b.isDue) return a.isDue ? -1 : 1;
    return a.conceptId.localeCompare(b.conceptId);
  });

  const misconceptionViews: MemoryMisconceptionView[] = learnerData.misconceptionRows
    .map((row) => {
      const domain = numberToDomainId(row.examDomain) ?? "D1";
      return {
        code: row.code,
        title: row.title,
        conceptId: row.conceptId,
        examDomain: domain,
        remediationHint: row.remediationHint,
        status: row.status as MisconceptionStatus,
        evidenceSource: row.evidenceSource as MisconceptionEvidenceSource,
        observationCount: row.observationCount,
        streakCount: Array.isArray(row.streak) ? row.streak.length : 0,
        lastObservedAt: row.lastObservedAt.toISOString(),
        remediatedAt: row.remediatedAt?.toISOString() ?? null,
        parentLessonId: lessonByConcept[row.conceptId] ?? null,
      };
    })
    .sort((a, b) => {
      const statusRank = (s: MisconceptionStatus) =>
        s === "regressed" ? 0 : s === "active" ? 1 : s === "remediated" ? 2 : 3;
      const diff = statusRank(a.status) - statusRank(b.status);
      if (diff !== 0) return diff;
      if (a.evidenceSource !== b.evidenceSource) {
        return a.evidenceSource === "assessment" ? -1 : 1;
      }
      return a.code.localeCompare(b.code);
    });

  const practicedScenarios = [
    ...new Set(learnerData.practicedScenarioRows.map((r) => r.examScenario as ExamScenarioId)),
  ];

  const upNextCards = rankUpNextCards({
    now,
    misconceptions: learnerData.misconceptionRows.map((row) => ({
      code: row.code,
      title: row.title,
      conceptId: row.conceptId,
      examDomain: numberToDomainId(row.examDomain) ?? "D1",
      status: row.status as MisconceptionStatus,
      evidenceSource: row.evidenceSource as MisconceptionEvidenceSource,
      observationCount: row.observationCount,
      lastObservedAt: row.lastObservedAt,
    })),
    concepts: trackedConcepts.map((c) => ({
      conceptId: c.conceptId,
      title: c.title,
      examDomain: c.examDomain,
      band: c.band,
      retrievability: c.retrievability,
      dueAt: new Date(c.dueAt),
    })),
    practicedScenarios,
    registeredLessonByConcept: lessonByConcept,
    availableDrillDomains: [...availableDrillDomains],
  });

  const recentSummaries: MemorySummaryView[] = learnerData.summaryRows.map((r) => ({
    tutorSessionId: r.tutorSessionId,
    scopeType: r.scopeType as TutorScopeType,
    lessonId: r.lessonId,
    examDomain: r.examDomain,
    summaryText: r.summaryText,
    strengths: r.strengths,
    weakSpots: r.weakSpots,
    recommendedNext: r.recommendedNext,
    compactedRetry: r.compactedRetry,
    endedAt: r.endedAt.toISOString(),
  }));

  return {
    domains,
    dueConcepts,
    trackedConcepts: sortedTracked,
    misconceptions: misconceptionViews,
    recentSummaries,
    upNextCards,
  };
}

export async function dismissLearnerMisconception(
  db: AppDb,
  learnerId: string,
  code: string,
  now: Date,
): Promise<{ readonly code: string; readonly status: MisconceptionStatus } | null> {
  if (!Object.hasOwn(MISCONCEPTIONS, code)) {
    return null;
  }
  return withLearnerTx(db, learnerId, async (tx) => {
    const [existing] = await tx
      .select()
      .from(learnerMisconceptions)
      .where(
        and(eq(learnerMisconceptions.learnerId, learnerId), eq(learnerMisconceptions.code, code)),
      )
      .for("update")
      .limit(1);
    if (!existing) {
      return null;
    }

    const transition = applyLearnerDismissal(mapMisconceptionRow(existing), now);
    await tx
      .update(learnerMisconceptions)
      .set({
        status: transition.record.status,
        streak: transition.record.streak,
        remediatedAt: null,
        updatedAt: now,
      })
      .where(
        and(eq(learnerMisconceptions.learnerId, learnerId), eq(learnerMisconceptions.code, code)),
      );

    await tx.insert(learnerMisconceptionEvents).values({
      learnerId,
      code,
      eventType: transition.event.type,
      fromStatus: transition.event.from,
      toStatus: transition.event.to,
      evidenceSource: existing.evidenceSource,
      occurredAt: now,
    });

    return { code, status: transition.record.status };
  });
}

export async function resetLearnerMisconception(
  db: AppDb,
  learnerId: string,
  code: string,
  now: Date,
): Promise<{ readonly code: string; readonly status: MisconceptionStatus } | null> {
  if (!Object.hasOwn(MISCONCEPTIONS, code)) {
    return null;
  }
  return withLearnerTx(db, learnerId, async (tx) => {
    const [existing] = await tx
      .select()
      .from(learnerMisconceptions)
      .where(
        and(eq(learnerMisconceptions.learnerId, learnerId), eq(learnerMisconceptions.code, code)),
      )
      .for("update")
      .limit(1);
    if (!existing) {
      return null;
    }

    const transition = applyLearnerMisconceptionReset(mapMisconceptionRow(existing), now);
    await tx
      .update(learnerMisconceptions)
      .set({
        status: transition.record.status,
        streak: transition.record.streak,
        remediatedAt: null,
        updatedAt: now,
      })
      .where(
        and(eq(learnerMisconceptions.learnerId, learnerId), eq(learnerMisconceptions.code, code)),
      );

    await tx.insert(learnerMisconceptionEvents).values({
      learnerId,
      code,
      eventType: transition.event.type,
      fromStatus: transition.event.from,
      toStatus: transition.event.to,
      evidenceSource: existing.evidenceSource,
      occurredAt: now,
    });

    return { code, status: transition.record.status };
  });
}

export async function resetLearnerConceptSchedule(
  db: AppDb,
  learnerId: string,
  conceptId: string,
  now: Date,
): Promise<{ readonly conceptId: string; readonly band: MasteryBand } | null> {
  if (!Object.hasOwn(CONCEPTS, conceptId)) {
    return null;
  }
  return withLearnerTx(db, learnerId, async (tx) => {
    const [existing] = await tx
      .select()
      .from(learnerConceptState)
      .where(
        and(
          eq(learnerConceptState.learnerId, learnerId),
          eq(learnerConceptState.conceptId, conceptId),
        ),
      )
      .for("update")
      .limit(1);
    if (!existing) {
      return null;
    }

    await tx
      .update(learnerConceptState)
      .set({
        fsrsState: 0,
        stability: 0,
        stabilityFast: 0,
        difficulty: 0,
        reps: 0,
        lapses: 0,
        scheduledDays: 0,
        learningStep: 0,
        accuracyEma: 0,
        transferCount: 0,
        dueAt: now,
        lastReviewAt: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(learnerConceptState.learnerId, learnerId),
          eq(learnerConceptState.conceptId, conceptId),
        ),
      );

    return { conceptId, band: "unseen" };
  });
}
