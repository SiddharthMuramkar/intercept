import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-2-3-01",
    pool: "test",
    lessonId: "lesson-2-3",
    scenarioId: "S3",
    scenarioBrief:
      "A multi-agent research platform currently attaches all 18 platform tools—including web search, file writes, CRM updates, and citation checks—to every subagent regardless of role.",
    stem: "The synthesis subagent keeps issuing redundant web searches instead of assembling existing evidence, and selection errors climbed after new tools launched. What change fixes both issues?",
    options: {
      A: "Keep all 18 tools attached to every agent and append a bold warning telling the synthesis agent never to touch search tools.",
      B: "Randomize the order of the 18 tool definitions on each turn so no single tool sits in a biased top position.",
      C: "Add two more summary wrapper tools bringing the catalog to 20 so the synthesis agent has extra phrasing choices.",
      D: "Restrict each subagent to the 4–5 tools required for its role so cross-role misuse and decision complexity drop sharply.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-2-3-02",
    pool: "test",
    lessonId: "lesson-2-3",
    scenarioId: "S6",
    scenarioBrief:
      "A compliance review agent needs to inspect approved policy PDFs hosted in an internal document store but currently holds a generic fetch_url tool capable of requesting any arbitrary host.",
    stem: "Which tool-interface adjustment best enforces role boundaries and reduces accidental off-domain requests?",
    options: {
      A: "Keep fetch_url exposed globally and run an optional post-turn audit log script that reviews fetched hosts once per week.",
      B: "Add a boolean allow_internal_only flag defaulting to false inside fetch_url and remind the model to flip it in prompts.",
      C: "Replace generic fetch_url with load_document validating approved document identifiers server-side.",
      D: "Instruct the model via few-shot examples to reject suspicious URLs in prose before deciding whether to invoke fetch_url.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-2-3-03",
    pool: "test",
    lessonId: "lesson-2-3",
    scenarioId: "S3",
    scenarioBrief:
      "In a coordinator-subagent research workflow, the synthesis agent frequently needs to double-check a single inline citation against an already-fetched source snippet, while full new investigations remain the coordinator's job.",
    stem: "Routing every single-claim check back through the coordinator adds heavy round-trip overhead. What distribution pattern balances speed and specialization?",
    options: {
      A: "Grant the synthesis agent unrestricted web search and crawler tools so it handles every verification gap completely alone.",
      B: "Give synthesis a narrow verify_fact tool for quick checks and route complex gaps to the coordinator.",
      C: "Eliminate the coordinator altogether and merge research, verification, and drafting into one monolithic 18-tool agent loop.",
      D: "Disable citation checking inside the synthesis phase so the agent writes faster drafts without verifying factual claims.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-2-3-04",
    pool: "test",
    lessonId: "lesson-2-3",
    scenarioId: "S6",
    scenarioBrief:
      "An extraction pipeline using a model that supports forced tool_choice must always run extract_metadata as the first turn before selecting enrichment tools, and must never reply with plain conversational text instead of invoking a tool.",
    stem: "Under CCAR-F v1.2 tool_choice semantics, which configuration guarantees extract_metadata runs first and then guarantees some tool runs on subsequent turns?",
    options: {
      A: "Set forced named tool selection for extract_metadata on turn one, then switch to tool_choice 'any' when a tool call is required.",
      B: "Leave tool_choice set to 'auto' on every turn and append a polite reminder asking the model to start with metadata.",
      C: "Set tool_choice to 'none' on turn one so the model plans metadata fields in prose before calling enrichment tools later.",
      D: "Send tool_choice 'any' on turn one without naming extract_metadata and retry whenever the model chooses an enrichment tool.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
