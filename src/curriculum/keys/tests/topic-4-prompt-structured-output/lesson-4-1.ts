import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-4-1-01",
    correctOption: "A",
    winningRationale:
      "Explicit categorical report-vs-skip criteria define a clear decision boundary between actionable bugs and harmless style patterns, directly cutting false positives where vague instructions like 'be conservative' fail.",
    distractorRationales: {
      A: "Correct: Concrete report-vs-skip categories give Claude testable rules for what to flag and what to suppress.",
      B: "Incorrect (DA-1): Repeating vague wording in uppercase still provides zero concrete decision boundary.",
      C: "Incorrect (DA-6): Self-rated numeric confidence is uncalibrated and does not replace explicit categorical criteria.",
      D: "Incorrect (DA-7): Disabling the entire reviewer discards valid high-precision defect detection along with the noise.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      B: "MIS-PROMPT-01",
      C: "MIS-PROMPT-01",
      D: "MIS-PROMPT-01",
    },
    primaryConceptId: "d4.prompting.explicit_report_skip_criteria",
    secondaryConceptIds: ["d4.prompting.noisy_category_triage"],
    taskStatementId: "4.1",
    examDomain: "D4",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/use-xml-tags",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-4-1-02",
    correctOption: "B",
    winningRationale:
      "A single high-false-positive category erodes trust across the whole review bot. Temporarily disabling that noisy category while tuning its rules preserves developer trust in accurate auth and resource-leak alerts.",
    distractorRationales: {
      A: "Incorrect (DA-5): Softening wording across every category dilutes urgent security findings without eliminating noise.",
      B: "Correct: Isolating and pausing the noisy category protects acceptance of high-precision alerts while you refine its explicit rules.",
      C: "Incorrect (DA-1): Asking the model to 'think harder' without concrete report/skip criteria rarely fixes systemic false positives.",
      D: "Incorrect (DA-3): Hiding category labels obscures dismissal analytics and prevents fixing the noisy check.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-PROMPT-01",
      C: "MIS-PROMPT-01",
      D: "MIS-PROMPT-01",
    },
    primaryConceptId: "d4.prompting.noisy_category_triage",
    secondaryConceptIds: ["d4.prompting.explicit_report_skip_criteria"],
    taskStatementId: "4.1",
    examDomain: "D4",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-4-1-03",
    correctOption: "C",
    winningRationale:
      "Anchoring each severity tier with concrete definitions and short code-level examples eliminates subjective drift so matching bug patterns receive consistent severity tags.",
    distractorRationales: {
      A: "Incorrect (DA-2): Diff length correlates poorly with bug severity and creates needless merge-gate false alarms.",
      B: "Incorrect (DA-7): Dropping severities eliminates risk-based prioritization and blocking-gate discipline.",
      C: "Correct: Code-anchored severity examples provide objective boundaries that stabilize Critical/Major/Minor assignments.",
      D: "Incorrect (DA-4): Author metadata is irrelevant to defect impact and violates objective review standards.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-PROMPT-01",
      B: "MIS-PROMPT-01",
      D: "MIS-PROMPT-01",
    },
    primaryConceptId: "d4.prompting.code_anchored_severity_tiers",
    secondaryConceptIds: ["d4.prompting.explicit_report_skip_criteria"],
    taskStatementId: "4.1",
    examDomain: "D4",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-4-1-04",
    correctOption: "D",
    winningRationale:
      "Explicit binary report/skip wording distinguishes real behavioral contradictions ('read-only' comment on a mutating function) from harmless prose style, maximizing precision.",
    distractorRationales: {
      A: "Incorrect (DA-1): Phrases like 'accurate, clear, well-written' remain subjective and invite style-nit noise.",
      B: "Incorrect (DA-1): 'Be extra strict' and 'stay conservative' contradict each other without concrete boundaries.",
      C: "Incorrect (DA-2): Word-count heuristics flag concise accurate comments while missing dangerous false claims.",
      D: "Correct: Tying findings strictly to code-behavior contradictions while explicitly skipping phrasing and brevity delivers high precision.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-PROMPT-01",
      B: "MIS-PROMPT-01",
      C: "MIS-PROMPT-01",
    },
    primaryConceptId: "d4.prompting.explicit_report_skip_criteria",
    secondaryConceptIds: ["d4.prompting.code_anchored_severity_tiers"],
    taskStatementId: "4.1",
    examDomain: "D4",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/use-xml-tags",
    ],
    verifiedAt: "2026-12-21",
  },
];
