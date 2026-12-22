import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-2-4-01",
    correctOption: "A",
    winningRationale:
      // biome-ignore lint/suspicious/noTemplateCurlyInString: documents shell env expansion syntax in .mcp.json
      "Project-scoped .mcp.json shares team MCP configuration through version control while ${GITHUB_TOKEN} environment variable expansion keeps personal credentials completely out of Git.",
    distractorRationales: {
      // biome-ignore lint/suspicious/noTemplateCurlyInString: documents shell env expansion syntax in .mcp.json
      A: "Correct: Committed .mcp.json with ${GITHUB_TOKEN} shares server config across the team without leaking secrets.",
      B: "Incorrect (DA-3): ~/.claude.json is user-scoped and is not automatically shared through repository version control.",
      C: "Incorrect (DA-6): Committing literal tokens into version control leaks secrets across repository history and clones.",
      D: "Incorrect (DA-1): Manual copy-paste instructions break reproducible onboarding and expose tokens inside chat or docs.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      B: "MIS-MCP-01",
      C: "MIS-MCP-01",
      D: "MIS-MCP-01",
    },
    primaryConceptId: "d2.mcp.config_scoping_env_expansion",
    secondaryConceptIds: ["d2.mcp.server_selection_discoverability"],
    taskStatementId: "2.4",
    examDomain: "D2",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://code.claude.com/docs/en/mcp",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-2-4-02",
    correctOption: "D",
    winningRationale:
      "User-scoped ~/.claude.json is built for personal and experimental MCP servers that should remain isolated from teammates and repository history.",
    distractorRationales: {
      A: "Incorrect (DA-5): Putting personal servers into project .mcp.json forces broken startup errors onto every teammate.",
      B: "Incorrect (DA-3): Enterprise managed policy targets org-wide mandatory servers, not one developer's laptop experiments.",
      C: "Incorrect (DA-1): CLAUDE.md prose is instructional guidance rather than an executable MCP server registration file.",
      D: "Correct: User-scoped ~/.claude.json keeps personal experiments private without polluting shared team configuration.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-MCP-01",
      B: "MIS-MCP-01",
      C: "MIS-MCP-01",
    },
    primaryConceptId: "d2.mcp.config_scoping_env_expansion",
    secondaryConceptIds: ["d2.mcp.server_selection_discoverability"],
    taskStatementId: "2.4",
    examDomain: "D2",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://code.claude.com/docs/en/mcp",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-2-4-03",
    correctOption: "C",
    winningRationale:
      "MCP Resources expose read-only content catalogs—such as database schemas, doc trees, and issue summaries—so agents see what exists upfront without wasting exploratory tool calls.",
    distractorRationales: {
      A: "Incorrect (DA-6): Printing catalog data to stdout corrupts stdio JSON-RPC framing and breaks MCP transport integrity.",
      B: "Incorrect (DA-2): Adding redundant tools with identical descriptions worsens selection confusion and wastes calls.",
      C: "Correct: MCP Resources expose structured content catalogs directly so agents skip repetitive discovery tool calls.",
      D: "Incorrect (DA-4): Remote hosts cannot be enumerated via local Bash ls commands inside the developer workspace.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-MCP-02",
      B: "MIS-MCP-02",
      D: "MIS-MCP-02",
    },
    primaryConceptId: "d2.mcp.resources_for_content_catalogs",
    secondaryConceptIds: ["d2.mcp.server_selection_discoverability"],
    taskStatementId: "2.4",
    examDomain: "D2",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://modelcontextprotocol.io/specification/2026-07-28/server/resources",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-2-4-04",
    correctOption: "B",
    winningRationale:
      "Choosing maintained community MCP servers for standard SaaS like Jira avoids unnecessary custom maintenance, while richer MCP tool descriptions overcome built-in Grep preference.",
    distractorRationales: {
      A: "Incorrect (DA-2): Rebuilding standard Jira integrations wastes effort and stripping descriptions worsens Grep bias.",
      B: "Correct: Reuse community servers for standard SaaS and document MCP capabilities richly so Claude selects them over Grep.",
      C: "Incorrect (DA-7): Removing Grep sacrifices local code search and Jira does not substitute for repository search.",
      D: "Incorrect (DA-3): Putting team servers inside ~/.claude.json prevents automatic version-controlled sharing across engineers.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      A: "MIS-MCP-02",
      C: "MIS-MCP-03",
      D: "MIS-MCP-01",
    },
    primaryConceptId: "d2.mcp.server_selection_discoverability",
    secondaryConceptIds: ["d2.mcp.resources_for_content_catalogs"],
    taskStatementId: "2.4",
    examDomain: "D2",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
];
