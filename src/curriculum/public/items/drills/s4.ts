import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-drill-s4-01",
    pool: "drill",
    scenarioId: "S4",
    scenarioBrief:
      "A platform team onboarded Claude Agent SDK to help engineers investigate unfamiliar incidents inside a 14-year-old healthcare scheduling monolith whose module boundaries are poorly documented.",
    artifactExhibit: {
      title: "Current Incident Investigation Workflow",
      kind: "code",
      language: "typescript",
      filename: "investigate-monolith.ts",
      content: `export async function traceBug(symptom: string) {
  const step1 = await runPrompt("Summarize auth/middleware.ts", symptom);
  const step2 = await runPrompt("Inspect scheduler/cron.ts", step1);
  const step3 = await runPrompt("Read db/migrations/latest.sql", step2);
  const step4 = await runPrompt("Check billing/export.ts", step3);
  return await runPrompt("Write root-cause report", step4);
}`,
    },
    stem: "Because defects may originate in unexpected legacy directories, the rigid five-step chain misses the actual failing module in 41% of investigations while burning turns on unrelated files. Which architectural redesign fits this open-ended task best?",
    options: {
      A: "Keep the fixed sequence but prepend a custom ML router trained on historical incident tickets to pick one of 12 hardcoded file lists.",
      B: "Replace the rigid chain with adaptive, dynamic decomposition inside a tool-using loop that generates follow-up investigation steps from discoveries at each turn.",
      C: "Append three more mandatory steps covering the remaining high-traffic directories so every investigation scans eight subsystems unconditionally.",
      D: "Retain the five-step pipeline and instruct Claude at step 5 to infer any missing root cause even when the failing file was never opened.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s4-02",
    pool: "drill",
    scenarioId: "S4",
    scenarioBrief:
      "An engineer spent Tuesday afternoon debugging multi-currency settlement rounding in a named Claude Code session (`settlement-refactor`). Overnight, a teammate merged edits to `src/ledger/rounding.ts` and `src/ledger/rounding.test.ts`.",
    artifactExhibit: {
      title: "Wednesday Morning CLI Startup",
      kind: "terminal",
      language: "bash",
      filename: "resume-session.sh",
      content: `$ git pull --ff-only
Updating 4a8f11c..92d7e0b
Fast-forward
 src/ledger/rounding.ts      | 38 ++++++++++++++++++--------------------
 src/ledger/rounding.test.ts | 24 ++++++++++++++++++++++++
 2 files changed, 42 insertions(+), 20 deletions(-)

$ claude --resume settlement-refactor`,
    },
    stem: "Upon resuming, the engineer asks Claude to patch the remaining fee-split function without mentioning the pulled changes. Which workflow guarantees accurate continuation while preserving Tuesday's architectural decisions?",
    options: {
      A: "Run `claude --reload-git-diff settlement-refactor` so the CLI automatically replaces stale file blocks inside prior conversation turns.",
      B: "Pass `--resume settlement-refactor` unchanged because Claude Code automatically re-reads every file cited in earlier turns on startup.",
      C: "Delete the saved session immediately and re-explain Tuesday's entire multi-hour investigation manually from memory on every morning pull.",
      D: "Resume `settlement-refactor` and explicitly tell Claude which specific files changed externally so it performs targeted re-analysis of those modules before editing.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s4-03",
    pool: "drill",
    scenarioId: "S4",
    scenarioBrief:
      "After an hour of mapping dependencies in a telemetry ingestion service, an engineer wants to evaluate two competing designs—an in-memory ring buffer vs. an append-only disk queue—without polluting the shared discovery context.",
    stem: "How does `fork_session` behave when exploring both designs, and what critical filesystem limitation must the engineer plan for?",
    options: {
      A: "It branches conversation history from the shared baseline so each path keeps the discovery context independently, but it does not clone or revert files on disk.",
      B: "It snapshots both the conversation transcript and the entire working tree into isolated sandboxes, reverting disk edits automatically when switching forks.",
      C: "It creates a separate Git branch alongside a new transcript and replays earlier bash commands whenever a fork opens.",
      D: "It requires re-running the entire one-hour repository discovery pass in each fork because forked sessions start with an empty message list.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s4-04",
    pool: "drill",
    scenarioId: "S4",
    scenarioBrief:
      "A developer-productivity lead built a Claude Agent SDK refactoring coordinator intended to spawn a `schema_migrator` subagent and a `test_updater` subagent defined in `agents`.",
    artifactExhibit: {
      title: "Coordinator Options Configuration",
      kind: "code",
      language: "typescript",
      filename: "refactor-coordinator.ts",
      content: `const options = {
  allowedTools: ["Read", "Grep", "Glob"],
  agents: {
    schema_migrator: { description: "Updates Drizzle tables", prompt: migratorPrompt, tools: ["Read", "Edit"] },
    test_updater: { description: "Updates integration specs", prompt: testerPrompt, tools: ["Read", "Edit", "Bash"] },
  },
};`,
    },
    stem: "In staging runs, the coordinator never delegates to either subagent and executes edits inefficiently itself—even though both subagent prompts are clear. What is the root cause and secondary misconception in the team's assumption that `allowedTools` blocks unlisted tools?",
    options: {
      A: "The subagent prompts lack explicit permission to accept delegated work; rewrite both subagent prompts to announce themselves on startup.",
      B: "Listing `Bash` inside `test_updater.tools` silently disables subagent spawning for the entire coordinator; move `Bash` into the coordinator instead.",
      C: 'The coordinator omits `"Task"` from `allowedTools` (blocking delegation), and `allowedTools` only auto-approves listed tools rather than restricting unlisted tools—use `disallowedTools` or `AgentDefinition.tools` for hard limits.',
      D: "Remove the `agents` map completely and copy both subagent system prompts sequentially into the coordinator prompt so one agent handles everything.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s4-05",
    pool: "drill",
    scenarioId: "S4",
    scenarioBrief:
      "An internal coding agent assists engineers across a monorepo containing auto-generated protobuf bindings under `packages/proto-gen/**` and historical SQL migrations under `db/applied/**` that must never be modified.",
    stem: "Despite bold warnings in the system prompt, the agent still edits files in `db/applied/` on roughly 6% of refactor tasks. Which Agent SDK hook configuration enforces this invariant deterministically?",
    options: {
      A: "Register a `PreToolUse` hook that inspects target paths for `Write` and `Edit` calls and blocks any write under `packages/proto-gen/**` or `db/applied/**` before execution.",
      B: "Add an emphatic system-prompt checklist requiring Claude to print a path-safety verification sentence before invoking `Edit` or `Write`.",
      C: "Attach a `PostToolUse` hook that checks modified paths after `Edit` completes and returns a warning string asking Claude not to do it again.",
      D: "Grant the agent `Read` only across the whole repository and require developers to apply every proposed code edit manually.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s4-06",
    pool: "drill",
    scenarioId: "S4",
    scenarioBrief:
      "Twelve backend engineers want Claude Code to query a shared internal incident-runbook MCP server and a separate personal sandbox server each engineer runs locally for experiments.",
    artifactExhibit: {
      title: "Proposed Team MCP Config",
      kind: "json",
      language: "json",
      filename: "proposed-mcp.json",
      content: `{
  "mcpServers": {
    "runbooks": {
      "url": "https://runbooks.internal.example/mcp",
      "headers": {
        "Authorization": "Bearer rb_live_99381a7c4d"
      }
    },
    "my-scratch-db": {
      "command": "node",
      "args": ["/Users/alex/dev/scratch-mcp/index.js"]
    }
  }
}`,
    },
    stem: "Which configuration layout follows CCAR-F v1.2 best practices for team sharing, secret hygiene, and MCP server declaration?",
    options: {
      A: "Commit the proposed file unchanged into `~/.claude.json` inside every engineer's home directory via an onboarding script.",
      B: "Keep `runbooks` inside project `CLAUDE.md` as a prose URL and paste the bearer token into `.claude/rules/mcp.md` so all sessions load it.",
      // biome-ignore lint/suspicious/noTemplateCurlyInString: literal MCP env-var expansion syntax shown to learner
      C: 'Commit `runbooks` in project-root `.mcp.json` with `"type": "http"` and `${RUNBOOK_TOKEN}` environment-variable expansion, while keeping `my-scratch-db` in personal `~/.claude.json`.',
      D: "Check `proposed-mcp.json` into Git as `.claude/mcp-shared.json` without a `type` field and store both servers in the shared repo.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s4-07",
    pool: "drill",
    scenarioId: "S4",
    scenarioBrief:
      "An internal developer portal wants Claude Code to inspect open Jira issues, browse 60 service OpenAPI specs, and reference team architecture decision summaries without making repeated exploratory API calls.",
    stem: "Which MCP integration strategy maximizes reliability while avoiding unnecessary engineering maintenance?",
    options: {
      A: "Build a bespoke custom MCP server from scratch for Jira and paste all 60 OpenAPI JSON files into the root `CLAUDE.md` file.",
      B: "Adopt an established community MCP server for standard Jira workflows and expose OpenAPI specs and decision summaries as MCP resources.",
      C: "Expose only a single `run_http_get(url)` MCP tool so Claude crafts raw Jira REST requests and discovers OpenAPI endpoints dynamically.",
      D: "Train a custom routing adapter to intercept Jira prompts and dump every ticket across all projects into the initial system message.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s4-08",
    pool: "drill",
    scenarioId: "S4",
    scenarioBrief:
      "Platform engineers registered a specialized MCP tool named `service_owners` that returns owning Slack channels, pager rotations, and runbook links for any file path. Yet telemetry shows Claude calls built-in `Grep` on `CODEOWNERS` instead on 87% of queries.",
    artifactExhibit: {
      title: "Current MCP Tool Registration",
      kind: "json",
      language: "json",
      filename: "service-owners-tool.json",
      content: `{
  "name": "service_owners",
  "description": "Gets owner info.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "q": { "type": "string" }
    }
  }
}`,
    },
    stem: "What is the most effective first fix to increase accurate selection of `service_owners` over built-in `Grep`?",
    options: {
      A: "Disable the built-in `Grep` tool across the entire repository so Claude has no choice except calling `service_owners`.",
      B: "Build a separate pre-router classifier service that scans developer questions for words like 'team' or 'owner' and forces `service_owners`.",
      C: "Wrap every MCP server call behind a catch-all tool named `query_platform_data` to hide the distinction between ownership and search.",
      D: "Expand the tool description and parameter schema to explain accepted path formats, example inputs, returned ownership/pager/runbook fields, and when to prefer it over `Grep`.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s4-09",
    pool: "drill",
    scenarioId: "S4",
    scenarioBrief:
      "During a library upgrade task, an agent must locate every test file named `*.spec.ts`, find every caller referencing `parseLegacyDate`, and update a helper function whose 3-line signature repeats identically in two branches of `src/utils/dates.ts`.",
    artifactExhibit: {
      title: "Observed Tool Failure Log",
      kind: "log",
      language: "text",
      filename: "upgrade-agent.log",
      content: `[10:12:04] Grep("*.spec.ts") -> 0 matches
[10:12:09] Read("src/a.ts") ... Read("src/z.ts") (26 full files read)
[10:12:31] Edit("src/utils/dates.ts", old_str="return d.toISOString()") -> ERROR: match found 2 times
[10:12:34] Edit("src/utils/dates.ts", old_str="return d.toISOString()") -> ERROR: match found 2 times`,
    },
    stem: "Which built-in tool sequence fixes all three inefficiencies cleanly?",
    options: {
      A: "Keep running `Grep` with escaped regexes for filenames and retry `Edit` up to five times with random whitespace changes until one matches.",
      B: "Use `Glob` for `**/*.spec.ts` path matching, `Grep` to find callers of `parseLegacyDate`, supply a wider unique anchor for `Edit`, and fall back to `Read` + `Write` when anchor collisions persist.",
      C: "Use `Bash` with `cat` to print all 26 source files into context in a single command before editing via `sed`.",
      D: "Avoid `Glob`, `Grep`, and `Edit` entirely and always invoke `Write` with full file contents generated from memory.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s4-10",
    pool: "drill",
    scenarioId: "S4",
    scenarioBrief:
      "A polyglot repository's root `CLAUDE.md` grew to 1,400 lines covering Go services, React components, SQL migrations, and GraphQL conventions. Engineers consider splitting sections into sibling markdown files referenced with `@docs/go.md` and `@docs/sql.md` strictly to save startup context tokens.",
    stem: "What should the team understand about `@import` expansion and how to achieve real conditional token savings?",
    options: {
      A: "`@import` lazily loads referenced files only when Claude edits matching code, cutting startup context automatically by up to 80%.",
      B: "Placing `@import` directives inside `~/.claude/CLAUDE.md` shares modular rules across the team while hiding them from Git diffs.",
      C: "`@import` improves modularity and maintenance but still expands eagerly into startup context; use `.claude/rules/*.md` with `paths:` YAML globs for conditional loading and run `/memory` to audit what actually loaded.",
      D: "Combining all 1,400 lines into a single file minimizes token usage because Claude deduplicates repeated markdown headings during session startup.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s4-11",
    pool: "drill",
    scenarioId: "S4",
    scenarioBrief:
      "A fintech platform team wants three distinct behaviors enforced across Claude Code sessions: (1) prefer named exports and concise JSDoc comments, (2) strictly block reading `.env.production` or running `git push --force`, and (3) guarantee `prettier --check` runs after every TypeScript file edit.",
    artifactExhibit: {
      title: "Current Root CLAUDE.md Draft",
      kind: "markdown",
      language: "markdown",
      filename: "CLAUDE.md",
      content: `# Engineering Standards
- Prefer named exports and concise JSDoc comments.
- NEVER read .env.production or run git push --force!
- ALWAYS run prettier --check after editing any .ts file.`,
    },
    stem: "Under CCAR-F v1.2, how should these three requirements be mapped across Claude Code's configuration mechanisms?",
    options: {
      A: "Keep naming/JSDoc preferences in `CLAUDE.md`, enforce the `.env.production` and `git push --force` prohibitions in settings permission `deny` rules, and run `prettier --check` via a hook.",
      B: "Move all three requirements into `CLAUDE.md` under an `## ABSOLUTE RULES` heading written in uppercase so Claude treats them as deterministic constraints.",
      C: "Put naming preferences in a `PreToolUse` hook, `.env.production` bans in `CLAUDE.md`, and `prettier --check` inside `.claude/rules/style.md`.",
      D: "Create a custom slash command `/rules` that developers remember to invoke manually at the start of each session.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s4-12",
    pool: "drill",
    scenarioId: "S4",
    scenarioBrief:
      "A data-engineering team wants a reusable `/audit-lineage` workflow shared in Git that traverses 200 dbt models, writes a dependency summary, restricts execution to read-only tools, and keeps verbose intermediate discovery out of the engineer's main chat window.",
    stem: "Where should the team define this workflow and which frontmatter controls satisfy those requirements?",
    options: {
      A: "Add `/audit-lineage` inside `~/.claude/commands/audit-lineage.md` so personal edits stay isolated from repository pull requests.",
      B: "Commit `.claude/skills/audit-lineage/SKILL.md` in Git with `context: fork`, `allowed-tools` limited to read-only tools, and an `argument-hint` for target model selection.",
      C: "Register the command inside `.claude/config.json` under `sharedWorkflows` with `inlineContext: false`.",
      D: "Paste the entire 200-model audit checklist directly into root `CLAUDE.md` so Claude loads it unconditionally on every typo fix.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s4-13",
    pool: "drill",
    scenarioId: "S4",
    scenarioBrief:
      "Two tasks sit in an engineer's afternoon queue: Task X migrates 19 shared frontend and backend packages from a REST client to a typed RPC layer with three viable error-handling strategies; Task Y fixes an off-by-one bug in a single pagination helper accompanied by a failing unit test stack trace.",
    stem: "How should the engineer choose between Plan Mode (paired with the `Explore` subagent) and Direct Execution?",
    options: {
      A: "Use Direct Execution for both tasks so Claude edits files immediately without wasting turns formulating a written plan.",
      B: "Use Plan Mode with three parallel subagents for both tasks so even one-line bug fixes undergo full architectural review.",
      C: "Use Direct Execution for Task X because it spans multiple packages, and use Plan Mode for Task Y because it has a failing test.",
      D: "Use Plan Mode with an `Explore` subagent to isolate verbose discovery and weigh trade-offs for Task X, and use Direct Execution for Task Y's well-scoped single-file fix.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s4-14",
    pool: "drill",
    scenarioId: "S4",
    scenarioBrief:
      "Forty turns into auditing a multi-package billing engine, Claude stops referencing the actual `InvoiceAdjuster` class discovered on turn 7 and begins inventing 'typical patterns' that contradict the repository. Separately, a subagent process crashed mid-audit after mapping 9 of 14 modules.",
    stem: "Which context-management strategy prevents both degradation and lost progress?",
    options: {
      A: "Continue appending turns to the same single session and remind Claude to 'read carefully and never assume typical patterns.'",
      B: "Discard all prior discoveries whenever a session exceeds 20 turns and restart the full audit from scratch with no saved notes.",
      C: "Isolate verbose exploration in subagents, persist confirmed findings in scratchpad files and phase summaries, compact with `/compact` when needed, and export per-agent state to crash-recovery manifests.",
      D: "Disable subagents and paste the raw contents of all 14 modules into the first prompt of a fresh session without headings or summaries.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s4-15",
    pool: "drill",
    scenarioId: "S4",
    scenarioBrief:
      "An internal developer CLI agent connects to six MCP servers exposing 42 tool definitions and retains full raw `git diff` and log outputs across 12 debugging turns. Recent traces show accuracy dropping sharply on the engineer's latest edit request.",
    artifactExhibit: {
      title: "Current Context Occupancy Breakdown",
      kind: "architecture_table",
      filename: "context-profile.md",
      content: `| Context Segment                    | Share of Window | Notes                                       |
| ---------------------------------- | --------------- | ------------------------------------------- |
| 42 MCP tool definitions            | 28%             | Only 5 tools used in typical debug sessions |
| Historical raw git diffs (12 turns)| 44%             | Superseded diffs remain verbatim in history |
| Raw CI test logs (untrimmed)       | 21%             | 90% ANSI noise and passing test lines       |
| Active prompt & current failing fn | 7%              | Buried between old diffs and verbose logs   |`,
    },
    stem: "Which CCAR-F v1.2 context-optimization design directly addresses all three contributors to degradation?",
    options: {
      A: "Apply sliding windows over conversation history and retrieved results, trim verbose tool payloads to essential failure lines, and scope MCP servers/definitions down to only the tools needed for the active task.",
      B: "Keep all 42 tool definitions and all 12 full diffs unchanged, relying on progressive free-text summarization to preserve exact line numbers and stack traces.",
      C: "Move the current failing function to the middle of the raw log payload so Claude processes surrounding historical diffs before editing.",
      D: "Add a prompt rule telling Claude to ignore unused tool schemas and outdated diffs while continuing to send every byte verbatim on each turn.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
