import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

const EXAM_GUIDE_V1_2 =
  "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf";

export const itemKeys: readonly AssessmentItemKey[] = [
  // ==========================================================================
  // S3 — typeA-half1 (10 items: 3 D1, 2 D2, 2 D3, 2 D4, 1 D5)
  // Keys: D, B, C, A, D, C, B, A, B, D
  // ==========================================================================
  {
    itemId: "item-mock-s3-h1-01",
    correctOption: "D",
    winningRationale:
      "Marlowe BioIntel lost traceability and consistent error recovery the moment subagents started messaging peer-to-peer. Restoring a hub-and-spoke coordinator restores centralized routing, attribution preservation, and unified timeout/retry handling.",
    distractorRationales: {
      A: "Incorrect (DA-5): Concurrent writes into an uncoordinated shared scratchpad cause race conditions and lose routing ownership.",
      B: "Incorrect (DA-7): Broadcasting raw peer errors into sibling prompts pollutes isolated contexts without giving any single agent recovery authority.",
      C: "Incorrect (DA-7): Collapsing four specialized roles into one prompt destroys separation of concerns and bloats context.",
      D: "Correct: Routing every subagent handoff and failure through the coordinator restores observability, error consistency, and attribution control.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-ORCH-01",
      B: "MIS-CTX-02",
      C: "MIS-TOOL-05",
    },
    primaryConceptId: "d1.orchestration.hub_and_spoke_routing",
    secondaryConceptIds: ["d1.orchestration.isolated_subagent_context"],
    taskStatementId: "1.2",
    examDomain: "D1",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://www.anthropic.com/engineering/multi-agent-research-system",
      "https://code.claude.com/docs/en/agent-sdk/subagents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s3-h1-02",
    correctOption: "B",
    winningRationale:
      'In CCAR-F v1.2 Task 1.3, coordinators cannot spawn `AgentDefinition` subagents unless `"Task"` is included in `allowedTools`. Crucially, `allowedTools` only auto-approves listed tools—actual restrictions require `AgentDefinition.tools`, `disallowedTools`, or settings `deny` rules.',
    distractorRationales: {
      A: "Incorrect (DA-1): Emitting plain JSON prose never triggers real subagent spawning without the coordinator's `Task` tool enabled.",
      B: 'Correct: Adding `"Task"` enables delegation via the defined subagents, and explicit `AgentDefinition.tools` / `deny` rules enforce hard tool restrictions.',
      C: "Incorrect (DA-4): `subagent_prompts` is fabricated, and coordinator `allowedTools` does not block unlisted tools inside subagents.",
      D: "Incorrect (DA-7): Stripping `tools` arrays drops least-privilege isolation across `filings_agent`, `news_agent`, and `synthesis_agent`.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-ORCH-03",
      C: "MIS-HOOK-02",
      D: "MIS-TOOL-05",
    },
    primaryConceptId: "d1.subagents.task_tool_spawning",
    secondaryConceptIds: ["d2.distribution.role_scoped_toolsets"],
    taskStatementId: "1.3",
    examDomain: "D1",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://code.claude.com/docs/en/agent-sdk/subagents",
      "https://code.claude.com/docs/en/agent-sdk/permissions",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s3-h1-03",
    correctOption: "C",
    winningRationale:
      "Because Taiwan, South Korea, Japan, and Europe have zero data dependency on one another, emitting all four `Task` tool calls in one coordinator turn executes them concurrently and removes ~3x sequential wait time.",
    distractorRationales: {
      A: "Incorrect (DA-5): Chaining regional subagents sequentially preserves 4x latency and breaks hub-and-spoke coordinator observability.",
      B: "Incorrect (DA-2): Spinning up manual OS scripts duplicates parallel fan-out that the Agent SDK executes natively in one turn.",
      C: "Correct: Single-turn multi-`Task` fan-out runs all four independent regions concurrently and returns structured reports cleanly to the coordinator.",
      D: "Incorrect (DA-7): Jamming all four regions into one subagent risks attention dilution and loses non-overlapping breadth isolation.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-ORCH-02",
      B: "MIS-ORCH-02",
      D: "MIS-ORCH-04",
    },
    primaryConceptId: "d1.subagents.parallel_turn_fanout",
    secondaryConceptIds: ["d1.orchestration.breadth_partitioning_refinement"],
    taskStatementId: "1.3",
    examDomain: "D1",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://www.anthropic.com/engineering/multi-agent-research-system",
      "https://code.claude.com/docs/en/agent-sdk/subagents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s3-h1-04",
    correctOption: "A",
    winningRationale:
      "Minimal near-identical descriptions ('Analyzes text content' vs. 'Analyzes documents and text') cause predictable routing errors. Splitting and renaming into crisp purpose-specific contracts with rich format, example, and boundary guidance fixes tool selection directly.",
    distractorRationales: {
      A: "Correct: Distinct names plus detailed descriptions (formats, examples, edge cases, boundaries) give Claude unambiguous routing signals immediately.",
      B: "Incorrect (DA-2): Building a custom routing microservice before fixing overlapping descriptions over-engineers around a schema-authoring bug.",
      C: "Incorrect (DA-7): Merging distinct operations into `process_anything` worsens contract ambiguity and downstream validation.",
      D: "Incorrect (DA-1): Vague exhortations to 'pick carefully' cannot resolve two genuinely overlapping tool contracts.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      B: "MIS-TOOL-01",
      C: "MIS-TOOL-02",
      D: "MIS-TOOL-01",
    },
    primaryConceptId: "d2.tools.rich_tool_descriptions",
    secondaryConceptIds: ["d2.tools.overlap_elimination_splitting"],
    taskStatementId: "2.1",
    examDomain: "D2",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools",
      "https://www.anthropic.com/engineering/writing-tools-for-agents",
    ],
    verifiedAt: "2026-12-22",
    allowOutOfScopeDistractor: {
      options: ["B"],
      section17TopicIds: [1],
      reason:
        "DA-2 distractor contrasting premature fine-tuned routing microservice infrastructure against clarifying overlapping tool descriptions.",
    },
  },
  {
    itemId: "item-mock-s3-h1-05",
    correctOption: "D",
    winningRationale:
      "When a tightly scoped subagent stalls repeatedly on a single lightweight read-only check, granting one narrow fast-path tool eliminates coordinator round-trip latency without weakening least privilege or exposing broad scraping/write surfaces.",
    distractorRationales: {
      A: "Incorrect (DA-7): Granting all 18 tools trades a narrow bottleneck for cross-role misuse and worse tool-selection accuracy.",
      B: "Incorrect (DA-1): Prefetching hashes via coordinator prose guesses which bulletins will matter and preserves avoidable coordination overhead.",
      C: "Incorrect (DA-5): Direct peer-to-peer subagent spawning bypasses hub-and-spoke observability and introduces circular retry risk.",
      D: "Correct: One narrow read-only fast-path tool removes 65% of needless round-trips while keeping complex scrapes and mutations coordinator-owned.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-TOOL-05",
      B: "MIS-ORCH-01",
      C: "MIS-ORCH-01",
    },
    primaryConceptId: "d2.distribution.scoped_fast_path_tools",
    secondaryConceptIds: ["d2.distribution.role_scoped_toolsets"],
    taskStatementId: "2.3",
    examDomain: "D2",
    sourceRefs: [EXAM_GUIDE_V1_2, "https://www.anthropic.com/engineering/writing-tools-for-agents"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s3-h1-06",
    correctOption: "C",
    winningRationale:
      "Granite Defense Filings requires zero-exception prohibitions against destructive deletions and outbound `curl` publishes. In CCAR-F v1.2 Task 3.1, hard prohibitions belong in Claude Code settings `deny` permission rules, never advisory `CLAUDE.md` prose.",
    distractorRationales: {
      A: "Incorrect (DA-1): `CLAUDE.md` holds guidance and preferences; urgent prompts can still bypass advisory Markdown mandates.",
      B: "Incorrect (DA-5): On-demand skills do not execute or enforce restrictions automatically unless invoked.",
      C: "Correct: Settings `deny` permission rules intercept and block matching commands and protected paths deterministically with zero exceptions.",
      D: "Incorrect (DA-4): Adding a CI-only system-prompt string leaves interactive developer sessions completely unprotected and stays probabilistic.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-CC-02",
      B: "MIS-CC-04",
      D: "MIS-CI-02",
    },
    primaryConceptId: "d3.config.settings_permission_rules",
    secondaryConceptIds: ["d3.config.enforcement_triad_selection"],
    taskStatementId: "3.1",
    examDomain: "D3",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://code.claude.com/docs/en/permissions",
      "https://code.claude.com/docs/en/settings",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s3-h1-07",
    correctOption: "B",
    winningRationale:
      "Task 3.6 v1.2 explicitly distinguishes `REVIEW.md` (repository instructions strictly for code review), `--append-system-prompt` (preserves default Claude Code system instructions while layering extras), and `--system-prompt` (replaces built-in defaults completely).",
    distractorRationales: {
      A: "Incorrect (DA-4): `--system-prompt` wipes default instructions instead of appending, and `REVIEW.md` cannot enforce CLI turn caps.",
      B: "Correct: `REVIEW.md` configures PR code review specifically, while `--append-system-prompt` adds custom schema instructions without dropping built-in defaults.",
      C: "Incorrect (DA-4): `REVIEW.md` is scoped strictly to code review, not general headless schema validation jobs.",
      D: "Incorrect (DA-4): `--system-prompt` replaces defaults completely; it does not merge with built-in tool instructions.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-CI-02",
      C: "MIS-CI-02",
      D: "MIS-CI-02",
    },
    primaryConceptId: "d3.ci.system_prompt_flags_and_review_md",
    secondaryConceptIds: ["d3.ci.turn_and_budget_caps"],
    taskStatementId: "3.6",
    examDomain: "D3",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://code.claude.com/docs/en/cli-reference",
      "https://code.claude.com/docs/en/github-actions",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s3-h1-08",
    correctOption: "A",
    winningRationale:
      'Closed three-value enums force miscategorization whenever novel filings like municipal water memos arrive. Adding `"unclear"` for ambiguity plus `"other"` paired with `source_type_detail` preserves clean analytics while capturing extensible nuance.',
    distractorRationales: {
      A: 'Correct: `"unclear"` plus `"other"` + `source_type_detail` handles ambiguous and novel document types cleanly without sacrificing schema consistency.',
      B: "Incorrect (DA-7): Unconstrained free-text labels fragment downstream filtering into inconsistent synonyms across subagents.",
      C: "Incorrect (DA-3): Forcing novel documents into the 'closest' wrong enum corrupts regulatory source provenance silently.",
      D: "Incorrect (DA-6): Retrying cannot resolve a schema enum that lacks a valid category for the input document.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      B: "MIS-SCHEMA-02",
      C: "MIS-SCHEMA-02",
      D: "MIS-VALID-01",
    },
    primaryConceptId: "d4.schema.extensible_ambiguity_enums",
    secondaryConceptIds: ["d4.schema.nullable_anti_fabrication"],
    taskStatementId: "4.3",
    examDomain: "D4",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://platform.claude.com/docs/en/build-with-claude/structured-outputs",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s3-h1-09",
    correctOption: "B",
    winningRationale:
      "With a 24-hour upper batch processing window and no guaranteed SLA, a 30-hour end-to-end guarantee requires leaving wait and retry headroom: submitting every 4 hours yields 4h max wait + 24h max processing = 28h, preserving a 2-hour retry buffer.",
    distractorRationales: {
      A: "Incorrect (DA-3): Submitting every 24 hours consumes up to 48 hours worst-case (24h wait + 24h processing), blowing the 30-hour SLA.",
      B: "Correct: A 4-hour submission window bounds worst-case queue + processing time at 28 hours, leaving 2 hours to retry failed `custom_id` items.",
      C: "Incorrect (DA-3): Planning around 'typical 6-hour completion' violates the no-SLA 24-hour batch processing guarantee.",
      D: "Incorrect (DA-2): Polling 1-item batches synchronously inside blocking HTTP defeats asynchronous batching and fails timeout limits.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      A: "MIS-BATCH-01",
      C: "MIS-BATCH-01",
      D: "MIS-BATCH-01",
    },
    primaryConceptId: "d4.batch.sla_submission_cadence",
    secondaryConceptIds: ["d4.batch.sync_vs_batch_latency_fit"],
    taskStatementId: "4.5",
    examDomain: "D4",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://platform.claude.com/docs/en/build-with-claude/batch-processing",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s3-h1-10",
    correctOption: "D",
    winningRationale:
      "On a partial regional HTTP 504 outage, neither silent empty success nor full-run abort serves analysts well. Propagating structured failure context enables coordinator recovery decisions and explicit coverage-gap annotations alongside the three completed regions.",
    distractorRationales: {
      A: "Incorrect (DA-6): Returning empty success masks a regional outage as 'no patents exist,' silently falsifying the landscape report.",
      B: "Incorrect (DA-6): Nuclear termination discards complete verified US, EU, and Japan research because one external registry timed out.",
      C: "Incorrect (DA-6): A generic status string strips actionable retry/query context and hides the gap from synthesis readers.",
      D: "Correct: Structured failure metadata plus explicit synthesis coverage-gap annotations deliver honest partial value with full recovery visibility.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-ERR-01",
      B: "MIS-ERR-01",
      C: "MIS-ERR-01",
    },
    primaryConceptId: "d5.errors.synthesis_coverage_annotations",
    secondaryConceptIds: [
      "d5.errors.structured_subagent_propagation",
      "d5.errors.graceful_degradation_vs_suppression",
    ],
    taskStatementId: "5.3",
    examDomain: "D5",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://www.anthropic.com/engineering/multi-agent-research-system",
    ],
    verifiedAt: "2026-12-22",
  },

  // ==========================================================================
  // S3 — typeA-half2 (10 items: 2 D1, 2 D2, 2 D3, 2 D4, 2 D5)
  // Keys: A, C, B, D, A, B, C, D, C, A
  // ==========================================================================
  {
    itemId: "item-mock-s3-h2-01",
    correctOption: "A",
    winningRationale:
      "Osprey's fixed five-agent fan-out wastes cost/latency on simple factual questions while one-pass broad runs stop with regional gaps. Dynamic complexity routing handles simple lookups leanly, and coordinator gap-refinement loops close blind spots on deep topics.",
    distractorRationales: {
      A: "Correct: Matching subagent dispatch to query complexity cuts waste on simple lookups, while iterative gap refinement ensures deep research completeness.",
      B: "Incorrect (DA-7): Keeping all five subagents active on single-fact lookups preserves unnecessary latency and orchestration overhead.",
      C: "Incorrect (DA-5): Offloading internal agent-selection architecture onto end users harms usability and invites mis-selection.",
      D: "Incorrect (DA-7): Blindly doubling full pipelines wastes compute and treats output length as a proxy for factual completeness.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-ORCH-02",
      D: "MIS-ORCH-04",
    },
    primaryConceptId: "d1.orchestration.dynamic_complexity_dispatch",
    secondaryConceptIds: ["d1.orchestration.breadth_partitioning_refinement"],
    taskStatementId: "1.2",
    examDomain: "D1",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://www.anthropic.com/engineering/multi-agent-research-system",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s3-h2-02",
    correctOption: "C",
    winningRationale:
      "Veridian's `synthesis_agent` runs in an isolated context window with zero automatic access to prior coordinator turns. Passing structured finding payloads separating claims from attribution metadata (`source_url`, `doc_name`, `page_number`, `excerpt`) eliminates fabricated citations.",
    distractorRationales: {
      A: "Incorrect (DA-7): Granting web scrapers to the synthesizer breaks least-privilege specialization and wastes redundant fetches.",
      B: "Incorrect (DA-4): `Task` prompts accept structured JSON/Markdown text cleanly; withholding findings guarantees hallucination.",
      C: "Correct: Explicitly embedding structured claim-plus-metadata payloads inside the `Task` prompt bridges subagent context isolation faithfully.",
      D: "Incorrect (DA-7): Raising `--max-turns` cannot reveal parent conversation turns that isolated subagents never inherit.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-TOOL-05",
      B: "MIS-ORCH-01",
      D: "MIS-ORCH-01",
    },
    primaryConceptId: "d1.subagents.explicit_context_passing",
    secondaryConceptIds: [
      "d1.orchestration.isolated_subagent_context",
      "d5.provenance.claim_source_mapping_preservation",
    ],
    taskStatementId: "1.3",
    examDomain: "D1",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://code.claude.com/docs/en/agent-sdk/subagents",
      "https://www.anthropic.com/engineering/multi-agent-research-system",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s3-h2-03",
    correctOption: "B",
    winningRationale:
      'In CCAR-F v1.2 canon (Task 2.3), constraining generic `fetch_url` into domain-validated `load_document` stops unapproved domain fetches, while forced `tool_choice` (`{"type":"tool","name":"extract_metadata"}`) guarantees mandatory first-step ordering before follow-up enrichment.',
    distractorRationales: {
      A: 'Incorrect (DA-1): Keeping `fetch_url` unconstrained and `tool_choice: "auto"` leaves both bad-domain fetches and skipped extraction steps possible.',
      B: "Correct: `load_document` constrains URLs programmatically, and forced `tool_choice` guarantees `extract_metadata` runs first before subsequent enrichment turns.",
      C: "Incorrect (DA-7): Merging extraction and enrichment into one generic tool removes step visibility and validation boundaries.",
      D: "Incorrect (DA-1): Natural-language marker checks ('VALIDATED_URL') offer zero deterministic enforcement compared to a validated tool and forced `tool_choice`.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-TOOL-06",
      C: "MIS-TOOL-02",
      D: "MIS-LOOP-01",
    },
    primaryConceptId: "d2.distribution.constrained_tool_alternatives",
    secondaryConceptIds: [
      "d2.distribution.tool_choice_modes",
      "d4.schema.tool_choice_extraction_forcing",
    ],
    taskStatementId: "2.3",
    examDomain: "D2",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s3-h2-04",
    correctOption: "D",
    winningRationale:
      // biome-ignore lint/suspicious/noTemplateCurlyInString: literal .mcp.json env expansion syntax
      "Standard SaaS integrations like Jira/Confluence should reuse vetted community MCP servers shared via `.mcp.json` with `${VAR}` env expansion, while sparse internal MCP tool descriptions must be enriched so Claude chooses them over built-in `Grep`.",
    distractorRationales: {
      A: "Incorrect (DA-2): Rebuilding a standard Jira MCP server wastes effort, and removing `Grep` breaks legitimate local code searches.",
      B: "Incorrect (DA-7): Static CSV dumps inside root `CLAUDE.md` go stale rapidly and bloat startup context for every session.",
      C: "Incorrect (DA-4): Committing `~/.claude.json` with hardcoded tokens mixes personal config into Git and exposes secrets.",
      D: "Correct: Community MCP servers via `.mcp.json` handle standard SaaS cleanly, and rich MCP descriptions guide selection past generic `Grep`.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      A: "MIS-MCP-02",
      B: "MIS-MCP-02",
      C: "MIS-MCP-01",
    },
    primaryConceptId: "d2.mcp.server_selection_discoverability",
    secondaryConceptIds: ["d2.mcp.config_scoping_env_expansion"],
    taskStatementId: "2.4",
    examDomain: "D2",
    sourceRefs: [EXAM_GUIDE_V1_2, "https://code.claude.com/docs/en/mcp"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s3-h2-05",
    correctOption: "A",
    winningRationale:
      "Changing a shared citation contract across 140 files in 4 packages carries high cross-pipeline risk. Entering Plan Mode with the `Explore` subagent isolates noisy discovery and produces an approved plan before switching to Direct Execution.",
    distractorRationales: {
      A: "Correct: Plan Mode plus `Explore` keeps verbose 140-file scans out of main context and aligns all four packages before modifying code.",
      B: "Incorrect (DA-7): Editing opportunistically in Direct Execution across four interconnected packages invites partial contract breakage and rework.",
      C: "Incorrect (DA-7): Reading 140 files directly into main context causes attention dilution before planning begins.",
      D: "Incorrect (DA-6): Running an untested unattended CI rewrite on a shared citation contract risks breaking six downstream pipelines simultaneously.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-CC-07",
      C: "MIS-MCP-03",
      D: "MIS-CC-07",
    },
    primaryConceptId: "d3.workflows.explore_subagent_isolation",
    secondaryConceptIds: ["d3.workflows.plan_mode_complex_changes"],
    taskStatementId: "3.4",
    examDomain: "D3",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://code.claude.com/docs/en/large-codebases",
      "https://code.claude.com/docs/en/sub-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s3-h2-06",
    correctOption: "B",
    winningRationale:
      "Task 3.6 mandates `-p` (`--print`) for non-interactive CI execution (avoiding TTY hangs) paired with `--output-format json` and `--json-schema` so downstream `jq` steps receive guaranteed structured findings without prose wrappers.",
    distractorRationales: {
      A: "Incorrect (DA-4): `CLAUDE_NONINTERACTIVE` and `--batch` are fabricated controls not recognized by Claude Code CLI.",
      B: "Correct: `claude -p --output-format json --json-schema ...` executes cleanly non-interactively and produces schema-conforming JSON for CI parsing.",
      C: "Incorrect (DA-1): Redirecting `/dev/null` is a fragile workaround, and asking in prose for 'no backticks' remains probabilistic.",
      D: "Incorrect (DA-4): `--headless` and `--format raw-json` are fabricated flags, and regex-stripping prose breaks downstream pipelines.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-CI-01",
      C: "MIS-CI-01",
      D: "MIS-CI-01",
    },
    primaryConceptId: "d3.ci.headless_print_and_json_schema",
    secondaryConceptIds: ["d3.ci.turn_and_budget_caps"],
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
    itemId: "item-mock-s3-h2-07",
    correctOption: "C",
    winningRationale:
      "Message Batches results are never guaranteed to match input array order. Correlating outputs by `custom_id` commits all 461 good extractions accurately, and selectively retrying only the 19 oversized PDFs after chunking avoids paying twice for 461 successes.",
    distractorRationales: {
      A: "Incorrect (DA-6): Indexing by array order scrambles regulatory records across PDFs, and dropping 19 filings loses required coverage silently.",
      B: "Incorrect (DA-7): Resubmitting all 480 PDFs wastes tokens on 461 already-completed files and still fails the 19 oversized ones identically.",
      C: "Correct: `custom_id` correlation maps unordered results safely while selective chunked retries fix strictly the 19 oversized PDFs.",
      D: "Incorrect (DA-2): Abandoning 50% batch savings because outputs are unordered misunderstands what `custom_id` solves natively.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-BATCH-02",
      B: "MIS-BATCH-02",
      D: "MIS-BATCH-02",
    },
    primaryConceptId: "d4.batch.custom_id_correlation_selective_retry",
    secondaryConceptIds: ["d4.batch.pre_batch_sync_sample_refinement"],
    taskStatementId: "4.5",
    examDomain: "D4",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://platform.claude.com/docs/en/build-with-claude/batch-processing",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s3-h2-08",
    correctOption: "D",
    winningRationale:
      "Same-session self-checking suffers from anchoring bias and misses misattributions of draft projections. An independent verification pass checking each claim against its cited excerpt and emitting per-claim support/confidence routes shaky assertions to human editors.",
    distractorRationales: {
      A: "Incorrect (DA-5): Self-review inside the generating turn remains anchored to the phrasing choices it just emitted.",
      B: "Incorrect (DA-1): Making every sentence hedge vaguely degrades editorial clarity without distinguishing verified facts from draft projections.",
      C: "Incorrect (DA-6): Deleting any paragraph with phrasing variation discards legitimate verified findings simply due to synonym changes.",
      D: "Correct: An independent verification pass grounded in cited excerpts calibrates routing between fast-track publication and human fact-checking.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-REVIEW-01",
      B: "MIS-PROMPT-01",
      C: "MIS-REVIEW-01",
    },
    primaryConceptId: "d4.review.verification_pass_calibrated_routing",
    secondaryConceptIds: ["d4.review.independent_fresh_reviewer"],
    taskStatementId: "4.6",
    examDomain: "D4",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s3-h2-09",
    correctOption: "C",
    winningRationale:
      "Averaging two credible estimates published eight months apart fabricates a number (20.6 GW) unsupported by either source and hides project-delay context. Preserving claim-source-date mappings and annotating both in a contested section upholds research provenance.",
    distractorRationales: {
      A: "Incorrect (DA-3): Averaging 18.4 GW and 22.9 GW invents a nonexistent forecast and hides real temporal divergence.",
      B: "Incorrect (DA-6): Silently deleting the March 2026 IEA baseline erases credible methodological history and misleads readers comparing forecasts.",
      C: "Correct: Preserving exact URLs and publication dates while surfacing both credible figures as contested gives executives transparent, verifiable intelligence.",
      D: "Incorrect (DA-6): Choosing by finish order and stripping dates/URLs destroys attribution and introduces arbitrary bias.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-PROV-01",
      B: "MIS-PROV-01",
      D: "MIS-PROV-01",
    },
    primaryConceptId: "d5.provenance.temporal_conflict_annotation",
    secondaryConceptIds: ["d5.provenance.claim_source_mapping_preservation"],
    taskStatementId: "5.6",
    examDomain: "D5",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://www.anthropic.com/engineering/multi-agent-research-system",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s3-h2-10",
    correctOption: "A",
    winningRationale:
      "Raw 60,000-token transcripts amplify lost-in-the-middle omission. Stripping noisy reasoning chains down to concise structured findings, placing key-findings summaries up front, and using clear section headers restores attention over every region.",
    distractorRationales: {
      A: "Correct: Trimmed structured upstream outputs, leading key-findings placement, and explicit headers directly counter middle-position omission.",
      B: "Incorrect (DA-7): Duplicating 60,000 tokens doubles context bloat and cost while leaving key findings buried in raw reasoning prose.",
      C: "Incorrect (DA-5): Moving critical instructions into the middle worsens position decay rather than improving recall.",
      D: "Incorrect (DA-7): Removing section headers turns structured multi-source evidence into an undifferentiated wall of text.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-CTX-02",
      C: "MIS-CTX-02",
      D: "MIS-CTX-02",
    },
    primaryConceptId: "d5.context.lost_in_the_middle_ordering",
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
];
