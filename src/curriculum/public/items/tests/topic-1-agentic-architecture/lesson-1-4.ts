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
      A: "Repeat the mandatory rule at both the top and bottom of the system prompt and add five refusal few-shot examples.",
      B: "Lower the model temperature to 0 so the prompt instruction becomes strictly deterministic.",
      C: "Run an automated sentiment check on customer urgency and ask the agent to double-check its work when urgency is high.",
      D: "Enforce a programmatic prerequisite gate (or PreToolUse hook) that checks verified identity state and blocks waive_fee until verification has succeeded.",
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
      A: "Raise the autonomous refund limit to $1,000 so neither issue requires manager escalation.",
      B: "Decompose the message into distinct concerns using shared verified customer context, investigate and resolve eligible independent concerns, escalate only the capped claim with status per concern, and return one unified response.",
      C: "Silently drop the damaged-cargo claim from the ticket so the agent can report full success on the duplicate charge.",
      D: "Require the customer to submit separate emails for each issue before any tool call runs.",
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
      A: "Deploy a separate real-time sentiment microservice that scores customer frustration and attaches that integer to the ticket.",
      B: "Attach the bare escalation reason code (e.g. 'POLICY_HOLD') and let the specialist inspect raw API logs manually.",
      C: "Compile a structured handoff summary containing customer ID, verification status, per-concern status, root cause, attempted tool actions, and a recommended next action.",
      D: "Paste the raw untruncated JSON array of every HTTP request and response from the conversation into a ticket comment.",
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
      A: "allowedTools only auto-approves listed tools; it does not remove unlisted tools. Explicitly block forbidden tools via disallowedTools (or settings deny rules) and pair with permissionMode: 'dontAsk' instead of an allow-all callback.",
      B: "Move the allowedTools array inside a top-level .claude/allowlist.json file so the runtime treats it as a strict allowlist.",
      C: "Duplicate each tool name twice in allowedTools to enable strict-enforcement mode.",
      D: "Keep the allow-all callback and add a system-prompt warning telling the agent not to call cancel_appointment.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
