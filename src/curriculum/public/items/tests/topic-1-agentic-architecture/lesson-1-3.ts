import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-1-3-01",
    pool: "test",
    lessonId: "lesson-1-3",
    scenarioId: "S3",
    scenarioBrief:
      "A biotech literature review app configures a coordinator and two read-only specialist AgentDefinitions (patentScout and trialScout) in the Claude Agent SDK.",
    artifactExhibit: {
      title: "Coordinator Options Configuration",
      kind: "code",
      language: "typescript",
      filename: "coordinator-options.ts",
      content: `export const options = {
  allowedTools: ["Read", "WebSearch"],
  agents: {
    patentScout: { description: "Search patent families", prompt: patentBrief, tools: ["WebSearch"] },
    trialScout: { description: "Audit clinical registries", prompt: trialBrief, tools: ["WebSearch"] },
  },
};`,
    },
    stem: "The coordinator answers every complex dossier request by running dozens of WebSearch calls itself and never invokes patentScout or trialScout. What configuration defect explains this behavior under CCAR-F v1.2?",
    options: {
      A: "The subagent definitions are missing a spawnable: true boolean property inside each AgentDefinition object.",
      B: "WebSearch must be removed from the subagents' tools array before a coordinator can delegate to them.",
      C: 'The coordinator omitted "Task" from its allowedTools array, preventing it from calling the subagent spawning tool.',
      D: "The coordinator requires a separate mcp_spawn_server entry in .mcp.json to discover local AgentDefinitions.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-1-3-02",
    pool: "test",
    lessonId: "lesson-1-3",
    scenarioId: "S3",
    scenarioBrief:
      "A semiconductor supply-chain research system runs a risk-modeling subagent after two upstream scouts gather wafer-fab outage records and customs lead-time notices.",
    stem: "The risk-modeling subagent receives only a one-line bullet summary ('3 delays found') with no source URLs, dates, or original excerpts, causing its final memo to cite hallucinated dates and drop conflicting sources. How should upstream handoffs be structured?",
    options: {
      A: "Embed the complete relevant findings alongside structured source metadata (URL, publication date, record ID, and quoted excerpt) explicitly in the subagent's prompt payload.",
      B: "Instruct the risk-modeling subagent to look up the coordinator's internal chat transcript using a bash command before writing.",
      C: "Shorten the subagent prompt further and raise temperature so it synthesizes more confidently from the bullet summary.",
      D: "Blame the risk-modeling subagent's system prompt and rewrite it to forbid fabricating dates without changing the handoff payload.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-1-3-03",
    pool: "test",
    lessonId: "lesson-1-3",
    scenarioId: "S3",
    scenarioBrief:
      "A telecom regulatory coordinator needs independent checks across spectrum auction rules, roaming tariffs, and tower-zoning statutes before drafting a market-entry memo.",
    stem: "Logs show the coordinator calls Task(spectrum) on turn 1, waits 18 seconds, calls Task(roaming) on turn 2, waits 21 seconds, and calls Task(zoning) on turn 3, taking 59 seconds total. None of the three checks depend on one another. What change cuts latency cleanly?",
    options: {
      A: "Keep calling one subagent per turn, but lower each subagent's max_tokens ceiling to force shorter answers.",
      B: "Launch three completely separate coordinator processes from the user interface and concatenate their raw text responses.",
      C: "Merge spectrum, roaming, and zoning into one sequential specialist with all lookup tools combined.",
      D: "Emit all three independent Task tool calls together inside a single coordinator turn so they execute concurrently in parallel.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-1-3-04",
    pool: "test",
    lessonId: "lesson-1-3",
    scenarioId: "S3",
    scenarioBrief:
      "A materials-science research team delegates battery-electrolyte literature sweeps to an isolated subagent.",
    stem: "Currently the coordinator prompt dictates a rigid 9-step click-by-click search script naming exact query strings and stop counts. Whenever databases use alternate chemical nomenclature, the subagent returns empty briefs. What delegation style improves recall?",
    options: {
      A: "Add twenty more hardcoded synonym query strings to the fixed 9-step script and require exact step-number tracking.",
      B: "Specify the research goal, scope boundaries, expected output schema, and source-quality criteria so the subagent can adapt its search strategy dynamically.",
      C: "Track step-completion rate as a 1-to-10 self-reported confidence score and accept any run reporting 8 or higher.",
      D: "Force the subagent to terminate after exactly 3 tool calls to prevent wasted queries on alternate names.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
