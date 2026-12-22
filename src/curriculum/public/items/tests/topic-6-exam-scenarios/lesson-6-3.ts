import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-6-3-01",
    pool: "test",
    lessonId: "lesson-6-3",
    scenarioId: "S3",
    scenarioBrief:
      "A biotech intelligence team builds a multi-agent research coordinator on the Claude Agent SDK with isolated subagents for patent families, clinical trials, and cited brief synthesis.",
    artifactExhibit: {
      title: "Coordinator Spawning Config",
      kind: "code",
      language: "typescript",
      filename: "coordinator.ts",
      content: `export const options = {
  allowedTools: ["search_patents", "search_trials"],
  agents: {
    patentScout: { description: "Patent claims", prompt: "Follow steps 1-9 verbatim", tools: ["search_patents"] },
    trialScout: { description: "Phase III registry", prompt: "Follow steps 1-8 verbatim", tools: ["search_trials"] },
    writer: { description: "Brief writer", prompt: "Write report using earlier chat", tools: [] },
  },
};`,
    },
    stem: "Subagents never launch, calls run serially when forced manually, and the synthesis writer omits cited patent numbers. Which change repairs all three defects?",
    options: {
      A: "Keep coordinator allowedTools unchanged, run patentScout and trialScout on alternating turns, and shorten writer prompts so they stay under three lines of instructions.",
      B: "Grant writer full patent and trial search tools so it can re-run every database query from scratch instead of receiving structured findings from upstream subagents.",
      C: 'Add "Task" to coordinator allowedTools, emit independent Task calls in one parallel turn with goal-oriented prompts, and pass complete cited payloads explicitly to writer.',
      D: "Append a sentence informing writer that it automatically inherits full coordinator transcript memory, while retaining step-by-step scripts for both scout specialists.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-6-3-02",
    pool: "test",
    lessonId: "lesson-6-3",
    scenarioId: "S3",
    scenarioBrief:
      "An energy-market research pipeline answers queries ranging from simple single-metric lookups to broad comparative regulatory reviews across 12 European grid operators.",
    stem: "Today the coordinator always runs all six specialists on identical overlapping prompts, doubling latency on simple questions and missing two grid operators on broad reviews. Which orchestration redesign fixes this?",
    options: {
      A: "Keep all six specialists active on every query to maximize safety, and give each specialist the exact same broad prompt so duplicate hits cancel out random omissions.",
      B: "Add a seventh peer coordinator agent that exchanges unstructured chat directly with subagents without tracking which operators have already been investigated.",
      C: "Collapse the entire research pipeline into a single monolithic prompt with no subagents so latency drops even when evaluating twelve multi-document regulators.",
      D: "Dispatch specialists dynamically by query complexity, assign non-overlapping breadth partitions, and let the hub coordinator inspect gaps for targeted follow-ups.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-6-3-03",
    pool: "test",
    lessonId: "lesson-6-3",
    scenarioId: "S3",
    scenarioBrief:
      "During a quarterly semiconductor supply-chain report, the customs-data subagent hits a gateway timeout while the SEC-filings and news subagents return verified, dated findings.",
    stem: "When customs retrieval fails, returning 'no findings' hides a blind spot, while aborting the entire job discards valid research. Which error-propagation strategy satisfies production reliability?",
    options: {
      A: "Return structured errorCategory, isRetryable, attempted query, and partial findings so the coordinator retries transient faults and annotates coverage gaps clearly.",
      B: "Convert the gateway timeout into an empty findings list with isError: false so the synthesis writer completes smoothly and treats customs risk as negligible.",
      C: "Abort the entire research run immediately on any single subagent timeout and discard verified SEC-filings and news results until all three branches succeed together.",
      D: "Return a single generic string saying 'source unavailable' without query metadata or errorCategory, leaving the coordinator to guess whether retrying might succeed.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-6-3-04",
    pool: "test",
    lessonId: "lesson-6-3",
    scenarioId: "S3",
    scenarioBrief:
      "A synthesis subagent receives two credible sources on industrial heat-pump adoption: a 2024 trade survey reporting 18% penetration and a Q3 2026 utility filing reporting 27% penetration.",
    stem: "Dropping citations or averaging both figures into 22.5% misleads policy executives. How should the research pipeline structure and render these competing findings?",
    options: {
      A: "Select the higher 27% number silently and discard the 2024 trade survey before synthesis so executives read a single decisive headline statistic with zero ambiguity.",
      B: "Keep claim-source URLs, excerpts, and publication dates, presenting both figures side by side in well-established versus contested sections with temporal context.",
      C: "Average the two credible figures to 22.5% and omit exact collection dates so the executive brief presents a balanced midpoint without requiring source inspection.",
      D: "Strip original URLs and verbatim excerpts during handoff and attach only one plain bibliography list at the bottom without linking individual claims to their sources.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
