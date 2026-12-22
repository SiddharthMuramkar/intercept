import {
  EXAM_DOMAINS,
  EXAM_SCENARIOS,
  type ExamDomainId,
  type ExamScenarioId,
} from "@/curriculum/registries";
import type { MasteryBand } from "./mastery-band";
import type { MisconceptionEvidenceSource, MisconceptionStatus } from "./misconception-machine";

export const UP_NEXT_MAX_CARDS = 3 as const;

export type UpNextCardKind =
  "regressed_misconception" | "active_misconception" | "decaying_concept" | "unpracticed_scenario";

export interface UpNextCard {
  readonly id: string;
  readonly kind: UpNextCardKind;
  readonly priorityTier: 1 | 2 | 3 | 4;
  readonly title: string;
  readonly reason: string;
  readonly metaLabel: string;
  readonly ctaLabel: string;
  readonly href: string;
  readonly evidenceSource?: MisconceptionEvidenceSource;
}

export interface UpNextMisconceptionInput {
  readonly code: string;
  readonly title: string;
  readonly conceptId: string;
  readonly examDomain: ExamDomainId;
  readonly status: MisconceptionStatus;
  readonly evidenceSource: MisconceptionEvidenceSource;
  readonly observationCount: number;
  readonly lastObservedAt: Date;
}

export interface UpNextConceptInput {
  readonly conceptId: string;
  readonly title: string;
  readonly examDomain: ExamDomainId;
  readonly band: MasteryBand;
  readonly retrievability: number;
  readonly dueAt: Date;
}

export interface RankUpNextInput {
  readonly now: Date;
  readonly misconceptions: readonly UpNextMisconceptionInput[];
  readonly concepts: readonly UpNextConceptInput[];
  readonly practicedScenarios: readonly ExamScenarioId[];
  /** Map from Concept ID to an existing registered Lesson ID (for `/learn/<id>#lesson-widget`). */
  readonly registeredLessonByConcept: Readonly<Record<string, string>>;
  /** Exam Domains that currently have verified Scenario Drill items available. */
  readonly availableDrillDomains: readonly ExamDomainId[];
}

const DOMAIN_WEIGHT_BY_ID: Readonly<Record<ExamDomainId, number>> = {
  D1: EXAM_DOMAINS.D1.weightPercent,
  D2: EXAM_DOMAINS.D2.weightPercent,
  D3: EXAM_DOMAINS.D3.weightPercent,
  D4: EXAM_DOMAINS.D4.weightPercent,
  D5: EXAM_DOMAINS.D5.weightPercent,
};

/** Scenarios 4 and 6 have zero official samples in the CCAR-F v1.2 guide and are nudged first. */
const SCENARIO_PRIORITY_ORDER: readonly ExamScenarioId[] = ["S4", "S6", "S1", "S2", "S3", "S5"];

/**
 * Pure, deterministic Up Next review ranker (capped at 3 calm action cards).
 *
 * Priority order:
 * 1. `regressed` Misconceptions (prefer parent Lesson Widget refresher)
 * 2. `active` `assessment`-verified Misconceptions (prefer targeted Domain Scenario Drill)
 * 3. Overdue / decaying Concepts weighted by Exam Domain weight
 * 4. Unpracticed Exam Scenarios — explicitly nudging Scenarios 4 & 6 first
 *
 * `dismissed_by_learner` and `remediated` Misconceptions never surface.
 */
