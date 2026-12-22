import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-6-6-01",
    pool: "test",
    lessonId: "lesson-6-6",
    scenarioId: "S6",
    scenarioBrief:
      "An accounts-payable ingestion service extracts vendor records from PDF invoices and cash receipts using Claude tool_use and JSON Schema. Some receipts omit PO numbers and carry unusual surcharges.",
    artifactExhibit: {
      title: "Current Extraction Schema Snippet",
      kind: "json",
      filename: "invoice-schema.json",
      content: `{
  "required": ["vendor", "po_number", "charge_category", "total"],
  "properties": {
    "po_number": { "type": "string" },
    "charge_category": { "type": "string", "enum": ["freight", "tax", "materials"] }
  }
}`,
    },
    stem: "Downstream validation rejects free-form prose when tool_choice is 'auto', Claude fabricates fake PO numbers on cash receipts, and dry-ice levies get forced into 'freight'. Which schema design fixes all three?",
    options: {
      A: "Keep tool_choice set to 'auto' and add a prompt instruction asking Claude to return JSON with guessed placeholder strings whenever receipts lack a printed PO or standard fee category.",
      B: "Force structured extraction (any or named tool in v1.2), mark absent-capable fields nullable/optional, and extend the category enum with 'other' plus a free-text detail field.",
      C: "Mark every property required non-null while appending an extra rule telling downstream parsers to delete any PO string containing digits that look suspicious or sequential.",
      D: "Remove the enum entirely and switch away from JSON Schema to free-form markdown bullet lists so the model never experiences schema validation rejections on unusual receipts.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-6-6-02",
    pool: "test",
    lessonId: "lesson-6-6",
    scenarioId: "S6",
    scenarioBrief:
      "A logistics invoice validator passes JSON Schema checks cleanly, yet approves invoices whose line items sum to $500 when the printed total reads $540, and loops three times when tax IDs are missing.",
    stem: "Even fixable formatting retries fail repeatedly because the pipeline resends only the raw prompt. Which validation and retry design catches semantic errors while stopping wasteful loops?",
    options: {
      A: "Trust JSON Schema validity as proof of numeric accuracy and keep blind retries running up to five times so occasional retries happen to resolve arithmetic and missing-field errors.",
      B: "Add a second strict JSON Schema check requiring total to be a positive integer, and retry missing tax IDs three times asking Claude to inspect the invoice corner harder.",
      C: "Flag calculated vs stated totals with conflict_detected, pass source doc + output + errors on bounded retries, stop on absent data, and log detected_pattern.",
      D: "Overwrite stated_total silently with calculated_total whenever sums disagree so downstream ERP imports never stop for accounting review or surface vendor billing discrepancies.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-6-6-03",
    pool: "test",
    lessonId: "lesson-6-6",
    scenarioId: "S6",
    scenarioBrief:
      "A healthcare billing team needs to extract structured records from 14,000 archived claim packets overnight using varied scanned layouts, while keeping single interactive portal uploads responsive.",
    stem: "Their prototype runs all 14,000 packets through a single untested Message Batch, pairs responses by array index, and resubmits the entire batch whenever 30 packets fail. What fixes this?",
    options: {
      A: "Resubmit all 14,000 records automatically whenever any single record errors, keeping array-index matching so the ingestion pipeline needs zero extra identifier fields.",
      B: "Route both single interactive uploads and the 14,000 archived packets through Message Batches API to standardize on one pipeline regardless of interactive user wait times.",
      C: "Build a custom OCR-plus-extraction neural network trained in-house over archived claims so neither Message Batches nor few-shot layout examples are required overnight.",
      D: "Refine schema + 2–4 varied few-shot examples on a small sync sample first, key overnight Message Batch items by custom_id, retry only failed IDs, and keep portal uploads synchronous.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-6-6-04",
    pool: "test",
    lessonId: "lesson-6-6",
    scenarioId: "S6",
    scenarioBrief:
      "An insurance claims extractor boasts 97% aggregate accuracy across typed contracts, scanned intake sheets, and handwritten repair estimates, routing records below an arbitrary 0.7 confidence cutoff to humans.",
    stem: "Auditors discover handwritten repair totals silently mis-pay at 64% accuracy while high-confidence outputs carry zero provenance citations or random audits. Which reliability upgrade fixes all gaps?",
    options: {
      A: "Segment accuracy by doc type and field, calibrate confidence on labeled eval sets, run stratified audits on high-confidence tiers, and retain source excerpts.",
      B: "Lower the global confidence cutoff from 0.7 to 0.5 and keep reporting the single 97% blended headline metric so the manual review queue stops triggering false backlog alerts.",
      C: "Send 100% of every typed contract and scanned form to human reviewers permanently while dropping confidence scores and source excerpts to shrink stored database records.",
      D: "Raise the uncalibrated cutoff to 0.99 across all document types without segmenting accuracy or inspecting whether high-confidence predictions drift across handwritten forms.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
