import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-drill-s5-01",
    pool: "drill",
    scenarioId: "S5",
    scenarioBrief:
      "A release-engineering team runs an automated CI job on every Git tag that always performs three predictable stages in order: extract merged commit diffs, classify breaking API changes, and render structured changelog markdown.",
    stem: "Why is fixed sequential prompt chaining a better architecture for this CI job than an open-ended autonomous agent loop?",
    options: {
      A: "The stages and ordering are deterministic and known upfront, so sequential prompt chaining provides predictable validation, clear stage boundaries, and lower variability than unconstrained tool loops.",
      B: "An open-ended autonomous loop cannot parse markdown output, whereas sequential chaining automatically executes Git commands without tools.",
      C: "Sequential prompt chaining runs all three dependent stages simultaneously in one turn even before commit diffs are extracted.",
      D: "Open-ended loops forbid passing structured JSON between steps, making changelog rendering impossible.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s5-02",
    pool: "drill",
    scenarioId: "S5",
    scenarioBrief:
      "A pull request touching 22 files inside a payment-settlement subsystem is reviewed by a single CI Claude invocation that reads the entire combined diff at once.",
    artifactExhibit: {
      title: "Observed PR Review Quality Log",
      kind: "log",
      language: "text",
      filename: "ci-review-audit.log",
      content: `PR #4812 (22 changed files, 1,940 diff lines)
- files 1-4:   detailed null-check & idempotency feedback
- files 8-17:  generic "LGTM" comments despite missed integer-overflow bug in ledger.ts
- file 5 vs 19: flagged retry loop in client.ts as unsafe, approved identical helper in worker.ts`,
    },
    stem: "How should the CI workflow decompose large pull-request reviews to eliminate both superficial coverage and contradictory findings?",
    options: {
      A: "Block pull requests exceeding five files in CI and force engineers to split atomic refactors manually across separate merges.",
      B: "Keep one combined review call on a larger context window and ask Claude to double-check every file before exiting.",
      C: "Split the review into focused per-file local passes for bugs and invariants, followed by a separate cross-file integration pass checking data flow and interface consistency.",
      D: "Execute three identical full-PR review passes in parallel and publish only findings that appear in at least two of the three outputs.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s5-03",
    pool: "drill",
    scenarioId: "S5",
    scenarioBrief:
      "A CI triage pipeline calls a custom MCP tool named `scan_policy_violations` to inspect changed Terraform and YAML templates. Whenever a clean PR has zero violations, the tool responds with the payload below.",
    artifactExhibit: {
      title: "Clean PR MCP Response Payload",
      kind: "json",
      language: "json",
      filename: "scan-policy-response.json",
      content: `{
  "isError": true,
  "content": [
    { "type": "text", "text": "No policy violations matched in PR #904." }
  ]
}`,
    },
    stem: "Because the agent interprets `isError: true` as a scanner outage, clean PRs trigger repeated retries and fail merge checks with false alerts. What MCP contract change fixes this properly?",
    options: {
      A: "Have the CI agent ignore `isError: true` globally across all MCP tools so scanner outages never fail builds.",
      B: 'Return a plain string `"Operation failed or empty"` with `isError: false` for both zero-match scans and authentication timeouts.',
      C: "Abort the entire CI pipeline whenever `scan_policy_violations` returns an empty violation list so a human verifies clean diffs manually.",
      D: "Return `isError: false` with an empty `violations: []` result for valid zero-match scans, and reserve `isError: true` with structured `errorCategory`, `isRetryable`, and actionable details for real failures.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s5-04",
    pool: "drill",
    scenarioId: "S5",
    scenarioBrief:
      "A GitHub Actions job invokes Claude Code to post inline PR annotations from a downstream parser script, but the job currently stalls waiting for terminal input and emits unstructured prose when tested interactively.",
    artifactExhibit: {
      title: "Current CI Review Step",
      kind: "yaml",
      language: "yaml",
      filename: "pr-review.yml",
      content: `- name: Run automated review
  run: |
    claude "Inspect git diff origin/main...HEAD for concurrency bugs" > review.out
    node scripts/post-annotations.mjs review.out`,
    },
    stem: "Which command flags make Claude Code execute non-interactively in CI and produce machine-parseable findings conforming to a schema?",
    options: {
      A: "Set `CLAUDE_NONINTERACTIVE=1` and pass `--format structured --schema findings.schema.json` to the interactive CLI.",
      B: 'Pass `-p` (or `--print`) with `--output-format json` and `--json-schema "$(cat findings.schema.json)"`, then verify `is_error == false` before parsing `structured_output`.',
      C: "Pass `--ci-mode --batch` and pipe `/dev/null` into stdin so Claude writes JSON comments by default.",
      D: "Add `--no-tui` and ask Claude in plain prose to wrap its answer inside triple backticks without validating the schema.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s5-05",
    pool: "drill",
    scenarioId: "S5",
    scenarioBrief:
      "An unattended nightly CI workflow runs `claude -p` to repair flaky integration specs. Last week, a looping test failure kept the agent editing and re-running Jest for 42 minutes, burning far more than the team's daily CI allowance.",
    artifactExhibit: {
      title: "Nightly Flaky-Test Repair Command",
      kind: "terminal",
      language: "bash",
      filename: "repair-flaky.sh",
      content: `claude -p "Diagnose and fix failing spec in tests/integration/" \\
  --output-format json \\
  --allowedTools "Read,Edit,Bash(npm test *)"`,
    },
    stem: "Which v1.2 Claude Code CLI flags directly cap both agentic loop length and maximum spend during unattended CI runs?",
    options: {
      A: "Add `--max-retries 3 --cost-limit 5.00` so the CLI automatically aborts runaway test repairs.",
      B: "Set `CLAUDE_MAX_WALL_TIME=300` without limiting turns or spend because fast models cannot loop expensively.",
      C: "Remove `Bash(npm test *)` from `--allowedTools` and pass `--loop-guard strict` to stop excessive edits.",
      D: "Add `--max-turns <N>` and `--max-budget-usd <amount>` directly to the `claude -p` invocation alongside CI job timeout guardrails.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s5-06",
    pool: "drill",
    scenarioId: "S5",
    scenarioBrief:
      "A platform team added custom CI review guidance via `--system-prompt`, which unexpectedly stripped Claude Code's built-in git/repository awareness. Meanwhile, teammates stuffed 300 lines of PR-review-only checklists into root `CLAUDE.md`, cluttering everyday coding sessions.",
    artifactExhibit: {
      title: "Current CI Invocation",
      kind: "terminal",
      language: "bash",
      filename: "ci-review.sh",
      content: `claude -p "Review the current PR diff" \\
  --system-prompt "Focus on authz checks and SQL parameterization." \\
  --max-turns 12 --max-budget-usd 1.50`,
    },
    stem: "Which v1.2 adjustment preserves Claude Code's default system behavior while isolating code-review-only repository instructions?",
    options: {
      A: "Switch `--system-prompt` to `--append-system-prompt` to keep built-in defaults, and move repository instructions meant strictly for code review into `REVIEW.md`.",
      B: "Keep `--system-prompt` because it merges with default instructions, and rename `CLAUDE.md` to `.claude/CI-REVIEW.yaml`.",
      C: "Delete both flags and place the entire CI authz checklist inside `~/.claude/CLAUDE.md` on each developer's laptop.",
      D: "Pass `--replace-defaults false` alongside `--system-prompt` and put review-only checklists inside `.claude/commands/build.md`.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s5-07",
    pool: "drill",
    scenarioId: "S5",
    scenarioBrief:
      "Whenever an engineer pushes follow-up commits to an open PR, the CI review bot re-posts the same six unresolved comments from the first push, and the test-generator job creates duplicate test files overlapping existing coverage.",
    stem: "How should the CI pipeline eliminate duplicate feedback and redundant generated tests across iterative PR pushes?",
    options: {
      A: "Run the second CI push inside the exact same author session that wrote the patch so Claude remembers which comments it dismissed.",
      B: "Run an independent review pass while passing previously reported PR findings (and existing test files for test generation) in context so Claude emits only new or unaddressed items.",
      C: "Suppress all CI review runs after the first commit on any pull request so developers never see repeated annotations.",
      D: "Instruct Claude with the phrase 'never repeat old comments' without supplying the prior PR comments or current test files.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s5-08",
    pool: "drill",
    scenarioId: "S5",
    scenarioBrief:
      "An automated CI autofix workflow uses Claude Code to patch lint warnings on feature branches. Its root `CLAUDE.md` says 'Never touch `infra/prod/**`, prefer early returns, and always run `npm run lint` before finishing.' Twice this month, it modified `infra/prod/` and once it skipped linting.",
    stem: "Which configuration change aligns with the CCAR-F v1.2 separation between preferences, hard prohibitions, and must-run actions?",
    options: {
      A: "Repeat the `infra/prod/**` warning at both the top and bottom of `CLAUDE.md` so position bias stops accidental edits.",
      B: "Create a custom `.claude/rules/prod.md` without globs and ask Claude in the CI prompt to double-check changed paths before committing.",
      C: "Keep the early-return style preference in `CLAUDE.md`, block `infra/prod/**` edits with settings permission `deny` rules, and guarantee `npm run lint` executes via a hook.",
      D: "Replace `CLAUDE.md` entirely with a single `PostToolUse` hook that rejects any file lacking early-return syntax.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s5-09",
    pool: "drill",
    scenarioId: "S5",
    scenarioBrief:
      "After enabling automated PR reviews, engineers muted notifications because 64% of inline comments flagged harmless local formatting choices or speculative style nits rather than real defects.",
    artifactExhibit: {
      title: "Current Reviewer System Prompt",
      kind: "markdown",
      language: "markdown",
      filename: "reviewer-prompt.md",
      content: `Review this pull request thoroughly. Check that code is clean, comments
are accurate, and edge cases are handled. Be conservative and only report
high-confidence findings that truly matter.`,
    },
    stem: "Which prompt revision most reliably cuts false positives while keeping real bug and security recall high?",
    options: {
      A: "Keep the existing text and add 'You MUST be extra conservative and only output findings above 9/10 confidence.'",
      B: "Append a post-processing sentiment filter that deletes inline comments containing words like 'consider' or 'maybe'.",
      C: "Lower the sampling cap to at most one comment per pull request regardless of how many genuine defects exist.",
      D: "Replace vague conservatism language with explicit categorical report-vs-skip criteria (e.g., flag comments only when claimed behavior contradicts actual code) and code-anchored severity definitions.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s5-10",
    pool: "drill",
    scenarioId: "S5",
    scenarioBrief:
      "Telemetry from four weeks of CI code reviews reveals a stark trust problem across three finding categories: real bugs and security issues are widely accepted, while comment-drift warnings are overwhelmingly dismissed as noise.",
    artifactExhibit: {
      title: "PR Finding Acceptance by Category",
      kind: "architecture_table",
      filename: "review-metrics.md",
      content: `| Finding Category        | Findings Posted | Dismissed as False Positive |
| ----------------------- | --------------- | --------------------------- |
| SQL / Injection Risks   | 42              | 5%                          |
| Null / State Bugs       | 118             | 11%                         |
| Comment Accuracy Checks | 195             | 78%                         |`,
    },
    stem: "What immediate operational step protects developer trust in the automated reviewer while engineering refines the prompt?",
    options: {
      A: "Temporarily disable the high-false-positive comment-accuracy category while rewriting its criteria and examples, keeping the high-signal security and bug categories active.",
      B: "Hide all three categories behind a manual Slack opt-in button until the comment-accuracy prompt reaches zero dismissals.",
      C: "Filter every category using the model's self-reported 1–10 confidence score and suppress anything rated below 8.",
      D: "Keep posting all 195 comment warnings unchanged and send weekly emails reminding engineers not to ignore security alerts.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s5-11",
    pool: "drill",
    scenarioId: "S5",
    scenarioBrief:
      "A CI test-gap reviewer keeps returning inconsistent output—sometimes omitting file line numbers, sometimes suggesting redundant unit tests when existing branch coverage already exercises the edge case—even after detailed prose rules were expanded twice.",
    stem: "Which prompt-engineering addition most effectively standardizes output format and sharpens judgment on ambiguous branch-coverage cases?",
    options: {
      A: "Expand the prose specification from one page to four pages of abstract rules describing 'actionable formatting.'",
      B: "Include 2–4 targeted few-shot examples demonstrating the exact `(location, issue, severity, suggested_fix)` output format and showing why ambiguous patterns do or do not merit a finding.",
      C: "Ask Claude to critique its own prose formatting requirements in a second paragraph before listing test gaps.",
      D: "Build a separate post-processing parser and classifier pipeline to rewrite inconsistent prose review replies into four fields after generation.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s5-12",
    pool: "drill",
    scenarioId: "S5",
    scenarioBrief:
      "Engineers dismiss roughly 30% of CI security and reliability findings each sprint, clicking 'Not actionable' in the PR UI. Right now, each finding stores only `file`, `line`, `severity`, and free-text `message`, leaving maintainers guessing which code constructs trigger recurring false alarms.",
    stem: "Which schema addition creates a systematic feedback loop for diagnosing false-positive clusters?",
    options: {
      A: "Add a `reviewer_mood` label estimated from the developer's dismissal comment text.",
      B: "Add a `self_confidence_1_to_10` integer so maintainers only inspect dismissed findings that originally scored 10.",
      C: "Delete dismissed findings immediately so dashboard dismissal metrics stay cleaner.",
      D: "Add a structured `detected_pattern` field identifying the specific code construct or rule pattern that triggered each finding so dismissals can be grouped and tuned systematically.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s5-13",
    pool: "drill",
    scenarioId: "S5",
    scenarioBrief:
      "A CI architect evaluates moving three Claude API workloads to the Message Batches API to capture its 50% cost reduction: (1) a synchronous PR gate that must finish before developers merge, (2) a multi-turn agentic migration fixer that runs tests between turns, and (3) a weekend dependency-license audit delivered Monday morning.",
    stem: "Which workloads are appropriate for the Message Batches API?",
    options: {
      A: "Use the Message Batches API only for the weekend dependency-license audit; keep the PR merge gate and the multi-turn migration fixer on the synchronous Messages API.",
      B: "Move all three workloads to the Message Batches API because async polling usually finishes quickly enough for merges and supports mid-request tool loops.",
      C: "Keep all three workloads on the synchronous API because Message Batches cannot correlate responses back to source repositories.",
      D: "Move the PR merge gate to Message Batches with a 3-minute timeout that falls back to a second synchronous call whenever batches queue.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s5-14",
    pool: "drill",
    scenarioId: "S5",
    scenarioBrief:
      "A CI review job checks 28-file pull requests spanning database migrations, repository queries, and API handlers in a single combined diff prompt. Reviews routinely flag shallow style tweaks on early files while missing a broken foreign-key contract spanning `schema.sql` and `orders-repo.ts`.",
    stem: "Which multi-pass review architecture restores both thorough local coverage and reliable cross-file contract detection?",
    options: {
      A: "Expand the context window and keep feeding all 28 diffs in one single prompt with an extra instruction asking Claude to inspect late files closely.",
      B: "Run the identical 28-file combined prompt three times and publish only comments duplicated across at least two runs.",
      C: "Run focused per-file local review passes for intra-file defects, followed by a separate cross-file integration pass checking interfaces and data flow.",
      D: "Review only the first five files per pull request in CI and skip cross-file contract checks whenever a PR exceeds ten changed files.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s5-15",
    pool: "drill",
    scenarioId: "S5",
    scenarioBrief:
      "A multi-agent CI triage workflow coordinates three parallel subagents: static security scan, unit-test coverage check, and dependency license audit. When the external license registry times out after 15 seconds, the coordinator receives the payload below.",
    artifactExhibit: {
      title: "Current License Subagent Timeout Output",
      kind: "json",
      language: "json",
      filename: "license-subagent-output.json",
      content: `{
  "status": "ok",
  "licenses_flagged": [],
  "note": "scan unavailable"
}`,
    },
    stem: "How should error propagation and final PR synthesis reporting be redesigned?",
    options: {
      A: 'Keep `status: "ok"` with an empty list so PR builds never turn red during registry downtime.',
      B: "Retry transient timeouts locally within bounds; if unresolved, propagate structured `failure_type`, `attempted_query`, `partial_results`, and `alternatives` to the coordinator, and annotate the PR summary with clear coverage-gap sections.",
      C: "Abort the entire CI triage workflow immediately whenever any single subagent times out, discarding completed security and test-coverage findings.",
      D: "Replace the JSON payload with a single prose sentence `'License check failed'` so the coordinator skips structured recovery.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
