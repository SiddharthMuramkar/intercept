// biome-ignore-all lint/suspicious/noTemplateCurlyInString: documents shell env expansion syntax in .mcp.json
import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-604",
    title: "MCP 2026-07-28 stateless wire protocol & .mcp.json whole-entry override traps",
    examTruth:
      "CCAR-F v1.2 Scenario 4 tests team-scoped .mcp.json configuration with environment variable expansion, exposing doc/schema catalogs as MCP Resources, selecting community vs custom MCP servers, and writing rich MCP descriptions so Claude does not fall back to built-in Grep.",
    runtimeBehavior:
      'The 2026-07-28 MCP specification replaces stateful Mcp-Session-Id initialize handshakes with stateless per-request _meta, server/discover, and subscriptions/listen over POST-only Streamable HTTP. In Claude Code, server scopes resolve managed > local > project (.mcp.json) > user as whole-entry replacements (zero field merging), omitting "type": "http" on URL entries breaks transport resolution, and an empty VAR="" overrides ${VAR:-default} fallbacks.',
    verifiedAt: "2026-12-21",
    sourceUrl: "https://code.claude.com/docs/en/mcp",
    additionalSourceUrls: [
      "https://modelcontextprotocol.io/specification/2026-07-28/changelog",
      "https://modelcontextprotocol.io/specification/2026-07-28/server/resources",
    ],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["2.4"],
  },
  {
    id: "RN-605",
    title: "Session fork/resume disk invariance and deferred MCP tool-context loading",
    examTruth:
      "CCAR-F v1.2 Tasks 1.7 and 5.4 test recovering long codebase explorations via scratchpad files, phase manifests, /compact, named --resume with changed-file invalidation, and knowing fork_session only branches conversation state.",
    runtimeBehavior:
      "Live Claude Code session resume and fork commands branch or restore transcript history without rolling back mutated files on disk. Separately, large developer toolkits can combine MCP Resources with deferred tool loading (defer_loading: true) on live APIs so dozens of unused SaaS tool definitions stay out of initial context until needed.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://code.claude.com/docs/en/agent-sdk/sessions",
    additionalSourceUrls: [
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/manage-tool-context",
    ],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["1.7", "5.4"],
  },
];
