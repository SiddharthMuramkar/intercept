import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

/**
 * Server-only Answer Keys & Distractor Metadata — Exam Scenario 1:
 * Customer Support Resolution Agent.
 * Strictly isolated from client bundles (ADR-0006).
 */
export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-drill-s1-01",
    correctOption: "A",
    winningRationale:
      "When stop_reason equals 'max_tokens', any trailing tool_use block may be truncated mid-JSON and must never be dispatched. Driving the loop directly off stop_reason prevents executing malformed credits while continuing normally on 'tool_use' and finishing cleanly on 'end_turn'.",
    distractorRationales: {
      A: "Correct: Checking stop_reason distinguishes complete 'tool_use' requests from truncated 'max_tokens' responses and genuine 'end_turn' completion.",
      B: "Incorrect (DA-6): Silently substituting zero defaults masks a truncated credit request and can persist corrupted financial records.",
      C: "Incorrect (DA-1): Prompting Claude to stay brief cannot guarantee output-token truncation will never happen on large outage payloads.",
      D: "Incorrect (DA-1): Scanning assistant prose for apologies or warnings misuses natural language as a control signal instead of response.stop_reason.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      B: "MIS-ERR-01",
      C: "MIS-LOOP-01",
      D: "MIS-LOOP-01",
    },
    primaryConceptId: "d1.loop.stop_reason_control",
    secondaryConceptIds: ["d1.loop.termination_antipatterns"],
    taskStatementId: "1.1",
    examDomain: "D1",
    sourceRefs: [
      "https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s1-02",
    correctOption: "C",
    winningRationale:
      "Hardcoding a fixed tool sequence forces simple transfer queries through unnecessary calls while blocking adaptive follow-ups on complex faults. In an agentic loop, Claude chooses tools dynamically turn by turn from live complaint context and prior tool results.",
    distractorRationales: {
      A: "Incorrect (DA-7): Expanding a rigid prefetch list multiplies latency and context waste on simple questions while still missing unexpected follow-up tools.",
      B: "Incorrect (DA-2): Regex decision trees are brittle and cannot adapt tool selection mid-investigation when fault history exposes a new lead.",
      C: "Correct: Model-driven dynamic tool selection adapts both depth and branching based on each homeowner complaint and observed tool results.",
      D: "Incorrect (DA-6): Dropping diagnostic tools forces generic policy replies without verifying live inverter state or installer coverage.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      A: "MIS-DECOMP-01",
      B: "MIS-TOOL-01",
      D: "MIS-ERR-01",
    },
    primaryConceptId: "d1.loop.dynamic_tool_selection",
    secondaryConceptIds: ["d1.loop.stop_reason_control"],
    taskStatementId: "1.1",
    examDomain: "D1",
    sourceRefs: [
      "https://www.anthropic.com/engineering/building-effective-agents",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s1-03",
    correctOption: "B",
    winningRationale:
      "Mandatory compliance steps such as identity verification and receipt validation cannot rely on probabilistic prompt compliance. A deterministic state gate in code guarantees issue_store_credit cannot execute until prerequisites pass.",
    distractorRationales: {
      A: "Incorrect (DA-1): Repeating rules with XML tags and negative examples improves likelihood but retains a non-zero failure rate on mandatory business controls.",
      B: "Correct: Programmatic prerequisite gating blocks unverified credit issuance deterministically regardless of model wording or prompt length.",
      C: "Incorrect (DA-1): A second LLM reviewing prose after the fact neither guarantees compliance nor deterministically prevents the tool call itself.",
      D: "Incorrect (DA-1): Parsing a self-printed 'VERIFIED=TRUE' token trusts model text rather than authoritative verification state from backend checks.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-HOOK-01",
      C: "MIS-HOOK-01",
      D: "MIS-LOOP-01",
    },
    primaryConceptId: "d1.workflows.programmatic_prerequisite_gates",
    secondaryConceptIds: ["d1.hooks.deterministic_vs_probabilistic_enforcement"],
    taskStatementId: "1.4",
    examDomain: "D1",
    sourceRefs: [
      "https://www.anthropic.com/engineering/building-effective-agents",
      "https://code.claude.com/docs/en/agent-sdk/hooks",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s1-04",
    correctOption: "D",
    winningRationale:
      "Multi-concern tickets contain independent inquiries across warranty, billing, and fulfillment. Decomposing them into separate parallel lookups and returning one unified response covering every concern prevents dropped requests and unnecessary round-trips.",
    distractorRationales: {
      A: "Incorrect (DA-6): Dropping two valid requests forces poor subscriber experience and leaves billing and shipping defects unresolved.",
      B: "Incorrect (DA-7): Fetching unrelated firmware and inventory histories via a mega-tool bloats context and degrades routing accuracy.",
      C: "Incorrect (DA-7): Serializing independent checks adds unnecessary multi-turn latency when warranty, billing, and fulfillment reads can run concurrently.",
      D: "Correct: Parallelizing independent checks and synthesizing explicit per-concern outcomes resolves the entire ticket accurately in fewer turns.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-ERR-01",
      B: "MIS-TOOL-05",
      C: "MIS-ORCH-02",
    },
    primaryConceptId: "d1.workflows.multi_concern_decomposition",
    secondaryConceptIds: ["d1.subagents.parallel_turn_fanout"],
    taskStatementId: "1.4",
    examDomain: "D1",
    sourceRefs: [
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use",
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s1-05",
    correctOption: "A",
    winningRationale:
      "Because desk specialists have no access to the automated chat transcript, an effective handoff must deliver a concise, structured dossier carrying exact IDs, chronological facts, actions already attempted, policy trigger, and the open customer request.",
    distractorRationales: {
      A: "Correct: Structured handoff fields let human specialists take immediate action without making passengers repeat already-verified details.",
      B: "Incorrect (DA-6): Sending only an error code and final utterance strips all prior investigation context that the desk agent cannot look up.",
      C: "Incorrect (DA-7): Dumping raw API JSON and failed retries forces specialists to wade through noise rather than surfacing verified claim state.",
      D: "Incorrect (DA-5): Offloading summarization onto the passenger shifts system responsibility onto the customer and risks inaccurate IDs.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      B: "MIS-ERR-01",
      C: "MIS-CTX-02",
      D: "MIS-ESC-01",
    },
    primaryConceptId: "d1.workflows.structured_human_handoff",
    secondaryConceptIds: ["d5.context.pinned_case_facts_block"],
    taskStatementId: "1.4",
    examDomain: "D1",
    sourceRefs: [
      "https://www.anthropic.com/engineering/building-effective-agents",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s1-06",
    correctOption: "C",
    winningRationale:
      "An Agent SDK PreToolUse hook intercepts apply_courtesy_credit before the PMS API runs, letting deterministic code block any amount over $150 and redirect cleanly to supervisor escalation without disabling legitimate credits at or below $150.",
    distractorRationales: {
      A: "Incorrect (DA-4): Adding the tool to disallowedTools blocks legitimate credits under $150 as well, forcing unnecessary manual handling of routine requests.",
      B: "Incorrect (DA-5): PostToolUse runs only after execution completes, so an alert email cannot stop an unauthorized credit from posting to the PMS.",
      C: "Correct: PreToolUse evaluates tool input before side effects occur, enforcing the $150 ceiling deterministically while allowing compliant credits.",
      D: "Incorrect (DA-1): System-prompt language is probabilistic and cannot guarantee zero policy breaches when hard financial limits apply.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-HOOK-02",
      B: "MIS-HOOK-03",
      D: "MIS-HOOK-01",
    },
    primaryConceptId: "d1.hooks.pre_tool_policy_interception",
    secondaryConceptIds: ["d1.hooks.deterministic_vs_probabilistic_enforcement"],
    taskStatementId: "1.5",
    examDomain: "D1",
    sourceRefs: [
      "https://code.claude.com/docs/en/agent-sdk/hooks",
      "https://code.claude.com/docs/en/hooks",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s1-07",
    correctOption: "B",
    winningRationale:
      "PostToolUse fires immediately after a tool executes and before Claude reasons over its response, making it the clean deterministic layer for normalizing inconsistent timestamps, currency units, and status enums across legacy CRMs.",
    distractorRationales: {
      A: "Incorrect (DA-5): PreToolUse runs before the CRM responds, so it has no returned payload to normalize into a canonical schema.",
      B: "Correct: Normalizing heterogeneous payloads in PostToolUse guarantees consistent units and dates reach the model without risking arithmetic mistakes.",
      C: "Incorrect (DA-1): Asking the LLM to convert cents and epoch integers mentally on every turn is error-prone and wastes reasoning budget on deterministic formatting.",
      D: "Incorrect (DA-2): Re-platforming three legacy CRMs is massively disproportionate when an SDK normalization hook solves the interface mismatch cleanly.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-HOOK-03",
      C: "MIS-HOOK-01",
      D: "MIS-TOOL-01",
    },
    primaryConceptId: "d1.hooks.post_tool_output_normalization",
    secondaryConceptIds: ["d1.hooks.deterministic_vs_probabilistic_enforcement"],
    taskStatementId: "1.5",
    examDomain: "D1",
    sourceRefs: [
      "https://code.claude.com/docs/en/agent-sdk/hooks",
      "https://code.claude.com/docs/en/hooks",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s1-08",
    correctOption: "A",
    winningRationale:
      "Tool descriptions are the primary signal Claude relies on for tool selection, and contradictory system-prompt keyword directives override them. Clarifying non-overlapping schemas/boundaries and deleting the conflicting rule directly addresses the root cause.",
    distractorRationales: {
      A: "Correct: Fixing overlapping descriptions, defining explicit boundaries/examples, and removing the conflicting prompt instruction resolves misfires directly.",
      B: "Incorrect (DA-2): Adding a custom intent classifier over-engineers routing before fixing clearly broken tool descriptions and prompt contradictions.",
      C: "Incorrect (DA-7): Collapsing distinct actions into a free-form mega-tool worsens ambiguity and replaces schema validation with fragile regex parsing.",
      D: "Incorrect (DA-6): Rolling back erroneous mutations after the fact hides the routing defect instead of preventing incorrect calls upfront.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      B: "MIS-TOOL-01",
      C: "MIS-TOOL-02",
      D: "MIS-ERR-01",
    },
    primaryConceptId: "d2.tools.overlap_elimination_splitting",
    secondaryConceptIds: ["d2.tools.system_prompt_keyword_conflicts"],
    taskStatementId: "2.1",
    examDomain: "D2",
    sourceRefs: [
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools",
      "https://www.anthropic.com/engineering/writing-tools-for-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s1-09",
    correctOption: "D",
    winningRationale:
      "Structured MCP error payloads using isError: true alongside errorCategory, isRetryable, and actionable human-readable guidance let the agent retry transient outages appropriately while explaining expired PINs or policy blocks without wasted retries.",
    distractorRationales: {
      A: "Incorrect (DA-6): Returning isError: false hides the failure inside success semantics and strips the context needed to pick a recovery path.",
      B: "Incorrect (DA-6): Crashing the MCP server transport turns one recoverable locker error into a full support-session failure.",
      C: "Incorrect (DA-6): Blindly retrying five times wastes time on non-retryable validation or business errors like expired PINs while leaving text opaque.",
      D: "Correct: Signaling isError: true with errorCategory, isRetryable, and actionable guidance distinguishes transient outages from permanent user-action errors.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-TOOL-04",
      B: "MIS-ERR-01",
      C: "MIS-TOOL-03",
    },
    primaryConceptId: "d2.errors.mcp_is_error_signaling",
    secondaryConceptIds: ["d2.errors.structured_error_taxonomy"],
    taskStatementId: "2.2",
    examDomain: "D2",
    sourceRefs: [
      "https://modelcontextprotocol.io/specification/2026-07-28/server/tools",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s1-10",
    correctOption: "C",
    winningRationale:
      "A database query that executes cleanly and finds zero matching open invoices is a valid empty outcome, not an error. Returning isError: false with an empty array stops spurious retries and preserves isError: true for real access or network failures.",
    distractorRationales: {
      A: "Incorrect (DA-6): Keeping isError: true still misclassifies a healthy zero-balance lookup as a tool failure and skews error telemetry.",
      B: "Incorrect (DA-6): Masking genuine timeouts as empty arrays hides real outages and falsely tells customers they owe nothing.",
      C: "Correct: Valid empty responses carry isError: false with empty data, reserving isError: true strictly for execution, permission, or timeout failures.",
      D: "Incorrect (DA-1): Asking the prompt to ignore isError flags suppresses genuine backend failures alongside false zero-match errors.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-TOOL-04",
      B: "MIS-ERR-01",
      D: "MIS-TOOL-04",
    },
    primaryConceptId: "d2.errors.empty_result_vs_access_failure",
    secondaryConceptIds: ["d2.errors.mcp_is_error_signaling"],
    taskStatementId: "2.2",
    examDomain: "D2",
    sourceRefs: [
      "https://modelcontextprotocol.io/specification/2026-07-28/server/tools",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s1-11",
    correctOption: "B",
    winningRationale:
      "Giving a specialized subagent 19 tools degrades tool selection and invites cross-role misuse. Scoping it to 4–5 billing tools and swapping unconstrained http_fetch for a domain-validated lookup tightens both accuracy and security.",
    distractorRationales: {
      A: "Incorrect (DA-7): Leaving unauthorized tools attached while warning the prompt to ignore them still expands selection confusion and leaves security gaps.",
      B: "Correct: Least-privilege 4–5 tool scoping, constrained domain-validated replacements, and coordinator delegation protect reliability and boundaries.",
      C: "Incorrect (DA-5): Stripping every tool from subagents bottlenecks the coordinator and defeats specialized delegation.",
      D: "Incorrect (DA-7): Adding renamed aliases multiplies the choice space further without constraining permissions or inputs.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-TOOL-05",
      C: "MIS-ORCH-01",
      D: "MIS-TOOL-05",
    },
    primaryConceptId: "d2.distribution.role_scoped_toolsets",
    secondaryConceptIds: ["d2.distribution.constrained_tool_alternatives"],
    taskStatementId: "2.3",
    examDomain: "D2",
    sourceRefs: [
      "https://www.anthropic.com/engineering/writing-tools-for-agents",
      "https://code.claude.com/docs/en/agent-sdk/subagents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s1-12",
    correctOption: "D",
    winningRationale:
      "Progressive summarization trades precision for brevity, inevitably rounding invoice totals and dropping VIN characters. Pinning exact IDs, amounts, and dates inside an unsummarized structured block preserves fidelity through long disputes.",
    distractorRationales: {
      A: "Incorrect (DA-7): Compressing history more frequently accelerates rounding and loss of exact identifiers rather than preserving them.",
      B: "Incorrect (DA-1): Asking a summarizer prompt to preserve numbers helps probabilistically but still allows drift across repeated re-summarization passes.",
      C: "Incorrect (DA-6): Dropping history and forcing lessees to re-enter verified facts ruins continuity and introduces transcription risk.",
      D: "Correct: An unsummarized case-facts block injected each turn locks exact VINs, mileage, and invoice totals outside lossy compression.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CTX-01",
      B: "MIS-CTX-01",
      C: "MIS-CTX-01",
    },
    primaryConceptId: "d5.context.pinned_case_facts_block",
    secondaryConceptIds: ["d5.context.tool_output_trimming_and_summaries"],
    taskStatementId: "5.1",
    examDomain: "D5",
    sourceRefs: [
      "https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents",
      "https://platform.claude.com/docs/en/build-with-claude/compaction",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s1-13",
    correctOption: "A",
    winningRationale:
      "CCAR-F v1.2 Task 5.1 specifically covers trimming verbose tool outputs, applying sliding windows over conversation history and retrieved results, and accounting for context consumed by tool definitions. Combining all three restores reasoning headroom.",
    distractorRationales: {
      A: "Correct: Trimming outputs, windowing stale snapshots while pinning core facts, and scoping tool definitions directly cut noise and schema overhead.",
      B: "Incorrect (DA-7): Larger windows still suffer attention dilution when stale raw snapshots and irrelevant schemas dominate the prompt.",
      C: "Incorrect (DA-7): Placing 40 unheadered dumps in the system prompt worsens position decay and wastes tokens on every subsequent turn.",
      D: "Incorrect (DA-2): Encoding redundant JSON as base64 obscures meaning from the model while keeping useless payload volume in context.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-CTX-02",
      C: "MIS-CTX-02",
      D: "MIS-CTX-02",
    },
    primaryConceptId: "d5.context.sliding_windows_and_tool_overhead",
    secondaryConceptIds: ["d5.context.tool_output_trimming_and_summaries"],
    taskStatementId: "5.1",
    examDomain: "D5",
    sourceRefs: [
      "https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s1-14",
    correctOption: "B",
    winningRationale:
      "Sentiment scores and raw self-reported 1–10 confidence ratings are unreliable proxies that delay calm explicit human requests and miss silent policy gaps. Explicit deterministic triggers plus thresholds calibrated against labeled examples fix both gaps cleanly.",
    distractorRationales: {
      A: "Incorrect (DA-3): Tuning or ensembling sentiment models still measures tone rather than explicit human requests or undocumented policy exceptions.",
      B: "Correct: Rejecting uncalibrated proxies in favor of explicit human-request, policy-gap, and labeled validation-calibrated triggers solves both audit failures.",
      C: "Incorrect (DA-3): Raising an uncalibrated self-reported confidence cutoff fails to catch confident hallucinations on undocumented statutory waivers.",
      D: "Incorrect (DA-3): Auto-escalating on frustration keywords floods specialist queues with solvable self-service W-2 questions.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      A: "MIS-ESC-01",
      C: "MIS-ESC-01",
      D: "MIS-ESC-02",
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
    itemId: "item-drill-s1-15",
    correctOption: "C",
    winningRationale:
      "When a lookup returns multiple candidate policyholders, heuristic selection risks leaking or mutating the wrong household's financial data. The agent must withhold private details and ask for an additional identifier to disambiguate cleanly.",
    distractorRationales: {
      A: "Incorrect (DA-3): Guessing based on historical claim frequency is an unreliable heuristic that still risks disclosing another household's records.",
      B: "Incorrect (DA-6): Reading out all three records leaks personally identifiable information for two unverified customers immediately.",
      C: "Correct: Requesting a policy number, email, or date of birth resolves duplicate matches safely without disclosing other customers' data.",
      D: "Incorrect (DA-6): Terminating the session immediately turns a routine household name collision into an avoidable dead end.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      A: "MIS-ESC-01",
      B: "MIS-ESC-01",
      D: "MIS-ERR-01",
    },
    primaryConceptId: "d5.escalation.ambiguous_entity_disambiguation",
    secondaryConceptIds: ["d5.escalation.explicit_human_and_policy_triggers"],
    taskStatementId: "5.2",
    examDomain: "D5",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-22",
  },
];
