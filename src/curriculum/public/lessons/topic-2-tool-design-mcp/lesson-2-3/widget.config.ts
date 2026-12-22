import type { WidgetConfig } from "@/curriculum/schema";

const OVERLOADED_TOOLS_JSON = JSON.stringify(
  [
    {
      name: "fetch_url",
      description: "Fetch any URL from the internet.",
      input_schema: { type: "object", properties: { url: { type: "string" } }, required: ["url"] },
    },
    {
      name: "web_search",
      description: "Search the public web for news.",
      input_schema: { type: "object", properties: { q: { type: "string" } }, required: ["q"] },
    },
    {
      name: "draft_report",
      description: "Draft synthesis report.",
      input_schema: {
        type: "object",
        properties: { text: { type: "string" } },
        required: ["text"],
      },
    },
    {
      name: "verify_fact",
      description: "Verify one citation against source text.",
      input_schema: {
        type: "object",
        properties: { claim: { type: "string" } },
        required: ["claim"],
      },
    },
    {
      name: "delete_record",
      description: "Delete database record.",
      input_schema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
    },
    {
      name: "send_email",
      description: "Send external email.",
      input_schema: { type: "object", properties: { to: { type: "string" } }, required: ["to"] },
    },
  ],
  null,
  2,
);

const SCOPED_TOOLS_JSON = JSON.stringify(
  [
    {
      name: "load_document",
      description:
        "Load an approved indexed document by document_id with URL allowlist enforcement. Use for reading cited sources during synthesis. Do not use for arbitrary external web browsing.",
      input_schema: {
        type: "object",
        properties: {
          document_id: { type: "string", description: "Approved internal document ID." },
        },
        required: ["document_id"],
        additionalProperties: false,
      },
      strict: true,
    },
    {
      name: "verify_fact",
      description:
        "Fast-path single-claim citation verifier for the synthesis agent. Use for quick claim checks against already retrieved sources. Do not use for broad multi-step web research; escalate to coordinator instead.",
      input_schema: {
        type: "object",
        properties: {
          claim_text: { type: "string", description: "Single factual statement to verify." },
          source_id: { type: "string", description: "Retrieved source identifier." },
        },
        required: ["claim_text", "source_id"],
        additionalProperties: false,
      },
      strict: true,
    },
    {
      name: "draft_synthesis_section",
      description:
        "Record a cited markdown section from verified research findings. Use only after citations are checked. Do not use to gather new external evidence from the web.",
      input_schema: {
        type: "object",
        properties: {
          section_title: { type: "string" },
          cited_markdown: { type: "string" },
        },
        required: ["section_title", "cited_markdown"],
        additionalProperties: false,
      },
      strict: true,
    },
  ],
  null,
  2,
);

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-2-3-distribution",
  engineId: "tool-schema-workbench",
  title: "Tool Schema Workbench — Least-Privilege Distribution & tool_choice",
  simplerViewSummary:
    "Compare an overloaded synthesis subagent holding unconstrained tools and HTTP 400 forced tool_choice against a focused 3-tool role set using auto + strict schemas.",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description:
        "Synthesis agent overloaded with 6 tools including forbidden web_search/delete_record.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description: "Overloaded toolset plus forced tool_choice: any on Opus 5.5 (HTTP 400).",
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description:
        "Constrained load_document, narrow verify_fact fast path, strict schemas, auto mode.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-2-3-distribution",
    title: "Right-Size Subagent Tools & Fix tool_choice Compatibility",
    prompt:
      "The synthesis agent is attempting web searches and triggering HTTP 400 errors with forced tool_choice: any on Opus 5.5. Restrict it to <=5 role-relevant constrained tools and switch to a compatible tool_choice configuration.",
    successCriteriaSummary:
      "Tool count is within role cap, forbidden tools are removed, strict schemas validate, and tool_choice avoids HTTP 400.",
    checks: [
      { code: "ZOD_VALID_SCHEMA", description: "All retained tools pass strict schema rules" },
      {
        code: "ROLE_SCOPED_TOOLS",
        description: "Keep <=5 role-relevant tools and remove forbidden cross-role tools",
      },
      {
        code: "ACI_RICH_DESCRIPTIONS",
        description: "Descriptions explain usage boundaries and when to escalate",
      },
      {
        code: "TOOL_CHOICE_COMPAT",
        description: "Avoid HTTP 400 forced tool_choice on newer models or manual thinking",
      },
    ],
  },
  crossLinkTargets: {
    nodeIds: ["node_descriptions", "node_schemas", "node_prompt", "node_matrix"],
    fileIds: ["tools.json"],
    stepCount: 4,
  },
  engineConfig: {
    widgetId: "widget-lesson-2-3-distribution",
    scenarioLabel: "Task 2.3 · Distribution & tool_choice",
    mode: "distribution_tool_choice",
    initialStepIndex: 0,
    systemPromptSample: "Synthesize verified findings without redoing broad web searches.",
    conflictingSystemPrompt: "Always call web_search when unsure about any sentence.",
    cleanSystemPrompt:
      "Use verify_fact for quick citation checks and escalate broad gaps to coordinator.",
    modelId: "claude-opus-5-5",
    thinkingMode: "adaptive",
    toolChoiceType: "any",
    forcedToolName: "draft_synthesis_section",
    disableParallelToolUse: false,
    strictToolsRequired: true,
    maxAllowedToolsPerAgent: 5,
    roleConstraintLabel: "Synthesis subagent",
    forbiddenRoleTools: ["web_search", "delete_record", "send_email"],
    toolsJson: OVERLOADED_TOOLS_JSON,
    runtimeNotes: [
      {
        id: "RN-203",
        title:
          "Opus 5.5 / Sonnet 5.5 & manual extended thinking reject forced tool_choice (HTTP 400)",
        summary:
          "CCAR-F v1.2 teaches 'auto', 'any', and forced named tool modes. Live API runtime returns HTTP 400 for forced 'any'/'tool' on Opus 5.5, Sonnet 5.5, Fable 5.1-5.2, Mythos 5.1-5.2, and manual extended thinking. Use 'auto' + strict schemas instead.",
        verifiedAt: "2026-12-21",
        sourceUrl: "https://platform.claude.com/docs/en/api/errors",
      },
    ],
    nodes: [
      { id: "node_descriptions", label: "Role Scope", role: "Privilege" },
      { id: "node_schemas", label: "Strict Schema", role: "Zod" },
      { id: "node_prompt", label: "Escalation", role: "Routing" },
      { id: "node_matrix", label: "tool_choice Matrix", role: "Runtime" },
    ],
    files: [
      {
        fileId: "tools.json",
        filename: "tools.json",
        language: "json",
        lines: OVERLOADED_TOOLS_JSON.split("\n"),
      },
    ],
    steps: [
      {
        stepIndex: 0,
        nodeId: "node_descriptions",
        title: "Trim overloaded toolsets",
        summary: "Give each subagent 4-5 role-relevant tools instead of handing over all 18+.",
      },
      {
        stepIndex: 1,
        nodeId: "node_schemas",
        title: "Replace generic tools",
        summary: "Swap unconstrained fetch_url for allowlisted load_document with strict: true.",
      },
      {
        stepIndex: 2,
        nodeId: "node_prompt",
        title: "Add narrow fast path",
        summary:
          "Keep verify_fact for frequent checks while escalating complex gaps to coordinator.",
      },
      {
        stepIndex: 3,
        nodeId: "node_matrix",
        title: "Test tool_choice matrix",
        summary: "Check model + thinking compatibility to prevent late-2026 HTTP 400 failures.",
      },
    ],
    presets: {
      reset: {
        stepIndex: 0,
        toolsJson: OVERLOADED_TOOLS_JSON,
        systemPromptKeywordConflict: false,
        modelId: "claude-opus-5-5",
        thinkingMode: "adaptive",
        toolChoiceType: "auto",
        disableParallelToolUse: false,
        strictToolsRequired: true,
      },
      broken: {
        stepIndex: 3,
        toolsJson: OVERLOADED_TOOLS_JSON,
        systemPromptKeywordConflict: true,
        modelId: "claude-opus-5-5",
        thinkingMode: "enabled",
        toolChoiceType: "any",
        disableParallelToolUse: true,
        strictToolsRequired: true,
      },
      reference_fix: {
        stepIndex: 3,
        toolsJson: SCOPED_TOOLS_JSON,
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
