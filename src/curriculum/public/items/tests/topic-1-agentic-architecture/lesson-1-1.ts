import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-1-1-01",
    pool: "test",
    lessonId: "lesson-1-1",
    scenarioId: "S1",
    scenarioBrief:
      "A regional freight brokerage deploys a Claude Agent SDK support agent that queries shipment telemetry and carrier SLA rules before issuing delay credits.",
    artifactExhibit: {
      title: "Current Agent Loop Exit Condition",
      kind: "code",
      language: "typescript",
      filename: "dispatch-loop.ts",
      content: `const response = await client.messages.create({ model, tools, messages });
messages.push({ role: "assistant", content: response.content });
const hasText = response.content.some((block) => block.type === "text" && block.text.trim().length > 0);
if (hasText) {
  return extractText(response.content);
}`,
    },
    stem: "In 38% of support tickets, the agent replies with a single sentence such as 'Let me check your carrier tracking log now' and terminates without ever executing its shipment-lookup tool. What change fixes the root cause most effectively?",
    options: {
      A: "Replace the text-presence check with a branch on response.stop_reason, continuing tool execution whenever stop_reason === 'tool_use' and exiting only on stop_reason === 'end_turn'.",
      B: "Add an emphatic system-prompt instruction forbidding Claude from generating any explanatory prose whenever it decides to invoke a tool.",
      C: "Inspect assistant text blocks for a sentinel token such as '[COMPLETE]' and continue looping until that token appears.",
      D: "Remove the early exit check and run every ticket through a fixed 4-iteration loop before returning the last text block.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-1-1-02",
    pool: "test",
    lessonId: "lesson-1-1",
    scenarioId: "S1",
    scenarioBrief:
      "An insurance claims triage agent frequently invokes three read-only MCP tools in parallel (lookup_policy, fetch_claim_ledger, verify_coverage_window) on the first turn.",
    artifactExhibit: {
      title: "Tool Result Forwarding Handler",
      kind: "code",
      language: "typescript",
      filename: "tool-dispatcher.ts",
      content: `for (const call of toolUseBlocks) {
  const output = await executeMcpTool(call.name, call.input);
  messages.push({
    role: "user",
    content: [
      { type: "text", text: \`Completed \${call.name}:\` },
      { type: "tool_result", tool_use_id: call.id, content: JSON.stringify(output) },
    ],
  });
}`,
    },
    stem: "Requests that trigger parallel tool calls fail intermittently with HTTP 400 validation errors stating that tool_use IDs lack immediately following tool_result blocks, and subsequent turns stop issuing parallel tool calls. How should the handler return tool outputs?",
    options: {
      A: "Keep separate user turns per tool call, but remove the leading text block from each turn so every user message contains one tool_result.",
      B: "Append the full assistant message unchanged and follow it immediately with a single user message whose content array contains all matching tool_result blocks first.",
      C: "Concatenate all three tool outputs into one plain-text user summary message referencing each tool name and omit tool_result blocks.",
      D: "Instruct Claude in the system prompt to emit at most one tool_use block per turn so the loop only processes sequential calls.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-1-1-03",
    pool: "test",
    lessonId: "lesson-1-1",
    scenarioId: "S1",
    scenarioBrief:
      "An enterprise IT service-desk agent resolves employee access, hardware warranty, and seat-license tickets using six read/write MCP tools.",
    stem: "The team originally built a hardcoded 4-step workflow that always runs lookup_asset, check_warranty, ping_device, and create_ticket in sequence. Roughly 30% of tickets involve software-only license revocations or already-decommissioned laptops, causing wasted tool calls and erroneous hardware tickets. What architectural pattern best resolves this?",
    options: {
      A: "Add regex keyword branches in application code ahead of the 4-step workflow to select among six hardcoded tool sequences.",
      B: "Give Claude access to a single mega-tool that executes all six backend APIs unconditionally and returns the combined payload.",
      C: "Replace the rigid sequence with a model-driven agentic loop driven by response.stop_reason so Claude inspects each tool_result and dynamically chooses the next tool or finishes.",
      D: "Keep the 4-step hardcoded pipeline and append a final prompt asking Claude to ignore irrelevant tool outputs when writing the reply.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-1-1-04",
    pool: "test",
    lessonId: "lesson-1-1",
    scenarioId: "S1",
    scenarioBrief:
      "A clinic billing support agent handles multi-invoice adjustment inquiries using account lookup, ledger reconciliation, and credit issuance tools.",
    stem: "The loop currently stops after at most 3 iterations OR whenever assistant output contains the word 'RESOLVED'. Multi-invoice investigations truncate before issuing credits, while tickets quoting a customer's 'previously RESOLVED claim' exit on turn 1. Which loop-control design fixes both failure modes?",
    options: {
      A: "Raise the fixed limit from 3 to 5 iterations and change the exit keyword to a case-sensitive phrase 'CASE_CLOSED_FINAL'.",
      B: "Run a secondary prompt after each turn asking Claude 'Are you finished? Reply YES or NO' to decide whether to break out of the loop.",
      C: "Continue looping until response.content is empty, and discard any safety turn cap so complex billing investigations always finish.",
      D: "Terminate normally only when response.stop_reason === 'end_turn', handle 'max_tokens' by discarding truncated tool_use turns before retrying, and keep a generous max-iteration limit solely as a runaway safety guard.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
