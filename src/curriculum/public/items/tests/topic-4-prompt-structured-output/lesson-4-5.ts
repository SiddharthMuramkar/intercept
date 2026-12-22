import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-4-5-01",
    pool: "test",
    lessonId: "lesson-4-5",
    scenarioId: "S4",
    scenarioBrief:
      "A software platform runs two Claude workflows: (1) a blocking pre-merge CI security gate requiring fast feedback before merging PRs, and (2) an overnight compliance scan over 15,000 archived design docs with a next-morning deadline.",
    stem: "How should the team assign the synchronous Messages API versus the Message Batches API across these two workflows?",
    options: {
      A: "Keep the blocking PR gate synchronous; route the overnight compliance scan to Message Batches.",
      B: "Route both workflows to Message Batches since most jobs finish under their 24-hour ceiling.",
      C: "Put the blocking PR gate on Message Batches and run the 15,000-doc scan synchronously overnight.",
      D: "Put multi-turn debugging chats inside one Message Batches call so client tools pause cleanly.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-4-5-02",
    pool: "test",
    lessonId: "lesson-4-5",
    scenarioId: "S4",
    scenarioBrief:
      "A legal-ops team promises business stakeholders that submitted contract memos will be extracted within a 30-hour end-to-end SLA using the Message Batches API, allowing a 2-hour buffer for selective retries.",
    stem: "Because Message Batches carries up to a 24-hour processing window with no guaranteed latency SLA, what submission cadence ensures the worst-case turnaround stays within 30 hours?",
    options: {
      A: "Submit one batch every 24 hours because historical batch jobs usually finish in under 45 minutes.",
      B: "Submit one batch every 12 hours and assume retries complete instantaneously inside the same window.",
      C: "Submit every 4 hours (4h cadence + 24h max window + 2h retry buffer = 30h worst case).",
      D: "Submit weekly batches on Friday nights and notify stakeholders only when jobs miss Monday morning.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-4-5-03",
    pool: "test",
    lessonId: "lesson-4-5",
    scenarioId: "S6",
    scenarioBrief:
      "A batch job extracts 20,000 policy filings. When results return as a `.jsonl` file, 19,940 items show `succeeded` and 60 items fail—45 with transient errors and 15 exceeding context limits.",
    artifactExhibit: {
      title: "Current Batch Result Processor",
      kind: "code",
      language: "typescript",
      filename: "batch-consumer.ts",
      content: `const lines = parseJsonl(resultsText);
for (let i = 0; i < lines.length; i++) {
  saveExtraction(submittedDocs[i].id, lines[i].result);
}
if (lines.some((row) => row.result.type !== "succeeded")) {
  await resubmitAll(submittedDocs);
}`,
    },
    stem: "Audits uncover records saved under the wrong document IDs and massive wasted rework whenever even a few items fail. Which redesign fixes both defects?",
    options: {
      A: "Sort the submitted array alphabetically before upload so `.jsonl` output arrives in matching order.",
      B: "Keep whole-batch resubmission whenever failures exceed 1%, adding a longer sleep before re-sending.",
      C: "Retry the 15 context-exceeded filings verbatim inside a fresh batch without modifying documents.",
      D: "Match output rows by `custom_id`, and resubmit only failed `custom_id`s (chunking oversized docs).",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-4-5-04",
    pool: "test",
    lessonId: "lesson-4-5",
    scenarioId: "S6",
    scenarioBrief:
      "An analytics team has drafted a brand-new extraction prompt and schema for processing 40,000 archived quarterly reports overnight via Message Batches.",
    stem: "Which pre-submission workflow avoids waiting up to 24 hours only to discover a broken prompt instruction or ambiguous schema field across all 40,000 items?",
    options: {
      A: "Split the 40,000 reports into four 10,000-item batches immediately so feedback arrives sooner.",
      B: "Test prompt and schema on a small sync sample first, fix defects, then submit the async batch.",
      C: "Launch the full batch with extra prose asking Claude to self-report any prompt ambiguity bugs.",
      D: "Run all 40,000 reports synchronously every night to avoid managing async batch orchestration.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
