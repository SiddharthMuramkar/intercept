import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

const OFFICIAL_EXAM_GUIDE_V1_2_URL =
  "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf" as const;

export const itemKeys: readonly AssessmentItemKey[] = [
  // =========================================================================
  // typeB-half1 (10 items: 3 D1, 2 D2, 2 D3, 2 D4, 1 D5)
  // =========================================================================
  {
    itemId: "item-mock-s4-h1-01",
    correctOption: "B",
    winningRationale:
      "FreightGrid faces unknown cross-package fixture coupling (`lane_tariffs_v2`), so rigid alphabetical chaining stalls immediately; dynamic adaptive decomposition maps structure and shared fixtures first, targets high-impact entry points, and revises its plan from concrete discoveries.",
    distractorRationales: {
      A: "Incorrect (DA-7): Expanding an alphabetical prompt chain to 74 stages and stuffing the entire monorepo into each turn explodes context while keeping the broken static execution order.",
      B: "Correct: Adaptive decomposition handles open-ended legacy systems by uncovering fixture ownership and dependencies first, sequencing high-value suites next, and updating the plan as surprises appear.",
      C: "Incorrect (DA-7): Uncoordinated parallel generation across 74 packages before mapping `lane_tariffs_v2` worsens concurrent table-mutation collisions and yields flaky suites.",
      D: "Incorrect (DA-1): Emphatic prose rules and larger retry counts cannot fix a sequencing flaw where `pkg/quote-engine` depends on unmapped seed mutations.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-MCP-03",
      C: "MIS-DECOMP-01",
      D: "MIS-HOOK-01",
    },
    primaryConceptId: "d1.decomposition.adaptive_open_investigation",
    secondaryConceptIds: ["d1.decomposition.prompt_chaining_pipelines"],
    taskStatementId: "1.6",
    examDomain: "D1",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s4-h1-02",
    correctOption: "D",
    winningRationale:
      "When 22 overnight commits invalidate most cached file reads and symbol names inside MedChart's paused session, launching a fresh session seeded with a concise structured summary keeps verified design decisions while forcing clean inspection of current disk state.",
    distractorRationales: {
      A: "Incorrect (DA-6): Suppressing missing-path warnings inside a stale session lets deleted names like `parseLegacySegment` keep steering broken edits and wasting turns.",
      B: "Incorrect (DA-7): Continuing blindly in a stale session and using test failures as file-discovery pings causes partial edits against outdated module boundaries.",
      C: "Incorrect (DA-7): Raising turn caps does not evict stale cached file reads; it only lets the agent churn longer against superseded paths.",
      D: "Correct: A fresh session initialized with verified architectural decisions discards stale tool payloads cleanly so Claude reads the live `messageAdapter.ts` layout immediately.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-SESS-01",
      B: "MIS-SESS-01",
      C: "MIS-SESS-01",
    },
    primaryConceptId: "d1.sessions.stale_state_fresh_summary",
    secondaryConceptIds: ["d1.sessions.modified_file_targeted_reanalysis"],
    taskStatementId: "1.7",
    examDomain: "D1",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://code.claude.com/docs/en/agent-sdk/sessions",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s4-h1-03",
    correctOption: "A",
    winningRationale:
      "In PayHarbor's CCAR-F v1.2 coordinator setup, `" +
      "Task" +
      "` stays in `allowedTools` to enable spawning, emitting all three `Task` calls in one coordinator turn runs independent repo traces concurrently, and passing commit SHAs plus incident windows explicitly overcomes isolated subagent contexts.",
    distractorRationales: {
      A: "Correct: Keeping `Task` enabled, fanning out three invocations in one turn, and explicitly embedding every SHA, window, and prior finding fixes both serial latency and missing context.",
      B: "Incorrect (DA-4): Dropping `Task` disables coordinator delegation altogether, collapsing three isolated repo traces into one bloated context loop.",
      C: "Incorrect (DA-5): Subagents do not inherit coordinator transcripts or sibling outputs automatically, so serializing turns only preserves the 124-second stall without transferring clues.",
      D: "Incorrect (DA-4): Splitting parallel `tool_result` blocks into separate user messages with leading prose violates Messages API turn pairing and breaks parallel fan-out.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      B: "MIS-ORCH-03",
      C: "MIS-ORCH-01",
      D: "MIS-LOOP-02",
    },
    primaryConceptId: "d1.subagents.parallel_turn_fanout",
    secondaryConceptIds: [
      "d1.subagents.task_tool_spawning",
      "d1.subagents.explicit_context_passing",
    ],
    taskStatementId: "1.3",
    examDomain: "D1",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://www.anthropic.com/engineering/multi-agent-research-system",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s4-h1-04",
    correctOption: "C",
    winningRationale:
      // biome-ignore lint/suspicious/noTemplateCurlyInString: literal .mcp.json env-var expansion syntax
      'TraceLoom separates shared team infrastructure from personal sandboxes by committing `jira-team` inside root `.mcp.json` with `type: "http"` and `${JIRA_API_TOKEN}` expansion, while keeping `local-sqlite-exp` exclusively inside each engineer\'s local `~/.claude.json`.',
    distractorRationales: {
      A: "Incorrect (DA-4): Checking a bearer token and a hard-coded `/Users/alex/scratch.db` path into `.claude/settings.json` leaks secrets and breaks every teammate's environment.",
      B: "Incorrect (DA-5): Keeping shared team servers exclusively in `~/.claude.json` pushes drift-prone manual setup onto 28 engineers and puts wiki-copied tokens out of VCS governance.",
      // biome-ignore lint/suspicious/noTemplateCurlyInString: literal .mcp.json env-var expansion syntax
      C: 'Correct: VCS-tracked `.mcp.json` with explicit `type: "http"` and `${VAR}` expansion shares team servers safely, while `~/.claude.json` isolates personal scratch servers.',
      D: "Incorrect (DA-4): `.claude/mcp.yaml` with `envFile` is a fabricated configuration path that Claude Code does not load.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-MCP-01",
      B: "MIS-MCP-01",
      D: "MIS-MCP-01",
    },
    primaryConceptId: "d2.mcp.config_scoping_env_expansion",
    secondaryConceptIds: ["d2.mcp.server_selection_discoverability"],
    taskStatementId: "2.4",
    examDomain: "D2",
    sourceRefs: [OFFICIAL_EXAM_GUIDE_V1_2_URL, "https://code.claude.com/docs/en/mcp"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s4-h1-05",
    correctOption: "B",
    winningRationale:
      "KestrelDB's initial run conflated path discovery with content search (`Grep` on `*.proto`) and dumped raw trees via `Bash`. Matching filenames with `Glob`, searching `parseShardHeader` with `Grep`, and reading only hit files keeps context crisp.",
    distractorRationales: {
      A: "Incorrect (DA-7): Globbing `*.*` and bulk-reading every file upfront floods context with thousands of irrelevant modules before identifying a single call site.",
      B: "Correct: Using `Glob` for file-path patterns, `Grep` for file-content identifiers, and selective `Read` calls on matched files avoids both zero-match searches and 80KB truncation.",
      C: "Incorrect (DA-7): `Grep` scans file contents rather than matching filesystem paths, and piping `cat` through `Bash` reproduces the exact context overflow.",
      D: "Incorrect (DA-4): Misusing `Edit` diagnostics as a search probe is destructive, slow, and unreliable compared with purpose-built read-only `Glob` and `Grep`.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-MCP-03",
      C: "MIS-BUILTIN-01",
      D: "MIS-BUILTIN-01",
    },
    primaryConceptId: "d2.builtins.grep_vs_glob_discovery",
    secondaryConceptIds: ["d2.builtins.incremental_codebase_tracing"],
    taskStatementId: "2.5",
    examDomain: "D2",
    sourceRefs: [OFFICIAL_EXAM_GUIDE_V1_2_URL, "https://code.claude.com/docs/en/large-codebases"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s4-h1-06",
    correctOption: "A",
    winningRationale:
      "NordicBank maps cleanly to the v1.2 Task 3.1 enforcement triad: style/naming preferences belong in `CLAUDE.md`, hard prohibitions (`.env.prod`, `git push --force`) belong in settings `permissions.deny`, and must-run formatting belongs in a `PostToolUse` hook.",
    distractorRationales: {
      A: "Correct: Splitting guidance (`CLAUDE.md`), hard blocks (`permissions.deny`), and guaranteed actions (`PostToolUse` hook) eliminates the observed secret reads and skipped formatting.",
      B: "Incorrect (DA-1): Uppercase markdown headings and PR checklist notes remain probabilistic guidance, failing exactly as NordicBank's 42-session audit already measured.",
      C: "Incorrect (DA-2): Pushing soft naming style into a `PreToolUse` prose-parsing shell hook over-engineers simple guidance and fails to run Prettier post-edit.",
      D: "Incorrect (DA-4): `permissions.allow` does not teach style preferences, `permissions.deny` cannot execute formatters, and personal skills cannot block team-wide secret reads.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      B: "MIS-CC-02",
      C: "MIS-CC-02",
      D: "MIS-CC-02",
    },
    primaryConceptId: "d3.config.enforcement_triad_selection",
    secondaryConceptIds: ["d3.config.settings_permission_rules"],
    taskStatementId: "3.1",
    examDomain: "D3",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://code.claude.com/docs/en/permissions",
      "https://code.claude.com/docs/en/hooks",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s4-h1-07",
    correctOption: "D",
    winningRationale:
      "HarborDocs' lockfile scanner emits 600–900 lines of raw output that degrades subsequent chat turns; adding `context: fork`, `allowed-tools`, and `argument-hint` in `SKILL.md` isolates verbose execution in a forked context and documents the `<workspace>` parameter.",
    distractorRationales: {
      A: "Incorrect (DA-7): Moving an on-demand workflow into root `CLAUDE.md` inflates every unrelated session, and HTML `<details>` tags do not exclude tokens from model context.",
      B: "Incorrect (DA-4): `isolateOutput`, `toolWhitelist`, `usageHint`, and `.claude/commands/audit-deps.json` are fabricated schema keys and file formats.",
      C: "Incorrect (DA-1): Asking Claude in prose to delete earlier `Bash` results cannot prune immutable message history from the active context window.",
      D: "Correct: Forked skill execution via `context: fork` plus `allowed-tools` and `argument-hint` confines raw lockfile dumps outside the main refactoring thread.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CC-04",
      B: "MIS-CC-03",
      C: "MIS-CC-04",
    },
    primaryConceptId: "d3.skills.frontmatter_isolation_controls",
    secondaryConceptIds: ["d3.skills.ondemand_skills_vs_claude_md"],
    taskStatementId: "3.2",
    examDomain: "D3",
    sourceRefs: [OFFICIAL_EXAM_GUIDE_V1_2_URL, "https://code.claude.com/docs/en/skills"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s4-h1-08",
    correctOption: "C",
    winningRationale:
      "ParcelPulse already wrote prose rules for `ServiceError`, transient flags, and envelopes yet still saw 35% drift; providing 2–4 targeted concrete input/output examples directly anchors exact wrapper shape and teaches ambiguous HTTP 503 vs 400 judgment.",
    distractorRationales: {
      A: "Incorrect (DA-1): Repeating the same abstract prose rules longer rarely cures structural drift once instructions are already explicit.",
      B: "Incorrect (DA-2): Generating prose commentary in an extra pass adds latency without fixing inconsistent TypeScript wrapper syntax or error typing.",
      C: "Correct: Concrete few-shot examples demonstrating exact `ServiceError` envelopes and edge-case `retryable` flags dramatically improve format adherence and generalization.",
      D: "Incorrect (DA-2): Removing prompt guidance and building a custom post-generation classifier over-engineers a defect solved cleanly by 2–4 targeted examples.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-PROMPT-02",
      B: "MIS-PROMPT-02",
      D: "MIS-TOOL-01",
    },
    primaryConceptId: "d4.fewshot.targeted_ambiguous_examples",
    secondaryConceptIds: ["d4.fewshot.consistent_structured_formatting"],
    taskStatementId: "4.2",
    examDomain: "D4",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/multishot-prompting",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s4-h1-09",
    correctOption: "A",
    winningRationale:
      'GridTelemetry\'s strict `required` list forces Claude to populate `rateLimitPerMin` and `deprecationDate` even on the 40% of routes lacking them; making sparse fields nullable/optional and adding `"unclear"`/`"other"` prevents invented placeholders.',
    distractorRationales: {
      A: "Correct: Relaxing absent fields to nullable optional properties and widening closed enums with `unclear`/`other` removes schema pressure to hallucinate nonexistent limits or dates.",
      B: "Incorrect (DA-6): Instructing Claude to invent placeholder numbers pollutes the OpenAPI catalog with silent fabricated metadata.",
      C: "Incorrect (DA-7): Abandoning structured JSON entirely forfeits machine-parseable catalog validation instead of fixing over-constrained field requirements.",
      D: "Incorrect (DA-6): Retrying undocumented handlers five times cannot conjure missing comments out of thin air and only entrenches hallucinated defaults.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-SCHEMA-02",
      C: "MIS-SCHEMA-02",
      D: "MIS-VALID-01",
    },
    primaryConceptId: "d4.schema.nullable_anti_fabrication",
    secondaryConceptIds: ["d4.schema.extensible_ambiguity_enums"],
    taskStatementId: "4.3",
    examDomain: "D4",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://platform.claude.com/docs/en/build-with-claude/structured-outputs/schema-rules",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s4-h1-10",
    correctOption: "D",
    winningRationale:
      "CoreSwitch exhibits classic long-session degradation by turn 39 as raw grep dumps crowd out `LedgerRouterV2` and `FeeGate` (41% symbol accuracy). Isolating noisy discovery in subagents, recording verified symbols in a scratchpad, and running `/compact` preserves grounding.",
    distractorRationales: {
      A: "Incorrect (DA-7): Re-pasting entire raw grep dumps accelerates the context bloat driving hallucinated `PaymentProcessor` references.",
      B: "Incorrect (DA-6): Disabling file tools and summarizing prior guesses without inspecting code cements fabricated symbols into the next phase.",
      C: "Incorrect (DA-3): Raising a self-reported 9/10 confidence threshold is an unreliable proxy that fails to detect confabulated class names.",
      D: "Correct: Subagent isolation keeps raw dumps out of the main thread, scratchpad persistence anchors real class names externally, and `/compact` reclaims degraded context.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-EXPLORE-01",
      B: "MIS-EXPLORE-01",
      C: "MIS-ESC-01",
    },
    primaryConceptId: "d5.exploration.context_degradation_mitigation",
    secondaryConceptIds: ["d5.exploration.scratchpad_and_phase_summaries"],
    taskStatementId: "5.4",
    examDomain: "D5",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://code.claude.com/docs/en/context-window",
      "https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents",
    ],
    verifiedAt: "2026-12-22",
  },

  // =========================================================================
  // typeB-half2 (10 items: 3 D1, 1 D2, 2 D3, 2 D4, 2 D5)
  // =========================================================================
  {
    itemId: "item-mock-s4-h2-01",
    correctOption: "B",
    winningRationale:
      "MetricForge can reuse its 20-minute event-bus baseline without redoing discovery via `fork_session`, but because `fork_session` forks conversation history rather than files on disk, each competing refactor needs its own Git branch or worktree.",
    distractorRationales: {
      A: "Incorrect (DA-4): `fork_session` never clones or snapshots working-directory files; letting both branches edit one checkout collides immediately.",
      B: "Correct: Branching conversation state with `fork_session` preserves shared analysis while separate Git worktrees or branches isolate filesystem changes for outbox vs CDC prototypes.",
      C: "Incorrect (DA-4): Forking keeps the original baseline session intact so additional branches can diverge from the same discovery point.",
      D: "Incorrect (DA-4): Forked sessions remain fully interactive and writable; they do not lock the baseline into a read-only archive.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-SESS-02",
      C: "MIS-SESS-02",
      D: "MIS-SESS-02",
    },
    primaryConceptId: "d1.sessions.fork_session_branching",
    secondaryConceptIds: ["d1.sessions.named_session_resumption"],
    taskStatementId: "1.7",
    examDomain: "D1",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://code.claude.com/docs/en/agent-sdk/sessions",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s4-h2-02",
    correctOption: "C",
    winningRationale:
      "At RailOptima, 40 of 42 analyzed modules remain valid while only `pricing/tierRules.ts` and `pricing/discounts.ts` changed. Resuming with `--resume` and explicitly naming those two files lets Claude re-read just the changed surface instead of starting over.",
    distractorRationales: {
      A: "Incorrect (DA-5): Resumed sessions do not automatically invalidate prior file reads after external Git commits unless prompted to inspect the changed paths.",
      B: "Incorrect (DA-7): Discarding the entire session and pasting 40 unchanged modules wastes context when targeted re-analysis of two files covers the entire delta.",
      C: "Correct: Combining `--resume` with an explicit note identifying `tierRules.ts` and `discounts.ts` preserves valid context while refreshing stale assumptions precisely.",
      D: "Incorrect (DA-6): Switching to Plan Mode without mentioning external edits leaves semantic pricing changes invisible whenever types stay unchanged.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-SESS-01",
      B: "MIS-SESS-01",
      D: "MIS-CC-07",
    },
    primaryConceptId: "d1.sessions.modified_file_targeted_reanalysis",
    secondaryConceptIds: ["d1.sessions.named_session_resumption"],
    taskStatementId: "1.7",
    examDomain: "D1",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://code.claude.com/docs/en/agent-sdk/sessions",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s4-h2-03",
    correctOption: "A",
    winningRationale:
      "SkylineUI's four component-scaffolding stages follow a fixed, known dependency order with deterministic gates (`tsc`, `eslint`, `vitest`, link check). Sequential prompt chaining delivers predictability and lower latency than open-ended multi-agent negotiation.",
    distractorRationales: {
      A: "Correct: Fixed prompt chaining fits predictable multi-artifact workflows where each validated output feeds directly into the next stage.",
      B: "Incorrect (DA-2): Letting four peer agents debate an already-known stage sequence burns tokens and latency without improving deterministic scaffolding quality.",
      C: "Incorrect (DA-7): Collapsing four stages into one prompt eliminates intermediate `tsc`/`eslint` gates, allowing prop-type errors to cascade into tests and docs.",
      D: "Incorrect (DA-2): Training or building a custom routing layer keyed on filename length over-engineers a fixed four-step pipeline.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      B: "MIS-ORCH-02",
      C: "MIS-DECOMP-01",
      D: "MIS-TOOL-01",
    },
    primaryConceptId: "d1.decomposition.prompt_chaining_pipelines",
    secondaryConceptIds: ["d1.decomposition.adaptive_open_investigation"],
    taskStatementId: "1.6",
    examDomain: "D1",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s4-h2-04",
    correctOption: "D",
    winningRationale:
      "AtlasERP loses 10+ tool calls per task discovering static doc indexes, DB schemas, and ticket summaries, yet proposes spending six weeks rebuilding a standard Jira wrapper. A community Jira MCP server plus MCP resources for catalogs cuts calls cleanly.",
    distractorRationales: {
      A: "Incorrect (DA-2): Rebuilding a standard SaaS Jira server internally and multiplying search tools adds six weeks of upkeep without exposing browsable catalogs.",
      B: "Incorrect (DA-7): Stuffing full SQL DDL and all open tickets into root `CLAUDE.md` bloats every session even when unrelated to databases or Jira.",
      C: "Incorrect (DA-6): Disabling MCP and pasting JSON manually destroys developer productivity and invites stale copy-paste mistakes.",
      D: "Correct: Community MCP servers cover standard SaaS integrations while MCP resources publish doc trees, schemas, and summaries with minimal exploratory round-trips.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      A: "MIS-MCP-02",
      B: "MIS-CC-06",
      C: "MIS-MCP-02",
    },
    primaryConceptId: "d2.mcp.resources_for_content_catalogs",
    secondaryConceptIds: ["d2.mcp.server_selection_discoverability"],
    taskStatementId: "2.4",
    examDomain: "D2",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://modelcontextprotocol.io/specification/2026-07-28/server/resources",
      "https://code.claude.com/docs/en/mcp",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s4-h2-05",
    correctOption: "B",
    winningRationale:
      "FinLedger's Ticket A touches 19 modules with three viable architectures—ideal for read-only Plan Mode backed by an `Explore` subagent—whereas Ticket B is a localized line-44 null check with a clear stack trace, suited to fast Direct Execution.",
    distractorRationales: {
      A: "Incorrect (DA-7): Skipping planning on a 19-module migration invites mid-flight rework across competing compatibility designs.",
      B: "Correct: Matching workflow weight to task scope applies Plan Mode + `Explore` to multi-file decisions and Direct Execution to scoped single-file fixes.",
      C: "Incorrect (DA-7): Reversing the modes wastes planning overhead on a trivial null guard while rushing blindly through a 19-module token migration.",
      D: "Incorrect (DA-2): Requiring multi-agent design committees for a one-line null guard creates unnecessary delay and token spend.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CC-07",
      C: "MIS-CC-07",
      D: "MIS-CC-07",
    },
    primaryConceptId: "d3.workflows.plan_mode_complex_changes",
    secondaryConceptIds: [
      "d3.workflows.direct_execution_scoped_tasks",
      "d3.workflows.explore_subagent_isolation",
    ],
    taskStatementId: "3.4",
    examDomain: "D3",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://code.claude.com/docs/en/permission-modes",
      "https://code.claude.com/docs/en/sub-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s4-h2-06",
    correctOption: "C",
    winningRationale:
      "BeaconCloud saw 11,420 startup tokens on a CSS edit because `@import` in `CLAUDE.md` expands eagerly at launch for maintainability rather than lazy loading; path-scoped `.claude/rules/*.md` files with YAML `paths:` globs load conditionally, verifiable with `/memory`.",
    distractorRationales: {
      A: "Incorrect (DA-4): `~/.claude/imports/` is not a lazy-loading mechanism, and moving team standards into home directories breaks VCS sharing.",
      B: "Incorrect (DA-4): Wrapping `@import` entries in backticks inside Markdown tables prevents expansion entirely rather than enabling deferred loading.",
      C: "Correct: Moving Go, SQL, and Terraform conventions into `.claude/rules/*.md` with `paths:` glob arrays restricts loading to matching edits while `/memory` confirms active rules.",
      D: "Incorrect (DA-7): Double compaction does not substitute for conditional rule loading and discards real working context prematurely.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CC-01",
      B: "MIS-CC-06",
      D: "MIS-CC-06",
    },
    primaryConceptId: "d3.config.modular_imports_and_rules",
    secondaryConceptIds: ["d3.rules.path_glob_frontmatter"],
    taskStatementId: "3.1",
    examDomain: "D3",
    sourceRefs: [OFFICIAL_EXAM_GUIDE_V1_2_URL, "https://code.claude.com/docs/en/memory"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s4-h2-07",
    correctOption: "D",
    winningRationale:
      "StackBeacon's vague 'be conservative' wording causes erratic severity labels and noisy phrasing flags. Anchoring explicit report-vs-skip rules (contradiction with actual code) and concrete code examples per severity tier produces repeatable classifications.",
    distractorRationales: {
      A: "Incorrect (DA-3): Asking for 95% self-reported confidence relies on an uncalibrated proxy instead of concrete categorical reporting rules.",
      B: "Incorrect (DA-1): Requesting longer prose deliberation without explicit severity rubrics still produces inconsistent labels across runs.",
      C: "Incorrect (DA-6): Dropping severities and alerting on any word mismatch floods developers with false positives and destroys trust in real doc bugs.",
      D: "Correct: Code-anchored severity tiers paired with explicit contradiction-only report/skip rules align judgment across runs and suppress style noise.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-PROMPT-01",
      B: "MIS-PROMPT-01",
      C: "MIS-PROMPT-01",
    },
    primaryConceptId: "d4.prompting.code_anchored_severity_tiers",
    secondaryConceptIds: ["d4.prompting.explicit_report_skip_criteria"],
    taskStatementId: "4.1",
    examDomain: "D4",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://platform.claude.com/docs/en/test-and-evaluate/develop-tests",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s4-h2-08",
    correctOption: "B",
    winningRationale:
      "DocuPort's `@param` mismatches and malformed anchors are recoverable structural errors where every needed fact exists in the source file; retrying with the original snippet, failed JSON, and explicit validator diagnostics guides targeted self-correction.",
    distractorRationales: {
      A: "Incorrect (DA-6): Silently emitting empty API reference pages hides real documentation errors and leaves broken developer docs in production.",
      B: "Correct: Supplying the source snippet, rejected output, and specific validator errors lets Claude fix `sigHeader -> signatureHeader` and the `#section/slug` format cleanly.",
      C: "Incorrect (DA-1): Blind stateless retries omit the diagnostic feedback needed to tell Claude which parameter name or anchor pattern failed.",
      D: "Incorrect (DA-6): Failing an entire 200-file build on the first anchor mismatch creates unnecessary blast radius for a recoverable local error.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-ERR-01",
      C: "MIS-VALID-01",
      D: "MIS-ERR-01",
    },
    primaryConceptId: "d4.validation.retry_with_error_feedback",
    secondaryConceptIds: ["d4.validation.retry_limits_absent_data"],
    taskStatementId: "4.4",
    examDomain: "D4",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://platform.claude.com/docs/en/build-with-claude/structured-outputs/troubleshooting",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s4-h2-09",
    correctOption: "C",
    winningRationale:
      "VoltGrid loses Phase 1 dependency edges across compaction when those facts live only inside prose chat history. Persisting structured scratchpad files and phase summaries externally guarantees exact invariants survive into Phase 3 implementation.",
    distractorRationales: {
      A: "Incorrect (DA-7): Disabling compaction indefinitely drives context exhaustion and degrades reasoning quality across multi-hour migrations.",
      B: "Incorrect (DA-7): Progressive summarization blurs exact module names and edge invariants over time, reproducing the circular import defect.",
      C: "Correct: External scratchpad files and concise phase summaries act as durable memory reloaded cleanly after compaction boundaries.",
      D: "Incorrect (DA-7): Re-dumping the whole repository with `cat` on every phase wastes tokens and re-introduces raw context bloat.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-EXPLORE-01",
      B: "MIS-CTX-01",
      D: "MIS-MCP-03",
    },
    primaryConceptId: "d5.exploration.scratchpad_and_phase_summaries",
    secondaryConceptIds: ["d5.exploration.context_degradation_mitigation"],
    taskStatementId: "5.4",
    examDomain: "D5",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s4-h2-10",
    correctOption: "A",
    winningRationale:
      "ChronosOps completed 52 of 60 packages before worker #3 OOMed on package 38. Writing per-agent crash-recovery manifests lets the coordinator verify finished packages and resume strictly packages 38–45 without silent loss or full rework.",
    distractorRationales: {
      A: "Correct: Per-agent crash-recovery manifests record completed IDs, pending work, and verification checksums so partial outages resume cleanly from package 38.",
      B: "Incorrect (DA-6): Masking worker #3's crash as empty success silently skips packages 38–45 and misreports the codemod as complete.",
      C: "Incorrect (DA-6): Rolling back 45 valid packages and restarting sequentially abandons healthy work over one isolated transient worker failure.",
      D: "Incorrect (DA-7): Replaying raw 60-package logs into a fresh coordinator risks truncation and lacks deterministic per-package checkpoint truth.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      B: "MIS-ERR-01",
      C: "MIS-ERR-01",
      D: "MIS-EXPLORE-01",
    },
    primaryConceptId: "d5.exploration.crash_recovery_manifests",
    secondaryConceptIds: ["d5.errors.graceful_degradation_vs_suppression"],
    taskStatementId: "5.4",
    examDomain: "D5",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents",
    ],
    verifiedAt: "2026-12-22",
  },
];
