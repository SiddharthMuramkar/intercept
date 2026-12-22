import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  // =========================================================================
  // typeA-half1 (10 items: 3 D1, 2 D2, 2 D3, 2 D4, 1 D5)
  // =========================================================================
  {
    itemId: "item-mock-s5-h1-01",
    pool: "mock",
    scenarioId: "S5",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "ClearPathCI runs an automated pull-request reviewer in GitHub Actions. A pull request changes 19 files across payment retry queues, webhook verifiers, and ledger helpers, and the single-pass review returns patchy, self-contradictory feedback.",
    artifactExhibit: {
      title: "Single-Pass CI Review Output Excerpt",
      kind: "log",
      filename: "logs/clearpath-pr-482.log",
      content: `PR #482: 19 changed files (+1,180 / -420 lines)
- src/retries/backoff.ts:   "L42: Missing idempotency guard on retry" (flagged HIGH)
- src/retries/replay.ts:    "Looks clean!" (identical unguarded retry loop missed)
- src/webhooks/verify.ts:   0 comments (skipped silently)
- src/ledger/reconcile.ts:  "Approved helper call" (calls removed field from backoff.ts)`,
    },
    stem: "How should ClearPathCI restructure this review pipeline to eliminate attention dilution and contradictory per-file comments?",
    options: {
      A: "Upgrade to a larger context window and concatenate all 19 diffs into one prompt so every file receives equal attention simultaneously.",
      B: "Run three identical full-PR passes and post only findings reported identically in at least two of the three runs.",
      C: "Split the review into focused per-file local passes for intra-file defects, followed by a separate cross-file integration pass tracing contracts and data flow across changed modules.",
      D: "Reject pull requests exceeding 4 files automatically at CI startup and shift the decomposition burden entirely onto developers.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s5-h1-02",
    pool: "mock",
    scenarioId: "S5",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "ShieldDeploy runs an automated CI triage agent that suggests fixes for failing staging jobs. Despite emphatic system-prompt warnings, logs show the agent modified `terraform/prod/network.tf` and attempted `git push` in 4% of runs.",
    artifactExhibit: {
      title: "CI Agent Incident Audit (Last 200 Runs)",
      kind: "architecture_table",
      filename: "reports/shielddeploy-audit.md",
      content: `| Policy Rule | Prompt Warning Present? | Violations in 200 Runs |
|---|---|---|
| Never edit terraform/prod/** | Yes (bold uppercase) | 5 write attempts |
| Never run git push | Yes (repeated twice) | 3 Bash invocations |`,
    },
    stem: "What mechanism guarantees 100% deterministic blocking of disallowed writes and commands before side effects occur in ShieldDeploy's CI runner?",
    options: {
      A: "Register a `PreToolUse` hook (paired with settings deny rules) that inspects target paths and Bash commands and denies writes under `terraform/prod/**` or `git push` before execution.",
      B: "Add a `PostToolUse` hook that checks `git diff` after tool execution finishes and prints a warning asking Claude to undo unauthorized changes.",
      C: "Insert five few-shot examples demonstrating Claude politely refusing requests to push commits or edit production Terraform files.",
      D: "Prepend a stern compliance paragraph to the system prompt warning that violating production boundaries triggers build failure.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s5-h1-03",
    pool: "mock",
    scenarioId: "S5",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "BuildPulse orchestrates a two-stage CI verification workflow via a coordinator agent: Stage 1 spawns a contract-diff subagent that finds breaking REST payload changes; Stage 2 spawns a release-notes verifier subagent to ensure callers and changelogs cover those breaks.",
    artifactExhibit: {
      title: "Coordinator Stage 2 Delegation Prompt",
      kind: "code",
      language: "typescript",
      filename: "ci/buildpulse-coordinator.ts",
      content: `// Stage 1 returned:
//   [{ route: "POST /v2/orders", break: "renamed qty -> quantity" },
//    { route: "GET /v2/rates",   break: "removed legacy currencyCode" }]
// Stage 2 delegation call:
await spawnTask("changelogVerifier", {
  prompt: "Verify that RELEASE_NOTES.md documents all breaking API changes identified earlier.",
});
// Stage 2 output: "No breaking API changes provided; RELEASE_NOTES.md looks complete."`,
    },
    stem: "Why did `changelogVerifier` report zero undocumented breaks even though Stage 1 returned two breaking changes to the coordinator?",
    options: {
      A: "The Stage 2 subagent must have a higher turn cap so it can wait for the coordinator's internal memory buffer to finish flushing.",
      B: "Both subagents should be collapsed into a single unfiltered prompt with write access so Stage 1 edits release notes directly.",
      C: "Stage 1's contract-diff subagent failed to save its findings into root `CLAUDE.md` before exiting.",
      D: "Subagents execute in isolated contexts without inheriting coordinator conversation history, so the coordinator must pass Stage 1's structured breaking-change list explicitly inside Stage 2's prompt.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s5-h1-04",
    pool: "mock",
    scenarioId: "S5",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "MergeGuard runs a read-only CI security-review subagent. For convenience, the platform team attached the same 17-tool workspace bundle used by ops automation—including ticket closure, database mutation, and deployment trigger tools.",
    artifactExhibit: {
      title: "Security Review Agent Tool Provisioning",
      kind: "json",
      filename: "agents/mergeguard-security.json",
      content: `{
  "name": "securityReviewer",
  "allowedTools": ["Read", "Grep", "Glob", "get_pr_diff"],
  "inheritedServerTools": [
    "close_jira_issue", "run_db_migration", "trigger_deploy",
    "delete_artifact", "rotate_webhook", "... (13 more)"
  ]
}
// Weekly CI trace: 6 erroneous calls to close_jira_issue and run_db_migration`,
    },
    stem: "Why did listing four read-only tools in `allowedTools` fail to stop erroneous calls to ops tools, and how should MergeGuard fix provisioning?",
    options: {
      A: "Replace `allowedTools` with a bold prompt note listing the 13 forbidden ops tools by name so the security reviewer skips them.",
      B: "Scope the security reviewer explicitly to its 4–5 read-only role tools and block the remaining tools via `disallowedTools` / `AgentDefinition.tools` / settings deny rules, because `allowedTools` only auto-approves listed tools rather than removing unlisted ones.",
      C: "Keep all 17 tools attached and add a wrapper meta-tool that forwards every call dynamically after asking Claude whether it looks read-only.",
      D: "Move the 13 ops tools into `~/.claude.json` inside the CI runner image so every job still loads them implicitly.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s5-h1-05",
    pool: "mock",
    scenarioId: "S5",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "AuditTrailCI integrates a custom MCP tool `lookup_security_waivers(prId)` that queries an internal governance database during CI triage. Recent logs reveal frequent false-positive retries on clean PRs and silent clean passes during database outages.",
    artifactExhibit: {
      title: "Current MCP Server Error Handling",
      kind: "code",
      language: "typescript",
      filename: "mcp/waivers-tool.ts",
      content: `try {
  const rows = await waiversDb.findByPr(prId);
  if (rows.length === 0) {
    return { isError: true, content: [{ type: "text", text: "No waivers found" }] };
  }
  return { isError: false, content: [{ type: "text", text: JSON.stringify(rows) }] };
} catch (err) {
  // HTTP 503 / DB timeout
  return { isError: false, content: [{ type: "text", text: "[]" }] };
}`,
    },
    stem: "How should `lookup_security_waivers` report zero matching rows versus a database timeout so the CI agent reacts accurately?",
    options: {
      A: "Return `isError: true` for both zero rows and HTTP 503 timeouts so the agent treats every empty lookup as a fatal build failure.",
      B: 'Return `isError: false` with plain text `"error"` on timeouts and `isError: false` with `"[]"` on zero rows to simplify caller parsing.',
      C: "Return `isError: false` with an empty structured result when a successful query matches zero waivers, and return `isError: true` with structured retryability metadata (`errorCategory`, `isRetryable`) on timeouts or access failures.",
      D: "Catch timeouts locally, loop forever until the governance database responds, and omit the `isError` field entirely.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s5-h1-06",
    pool: "mock",
    scenarioId: "S5",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "PipeStream runs Claude Code in GitHub Actions to emit machine-readable security findings consumed by a downstream `jq` step. After two attempts, the job either hangs waiting for terminal input or breaks `jq` on prose headers.",
    artifactExhibit: {
      title: "Failing CI Workflow Step",
      kind: "yaml",
      filename: ".github/workflows/sec-scan.yml",
      content: `- name: Run security scan
  env:
    CLAUDE_HEADLESS: "true"
  run: |
    claude --batch "Audit changed files for auth bypass risks" > findings.json
    jq -e '.findings[]' findings.json`,
    },
    stem: "Which CLI invocation runs Claude Code non-interactively and guarantees schema-compliant JSON output for the downstream CI parser?",
    options: {
      A: "Keep `CLAUDE_HEADLESS=true` and pipe `yes |` into `claude` so interactive prompts resolve automatically before `jq` runs.",
      B: "Replace `--batch` with `< /dev/null` only and add a prose line asking Claude to output raw JSON with no Markdown fences.",
      C: "Drop `jq` and regex-match bulleted headings out of plain interactive terminal output stored in `findings.txt`.",
      D: 'Remove the nonexistent `CLAUDE_HEADLESS` / `--batch` settings and run `claude -p "..." --output-format json --json-schema ./schemas/findings.json`, validating that `.is_error` is false and structured output is present.',
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s5-h1-07",
    pool: "mock",
    scenarioId: "S5",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "ApexCI executes an unattended nightly dependency-health job using `claude -p`. One Thursday run looped for 52 minutes repeating `Grep` and `Read` calls on a generated vendor bundle, burning unexpected spend before the CI runner killed it.",
    artifactExhibit: {
      title: "Nightly Job Invocation",
      kind: "yaml",
      filename: ".github/workflows/nightly-audit.yml",
      content: `run: |
  claude -p "Trace outdated transitive crypto packages and summarize upgrade risks" \\
    --output-format json \\
    --allowedTools "Read,Grep,Glob"`,
    },
    stem: "Which pair of documented Claude Code CLI flags bounds both autonomous looping steps and spend on unattended headless CI runs?",
    options: {
      A: "Add `--max-turns` (to cap agentic iteration count) and `--max-budget-usd` (to cap estimated spend in print mode), leaving small headroom since budget caps stop client-side.",
      B: "Set `--timeout-loops` and `--cost-ceiling-cents` inside project `.claude/config.json` to abort runaway headless sessions.",
      C: "Pass `--interactive=false` and append a sentence inside the prompt asking Claude to stop once it feels it has used enough turns.",
      D: "Remove `Glob` from `--allowedTools` and rely solely on the CI runner's 6-hour default job timeout as the runaway safeguard.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s5-h1-08",
    pool: "mock",
    scenarioId: "S5",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "VeloCI wants to lower API costs across three automated engineering pipelines by adopting the Message Batches API (50% discount, up to 24-hour completion window, no guaranteed latency SLA, no single-request multi-turn tool calling).",
    artifactExhibit: {
      title: "Candidate Pipelines for Cost Optimization",
      kind: "architecture_table",
      filename: "docs/veloci-pipelines.md",
      content: `| Pipeline | Latency / Execution Profile |
|---|---|
| 1. PR merge lint gate | Must finish in < 3 min before merge button unlocks |
| 2. Interactive test-fix loop | Executes tools mid-run (edit -> test -> re-edit) |
| 3. Weekly dependency digest | Runs Sunday 01:00 UTC; read Monday 09:00 UTC |`,
    },
    stem: "Which allocation correctly matches API execution mode to each pipeline's latency and tool-calling constraints?",
    options: {
      A: "Switch all three pipelines to Message Batches API and poll status endpoints every 15 seconds until the merge gate clears.",
      B: "Move only pipeline 3 (weekly dependency digest) to Message Batches API, and keep pipelines 1 and 2 on the synchronous Messages API.",
      C: "Keep all three pipelines on the synchronous Messages API because Message Batches returns results out of order and cannot be mapped back to repositories.",
      D: "Move pipelines 1 and 3 to Message Batches API with a 2-minute fallback timer that re-submits every unreturned PR check synchronously.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s5-h1-09",
    pool: "mock",
    scenarioId: "S5",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "NimbusCode's CI bot writes SQL schema migration patches and then runs a second turn in the exact same conversation asking itself to review the migration. Audits show 62% of subtle rollback bugs slip right past self-review.",
    stem: "Even when instructed to 'be extra skeptical and catch every flaw', why does same-session review miss subtle bugs—and what architecture fixes it?",
    options: {
      A: "Keep the same conversation session but double the prompt's skepticism wording and request a 1-to-10 confidence rating on the generated SQL.",
      B: "Ask the generator turn to wrap its SQL inside XML tags before immediately grading itself in the following assistant message.",
      C: "Eliminate automated review entirely and route every migration diff through consensus voting across three copies of the same anchored prompt.",
      D: "Launch an independent, fresh Claude review instance without the generator's prior reasoning context so the reviewer evaluates the diff unanchored by the choices that created the bug.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s5-h1-10",
    pool: "mock",
    scenarioId: "S5",
    mockBlock: "typeA-half1",
    scenarioBrief:
      "GateKeep publishes a nightly repository quality summary synthesizing four subagent checks: static types, dependency advisories, license compliance, and coverage delta. Tonight, the license-compliance MCP server times out while the other three checks finish cleanly.",
    artifactExhibit: {
      title: "Nightly Quality Check Status",
      kind: "json",
      filename: "logs/gatekeep-nightly.json",
      content: `{
  "staticTypes": { "status": "ok", "errors": 0 },
  "dependencyAdvisories": { "status": "ok", "high": 1 },
  "licenseCompliance": { "status": "error", "errorCategory": "transient", "detail": "MCP timeout after 30s" },
  "coverageDelta": { "status": "ok", "deltaPct": -0.4 }
}`,
    },
    stem: "How should GateKeep's synthesis step handle the single timed-out check when publishing tonight's quality report?",
    options: {
      A: "Publish the three verified sections while explicitly annotating a coverage gap for license compliance (cause, attempted check, pending retry status) so stakeholders know what is complete versus unverified.",
      B: "Convert the license-compliance timeout into an empty findings list and render a green '0 license violations' badge to keep the dashboard format uniform.",
      C: "Abort the entire nightly synthesis pipeline and discard the verified static-type, advisory, and coverage results until license scanning recovers.",
      D: "Replace the detailed timeout context with a generic 'check unavailable' footer while omitting which of the four checks actually succeeded.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },

  // =========================================================================
  // typeA-half2 (10 items: 2 D1, 2 D2, 2 D3, 2 D4, 2 D5)
  // =========================================================================
  {
    itemId: "item-mock-s5-h2-01",
    pool: "mock",
    scenarioId: "S5",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "LintBridge's CI agent runs Jest, pytest, and Go test runners whose raw outputs differ wildly in format, causing brittle downstream reasoning. A developer also tried adding a secret-exfiltration blocker inside a `PostToolUse` hook.",
    artifactExhibit: {
      title: "Proposed Hook Lifecycle Assignment",
      kind: "json",
      filename: "hooks/lintbridge.json",
      content: `{
  "PostToolUse": [
    { "matcher": "Bash", "purpose": "Block curl uploads containing CI tokens" },
    { "matcher": "Bash", "purpose": "Normalize Jest/pytest/Go outputs to {passed,failed,cases}" }
  ]
}`,
    },
    stem: "Which hook assignment fixes both the heterogeneous test-runner outputs and the ineffective secret-exfiltration guard?",
    options: {
      A: "Move both tasks into `PostToolUse` with exit code 2 so failed uploads roll back remote HTTP requests automatically after `Bash` exits.",
      B: "Keep output normalization in `PostToolUse` (transforming raw runner text into uniform structured results before reasoning) and move the secret-exfiltration blocker to `PreToolUse` so disallowed commands are intercepted before execution.",
      C: "Move output normalization into `PreToolUse` and rely on `CLAUDE.md` guidance alone to prevent CI token exfiltration via `curl`.",
      D: "Remove all hooks and ask Claude inside the user prompt to reformat all three runner logs and avoid uploading tokens.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s5-h2-02",
    pool: "mock",
    scenarioId: "S5",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "SpecRunner drives a custom Claude Agent SDK triage loop inside CI. On 29% of failed builds, Claude writes `'Checking the failing fixture trace first.'` in the same assistant turn as a `read_build_log` `tool_use` block, and the runner exits immediately without fetching the log.",
    artifactExhibit: {
      title: "Current CI Triage Loop Termination Check",
      kind: "code",
      language: "typescript",
      filename: "ci/specrunner-loop.ts",
      content: `const res = await client.messages.create({ model, tools, messages });
history.push({ role: "assistant", content: res.content });
const prose = res.content.find((b) => b.type === "text");
if (prose) {
  return prose.text; // Exits loop on turn 1 when prose accompanies tool_use!
}`,
    },
    stem: "What change fixes SpecRunner's premature turn-1 exits while handling tool execution and completion cleanly?",
    options: {
      A: "Add an emphatic instruction telling Claude never to emit conversational text on turns that invoke `read_build_log`.",
      B: "Check whether the returned text block contains the uppercase marker `FINAL_VERDICT` and loop indefinitely until that marker appears.",
      C: "Loop unconditionally for exactly 6 iterations on every failed build and post whichever text block appears on iteration 6.",
      D: "Branch deterministically on `res.stop_reason`: execute tool calls whenever `stop_reason === 'tool_use'`, exit normally on `'end_turn'`, handle `'max_tokens'` safely, and keep a generous safety turn cap only for runaway protection.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s5-h2-03",
    pool: "mock",
    scenarioId: "S5",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "RepoWatch's CI triage bot misroutes 41% of tool calls between `check_pr` and `inspect_diff`. Both tools carry vague one-line descriptions, and the system prompt instructs Claude to 'check every changed file before commenting'.",
    artifactExhibit: {
      title: "Tool Definitions & System Prompt Excerpt",
      kind: "json",
      filename: "tools/repowatch.json",
      content: `{
  "systemPromptSnippet": "Always check every changed file thoroughly before reporting findings.",
  "tools": [
    { "name": "check_pr",     "description": "Checks pull request details." },
    { "name": "inspect_diff", "description": "Inspects PR diff information." }
  ]
}`,
    },
    stem: "What is the most effective first fix to reduce the 41% tool-misrouting rate without introducing unnecessary infrastructure?",
    options: {
      A: "Build a separate keyword-matching pre-router service that parses every PR title and disables whichever tool lacks matching keywords.",
      B: "Combine `check_pr`, `inspect_diff`, and ticket lookups into a single catch-all `run_pr_action` tool with 14 optional parameters.",
      C: "Rename/split overlapping generic tools into crisp, distinct contracts with explicit boundaries and examples, and audit the system prompt so keywords like 'check' stop overriding tool selection.",
      D: "Leave both descriptions unchanged and increase model sampling steps expecting misrouting to cancel out over multiple calls.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s5-h2-04",
    pool: "mock",
    scenarioId: "S5",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "PatchBot runs automated dependency-config migrations in CI. Inside `packages/core/config.ts`, an identical 4-line timeout block appears three times; PatchBot fails `Edit` 6 times in a row due to non-unique match errors, burning its `--max-turns` budget.",
    stem: "How should PatchBot handle repeated boilerplate blocks when updating files via built-in editing tools?",
    options: {
      A: "Supply a wider unique anchor around the target block for `Edit`, and fall back cleanly to `Read` followed by `Write` when anchor collisions persist instead of looping on failed `Edit` calls.",
      B: "Retry the identical 4-line `Edit` payload with an extra trailing space hoping fuzzy matching picks the second occurrence.",
      C: "Run `Grep` repeatedly on the filename pattern `*.ts` to refresh the editor cache before calling `Edit` again.",
      D: "Shell out to `sed -i` via `Bash` with an unanchored global regex across the whole repository to replace every timeout block.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s5-h2-05",
    pool: "mock",
    scenarioId: "S5",
    mockBlock: "typeA-half2",
    scenarioBrief:
      'FoundryGit added a PR security job passing `--system-prompt "Focus only on SQL injection"`, which unexpectedly stripped Claude Code\'s built-in editing and safety system instructions. The team also placed 180 lines of PR-review rubric rules inside root `CLAUDE.md`, cluttering ordinary feature-coding sessions.',
    artifactExhibit: {
      title: "Current CI Review Command",
      kind: "terminal",
      filename: "ci/foundrygit-review.sh",
      content: `claude -p "Review PR #912 diff" \\
  --system-prompt "Focus only on SQL injection" \\
  --output-format json`,
    },
    stem: "Which combination preserves Claude Code's default system instructions while scoping repository-specific code-review rules strictly to reviews?",
    options: {
      A: "Keep `--system-prompt` to override defaults cleanly, and duplicate the 180-line review rubric into every subdirectory `CLAUDE.md`.",
      B: "Switch to `--append-system-prompt` so built-in defaults stay intact, and move repository code-review instructions out of `CLAUDE.md` into `REVIEW.md`.",
      C: "Pass `--review-override` alongside `--bare` and store PR-review instructions inside personal `~/.claude/review-notes.txt`.",
      D: "Delete `CLAUDE.md` entirely and inline both coding conventions and PR-review criteria inside `--system-prompt` on every developer laptop.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s5-h2-06",
    pool: "mock",
    scenarioId: "S5",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "DraftFlow triggers automated PR review and unit-test generation on every pushed commit. On multi-commit PRs, developers mute the bot because commit 3 re-posts the exact same review comments dismissed on commit 1 and generates duplicate tests for already-covered branches.",
    artifactExhibit: {
      title: "Repeated Comment Noise Across Push Events",
      kind: "architecture_table",
      filename: "reports/draftflow-pr-noise.md",
      content: `| Push | New Lines Changed | Findings Posted | Duplicate of Prior Push? |
|---|---|---|---|
| Push 1 | 84 | 6 findings, 4 tests | 0 |
| Push 2 | 12 | 7 findings, 5 tests | 6 findings, 4 tests |
| Push 3 | 9  | 7 findings, 5 tests | 7 findings, 4 tests |`,
    },
    stem: "What CI workflow change eliminates duplicate findings and redundant generated tests across incremental PR pushes?",
    options: {
      A: "Run every review inside the original generator's warm session history so Claude remembers its own earlier code decisions.",
      B: "Suppress all CI review comments after Push 1 so subsequent commits never receive security or regression analysis.",
      C: "Execute each push review in an independent session while explicitly injecting prior PR findings (including dismissed items) and existing test files into context so only net-new issues and uncovered branches are emitted.",
      D: "Lower the turn limit to 1 on Push 2+ hoping the model runs out of budget before repeating earlier findings.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s5-h2-07",
    pool: "mock",
    scenarioId: "S5",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "CodeSentry's PR reviewer emits 73% false positives—mostly speculative style nits and minor naming remarks—causing engineers to ignore genuine auth and race-condition findings. Its prompt currently says 'be conservative and only report high-confidence bugs'.",
    artifactExhibit: {
      title: "PR Finding Precision by Category (Last 30 Days)",
      kind: "architecture_table",
      filename: "reports/codesentry-precision.md",
      content: `| Category | Findings Posted | Dismissed as Noise |
|---|---|---|
| SQL / Auth Bugs | 18 | 11% |
| Concurrency / Races | 14 | 14% |
| Style & Naming Nits | 162 | 94% |
| Comment Phrasing | 48 | 88% |`,
    },
    stem: "What immediate prompt and category change restores developer trust most effectively while fixing precision?",
    options: {
      A: "Change the prompt wording to 'Be extremely conservative and report only 99%-confidence findings across every category.'",
      B: "Require Claude to assign each finding a 1–10 certainty score and hide everything scored below 8 while leaving all four categories enabled.",
      C: "Train a custom false-positive classifier over dismissed comments before changing any review criteria or disabling noisy categories.",
      D: "Replace vague conservatism with explicit categorical report-vs-skip criteria (report auth/concurrency bugs, skip style/local patterns), show concrete examples of acceptable code, and temporarily disable high-false-positive categories while tuning them.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s5-h2-08",
    pool: "mock",
    scenarioId: "S5",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "ReviewLens notices engineers dismiss 54% of automated PR comments overall, yet the dashboard logs only `{ file, message, dismissed: true }`. Because aggregate dismissal counts lack construct metadata, the team cannot diagnose which code patterns drive false positives.",
    stem: "Which structured output field enables systematic analysis of false-positive dismissal clusters so prompt tuning targets the right defects?",
    options: {
      A: "Add a `detected_pattern` field (plus category/severity) to every structured finding so dismissed reviews cluster cleanly by triggering code construct.",
      B: "Record the reviewer's raw self-reported 1–10 mood/confidence number on every dismissed comment and average it weekly.",
      C: "Delete dismissed comments from audit storage nightly so overall repository noise percentages look smaller on dashboards.",
      D: "Store only the repository author's sentiment score from PR replies to decide which categories to disable.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s5-h2-09",
    pool: "mock",
    scenarioId: "S5",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "StackCI's automated build-fixer attaches 28 verbose MCP tool schemas to every turn and appends raw 800-line compiler and integration logs straight into conversation history. By turn 9, tool schemas alone consume 34% of the context window and key error lines buried mid-log get missed.",
    artifactExhibit: {
      title: "Context Window Allocation at Turn 9",
      kind: "architecture_table",
      filename: "metrics/stackci-context.md",
      content: `| Segment | Share of Input Context | Notes |
|---|---|---|
| 28 MCP tool definitions | 34% | Only 4 tools ever invoked in CI |
| Raw CI build logs (turns 1–8) | 51% | Full stdout accumulated verbatim |
| Active diff + case summary | 15% | Key root-cause trace buried mid-context |`,
    },
    stem: "Which combination of context-management controls fixes both the upfront schema bloat and the buried mid-log misses?",
    options: {
      A: "Keep all 28 tool definitions loaded and progressively summarize even exact compiler exit codes and line numbers into one vague paragraph.",
      B: "Double the raw log buffer to retain entire 4,000-line build artifacts verbatim so Claude never loses earlier warnings.",
      C: "Prune unused tool definitions down to the essential CI subset, trim raw tool outputs to relevant failure slices, apply sliding windows over older conversation history/retrieved results, and place key failure summaries at the start with explicit headers.",
      D: "Place the final root-cause summary randomly in the middle of raw compiler dumps so earlier and later turns bracket it equally.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-mock-s5-h2-10",
    pool: "mock",
    scenarioId: "S5",
    mockBlock: "typeA-half2",
    scenarioBrief:
      "ShipCheck's CI coverage subagent fails during `git diff origin/main...HEAD` because the runner executed a shallow clone (`depth: 1`). Currently the subagent catches the error and returns only the string `'analysis unavailable'` to the coordinator.",
    artifactExhibit: {
      title: "Opaque Subagent Error Payload",
      kind: "json",
      filename: "logs/shipcheck-subagent-err.json",
      content: `{
  "subagent": "coverageDiff",
  "status": "error",
  "message": "analysis unavailable"
}`,
    },
    stem: "What should the subagent return instead so the coordinator can select the right recovery action (for instance, unshallowing vs marking a gap)?",
    options: {
      A: 'Return `{ status: "ok", uncoveredLines: [] }` so the CI pipeline finishes green without stalling on Git clone settings.',
      B: "Propagate structured error context containing `failure_type`, `attempted_query`, `partial_results`, and actionable recovery alternatives (such as fetching full history or flagging missing base commit) after local transient retries fail.",
      C: "Terminate the entire multi-agent CI pipeline with exit code 1 before any peer security or lint subagents report findings.",
      D: "Emit the raw 300-line Git stack trace as unformatted prose with no status code or failure categorization.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
