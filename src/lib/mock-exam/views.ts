import type {
  ExamDomainId,
  ExamScenarioId,
  MockSessionStatus,
  MockSittingMode,
} from "@/core/mock-exam/constants";
import type { MockExamReportSummary, ReadinessSnapshot } from "@/core/mock-exam/scoring";
import type { ArtifactExhibit } from "@/curriculum/schema";
import type { DisplayLetter } from "@/lib/assessment/views";

/** Lightweight per-slot status returned pre-submission (ZERO itemId, stem, options, or keys). */
export interface MockSlotSummaryView {
  readonly position: number;
  readonly delivered: boolean;
  readonly answered: boolean;
  readonly flagged: boolean;
}

/** Single-item on-demand delivery DTO (ZERO answer keys, rationales, or MIS-* codes). */
export interface MockExamItemView {
  readonly sessionId: string;
  readonly mode: MockSittingMode;
  readonly position: number;
  readonly scenarioId: ExamScenarioId;
  readonly scenarioBrief: string;
  readonly artifactExhibit: ArtifactExhibit | null;
  readonly stem: string;
  /** Options keyed by the persisted shuffled DISPLAY letter. */
  readonly options: Readonly<Record<DisplayLetter, string>>;
  readonly selectedDisplay: DisplayLetter | null;
  readonly flagged: boolean;
  readonly expiresAt: string;
  readonly serverNow: string;
}

export interface InProgressMockSessionView {
  readonly status: "in_progress";
  readonly sessionId: string;
  readonly mode: MockSittingMode;
  readonly blueprintVersion: string;
  readonly sampledScenarios: readonly ExamScenarioId[];
  readonly itemCount: number;
  readonly answeredCount: number;
  readonly flaggedCount: number;
  readonly startedAt: string;
  readonly expiresAt: string;
  readonly serverNow: string;
  readonly slots: readonly MockSlotSummaryView[];
}

export interface MockDebriefItemView {
  readonly position: number;
  readonly itemId: string;
  readonly scenarioId: ExamScenarioId;
  readonly examDomain: ExamDomainId;
  readonly scenarioBrief: string;
  readonly artifactExhibit: ArtifactExhibit | null;
  readonly stem: string;
  readonly options: Readonly<Record<DisplayLetter, string>>;
  readonly selectedDisplay: DisplayLetter | null;
  readonly correctDisplay: DisplayLetter;
  readonly isCorrect: boolean;
  readonly flagged: boolean;
  readonly memoryReviewEmitted: boolean;
  readonly optionRationales: Readonly<Record<DisplayLetter, string>>;
  readonly correctRationale: string;
  readonly misconception: {
    readonly code: string;
    readonly title: string;
    readonly remediationHint: string;
  } | null;
}

export interface FinalizedMockSessionView {
  readonly status: Exclude<MockSessionStatus, "in_progress">;
  readonly sessionId: string;
  readonly mode: MockSittingMode;
  readonly blueprintVersion: string;
  readonly sampledScenarios: readonly ExamScenarioId[];
  readonly startedAt: string;
  readonly expiresAt: string;
  readonly finalizedAt: string;
  readonly report: MockExamReportSummary;
  readonly items: readonly MockDebriefItemView[];
  readonly readiness: ReadinessSnapshot;
}

export type MockSessionView = InProgressMockSessionView | FinalizedMockSessionView;

export interface MockSessionHistoryEntry {
  readonly sessionId: string;
  readonly mode: MockSittingMode;
  readonly status: Exclude<MockSessionStatus, "in_progress">;
  readonly blueprintVersion: string;
  readonly sampledScenarios: readonly ExamScenarioId[];
  readonly scoreCorrect: number;
  readonly itemCount: number;
  readonly answeredCount: number;
  readonly unansweredCount: number;
  readonly weightedAccuracy: number | null;
  readonly simulatedReadinessScore: number | null;
  readonly startedAt: string;
  readonly finalizedAt: string;
}

export interface MockExamOverviewView {
  readonly blueprintVersion: string;
  readonly durationMinutes: number;
  readonly itemCount: number;
  readonly totalMockItems: number;
  readonly unseenMockItems: number;
  readonly canStartStrict: boolean;
  readonly requiresRepeatConfirmation: boolean;
  readonly insufficientBank: boolean;
  readonly activeSession: {
    readonly sessionId: string;
    readonly mode: MockSittingMode;
    readonly startedAt: string;
    readonly expiresAt: string;
    readonly answeredCount: number;
    readonly flaggedCount: number;
    readonly itemCount: number;
    readonly serverNow: string;
  } | null;
  readonly readiness: ReadinessSnapshot;
  readonly history: readonly MockSessionHistoryEntry[];
}
