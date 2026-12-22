import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-4-6-01",
    correctOption: "C",
    winningRationale:
      "Seeing its own prior reasoning anchors Claude to the code choices it already made. Launching a fresh independent review instance with clean context eliminates self-justification bias.",
    distractorRationales: {
      A: "Incorrect (DA-6): Varying sampling still leaves the generator's anchored reasoning transcript in context.",
      B: "Incorrect (DA-7): Consensus voting inside the same anchored context repeats the same blind spot.",
      C: "Correct: A fresh reviewer instance evaluates the diff objectively against explicit criteria without anchoring.",
      D: "Incorrect (DA-1): Emphatic wording cannot overcome confirmation bias induced by prior assistant reasoning.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-REVIEW-01",
      B: "MIS-REVIEW-01",
      D: "MIS-REVIEW-01",
    },
    primaryConceptId: "d4.review.independent_fresh_reviewer",
    secondaryConceptIds: ["d4.review.verification_pass_calibrated_routing"],
    taskStatementId: "4.6",
    examDomain: "D4",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-4-6-02",
    correctOption: "B",
    winningRationale:
      "A larger context window does not prevent attention dilution or contradictory feedback on huge PRs. Splitting into focused per-file local passes plus a separate cross-file integration pass catches both local bugs and contract drift.",
    distractorRationales: {
      A: "Incorrect (DA-7): Brute-forcing more context worsens attention dilution instead of structuring the review.",
      B: "Correct: Combining local per-file inspection with an integration pass preserves depth and cross-module awareness.",
      C: "Incorrect (DA-5): Skipping 21 files leaves most of the PR unreviewed.",
      D: "Incorrect (DA-3): Stripping filenames destroys module boundary context needed for integration checks.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-REVIEW-02",
      C: "MIS-REVIEW-02",
      D: "MIS-REVIEW-02",
    },
    primaryConceptId: "d4.review.per_file_and_cross_file_passes",
    secondaryConceptIds: ["d4.review.independent_fresh_reviewer"],
    taskStatementId: "4.6",
    examDomain: "D4",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-4-6-03",
    correctOption: "A",
    winningRationale:
      "A focused verification pass evaluates each candidate finding against real callers and outputs calibrated per-finding confidence, enabling clean routing between blocking alerts, advisory notes, and suppression.",
    distractorRationales: {
      A: "Correct: Verification + calibrated per-finding confidence filters caller-guarded false positives without hiding real bugs.",
      B: "Incorrect (DA-5): Dropping cross-file findings throws away detection of interface mismatches.",
      C: "Incorrect (DA-5): Dumping unverified noise as blocking comments destroys developer trust.",
      D: "Incorrect (DA-2): Blindly ignoring middleware mentions risks missing real authorization bugs.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      B: "MIS-REVIEW-02",
      C: "MIS-PROMPT-01",
      D: "MIS-PROMPT-01",
    },
    primaryConceptId: "d4.review.verification_pass_calibrated_routing",
    secondaryConceptIds: ["d4.review.per_file_and_cross_file_passes"],
    taskStatementId: "4.6",
    examDomain: "D4",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-4-6-04",
    correctOption: "D",
    winningRationale:
      "Generator-verifier loops can oscillate on conflicting constraints. Enforcing a bounded max-iteration ceiling with a fallback that escalates unresolved findings to a human prevents runaway cycles while preserving safety.",
    distractorRationales: {
      A: "Incorrect (DA-5): Dropping verification on larger migrations removes checks precisely where risk is highest.",
      B: "Incorrect (DA-6): Unbounded retries risk infinite oscillation and runaway cost.",
      C: "Incorrect (DA-7): Injecting generator brainstorming reintroduces anchoring bias into the independent reviewer.",
      D: "Correct: Bounding iterations and escalating unresolved conflicts ensures deterministic termination with clear caveats.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-REVIEW-01",
      B: "MIS-REVIEW-01",
      C: "MIS-REVIEW-01",
    },
    primaryConceptId: "d4.review.independent_fresh_reviewer",
    secondaryConceptIds: ["d4.review.verification_pass_calibrated_routing"],
    taskStatementId: "4.6",
    examDomain: "D4",
    sourceRefs: [
      "https://www.anthropic.com/engineering/building-effective-agents",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
];
