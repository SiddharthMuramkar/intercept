import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-501",
    title: "Server-side compaction modes and usage.iterations billing",
    examTruth:
      "CCAR-F v1.2 Task 5.1 tests architectural context preservation: pinning exact case facts outside progressive summaries, trimming verbose tool outputs, mitigating lost-in-the-middle recall decay, sliding windows over history and retrieved results, and budgeting tool-definition context.",
    runtimeBehavior:
      "Live Anthropic APIs offer server-side compaction betas: on-demand compaction (compact-2026-09-04 with top-level compaction: {type: 'summarize'}, preserving recent turns natively and compatible with preserved thinking) and threshold compaction (compact-2026-01-12 inside context_management.edits, default trigger 150K input tokens). Top-level usage fields omit compaction iterations—always sum usage.iterations for accurate token auditing. Custom compaction instructions replace the default prompt and omit hidden thinking details.",
    verifiedAt: "2026-12-22",
    sourceUrl: "https://platform.claude.com/docs/en/build-with-claude/compaction",
    additionalSourceUrls: ["https://platform.claude.com/docs/en/build-with-claude/context-windows"],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["5.1"],
  },
  {
    id: "RN-502",
    title: "Server-side context editing (tool clearing and thinking ordering)",
    examTruth:
      "CCAR-F v1.2 focuses on trimming verbose tool outputs before accumulation and returning structured upstream facts rather than vendor-specific beta edit headers.",
    runtimeBehavior:
      "The context-management-2025-06-27 beta supports clear_tool_uses_20250919 and clear_thinking_20251015 without mutating your stored history. When combined, clear_thinking_20251015 must appear first in context_management.edits, and omitting its keep parameter overrides per-model defaults down to thinking_turns: 1. Deferred tool loading (defer_loading: true) keeps large tool catalogs out of initial context until referenced.",
    verifiedAt: "2026-12-22",
    sourceUrl: "https://platform.claude.com/docs/en/build-with-claude/context-editing",
    additionalSourceUrls: [
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/manage-tool-context",
    ],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["5.1"],
  },
];
