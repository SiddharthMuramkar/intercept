import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-5-6-01",
    correctOption: "C",
    winningRationale:
      "Free-form summarization drops provenance links silently. Requiring subagents to emit structured claim-source mappings (URLs, document names, relevant excerpts) and merging them through synthesis preserves verifiable attribution on every claim.",
    distractorRationales: {
      A: "Incorrect (DA-5): Generating bibliography links from keywords fabricates citations that may not support the claim.",
      B: "Incorrect (DA-5): A flat unlinked URL dump severs which specific source supports which individual claim.",
      C: "Correct: Structured per-claim mappings carry exact URLs, titles, and excerpts cleanly through multi-stage synthesis.",
      D: "Incorrect (DA-7): Bypassing synthesis with raw HTML dumps pushes unread bloat directly onto decision-makers.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-PROV-01",
      B: "MIS-PROV-01",
      D: "MIS-CTX-02",
    },
    primaryConceptId: "d5.provenance.claim_source_mapping_preservation",
    secondaryConceptIds: ["d5.provenance.temporal_conflict_annotation"],
    taskStatementId: "5.6",
    examDomain: "D5",
    sourceRefs: [
      "https://platform.claude.com/docs/en/build-with-claude/citations",
      "https://www.anthropic.com/engineering/multi-agent-research-system",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-test-5-6-02",
    correctOption: "A",
    winningRationale:
      "When credible sources genuinely disagree due to differing assumptions, synthesis must never silently pick one value or fabricate an average. Annotating both figures with source attribution and methodology inside well-established vs. contested sections preserves epistemic honesty.",
    distractorRationales: {
      A: "Correct: Separating well-established findings from contested ones while preserving source methodology communicates uncertainty accurately.",
      B: "Incorrect (DA-6): Silently selecting 42.1 GW hides material downside risk flagged by the state regulator.",
      C: "Incorrect (DA-6): Averaging conflicting assumptions into 40.4 GW creates a number neither credible source actually endorsed.",
      D: "Incorrect (DA-6): Omitting the topic completely leaves decision-makers blind to a central capacity planning metric.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      B: "MIS-PROV-01",
      C: "MIS-PROV-01",
      D: "MIS-PROV-01",
    },
    primaryConceptId: "d5.provenance.temporal_conflict_annotation",
    secondaryConceptIds: ["d5.provenance.claim_source_mapping_preservation"],
    taskStatementId: "5.6",
    examDomain: "D5",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://platform.claude.com/docs/en/build-with-claude/citations",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-test-5-6-03",
    correctOption: "D",
    winningRationale:
      "Without publication or data-collection dates attached to each structured finding, sequential measurements over time get misclassified as contradictory claims. Requiring explicit dates lets downstream coordinators reconcile temporal evolution cleanly.",
    distractorRationales: {
      A: "Incorrect (DA-4): Alphabetical sorting carries zero temporal signal and cannot distinguish 2025 from 2026 data.",
      B: "Incorrect (DA-3): Assuming larger numbers are newer or more accurate fails whenever metrics genuinely decline or vary.",
      C: "Incorrect (DA-4): `enforce_temporal_consistency` is a fabricated API parameter that does not exist.",
      D: "Correct: Explicit publication/collection dates in structured outputs prevent temporal shifts from being misread as contradictions.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-PROV-01",
      B: "MIS-PROV-01",
      C: "MIS-PROV-01",
    },
    primaryConceptId: "d5.provenance.temporal_conflict_annotation",
    secondaryConceptIds: ["d5.provenance.claim_source_mapping_preservation"],
    taskStatementId: "5.6",
    examDomain: "D5",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://platform.claude.com/docs/en/build-with-claude/search-results",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-test-5-6-04",
    correctOption: "B",
    winningRationale:
      "CCAR-F v1.2 Task 5.6 specifies rendering heterogeneous synthesis outputs in formats matched to their underlying data types—financial comparisons as tables, news narratives as prose, and technical findings as structured lists—rather than flattening everything uniformly.",
    distractorRationales: {
      A: "Incorrect (DA-7): Raw JSON arrays optimize machine parsing, not executive synthesis readability across narrative news and engineering findings.",
      B: "Correct: Format-matched rendering (tables for financials, prose for news, structured lists for technical specs) preserves clarity and scannability.",
      C: "Incorrect (DA-7): Flattening diverse reports into CSV-like strings destroys narrative nuance and technical hierarchy.",
      D: "Incorrect (DA-1): Bolding numbers inside dense paragraphs does not substitute for structured tables or lists.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-PROV-01",
      C: "MIS-PROV-01",
      D: "MIS-PROV-01",
    },
    primaryConceptId: "d5.provenance.format_matched_synthesis_rendering",
    secondaryConceptIds: ["d5.provenance.claim_source_mapping_preservation"],
    taskStatementId: "5.6",
    examDomain: "D5",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://platform.claude.com/docs/en/build-with-claude/citations",
    ],
    verifiedAt: "2026-12-22",
  },
];
