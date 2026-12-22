import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-2-2-01",
    correctOption: "C",
    winningRationale:
      "Structured MCP error responses pairing isError: true with errorCategory, isRetryable, and a clear explanation allow the agent to pick backoff retries, argument fixes, or escalation cleanly.",
    distractorRationales: {
      A: "Incorrect (DA-1): Bare status codes without retryability or explanation leave recovery ambiguity intact for the agent.",
      B: "Incorrect (DA-7): Hiding execution failures behind success strings causes fabricated completions and silent data errors.",
      C: "Correct: Signaling isError: true with category, retryability, and actionable text prevents wasted retries on non-retryable cases.",
      D: "Incorrect (DA-2): Crashing the subprocess breaks concurrent calls and drops structured context needed for customer explanations.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-TOOL-03",
      B: "MIS-TOOL-03",
      D: "MIS-TOOL-03",
    },
    primaryConceptId: "d2.errors.structured_error_taxonomy",
    secondaryConceptIds: ["d2.errors.mcp_is_error_signaling"],
    taskStatementId: "2.2",
    examDomain: "D2",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://modelcontextprotocol.io/specification/2026-07-28/server/tools",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-2-2-02",
    correctOption: "A",
    winningRationale:
      "A completed query with zero matches is a valid empty outcome rather than an access failure, so MCP tools must signal isError: false with an explicit empty list to stop useless retries.",
    distractorRationales: {
      A: "Correct: Returning isError: false with empty matches distinguishes normal absence of records from genuine access failures.",
      B: "Incorrect (DA-5): Labeling valid zero-row responses as transient triggers unnecessary retry storms against healthy systems.",
      C: "Incorrect (DA-4): JSON-RPC server errors are for transport or framing faults, never for successful empty query outcomes.",
      D: "Incorrect (DA-7): Uncaught exceptions disrupt session flow and conceal a legitimate factual answer from the customer.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      B: "MIS-TOOL-04",
      C: "MIS-TOOL-04",
      D: "MIS-TOOL-04",
    },
    primaryConceptId: "d2.errors.empty_result_vs_access_failure",
    secondaryConceptIds: ["d2.errors.mcp_is_error_signaling"],
    taskStatementId: "2.2",
    examDomain: "D2",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://modelcontextprotocol.io/specification/2026-07-28/server/tools",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-2-2-03",
    correctOption: "D",
    winningRationale:
      "Business-rule denials cannot succeed by replaying the same inputs. Setting isError: true with category business, isRetryable: false, and clear policy copy drives polite customer communication and escalation.",
    distractorRationales: {
      A: "Incorrect (DA-2): Treating a policy cap as transient wastes tool calls because retrying will always hit the $500 ceiling.",
      B: "Incorrect (DA-6): Silently splitting refunds bypasses explicit financial approval controls and violates business policy.",
      C: "Incorrect (DA-7): Returning empty success hides a denied refund from both the agent and the requesting customer.",
      D: "Correct: Non-retryable business error metadata prevents loops and supplies clear wording for escalation to a manager.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      A: "MIS-TOOL-03",
      B: "MIS-TOOL-03",
      C: "MIS-TOOL-04",
    },
    primaryConceptId: "d2.errors.mcp_is_error_signaling",
    secondaryConceptIds: ["d2.errors.structured_error_taxonomy"],
    taskStatementId: "2.2",
    examDomain: "D2",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-2-2-04",
    correctOption: "B",
    winningRationale:
      "Subagents should absorb bounded local retries for transient outages and escalate only unresolved failures along with partial findings and a record of what was attempted.",
    distractorRationales: {
      A: "Incorrect (DA-7): Throwing away already-collected evidence forces duplicate work and hides completed research coverage.",
      B: "Correct: Bounded local retry plus escalation carrying partial results and attempted actions preserves progress cleanly.",
      C: "Incorrect (DA-2): Unbounded polling traps the agent in a runaway loop and stalls the wider multi-agent run.",
      D: "Incorrect (DA-4): Misclassifying a timeout as non-error permission loss silently conceals a real coverage gap.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      A: "MIS-TOOL-03",
      C: "MIS-TOOL-03",
      D: "MIS-TOOL-04",
    },
    primaryConceptId: "d2.errors.bounded_local_retry_propagation",
    secondaryConceptIds: ["d2.errors.structured_error_taxonomy"],
    taskStatementId: "2.2",
    examDomain: "D2",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
];
