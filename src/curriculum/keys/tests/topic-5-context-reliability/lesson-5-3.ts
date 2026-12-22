import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-5-3-01",
    correctOption: "C",
    winningRationale:
      "Generic failure strings deprive the coordinator of actionable recovery data. Returning structured error context—failure_type, attempted_query, partial_results, and alternatives—lets the coordinator preserve valid partial findings and pivot intelligently.",
    distractorRationales: {
      A: "Incorrect (DA-6): Masking a 503 failure as empty success silently hides missing patent families from the due-diligence report.",
      B: "Incorrect (DA-6): Nuclear workflow termination throws away completed work from all three healthy sibling workers.",
      C: "Correct: Structured error envelopes preserve partial findings and give the coordinator explicit recovery levers.",
      D: "Incorrect (DA-5): Raw stack traces waste context without structured partial_results or fallback alternatives.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-ERR-01",
      B: "MIS-ERR-01",
      D: "MIS-ERR-01",
    },
    primaryConceptId: "d5.errors.structured_subagent_propagation",
    secondaryConceptIds: ["d5.errors.graceful_degradation_vs_suppression"],
    taskStatementId: "5.3",
    examDomain: "D5",
    sourceRefs: [
      "https://www.anthropic.com/engineering/multi-agent-research-system",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-test-5-3-02",
    correctOption: "D",
    winningRationale:
      "An empty list from a successful query means 'no matches exist,' whereas a timeout means 'status unknown.' Distinguishing access failures from valid empty results via explicit status fields prevents dangerous false clearances.",
    distractorRationales: {
      A: "Incorrect (DA-6): Logging locally while returning { matches: [] } still tells the coordinator the entity is cleared.",
      B: "Incorrect (DA-6): Treating valid empty queries as fatal crashes halts every clean shipment screening.",
      C: "Incorrect (DA-2): Blindly retrying legitimate zero-match responses wastes latency and quota without fixing masked timeouts.",
      D: "Correct: Explicit status discrimination cleanly separates valid empty results from retryable or unrecoverable access failures.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-ERR-01",
      B: "MIS-ERR-01",
      C: "MIS-ERR-01",
    },
    primaryConceptId: "d5.errors.graceful_degradation_vs_suppression",
    secondaryConceptIds: ["d5.errors.structured_subagent_propagation"],
    taskStatementId: "5.3",
    examDomain: "D5",
    sourceRefs: [
      "https://www.anthropic.com/engineering/multi-agent-research-system",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-test-5-3-03",
    correctOption: "A",
    winningRationale:
      "Resilient multi-agent systems absorb transient blips with local subagent retries, propagate only unrecoverable structured errors with partial results, and synthesize completed sibling datasets gracefully rather than crashing the whole job or hiding gaps.",
    distractorRationales: {
      A: "Correct: Local transient retry + structured propagation + graceful partial synthesis handles both short blips and sustained outages.",
      B: "Incorrect (DA-6): Removing timeouts hangs the entire orchestration pipeline indefinitely during real outages.",
      C: "Incorrect (DA-6): Permanently dropping a critical regional feed blinds future briefings to real port disruptions.",
      D: "Incorrect (DA-6): Silently catching and omitting failed workers conceals coverage gaps from readers.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      B: "MIS-ERR-01",
      C: "MIS-ERR-01",
      D: "MIS-ERR-01",
    },
    primaryConceptId: "d5.errors.graceful_degradation_vs_suppression",
    secondaryConceptIds: ["d5.errors.synthesis_coverage_annotations"],
    taskStatementId: "5.3",
    examDomain: "D5",
    sourceRefs: [
      "https://www.anthropic.com/engineering/multi-agent-research-system",
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-test-5-3-04",
    correctOption: "B",
    winningRationale:
      "Final synthesis reports must transparently communicate epistemic coverage: highlighting sections backed by complete worker outputs alongside explicit coverage-gap annotations identifying which source was unavailable.",
    distractorRationales: {
      A: "Incorrect (DA-6): Omitting the zoning outage misleads planners into assuming zoning compliance was verified.",
      B: "Correct: Coverage annotations separate well-supported conclusions from unavailable-source gaps honestly.",
      C: "Incorrect (DA-5): Substituting unverified generic assumptions fabricates municipal zoning facts that were never checked.",
      D: "Incorrect (DA-6): Withholding all completed analysis discards high-value verified work during scheduled maintenance.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-ERR-01",
      C: "MIS-ERR-01",
      D: "MIS-ERR-01",
    },
    primaryConceptId: "d5.errors.synthesis_coverage_annotations",
    secondaryConceptIds: ["d5.errors.structured_subagent_propagation"],
    taskStatementId: "5.3",
    examDomain: "D5",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://www.anthropic.com/engineering/multi-agent-research-system",
    ],
    verifiedAt: "2026-12-22",
  },
];
