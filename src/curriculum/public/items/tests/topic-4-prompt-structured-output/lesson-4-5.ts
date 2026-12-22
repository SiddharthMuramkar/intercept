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
      A: "Keep the blocking pre-merge CI gate on the synchronous Messages API, and route the overnight non-blocking compliance scan to the Message Batches API.",
      B: "Route both workflows to the Message Batches API because most batch jobs finish faster than their 24-hour maximum window.",
      C: "Route the blocking pre-merge gate to Message Batches and run the 15,000-doc overnight scan synchronously to avoid managing batch files.",
      D: "Place multi-turn interactive debugging sessions inside a single Message Batches request so client tool calls pause automatically.",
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
      A: "Submit one batch every 24 hours because historical jobs usually complete in under 45 minutes.",
      B: "Submit one batch every 12 hours and assume retries finish instantaneously inside the same window.",
      C: "Submit batches every 4 hours (4h cadence + 24h max processing window + 2h retry buffer = 30h worst case).",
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
      A: "Sort the submitted array alphabetically before upload so the `.jsonl` response arrives in matching order.",
      B: "Keep whole-batch resubmission whenever failures exceed 1%, but add a longer sleep before re-sending.",
      C: "Retry the 15 context-exceeded filings verbatim inside a fresh batch with no document changes.",
      D: "Correlate every output line strictly via its unique `custom_id` rather than array index, and selectively resubmit only failed `custom_id`s—chunking the 15 oversized filings before retry.",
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
      A: "Split the 40,000 reports into four parallel 10,000-item batches immediately so feedback arrives four times sooner.",
      B: "Validate and refine the prompt and schema on a small representative synchronous sample first, fix defects immediately, and then submit the full async batch.",
      C: "Skip testing on real reports and launch the full batch with extra instructions asking Claude to self-report prompt bugs.",
      D: "Run all 40,000 reports synchronously in production every night to permanently skip batch orchestration.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
