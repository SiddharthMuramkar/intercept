import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-1-1-01",
    correctOption: "A",
    winningRationale:
      "Claude routinely emits explanatory text blocks in the same assistant turn as tool_use blocks. Checking response.stop_reason ('tool_use' vs. 'end_turn') is the authoritative programmatic contract for deciding whether to execute tools or finish the loop.",
    distractorRationales: {
      A: "Correct: response.stop_reason === 'tool_use' signals pending tool execution even when assistant prose accompanies the tool calls, while 'end_turn' marks genuine completion.",
      B: "Incorrect (DA-1): Prompt instructions forbidding prose carry a non-zero failure rate and treat a deterministic loop-control defect with a probabilistic prompt patch.",
      C: "Incorrect (DA-1): Parsing natural-language sentinel strings from prose is brittle and breaks whenever wording shifts or quoted text contains the marker.",
      D: "Incorrect (DA-7): Hardcoding four iterations wastes turns on simple requests and truncates deeper investigations prematurely.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      B: "MIS-LOOP-01",
      C: "MIS-LOOP-01",
      D: "MIS-LOOP-01",
    },
    primaryConceptId: "d1.loop.stop_reason_control",
    secondaryConceptIds: ["d1.loop.termination_antipatterns"],
    taskStatementId: "1.1",
    examDomain: "D1",
    sourceRefs: [
      "https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-1-1-02",
    correctOption: "B",
    winningRationale:
      "The Messages API requires every tool_use block in an assistant message to be answered by matching tool_result blocks placed first inside a single immediately following user message, with no preceding text block and no splitting across multiple user turns.",
    distractorRationales: {
      A: "Incorrect (DA-4): Splitting parallel tool_result blocks across separate consecutive user messages violates the immediate-next-turn pairing contract and conditions Claude to avoid parallel tool calls.",
      B: "Correct: Preserving the assistant turn verbatim and bundling all matching tool_result blocks first in one user message satisfies API validation and preserves parallel tool calling.",
      C: "Incorrect (DA-4): Omitting structured tool_result blocks leaves dangling tool_use IDs and fails Messages API validation immediately.",
      D: "Incorrect (DA-7): Forcing sequential single-tool turns throws away parallel latency gains instead of fixing the malformed message-history assembly.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-LOOP-02",
      C: "MIS-LOOP-02",
      D: "MIS-ORCH-02",
    },
    primaryConceptId: "d1.loop.tool_result_appending",
    secondaryConceptIds: ["d1.loop.stop_reason_control"],
    taskStatementId: "1.1",
    examDomain: "D1",
    sourceRefs: [
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-1-1-03",
    correctOption: "C",
    winningRationale:
      "A model-driven agentic loop governed by stop_reason lets Claude inspect each tool_result and dynamically choose only the tools relevant to the ticket—eliminating unnecessary hardware checks on software-only or decommissioned-device requests.",
    distractorRationales: {
      A: "Incorrect (DA-2): Hand-coding regex branches over static tool chains remains brittle as ticket categories evolve and duplicates reasoning Claude handles naturally in a tool loop.",
      B: "Incorrect (DA-7): Calling all six backend APIs unconditionally bloats context with irrelevant payloads and still triggers unwanted side effects.",
      C: "Correct: Model-driven dynamic tool selection in a stop_reason loop adapts the execution path to each tool result and exits via end_turn as soon as the issue is resolved.",
      D: "Incorrect (DA-1): Asking Claude to ignore irrelevant outputs after the fact does not stop the hardcoded pipeline from making erroneous hardware calls or creating bad tickets.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-TOOL-01",
      B: "MIS-TOOL-05",
      D: "MIS-LOOP-01",
    },
    primaryConceptId: "d1.loop.dynamic_tool_selection",
    secondaryConceptIds: ["d1.loop.stop_reason_control"],
    taskStatementId: "1.1",
    examDomain: "D1",
    sourceRefs: [
      "https://www.anthropic.com/engineering/building-effective-agents",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-1-1-04",
    correctOption: "D",
    winningRationale:
      "Using stop_reason === 'end_turn' as the sole normal completion check prevents premature keyword-triggered aborts, discarding truncated max_tokens tool_use turns avoids executing broken JSON, and keeping a high iteration cap protects against runaway loops without truncating legitimate multi-invoice work.",
    distractorRationales: {
      A: "Incorrect (DA-1): Keeping a tight iteration cap and another natural-language sentinel still relies on brittle prose parsing and arbitrary turn counts instead of stop_reason.",
      B: "Incorrect (DA-2): Adding an extra LLM round-trip per turn to ask 'Are you finished?' doubles latency and cost to duplicate what response.stop_reason already reports deterministically.",
      C: "Incorrect (DA-6): Waiting for empty response.content never works because normal final responses contain text, and removing the runaway safety cap risks infinite loops.",
      D: "Correct: Branching on stop_reason ('end_turn', 'tool_use', 'max_tokens') with a high emergency safety ceiling eliminates both false early exits and premature truncation.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-LOOP-01",
      B: "MIS-LOOP-01",
      C: "MIS-LOOP-01",
    },
    primaryConceptId: "d1.loop.termination_antipatterns",
    secondaryConceptIds: ["d1.loop.stop_reason_control"],
    taskStatementId: "1.1",
    examDomain: "D1",
    sourceRefs: [
      "https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/troubleshooting-tool-use",
    ],
    verifiedAt: "2026-12-21",
  },
];
