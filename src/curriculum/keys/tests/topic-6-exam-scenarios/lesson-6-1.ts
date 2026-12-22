import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-6-1-01",
    correctOption: "A",
    winningRationale:
      "High-stakes support invariants such as caller verification and refund ceilings require deterministic enforcement. Running checks inside a PreToolUse hook backed by static deny rules blocks non-compliant mutations unconditionally before any backend side effect fires.",
    distractorRationales: {
      A: "Correct: Programmatic PreToolUse gating and static deny rules enforce identity and monetary ceilings deterministically before execution.",
      B: "Incorrect (DA-1): Emphasized wording and extra examples remain probabilistic and still fail under adversarial phrasing or long conversations.",
      C: "Incorrect (DA-5): PostToolUse fires only after process_refund already executed and mutated the ledger, turning prevention into cleanup.",
      D: "Incorrect (DA-1): Lowering temperature and repeating prose reminders cannot turn advisory instructions into guaranteed policy gates.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      B: "MIS-HOOK-01",
      C: "MIS-HOOK-01",
      D: "MIS-HOOK-01",
    },
    primaryConceptId: "d1.workflows.programmatic_prerequisite_gates",
    secondaryConceptIds: [
      "d1.hooks.pre_tool_policy_interception",
      "d5.escalation.explicit_human_and_policy_triggers",
    ],
    taskStatementId: "1.4",
    examDomain: "D1",
    sourceRefs: [
      "https://code.claude.com/docs/en/agent-sdk/hooks",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-6-1-02",
    correctOption: "B",
    winningRationale:
      "An empty query result is a valid business outcome and must return isError: false so the agent does not treat it as a fault. True outages require structured metadata—specifically errorCategory and isRetryable—so the caller distinguishes transient retries from permanent errors.",
    distractorRationales: {
      A: "Incorrect (DA-6): Flagging valid zero-row lookups as isError: true still tricks retry logic and wastes turns before hitting an arbitrary cap.",
      B: "Correct: Separating non-error empty lookups from structured errorCategory/isRetryable envelopes lets agents react accurately without spin loops.",
      C: "Incorrect (DA-6): Masking real timeouts as empty arrays silently corrupts downstream decisions by implying no record exists.",
      D: "Incorrect (DA-1): Longer timeouts and prose guessing do not substitute for an explicit machine-readable error taxonomy.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-TOOL-04",
      C: "MIS-TOOL-03",
      D: "MIS-TOOL-03",
    },
    primaryConceptId: "d2.errors.structured_error_taxonomy",
    secondaryConceptIds: [
      "d2.errors.empty_result_vs_access_failure",
      "d1.loop.stop_reason_control",
    ],
    taskStatementId: "2.2",
    examDomain: "D2",
    sourceRefs: [
      "https://modelcontextprotocol.io/specification/2026-07-28/server/tools",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/troubleshooting-tool-use",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-6-1-03",
    correctOption: "C",
    winningRationale:
      "Long support conversations fail from three compounding factors: unused tool definitions burning fixed budget each turn, verbose tool outputs crowding history, and progressive summaries eroding literal values. Scoping tools, trimming outputs, bounding history with a sliding window, and pinning exact facts outside summaries solves all three.",
    distractorRationales: {
      A: "Incorrect (DA-7): Keeping unrelated schemas preserves the fixed context tax every turn, and longer summaries still re-compress exact figures.",
      B: "Incorrect (DA-7): Retaining raw 48-field payloads inflates context further and dropping early policy instructions invites policy violations.",
      C: "Correct: Role-scoped tools, output projection, sliding windows, and unsummarized pinned case facts bound tokens while protecting literal accuracy.",
      D: "Incorrect (DA-5): Exposing arbitrary SQL widens blast radius recklessly and wiping history after turn 3 destroys multi-turn continuity.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-CTX-01",
      B: "MIS-CTX-02",
      D: "MIS-TOOL-05",
    },
    primaryConceptId: "d5.context.pinned_case_facts_block",
    secondaryConceptIds: [
      "d5.context.sliding_windows_and_tool_overhead",
      "d5.context.tool_output_trimming_and_summaries",
    ],
    taskStatementId: "5.1",
    examDomain: "D5",
    sourceRefs: [
      "https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/manage-tool-context",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-6-1-04",
    correctOption: "D",
    winningRationale:
      "Multi-concern tickets should be decomposed so solvable items finish autonomously instead of needlessly blocking on frustration alone, while genuine policy waivers escalate to humans with a crisp structured summary containing exact identifiers, completed steps, and root cause since specialists lack chat transcripts.",
    distractorRationales: {
      A: "Incorrect (DA-3): Sentiment is an unreliable escalation proxy; handing off a bare ticket ID forces humans to repeat solvable work from scratch.",
      B: "Incorrect (DA-1): Granting unapproved policy waivers silently bypasses business authority and introduces compliance risk.",
      C: "Incorrect (DA-5): Conflating distinct concerns into a refund payload breaks tool boundaries and dumps unstructured logs on accounting.",
      D: "Correct: Decomposing solvable vs policy-blocked concerns and sending a structured escalation payload delivers high resolution with safe authority boundaries.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      A: "MIS-ESC-01",
      B: "MIS-ESC-02",
      C: "MIS-TOOL-02",
    },
    primaryConceptId: "d5.escalation.explicit_human_and_policy_triggers",
    secondaryConceptIds: [
      "d1.workflows.multi_concern_decomposition",
      "d1.workflows.structured_human_handoff",
    ],
    taskStatementId: "5.2",
    examDomain: "D5",
    sourceRefs: [
      "https://www.anthropic.com/engineering/building-effective-agents",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
];
