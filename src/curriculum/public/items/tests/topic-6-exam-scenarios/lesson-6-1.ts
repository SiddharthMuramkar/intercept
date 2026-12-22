import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-6-1-01",
    pool: "test",
    lessonId: "lesson-6-1",
    scenarioId: "S1",
    scenarioBrief:
      "A retail electronics support agent handles returns, damaged deliveries, and high-value warranty replacements across live chat using custom MCP billing tools.",
    artifactExhibit: {
      title: "Production Refund Policy Audit (Last 48 Hours)",
      kind: "log",
      filename: "refund-audit.log",
      content: `ticket=TK-88142 caller_verified=false amount_usd=740 tool=process_refund outcome=EXECUTED
ticket=TK-88190 caller_verified=true  amount_usd=620 tool=process_refund outcome=EXECUTED
policy_ceiling_usd=500  enforcement="system prompt reminder"`,
    },
    stem: "Two unapproved refunds executed despite explicit system-prompt warnings to verify caller identity and escalate amounts over $500. Which architecture guarantees compliance?",
    options: {
      A: "Move identity verification and the $500 limit into a PreToolUse hook plus static deny rules blocking violating process_refund calls before execution.",
      B: "Move the verification checklist to the top of the system prompt in uppercase letters and add two examples showing the agent politely refusing an over-limit refund.",
      C: "Inspect executed refunds in a PostToolUse hook and alert the billing team asynchronously whenever an unverified or over-limit process_refund call already completed.",
      D: "Keep the rule in prompt prose while lowering sampling temperature and adding a second reminder sentence right before the user message in every support turn.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-6-1-02",
    pool: "test",
    lessonId: "lesson-6-1",
    scenarioId: "S1",
    scenarioBrief:
      "A telecom support agent queries customer accounts, invoice ledgers, and SIM activation records through an internal MCP server backed by regional databases.",
    artifactExhibit: {
      title: "Sample MCP Tool Error Envelope",
      kind: "json",
      filename: "mcp-response.json",
      content: `{
  "content": [{ "type": "text", "text": "No order found for tracking ID TRK-4091" }],
  "isError": true
}`,
    },
    stem: "Valid searches returning zero matching orders are triggering retry loops, while real database timeouts return plain text with no retry metadata. Which MCP contract fixes both defects?",
    options: {
      A: "Wrap every MCP response with isError: true whenever zero rows return, and add a loop cap of five retries so neither empty lookups nor outages spin indefinitely.",
      B: "Return zero-row lookups with isError: false and an explicit empty payload; emit errorCategory and isRetryable for true failures.",
      C: "Suppress database timeouts inside the MCP server and return an empty array with isError: false so the support agent never encounters confusing error messages.",
      D: "Raise the agent timeout ceiling to 90 seconds and instruct the model in system prose to guess whether an opaque error string looks temporary or permanent.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-6-1-03",
    pool: "test",
    lessonId: "lesson-6-1",
    scenarioId: "S1",
    scenarioBrief:
      "A specialty freight support agent resolves multi-turn claims lasting 20+ exchanges while exposing 54 MCP tool schemas across support, warehouse HR, and fleet maintenance.",
    artifactExhibit: {
      title: "Turn-19 Context Profile",
      kind: "architecture_table",
      content: `Tool schemas loaded on every turn (54 tools): ~34,000 tokens
Progressive summary drift: "shipment FRT-6194, $18,400, 2026-11-12" -> "an older freight claim"
Unbounded raw tracking events from carrier API: 48 fields per call`,
    },
    stem: "By turn 19, the agent quotes wrong claim amounts and loses policy headroom before reading the customer message. Which combined fix resolves both root causes cleanly?",
    options: {
      A: "Keep all 54 schemas attached so future features work effortlessly, and instruct the summarizer to write longer three-paragraph recaps after every third customer message.",
      B: "Expand the conversation retention window to include all raw 48-field carrier events verbatim and delete earlier policy instructions once the claim enters turn 10.",
      C: "Scope tools to support tasks, trim carrier outputs to key fields, apply a bounded sliding window, and pin exact case facts outside rolling summaries.",
      D: "Route every claim inquiry through a single generic REST wrapper tool that accepts arbitrary SQL strings and strips all historical conversation turns after turn 3.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-6-1-04",
    pool: "test",
    lessonId: "lesson-6-1",
    scenarioId: "S1",
    scenarioBrief:
      "A payroll SaaS support agent receives a ticket from an annoyed manager asking simultaneously for a duplicate-charge refund, an invoice PDF resend, and a seat-count policy waiver.",
    stem: "Human specialists receive escalated tickets with zero access to the chat transcript. Which escalation and resolution design handles this multi-concern request properly?",
    options: {
      A: "Detect the manager's negative sentiment score and transfer the entire ticket immediately with only the ticket ID before handling the solvable resend or refund check.",
      B: "Attempt to approve the seat-count policy waiver autonomously after soothing the customer, reserving human escalation strictly for explicit requests to speak with a manager.",
      C: "Merge all three concerns into a single refund tool call and paste the raw unedited multi-turn chat log inside the refund notes field for downstream accounting staff.",
      D: "Decompose and resolve solvable items, then escalate only the policy waiver with a structured summary of exact IDs, completed actions, and root cause.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
