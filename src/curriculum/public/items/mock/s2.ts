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
      A: "Stay inside a single session, ask Claude to draft both designs back to back, and instruct it mentally to 'forget Option 1' while writing Option 2.",
      B: "Run `--resume ledger-audit` sequentially twice and overwrite prior turns with a system-prompt note asking Claude to discard earlier proposals.",
      C: "Use `fork_session` from the shared analysis baseline to create two independent conversation branches, keeping in mind that `fork_session` branches conversation history only and does NOT clone or revert files on disk.",
      D: "Invoke `fork_session` assuming it automatically creates isolated filesystem snapshots per branch, letting both sessions edit `settlement.ts` simultaneously without git worktrees.",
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
      A: "Start a fresh Claude Code session seeded with a concise structured summary of the target bug, verified hypotheses, and open questions so stale tool outputs do not mislead edits.",
      B: "Resume the prior session blindly with `--resume` and tell Claude to 're-check anything that looks different' whenever tests fail.",
      C: "Replay every stale `Read` output back into a new session so Claude remembers the pre-rebase module layout alongside the new files.",
      D: "Run `fork_session` on the stale overnight session expecting it to diff out obsolete tool calls automatically.",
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
      A: "Lock in a rigid 10-step prompt chain upfront prescribing the exact test file order before inspecting any module.",
      B: "Ask Claude Code to read every module in the daemon into one turn and emit the entire test suite in a single generation pass.",
      C: "Split work by developer initials and run independent test writers with no shared structure map or dependency notes.",
      D: "Use dynamic adaptive decomposition: first map repo entry points and hidden state, identify high-impact seams, then generate a prioritized plan that adapts as new dependencies surface during each step.",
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
      A: "Put Jira, Sentry, and each engineer's experimental MCP server inside `~/.claude.json` and distribute the file through Slack onboarding threads.",
      // biome-ignore lint/suspicious/noTemplateCurlyInString: literal .mcp.json env expansion syntax
      B: "Commit the shared Jira and Sentry entries in project-root `.mcp.json` using environment variable expansion (`${JIRA_API_TOKEN}`), and configure personal experimental servers in `~/.claude.json`.",
      C: "Hardcode a shared team read-only token directly inside `.mcp.json` so new hires do not have to export environment variables locally.",
      D: "Store all MCP server definitions inside `CLAUDE.md` fenced JSON blocks so Claude discovers them when loading project instructions.",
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
      A: "Run `Glob` across `src/sync/` until the boilerplate stops matching, then invoke `Edit` with shorter fragments.",
      B: "Switch to `Bash` with a global `sed` substitution replacing all matching occurrences simultaneously.",
      C: "Use `Read` to inspect the full file contents and line context, then apply the exact updated file with `Write` (or re-anchor `Edit` with sufficient unique surrounding lines) as the documented fallback.",
      D: "Delete `src/sync/retry-policy.ts` first with `Bash` and regenerate only the modified switch branch from memory.",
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
      A: "Because root `CLAUDE.md` only loads in Plan Mode; engineers should run `/compact` at session startup to import teammate rules.",
      B: "Because Claude Code ignores Markdown files on non-admin laptops; move the rules into `.claude/commands/rules.md` and run `/skills`.",
      C: "Because `~/.claude/CLAUDE.md` loads only inside subdirectories; add a symlink inside `src/` and check `/settings`.",
      D: "Because `~/.claude/CLAUDE.md` is user-scoped and outside VCS; move shared standards into project-level `./CLAUDE.md` (or `.claude/CLAUDE.md` / `.claude/rules/`), commit them, and verify loaded layers with `/memory`.",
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
      A: "Commit the shared `/migrate-check` file under project `.claude/commands/` (or `.claude/skills/migrate-check/SKILL.md`), and place the personal variant under a distinct name in `~/.claude/skills/` (or `~/.claude/commands/`).",
      B: "Commit the shared command in `.claude/commands.json` and ask the senior engineer to edit that shared file locally while adding it to `.git/info/exclude`.",
      C: "Paste the `/migrate-check` checklist inside root `CLAUDE.md` so it fires as a slash command whenever anyone types `/migrate-check`.",
      D: "Put both the shared command and the personal variant inside `~/.claude/commands/` and email a copy of the folder to every new team member.",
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
      A: "Keep all five categories active and append 'Do not nitpick trivial names' to the prompt while asking engineers to mute bot comments manually.",
      B: "Temporarily disable the high-false-positive `naming_nitpicks` category while calibrating explicit report-vs-skip criteria and concrete examples off-line, keeping the four high-signal categories enabled.",
      C: "Shut down the entire automated PR reviewer until all five categories hit under 5% dismissal rates simultaneously.",
      D: "Raise the prompt's generic severity label requirement so `naming_nitpicks` alerts are marked `info` and still posted on every pull request.",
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
      A: "Keep the review inside the same session and repeat 'Pretend you are a hostile security auditor' twice in a follow-up turn.",
      B: "Increase the reasoning budget inside the generating session so Claude spends longer re-checking its own draft.",
      C: "Have the generating session rate its own confidence per function from 1 to 10 and skip human review on functions scoring 9 or above.",
      D: "Launch an independent fresh Claude Code review instance (without the generator's prior reasoning transcript) given only the diff, invariants, and requirements.",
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
      A: "Delegate verbose exploratory searches to isolated subagents returning distilled summaries, persist key repo patterns in scratchpad notes, and run `/compact` proactively before context quality degrades.",
      B: "Paste the entire repository's core directory listing again every ten turns while keeping all verbose `Grep` and `Read` logs intact in the main session.",
      C: "Switch off all project `.claude/rules/` files during long sessions so fewer instruction tokens compete with raw source code.",
      D: "Avoid starting new sessions under any circumstances so the model never loses turn-1 exploration history.",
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
      A: "Say nothing about the edits and assume Claude Code automatically diffs git working-tree changes against yesterday's `Read` tool outputs.",
      B: "Explicitly list the 3 modified file paths (`fee-calculator.ts`, `tax-rounding.ts`, `ledger-entry.test.ts`) and summarize what changed so Claude performs targeted re-analysis instead of relying on stale snapshots or re-reading all 60 files.",
      C: "Abandon `payments-v3` completely and command a fresh session to read all 60 repository files from scratch.",
      D: "Paste all 60 files verbatim into the resumed prompt so every line is refreshed regardless of whether it changed.",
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
      A: "An unconstrained open-ended autonomous loop asking Claude to invent a fresh release plan each Friday.",
      B: "A single giant prompt asking Claude to inspect formatting, schemas, rollbacks, and checklists simultaneously in one pass.",
      C: "A peer-to-peer mesh of four subagents messaging one another directly without a coordinating owner.",
      D: "Fixed sequential prompt chaining, where each stage performs one clearly scoped transformation and feeds its validated output to the next step.",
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
      A: "Use `Glob` to locate file paths matching `**/migrations/*.sql`, and use `Grep` to search file contents for all callers of `executeUnsafeBatch`.",
      B: "Use `Grep` to match file path patterns like `**/migrations/*.sql`, and use `Glob` to scan file contents for `executeUnsafeBatch`.",
      C: "Use `Read` sequentially on every file in the repo to check both filenames and caller sites accurately.",
      D: "Run `Bash` with `cat **/*` piped to `wc -l` before letting Claude inspect individual files manually.",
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
      A: "Inject the full SQL DDL of all 190 warehouse tables into every developer's root `CLAUDE.md` file manually.",
      B: "Raise the agent's `--max-turns` limit so 12 exploratory calls never stop the task prematurely.",
      C: "Expose stable content catalogs—such as warehouse schemas, table summaries, and domain doc hierarchies—as MCP resources so agents inspect available structure directly without burning exploratory tool rounds.",
      D: "Build a second custom MCP server strictly for caching yesterday's `list_tables` outputs in a local text file.",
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
      A: "`@import` only activates after `/compact`; run `/clear` before each prompt to enable lazy loading.",
      B: "`@import` expands eagerly at startup for modularity rather than lazy token savings; move file-scoped conventions into `.claude/rules/*.md` files with YAML `paths:` globs so they load conditionally only when matching files are accessed.",
      C: "Prefix each line with `@lazy-import` in `CLAUDE.md` so Claude Code fetches the file only after tool execution begins.",
      D: "Move all six files into `~/.claude/CLAUDE.md` because user-level instructions are excluded from startup context budgets.",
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
      A: "Provide 2–3 concrete input/output examples covering the edge cases, commit an upfront failing test suite encoding those exact DST transitions, run tests after edits, and batch interacting edge-case failures together in one detailed feedback turn.",
      B: "Paste only one sentence asking Claude to 'handle all international DST rules cleanly' and fix each failing test in separate blind chat sessions.",
      C: "Skip tests until the entire parser module is finished, then ask Claude once whether it looks mathematically sound.",
      D: "Ask Claude to disable failing assertions temporarily whenever spring-forward and fall-back rules interact.",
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
      A: "Add an extra paragraph describing JSON formatting in prose using words like 'always be super consistent and tidy.'",
      B: "Instruct the post-processing script to guess missing `severity` values via regex whenever prose headings appear.",
      C: "Supply 2–4 targeted few-shot examples demonstrating the exact `{ location, issue, severity, suggested_fix }` shape across realistic refactoring snippets (including one benign pattern that is skipped).",
      D: "Switch the model into a 50-turn interactive interview session on every single automated refactoring brief.",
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
      A: "Add a `reviewer_mood` sentiment field capturing whether the dismissing engineer wrote a frustrated reply comment.",
      B: "Store a 1–10 raw self-reported confidence score and delete dismissed findings after 24 hours to reduce clutter.",
      C: "Dump the entire PR git diff into a separate unstructured text log without linking it to each finding.",
      D: "Add a structured `detected_pattern` field (identifying the exact code construct or rule category that fired) to every finding so teams can group and diagnose false-positive dismissal clusters.",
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
      A: "Keep all module discoveries purely in conversational turns and re-read the entire codebase whenever a terminal disconnects.",
      B: "Persist structured phase summaries, dependency maps, and progress manifests in scratchpad files inside the workspace so any resumed or fresh session recovers exact verified facts immediately.",
      C: "Copy the entire raw terminal scrollback log into root `CLAUDE.md` after every command.",
      D: "Disable phase boundaries completely so Claude runs all four phases in a single uninterrupted turn.",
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
      A: "Remove project `CLAUDE.md` rules completely while leaving all 42 tool definitions and full 3,000-line logs intact.",
      B: "Paste the active code constraints twice—once at turn 1 and once at turn 3—without reducing tool definitions or test output.",
      C: "Trim active MCP servers down to the role-relevant tools to cut idle tool-definition overhead, and apply a sliding window / trimmed summary over verbose test-runner logs so only failing assertions and recent turns stay in context.",
      D: "Convert the 3,000-line test logs into JSON arrays before appending every historical run onto the message history permanently.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
