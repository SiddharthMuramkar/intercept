import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-2-2-01",
    pool: "test",
    lessonId: "lesson-2-2",
    scenarioId: "S1",
    scenarioBrief:
      "A customer-support MCP server handles billing refunds and currently returns plain text 'Operation failed' whenever a refund violates the $500 policy limit, receives a malformed date, or hits a gateway timeout.",
    stem: "Because every failure looks identical, the agent repeatedly retries policy violations and invalid dates. Which response design enables accurate recovery decisions?",
    options: {
      A: "Replace all text messages with bare numeric HTTP codes while omitting boolean retry flags so the prompt stays compact.",
      B: "Suppress tool errors entirely and return HTTP 200 success strings so the agent finishes turns faster without stopping.",
      C: "Set isError: true with structured errorCategory, isRetryable boolean, and an actionable explanation.",
      D: "Terminate the entire MCP subprocess immediately on every business rule violation so the host client restarts fresh.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-2-2-02",
    pool: "test",
    lessonId: "lesson-2-2",
    scenarioId: "S1",
    scenarioBrief:
      "A shipping-status MCP tool runs a valid SQL lookup for a customer's recent returns and finds zero matching rows.",
    artifactExhibit: {
      title: "Current Lookup Behavior",
      kind: "code",
      language: "json",
      filename: "returns-lookup.json",
      content: `{
  "isError": true,
  "content": [{ "type": "text", "text": "No return records available." }]
}`,
    },
    stem: "The agent treats the response as an outage and burns three retry calls before escalating to a human specialist. What is the correct MCP contract for a valid query with zero matches?",
    options: {
      A: "Return isError: false with an explicit empty collection and zero count so the agent reports no matching returns cleanly.",
      B: "Keep isError: true with errorCategory set to transient and retryable true so the agent tries alternate database replicas.",
      C: "Return a JSON-RPC server-crash error object so the host knows zero rows were located during the database lookup.",
      D: "Raise an uncaught exception from the tool handler so the MCP runtime discards the empty result from the context window.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-2-2-03",
    pool: "test",
    lessonId: "lesson-2-2",
    scenarioId: "S1",
    scenarioBrief:
      "A customer requests a $750 refund through a support agent whose automated approval policy caps single refunds at $500.",
    stem: "How should the process_refund MCP tool report this policy block so the agent responds appropriately without issuing duplicate attempts?",
    options: {
      A: "Return isError: true with errorCategory set to transient and isRetryable true so the agent waits and tries $750 again.",
      B: "Automatically split the $750 request into two $375 refunds inside the tool handler without asking the customer or policy owner.",
      C: "Return an empty string with isError: false so the model assumes the refund succeeded silently after a brief delay.",
      D: "Return isError: true with errorCategory business, isRetryable false, and a customer-friendly explanation guiding escalation.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-2-2-04",
    pool: "test",
    lessonId: "lesson-2-2",
    scenarioId: "S3",
    scenarioBrief:
      "A research subagent querying three external sources encounters a transient HTTP 503 timeout on the third source after successfully collecting structured findings from the first two.",
    stem: "Which recovery and escalation pattern best matches reliable multi-agent error propagation?",
    options: {
      A: "Discard the two successful findings and immediately return a blank failure notice to the coordinator on the first timeout.",
      B: "Retry transiently inside a bounded cap; if exhausted, escalate with partial results and attempts.",
      C: "Disable retry limits inside the subagent so it polls the failing endpoint indefinitely until the upstream service recovers.",
      D: "Mark the timeout as a permission error with isError: false so the coordinator skips citing the missing source silently.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
