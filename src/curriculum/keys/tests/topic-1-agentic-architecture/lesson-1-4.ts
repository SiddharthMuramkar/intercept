import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-1-4-01",
    correctOption: "D",
    winningRationale:
      "Mandatory compliance sequences demand deterministic code enforcement: checking verified state inside a programmatic gate or PreToolUse hook guarantees waive_fee cannot execute before verify_identity succeeds, regardless of prompt phrasing or ticket urgency.",
    distractorRationales: {
      A: "Incorrect (DA-1): Repeating prompt instructions and adding few-shot examples reduces but never eliminates probabilistic non-compliance.",
      B: "Incorrect (DA-1): Setting temperature to 0 does not make prompt-following 100% deterministic against adversarial or urgent context.",
      C: "Incorrect (DA-3): Sentiment checks and self-review prompts are soft heuristics that still let unauthorized fee waivers slip through.",
      D: "Correct: Programmatic prerequisite gates and PreToolUse hooks enforce zero-bypass compliance before side effects execute.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-HOOK-01",
      B: "MIS-HOOK-01",
      C: "MIS-HOOK-01",
    },
    primaryConceptId: "d1.workflows.programmatic_prerequisite_gates",
    secondaryConceptIds: ["d1.hooks.deterministic_vs_probabilistic_enforcement"],
    taskStatementId: "1.4",
    examDomain: "D1",
    sourceRefs: [
      "https://code.claude.com/docs/en/agent-sdk/hooks",
      "https://code.claude.com/docs/en/agent-sdk/permissions",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-1-4-02",
    correctOption: "B",
    winningRationale:
      "Splitting a multi-concern ticket into separate tracked concerns allows the agent to settle the eligible $120 duplicate charge immediately while escalating only the $900 cargo claim with clear per-concern status inside one unified customer reply.",
    distractorRationales: {
      A: "Incorrect (DA-6): Raising the policy cap weakens financial controls solely to dodge escalation handling.",
      B: "Correct: Independent concerns proceed under shared verified context while only policy-blocked items escalate inside a cohesive response.",
      C: "Incorrect (DA-6): Dropping the cargo claim silently conceals an unresolved customer issue.",
      D: "Incorrect (DA-7): Pushing ticket decomposition onto the customer degrades support UX when the agent can partition concerns directly.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-HOOK-01",
      C: "MIS-ORCH-04",
      D: "MIS-DECOMP-01",
    },
    primaryConceptId: "d1.workflows.multi_concern_decomposition",
    secondaryConceptIds: ["d1.workflows.structured_human_handoff"],
    taskStatementId: "1.4",
    examDomain: "D1",
    sourceRefs: ["https://www.anthropic.com/engineering/building-effective-agents"],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-1-4-03",
    correctOption: "C",
    winningRationale:
      "When human agents cannot inspect the transcript, a compact structured handoff with verification status, per-concern outcomes, root cause, attempted actions, and a concrete recommendation lets them act immediately without re-interviewing the customer.",
    distractorRationales: {
      A: "Incorrect (DA-2): Deploying a separate sentiment microservice adds unnecessary infrastructure and still omits the troubleshooting history and root cause.",
      B: "Incorrect (DA-6): Sending a bare reason code forces Tier-2 specialists to reconstruct context from scratch.",
      C: "Correct: A structured escalation brief conveys exactly the verified facts, actions tried, and decision needed by the human reviewer.",
      D: "Incorrect (DA-7): Dumping raw untruncated HTTP payloads buries key facts in noise instead of giving an actionable summary.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      A: "MIS-ORCH-01",
      B: "MIS-ORCH-01",
      D: "MIS-DECOMP-01",
    },
    primaryConceptId: "d1.workflows.structured_human_handoff",
    secondaryConceptIds: ["d1.workflows.multi_concern_decomposition"],
    taskStatementId: "1.4",
    examDomain: "D1",
    sourceRefs: ["https://www.anthropic.com/engineering/building-effective-agents"],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-1-4-04",
    correctOption: "A",
    winningRationale:
      "In the Claude Agent SDK, allowedTools auto-approves matching calls without removing unlisted tools from the agent's surface area. Unlisted tools fall through to permissionMode and canUseTool—where returning allow permits cancel_appointment unconditionally.",
    distractorRationales: {
      A: "Correct: Hard restrictions require disallowedTools or deny rules paired with permissionMode: 'dontAsk', never allowedTools alone.",
      B: "Incorrect (DA-4): .claude/allowlist.json is not a recognized Claude Code configuration file.",
      C: "Incorrect (DA-4): Duplicating entries in allowedTools has zero security effect.",
      D: "Incorrect (DA-1): A prompt warning cannot block a tool exposed behind an allow-all permission callback.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      B: "MIS-HOOK-02",
      C: "MIS-HOOK-02",
      D: "MIS-HOOK-01",
    },
    primaryConceptId: "d1.workflows.programmatic_prerequisite_gates",
    secondaryConceptIds: ["d1.hooks.deterministic_vs_probabilistic_enforcement"],
    taskStatementId: "1.4",
    examDomain: "D1",
    sourceRefs: [
      "https://code.claude.com/docs/en/agent-sdk/permissions",
      "https://code.claude.com/docs/en/agent-sdk/typescript",
    ],
    verifiedAt: "2026-12-21",
  },
];
