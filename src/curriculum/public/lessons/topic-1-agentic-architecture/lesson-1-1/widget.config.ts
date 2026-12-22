import type { WidgetConfig } from "@/curriculum/schema";

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-1-1-agent-loop",
  engineId: "agent-loop-stepper",
  title: "Agent Loop Stepper — stop_reason & tool_result Bundling",
  simplerViewSummary:
    "Step through three turns of a support-resolution agent to watch how stop_reason decides whether to run tools or finish, and how parallel tool results return in one user message.",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description: "Clean baseline trace starting at Turn 1 before the first tool_use response.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description:
        "Exits early on assistant text presence and splits parallel tool_result blocks across separate user turns.",
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description:
        "Drives loop continuation strictly from stop_reason === 'tool_use' and bundles all matching tool_result blocks first in a single user turn.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-1-1-loop-contract",
    title: "Repair the Agentic Loop Termination & Tool-Result Contract",
    prompt:
      "The broken loop terminates prematurely when Claude emits reasoning prose alongside tool_use and triggers HTTP 400 errors by splitting parallel tool_result blocks. Configure the loop to branch strictly on response.stop_reason and return all tool_result blocks together in one user turn.",
    successCriteriaSummary:
      "Termination uses stop_reason ('tool_use' vs 'end_turn'), parallel tool_results are bundled first in a single user message, and truncated max_tokens tool_use payloads are never executed.",
    checks: [
      {
        code: "STOP_REASON_GATE",
        description: "Loop checks response.stop_reason instead of text presence or prose keywords",
        field: "terminationMode",
        expected: "stop_reason",
      },
      {
        code: "SINGLE_USER_TOOL_RESULT_BUNDLE",
        description: "All parallel tool_result blocks are placed first in one user message",
        field: "toolResultBundling",
        expected: "single_user_turn_first",
      },
      {
        code: "MAX_TOKENS_TRUNCATION_GUARD",
        description:
          "Truncated tool_use blocks under stop_reason === 'max_tokens' are discarded before retry",
        field: "guardMaxTokensToolUse",
        expected: true,
      },
      {
        code: "PAUSE_TURN_RESUME",
        description:
          "stop_reason === 'pause_turn' resumes by re-sending the assistant content unchanged, never as a final answer",
        field: "pauseTurnHandling",
        expected: "resume_unchanged",
      },
    ],
  },
  crossLinkTargets: {
    nodeIds: [
      "node_model_request",
      "node_stop_reason_router",
      "node_tool_executor",
      "node_tool_result_bundle",
      "node_end_turn_exit",
      "node_max_tokens_guard",
      "node_pause_resume",
    ],
    fileIds: ["agent-loop.ts"],
    stepCount: 5,
  },
  engineConfig: {
    widgetId: "widget-lesson-1-1-agent-loop",
    scenarioLabel: "Freight Dispatch Resolution Agent",
    initialStepIndex: 0,
    maxSafetyIterations: 12,
    nodes: [
      { id: "node_model_request", label: "Model Request" },
      { id: "node_stop_reason_router", label: "stop_reason Router" },
      { id: "node_tool_executor", label: "Tool Executor" },
      { id: "node_tool_result_bundle", label: "Single-Turn tool_result Bundle" },
      { id: "node_end_turn_exit", label: "End Turn Exit" },
      { id: "node_max_tokens_guard", label: "max_tokens Guard" },
      { id: "node_pause_resume", label: "pause_turn Resume" },
    ],
    files: [
      {
        fileId: "agent-loop.ts",
        filename: "agent-loop.ts",
        language: "typescript",
        lines: [
          "while (turns < MAX_SAFETY_TURNS) {",
          "  const response = await client.messages.create({ model, tools, messages });",
          "  messages.push({ role: 'assistant', content: response.content });",
          "  if (response.stop_reason === 'end_turn') return extractFinalAnswer(response);",
          "  if (response.stop_reason === 'max_tokens') {",
          "    messages.pop(); // Discard partial turn; never execute truncated tool_use JSON",
          "    continue;",
          "  }",
          "  if (response.stop_reason === 'tool_use') {",
          "    const toolBlocks = response.content.filter((b) => b.type === 'tool_use');",
          "    const results = await Promise.all(toolBlocks.map(executeToolSafely));",
          "    messages.push({ role: 'user', content: results }); // All tool_result blocks first",
          "  }",
          "  if (response.stop_reason === 'pause_turn') {",
          "    continue; // Resume: assistant content already appended; add NO new user message",
          "  }",
          "}",
        ],
      },
    ],
    steps: [
      {
        stepIndex: 0,
        nodeId: "node_model_request",
        title: "Turn 1 — Send Request with Scoped Tools",
        stopReason: null,
        summary:
          "User asks to verify shipment #FR-8821 and check carrier delay credit eligibility.",
      },
      {
        stepIndex: 1,
        nodeId: "node_stop_reason_router",
        title: "Turn 1 Response — Text + Two Parallel tool_use Blocks",
        stopReason: "tool_use",
        summary:
          "Claude emits brief status prose AND two parallel tool_use calls; stop_reason is 'tool_use'.",
      },
      {
        stepIndex: 2,
        nodeId: "node_tool_executor",
        title: "Execute Read-Only Tools Concurrently",
        stopReason: "tool_use",
        summary: "Host executes lookup_shipment and check_sla_policy concurrently.",
      },
      {
        stepIndex: 3,
        nodeId: "node_tool_result_bundle",
        title: "Append Single User Turn Containing All tool_result Blocks",
        stopReason: "tool_use",
        summary:
          "Both tool_result blocks return immediately in one user message with no preceding text.",
      },
      {
        stepIndex: 4,
        nodeId: "node_end_turn_exit",
        title: "Turn 2 Response — stop_reason === 'end_turn'",
        stopReason: "end_turn",
        summary:
          "Model synthesizes verified tool findings into the final resolution and exits cleanly.",
      },
    ],
    alternateTraces: {
      max_tokens: [
        {
          stepIndex: 0,
          nodeId: "node_model_request",
          title: "Turn 1 — Request a Long Tool Payload",
          stopReason: null,
          summary:
            "The agent asks Claude to file a detailed carrier claim with a large JSON input.",
        },
        {
          stepIndex: 1,
          nodeId: "node_stop_reason_router",
          title: "Response Cut Off Mid tool_use",
          stopReason: "max_tokens",
          summary:
            "The output hit the token ceiling while Claude was writing the tool_use input; the JSON is incomplete.",
        },
        {
          stepIndex: 2,
          nodeId: "node_max_tokens_guard",
          title: "Decide What To Do With The Truncated Turn",
          stopReason: "max_tokens",
          summary:
            "A guard discards the partial turn; without it the host would try to execute malformed tool input.",
        },
        {
          stepIndex: 3,
          nodeId: "node_model_request",
          title: "Retry With A Higher Token Budget",
          stopReason: null,
          summary:
            "The host re-sends the conversation without the partial turn and a larger max_tokens.",
        },
        {
          stepIndex: 4,
          nodeId: "node_end_turn_exit",
          title: "Retry Response — stop_reason === 'end_turn'",
          stopReason: "end_turn",
          summary: "The complete tool call succeeded and Claude finished the task.",
        },
      ],
      pause_turn: [
        {
          stepIndex: 0,
          nodeId: "node_model_request",
          title: "Turn 1 — Request With A Server-Side Search Tool",
          stopReason: null,
          summary:
            "The agent asks Claude to research a carrier policy using a server-run web search tool.",
        },
        {
          stepIndex: 1,
          nodeId: "node_stop_reason_router",
          title: "Response Ends With stop_reason === 'pause_turn'",
          stopReason: "pause_turn",
          summary:
            "The server-side tool loop hit its iteration cap; the turn is paused, not finished.",
        },
        {
          stepIndex: 2,
          nodeId: "node_pause_resume",
          title: "Resume Or Mistake It For A Final Answer",
          stopReason: "pause_turn",
          summary:
            "Correct handling re-sends the assistant content unchanged with no new user message.",
        },
        {
          stepIndex: 3,
          nodeId: "node_model_request",
          title: "Continue The Paused Turn",
          stopReason: null,
          summary: "Claude picks up the server-side work exactly where it stopped.",
        },
        {
          stepIndex: 4,
          nodeId: "node_end_turn_exit",
          title: "Final Response — stop_reason === 'end_turn'",
          stopReason: "end_turn",
          summary: "The research completes and Claude exits the loop with the full answer.",
        },
      ],
    },
    presets: {
      reset: {
        stepIndex: 0,
        terminationMode: "stop_reason",
        toolResultBundling: "single_user_turn_first",
        guardMaxTokensToolUse: true,
        pauseTurnHandling: "resume_unchanged",
      },
      broken: {
        stepIndex: 1,
        terminationMode: "text_presence",
        toolResultBundling: "split_with_prefix_text",
        guardMaxTokensToolUse: false,
        pauseTurnHandling: "treat_as_end_turn",
      },
      reference_fix: {
        stepIndex: 4,
        terminationMode: "stop_reason",
        toolResultBundling: "single_user_turn_first",
        guardMaxTokensToolUse: true,
        pauseTurnHandling: "resume_unchanged",
      },
    },
  },
};
