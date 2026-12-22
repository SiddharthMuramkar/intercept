import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-5-5-01",
    correctOption: "B",
    winningRationale:
      "Aggregate accuracy metrics mask severe underperformance on rare document classes and fields. Validating accuracy per document type and field segment prevents removing human oversight from the 68% amended-addenda segment.",
    distractorRationales: {
      A: "Incorrect (DA-3): Trusting the 97.2% overall average conceals a 32% error rate inside amended acreage addenda.",
      B: "Correct: Segment-level accuracy validation verifies consistent reliability across document types and fields before reducing human review.",
      C: "Incorrect (DA-6): Dropping failing document types from evaluation hides real production risk without fixing extraction errors.",
      D: "Incorrect (DA-3): Even a 98% overall average can still conceal failing low-volume segments.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      A: "MIS-CAL-01",
      C: "MIS-CAL-01",
      D: "MIS-CAL-01",
    },
    primaryConceptId: "d5.calibration.segmented_accuracy_validation",
    secondaryConceptIds: ["d5.calibration.labeled_threshold_routing"],
    taskStatementId: "5.5",
    examDomain: "D5",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-test-5-5-02",
    correctOption: "D",
    winningRationale:
      "Raw self-reported confidence scores are uncalibrated and vary dramatically across fields. Outputting field-level confidence scores and calibrating thresholds against a labeled validation set aligns routing with actual error rates.",
    distractorRationales: {
      A: "Incorrect (DA-3): Rescaling 0–1 to 1–100 does not calibrate overconfident raw model judgments.",
      B: "Incorrect (DA-3): A single uniform uncalibrated cutoff over-reviews easy fields while still leaking risky fields.",
      C: "Incorrect (DA-2): Blind round-robin sampling wastes limited reviewer capacity equally on clean and error-prone fields.",
      D: "Correct: Per-field thresholds calibrated empirically on labeled validation sets prioritize human review where errors actually occur.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      A: "MIS-CAL-01",
      B: "MIS-CAL-01",
      C: "MIS-CAL-01",
    },
    primaryConceptId: "d5.calibration.labeled_threshold_routing",
    secondaryConceptIds: ["d5.calibration.segmented_accuracy_validation"],
    taskStatementId: "5.5",
    examDomain: "D5",
    sourceRefs: [
      "https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents",
      "https://platform.claude.com/docs/en/test-and-evaluate/develop-tests",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-test-5-5-03",
    correctOption: "A",
    winningRationale:
      "Ambiguous or contradictory source documents represent genuine legal/business uncertainty that high extraction confidence on one page cannot resolve. Routing both low-confidence and conflicting extractions to human review protects downstream valuation integrity.",
    distractorRationales: {
      A: "Correct: Fail-closed routing of both low-confidence and conflicting source documents directs reviewer effort to high-uncertainty cases.",
      B: "Incorrect (DA-3): Arbitrarily picking the lower percentage invents contract precedence not established by the documents.",
      C: "Incorrect (DA-6): Averaging two conflicting renewal caps fabricates a contract term that appears in neither source.",
      D: "Incorrect (DA-3): High confidence on the master lease alone ignores material contradiction introduced by the side letter.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      B: "MIS-CAL-01",
      C: "MIS-PROV-01",
      D: "MIS-CAL-01",
    },
    primaryConceptId: "d5.calibration.labeled_threshold_routing",
    secondaryConceptIds: ["d5.calibration.segmented_accuracy_validation"],
    taskStatementId: "5.5",
    examDomain: "D5",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://platform.claude.com/docs/en/test-and-evaluate/develop-tests",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-test-5-5-04",
    correctOption: "C",
    winningRationale:
      "Automated pipelines drift silently when upstream formats shift. Stratified random sampling drawn continuously from high-confidence automated outputs measures real-world error rates and catches novel failure patterns early.",
    distractorRationales: {
      A: "Incorrect (DA-3): Auditing only low-confidence items completely misses confident wrong classifications in automated buckets.",
      B: "Incorrect (DA-2): Building an unlabeled clustering proxy adds complexity without measuring true ground-truth accuracy.",
      C: "Correct: Continuous stratified random sampling across high-confidence outputs exposes silent drift and novel patterns.",
      D: "Incorrect (DA-3): Annual checks restricted to the top 10 formats let rare-segment drift compound undetected for months.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      A: "MIS-CAL-01",
      B: "MIS-CAL-01",
      D: "MIS-CAL-01",
    },
    primaryConceptId: "d5.calibration.stratified_random_audit_sampling",
    secondaryConceptIds: ["d5.calibration.segmented_accuracy_validation"],
    taskStatementId: "5.5",
    examDomain: "D5",
    sourceRefs: [
      "https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-22",
  },
];
