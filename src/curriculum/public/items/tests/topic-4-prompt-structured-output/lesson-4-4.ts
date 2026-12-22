import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-4-4-01",
    pool: "test",
    lessonId: "lesson-4-4",
    scenarioId: "S6",
    scenarioBrief:
      "A bill-of-lading extractor runs deterministic business validation after structured JSON extraction and occasionally sees invalid ISO currency codes or mismatched weight subtotals.",
    stem: "When validation fails on a fixable field error, the pipeline currently re-runs the exact original prompt with no extra context—reproducing the same mistake on 65% of retries. How should the retry prompt be constructed?",
    options: {
      A: "Send only the failed JSON string and ask Claude to 'make it valid.'",
      B: "Send only the validation error messages while omitting the original source document to save context.",
      C: "Repeat the original prompt verbatim up to ten times and accept the final attempt.",
      D: "Send a bounded retry containing the original source document, the failed JSON output, and the exact validation error messages.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-4-4-02",
    pool: "test",
    lessonId: "lesson-4-4",
    scenarioId: "S6",
    scenarioBrief:
      "A supplier compliance workflow checks every uploaded PDF for an external lab certificate ID, even though some certificates are issued separately and are genuinely absent from the uploaded file.",
    stem: "When the validator detects `certificate_id === null`, the pipeline sends three error-feedback retries insisting 'certificate_id is required—re-read the document.' On retry 3, Claude fabricates a plausible ID. What is the correct retry policy?",
    options: {
      A: "Increase the retry ceiling from 3 to 5 so Claude searches more thoroughly across paragraphs.",
      B: "Strip the original PDF on retries so Claude relies on prior naming conventions for similar vendors.",
      C: "Recognize that retries cannot recover data genuinely absent from the source document; stop retrying immediately, return null, and route for external lookup or human follow-up.",
      D: "Instruct Claude to copy the invoice number into certificate_id whenever no lab certificate appears.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-4-4-03",
    pool: "test",
    lessonId: "lesson-4-4",
    scenarioId: "S6",
    scenarioBrief:
      "An expense-audit extractor processes multi-page vendor receipts that occasionally contain printing typos in the printed grand total.",
    stem: "Which schema addition enables deterministic self-correction and reliable conflict detection between extracted line items and the receipt's printed total?",
    options: {
      A: "Extract only a single `grand_total` field and trust Claude's final summary prose.",
      B: "Extract `calculated_total` alongside `stated_total` and a `conflict_detected` boolean flag so application code verifies agreement and escalates or retries discrepancies.",
      C: "Remove numeric line-item amounts from the schema so there are no conflicting values to reconcile.",
      D: "Add a free-form `notes` string asking Claude to mention politely if anything feels slightly off.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-4-4-04",
    pool: "test",
    lessonId: "lesson-4-4",
    scenarioId: "S5",
    scenarioBrief:
      "An engineering organization gathers thumbs-down dismissals on automated code-review findings over a quarter to improve precision.",
    stem: "Dismissal comments are currently stored only as unstructured Slack replies, making it difficult to pinpoint which review rule generates repeated false positives. What structured field should be recorded on every emitted finding?",
    options: {
      A: "A `detected_pattern` metadata identifier linking each finding (and its acceptance or dismissal) to the specific rule cluster for systematic false-positive analysis.",
      B: "A raw copy of the entire repository tree attached to every dismissed comment.",
      C: "A random UUID per run with no tie back to the rule or finding category.",
      D: "A developer sentiment score inferred from the punctuation inside the PR reply.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
