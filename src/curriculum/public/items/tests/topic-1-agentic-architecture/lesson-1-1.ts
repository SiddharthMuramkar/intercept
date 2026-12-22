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
      A: "Branch on response.stop_reason: run tools on 'tool_use', discard truncated turns, and exit only on 'end_turn'.",
      B: "Add an emphatic system-prompt rule forbidding Claude from printing any explanatory prose before invoking tools.",
      C: "Scan assistant text blocks for a sentinel token like '[COMPLETE]' and keep looping until that token appears.",
      D: "Remove the early exit check and run every ticket through a fixed 4-iteration loop before returning final prose.",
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
      A: "Keep separate user turns per tool call, dropping the leading text block so each user message has one tool_result.",
      B: "Keep the assistant turn intact and reply with one user message holding all matching tool_result blocks first.",
      C: "Concatenate all three tool outputs into one plain-text user summary message and omit structured tool_result blocks.",
      D: "Instruct Claude via the system prompt to emit at most one tool_use block per turn to keep execution sequential.",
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
      A: "Add regex keyword branches ahead of the 4-step workflow to pick among six hardcoded backend tool sequences.",
      B: "Expose a single mega-tool that calls all six backend APIs unconditionally and returns one combined payload.",
      C: "Use a model-driven loop on stop_reason so Claude inspects each tool_result and chooses the next tool or exits.",
      D: "Keep the 4-step pipeline and append a final prompt asking Claude to ignore irrelevant outputs in its reply.",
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
      A: "Raise the fixed limit from 3 to 5 iterations and swap the exit keyword for a case-sensitive phrase 'CASE_CLOSED_FINAL'.",
      B: "Run a secondary prompt after every turn asking Claude 'Are you finished? Reply YES or NO' to decide when to exit.",
      C: "Loop until response.content is empty, removing any safety turn cap so complex billing investigations always finish.",
      D: "Exit on 'end_turn', discard truncated 'max_tokens' tool_use turns, and keep max-iterations as a safety cap.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
