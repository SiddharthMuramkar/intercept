import type {
  DomainStrengthSummary,
  DrillExamDomainId,
  DrillExamScenarioId,
  DrillMode,
} from "@/core/drills/selection";
import type { DisplayLetter, MemorySummary, TestItemView } from "@/lib/assessment/views";

/**
 * Client-safe Scenario Drill wire types. Pre-submit `DrillItemView` strictly omits
 * answer keys, winning rationale, A–D distractor rationales, and `MIS-*` codes.
 */
export interface DrillItemDebriefView {
  readonly chosen: DisplayLetter;
  readonly correct: DisplayLetter;
  readonly isCorrect: boolean;
  readonly flagged: boolean;
  /** 1 Again · 2 Hard · 3 Good · 4 Easy */
  readonly rating: number;
  readonly isNovelTransfer: boolean;
  readonly fastOnly: boolean;
  readonly optionRationales: Readonly<Record<DisplayLetter, string>>;
  readonly correctRationale: string;
  readonly misconception: {
    readonly code: string;
    readonly title: string;
    readonly remediationHint: string;
  } | null;
  readonly memory: MemorySummary;
  readonly answeredAt: string;
}

export interface DrillItemView extends TestItemView {
  readonly scenarioId: DrillExamScenarioId;
  readonly status: "unanswered" | "submitted";
  readonly debrief?: DrillItemDebriefView;
}

export interface DrillSessionView {
  readonly drillId: string;
  readonly mode: DrillMode;
  readonly targetCount: 5 | 15;
  readonly itemCount: number;
  readonly filterScenario: DrillExamScenarioId | null;
  readonly filterDomain: DrillExamDomainId | null;
  readonly status: "in_progress" | "completed";
  readonly paceTimerSeconds: number | null;
  readonly startedAt: string;
  readonly completedAt: string | null;
  readonly answeredCount: number;
  readonly correctCount: number;
  readonly items: readonly DrillItemView[];
}

export interface DrillSubmitItemResponse {
  readonly drill: DrillSessionView;
  readonly item: DrillItemView;
}

export interface DrillRecentSummaryView {
  readonly drillId: string;
  readonly mode: DrillMode;
  readonly filterScenario: DrillExamScenarioId | null;
  readonly filterDomain: DrillExamDomainId | null;
  readonly status: "in_progress" | "completed";
  readonly paceTimerSeconds: number | null;
  readonly itemCount: number;
  readonly targetCount: 5 | 15;
  readonly answeredCount: number;
  readonly correctCount: number;
  readonly startedAt: string;
  readonly completedAt: string | null;
}

export interface DrillLauncherMetaView {
  readonly available: {
    readonly total: number;
    readonly byScenario: Readonly<Record<DrillExamScenarioId, number>>;
    readonly byDomain: Readonly<Record<DrillExamDomainId, number>>;
  };
  readonly weakDomains: readonly DomainStrengthSummary[];
  readonly recentDrills: readonly DrillRecentSummaryView[];
}
