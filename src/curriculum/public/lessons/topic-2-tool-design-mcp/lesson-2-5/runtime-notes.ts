import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-205",
    title: "Claude Code built-in tools vs Messages API Anthropic-provided tools",
    examTruth:
      "CCAR-F v1.2 Task 2.5 focuses on Claude Code built-in tools: Grep (content search), Glob (file-path patterns), Read/Write (full-file ops), Edit (unique-anchor edits with Read + Write fallback), and Bash, plus incremental Grep-to-Read exploration and wrapper-export tracing.",
    runtimeBehavior:
      "Separate from Claude Code's built-ins, the Messages API exposes versioned server tools (web_search_20260318, web_fetch_20260318, code_execution_20260521, tool_search_tool_bm25_20251119) and client tool schemas (bash_20250124, text_editor_20250728, computer_toolset_20260801). In Claude Code, prefer structured Grep/Glob/Read/Edit over shell commands inside Bash so permissions and diffs stay legible.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-reference",
    additionalSourceUrls: ["https://code.claude.com/docs/en/mcp"],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["2.5"],
  },
];
