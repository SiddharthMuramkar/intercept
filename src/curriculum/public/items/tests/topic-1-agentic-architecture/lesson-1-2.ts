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
      A: "Deploy a separate ML router microservice trained on historical queries to pick a single specialist and disable follow-up calls.",
      B: "Move to a hub-and-spoke topology where a central coordinator owns routing, error handling, observability, and final synthesis, and specialists return structured findings only to the coordinator.",
      C: "Keep peer-to-peer calls but add a system-prompt rule asking each specialist to pass a correlation ID and stop after two hops.",
      D: "Merge all three specialists into one agent prompt and give it every tariff, sanctions, and customs tool in a single list.",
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
      A: "The docket-analyst subagent prompt lacks enough few-shot examples; add five annotated regulatory comparisons to its definition.",
      B: "The coordinator hit an undocumented turn limit; increase maxTurns and retry the exact same delegation call.",
      C: "The specialist should switch to a larger model tier so it can infer the missing filings from the phrasing of the prompt.",
      D: "Subagents run in isolated context without automatic access to coordinator history or sibling outputs; pass the complete filing excerpts, metadata, and date window explicitly in the subagent prompt.",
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
      A: "Select and dispatch subagents dynamically based on query complexity so simple lookups invoke only the relevant specialist while broad briefings fan out across independent tracks.",
      B: "Run the five subagents sequentially one per turn and stop early as soon as a subagent mentions the word 'sufficient'.",
      C: "Cache the output of all five subagents globally and skip calling any specialist whenever two keywords overlap with an older query.",
      D: "Keep the fixed five-subagent pipeline so every answer passes through the exact same audit graph regardless of scope.",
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
      A: "Rewrite the subagent system prompts with stricter instructions to produce longer, more thorough regulatory citations.",
      B: "Suppress missing-section warnings in the synthesizer and publish whichever sections the subagents returned.",
      C: "Fix the coordinator's decomposition so subtasks partition the full regulatory breadth without overlap, then add an iterative coordinator gap check before final synthesis.",
      D: "Replace the synthesis subagent with a majority-vote ensemble of three identical summarizers.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
