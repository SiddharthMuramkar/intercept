import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-1-5-01",
    correctOption: "A",
    winningRationale:
      "PostToolUse runs strictly after the underlying API call finishes, so returning a block decision cannot roll back an ACH settlement. Blocking policy violations before side effects occur requires PreToolUse with permissionDecision: 'deny' backed by deny rules.",
    distractorRationales: {
      A: "Correct: PreToolUse intercepts before execution and can deterministically block unauthorized transfers before any ledger mutation happens.",
      B: "Incorrect (DA-4): cancelToolExecution is a fabricated return field; PostToolUse cannot undo an already-completed external HTTP write.",
      C: "Incorrect (DA-4): retryCount: 0 does not change hook execution ordering or move PostToolUse before execution.",
      D: "Incorrect (DA-5): Stop runs even later—after the turn finishes—so it cannot prevent the ledger write either.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      B: "MIS-HOOK-03",
      C: "MIS-HOOK-03",
      D: "MIS-HOOK-03",
    },
    primaryConceptId: "d1.hooks.pre_tool_policy_interception",
    secondaryConceptIds: ["d1.hooks.deterministic_vs_probabilistic_enforcement"],
    taskStatementId: "1.5",
    examDomain: "D1",
    sourceRefs: [
      "https://code.claude.com/docs/en/agent-sdk/hooks",
      "https://code.claude.com/docs/en/hooks",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-1-5-02",
    correctOption: "C",
    winningRationale:
      "PostToolUse runs right after tool output arrives and before Claude reads it. Returning hookSpecificOutput.updatedToolOutput deterministically canonicalizes heterogeneous timestamps and status codes while preserving the tool's expected schema.",
    distractorRationales: {
      A: "Incorrect (DA-5): PreToolUse executes before the API responds, so it cannot inspect or normalize vendor response payloads.",
      B: "Incorrect (DA-2): Re-architecting three external microservices to GraphQL is disproportionate when a lightweight PostToolUse adapter normalizes the payloads in-process.",
      C: "Correct: PostToolUse updatedToolOutput transforms inconsistent raw payloads into canonical ISO-8601 timestamps and enums before model reasoning.",
      D: "Incorrect (DA-5): Stop fires after Claude already reasoned over ambiguous dates and status codes, leaving wrong decisions baked into tool calls and prose.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-HOOK-03",
      B: "MIS-HOOK-03",
      D: "MIS-HOOK-03",
    },
    primaryConceptId: "d1.hooks.post_tool_output_normalization",
    secondaryConceptIds: ["d1.hooks.pre_tool_policy_interception"],
    taskStatementId: "1.5",
    examDomain: "D1",
    sourceRefs: [
      "https://code.claude.com/docs/en/hooks",
      "https://code.claude.com/docs/en/agent-sdk/hooks",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-1-5-03",
    correctOption: "B",
    winningRationale:
      "Zero-tolerance regulatory controls demand deterministic enforcement via PreToolUse hooks and permission deny rules, whereas nuanced communication tone and endorsement trade-offs belong in prompt instructions where judgment is appropriate.",
    distractorRationales: {
      A: "Incorrect (DA-1): CLAUDE.md instructions remain probabilistic and do not guarantee 100% blocking of forbidden wire transfers or PII exports.",
      B: "Correct: Hard compliance boundaries belong in deterministic hooks/deny rules; soft stylistic guidance belongs in prompts.",
      C: "Incorrect (DA-2): Encoding nuanced conversational tone inside brittle regex hooks breaks legitimate responses without adding compliance value.",
      D: "Incorrect (DA-6): Detecting a wire-transfer or PII breach the next morning fails to prevent an irreversible regulatory violation.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-HOOK-01",
      C: "MIS-HOOK-01",
      D: "MIS-HOOK-01",
    },
    primaryConceptId: "d1.hooks.deterministic_vs_probabilistic_enforcement",
    secondaryConceptIds: ["d1.workflows.programmatic_prerequisite_gates"],
    taskStatementId: "1.5",
    examDomain: "D1",
    sourceRefs: [
      "https://code.claude.com/docs/en/agent-sdk/hooks",
      "https://code.claude.com/docs/en/agent-sdk/permissions",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-1-5-04",
    correctOption: "D",
    winningRationale:
      "Under the Claude Code Hooks contract, exit code 1 with non-JSON stdout is treated as a non-blocking error (only exit code 2 blocks unconditionally, overriding JSON allow), and PreToolUse updatedInput replaces the entire input object—dropping any omitted required field like order_id.",
    distractorRationales: {
      A: "Incorrect (DA-4): Exit code 1 never blocks unconditionally even with stderr output, and updatedInput never merges partial keys automatically.",
      B: "Incorrect (DA-4): PreToolUse runs synchronously before tool execution, and field names containing underscores have no special drop behavior.",
      C: "Incorrect (DA-4): Shell hooks communicate via exit code and hookSpecificOutput JSON, not HTTP status codes, and additionalContext does not supply tool arguments.",
      D: "Correct: Use exit code 2 (or valid deny JSON) to fail closed, and always emit the full tool_input object when using updatedInput.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-HOOK-02",
      B: "MIS-HOOK-03",
      C: "MIS-HOOK-02",
    },
    primaryConceptId: "d1.hooks.pre_tool_policy_interception",
    secondaryConceptIds: ["d1.hooks.deterministic_vs_probabilistic_enforcement"],
    taskStatementId: "1.5",
    examDomain: "D1",
    sourceRefs: [
      "https://code.claude.com/docs/en/hooks",
      "https://code.claude.com/docs/en/agent-sdk/hooks",
    ],
    verifiedAt: "2026-12-21",
  },
];
