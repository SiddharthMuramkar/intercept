import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-4-3-01",
    pool: "test",
    lessonId: "lesson-4-3",
    scenarioId: "S6",
    scenarioBrief:
      "An accounts-payable pipeline enforces a strict JSON Schema via tool_use to extract vendor name, line items, and total from supplier invoices.",
    artifactExhibit: {
      title: "Sample Schema-Valid Extraction Output",
      kind: "code",
      language: "json",
      filename: "extracted-invoice.json",
      content: `{
  "vendor": "Harbor Rail Corp",
  "line_items": [
    { "desc": "Trackage", "amount": 200 },
    { "desc": "Switching", "amount": 220 }
  ],
  "total": 450
}`,
    },
    stem: "Every record passes JSON Schema validation with zero parse errors, yet finance audits discover dozens of invoices where line items sum to 420 while total records 450. Why did this happen and what fixes it?",
    options: {
      A: "JSON Schema disabled automatically because line_items is an array; flatten line items into string fields.",
      B: "The model ignored required keys; switch from JSON Schema tool_use to XML tags parsed via regexes.",
      C: "Schema checks syntax, not math; extract calculated_total, stated_total, conflict_detected, verify in code.",
      D: "Add minItems: 1 to line_items and type total as a string so schema validation checks arithmetic sums.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-4-3-02",
    pool: "test",
    lessonId: "lesson-4-3",
    scenarioId: "S6",
    scenarioBrief:
      "A contract-extraction service defines one extraction tool (`record_contract_terms`) under CCAR-F v1.2 Task 4.3, with tool_choice currently left at default 'auto'.",
    stem: "Roughly 15% of contract requests return polite prose summaries explaining the terms instead of calling `record_contract_terms`, breaking the downstream JSON consumer. Per CCAR-F v1.2 exam canon, what configuration enforces structured tool emission?",
    options: {
      A: "Force the named tool via tool_choice (or 'any' across schemas) to guarantee tool_use emission.",
      B: "Keep tool_choice as 'auto' and strip introductory prose lines using a post-processing regex filter.",
      C: "Remove all input_schema field descriptions so Claude attends strictly to the raw JSON key names.",
      D: "Lower max_tokens to 50 so Claude runs out of output budget before writing any introductory prose.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-4-3-03",
    pool: "test",
    lessonId: "lesson-4-3",
    scenarioId: "S6",
    scenarioBrief:
      "An onboarding document extractor requires `purchase_order_id`, `warranty_expiry`, and `vendor_name` as non-null required strings on every submission.",
    stem: "On informal vendor quotes that mention no PO number or warranty date, Claude routinely outputs invented values like 'PO-001' and '2027-01-01'. What schema change addresses the root cause?",
    options: {
      A: "Keep both fields non-null required strings and ask Claude to output 'UNKNOWN_VALUE' in uppercase.",
      B: "Run three parallel extractions per quote and pick whichever PO number string appears most often.",
      C: "Replace tool_use with plain Markdown prose so absent fields appear visually blank inside reports.",
      D: "Make absent-prone fields nullable/optional and instruct Claude to return null when omitted.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-4-3-04",
    pool: "test",
    lessonId: "lesson-4-3",
    scenarioId: "S6",
    scenarioBrief:
      "A medical-supply intake extractor classifies billing line charges into a closed enum: `['shipping', 'equipment', 'labor']`.",
    stem: "New invoices introduce regulatory recycling fees and cold-chain handling surcharges that do not fit any existing enum value, causing silent misclassifications into 'shipping'. What schema pattern keeps data clean and extensible?",
    options: {
      A: "Drop the enum completely and store unconstrained free-form labels for every incoming charge.",
      B: "Add 'unclear' and 'other' plus a detail string, with prompt normalization rules for variants.",
      C: "Force Claude to pick 'equipment' whenever a line charge fails to match 'shipping' or 'labor.'",
      D: "Reject the entire invoice automatically whenever any line item mentions an unfamiliar charge.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
