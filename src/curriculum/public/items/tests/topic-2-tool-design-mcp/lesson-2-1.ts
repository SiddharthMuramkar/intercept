import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-2-1-01",
    pool: "test",
    lessonId: "lesson-2-1",
    scenarioId: "S3",
    scenarioBrief:
      "A competitive-intelligence research agent exposes two MCP tools, inspect_page and inspect_file, whose descriptions both read 'Reads and summarizes input text for further processing.'",
    stem: "Telemetry shows the agent calls inspect_page on stored PDF memos nearly half the time. Which remediation resolves the misrouting at its root?",
    options: {
      A: "Deploy a separate keyword-matching router in front of the agent that inspects nouns in the user query before exposing either tool.",
      B: "Expand both descriptions with expected input formats, return shapes, concrete examples, and explicit notes stating when not to use each tool.",
      C: "Repeat the tool name three times inside each JSON schema property description while keeping the top-level summary unchanged.",
      D: "Raise the orchestrator retry budget so the agent automatically calls the second tool whenever the first call produces low-quality text.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-2-1-02",
    pool: "test",
    lessonId: "lesson-2-1",
    scenarioId: "S6",
    scenarioBrief:
      "A legal-operations workflow currently ships a single catch-all tool named process_contract that extracts dates, summarizes obligations, or verifies claims depending on an untyped mode string.",
    artifactExhibit: {
      title: "Current Catch-All Tool Definition",
      kind: "code",
      language: "json",
      filename: "tools.json",
      content: `{
  "name": "process_contract",
  "description": "Processes contracts for extraction, summaries, or claim checks.",
  "input_schema": {
    "type": "object",
    "properties": { "data": { "type": "string" }, "mode": { "type": "string" } }
  }
}`,
    },
    stem: "Evaluations show frequent confusion across extraction, summary, and verification runs. Which refactoring best improves tool selection reliability?",
    options: {
      A: "Keep the single process_contract endpoint and instruct the model to read a 400-word markdown manual appended to the mode parameter.",
      B: "Add an extra free-text notes parameter so the model can explain its intended workflow before invoking the shared generic endpoint.",
      C: "Replace the JSON schema with an unconstrained raw payload field so the backend can infer which contract operation to execute.",
      D: "Split process_contract into extract_contract_dates, summarize_obligations, and verify_clause_claim with typed schemas.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-2-1-03",
    pool: "test",
    lessonId: "lesson-2-1",
    scenarioId: "S3",
    scenarioBrief:
      "After rewriting MCP tool descriptions to cleanly separate extract_web_results from extract_pdf_clauses, a team notices the agent still routes PDF uploads to extract_web_results whenever prompts include the word 'report.'",
    stem: "The tool definitions are distinct and non-overlapping. Where should the team look next to eliminate the unwanted routing bias?",
    options: {
      A: "Audit the system prompt for keyword-sensitive instructions that associate words like 'report' directly with extract_web_results.",
      B: "Remove the description field from extract_web_results entirely so the model falls back to inferring behavior from parameter names.",
      C: "Rename every parameter on both tools to generic single-letter identifiers so token overlap between tool schemas drops to zero.",
      D: "Wrap both tools in a single batch endpoint and parse the model's plain-text prose response with regular expressions afterwards.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-2-1-04",
    pool: "test",
    lessonId: "lesson-2-1",
    scenarioId: "S1",
    scenarioBrief:
      "An internal support lookup tool currently returns raw database rows containing 14 opaque UUID columns, nested internal audit timestamps, and an ambiguous input parameter named id.",
    stem: "The agent frequently passes an order UUID where a customer UUID is expected and loses track of key status facts in long responses. Which schema and return update helps most?",
    options: {
      A: "Keep the raw row output unchanged and ask the agent to memorize a glossary mapping every UUID column index to its entity type.",
      B: "Return base64-encoded binary blobs instead of JSON objects so the tool response consumes fewer visible characters in server logs.",
      C: "Rename id to explicit customer_id, resolve opaque UUIDs to readable names, and return concise task-relevant fields with a format option.",
      D: "Drop all field names from the returned JSON array so the model reads positional column values faster during multi-turn tool loops.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
