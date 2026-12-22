import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-5-1-01",
    pool: "test",
    lessonId: "lesson-5-1",
    scenarioId: "S1",
    scenarioBrief:
      "A maritime cold-chain claims agent resolves multi-turn disputes involving container IDs, exact temperature-excursion timestamps, dollar claim ceilings, and shipper-stated expectations across 18+ turns.",
    artifactExhibit: {
      title: "Observed Turn-14 Progressive Summary",
      kind: "log",
      filename: "session-summary.log",
      content: `Turn 1 original: "Container CLD-9021 breached +4C at 2026-11-18T03:12Z. Shipper expects $42,800 credit by Friday."
Turn 14 rolled summary: "The shipper reported a temperature issue on a refrigerated container in mid-November and requested around forty thousand dollars."`,
    },
    stem: "By turn 14, the agent approves an incorrect payout because progressive summarization softened exact identifiers, amounts, and dates. Which context architecture prevents this loss most reliably?",
    options: {
      A: "Pin IDs, amounts, dates, statuses, and expectations in an unsummarized 'case facts' block each turn.",
      B: "Tune summarization to emit longer two-paragraph recaps so fewer numeric tokens drop during compression.",
      C: "Append a final user reminder telling the agent to verify its arithmetic before approving any credit.",
      D: "Stop summarizing entirely and raise history limits without splitting facts from casual back-and-forth.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-5-1-02",
    pool: "test",
    lessonId: "lesson-5-1",
    scenarioId: "S1",
    scenarioBrief:
      "A municipal permit-review agent delegates property-history lookups to an upstream retrieval subagent and calls a legacy ERP lookup tool that returns 42 JSON fields per parcel, only 5 of which affect setback compliance.",
    stem: "Downstream reasoning degrades rapidly after six lookups because context fills with unused ERP metadata and verbose upstream reasoning transcripts. Which combination directly eliminates this bloat?",
    options: {
      A: "Keep all 42 ERP fields intact and ask the downstream model to skim past fields prefixed with 'audit_'.",
      B: "Trim tool outputs to the 5 key fields; require upstream agents to return compact facts and citations.",
      C: "Serialize the 42-field ERP payload to CSV without dropping unused columns or upstream reasoning text.",
      D: "Spawn a formatting agent solely to turn the full raw upstream transcript into numbered bullet points.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-5-1-03",
    pool: "test",
    lessonId: "lesson-5-1",
    scenarioId: "S1",
    scenarioBrief:
      "A commercial aviation maintenance assistant aggregates 22 inspection reports into one synthesis prompt to verify airworthiness directive (AD) compliance before release.",
    stem: "Evaluation logs show near-perfect recall for directives placed in reports 1–2 and 21–22, while critical corrosion findings in reports 10–13 are frequently omitted. What structural change directly mitigates this failure mode?",
    options: {
      A: "Duplicate every report verbatim three times in the prompt so middle entries show up more often.",
      B: "Raise the output token ceiling so synthesis has room to draft longer inspection narratives.",
      C: "Put a key-findings summary first and organize report sections beneath explicit labeled headers.",
      D: "Shuffle the 22 reports randomly each call with an unseeded sort so none stays in the middle.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-5-1-04",
    pool: "test",
    lessonId: "lesson-5-1",
    scenarioId: "S1",
    scenarioBrief:
      "A telecom wholesale billing agent handles long 28-turn tariff disputes while exposing 62 MCP tool schemas spanning billing, network provisioning, HR leave tracking, and warehouse inventory.",
    artifactExhibit: {
      title: "Turn-28 Request Context Snapshot",
      kind: "architecture_table",
      content: `Registered tool definitions (all 62 tools): ~40,300 tokens on every turn
Full conversation history (28 turns):        ~39,200 tokens
All retrieved tariff docs (unbounded):       ~33,600 tokens
Total before model output reserve:          ~113,100 tokens`,
    },
    stem: "Even before adding the current question, tool schemas and accumulated turns exhaust the latency and context budget. Which design addresses both the tool-definition overhead and history/retrieval growth cleanly?",
    options: {
      A: "Keep all 62 schemas attached, trim two prompt sentences, and compress messages into one recap.",
      B: "Replace the billing agent with a fine-tuned classifier memorizing tariff PDFs inside model weights.",
      C: "Drop all conversation history after turn 2 without pinning structured case facts or projections.",
      D: "Scope tools to billing only, apply sliding windows, and pin exact case facts outside the window.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
