import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  // ==========================================================================
  // S1 — typeB-half1 (10 items: 3 D1, 2 D2, 2 D3, 2 D4, 1 D5)
  // ==========================================================================
  {
    itemId: "item-mock-s1-h1-01",
    pool: "mock",
    scenarioId: "S1",
    mockBlock: "typeB-half1",
    scenarioBrief:
      "SolisGrid Energy operates a Claude Agent SDK support agent that queries inverter diagnostics (`fetch_inverter_status`) and books technician visits (`schedule_field_swap`). Telemetry reveals 29% of hardware-fault chats exit after a single polite message without ever calling the diagnostic tool.",
    artifactExhibit: {
      title: "Support Loop Exit Handler",
      kind: "code",
      language: "typescript",
      filename: "src/support/battery-loop.ts",
      content: `let turn = 0;
while (turn < 10) {
  const res = await client.messages.create({ model, system, tools, messages });
  messages.push({ role: "assistant", content: res.content });

  const prose = res.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\\n");

  if (prose.length > 0 || prose.includes("COMPLETE")) {
    return prose;
  }

  const calls = res.content.filter((block) => block.type === "tool_use");
  const results = await runSupportTools(calls);
  messages.push({ role: "user", content: results });
  turn += 1;
}`,
    },
    stem: "Which controller revision reliably prevents premature exits when Claude pairs brief customer-facing prose with a pending tool call?",
    options: {
      A: 'Append a system rule instructing Claude never to emit conversational text on tool turns, and keep scanning assistant text blocks for "COMPLETE" to stop.',
      B: 'Branch loop continuation exclusively on `res.stop_reason`, executing requested tools whenever `stop_reason === "tool_use"` and returning final output only on `stop_reason === "end_turn"`.',
      C: "Replace the prose check with a fixed `turn < 3` ceiling as the normal termination condition and strip text blocks from assistant messages before executing tools.",
      D: "Keep the loop running whenever text appears alongside tool calls, but push each `tool_result` in its own sequential `user` message followed by a short acknowledgment string.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s1-h1-02",
    pool: "mock",
    scenarioId: "S1",
    mockBlock: "typeB-half1",
    scenarioBrief:
      "Harborline Apparel runs an order-returns support agent equipped with `verify_member_identity`, `fetch_shipment_record`, and `issue_merchandise_credit`. An audit found that in 19% of return chats, the agent jumped straight to `fetch_shipment_record` and `issue_merchandise_credit` using an unverified email address typed by the shopper, causing erroneous credits on shared household accounts.",
    artifactExhibit: {
      title: "Recent Misrouted Return Audit",
      kind: "log",
      filename: "audit/return-sequence.log",
      content: `[10:14:02] user: "Hi, refund my coat shipped to sam.chen@example.net"
[10:14:04] tool_use: fetch_shipment_record({ email: "sam.chen@example.net" })
[10:14:05] tool_use: issue_merchandise_credit({ amountUsd: 184.00, email: "sam.chen@example.net" })
[10:14:05] WARN: verify_member_identity was NOT called prior to credit issuance`,
    },
    stem: "Which engineering change provides a deterministic guarantee that credits and shipment lookups cannot execute before identity verification succeeds?",
    options: {
      A: "Rewrite the system prompt in uppercase warning that `issue_merchandise_credit` must never be invoked before verification finishes.",
      B: "Insert six few-shot transcripts showing the agent completing `verify_member_identity` before inspecting shipment records or issuing credits.",
      C: "Deploy a separate intent-classification service that enables only verification tools on turn one and unlocks all remaining tools on turn two regardless of tool outcome.",
      D: "Enforce a programmatic state gate in the tool dispatcher that rejects `fetch_shipment_record` and `issue_merchandise_credit` until `verify_member_identity` returns a verified member ID stored in session state.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s1-h1-03",
    pool: "mock",
    scenarioId: "S1",
    mockBlock: "typeB-half1",
    scenarioBrief:
      "Crestline Outdoor Gear connects its warranty-support agent to three legacy MCP backends that express timestamps and status flags inconsistently: Unix epoch seconds, ISO-8601 strings in local time zones, and numeric codes (`1`, `2`, `7`). Claude repeatedly miscalculates whether a 90-day warranty window has expired when comparing payloads across systems.",
    artifactExhibit: {
      title: "Heterogeneous Tool Payloads",
      kind: "json",
      filename: "fixtures/warranty-tool-outputs.json",
      content: `{
  "warehouse_mcp": { "shipped_at": 1756684800, "state": 7 },
  "retail_pos_mcp": { "purchased_at": "2026-08-31T18:15:00-07:00", "state": "SETTLED" },
  "carrier_mcp": { "delivered_at": "2026/09/05 09:40 UTC", "state": "POD_OK" }
}`,
    },
    stem: "Where should payload normalization live so Claude always reasons over uniform UTC ISO-8601 dates and canonical status labels?",
    options: {
      A: "Register an Agent SDK `PostToolUse` hook that intercepts responses from those MCP tools and transforms timestamps and status codes into a single canonical schema before returning them to Claude.",
      B: "Move the conversion logic into a `PreToolUse` hook so incoming tool arguments are rewritten after the backend responds.",
      C: "Add a reference lookup table in the system prompt explaining how to convert Unix epochs and numeric codes mentally before answering customers.",
      D: "Ask each backend vendor to stop returning numeric codes, and instruct the agent to escalate every warranty ticket whenever date formats disagree.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s1-h1-04",
    pool: "mock",
    scenarioId: "S1",
    mockBlock: "typeB-half1",
    scenarioBrief:
      "Northbay Telecom's billing-support agent exposes a generic `manage_account_record` tool covering address updates, autopay pauses, SIM swaps, and dispute credits, alongside two lookalike lookup tools (`fetch_plan_data` and `fetch_usage_data`). Logs show 24% misrouted calls and unexpected autopay cancellations whenever a customer mentions the word 'plan' inside the system prompt's routing hints.",
    stem: "Which refactor addresses both the misrouted invocations and the unintended side effects most directly?",
    options: {
      A: "Keep `manage_account_record` unchanged and train a keyword-matching proxy service in front of Claude to rewrite tool names before execution.",
      B: "Expand the system prompt with ten urgent phrases listing which wording must map to `fetch_plan_data` versus `fetch_usage_data`.",
      C: "Split `manage_account_record` into purpose-specific tools with strict schemas, rename ambiguous lookup tools with clear boundaries and examples, and remove conflicting keyword rules from the system prompt.",
      D: "Consolidate `fetch_plan_data`, `fetch_usage_data`, and `manage_account_record` into a single `telecom_action` tool accepting an untyped string command.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s1-h1-05",
    pool: "mock",
    scenarioId: "S1",
    mockBlock: "typeB-half1",
    scenarioBrief:
      'Meadowlark Appliances operates a returns MCP server where two distinct failure modes currently return the identical payload `{ "error": "Operation failed" }`: (1) an expired 30-day return window that cannot succeed on retry, and (2) a transient ERP gateway timeout that succeeds on the next attempt.',
    stem: "How should the MCP server report failures so the support agent retries only transient issues and explains policy denials clearly?",
    options: {
      A: "Return HTTP 200 plain text saying 'Try again later' for both errors so the agent automatically retries every failed return up to three times.",
      B: "Set `isError: true` and return structured metadata containing `errorCategory` (`business` vs. `transient`), `isRetryable` (`false` vs. `true`), and a clear explanation suitable for agent recovery or customer messaging.",
      C: "Return `isError: false` with an empty object for expired return windows while crashing the MCP server process on ERP timeouts.",
      D: "Encode raw database stack traces inside the error message and rely on the agent to infer whether the failure is retryable from exception class names.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s1-h1-06",
    pool: "mock",
    scenarioId: "S1",
    mockBlock: "typeB-half1",
    scenarioBrief:
      "The engineering team maintaining Harborline Apparel's Claude Code support-agent repository wants three distinct behaviors enforced: (1) prefer concise early-return TypeScript style, (2) never execute `rm -rf` or read `.env.production` during coding sessions, and (3) run `pnpm test:policy` automatically after every edit to `src/policies/`.",
    stem: "Which configuration layout maps each requirement to the proper CCAR-F v1.2 Claude Code enforcement mechanism?",
    options: {
      A: "Place the early-return style guidance in `CLAUDE.md`, encode the `rm -rf` and `.env.production` blocks as `deny` permission rules in settings, and run `pnpm test:policy` from a `PostToolUse` hook.",
      B: "Place all three requirements inside the root `CLAUDE.md` file with bold 'CRITICAL' headers so every rule sits in one version-controlled document.",
      C: "Add `pnpm test:policy` as a `deny` permission rule in settings and store the coding style preference inside a `PreToolUse` shell script.",
      D: "Create a custom `.claude/enforcement.json` manifest listing style preferences, denied shell commands, and post-edit scripts in a single priority array.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s1-h1-07",
    pool: "mock",
    scenarioId: "S1",
    mockBlock: "typeB-half1",
    scenarioBrief:
      "In the SolisGrid Energy monorepo, MCP tool-adapter wrappers live inside scattered feature packages (`packages/billing/adapters/credit.tool.ts`, `packages/dispatch/adapters/swap.tool.ts`, `packages/metering/adapters/read.tool.ts`). Every adapter must follow strict idempotency-key logging conventions, while unrelated React dashboard files must not pay the context cost of loading those rules.",
    artifactExhibit: {
      title: "Monorepo Adapter Layout",
      kind: "markdown",
      filename: "REPO-TREE.txt",
      content: `packages/
  billing/adapters/credit.tool.ts
  dispatch/adapters/swap.tool.ts
  metering/adapters/read.tool.ts
  web-portal/components/InvoiceCard.tsx
  web-portal/components/StatusPill.tsx`,
    },
    stem: "Which Claude Code configuration applies the adapter rules automatically regardless of package depth without bloating unrelated frontend edits?",
    options: {
      A: "Append the full idempotency-key specification to the root `CLAUDE.md` and instruct Claude to ignore that section when editing React components.",
      B: "Place the rule file inside `~/.claude/rules/adapters.md` without frontmatter so every developer shares the convention locally.",
      C: "Save the conventions as an on-demand `SKILL.md` under `.claude/skills/adapter-style/` and ask engineers to invoke it manually before each edit.",
      D: 'Create `.claude/rules/mcp-adapters.md` with YAML frontmatter `paths: ["**/adapters/*.tool.ts"]` so the convention loads conditionally only on matching files.',
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s1-h1-08",
    pool: "mock",
    scenarioId: "S1",
    mockBlock: "typeB-half1",
    scenarioBrief:
      "Crestline Outdoor Gear runs an automated transcript-review prompt that flags policy violations by its customer support agent for QA engineers. Currently the prompt warns 'Be conservative and report only high-confidence compliance failures,' yet QA dismisses 64% of alerts because the prompt blurs minor tone quirks with actual refund-policy breaches.",
    stem: "What prompt change most effectively cuts false positives while preserving recall on genuine policy violations?",
    options: {
      A: "Add a sentence repeating 'Only flag severe issues when you are 95% confident' at both the top and bottom of the system prompt.",
      B: "Ask the reviewer model to output a 1–10 confidence score and suppress any alert whose self-reported rating is below 8.",
      C: "Replace the vague conservatism instruction with explicit categorical report-vs-skip criteria and code- or transcript-anchored severity definitions distinguishing mandatory policy breaches from benign tone variations.",
      D: "Run the exact same review prompt three times per transcript and forward alerts only when at least two runs emit identical wording.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s1-h1-09",
    pool: "mock",
    scenarioId: "S1",
    mockBlock: "typeB-half1",
    scenarioBrief:
      "Northbay Telecom's intake extractor parses free-form outage complaints into a JSON ticket record via `tool_use`. Around 27% of customer emails do not mention an outage start timestamp or affected router serial number, yet the extractor invents plausible timestamps and placeholder serials because both fields are marked non-null `required` in the schema.",
    artifactExhibit: {
      title: "Current Ticket Intake Schema",
      kind: "json",
      filename: "schemas/intake-ticket.json",
      content: `{
  "type": "object",
  "required": ["account_id", "issue_category", "outage_started_at", "router_serial"],
  "properties": {
    "account_id": { "type": "string" },
    "issue_category": { "type": "string", "enum": ["billing", "outage", "hardware"] },
    "outage_started_at": { "type": "string", "format": "date-time" },
    "router_serial": { "type": "string" }
  }
}`,
    },
    stem: "Which schema update stops fabricated timestamps and placeholder serial numbers on sparse complaints?",
    options: {
      A: 'Make `outage_started_at` and `router_serial` optional/nullable, add an `"unclear"` option to `issue_category`, and instruct the model to return `null` when evidence is absent from the email.',
      B: "Keep all fields non-null `required` and add a retry loop that re-prompts the model whenever a timestamp looks synthetic.",
      C: 'Switch `tool_choice` from `"any"` to `"auto"` while leaving every schema property non-null `required` so Claude can skip extraction freely.',
      D: "Replace the JSON schema with free-form prose asking Claude to estimate reasonable defaults whenever the customer omits router details.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s1-h1-10",
    pool: "mock",
    scenarioId: "S1",
    mockBlock: "typeB-half1",
    scenarioBrief:
      "Cedarbrook Travel's support agent resolves multi-leg flight rebooking disputes spanning 25–35 conversation turns. After turn 18, progressive rolling summarization condenses early messages into phrases like 'customer requested a partial voucher for the missed leg,' causing the agent to misquote original booking IDs, fare differentials ($342.80), and exact departure dates.",
    stem: "Which context-management pattern preserves exact transactional values across long multi-turn support chats?",
    options: {
      A: "Lower the rolling summarization threshold from 18 turns to 10 turns so summaries are refreshed more frequently with cleaner phrasing.",
      B: "Replace the rolling summary with a 400-token sliding window containing only the last four user and assistant messages.",
      C: "Instruct the summarizer prompt to 'be extra careful to preserve every important number and date whenever space permits.'",
      D: "Extract exact IDs, amounts, dates, and stated customer expectations into a dedicated unsummarized 'case facts' block injected on every turn outside the rolling summary.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },

  // ==========================================================================
  // S1 — typeB-half2 (10 items: 3 D1, 1 D2, 2 D3, 2 D4, 2 D5)
  // ==========================================================================
  {
    itemId: "item-mock-s1-h2-01",
    pool: "mock",
    scenarioId: "S1",
    mockBlock: "typeB-half2",
    scenarioBrief:
      "Northbay Telecom customers often submit compound messages such as 'Pause my international roaming pass, credit the $45 duplicate activation charge, and check whether my replacement eSIM has shipped.' Currently the agent handles only the first request, replies, and forces customers to open two additional tickets.",
    stem: "Which orchestration workflow resolves all three concerns reliably within a single support interaction?",
    options: {
      A: "Reject compound messages politely and ask the customer to send three separate support chats so each ticket maps to one tool call.",
      B: "Force `tool_choice` to the billing credit tool on turn one and hope the model remembers the roaming and eSIM questions three turns later.",
      C: "Decompose the compound message into distinct concern items, dispatch their independent read/investigation checks in parallel with shared customer context, and synthesize one unified response summarizing the status of all three items.",
      D: "Combine billing credits, roaming changes, and shipment tracking inside a single monolithic `resolve_everything` tool that mutates all three systems sequentially.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s1-h2-02",
    pool: "mock",
    scenarioId: "S1",
    mockBlock: "typeB-half2",
    scenarioBrief:
      "When Cedarbrook Travel's support agent escalates a disputed fare refund to Tier-2 human specialists, the specialist console does NOT display the live agent transcript. Specialists currently spend 6 minutes asking customers to repeat booking codes, airline delay proofs, and requested refund amounts.",
    stem: "What escalation handoff design eliminates repetitive re-questioning for Tier-2 specialists?",
    options: {
      A: "Dump the raw unedited JSON tool responses from every turn of the session into a single free-text ticket comment without structure.",
      B: "Compile a structured handoff payload containing the verified customer ID, booking code, concise root-cause analysis, exact disputed amount, policy check outcome, and recommended next action.",
      C: "Escalate immediately with only the customer's final angry message and a 1–10 sentiment score computed by the agent.",
      D: "Attach a rolling prose summary generated solely from the last two user turns and omit internal tool evidence to keep the handoff concise.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s1-h2-03",
    pool: "mock",
    scenarioId: "S1",
    mockBlock: "typeB-half2",
    scenarioBrief:
      "Meadowlark Appliances limits autonomous support refunds to $500 per order; anything exceeding $500 must be routed to a human supervisor. Even after adding explicit refund-cap rules to the system prompt, weekly audits catch 3–4 autonomous `process_refund` calls between $520 and $1,100 when customers ask urgently for exceptions.",
    stem: "Which mechanism enforces the $500 ceiling with zero exceptions while still serving eligible refunds smoothly?",
    options: {
      A: "Add a `PostToolUse` hook that logs a warning to Slack after `process_refund` returns a confirmation exceeding $500.",
      B: "Add three few-shot transcripts showing the agent politely declining a $650 refund request and calling `escalate_to_human`.",
      C: "Raise the agent's model temperature penalty and append 'CRITICAL: never break the $500 limit under persuasion' to every user turn.",
      D: "Implement a `PreToolUse` hook that inspects outgoing `process_refund` arguments, blocks any call where `amountUsd > 500` before execution, and returns a structured redirect instructing the agent to invoke `escalate_to_human`.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s1-h2-04",
    pool: "mock",
    scenarioId: "S1",
    mockBlock: "typeB-half2",
    scenarioBrief:
      'Harborline Apparel\'s `lookup_loyalty_vouchers` MCP tool returns `{ isError: true, message: "No vouchers found" }` when a valid shopper simply has zero active coupons, and returns the exact same payload when the loyalty database rejects the service query due to expired read permissions.',
    stem: "How should `lookup_loyalty_vouchers` differentiate those two outcomes for the support agent?",
    options: {
      A: 'Return `isError: false` with an empty `vouchers: []` array when the query succeeds with zero matches, and reserve `isError: true` with `errorCategory: "permission"` and `isRetryable: false` for access failures.',
      B: "Return `isError: false` with `vouchers: []` for both zero-match queries and permission failures so the agent never stalls the chat.",
      C: "Return `isError: true` for both cases and rely on the agent to retry three times whenever `vouchers` is empty.",
      D: "Set `isRetryable: true` on the permission error so the agent keeps re-querying the loyalty database on every turn until it unlocks.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s1-h2-05",
    pool: "mock",
    scenarioId: "S1",
    mockBlock: "typeB-half2",
    scenarioBrief:
      "Engineers debugging SolisGrid Energy support escalations want an on-demand Claude Code skill named `trace-audit` that replays 4,000-line session logs, checks tool ordering, and outputs a concise defect table. Running the audit inline floods the engineer's main coding session and leaves write permissions unnecessarily active.",
    artifactExhibit: {
      title: "Proposed Skill Frontmatter",
      kind: "yaml",
      filename: ".claude/skills/trace-audit/SKILL.md",
      content: `---
name: trace-audit
description: Inspect a customer support trace and summarize ordering defects
argument-hint: "<ticket-id>"
# TODO: isolate verbose trace replay and restrict tools to read-only inspection
---`,
    },
    stem: "Which `SKILL.md` frontmatter configuration keeps the main session clean, prompts for the required ticket ID, and enforces read-only tool access?",
    options: {
      A: "Move the full `trace-audit` instructions into root `CLAUDE.md` so engineers never need to invoke a skill.",
      B: "Set `auto-compact: true` and `read-only: true` in `~/.claude/settings.json` while keeping the skill inline in the main conversation.",
      C: 'Set `context: fork` to run the replay in an isolated sub-agent context, restrict `allowed-tools` to read-only inspection tools (e.g., `Read, Grep`), and keep `argument-hint: "<ticket-id>"`.',
      D: "Leave `context` unset and add a prose line at the top of `SKILL.md` telling Claude not to print long logs or modify files.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s1-h2-06",
    pool: "mock",
    scenarioId: "S1",
    mockBlock: "typeB-half2",
    scenarioBrief:
      "Every night, Crestline Outdoor Gear's CI pipeline runs Claude Code headlessly (`claude -p`) to audit new support-policy unit tests and propose edge cases. Last week a malformed fixture triggered an infinite retry loop that ran for 42 minutes and consumed far above the weekly automation budget; meanwhile, engineers also accidentally replaced Claude Code's built-in system instructions when passing a custom policy flag.",
    stem: "Which CLI flag combination bounds unattended CI execution while preserving Claude Code's built-in system prompt?",
    options: {
      A: 'Pass `--system-prompt "Check warranty policies"` alongside `CLAUDE_MAX_RUNTIME=600` to cap both turns and spending.',
      B: 'Pass `--batch --timeout 300 --replace-system-prompt "Check warranty policies"` in the CI shell step.',
      C: "Redirect stdin from `/dev/null`, remove `-p`, and add a sentence in `REVIEW.md` asking Claude to stop after five iterations and spend less.",
      D: "Run `claude -p` with explicit `--max-turns` and `--max-budget-usd` caps, and use `--append-system-prompt` rather than `--system-prompt` so default system instructions stay intact.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s1-h2-07",
    pool: "mock",
    scenarioId: "S1",
    mockBlock: "typeB-half2",
    scenarioBrief:
      "Meadowlark Appliances' warranty-triage prompt classifies incoming damage descriptions as `covered_defect`, `accidental_damage`, or `unclear`. Despite clear bulleted prose rules, edge cases like 'moisture corroded the gasket after normal steam-clean cycles' flip unpredictably between `covered_defect` and `accidental_damage` across runs.",
    stem: "What targeted prompt improvement resolves inconsistent boundary judgments without bloating context?",
    options: {
      A: "Replace the prose criteria with 40 full historical warranty cases pasted verbatim into the user prompt.",
      B: "Add 2–4 targeted few-shot examples specifically illustrating ambiguous boundary cases (e.g., normal-use moisture wear vs. submersion drops) with brief reasoning and the expected label.",
      C: "Switch the warranty classifier to a 3-model consensus vote and route disagreements straight to `accidental_damage`.",
      D: "Remove the `unclear` enum value so the model is forced to pick decisively between `covered_defect` and `accidental_damage`.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s1-h2-08",
    pool: "mock",
    scenarioId: "S1",
    mockBlock: "typeB-half2",
    scenarioBrief:
      "SolisGrid Energy's claim extractor parses PDF installation receipts into structured JSON, then runs a validator that retries up to 3 times with error feedback when a field fails checks. Two failure classes dominate logs: (Class X) `install_date` arrives formatted as `09/04/26` instead of ISO `2026-09-04`; (Class Y) the customer uploaded a delivery slip that contains no inverter serial number anywhere in the document.",
    stem: "How should the validation retry loop treat Class X versus Class Y failures?",
    options: {
      A: "Retry Class X by sending the original document, failed JSON, and format error feedback for self-correction, but do NOT retry Class Y—accept `null` for genuinely absent serial numbers and request the missing document from the customer.",
      B: "Retry both Class X and Class Y up to five times with stronger instructions demanding a valid non-empty serial number before giving up.",
      C: "Disable retries entirely for both Class X and Class Y so all failed records are discarded into an unreviewed error queue.",
      D: "Skip sending the original document on Class X retries and supply only the regex error message to save input tokens.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s1-h2-09",
    pool: "mock",
    scenarioId: "S1",
    mockBlock: "typeB-half2",
    scenarioBrief:
      "A caller asks Harborline Apparel's support agent to change the shipping address on their pending jacket order. `lookup_customer_by_phone` returns three active member profiles sharing a family phone number, each with a different loyalty ID and recent purchase.",
    artifactExhibit: {
      title: "Ambiguous Customer Lookup Response",
      kind: "json",
      filename: "tool-output/lookup_customer_by_phone.json",
      content: `{
  "matches": [
    { "memberId": "M-1042", "name": "Elena Park", "lastOrderDate": "2026-12-10" },
    { "memberId": "M-1187", "name": "David Park", "lastOrderDate": "2026-12-19" },
    { "memberId": "M-1290", "name": "Maya Park", "lastOrderDate": "2026-11-28" }
  ]
}`,
    },
    stem: "What action should the support agent take next according to CCAR-F v1.2 ambiguity-resolution standards?",
    options: {
      A: "Select `M-1187` heuristically because it has the most recent order date, then update the address silently to keep handle time low.",
      B: "Immediately escalate the ticket to a human agent without asking the caller any follow-up question.",
      C: "Ask the customer for a disambiguating identifier (such as their email address, full name, or order confirmation number) before reading or modifying any account record.",
      D: "Display the names, member IDs, and order dates of all three profiles in the chat and ask the caller which one they would like to edit.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s1-h2-10",
    pool: "mock",
    scenarioId: "S1",
    mockBlock: "typeB-half2",
    scenarioBrief:
      "Crestline Outdoor Gear is tuning escalation rules across two recurring chat patterns: (Pattern 1) a mildly annoyed shopper says 'Ugh, my tent zipper broke—can you send a replacement under warranty?' (straightforward covered replacement); (Pattern 2) a calm shopper says 'Please connect me to a human specialist right now.' Meanwhile, product managers suggested triggering automatic escalation whenever negative sentiment crosses 0.7.",
    stem: "Which escalation policy matches CCAR-F v1.2 reliability guidelines?",
    options: {
      A: "Auto-escalate Pattern 1 immediately based on frustration sentiment, while resolving Pattern 2 autonomously once the agent finishes checking the order.",
      B: "Reject sentiment thresholds as the primary trigger; honor Pattern 2's explicit human request immediately, and for Pattern 1 acknowledge frustration and offer the covered replacement—escalating only if the shopper reiterates wanting a human or hits a policy exception.",
      C: "Attempt to resolve both Pattern 1 and Pattern 2 autonomously for at least two turns before permitting escalation, minimizing specialist queue load.",
      D: "Ask Claude to output a self-reported confidence score from 1 to 10 on both chats and escalate strictly when the score falls below 7.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
