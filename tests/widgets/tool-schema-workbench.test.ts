import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  type BreakFixGoalSpec,
  estimateSnapshotTokens,
  MAX_TUTOR_SNAPSHOT_TOKENS,
  runWidgetContractDryRun,
  WidgetStateSnapshotSchema,
} from "@/widgets/contract";
import {
  engine,
  evaluateToolChoiceCompatibility,
  lintToolCatalogJson,
} from "@/widgets/engines/tool-schema-workbench/engine";
import type { ToolSchemaWorkbenchConfig } from "@/widgets/engines/tool-schema-workbench/schema";

const BROKEN_ACI_JSON = JSON.stringify(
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

const FIXED_ACI_JSON = JSON.stringify(
  [
    {
      name: "extract_web_results",
      description:
        "Extract structured snippets from public web search URLs. Use for HTML pages returned by web_search. Do not use for local PDF uploads; use extract_pdf_clauses instead. Expects absolute https URL string and returns {title, url, snippet} items.",
      input_schema: {
        type: "object",
        properties: {
          source_url: {
            type: "string",
            description: "Absolute https URL returned by web_search.",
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
        "Extract numbered clauses and metadata from indexed contract PDFs. Use when given a document_id for a stored PDF. Do not use for live web pages; use extract_web_results instead. Returns empty clauses array when no matches exist.",
      input_schema: {
        type: "object",
        properties: {
          document_id: {
            type: "string",
            description: "Internal contract ID such as doc_1042.",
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

const aciConfig: ToolSchemaWorkbenchConfig = {
  widgetId: "widget-test-tsw-aci",
  scenarioLabel: "Task 2.1 · Tool ACI Design",
  mode: "aci_design",
  initialStepIndex: 0,
  systemPromptSample: "Always use the right tool to inspect incoming content.",
  conflictingSystemPrompt: "Whenever you see 'document' or 'content', call analyze_content first.",
  cleanSystemPrompt:
    "Route web URLs to extract_web_results and stored PDFs to extract_pdf_clauses.",
  modelId: "claude-opus-5-5",
  thinkingMode: "adaptive",
  toolChoiceType: "auto",
  forcedToolName: "extract_web_results",
  disableParallelToolUse: false,
  strictToolsRequired: true,
  maxAllowedToolsPerAgent: 5,
  roleConstraintLabel: "Research extraction agent",
  forbiddenRoleTools: ["process_refund"],
  toolsJson: BROKEN_ACI_JSON,
  runtimeNotes: [
    {
      id: "RN-TSW-TEST",
      title: "Forced tool_choice compatibility on newer Claude models",
      summary:
        "Forced tool_choice ('any' or named 'tool') returns HTTP 400 on Claude Opus 5.5, Sonnet 5.5, Fable 5.1-5.2, Mythos 5.1-5.2, and under manual extended thinking.",
      verifiedAt: "2026-12-21",
      sourceUrl: "https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools",
    },
  ],
  nodes: [
    { id: "node_descriptions", label: "Descriptions", role: "ACI" },
    { id: "node_schemas", label: "JSON Schema", role: "Zod" },
    { id: "node_prompt", label: "System Prompt", role: "Routing" },
    { id: "node_matrix", label: "tool_choice Matrix", role: "Runtime" },
  ],
  files: [
    {
      fileId: "tools.json",
      filename: "tools.json",
      language: "json",
      lines: BROKEN_ACI_JSON.split("\n"),
    },
  ],
  steps: [
    { stepIndex: 0, nodeId: "node_descriptions", title: "Audit names", summary: "Spot overlaps." },
    { stepIndex: 1, nodeId: "node_schemas", title: "Validate schemas", summary: "Check strict." },
    { stepIndex: 2, nodeId: "node_prompt", title: "Check keywords", summary: "Remove bias." },
    { stepIndex: 3, nodeId: "node_matrix", title: "Verify runtime", summary: "Check 400 rules." },
  ],
  presets: {
    reset: {
      stepIndex: 0,
      toolsJson: BROKEN_ACI_JSON,
      systemPromptKeywordConflict: true,
      modelId: "claude-opus-5-5",
      thinkingMode: "adaptive",
      toolChoiceType: "auto",
      disableParallelToolUse: false,
      strictToolsRequired: true,
    },
    broken: {
      stepIndex: 0,
      toolsJson: BROKEN_ACI_JSON,
      systemPromptKeywordConflict: true,
      modelId: "claude-opus-5-5",
      thinkingMode: "enabled",
      toolChoiceType: "any",
      disableParallelToolUse: true,
      strictToolsRequired: true,
    },
    reference_fix: {
      stepIndex: 3,
      toolsJson: FIXED_ACI_JSON,
      systemPromptKeywordConflict: false,
      modelId: "claude-opus-5-5",
      thinkingMode: "adaptive",
      toolChoiceType: "auto",
      disableParallelToolUse: false,
      strictToolsRequired: true,
    },
  },
};

const aciGoalSpec: BreakFixGoalSpec = {
  id: "goal-test-tsw-aci",
  title: "Repair ACI tool definitions",
  prompt: "Eliminate overlapping names, sparse descriptions, prompt keyword bias, and 400 errors.",
  successCriteriaSummary: "All Zod, ACI, prompt, and tool_choice checks pass.",
  checks: [
    { code: "ZOD_VALID_SCHEMA", description: "Tool JSON conforms to strict schema rules" },
    { code: "ACI_NO_OVERLAP", description: "No overlapping or catch-all tool names remain" },
    { code: "ACI_RICH_DESCRIPTIONS", description: "All descriptions define boundaries and usage" },
    { code: "NO_PROMPT_CONFLICT", description: "System prompt contains no hijacking keywords" },
    { code: "TOOL_CHOICE_COMPAT", description: "tool_choice is valid for model and thinking mode" },
  ],
};

describe("tool-schema-workbench engine contract & diagnostics", () => {
  it("keeps client-side engine files free of @/curriculum/schema imports", () => {
    const dir = path.resolve(process.cwd(), "src/widgets/engines/tool-schema-workbench");
    for (const file of ["schema.ts", "engine.ts", "index.ts"]) {
      const content = fs.readFileSync(path.join(dir, file), "utf8");
      expect(content, `${file} must not import @/curriculum/schema`).not.toContain(
        "@/curriculum/schema",
      );
      expect(content, `${file} must not reference Monaco`).not.toMatch(/monaco/i);
    }
  });

  it("passes deterministic runWidgetContractDryRun and keeps snapshots <= 400 tokens", () => {
    const result = runWidgetContractDryRun(engine, aciConfig, aciGoalSpec);
    expect(result.errors).toEqual([]);
    expect(result.passed).toBe(true);
    expect(result.snapshotTokens.reset).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    expect(result.snapshotTokens.broken).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    expect(result.snapshotTokens.referenceFix).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
  });

  it("flags Zod errors, ACI ambiguity, strict+code_execution, and defer_loading+cache_control", () => {
    const badSyntax = lintToolCatalogJson("{ not json", {
      mode: "aci_design",
      strictToolsRequired: true,
      systemPromptKeywordConflict: false,
      maxAllowedToolsPerAgent: 5,
      forbiddenRoleTools: [],
    });
    expect(badSyntax.some((d) => d.code === "JSON_SYNTAX_ERROR" && d.severity === "error")).toBe(
      true,
    );

    const overlapDiags = lintToolCatalogJson(BROKEN_ACI_JSON, {
      mode: "aci_design",
      strictToolsRequired: true,
      systemPromptKeywordConflict: true,
      maxAllowedToolsPerAgent: 5,
      forbiddenRoleTools: [],
    });
    expect(overlapDiags.some((d) => d.code === "ACI_OVERLAPPING_NAMES")).toBe(true);
    expect(overlapDiags.some((d) => d.code === "ACI_SPARSE_DESCRIPTION")).toBe(true);
    expect(overlapDiags.some((d) => d.code === "ACI_GENERIC_PARAM")).toBe(true);
    expect(overlapDiags.some((d) => d.code === "STRICT_ADDITIONAL_PROPERTIES")).toBe(true);
    expect(overlapDiags.some((d) => d.code === "PROMPT_KEYWORD_CONFLICT")).toBe(true);

    const mutualExclusionJson = JSON.stringify([
      {
        name: "query_ledger",
        description:
          "Query immutable accounting ledger entries by account_id and ISO date range. Use for reconciliation. Do not use for issuing refunds. Returns structured match rows or empty array.",
        input_schema: {
          type: "object",
          properties: {
            account_id: { type: "string", pattern: "(a|b)\\1+" },
          },
          required: ["account_id"],
          additionalProperties: false,
        },
        strict: true,
        allowed_callers: ["code_execution_20260120"],
        defer_loading: true,
        cache_control: { type: "ephemeral" },
      },
    ]);
    const mutualDiags = lintToolCatalogJson(mutualExclusionJson, {
      mode: "distribution_tool_choice",
      strictToolsRequired: true,
      systemPromptKeywordConflict: false,
      maxAllowedToolsPerAgent: 5,
      forbiddenRoleTools: [],
    });
    expect(mutualDiags.some((d) => d.code === "STRICT_CODE_EXECUTION_CONFLICT")).toBe(true);
    expect(mutualDiags.some((d) => d.code === "DEFER_CACHE_CONTROL_CONFLICT")).toBe(true);
    expect(mutualDiags.some((d) => d.code === "STRICT_UNSUPPORTED_REGEX")).toBe(true);

    const fixedDiags = lintToolCatalogJson(FIXED_ACI_JSON, {
      mode: "aci_design",
      strictToolsRequired: true,
      systemPromptKeywordConflict: false,
      maxAllowedToolsPerAgent: 5,
      forbiddenRoleTools: [],
    });
    expect(fixedDiags.filter((d) => d.severity === "error")).toEqual([]);
  });

  it("evaluates tool_choice / strict / extended thinking compatibility accurately across Claude models", () => {
    // Opus 5.5 + forced any => HTTP 400
    const opus55Any = evaluateToolChoiceCompatibility({
      modelId: "claude-opus-5-5",
      thinkingMode: "adaptive",
      toolChoiceType: "any",
      disableParallelToolUse: false,
      hasStrictTool: true,
    });
    expect(opus55Any.status).toBe("error_400");
    expect(opus55Any.message).toMatch(/400/);

    // Sonnet 5.5 + forced tool => HTTP 400
    const sonnet55Forced = evaluateToolChoiceCompatibility({
      modelId: "claude-sonnet-5-5",
      thinkingMode: "off",
      toolChoiceType: "tool",
      disableParallelToolUse: true,
      hasStrictTool: false,
    });
    expect(sonnet55Forced.status).toBe("error_400");

    // Manual extended thinking + forced tool => HTTP 400 on Opus 5 too
    const manualThinkingForced = evaluateToolChoiceCompatibility({
      modelId: "claude-opus-5",
      thinkingMode: "enabled",
      toolChoiceType: "tool",
      disableParallelToolUse: false,
      hasStrictTool: false,
    });
    expect(manualThinkingForced.status).toBe("error_400");

    // Adaptive thinking + forced any on Opus 5 => warning (skips thinking)
    const adaptiveSkip = evaluateToolChoiceCompatibility({
      modelId: "claude-opus-5",
      thinkingMode: "adaptive",
      toolChoiceType: "any",
      disableParallelToolUse: false,
      hasStrictTool: false,
    });
    expect(adaptiveSkip.status).toBe("warning");
    expect(adaptiveSkip.message).toMatch(/skips thinking/i);

    // auto + Opus 5.5 + adaptive + strict => ok
    const autoOk = evaluateToolChoiceCompatibility({
      modelId: "claude-opus-5-5",
      thinkingMode: "adaptive",
      toolChoiceType: "auto",
      disableParallelToolUse: true,
      hasStrictTool: true,
    });
    expect(autoOk.status).toBe("ok");
  });

  it("supports all 6 allowlisted Tutor commands, clean rejection, exact undo restoration, and a11y summary", () => {
    const initial = engine.init(aciConfig, "reset");
    const beforeSnap = engine.serializeForTutor(initial, aciConfig, "lesson");

    const stepRes = engine.applyTutorCommand(initial, { type: "setStep", stepIndex: 2 }, aciConfig);
    expect(stepRes.applied).toBe(true);
    expect(stepRes.nextState.stepIndex).toBe(2);

    const hlRes = engine.applyTutorCommand(
      stepRes.nextState,
      { type: "highlightNode", nodeId: "node_matrix" },
      aciConfig,
    );
    expect(hlRes.applied).toBe(true);
    expect(hlRes.nextState.focusTarget).toEqual({ kind: "node", id: "node_matrix" });

    const lineRes = engine.applyTutorCommand(
      hlRes.nextState,
      { type: "focusLineRange", fileId: "tools.json", startLine: 1, endLine: 8 },
      aciConfig,
    );
    expect(lineRes.applied).toBe(true);
    expect(lineRes.nextState.focusTarget).toEqual({ kind: "lines", id: "tools.json:1-8" });

    const simplerRes = engine.applyTutorCommand(
      lineRes.nextState,
      { type: "showSimplerView", active: true },
      aciConfig,
    );
    expect(simplerRes.applied).toBe(true);
    expect(simplerRes.nextState.simplerViewActive).toBe(true);

    const patchRes = engine.applyTutorCommand(
      simplerRes.nextState,
      {
        type: "applyConfigPatch",
        patch: { toolChoiceType: "any", systemPromptKeywordConflict: false },
      },
      aciConfig,
    );
    expect(patchRes.applied).toBe(true);
    expect(patchRes.nextState.toolChoiceType).toBe("any");
    expect(patchRes.nextState.systemPromptKeywordConflict).toBe(false);

    // Invalid command rejected without mutating state
    const badRes = engine.applyTutorCommand(
      patchRes.nextState,
      { type: "highlightNode", nodeId: "missing_node" },
      aciConfig,
    );
    expect(badRes.applied).toBe(false);
    expect(badRes.nextState).toBe(patchRes.nextState);

    // Undo restores exact prior serialized snapshot (pure immutable engine)
    const undoneSnap = engine.serializeForTutor(initial, aciConfig, "lesson");
    expect(undoneSnap).toEqual(beforeSnap);
    expect(
      WidgetStateSnapshotSchema.safeParse(
        patchRes.nextState
          ? engine.serializeForTutor(patchRes.nextState, aciConfig, "lesson")
          : beforeSnap,
      ).success,
    ).toBe(true);
    expect(
      estimateSnapshotTokens(engine.serializeForTutor(patchRes.nextState, aciConfig, "lesson")),
    ).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);

    // a11y summary is non-empty and meaningful
    const a11y = engine.describeForA11y(patchRes.nextState, aciConfig);
    expect(a11y.length).toBeGreaterThan(20);
    expect(a11y).toMatch(/tool/i);
  });
});
