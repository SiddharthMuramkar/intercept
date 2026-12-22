import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  // =========================================================================
  // typeA-half1 (10 items: 3 D1, 2 D2, 2 D3, 2 D4, 1 D5)
  // =========================================================================
  {
    itemId: "item-mock-s6-h1-01",
    pool: "mock",
    scenarioId: "S6",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "ClaimIntake runs an automated medical-invoice extraction agent that calls `verify_policy_coverage` before calling `submit_reimbursement`. Production logs show the agent skipped coverage verification in 11% of submissions, causing $84,000 in improper payouts.",
    artifactExhibit: {
      title: "ClaimIntake Improper Payout Trace",
      kind: "log",
      filename: "logs/claimintake-payouts.log",
      content: `Last 30 days (n=2,400 claims):
- Expected sequence: extract_claim_fields -> verify_policy_coverage -> submit_reimbursement
- Actual violations: 264 claims (11%) invoked submit_reimbursement WITHOUT verify_policy_coverage
- System prompt already includes: "**CRITICAL**: Never submit any reimbursement before checking coverage."`,
    },
    stem: "Which change eliminates skipped eligibility checks deterministically rather than merely lowering their probability?",
    options: {
      A: "Move the bold **CRITICAL** sentence to both the top and bottom of the system prompt and repeat it inside the user message template.",
      B: "Append 6 few-shot transcripts showing the agent checking policy coverage before calling `submit_reimbursement` on hospital bills.",
      C: "Deploy a separate sentiment monitor that flags confident reimbursement requests for weekly spot audits.",
      D: "Implement a programmatic prerequisite gate (and `PreToolUse` check) that rejects `submit_reimbursement` calls unless `verify_policy_coverage` has already succeeded for that claim ID in workflow state.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s6-h1-02",
    pool: "mock",
    scenarioId: "S6",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "LexExtract ingests enterprise legal text documents ranging from standard one-page mutual NDAs (78% of volume) to 90-page multi-currency master service agreements (22%). Its coordinator unconditionally launches all four specialist subagents on every uploaded file.",
    artifactExhibit: {
      title: "Uniform Four-Subagent Pipeline Cost Profile",
      kind: "architecture_table",
      filename: "metrics/lexextract-latency.md",
      content: `| Document Type | Volume | Subagents Run | Median Time | Relevant Subagents |
|---|---|---|---|---|
| 1-page mutual NDA | 78% | 4 / 4 | 41 s | 1 (clause extractor) |
| 90-page multi-currency MSA | 22% | 4 / 4 | 94 s | 4 (all specialists) |`,
    },
    stem: "How should LexExtract cut unnecessary latency on simple NDAs while retaining deep analysis on complex multi-currency MSAs?",
    options: {
      A: "Keep launching all four subagents on every file, because shorter NDA inputs finish quickly once parallelized across four workers.",
      B: "Have the coordinator inspect document structure first and dynamically dispatch only the subagents needed for that document's complexity—sending NDAs to the clause extractor alone and MSAs to all four specialists.",
      C: "Strip the multi-currency normalizer and cross-reference auditor from the platform altogether so every contract runs through one simplified extractor.",
      D: "Rewrite the clause extractor's subagent prompt to perform currency conversion and cross-referencing inside the same single call on 90-page MSAs.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s6-h1-03",
    pool: "mock",
    scenarioId: "S6",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "LedgerParse reconciles extracted supplier invoices by emitting three parallel enrichment tool calls (`fetch_vendor_master`, `get_tax_table`, `check_po_status`). Whenever Claude calls all three in one turn, the API returns HTTP 400 validation errors.",
    artifactExhibit: {
      title: "Message History Assembly Bug",
      kind: "code",
      language: "typescript",
      filename: "src/enrich-invoice.ts",
      content: `messages.push({ role: "assistant", content: response.content });
for (const block of toolUseBlocks) {
  const payload = await runLookup(block.name, block.input);
  messages.push({
    role: "user",
    content: [
      { type: "text", text: \`Lookup done for \${block.name}\` },
      { type: "tool_result", tool_use_id: block.id, content: JSON.stringify(payload) },
    ],
  });
}`,
    },
    stem: "What fix resolves the HTTP 400 errors and preserves parallel enrichment lookups across all three master-data tables?",
    options: {
      A: "Convert the three JSON payloads into a single plain-text user bullet list and omit `tool_result` blocks so IDs never clash.",
      B: "Keep three separate consecutive user messages, removing only the leading `Lookup done` text block from each message.",
      C: "Preserve the assistant turn verbatim and append a single immediately following user message whose `content` array starts with all three matching `tool_result` blocks.",
      D: "Forbid parallel tool calls inside the system prompt so the enrichment loop executes only one lookup per round-trip.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s6-h1-04",
    pool: "mock",
    scenarioId: "S6",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "BillScan extracts structured records from unknown OCR-parsed logistics documents (purchase orders, credit memos, or packing slips) using three separate extraction tools, and must always execute `extract_header_metadata` before running downstream line-item enrichment.",
    artifactExhibit: {
      title: "Current Extraction Request Options",
      kind: "json",
      filename: "config/billscan-request.json",
      content: `{
  "tools": ["extract_purchase_order", "extract_credit_memo", "extract_packing_slip"],
  "tool_choice": { "type": "auto" }
}
// Observed on 1,000 incoming documents:
// - 190 calls returned conversational text ("This looks like a credit memo...") with NO tool call
// - 85 calls ran line-item enrichment before header metadata`,
    },
    stem: "Under CCAR-F v1.2 canon, which `tool_choice` configuration fixes both the plain-text responses on unknown document types and the out-of-order metadata step?",
    options: {
      A: 'Use `tool_choice: { "type": "any" }` when the document type is unknown so Claude must invoke one of the three extraction schemas, and force `{ "type": "tool", "name": "extract_header_metadata" }` on the mandatory first step.',
      B: 'Keep `tool_choice: "auto"` on both calls and prepend uppercase instructions asking Claude never to reply with conversational prose.',
      C: 'Force `{ "type": "tool", "name": "extract_purchase_order" }` on unknown documents even when incoming text is a credit memo or packing slip.',
      D: "Replace all three typed extraction tools with one untyped free-text completion prompt and regex-parse fields afterward.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s6-h1-05",
    pool: "mock",
    scenarioId: "S6",
    mockBlock: "typeA-half1",
    scenarioBrief:
      'CustomsFlow\'s bill-of-lading extraction agent calls an MCP tool `validate_hs_code(code)` that currently returns `{ isError: true, content: [{ type: "text", text: "Operation failed" }] }` for network timeouts, malformed HS codes, and revoked customs-tariff API permissions alike.',
    stem: "Because every failure looks identical, the agent wastes turns retrying revoked permissions and malformed codes. How should the MCP tool structure its error payloads?",
    options: {
      A: "Return `isError: false` with a blank object `{}` for every failure so the agent moves on without halting ingestion.",
      B: 'Keep returning `"Operation failed"` text while raising the agent\'s local retry count from 2 to 6.',
      C: "Throw unhandled exceptions inside the MCP server process so the transport disconnects on every invalid HS code.",
      D: "Return `isError: true` with structured fields—`errorCategory` (`transient` / `validation` / `permission` / `business`), `isRetryable` boolean, and actionable guidance—so the agent retries only transient outages and escalates or corrects others immediately.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s6-h1-06",
    pool: "mock",
    scenarioId: "S6",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "SchemaStudio maintains 24 extraction pipelines inside one monorepo, with Zod and JSON schemas scattered across `pipelines/*/schemas/*.ts`. Engineers want schema-authoring conventions (nullable absent fields, `other` + detail pairs) loaded in Claude Code only when editing schema files.",
    artifactExhibit: {
      title: "Repository Directory Layout",
      kind: "terminal",
      filename: "tree.txt",
      content: `pipelines/
  invoices/schemas/invoice.schema.ts
  leases/schemas/lease.schema.ts
  customs/schemas/bol.schema.ts
  ... (21 more scattered pipelines)
services/web-ui/components/Table.tsx   # unrelated frontend code`,
    },
    stem: "Where should SchemaStudio place its extraction schema conventions so they apply across every scattered `pipelines/*/schemas/*.ts` file without bloating unrelated UI sessions?",
    options: {
      A: "Append the full schema conventions directly into root `CLAUDE.md` so they load unconditionally on every session.",
      B: "Copy an identical subdirectory `CLAUDE.md` file into all 24 `pipelines/<name>/schemas/` folders and synchronize edits manually.",
      C: 'Create `.claude/rules/extraction-schemas.md` with YAML frontmatter `paths: ["pipelines/*/schemas/*.ts"]` so the conventions load conditionally only when matching files are touched.',
      D: "Store the conventions inside `~/.claude/schema-rules.md` on the tech lead's laptop so teammates can request copies when needed.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s6-h1-07",
    pool: "mock",
    scenarioId: "S6",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "TaxNorm engineers use Claude Code to refine a currency and date normalizer covering US (`1,250.50`, `12/04/2026`), EU (`1.250,50`, `04.12.2026`), and Swiss (`1'250.50`) invoices. Iterating with prose like 'handle international number formatting better' fixes one locale while silently breaking another.",
    stem: "Which iterative refinement workflow stops locale regressions and drives reliable convergence?",
    options: {
      A: "Keep appending longer prose adjectives like 'ultra-carefully handle every possible global separator' after each broken invoice.",
      B: "Create an upfront unit-test suite covering concrete US, EU, Swiss, and ambiguous edge-case I/O fixtures, then iterate against exact test failure feedback until all cases pass.",
      C: "Ask Claude after writing code whether it feels confident its regex handles all locales without executing automated tests.",
      D: "Discard deterministic parsing tests and accept whichever normalization output looks cleanest visually on one US sample invoice.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s6-h1-08",
    pool: "mock",
    scenarioId: "S6",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "FreightBill extracts freight invoices via `tool_use` with a strict JSON Schema. JSON parsing succeeds 100% of the time, yet audits reveal 9% of extracted invoices carry line items summing to $4,180 while `stated_total` reads `$4,810`, or store shipping surcharges inside `tax_amount`.",
    artifactExhibit: {
      title: "Schema-Valid but Semantically Broken Output",
      kind: "json",
      filename: "samples/freightbill-bad-sum.json",
      content: `{
  "line_items": [
    { "desc": "Linehaul", "amount": 3600 },
    { "desc": "Fuel surcharge", "amount": 580 }
  ],
  "tax_amount": 580,
  "stated_total": 4810
}`,
    },
    stem: "Why did strict JSON Schema enforcement fail to catch these errors, and what extraction design surfaces them reliably?",
    options: {
      A: "JSON Schema guarantees syntax only—not arithmetic or semantic placement—so extract `calculated_total` alongside `stated_total` plus a `conflict_detected` boolean and run deterministic code validation checking sums and field invariants.",
      B: 'Mark every numeric property as `type: "string"` so Claude avoids JSON Schema number rounding bugs.',
      C: "Add a prompt line saying 'Strictly obey the JSON Schema arithmetic rules' while keeping the schema fields and post-processing unchanged.",
      D: "Drop `tool_use` schemas completely and request plain CSV lines so spreadsheet formulas automatically fix misplaced tax fields.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s6-h1-09",
    pool: "mock",
    scenarioId: "S6",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "LeaseExtract runs a 3-attempt retry loop whenever `security_deposit_refund_days` is missing from extracted lease JSON. Auditing 120 failed retries reveals those commercial lease PDFs contain zero mention of deposit refund timing—yet by retry 2, Claude fabricates `30` to satisfy the validator.",
    artifactExhibit: {
      title: "Retry Trace on Lease Lacking Refund Clause",
      kind: "log",
      filename: "logs/leaseextract-retry.log",
      content: `doc: commercial-lease-884.txt (mentions deposit=$45,000; NO mention of refund window)
attempt 1 -> { security_deposit_refund_days: null }  [validator: REJECT - required field null]
attempt 2 -> { security_deposit_refund_days: 30 }    [validator: PASS - hallucinated default!]`,
    },
    stem: "How should LeaseExtract distinguish retryable extraction defects from genuinely absent source information?",
    options: {
      A: "Raise the retry limit from 3 to 6 so Claude reads the lease more thoroughly until it infers the regional statutory refund period.",
      B: "Instruct the validator to substitute `30` silently whenever the model outputs `null` on attempt 1.",
      C: "Reserve retry-with-error-feedback for format, schema, or present-but-mismatched calculation errors; when information is genuinely absent from the source document, stop retrying and persist `null` cleanly.",
      D: "Fail the entire batch ingestion job and drop the commercial lease record whenever a single optional clause is missing.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s6-h1-10",
    pool: "mock",
    scenarioId: "S6",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "HealthClaims leadership proposes removing human review across all five claim form types after seeing 96.4% aggregate field accuracy on a 2,000-claim evaluation. However, low-volume `dental_orthodontics` forms and `discount_adjustment_code` fields sit far below production safety thresholds.",
    artifactExhibit: {
      title: "Segmented Evaluation Breakdown",
      kind: "architecture_table",
      filename: "reports/healthclaims-eval.md",
      content: `| Segment / Field | Volume Share | Field Accuracy |
|---|---|---|
| Standard office visit (total/date) | 86% | 99.1% |
| Pharmacy copay | 10% | 93.8% |
| dental_orthodontics / discount_adjustment_code | 4% | 61.0% |
| **Aggregate weighted accuracy** | **100%** | **96.4%** |`,
    },
    stem: "What is the right human-review decision based on this evaluation data?",
    options: {
      A: "Auto-approve 100% of all five claim types immediately because 96.4% aggregate accuracy comfortably clears the 95% target.",
      B: "Evaluate and gate automation strictly on segmented accuracy by document type and field—keeping `dental_orthodontics` and `discount_adjustment_code` in human review while automating only high-accuracy segments.",
      C: "Replace segmented metrics with Claude's self-reported 1–10 confidence score and bypass human review whenever scores exceed 7.",
      D: "Keep 100% manual review on all 2,000 standard office visits forever because one low-volume specialty field scored 61%.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },

  // =========================================================================
  // typeA-half2 (10 items: 2 D1, 2 D2, 2 D3, 2 D4, 2 D5)
  // =========================================================================
  {
    itemId: "item-mock-s6-h2-01",
    pool: "mock",
    scenarioId: "S6",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "GrantLedger receives submission packets containing three independent artifacts: (1) a line-item budget table, (2) a signed compliance attestation, and (3) a quarterly milestone schedule. Extracting all three in one monolithic prompt regularly misses revoked attestation checkboxes buried inside artifact 2.",
    stem: "Which workflow orchestration structure improves extraction recall and turnaround time on these multi-artifact packets?",
    options: {
      A: "Keep one giant prompt containing all three documents concatenated back-to-back and tell Claude to 'read every section carefully'.",
      B: "Run artifact 1, 2, and 3 strictly one after another inside one growing conversation history so earlier budget numbers crowd out compliance checks.",
      C: "Skip extracting compliance attestations automatically and route only budget tables through Claude.",
      D: "Decompose the multi-concern packet into three focused parallel specialist extractions (budget, compliance, milestones) and merge their structured outputs inside a unified synthesis step.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s6-h2-02",
    pool: "mock",
    scenarioId: "S6",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "EscrowOps escalates closing statements with conflicting wire-routing instructions to human escrow officers who have NO access to the extraction agent's conversation transcript. Currently the escalation ticket contains only `'Conflicting numbers found — please review'`.",
    stem: "What must the extraction agent pass at escalation so human escrow officers can resolve the conflict quickly without repeating work?",
    options: {
      A: "A structured handoff payload containing document/page identifiers, exact conflicting wire figures with source excerpts, checks already attempted, and the specific escalation reason.",
      B: "A raw unparsed dump of the entire 60-turn conversation transcript pasted inside the ticket subject line.",
      C: "A sentiment summary describing how urgent the escrow closing deadline sounds.",
      D: "An automatic retry instructing the agent to pick whichever bank account appears later in the PDF so fewer tickets reach humans.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s6-h2-03",
    pool: "mock",
    scenarioId: "S6",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "PermitParse misclassifies 27% of municipal zoning amendments by calling `record_variance_grant` instead of `record_parcel_easement`. Both tools accept a parcel ID string and carry sparse four-word descriptions.",
    artifactExhibit: {
      title: "Sparse Municipal Extraction Tools",
      kind: "json",
      filename: "tools/permitparse.json",
      content: `[
  { "name": "record_variance_grant",  "description": "Records variance grant data.",  "input": { "parcelId": "string" } },
  { "name": "record_parcel_easement", "description": "Records parcel easement data.", "input": { "parcelId": "string" } }
]`,
    },
    stem: "What is the most effective first step to fix the 27% tool-selection error rate?",
    options: {
      A: "Build a custom NLP routing microservice ahead of Claude that inspects PDF filenames and enables only one tool.",
      B: "Merge both tools into a single generic `record_zoning_doc` tool that writes an untyped JSON blob to Postgres.",
      C: "Expand both tool descriptions with exact input formats, concrete excerpt examples, edge cases, and explicit boundaries defining when to call `record_variance_grant` versus `record_parcel_easement`.",
      D: "Attach 14 additional unrelated municipal permit tools so the model has richer context across city departments.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s6-h2-04",
    pool: "mock",
    scenarioId: "S6",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "TreasurySync persists extracted vendor bank metadata via an unconstrained `run_sql_update(query)` MCP tool. Twice last month, the model generated syntactically valid SQL targeting the wrong table and wiped active payout flags across unrelated vendors.",
    stem: "Which tool-scoping redesign prevents cross-table SQL accidents while preserving smooth automated persistence?",
    options: {
      A: "Keep `run_sql_update(query)` exposed and add bold prompt guidance asking Claude to double-check `WHERE` clauses before executing SQL.",
      B: "Replace the unconstrained `run_sql_update` tool with narrow, domain-scoped persistence tools (e.g., `upsert_vendor_bank_draft(vendorId, routingLast4, status)`) validated by typed parameter schemas and least-privilege constraints.",
      C: "Grant the agent an additional `run_sql_delete` tool so it can clean up accidental table updates itself in the following turn.",
      D: "Keep the generic SQL tool and ask Claude to self-report a 1–10 safety score before calling it.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s6-h2-05",
    pool: "mock",
    scenarioId: "S6",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "ParseCorp's lead engineer documented canonical extraction field-naming conventions (`snake_case`, ISO-8601 UTC dates, explicit `*_unclear` flags) in `~/.claude/CLAUDE.md`. Nine teammates cloning the repository and CI review jobs never follow those conventions.",
    stem: "Why are teammates and CI missing the naming conventions, and where should they move?",
    options: {
      A: "Teammates must enable a hidden global flag so Claude Code syncs `~/.claude/CLAUDE.md` through Git remotes automatically.",
      B: "Paste the naming rules into every developer's personal `~/.claude.json` MCP server map.",
      C: "Store them in a private Slack pin so engineers remember to copy them into every new Claude Code prompt manually.",
      D: "`~/.claude/CLAUDE.md` is strictly personal and outside VCS; move shared team conventions into project-root `./CLAUDE.md` (or `.claude/rules/`), commit them to Git, and verify active sources via `/memory`.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s6-h2-06",
    pool: "mock",
    scenarioId: "S6",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "FormCraft's repository keeps a 450-line quarterly vendor-rebate reconciliation checklist directly inside root `CLAUDE.md`, even though engineers run that workflow only twice a month. Every unrelated daily schema tweak now pays the token overhead of the entire reconciliation playbook.",
    stem: "How should FormCraft separate always-on repository standards from the rarely invoked rebate reconciliation workflow?",
    options: {
      A: "Move the 450-line reconciliation playbook into an on-demand project skill (`.claude/skills/reconcile-rebates/SKILL.md`) committed to VCS, keeping root `CLAUDE.md` concise for always-loaded standards.",
      B: "Move the reconciliation playbook into a personal `~/.claude/commands/` folder so nobody in the repository receives it in VCS.",
      C: "Split the playbook across three files referenced with `@import` inside root `CLAUDE.md` expecting lazy token loading.",
      D: "Duplicate the entire 450-line checklist into every pipeline's subdirectory `CLAUDE.md`.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s6-h2-07",
    pool: "mock",
    scenarioId: "S6",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "FilingBatch runs nightly extraction across 4,000 regulatory PDFs using the Message Batches API with a 30-hour delivery SLA. Results arrive out of request order, and 63 oversized filings fail with context-length errors while 3,937 succeed cleanly.",
    artifactExhibit: {
      title: "Nightly Batch Run Summary",
      kind: "json",
      filename: "logs/filingbatch-0419.json",
      content: `{
  "submitted": 4000,
  "succeeded": 3937,
  "errored_context_limit": 63,
  "delivery_order": "unordered jsonl",
  "next_run_sla_hours": 30
}`,
    },
    stem: "Which batch strategy correlates unordered responses reliably, recovers the 63 failed PDFs efficiently, and protects the 30-hour SLA?",
    options: {
      A: "Resubmit all 4,000 PDFs in a brand-new batch every time even 1% fail, matching outputs strictly by JSONL line position.",
      B: "Switch all 4,000 filings permanently to synchronous single calls and remove batch processing because line order is not preserved.",
      C: "Validate prompts on a small synchronous sample before bulk runs, correlate unordered JSONL outputs via `custom_id`, submit on a cadence leaving retry buffer inside the 30-hour SLA (e.g., every 4–6 hours against the 24-hour window), and selectively retry only the 63 failed `custom_id`s after chunking them.",
      D: "Drop the 63 oversized filings silently from the nightly regulatory archive so the batch reports 100% completion.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s6-h2-08",
    pool: "mock",
    scenarioId: "S6",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "ContractSense extracts payment terms and indemnity types from wildly varied vendor formats (inline footnotes, two-column tables, narrative addenda). With prose rules alone and a rigid 5-value enum, 24% of non-standard layouts yield empty fields or force novel clauses into the wrong enum value.",
    artifactExhibit: {
      title: "Extraction Failure Samples Across Formats",
      kind: "architecture_table",
      filename: "reports/contractsense-formats.md",
      content: `| Source Format | Observed Extraction Defect |
|---|---|
| Two-column PDF table | payment_terms returned empty despite "thirty (30) calendar days" |
| Inline footnote citation | citation_ref missed (prose only demonstrated endnotes) |
| Novel data-escrow indemnity | Forced into "ip_infringement" (closed 5-value enum) |`,
    },
    stem: "Which combined prompt and schema update fixes missed multi-layout extractions and misclassified novel clauses?",
    options: {
      A: "Remove all schema enums and ask Claude to explain every contract clause in free-form paragraphs.",
      B: "Retrain a separate custom layout-parsing neural network from scratch before revising examples or schemas.",
      C: "Keep the rigid 5-value enum and repeat the same prose format instructions in uppercase.",
      D: 'Add 2–4 targeted few-shot examples spanning varied layouts (tables, inline footnotes, informal phrasing), include format normalization rules (`Net 30` / `thirty (30) calendar days` → `30`), and widen the enum with `"unclear"` plus `"other"` + detail string fields.',
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s6-h2-09",
    pool: "mock",
    scenarioId: "S6",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "PayExtract calibrated its invoice extraction thresholds on a labeled set six months ago and auto-posts every invoice scoring >= 0.92 confidence with zero ongoing review. After a major vendor redesigned its invoice table layout, high-confidence auto-posted accuracy silently slipped from 98% down to 84% over six weeks.",
    stem: "Which ongoing monitoring workflow detects silent drift inside high-confidence automated extraction streams?",
    options: {
      A: "Inspect only invoices that already scored below 0.92 confidence and ignore auto-approved items completely.",
      B: "Pair labeled-set threshold calibration with ongoing stratified random audit sampling of high-confidence auto-approved outputs across vendor/document segments so drift surfaces early.",
      C: "Lower the auto-approval threshold from 0.92 to 0.80 so fewer invoices sit in human review queues.",
      D: "Trust vendor invoice counts as proof that field extraction stayed accurate as long as JSON syntax validation passes.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s6-h2-10",
    pool: "mock",
    scenarioId: "S6",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "SecDigest synthesizes extracted financial disclosures from two credible filings: an audited FY2025 10-K reporting ARR of `$412M` and a Q2 2026 investor update guiding ARR to `$448M`. The current synthesizer drops dates and URLs and prints a single flat paragraph claiming `'ARR is $448M'`.",
    artifactExhibit: {
      title: "Lost Provenance & Temporal Conflict",
      kind: "architecture_table",
      filename: "samples/secdigest-conflict.md",
      content: `| Source Document | Period / Date | Extracted ARR | Basis |
|---|---|---|---|
| FY2025 Audited 10-K (p. 48) | 2025-12-31 | $412M | Audited historical |
| Q2 2026 Investor Release (p. 3) | 2026-06-30 | $448M | Forward guidance |`,
    },
    stem: "How should SecDigest preserve provenance and render conflicting financial figures accurately?",
    options: {
      A: "Preserve structured claim-source-date mappings (document name, page/URL, period date, basis) through synthesis, separate well-established figures from contested/divergent ones with both sources annotated, and render financial metrics as structured comparison tables rather than flat prose.",
      B: "Pick whichever dollar figure appears in the most recent filename automatically and drop the earlier filing citation to keep executive summaries concise.",
      C: "Average `$412M` and `$448M` into `$430M` and present the blended value without dates or source links.",
      D: "Strip publication dates from extracted records so the downstream synthesis prompt focuses solely on dollar amounts.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
