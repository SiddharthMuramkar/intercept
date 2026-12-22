import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-1-5-01",
    pool: "test",
    lessonId: "lesson-1-5",
    scenarioId: "S1",
    scenarioBrief:
      "A treasury support agent can issue customer ACH credits via issue_ach_credit. Policy forbids automated credits exceeding $500.",
    artifactExhibit: {
      title: "Current Compliance Hook Registration",
      kind: "code",
      language: "typescript",
      filename: "ach-hooks.ts",
      content: `export const hooks = {
  PostToolUse: [async (event) => {
    if (event.tool_name === "issue_ach_credit" && event.tool_input.amountUsd > 500) {
      return { decision: "block", reason: "ACH credit exceeds $500 ceiling" };
    }
    return {};
  }],
};`,
    },
    stem: "Finance alerts show an $840 ACH credit still settled in the bank ledger even though the hook returned decision: 'block'. Why did the money move, and what change prevents unauthorized execution?",
    options: {
      A: "Move the enforcement check to PreToolUse returning hookSpecificOutput.permissionDecision: 'deny' (and pair with deny rules), because PostToolUse fires only after the tool has already executed and cannot undo side effects.",
      B: "Keep PostToolUse, but change the return value to { cancelToolExecution: true } so the runtime rolls back the HTTP request.",
      C: "Add retryCount: 0 on the ACH tool definition so PostToolUse can intercept the initial call before settlement.",
      D: "Duplicate the same PostToolUse callback in a Stop hook so the ledger mutation is undone at the end of the turn.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-1-5-02",
    pool: "test",
    lessonId: "lesson-1-5",
    scenarioId: "S1",
    scenarioBrief:
      "A healthcare logistics agent calls three vendor MCP tools returning inconsistent date and status formats: Unix epoch integers (1797811200), slash dates ('12/21/26'), and numeric codes (202, 412).",
    stem: "Claude occasionally confuses MM/DD with DD/MM and misreads code 412 as a success, even though the team already added formatting notes to the system prompt. Which Agent SDK hook pattern cleans these payloads reliably before the model reasons over them?",
    options: {
      A: "Register a PreToolUse hook that predicts what date format the external vendor API is likely to return and rewrites the request headers.",
      B: "Instruct the vendor API team to switch all three legacy microservices to GraphQL before releasing the agent.",
      C: "Attach a PostToolUse hook returning hookSpecificOutput.updatedToolOutput with normalized ISO-8601 UTC timestamps and canonical status enums matching the tool's output shape.",
      D: "Run a Stop hook that regex-replaces dates inside the agent's final customer-facing message after reasoning finishes.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-1-5-03",
    pool: "test",
    lessonId: "lesson-1-5",
    scenarioId: "S1",
    scenarioBrief:
      "A regulated insurance brokerage deploys an agent that may recommend policy endorsements and update beneficiary email addresses, while legal compliance mandates 100% blocking of unverified wire transfers and PII exports.",
    stem: "Product stakeholders debate whether to put all rules in the system prompt or use Agent SDK hooks. Which architectural split is strongest?",
    options: {
      A: "Keep both tone preferences and mandatory wire/PII bans inside CLAUDE.md so every engineer can edit them in one markdown file.",
      B: "Use deterministic Agent SDK PreToolUse hooks and permission deny rules for mandatory zero-tolerance policies (wire transfers, PII exports), while keeping judgment-based tone and endorsement guidance in the prompt.",
      C: "Enforce every rule—including conversational politeness and phrasing choices—inside rigid PreToolUse regex hooks.",
      D: "Rely purely on system prompts with automated nightly log audits to catch violations the next morning.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-1-5-04",
    pool: "test",
    lessonId: "lesson-1-5",
    scenarioId: "S1",
    scenarioBrief:
      "A team configures a shell-based PreToolUse hook script to cap refund amounts and redact sensitive fields before executing write_refund.",
    artifactExhibit: {
      title: "Shell PreToolUse Hook Script (Excerpt)",
      kind: "code",
      language: "bash",
      filename: "check-refund.sh",
      content: `#!/usr/bin/env bash
if ! jq -e '.tool_input.amount <= 500' >/dev/null; then
  echo "malformed error text (not json)"
  exit 1
fi`,
    },
    stem: "During staging tests, an over-limit $900 refund executed anyway despite exit 1, and on a separate test using updatedInput: { amount: 500 }, the tool failed complaining that order_id was missing. Which statement explains both bugs?",
    options: {
      A: "Exit code 1 only blocks when stderr is non-empty, and updatedInput automatically merges with existing keys only on POST requests.",
      B: "Shell hooks run asynchronously after execution by default, and updatedInput drops fields whose names contain underscores.",
      C: "The hook must return HTTP 403 on stdout to block, and missing fields must be duplicated inside additionalContext.",
      D: "Exit code 1 with non-JSON output is non-blocking (use exit code 2 or valid deny JSON to block unconditionally), and updatedInput replaces the entire tool_input object rather than merging—so every unchanged required field must be preserved.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
