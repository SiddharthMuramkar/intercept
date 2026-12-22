import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-drill-s6-01",
    pool: "drill",
    scenarioId: "S6",
    scenarioBrief:
      "An insurance-claims extraction agent reads uploaded repair estimates, compares claimed line items against coverage limits, and escalates policy mismatches to human adjusters who cannot view the agent's conversation transcript.",
    stem: "Why do adjusters repeatedly re-read every raw document from scratch after escalation, and which handoff contract fixes this bottleneck?",
    options: {
      A: "Adjusters lack sufficient prompt training; send them the full unedited multi-turn JSON transcript including failed tool retries so they can reconstruct decisions manually.",
      B: "Ask the agent to emit a one-sentence summary such as 'Potential mismatch found — please review manually' without attaching extracted fields or check results.",
      C: "Attach a structured handoff payload containing the document identifier, extracted key fields, exact discrepancy comparison, policy rules checked, and recommended next action.",
      D: "Disable escalation entirely and instruct the agent to auto-reject any repair estimate whose extracted values trigger a coverage mismatch.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s6-02",
    pool: "drill",
    scenarioId: "S6",
    scenarioBrief:
      "An automated freight-document pipeline processes bills of lading, customs forms, and packing slips. The workflow requires calling `classify_packet` first before invoking one of three specialized extraction tools.",
    artifactExhibit: {
      title: "Current Extraction API Request",
      kind: "json",
      language: "json",
      filename: "router-request.json",
      content: `{
  "model": "claude-sonnet-4",
  "tool_choice": { "type": "auto" },
  "tools": [
    { "name": "classify_packet", "input_schema": { "type": "object" } },
    { "name": "extract_bol", "input_schema": { "type": "object" } },
    { "name": "extract_customs", "input_schema": { "type": "object" } },
    { "name": "extract_packing_slip", "input_schema": { "type": "object" } }
  ]
}`,
    },
    stem: "On 19% of packets, Claude replies with conversational prose or jumps straight to `extract_bol` without running `classify_packet`. Under CCAR-F v1.2 canon, which `tool_choice` configuration enforces the required ordering and guarantees structured tool output?",
    options: {
      A: 'Keep `tool_choice: { "type": "auto" }` and add bold uppercase instructions insisting that `classify_packet` must run before any other tool.',
      B: 'Use `tool_choice: { "type": "any" }` on step 1 to guarantee `classify_packet` specifically is called before enrichment tools.',
      C: "Remove the three specialized extraction tools permanently and rely on free-form JSON text parsed with regular expressions.",
      D: 'Force `tool_choice: { "type": "tool", "name": "classify_packet" }` on the initial step to guarantee classification runs first, and use `tool_choice: { "type": "any" }` when dispatching across valid extraction schemas for an unknown document type.',
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s6-03",
    pool: "drill",
    scenarioId: "S6",
    scenarioBrief:
      "A healthcare billing pipeline misroutes 29% of Explanation of Benefits (EOB) statements to the wrong extraction schema. Inspection reveals two tools with nearly identical descriptions—`parse_record` and `extract_document`—plus a system prompt note reading 'When seeing an invoice number, invoke `extract_document`.'",
    stem: "Which remediation sequence addresses the root cause most effectively before adding extra infrastructure?",
    options: {
      A: "Build a separate NLP pre-classifier microservice that routes documents before Claude ever sees tool schemas, leaving both tool definitions unchanged.",
      B: "Rename and split the overlapping tools into distinct domain-scoped contracts with rich descriptions (formats, examples, boundaries), and remove the conflicting keyword directive from the system prompt.",
      C: "Merge `parse_record`, `extract_document`, and five other helpers into one generic `process_all_docs` tool with 35 optional parameters.",
      D: "Keep both overlapping descriptions intact and retry failed routes up to four times hoping randomness picks the correct schema.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s6-04",
    pool: "drill",
    scenarioId: "S6",
    scenarioBrief:
      "A pharmaceutical literature pipeline extracts dosing amounts and patient counts from clinical PDFs. Older publications embed dosing inside narrative footnotes, whereas newer papers place them in structured summary tables, leading to frequent empty or misplaced extractions.",
    stem: "Which prompt design technique improves extraction consistency across diverse document layouts while generalizing to unseen templates?",
    options: {
      A: "Add 2–4 targeted few-shot examples demonstrating exact extraction from varied layouts (footnotes, inline prose, and summary tables) including edge-case fields.",
      B: "Write an exhaustive list of regex patterns inside the system prompt targeting each historical journal publisher's exact wording.",
      C: "Strip all examples from the prompt and instruct Claude to 'extract carefully regardless of layout differences.'",
      D: "Mark every dosage field mandatory non-null so Claude never outputs empty values on unfamiliar footnote formats.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s6-05",
    pool: "drill",
    scenarioId: "S6",
    scenarioBrief:
      "A freight-audit pipeline extracts carrier bills via `tool_use` with a strict JSON Schema. Zero JSON parse errors occur, yet 11% of accepted records contain line items that fail to sum to `stated_total` or swap `tax_amount` with `fuel_surcharge`.",
    artifactExhibit: {
      title: "Schema-Valid but Semantically Broken Record",
      kind: "json",
      language: "json",
      filename: "extracted-freight-bill.json",
      content: `{
  "invoice_id": "FR-77219",
  "line_items": [
    { "description": "Linehaul", "amount": 1200.00 },
    { "description": "Fuel surcharge", "amount": 145.00 }
  ],
  "stated_total": 1490.00,
  "fuel_surcharge": 0.00
}`,
    },
    stem: "Why did these errors slip past schema enforcement, and which extraction pattern catches them reliably?",
    options: {
      A: "Strict JSON Schema guarantees both valid syntax and arithmetic truth; switching to regex JSON parsing will resolve the totals.",
      B: "Ask Claude in a second prompt sentence to 'double-check your math carefully' while keeping the schema limited to `stated_total` alone.",
      C: "Remove `line_items` from the schema so only `stated_total` is returned, avoiding any visible discrepancy downstream.",
      D: "Tool-use JSON Schema prevents syntax errors but not semantic/calculation errors; extract `calculated_total` alongside `stated_total` plus a `conflict_detected` boolean and verify sums deterministically in application code.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s6-06",
    pool: "drill",
    scenarioId: "S6",
    scenarioBrief:
      "A commercial real-estate extraction service classifies incoming PDFs across three typed extraction schemas (`extract_retail_lease`, `extract_office_lease`, `extract_amendment`). With `tool_choice: { type: 'auto' }`, 18% of requests return free-form prose summaries instead of invoking any extraction tool, breaking the downstream JSON loader.",
    artifactExhibit: {
      title: "Current Extraction Request Options",
      kind: "json",
      language: "json",
      filename: "lease-extract-request.json",
      content: `{
  "model": "claude-sonnet-4",
  "tool_choice": { "type": "auto" },
  "tools": [
    { "name": "extract_retail_lease", "input_schema": { "type": "object" } },
    { "name": "extract_office_lease", "input_schema": { "type": "object" } },
    { "name": "extract_amendment", "input_schema": { "type": "object" } }
  ]
}`,
    },
    stem: "When the incoming PDF type is unknown upfront—and a separate pipeline stage always requires running `extract_lease_header` before term extraction—which `tool_choice` configuration enforces guaranteed structured extraction?",
    options: {
      A: 'Keep `tool_choice: { "type": "auto" }` and add emphatic prompt instructions warning Claude never to reply with conversational prose on unknown PDFs.',
      B: 'Use `tool_choice: { "type": "any" }` across the three schemas, or force named `extract_lease_header` to lock step 1.',
      C: 'Force `tool_choice: { "type": "tool", "name": "extract_retail_lease" }` on every unknown PDF so all office leases and amendments share one schema.',
      D: "Remove the extraction tools and parse raw prose summaries with regular expressions so every document yields a compatible JSON object.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s6-07",
    pool: "drill",
    scenarioId: "S6",
    scenarioBrief:
      "A procurement-contract extractor classifies rebate clauses into a closed 4-value enum (`volume_tier`, `prompt_pay`, `co_op_marketing`, `loyalty`). New vendor agreements frequently introduce novel rebate structures or ambiguous wording, causing the model to force-fit them into inaccurate enum entries.",
    stem: "How should the extraction schema and prompt accommodate ambiguous or evolving rebate categories without breaking downstream typing?",
    options: {
      A: "Replace the enum with an unconstrained free-text paragraph and write ad-hoc keyword matching in downstream SQL reports.",
      B: "Freeze the 4-value enum forever and discard any vendor agreement whose rebate clause does not match one of those exact four names.",
      C: 'Add an `"unclear"` value for ambiguous clauses and an `"other"` value paired with a nullable `rebate_category_detail` string for extensible cases, alongside format normalization rules in the prompt.',
      D: "Add a fabricated `allowUnknownEnum: true` flag inside the JSON Schema root object while leaving downstream enum parsing strict.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s6-08",
    pool: "drill",
    scenarioId: "S6",
    scenarioBrief:
      "A customs-declaration pipeline extracts duties and tariffs using a strict JSON Schema that accepts `declared_total_usd` and `line_items` only. Every output passes schema validation cleanly, yet auditors discover 9% of declarations contain transposed line-item totals or conflicting declared sums.",
    artifactExhibit: {
      title: "Extracted Customs Totals Snapshot",
      kind: "json",
      language: "json",
      filename: "customs-declaration.json",
      content: `{
  "declaration_id": "CD-88412",
  "line_items": [
    { "sku": "EL-104", "duty_usd": 420.00 },
    { "sku": "EL-219", "duty_usd": 310.00 }
  ],
  "stated_total": 830.00
}`,
    },
    stem: "Which schema and validation pattern exposes these arithmetic discrepancies reliably for semantic checking and selective review?",
    options: {
      A: "Keep only `stated_total` in the JSON Schema because strict schema validation automatically rejects records whose line items sum inaccurately.",
      B: "Ask Claude in prompt prose to silently overwrite `stated_total` whenever numbers look inconsistent without recording any mismatch field.",
      C: "Drop `line_items` from the extraction payload so downstream customs auditors only receive the single declared summary figure in exports.",
      D: "Extract `calculated_total`, `stated_total`, and `conflict_detected`, then verify equality deterministically in code.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s6-09",
    pool: "drill",
    scenarioId: "S6",
    scenarioBrief:
      "A purchase-order extractor validates that every record contains at least one line-item SKU. On scanned orders whose body states `'Line items itemized on Schedule B — attached separately'`, Schedule B was never uploaded, yet the retry loop keeps sending validation feedback four times demanding SKUs.",
    stem: "Why is this retry loop harmful, and what should the extractor do instead?",
    options: {
      A: "Retries cannot fix genuinely absent source data and induce hallucinated SKUs; stop retrying when validation flags missing external attachments, record `null`/empty items with a missing-source flag, and route for follow-up.",
      B: "Increase the retry cap to 10 attempts with firmer error feedback so Claude tries harder to deduce the missing SKUs.",
      C: "Ask Claude to copy typical SKUs from the most recent historical purchase order submitted by the same buyer.",
      D: "Suppress the missing-Schedule-B condition and mark the purchase order extraction as fully verified with zero warnings.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s6-10",
    pool: "drill",
    scenarioId: "S6",
    scenarioBrief:
      "A compliance team processes regulatory filings via the Message Batches API to capture 50% cost savings. Operations must guarantee finalized structured records (including selective retry of any failed item) inside a strict **30-hour end-to-end SLA**.",
    artifactExhibit: {
      title: "Batch Processing Window Comparison",
      kind: "architecture_table",
      filename: "sla-schedule.md",
      content: `| Submission Cadence     | Worst-Case First Batch | Remaining Time for Retry Batch |
| ---------------------- | ---------------------- | ------------------------------ |
| Once daily (every 24h) | Up to 24h + 24h wait   | Exceeds 30h SLA                |
| Every 4–6 hours        | Up to 24h window       | Leaves buffer for targeted fix |`,
    },
    stem: "How should batch submission cadence be engineered against the Message Batches API's up-to-24-hour processing window (with no guaranteed latency SLA)?",
    options: {
      A: "Submit one giant batch at midnight each day because Message Batches always finishes in under two hours regardless of queue load.",
      B: "Submit every filing individually as a one-item batch once per week and promise customers a 24-hour maximum delay.",
      C: "Submit rolling batches every 4–6 hours (sizing against the 24-hour worst-case processing window plus retry buffer), keeping a synchronous fallback only if an exception nears deadline.",
      D: "Abandon Message Batches entirely for all non-blocking compliance filings because retries are unsupported after a batch completes.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s6-11",
    pool: "drill",
    scenarioId: "S6",
    scenarioBrief:
      'Before scaling to 10,000 archival PDFs, a data team ran a nightly Message Batch job. The `.jsonl` results file arrived out of order, and 37 oversized documents returned `result.type = "errored"` while 9,963 succeeded.',
    artifactExhibit: {
      title: "Sample Batch Results JSONL",
      kind: "json",
      language: "json",
      filename: "batch-results.jsonl",
      content: `{"custom_id":"doc-4091","result":{"type":"succeeded","message":{...}}}
{"custom_id":"doc-0018","result":{"type":"errored","error":{"type":"invalid_request_error"}}}
{"custom_id":"doc-7812","result":{"type":"succeeded","message":{...}}}`,
    },
    stem: "Which batch workflow handles result correlation, failed documents, and prompt readiness properly?",
    options: {
      A: "Zip result rows by line index against the input array, and resubmit all 10,000 PDFs unchanged whenever any single document errors.",
      B: "Validate and refine prompts on a small synchronous sample before bulk runs, correlate unordered results strictly by `custom_id`, and selectively resubmit only the 37 failed `custom_id`s after chunking oversized PDFs.",
      C: "Discard the 37 failed `custom_id`s silently so the archival load job finishes with zero errors reported.",
      D: "Refine prompts iteratively by launching full 10,000-document batches on every wording tweak until zero failures occur.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s6-12",
    pool: "drill",
    scenarioId: "S6",
    scenarioBrief:
      "A logistics team reports 96.4% aggregate extraction accuracy across 5,000 shipping records and proposes turning off human QA across all document types immediately. A quick slice of the evaluation set reveals the breakdown below.",
    artifactExhibit: {
      title: "Accuracy Breakdown by Document Type & Field",
      kind: "architecture_table",
      filename: "eval-segments.md",
      content: `| Document Type               | Field            | Volume | Exact-Match Accuracy |
| --------------------------- | ---------------- | ------ | -------------------- |
| Typed carrier invoices      | total_usd        | 3,800  | 99.1%                |
| Standard packing manifests  | carton_count     | 950    | 96.8%                |
| Handwritten delivery slips  | damage_amount    | 250    | 71.2%                |`,
    },
    stem: "How should leadership make the human-review automation decision safely?",
    options: {
      A: "Disable human QA across all 5,000 records because the aggregate 96.4% figure exceeds the team's 95% target.",
      B: "Keep 100% manual review on typed carrier invoices as well as handwritten slips indefinitely because aggregate metrics cannot be trusted.",
      C: "Remove handwritten delivery slips from the denominator so the dashboard reports an even higher overall percentage.",
      D: "Evaluate and automate by document type and field segment—reducing routine review only on high-accuracy segments while keeping human review focused on low-accuracy segments like handwritten `damage_amount`.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s6-13",
    pool: "drill",
    scenarioId: "S6",
    scenarioBrief:
      "An accounts-payable pipeline asks Claude to append a raw 1–10 `confidence` score to each extracted invoice field and auto-posts every invoice scoring 8 or higher. Audits find 14% of auto-posted invoices still contain wrong tax codes or vendor mismatches.",
    stem: "Which confidence-routing architecture fixes this mis-calibration?",
    options: {
      A: "Calibrate field-level confidence thresholds against a labeled validation set and route low-confidence or conflicting extractions to human reviewers.",
      B: "Raise the uncalibrated raw self-report cutoff from 8 to 9.5/10 and assume high scores always imply correctness.",
      C: "Replace confidence routing with sentiment analysis over the invoice vendor memo text.",
      D: "Have Claude output its own 1–10 score three times in one prompt and auto-post whenever all three numbers match.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s6-14",
    pool: "drill",
    scenarioId: "S6",
    scenarioBrief:
      "Six months after automating high-confidence tax-form extractions, a major payroll vendor silently reformats its summary box. Because human reviewers only inspect low-confidence queue items, mis-extracted tax withholdings accumulate unnoticed for three weeks.",
    stem: "Which ongoing monitoring control detects silent drift in already-automated high-confidence outputs?",
    options: {
      A: "Stop reviewing high-confidence outputs permanently once initial launch benchmarks pass, relying on vendor email announcements for layout changes.",
      B: "Monitor only average JSON schema validation pass rate because syntax errors always spike when layouts shift.",
      C: "Run ongoing stratified random audit sampling across high-confidence automated extractions to measure true error rates and catch novel failure patterns early.",
      D: "Route 100% of low-confidence items to two reviewers each while leaving high-confidence items completely unsampled.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s6-15",
    pool: "drill",
    scenarioId: "S6",
    scenarioBrief:
      "An equity-research extraction workflow synthesizes annual revenue from two credible documents: a Q4 2024 press release quoting `$39.8M` and a Q1 2025 restated filing quoting `$42.1M`. The current synthesizer drops source dates and quietly prints `$42.1M` with no citation.",
    artifactExhibit: {
      title: "Conflicting Credible Source Figures",
      kind: "architecture_table",
      filename: "revenue-sources.md",
      content: `| Source Document          | Published   | Extracted Revenue | Excerpt                              |
| ------------------------ | ----------- | ----------------- | ------------------------------------ |
| Q4 2024 Press Release    | 2025-01-28  | $39.8M            | "Preliminary FY24 revenue of $39.8M" |
| Q1 2025 Restated Filing  | 2025-04-16  | $42.1M            | "Restated FY24 revenue of $42.1M"    |`,
    },
    stem: "Which provenance-preserving design handles conflicting credible statistics and temporal differences properly?",
    options: {
      A: "Pick whichever figure appeared last inside the prompt and strip all document names and dates from the final summary.",
      B: "Preserve structured claim-source mappings (source name/URL, excerpt, publication date) through synthesis, explicitly annotate conflicting or temporal values in well-established vs. contested sections, and render financial data in structured tables.",
      C: "Average the two numbers (`$40.95M`) inside the synthesis prompt so the report displays a single reconciled statistic.",
      D: "Discard both documents and output `null` whenever two credible sources report different figures for the same fiscal period.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
