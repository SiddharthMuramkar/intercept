import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-4-2-01",
    correctOption: "B",
    winningRationale:
      "2–4 targeted few-shot examples illustrating borderline contrast pairs (intentional fallback vs swallowed error) teach nuanced classification decisions far more reliably than extra prose or generic happy-path examples.",
    distractorRationales: {
      A: "Incorrect (DA-2): Static keyword lists break on ordinary code naming and miss semantic intent.",
      B: "Correct: Paired ambiguous examples in XML tags directly demonstrate the report-vs-skip boundary.",
      C: "Incorrect (DA-7): High volumes of trivial unrelated examples waste context without teaching the ambiguous distinction.",
      D: "Incorrect (DA-5): Flagging every catch block explodes false positives and destroys reviewer trust.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-PROMPT-02",
      C: "MIS-PROMPT-02",
      D: "MIS-PROMPT-01",
    },
    primaryConceptId: "d4.fewshot.targeted_ambiguous_examples",
    secondaryConceptIds: ["d4.prompting.explicit_report_skip_criteria"],
    taskStatementId: "4.2",
    examDomain: "D4",
    sourceRefs: [
      "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/multishot-prompting",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-4-2-02",
    correctOption: "D",
    winningRationale:
      "Showing 2–4 few-shot examples with the exact identical output keys demonstrates the target shape concretely, strongly stabilizing downstream parsing compared to prose reminders alone.",
    distractorRationales: {
      A: "Incorrect (DA-1): Bolding prose instructions still underperforms concrete matching examples on format adherence.",
      B: "Incorrect (DA-4): Mixing JSON and Markdown examples teaches inconsistent output formats.",
      C: "Incorrect (DA-2): Regex scraping free text is fragile and hides format drift.",
      D: "Correct: Uniform few-shot examples modeling location, issue, severity, and suggested_fix lock formatting consistently.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-PROMPT-02",
      B: "MIS-PROMPT-02",
      C: "MIS-SCHEMA-01",
    },
    primaryConceptId: "d4.fewshot.consistent_structured_formatting",
    secondaryConceptIds: ["d4.fewshot.targeted_ambiguous_examples"],
    taskStatementId: "4.2",
    examDomain: "D4",
    sourceRefs: [
      "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/multishot-prompting",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-4-2-03",
    correctOption: "A",
    winningRationale:
      "Covering varied source document layouts inside the few-shot set prevents overfitting to clean tables and dramatically reduces dropped or hallucinated fields on emails and memos.",
    distractorRationales: {
      A: "Correct: Including diverse real-world layouts teaches Claude how to map unstructured inputs to the same target schema.",
      B: "Incorrect (DA-7): Adding more homogeneous table examples reinforces layout overfitting instead of fixing email parsing.",
      C: "Incorrect (DA-6): Dropping all examples forfeits both layout guidance and output consistency.",
      D: "Incorrect (DA-1): Prose role-play offers no concrete mapping for messy email threads.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-PROMPT-02",
      C: "MIS-PROMPT-02",
      D: "MIS-PROMPT-02",
    },
    primaryConceptId: "d4.fewshot.varied_document_layout_generalization",
    secondaryConceptIds: ["d4.fewshot.consistent_structured_formatting"],
    taskStatementId: "4.2",
    examDomain: "D4",
    sourceRefs: [
      "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/multishot-prompting",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-4-2-04",
    correctOption: "C",
    winningRationale:
      "Consistent XML delimitation and strict fidelity to the target output schema across every example ensure Claude mimics the complete production shape even for unusual inputs.",
    distractorRationales: {
      A: "Incorrect (DA-4): Omitting required fields in an example teaches Claude to drop those fields in production.",
      B: "Incorrect (DA-3): Untagging examples blurs instruction vs input boundaries and weakens pattern matching.",
      C: "Correct: Matching the exact target output schema inside consistent XML tags keeps extraction reliable on edge layouts.",
      D: "Incorrect (DA-4): Contradictory labels inject noise into few-shot guidance and lower accuracy.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-PROMPT-02",
      B: "MIS-PROMPT-02",
      D: "MIS-PROMPT-02",
    },
    primaryConceptId: "d4.fewshot.consistent_structured_formatting",
    secondaryConceptIds: ["d4.fewshot.varied_document_layout_generalization"],
    taskStatementId: "4.2",
    examDomain: "D4",
    sourceRefs: [
      "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/use-xml-tags",
      "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/multishot-prompting",
    ],
    verifiedAt: "2026-12-21",
  },
];
