import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-5-3-01",
    pool: "test",
    lessonId: "lesson-5-3",
    scenarioId: "S3",
    scenarioBrief:
      "A pharmaceutical due-diligence coordinator spawns four specialized research subagents to inspect clinical trials, formulation patents, recall ledgers, and regional filings.",
    stem: "When the patent subagent hits an HTTP 503 after retrieving 3 of 8 patent families and exhausting local retries, it currently returns the plain string 'patent lookup failed'. How should that payload be redesigned?",
    options: {
      A: "Return an empty findings array with status 'ok' so the coordinator proceeds smoothly without error handling branches.",
      B: "Throw an uncaught exception that cancels the other three sibling subagents immediately to keep the report consistent.",
      C: "Return structured error context containing failure_type, attempted_query, partial_results (the 3 retrieved families), and suggested alternative approaches so the coordinator can recover intelligently.",
      D: "Return a full raw stack trace string wrapped in prose so the coordinator guesses whether retrying helps.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-5-3-02",
    pool: "test",
    lessonId: "lesson-5-3",
    scenarioId: "S3",
    scenarioBrief:
      "A trade-compliance multi-agent system checks export-control lists via a screening subagent alongside corporate ownership and tariff subagents.",
    artifactExhibit: {
      title: "Current Screening Subagent Return Paths",
      kind: "code",
      language: "typescript",
      filename: "sanctions-worker.ts",
      content: `try {
  const hits = await sanctionsApi.search(entityName);
  return { matches: hits }; // [] when genuinely cleared
} catch {
  return { matches: [] }; // [] also returned on timeout!
}`,
    },
    stem: "During a 20-minute upstream timeout, the coordinator reports 'Zero sanctions matches found—cleared for shipment.' What root architectural fix prevents this?",
    options: {
      A: "Log the exception to console.error while continuing to return { matches: [] } so the coordinator schema stays unchanged.",
      B: "Treat every empty array returned by the screening subagent as an automatic fatal pipeline crash requiring manual restart.",
      C: "Add a retry loop inside the coordinator that blindly repeats every query returning zero items five times.",
      D: "Distinguish access failures (timeouts/5xx needing retry or coverage-gap reporting) from valid empty results (successful queries with zero matches) via an explicit status discriminator.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-5-3-03",
    pool: "test",
    lessonId: "lesson-5-3",
    scenarioId: "S3",
    scenarioBrief:
      "A semiconductor supply-chain research platform runs five parallel regional workers to assemble weekly disruption briefs.",
    stem: "One worker querying a regional port feed occasionally experiences 2-second blips and once suffered a 3-hour outage. Currently, any single worker error aborts the entire weekly briefing, discarding four completed regional datasets. What strategy solves both transient and sustained faults?",
    options: {
      A: "Implement local recovery retries inside each worker for transient failures, propagate only unrecoverable structured errors with partial results, and synthesize healthy sibling findings gracefully instead of aborting the whole workflow.",
      B: "Remove timeouts and retries entirely so workers wait indefinitely until the stalled feed responds.",
      C: "Disable the failing regional feed permanently from the briefing pipeline so future runs always succeed with four regions.",
      D: "Wrap the coordinator in a silent catch block that drops failed workers completely with zero notice in the synthesis brief.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-5-3-04",
    pool: "test",
    lessonId: "lesson-5-3",
    scenarioId: "S3",
    scenarioBrief:
      "A municipal transit capital-planning coordinator combines findings from ridership, fleet maintenance, environmental review, and zoning-archive subagents.",
    stem: "The zoning-archive endpoint is down for scheduled maintenance, while the other three workers succeed completely. How should the final synthesis briefing present the results to city planners?",
    options: {
      A: "Present the three completed domains as a comprehensive final recommendation with no mention of the missing zoning archive.",
      B: "Include explicit coverage annotations distinguishing well-supported findings (ridership, maintenance, environmental) from the zoning-archive coverage gap caused by the unavailable source.",
      C: "Fill in the zoning section using Claude's general knowledge of typical municipal transit zoning rules without labeling it unavailable.",
      D: "Refuse to emit any findings at all until all four archives return HTTP 200 synchronously.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
