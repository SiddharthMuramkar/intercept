import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-5-1-01",
    correctOption: "A",
    winningRationale:
      "Progressive summarization inevitably softens exact transactional literals into vague prose. Extracting IDs, amounts, dates, statuses, and customer expectations into a persistent, unsummarized case facts block injected on every turn preserves precision across arbitrarily long threads.",
    distractorRationales: {
      A: "Correct: Keeping exact transactional values in a pinned unsummarized case facts block isolates them from progressive summarization drift.",
      B: "Incorrect (DA-1): Longer prose summaries still re-compress exact figures on later passes and do not guarantee literal preservation.",
      C: "Incorrect (DA-1): Asking the model to double-check arithmetic cannot recover exact figures that were already erased from the summarized context.",
      D: "Incorrect (DA-7): Carrying unbounded raw chatter indefinitely degrades recall and bloats context without giving structured facts guaranteed visibility.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-CTX-01",
      C: "MIS-CTX-01",
      D: "MIS-CTX-02",
    },
    primaryConceptId: "d5.context.pinned_case_facts_block",
    secondaryConceptIds: ["d5.context.lost_in_the_middle_ordering"],
    taskStatementId: "5.1",
    examDomain: "D5",
    sourceRefs: [
      "https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents",
      "https://platform.claude.com/docs/en/build-with-claude/context-windows",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-test-5-1-02",
    correctOption: "B",
    winningRationale:
      "Projecting verbose tool outputs down to only decision-relevant fields and instructing upstream agents to emit compact structured facts, citations, and relevance scores prevents irrelevant payload sprawl from compounding inside downstream context budgets.",
    distractorRationales: {
      A: "Incorrect (DA-7): Leaving 37 irrelevant fields in context still consumes token budget and degrades attention even if the prompt asks Claude to ignore them.",
      B: "Correct: Trimming tool outputs to relevant fields and exchanging structured upstream summaries removes bloat at the source.",
      C: "Incorrect (DA-7): Reformatting unused fields into CSV trims minor syntax overhead but preserves the noisy irrelevant data and full transcripts.",
      D: "Incorrect (DA-2): Adding an extra agent just to reformat bloated transcripts wastes latency and tokens without dropping unnecessary content.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CTX-02",
      C: "MIS-CTX-02",
      D: "MIS-CTX-02",
    },
    primaryConceptId: "d5.context.tool_output_trimming_and_summaries",
    secondaryConceptIds: ["d5.context.sliding_windows_and_tool_overhead"],
    taskStatementId: "5.1",
    examDomain: "D5",
    sourceRefs: [
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/manage-tool-context",
      "https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-test-5-1-03",
    correctOption: "C",
    winningRationale:
      "Models exhibit the 'lost in the middle' effect—recalling information at the beginning and end of long inputs more reliably than middle sections. Placing key findings summaries at the start and organizing details with explicit section headers directly counters position decay.",
    distractorRationales: {
      A: "Incorrect (DA-7): Tripling every report explodes token volume and deepens context dilution rather than fixing position prominence.",
      B: "Incorrect (DA-4): Raising output limits changes generation length, not input recall across middle positions of the prompt.",
      C: "Correct: Front-loading key findings summaries with explicit section headers puts critical evidence in high-recall positions.",
      D: "Incorrect (DA-4): Random shuffling merely moves which directive gets buried in the middle on each run instead of protecting all findings.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-CTX-02",
      B: "MIS-CTX-02",
      D: "MIS-CTX-02",
    },
    primaryConceptId: "d5.context.lost_in_the_middle_ordering",
    secondaryConceptIds: ["d5.context.pinned_case_facts_block"],
    taskStatementId: "5.1",
    examDomain: "D5",
    sourceRefs: [
      "https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-test-5-1-04",
    correctOption: "D",
    winningRationale:
      "CCAR-F v1.2 Task 5.1 explicitly highlights budgeting the context consumed by tool definitions alongside sliding windows over conversation history and retrieved results. Scoping tools to the task-relevant subset and bounding history/retrievals with sliding windows—paired with pinned case facts—solves both bloat sources without losing critical facts.",
    distractorRationales: {
      A: "Incorrect (DA-7): Retaining 62 unrelated tool schemas preserves the 40K-token fixed tax on every turn while vague summaries lose exact billing values.",
      B: "Incorrect (DA-2): Fine-tuning a custom model is out-of-scope over-engineering that ignores the architectural context-budget defect.",
      C: "Incorrect (DA-6): Wiping history after two turns with no pinned case facts breaks conversational coherence and drops dispute details.",
      D: "Correct: Scoping tool definitions plus sliding windows over history and retrieved docs (backed by pinned case facts) bounds context cleanly while keeping precision intact.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      A: "MIS-CTX-02",
      B: "MIS-CTX-02",
      C: "MIS-CTX-01",
    },
    allowOutOfScopeDistractor: {
      options: ["B"],
      section17TopicIds: [1],
      reason:
        "Fine-tuning is included strictly as a wrong-answer over-engineering distractor (DA-2); the right answer is architectural scoping and sliding windows.",
    },
    primaryConceptId: "d5.context.sliding_windows_and_tool_overhead",
    secondaryConceptIds: ["d5.context.tool_output_trimming_and_summaries"],
    taskStatementId: "5.1",
    examDomain: "D5",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/manage-tool-context",
    ],
    verifiedAt: "2026-12-22",
  },
];
