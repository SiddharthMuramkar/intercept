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
      A: "Each AgentDefinition is missing a spawnable: true boolean property required for coordinator delegation.",
      B: "WebSearch must be removed from both subagents' tools arrays before a coordinator is permitted to invoke them.",
      C: 'The coordinator omitted "Task" from its allowedTools array, preventing calls to the subagent tool.',
      D: "The coordinator needs a separate mcp_spawn_server entry inside .mcp.json to discover local AgentDefinitions.",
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
      A: "Pass full findings with URL, publication date, record ID, and quoted excerpt explicitly in the prompt.",
      B: "Tell the risk-modeling subagent to read the coordinator's internal chat transcript via bash before drafting.",
      C: "Shorten the handoff prompt further and raise temperature so it synthesizes more decisively from the summary.",
      D: "Rewrite the subagent system prompt to forbid fabricated dates without changing the terse handoff payload.",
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
      A: "Keep calling one subagent per turn, lowering each worker's max_tokens cap to encourage shorter answers.",
      B: "Launch three separate coordinator processes from the UI and concatenate their raw text memos afterward.",
      C: "Merge spectrum, roaming, and zoning checks into one sequential specialist holding every lookup tool.",
      D: "Emit all three independent Task tool calls in one coordinator turn so they run concurrently in parallel.",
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
      A: "Add twenty hardcoded synonym queries to the 9-step script and enforce exact step-number tracking.",
      B: "Specify goal, scope boundaries, output schema, and source-quality criteria so the subagent adapts queries.",
      C: "Track step completion via a 1–10 self-reported confidence score and accept runs reporting 8 or higher.",
      D: "Force termination after exactly three tool calls to stop wasted queries across alternate chemical names.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
