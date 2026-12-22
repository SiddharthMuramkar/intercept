export type MisconceptionStatus = "active" | "remediated" | "regressed" | "dismissed_by_learner";
export type MisconceptionEvidenceSource = "assessment" | "tutor_chat";

/** Number of distinct (or ≥24h-spaced) unassisted correct answers required to remediate. */
export const REMEDIATION_STREAK = 2;
export const FALLBACK_SPACING_HOURS = 24;

export interface StreakEntry {
  readonly itemId: string;
  readonly at: string;
}

/** Layer 2 per-Learner Misconception state (mirrors `learner_misconceptions`). */
export interface MisconceptionRecord {
  readonly status: MisconceptionStatus;
  readonly evidenceSource: MisconceptionEvidenceSource;
  readonly observationCount: number;
  readonly streak: readonly StreakEntry[];
  readonly remediatedAt: string | null;
}

export type MisconceptionObservation =
  /** The Learner chose a distractor mapped to this Misconception. */
  | { kind: "chose_trap"; itemId: string; at: Date }
  /** Correct answer on an item whose distractors target this Misconception. */
  | { kind: "answered_correctly"; itemId: string; at: Date; unassisted: boolean }
  /** Wrong answer on a trap-bearing item, but a distractor mapped to a different code. */
  | { kind: "answered_other_wrong"; itemId: string; at: Date };

export type MisconceptionEventType =
  | "observed"
  | "reactivated"
  | "regressed"
  | "streak_progress"
  | "streak_reset"
  | "remediated"
  | "inferred_observed"
  | "dismissed"
  | "reset";

export interface MisconceptionTransition {
  readonly type: MisconceptionEventType;
  readonly from: MisconceptionStatus | null;
  readonly to: MisconceptionStatus;
  readonly itemId: string;
}

export interface MisconceptionPolicy {
  readonly allowSingleItemFallback: boolean;
}

export interface MisconceptionStep {
  readonly record: MisconceptionRecord | null;
  readonly events: readonly MisconceptionTransition[];
}

const HOUR_MS = 3_600_000;

function recordFromTrap(
  current: MisconceptionRecord | null,
  to: MisconceptionStatus,
): MisconceptionRecord {
  return {
    status: to,
    evidenceSource: "assessment",
    observationCount: (current?.observationCount ?? 0) + 1,
    streak: [],
    remediatedAt: null,
  };
}

/**
 * Deterministic assessment-verified Misconception transitions. Tutor Sessions never call
 * this; `dismissed_by_learner` is only ever left through fresh assessment evidence.
 */
export function applyMisconceptionObservation(
  current: MisconceptionRecord | null,
  observation: MisconceptionObservation,
  policy: MisconceptionPolicy,
): MisconceptionStep {
  const { itemId } = observation;

  if (observation.kind === "chose_trap") {
    if (current === null) {
      return {
        record: recordFromTrap(null, "active"),
        events: [{ type: "observed", from: null, to: "active", itemId }],
      };
    }
    if (current.status === "remediated") {
      return {
        record: recordFromTrap(current, "regressed"),
        events: [{ type: "regressed", from: "remediated", to: "regressed", itemId }],
      };
    }
    if (current.status === "dismissed_by_learner") {
      return {
        record: recordFromTrap(current, "active"),
        events: [{ type: "reactivated", from: "dismissed_by_learner", to: "active", itemId }],
      };
    }
    return {
      record: recordFromTrap(current, current.status),
      events: [{ type: "observed", from: current.status, to: current.status, itemId }],
    };
  }

  const open = current !== null && (current.status === "active" || current.status === "regressed");
  if (!open) {
    return { record: current, events: [] };
  }

  if (observation.kind === "answered_other_wrong") {
    if (current.streak.length === 0) {
      return { record: current, events: [] };
    }
    return {
      record: { ...current, streak: [] },
      events: [{ type: "streak_reset", from: current.status, to: current.status, itemId }],
    };
  }

  if (!observation.unassisted) {
    return { record: current, events: [] };
  }

  const existing = current.streak.find((entry) => entry.itemId === itemId);
  let streak: StreakEntry[];
  if (existing === undefined) {
    streak = [...current.streak, { itemId, at: observation.at.toISOString() }];
  } else {
    const hoursSince = (observation.at.getTime() - new Date(existing.at).getTime()) / HOUR_MS;
    if (!policy.allowSingleItemFallback || hoursSince < FALLBACK_SPACING_HOURS) {
      return { record: current, events: [] };
    }
    streak = [...current.streak, { itemId, at: observation.at.toISOString() }];
  }

  if (streak.length >= REMEDIATION_STREAK) {
    return {
      record: {
        ...current,
        status: "remediated",
        streak: [],
        remediatedAt: observation.at.toISOString(),
      },
      events: [{ type: "remediated", from: current.status, to: "remediated", itemId }],
    };
  }
  return {
    record: { ...current, streak },
    events: [{ type: "streak_progress", from: current.status, to: current.status, itemId }],
  };
}

export function isMisconceptionOpen(status: MisconceptionStatus): boolean {
  return status === "active" || status === "regressed";
}

export interface LearnerMisconceptionAuditAction {
  readonly record: MisconceptionRecord;
  readonly event: {
    readonly type: "dismissed" | "reset";
    readonly from: MisconceptionStatus;
    readonly to: MisconceptionStatus;
  };
}

/**
 * Transitions a Misconception to `dismissed_by_learner` while preserving its original
 * `evidenceSource` so inferred Tutor extractions can never overwrite the dismissal.
 */
export function applyLearnerDismissal(
  current: MisconceptionRecord,
  _now: Date,
): LearnerMisconceptionAuditAction {
  return {
    record: {
      ...current,
      status: "dismissed_by_learner",
      streak: [],
      remediatedAt: null,
    },
    event: {
      type: "dismissed",
      from: current.status,
      to: "dismissed_by_learner",
    },
  };
}

/**
 * Resets a dismissed or remediated Misconception back to `active` with a clean streak
 * while preserving `evidenceSource` and append-only event history.
 */
export function applyLearnerMisconceptionReset(
  current: MisconceptionRecord,
  _now: Date,
): LearnerMisconceptionAuditAction {
  return {
    record: {
      ...current,
      status: "active",
      streak: [],
      remediatedAt: null,
    },
    event: {
      type: "reset",
      from: current.status,
      to: "active",
    },
  };
}
