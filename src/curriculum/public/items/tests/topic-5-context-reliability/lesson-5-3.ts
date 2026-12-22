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
      A: "Return empty findings with status 'ok' so coordination skips error-handling branches cleanly.",
      B: "Throw an uncaught error cancelling all three healthy sibling workers to keep reports uniform.",
      C: "Return structured failure_type, attempted_query, partial_results, and suggested alternatives.",
      D: "Return a full raw stack trace in prose so the coordinator infers whether retrying helps.",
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
      A: "Log the exception to console.error while still returning { matches: [] } to keep schemas intact.",
      B: "Treat every empty array from screening as a fatal pipeline crash requiring manual restart.",
      C: "Add a coordinator retry loop repeating every zero-match query five times automatically.",
      D: "Separate access failures from valid empty results via an explicit status discriminator.",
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
      A: "Retry transiently inside workers, pass structured errors with partial results, degrade gracefully.",
      B: "Remove timeouts and retries entirely so workers block indefinitely until stalled feeds recover.",
      C: "Disable the flaky regional feed permanently so weekly runs succeed with only four regions.",
      D: "Wrap coordination in a silent catch dropping failed workers with no notice in the brief.",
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
      A: "Present the three completed domains as a final brief with no note on the missing zoning archive.",
      B: "Annotate well-supported sections separately from the zoning-archive gap due to the unavailable source.",
      C: "Fill zoning from general transit knowledge without marking the archive unavailable to planners.",
      D: "Refuse to publish any completed domain findings until all four archives return HTTP 200 together.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
