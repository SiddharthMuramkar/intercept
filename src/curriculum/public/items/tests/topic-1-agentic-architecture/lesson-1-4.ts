import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-1-4-01",
    pool: "test",
    lessonId: "lesson-1-4",
    scenarioId: "S1",
    scenarioBrief:
      "A retail banking support agent verifies customer identity via verify_identity before issuing fee waivers up to $250 via waive_fee.",
    stem: "Despite an uppercase system prompt rule stating 'CRITICAL: NEVER call waive_fee before verify_identity succeeds', audit logs show the agent skipped verification on 4% of urgent complaints. How should the team eliminate those violations completely?",
    options: {
      A: "Repeat the mandatory rule at top and bottom of the system prompt alongside five refusal few-shot examples.",
      B: "Lower the model temperature to 0 so the system-prompt verification rule executes deterministically every turn.",
      C: "Run an automated sentiment check on urgency and ask the agent to double-check its work when urgency spikes.",
      D: "Add a programmatic prerequisite gate (or PreToolUse hook) blocking waive_fee until identity checks pass.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-1-4-02",
    pool: "test",
    lessonId: "lesson-1-4",
    scenarioId: "S1",
    scenarioBrief:
      "A freight-brokerage support agent handles tickets combining two issues in one message: a duplicate invoice charge ($120, auto-resolvable) and a damaged-cargo claim ($900, exceeds the $500 autonomous cap).",
    stem: "Currently, the agent aborts the entire ticket immediately upon hitting the $500 cap on the cargo claim, leaving the $120 duplicate charge unresolved and forcing the customer to re-contact support. What multi-step workflow pattern fixes this?",
    options: {
      A: "Raise the autonomous refund limit to $1,000 so neither issue requires manager escalation review.",
      B: "Decompose concerns with shared context, resolve the eligible issue, escalate the capped claim, and reply once.",
      C: "Silently drop the damaged-cargo claim from the ticket so the agent reports full success on billing.",
      D: "Require the customer to send separate emails for each issue before executing any backend tool call.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-1-4-03",
    pool: "test",
    lessonId: "lesson-1-4",
    scenarioId: "S1",
    scenarioBrief:
      "A telecom billing agent escalates complex disputes to Tier-2 human specialists whose CRM queue displays only the ticket metadata and escalation payload—never the live agent transcript.",
    stem: "Human specialists waste 6 minutes per escalation asking customers to repeat account details, root causes, and troubleshooting steps already completed by the agent. Which escalation payload solves this cleanly?",
    options: {
      A: "Deploy a real-time sentiment microservice that scores frustration and attaches that integer to the ticket.",
      B: "Attach the bare escalation reason code ('POLICY_HOLD') and let specialists inspect raw backend logs manually.",
      C: "Send a structured summary: ID, verification, per-concern status, root cause, actions taken, and next step.",
      D: "Paste the raw untruncated JSON array of every HTTP request and response from the chat into a ticket note.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-1-4-04",
    pool: "test",
    lessonId: "lesson-1-4",
    scenarioId: "S1",
    scenarioBrief:
      "A clinic patient-portal agent runs with Claude Agent SDK options intended to allow only read-only lookup tools in unattended production triage.",
    artifactExhibit: {
      title: "Production Agent Permission Config",
      kind: "code",
      language: "typescript",
      filename: "triage-agent.ts",
      content: `export const agentOptions = {
  allowedTools: ["lookup_patient", "check_appointment", "read_insurance"],
  permissionMode: "default",
  canUseTool: async () => ({ behavior: "allow" }),
};`,
    },
    stem: "Security testing discovers the agent can still invoke cancel_appointment even though it is missing from allowedTools. Why did this happen and how should the team lock it down?",
    options: {
      A: "allowedTools only auto-approves; block extras via disallowedTools/deny and pair with permissionMode: 'dontAsk'.",
      B: "Move the allowedTools array into a top-level .claude/allowlist.json file so the runtime treats it as a hard allowlist.",
      C: "Duplicate each permitted tool name twice inside allowedTools to activate strict allowlist enforcement mode.",
      D: "Keep the allow-all callback and add a system-prompt warning forbidding calls to cancel_appointment directly.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
