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
      A: "Replace the prose guidelines with a 30-item dictionary of forbidden keywords.",
      B: "Add 2–4 targeted few-shot examples wrapped in XML tags showing borderline pairs—one intentional fallback (skip) and one swallowed error (report)—with brief reasoning.",
      C: "Paste 40 random trivial pull request diffs demonstrating syntax typos so Claude sees more volume.",
      D: "Delete the fallback guidance and instruct Claude to flag every catch block unconditionally.",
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
      A: "Write a longer prose sentence bolding each field name and reminding Claude not to rename keys.",
      B: "Include two different output shapes in the examples—one JSON and one Markdown table—so Claude chooses whichever reads best.",
      C: "Ask Claude to summarize the PR first in free text and let a regex guess the keys afterward.",
      D: "Supply 2–4 few-shot examples whose outputs all demonstrate the exact uniform structure (location, issue, severity, suggested_fix).",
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
      A: "Diversify the 2–4 few-shot examples to span tabular PDFs, unstructured email prose, and multi-column memos so the prompt generalizes across layouts.",
      B: "Add ten more clean tabular PDF examples to reinforce the golden happy path.",
      C: "Remove all examples because email threads vary too much for few-shot prompting to help.",
      D: "Ask Claude in prose to 'pretend every email thread is already formatted as a clean table.'",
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
      A: "Keep the unusual input format but omit two fields from the example output so the snippet stays shorter.",
      B: "Wrap all examples as plain untagged paragraphs mixed directly into the user query.",
      C: "Keep the example's output shape 100% consistent with the production target schema and clearly delimit input and ideal output with consistent XML tags.",
      D: "Include contradictory classification labels inside two examples to expose Claude to differing reviewer opinions.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
