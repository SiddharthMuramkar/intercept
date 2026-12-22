import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-5-2-01",
    correctOption: "B",
    winningRationale:
      "An explicit request for a human agent must be honored immediately without first forcing investigation or self-service steps, accompanied by a structured handoff packet containing known context.",
    distractorRationales: {
      A: "Incorrect (DA-3): Requiring repeated demands delays an explicit user preference and creates unnecessary friction.",
      B: "Correct: Explicit human-agent requests trigger immediate escalation with structured context handoff.",
      C: "Incorrect (DA-3): Sentiment is an unreliable proxy and never overrides an explicit human-agent request.",
      D: "Incorrect (DA-1): Deflecting an explicit human request back into self-service violates Task 5.2 escalation discipline.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      A: "MIS-ESC-01",
      C: "MIS-ESC-01",
      D: "MIS-ESC-01",
    },
    primaryConceptId: "d5.escalation.explicit_human_and_policy_triggers",
    secondaryConceptIds: ["d5.escalation.unreliable_proxy_rejection"],
    taskStatementId: "5.2",
    examDomain: "D5",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-test-5-2-02",
    correctOption: "C",
    winningRationale:
      "Frustration on a straightforward, policy-covered issue should be acknowledged empathetically while offering the concrete resolution (escalating only if the user reiterates wanting a human). Conversely, any policy gap or exception must escalate fail-closed even if the user is polite.",
    distractorRationales: {
      A: "Incorrect (DA-3): Auto-escalating frustrated users on routine covered issues wastes human capacity without trying to help.",
      B: "Incorrect (DA-6): Inventing an undocumented charter waiver silently creates unauthorized financial liability instead of escalating a policy gap.",
      C: "Correct: Matches CCAR-F Task 5.2 exactly—acknowledge frustration + resolve covered issues, escalate policy gaps regardless of tone.",
      D: "Incorrect (DA-3): Routing purely on tone misclassifies both angry routine tickets and polite policy exceptions.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      A: "MIS-ESC-02",
      B: "MIS-ESC-02",
      D: "MIS-ESC-01",
    },
    primaryConceptId: "d5.escalation.frustration_vs_solvable_resolution",
    secondaryConceptIds: ["d5.escalation.explicit_human_and_policy_triggers"],
    taskStatementId: "5.2",
    examDomain: "D5",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://platform.claude.com/docs/en/test-and-evaluate/develop-tests",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-test-5-2-03",
    correctOption: "D",
    winningRationale:
      "Both sentiment scores and raw self-reported model confidence numbers are uncalibrated proxies for case complexity and policy risk. Explicit escalation criteria paired with few-shot examples demonstrating escalate-vs-resolve boundaries eliminate both failure classes.",
    distractorRationales: {
      A: "Incorrect (DA-3): Shifting thresholds on flawed proxies still allows high-confidence policy hallucinations and unnecessary anger-based escalations.",
      B: "Incorrect (DA-3): Changing a 1–10 scale to 0.0–1.0 does not calibrate ungrounded self-reported confidence.",
      C: "Incorrect (DA-1): A generic warning line cannot fix a deterministic routing gate still keyed to sentiment scores.",
      D: "Correct: Explicit escalation criteria with few-shot examples directly define when to resolve autonomously versus escalate fail-closed.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-ESC-01",
      B: "MIS-ESC-01",
      C: "MIS-ESC-02",
    },
    primaryConceptId: "d5.escalation.unreliable_proxy_rejection",
    secondaryConceptIds: ["d5.escalation.explicit_human_and_policy_triggers"],
    taskStatementId: "5.2",
    examDomain: "D5",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-test-5-2-04",
    correctOption: "A",
    winningRationale:
      "When a lookup returns multiple matching entities, the agent must ask for additional disambiguating identifiers rather than picking via heuristics or exposing other customers' financial details.",
    distractorRationales: {
      A: "Correct: Requesting extra identifiers resolves entity ambiguity safely without heuristic guessing or data leakage.",
      B: "Incorrect (DA-5): Heuristic selection (most recent timestamp) risks reading or modifying the wrong partner account.",
      C: "Incorrect (DA-6): Showing balances from all four accounts leaks confidential data across unrelated customers.",
      D: "Incorrect (DA-5): Escalating without first asking a simple clarifying question wastes human support capacity on an easily resolved lookup.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      B: "MIS-ESC-01",
      C: "MIS-ESC-01",
      D: "MIS-ESC-02",
    },
    primaryConceptId: "d5.escalation.ambiguous_entity_disambiguation",
    secondaryConceptIds: ["d5.escalation.explicit_human_and_policy_triggers"],
    taskStatementId: "5.2",
    examDomain: "D5",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons",
    ],
    verifiedAt: "2026-12-22",
  },
];
