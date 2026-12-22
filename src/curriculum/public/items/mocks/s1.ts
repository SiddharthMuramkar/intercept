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
      A: 'Add a prompt rule telling Claude to skip prose on tool turns, scan assistant text for "COMPLETE", and stop once that sentinel appears.',
      B: 'Branch the loop on `res.stop_reason`: execute tools when `stop_reason === "tool_use"` and return final text on `stop_reason === "end_turn"`.',
      C: "Replace the prose check with a fixed `turn < 3` ceiling as the normal stopping condition, stripping assistant text blocks before calling tools.",
      D: "Continue when text accompanies tool calls, pushing each `tool_result` in its own sequential `user` message followed by a brief acknowledgment string.",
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
      A: "Rewrite the system prompt in uppercase warning against calling `issue_merchandise_credit` before verification finishes in chat.",
      B: "Add six few-shot transcripts showing `verify_member_identity` completing before shipment lookups or credits are issued.",
      C: "Deploy a separate intent-classification router that enables verification on turn one and unlocks all remaining tools on turn two regardless of whether verification succeeded.",
      D: "Gate `fetch_shipment_record` and `issue_merchandise_credit` in the tool dispatcher until `verify_member_identity` returns a verified member ID stored in session state.",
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
      A: "Register an Agent SDK `PostToolUse` hook that normalizes MCP responses into canonical UTC ISO-8601 dates and status labels before returning them to Claude.",
      B: "Register a `PreToolUse` hook on MCP wrappers to rewrite timestamp and status fields after the backend responds.",
      C: "Embed a timezone lookup table in the prompt listing Unix-epoch math and numeric codes (`1`, `2`, `7`) so Claude converts payloads mentally.",
      D: "Ask backend owners to drop legacy numeric codes, and escalate claims whenever two tool payloads disagree on date formatting.",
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
      A: "Keep `manage_account_record` intact and run a keyword-matching proxy in front of the tool server that inspects each user prompt and rewrites tool names before billing dispatch.",
      B: "Expand the system prompt with ten prioritized routing phrases clarifying which wording maps to `fetch_plan_data` versus `fetch_usage_data`.",
      C: "Split `manage_account_record` into purpose-specific tools with strict schemas, give lookup tools distinct boundaries and examples, and drop conflicting prompt keyword rules.",
      D: "Consolidate `fetch_plan_data`, `fetch_usage_data`, and `manage_account_record` into one `telecom_action` tool taking an untyped string command plus a free-text payload string.",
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
      A: 'Return HTTP 200 plain text reading "Try again later" for both failure classes, configuring the agent loop to retry every failed return call up to three times.',
      B: "Set `isError: true` with structured fields—`errorCategory` (`business` vs. `transient`), `isRetryable` (`false` vs. `true`), and a clear explanation for recovery or customer messaging.",
      C: "Return `isError: false` with an empty object for expired return windows while crashing the MCP server process on ERP timeouts so the supervisor restarts it.",
      D: "Include raw database and HTTP client stack traces in the error text string, relying on the agent to inspect exception class names and decide whether each return failure warrants another retry.",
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
      A: "Put style guidance in `CLAUDE.md`, encode `rm -rf` and `.env.production` blocks as `deny` permission rules, and run `pnpm test:policy` in a `PostToolUse` hook.",
      B: 'Place all three rules in root `CLAUDE.md` under bold "CRITICAL" headers so preferences, denies, and tests share one file.',
      C: "Add `pnpm test:policy` as a `deny` permission rule in settings and store early-return TypeScript style guidance inside a `PreToolUse` shell script.",
      D: "Create a custom `.claude/enforcement.json` manifest listing style rules, denied shell commands, and post-edit scripts inside a single priority array.",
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
      A: "Append the idempotency-key logging spec to root `CLAUDE.md` and tell Claude to ignore that section when editing React dashboard files.",
      B: "Store the rule file in `~/.claude/rules/adapters.md` without path frontmatter so engineers share the baseline across local branches and packages.",
      C: "Save the rules as an on-demand `SKILL.md` under `.claude/skills/adapter-style/` and ask engineers to invoke it before editing any `adapters/` file.",
      D: 'Create `.claude/rules/mcp-adapters.md` with `paths: ["**/adapters/*.tool.ts"]` frontmatter so rules load automatically on matches.',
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
      A: 'Repeat "Flag violations only when at least 95% confident of a breach" at both the top and bottom of the system prompt alongside bold compliance reminders.',
      B: "Require a self-reported 1–10 confidence score on each candidate alert and silently drop every flagged transcript scoring below 8.",
      C: "Replace vague conservatism with explicit report-vs-skip criteria and transcript-anchored severity definitions separating policy breaches from benign tone quirks.",
      D: "Run the unchanged review prompt three independent times per transcript and forward alerts to QA when at least two runs emit matching wording for the same policy rule.",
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
      A: 'Make `outage_started_at` and `router_serial` optional/nullable, add `"unclear"` to `issue_category`, and instruct Claude to return `null` when evidence is absent.',
      B: "Keep all four fields non-null `required`, retrying Claude whenever a timestamp or serial matches a synthetic placeholder check.",
      C: 'Switch `tool_choice` from `"any"` to `"auto"` while keeping every schema field non-null `required` so Claude skips extraction when unclear.',
      D: "Replace the JSON Schema with free-form prose asking Claude to estimate reasonable default details when customers omit them.",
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
      A: "Lower the rolling summarization threshold from 18 turns to 10 turns so earlier messages refresh more frequently with cleaner phrasing.",
      B: "Replace the rolling summary with a 400-token sliding window containing the last four user and assistant messages to avoid compaction drift.",
      C: 'Ask the summarizer prompt to "be extra careful to preserve every important number, booking ID, and date whenever space permits."',
      D: "Extract exact IDs, amounts, dates, and stated expectations into a dedicated unsummarized 'case facts' block injected on every turn alongside the rolling summary.",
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
      A: "Decline compound messages and ask customers to open three separate support chats so each ticket maps cleanly to a single backend tool call.",
      B: "Force `tool_choice` to the billing credit tool on turn one and rely on chat history to remind Claude about roaming and eSIM checks later.",
      C: "Decompose the message into separate concerns, dispatch independent lookup checks in parallel with shared customer context, and synthesize one unified status response.",
      D: "Merge billing credits, roaming changes, and shipment tracking into a single monolithic `resolve_everything` tool that runs all three backend updates sequentially inside one RPC request.",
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
      A: "Dump every raw unedited JSON tool response collected across the session into a free-text internal ticket comment for Tier-2 specialists to search manually.",
      B: "Send a structured handoff containing verified customer ID, booking code, root cause, disputed amount, policy check outcome, and recommended next action.",
      C: "Forward the customer's latest frustrated message with an agent-computed 1–10 sentiment score and queue priority tag before triage begins.",
      D: "Attach a brief rolling prose summary generated from the final two user turns while omitting internal tool outputs and booking lookups to keep the ticket comment short.",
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
      A: "Register a `PostToolUse` hook that logs a warning alert to Slack after `process_refund` returns a confirmation payload exceeding $500 USD.",
      B: "Add three few-shot transcripts showing the agent declining a $650 refund request under customer pressure and invoking `escalate_to_human` with the order ID.",
      C: 'Lower model temperature and append "CRITICAL: uphold the $500 refund limit even under urgent persuasion" to each incoming user message turn.',
      D: "Use a `PreToolUse` hook on `process_refund` to block calls where `amountUsd > 500` before execution and redirect to `escalate_to_human`.",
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
      A: 'Return `isError: false` with `vouchers: []` for valid empty matches, and `isError: true` with `errorCategory: "permission"` and `isRetryable: false` on access failures.',
      B: "Return `isError: false` with `vouchers: []` and an informational note for both zero-match queries and expired permissions so customer chats proceed without stalling.",
      C: "Return `isError: true` with the same message for both empty queries and permission failures, instructing the agent to retry up to three times whenever `vouchers` is empty.",
      D: "Set `isError: true` and `isRetryable: true` on expired-permission responses so the agent keeps re-querying the loyalty database on later turns until credentials refresh.",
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
      A: "Move the full `trace-audit` replay procedure into root `CLAUDE.md` so trace steps stay loaded automatically without invoking a skill.",
      B: "Enable `auto-compact: true` and `read-only: true` in `~/.claude/settings.json` while keeping `trace-audit` running inline in the main session.",
      C: 'Set `context: fork`, restrict `allowed-tools` to read-only inspection (`Read, Grep`), and keep `argument-hint: "<ticket-id>"`.',
      D: "Leave `context` unset in frontmatter and add a prose note at the top of `SKILL.md` asking Claude not to dump verbose logs or edit files.",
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
      A: 'Pass `--system-prompt "Check warranty policies"` with `CLAUDE_MAX_RUNTIME=600` to cap runtime, turns, and weekly spend.',
      B: 'Invoke Claude Code with `--batch --timeout 300 --replace-system-prompt "Check warranty policies"` inside the nightly CI shell step to keep default behavior.',
      C: "Redirect stdin from `/dev/null`, drop `-p`, and add a note in `REVIEW.md` asking Claude to stop after five iterations.",
      D: "Use `claude -p` with `--max-turns` and `--max-budget-usd` caps, plus `--append-system-prompt` to preserve built-in system instructions.",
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
      A: "Replace the prose policy bullets with 40 full historical claim transcripts pasted verbatim so the classifier infers edge cases from volume.",
      B: "Add 2–4 targeted few-shot examples covering ambiguous boundary cases (e.g., steam-cycle wear vs. submersion drops) with brief reasoning and labels.",
      C: "Run a three-model consensus vote for every warranty ticket and route split classifications directly into `accidental_damage` for manual review.",
      D: "Drop the `unclear` enum value so the classifier commits decisively to either `covered_defect` or `accidental_damage` on every borderline claim report.",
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
      A: "Retry Class X with the source document, failed JSON, and format error feedback; do NOT retry Class Y—accept `null` for absent serials and request the missing document.",
      B: "Retry Class X and Class Y up to five times with stronger prompt wording requiring a valid non-empty inverter serial number before exiting.",
      C: "Disable validation retries for both failure classes so every record failing initial date or serial checks enters an unreviewed dead-letter queue.",
      D: "Omit the PDF receipt on Class X retries and pass only the failed JSON plus regex error text to reduce input tokens per claim.",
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
      A: "Select `M-1187` heuristically using the most recent `lastOrderDate` and apply the shipping address change silently to keep handle time low.",
      B: "Escalate immediately to a Tier-2 human specialist without asking the caller a follow-up question about which member placed the pending order.",
      C: "Ask for a disambiguating identifier (email address, full name, or order confirmation number) before reading or modifying any account.",
      D: "Display the names, member IDs, and latest order dates for all three household profiles and ask the caller which account they want modified.",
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
      A: "Auto-escalate Pattern 1 once negative sentiment exceeds 0.7, while handling Pattern 2 autonomously until order and policy checks finish.",
      B: "Escalate Pattern 2 immediately; acknowledge Pattern 1's frustration and resolve the covered replacement without sentiment auto-escalation.",
      C: "Require autonomous resolution attempts on both Pattern 1 and Pattern 2 for two turns before permitting escalation, keeping specialist queue volume predictable.",
      D: "Ask Claude for a self-reported 1–10 confidence score on both chats and escalate strictly whenever that numeric rating falls below 7.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
