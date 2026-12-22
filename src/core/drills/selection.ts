export type DrillMode = "quick_5" | "full_15";
export type DrillExamScenarioId = "S1" | "S2" | "S3" | "S4" | "S5" | "S6";
export type DrillExamDomainId = "D1" | "D2" | "D3" | "D4" | "D5";

export const DRILL_SCENARIO_IDS: readonly DrillExamScenarioId[] = [
  "S1",
  "S2",
  "S3",
  "S4",
  "S5",
  "S6",
];
export const DRILL_DOMAIN_IDS: readonly DrillExamDomainId[] = ["D1", "D2", "D3", "D4", "D5"];
export const PACE_TIMER_30_MIN_SECONDS = 30 * 60;

export interface DrillModeSpec {
  readonly mode: DrillMode;
  readonly label: string;
  readonly targetCount: 5 | 15;
  readonly recommendedMinutes: number;
  readonly defaultPaceTimerSeconds: number | null;
}

export const DRILL_MODES: Readonly<Record<DrillMode, DrillModeSpec>> = {
  quick_5: {
    mode: "quick_5",
    label: "Quick Review",
    targetCount: 5,
    recommendedMinutes: 10,
    defaultPaceTimerSeconds: null,
  },
  full_15: {
    mode: "full_15",
    label: "Full Scenario Drill",
    targetCount: 15,
    recommendedMinutes: 30,
    defaultPaceTimerSeconds: PACE_TIMER_30_MIN_SECONDS,
  },
};

export interface DrillCandidateItem {
  readonly itemId: string;
  readonly pool: "test" | "drill" | "mock";
  readonly status: "draft" | "verified" | "retired";
  readonly scenarioId: DrillExamScenarioId;
  readonly examDomain: DrillExamDomainId;
  readonly primaryConceptId: string;
}

export interface SelectDrillItemsInput {
  readonly candidates: readonly DrillCandidateItem[];
  readonly mode: DrillMode;
  readonly filterScenario?: DrillExamScenarioId | null;
  readonly filterDomain?: DrillExamDomainId | null;
  /** Item IDs this Learner has already answered in prior drills. */
  readonly answeredItemIds?: ReadonlySet<string>;
  /** Optional concept strength [0..1] where lower values are weaker and prioritized first. */
  readonly conceptStrengthById?: ReadonlyMap<string, number>;
  readonly seed: string;
}

export interface SelectDrillItemsResult {
  readonly selected: readonly DrillCandidateItem[];
  readonly availableCount: number;
  readonly targetCount: 5 | 15;
}

