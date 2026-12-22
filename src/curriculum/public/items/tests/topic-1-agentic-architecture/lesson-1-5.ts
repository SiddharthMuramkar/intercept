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
      A: "Move enforcement to PreToolUse returning permissionDecision: 'deny' (PostToolUse runs only after execution).",
      B: "Keep PostToolUse, changing the return object to { cancelToolExecution: true } so the runtime reverts the request.",
      C: "Set retryCount: 0 on the ACH tool definition so PostToolUse intercepts the first attempt before bank settlement.",
      D: "Duplicate the same PostToolUse callback inside a Stop hook so ledger mutations revert when the turn finishes.",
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
      A: "Register a PreToolUse hook predicting vendor API date formats ahead of time and rewriting outgoing HTTP headers.",
      B: "Ask the vendor API team to migrate all three legacy microservices onto GraphQL before shipping the agent.",
      C: "Use a PostToolUse hook returning updatedToolOutput with normalized ISO-8601 UTC timestamps and canonical enums.",
      D: "Run a Stop hook that regex-replaces date strings inside the agent's final customer message post-reasoning.",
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
      A: "Keep tone guidance and mandatory wire/PII bans together in CLAUDE.md so everyone edits one markdown file.",
      B: "Use PreToolUse hooks and deny rules for wire/PII bans; keep tone and endorsement guidance in the prompt.",
      C: "Enforce every rule—including conversational politeness and phrasing choices—in rigid PreToolUse regex hooks.",
      D: "Rely purely on system prompts paired with automated nightly log audits to spot violations the next morning.",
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
      A: "Exit code 1 blocks only with stderr, and updatedInput merges keys automatically on POST requests.",
      B: "Shell hooks execute asynchronously after calls, and updatedInput strips fields containing underscores.",
      C: "Hooks must emit HTTP 403 on stdout to block, and missing fields belong inside additionalContext.",
      D: "Exit 1 non-JSON is non-blocking (use exit 2 or deny JSON), and updatedInput replaces all of tool_input.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
