import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

const EXAM_GUIDE_V1_2 =
  "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf";

export const itemKeys: readonly AssessmentItemKey[] = [
  // ==========================================================================
  // S1 — typeB-half1 (10 items: 3 D1, 2 D2, 2 D3, 2 D4, 1 D5)
  // Keys: B, D, A, C, B, A, D, C, A, D
  // ==========================================================================
  {
    itemId: "item-mock-s1-h1-01",
    correctOption: "B",
    winningRationale:
      'SolisGrid\'s exit condition inspects `prose.length > 0`, which triggers prematurely whenever Claude accompanies a `tool_use` block with polite customer prose. Checking `res.stop_reason` ("tool_use" to execute tools, "end_turn" to finish) is the authoritative Messages API contract.',
    distractorRationales: {
      A: 'Incorrect (DA-1): Natural-language sentinel parsing ("COMPLETE") and prompt bans on prose carry non-zero failure rates and still break when prose accompanies tools.',
      B: 'Correct: Branching on `res.stop_reason` executes every requested tool call on "tool_use" turns and stops only when Claude genuinely emits "end_turn".',
      C: "Incorrect (DA-7): Hardcoding `turn < 3` as the normal stopping rule truncates legitimate multi-step inverter diagnostics and strips useful context.",
      D: 'Incorrect (DA-4): Splitting parallel `tool_result` blocks across individual user messages with trailing "continue" text breaks immediate-next-turn pairing and inhibits parallel calling.',
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-LOOP-01",
      C: "MIS-LOOP-01",
      D: "MIS-LOOP-02",
    },
    primaryConceptId: "d1.loop.stop_reason_control",
    secondaryConceptIds: ["d1.loop.termination_antipatterns"],
    taskStatementId: "1.1",
    examDomain: "D1",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s1-h1-02",
    correctOption: "D",
    winningRationale:
      "Harborline's 19% skip rate demonstrates that prompt guidance cannot guarantee financial ordering invariants. Blocking downstream shipment and credit calls in application code until `verify_member_identity` stores a verified member ID provides 100% deterministic enforcement.",
    distractorRationales: {
      A: "Incorrect (DA-1): Emphatic uppercase wording improves compliance probabilistically but leaves a non-zero breach rate on financial credit actions.",
      B: "Incorrect (DA-1): Few-shot transcripts guide behavior but cannot deterministically prevent a model from jumping straight to credit issuance.",
      C: "Incorrect (DA-2): Unlocking all tools blindly on turn two ignores whether `verify_member_identity` actually succeeded and adds an unnecessary classifier layer.",
      D: "Correct: A programmatic state gate blocks both downstream tools until session state records a verified member ID returned by `verify_member_identity`.",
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
      EXAM_GUIDE_V1_2,
      "https://code.claude.com/docs/en/agent-sdk/hooks",
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s1-h1-03",
    correctOption: "A",
    winningRationale:
      "Crestline's three MCP backends emit conflicting date and status encodings after execution. A `PostToolUse` hook deterministically transforms those heterogeneous payloads into canonical UTC ISO-8601 dates and unified labels before Claude reasons over them.",
    distractorRationales: {
      A: "Correct: `PostToolUse` executes right after tool invocation, normalizing Unix epochs, offset strings, and numeric codes consistently before entering model context.",
      B: "Incorrect (DA-5): `PreToolUse` runs before a tool executes, so it cannot inspect or transform backend response payloads.",
      C: "Incorrect (DA-1): Mental epoch-to-date conversion in prose wastes reasoning tokens and introduces probabilistic off-by-one time-zone errors.",
      D: "Incorrect (DA-6): Escalating every mismatched format stalls solvable warranty lookups instead of normalizing outputs deterministically.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      B: "MIS-HOOK-03",
      C: "MIS-HOOK-01",
      D: "MIS-ESC-02",
    },
    primaryConceptId: "d1.hooks.post_tool_output_normalization",
    secondaryConceptIds: ["d1.hooks.deterministic_vs_probabilistic_enforcement"],
    taskStatementId: "1.5",
    examDomain: "D1",
    sourceRefs: [EXAM_GUIDE_V1_2, "https://code.claude.com/docs/en/agent-sdk/hooks"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s1-h1-04",
    correctOption: "C",
    winningRationale:
      "Northbay's 24% misrouting stems from a catch-all mutating tool, overlapping lookup names, and conflicting keyword rules in the system prompt. Splitting generic contracts, sharpening names and descriptions, and auditing conflicting prompt hints fixes the root cause directly.",
    distractorRationales: {
      A: "Incorrect (DA-2): Adding a custom keyword proxy before fixing overlapping schemas papers over root interface ambiguity with brittle infrastructure.",
      B: "Incorrect (DA-1): Piling extra keyword rules into the system prompt exacerbates the very prompt-override conflict causing misrouted calls.",
      C: "Correct: Purpose-specific tool contracts, distinct descriptions with usage boundaries, and clean system-prompt wording remove routing ambiguity at the source.",
      D: "Incorrect (DA-7): Merging three tools into one untyped command string worsens selection safety and invites unintended autopay mutations.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      A: "MIS-TOOL-01",
      B: "MIS-TOOL-02",
      D: "MIS-TOOL-02",
    },
    primaryConceptId: "d2.tools.overlap_elimination_splitting",
    secondaryConceptIds: [
      "d2.tools.rich_tool_descriptions",
      "d2.tools.system_prompt_keyword_conflicts",
    ],
    taskStatementId: "2.1",
    examDomain: "D2",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools",
      "https://www.anthropic.com/engineering/writing-tools-for-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s1-h1-05",
    correctOption: "B",
    winningRationale:
      "Meadowlark's identical `Operation failed` payload prevents the agent from distinguishing a permanent policy block from a transient ERP timeout. Returning `isError: true` with `errorCategory`, `isRetryable`, and a readable reason enables targeted retries and honest policy responses.",
    distractorRationales: {
      A: "Incorrect (DA-6): Masking permanent business denials as HTTP 200 retryable text wastes turns hammering an expired return window.",
      B: "Correct: Signaling `isError: true` plus structured `errorCategory` and `isRetryable` lets the agent retry ERP timeouts and immediately explain closed return windows.",
      C: "Incorrect (DA-6): Returning `isError: false` hides a failed action as success, and crashing the server destroys unrelated active sessions.",
      D: "Incorrect (DA-4): Exposing raw stack traces leaks internals and asks the model to guess retry semantics instead of reading explicit flags.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-TOOL-03",
      C: "MIS-TOOL-04",
      D: "MIS-TOOL-03",
    },
    primaryConceptId: "d2.errors.structured_error_taxonomy",
    secondaryConceptIds: ["d2.errors.mcp_is_error_signaling"],
    taskStatementId: "2.2",
    examDomain: "D2",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://modelcontextprotocol.io/specification/2026-07-28/server/tools",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s1-h1-06",
    correctOption: "A",
    winningRationale:
      "CCAR-F v1.2 Task 3.1 establishes the enforcement triad: `CLAUDE.md` carries style preferences, Claude Code settings `deny` rules enforce hard prohibitions (no `rm -rf` or `.env.production` reads), and hooks execute mandatory actions (`pnpm test:policy`) after every matching edit.",
    distractorRationales: {
      A: "Correct: Each requirement maps to its native mechanism—preference to `CLAUDE.md`, prohibition to settings `deny`, and must-run action to a `PostToolUse` hook.",
      B: "Incorrect (DA-1): Putting hard prohibitions or mandatory tests inside `CLAUDE.md` leaves them as advisory prompt text with non-zero skip risk.",
      C: "Incorrect (DA-4): Settings `deny` rules block actions rather than running test commands, and `PreToolUse` is not where coding style preferences live.",
      D: "Incorrect (DA-4): `.claude/enforcement.json` is a fabricated configuration file that Claude Code does not recognize.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      B: "MIS-CC-02",
      C: "MIS-CC-02",
      D: "MIS-CC-03",
    },
    primaryConceptId: "d3.config.enforcement_triad_selection",
    secondaryConceptIds: ["d3.config.settings_permission_rules"],
    taskStatementId: "3.1",
    examDomain: "D3",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://code.claude.com/docs/en/memory",
      "https://code.claude.com/docs/en/permissions",
      "https://code.claude.com/docs/en/hooks",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s1-h1-07",
    correctOption: "D",
    winningRationale:
      "Because SolisGrid's adapter files are scattered across three packages at varying paths, `.claude/rules/mcp-adapters.md` with YAML `paths:` globs loads idempotency rules automatically whenever matching adapter files are touched while keeping React component edits lean.",
    distractorRationales: {
      A: "Incorrect (DA-7): Dumping specialized adapter rules into root `CLAUDE.md` loads irrelevant instructions on every frontend task and relies on model filtering.",
      B: "Incorrect (DA-5): `~/.claude/rules/` is personal and excluded from VCS, so teammates cloning the repository never receive those adapter standards.",
      C: "Incorrect (DA-7): On-demand skills require manual invocation, losing automatic path-based enforcement across scattered packages.",
      D: 'Correct: Project-level `.claude/rules/` with `paths: ["**/adapters/*.tool.ts"]` targets scattered directories conditionally and saves context on unrelated files.',
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CC-05",
      B: "MIS-CC-01",
      C: "MIS-CC-05",
    },
    primaryConceptId: "d3.rules.path_glob_frontmatter",
    secondaryConceptIds: [
      "d3.rules.scattered_file_targeting",
      "d3.rules.conditional_context_efficiency",
    ],
    taskStatementId: "3.3",
    examDomain: "D3",
    sourceRefs: [EXAM_GUIDE_V1_2, "https://code.claude.com/docs/en/memory"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s1-h1-08",
    correctOption: "C",
    winningRationale:
      "Crestline's 64% dismissal rate stems from ambiguous 'be conservative' phrasing. Concrete categorical report-vs-skip rules paired with anchored severity definitions give the QA reviewer unambiguous boundaries separating true policy violations from benign tone variation.",
    distractorRationales: {
      A: "Incorrect (DA-1): Repeating vague confidence slogans does not define which specific transcript behaviors count as reportable policy breaches.",
      B: "Incorrect (DA-3): Raw self-reported 1–10 confidence scores are poorly calibrated proxies and routinely suppress real violations or pass confident false alarms.",
      C: "Correct: Explicit categorical criteria and concrete severity anchors calibrate precision directly without hiding true compliance defects.",
      D: "Incorrect (DA-7): Majority voting over the same ambiguous prompt multiplies compute cost and suppresses intermittent genuine violations.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      A: "MIS-PROMPT-01",
      B: "MIS-ESC-01",
      D: "MIS-REVIEW-01",
    },
    primaryConceptId: "d4.prompting.explicit_report_skip_criteria",
    secondaryConceptIds: ["d4.prompting.code_anchored_severity_tiers"],
    taskStatementId: "4.1",
    examDomain: "D4",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s1-h1-09",
    correctOption: "A",
    winningRationale:
      'Marking `outage_started_at` and `router_serial` non-null `required` forces Claude to satisfy JSON Schema syntax by inventing data missing from sparse complaints. Making absent-prone fields nullable/optional and adding an `"unclear"` category stops fabrication cleanly.',
    distractorRationales: {
      A: 'Correct: Nullable optional fields and an explicit "unclear" enum value let Claude represent missing or ambiguous email evidence faithfully without inventing placeholder values.',
      B: "Incorrect (DA-6): Retrying when source emails genuinely omit timestamps or serial numbers cannot conjure real facts and encourages hallucination.",
      C: 'Incorrect (DA-1): Switching `tool_choice` to "auto" drops guaranteed structured output while still coercing fabrication whenever the tool is called.',
      D: "Incorrect (DA-7): Abandoning JSON Schema loses structural guarantees and explicitly invites guesswork on missing serial identifiers.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-VALID-01",
      C: "MIS-TOOL-06",
      D: "MIS-SCHEMA-02",
    },
    primaryConceptId: "d4.schema.nullable_anti_fabrication",
    secondaryConceptIds: ["d4.schema.extensible_ambiguity_enums"],
    taskStatementId: "4.3",
    examDomain: "D4",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://platform.claude.com/docs/en/build-with-claude/structured-outputs",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s1-h1-10",
    correctOption: "D",
    winningRationale:
      "Rolling summaries soften exact booking IDs, dollar differentials like $342.80, and travel dates. Maintaining an unsummarized 'case facts' block injected each turn alongside compressed history preserves exact transactional fidelity over 30+ turns.",
    distractorRationales: {
      A: "Incorrect (DA-7): Summarizing even more frequently compounds lossy paraphrase drift across booking codes and fare amounts.",
      B: "Incorrect (DA-7): A 400-token sliding window drops early-turn booking IDs and stated expectations entirely after just a few messages.",
      C: "Incorrect (DA-1): Asking a lossy summarizer to 'be careful with numbers' remains probabilistic and still drops exact figures across multi-pass compaction.",
      D: "Correct: Pinning critical IDs, amounts, dates, and expectations outside summarization keeps exact values verbatim on every turn.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CTX-01",
      B: "MIS-CTX-02",
      C: "MIS-CTX-01",
    },
    primaryConceptId: "d5.context.pinned_case_facts_block",
    secondaryConceptIds: ["d5.context.tool_output_trimming_and_summaries"],
    taskStatementId: "5.1",
    examDomain: "D5",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://platform.claude.com/docs/en/build-with-claude/context-windows",
      "https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents",
    ],
    verifiedAt: "2026-12-22",
  },

  // ==========================================================================
  // S1 — typeB-half2 (10 items: 3 D1, 1 D2, 2 D3, 2 D4, 2 D5)
  // Keys: C, B, D, A, C, D, B, A, C, B
  // ==========================================================================
  {
    itemId: "item-mock-s1-h2-01",
    correctOption: "C",
    winningRationale:
      "Multi-concern customer inquiries require explicit decomposition into separate work items so independent investigations run concurrently against shared account context before producing one coherent response addressing every concern.",
    distractorRationales: {
      A: "Incorrect (DA-6): Pushing work back onto the shopper to open three separate chats destroys first-contact resolution and user experience.",
      B: "Incorrect (DA-1): Forcing one billing tool first fails to decompose the roaming and eSIM concerns explicitly and risks silently dropping them.",
      C: "Correct: Decomposing compound tickets into distinct items, investigating independent checks in parallel, and unifying the summary ensures nothing is dropped.",
      D: "Incorrect (DA-7): A monolithic multi-mutation tool couples unrelated telecom operations, weakens error isolation, and violates focused tool design.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-TOOL-06",
      D: "MIS-TOOL-02",
    },
    primaryConceptId: "d1.workflows.multi_concern_decomposition",
    secondaryConceptIds: ["d1.subagents.parallel_turn_fanout"],
    taskStatementId: "1.4",
    examDomain: "D1",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s1-h2-02",
    correctOption: "B",
    winningRationale:
      "Because Cedarbrook's Tier-2 specialists cannot view the agent conversation transcript, handoffs must carry a compact, structured dossier—verified IDs, root cause, disputed sum, policy status, and recommended next step—so humans can act immediately.",
    distractorRationales: {
      A: "Incorrect (DA-7): Dumping unedited raw JSON tool logs buries key facts and forces specialists to parse internal payloads manually.",
      B: "Correct: A structured handoff payload gives transcript-less specialists verified details, root cause, exact amounts, and a concrete action recommendation.",
      C: "Incorrect (DA-3): Passing only an angry message and sentiment score leaves out booking codes, policy checks, and refund amounts completely.",
      D: "Incorrect (DA-6): Summarizing only the last two turns drops early verified facts and internal evidence needed to finish the dispute.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      A: "MIS-CTX-02",
      C: "MIS-ESC-01",
      D: "MIS-CTX-01",
    },
    primaryConceptId: "d1.workflows.structured_human_handoff",
    secondaryConceptIds: ["d5.context.pinned_case_facts_block"],
    taskStatementId: "1.4",
    examDomain: "D1",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s1-h2-03",
    correctOption: "D",
    winningRationale:
      "Meadowlark's weekly audit breaches prove prompt instructions fail under persuasive user input. A `PreToolUse` hook intercepts `process_refund` before execution, deterministically blocks amounts over $500, and redirects the agent to `escalate_to_human`.",
    distractorRationales: {
      A: "Incorrect (DA-5): `PostToolUse` executes only after the refund has already been issued, turning a financial guardrail into an after-the-fact Slack alert.",
      B: "Incorrect (DA-1): Few-shot examples lower violation frequency but still allow persuasive exceptions to slip through.",
      C: "Incorrect (DA-1): Stronger wording in prompts remains probabilistic and cannot guarantee zero breaches on a $500 monetary policy cap.",
      D: "Correct: `PreToolUse` inspects tool arguments prior to execution, blocking disallowed refunds deterministically and redirecting cleanly to human escalation.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-HOOK-03",
      B: "MIS-HOOK-01",
      C: "MIS-HOOK-01",
    },
    primaryConceptId: "d1.hooks.pre_tool_policy_interception",
    secondaryConceptIds: ["d1.hooks.deterministic_vs_probabilistic_enforcement"],
    taskStatementId: "1.5",
    examDomain: "D1",
    sourceRefs: [EXAM_GUIDE_V1_2, "https://code.claude.com/docs/en/agent-sdk/hooks"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s1-h2-04",
    correctOption: "A",
    winningRationale:
      "Harborline's tool conflates a legitimate zero-match query with an expired database permission error. Returning `isError: false` with an empty list for valid empty results reserves `isError: true` for real non-retryable access failures.",
    distractorRationales: {
      A: "Correct: Distinguishing valid empty matches (`isError: false`, `vouchers: []`) from permission failures (`isError: true`, `isRetryable: false`) prevents both silent hiding and wasted retries.",
      B: "Incorrect (DA-6): Returning `isError: false` on expired permissions hides a real backend outage as 'customer has no coupons.'",
      C: "Incorrect (DA-6): Flagging valid empty lookups as `isError: true` triggers pointless retries whenever a normal shopper lacks vouchers.",
      D: "Incorrect (DA-4): Expired permission errors are not transient; marking `isRetryable: true` causes repeated guaranteed failures.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      B: "MIS-TOOL-04",
      C: "MIS-TOOL-04",
      D: "MIS-TOOL-03",
    },
    primaryConceptId: "d2.errors.empty_result_vs_access_failure",
    secondaryConceptIds: ["d2.errors.structured_error_taxonomy"],
    taskStatementId: "2.2",
    examDomain: "D2",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://modelcontextprotocol.io/specification/2026-07-28/server/tools",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s1-h2-05",
    correctOption: "C",
    winningRationale:
      "Replaying 4,000-line trace logs inline pollutes the active coding window. Configuring `context: fork` in `SKILL.md` isolates verbose execution in a sub-agent, while `allowed-tools` enforces read-only tools and `argument-hint` prompts for `<ticket-id>`.",
    distractorRationales: {
      A: "Incorrect (DA-7): Putting a task-specific trace workflow in always-loaded root `CLAUDE.md` bloats every unrelated session permanently.",
      B: "Incorrect (DA-4): `auto-compact` and `read-only` are not the documented `SKILL.md` frontmatter controls for isolating a skill or restricting its tools.",
      C: "Correct: `context: fork`, scoped `allowed-tools`, and `argument-hint` isolate verbose output, keep inspection read-only, and clarify the required parameter.",
      D: "Incorrect (DA-1): Prose warnings inside `SKILL.md` neither isolate trace logs from main context nor enforce read-only tool boundaries.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CC-04",
      B: "MIS-CC-03",
      D: "MIS-CC-04",
    },
    primaryConceptId: "d3.skills.frontmatter_isolation_controls",
    secondaryConceptIds: ["d3.skills.ondemand_skills_vs_claude_md"],
    taskStatementId: "3.2",
    examDomain: "D3",
    sourceRefs: [EXAM_GUIDE_V1_2, "https://code.claude.com/docs/en/skills"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s1-h2-06",
    correctOption: "D",
    winningRationale:
      "Task 3.6 v1.2 explicitly covers `--max-turns` and `--max-budget-usd` to bound runaway unattended CI runs, plus `--append-system-prompt` to layer custom guidance without wiping Claude Code's built-in system instructions (unlike `--system-prompt`, which replaces them).",
    distractorRationales: {
      A: "Incorrect (DA-4): `--system-prompt` replaces default instructions instead of appending to them, and `CLAUDE_MAX_RUNTIME` is a fabricated variable.",
      B: "Incorrect (DA-4): `--batch` and `--replace-system-prompt` are non-existent CLI flags for Claude Code.",
      C: "Incorrect (DA-1): Dropping `-p` causes CI to hang waiting for TTY input, and `REVIEW.md` is advisory code-review context rather than a hard turn/spend cap.",
      D: "Correct: `claude -p` paired with `--max-turns`, `--max-budget-usd`, and `--append-system-prompt` bounds runaway spend/loops while preserving built-in behavior.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-CI-02",
      B: "MIS-CI-01",
      C: "MIS-CI-01",
    },
    primaryConceptId: "d3.ci.turn_and_budget_caps",
    secondaryConceptIds: ["d3.ci.system_prompt_flags_and_review_md"],
    taskStatementId: "3.6",
    examDomain: "D3",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://code.claude.com/docs/en/headless",
      "https://code.claude.com/docs/en/cli-reference",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s1-h2-07",
    correctOption: "B",
    winningRationale:
      "When categorical prose rules still flip on boundary cases like steam-cycle gasket wear, 2–4 targeted few-shot examples modeling the reasoning and exact label for those ambiguous distinctions stabilize output far more cleanly than bulk transcripts.",
    distractorRationales: {
      A: "Incorrect (DA-7): Dumping 40 full historical cases bloats context and dilutes attention away from the critical boundary distinction.",
      B: "Correct: A compact set of 2–4 ambiguous few-shot examples demonstrates exact edge-case reasoning between normal wear defects and accidental damage.",
      C: "Incorrect (DA-2): Triple-model voting adds latency/cost and unfairly classifies every ambiguous claim as `accidental_damage`.",
      D: "Incorrect (DA-6): Deleting the `unclear` option removes a safe ambiguity escape hatch and forces inaccurate guessing on incomplete claims.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-PROMPT-02",
      C: "MIS-REVIEW-01",
      D: "MIS-SCHEMA-02",
    },
    primaryConceptId: "d4.fewshot.targeted_ambiguous_examples",
    secondaryConceptIds: ["d4.prompting.explicit_report_skip_criteria"],
    taskStatementId: "4.2",
    examDomain: "D4",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/multishot-prompting",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s1-h2-08",
    correctOption: "A",
    winningRationale:
      "Retry-with-error-feedback excels at format normalization errors (Class X) when given the original document, failed output, and validator message. For genuinely absent source data (Class Y), retries waste tokens and pressure the model to fabricate a serial number.",
    distractorRationales: {
      A: "Correct: Resolvable format mismatches benefit from error-feedback retries carrying source context, while absent source data must stop immediately and return null.",
      B: "Incorrect (DA-6): Repeating retries on a delivery slip lacking a serial number pressures Claude into hallucinating synthetic digits.",
      C: "Incorrect (DA-6): Disabling all retries drops recoverable date-format records unnecessarily instead of correcting them deterministically.",
      D: "Incorrect (DA-5): Stripping the original document deprives the model of the date evidence needed to verify the reformatted ISO string accurately.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      B: "MIS-VALID-01",
      C: "MIS-VALID-01",
      D: "MIS-VALID-01",
    },
    primaryConceptId: "d4.validation.retry_limits_absent_data",
    secondaryConceptIds: ["d4.validation.retry_with_error_feedback"],
    taskStatementId: "4.4",
    examDomain: "D4",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://platform.claude.com/docs/en/build-with-claude/structured-outputs",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s1-h2-09",
    correctOption: "C",
    winningRationale:
      "When a lookup matches multiple member records on a shared phone number, picking one heuristically risks modifying the wrong shopper's shipment. Requesting an additional unique identifier resolves ambiguity safely without exposing other household accounts.",
    distractorRationales: {
      A: "Incorrect (DA-3): Using recency of `lastOrderDate` as a heuristic proxy risks altering another family member's pending jacket order.",
      B: "Incorrect (DA-6): Escalating instantly wastes specialist capacity on an ambiguity easily resolved by asking for an email or order number.",
      C: "Correct: Asking the customer for a disambiguating identifier pinpoints the right profile accurately while protecting sibling account privacy.",
      D: "Incorrect (DA-5): Listing names, member IDs, and order dates of all three profiles leaks private account information to an unverified caller.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      A: "MIS-ESC-01",
      B: "MIS-ESC-02",
    },
    primaryConceptId: "d5.escalation.ambiguous_entity_disambiguation",
    secondaryConceptIds: ["d5.escalation.explicit_human_and_policy_triggers"],
    taskStatementId: "5.2",
    examDomain: "D5",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s1-h2-10",
    correctOption: "B",
    winningRationale:
      "CCAR-F v1.2 separates frustration from complexity and explicit human demand. Honor direct human requests immediately (Pattern 2), acknowledge frustration while solving straightforward covered issues unless a human is reiterated (Pattern 1), and reject sentiment or raw confidence proxies.",
    distractorRationales: {
      A: "Incorrect (DA-3): That reverses both rules—wasting escalation on a solvable replacement while blocking a customer who explicitly requested a human.",
      B: "Correct: Explicit human requests escalate right away, solvable frustrated chats receive empathetic resolution first, and unreliable sentiment proxies are avoided.",
      C: "Incorrect (DA-6): Forcing two autonomous turns ignores an explicit customer demand to speak to a human immediately.",
      D: "Incorrect (DA-3): Self-reported 1–10 confidence scores are poorly calibrated proxies and fail to capture explicit human-transfer requests.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      A: "MIS-ESC-02",
      C: "MIS-ESC-01",
      D: "MIS-ESC-01",
    },
    primaryConceptId: "d5.escalation.frustration_vs_solvable_resolution",
    secondaryConceptIds: [
      "d5.escalation.explicit_human_and_policy_triggers",
      "d5.escalation.unreliable_proxy_rejection",
    ],
    taskStatementId: "5.2",
    examDomain: "D5",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-22",
  },
];
