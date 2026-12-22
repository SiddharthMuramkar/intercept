import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-1-2-01",
    pool: "test",
    lessonId: "lesson-1-2",
    scenarioId: "S3",
    scenarioBrief:
      "A maritime trade compliance platform builds a multi-agent research assistant covering vessel sanctions, port tariff schedules, and customs certificate rulings.",
    stem: "Originally, the team let each specialist subagent call peer specialists directly whenever it suspected another domain might matter. Incidents now show circular handoffs, lost timeout logs, and inconsistent final answers. Which architecture best resolves these failures?",
    options: {
      A: "Deploy an ML router microservice trained on prior queries to pick one specialist and disable follow-up calls.",
      B: "Use a hub-and-spoke coordinator owning routing, errors, observability, and synthesis; specialists report back.",
      C: "Keep peer-to-peer calls and add a prompt rule telling each specialist to pass correlation IDs and stop at two hops.",
      D: "Merge all three specialists into one agent prompt holding every tariff, sanctions, and customs tool in one list.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-1-2-02",
    pool: "test",
    lessonId: "lesson-1-2",
    scenarioId: "S3",
    scenarioBrief:
      "An energy regulatory research pipeline dispatches a docket-analysis subagent after a coordinator collects three utility rate filings and confirms an effective date window.",
    artifactExhibit: {
      title: "Coordinator Delegation Call",
      kind: "code",
      language: "typescript",
      filename: "dispatch.ts",
      content: `const docketReport = await spawnSubagent("docket-analyst", {
  prompt: "Analyze the filings gathered above using the date window we agreed on and compare against the tariff summary.",
});`,
    },
    stem: "The docket-analysis subagent repeatedly returns generic disclaimers asking which filings and dates to examine, even though the coordinator already retrieved them in earlier turns. What is the root cause and fix?",
    options: {
      A: "The docket-analyst prompt lacks few-shot examples; add five annotated regulatory comparisons to its definition.",
      B: "The coordinator hit an undocumented turn limit; increase maxTurns and retry the exact same delegation prompt.",
      C: "Switch the specialist to a larger model tier so it infers missing filings from the phrasing of the request.",
      D: "Subagents have isolated context with no shared history; pass filing excerpts, metadata, and date windows explicitly.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-1-2-03",
    pool: "test",
    lessonId: "lesson-1-2",
    scenarioId: "S3",
    scenarioBrief:
      "An actuarial research coordinator supports analysts ranging from single-stat lookups ('What is the flood deductible cap in Zone VE?') to full multi-state catastrophe exposure briefings.",
    stem: "Today the coordinator unconditionally runs all five research subagents (hazards, statutes, claims, reinsurers, synthesis) on every query, inflating latency and cost on simple lookups. How should the coordinator adjust dispatch?",
    options: {
      A: "Dispatch subagents dynamically by query complexity—single specialist for lookups, fan-out for broad briefings.",
      B: "Run all five subagents sequentially one per turn, stopping early when a subagent prints 'sufficient' in prose.",
      C: "Cache all five subagent outputs globally and skip specialists whenever two keywords match an earlier question.",
      D: "Keep the fixed five-subagent pipeline so every answer traverses the identical audit graph regardless of scope.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-1-2-04",
    pool: "test",
    lessonId: "lesson-1-2",
    scenarioId: "S3",
    scenarioBrief:
      "A municipal permitting research coordinator synthesizes zoning, stormwater, and fire-code constraints for mixed-use building proposals.",
    artifactExhibit: {
      title: "Coordinator Subtask Plan (Trace Log)",
      kind: "log",
      filename: "coordinator-trace.log",
      content: `[coord] assigned subagent_1: "Review setback rules for Parcel 14B"
[coord] assigned subagent_2: "Review parking minimums and setback rules for Parcel 14B"
[synth] missing: stormwater detention, fire-lane clearance, ADA ramp grades`,
    },
    stem: "Evaluators grade the final briefing as incomplete because stormwater, fire-lane, and accessibility rules are absent, even though both spawned subagents produced accurate, well-cited findings. Where should the team intervene first?",
    options: {
      A: "Rewrite both subagent system prompts with stricter instructions demanding longer, more thorough legal citations.",
      B: "Suppress missing-section warnings in synthesis and publish whichever sections the spawned subagents completed.",
      C: "Partition full breadth across non-overlapping subtasks and add a coordinator gap check before synthesis.",
      D: "Replace the synthesis subagent with a majority-vote ensemble running three identical summarizer prompts.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
