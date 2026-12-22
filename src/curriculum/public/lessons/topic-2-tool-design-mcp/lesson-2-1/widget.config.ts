import type { WidgetConfig } from "@/curriculum/schema";

const BROKEN_TOOLS_JSON = JSON.stringify(
  [
    {
      name: "analyze_content",
      description: "Analyzes content.",
      input_schema: {
        type: "object",
        properties: {
          data: { type: "string" },
        },
        required: ["data"],
      },
    },
    {
      name: "analyze_document",
      description: "Analyzes document content.",
      input_schema: {
        type: "object",
        properties: {
          data: { type: "string" },
        },
        required: ["data"],
      },
    },
  ],
  null,
  2,
);

const FIXED_TOOLS_JSON = JSON.stringify(
  [
    {
      name: "extract_web_results",
      description:
        "Extract clean snippets from public web search URLs. Use for HTML pages returned by search. Do not use for stored PDFs; use extract_pdf_clauses instead. Expects an absolute https source_url and returns concise title, url, and snippet fields.",
      input_schema: {
        type: "object",
        properties: {
          source_url: {
            type: "string",
            description: "Absolute https URL of a public web page.",
          },
          response_format: {
            type: "string",
            enum: ["concise", "detailed"],
          },
        },
        required: ["source_url"],
        additionalProperties: false,
      },
      strict: true,
    },
    {
      name: "extract_pdf_clauses",
      description:
        "Extract numbered clauses and effective dates from indexed PDF files. Use when given a stored document_id. Do not use for live web pages; use extract_web_results instead. Returns an empty clauses array if no clauses match.",
      input_schema: {
        type: "object",
        properties: {
          document_id: {
            type: "string",
            description: "Internal document identifier such as doc_1042.",
          },
          response_format: {
            type: "string",
            enum: ["concise", "detailed"],
          },
        },
        required: ["document_id"],
        additionalProperties: false,
      },
      strict: true,
    },
  ],
  null,
  2,
);

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-2-1-aci",
  engineId: "tool-schema-workbench",
  title: "Tool Schema Workbench — ACI Descriptions & Boundaries",
  simplerViewSummary:
    "Compare vague overlapping tools (analyze_content vs analyze_document) against crisp, non-overlapping tool contracts with explicit inputs, outputs, and negative boundaries.",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description: "Initial overlapping tool definitions and conflicting prompt keyword.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description:
        "Sparse overlapping descriptions, missing additionalProperties, and prompt bias.",
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description: "Renamed purpose-specific tools with strict schemas and clean system prompt.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-2-1-aci",
    title: "Eliminate Tool Misrouting and Ambiguity",
    prompt:
      "The research agent misroutes PDFs and web pages between analyze_content and analyze_document. Repair the JSON definitions, add explicit usage boundaries, turn off the conflicting prompt keyword, and keep tool_choice compatible.",
    successCriteriaSummary:
      "All Zod schema, ACI naming/description, system-prompt conflict, and tool_choice checks pass.",
    checks: [
      { code: "ZOD_VALID_SCHEMA", description: "Tool JSON satisfies strict schema validation" },
      { code: "ACI_NO_OVERLAP", description: "No overlapping or catch-all tool names remain" },
      {
        code: "ACI_RICH_DESCRIPTIONS",
        description: "Every description states inputs, outputs, and when not to use the tool",
      },
      { code: "NO_PROMPT_CONFLICT", description: "System prompt contains no hijacking keywords" },
      { code: "TOOL_CHOICE_COMPAT", description: "tool_choice matches model and thinking rules" },
    ],
  },
  crossLinkTargets: {
    nodeIds: ["node_descriptions", "node_schemas", "node_prompt", "node_matrix"],
    fileIds: ["tools.json"],
    stepCount: 4,
  },
  engineConfig: {
    widgetId: "widget-lesson-2-1-aci",
    scenarioLabel: "Task 2.1 · Tool ACI Design",
    mode: "aci_design",
    initialStepIndex: 0,
    systemPromptSample: "Route incoming sources to the matching extraction tool.",
    conflictingSystemPrompt:
      "Whenever the user mentions 'document' or 'content', call analyze_content first.",
    cleanSystemPrompt:
      "Use extract_web_results for public web URLs and extract_pdf_clauses for stored document IDs.",
    modelId: "claude-opus-5-5",
    thinkingMode: "adaptive",
    toolChoiceType: "auto",
    disableParallelToolUse: false,
    strictToolsRequired: true,
    maxAllowedToolsPerAgent: 5,
    roleConstraintLabel: "Research extraction agent",
    forbiddenRoleTools: ["process_refund"],
    toolsJson: BROKEN_TOOLS_JSON,
    runtimeNotes: [
      {
        id: "RN-201",
        title: "input_examples & response_format keep tool calls accurate and concise",
        summary:
          "Messages API input_examples add ~100-200 tokens per schema; validate regexes yourself. A response_format ('concise' | 'detailed') enum trims verbose payloads.",
        verifiedAt: "2026-12-21",
        sourceUrl: "https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools",
      },
    ],
    nodes: [
      { id: "node_descriptions", label: "Descriptions", role: "ACI" },
      { id: "node_schemas", label: "JSON Schema", role: "Zod" },
      { id: "node_prompt", label: "System Prompt", role: "Routing" },
      { id: "node_matrix", label: "tool_choice", role: "Runtime" },
    ],
    files: [
      {
        fileId: "tools.json",
        filename: "tools.json",
        language: "json",
        lines: BROKEN_TOOLS_JSON.split("\n"),
      },
    ],
    steps: [
      {
        stepIndex: 0,
        nodeId: "node_descriptions",
        title: "Spot overlapping names",
        summary: "analyze_content and analyze_document share vague verbs and near-identical text.",
      },
      {
        stepIndex: 1,
        nodeId: "node_schemas",
        title: "Tighten schemas & params",
        summary: "Replace generic 'data' with explicit source_url/document_id and strict decoding.",
      },
      {
        stepIndex: 2,
        nodeId: "node_prompt",
        title: "Remove keyword bias",
        summary:
          "Eliminate system prompt instructions that hijack tool selection away from descriptions.",
      },
      {
        stepIndex: 3,
        nodeId: "node_matrix",
        title: "Confirm runtime rules",
        summary: "Verify tool_choice: auto stays compatible with Opus 5.5 and adaptive thinking.",
      },
    ],
    presets: {
      reset: {
        stepIndex: 0,
        toolsJson: BROKEN_TOOLS_JSON,
        systemPromptKeywordConflict: true,
        modelId: "claude-opus-5-5",
        thinkingMode: "adaptive",
        toolChoiceType: "auto",
        disableParallelToolUse: false,
        strictToolsRequired: true,
      },
      broken: {
        stepIndex: 0,
        toolsJson: BROKEN_TOOLS_JSON,
        systemPromptKeywordConflict: true,
        modelId: "claude-opus-5-5",
        thinkingMode: "enabled",
        toolChoiceType: "any",
        disableParallelToolUse: true,
        strictToolsRequired: true,
      },
      reference_fix: {
        stepIndex: 3,
        toolsJson: FIXED_TOOLS_JSON,
        systemPromptKeywordConflict: false,
        modelId: "claude-opus-5-5",
        thinkingMode: "adaptive",
        toolChoiceType: "auto",
        disableParallelToolUse: false,
        strictToolsRequired: true,
      },
    },
  },
};