export function rankUpNextCards(input: RankUpNextInput): UpNextCard[] {
  const drillDomainSet = new Set<ExamDomainId>(input.availableDrillDomains);
  const practicedSet = new Set<ExamScenarioId>(input.practicedScenarios);

  const candidates: UpNextCard[] = [];

  // Tier 1: regressed Misconceptions
  const regressed = input.misconceptions
    .filter((m) => m.status === "regressed")
    .sort((a, b) => {
      const weightDiff = DOMAIN_WEIGHT_BY_ID[b.examDomain] - DOMAIN_WEIGHT_BY_ID[a.examDomain];
      if (weightDiff !== 0) return weightDiff;
      const obsDiff = b.observationCount - a.observationCount;
      if (obsDiff !== 0) return obsDiff;
      return a.code.localeCompare(b.code);
    });

  for (const m of regressed) {
    const lessonId = input.registeredLessonByConcept[m.conceptId];
    const hasDrill = drillDomainSet.has(m.examDomain);
    const href = lessonId
      ? `/learn/${lessonId}#lesson-widget`
      : hasDrill
        ? `/drills?domain=${m.examDomain}&mode=quick_5`
        : "/drills";
    candidates.push({
      id: `regressed:${m.code}`,
      kind: "regressed_misconception",
      priorityTier: 1,
      title: m.title,
      reason: `Regressed ${m.code} — revisit the hands-on invariant before your next check.`,
      metaLabel: `${m.examDomain} · ${DOMAIN_WEIGHT_BY_ID[m.examDomain]}% weight · Regressed`,
      ctaLabel: lessonId ? "Open Widget Refresher" : "Start 5-Item Drill",
      href,
      evidenceSource: m.evidenceSource,
    });
  }

  // Tier 2: active assessment-verified Misconceptions (chat-inferred never outranks verified assessment)
  const activeAssessment = input.misconceptions
    .filter((m) => m.status === "active" && m.evidenceSource === "assessment")
    .sort((a, b) => {
      const weightDiff = DOMAIN_WEIGHT_BY_ID[b.examDomain] - DOMAIN_WEIGHT_BY_ID[a.examDomain];
      if (weightDiff !== 0) return weightDiff;
      const obsDiff = b.observationCount - a.observationCount;
      if (obsDiff !== 0) return obsDiff;
      return a.code.localeCompare(b.code);
    });

  for (const m of activeAssessment) {
    const hasDrill = drillDomainSet.has(m.examDomain);
    const lessonId = input.registeredLessonByConcept[m.conceptId];
    const href = hasDrill
      ? `/drills?domain=${m.examDomain}&mode=quick_5`
      : lessonId
        ? `/learn/${lessonId}#lesson-widget`
        : "/drills";
    candidates.push({
      id: `active:${m.code}`,
      kind: "active_misconception",
      priorityTier: 2,
      title: m.title,
      reason: `Verified assessment flag (${m.code}) — practice fresh distractors to build a remediation streak.`,
      metaLabel: `${m.examDomain} · ${DOMAIN_WEIGHT_BY_ID[m.examDomain]}% weight · Assessment`,
      ctaLabel: hasDrill ? "Start 5-Item Drill" : "Open Widget Refresher",
      href,
      evidenceSource: "assessment",
    });
  }

  // Tier 3: overdue or decaying Concepts weighted by Exam Domain weight
  const decaying = input.concepts
    .filter((c) => c.band !== "unseen")
    .map((c) => {
      const isOverdue = c.dueAt.getTime() <= input.now.getTime();
      const isDecaying = c.retrievability < 0.85 || c.band === "fragile";
      const weightFraction = DOMAIN_WEIGHT_BY_ID[c.examDomain] / 100;
      const urgency =
        (1 - Math.min(1, Math.max(0, c.retrievability))) * weightFraction * (isOverdue ? 1.5 : 1);
      return { concept: c, isOverdue, isDecaying, urgency };
    })
    .filter((entry) => entry.isOverdue || entry.isDecaying)
    .sort((a, b) => {
      if (Math.abs(b.urgency - a.urgency) > 1e-9) return b.urgency - a.urgency;
      const dueDiff = a.concept.dueAt.getTime() - b.concept.dueAt.getTime();
      if (dueDiff !== 0) return dueDiff;
      return a.concept.conceptId.localeCompare(b.concept.conceptId);
    });

  for (const { concept, isOverdue } of decaying) {
    const lessonId = input.registeredLessonByConcept[concept.conceptId];
    const hasDrill = drillDomainSet.has(concept.examDomain);
    const href = lessonId
      ? `/learn/${lessonId}#lesson-widget`
      : hasDrill
        ? `/drills?domain=${concept.examDomain}&mode=quick_5`
        : "/drills";
    const pct = Math.round(concept.retrievability * 100);
    candidates.push({
      id: `concept:${concept.conceptId}`,
      kind: "decaying_concept",
      priorityTier: 3,
      title: concept.title,
      reason: isOverdue
        ? `Due for spaced review (${pct}% estimated retention).`
        : `Retention dipping (${pct}% estimated) in a high-weight Exam Domain.`,
      metaLabel: `${concept.examDomain} · ${DOMAIN_WEIGHT_BY_ID[concept.examDomain]}% weight · ${concept.band}`,
      ctaLabel: lessonId ? "Open Widget Refresher" : "Start 5-Item Drill",
      href,
    });
  }

  // Tier 4: unpracticed Exam Scenarios — explicitly nudging S4 & S6 first
  for (const scenarioId of SCENARIO_PRIORITY_ORDER) {
    if (practicedSet.has(scenarioId)) continue;
    const scenario = EXAM_SCENARIOS[scenarioId];
    const href = `/drills?scenario=${scenario.id}&mode=quick_5`;
    candidates.push({
      id: `scenario:${scenario.id}`,
      kind: "unpracticed_scenario",
      priorityTier: 4,
      title: `Scenario ${scenario.number}: ${scenario.name}`,
      reason: scenario.zeroOfficialSamples
        ? "Zero official sample questions exist for this Exam Scenario — build early coverage with a 5-item drill."
        : "Not yet practiced in Scenario Drills — run a focused 5-item review.",
      metaLabel: scenario.zeroOfficialSamples
        ? `${scenario.id} · 0 official samples`
        : `${scenario.id} · Unpracticed scenario`,
      ctaLabel: `Drill ${scenario.id} (5 items)`,
      href,
    });
  }

  // Deduplicate by target href so the 3 cards offer distinct actions.
  const selected: UpNextCard[] = [];
  const seenHrefs = new Set<string>();
  for (const card of candidates) {
    if (seenHrefs.has(card.href)) continue;
    seenHrefs.add(card.href);
    selected.push(card);
    if (selected.length >= UP_NEXT_MAX_CARDS) break;
  }

  return selected;
}
