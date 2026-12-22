import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-2-1-01",
    correctOption: "B",
    winningRationale:
      "Tool descriptions act as the primary selection signal for LLMs. Adding expected formats, examples, output shapes, and explicit negative boundaries fixes misrouting directly at the interface contract.",
    distractorRationales: {
      A: "Incorrect (DA-3): External keyword routers add fragile coupling while leaving the ambiguous tool contract broken for future queries.",
      B: "Correct: Detailed descriptions covering inputs, outputs, examples, and when not to call each tool resolve selection ambiguity.",
      C: "Incorrect (DA-1): Repeating tool names adds noise without clarifying when to pick inspect_page over inspect_file.",
      D: "Incorrect (DA-2): Blindly retrying with the alternate tool doubles latency and hides systematic interface misrouting.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      A: "MIS-TOOL-01",
      C: "MIS-TOOL-01",
      D: "MIS-TOOL-01",
    },
    primaryConceptId: "d2.tools.rich_tool_descriptions",
    secondaryConceptIds: ["d2.tools.overlap_elimination_splitting"],
    taskStatementId: "2.1",
    examDomain: "D2",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://www.anthropic.com/engineering/writing-tools-for-agents",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-2-1-02",
    correctOption: "D",
    winningRationale:
      "Splitting a catch-all tool into purpose-specific tools with distinct names and typed schemas eliminates overloading on a free-form mode string and gives each workflow a crisp contract.",
    distractorRationales: {
      A: "Incorrect (DA-1): Stuffing a long manual into one parameter still leaves the underlying mode string untyped and ambiguous.",
      B: "Incorrect (DA-5): Free-text intent notes do not constrain the schema or reduce overlap between extraction and verification.",
      C: "Incorrect (DA-6): Removing schema structure shifts validation burden to fragile server-side guessing instead of clear contracts.",
      D: "Correct: Purpose-specific tool names and focused schemas remove functional overlap and sharply improve model selection accuracy.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-TOOL-02",
      B: "MIS-TOOL-02",
      C: "MIS-TOOL-02",
    },
    primaryConceptId: "d2.tools.overlap_elimination_splitting",
    secondaryConceptIds: ["d2.tools.rich_tool_descriptions"],
    taskStatementId: "2.1",
    examDomain: "D2",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://www.anthropic.com/engineering/writing-tools-for-agents",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-2-1-03",
    correctOption: "A",
    winningRationale:
      "Keyword-sensitive phrasing inside a system prompt can override otherwise well-written tool descriptions and force unintended tool associations whenever matching words appear.",
    distractorRationales: {
      A: "Correct: Reviewing and removing keyword-biased system prompt instructions restores routing control to the clear tool descriptions.",
      B: "Incorrect (DA-7): Deleting descriptions degrades tool selection accuracy even further by removing the primary routing signal.",
      C: "Incorrect (DA-4): Obfuscated single-letter parameter names hurt model comprehension and increase argument mistakes.",
      D: "Incorrect (DA-6): Merging distinct tools and regex-scraping prose reintroduces overlap and fragile parsing.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      B: "MIS-TOOL-01",
      C: "MIS-TOOL-02",
      D: "MIS-TOOL-02",
    },
    primaryConceptId: "d2.tools.system_prompt_keyword_conflicts",
    secondaryConceptIds: ["d2.tools.rich_tool_descriptions"],
    taskStatementId: "2.1",
    examDomain: "D2",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-2-1-04",
    correctOption: "C",
    winningRationale:
      "Explicit parameter names like customer_id prevent identifier mix-ups, while resolving opaque UUIDs to readable fields and supporting concise response formats keeps context signal high.",
    distractorRationales: {
      A: "Incorrect (DA-1): Prompting the model to track opaque UUID column indices wastes attention and invites hallucinated IDs.",
      B: "Incorrect (DA-4): Base64-encoded blobs are unreadable to the model and break reasoning over customer support records.",
      C: "Correct: Unambiguous parameter names, human-readable identifiers, and concise structured return fields prevent mix-ups.",
      D: "Incorrect (DA-7): Dropping JSON field names strips semantic anchors and forces error-prone positional interpretation.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-TOOL-01",
      B: "MIS-TOOL-02",
      D: "MIS-TOOL-02",
    },
    primaryConceptId: "d2.tools.agent_friendly_return_contracts",
    secondaryConceptIds: ["d2.tools.rich_tool_descriptions"],
    taskStatementId: "2.1",
    examDomain: "D2",
    sourceRefs: [
      "https://www.anthropic.com/engineering/writing-tools-for-agents",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools",
    ],
    verifiedAt: "2026-12-21",
  },
];
