import {
  ACTIVE_BLUEPRINT_VERSION,
  EXAM_DOMAIN_IDS,
  EXAM_DOMAINS,
  EXAM_SCENARIO_IDS,
  EXAM_SCENARIOS,
  type ExamDomainId,
  type ExamScenarioId,
  MOCK_BLOCK_DOMAIN_BUDGETS,
  type MockBlockId,
  STRICT_MOCK_DOMAIN_VECTOR,
} from "@/curriculum/registries";

export {
  ACTIVE_BLUEPRINT_VERSION,
  EXAM_DOMAIN_IDS,
  EXAM_DOMAINS,
  EXAM_SCENARIO_IDS,
  EXAM_SCENARIOS,
  type ExamDomainId,
  type ExamScenarioId,
  MOCK_BLOCK_DOMAIN_BUDGETS,
  type MockBlockId,
  STRICT_MOCK_DOMAIN_VECTOR,
};

export const MOCK_EXAM_ITEM_COUNT = 60 as const;
export const MOCK_EXAM_DURATION_MINUTES = 120 as const;
export const MOCK_EXAM_DURATION_MS = MOCK_EXAM_DURATION_MINUTES * 60 * 1000;

export const READINESS_SCORE_MIN = 100 as const;
export const READINESS_SCORE_MAX = 1000 as const;
export const READINESS_ANCHOR_ACCURACY = 0.75 as const;
export const READINESS_ANCHOR_SCORE = 720 as const;

export const STALENESS_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;
export const STALENESS_MIN_RETRIEVABILITY = 0.8 as const;

export const READINESS_DISCLAIMER =
  "Intercept Simulated Readiness Scores are internal estimates derived exclusively from uncontaminated Strict Mock Exams (conservatively anchored at 75% blueprint-weighted accuracy → 720). They are distinct from continuous practice mastery and are not official Anthropic or Pearson VUE equating scores." as const;

export type MockSittingMode = "strict" | "repeat_practice";
export type MockSessionStatus = "in_progress" | "submitted" | "timed_out" | "abandoned";
