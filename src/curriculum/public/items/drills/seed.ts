import type { AssessmentItemPublic } from "@/curriculum/schema";

/**
 * TEMPORARY initial playable Scenario Drill seed (Issue #24) — 20 verified items spanning
 * S1–S6 (with emphasis on S4 and S6) and Exam Domains D1–D5.
 * Removed once #35 and #36 sync the full 90-item S1–S6 Scenario Drill banks.
 * Blueprint: CCAR-F v1.2 | Strictly zero answer keys, rationales, or Misconception tags.
 */
export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-drill-seed-01",
    pool: "drill",
    scenarioId: "S4",
    scenarioBrief:
      "An internal developer-productivity assistant helps platform engineers refactor OpenAPI route schemas by running validation and dry-run diff tools inside an agentic loop.",
    artifactExhibit: {
      title: "Refactor Assistant Loop Excerpt",
      kind: "code",
      language: "typescript",
      filename: "schema-loop.ts",
      content: `const res = await client.messages.create({ model, max_tokens: 1024, tools, messages });
messages.push({ role: "assistant", content: res.content });
const pendingCalls = res.content.filter((b) => b.type === "tool_use");
if (pendingCalls.length > 0) {
  const outputs = await runSchemaTools(pendingCalls);
  messages.push({ role: "user", content: outputs });
  continue;
}
return getFinalSummary(res.content);`,
    },
    stem: "When refactoring oversized OpenAPI specifications, Claude occasionally hits the output token cap midway through constructing a patch_endpoint_spec tool_use block, yet the loop still dispatches the partial input and crashes the patcher. Which control-flow change prevents executing truncated tool requests?",
    options: {
      A: "Branch explicitly on res.stop_reason: run tools only on 'tool_use', halt or retry cleanly on 'max_tokens', and return the final answer on 'end_turn'.",
      B: "Wrap the patcher in a broad catch block that fills missing JSON schema fields with empty strings so incomplete tool calls always succeed.",
      C: "Instruct Claude in the system prompt to keep endpoint patches concise so responses never approach the token limit.",
      D: "Scan the assistant's text blocks for words like 'incomplete' or 'cut off' before deciding whether to invoke pendingCalls.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-seed-02",
    pool: "drill",
    scenarioId: "S4",
    scenarioBrief:
      "A fintech engineering squad shares a Claude Code repository containing an MCP server that queries staging PostgreSQL schemas using each developer's personal read-only token.",
    artifactExhibit: {
      title: "Shared Repository MCP Config",
      kind: "json",
      filename: ".mcp.json",
      content: `{
  "mcpServers": {
    "staging-schema": {
      "command": "npx",
      "args": ["-y", "@acme/schema-mcp"],
      "env": {
        "PG_READ_TOKEN": "tok_staging_alice_99421"
      }
    }
  }
}`,
    },
    stem: "Checking a literal personal credential into the shared .mcp.json exposes Alice's token in version control and breaks when Bob runs the workspace. How should the team share this project-scoped MCP server safely?",
    options: {
      A: "Move the literal token into a tracked CLAUDE.md note so developers remember to rotate it quarterly.",
      B: "Grant the staging-schema MCP server a single shared production superuser key committed inside .claude/settings.json.",
      // biome-ignore lint/suspicious/noTemplateCurlyInString: literal .mcp.json env var expansion syntax
      C: "Keep the server definition in project-scoped .mcp.json and reference an environment variable placeholder such as ${PG_READ_TOKEN} supplied locally by each engineer.",
      D: "Disable MCP project configs entirely and require every engineer to paste the schema SQL into chat each morning.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-seed-03",
    pool: "drill",
    scenarioId: "S4",
    scenarioBrief:
      "A monorepo hosts three services (billing, search, and notifications). Newly hired engineers complain that Claude Code ignores billing-specific idempotency conventions unless reminded in every prompt.",
    stem: "Where should the team place billing-only idempotency rules so they automatically apply when working inside services/billing/ without bloating context for unrelated services or committing personal preferences?",
    options: {
      A: "Append all billing, search, and notification runbooks into ~/.claude/CLAUDE.md on every developer laptop manually.",
      B: "Commit a project-scoped services/billing/CLAUDE.md (or path-scoped rule) covering billing idempotency conventions while keeping repo-wide standards in the root CLAUDE.md.",
      C: "Ask every developer to repeat the billing idempotency checklist at the start of each new interactive session.",
      D: "Store the conventions inside an untracked .claude/CLAUDE.local.md file on the team lead's workstation.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-seed-04",
    pool: "drill",
    scenarioId: "S4",
    scenarioBrief:
      "A developer-experience team maintains a 900-line database migration runbook used only about twice a week, plus concise repo-wide coding conventions needed on every single edit.",
    stem: "Engineers notice baseline prompt tokens climbing on trivial CSS fixes because the entire migration runbook loads unconditionally at session start. What is the cleanest Claude Code configuration?",
    options: {
      A: "Keep the full 900-line migration runbook inside root CLAUDE.md so Claude never forgets an edge case during CSS edits.",
      B: "Delete the migration runbook and rely on Claude's pretrained memory of the team's internal schema tooling.",
      C: "Place the migration runbook inside CLAUDE.local.md so it still loads automatically for every engineer on every turn.",
      D: "Move the occasional migration procedure into an on-demand Skill invoked when running migrations, leaving concise universal standards in root CLAUDE.md.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-seed-05",
    pool: "drill",
    scenarioId: "S4",
    scenarioBrief:
      "During a multi-hour incident investigation across a 180-file TypeScript monorepo, a single Claude Code session accumulates dozens of raw grep outputs and verbose stack traces until later answers begin contradicting earlier root-cause findings.",
    stem: "Which workflow best restores reasoning clarity without losing verified investigation facts?",
    options: {
      A: "Re-paste every raw log file verbatim at the bottom of the same thread and continue appending new tool outputs indefinitely.",
      B: "Capture verified facts, exact file paths, and open hypotheses into a concise summary or handoff note, then spawn a fresh or focused sub-investigation from that distilled state.",
      C: "Raise the temperature parameter sharply so Claude explores alternative interpretations of the noisy transcript.",
      D: "Remove all file path references from the summary so Claude focuses purely on high-level architectural prose.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-seed-06",
    pool: "drill",
    scenarioId: "S6",
    scenarioBrief:
      "A marine cargo insurer extracts container inspection certificates into JSON records. Roughly 18% of scanned bills of lading omit the vesselIMO field entirely.",
    artifactExhibit: {
      title: "Certificate Extraction Schema",
      kind: "json",
      filename: "certificate-schema.json",
      content: `{
  "type": "object",
  "required": ["certificateId", "vesselIMO", "cargoWeightKg"],
  "properties": {
    "certificateId": { "type": "string" },
    "vesselIMO": { "type": "string", "pattern": "^IMO[0-9]{7}$" },
    "cargoWeightKg": { "type": "number" }
  }
}`,
    },
    stem: "Audit sampling finds that whenever vesselIMO is absent from a scan, Claude invents plausible-looking 7-digit numbers to pass schema validation. Which schema change eliminates this fabrication pressure?",
    options: {
      A: "Keep vesselIMO as a non-nullable required string and add an extra bold reminder saying 'never guess IMO numbers'.",
      B: "Remove the regex pattern constraint so Claude can output free-form guesses like 'probably IMO pending'.",
      C: "Retry the extraction five times with identical schema constraints until the model outputs a consistent number.",
      D: "Make vesselIMO explicitly nullable (allowing null when absent in the source document) while keeping the strict pattern when a string value is present.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-seed-07",
    pool: "drill",
    scenarioId: "S6",
    scenarioBrief:
      "A municipal permitting pipeline receives structured JSON approvals guaranteeing every required field and type matches the API schema. Downstream auditors still catch permits where approvedDate precedes submittedDate and feeTotal disagrees with the itemized line sums.",
    stem: "Why are these errors slipping past structured output enforcement, and how should the pipeline stop them?",
    options: {
      A: "Structured outputs guarantee JSON syntax and schema conformance, not cross-field semantic accuracy; add deterministic post-extraction validation checks for date ordering and arithmetic totals.",
      B: "Switch the JSON schema from integer to string types so Claude formats numbers more accurately during decoding.",
      C: "Duplicate the JSON schema verbatim inside the user message three times so grammar decoding also checks arithmetic.",
      D: "Assume any schema-compliant JSON response is semantically verified and remove downstream reconciliation scripts.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-seed-08",
    pool: "drill",
    scenarioId: "S6",
    scenarioBrief:
      "A clinical laboratory ingestion job parses scanned pathology PDFs with a strict retry loop. Whenever a fax is cropped and lacks the specimen collection timestamp, validation fails and triggers automatic retries with the exact error string.",
    stem: "Logs show cropped faxes burn five retries apiece before dropping into a dead-letter queue even though the timestamp physically does not exist on the page. How should the validation-and-retry strategy behave?",
    options: {
      A: "Increase max retries from 5 to 12 so the model eventually discovers a plausible collection timestamp.",
      B: "Instruct the validator to substitute the current server ingestion timestamp whenever collection time is missing.",
      C: "Distinguish recoverable formatting errors (bounded retry with targeted feedback) from genuinely absent source data (allow null / flag for human review immediately without futile retries).",
      D: "Disable schema validation entirely whenever a PDF has fewer than 300 characters of OCR text.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-seed-09",
    pool: "drill",
    scenarioId: "S6",
    scenarioBrief:
      "A customs brokerage processes two workloads: (1) an interactive desk tool where officers upload a single manifest and expect an extraction within 4 seconds, and (2) an overnight archive backfill of 80,000 historical manifests due before 08:00 next morning.",
    stem: "Which API execution pairing matches latency needs and optimizes cost for both workloads?",
    options: {
      A: "Route both workloads through the Message Batches API because batch jobs guarantee sub-second responses for single uploads.",
      B: "Route both workloads through synchronous streaming Messages calls so every record finishes under identical code paths.",
      C: "Hold overnight records in an in-memory queue and sleep 50 ms between synchronous calls to avoid batch processing altogether.",
      D: "Use synchronous Messages API calls for the interactive 4-second desk workflow and the Message Batches API for the latency-tolerant 80,000-manifest overnight backfill.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-seed-10",
    pool: "drill",
    scenarioId: "S6",
    scenarioBrief:
      "A legal-discovery team reports 96.4% overall field-extraction accuracy across 10,000 contracts and prepares to retire manual QA across every document type.",
    artifactExhibit: {
      title: "Sampled QA Breakdown by Contract Class",
      kind: "architecture_table",
      content: `Document Class        | Volume | Field Accuracy
Standard NDA          |  8,400 | 99.1%
Commercial Lease      |  1,100 | 91.2%
Scanned Amendment     |    500 | 59.8%`,
    },
    stem: "What flaw exists in approving full auto-ingestion based solely on the 96.4% aggregate metric?",
    options: {
      A: "Aggregate accuracy is unreliable only because Standard NDAs represent fewer than 90% of the corpus.",
      B: "High volume in easy Standard NDAs masks severe 59.8% accuracy on Scanned Amendments; QA thresholds and routing must be calibrated per document class and field category.",
      C: "Retiring QA is safe because 96.4% guarantees no individual contract class falls below 95% accuracy.",
      D: "Confidence calibration requires computing a single mean across all three classes with equal variance.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-seed-11",
    pool: "drill",
    scenarioId: "S1",
    scenarioBrief:
      "A municipal water-utility support agent handles outage claims and meter-replacement fee waivers. Policy mandates that no fee waiver may execute until the customer's account identity is verified and the service address matches an active outage ticket.",
    stem: "Occasional multi-turn conversations persuade the agent to invoke waive_meter_fee before checking identity when callers sound distressed. Which enforcement mechanism guarantees the prerequisite order?",
    options: {
      A: "Move the verification rule to the top of the system prompt in uppercase letters with three exclamation marks.",
      B: "Include two additional few-shot dialogues demonstrating polite refusals when callers skip verification.",
      C: "Add a programmatic prerequisite gate (hook or server-side tool guard) that rejects waive_meter_fee unless verified identity and active outage ticket flags are set in session state.",
      D: "Run a post-conversation LLM grader every midnight to flag unauthorized waivers after credits are already posted.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-seed-12",
    pool: "drill",
    scenarioId: "S1",
    scenarioBrief:
      "A telecom support agent queries two MCP tools: search_billing_disputes and check_tower_status. When the billing microservice returns HTTP 403 due to a missing scope, the wrapper catches the exception and returns `{ disputes: [] }`.",
    stem: "After the outage starts, the agent confidently tells subscribers 'You have zero billing disputes on file.' What contract fix prevents the agent from confusing an access failure with an empty result?",
    options: {
      A: "Return an explicit structured error payload with isError: true and an errorCategory like 'access_denied' (plus retryable: false), reserving `{ disputes: [] }` strictly for successful queries with zero matching rows.",
      B: "Return `{ disputes: [], note: 'ok' }` and add a prompt instruction guessing whether empty arrays might actually be outages.",
      C: "Automatically fabricate a placeholder dispute object whenever HTTP 403 occurs so the array is non-empty.",
      D: "Swallow HTTP 403 and sleep 200 ms before returning null as a plain string.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-seed-13",
    pool: "drill",
    scenarioId: "S1",
    scenarioBrief:
      "A specialty-pharmacy support agent conducts 25-turn conversations containing dozens of verbose EHR JSON payloads. By turn 18, the agent forgets the patient's confirmed dosage change and copay cap agreed upon on turn 2.",
    stem: "Which context-management pattern keeps critical transactional facts reliable throughout long support threads?",
    options: {
      A: "Pin a compact structured case-facts summary (verified patient ID, dosage, copay cap, committed actions) in a dedicated block while trimming or summarizing bulky older tool payloads.",
      B: "Keep every raw EHR response verbatim and repeat the entire transcript twice to boost recall attention.",
      C: "Let the agent re-infer the agreed copay cap from its own closing tone once the conversation reaches turn 18.",
      D: "Drop the oldest turns blindly using a fixed character window with no pinned facts block.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-seed-14",
    pool: "drill",
    scenarioId: "S2",
    scenarioBrief:
      "An engineer completes a clean baseline investigation in Claude Code confirming the root cause of a flaky payment webhook test. Before modifying code, she wants to test two competing retry architectures independently without contaminating the clean baseline session.",
    stem: "Which session workflow isolates both architectural experiments cleanly from the confirmed baseline?",
    options: {
      A: "Continue testing Approach A in the same session, then delete its git commits and hope Claude forgets the earlier reasoning when drafting Approach B.",
      B: "Overwrite CLAUDE.md with Approach A's draft code so subsequent prompts always inherit it.",
      C: "Start a blank session with zero summary and no session history, forcing full rediscovery of the webhook root cause twice.",
      D: "Fork the named baseline session into two independent branches (one per approach) so both start from identical verified findings without polluting each other or the baseline.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-seed-15",
    pool: "drill",
    scenarioId: "S2",
    scenarioBrief:
      "A TypeScript backend repository keeps SQL migration rules relevant only to `db/migrations/**/*.sql` and React accessibility guidelines relevant only to `apps/web/src/**/*.tsx`.",
    stem: "How should the team organize these conventions in Claude Code so each rule loads only when Claude works on matching files?",
    options: {
      A: "Merge every SQL and React guideline into a single global ~/.claude/CLAUDE.md file.",
      B: "Create modular files under .claude/rules/ with YAML paths glob frontmatter targeting db/migrations/**/*.sql and apps/web/src/**/*.tsx respectively.",
      C: "Create separate Git branches solely to isolate markdown style guides from source code.",
      D: "Embed the SQL migration guide inside every .tsx component comment header for proximity.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-seed-16",
    pool: "drill",
    scenarioId: "S2",
    scenarioBrief:
      "A platform engineer asks Claude Code to map where a deprecated `chargeLegacyInvoice` helper is imported and called across a 400-file repository before designing a removal PR.",
    stem: "Which exploration approach locates all callers accurately without exhausting context on irrelevant files?",
    options: {
      A: "Read all 400 files sequentially from start to finish in the primary session before searching for the symbol name.",
      B: "Ask Claude to guess the top five most likely caller filenames based on naming conventions alone.",
      C: "Search with Grep for exact symbol references first, then incrementally Read only the matching files and follow concrete imports outward.",
      D: "Dump the concatenated output of every file in src/ via Bash into a single oversized tool response.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-seed-17",
    pool: "drill",
    scenarioId: "S3",
    scenarioBrief:
      "A research coordinator dispatches three parallel subagents to evaluate semiconductor supply chains, battery recycling policy, and grid-scale storage economics. The policy subagent receives zero transcript of the coordinator's earlier planning chat.",
    stem: "Why does the policy subagent fail to apply the date range and geographic scope agreed upon during coordinator planning, and what fixes it?",
    options: {
      A: "Subagents share the coordinator's live memory automatically, so the failure proves the model ignored the date range.",
      B: "Parallel subagents cannot read system prompts, so the fix is switching to strictly sequential single-agent calls.",
      C: "Each subagent runs with an isolated context window and does not inherit the coordinator's conversation history; the coordinator must pass explicit scope, date bounds, and constraints directly in each delegated task prompt.",
      D: "Setting max_tokens higher on the coordinator causes its prior messages to copy automatically into every subagent.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-seed-18",
    pool: "drill",
    scenarioId: "S3",
    scenarioBrief:
      "A literature-synthesis agent exposes two overlapping tools: `search_papers(query)` and `lookup_academic_articles(query, year)`, both returning loosely typed snippets with vague one-line descriptions.",
    stem: "Evaluation traces reveal the agent arbitrarily alternates between the two tools, duplicates queries, and skips year filters. What redesign resolves this tool-selection confusion?",
    options: {
      A: "Consolidate overlapping search paths or split them by clearly non-overlapping purpose with explicit descriptions detailing when to use each tool, parameter meanings, and return format.",
      B: "Add a third wrapper tool called `find_research_items` that forwards randomly to either existing endpoint.",
      C: "Leave the vague descriptions intact and shorten the system prompt to avoid confusing the model.",
      D: "Rename both tools to single-letter aliases (`t1`, `t2`) so token counts drop during tool selection.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-seed-19",
    pool: "drill",
    scenarioId: "S5",
    scenarioBrief:
      "A CI pull-request reviewer runs a single huge Claude prompt across an entire 18-file diff checking security, concurrency bugs, style formatting, and test coverage simultaneously. Maintainers report high false positives and missed cross-file race conditions.",
    stem: "Which review architecture improves both precision and cross-file bug detection in CI?",
    options: {
      A: "Concatenate the repository's entire git history into the same single prompt to give more background context.",
      B: "Ask the same authoring session that generated the patch to review its own diff right after finishing edits.",
      C: "Run a single pass restricted solely to lines deleted in the diff so added lines consume zero tokens.",
      D: "Split the review into focused independent passes—per-file checks for local defects plus a dedicated cross-file integration pass—and run a fresh reviewer context that does not share the author's reasoning.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-seed-20",
    pool: "drill",
    scenarioId: "S5",
    scenarioBrief:
      "A GitHub Actions job needs Claude Code to inspect a pull request non-interactively and fail the workflow if machine-readable review findings contain any critical severity issue.",
    stem: "Which CLI invocation pattern produces deterministic, parseable CI output without hanging for interactive terminal input?",
    options: {
      A: "Launch interactive `claude` inside the runner and pipe stdin answers via `yes`, scraping colored ANSI prose with regex.",
      B: "Invoke headless print mode (`claude -p`) with `--output-format json` and `--json-schema` (plus bounded turn/budget flags) so CI parses structured JSON directly.",
      C: "Open a pseudo-TTY and ask Claude to end its markdown reply with 'FAIL_BUILD' so grep can check exit status.",
      D: "Run Claude without a timeout or output format flag and inspect the last line of stdout after waiting ten minutes.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
