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
      A: "Delay escalation until the caller repeats the request twice while verifying the account balance in the background.",
      B: "Honor the explicit human request immediately by escalating with a structured handoff packet, without running prior investigation steps.",
      C: "Evaluate the caller's sentiment score and transfer immediately only if the text crosses a negative-tone threshold.",
      D: "Explain that the automated system handles routine inquiries faster and ask the caller to describe their issue first.",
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
      A: "Escalate both tickets immediately—Ticket X because of anger, and Ticket Y because it mentions charter flights.",
      B: "Resolve both tickets autonomously—Ticket X via the refund tool, and Ticket Y by drafting a reasonable one-time waiver from general fairness principles.",
      C: "For Ticket X, acknowledge frustration and offer the covered resolution (escalating only if the passenger reiterates wanting a human); for Ticket Y, escalate immediately because policy is silent on the request.",
      D: "Use a single sentiment cutoff so calm polite requests stay automated while negative tone always pages a supervisor.",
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
      A: "Lower the sentiment threshold from -0.5 to -0.8 and raise the self-reported confidence floor from 6 to 8.",
      B: "Replace the 1–10 self-reported confidence scale with a 0.0–1.0 probability prompt asked on a second turn.",
      C: "Add a stern warning sentence telling the agent not to make unauthorized promises while keeping sentiment-based routing.",
      D: "Replace sentiment and raw self-reported confidence proxies with explicit escalation criteria and few-shot examples distinguishing autonomous resolution, policy gaps, stalled progress, and explicit human requests.",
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
      A: "Ask the caller for an additional disambiguating identifier (such as account number, registered email, or invoice ID) instead of selecting a record heuristically.",
      B: "Select the record with the most recent order timestamp and proceed while noting the choice quietly in the response.",
      C: "Display the credit balances for all four matching accounts so the caller can point out which one belongs to them.",
      D: "Escalate immediately to a human engineer without asking the caller for any identifying details.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
