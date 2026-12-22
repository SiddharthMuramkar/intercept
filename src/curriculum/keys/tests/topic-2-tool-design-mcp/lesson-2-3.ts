import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-2-3-01",
    correctOption: "D",
    winningRationale:
      "Exposing 18+ tools to every subagent degrades selection accuracy and invites cross-role misuse. Scoping each subagent to roughly 4–5 role-relevant tools enforces least privilege and clarity.",
    distractorRationales: {
      A: "Incorrect (DA-1): Soft prompt warnings do not stop cross-role misuse reliably when unnecessary tools stay bound.",
      B: "Incorrect (DA-6): Shuffling tool definitions adds instability without shrinking the excessive decision space.",
      C: "Incorrect (DA-2): Adding extra wrapper tools compounds the overload and further lowers selection accuracy.",
      D: "Correct: Role-scoped toolsets of 4–5 relevant tools eliminate cross-specialization drift and preserve selection reliability.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-TOOL-05",
      B: "MIS-TOOL-05",
      C: "MIS-TOOL-05",
    },
    primaryConceptId: "d2.distribution.role_scoped_toolsets",
    secondaryConceptIds: ["d2.distribution.constrained_tool_alternatives"],
    taskStatementId: "2.3",
    examDomain: "D2",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-2-3-02",
    correctOption: "C",
    winningRationale:
      "Replacing an unconstrained fetch_url tool with a domain-scoped load_document tool enforces URL/ID validation deterministically in code rather than relying on prompt compliance.",
    distractorRationales: {
      A: "Incorrect (DA-3): Weekly audit logs detect policy breaches only after arbitrary external requests already executed.",
      B: "Incorrect (DA-5): Optional prompt-controlled safety flags fail open because the model can omit or ignore them.",
      C: "Correct: Constrained domain-scoped tools validate inputs in code and remove off-domain access from the tool surface.",
      D: "Incorrect (DA-1): Few-shot persuasion guides style but cannot guarantee enforcement against unconstrained fetch_url calls.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      A: "MIS-TOOL-05",
      B: "MIS-TOOL-05",
      D: "MIS-TOOL-05",
    },
    primaryConceptId: "d2.distribution.constrained_tool_alternatives",
    secondaryConceptIds: ["d2.distribution.role_scoped_toolsets"],
    taskStatementId: "2.3",
    examDomain: "D2",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-2-3-03",
    correctOption: "B",
    winningRationale:
      "Providing one narrow fast-path tool (verify_fact) covers high-frequency lightweight checks efficiently while keeping broad research delegated through the coordinator.",
    distractorRationales: {
      A: "Incorrect (DA-5): Full web search access invites the synthesis agent to duplicate broad research work outside its role.",
      B: "Correct: A scoped cross-role fast-path tool avoids coordinator bottlenecks without sacrificing subagent specialization.",
      C: "Incorrect (DA-7): Collapsing all agents back into one 18-tool loop defeats context isolation and degrades selection accuracy.",
      D: "Incorrect (DA-4): Skipping claim verification sacrifices factual accuracy just to save coordinator round trips.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-TOOL-05",
      C: "MIS-TOOL-05",
      D: "MIS-TOOL-05",
    },
    primaryConceptId: "d2.distribution.scoped_fast_path_tools",
    secondaryConceptIds: ["d2.distribution.role_scoped_toolsets"],
    taskStatementId: "2.3",
    examDomain: "D2",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-2-3-04",
    correctOption: "A",
    winningRationale:
      "Forced named tool selection guarantees extract_metadata runs first on turn one, and tool_choice 'any' guarantees at least one tool call rather than plain text when supported (note live Runtime Note for 5.5 models).",
    distractorRationales: {
      A: "Correct: Forced named selection locks the required first step, and 'any' enforces tool invocation instead of conversational prose.",
      B: "Incorrect (DA-1): tool_choice 'auto' still permits the model to emit text or choose another tool first regardless of reminders.",
      C: "Incorrect (DA-4): Setting 'none' disables all tool execution on turn one rather than running extract_metadata.",
      D: "Incorrect (DA-2): Using 'any' without naming extract_metadata allows the wrong tool to run first and wastes retry cycles.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      B: "MIS-TOOL-06",
      C: "MIS-TOOL-06",
      D: "MIS-TOOL-06",
    },
    primaryConceptId: "d2.distribution.tool_choice_modes",
    secondaryConceptIds: ["d2.distribution.role_scoped_toolsets"],
    taskStatementId: "2.3",
    examDomain: "D2",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools",
    ],
    verifiedAt: "2026-12-21",
  },
];
