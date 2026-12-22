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
      A: "Extract transactional identifiers, amounts, dates, statuses, and customer expectations into a dedicated unsummarized 'case facts' block injected on every turn outside the rolling summary.",
      B: "Tune the summarization prompt to write longer two-paragraph summaries so fewer numeric tokens get dropped during compression.",
      C: "Append a final user reminder instructing the agent to double-check its arithmetic before emitting the final credit approval.",
      D: "Stop summarizing entirely and raise the raw conversation history limit without separating critical facts from casual back-and-forth prose.",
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
      A: "Keep all 42 ERP fields intact for completeness, but instruct the downstream model to skim past fields prefixed with 'audit_'.",
      B: "Trim verbose tool outputs to only the 5 decision-relevant fields before storing them in history, and require upstream agents to return compact structured facts, citations, and relevance scores instead of raw transcripts.",
      C: "Serialize the 42-field ERP payload into CSV format without removing unused columns or shortening upstream reasoning chains.",
      D: "Spawn a second formatting agent solely to rewrite the full raw upstream transcript into numbered bullet points before handoff.",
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
      A: "Duplicate every report verbatim three times across the prompt so middle entries appear more frequently.",
      B: "Enable a larger output ceiling so the synthesis step has more room to write longer inspection narratives.",
      C: "Place an executive key-findings summary at the beginning of the aggregated input and organize detailed report sections beneath explicit, clearly labeled headers.",
      D: "Shuffle the 22 reports randomly before every call using a non-deterministic seed so no report always sits in the middle.",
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
      A: "Keep all 62 tool definitions attached on every turn, shorten system instructions by two sentences, and compress every prior message into one vague recap.",
      B: "Replace the single billing agent with a custom fine-tuned intent classifier trained to memorize tariff PDFs directly into model weights.",
      C: "Drop all prior conversation history after turn 2 without retaining any structured case facts block or tool output projections.",
      D: "Scope registered tool definitions strictly to the billing-relevant subset and apply bounded sliding windows over conversation history and retrieved results while pinning exact case facts outside the window.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
