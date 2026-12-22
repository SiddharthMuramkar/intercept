import type { AssessmentItemPublic } from "@/curriculum/schema";

/**
 * Client-safe Scenario Drill Assessment Items — Exam Scenario 1:
 * Customer Support Resolution Agent.
 * Pool: "drill" | Blueprint: CCAR-F v1.2 | Strictly zero key or rationale fields.
 */
export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-drill-s1-01",
    pool: "drill",
    scenarioId: "S1",
    scenarioBrief:
      "A regional fiber-broadband provider runs a Claude-powered support agent that fetches outage telemetry, modem diagnostics, and SLA credit policies before messaging subscribers.",
    artifactExhibit: {
      title: "Support Loop Response Handler",
      kind: "code",
      language: "typescript",
      filename: "fiber-loop.ts",
      content: `const response = await client.messages.create({ model, max_tokens: 1024, tools, messages });
messages.push({ role: "assistant", content: response.content });
const toolCalls = response.content.filter((block) => block.type === "tool_use");
if (toolCalls.length > 0) {
  const results = await runTools(toolCalls);
  messages.push({ role: "user", content: results });
  continue;
}
return extractText(response.content);`,
    },
    stem: "During large outage reports, Claude hits the output token ceiling mid-way through generating a multi-field issue_sla_credit tool_use block, and the handler still attempts to execute the incomplete tool input before crashing JSON parsing. Which change handles output-limit termination safely?",
    options: {
      A: "Branch on stop_reason: execute on 'tool_use', discard truncated 'max_tokens' turns, and finish on 'end_turn'.",
      B: "Wrap JSON.parse in a try/catch that fills missing credit fields with zero defaults so the truncated tool call executes cleanly.",
      C: "Add a system-prompt rule asking Claude to keep tool inputs brief and end turns before reaching output token limits.",
      D: "Inspect the last text block first and execute tools only when no apology or truncation warning appears in assistant prose.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s1-02",
    pool: "drill",
    scenarioId: "S1",
    scenarioBrief:
      "A residential solar-inverter manufacturer operates a warranty triage agent that uses lookup_serial_number, read_fault_history, and check_installer_coverage to diagnose varied homeowner complaints.",
    artifactExhibit: {
      title: "Hardcoded Triage Decision Tree",
      kind: "code",
      language: "typescript",
      filename: "warranty-router.ts",
      content: `export async function diagnoseTicket(ticket: string) {
  // Always invokes all three tools in fixed order regardless of complaint
  const serial = await lookupSerialNumber(ticket);
  const faults = await readFaultHistory(serial);
  const coverage = await checkInstallerCoverage(serial);
  return summarizeWarranty(ticket, serial, faults, coverage);
}`,
    },
    stem: "Homeowners writing about simple warranty transfer dates wait through slow fault-history dumps, while complex multi-fault complaints never trigger follow-up checks discovered mid-turn. Which architecture aligns with CCAR-F v1.2?",
    options: {
      A: "Expand the static script to run five fixed tool calls before prompting Claude once so every possible complaint field is prefetched upfront.",
      B: "Replace the tools with a keyword-matching regex tree inside application code that guesses a single static sequence from the opening message.",
      C: "Let Claude choose tools dynamically inside an agentic loop based on live context and prior tool results instead of a fixed tree.",
      D: "Remove fault-history and installer-coverage tools entirely so the agent responds from warranty policy prose without gathering live state.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s1-03",
    pool: "drill",
    scenarioId: "S1",
    scenarioBrief:
      "A kitchen-appliance retailer deploys a support agent authorized to issue store-credit vouchers up to $250 once a caller verifies both their account email and original purchase receipt.",
    stem: "Monthly audits show that in roughly 1 out of 12 refund chats, the agent calls issue_store_credit before checking whether a receipt matches the verified account, despite bolded warnings in the system prompt. What architecture eliminates unauthorized credits reliably?",
    options: {
      A: "Repeat verification rules in XML tags at both ends of the system prompt alongside three detailed negative examples.",
      B: "Add a programmatic prerequisite gate blocking issue_store_credit until identity and receipt checks pass.",
      C: "Lower temperature and run a second prompt pass warning the caller if verification looks incomplete.",
      D: "Require Claude to emit 'VERIFIED=TRUE' inside its reasoning text and validate that phrase with a regex.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s1-04",
    pool: "drill",
    scenarioId: "S1",
    scenarioBrief:
      "A connected-TV hardware vendor uses a Claude support agent backed by separate tools for hardware warranty checks, subscription billing records, and warehouse fulfillment status.",
    stem: "A single subscriber message reports a malfunctioning voice remote, a duplicate annual plan charge, and a need to redirect an unshipped wall mount to a new street address. How should the agent handle this multi-concern ticket?",
    options: {
      A: "Resolve only the billing duplicate automatically and tell the subscriber to open separate tickets for warranty and shipping issues.",
      B: "Invoke a single oversized fetch_everything tool dumping full customer, payment, inventory, and firmware histories.",
      C: "Handle one concern per turn strictly in order, delaying billing confirmation until remote troubleshooting concludes.",
      D: "Decompose all three requests, run warranty, billing, and fulfillment reads in parallel, and synthesize one unified reply.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s1-05",
    pool: "drill",
    scenarioId: "S1",
    scenarioBrief:
      "A commercial airline runs a baggage-recovery agent that escalates damaged-equipment and multi-leg delay claims to airport desk specialists whose CRM console never displays the automated chat transcript.",
    stem: "Desk specialists complain that escalated cases arrive without enough information to act, forcing travelers to repeat dates, tag numbers, and prior troubleshooting steps. Which escalation handoff payload solves this problem?",
    options: {
      A: "Send a structured dossier: verified IDs, bag tags, timeline, actions taken, policy trigger, and the open request.",
      B: "Send only the reason code and final message so specialists decide manually whether to pull the external chat archive later.",
      C: "Attach the full raw JSON transcript verbatim, including failed retries and API dumps, as the sole ticket note.",
      D: "Ask the passenger to paste a brief summary of dates and prior steps into the form right before transfer.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s1-06",
    pool: "drill",
    scenarioId: "S1",
    scenarioBrief:
      "A boutique hotel chain builds a loyalty support agent with the Claude Agent SDK. Company policy strictly prohibits automated courtesy point adjustments or room credits exceeding $150 without supervisor approval.",
    artifactExhibit: {
      title: "Agent SDK Policy Hook Draft",
      kind: "code",
      language: "typescript",
      filename: "credit-policy.ts",
      content: `const CREDIT_CAP_USD = 150;
// Tool: apply_courtesy_credit({ reservationId, amountUsd, reason })
// Goal: guarantee no automated credit > $150 reaches the PMS API.`,
    },
    stem: "Which enforcement mechanism guarantees zero automated credits above $150 ever execute against the property management system?",
    options: {
      A: "Add apply_courtesy_credit to disallowedTools for all stays and rely on prompt instructions to email a manager.",
      B: "Register a PostToolUse hook that checks posted PMS responses and emails a manager alert whenever any credit exceeds $150.",
      C: "Register a PreToolUse hook blocking amountUsd > 150 deterministically and returning escalation guidance.",
      D: "Place a bold policy paragraph in the system prompt forbidding credits over $150 under any circumstance.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s1-07",
    pool: "drill",
    scenarioId: "S1",
    scenarioBrief:
      "A residential alarm-monitoring firm integrates its support agent with three acquired regional CRM backends. One returns Unix epoch seconds and cents, another returns ISO dates and decimal dollars, and the third returns nested uppercase status codes.",
    stem: "The agent intermittently miscalculates billing credits and renewal dates when comparing records across the three backends. Where should data normalization happen?",
    options: {
      A: "Inside a PreToolUse hook rewriting lookup parameters before any regional CRM backend executes its query.",
      B: "Inside a PostToolUse hook normalizing timestamps, currencies, and status enums into one schema before Claude reasons.",
      C: "Inside a detailed system-prompt appendix instructing Claude to convert cents and epoch seconds mentally each turn.",
      D: "By migrating all three regional CRM backends onto one greenfield billing cluster before launching the customer support agent.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s1-08",
    pool: "drill",
    scenarioId: "S1",
    scenarioBrief:
      "A meal-kit delivery service exposes three tools to its subscriber agent: update_account ('updates subscriber info'), modify_delivery ('changes box schedule or address'), and pause_billing ('skips or holds billing'). Its system prompt also instructs: 'Whenever a subscriber mentions pausing or billing, call update_account first.'",
    stem: "Logs show frequent misfires where subscribers asking to skip next week's box trigger address overwrites or duplicate pause errors. What is the highest-leverage first fix?",
    options: {
      A: "Split overlapping tools with clear boundaries, examples, and formats, and remove the conflicting prompt keyword rule.",
      B: "Train an external intent-routing classifier to force-filter which single tool definition gets sent on every turn.",
      C: "Merge all three tools into one mega-tool accepting a free-form action string parsed by deterministic backend regex rules.",
      D: "Keep current tool definitions intact and add a rollback wrapper reversing accidental address edits after each turn.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s1-09",
    pool: "drill",
    scenarioId: "S1",
    scenarioBrief:
      "A self-service parcel-locker network operates an MCP server for support agents handling expired pickup PINs, jammed bay sensors, and temporary locker-API outages.",
    artifactExhibit: {
      title: "Current MCP Error Payload",
      kind: "json",
      filename: "locker-error.json",
      content: `{
  "isError": true,
  "content": [{ "type": "text", "text": "Operation failed" }]
}`,
    },
    stem: "Because every failure returns identical opaque text, the agent repeatedly retries expired PINs and apologizes vaguely when the locker gateway actually times out. Which MCP error design enables accurate recovery?",
    options: {
      A: "Return isError: false for all failures and place a bare HTTP status integer in the text body.",
      B: "Throw an unhandled exception inside the MCP handler so the transport drops and aborts the workflow.",
      C: "Keep 'Operation failed' unchanged while retrying every call five times inside the MCP server with exponential backoff.",
      D: "Return isError: true with structured errorCategory, isRetryable boolean, and actionable guidance.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s1-10",
    pool: "drill",
    scenarioId: "S1",
    scenarioBrief:
      "A home-medical equipment rental company connects its billing agent to an MCP tool named search_open_invoices. Most returning patients have settled their balances and genuinely owe nothing.",
    stem: "Yesterday the MCP tool began returning isError: true with text 'No invoices found' whenever a query returns zero rows. Now the agent retries three times per settled patient and falsely escalates routine balance checks as billing-system outages. How should the tool respond?",
    options: {
      A: "Return isError: true with isRetryable: false so zero matches stay classified as errors without retrying.",
      B: "Catch timeouts silently and return an empty array marked isError: false so outages resemble settled accounts.",
      C: "Return isError: false with an empty array for zero matches; reserve isError: true for real failures.",
      D: "Warn Claude in the prompt to ignore isError flags from search_open_invoices and assume zero balance.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s1-11",
    pool: "drill",
    scenarioId: "S1",
    scenarioBrief:
      "An EV charging-network support platform currently assigns the exact same 19 MCP tools—including station firmware flashing, commercial fleet tariff overrides, and an unrestricted http_fetch tool—to its tier-1 consumer billing subagent.",
    stem: "Tier-1 billing subagents occasionally call fleet-provisioning tools on consumer accounts and pass arbitrary external URLs to http_fetch. Which tool-distribution change best restores reliability and least privilege?",
    options: {
      A: "Keep all 19 tools attached and list the 14 restricted tool names in a bolded prompt exclusion warning.",
      B: "Scope billing to 4–5 role tools, replace http_fetch with a validated lookup, and route specialist calls via coordinator.",
      C: "Strip all tools from subagents and make the coordinator run every query while subagents only rewrite prose.",
      D: "Clone the 19-tool list into renamed department aliases without tightening permissions or URL allowlist checks.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s1-12",
    pool: "drill",
    scenarioId: "S1",
    scenarioBrief:
      "An automotive leasing firm operates a lease-return dispute agent handling 25-to-35-turn sessions involving multi-line wear-and-tear invoices, odometer readings, and security-deposit offsets.",
    stem: "By turn 24, progressive conversation summarization has rounded a $1,427.80 excess-mileage charge to 'roughly $1,400' and swapped the last four digits of the vehicle's VIN in the final settlement letter. What context strategy fixes this?",
    options: {
      A: "Summarize every three turns instead of ten so active prompt transcripts stay shorter across disputes.",
      B: "Ask the summarizer to 'preserve exact numbers' while keeping amounts and VINs in narrative prose.",
      C: "Drop history after turn 10 and ask the lessee to re-enter VIN, mileage, and totals before final offers.",
      D: "Pin exact IDs, amounts, and dates in an unsummarized case-facts block injected on every turn.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s1-13",
    pool: "drill",
    scenarioId: "S1",
    scenarioBrief:
      "A municipal electric utility supports storm-restoration chats where each turn currently appends 40 full raw JSON telemetry snapshots from neighborhood transformers and registers 24 verbose enterprise tool schemas covering unrelated departments.",
    stem: "Long outage conversations degrade rapidly: the agent overlooks recent feeder-restoration updates buried beneath outdated snapshots and spends excessive context budget purely on tool definitions. Which combination resolves both issues under CCAR-F v1.2?",
    options: {
      A: "Trim verbose tool outputs, apply a sliding window over older records with pinned facts, and scope active tool definitions.",
      B: "Keep all 40 telemetry dumps and 24 schemas verbatim, assuming larger windows prevent position decay.",
      C: "Merge all 40 snapshots into one unheadered reference paragraph appended at the end of the system prompt.",
      D: "Encode redundant JSON snapshots as base64 blobs to cut newlines while re-sending identical data each turn.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s1-14",
    pool: "drill",
    scenarioId: "S1",
    scenarioBrief:
      "A payroll SaaS vendor operates a support agent handling direct-deposit timing inquiries, W-2 downloads, and manual ACH reversal requests. Its escalation router currently triggers handoffs whenever a sentiment classifier scores < 0.35 or the model reports self-confidence below 6/10.",
    stem: "Audits show calm callers asking 'Connect me to a human specialist right now' get blocked behind troubleshooting, while employers requesting undocumented statutory waivers are never escalated because Claude rates its own confidence 9/10. What escalation design corrects these failures?",
    options: {
      A: "Tune the sentiment cutoff from 0.35 to 0.55 and average two separate sentiment models before escalating any payroll ticket.",
      B: "Drop sentiment and raw confidence proxies; escalate on explicit human requests, policy gaps, and calibrated thresholds.",
      C: "Keep the 1–10 self-confidence score and raise the threshold to 9.5/10 so uncertain ACH reversals escalate more aggressively.",
      D: "Escalate every message containing frustration keywords automatically even when standard self-service W-2 steps resolve the request.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s1-15",
    pool: "drill",
    scenarioId: "S1",
    scenarioBrief:
      "A pet-insurance claims agent runs lookup_policyholder using a caller's last name and ZIP code before disclosing reimbursement status or modifying bank details.",
    artifactExhibit: {
      title: "lookup_policyholder Tool Output",
      kind: "json",
      filename: "policyholder-matches.json",
      content: `{
  "matchCount": 3,
  "records": [
    { "policyId": "PET-4102", "name": "Morgan Ellis", "pet": "Barnaby", "updatedAt": "2026-10-02" },
    { "policyId": "PET-7789", "name": "Jordan Ellis", "pet": "Clover", "updatedAt": "2026-12-11" },
    { "policyId": "PET-9034", "name": "Taylor Ellis", "pet": "Miso", "updatedAt": "2026-11-28" }
  ]
}`,
    },
    stem: "In response to multiple matches, the agent currently picks the most recently updated record automatically and discloses reimbursement totals to the caller. How should the agent resolve this ambiguity?",
    options: {
      A: "Pick the household with the most historical claims because it is statistically the likeliest caller.",
      B: "Read out all three names, pets, and reimbursement balances so the caller chooses the right row.",
      C: "Withhold private details and ask for an extra identifier such as policy number, email, or birth date.",
      D: "Terminate the session immediately with a generic permission error whenever multiple rows match.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
