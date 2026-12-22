import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  // ==========================================================================
  // S3 — typeA-half1 (10 items: 3 D1, 2 D2, 2 D3, 2 D4, 1 D5)
  // ==========================================================================
  {
    itemId: "item-mock-s3-h1-01",
    pool: "mock",
    scenarioId: "S3",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "Marlowe BioIntel runs a multi-agent research platform with four specialized subagents: `literature_search`, `patent_scan`, `clinical_extractor`, and `brief_writer`. Engineers recently allowed subagents to send direct messages to one another without passing through the coordinator. Within a week, audit logs show missing intermediate citations, silent timeout swallows, and circular retries that are nearly impossible to trace.",
    stem: "Which orchestration topology restores observability, consistent error handling, and controlled information flow?",
    options: {
      A: "Add a shared mutable Markdown scratchpad where all four subagents append raw findings simultaneously without coordinator review.",
      B: "Grant every subagent a `broadcast_note` tool so peer timeout errors echo into every sibling subagent's prompt window directly.",
      C: "Merge all four specialized subagents into one monolithic prompt loop so no inter-agent routing or handoff boundary remains.",
      D: "Enforce hub-and-spoke orchestration: route handoffs, aggregation, and error handling through the coordinator.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s3-h1-02",
    pool: "mock",
    scenarioId: "S3",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "At Veridian Market Analytics, a team configured three specialized `AgentDefinition` entries (`filings_agent`, `news_agent`, `synthesis_agent`) for their Claude Agent SDK research coordinator. When launched, the coordinator responds with prose describing a research plan instead of spawning any subagents—and a second engineer wrongly suggested relying on `allowedTools` alone to prevent the `synthesis_agent` from calling `Bash`.",
    artifactExhibit: {
      title: "Current Coordinator Options",
      kind: "code",
      language: "typescript",
      filename: "src/research/coordinator.ts",
      content: `const options = {
  allowedTools: ["Read", "WebFetch"],
  agents: {
    filings_agent: { description: "Analyze quarterly filings", prompt: "...", tools: ["fetch_filing"] },
    news_agent: { description: "Gather trade news", prompt: "...", tools: ["search_press"] },
    synthesis_agent: { description: "Write cited brief", prompt: "...", tools: ["read_evidence"] },
  },
};`,
    },
    stem: "Which configuration fix enables coordinator subagent spawning AND accurately restricts subagent tools under CCAR-F v1.2?",
    options: {
      A: "Keep `allowedTools` unchanged and add a system-prompt note instructing the coordinator to emit plain JSON naming `filings_agent`.",
      B: 'Add `"Task"` to coordinator `allowedTools` to spawn subagents; restrict each via `AgentDefinition.tools` or `deny` rules (`allowedTools` auto-approves, not blocks).',
      C: "Replace `agents` with `subagent_prompts` and rely on coordinator `allowedTools` to block `Bash` inside each spawned subagent.",
      D: "Remove `tools` arrays from every `AgentDefinition` so subagents inherit the coordinator's auto-approved tool list safely.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s3-h1-03",
    pool: "mock",
    scenarioId: "S3",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "Helios Semiconductor Briefs' coordinator investigates four independent wafer-supply regions (Taiwan, South Korea, Japan, and Europe) before synthesizing a quarterly risk brief. Tracing the coordinator shows it spends 4 sequential turns calling `Task` once per turn, multiplying total wall-clock research latency nearly 4x.",
    stem: "How should the coordinator invoke those four independent regional research subagents to cut wall-clock latency cleanly?",
    options: {
      A: "Have the coordinator spawn Taiwan first and instruct Taiwan's subagent to spawn South Korea once its own findings finish.",
      B: "Launch four separate coordinator processes manually via a shell script and concatenate their terminal outputs after completion.",
      C: "Emit all four independent `Task` calls in one coordinator turn so subagents run concurrently, then aggregate their `tool_result` reports.",
      D: "Combine all four regional research mandates into a single giant subagent prompt so the coordinator emits only one `Task` invocation per brief.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s3-h1-04",
    pool: "mock",
    scenarioId: "S3",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "Osprey Climate Finance's research pipeline exposes two near-identical tools: `analyze_content` ('Analyzes text content') and `analyze_document` ('Analyzes documents and text'). Analysts report the subagent frequently feeds raw HTML search snippets into the PDF-table extractor or sends 60-page regulatory PDFs into the snippet summarizer.",
    stem: "What is the highest-leverage first fix to eliminate cross-tool misrouting?",
    options: {
      A: "Split into distinct tools (`extract_web_results`, `summarize_content`, `verify_claim_against_source`) with rich formats, examples, and boundaries.",
      B: "Build a separate fine-tuned routing microservice that inspects payload byte length before allowing either tool call to execute.",
      C: "Merge `analyze_content` and `analyze_document` into one generic `process_anything` endpoint accepting arbitrary raw text payloads.",
      D: "Keep both minimal descriptions unchanged and add a bold sentence in the user prompt asking Claude to pick the better tool carefully.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s3-h1-05",
    pool: "mock",
    scenarioId: "S3",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "In Calyx Maritime Policy's multi-agent fleet, `document_analyst` stays tightly scoped to 4 read-only bulletin tools so it never runs arbitrary scrapers or mutates records. However, 65% of its tasks pause just to round-trip back through the coordinator for a single lightweight read-only check (`verify_bulletin_hash`), creating heavy coordinator bottleneck latency.",
    stem: "Which tool-distribution change removes that bottleneck while preserving strict role boundaries and least privilege?",
    options: {
      A: "Grant all 18 platform MCP tools—including scraper and write tools—to `document_analyst` to eliminate coordinator round-trips.",
      B: "Keep `verify_bulletin_hash` out of `document_analyst` and instruct the coordinator in prose to prefetch hashes for every file upfront.",
      C: "Let `document_analyst` spawn peer subagents directly via `Task` whenever it wants to check a bulletin hash without coordinator oversight.",
      D: "Grant one narrow read-only fast-path tool (`verify_bulletin_hash`); route scrapes and writes via coordinator.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s3-h1-06",
    pool: "mock",
    scenarioId: "S3",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "Engineers building Granite Defense Filings' research tooling use Claude Code interactively to run local parsers. Security policy mandates that Claude Code must NEVER execute `curl` against external publish endpoints or delete files under `archive/primary-sources/`—zero exceptions permitted even if a developer prompt implies urgency.",
    stem: "Which Claude Code configuration enforces those hard prohibitions deterministically?",
    options: {
      A: 'Document both forbidden actions in uppercase inside root `CLAUDE.md` under a section titled "Strict Compliance Mandates."',
      B: "Place the prohibition rules inside `~/.claude/skills/security/SKILL.md` so engineers remember to invoke `/security` before editing parsers.",
      C: "Add explicit `deny` permission rules in Claude Code settings matching the blocked `Bash` commands and protected archive paths.",
      D: 'Pass `--append-system-prompt "Never delete archived sources"` in CI runs while leaving interactive developer sessions unconstrained.',
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s3-h1-07",
    pool: "mock",
    scenarioId: "S3",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "Northstar Grid Research runs two distinct automated Claude Code workflows in GitHub Actions: (Workflow 1) an automated pull-request code review on their research-pipeline repo, and (Workflow 2) a headless CLI research-schema check that needs extra citation-format rules layered on top of Claude Code's built-in defaults.",
    stem: "How should `REVIEW.md`, `--system-prompt`, and `--append-system-prompt` be applied across those two CCAR-F v1.2 workflows?",
    options: {
      A: "Put citation rules in `--system-prompt` for Workflow 2 to preserve defaults, and copy CI turn-limit flags into `REVIEW.md`.",
      B: "Put PR review criteria in `REVIEW.md` (Workflow 1), and use `--append-system-prompt` in Workflow 2 so defaults remain intact.",
      C: "Store Workflow 2's schema prompt in `REVIEW.md`, since `REVIEW.md` configures all headless Claude Code commands globally.",
      D: "Use `--system-prompt` in both workflows expecting it to merge cleanly alongside built-in tool instructions automatically.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s3-h1-08",
    pool: "mock",
    scenarioId: "S3",
    mockBlock: "typeA-half1",
    scenarioBrief:
      'Redrock AgTech Insights extracts source classifications from heterogeneous agricultural filings via `tool_use` + JSON Schema. Originally `source_type` allowed only `["peer_reviewed", "trade_press", "regulatory"]`. Analysts now encounter municipal water memos, satellite dataset READMEs, and ambiguous scanned handouts, causing frequent misclassifications.',
    artifactExhibit: {
      title: "Current Source Classification Property",
      kind: "json",
      filename: "schemas/citation-record.json",
      content: `{
  "properties": {
    "source_type": {
      "type": "string",
      "enum": ["peer_reviewed", "trade_press", "regulatory"]
    }
  },
  "required": ["source_type"]
}`,
    },
    stem: "Which schema evolution handles ambiguous and novel filing types accurately without losing downstream analytics structure?",
    options: {
      A: 'Add `"unclear"` plus `"other"` with a `source_type_detail` field, paired with format-normalization guidance in the prompt.',
      B: "Replace the enum with an unconstrained free-text `source_type` string so each subagent invents labels suited to novel memos.",
      C: "Keep the three-value enum locked and instruct Claude to pick whichever existing label feels closest for municipal water memos.",
      D: "Retry extraction three times whenever a scanned handout fails to match `peer_reviewed`, `trade_press`, or `regulatory`.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s3-h1-09",
    pool: "mock",
    scenarioId: "S3",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "Saffron Pharma Regulatory runs asynchronous literature-extraction jobs on the Message Batches API to capture 50% cost savings. Product guarantees analysts a **30-hour end-to-end SLA** from document upload to indexed citation, and each batch has an upper processing window of up to 24 hours with no guaranteed early-completion SLA. The team wants buffer time for targeted retries on occasional failed records.",
    stem: "Which batch submission cadence satisfies the 30-hour SLA reliably?",
    options: {
      A: "Submit one batch every 24 hours with no buffer if it takes the full 24h.",
      B: "Submit batches every 4 hours (4h wait + up to 24h processing = 28h worst case, keeping a 2-hour retry buffer).",
      C: "Submit once every 18 hours assuming batches finish in under 6 hours on average.",
      D: "Submit each PDF as a 1-item batch and poll synchronously in one HTTP request.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s3-h1-10",
    pool: "mock",
    scenarioId: "S3",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "During a four-region patent-landscape run at Marlowe BioIntel, the coordinator receives complete verified filings from the US, EU, and Japan subagents, while the fourth regional registry subagent hits an HTTP 504 gateway timeout after exhausting its local transient retries.",
    stem: "How should the subagent and coordinator handle this partial outage in the error payload and final synthesis report?",
    options: {
      A: 'Catch the HTTP 504 and return `{ "filings": [], "status": "ok" }` so the final brief renders cleanly with zero error notices.',
      B: "Propagate the HTTP 504 straight to the top-level runner and abort the entire four-region brief, discarding completed US, EU, and Japan results.",
      C: 'Replace structured timeout details with plain text "Regional lookup unavailable" and omit coverage gaps from the brief.',
      D: "Return structured failure context (`failure_type`, `attempted_query`, `partial_results`), synthesize three regions, and flag the gap.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },

  // ==========================================================================
  // S3 — typeA-half2 (10 items: 2 D1, 2 D2, 2 D3, 2 D4, 2 D5)
  // ==========================================================================
  {
    itemId: "item-mock-s3-h2-01",
    pool: "mock",
    scenarioId: "S3",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "Osprey Climate Finance's research coordinator currently dispatches all five subagents (`web_search`, `filing_parser`, `historical_compare`, `fact_verifier`, `longform_synthesizer`) on every incoming user request—even simple single-metric lookups like 'What year did the EU CBAM transition phase begin?' Meanwhile, broad competitive-landscape briefs sometimes stop after pass one with obvious regional blind spots.",
    stem: "Which coordinator design solves both the wasted simple-query overhead and the incomplete broad-report coverage?",
    options: {
      A: "Route simple queries to minimal subagents by complexity, and add iterative coordinator gap refinement on broad research briefs.",
      B: "Keep all five subagents mandatory on every request and shorten each subagent's system prompt to reduce token spend on simple lookups.",
      C: "Require analysts to pick which subset of the five subagents to launch via checkboxes before submitting any research question.",
      D: "Run the full five-agent pipeline twice on every request and let the synthesizer select whichever draft comes back longer.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s3-h2-02",
    pool: "mock",
    scenarioId: "S3",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "Veridian Market Analytics' `synthesis_agent` receives coordinator prompts reading: 'Combine the analyst findings from earlier in this session and cite every page accurately.' Because subagents run in isolated contexts, the `synthesis_agent` produces hallucinated page numbers and mixes up which URL supported which claim.",
    artifactExhibit: {
      title: "Coordinator Delegation Payload (Current)",
      kind: "json",
      filename: "logs/synthesis-task-call.json",
      content: `{
  "tool": "Task",
  "input": {
    "subagent_type": "synthesis_agent",
    "prompt": "Synthesize the filings and press findings collected in the previous turns into an executive brief with exact page citations."
  }
}`,
    },
    stem: "Why is `synthesis_agent` fabricating citations, and how should the coordinator fix the handoff?",
    options: {
      A: "Because `synthesis_agent` lacks web search; grant live scrapers so it can re-discover and verify each cited source URL independently.",
      B: "Because `Task` prompts exclude JSON; keep prompts short and ask it to cite cautiously.",
      C: "Subagents lack parent history; embed structured findings (`source_url`, `doc_name`, `page_number`, `excerpt`) in `Task`.",
      D: "Because `synthesis_agent` lacks turns; raise `--max-turns` so it recalls parent history.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s3-h2-03",
    pool: "mock",
    scenarioId: "S3",
    mockBlock: "typeA-half2",
    scenarioBrief:
      'Helios Semiconductor Briefs\' document-ingestion pipeline originally gave its extraction subagent an unconstrained `fetch_url` tool and `tool_choice: "auto"`. Two issues appeared in logs: (1) on 14% of runs the agent attempted to fetch unverified random domains instead of approved filing repositories, and (2) on 11% of runs it skipped calling `extract_metadata` before running enrichment steps, returning conversational prose instead.',
    stem: "Under CCAR-F v1.2 canon, which tool-design and `tool_choice` pairing fixes both failure modes?",
    options: {
      A: 'Keep `fetch_url` unconstrained and leave `tool_choice: "auto"` with a stricter domain-allowlist sentence in the user prompt.',
      B: 'Replace `fetch_url` with domain-validated `load_document`, and force `tool_choice: { "type": "tool", "name": "extract_metadata" }` first.',
      C: "Keep `fetch_url` unchanged and merge `extract_metadata` into one `auto_enrich_everything` tool invoked via prompt prose.",
      D: 'Ask Claude to emit "VALIDATED_URL" in prose before calling `fetch_url` directly with `tool_choice: "auto"`.',
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s3-h2-04",
    pool: "mock",
    scenarioId: "S3",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "Calyx Maritime Policy wants its research-ops engineers in Claude Code to pull standard Jira research tickets and Confluence briefs alongside local Markdown memos. Engineers currently debate writing a custom Jira MCP server from scratch—and meanwhile, on an existing internal terminology MCP tool with a one-line description ('Searches glossary'), Claude ignores it and falls back to built-in `Grep` over stale repo files.",
    stem: "Which MCP integration plan aligns best with CCAR-F v1.2 Task 2.4?",
    options: {
      A: "Build a custom Jira MCP server from scratch and remove `Grep` from engineers' tools so Claude selects the glossary tool.",
      B: "Skip MCP for Jira and Confluence entirely, exporting weekly CSV dumps directly into root `CLAUDE.md` for reference.",
      C: "Store personal Jira tokens hardcoded inside `~/.claude.json` and commit that file to Git alongside the glossary tool.",
      D: "Use a vetted community Jira/Confluence MCP server in `.mcp.json` with env expansion; enrich the glossary tool description.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s3-h2-05",
    pool: "mock",
    scenarioId: "S3",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "Before altering the shared citation-normalization contract used by six downstream research pipelines at Redrock AgTech Insights, an engineer opens Claude Code. Mapping every caller requires scanning 140 files across four packages and produces verbose search output before any design decision is even clear.",
    stem: "Which Claude Code workflow keeps discovery noise isolated while choosing a safe cross-pipeline change plan?",
    options: {
      A: "Use Plan Mode and delegate 140-file discovery to `Explore` before switching to Direct Execution.",
      B: "Stay in Direct Execution from turn one and modify each downstream pipeline opportunistically as callers are found.",
      C: "Call `Read` on all 140 files directly inside the main interactive session before outlining any contract change plan.",
      D: "Disable Plan Mode globally and run an unattended CI job without tests to refactor the citation contract overnight.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s3-h2-06",
    pool: "mock",
    scenarioId: "S3",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "Granite Defense Filings runs an automated CI validation step invoking Claude Code to check newly added research-brief templates and emit machine-parseable compliance findings matching a strict JSON schema. Currently, the CI script hangs waiting for terminal input and fails downstream `jq` parsing whenever prose wraps the JSON.",
    stem: "Which CLI invocation resolves both the interactive hang and the unreliable output format?",
    options: {
      A: 'Set `CLAUDE_NONINTERACTIVE=1` and run `claude --batch "Validate brief templates"` piped directly into `jq` for parsing.',
      B: 'Run `claude -p --output-format json --json-schema "$(cat schemas/finding.json)" "Validate brief templates"`.',
      C: 'Append `< /dev/null` to interactive `claude` and ask in prose to "print raw JSON with no markdown backticks."',
      D: "Run `claude --headless --format raw-json` without `-p` or `--json-schema` and regex-strip prose commentary afterward.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s3-h2-07",
    pool: "mock",
    scenarioId: "S3",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "Saffron Pharma Regulatory submitted 480 regulatory PDFs in a single Message Batches API job. When results return, records are out of submission order and 19 PDFs failed with `max_tokens`/context-length errors while 461 succeeded cleanly.",
    artifactExhibit: {
      title: "Batch Result Summary",
      kind: "log",
      filename: "jobs/batch-480-summary.log",
      content: `Batch ID: msgbatch_019a4f8c
Submitted: 480 documents (each tagged with custom_id: "doc-<sha8>")
Succeeded: 461 (returned in non-sequential order)
Errored:    19 (oversized multi-annex PDFs exceeding context limit)`,
    },
    stem: "How should the ingestion pipeline process the completed batch results and recover the 19 failed PDFs?",
    options: {
      A: "Match each returned record to its source PDF by array index position, and discard the 19 oversized failures silently.",
      B: "Resubmit all 480 regulatory PDFs in a fresh Message Batches job after increasing the global batch timeout and retry counter.",
      C: "Correlate results by `custom_id`, commit the 461 successes, and resubmit the 19 failed PDFs chunked into smaller sections.",
      D: "Switch the entire 480-document nightly pipeline back to synchronous API calls because batch outputs arrive out of order.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s3-h2-08",
    pool: "mock",
    scenarioId: "S3",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "Northstar Grid Research publishes weekly executive energy briefings synthesized from multi-agent runs. Editors catch occasional subtle misattributions where a secondary projection from a draft memo gets phrased as an established grid-operator fact. Editors want high-confidence verified claims fast-tracked while uncertain claims route to human fact-checkers.",
    stem: "Which review-architecture addition best enables calibrated editorial routing?",
    options: {
      A: "Ask the synthesis agent inside the same turn to re-read its draft and bold sentences it considers uncertain.",
      B: "Add a blanket prompt instruction telling the synthesizer to hedge cautiously on every sentence regardless of source quality.",
      C: "Run the exact same synthesis prompt twice and delete any paragraph whose wording differs slightly between the two drafts.",
      D: "Add an independent verification pass checking claims against excerpts and routing uncertain claims to human editors.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s3-h2-09",
    pool: "mock",
    scenarioId: "S3",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "Two credible sources gathered by Marlowe BioIntel's research subagents report conflicting figures for 2026 global electrolyzer capacity: an IEA outlook published in March 2026 lists 18.4 GW, while an industry consortium update published in November 2026 lists 22.9 GW after project delays shifted commissioning schedules. The synthesizer currently averages them into 'roughly 20.6 GW' with no dates or source links.",
    stem: "How should provenance and conflicting credible statistics be preserved through synthesis?",
    options: {
      A: "Keep averaging credible conflicting estimates so executives receive a single headline figure each quarter.",
      B: "Drop the March 2026 IEA outlook silently without mentioning any discrepancy, methodology shift, or publication date.",
      C: "Preserve claim-source-date mappings and list both figures under contested estimates with dates and scope notes.",
      D: "Keep whichever regional subagent finished first and strip source URLs and publication dates to cut executive clutter.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s3-h2-10",
    pool: "mock",
    scenarioId: "S3",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "At Helios Semiconductor Briefs, the `synthesis_agent` receives 60,000 tokens of raw concatenated upstream subagent transcripts (including verbose search reasoning chains and repeated navigation menus). Evaluations show the final executive brief accurately cites facts from the first and last 10% of the input, but systematically omits critical supply-bottleneck findings buried in the middle 50%.",
    stem: "Which CCAR-F v1.2 context-engineering adjustment directly resolves those omitted middle-section findings?",
    options: {
      A: "Trim subagent outputs to structured facts, put key findings first, and use clear section headers.",
      B: "Duplicate the entire 60,000-token raw transcript twice so every middle finding appears in both halves of the input.",
      C: "Keep raw reasoning chains intact and move the prompt's main instruction sentence to the middle of the transcript.",
      D: "Remove section headers so raw subagent outputs merge seamlessly into a single continuous prose stream without breaks.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
