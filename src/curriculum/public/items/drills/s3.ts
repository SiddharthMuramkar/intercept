import type { AssessmentItemPublic } from "@/curriculum/schema";

/**
 * Client-safe Scenario Drill Assessment Items — Exam Scenario 3:
 * Multi-Agent Research System.
 * Pool: "drill" | Blueprint: CCAR-F v1.2 | Strictly zero key or rationale fields.
 */
export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-drill-s3-01",
    pool: "drill",
    scenarioId: "S3",
    scenarioBrief:
      "An equity-research firm runs a multi-agent system with three specialized workers—web search, PDF filing analysis, and citation checking—that currently invoke one another directly peer-to-peer.",
    artifactExhibit: {
      title: "Observed Multi-Agent Call Topology",
      kind: "architecture_table",
      content: `| Failure Symptom | Observed Execution Trace |
| --- | --- |
| Duplicate searches | Web search and PDF workers both trigger citation checks independently |
| Lost provenance | Citation excerpts drop when passed sideways between worker sessions |
| Hidden retry loops | Workers bounce conflicting numbers back and forth without a stop owner |`,
    },
    stem: "Which orchestration redesign restores clean observability, error ownership, and provenance across the research pipeline?",
    options: {
      A: "Add a shared scratch buffer that peers overwrite concurrently while keeping sideways worker-to-worker call edges active.",
      B: "Collapse all three workers into one monolithic prompt holding every web, PDF, and verify tool.",
      C: "Use a hub-and-spoke coordinator owning routing, aggregation, observability, errors, and subagent calls.",
      D: "Warn peer workers in prompt prose never to invoke one another more than twice per ticker.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s3-02",
    pool: "drill",
    scenarioId: "S3",
    scenarioBrief:
      "A regulatory-affairs research platform runs a fixed 5-subagent pipeline (news search, patent scan, agency docket parser, statistical verifier, and executive brief writer) for every incoming question.",
    stem: "Roughly 60% of analyst requests simply ask for the published effective date of a named standard, yet they wait through all five subagents and incur unnecessary cost and latency. What architectural adjustment resolves this?",
    options: {
      A: "Dispatch subagents dynamically by query complexity instead of running all five on simple lookups.",
      B: "Run all five subagents on every query and instruct the brief writer to discard unused sections silently afterward.",
      C: "Remove the coordinator and make analysts pick internal subagent prompts manually each time.",
      D: "Double parallelism for all five workers on date lookups so unused subagents finish sooner.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s3-03",
    pool: "drill",
    scenarioId: "S3",
    scenarioBrief:
      "An industrial-strategy team asks its multi-agent system to assess semiconductor supply-chain resilience. All three workers return coherent, well-cited briefs, yet the final report covers only wafer fabrication while omitting advanced packaging, lithography tooling, and export controls.",
    artifactExhibit: {
      title: "Coordinator Delegation Log",
      kind: "log",
      filename: "coordinator-trace.log",
      content: `[turn 1] delegated subtask_1 = "Leading-edge wafer fab capacity"
[turn 1] delegated subtask_2 = "Foundry fab expansion timelines"
[turn 1] delegated subtask_3 = "Regional wafer fab subsidies"`,
    },
    stem: "What is the root cause of the missing topics and the right corrective action?",
    options: {
      A: "Synthesis ignored packaging and export findings; tighten completeness formatting rules only there.",
      B: "Filing analysis filtered non-foundry sources prematurely; lower its relevance cutoff score from 0.8 down to 0.2.",
      C: "Web search lacked broad phrasing; append 'search related sectors thoroughly' to its prompt.",
      D: "Coordinator subtasks covered fabs only; partition breadth cleanly and run iterative gap refinement.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s3-04",
    pool: "drill",
    scenarioId: "S3",
    scenarioBrief:
      "An engineering team delegates quarterly-filing and patent-claim analysis from a coordinator to specialized subagents via the Task tool. The coordinator currently sends a rigid 6-step click-by-click search script naming exact query strings and stop counts.",
    artifactExhibit: {
      title: "Current Brittle Delegation Prompt",
      kind: "markdown",
      language: "markdown",
      filename: "delegation-prompt.md",
      content: `1. Search "Q3 margin" and open only the first 2 hits.
2. Copy paragraph 4 of hit 1 verbatim.
3. Run search "patent renewal" with exact phrase matching.
4. Stop immediately without running follow-up queries.`,
    },
    stem: "Whenever a filing uses alternative terminology (such as 'operating spread' instead of 'Q3 margin') or spans an annex, the subagent stops early with incomplete evidence. Which delegation prompt change fixes this under CCAR-F v1.2?",
    options: {
      A: "Extend the step-by-step script from 6 steps to 20 hardcoded query phrases attempting to enumerate every possible synonym upfront.",
      B: "Remove the subagent's search tools and paste a fixed list of pre-selected PDF paragraphs directly inside the coordinator prompt.",
      C: "State clear research goals, scope boundaries, and evidence criteria so the subagent adapts queries autonomously.",
      D: "Keep the rigid 4-step script unchanged while instructing the subagent in bold text never to miss relevant annex terminology.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s3-05",
    pool: "drill",
    scenarioId: "S3",
    scenarioBrief:
      "After a literature-search subagent returns 14 candidate clinical findings with journal URLs and publication dates, the coordinator invokes a claim-verification subagent using the prompt: 'Double-check every claim discovered in the previous step for accuracy.'",
    stem: "The verification subagent replies that it has no claims to check and starts issuing unrelated generic web searches. Why did this happen and how should the coordinator fix it?",
    options: {
      A: "Add 'Task' to the verifier's allowedTools so it reads its sibling's private context directly.",
      B: "Subagents have isolated context; pass complete claims, excerpts, URLs, and dates explicitly in the prompt.",
      C: "Invoke both workers sequentially inside one turn so cached sibling turns share automatically without copying text.",
      D: "Raise the verifier's max-turn cap so it reconstructs what the literature worker found earlier.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s3-06",
    pool: "drill",
    scenarioId: "S3",
    scenarioBrief:
      "A global-trade research coordinator must gather independent regulatory briefs covering four regions—North America, Europe, Japan, and Brazil—before synthesizing a comparative matrix.",
    stem: "Logs reveal the coordinator spawns North America on turn 1, waits for completion, spawns Europe on turn 2, waits, spawns Japan on turn 3, and Brazil on turn 4, causing ~4x wall-clock latency. Which change speeds up execution cleanly?",
    options: {
      A: "Merge all four regions into one mega-subagent reading every regional corpus inside a single shared context window.",
      B: "Order each regional subagent to finish in half the tool calls regardless of citation depth.",
      C: "Run four separate coordinator processes via cron and concatenate final outputs with bash.",
      D: "Emit all four independent Task calls in one coordinator turn to run them in parallel with isolated contexts.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s3-07",
    pool: "drill",
    scenarioId: "S3",
    scenarioBrief:
      "A patent-intelligence agent uses two MCP tools: search_ipc_code (which expects an IPC prefix string yet accepts untyped `query`) and fetch_filing_section (which returns a 40-page raw HTML patent dump containing navigation menus and unlabelled numeric status codes).",
    stem: "The agent frequently passes full English sentences into search_ipc_code and wastes turns misreading opaque return blobs from fetch_filing_section. Which tool-contract redesign resolves both failure modes most cleanly?",
    options: {
      A: "Define explicit typed parameter schemas with IPC examples and return concise, unambiguous structured fields without raw HTML boilerplate.",
      B: "Deploy a dedicated query-rewriting microservice and HTML scraper proxy while leaving both MCP tool schemas and return payloads unchanged.",
      C: "Disable search_ipc_code and download full XML patent archives into local memory for ad-hoc regex matching during every research call.",
      D: "Raise the agent's max-turn limit so it can spend extra turns guessing IPC prefix rules and parsing verbose HTML blobs by trial and error.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s3-08",
    pool: "drill",
    scenarioId: "S3",
    scenarioBrief:
      "A biomedical research subagent connects to an academic-archive MCP server that experiences occasional transient HTTP 503 outages alongside permanent HTTP 403 paywall denials for unsubscribed journals.",
    stem: "Currently, the subagent retries 403 denials five times while aborting the entire research job immediately on the first 503 response. Which error-handling strategy aligns with CCAR-F v1.2?",
    options: {
      A: "Retry both HTTP 503 and 403 denials ten times locally, returning an empty success array if all retries fail.",
      B: "Escalate every transient HTTP 503 to a top-level handler that cancels all healthy sibling workers immediately.",
      C: "Retry transient isRetryable 503s locally; skip 403 retries and surface partial results with errors.",
      D: "Drop structured error flags and ask the model to infer retryability from raw response text length and phrasing.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s3-09",
    pool: "drill",
    scenarioId: "S3",
    scenarioBrief:
      "A compliance-research subagent needs to read vetted regulatory PDFs stored in an approved document repository. Because it was granted an unconstrained fetch_url tool, traces show it scraping arbitrary external blogs and attempting internal admin URLs.",
    stem: "Which tool-scoping refinement eliminates unauthorized fetching without crippling legitimate regulatory lookups?",
    options: {
      A: "Keep fetch_url attached and remind the subagent inside its system prompt to visit approved regulatory domains only.",
      B: "Grant 18 extra search, browser, and shell tools so the subagent chooses safer regulatory fetch paths more often.",
      C: "Remove all automated document loaders and paste every approved regulatory archive manually into the prompt text.",
      D: "Swap fetch_url for load_approved_document enforcing approved IDs or domain allowlists in code.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s3-10",
    pool: "drill",
    scenarioId: "S3",
    scenarioBrief:
      "A literature-triage step in a research workflow must always call extract_citation_metadata first on each incoming whitepaper before enrichment tools or prose summarization execute.",
    stem: "Using tool_choice: 'auto', the agent replies with free-form prose and skips metadata extraction on 14% of papers. Under CCAR-F v1.2, how should turn 1 be configured?",
    options: {
      A: "Force extract_citation_metadata on turn 1 with tool_choice type 'tool', then switch to 'auto'.",
      B: "Keep tool_choice: 'auto' and add exclamation marks stressing metadata extraction is mandatory.",
      C: "Keep forced tool_choice on extract_citation_metadata permanently on every loop turn including final synthesis.",
      D: "Parse metadata fields from prose with fallback regexes whenever Claude skips calling the tool.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s3-11",
    pool: "drill",
    scenarioId: "S3",
    scenarioBrief:
      "A financial-filings subagent currently forwards 60 KB raw SEC HTML/JSON API responses verbatim back to the coordinator after every search, rapidly saturating the coordinator's context window.",
    stem: "How should subagent tool outputs and handoffs be shaped so synthesis remains accurate across 10+ filings?",
    options: {
      A: "Wrap each 60 KB raw HTML response in a markdown code fence so the coordinator reads full source markup verbatim.",
      B: "Trim payloads to key fields and return concise structured summaries with excerpts, URLs, and dates.",
      C: "Drop all URLs, filing dates, and verbatim excerpts, passing only one-sentence opinion summaries to coordination.",
      D: "Remove worker parallelism caps while raising max output tokens solely to absorb bloated raw filing responses.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s3-12",
    pool: "drill",
    scenarioId: "S3",
    scenarioBrief:
      "During synthesis, a coordinator concatenates 12 unheadered research memos chronologically into one massive user message. Evaluations show facts in memos 1–2 and 11–12 appear consistently, while critical contradictions buried inside memos 5–8 are repeatedly missed.",
    stem: "Which context-ordering technique directly mitigates this lost-in-the-middle failure mode?",
    options: {
      A: "Shuffle the 12 unheadered memos randomly on every retry run so buried contradictions surface near an edge by chance.",
      B: "Merge all 12 memos sequentially into one plain-text paragraph without section headings, markers, or bullet lists.",
      C: "Truncate memos 1–4 and 9–12 automatically regardless of content relevance so only middle memos remain in context.",
      D: "Place a structured key-findings summary first with explicit headers, trimming filler with a sliding window.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s3-13",
    pool: "drill",
    scenarioId: "S3",
    scenarioBrief:
      "During a multi-region medical-device safety review, the North American and Asian regulatory subagents succeed with complete citations, while the European registry subagent exhausts retries because the portal is down for scheduled maintenance.",
    stem: "How should the final synthesis report handle the unavailable European source?",
    options: {
      A: "Abort all three regions and withhold completed North American and Asian findings until Europe recovers.",
      B: "Omit any mention of Europe silently so the finished report reads as if every region was analyzed.",
      C: "Synthesize completed regions normally with explicit coverage-gap annotations marking Europe unavailable.",
      D: "Extrapolate European approval trends from Asian records and label them as verified European data.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s3-14",
    pool: "drill",
    scenarioId: "S3",
    scenarioBrief:
      "A market-intelligence pipeline asks three research subagents to gather citations before a synthesis subagent produces an executive report. Legal auditors discover several paragraphs cite the wrong document or carry orphaned footnotes after coordinator compression.",
    stem: "What data contract prevents attribution loss across subagent summarization and final synthesis?",
    options: {
      A: "Preserve structured claim-source mappings (claim, excerpt, URL or doc name, date) end-to-end through synthesis.",
      B: "Strip URLs mid-pipeline and run a guessing pass matching finished sentences back to original filenames.",
      C: "Tell the synthesis prompt verbally to 'be accurate with footnotes' without carrying structured mappings.",
      D: "Remove inline attributions from prose and append one flat alphabetical list of visited source URLs.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s3-15",
    pool: "drill",
    scenarioId: "S3",
    scenarioBrief:
      "Two credible industry bodies publish conflicting EV battery-recycling figures: a 2024 retrospective audit reporting 62% recovery under mass-weight rules and a 2026 forecast estimating 78% recovery under lithium-equivalent rules.",
    stem: "The synthesis subagent currently averages them to '70% recycled' inside narrative prose. Which synthesis behavior is correct?",
    options: {
      A: "Select the newest document's statistic automatically and drop the 2024 retrospective figure silently.",
      B: "Preserve both figures with dates and methodology, separate established vs. contested metrics, and use tables.",
      C: "Average both percentages mathematically to 70% with one footnote mentioning two combined studies.",
      D: "Omit recycling percentages entirely whenever two credible sources report differing recovery values.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
