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
      A: "Tell the final writer to insert plausible bibliography links matching the memo's topic keywords.",
      B: "Append one flat list of visited URLs at the bottom without tying links to individual claims.",
      C: "Preserve structured claim-source mappings (URL, doc name, excerpt) on every claim in synthesis.",
      D: "Remove the summarizer and ask executives to inspect raw multi-megabyte HTML filings directly.",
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
      A: "Separate 'well-established' vs. 'contested' sections, keeping both values attributed with assumptions.",
      B: "Select the higher figure (42.1 GW) silently since it came from the grid operator's annual outlook.",
      C: "Average both forecasts to a single consensus figure of 40.4 GW without noting the disagreement.",
      D: "Omit peak capacity forecasting entirely until both organizations publish an agreed single figure.",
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
      A: "Sort bullets alphabetically by publisher name before passing them into the synthesis step.",
      B: "Tell synthesis to treat every higher capacity percentage as more accurate than a lower one.",
      C: "Set a fictional `enforce_temporal_consistency: true` flag inside the synthesis request body.",
      D: "Require publication or collection dates in structured outputs so synthesis reads timelines accurately.",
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
      A: "Convert all three sections—timelines and technical specs alike—into raw JSON arrays.",
      B: "Match format to content: tables for financials, prose for news, lists for tech specs.",
      C: "Force every claim across the weekly packet into single-line comma-separated strings.",
      D: "Keep uniform dense prose paragraphs and simply bold every numeric value inside them.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
