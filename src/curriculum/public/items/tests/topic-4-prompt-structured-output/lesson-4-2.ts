import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-4-2-01",
    pool: "test",
    lessonId: "lesson-4-2",
    scenarioId: "S5",
    scenarioBrief:
      "A code-review pipeline flags genuine swallowed exceptions accurately but frequently mislabels intentional retry fallbacks as bugs despite detailed prose rules.",
    stem: "Which prompting improvement most effectively teaches Claude to distinguish acceptable fallbacks from real silent-failure bugs?",
    options: {
      A: "Replace the prose guidelines with a 30-item dictionary of forbidden catch-block keywords and phrases.",
      B: "Add 2–4 XML few-shot borderline pairs (intentional fallback=skip vs. swallowed error=report) with reasons.",
      C: "Paste 40 random trivial pull request diffs showing syntax typos so Claude sees higher example volume.",
      D: "Delete the fallback guidance and instruct Claude to flag every catch block unconditionally as a defect.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-4-2-02",
    pool: "test",
    lessonId: "lesson-4-2",
    scenarioId: "S2",
    scenarioBrief:
      "An internal engineering bot emits refactoring findings consumed by a downstream GitHub comment formatter expecting four fields: location, issue, severity, and suggested_fix.",
    stem: "Zero-shot prose asks for those four fields, yet outputs alternate between prose paragraphs, 'file/line' keys, and 'patch' keys across PRs. What is the cleanest prompt-level fix?",
    options: {
      A: "Write a longer prose sentence bolding each field name and reminding Claude never to rename output keys.",
      B: "Include two different shapes in examples—JSON and Markdown table—so Claude picks whichever reads best.",
      C: "Ask Claude to summarize the PR first in free prose and let a post-processing regex guess keys afterward.",
      D: "Supply 2–4 few-shot examples with uniform output shape (location, issue, severity, suggested_fix).",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-4-2-03",
    pool: "test",
    lessonId: "lesson-4-2",
    scenarioId: "S6",
    scenarioBrief:
      "A logistics firm extracts vendor line items from three document formats: clean tabular PDFs, plain-text forwarded email threads, and multi-column faxed delivery memos.",
    stem: "Extraction works accurately on clean tables but drops items or hallucinates rows on forwarded email threads. The current prompt contains three examples, all clean tabular PDFs. How should the examples change?",
    options: {
      A: "Diversify the 2–4 few-shot examples across PDFs, email prose, and memos to generalize layouts.",
      B: "Add ten more clean tabular PDF examples to reinforce the primary structured happy-path format.",
      C: "Remove all examples because forwarded email threads vary too widely for few-shot prompting to help.",
      D: "Ask Claude in prose to 'pretend every forwarded email thread is already formatted as a clean table.'",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-4-2-04",
    pool: "test",
    lessonId: "lesson-4-2",
    scenarioId: "S6",
    scenarioBrief:
      "A compliance extraction team maintains an XML `<examples>` block for classifying lease-renewal clauses into structured records.",
    stem: "When adding a new clause example that demonstrates an unusual nested amendment format, which practice preserves extraction consistency?",
    options: {
      A: "Keep the unusual input format while omitting two fields from the example output to keep it concise.",
      B: "Wrap all examples as plain untagged paragraphs mixed directly into the user query without delimiters.",
      C: "Keep output shape identical to the target schema and wrap input and ideal output in XML tags.",
      D: "Include contradictory classification labels across two examples to mirror differing reviewer opinions.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
