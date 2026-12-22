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
      A: "Extend the static chain to 74 sequential package stages and load every package source file into each stage upfront for visibility.",
      B: "Use dynamic adaptive decomposition: map boundaries and shared fixtures first, target high-impact seams, and revise as coupling surfaces.",
      C: "Fan out 74 uncoordinated subagents in parallel so every package writes integration tests simultaneously without mapping shared database seeders.",
      D: "Keep the alphabetical checklist, add bold rules against mutating shared tables, and raise per-package retry limits until suites pass.",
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
      A: "Stay in `--resume hl7-refactor` and instruct Claude to suppress missing-path warnings while retrying edits until errors clear.",
      B: "Continue applying yesterday's queued edits silently in the resumed session and let failing unit tests reveal relocated modules.",
      C: "Stay in the resumed session and raise the turn cap so Claude retries failed `Edit` calls across moved files before switching adapters.",
      D: "Start a fresh session seeded with verified decisions so Claude reads current files without stale outputs.",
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
      A: 'Keep `"Task"` in `allowedTools`, emit all three `Task` calls in one turn, and embed each repo\'s commit SHA, window, and prior findings explicitly.',
      B: 'Remove `"Task"` from `allowedTools` so the coordinator traces all three services sequentially inside one main thread without handoffs.',
      C: "Dispatch one `Task` per turn so `cart-api` inherits the `identity-svc` transcript and sibling tool outputs from the coordinator buffer.",
      D: "Emit three `Task` calls in parallel, returning each `tool_result` in its own sequential `user` turn prefixed by a status text block.",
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
      A: "Commit both `local-sqlite-exp` and the bearer token into root `.claude/settings.json` so clones auto-load servers without setup.",
      B: "Have engineers copy `jira-team` into `~/.claude.json` manually and post the shared token on the internal engineering wiki page.",
      // biome-ignore lint/suspicious/noTemplateCurlyInString: literal .mcp.json env-var expansion syntax
      C: 'Commit shared servers to `.mcp.json` using `"type": "http"` and `${JIRA_API_TOKEN}` expansion; keep `local-sqlite-exp` in `~/.claude.json`.',
      D: "Place shared and personal servers in `.claude/mcp.yaml` with `envFile: .env.local` so Claude Code swaps servers per git branch.",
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
      A: "Call `Glob` for `*.*` to list every file in the repository, then issue parallel `Read` calls across TypeScript and protobuf files upfront.",
      B: "Use `Glob` (`**/*.proto`) for paths, `Grep` (`parseShardHeader`) for callers, and `Read` on matched files.",
      C: "Keep calling `Grep` with `*.proto` inside a broader regex, piping matched directories through `Bash` `cat` into one summary output.",
      D: "Skip `Glob` and `Grep` entirely and invoke `Edit` with probe strings so Claude discovers file paths from missing-anchor error text.",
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
      A: "Keep style preferences in `CLAUDE.md`, put `.env.prod` and `git push --force` blocks in `permissions.deny`, and run Prettier via a `PostToolUse` hook.",
      B: "Keep all three rules in `CLAUDE.md`, promote the two critical lines to uppercase headers, and repeat a reminder inside every PR template.",
      C: "Move all three rules—including named-export preferences—into a `PreToolUse` shell hook that parses prose before allowing any tool call.",
      D: "Delete `CLAUDE.md`; place style rules in `permissions.allow`, Prettier in `permissions.deny`, and secret blocks in a personal skill file.",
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
      A: "Move the prompt into root `CLAUDE.md` wrapped in `<details>` tags so Claude Code collapses lockfile output out of context automatically.",
      B: "Add `isolateOutput: true`, `toolWhitelist: [Read, Bash]`, and `usageHint: <workspace>` directly inside `.claude/commands/audit-deps.json`.",
      C: "Set `disable-model-invocation: false` and instruct Claude in prose to delete earlier `Bash` results after printing the license summary.",
      D: "Set `context: fork`, `allowed-tools: [Read, Grep, Bash]`, and `argument-hint: <workspace>` in `SKILL.md` so only the summary returns.",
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
      A: "Double prose length by repeating each formatting guideline across system prompts and user templates with stronger compliance wording.",
      B: "Add a second model call after generation to rewrite each adapter into prose review notes before saving the final TypeScript file.",
      C: "Add 2–4 few-shot I/O examples illustrating `ServiceError`, `retryable` flags on 503 vs 400 responses, and single-item envelopes.",
      D: "Drop formatting rules and build a separate custom adapter classifier to patch malformed return envelopes after code generation.",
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
      A: 'Make `rateLimitPerMin` and `deprecationDate` nullable/optional and add `"unclear"` plus `"other"` + detail field to `authScheme`.',
      B: "Keep all five fields required and instruct Claude to emit conservative placeholder numbers whenever route comments are missing.",
      C: "Replace the JSON schema with free-form markdown output so sparse Express routes face no schema validation pressure during scans.",
      D: "Keep the schema locked and raise retries to 5 so Claude repeatedly scans undocumented route handlers until it finds limits or dates.",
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
      A: "Stay inside the monolithic conversation and re-paste raw `grep` output of `src/` whenever Claude forgets a repository class name.",
      B: "Disable file reading tools for 10 turns and ask Claude to summarize earlier hypotheses from memory before continuing refactoring edits.",
      C: "Require a self-reported 9/10 confidence score before proposing any fix referencing a CoreSwitch class name or internal helper.",
      D: "Offload verbose discovery to subagents, record verified symbols in a scratchpad file, and run `/compact` to shed raw tool dumps.",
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
      A: "`fork_session` snapshots the working directory automatically, letting both prototypes edit one checkout concurrently without Git.",
      B: "`fork_session` branches conversation history without cloning files on disk, so pair each fork with its own Git branch or worktree.",
      C: "`fork_session` deletes the baseline transcript once the first branch exits, requiring re-discovery before starting prototype two.",
      D: "`fork_session` converts the baseline session into a read-only archive blocking file edits even inside a separate Git worktree.",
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
      A: "Resume and say nothing about the commit because Claude Code detects external file edits and discards stale reads transparently.",
      B: "Delete the saved session, run `Glob` on the monorepo, and paste every unchanged pricing module into a brand-new conversation.",
      C: "Resume with `--resume` and name `pricing/tierRules.ts` and `pricing/discounts.ts` so Claude re-reads only those changed files.",
      D: "Switch the resumed session into Plan Mode without listing changed files, relying on type errors alone to flag altered pricing logic.",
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
      A: "Keep fixed sequential prompt chaining, feeding each validated stage artifact straight into the next step.",
      B: "Deploy an autonomous multi-agent swarm where four peer agents debate stage order on every component scaffold.",
      C: "Merge all four artifacts into one single-turn prompt without intermediate type checks to drop pipeline code.",
      D: "Build a custom routing layer that predicts which scaffold stage to skip based on component filename length.",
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
      A: "Build a custom Jira MCP server internally and add twelve extra `search_*` tools covering each individual documentation page.",
      B: "Dump the full SQL DDL schema and all open Jira issues into root `CLAUDE.md` so no MCP server is required at startup.",
      C: "Turn off MCP entirely and ask developers to paste table DDL and Jira ticket JSON payloads manually into every prompt.",
      D: "Use a vetted community Jira MCP server and expose schemas, doc trees, and summaries as MCP resources.",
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
      A: "Use Direct Execution for both tickets so edits start immediately without spending read-only turns inspecting module boundaries.",
      B: "Use Plan Mode with `Explore` for Ticket A's 19-module migration, and Direct Execution for Ticket B's line-44 fix.",
      C: "Use Plan Mode for Ticket B's null-check fix, and Direct Execution for Ticket A since edits span 19 separate module files.",
      D: "Launch an identical multi-agent planning committee for both tickets and require design sign-off even for line 44.",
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
      A: "`@import` lazy-loads files stored under `~/.claude/imports/`, so moving the docs outside the repo saves tokens automatically.",
      B: "`@import` needs paths wrapped in backticks inside Markdown tables; otherwise Claude Code parses them eagerly as prose.",
      C: "`@import` expands eagerly at startup; move language rules to `.claude/rules/*.md` with `paths:` globs and check `/memory`.",
      D: "`@import` saves tokens after running `/compact` twice on turn one, so keep all imports in `CLAUDE.md` and automate it.",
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
      A: 'Add "Only report comments when at least 95% confident" at the top of the prompt while keeping severity labels qualitative.',
      B: "Ask the checker to write three prose paragraphs debating severity before printing the final classification label.",
      C: "Drop all severity levels and alert with equal priority whenever any comment word differs from a variable identifier.",
      D: "Define explicit report-vs-skip rules (contradictions with code) plus concrete code-anchored examples per severity tier.",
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
      A: "Drop failing symbols silently and emit empty API spec pages so the documentation build stays green without retrying.",
      B: "Retry with the source snippet, failed JSON output, and exact validator error messages so Claude fixes the mismatches.",
      C: "Replay the unchanged stateless prompt up to five times until random sampling produces matching parameter names.",
      D: "Abort the entire 200-file documentation build on the first malformed cross-reference anchor without logging the symbol.",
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
      A: "Disable compaction permanently and accept degraded responses once the conversation approaches its context window limit.",
      B: "Rely on progressive natural-language summaries in chat history to keep module dependency invariants verbatim across phases.",
      C: "Write structured discoveries (dependencies, invariants, open questions) to scratchpad files read at each phase start.",
      D: "Re-run full codebase exploration from scratch via `Bash` `cat` before editing any billing kernel file in each phase.",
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
      A: "Persist per-agent crash-recovery manifests (completed IDs, pending queue, checksum) to resume packages 38–45.",
      B: 'Catch the crash in worker #3 and return `status: "success"` with an empty list so all 60 packages report complete.',
      C: "Roll back all 45 completed packages and restart the 60-package codemod sequentially from package 1 after fixing OOM.",
      D: "Keep worker state in LLM chat turns only and replay the 60-package log into a fresh coordinator after the crash.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