function hashSeed(seed: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function mulberry32(initial: number): () => number {
  let state = initial >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Selects Scenario Drill items exclusively from verified `pool === "drill"` candidates.
 * Items from `test` or `mock` pools can never be returned. Honors scenario/domain filters
 * strictly, prioritizes unseen items and weaker Concepts, and breaks ties deterministically.
 */
export function selectDrillItems(input: SelectDrillItemsInput): SelectDrillItemsResult {
  const targetCount = DRILL_MODES[input.mode].targetCount;

  const eligible = input.candidates.filter((item) => {
    if (item.pool !== "drill" || item.status !== "verified") {
      return false;
    }
    if (input.filterScenario && item.scenarioId !== input.filterScenario) {
      return false;
    }
    if (input.filterDomain && item.examDomain !== input.filterDomain) {
      return false;
    }
    return true;
  });

  const answered = input.answeredItemIds ?? new Set<string>();
  const strengths = input.conceptStrengthById ?? new Map<string, number>();
  const random = mulberry32(hashSeed(input.seed));

  const ranked = eligible.map((item) => ({
    item,
    seenRank: answered.has(item.itemId) ? 1 : 0,
    // Unknown/unreviewed concepts sort midway (0.5) so truly weak reviewed concepts come first.
    strengthRank: strengths.get(item.primaryConceptId) ?? 0.5,
    tieBreaker: random(),
  }));

  ranked.sort((a, b) => {
    if (a.seenRank !== b.seenRank) return a.seenRank - b.seenRank;
    if (a.strengthRank !== b.strengthRank) return a.strengthRank - b.strengthRank;
    if (a.tieBreaker !== b.tieBreaker) return a.tieBreaker - b.tieBreaker;
    return a.item.itemId.localeCompare(b.item.itemId);
  });

  return {
    selected: ranked.slice(0, targetCount).map((entry) => entry.item),
    availableCount: eligible.length,
    targetCount,
  };
}

export type PaceTimerState =
  | { readonly enabled: false }
  | {
      readonly enabled: true;
      readonly durationSeconds: number;
      readonly elapsedSeconds: number;
      readonly remainingSeconds: number;
      readonly expired: boolean;
    };

/** Advisory, non-blocking pace timer state derived from server timestamps. */
export function computePaceTimerState(input: {
  readonly startedAt: Date;
  readonly paceTimerSeconds: number | null;
  readonly now: Date;
}): PaceTimerState {
  if (input.paceTimerSeconds === null || input.paceTimerSeconds <= 0) {
    return { enabled: false };
  }
  const elapsedSeconds = Math.max(
    0,
    Math.floor((input.now.getTime() - input.startedAt.getTime()) / 1000),
  );
  const remainingSeconds = Math.max(0, input.paceTimerSeconds - elapsedSeconds);
  return {
    enabled: true,
    durationSeconds: input.paceTimerSeconds,
    elapsedSeconds,
    remainingSeconds,
    expired: remainingSeconds === 0,
  };
}

export interface DomainConceptStateInput {
  readonly conceptId: string;
  readonly examDomain: DrillExamDomainId;
  readonly reps: number;
  readonly accuracyEma: number;
}

export interface DomainStrengthSummary {
  readonly examDomain: DrillExamDomainId;
  readonly reviewedConcepts: number;
  readonly averageAccuracy: number | null;
}

/**
 * Ranks Exam Domains D1–D5 from weakest reviewed average accuracy to strongest,
 * placing unpracticed domains after reviewed weak domains.
 */
export function rankWeakDomains(input: {
  readonly conceptStates: readonly DomainConceptStateInput[];
}): DomainStrengthSummary[] {
  const buckets = new Map<DrillExamDomainId, number[]>();
  for (const domain of DRILL_DOMAIN_IDS) {
    buckets.set(domain, []);
  }
  for (const state of input.conceptStates) {
    if (state.reps <= 0) continue;
    const list = buckets.get(state.examDomain);
    if (list) {
      list.push(state.accuracyEma);
    }
  }

  const summaries: DomainStrengthSummary[] = DRILL_DOMAIN_IDS.map((examDomain) => {
    const scores = buckets.get(examDomain) ?? [];
    if (scores.length === 0) {
      return { examDomain, reviewedConcepts: 0, averageAccuracy: null };
    }
    const sum = scores.reduce((acc, value) => acc + value, 0);
    return {
      examDomain,
      reviewedConcepts: scores.length,
      averageAccuracy: Math.round((sum / scores.length) * 1000) / 1000,
    };
  });

  summaries.sort((a, b) => {
    if (a.averageAccuracy !== null && b.averageAccuracy !== null) {
      if (a.averageAccuracy !== b.averageAccuracy) {
        return a.averageAccuracy - b.averageAccuracy;
      }
      return a.examDomain.localeCompare(b.examDomain);
    }
    if (a.averageAccuracy !== null) return -1;
    if (b.averageAccuracy !== null) return 1;
    return a.examDomain.localeCompare(b.examDomain);
  });

  return summaries;
}

export function domainIdToNumber(domain: DrillExamDomainId): 1 | 2 | 3 | 4 | 5 {
  return Number(domain.slice(1)) as 1 | 2 | 3 | 4 | 5;
}

export function numberToDomainId(num: number): DrillExamDomainId {
  return `D${num}` as DrillExamDomainId;
}
