import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  // =========================================================================
  // typeB-half1 (10 items: 3 D1, 2 D2, 2 D3, 2 D4, 1 D5)
  // =========================================================================
  {
    itemId: "item-mock-s4-h1-01",
    pool: "mock",
    scenarioId: "S4",
    mockBlock: "typeB-half1",
    scenarioBrief:
      "FreightGrid's developer-experience team runs a Claude Agent SDK onboarding assistant to expand integration test coverage across a legacy 74-package Go and TypeScript tariff monorepo with undocumented shared test tables.",
    artifactExhibit: {
      title: "Sequential Checklist Trace on Tariff Monorepo",
      kind: "log",
      filename: "logs/freightgrid-onboard-0914.log",
      content: `[step 1/4] enumerate_packages -> 74 packages (39 Go, 35 TS)
[step 2/4] build_tests("pkg/carrier-codes") -> PASS (5 tests)
[step 3/4] build_tests("pkg/zone-rates") -> FAIL (11 errors)
  detail: pkg/testseed/tariffs.go overwrites shared table lane_tariffs_v2
  undocumented dependency: pkg/quote-engine reads lane_tariffs_v2 on startup
[step 4/4] build_tests("pkg/quote-engine") -> BLOCKED (fixture mismatch)
result: alphabetical checklist halted at package 3 of 74 (0 pull requests ready)`,
    },
    stem: "Why did the alphabetical workflow stall on this legacy monorepo, and which task decomposition approach most effectively enables sustained integration test generation?",
    options: {
      A: "Extend the static prompt chain into 74 sequential package stages and load every package source file into each stage so shared table mutations remain visible from turn one.",
      B: "Replace the rigid checklist with dynamic adaptive decomposition: map package boundaries and shared fixtures first, target high-impact untested entry points, and update the plan as hidden coupling surfaces.",
      C: "Fan out 74 uncoordinated subagents in parallel so every package writes its integration suite simultaneously without waiting on discovery of shared database seeders.",
      D: "Preserve the alphabetical checklist, add bold instructions prohibiting mutations to shared test tables, and raise the retry limit per package until blocked suites turn green.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s4-h1-02",
    pool: "mock",
    scenarioId: "S4",
    mockBlock: "typeB-half1",
    scenarioBrief:
      "At MedChart, an engineer paused a named Claude Code refactoring session yesterday after auditing legacy HL7 parser utilities; overnight, teammates merged 22 commits renaming parser adapters and removing deprecated exports.",
    artifactExhibit: {
      title: "Morning Rebase and Stale Session Replay",
      kind: "terminal",
      filename: "terminal/medchart-resume.txt",
      content: `$ git pull --rebase origin main
Applied 22 commits:
  rename parsers/hl7Client.ts -> parsers/messageAdapter.ts
  move   parsers/segments/*.ts -> clinical/segments/*.ts (14 files)
  remove parseLegacySegment() -> replaced by decodeTypedSegment()

$ claude --resume hl7-refactor
> Continuing planned refactor from yesterday's findings...
[Edit error] Missing path: parsers/hl7Client.ts
[Typecheck] Unknown symbol 'parseLegacySegment' in 9 edited handlers`,
    },
    stem: "Given that 22 overnight commits invalidated most prior file reads and cached symbol assumptions, what is the most reliable way to continue the refactor?",
    options: {
      A: "Remain inside `--resume hl7-refactor` and instruct Claude to suppress missing-path warnings while retrying edits until the compiler clears deprecated symbol errors.",
      B: "Continue applying yesterday's edit queue silently in the resumed session and let failing unit tests gradually reveal each relocated segment module one by one.",
      C: "Stay in the resumed session and increase the turn cap so Claude can re-run failed Edit calls across every moved file before touching the new adapter.",
      D: "Start a fresh Claude Code session seeded with a structured summary of verified architectural decisions so Claude reads the current repository state without stale tool outputs.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s4-h1-03",
    pool: "mock",
    scenarioId: "S4",
    mockBlock: "typeB-half1",
    scenarioBrief:
      "PayHarbor operates a Claude Agent SDK coordinator that investigates cross-repository p99 checkout stalls across three services: identity-svc, cart-api, and settlement-worker.",
    artifactExhibit: {
      title: "Coordinator Config and Serial Investigation Log",
      kind: "code",
      language: "typescript",
      filename: "src/latency-coordinator.ts",
      content: `const coordinatorOptions = {
  allowedTools: ["Task", "Read"],
  agents: {
    repoTracer: {
      description: "Inspects latency anomalies for one repository and commit window",
      prompt: "Analyze the assigned repository and return structured hotspot evidence.",
      tools: ["Grep", "Glob", "Read"],
    },
  },
};
// Observed trace:
// t=0s  turn 1: Task("Check identity-svc latency")              -> waits 41s (no SHA/window)
// t=41s turn 2: Task("Check cart-api using prior findings")     -> waits 39s (empty prior context)
// t=80s turn 3: Task("Check settlement-worker latency")         -> waits 44s (total: 124s)`,
    },
    stem: "Two defects stand out: investigations take 124 seconds sequentially, and `repoTracer` runs report missing commit windows and no prior clues. How should the coordinator spawn these subagents?",
    options: {
      A: 'Keep `"Task"` in `allowedTools`, emit all three `Task` calls in a single coordinator turn for parallel fan-out, and pass each repo\'s commit SHA, incident window, and needed findings explicitly in every subagent prompt.',
      B: 'Remove `"Task"` from `allowedTools` so the coordinator executes all three service inspections directly in one thread without paying subagent handoff overhead.',
      C: "Keep dispatching one `Task` call per turn so `cart-api` automatically inherits the `identity-svc` transcript and sibling tool outputs from the coordinator's message buffer.",
      D: "Emit three `Task` calls in parallel, but return each subagent's `tool_result` in its own separate sequential user turn prefixed by a short status text block.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s4-h1-04",
    pool: "mock",
    scenarioId: "S4",
    mockBlock: "typeB-half1",
    scenarioBrief:
      "TraceLoom wants all 28 engineers to use the same Jira issue tracker and internal OpenAPI schema catalog MCP servers inside Claude Code while keeping each engineer's experimental local SQLite sandbox private.",
    artifactExhibit: {
      title: "Proposed Team MCP Configuration",
      kind: "json",
      filename: "proposed-mcp.json",
      content: `{
  "mcpServers": {
    "jira-team": {
      "url": "https://mcp.traceloom.internal/jira",
      "headers": { "Authorization": "Bearer tl_live_static_token_example" }
    },
    "local-sqlite-exp": {
      "command": "npx",
      "args": ["-y", "@example/sqlite-mcp", "/Users/alex/scratch.db"]
    }
  }
}`,
    },
    stem: "How should TraceLoom organize MCP configuration so shared servers roll out cleanly via Git without exposing secrets or forcing personal scratch servers onto teammates?",
    options: {
      A: "Commit the full config including `local-sqlite-exp` and the bearer token into root `.claude/settings.json` so every clone auto-loads both servers without local setup.",
      B: "Ask each engineer to copy `jira-team` manually into `~/.claude.json` and document the shared token in the engineering wiki so repository diffs stay empty.",
      // biome-ignore lint/suspicious/noTemplateCurlyInString: literal .mcp.json env-var expansion syntax
      C: 'Commit shared servers to project-root `.mcp.json` using `"type": "http"` for remote URLs and `${JIRA_API_TOKEN}` environment variable expansion, while keeping `local-sqlite-exp` strictly in personal `~/.claude.json`.',
      D: "Place both shared and personal MCP definitions inside `.claude/mcp.yaml` with `envFile: .env.local` so Claude Code auto-switches servers per git branch.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s4-h1-05",
    pool: "mock",
    scenarioId: "S4",
    mockBlock: "typeB-half1",
    scenarioBrief:
      "KestrelDB's coding assistant helps engineers locate every `.proto` schema file across 1,900 nested directories, trace every call site of `parseShardHeader`, and inspect the matched handler bodies.",
    artifactExhibit: {
      title: "Current Built-In Tool Sequence",
      kind: "terminal",
      filename: "traces/kestreldb-discovery.txt",
      content: `Turn 1: Grep(pattern="*.proto", path=".")        -> 0 matches (regex searched file contents)
Turn 2: Read(path="services/index.ts")           -> 420 lines (no proto references)
Turn 3: Read(path="services/storage/manifest.ts") -> 1,100 lines (irrelevant)
Turn 4: Bash("find . -type f | xargs cat | grep parseShardHeader") -> truncated at 80KB`,
    },
    stem: "Which built-in tool sequence fixes both the zero-match schema search and the truncated context blowout during codebase exploration?",
    options: {
      A: "Call `Glob` once for `*.*` to list every file in the repository, then invoke parallel `Read` calls across all matching TypeScript and protobuf files upfront.",
      B: "Use `Glob` (`**/*.proto`) to locate files by path pattern, use `Grep` (`parseShardHeader`) to locate matching content and callers, and run targeted `Read` calls strictly on the matched files.",
      C: "Keep using `Grep` with `*.proto` inside a broader regex alternation, and pipe every matched directory listing through `Bash` `cat` into one summary message.",
      D: "Skip `Glob` and `Grep` completely and rely on `Edit` with probe strings so Claude discovers file locations from missing-anchor diagnostics.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s4-h1-06",
    pool: "mock",
    scenarioId: "S4",
    mockBlock: "typeB-half1",
    scenarioBrief:
      "NordicBank configures Claude Code for a developer-productivity repository with three distinct requirements: (1) prefer named exports and concise JSDoc comments, (2) strictly forbid reading `.env.prod` or executing `git push --force`, and (3) guarantee that Prettier formatting runs automatically after every file edit.",
    artifactExhibit: {
      title: "Current Root CLAUDE.md Excerpt",
      kind: "markdown",
      filename: "CLAUDE.md",
      content: `# Repository Rules
- Prefer named exports and short JSDoc on exported helpers.
- NEVER read .env.prod or run git push --force under any circumstances.
- ALWAYS run npx prettier --write on every file you edit before finishing.

# Observed weekly audit (42 developer sessions):
- .env.prod read attempt succeeded: 3 times
- prettier skipped after Edit: 11 times`,
    },
    stem: "Which configuration layout correctly applies Claude Code's three enforcement layers so preferences stay flexible, prohibitions are hard-blocked, and formatting always runs?",
    options: {
      A: "Keep naming and JSDoc preferences in `CLAUDE.md`, move `.env.prod` and `git push --force` blocks into settings `permissions.deny` rules, and trigger Prettier via a `PostToolUse` hook.",
      B: "Keep all three rules inside `CLAUDE.md`, promote the two critical lines to uppercase headings, and add a reminder note inside every pull request template.",
      C: "Move all three requirements—including named-export preferences—into a single `PreToolUse` shell hook that parses generated prose before allowing any tool call.",
      D: "Delete `CLAUDE.md` and encode naming preferences inside `permissions.allow`, Prettier execution inside `permissions.deny`, and secret blocks inside a personal skill file.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s4-h1-07",
    pool: "mock",
    scenarioId: "S4",
    mockBlock: "typeB-half1",
    scenarioBrief:
      "HarborDocs engineers invoke a project skill `/audit-deps <workspace>` that runs transitive license checks and prints 600–900 lines of raw lockfile diagnostics. Running it inline ruins subsequent refactoring turns inside the main conversation.",
    artifactExhibit: {
      title: "Current Skill Definition",
      kind: "yaml",
      filename: ".claude/skills/audit-deps/SKILL.md",
      content: `---
name: audit-deps
description: Audit transitive package licenses across a monorepo workspace
---
Inspect lockfiles with Bash and Read, then report license risks for the target workspace.`,
    },
    stem: "Which `SKILL.md` frontmatter configuration keeps verbose lockfile diagnostics out of the main conversation while restricting tools and documenting the expected workspace argument?",
    options: {
      A: "Move the skill prompt into root `CLAUDE.md` wrapped in `<details>` tags so Claude Code collapses lockfile output out of its working context automatically.",
      B: "Add `isolateOutput: true`, `toolWhitelist: [Read, Bash]`, and `usageHint: <workspace>` directly inside `.claude/commands/audit-deps.json`.",
      C: "Set `disable-model-invocation: false` and instruct the model in prose to delete its own earlier `Bash` results after writing the summary.",
      D: "Configure `context: fork`, `allowed-tools: [Read, Grep, Bash]`, and `argument-hint: <workspace>` in `.claude/skills/audit-deps/SKILL.md` frontmatter so execution runs in a forked context and returns only the concise summary.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s4-h1-08",
    pool: "mock",
    scenarioId: "S4",
    mockBlock: "typeB-half1",
    scenarioBrief:
      "ParcelPulse built a boilerplate generator skill that scaffolds TypeScript API adapters. Despite 40 lines of prose instructions covering error wrapping, retry tags, and return envelopes, 35% of generated adapters drift in wrapper shape or omit typed error causes.",
    artifactExhibit: {
      title: "Generated Adapter Drift Summary",
      kind: "architecture_table",
      filename: "reports/adapter-drift.md",
      content: `| Defect Class | Occurrence (40 runs) | Prose Rule Already Present? |
|---|---|---|
| Returns raw axios error instead of ServiceError | 9 / 40 | Yes ("wrap errors cleanly") |
| Drops retryable boolean on 503 cases | 8 / 40 | Yes ("tag transient errors") |
| Wraps single-item GET inside paginated array | 5 / 40 | Yes ("match envelope shape") |`,
    },
    stem: "What is the highest-leverage prompt change to achieve consistent adapter structure and reliable handling of ambiguous HTTP error cases?",
    options: {
      A: "Double the prose length by repeating each formatting guideline across both system instructions and user-turn templates with stronger phrasing.",
      B: "Ask a second model call after generation to rewrite the adapter into free-form prose notes before saving the TypeScript file.",
      C: "Add 2–4 targeted concrete few-shot input/output examples showing the exact `ServiceError` wrapper, `retryable` flag on ambiguous 503 vs 400 responses, and single-item envelope shape.",
      D: "Drop all formatting rules from the prompt and train a separate custom adapter classifier to patch malformed return envelopes after code generation.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s4-h1-09",
    pool: "mock",
    scenarioId: "S4",
    mockBlock: "typeB-half1",
    scenarioBrief:
      "GridTelemetry runs a developer-productivity extraction tool that scans legacy Express routes and emits OpenAPI catalog JSON. Roughly 40% of internal routes lack any rate-limit comment or deprecation date in the source repository.",
    artifactExhibit: {
      title: "Current Extraction Tool JSON Schema",
      kind: "json",
      filename: "schemas/route-catalog.json",
      content: `{
  "type": "object",
  "properties": {
    "path": { "type": "string" },
    "method": { "type": "string" },
    "rateLimitPerMin": { "type": "integer" },
    "deprecationDate": { "type": "string" },
    "authScheme": { "type": "string", "enum": ["session", "mtls", "none"] }
  },
  "required": ["path", "method", "rateLimitPerMin", "deprecationDate", "authScheme"]
}`,
    },
    stem: 'Engineers notice fabricated values like `rateLimitPerMin: 100` and `deprecationDate: "2027-01-01"` appearing on undocumented routes. Which schema revision eliminates forced fabrication?',
    options: {
      A: 'Make `rateLimitPerMin` and `deprecationDate` optional/nullable (`["integer", "null"]`, `["string", "null"]`), remove them from `required`, and add `"unclear"` plus `"other"` + detail field to `authScheme`.',
      B: "Keep all five fields strictly required and append an instruction telling Claude to invent conservative placeholder numbers whenever comments are absent.",
      C: "Replace the JSON schema with free-form markdown output so Claude never encounters schema validation pressure on sparse route handlers.",
      D: "Keep the schema unchanged and raise the maximum retry count to 5 so Claude keeps scanning the same undocumented route file until it finds values.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s4-h1-10",
    pool: "mock",
    scenarioId: "S4",
    mockBlock: "typeB-half1",
    scenarioBrief:
      "CoreSwitch engineers spend 45+ turns in a single Claude Code session tracing a sprawling payments core. By turn 38, Claude stops naming `LedgerRouterV2` and `FeeGate` discovered earlier and starts recommending fixes based on generic 'typical microservice patterns'.",
    artifactExhibit: {
      title: "Observed Context Degradation Across Turns",
      kind: "log",
      filename: "logs/coreswitch-session-metrics.log",
      content: `turn 12: exact symbol accuracy = 96% (cited LedgerRouterV2.settleBatch, FeeGate.checkCap)
turn 28: exact symbol accuracy = 79% (raw grep dumps consuming 68% of active context)
turn 39: exact symbol accuracy = 41% ("in a typical payment service, check PaymentProcessor.run()")
note: PaymentProcessor does not exist anywhere in CoreSwitch.`,
    },
    stem: "Which workflow change most effectively restores grounded accuracy during extended exploration of this large codebase?",
    options: {
      A: "Keep everything in the same monolithic conversation and paste the entire raw grep output of `src/` again whenever Claude forgets a class name.",
      B: "Disable file reading tools for 10 turns and prompt Claude to summarize its own earlier guesses from memory before continuing edits.",
      C: "Ask Claude to increase its self-reported confidence score requirement to 9/10 before proposing any fix referencing a class name.",
      D: "Delegate verbose codebase discovery to isolated subagents, persist verified symbols and architectural invariants in a concise scratchpad file, and run `/compact` to shed accumulated raw tool dumps.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },

  // =========================================================================
  // typeB-half2 (10 items: 3 D1, 1 D2, 2 D3, 2 D4, 2 D5)
  // =========================================================================
  {
    itemId: "item-mock-s4-h2-01",
    pool: "mock",
    scenarioId: "S4",
    mockBlock: "typeB-half2",
    scenarioBrief:
      "At MetricForge, a staff engineer finished a 20-minute Claude Code discovery session mapping a legacy event bus and now wants to prototype two competing designs—an outbox table versus direct change-data capture—starting from the exact same baseline analysis.",
    artifactExhibit: {
      title: "Proposed Branching Workflow",
      kind: "terminal",
      filename: "notes/metricforge-explore.sh",
      content: `# Baseline analysis completed in session: bus-audit-2026
# Verified invariants: 4 consumers require strict per-account ordering.
# Engineer asks: "How do I branch BOTH conversation state AND workspace edits cleanly?"`,
    },
    stem: "How does `fork_session` behave for this comparison, and what additional step is needed so the two prototypes do not overwrite each other on disk?",
    options: {
      A: "`fork_session` clones the entire working directory into a hidden snapshot automatically, so both prototypes can edit the same checkout path concurrently with no Git steps.",
      B: "`fork_session` branches the conversation history from the shared analysis baseline without cloning or reverting files on disk, so pair each forked session with a separate Git branch or worktree.",
      C: "`fork_session` deletes the original session's transcript once the first branch exits, meaning discovery must be repeated before evaluating the second prototype.",
      D: "`fork_session` converts the baseline session into a read-only archive that forbids writing files even when launched inside a fresh Git worktree.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s4-h2-02",
    pool: "mock",
    scenarioId: "S4",
    mockBlock: "typeB-half2",
    scenarioBrief:
      "RailOptima engineers paused a named Claude Code session that had analyzed 42 pricing modules. Before resuming, one teammate pushed a small commit changing only `pricing/tierRules.ts` and `pricing/discounts.ts`, leaving the other 40 analyzed files untouched.",
    stem: "What is the most efficient and accurate way to resume the named session so Claude reflects the teammate's edits without wasting context re-reading all 42 modules?",
    options: {
      A: "Resume the named session and say nothing about the commit because Claude Code automatically detects every external file edit and discards cached reads transparently.",
      B: "Delete the saved session entirely, run `Glob` on the entire monorepo, and paste every unchanged module back into a brand-new conversation.",
      C: "Resume the named session with `--resume` and explicitly list `pricing/tierRules.ts` and `pricing/discounts.ts` as externally modified so Claude re-reads and re-analyzes only those affected files.",
      D: "Switch the resumed session into `Plan Mode` without mentioning which files changed, relying on static type errors alone to flag altered pricing semantics.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s4-h2-03",
    pool: "mock",
    scenarioId: "S4",
    mockBlock: "typeB-half2",
    scenarioBrief:
      "SkylineUI's developer-productivity CLI scaffolds design-system components with strictly fixed inputs (Figma token JSON, prop interface) and four predictable sequential stages: generate TypeScript props, emit React component, create unit tests, and write usage docs.",
    artifactExhibit: {
      title: "Scaffold Stage Inputs & Outputs",
      kind: "architecture_table",
      filename: "docs/scaffold-stages.md",
      content: `| Stage | Input | Output Artifact | Deterministic Validation |
|---|---|---|---|
| 1. Props | token JSON | Component.types.ts | tsc --noEmit |
| 2. Component | Component.types.ts | Component.tsx | eslint + tsc |
| 3. Unit tests | Component.tsx | Component.test.tsx | vitest run |
| 4. Usage doc | types + tests | Component.md | link check |`,
    },
    stem: "A teammate suggests replacing the deterministic 4-stage pipeline with an autonomous coordinator that freely spawns arbitrary subagents and negotiates stage order on each run. What architecture actually fits this task?",
    options: {
      A: "Keep a fixed sequential prompt-chaining pipeline passing each stage's validated artifact into the next, because the steps and verification gates are known and predictable.",
      B: "Deploy an unconstrained autonomous multi-agent swarm where four peers debate stage ordering on every component scaffold to boost creativity.",
      C: "Merge all four artifacts into one giant single-turn generation prompt with no intermediate type-check gates to eliminate pipeline orchestration code.",
      D: "Build a custom reinforcement routing layer that predicts which component stage to skip based on the component filename length.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s4-h2-04",
    pool: "mock",
    scenarioId: "S4",
    mockBlock: "typeB-half2",
    scenarioBrief:
      "AtlasERP's developer assistant spends 9–12 exploratory tool calls per coding session just listing database tables, reading architecture doc trees, and scanning Jira issue summaries. Engineers also proposed writing a custom Jira MCP server from scratch to cut latency.",
    artifactExhibit: {
      title: "Measured Tool Call Overhead per Task",
      kind: "log",
      filename: "logs/atlaserp-mcp-calls.log",
      content: `Average coding task (n=150 sessions):
- list_doc_pages / read_doc_index: 4.2 calls/task
- list_db_tables / describe_schema: 3.6 calls/task
- fetch_jira_project_summary:      2.8 calls/task
Engineering proposal: "Build custom internal Jira MCP server (est. 6 weeks) + keep all catalogs as ad-hoc tools."`,
    },
    stem: "Which MCP integration strategy cuts exploratory tool calls with far lower maintenance cost than building custom SaaS wrappers?",
    options: {
      A: "Build a brand-new custom Jira MCP server internally and add twelve extra `search_*` tools covering every individual documentation page.",
      B: "Dump the entire SQL schema and all open Jira issues directly into root `CLAUDE.md` so no MCP server is needed at session startup.",
      C: "Turn off MCP integration entirely and require developers to paste table DDL and Jira ticket JSON manually into every prompt.",
      D: "Adopt a proven community MCP server for standard Jira integration and expose static content catalogs (schemas, doc trees, issue summaries) as MCP resources so the assistant loads only what it needs.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s4-h2-05",
    pool: "mock",
    scenarioId: "S4",
    mockBlock: "typeB-half2",
    scenarioBrief:
      "FinLedger developers handle two tickets in Claude Code on the same morning: Ticket A migrates session token parsing across 19 modules with three viable compatibility designs; Ticket B fixes a missing null check on line 44 of `formatCurrency.ts` with a failing unit test stack trace.",
    stem: "How should engineers choose between Plan Mode and Direct Execution for Ticket A versus Ticket B?",
    options: {
      A: "Use Direct Execution for both tickets so edits start immediately without spending extra read-only turns analyzing module boundaries.",
      B: "Use Plan Mode (isolating verbose codebase discovery with an `Explore` subagent) for Ticket A's multi-file architectural migration, and Direct Execution for Ticket B's well-scoped single-file fix.",
      C: "Use Plan Mode for Ticket B because null-pointer bugs are risky, and Direct Execution for Ticket A because spreading edits across 19 files keeps each change small.",
      D: "Launch an identical multi-agent planning committee for both tickets and require manual sign-off on three competing designs even for line 44.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s4-h2-06",
    pool: "mock",
    scenarioId: "S4",
    mockBlock: "typeB-half2",
    scenarioBrief:
      "BeaconCloud refactored its 1,400-line root `CLAUDE.md` by moving Go, SQL, and Terraform guidelines into separate files referenced via `@import` lines, expecting Claude Code to lazy-load each file only when touching matching code.",
    artifactExhibit: {
      title: "Root CLAUDE.md After @import Split",
      kind: "markdown",
      filename: "CLAUDE.md",
      content: `# BeaconCloud Standards
@docs/standards/go-services.md
@docs/standards/sql-migrations.md
@docs/standards/terraform-modules.md

# Observed startup token count on a CSS-only typo fix:
before @import split: 11,400 tokens
after  @import split: 11,420 tokens`,
    },
    stem: "Why did startup token consumption remain unchanged after the `@import` split, and what change actually loads specialized conventions conditionally?",
    options: {
      A: "`@import` only activates when files reside under `~/.claude/imports/`, so relocating the three docs outside the repository will trigger lazy loading automatically.",
      B: "`@import` requires wrapping paths in backticks inside Markdown tables; otherwise Claude Code parses the files eagerly as plain prose.",
      C: "`@import` expands eagerly at session startup strictly for modular organization; move language-specific conventions into `.claude/rules/*.md` files with YAML `paths:` glob arrays and inspect loaded sources via `/memory`.",
      D: "`@import` saves tokens only after running `/compact` twice on turn one, so keep all rules imported from root `CLAUDE.md` and automate double compaction.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s4-h2-07",
    pool: "mock",
    scenarioId: "S4",
    mockBlock: "typeB-half2",
    scenarioBrief:
      "StackBeacon runs a local pre-commit doc-comment checker that flags outdated comments in TypeScript files. Its prompt says 'classify severity carefully and be conservative', yet identical contradictions get tagged `low` on one run and `critical` on the next while trivial phrasing edits trigger noisy alerts.",
    stem: "Which prompt revision best stabilizes severity classification and reduces false-positive comment alerts?",
    options: {
      A: "Add 'Only report comments when you are at least 95% confident' at the top of the prompt and keep the severity definitions qualitative.",
      B: "Ask the tool to output three prose paragraphs debating how severe each comment issue feels before printing its final severity label.",
      C: "Drop all severity levels from the output and alert developers with identical priority whenever any comment word differs from a variable identifier.",
      D: "Define explicit categorical report-vs-skip criteria (flag comments only when claimed behavior contradicts actual code behavior) paired with concrete code-anchored examples for each severity tier.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s4-h2-08",
    pool: "mock",
    scenarioId: "S4",
    mockBlock: "typeB-half2",
    scenarioBrief:
      "DocuPort converts legacy JSDoc comments into typed API reference specs. All source information exists inside the file, yet 11% of outputs fail post-validation because `@param` names mismatch the function signature or cross-reference links point to malformed anchors.",
    artifactExhibit: {
      title: "Validator Failure Output",
      kind: "json",
      filename: "logs/docuport-validation-error.json",
      content: `{
  "file": "src/clients/webhooks.ts",
  "symbol": "verifySignature",
  "errors": [
    "param 'sigHeader' not found in function signature (expected 'signatureHeader')",
    "seeLink '#webhook-retry' violates anchor format '#section/slug'"
  ]
}`,
    },
    stem: "Which retry loop design resolves these recoverable format and cross-reference errors most reliably?",
    options: {
      A: "Drop the failing symbol silently and emit an empty API spec page so the documentation build stays green without retrying.",
      B: "Issue a targeted retry containing the original source snippet, the failed JSON output, and the exact validator error messages so Claude corrects the specific mismatches.",
      C: "Replay the exact same stateless prompt unchanged up to five times until random sampling happens to produce matching parameter names.",
      D: "Abort the entire 200-file documentation build immediately on the first malformed cross-reference anchor without logging which symbol failed.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s4-h2-09",
    pool: "mock",
    scenarioId: "S4",
    mockBlock: "typeB-half2",
    scenarioBrief:
      "VoltGrid is migrating a legacy billing kernel over a multi-hour Claude Code workflow spanning discovery, interface design, and implementation. After context compaction between Phase 2 and Phase 3, Claude drops key dependency invariants discovered in Phase 1 and re-introduces a circular import.",
    stem: "What persistence pattern preserves structured codebase discoveries reliably across multi-phase workflows and compaction boundaries?",
    options: {
      A: "Disable compaction permanently and accept degraded responses once the conversation approaches its limit.",
      B: "Rely on progressive natural-language summaries inside chat history to keep every module dependency invariant verbatim across phases.",
      C: "Write structured discoveries (module dependency edges, invariant rules, open questions) into dedicated scratchpad files and phase summaries read back at the start of each phase.",
      D: "Ask each phase to re-run full codebase exploration from scratch via `Bash` `cat` before editing any file.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s4-h2-10",
    pool: "mock",
    scenarioId: "S4",
    mockBlock: "typeB-half2",
    scenarioBrief:
      "ChronosOps runs a multi-agent codemod orchestrating 4 worker agents across 60 internal packages. Worker #3 crashes on package 38 due to a transient runner OOM, while workers #1, #2, and #4 already finished 45 packages cleanly.",
    artifactExhibit: {
      title: "Codemod Orchestration Progress",
      kind: "architecture_table",
      filename: "logs/chronos-run-88.md",
      content: `| Worker | Assigned Packages | Completed | Status |
|---|---|---|---|
| worker-1 | 1–15 | 15 / 15 | DONE |
| worker-2 | 16–30 | 15 / 15 | DONE |
| worker-3 | 31–45 | 31–37 (7 / 15) | CRASHED at pkg 38 |
| worker-4 | 46–60 | 15 / 15 | DONE |`,
    },
    stem: "Which reliability pattern lets the coordinator recover cleanly from worker #3's crash without discarding completed packages or masking the unfinished work?",
    options: {
      A: "Persist per-agent state into structured crash-recovery manifests (completed IDs, pending queue, last verified diff checksum) so the coordinator resumes only packages 38–45.",
      B: 'Catch the crash exception inside worker #3 and return `status: "success"` with an empty list so the coordinator marks all 60 packages migrated.',
      C: "Roll back all 45 finished packages from workers #1, #2, and #4 and restart the entire 60-package codemod sequentially from package 1.",
      D: "Keep worker state solely in in-memory LLM conversation turns and replay the full 60-package log back into a fresh coordinator after the crash.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
