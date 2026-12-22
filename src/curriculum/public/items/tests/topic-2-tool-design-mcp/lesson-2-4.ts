// biome-ignore-all lint/suspicious/noTemplateCurlyInString: documents shell env expansion syntax in .mcp.json
import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-2-4-01",
    pool: "test",
    lessonId: "lesson-2-4",
    scenarioId: "S4",
    scenarioBrief:
      "An engineering team wants every developer cloning the repository to share the GitHub MCP server configuration automatically without committing personal API tokens to Git.",
    stem: "Where should the shared MCP server entry live, and how should credentials be supplied?",
    options: {
      A: "Declare the server in project-scoped .mcp.json committed to Git and reference tokens using ${GITHUB_TOKEN} expansion.",
      B: "Store the shared configuration with literal personal tokens inside each developer's ~/.claude.json user profile file.",
      C: "Commit literal personal API tokens directly inside .mcp.json so developers avoid exporting local environment variables.",
      D: "Embed the server URL and token inside README.md so developers paste them manually into each interactive Claude Code session.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-2-4-02",
    pool: "test",
    lessonId: "lesson-2-4",
    scenarioId: "S4",
    scenarioBrief:
      "A developer wants to trial a personal experimental SQLite MCP server on one laptop without exposing that server to teammates or modifying the repository's shared config.",
    stem: "Which MCP scoping location fits a personal, experimental server?",
    options: {
      A: "Commit the experimental server into root .mcp.json with an inline comment asking teammates to ignore connection errors.",
      B: "Place the server inside an enterprise managed policy config so it overrides every developer's local tooling automatically.",
      C: "Paste the experimental server definition into CLAUDE.md prose so teammates receive startup instructions automatically.",
      D: "Configure the personal server in user-scoped ~/.claude.json so it stays private to that developer's environment.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-2-4-03",
    pool: "test",
    lessonId: "lesson-2-4",
    scenarioId: "S4",
    scenarioBrief:
      "An agent connected to an internal documentation MCP server spends five exploratory tool calls at the start of every task just discovering what database schemas and doc trees exist.",
    stem: "Which MCP capability gives agents upfront visibility into available content catalogs while cutting exploratory tool calls?",
    options: {
      A: "Build a custom duplicate REST proxy that prints the entire documentation database to stdout during subprocess startup.",
      B: "Register five extra list_all_docs_* tools with identical descriptions so the model can guess which tree to scan first.",
      C: "Expose content catalogs—schemas, issue summaries, and doc hierarchies—as MCP Resources readable directly by URI.",
      D: "Ask the agent to run recursive Bash ls commands against the remote server host before invoking any documentation tool.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-2-4-04",
    pool: "test",
    lessonId: "lesson-2-4",
    scenarioId: "S5",
    scenarioBrief:
      "A team needs standard Jira issue integration alongside a custom internal deployment-status workflow, and notices Claude keeps falling back to built-in Grep instead of calling their richer MCP code-index tool.",
    stem: "Which pair of decisions aligns best with Task 2.4 MCP integration practices?",
    options: {
      A: "Write a custom Jira MCP server from scratch and remove descriptions from the code-index tool to keep prompts shorter.",
      B: "Adopt a maintained community MCP server for Jira and expand the MCP code-index tool description to clarify its outputs.",
      C: "Replace the built-in Grep tool completely with a custom Jira server so only one search mechanism remains configured.",
      D: "Store both custom and Jira servers in ~/.claude.json and rely on teammates copying tool definitions manually over chat.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
