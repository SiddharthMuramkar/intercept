import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-5-6-01",
    pool: "test",
    lessonId: "lesson-5-6",
    scenarioId: "S3",
    scenarioBrief:
      "A municipal water-utility research system passes engineering findings from three discovery subagents through an intermediate summarizer before producing an executive board memo.",
    stem: "By the final memo, statements about lead-pipe replacement costs still read smoothly, but source URLs, report names, and supporting excerpts have disappeared completely. What design fixes this provenance loss?",
    options: {
      A: "Tell the final writer to insert plausible bibliography references at the bottom matching the topic keywords.",
      B: "Ask the intermediate summarizer to append a single flat list of all visited URLs at the end without mapping them to specific claims.",
      C: "Require subagents to output structured claim-source mappings (source URLs, document names, relevant excerpts) and have the synthesis agent preserve and merge those mappings on every claim.",
      D: "Remove the intermediate summarizer and ask the executive reader to inspect raw multi-megabyte HTML pages directly.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-5-6-02",
    pool: "test",
    lessonId: "lesson-5-6",
    scenarioId: "S3",
    scenarioBrief:
      "A regional energy-planning research agent compares two credible 2026 filings forecasting 2027 summer peak capacity.",
    artifactExhibit: {
      title: "Credible Conflicting Source Extracts",
      kind: "markdown",
      content: `- **ISO Annual Outlook (2026-09-02):** "Baseline 2027 summer peak capacity reaches **42.1 GW** assuming committed solar interconnections."
- **State Regulator Brief (2026-09-18):** "Delayed substation upgrades reduce firm 2027 peak capacity to **38.7 GW**."`,
    },
    stem: "How should the synthesis report handle this disagreement?",
    options: {
      A: "Structure the report with explicit 'well-established' vs. 'contested' sections, keeping both conflicting values explicitly annotated with source attribution and methodological assumptions.",
      B: "Select the higher figure (42.1 GW) silently because it appeared in the primary grid operator's annual outlook.",
      C: "Average the two forecasts into a single consensus figure of 40.4 GW without mentioning the disagreement.",
      D: "Omit peak capacity forecasting entirely from the final report until both organizations publish an agreed number.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-5-6-03",
    pool: "test",
    lessonId: "lesson-5-6",
    scenarioId: "S3",
    scenarioBrief:
      "A biotech manufacturing capacity briefing synthesizes industry bulletins from multiple years. One bulletin reports '11.4% spare reserve capacity' and another reports '16.8% spare reserve capacity'.",
    stem: "The coordinator mistakenly flags these as an unresolved factual contradiction when in reality one came from early 2025 (before new facility commissioning) and the other from late 2026. What schema requirement prevents this misinterpretation?",
    options: {
      A: "Sort bullets alphabetically by publisher name before passing them into synthesis.",
      B: "Instruct the synthesis prompt to assume every higher percentage is always more accurate than a lower one.",
      C: "Enable a fictional parameter `enforce_temporal_consistency: true` inside the synthesis request body.",
      D: "Require subagents to include explicit publication or data-collection dates in their structured outputs so downstream synthesis interprets temporal changes accurately.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-5-6-04",
    pool: "test",
    lessonId: "lesson-5-6",
    scenarioId: "S3",
    scenarioBrief:
      "A municipal bond oversight agent compiles weekly synthesis packets combining quarterly debt-service financials, chronological news coverage of council hearings, and technical bridge-sensor relay specifications.",
    stem: "Currently, the synthesis agent converts all three content types into uniform dense narrative paragraphs, making financial comparisons hard to scan and hiding engineering specs. What output guideline resolves this?",
    options: {
      A: "Convert all three sections—including hearing timelines and technical specs—into raw JSON arrays.",
      B: "Match synthesis output format to content type: render financial metrics as tables, narrative news developments as prose, and technical findings as structured lists.",
      C: "Force every claim across the packet into single-line comma-separated strings for compactness.",
      D: "Keep uniform dense prose paragraphs but add bold styling to every numeric value.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
