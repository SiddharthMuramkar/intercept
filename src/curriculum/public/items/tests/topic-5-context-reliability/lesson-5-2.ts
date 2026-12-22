import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-5-2-01",
    pool: "test",
    lessonId: "lesson-5-2",
    scenarioId: "S1",
    scenarioBrief:
      "A hospital outpatient billing assistant handles insurance balance inquiries and statement corrections through EHR lookup and adjustment tools.",
    stem: "On turn 1, a caller writes: 'Please connect me with a live billing specialist right now.' The current workflow runs three diagnostic lookups and offers self-service steps before transferring. What should the agent do instead?",
    options: {
      A: "Delay escalation until the caller repeats the request twice while checking balances in the background.",
      B: "Escalate immediately with a structured handoff packet, skipping prior diagnostic tool lookups.",
      C: "Score caller sentiment and transfer immediately only if phrasing crosses a negative-tone cutoff.",
      D: "Explain that automation resolves routine cases faster and ask the caller to describe the issue.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-5-2-02",
    pool: "test",
    lessonId: "lesson-5-2",
    scenarioId: "S1",
    scenarioBrief:
      "An airline baggage-support agent resolves policy-covered wheel damage claims autonomously, while charter-flight compensation requests are absent from its carrier policy handbook.",
    stem: "Ticket X comes from a furious passenger seeking a routine wheel-damage reimbursement explicitly covered by policy. Ticket Y comes from a polite passenger asking for an undocumented charter-flight waiver. How should the agent handle each ticket?",
    options: {
      A: "Escalate both immediately—Ticket X for anger, and Ticket Y for mentioning charter flights.",
      B: "Resolve both autonomously—refund Ticket X and grant a fair one-time waiver on Ticket Y.",
      C: "Offer covered resolution for X (escalate if asked); escalate Y immediately for policy gap.",
      D: "Use one sentiment cutoff so polite requests automate while negative tone pages a supervisor.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-5-2-03",
    pool: "test",
    lessonId: "lesson-5-2",
    scenarioId: "S1",
    scenarioBrief:
      "A regional credit union's member-support agent currently escalates whenever an external sentiment score drops below -0.5 OR when Claude self-reports a confidence rating below 6 out of 10.",
    artifactExhibit: {
      title: "Production Mis-Routing Sample",
      kind: "log",
      filename: "escalation-audit.log",
      content: `Case 882: "I'm furious you charged a duplicate ATM fee!" | sentiment=-0.81 | conf=8 | policy=covered_refund -> ESCALATED (unnecessary)
Case 904: "Could you match a competing bank's promotional wire waiver?" | sentiment=+0.24 | conf=9 | policy=SILENT -> AUTO-RESOLVED (unauthorized promise)`,
    },
    stem: "Which redesign eliminates both the unnecessary escalation on solvable complaints and the silent authorization of undocumented exceptions?",
    options: {
      A: "Lower sentiment cutoff from -0.5 to -0.8 and raise raw self-reported confidence floor from 6 to 8.",
      B: "Swap the 1–10 self-reported confidence scale for a 0.0–1.0 probability prompt on a second turn.",
      C: "Add a stern sentence forbidding unauthorized promises while keeping sentiment-based routing live.",
      D: "Replace sentiment/confidence proxies with explicit criteria and few-shot escalation examples.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-5-2-04",
    pool: "test",
    lessonId: "lesson-5-2",
    scenarioId: "S1",
    scenarioBrief:
      "A wholesale hardware distributor's agent calls lookup_partner(company_name='Redwood Supply') before reading invoice terms and credit balances.",
    stem: "The tool returns four active partner records sharing the name 'Redwood Supply' across different regional branches. What must the agent do before retrieving invoice details?",
    options: {
      A: "Ask the caller for a disambiguating ID (account, email, or invoice ID) instead of guessing.",
      B: "Pick the record with the latest order timestamp and note the selection quietly in the reply.",
      C: "Show credit balances for all four matching accounts so the caller points out the right one.",
      D: "Escalate straight to a human engineer without requesting any extra identifying details.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
