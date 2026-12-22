import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

/**
 * Server-only Answer Keys & Distractor Metadata — Exam Scenario 3:
 * Multi-Agent Research System.
 * Strictly isolated from client bundles (ADR-0006).
 */
export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-drill-s3-01",
    correctOption: "C",
    winningRationale:
      "Peer-to-peer invocation scatters routing, retries, and provenance across isolated worker contexts. A hub-and-spoke coordinator centralizes routing, aggregation, observability, and structured error handling cleanly.",
    distractorRationales: {
      A: "Incorrect (DA-5): A shared mutable buffer introduces race conditions without establishing a single routing or stop owner.",
      B: "Incorrect (DA-7): Collapsing all specialized roles into one monolithic prompt loses isolated context advantages and bloats tool selection.",
      C: "Correct: Centralizing orchestration in a hub-and-spoke coordinator eliminates hidden retry loops and preserves provenance end-to-end.",
      D: "Incorrect (DA-1): Verbal hop-limit warnings cannot guarantee deterministic cycle prevention across peer agents.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-ORCH-01",
      B: "MIS-TOOL-05",
      D: "MIS-HOOK-01",
    },
    primaryConceptId: "d1.orchestration.hub_and_spoke_routing",
    secondaryConceptIds: ["d1.orchestration.isolated_subagent_context"],
    taskStatementId: "1.2",
    examDomain: "D1",
    sourceRefs: [
      "https://www.anthropic.com/engineering/multi-agent-research-system",
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s3-02",
    correctOption: "A",
    winningRationale:
      "Multi-agent pipelines multiply token consumption and latency significantly, so running all five subagents for single-fact lookups wastes resources. Dynamic complexity dispatch reserves full fan-out strictly for broad queries.",
    distractorRationales: {
      A: "Correct: Selecting subagents dynamically by query complexity eliminates wasted latency and cost on straightforward factual lookups.",
      B: "Incorrect (DA-7): Executing unused workers and throwing away their output still pays full latency and token overhead.",
      C: "Incorrect (DA-5): Forcing analysts to route internal prompts pushes architectural orchestration onto end users.",
      D: "Incorrect (DA-7): Adding concurrency to unnecessary workers does not remove the wasted work for simple date queries.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-ORCH-02",
      C: "MIS-ORCH-04",
      D: "MIS-ORCH-02",
    },
    primaryConceptId: "d1.orchestration.dynamic_complexity_dispatch",
    secondaryConceptIds: ["d1.orchestration.hub_and_spoke_routing"],
    taskStatementId: "1.2",
    examDomain: "D1",
    sourceRefs: ["https://www.anthropic.com/engineering/multi-agent-research-system"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s3-03",
    correctOption: "D",
    winningRationale:
      "The delegation log directly implicates the coordinator: all three subtasks covered wafer fabs only. Fixing non-overlapping breadth partitioning and adding iterative gap-refinement at the coordinator layer addresses the actual root cause.",
    distractorRationales: {
      A: "Incorrect (DA-5): Blaming synthesis ignores the trace proving packaging and export controls were never delegated in the first place.",
      B: "Incorrect (DA-5): Lowering a worker's relevance threshold cannot surface documents for topics the coordinator never requested.",
      C: "Incorrect (DA-5): Broadening web-search adjectives does not override narrow fab-only subtask assignments from the coordinator.",
      D: "Correct: Logs pinpoint coordinator decomposition; non-overlapping partitions plus gap-refinement resolve omitted domains directly.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-ORCH-04",
      B: "MIS-ORCH-04",
      C: "MIS-ORCH-04",
    },
    primaryConceptId: "d1.orchestration.breadth_partitioning_refinement",
    secondaryConceptIds: ["d1.orchestration.hub_and_spoke_routing"],
    taskStatementId: "1.2",
    examDomain: "D1",
    sourceRefs: [
      "https://www.anthropic.com/engineering/multi-agent-research-system",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s3-04",
    correctOption: "C",
    winningRationale:
      "Delegating brittle step-by-step search scripts forces subagents to stop prematurely whenever real filings use different phrasing or annexes. Goal-oriented delegation states research objectives, scope boundaries, and evidence quality criteria so workers adapt autonomously.",
    distractorRationales: {
      A: "Incorrect (DA-7): Expanding a rigid script to 20 hardcoded queries bloats context and still misses unforeseen phrasing or filing structures.",
      B: "Incorrect (DA-5): Stripping search tools and pasting pre-selected paragraphs prevents autonomous discovery and shifts research labor onto the coordinator.",
      C: "Correct: Framing clear goals, scope, and evidence criteria empowers the subagent to adapt search queries and verify annexes cleanly.",
      D: "Incorrect (DA-1): Bold exhortations cannot overcome a rigid instruction literally ordering the worker to stop after 4 fixed steps.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-ORCH-04",
      B: "MIS-ORCH-04",
      D: "MIS-HOOK-01",
    },
    primaryConceptId: "d1.subagents.goal_oriented_delegation",
    secondaryConceptIds: ["d1.subagents.task_tool_spawning"],
    taskStatementId: "1.3",
    examDomain: "D1",
    sourceRefs: [
      "https://www.anthropic.com/engineering/multi-agent-research-system",
      "https://code.claude.com/docs/en/agent-sdk/subagents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s3-05",
    correctOption: "B",
    winningRationale:
      "Each spawned subagent starts with a clean isolated context window and sees none of the coordinator's prior turns or sibling outputs. Passing complete structured findings and source metadata explicitly solves the empty verification run.",
    distractorRationales: {
      A: "Incorrect (DA-5): Granting 'Task' does not expose a sibling subagent's private context window.",
      B: "Correct: Subagent context isolation requires explicitly injecting prior claims, excerpts, URLs, and dates inside the delegated prompt.",
      C: "Incorrect (DA-4): Running twice inside the same turn never automatically shares private sibling histories between subagents.",
      D: "Incorrect (DA-7): Adding turns cannot retrieve prior findings that were never passed into the verifier's initial prompt.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-ORCH-01",
      C: "MIS-ORCH-01",
      D: "MIS-ORCH-01",
    },
    primaryConceptId: "d1.subagents.explicit_context_passing",
    secondaryConceptIds: ["d1.orchestration.isolated_subagent_context"],
    taskStatementId: "1.3",
    examDomain: "D1",
    sourceRefs: [
      "https://code.claude.com/docs/en/agent-sdk/subagents",
      "https://www.anthropic.com/engineering/multi-agent-research-system",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s3-06",
    correctOption: "D",
    winningRationale:
      "Emitting multiple independent Task tool calls in the same coordinator turn runs the four regional subagents concurrently, cutting total wall-clock latency roughly to the slowest single region while preserving clean context isolation.",
    distractorRationales: {
      A: "Incorrect (DA-7): Stuffing four independent regions into one subagent blurs context and forfeits parallel execution speedups.",
      B: "Incorrect (DA-6): Cutting research turns arbitrarily degrades citation quality rather than fixing sequential dispatch.",
      C: "Incorrect (DA-2): Building external cron orchestration bypasses the coordinator's native parallel tool-call fan-out unnecessarily.",
      D: "Correct: Single-turn parallel Task fan-out executes independent regional investigations concurrently with isolated contexts.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-ORCH-02",
      B: "MIS-ORCH-02",
      C: "MIS-TOOL-01",
    },
    primaryConceptId: "d1.subagents.parallel_turn_fanout",
    secondaryConceptIds: ["d1.orchestration.isolated_subagent_context"],
    taskStatementId: "1.3",
    examDomain: "D1",
    sourceRefs: [
      "https://www.anthropic.com/engineering/multi-agent-research-system",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s3-07",
    correctOption: "A",
    winningRationale:
      "Untyped string parameters invite malformed queries, and dumping 40-page raw HTML with opaque status integers wastes tokens and degrades reasoning. Tight parameter schemas paired with concise, unambiguous structured return contracts fix both input and output reliability.",
    distractorRationales: {
      A: "Correct: Explicit typed schemas with IPC examples and clean structured returns remove both malformed queries and noisy HTML parsing errors.",
      B: "Incorrect (DA-2): Building external query-rewriter and HTML-proxy microservices over-engineers around poor tool schemas and return payloads.",
      C: "Incorrect (DA-6): Disabling indexed MCP search for ad-hoc regexes over raw XML forfeits structured patent lookups unnecessarily.",
      D: "Incorrect (DA-7): Raising turn limits merely subsidizes more wasted turns guessing parameter rules and digging through navigation HTML.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      B: "MIS-TOOL-01",
      C: "MIS-ERR-01",
      D: "MIS-CTX-02",
    },
    primaryConceptId: "d2.tools.agent_friendly_return_contracts",
    secondaryConceptIds: ["d2.tools.rich_tool_descriptions"],
    taskStatementId: "2.1",
    examDomain: "D2",
    sourceRefs: [
      "https://www.anthropic.com/engineering/writing-tools-for-agents",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s3-08",
    correctOption: "C",
    winningRationale:
      "Bounded local retries belong strictly on transient retryable errors (HTTP 503). Retrying permanent 403 paywall errors wastes turns, while aborting sibling workers throws away valid research progress; unresolved errors should propagate structurally with partial results.",
    distractorRationales: {
      A: "Incorrect (DA-6): Blindly retrying permanent 403 denials wastes budget, and returning empty success masks real failures.",
      B: "Incorrect (DA-6): Terminating the whole multi-agent job on one recoverable 503 wastes all healthy sibling research work.",
      C: "Correct: Retry only transient isRetryable errors locally, skip permanent 403 retries, and propagate unresolved errors with partial context.",
      D: "Incorrect (DA-3): Guessing retryability from raw text length discards deterministic error taxonomy metadata.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-ERR-01",
      B: "MIS-ERR-01",
      D: "MIS-TOOL-03",
    },
    primaryConceptId: "d2.errors.bounded_local_retry_propagation",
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
    itemId: "item-drill-s3-09",
    correctOption: "D",
    winningRationale:
      "Replacing an unrestricted generic URL fetcher with a constrained domain-validated alternative enforces least privilege inside the tool contract itself, preventing off-domain scraping and internal URL probing deterministically.",
    distractorRationales: {
      A: "Incorrect (DA-1): Prompt reminders cannot guarantee a subagent with raw fetch_url will never probe unauthorized URLs.",
      B: "Incorrect (DA-7): Adding 18 extra tools worsens selection accuracy and expands attack surface instead of constraining access.",
      C: "Incorrect (DA-5): Removing document access forces unsustainable manual pasting and breaks automated regulatory research.",
      D: "Correct: load_approved_document validates document IDs/URLs deterministically while keeping legitimate research friction-free.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-HOOK-01",
      B: "MIS-TOOL-05",
      C: "MIS-ORCH-01",
    },
    primaryConceptId: "d2.distribution.constrained_tool_alternatives",
    secondaryConceptIds: ["d2.distribution.role_scoped_toolsets"],
    taskStatementId: "2.3",
    examDomain: "D2",
    sourceRefs: [
      "https://www.anthropic.com/engineering/writing-tools-for-agents",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s3-10",
    correctOption: "A",
    winningRationale:
      "Under CCAR-F v1.2 canon, forced named tool_choice guarantees extract_citation_metadata runs first before enrichment steps. Switching back to 'auto' on subsequent turns lets follow-up tools and final prose synthesis execute normally.",
    distractorRationales: {
      A: "Correct: Forcing the named extraction tool on turn 1 guarantees step ordering, while 'auto' on later turns allows synthesis to finish.",
      B: "Incorrect (DA-1): Emphatic punctuation still leaves a non-zero chance Claude skips the required first tool call.",
      C: "Incorrect (DA-6): Leaving forced tool_choice on every turn traps the workflow in an infinite metadata-extraction loop.",
      D: "Incorrect (DA-1): Regex parsing free-form prose sacrifices guaranteed schema compliance and breaks on phrasing variations.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      B: "MIS-TOOL-06",
      C: "MIS-TOOL-06",
      D: "MIS-LOOP-01",
    },
    primaryConceptId: "d2.distribution.tool_choice_modes",
    secondaryConceptIds: ["d2.distribution.role_scoped_toolsets"],
    taskStatementId: "2.3",
    examDomain: "D2",
    sourceRefs: [
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s3-11",
    correctOption: "B",
    winningRationale:
      "Passing raw 60 KB SEC HTML/JSON dumps into the coordinator exhausts context budget and lowers synthesis accuracy. Subagents should trim verbose payloads and return concise structured facts, short excerpts, URLs, and dates.",
    distractorRationales: {
      A: "Incorrect (DA-7): Wrapping full HTML in code fences preserves every irrelevant tag and accelerates coordinator saturation.",
      B: "Correct: Trimming tool output and returning structured cited facts preserves provenance while slashing context bloat.",
      C: "Incorrect (DA-6): Stripping URLs and excerpts destroys verifiability and breaks claim-source provenance downstream.",
      D: "Incorrect (DA-7): Raising output token limits does nothing to prevent bloated raw inputs from degrading reasoning quality.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CTX-02",
      C: "MIS-PROV-01",
      D: "MIS-CTX-02",
    },
    primaryConceptId: "d5.context.tool_output_trimming_and_summaries",
    secondaryConceptIds: ["d5.provenance.claim_source_mapping_preservation"],
    taskStatementId: "5.1",
    examDomain: "D5",
    sourceRefs: [
      "https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents",
      "https://www.anthropic.com/engineering/multi-agent-research-system",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s3-12",
    correctOption: "D",
    winningRationale:
      "Long unheadered context suffers lost-in-the-middle recall decay. Placing a concise key-findings summary at the beginning with explicit section headers—paired with sliding-window trimming of filler—keeps mid-report contradictions visible.",
    distractorRationales: {
      A: "Incorrect (DA-3): Random shuffling relies on luck rather than reliably placing critical findings in high-attention positions.",
      B: "Incorrect (DA-7): Removing structure makes boundaries harder to scan and worsens missed contradictions across memos.",
      C: "Incorrect (DA-6): Dropping the first and last memos discards valid supporting evidence arbitrarily.",
      D: "Correct: Front-loading a structured key-findings summary with explicit headers counters middle-position recall decay directly.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CTX-02",
      B: "MIS-CTX-02",
      C: "MIS-CTX-02",
    },
    primaryConceptId: "d5.context.lost_in_the_middle_ordering",
    secondaryConceptIds: ["d5.context.sliding_windows_and_tool_overhead"],
    taskStatementId: "5.1",
    examDomain: "D5",
    sourceRefs: [
      "https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s3-13",
    correctOption: "C",
    winningRationale:
      "Partial regional outages should degrade gracefully rather than aborting completed work or hiding missing data. Explicit coverage-gap annotations show readers exactly which findings are well-supported versus unavailable.",
    distractorRationales: {
      A: "Incorrect (DA-6): Aborting all three regions throws away verified North American and Asian safety findings unnecessarily.",
      B: "Incorrect (DA-6): Omitting Europe silently misleads stakeholders into assuming the review achieved full global coverage.",
      C: "Correct: Annotating well-supported sections alongside the European maintenance gap delivers honest, actionable partial synthesis.",
      D: "Incorrect (DA-6): Fabricating European findings from Asian trends violates factual grounding and creates regulatory risk.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-ERR-01",
      B: "MIS-ERR-01",
      D: "MIS-PROV-01",
    },
    primaryConceptId: "d5.errors.synthesis_coverage_annotations",
    secondaryConceptIds: ["d5.errors.graceful_degradation_vs_suppression"],
    taskStatementId: "5.3",
    examDomain: "D5",
    sourceRefs: [
      "https://www.anthropic.com/engineering/multi-agent-research-system",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s3-14",
    correctOption: "A",
    winningRationale:
      "Free-form coordinator compression detaches claims from their origins. Passing explicit claim-source mapping structs (claim, verbatim excerpt, doc name or URL, date) through synthesis preserves exact provenance auditable by legal reviewers.",
    distractorRationales: {
      A: "Correct: Structured claim-source records retain verbatim excerpts, URLs, and dates intact through every synthesis step.",
      B: "Incorrect (DA-6): Reconstructing citations afterward via guessing introduces misattributed footnotes and unverified links.",
      C: "Incorrect (DA-1): Verbal accuracy reminders cannot restore source metadata that intermediate summarization already discarded.",
      D: "Incorrect (DA-6): A flat unlinked bibliography prevents auditors from verifying which source backs each specific claim.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      B: "MIS-PROV-01",
      C: "MIS-PROV-01",
      D: "MIS-PROV-01",
    },
    primaryConceptId: "d5.provenance.claim_source_mapping_preservation",
    secondaryConceptIds: ["d5.provenance.temporal_conflict_annotation"],
    taskStatementId: "5.6",
    examDomain: "D5",
    sourceRefs: [
      "https://platform.claude.com/docs/en/build-with-claude/citations",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s3-15",
    correctOption: "B",
    winningRationale:
      "When credible sources differ across dates and measurement definitions, averaging or discarding one figure hides genuine methodological and temporal divergence. Presenting both inside structured tables separating established vs. contested findings preserves accuracy.",
    distractorRationales: {
      A: "Incorrect (DA-6): Discarding the 2024 retrospective erases historical context and conflates forecast methodology with measured actuals.",
      B: "Correct: Preserving both figures with dates, methodology, established-vs-contested framing, and tabular rendering keeps synthesis faithful.",
      C: "Incorrect (DA-3): Averaging incompatible metrics (retrospective mass-weight vs. lithium-equivalent forecast) fabricates a meaningless 70% proxy.",
      D: "Incorrect (DA-6): Dropping the entire metric hides key domain evidence instead of transparently annotating disagreement.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      A: "MIS-PROV-01",
      C: "MIS-PROV-01",
      D: "MIS-PROV-01",
    },
    primaryConceptId: "d5.provenance.temporal_conflict_annotation",
    secondaryConceptIds: ["d5.provenance.format_matched_synthesis_rendering"],
    taskStatementId: "5.6",
    examDomain: "D5",
    sourceRefs: [
      "https://platform.claude.com/docs/en/build-with-claude/citations",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-22",
  },
];
