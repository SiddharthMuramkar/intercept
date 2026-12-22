// biome-ignore-all lint/suspicious/noTemplateCurlyInString: documents shell env expansion syntax in .mcp.json
import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-6-4-01",
    pool: "test",
    lessonId: "lesson-6-4",
    scenarioId: "S4",
    scenarioBrief:
      "An onboarding developer toolkit connects Claude Code to shared team GitHub and service-catalog MCP servers. One engineer reports broken auth headers and missing schema lookups while teammates connect fine.",
    artifactExhibit: {
      title: "Project vs Local MCP Config",
      kind: "json",
      filename: ".mcp.json / ~/.claude.json",
      content: `// ./.mcp.json (project)
{ "mcpServers": { "catalog": { "url": "https://api.example.com/mcp", "headers": { "Authorization": "Bearer \${CATALOG_TOKEN:-guest}" } } } }

// ~/.claude.json (local override)
{ "mcpServers": { "catalog": { "timeoutMs": 15000 } } }
// Shell environment: export CATALOG_TOKEN=""`,
    },
    stem: "Why do auth headers resolve empty and why did the team server configuration stop working? Which fix addresses every defect cleanly?",
    options: {
      A: "Hardcode the shared CATALOG_TOKEN literal directly inside .mcp.json and delete the local override entry so all machines authenticate identically without relying on shell variables.",
      B: 'Move the catalog server entry into ~/.claude.json user scope for every teammate and leave CATALOG_TOKEN="" exported so the fallback string activates safely on startup.',
      C: "Replace MCP Resources with repeated Bash curl calls in CLAUDE.md instructions and omit transport type fields so Claude Code negotiates HTTP connections automatically.",
      D: 'Drop the shadowing local entry (no field merge), add "type": "http" in project .mcp.json, unset empty CATALOG_TOKEN="", and expose service schemas as MCP Resources.',
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-6-4-02",
    pool: "test",
    lessonId: "lesson-6-4",
    scenarioId: "S4",
    scenarioBrief:
      "Engineers exploring a 1,100-file repository configure Claude Code with both built-in tools and a community issue-tracker MCP server to trace legacy billing bugs.",
    stem: "Claude repeatedly calls Grep on local files instead of querying the issue tracker MCP tool, searches content when only migration filenames are needed, and loops on Edit over a repeated boilerplate snippet. What fixes all three?",
    options: {
      A: "Write rich when-to-use MCP tool descriptions, use Glob for filename patterns and Grep for file contents, and fall back to Read plus Write when Edit encounters non-unique anchors.",
      B: "Build a custom wrapper MCP server replacing GitHub and issue trackers, disable Glob and Grep entirely, and force Edit retries with added whitespace until anchors match.",
      C: "Instruct Claude in root CLAUDE.md to call Read on every file in the repository before deciding whether an issue-tracker ticket or local migration file matches the prompt.",
      D: "Keep the minimal one-line MCP description untouched, run Bash find and sed pipelines for all lookups and edits, and raise the retry limit so Edit keeps attempting duplicate lines.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-6-4-03",
    pool: "test",
    lessonId: "lesson-6-4",
    scenarioId: "S4",
    scenarioBrief:
      "A staff engineer spends three hours auditing a legacy ERP monolith in Claude Code. Mid-audit, teammates merge edits to six core modules and the session context shows severe drift.",
    stem: "Restarting from zero wastes hours of discovery, yet continuing blindly hallucinates outdated function signatures. Which combination recovers cleanly with accurate state?",
    options: {
      A: "Keep appending new file reads into the same degraded session indefinitely and ask the model to prioritize newer messages while forgetting outdated ERP signatures.",
      B: "Delegate discovery to subagents, save scratchpad manifests, run /compact, and --resume with changed files noted (or restart fresh from the saved manifest).",
      C: "Run fork_session immediately expecting it to roll back the six teammate-modified modules on disk before resuming the original uncompacted transcript from turn 1.",
      D: "Paste all six full ERP modules into a single giant user prompt after clearing history without keeping any structured phase manifest or record of already-verified modules.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-6-4-04",
    pool: "test",
    lessonId: "lesson-6-4",
    scenarioId: "S4",
    scenarioBrief:
      "A platform team wants a reusable `/trace-dependency` workflow that investigates unfamiliar internal services (whose call graphs are unknown upfront) and shares results across all developers without flooding the main chat.",
    stem: "Engineers currently dump raw call-graph searches into the main session via a personal `~/.claude/commands/` file and pre-script a rigid five-step pipeline. Which architecture solves sharing, isolation, and open-ended discovery?",
    options: {
      A: "Keep the command under ~/.claude/commands/ and ask every developer to paste its text into a shared wiki whenever dependencies change across internal microservices.",
      B: "Replace the workflow with a custom multi-layer search daemon backed by an external vector index built specifically to memorize the repository's internal imports overnight.",
      C: "Commit a project skill at .claude/skills/trace-dependency/SKILL.md with context: fork and scoped allowed-tools, using adaptive decomposition so findings guide each next step.",
      D: "Inline the entire verbose dependency-tracing script inside root ./CLAUDE.md with a fixed sequential five-step checklist so every Claude Code session loads it eagerly at startup.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
