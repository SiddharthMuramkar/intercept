// biome-ignore-all lint/suspicious/noTemplateCurlyInString: documents shell env expansion syntax in .mcp.json
import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-204",
    title: "Stateless MCP 2026-07-28 revision, scope precedence, and .mcp.json traps",
    examTruth:
      "CCAR-F v1.2 Task 2.4 tests project-level .mcp.json (shared team tooling with ${VAR} expansion) vs user-level ~/.claude.json (personal/experimental), MCP resources for content catalogs, community vs custom servers, and rich MCP tool descriptions so Claude does not default to Grep.",
    runtimeBehavior:
      'The MCP 2026-07-28 specification is stateless: initialize and Mcp-Session-Id are removed in favor of server/discover and per-request _meta metadata, POST-only Streamable HTTP replaces HTTP+SSE, subscriptions/listen replaces resources/subscribe, and Multi Round-Trip Requests return resultType: \'input_required\'. In Claude Code, scope precedence is managed > local > project (.mcp.json) > user (whole entry wins, no field merging), empty VAR="" defeats ${VAR:-default}, URL entries require explicit "type": "http", and the Messages API MCP connector (beta) supports remote HTTPS tools only (no resources/prompts or local stdio).',
    verifiedAt: "2026-12-21",
    sourceUrl: "https://modelcontextprotocol.io/specification/2026-07-28/changelog",
    additionalSourceUrls: [
      "https://code.claude.com/docs/en/mcp",
      "https://platform.claude.com/docs/en/agents-and-tools/mcp-connector",
    ],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["2.4"],
  },
];
