import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-3-6-01",
    pool: "test",
    lessonId: "lesson-3-6",
    scenarioId: "S5",
    scenarioBrief:
      "A CI job pipes a pull request diff into `claude` to emit machine-readable findings for downstream PR annotation. Currently the runner hangs indefinitely until timeout, and downstream `jq` parsing wants validated fields.",
    artifactExhibit: {
      title: "Current CI Step",
      kind: "code",
      language: "bash",
      filename: ".github/workflows/audit.yml",
      content: 'gh pr diff "$PR_NUM" | claude "Report logic defects in this diff" > out.json',
    },
    stem: "Which command fix ensures non-interactive exit, schema-validated findings, and safe error detection before reading output?",
    options: {
      A: "Add `-p --output-format json --json-schema '...' --permission-mode dontAsk`, then assert `! .is_error` before reading `.structured_output`.",
      B: "Set `CLAUDE_HEADLESS=true` and pass `--batch --format strict` so the interactive prompt automatically prints JSON arrays.",
      C: "Keep the existing invocation and pipe `yes |` into stdin so the runner approves prompts automatically until the job exits.",
      D: 'Check only `.subtype == "success"` with `jq` after running `--output-format text`, ignoring `.is_error` because API errors exit early.',
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-3-6-02",
    pool: "test",
    lessonId: "lesson-3-6",
    scenarioId: "S5",
    scenarioBrief:
      "An unattended nightly refactor pipeline runs `claude -p` in CI with `--bare` enabled *and* passes mandatory policy hooks via `--settings ci-hooks.json`. Meanwhile the command sets neither turn limits nor spend limits.",
    stem: "What two issues break safety and cost control in this pipeline?",
    options: {
      A: "`--bare` automatically enforces a 5-turn limit, so the only bug is omitting `CLAUDE_MAX_TOKENS` in the GitHub workflow env.",
      B: "`--settings ci-hooks.json` overrides `--bare` automatically, so the pipeline only needs `bypassPermissions` to finish faster.",
      C: "`--max-turns` and `--max-budget-usd` are deprecated aliases replaced by `--output-format stream-json` in headless print mode.",
      D: "`--bare` skips hooks passed via `--settings` (and ignores OAuth), and missing `--max-turns`/`--max-budget-usd` leaves loops and spend uncapped.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-3-6-03",
    pool: "test",
    lessonId: "lesson-3-6",
    scenarioId: "S5",
    scenarioBrief:
      "A payments team adds custom PR-review guidance (idempotency checks, skipping lint nits) to CI without losing Claude's built-in defaults or git status, and wants PR review rules kept distinct from general `CLAUDE.md` coding standards.",
    stem: "Which CCAR-F v1.2 combination applies the instructions cleanly?",
    options: {
      A: "Pass `--system-prompt` with a short paragraph so built-in defaults remain intact alongside your appended PR checklist.",
      B: "Place PR-review rules in `REVIEW.md` and pass `--append-system-prompt` in CI so built-in defaults and git status stay intact.",
      C: "Append every PR comment rule into `~/.claude/CLAUDE.md` on the runner and remove `--max-budget-usd` for full analysis.",
      D: "Duplicate general coding standards inside `--system-prompt` and store CI-only reviewer checklists inside `.claude/commands/`.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-3-6-04",
    pool: "test",
    lessonId: "lesson-3-6",
    scenarioId: "S5",
    scenarioBrief:
      "On a multi-commit pull request, an implementation session asks the *same* session to review its own diff. Every follow-up push also re-posts the exact same six warnings from earlier review runs.",
    stem: "What workflow adjustment eliminates both self-review bias and duplicate PR comments?",
    options: {
      A: "Pass `--continue` after implementation so the review remembers why it chose each shortcut, skipping prior PR comments.",
      // biome-ignore lint/suspicious/noTemplateCurlyInString: literal GitHub Actions expression
      B: "Override `github_token: ${{ secrets.GITHUB_TOKEN }}` in `claude-code-action@v1` so repeat commits silence duplicate comments.",
      C: "Run review in an independent fresh session and inject prior PR findings so subsequent runs report only net-new issues.",
      D: "Run `--output-format text` twice per push and let developers filter repeated warnings manually inside the pull request thread.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
