import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-6-5-01",
    pool: "test",
    lessonId: "lesson-6-5",
    scenarioId: "S5",
    scenarioBrief:
      "A security engineering team integrates Claude Code into GitHub Actions using custom --settings hooks, structured PR review output, and automated downstream gating scripts.",
    artifactExhibit: {
      title: "Failing CI Invocation",
      kind: "terminal",
      filename: "ci-review.sh",
      content: `claude --bare --system-prompt "Review this PR" \\
  --settings .claude/ci-settings.json \\
  --output-format json \\
  | jq -r '.structured_output'`,
    },
    stem: "The job hangs or skips hooks, loses built-in git defaults, burns unbounded budget on large diffs, and parses failed API payloads silently. Which hardened command fixes all flaws?",
    options: {
      A: "Pass -p, drop --bare (so --settings hooks run), use --append-system-prompt plus REVIEW.md, add --permission-mode dontAsk --max-turns --max-budget-usd --json-schema, and check jq .is_error.",
      B: "Keep --bare enabled for speed, replace --system-prompt with a blank string, switch permissions to bypassPermissions, and check .subtype == 'success' inside jq without checking .is_error.",
      C: "Drop --json-schema to save generation overhead, override GITHUB_TOKEN with a personal access token, and raise CI runner timeout to two hours so large pull requests finish uninterrupted.",
      D: "Remove --settings hooks from CI entirely, rely on REVIEW.md instructions inside CLAUDE.md prose, and invoke claude interactively while piping echo 'yes' into standard input.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-6-5-02",
    pool: "test",
    lessonId: "lesson-6-5",
    scenarioId: "S5",
    scenarioBrief:
      "An automated PR reviewer produces a 42% false-positive rate dominated by stylistic naming suggestions and speculative edge cases that engineers routinely dismiss before merging.",
    stem: "Engineers have begun ignoring real race-condition findings because of alert fatigue. Which prompt and review-criteria refinement improves precision most reliably?",
    options: {
      A: "Append 'be more conservative and only report important bugs' to the system prompt while leaving every review category active with zero concrete examples.",
      B: "Define explicit report-vs-skip rules, anchored severities, 2–4 targeted few-shot examples of ambiguous cases, and disable persistently noisy categories.",
      C: "Lower the reviewer's maximum output length to 120 characters so the model stops emitting verbose style nits and automatically focuses strictly on severe concurrency bugs.",
      D: "Suppress all low- and medium-severity findings permanently without refining criteria or tracking which patterns reviewers actually dismissed during triage.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-6-5-03",
    pool: "test",
    lessonId: "lesson-6-5",
    scenarioId: "S5",
    scenarioBrief:
      "A CI workflow generates feature patches across 18 files and immediately asks the same Claude Code session to review its own diff. On follow-up commits, it also reposts old resolved comments.",
    stem: "Cross-file contract mismatches keep slipping through and developers see duplicate PR threads on every push. Which review architecture resolves both defects?",
    options: {
      A: "Stay inside the authoring session so the reviewer retains full implementation rationale, and clear all historical PR review threads before every push so comments never collide.",
      B: "Increase the context window budget and ask the authoring session to run three self-review consensus votes over the entire 18-file diff in one combined prompt pass.",
      C: "Launch an independent fresh reviewer session executing per-file plus cross-file passes, and pass prior PR findings explicitly so repeat CI runs emit only net-new issues.",
      D: "Split review across 18 unrelated single-file passes without any cross-file synthesis pass, omitting prior comments so every commit receives a fresh baseline checklist.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-6-5-04",
    pool: "test",
    lessonId: "lesson-6-5",
    scenarioId: "S5",
    scenarioBrief:
      "A DevOps lead wants to run both a blocking 2-minute pre-merge PR check and an overnight security/technical-debt sweep across 1,800 legacy service files using a single unified pipeline strategy.",
    stem: "Using Message Batches API for both jobs blocks developer merges for hours, while running 1,800 files synchronously exhausts peak CI runners. What scheduling architecture fits both workloads?",
    options: {
      A: "Route both workloads through the Message Batches API and ask engineers to poll batch status manually during business hours before merging urgent hotfix pull requests.",
      B: "Run all 1,800 overnight files sequentially inside the same synchronous pre-merge job on every pull request so every developer verifies the whole repository before merging.",
      C: "Switch overnight sweeps to synchronous CLI scripts tied to a single laptop terminal and cancel failed files without keeping per-file request correlation keys.",
      D: "Keep blocking pre-merge checks sync; run overnight sweeps via Message Batches keyed by custom_id with selective failed-only retries after sync prompt tuning.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
