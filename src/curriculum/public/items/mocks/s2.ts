import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  // ==========================================================================
  // S2 — typeA-half1 (10 items: 3 D1, 2 D2, 2 D3, 2 D4, 1 D5)
  // ==========================================================================
  {
    itemId: "item-mock-s2-h1-01",
    pool: "mock",
    scenarioId: "S2",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "At AlderPay Ledger, an engineer spent 14 turns using Claude Code to trace all call sites of the checkout settlement engine and map its invariants. Now the engineer wants to compare two competing refactoring designs (event-queue decoupling vs. synchronous state-machine cleanup) from that exact shared analysis without paying to re-explore the codebase or contaminating either design discussion with the other.",
    stem: "Which session-management workflow satisfies this requirement cleanly, and what caveat must the engineer remember about the workspace filesystem?",
    options: {
      A: "Stay in one session, draft both designs back to back, and ask Claude to ignore Option 1 when writing Option 2.",
      B: "Run `--resume ledger-audit` twice and add a prompt note telling Claude to discard prior proposal turns.",
      C: "Use `fork_session` to branch conversation history from the shared analysis, noting it does NOT clone or revert files on disk.",
      D: "Invoke `fork_session` assuming it snapshots the workspace per branch, letting both sessions edit `settlement.ts` concurrently without git worktrees.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s2-h1-02",
    pool: "mock",
    scenarioId: "S2",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "A Kestrel Maps developer paused a Claude Code debugging session overnight. The next morning, teammates merged 38 commits that renamed core tile-indexing modules, changed database column names, and replaced the retry queue library. The developer's old session history is packed with 22 stale file reads and outdated stack traces from before the rebase.",
    stem: "What is the most reliable way to continue fixing the tile-indexing bug after those sweeping external changes?",
    options: {
      A: "Start a fresh session seeded with a concise structured summary of the bug, verified hypotheses, and open questions to avoid stale tool outputs.",
      B: "Resume the prior overnight session with `--resume` and instruct Claude to re-check files that look different once tests fail.",
      C: "Replay every stale `Read` output into a new session so Claude compares the pre-rebase module layout against the renamed files.",
      D: "Run `fork_session` on the stale overnight session expecting it to diff out obsolete stack traces and file reads automatically.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s2-h1-03",
    pool: "mock",
    scenarioId: "S2",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "Meridian Transit assigns Claude Code to add reliable regression tests to an undocumented 12-year-old fare-calculation daemon written with implicit global caches and surprise side effects across 45 modules. The team cannot list all dependencies or risky paths upfront.",
    stem: "Which task-decomposition strategy fits this open-ended legacy engineering assignment best?",
    options: {
      A: "Lock in a rigid 10-step prompt chain defining test-file order upfront before inspecting the daemon.",
      B: "Ask Claude Code to read all 45 daemon modules into one context turn and emit the entire regression test suite in a single generation pass.",
      C: "Split the 45 modules alphabetically by initials without sharing dependency or cache notes.",
      D: "Map entry points and hidden state first, select high-impact seams, and adapt the test plan as new dependencies surface.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s2-h1-04",
    pool: "mock",
    scenarioId: "S2",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "Engineers on Birchline Commerce want every teammate cloning the repository to connect automatically to the shared Jira and Sentry MCP servers without committing personal API tokens, while allowing individual engineers to keep a personal experimental database-query MCP server private to their own laptop.",
    artifactExhibit: {
      title: "Proposed Team MCP Configuration",
      kind: "json",
      filename: ".mcp.json",
      content: `{
  "mcpServers": {
    "jira": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-jira"],
      "env": {
        "JIRA_API_TOKEN": "\${JIRA_API_TOKEN}"
      }
    }
  }
}`,
    },
    stem: "Which scoping arrangement satisfies both team-wide sharing and credential hygiene cleanly?",
    options: {
      A: "Place Jira, Sentry, and each engineer's experimental MCP server in `~/.claude.json` and share the file via Slack onboarding threads.",
      // biome-ignore lint/suspicious/noTemplateCurlyInString: literal .mcp.json env expansion syntax
      B: "Commit Jira and Sentry in project-root `.mcp.json` using `${JIRA_API_TOKEN}` env expansion; keep personal servers in `~/.claude.json`.",
      C: "Hardcode a shared read-only token inside `.mcp.json` so teammates connect immediately without exporting environment variables.",
      D: "Store all MCP server definitions as fenced JSON blocks inside `CLAUDE.md` so Claude loads them alongside project conventions.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s2-h1-05",
    pool: "mock",
    scenarioId: "S2",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "While refactoring `src/sync/retry-policy.ts`, Claude Code calls `Edit` three times to update one backoff helper. Every `Edit` call fails with a non-unique match error because the exact same 6-line boilerplate block appears in four separate switch branches inside that file.",
    artifactExhibit: {
      title: "Tool Error Returned by Edit",
      kind: "log",
      filename: "claude-code-edit.log",
      content: `Tool: Edit(file_path="src/sync/retry-policy.ts")
Error: old_string matches 4 locations in file; provide a unique anchor or choose another strategy.
Attempt 1: failed (4 matches)
Attempt 2: failed (4 matches)
Attempt 3: failed (4 matches)`,
    },
    stem: "Which built-in tool sequence reliably completes the intended single-branch modification without looping further on failed edits?",
    options: {
      A: "Run `Glob` across `src/sync/` until the repeated boilerplate stops matching, then retry `Edit` with shorter `old_string` fragments.",
      B: "Switch to `Bash` and execute a global `sed` substitution updating every matching boilerplate branch across `retry-policy.ts` at once.",
      C: "Use `Read` to inspect full context, then apply the update with `Write` (or `Edit` with a unique wider anchor).",
      D: "Delete `src/sync/retry-policy.ts` via `Bash` first and regenerate the modified switch branch and surrounding logic from memory.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s2-h1-06",
    pool: "mock",
    scenarioId: "S2",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "The tech lead at QuarryDB Console authored detailed SQL naming, error-wrapping, and migration-safety conventions and saved them in `~/.claude/CLAUDE.md`. During onboarding, three newly hired engineers complain that Claude Code ignores all of those conventions when generating PRs in the shared repository, even though it follows them on the tech lead's laptop.",
    stem: "Why are new engineers missing the conventions, and which diagnostic command verifies which instruction files Claude Code actually loaded?",
    options: {
      A: "Root `CLAUDE.md` loads in Plan Mode only; engineers should run `/compact` at session startup to import teammate rules.",
      B: "Claude Code ignores Markdown files on non-admin laptops; move the SQL rules into `.claude/commands/rules.md` and run `/skills` to confirm.",
      C: "`~/.claude/CLAUDE.md` loads inside subdirectories only; add a symlink inside `src/` and check loaded layers with `/settings`.",
      D: "`~/.claude/CLAUDE.md` is user-scoped and outside VCS; move rules into `./CLAUDE.md` (or `.claude/rules/`) and inspect with `/memory`.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s2-h1-07",
    pool: "mock",
    scenarioId: "S2",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "Pinecrest Energy's platform team wants a custom `/migrate-check` slash command available automatically to every engineer who clones the repo. Separately, one senior engineer wants a personal variant that adds verbose ASCII dependency diagrams without altering the shared workflow for everyone else.",
    stem: "Where should both definitions live?",
    options: {
      A: "Commit `/migrate-check` in `.claude/commands/` (or `.claude/skills/migrate-check/SKILL.md`), and put the personal variant under a distinct name in `~/.claude/skills/`.",
      B: "Commit the shared command in `.claude/commands.json` and ask the senior engineer to keep local overrides listed in `.git/info/exclude`.",
      C: "Paste the `/migrate-check` checklist into root `CLAUDE.md` so it registers as a runnable slash command whenever teammates type `/migrate-check`.",
      D: "Place both commands inside `~/.claude/commands/` and email a zipped copy of the directory to each new engineer during repository onboarding.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s2-h1-08",
    pool: "mock",
    scenarioId: "S2",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "Halcyon Docs added an automated Claude Code PR reviewer checking five categories: `sql_injection`, `null_deref`, `resource_leak`, `api_contract_break`, and `naming_nitpicks`. Over two weeks, engineers accept 86% of findings in the first four categories but dismiss 72% of `naming_nitpicks` findings, and overall trust in the reviewer is eroding rapidly.",
    artifactExhibit: {
      title: "Two-Week PR Review Dismissal Metrics",
      kind: "architecture_table",
      filename: "metrics/pr-review-categories.md",
      content: `| Category           | Alerts | Accepted | Dismissed | Dismissal Rate |
| ------------------ | ------ | -------- | --------- | -------------- |
| sql_injection      | 14     | 13       | 1         | 7%             |
| null_deref         | 29     | 25       | 4         | 14%            |
| resource_leak      | 18     | 15       | 3         | 17%            |
| api_contract_break | 21     | 18       | 3         | 14%            |
| naming_nitpicks    | 93     | 26       | 67        | 72%            |`,
    },
    stem: "Which immediate intervention best protects engineer trust while fixing the noisy category?",
    options: {
      A: 'Keep all five categories enabled, append "Do not nitpick trivial names" to the review prompt, and ask engineers to mute noisy bot alerts.',
      B: "Temporarily disable `naming_nitpicks` while refining its criteria and examples offline, keeping the four high-signal categories active.",
      C: "Disable the entire automated PR reviewer across every repository until all five defect categories fall below a 5% dismissal rate.",
      D: "Change the prompt severity label so `naming_nitpicks` alerts post as `info` comments on every pull request instead of blocking review.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s2-h1-09",
    pool: "mock",
    scenarioId: "S2",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "After Claude Code generates a complex 320-line database backfill script, the team asks the same session: 'Now review the script you just wrote carefully for subtle race conditions and idempotency bugs.' Despite extended reasoning, it approves its own script, yet a production dry run immediately uncovers a missing transaction lock and double-credit bug.",
    stem: "Which review architecture reliably catches bugs missed by same-session self-review?",
    options: {
      A: 'Keep the review inside the generating session and repeat "Pretend you are a hostile security auditor" twice across follow-up turns.',
      B: "Increase the extended-reasoning token budget inside the generating session so Claude spends longer re-checking its own draft script.",
      C: "Ask the generating session to rate confidence per function from 1 to 10 and skip human sign-off on functions scoring 9 or higher.",
      D: "Launch a fresh independent review instance (without prior reasoning) given only the diff, invariants, and requirements.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s2-h1-10",
    pool: "mock",
    scenarioId: "S2",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "Forty turns into exploring a sprawling inventory monorepo, a single Claude Code session begins reverting to generic boilerplate idioms that violate the repository's actual repository-helper patterns discovered on turn 5. Engineers call this late-session regression 'typical patterns' drift.",
    stem: "Which workflow best prevents long-session context degradation during large codebase exploration and refactoring?",
    options: {
      A: "Delegate verbose searches to subagents returning distilled summaries, save repo patterns in scratchpads, and run `/compact` proactively.",
      B: "Re-paste the core directory listing every ten turns while keeping raw verbose `Grep` and `Read` logs intact inside the main session history.",
      C: "Disable all project `.claude/rules/` files during long exploration sessions so fewer instruction tokens compete with raw source code reads.",
      D: "Stay inside a single continuous session throughout refactoring so Claude keeps turn-1 exploration history loaded in full detail.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },

  // ==========================================================================
  // S2 — typeA-half2 (10 items: 2 D1, 2 D2, 2 D3, 2 D4, 2 D5)
  // ==========================================================================
  {
    itemId: "item-mock-s2-h2-01",
    pool: "mock",
    scenarioId: "S2",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "An AlderPay developer resumes a named multi-day Claude Code session using `claude --resume payments-v3`. Between yesterday's exit and today, only 3 of the 60 files previously read changed—`fee-calculator.ts`, `tax-rounding.ts`, and `ledger-entry.test.ts`—so 95% of the session context remains completely valid.",
    stem: "What should the developer include in the first message after resuming `payments-v3`?",
    options: {
      A: "Say nothing about the edits and assume Claude Code diffs git working-tree changes against yesterday's `Read` outputs automatically.",
      B: "Name the 3 changed files (`fee-calculator.ts`, `tax-rounding.ts`, `ledger-entry.test.ts`) and summarize edits for targeted re-analysis.",
      C: "Abandon `payments-v3` altogether and instruct a fresh Claude Code session to re-read all 60 repository files from scratch before coding.",
      D: "Paste all 60 files verbatim into the first resumed turn so every line is refreshed regardless of whether the file changed overnight.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s2-h2-02",
    pool: "mock",
    scenarioId: "S2",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "Every Friday, Lantern Auth runs a predictable, repeatable release-preparation workflow over a tagged commit: (1) validate changelog formatting, (2) verify OpenAPI schema diffs, (3) generate migration rollback checks, and (4) emit the release checklist markdown. The steps never change order and each stage consumes the structured artifact of the previous stage.",
    stem: "Which decomposition pattern best matches this predictable multi-aspect workflow?",
    options: {
      A: "An open-ended autonomous loop asking Claude to design a fresh release-prep plan and step order each Friday afternoon.",
      B: "One combined prompt asking Claude to validate formatting, schema diffs, rollback checks, and checklists simultaneously in one pass.",
      C: "A peer-to-peer mesh of four subagents messaging one another directly without a coordinating stage owner or handoff gate.",
      D: "Fixed sequential prompt chaining, passing each stage's validated artifact directly into the next scoped step.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s2-h2-03",
    pool: "mock",
    scenarioId: "S2",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "A QuarryDB developer asks Claude Code to audit every SQL migration filename matching `**/migrations/*.sql` and then find every TypeScript caller referencing `executeUnsafeBatch` across the repository.",
    stem: "Which pairing of Claude Code built-in tools matches each lookup task accurately?",
    options: {
      A: "Use `Glob` for `**/migrations/*.sql` paths, and `Grep` to search file contents for `executeUnsafeBatch` callers.",
      B: "Use `Grep` to match file paths like `**/migrations/*.sql`, and use `Glob` to scan source file contents for `executeUnsafeBatch` callers.",
      C: "Use `Read` sequentially on every repository file upfront to inspect both migration filenames and TypeScript caller sites accurately.",
      D: "Run `Bash` with `cat **/*` piped through `wc -l` first before letting Claude open individual migration or caller files manually.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s2-h2-04",
    pool: "mock",
    scenarioId: "S2",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "Birchline Commerce's internal MCP server connects Claude Code to its staging warehouse. Currently, every time an engineer asks Claude to write a query or migration, the agent spends 8–12 exploratory tool calls invoking `list_schemas`, `list_tables`, and `describe_table` just to learn what tables and documentation catalogs exist.",
    stem: "Which MCP primitive cuts those repetitive exploratory tool calls most cleanly?",
    options: {
      A: "Paste the full SQL DDL for all 190 staging warehouse tables directly into every developer's root `CLAUDE.md` file manually.",
      B: "Raise the agent's `--max-turns` ceiling so twelve exploratory schema-discovery tool calls finish without hitting turn caps.",
      C: "Expose warehouse schemas, table summaries, and doc catalogs as MCP resources so agents inspect structure directly without exploratory tool calls.",
      D: "Add a second custom MCP server dedicated to caching yesterday's `list_tables` responses inside a flat local text file.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s2-h2-05",
    pool: "mock",
    scenarioId: "S2",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "A Kestrel Maps team noticed startup context usage stayed huge even after splitting their 900-line `CLAUDE.md` into six topic files (`@docs/gis.md`, `@docs/auth.md`, `@docs/billing.md`, etc.) referenced with `@import` inside root `CLAUDE.md`. They assumed `@import` lazily deferred loading until a file topic became relevant.",
    stem: "Why did startup context usage stay high, and how should the team achieve true conditional loading?",
    options: {
      A: "`@import` activates lazily only after `/compact` completes; instruct engineers to run `/clear` before each prompt to enable lazy loading.",
      B: "`@import` expands eagerly at startup; move file-scoped guidance into `.claude/rules/*.md` with `paths:` globs for conditional loading.",
      C: "Replace each directive with `@lazy-import` in `CLAUDE.md` so Claude Code fetches topic files on demand after tool execution begins.",
      D: "Move all six topic files into `~/.claude/CLAUDE.md` because user-scoped instruction files are excluded from startup context budgets.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s2-h2-06",
    pool: "mock",
    scenarioId: "S2",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "A Redwood Health Sync engineer is implementing a subtle timezone/DST parser for clinic appointment schedules using Claude Code. Describing edge cases in vague paragraphs produced three passes with interacting off-by-one bugs across leap years, spring-forward gaps, and fall-back duplicates.",
    stem: "Which iterative refinement approach drives convergence fastest and cleanest?",
    options: {
      A: "Supply 2–3 concrete I/O examples, commit failing DST tests upfront, run tests after edits, and batch interacting failures into one feedback turn.",
      B: 'Start with a single sentence asking Claude to "handle international DST rules cleanly" and debug each failure in separate chat sessions.',
      C: "Defer writing appointment tests until the parser module is complete, then ask Claude once whether all DST transitions look correct.",
      D: "Ask Claude to temporarily skip failing DST assertions whenever spring-forward gap and fall-back duplicate cases conflict in CI runs.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s2-h2-07",
    pool: "mock",
    scenarioId: "S2",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "Cobalt CI uses Claude Code to emit structured refactoring briefs for maintainers. Without examples, outputs drift inconsistently across runs: sometimes prose paragraphs, sometimes bullet lists missing line numbers, sometimes arbitrary severity labels (`major`, `P2`, `high`). Downstream scripts need consistent `{ location, issue, severity, suggested_fix }` formatting.",
    stem: "What prompt engineering technique stabilizes exact field formatting and judgment across runs?",
    options: {
      A: 'Add a prose paragraph describing JSON structure with reminders like "always be super consistent and tidy across every output."',
      B: "Add a downstream regex parser that infers missing `severity` tags and line numbers whenever Claude emits prose headings instead of JSON fields.",
      C: "Supply 2–4 few-shot examples showing `{ location, issue, severity, suggested_fix }` across realistic snippets, including a skipped benign case.",
      D: "Switch the automated brief pipeline into a 50-turn interactive interview session asking maintainers to confirm every refactoring line item manually.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s2-h2-08",
    pool: "mock",
    scenarioId: "S2",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "Halcyon Docs wants a closed feedback loop to discover *why* engineers repeatedly dismiss certain automated Claude Code review comments. Right now, the database stores only the PR link, line number, and free-text suggestion—making it impossible to aggregate which specific code construct triggered dismissed false positives.",
    stem: "Which schema addition enables systematic dismissal-pattern analytics?",
    options: {
      A: "Add a `reviewer_mood` sentiment field capturing whether the dismissing engineer wrote an irritated reply on the pull request thread.",
      B: "Record a self-reported 1–10 confidence score and purge dismissed findings after 24 hours so historical noise leaves the table quickly.",
      C: "Dump the complete PR git diff into an unlinked flat text log so maintainers can inspect raw source changes alongside review feedback.",
      D: "Add a structured `detected_pattern` field identifying the code construct or rule category that fired so teams cluster dismissals.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s2-h2-09",
    pool: "mock",
    scenarioId: "S2",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "An engineer at Meridian Transit is splitting a multi-day legacy billing extraction into four phases (inventory → seam mapping → adapter extraction → test parity). On day two, the engineer's terminal crashes midway through phase three, wiping the interactive session state.",
    stem: "Which workflow artifact pattern protects multi-phase discoveries from both context dilution and mid-run crashes?",
    options: {
      A: "Keep module discoveries solely inside conversational turns and re-read the legacy billing codebase whenever a terminal disconnects.",
      B: "Persist structured phase summaries, dependency maps, and progress manifests in workspace scratchpad files for immediate recovery.",
      C: "Append the entire raw terminal scrollback log into root `CLAUDE.md` after every command so context stays visible on reconnect.",
      D: "Remove phase boundaries entirely so Claude executes inventory, seam mapping, extraction, and parity testing in one uninterrupted turn.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s2-h2-10",
    pool: "mock",
    scenarioId: "S2",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "During debugging sessions at Pinecrest Energy, Claude Code loads 42 enabled MCP tool definitions from 6 unrelated teams (consuming a large fixed slice of every turn's context) while appending full 3,000-line test-runner logs after every single edit cycle. By turn 9, code quality visibly drops and edits miss constraints stated at turn 2.",
    artifactExhibit: {
      title: "Session Context Footprint Breakdown",
      kind: "architecture_table",
      filename: "diagnostics/context-share.md",
      content: `| Context Slice                      | Share of Turn Window | Actionable? |
| ---------------------------------- | -------------------- | ----------- |
| System & project rules             | 11%                  | Yes         |
| 42 MCP tool definitions (34 unused)| 31%                  | Mostly idle |
| Raw verbose test-runner logs (x6)  | 46%                  | Only tail   |
| Active code & user constraints     | 12%                  | Critical    |`,
    },
    stem: "Which CCAR-F v1.2 context-optimization pair reclaims usable headroom most effectively?",
    options: {
      A: "Remove project `CLAUDE.md` rules completely while leaving all 42 idle MCP tool definitions and raw 3,000-line test logs attached on every turn.",
      B: "Paste active code constraints twice—at turn 1 and again at turn 3—without reducing unused tool definitions or raw test output.",
      C: "Trim MCP servers to role-relevant tools and keep a sliding window/trimmed summary over verbose test logs so failing assertions stay visible.",
      D: "Convert each 3,000-line test-runner log into a JSON array before appending every historical run permanently onto conversation history.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
