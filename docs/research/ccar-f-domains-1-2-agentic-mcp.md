# CCAR-F Domains 1 & 2 Technical Specification — Agentic Architecture, Agent SDK, Tool Design & MCP

> **Research Ticket:** [SiddharthMuramkar/intercept#3](https://github.com/SiddharthMuramkar/intercept/issues/3)  
> **Exam Scope:** Claude Certified Architect – Foundations (`CCAR-F`), **Exam Guide v1.2** (effective December 2026) — [Domain 1 (27%) + Domain 2 (18%) = **45% of scored exam items**](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)  
> **Snapshot Date:** December 21, 2026  
> **Primary Specs Verified:** Anthropic Messages API (`anthropic-version: 2026-10-21`), Claude Agent SDK (TypeScript v0.3.x / Python v0.2.x, bundling Claude Code v2.1.x), Model Context Protocol (MCP) **`2026-07-28`** (plus `2025-11-25` / `2025-06-18` / `2025-03-26` diff), and Anthropic Engineering guides.

---

## Executive Summary & Exam-vs-Runtime Version Delta

Domains 1 and 2 account for nearly half of `CCAR-F` (45%) and test whether a solution architect can design **deterministic, bounded, least-privilege agentic systems** across the Claude Messages API, Claude Agent SDK, Claude Code, and MCP ([CCAR-F Exam Guide v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)).

**Critical finding for Project Intercept curriculum authors:** Because `CCAR-F` v1.2 (December 2026) retains core task-statement wording originally authored in July 2026 (v1.0), **four material drifts exist between the exam guide's literal terminology and late-2026 runtime APIs**. Intercept must teach the exam's conceptual contract *and* accurately display current runtime behavior in code labs and interactive widgets so learners pass the exam without shipping broken code:

| Topic | What `CCAR-F` Exam Guide v1.2 States | Late-2026 Production Runtime Reality | Recommended Intercept Framing |
| --- | --- | --- | --- |
| **Subagent spawn tool name** | Calls it the `Task` tool and requires `allowedTools` to include `"Task"` ([CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)). | Renamed to **`Agent`** (before Claude Code v2.1.63, `tool_use` blocks used `"Task"`). `"Task"` remains accepted as an alias and still appears in the `system:init` `tools` list for backward compatibility ([Agent SDK Subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [TS Reference](https://code.claude.com/docs/en/agent-sdk/typescript), [Python Reference](https://code.claude.com/docs/en/agent-sdk/python)). | Teach `"Agent"` (formerly `"Task"`) and show event-matching against both `("Task", "Agent")`. |
| **Forced `tool_choice` (`any` / `tool`)** | Task 2.3 tests `tool_choice: "auto"`, `"any"`, and `{"type": "tool", "name": "..."}` to guarantee a tool call ([CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)). | **Returns HTTP 400 `invalid_request_error`** on Claude Opus 5.5, Sonnet 5.5, Fable 5.1/5.2, and Mythos 5.1/5.2, and whenever manual extended thinking (`thinking: {type: "enabled"}`) is active. Use `tool_choice: {"type": "auto"}` with `strict: true` or `output_config.format` on those models ([Define tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools), [API Errors](https://platform.claude.com/docs/en/api/errors)). | Teach all four `tool_choice` modes for the exam, with a callout badge flagging which models reject `any`/`tool` with HTTP 400. |
| **MCP protocol revision** | Tests `isError`, tools vs resources, `.mcp.json`, `${VAR}` expansion; does not test transport internals ([CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)). | **`2026-07-28`** made MCP **stateless**: removed `initialize`/`notifications/initialized`, `Mcp-Session-Id`, HTTP GET SSE endpoint, `resources/subscribe`, and `Last-Event-ID`; added `server/discover`, `subscriptions/listen`, Multi Round-Trip Requests (`InputRequiredResult`), `ttlMs`/`cacheScope`; deprecated Roots, Sampling, Logging, HTTP+SSE, and RFC 7591 DCR ([MCP 2026-07-28 Changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog)). Claude Code runs v1 (`1.x`) and v2 (`2.0` / `2026-07-28`) runtimes ([Claude Code MCP](https://code.claude.com/docs/en/mcp)). | Highlight `2026-07-28` as current spec while noting `2025-11-25`/`2025-06-18` differences where legacy tutorials still circulate. |
| **Structured outputs API field** | Focuses on structured output via `tool_use` ([CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)). | GA JSON outputs use **`output_config.format`** (no beta header); deprecated `output_format` requires beta header `structured-outputs-2025-11-13` and returns 400 without it (Python SDK v1.0+ raises `TypeError` for dict `output_format`) ([Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)). | Contrast `output_config.format` (response JSON) vs `strict: true` (tool input schema) vs classic `tool_use` extraction. |

---

## Domain 1: Agentic Architecture & Orchestration (27%)

### Exam Blueprint Map (Tasks 1.1–1.7)

Source: [CCAR-F Exam Guide v1.2 (PDF)](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf).

| Task | Official Objective | Primary Technical Surfaces |
| --- | --- | --- |
| **1.1** | Design and implement agentic loops for autonomous task execution | Messages API `stop_reason`, `tool_use`/`tool_result` alternation, parallel batches, server/client mixing |
| **1.2** | Orchestrate multi-agent systems with coordinator-subagent patterns | Hub-and-spoke routing, isolated subagent context, parallel fan-out, orchestrator-worker |
| **1.3** | Configure subagent invocation, context passing, and spawning | `Agent`/`Task` tool, `AgentDefinition`, `allowedTools`, explicit structured prompts, depth/concurrency caps |
| **1.4** | Implement multi-step workflows with enforcement and handoff patterns | Programmatic prerequisite gates vs prompt guidance, structured human-escalation handoffs |
| **1.5** | Apply Agent SDK hooks for tool call interception and data normalization | `PreToolUse`, `PostToolUse`, `hookSpecificOutput`, exit codes, format normalization, policy blocking |
| **1.6** | Design task decomposition strategies for complex workflows | Fixed prompt chaining (per-file + cross-file pass) vs dynamic adaptive decomposition, `Workflow` tool |
| **1.7** | Manage session state, resumption, and forking | `continue`, `resume`, `forkSession` / `fork_session`, `--resume <name>`, `SessionStore`, stale-context recovery |

---

### 1.1 Agentic Loop Mechanics & Messages API `stop_reason` Contract

#### Complete `stop_reason` State Matrix

Every successful Messages API response includes `stop_reason`, `stop_sequence`, and `stop_details` (`null` except on `refusal`). Unlike HTTP errors (4xx/5xx), `stop_reason` values — including `refusal` — arrive as normal **HTTP 200** responses ([Stop reasons and fallback](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)).

| `stop_reason` | API Surface | When It Occurs | Required Loop Action |
| --- | --- | --- | --- |
| `end_turn` | Messages API | Claude completed its turn naturally. | Exit loop and consume content. **Exception:** with async tools, a call answered with `status: "running"` may still be pending. Also guard against rare empty `end_turn` (2–3 tokens, `content: []`) — see pitfall below ([Stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)). |
| `tool_use` | Messages API | Claude emitted ≥1 client `tool_use` block (or a mixed batch containing a waiting `server_tool_use` / `mcp_tool_use` block). | Execute every client `tool_use`, append assistant `content` unchanged, append **one** `user` message containing **all** matching `tool_result` blocks first (no trailing text!), keep the same `tools` (and `mcp_servers`/`container` if present), and continue ([Stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons), [Server tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools)). |
| `pause_turn` | Messages API | A server-side tool loop (e.g., `web_search`) hit its iteration cap (default: **10 iterations per request**). Never emitted for client tools. | Append assistant `content` unchanged (including any incomplete `server_tool_use`), send the **same `tools`** (and `container.id` if present), and **do NOT append a `user` message** ([Stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons), [Server tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools)). |
| `max_tokens` | Messages API | Generation hit your `max_tokens` ceiling. | Check if `content[-1].type == "tool_use"` (truncated tool call JSON). Do **not** execute or append a broken `tool_use`; retry the request with higher `max_tokens` (or continue for text) ([Stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)). |
| `stop_sequence` | Messages API | Claude emitted one of your `stop_sequences`. | Inspect `response.stop_sequence` to see which string triggered termination ([Stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)). |
| `refusal` | Messages API | Safety classifiers declined to respond (returned as HTTP 200). | Inspect `response.stop_details` for policy category (`null` for all other stop reasons). For `reasoning_extraction`, revise prompt to keep reasoning in thinking blocks; otherwise retry on fallback model (fallback credit can avoid double prompt-cache cost where supported) ([Stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)). |
| `model_context_window_exceeded` | Messages API | Response filled the model's context window before hitting `max_tokens`. Native on Claude 4.5+; earlier models require beta header `model-context-window-exceeded-2025-08-26`. | Treat as truncated; compact/summarize context or split the request ([Stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)). |
| `tool_deferred` | Agent SDK (`PreToolUse`) | A `PreToolUse` hook returned `permissionDecision: "defer"` (non-interactive `-p` mode). | Pause turn cleanly so the host can resume the deferred call later ([Agent SDK Hooks](https://code.claude.com/docs/en/agent-sdk/hooks), [Hooks reference](https://code.claude.com/docs/en/hooks)). |

```mermaid
flowchart TD
    A["Send messages + tools to Messages API"] --> B{"Inspect stop_reason"}
    B -->|tool_use| C["Execute client tool_use blocks (parallel if safe)"]
    C --> D["Append assistant content AS-IS + 1 user message with ALL tool_results first (no trailing text)"]
    D --> E{"container or mcp_servers?"}
    E -->|Yes| F["Preserve container.id / mcp_servers / same tools"]
    E -->|No| G["Preserve same tools"]
    F --> A
    G --> A
    B -->|pause_turn| H["Append assistant content AS-IS, NO user message, keep same tools & container.id"]
    H --> A
    B -->|max_tokens| I{"Last block incomplete tool_use?"}
    I -->|Yes| J["Discard partial turn; retry with higher max_tokens"]
    I -->|No| K["Continue or surface truncated text"]
    J --> A
    B -->|refusal| L["Read stop_details; revise prompt or fallback model"]
    B -->|model_context_window_exceeded| M["Treat as truncated; compact / fresh session summary"]
    B -->|stop_sequence| N["Read stop_sequence; handle delimiter"]
    B -->|end_turn| O{"content empty?"}
    O -->|Yes| P["Fix message format; last resort: new user 'Please continue'"]
    O -->|No| Q["Return final answer"]
```

#### Turn Protocol & Parallel Tool-Use Rules

1. **Exact block pairing:** Every `tool_use` block (`{type: "tool_use", id, name, input}`) in an assistant turn must receive a matching `tool_result` block (`{type: "tool_result", tool_use_id, content, is_error?}`) in the **immediately following** `user` message — even when a tool failed or was skipped because an earlier sequential call failed ([Handle tool calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls), [Parallel tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use)).
   - *Skipped-call pattern:* Return `{"type": "tool_result", "tool_use_id": "toolu_02", "is_error": true, "content": "Not executed: the preceding write_file call failed."}` ([Parallel tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use)).
2. **One `user` message, `tool_result` blocks first:** Sending separate `user` messages per tool result *teaches Claude to stop calling tools in parallel*. Placing text *before* `tool_result` triggers 400 `tool_use ids were found without tool_result blocks immediately after`. Placing text *after* `tool_result` risks empty `end_turn` responses and **breaks mixed server/client turns** with 400 errors ([Parallel tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use), [Stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons), [Troubleshooting tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/troubleshooting-tool-use)).
3. **Mixed server + client tool calls:** When Claude calls a server tool (`web_search`) and a client tool in the same parallel batch, the API **does not run the server tool yet**. It returns `stop_reason: "tool_use"` containing an unpaired `server_tool_use` (or `mcp_tool_use`) block with no result block. Return **only** `tool_result` blocks for client `tool_use` calls — **never** for the waiting server/MCP call — and keep the same `tools` (and `mcp_servers`) array. Putting text after `tool_result` fails with `was found without a corresponding ... block` ([Server tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools), [Stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)).
4. **Programmatic tool calling (PTC) continuation:** With `code_execution_20260120` (or `code_execution_20260521`) and `allowed_callers: ["code_execution_20260120"]`, a client `tool_use` block carries a `caller` field naming the paused `code_execution` block. Return **only** `tool_result` blocks (text after them throws `only tool_result blocks are allowed`) **plus** the `id` from `response.container` ([Stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons), [Programmatic tool calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling)).
5. **Client execution order is yours:** The Messages API prescribes no order for multiple `tool_use` blocks in one turn — run read-only independent calls concurrently (`Promise.all`, `asyncio.gather`) and stateful/side-effecting calls sequentially ([Parallel tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use)).
6. **Loop termination discipline:** Always drive continuation via `stop_reason == "tool_use"` (plus `"pause_turn"` when server tools are enabled). Never parse natural-language completion signals ("I am done"), never test for presence of assistant text (Claude emits prose *alongside* `tool_use` blocks!), and treat `maxTurns` / iteration caps purely as **safety guardrails**, never as primary termination logic ([CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf), [How tool use works](https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works)).

> **Pitfall — Empty `end_turn` response:** Claude sometimes returns 2–3 tokens with `content: []` and `stop_reason: "end_turn"` if prior history conditioned it with user text blocks immediately after `tool_result`, or if you echo a completed response back unchanged. Fix history formatting first; only as a last resort append a new `{"role": "user", "content": "Please continue"}` message ([Stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)).

---

### 1.2 Architectural Patterns & Task Decomposition (Tasks 1.2 & 1.6)

#### Workflows vs Autonomous Agents

Anthropic defines **workflows** as systems where LLMs and tools are orchestrated through predefined code paths, and **agents** as systems where LLMs dynamically direct their own processes and tool usage ([Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)). Always choose the simplest pattern that demonstrably improves eval scores:

| Pattern | Control Flow | Best Fit | CCAR-F / Production Example |
| --- | --- | --- | --- |
| **Augmented LLM** | Single call + retrieval/tools/memory | Simple bounded tasks | Extraction or single Q&A lookup |
| **Prompt Chaining** | Fixed sequential steps + programmatic gates | Cleanly decomposable multi-stage tasks; trades latency for accuracy | Outline → gate check → draft; **per-file code review passes → cross-file integration pass** ([CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)) |
| **Routing** | Classifier dispatches to specialized prompt/tools/model | Distinct input categories with conflicting optimization needs | Support triage (refund vs tech vs billing); Haiku for easy queries, Sonnet/Opus for hard ones |
| **Parallelization** | Pre-defined **Sectioning** (subtasks) or **Voting** (diverse attempts) | Independent sub-analyses or higher-confidence consensus | Separate guardrail screener + answerer; multi-prompt vulnerability voting |
| **Orchestrator-Workers** | Lead LLM dynamically decomposes & delegates to parallel workers | Unpredictable subtasks / breadth-first exploration | Multi-agent research; multi-file refactoring |
| **Evaluator-Optimizer** | Generator ↔ rubric evaluator loop | Clear criteria + demonstrable gain from iterative critique | Literary translation; iterative research completeness check |
| **Autonomous Agent** | Open-ended tool loop grounded in environment feedback | Unpredictable step count, sandboxed & verifiable environment | Coding agent (SWE-bench tests); customer support resolution |

#### Multi-Agent Economics & Lessons from Production Research

From Anthropic's production multi-agent Research system ([How we built our multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)):

- **Accuracy win:** Lead Claude Opus 4 + parallel Claude Sonnet 4 subagents outperformed single-agent Opus 4 by **90.2%** on internal breadth-first research evals.
- **Why it works (variance decomposition):** On BrowseComp, three factors explained **95%** of performance variance — **token usage alone explained 80%**, alongside tool call count and model choice. Subagents act as *compression filters* with independent context windows.
- **Token cost multiplier:** Single agents consume **~4×** chat tokens; multi-agent systems consume **~15×** chat tokens. Only justify multi-agent orchestration for high-value tasks with genuine parallelism, context overflow, or broad tool surfaces — **not** tightly coupled coding tasks where every agent needs shared context.
- **Parallelization speedup:** Spawning **3–5 subagents in parallel** while each runs **3+ parallel tool calls** cut research wall-clock time by **up to 90%**.
- **Delegation contract:** Every subagent prompt must specify four items — **(1) objective, (2) output format, (3) tools & source guidance, and (4) clear task boundaries** — otherwise subagents duplicate searches or drift out of scope.
- **Effort scaling rules** (embed in orchestrator prompt to stop over-spawning, e.g., 50 subagents on trivial queries): simple fact-finding = 1 agent / 3–10 tool calls; direct comparison = 2–4 subagents / 10–15 calls each; complex research = >10 subagents with partitioned scope.
- **Plan persistence:** Save the lead agent's plan externally (e.g., memory/file) so truncation at 200k+ tokens never erases the overall research strategy.
- **Evaluation:** Start immediately with ~20 real queries; use an LLM-as-judge outputting 0.0–1.0 + pass/fail rubric (factual accuracy, citation accuracy, completeness, source quality, tool efficiency) because agents take different valid paths. Pair with human review (caught SEO content-farm bias).
- **Scale beyond turn-by-turn subagents:** For coordinating **dozens to hundreds** of agents, Claude Agent SDK (TypeScript v0.3.149+) provides the **`Workflow` tool**, moving orchestration into a script executed outside the conversation context ([Agent SDK Subagents](https://code.claude.com/docs/en/agent-sdk/subagents)).

#### Task Decomposition: Fixed vs Adaptive (Task 1.6)

- **Large code reviews:** Never cram 30 files into one pass (attention dilution). Use **prompt chaining**: focused per-file local analysis passes followed by a separate cross-file integration pass ([CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)).
- **Open-ended investigations** (e.g., *"add comprehensive tests to a legacy codebase"*): Use **dynamic adaptive decomposition** — map structure first, locate high-impact modules, build a prioritized plan, and adjust subtasks as dependencies surface.

---

### 1.3 Coordinator–Subagent Orchestration & Claude Agent SDK Reference (Tasks 1.2 & 1.3)

#### Hub-and-Spoke Context Isolation

All inter-subagent communication, routing, error handling, and synthesis pass through the **coordinator** — subagents never share memory or communicate peer-to-peer ([CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf), [Agent SDK Subagents](https://code.claude.com/docs/en/agent-sdk/subagents)).

| Non-Fork Subagent **Receives** | Non-Fork Subagent **Does NOT Receive** |
| --- | --- |
| Its own `AgentDefinition.prompt` + the `Agent`/`Task` call's `prompt` argument | Parent's full conversation history |
| Project `CLAUDE.md` (via `settingSources`, unless `omitClaudeMd: true` in TS SDK) | Parent's `systemPrompt` |
| Tool definitions (inherited from parent, or subset in `tools`, filtered for background runs) | Preloaded skill content (unless listed in `AgentDefinition.skills`, max first 32 distinct names) |
| Main session's extended thinking configuration | Intermediate findings from sibling subagents (must be passed explicitly!) |

> **Structured attribution handoff:** When passing prior findings to a synthesis subagent, separate **content from metadata** (e.g., `{claim, source_url, doc_name, page_number, excerpt}`) so attribution survives multi-hop summarization ([CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)). Also note: the parent may summarize a subagent's report — instruct it explicitly in `prompt`/`systemPrompt` if verbatim passthrough is required ([Agent SDK Subagents](https://code.claude.com/docs/en/agent-sdk/subagents)).

#### `AgentDefinition` Field Matrix (TypeScript & Python SDK)

Programmatic `agents` in `query()` override filesystem `.claude/agents/*.md` definitions of the same name. Note that Python keeps **camelCase** field names inside `AgentDefinition` to match the wire format ([Agent SDK Subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [TS Reference](https://code.claude.com/docs/en/agent-sdk/typescript), [Python Reference](https://code.claude.com/docs/en/agent-sdk/sdk-python)).

| Field | TS | Python | Required | Purpose & Edge-Case Behavior |
| --- | --- | --- | --- | --- |
| `description` | Yes | Yes | **Yes** | Natural-language trigger describing *when* the coordinator should delegate to this agent. |
| `prompt` | Yes | Yes | **Yes** | The subagent's system prompt. |
| `tools` | Yes | Yes | No | Explicit allow-scope of **available** tools. **Does NOT pre-approve them** — permission checks still run! If omitted, inherits every tool available to subagents. |
| `disallowedTools` | Yes | Yes | No | Removes tools. Supports MCP globs: `mcp__server`, `mcp__server__*`, `mcp__*`, and `Agent(fork)`. |
| `model` | Yes | Yes | No | `'fable' \| 'opus' \| 'sonnet' \| 'haiku' \| 'inherit'` or full model ID. |
| `mcpServers` | Yes | Yes | No | Extra MCP servers (by name or inline config). **Trap:** In TS SDK v0.3.327+, passing a `createSdkMcpServer()` object here is **ignored** with `CLAUDE_SDK_AGENT_IN_PROCESS_SERVER` — put in-process servers in top-level `Options.mcpServers`! |
| `skills` | Yes | Yes | No | Skill names to preload at startup (max first 32 distinct names). |
| `memory` | Yes | Yes | No | `'user' \| 'project' \| 'local'`. **Subtlety:** Enabling `memory` automatically grants `Read`, `Write`, and `Edit` even if `tools` omitted them! |
| `maxTurns` | Yes | Yes | No | Caps subagent turns; output is marked partial when hit (Claude Code v2.1.246+) and can be resumed. |
| `autoCompactWindow` | Yes (v0.3.296+) | No | No | Lower auto-compact window (≥ `100000` tokens) when running as a subagent. |
| `omitClaudeMd` | Yes (v0.3.271+) | No | No | Exclude user/project/local `CLAUDE.md` from initial context (managed policy files still load). |
| `background` | Yes | Yes | No | Force non-blocking background execution when invoked. |
| `effort` | Yes | Yes | No | `'low' \| 'medium' \| 'high' \| 'xhigh' \| 'max' \| number`. |
| `permissionMode` | Yes | Yes | No | Subject to **subagent inheritance rules** (parent `plan`/`acceptEdits`/`auto`/`bypassPermissions` overrides; see Section 1.4). |
| `initialPrompt` | Yes | Yes | No | Auto-submitted first user turn when running as main-thread agent; ignored as subagent. |

#### Spawning, Parallelism, Detection & Resumption

- **Coordinator prerequisite:** Include `"Agent"` (or legacy alias `"Task"`) in `allowedTools` to auto-approve subagent spawning ([Agent SDK Subagents](https://code.claude.com/docs/en/agent-sdk/subagents)).
- **Parallel spawning:** Emit **multiple `Agent`/`Task` `tool_use` blocks in a single coordinator turn**, not sequentially across turns ([CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)).
- **Foreground vs Background:** By default, spawned subagents launch in the background (`status: "async_launched"`); Claude blocks (`status: "completed"`) when its next step needs the report or when prompted to wait ([Agent SDK Subagents](https://code.claude.com/docs/en/agent-sdk/subagents)).
- **Built-in `general-purpose` & `fork` subagents:** Calling `Agent` with no `subagent_type` spawns built-in `general-purpose` unless `CLAUDE_AGENT_SDK_DISABLE_BUILTIN_AGENTS=1` is set (then fails with `subagent_type is required`). From Claude Code v2.1.302, Claude can invoke `subagent_type: "fork"` (copies full parent conversation) with zero config — block it with `disallowedTools: ["Agent(fork)"]` ([Agent SDK Subagents](https://code.claude.com/docs/en/agent-sdk/subagents)).
- **Detection across SDK versions:** Match `block.name in ("Task", "Agent")` in `tool_use` blocks. Subagent messages carry `parent_tool_use_id` (and `agent_id` in TS SDK v0.3.292+, matching `task_id` and stable across resumes). Notice `AgentInput.mode` and `team_name` are **deprecated and ignored** on Claude Code v2.1.212+ ([TS Reference](https://code.claude.com/docs/en/agent-sdk/typescript), [Agent SDK Subagents](https://code.claude.com/docs/en/agent-sdk/subagents)).
- **Subagent resumption:** Capture `session_id` + parse `agentId: <id>` from the `Agent` tool result text (built-in `Explore` and `Plan` may omit `agentId`; use custom or `general-purpose`). Resume with `resume: sessionId`, passing the **same `agents` definitions** ([Agent SDK Subagents](https://code.claude.com/docs/en/agent-sdk/subagents)).
- **Opus 5 delegation note:** Claude Opus 5 delegates more eagerly; the `claude_code` preset adds a line advising not to call `Agent` unless asked, but custom/empty `systemPrompt` omits it — always back prompt guidance with hard runtime limits ([Agent SDK Subagents](https://code.claude.com/docs/en/agent-sdk/subagents)).
- **Report safety scan:** From v2.1.210+, Claude Code scans a subagent's final report for instruction-shaped patterns (prompt injection defense) before returning it to the parent ([Agent SDK Subagents](https://code.claude.com/docs/en/agent-sdk/subagents)).

#### Bounded Autonomy Guardrails: Depth, Concurrency, Turns & Budget

Sources: [Agent SDK Subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [Agent SDK Configuration](https://code.claude.com/docs/en/agent-sdk/configuration), [TS Reference](https://code.claude.com/docs/en/agent-sdk/typescript).

| Guardrail | Mechanism | Default | Behavior at Limit & Subtle Traps |
| --- | --- | --- | --- |
| **Nesting depth** | `env: { CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH }` | `3` layers below main | Set `"1"` to forbid subagents from spawning children; bottom-layer agent does work itself. |
| **Concurrency** | `env: { CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS }` | ≥ `20` concurrent | Returns `tool_result`: `Concurrent subagent limit reached`. |
| **Turn cap** | `maxTurns` / `max_turns` | Unlimited | Ends with result subtype **`error_max_turns`**. **`0` = unlimited (no cap!)**. |
| **Spend cap** | `maxBudgetUsd` / `max_budget_usd` | Unlimited | Ends with **`error_max_budget_usd`**, stops running background subagents, refuses new spawns (`Budget limit reached`). **`0` is rejected at startup!** Client-side estimate can overshoot — leave headroom. Counts *only this call's own spend* (not restored totals from resumed sessions). |
| **Single-shot vs streaming error behavior** | `query()` error handling | Throws after yielding cap result | Single-shot `query()` **yields the cap result then raises** — wrap loop in `try/catch` to read `session_id` and resume with higher cap! In streaming input, `maxTurns` resets per message while `maxBudgetUsd` accumulates until `/clear` (TS streaming loop still throws on error result). |
| **TS vs Python `env` trap** | `options.env` | Language-divergent! | **TypeScript REPLACES** subprocess env — always spread `...process.env` to keep `PATH`! **Python MERGES** into inherited env. |

---

### 1.4 Enforcement, Permission Pipeline & Structured Handoffs (Task 1.4)

**Core architectural law:** Prompt instructions provide *probabilistic* compliance (non-zero failure rate). Whenever a business rule, sequencing prerequisite, or safety threshold requires *deterministic* compliance (e.g., *"block `process_refund` until `get_customer` returns a verified ID"*, *"block refunds > $500"*), enforce it **programmatically** via hooks, deny rules, or state-machine gates inside the tool handler ([CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)).

#### 6-Step Agent SDK Permission Evaluation Order

Every tool call traverses these steps strictly in order ([Configure permissions](https://code.claude.com/docs/en/agent-sdk/permissions)):

1. **Hooks (`PreToolUse`)** — Can `deny` outright, `defer`, `ask`, or `allow`. **Critical:** returning `allow` does **NOT** bypass Deny rules, Ask rules, or critical-path removals (`rm -rf ~`).
2. **Deny rules** (`disallowedTools` / `settings.json`) — Absolute block; `canUseTool` is NOT called. Applies **even in `bypassPermissions`** and even if a hook returned `allow`. Supports globs (`"*"`, `"mcp__*"`, `"Bash(rm *)"`). Note `Bash(rm *)` matches *as written* — `/bin/rm` bypasses that string pattern!
3. **Ask rules** (`settings.json`, interactive tools like `AskUserQuestion`, org-policy `ask` connectors, MCP `_meta["anthropic/requiresUserInteraction"]`, TS custom tool `permission_policy: "always_ask"`) — Forces `canUseTool` even in `bypassPermissions` (or **denies** in `dontAsk` mode).
4. **Permission mode** (`default`, `dontAsk`, `acceptEdits`, `bypassPermissions`, `plan`, `auto`).
5. **Allow rules** (`allowedTools` / `settings.json`) — Auto-approves listed tools (excluding network-path reads and critical-path removals).
6. **`canUseTool` callback** — Final fallback if unresolved (skipped & denied in `dontAsk` mode, or when `permissionPrompts: "none"` in TS SDK).

#### Permission Modes & Subagent Inheritance

| Mode | Behavior | Recommended Use |
| --- | --- | --- |
| `default` | Starts here (v2.1.302+ if unset). No mode auto-approvals; unresolved calls hit `canUseTool` (no callback = deny). | Interactive apps with custom approval callback |
| `dontAsk` | Any call that would prompt is **denied** without calling `canUseTool`. Allow-listed calls still run. | **Production lockdown pattern:** pair `allowedTools: ["Read", "Glob", "Grep"]` with `permissionMode: "dontAsk"` |
| `acceptEdits` | Auto-approves file edits & basic fs commands (`mkdir`, `rm`, `mv`, `cp`, `touch`) inside working dirs. | Trusted isolated workspace prototyping |
| `plan` | Exploration/planning only; file edits go to `canUseTool` **even if allow-ruled**. | Code review / architecture planning before edits |
| `auto` | Model classifier evaluates actions (shell, network) and allows/blocks. | Autonomous workflows with classifier guardrails |
| `bypassPermissions` | Approves everything except Deny/Ask/hooks/critical-path/`always_ask`. Must run non-root on Linux/macOS. | Ephemeral sandboxed CI only |

> **Subagent inheritance rule:** A subagent **inherits** `plan`, `acceptEdits`, `auto`, or `bypassPermissions` from the main session — so setting `permissionMode: "acceptEdits"` on a subagent **cannot** escape a parent in `plan` mode! Only under a `default` or `dontAsk` parent does the subagent's own `permissionMode` apply, and even then Claude Code **never** applies `"bypassPermissions"` on a subagent (v2.1.267+) ([Configure permissions](https://code.claude.com/docs/en/agent-sdk/permissions)).

> **Critical trap — `allowedTools` is NOT a restriction list:** `allowedTools: ["Read", "Grep"]` only *auto-approves* those tools — every other tool still exists and falls through to `permissionMode`/`canUseTool`! To actually **remove** tools from context, pass `disallowedTools` (or `AgentDefinition.tools`) and pair with `permissionMode: "dontAsk"` ([Configure permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [TS Reference](https://code.claude.com/docs/en/agent-sdk/typescript)).

#### Structured Human Escalation & Multi-Concern Patterns

When escalating mid-workflow to a human who **cannot see the agent's transcript**, compile a structured handoff summary ([CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)):

```json
{
  "handoff_reason": "POLICY_THRESHOLD_EXCEEDED",
  "customer_id": "cust_84921",
  "verified": true,
  "concerns": [
    { "id": "c1", "summary": "Duplicate charge on order #4410", "status": "resolved_locally" },
    { "id": "c2", "summary": "Damaged shipment refund request", "status": "needs_approval", "amount_usd": 750 }
  ],
  "root_cause": "Carrier damage confirmed via tracking event; single-tx auto-refund cap is $500.",
  "attempted_actions": ["get_customer", "verify_order_4410", "check_tracking"],
  "recommended_action": "Approve $750 refund or split into $500 + $250 per manager override policy."
}
```

For multi-concern tickets, decompose into distinct items, investigate independent items in parallel using shared verified context, then synthesize one unified resolution ([CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)).

---

### 1.5 Agent SDK Hooks: Interception, Normalization & Compliance (Task 1.5)

#### SDK Hook Event Availability Matrix

Source: [Agent SDK Hooks](https://code.claude.com/docs/en/agent-sdk/hooks) & [platform.claude.com Hooks](https://platform.claude.com/docs/en/agent-sdk/hooks).

| Hook Event | Python | TypeScript | Trigger & Primary Use Case |
| --- | :---: | :---: | --- |
| `PreToolUse` | Yes | Yes | Before tool executes — block (`deny`), prompt (`ask`), defer (`defer`), approve (`allow`), rewrite args (`updatedInput`) |
| `PostToolUse` | Yes | Yes | After tool succeeds — audit log, append `additionalContext`, normalize/replace output (`updatedToolOutput`) |
| `PostToolUseFailure` | Yes | Yes | After tool fails — log or handle execution errors |
| `PostToolBatch` | No | Yes | Once per resolved batch before next model call — inject conventions once |
| `UserPromptSubmit` | Yes | Yes | Prompt submission — inject dynamic context |
| `UserPromptExpansion` | No | Yes | User-typed command/MCP prompt expands before reaching Claude |
| `Stop` / `StopFailure` | Yes / No | Yes / Yes | Normal turn stop (save state) vs API-error stop (alerting) |
| `SubagentStart` / `SubagentStop` | Yes | Yes | Track parallel spawning & aggregate subagent results |
| `PreCompact` / `PostCompact` | Yes / No | Yes / Yes | Archive full transcript before compaction / log summary after |
| `PermissionRequest` / `PermissionDenied` | Yes / No | Yes / Yes | Custom permission handling / log auto-mode denials (`retry: true` ignored on no-verdict denials) |
| `SessionStart` / `SessionEnd` | No | Yes | Telemetry init / cleanup temporary resources |
| `Notification`, `Setup`, `MessageDisplay`, `Interrupt`, `PreModelSwitch`, `PostModelSwitch` | Varies | Yes | Status alerts, initialization, display reformatting, interrupt logging, model fallback guidance |

#### `PreToolUse` & `PostToolUse` Contracts

**Multi-hook precedence:** When multiple `PreToolUse` hooks disagree, most restrictive wins: **`deny` > `defer` > `ask` > `allow`** ([Agent SDK Hooks](https://code.claude.com/docs/en/agent-sdk/hooks), [Hooks reference](https://code.claude.com/docs/en/hooks)).

**Shell-hook exit codes vs stdout JSON** ([Hooks reference](https://code.claude.com/docs/en/hooks)):

| Stdout | Exit `0` | Exit `2` (Blocking) | Any other exit code |
| --- | --- | --- | --- |
| Valid JSON | Success — fields apply | **Blocking error** — `PreToolUse` stays blocked even if JSON says `"allow"`! | Ignored code — JSON fields decide (unless `onFailure: "block"`) |
| Invalid JSON | Non-blocking error (action proceeds!) | Blocking error (`stderr` = reason) | Non-blocking error (action proceeds!) |
| Plain text / empty | Success | Blocking error (`stderr` = reason) | Non-blocking error (action proceeds!) |

**`PreToolUse` JSON output** (return `{}` for no opinion; top-level `decision`/`reason` are **deprecated** for `PreToolUse` only!):

```json
{
  "hookSpecificOutput": {
    "hookEventName": "PreToolUse",
    "permissionDecision": "deny",
    "permissionDecisionReason": "Refund $750 exceeds $500 auto-approval cap; escalate via create_escalation_ticket.",
    "updatedInput": { "order_id": "4410", "amount_usd": 500 },
    "additionalContext": "Environment: production."
  }
}
```

- **`updatedInput` trap:** Replaces the **entire** input object — omit unchanged fields and they disappear! Permission rules re-evaluate against the *modified* input, and `updatedInput` is ignored on `"defer"`. Returning `"allow"` on `AskUserQuestion` or `ExitPlanMode` requires pairing with `updatedInput` ([Hooks reference](https://code.claude.com/docs/en/hooks)).

**`PostToolUse` JSON output** (normalizes heterogeneous MCP outputs — e.g., Unix epoch seconds, ISO-8601 strings, numeric status codes — *before* Claude reads them):

- `updatedToolOutput`: Replaces tool output for **both built-in and MCP tools** (preferred over legacy MCP-only `updatedMCPToolOutput`). **Trap:** Must match the tool's output shape (e.g., `{stdout, stderr, ...}` for `Bash`); malformed shape causes fallback to original output. Does **not** undo side effects or alter OTel telemetry (which records raw pre-hook output) ([Hooks reference](https://code.claude.com/docs/en/hooks)).
- `additionalContext`: Appends guidance alongside the tool result.
- `decision: "block"` + `reason`: Adds reason next to result (still shows original output unless replaced via `updatedToolOutput`).
- `classifierContext` (TS SDK v0.3.236+): Short note passed to the auto-mode permission classifier rather than Claude.

---

### 1.6 Session Management, Resumption, Forking & Persistence (Task 1.7)

Sources: [Work with sessions](https://code.claude.com/docs/en/agent-sdk/sessions), [Session storage](https://code.claude.com/docs/en/agent-sdk/session-storage), [Claude Code features](https://platform.claude.com/docs/en/agent-sdk/claude-code-features).

| Use Case | Mechanism | Notes |
| --- | --- | --- |
| Single-turn stateless run | One `query()`; TS `persistSession: false` (Python: `CLAUDE_CODE_SKIP_PROMPT_HISTORY` in `env`) | Suppresses JSONL transcript writes to disk. |
| Multi-turn in one process | Python `ClaudeSDKClient` / TS `continue: true` | Note: experimental TS V2 `createSession()` was **removed** in TS SDK v0.3.142! |
| Resume most recent in dir | `continue: true` (TS) / `continue_conversation=True` (Python) | Single-conversation apps; no ID tracking. |
| Resume specific session | `resume: sessionId` (CLI: `--resume <session-name-or-id>`) | Capture `session_id` from `ResultMessage` (always present, even on error) or init `SystemMessage`. |
| Branch without mutating original | `resume: sessionId, forkSession: true` (`fork_session=True` / `fork_session()`) | Remaps every `sessionId` and message UUID — **NOT a byte copy!** (`CopyObject` shortcut breaks IDs.) Supports `up_to_message_id`. |
| Cross-host / serverless resume | `sessionStore` / `session_store` (`append`, `load`, optional `listSessions`, `listSessionSummaries`, `delete`, `listSubkeys`) | `listSubkeys` is required to restore subagent transcripts during resume; without it only the main transcript restores! |

**Session Edge Cases & Exam Rules:**

1. **Sessions persist conversation, NOT the filesystem:** Forking or resuming never reverts or branches disk edits. Pair with `enableFileCheckpointing` to rewind file modifications ([Work with sessions](https://code.claude.com/docs/en/agent-sdk/sessions)).
2. **Stale tool results vs fresh summary session:** When resuming after external file edits, explicitly tell the agent what changed — or better, **start a fresh session seeded with a structured summary** whenever prior tool results are stale ([CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)).
3. **Storage path & cross-dir lookup:** `~/.claude/projects/<encoded-cwd>/*.jsonl` (override root with `CLAUDE_CONFIG_DIR`). From v2.1.223+, `resume` searches across directories on the same machine (earlier CLI versions scoped to cwd + worktrees).
4. **`settingSources` does NOT isolate everything:** Omitting `settingSources` equals `["user", "project", "local"]`. Even `settingSources: []` still reads **managed policy settings**, **`~/.claude.json` global config**, and **auto memory** (`~/.claude/projects/<project>/memory/`, disable via `autoMemoryEnabled: false` or `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`) ([Claude Code features](https://platform.claude.com/docs/en/agent-sdk/claude-code-features)).

---

## Domain 2: Tool Design & MCP Integration (18%)

### Exam Blueprint Map (Tasks 2.1–2.5)

Source: [CCAR-F Exam Guide v1.2 (PDF)](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf).

| Task | Official Objective | Primary Technical Surfaces |
| --- | --- | --- |
| **2.1** | Design effective tool interfaces with clear descriptions and boundaries | ACI design, intent consolidation, namespacing, splitting generic tools, prompt keyword interference |
| **2.2** | Implement structured error responses for MCP tools | MCP `isError`, 4-class taxonomy, `errorCategory`/`isRetryable`, local recovery vs escalation, empty-result distinction |
| **2.3** | Distribute tools appropriately across agents and configure `tool_choice` | Scoped 4–5 tool sets vs 18-tool overload, `tool_choice`, `strict: true`, Tool Search, constrained alternatives |
| **2.4** | Integrate MCP servers into Claude Code and agent workflows | `.mcp.json` vs `~/.claude.json`, `${VAR}`, resources vs tools vs prompts, community vs custom servers |
| **2.5** | Select and apply built-in tools (`Read`, `Write`, `Edit`, `Bash`, `Grep`, `Glob`) effectively | Incremental navigation, `Edit` unique-match fallback to `Read` + `Write`, Messages API built-in tools |

---

### 2.1 Effective Tool Interface & ACI Design (Task 2.1)

Treat the **Agent–Computer Interface (ACI)** with the same rigor as HCI — tools are a contract between deterministic systems and non-deterministic agents ([Building effective agents](https://www.anthropic.com/engineering/building-effective-agents), [Writing effective tools for agents](https://www.anthropic.com/engineering/writing-tools-for-agents)):

1. **Group around intent, not 1:1 API endpoints:** Fewer, workflow-shaped tools outperform raw REST wrappers. A single `create_issue_from_thread` beats chaining `get_thread` + `parse_messages` + `create_issue` + `link_attachment`; `get_customer_context` beats `get_customer_by_id` + `list_transactions` + `list_notes`; `search_contacts` beats `list_contacts` (which dumps every row into finite context!) ([Building agents with MCP](https://www.claude.com/blog/building-agents-that-reach-production-systems-with-mcp), [Writing effective tools](https://www.anthropic.com/engineering/writing-tools-for-agents)).
2. **Eliminate overlapping & generic tools:** Near-identical descriptions (`analyze_content` vs `analyze_document`) cause misrouting. Rename to unambiguous purposes (`extract_web_results`) or split overly generic tools into crisp contracts (`extract_data_points`, `summarize_content`, `verify_claim_against_source`) ([CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)).
3. **Namespace cleanly:** Prefix by service and resource (`asana_projects_search`, `jira_issues_search`) to establish crisp boundaries across dozens of MCP servers — test prefix vs suffix in evals ([Writing effective tools](https://www.anthropic.com/engineering/writing-tools-for-agents)).
4. **Descriptions are the primary routing signal:** Write like a great docstring for a new hire — specify what it does, **when to use it vs similar tools**, exact input formats, edge cases, return shape, and unambiguous parameter names (`user_id`, not `user`). Also audit **system prompts for keyword-sensitive wording** that accidentally overrides strong tool descriptions ([CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf), [Writing effective tools](https://www.anthropic.com/engineering/writing-tools-for-agents)).
   - *Measured impact:* Letting a tool-testing agent repeatedly call and rewrite a flawed MCP tool description cut downstream task completion time by **40%** ([Multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)).
5. **Poka-yoke formats & `input_examples`:** Avoid high-overhead formats (e.g., line-counted unified diffs, JSON-escaped code strings). Require absolute paths where relative paths trip models ([Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)). Add `input_examples` for nested/format-sensitive schemas (costs **~100 tokens** flat / **~200 tokens** nested; note the API may skip validating examples against `pattern` regexes, so validate yourself!) ([Define tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools)).
6. **Return high-signal, token-efficient context:** Resolve opaque alphanumeric UUIDs to human-interpretable names (or 0-indexed IDs) to cut hallucinations. Expose a `response_format: "concise" | "detailed"` enum (in Anthropic's Slack example, `concise` took **72 tokens vs 206 tokens**, ~⅓!). Paginate, filter, and truncate large outputs — Claude Code defaults to a **25,000-token** tool-response cap — and embed actionable steering instructions inside truncation notices ([Writing effective tools](https://www.anthropic.com/engineering/writing-tools-for-agents)).

---

### 2.2 Structured Error Responses: Messages API & MCP (Task 2.2)

#### Two Distinct MCP Error Channels

MCP explicitly separates unrecoverable framing failures from model-recoverable execution errors ([MCP 2026-07-28 Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools), [MCP 2025-11-25 Changelog](https://modelcontextprotocol.io/specification/2025-11-25/changelog)):

| Mechanism | Wire Format | When to Use | Should the LLM See It? |
| --- | --- | --- | --- |
| **JSON-RPC Protocol Error** | `{"jsonrpc":"2.0","id":3,"error":{"code":-32602,"message":"..."}}` | Unknown tool, malformed `CallToolRequest` envelope, missing resource (`-32602` in `2026-07-28`, previously `-32002`!), internal server failure (`-32603`), MCP spec codes `-32020..-32099` (`HeaderMismatch -32020`, `MissingRequiredClientCapability -32021`, `UnsupportedProtocolVersion -32022`). | Optional (*MAY*) — models rarely recover from framing/protocol errors. |
| **Tool Execution Error** | `{"jsonrpc":"2.0","id":4,"result":{"resultType":"complete","content":[...],"isError":true}}` | API/network failures, **input validation errors** (SEP-1303: date format, range), business-logic/policy violations, expired state handles. | **Yes (*SHOULD*)** — enables model self-correction and structured recovery! |

In the Anthropic Messages API, forward MCP `isError: true` as `"is_error": true` inside the `tool_result` block ([Handle tool calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)).

#### CCAR-F 4-Class Error Taxonomy & Payload Contract

Generic `"Operation failed"` errors break agentic recovery and trigger runaway "tool storms." Every failing MCP tool should return **structured metadata** ([CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)):

| `errorCategory` | Examples | `isRetryable` | Required Agent / Subagent Action |
| --- | --- | :---: | --- |
| `transient` | Timeout, HTTP 503, rate limit, connection reset | `true` | Back off & retry **locally inside the subagent** (bounded cap, e.g., 3 tries). Escalate only if exhausted, with partial results + attempted calls. |
| `validation` | Bad date format, invalid enum, missing field | `false` | Do **NOT** replay identical call; fix arguments using the actionable message and call again. |
| `business` | Refund > $500 policy, closed ticket, expired offer | `false` | Do **NOT** retry; surface the customer-friendly explanation and follow alternative workflow (e.g., escalation). |
| `permission` | HTTP 401/403, missing OAuth scope, RBAC denied | `false` | Do **NOT** retry; escalate to coordinator/human with missing scope/role. |
| *(Valid empty result)* | Successful SQL/search query matching 0 rows | `isError: false`! | **Never conflate with an access failure!** Return `isError: false` and explicit empty array/count (`matches: []`) so the agent doesn't retry needlessly. |

> **Spelling note from CCAR-F v1.2 PDF:** Task 2.2 names the field `isRetryable` in bullet 1 and `retriable: false` in bullet 2 ([CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)) — standardize production schemas on `isRetryable` (matching camelCase `errorCategory`) while flagging the synonym in study cards.

```json
{
  "resultType": "complete",
  "isError": true,
  "content": [
    {
      "type": "text",
      "text": "Refund of $750 exceeds the $500 single-transaction policy limit. Do not retry process_refund; ask the customer to open a manager-approval escalation."
    }
  ],
  "structuredContent": {
    "errorCategory": "business",
    "isRetryable": false,
    "code": "REFUND_LIMIT_EXCEEDED",
    "limit_usd": 500,
    "requested_usd": 750,
    "customerMessage": "Refunds above $500 require manager approval before processing."
  }
}
```

> **Note on `resources/read` empty-array rule:** For non-existent resources, MCP **MUST** return JSON-RPC `-32602` (clients should also accept legacy `-32002`) — **never** an empty `contents: []` array, which ambiguously mixes "exists but empty" with "does not exist" ([MCP 2026-07-28 Resources](https://modelcontextprotocol.io/specification/2026-07-28/server/resources)).

#### MCP `ToolAnnotations` (Security & Parallelism Hints)

Defined on each `Tool` in `tools/list` ([MCP 2026-07-28 Schema](https://modelcontextprotocol.io/specification/2026-07-28/schema), [Claude Code MCP](https://code.claude.com/docs/en/mcp)):

| Annotation | Default (Pessimistic!) | Meaning & Claude Code Runtime Effect |
| --- | :---: | --- |
| `readOnlyHint` | `false` | Does not modify environment. Claude Code runs `readOnlyHint: true` calls **in parallel** and may retry once on connection drop. |
| `destructiveHint` | `true` | Only meaningful when `readOnlyHint == false`. `false` = additive only. |
| `idempotentHint` | `false` | Only meaningful when `readOnlyHint == false`. Safe to repeat with same args; Claude Code may retry once on dropped HTTP connection. |
| `openWorldHint` | `true` | Interacts with external open world (e.g., web search) vs closed domain (e.g., local memory). |

**Security invariant:** All `ToolAnnotations` are **untrusted hints** — clients **MUST** ignore them for security/tool-use decisions when coming from untrusted servers ([MCP 2026-07-28 Schema](https://modelcontextprotocol.io/specification/2026-07-28/schema)).

---

### 2.3 Tool Distribution, `tool_choice`, Strict Schemas & Scaling (Task 2.3)

#### Scoped Tool Distribution (Least Privilege)

- **Selection degradation:** Giving one agent 18 tools instead of a focused 4–5 degrades selection accuracy; platform docs note accuracy drops sharply past **30–50 tools** ([CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf), [Tool search tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool)).
- **Prevent cross-role misuse:** A synthesis subagent handed web search tools will redo web searches instead of synthesizing. Restrict via `AgentDefinition.tools` / `disallowedTools: ["mcp__search__*"]`, and replace generic tools (`fetch_url`) with constrained alternatives (`load_document` validating allowed document URLs) ([CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)).

#### `tool_choice` Semantics & Late-2026 Model Compatibility

Sources: [Define tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools), [Parallel tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use), [API Errors](https://platform.claude.com/docs/en/api/errors).

| `tool_choice` Value | Effect (when supported) | `disable_parallel_tool_use: true` Effect | Manual Extended Thinking (`enabled`) | Claude Opus 5.5 / Sonnet 5.5 / Fable 5.1–5.2 / Mythos 5.1–5.2 |
| --- | --- | --- | :---: | :---: |
| `{"type": "auto"}` *(default w/ tools)* | Model decides whether to call 0+ tools | **At most 1** tool call (text still allowed) | Allowed | Allowed |
| `{"type": "any"}` | Must call ≥1 provided tool; no preamble text | **Exactly 1** tool call | **Error (400)** | **HTTP 400 `invalid_request_error`!** |
| `{"type": "tool", "name": "X"}` | Must call tool `X`; no preamble text | **Exactly 1** call to `X` | **Error (400)** | **HTTP 400 `invalid_request_error`!** |
| `{"type": "none"}` *(default w/o tools)* | Disables all tool calls | N/A | Allowed | Allowed |

*Notes:* `disable_parallel_tool_use` lives **inside `tool_choice`**, NOT at top level of the request — and setting it on a *later* turn won't undo earlier calls ([Troubleshooting tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/troubleshooting-tool-use)). On models that accept forced calls with **adaptive thinking** (e.g., Opus 5, Haiku 5.5), forcing `any`/`tool` **skips thinking** (no `thinking` block emitted) ([Define tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools)). On models rejecting forced tool use, stay on `auto` + prompt instructions + `strict: true` (for tool inputs) or `output_config.format` (for final JSON), and check the response for a `tool_use` block.

#### `strict: true` vs `output_config.format` & Property Mutual Exclusions

| Feature | Guarantees | Key Constraints & Traps |
| --- | --- | --- |
| **`strict: true`** (per tool) | Constrained-decoding JSON Schema validation on tool names & inputs (no `"2"` for `int`, no missing required keys). | Needs `additionalProperties: false`. Unsupported regex features (backreferences, `\b`, large `{n,m}`, lookahead/lookbehind) return 400. Unavailable on `mcp_toolset`, `computer_toolset_20260801`, `browser_toolset_20260801`. **Cannot combine with `code_execution` in `allowed_callers`!** ([Strict tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use), [Tool reference](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-reference)). |
| **`output_config.format`** (`{type: "json_schema", schema}`) | Guarantees valid JSON matching schema in final response's `text` block (SDK helpers: `client.messages.parse` / Pydantic / `zodOutputFormat()`). | **Parse only when `stop_reason == "end_turn"`** (refusal/`max_tokens` can yield invalid JSON; `enum`/`const` casing can drift). **Incompatible with Citations (400) and message prefilling.** Changing schema invalidates prompt cache ([Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)). |
| **HIPAA / ZDR caveat** | Both are ZDR & HIPAA eligible *with conditions*. | Compiled grammars are **cached up to 24h separately from message content** — **never put PHI inside property names, `enum`, `const`, or `pattern` regexes!** ([Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)). |
| **Tool Search Tool** (`tool_search_tool_regex_20251119` / `tool_search_tool_bm25_20251119`) | Marks catalog tools `defer_loading: true`; loads ~3–5 tools on demand via `tool_reference` blocks, cutting ~55k definition tokens by **>85%**. | At least one tool (usually tool search itself) must stay non-deferred (else 400 `All tools have defer_loading: true`). Regex variant uses Python `re.search()` (≤200 chars), BM25 uses NL (≤500 chars). **`defer_loading: true` cannot carry `cache_control`!** ([Tool search tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool), [Tool reference](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-reference)). |
| **Programmatic Tool Calling** (`allowed_callers: ["code_execution_20260120"]`) | Claude runs loops/filtering inside the sandboxed container, cutting multi-tool round trips & context bloat (**+11% BrowseComp/DeepSearchQA, −24% input tokens**). | Requires `code_execution_20260120+`; Haiku 4.5 accepts the type but does **not** support PTC or REPL state persistence. Cannot combine with `strict: true` ([Programmatic tool calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling), [Code execution tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool)). |

---

### 2.4 Model Context Protocol (MCP) Architecture & Integration (Task 2.4)

#### Protocol Revision Evolution (`2024-11-05` → `2026-07-28`)

| Aspect | Legacy (`2024-11-05` / `2025-03-26` / `2025-06-18`) | `2025-11-25` | Current **`2026-07-28`** |
| --- | --- | --- | --- |
| **Session model** | Stateful: `initialize` / `notifications/initialized` + `Mcp-Session-Id` | Stateful (same) | **Stateless!** Handshake & `Mcp-Session-Id` removed; every request carries `_meta` (`io.modelcontextprotocol/protocolVersion`, `clientCapabilities`, `clientInfo`). Stateful tools use explicit opaque handles in arguments ([Changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog)). |
| **Capability discovery** | `initialize` response | `initialize` response | **`server/discover`** RPC (mandatory on servers) ([Changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog)). |
| **HTTP transport** | `HTTP+SSE` (`2024-11-05`) → Streamable HTTP + GET SSE + `Last-Event-ID` (`2025-03-26`) | Streamable HTTP polling SSE (SEP-1699) | **POST-only Streamable HTTP** — GET stream & `Last-Event-ID` resumability **removed**; broken stream loses in-flight request (must retry with new ID). `HTTP+SSE` formally **Deprecated** ([Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http), [Changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog)). |
| **Subscriptions** | `resources/subscribe` / `unsubscribe` | Same | Replaced by **`subscriptions/listen`** single long-lived POST stream tagged with `io.modelcontextprotocol/subscriptionId` ([Changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog)). |
| **Server-to-client calls** | Server-initiated JSON-RPC requests (`roots/list`, `sampling/createMessage`, `elicitation/create`) | URL-mode elicitation + `tools`/`toolChoice` in sampling | **Multi Round-Trip Requests (MRTR):** server returns `InputRequiredResult` (`resultType: "input_required"`, `inputRequests`, `requestState`); client retries original method with **new `id`**, `inputResponses`, and `requestState`. All results carry `resultType: "complete" \| "input_required"` ([Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools), [Changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog)). |
| **Caching & HTTP routing** | Optional `listChanged` | Same | Required `ttlMs` + `cacheScope` (`"public" \| "private"`) on discover/list/read results; deterministic `tools/list` order (helps LLM prompt caching!); `Mcp-Method`/`Mcp-Name` headers + `x-mcp-header` → `Mcp-Param-*` (never mark secrets!) ([Changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog), [Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)). |
| **Schema & errors** | JSON Schema default varied; `-32002` resource not found | Default **JSON Schema 2020-12**; SEP-1303 validation errors as `isError: true` | Any 2020-12 keyword & any JSON value for `structuredContent`; resource not found moved to **`-32602`**; `-32020..-32099` reserved for MCP spec ([Changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog)). |
| **Tasks** | None | Experimental core tasks (SEP-1686) | Moved to optional extension **`io.modelcontextprotocol/tasks`** (`tasks/get`, `tasks/update`; `tasks/result`/`tasks/list` removed) ([Changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog)). |
| **Deprecations** | — | DCR still recommended -> CIMD added | **Deprecated** (12-mo minimum window): **Roots, Sampling, Logging**, **`HTTP+SSE`**, **`includeContext`**, **RFC 7591 Dynamic Client Registration** (use Client ID Metadata Documents) ([Changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog)). |

#### Transports & Wire Protocol (JSON-RPC 2.0, UTF-8)

| Transport | Mechanics | Security & Gotchas |
| --- | --- | --- |
| **`stdio`** | Client spawns subprocess; newline-delimited JSON-RPC over `stdin`/`stdout` (no embedded newlines). | **`stdout` MUST contain ONLY valid MCP JSON-RPC** (log everything — info/debug/error — to `stderr`!). Client must NOT assume `stderr` means error. **No OAuth** — read credentials from env vars. Claude Code shutdown: macOS/Linux sends `SIGINT` → 100 ms → `SIGTERM` → 400 ms → `SIGKILL`; Windows closes `stdin` → 300 ms → kills tree ([MCP stdio](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio), [Claude Code MCP](https://code.claude.com/docs/en/mcp)). |
| **Streamable HTTP** (`"http"` / `"streamable-http"`) | Single MCP endpoint accepting HTTP `POST`. Client sends `Accept: application/json, text/event-stream`. Notification → `202 Accepted` (empty body); request → `application/json` OR request-scoped `text/event-stream`. | **MUST validate `Origin` header** (invalid → HTTP `403 Forbidden`) to prevent DNS rebinding; bind local servers to `127.0.0.1` (not `0.0.0.0`) ([Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)). |
| **`sse` (HTTP+SSE)** | Legacy `2024-11-05` transport. | **Deprecated.** Claude Code v2.1.265+ auto-falls back from `--transport http` to SSE if server rejects HTTP ([Claude Code MCP](https://code.claude.com/docs/en/mcp)). |
| **`ws`** | Persistent WebSocket (Claude Code JSON config only; not `--transport`). | Header-only auth (`headers` / `headersHelper`); no OAuth ([Claude Code MCP](https://code.claude.com/docs/en/mcp)). |
| **`sdk` (in-process)** | `createSdkMcpServer()` inside Agent SDK host process. | **Cannot** be declared in `.mcp.json` or `~/.claude.json` (skipped!). Must go in `Options.mcpServers` ([Claude Code MCP](https://code.claude.com/docs/en/mcp), [TS Reference](https://code.claude.com/docs/en/agent-sdk/typescript)). |

#### Three Core MCP Primitives

| Primitive | Control Model | Wire Methods | Claude Code Surface & Best Use |
| --- | --- | --- | --- |
| **`tools`** | **Model-controlled** | `tools/list`, `tools/call` | Actions & queries (`inputSchema`, optional `outputSchema`/`structuredContent`, `isError`, `annotations`). Named `mcp__<server>__<tool>` (dots/spaces → `_`). Always prefer **community MCP servers** for standard SaaS (e.g., Jira) and custom servers for proprietary workflows ([CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)). |
| **`resources`** | **Application-driven** | `resources/list`, `resources/read`, `resources/templates/list` | Content catalogs (issue summaries, doc trees, DB schemas) identified by URI (`file://`, `https://`, `git://`, custom RFC 3986) — **reduces exploratory tool calls!** Referenced as `@server:protocol://path` interactively (plain text in `-p`). `ui://` / `text/html;profile=mcp-app` UI resources are hidden from `@` and resource lists ([MCP Resources](https://modelcontextprotocol.io/specification/2026-07-28/server/resources), [Claude Code MCP](https://code.claude.com/docs/en/mcp)). |
| **`prompts`** | **User-controlled** | `prompts/list`, `prompts/get` | Reusable templated messages & embedded resources. Surfaced as `/servername:promptname` or `/mcp__servername__promptname [args]`. *Gotcha:* server named `anthropic-skills` has prompts hidden (reserved name) ([MCP Prompts](https://modelcontextprotocol.io/specification/2026-07-28/server/prompts), [Claude Code MCP](https://code.claude.com/docs/en/mcp)). |

#### Authorization & Security (HTTP Transports)

Sources: [MCP Authorization](https://modelcontextprotocol.io/specification/latest/basic/authorization), [Security Considerations](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations), [Security Best Practices](https://modelcontextprotocol.io/specification/latest/basic/security_best_practices). *(Note: OAuth protocol internals are explicitly out of scope for `CCAR-F` itself, but essential for production Intercept engineering.)*

- **OAuth 2.1 Resource Server:** Authorization optional; if used on HTTP, MUST use HTTPS (redirect URIs: HTTPS or `localhost`), OAuth 2.1 + **PKCE `S256`** (refuse to proceed if `code_challenge_methods_supported` is absent!), **RFC 8707 Resource Indicators** (`resource` param + audience validation), **RFC 9728** Protected Resource Metadata (`.well-known` fallback), **RFC 9207 `iss` validation**, cryptographically random **`state`** (CSRF protection), and **Client ID Metadata Documents** (replacing deprecated RFC 7591 DCR).
- **Proxy confused-deputy defense:** Never pair a static third-party `client_id` + dynamic MCP client registration + cookie consent without explicit per-client consent confirmation.
- **Credential binding:** Key persisted client credentials by authorization server issuer; rotate refresh tokens for public clients.

#### `.mcp.json` Scoping, Expansion & Operational Gotchas in Claude Code

1. **Scope precedence (highest → lowest — whole entry wins, NO field merging!):**
   `managedMcpServers` (enterprise) → **Local** (`~/.claude.json`, current project) → **Project** (`.mcp.json`, git-committed for team!) → **User** (`~/.claude.json`, all projects) → Plugin-provided servers → `claude.ai` connectors *(in `-p`, Agent SDK, and VS Code, connectors rank **above** plugins!)* ([Claude Code MCP](https://code.claude.com/docs/en/mcp)).
2. **Environment variable expansion:** `${VAR}` and `${VAR:-default}` work in `command`, `args`, `env`, `url`, and `headers`.
   - *Empty-string trap:* `VAR=""` **counts as set**, so `${VAR:-default}` expands to `""`, NOT `default`! Unset the variable instead.
   - *`CLAUDE_PROJECT_DIR` trap:* Set inside the spawned stdio server's env, NOT Claude Code's own env — referencing it in `.mcp.json` requires `${CLAUDE_PROJECT_DIR:-.}`.
   - *Missing `type` trap:* A JSON entry with `url` and no `type` is read as `stdio` and **skipped with error**! Always set `"type": "http"` (or `"streamable-http"`, `"sse"`, `"ws"`).
3. **Workspace trust gate:** A cloned repo **cannot** self-approve its `.mcp.json` via committed `.claude/settings.json` (`enableAllProjectMcpServers` / `enabledMcpjsonServers`). Approvals stay `⏸ Pending approval` until trusted interactively (or approved in user/managed/`--settings`) ([Claude Code MCP](https://code.claude.com/docs/en/mcp)).
4. **SDK integration & permissions:** MCP tools require **explicit permission** (e.g., `allowedTools: ["mcp__github__list_issues"]` or `"mcp__github__*"`) — otherwise Claude sees them but cannot invoke them! In `query()`, `.mcp.json` loads only when `settingSources` includes `"project"` ([Agent SDK MCP](https://code.claude.com/docs/en/agent-sdk/mcp)).
5. **Timeouts, auto-backgrounding & runtimes:** Per-server `timeout` (ms, ≥1000) overrides `MCP_TOOL_TIMEOUT` (default ~28h); idle timeout defaults to 30 min (stdio) / 5 min (HTTP). Calls exceeding **2 min** (main loop) or **10 min** (Code Mode) auto-background. Control runtime with `MCP_SDK_GENERATION=v1|v2`, `MCP_PROTOCOL_NEGOTIATION=auto|legacy`, and `MCP_DISCOVERY_CACHE=1|0` ([Claude Code MCP](https://code.claude.com/docs/en/mcp)).
6. **Direct Messages API MCP Connector (Beta):** Send `mcp_servers: [{type: "url", url: "https://...", name, authorization_token?}]` + matching `mcp_toolset` in `tools` (one-to-one required!) with beta header `mcp-client-2026-11-21` / `mcp-client-2026-09-15` / `mcp-client-2025-11-20`. Config merges `configs[tool]` > `default_config` > system defaults. **Limitations:** tool calls only (no resources/prompts), publicly reachable HTTPS only (no local `stdio`) ([MCP connector](https://platform.claude.com/docs/en/agents-and-tools/mcp-connector), [Tool reference](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-reference)).
7. **Tool choice vs built-in bias:** If MCP tool descriptions are sparse, Claude defaults to familiar built-ins like `Grep` over richer MCP search tools — enhance MCP tool descriptions with exact capabilities & return fields ([CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)).

---

### 2.5 Built-In Tools Selection: Claude Code & Messages API (Task 2.5)

#### Claude Code Built-In Tools (Directly Tested on `CCAR-F`)

Source: [CCAR-F Exam Guide v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf).

| Tool | Primary Purpose | Architect Rule / Fallback |
| --- | --- | --- |
| **`Grep`** | Content search (regex for function names, callers, error strings, imports) | **Start here** for incremental codebase exploration — find entry points first rather than reading every file upfront. For wrapper modules, find exported names first, then `Grep` each name. |
| **`Glob`** | File-path pattern matching (`**/*.test.tsx`, extensions, directory layout) | Use `Glob` — never `Grep` or `Bash find` — when matching filenames/paths. |
| **`Read`** | Load full (or windowed) file contents | Follow imports discovered via `Grep` selectively. |
| **`Edit`** | Targeted modification using **unique anchor text** matching | Default choice for code edits. **Fallback:** When `Edit` fails due to non-unique anchor text, fall back to **`Read` full file → `Write`**. |
| **`Write`** | Full file creation / overwrite | New files, or `Read + Write` fallback when `Edit` cannot uniquely anchor. |
| **`Bash`** | Arbitrary shell execution (tests, builds, git, package tools) | Don't use `Bash` to emulate `Grep`/`Glob`/`Read`/`Edit` when structured tools suffice; scope with `Bash(npm test *)` rules (remembering path-alias bypasses!). |

#### Messages API Anthropic-Provided Tools Reference (Late 2026)

Source: [Tool reference](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-reference).

| Tool | `type` Value(s) | Execution | Beta Header | Notes |
| --- | --- | :---: | --- | --- |
| Web search | `web_search_20260318`, `20260209`, `20250305` | Server | None | `20260209+` adds dynamic filtering (free code exec!). |
| Web fetch | `web_fetch_20260318`, `20260309`, `20260209`, `20250910` | Server | None | `20260309` adds cache bypass; pair cite-then-fetch with `web_search`. |
| Code execution | `code_execution_20260521`, `20260120`, `20250825` | Server | None | `20260120+` enables REPL persistence + PTC (not Haiku 4.5). |
| Advisor tool | `advisor_20260301` | Server | `advisor-tool-2026-03-01` | Server-side advisor consultation. |
| Tool search | `tool_search_tool_regex_20251119`, `bm25_20251119` | Server | None | Undated aliases also accepted. |
| MCP connector | `mcp_toolset` | Server | `mcp-client-2026-11-21` / `09-15` / `11-20` | Remote HTTPS MCP tools only. |
| Memory | `memory_20250818` | Client | None | File-dir persistence across conversations. |
| Bash | `bash_20250124` | Client | None | Anthropic schema, your sandbox executes. |
| Text editor | `text_editor_20250728` (Claude 4+), `20250124` | Client | None | Model-keyed version selection. |
| Computer use | `computer_toolset_20260801`, `20251124`, `20250124` | Client | None (`20260801`) | Stable client toolset takes no `name` or display dims. |
| Browser use | `browser_toolset_20260801` | Client | None | Client toolset (`allowed_callers: ["direct"]` only). |
| Wait | `wait_20261101` | Client | None | Used with async tool calls. |

---

## Exam Traps & Anti-Patterns Table

| # | Domain | Wrong Intuition / Common Exam Distractor | Correct Architect Answer | Primary Source |
| :-: | :---: | --- | --- | --- |
| 1 | D1 (1.1) | Stop agent loop when assistant returns non-empty text, contains `"DONE"`, or hits `max_iterations` as main stop condition. | Continue while `stop_reason == "tool_use"` (and `"pause_turn"` for server tools); stop on `"end_turn"`. Iteration caps are safety nets only. | [CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf), [Stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons) |
| 2 | D1 (1.1) | Send one `user` message per `tool_result`, or append `"Here are the results:"` text after `tool_result`. | Put **all** `tool_result` blocks for a turn in **one** `user` message, **before** any text (better: no text). Splitting disables parallel calling; trailing text breaks mixed server/client turns & PTC. | [Parallel tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use), [Stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons) |
| 3 | D1 (1.1) | On `pause_turn`, add a `"Continue"` user message or return a `tool_result` for the waiting `server_tool_use`. | Append assistant content unchanged, **no `user` message**, keep same `tools` (and `container.id`). Server tool loops cap at 10 iterations per call. | [Server tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools) |
| 4 | D1 (1.1) | Execute or append a truncated `tool_use` block when `stop_reason == "max_tokens"`. | Detect `stop_reason == "max_tokens"` + `content[-1].type == "tool_use"` and retry the request with higher `max_tokens`. | [Stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons) |
| 5 | D1 (1.2) | Expect subagents to automatically see the coordinator's conversation history or sibling findings. | Non-fork subagents start with **isolated context**. Explicitly pass every needed finding (content + source metadata) in the `Agent`/`Task` prompt. | [CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf), [Agent SDK Subagents](https://code.claude.com/docs/en/agent-sdk/subagents) |
| 6 | D1 (1.3) | Call `Agent`/`Task` sequentially one per coordinator turn for independent research branches. | Emit multiple `Agent`/`Task` `tool_use` blocks in a **single** coordinator response to run subagents concurrently. | [CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf), [Multi-agent research](https://www.anthropic.com/engineering/multi-agent-research-system) |
| 7 | D1 (1.3) | Use `allowedTools: ["Read", "Grep"]` assuming it blocks `Bash` and `Write`. | `allowedTools` only **auto-approves**; unlisted tools remain callable! Restrict via `disallowedTools` (or `AgentDefinition.tools`) + `permissionMode: "dontAsk"`. | [Configure permissions](https://code.claude.com/docs/en/agent-sdk/permissions) |
| 8 | D1 (1.3) | Set `maxBudgetUsd: 0` or `maxTurns: 0` expecting a locked/zero-budget dry run, or pass `env: { FOO: "1" }` in TS SDK. | `maxTurns: 0` = **unlimited**; `maxBudgetUsd: 0` **fails startup**. TS `env` **replaces** subprocess env (spread `...process.env`!). | [Agent SDK Configuration](https://code.claude.com/docs/en/agent-sdk/configuration), [Agent SDK Subagents](https://code.claude.com/docs/en/agent-sdk/subagents) |
| 9 | D1 (1.3) | Put `createSdkMcpServer()` inside `AgentDefinition.mcpServers`. | Ignored in TS SDK v0.3.327+ with `CLAUDE_SDK_AGENT_IN_PROCESS_SERVER` warning; register in top-level `Options.mcpServers`. | [TS Reference](https://code.claude.com/docs/en/agent-sdk/typescript) |
| 10 | D1 (1.4) | Add `"CRITICAL: Never refund > $500 or skip get_customer!"` in the system prompt for compliance. | Prompts are **probabilistic**. Use **programmatic gates / `PreToolUse` hooks** whenever compliance must be deterministic (100%). | [CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf) |
| 11 | D1 (1.5) | Assume a `PreToolUse` hook returning `"allow"` overrides `disallowedTools` deny rules, or exit code `1` with invalid JSON blocks the call. | Deny rules & Ask rules **still run** even if a hook returns `"allow"`. Exit code `1` with invalid JSON is **non-blocking** (only exit **`2`** blocks unconditionally!). | [Hooks reference](https://code.claude.com/docs/en/hooks), [Configure permissions](https://code.claude.com/docs/en/agent-sdk/permissions) |
| 12 | D1 (1.5) | Return only changed keys in `PreToolUse` `updatedInput`, or assume `PostToolUse` `updatedToolOutput` undoes side effects. | `updatedInput` replaces the **entire** input object. `PostToolUse` fires *after* execution and only alters what Claude sees (not disk/API/OTel). | [Hooks reference](https://code.claude.com/docs/en/hooks) |
| 13 | D1 (1.6) | Pass a 30-file PR in one single prompt, or use multi-agent for tightly coupled coding edits. | Use prompt chaining (per-file + cross-file pass) to prevent attention dilution. Multi-agent costs ~15× chat tokens — save it for breadth-first parallelism. | [CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf), [Multi-agent research](https://www.anthropic.com/engineering/multi-agent-research-system) |
| 14 | D1 (1.7) | Assume `forkSession: true` branches the filesystem, or copy JSONL bytes directly in `SessionStore`, or blindly `--resume` after major external refactors. | Fork remaps UUIDs & `sessionId` (never branches disk — use file checkpointing!). With stale tool results, start a **new session with a structured summary**. | [Work with sessions](https://code.claude.com/docs/en/agent-sdk/sessions), [Session storage](https://code.claude.com/docs/en/agent-sdk/session-storage), [CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf) |
| 15 | D2 (2.1) | Mirror every REST endpoint 1:1 as an MCP tool, or keep vague overlapping tools (`analyze_content` vs `analyze_document`). | Consolidate around **user intent**; split generic catch-alls into crisp, non-overlapping purpose-specific contracts; audit system prompts for conflicting keywords. | [Writing effective tools](https://www.anthropic.com/engineering/writing-tools-for-agents), [CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf) |
| 16 | D2 (2.2) | Return JSON-RPC protocol errors for bad user dates/business violations, return `"Operation failed"`, or treat 0 query matches as `isError: true`. | Use `isError: true` + `{errorCategory, isRetryable, description}` for execution/validation/business errors (so model recovers/escalates). Valid empty result = **`isError: false`**! | [MCP 2026-07-28 Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools), [CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf) |
| 17 | D2 (2.3) | Give every subagent all 18+ tools "just in case", or blindly send `tool_choice: {"type": "any"}` on Opus 5.5 / Sonnet 5.5 / manual thinking. | Scope each subagent to **4–5 role-relevant tools** (or use Tool Search for large catalogs). Forced `any`/`tool` returns **HTTP 400** on Opus 5.5/Sonnet 5.5/Fable 5.1–5.2/Mythos 5.1–5.2 and manual extended thinking! | [CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf), [API Errors](https://platform.claude.com/docs/en/api/errors) |
| 18 | D2 (2.3) | Combine `defer_loading: true` + `cache_control`, or `strict: true` + `code_execution` caller, or put PHI in a `strict: true` `enum`. | All three fail or violate compliance: mutual exclusions return 400, and compiled schemas are cached separately up to 24h (keep PHI out of schema!). | [Tool reference](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-reference), [Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) |
| 19 | D2 (2.4) | Hardcode tokens in committed `.mcp.json`, omit `"type": "http"` on URL entries, log debug prints to `stdout` in `stdio` MCP servers, or trust `ToolAnnotations` from untrusted servers. | Use `${VAR}` (watch empty-string trap!) in `.mcp.json`; always set `"type"`; log strictly to `stderr`; treat `ToolAnnotations` as untrusted hints! | [Claude Code MCP](https://code.claude.com/docs/en/mcp), [MCP stdio](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio), [MCP Schema](https://modelcontextprotocol.io/specification/2026-07-28/schema) |
| 20 | D2 (2.5) | Use `Read` on every file upfront, `Bash grep` instead of `Grep`, or keep retrying `Edit` when anchor text repeats. | `Grep` content → `Glob` paths → `Read` selectively. When `Edit` fails non-unique match, fall back to **`Read` → `Write`**. | [CCAR-F v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf) |

---

## Interactive Widget Ideas for Project Intercept

Each widget maps directly to a high-weight `CCAR-F` Task Statement and lets learners **manipulate live state and watch real API/runtime errors fire** rather than passively reading docs:

| # | Widget Name | Task | Interactive State & Controls | "Aha!" Failure Mode Simulated |
| :-: | --- | :---: | --- | --- |
| 1 | **`stop_reason` Agent Loop Stepper** | 1.1 | Toggle response `stop_reason` (`tool_use`, `pause_turn`, `max_tokens` w/ partial tool block, `refusal`, `model_context_window_exceeded`, `end_turn` empty), inject trailing text after `tool_result`, drop `container.id`, or split parallel `tool_result`s into 2 user turns. | Live API validator fires real 400 error strings (`tool_use ids were found without tool_result blocks`, `was found without a corresponding web_search_tool_result`, `only tool_result blocks are allowed`) and shows exact next valid request JSON. |
| 2 | **Coordinator → Subagent Fan-Out & Context-Isolation Simulator** | 1.2 / 1.3 | Switch between sequential vs single-turn parallel `Agent` calls, toggle passing structured citations vs omitting parent context, adjust `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` / `CONCURRENT_SUBAGENTS` / `maxBudgetUsd`, and watch token bar (1× chat vs 4× agent vs 15× multi-agent!). | Learner watches a subagent hallucinate *"I don't know the customer ID"* when context isn't forwarded, and sees latency drop sharply when switching from serial turns to one parallel batch. |
| 3 | **6-Step Permission Pipeline & `PreToolUse` Hook Debugger** | 1.4 / 1.5 | Pick a tool call (e.g., `process_refund($750)` or `Bash("rm -rf ~")`), toggle `PreToolUse` hook return (`allow`/`deny`/`ask`/`defer`, exit `0`/`1`/`2`, valid/invalid JSON), `disallowedTools`, `allowedTools`, `permissionMode` (`default`–`bypassPermissions`), and parent `plan` mode. | Proves visually why `PreToolUse: allow` **cannot** defeat a Deny rule, why `allowedTools` doesn't block unlisted tools, why `exit 1` + broken JSON fails open, and why a child `acceptEdits` subagent stays trapped in parent `plan` mode. |
| 4 | **`PostToolUse` Data Normalizer Sandbox** | 1.5 | Feed messy heterogeneous mock MCP payloads (`1766319228` Unix epoch, `"2026-12-21T12:00Z"`, HTTP status `200`/`429`) and edit a live JS normalization hook outputting `updatedToolOutput` vs `additionalContext`. | Shows Claude's view *before* vs *after* hook, plus demonstrates why telemetry still sees raw pre-hook output and why malformed `Bash` shapes fall back to raw output. |
| 5 | **Session Branching & Stale-Context Time Machine** | 1.7 | Visual DAG of turns with UUIDs; click **Continue**, **Resume**, **Fork at Message** (`fork_session` remapping UUIDs), or **Mutate Disk Externally**. Toggle `enableFileCheckpointing`. | Demonstrates visually that `forkSession` clones conversation UUIDs **without** cloning files on disk, and scores why a fresh summary session beats resuming stale tool results after a big refactor. |
| 6 | **Workflow-vs-Agent Pattern Chooser** | 1.2 / 1.6 | Given 6 scenario cards (30-file PR, customer refund ticket, breadth-first competitor audit, email triage, literary translation, legacy repo tests), drag onto the 7 Anthropic patterns (`Prompt Chain`, `Routing`, `Parallel`, `Orchestrator-Workers`, `Evaluator-Optimizer`, `Agent`, `Single Call`). | Gives instant cost/latency/predictability trade-off radar & flags over-engineered multi-agent traps. |
| 7 | **Tool Description & ACI Diff Lab** | 2.1 | Side-by-side bloated 1:1 REST API toolset (8 endpoints returning UUIDs & 20k tokens) vs consolidated intent-driven toolset (`get_customer_context`, `response_format: "concise" \| "detailed"`, non-overlapping names). Toggle misleading keyword in system prompt! | Live simulated token meter (206 → 72 tokens) + misrouting probability indicator showing how overlapping names (`analyze_content` vs `analyze_document`) or prompt keywords hijack tool selection. |
| 8 | **`isError` Recovery Flow Router** | 2.2 | Trigger 5 live mock MCP responses (`HTTP 503 timeout`, `invalid date format`, `$750 > $500 refund`, `403 missing scope`, `0 matching rows`) with toggleable `"Operation failed"` vs structured `{errorCategory, isRetryable}` + JSON-RPC `-32602`. | Shows runaway retry "tool storm" on generic errors vs clean bounded local retry (`transient`), arg correction (`validation`), customer message stop (`business`), escalation (`permission`), and non-error empty pass (`isError: false`). |
| 9 | **`tool_choice` + Strict/Search/PTC Compatibility Matrix** | 2.3 | Pick model (`Opus 5.5`, `Sonnet 5.5`, `Opus 5`, `Haiku 4.5`), thinking mode (`off`, `adaptive`, `manual`), `tool_choice` (`auto`/`any`/`tool`/`none`), `disable_parallel_tool_use`, `strict`, `defer_loading`, `cache_control`, `allowed_callers`, `citations`. | Real-time rule engine flashes green/yellow/red **with exact HTTP 400 message** and teaches every late-2026 mutual exclusion (`defer_loading + cache_control`, `strict + code_execution`, `any` on 5.5 models, Tool Search token savings meter: 55k → 7k!). |
| 10 | **MCP Primitive, Scope & `2026-07-28` Wire Inspector** | 2.4 / 2.5 | Two tabs: (a) Match scenarios to **Tool vs Resource vs Prompt** & test `.mcp.json` precedence + `${VAR:-default}` empty-string bug + missing `type` error; (b) Toggle MCP `2025-11-25` vs **`2026-07-28`** wire frames (`initialize` vs `server/discover`, `resources/subscribe` vs `subscriptions/listen`, MRTR `InputRequiredResult`, `-32002` vs `-32602`). | Learners catch the real `.mcp.json` config bugs immediately and internalize the stateless `2026-07-28` wire model without memorizing obsolete handshakes. |

---

## References & Primary Sources

### Exam Guide
- [Claude Certified Architect – Foundations Exam Guide (v1.2, Dec 2026, PDF)](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)

### Anthropic Messages API Docs (`platform.claude.com`)
- [Stop reasons and fallback](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)
- [How tool use works](https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works)
- [Handle tool calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)
- [Define tools (incl. `tool_choice` & `input_examples`)](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools)
- [Parallel tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use)
- [Server tools (`pause_turn` & mixed turns)](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools)
- [Troubleshooting tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/troubleshooting-tool-use)
- [API Errors (forced tool use not supported)](https://platform.claude.com/docs/en/api/errors)
- [Strict tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use)
- [Structured outputs (`output_config.format`, ZDR/HIPAA)](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- [Tool search tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool)
- [Programmatic tool calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling)
- [Code execution tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool)
- [Tool reference (all Anthropic-provided tools & exclusions)](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-reference)
- [MCP connector (beta)](https://platform.claude.com/docs/en/agents-and-tools/mcp-connector)

### Claude Agent SDK & Claude Code Docs (`code.claude.com` / `platform.claude.com`)
- [Agent SDK reference — TypeScript](https://code.claude.com/docs/en/agent-sdk/typescript)
- [Agent SDK reference — Python](https://code.claude.com/docs/en/agent-sdk/sdk-python)
- [Subagents in the SDK](https://code.claude.com/docs/en/agent-sdk/subagents)
- [Intercept and control agent behavior with hooks](https://code.claude.com/docs/en/agent-sdk/hooks) & [platform.claude.com Hooks](https://platform.claude.com/docs/en/agent-sdk/hooks)
- [Hooks reference (exit codes & `hookSpecificOutput`)](https://code.claude.com/docs/en/hooks)
- [Configure permissions](https://code.claude.com/docs/en/agent-sdk/permissions)
- [Configure your agent (`maxTurns`, `maxBudgetUsd`, `settingSources`)](https://code.claude.com/docs/en/agent-sdk/configuration)
- [Work with sessions](https://code.claude.com/docs/en/agent-sdk/sessions)
- [Persist sessions to external storage (`SessionStore`)](https://code.claude.com/docs/en/agent-sdk/session-storage)
- [Use Claude Code features in the SDK (`settingSources` caveats)](https://platform.claude.com/docs/en/agent-sdk/claude-code-features)
- [Connect to external tools with MCP (Agent SDK)](https://code.claude.com/docs/en/agent-sdk/mcp)
- [Give Claude custom tools (`createSdkMcpServer`)](https://code.claude.com/docs/en/agent-sdk/custom-tools)
- [Connect Claude Code to tools via MCP (`.mcp.json`, scopes, v1/v2 runtimes)](https://code.claude.com/docs/en/mcp)

### Model Context Protocol (MCP) Official Specification (`modelcontextprotocol.io`)
- [Key Changes — Revision `2026-07-28`](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
- [Key Changes — Revision `2025-11-25`](https://modelcontextprotocol.io/specification/2025-11-25/changelog)
- [Schema Reference (`2026-07-28` — `Tool`, `ToolAnnotations`)](https://modelcontextprotocol.io/specification/2026-07-28/schema)
- [Transports Overview (`2026-07-28`)](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports)
- [stdio Transport (`2026-07-28`)](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio)
- [Streamable HTTP Transport (`2026-07-28`)](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [Tools (`2026-07-28`)](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
- [Resources (`2026-07-28`)](https://modelcontextprotocol.io/specification/2026-07-28/server/resources)
- [Prompts (`2026-07-28`)](https://modelcontextprotocol.io/specification/2026-07-28/server/prompts)
- [Authorization (latest)](https://modelcontextprotocol.io/specification/latest/basic/authorization)
- [Authorization Security Considerations (`2026-07-28`)](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations)
- [Security Best Practices (latest)](https://modelcontextprotocol.io/specification/latest/basic/security_best_practices)

### Anthropic Engineering Blog Posts
- [Building effective agents (Dec 2024)](https://www.anthropic.com/engineering/building-effective-agents)
- [How we built our multi-agent research system (Jun 2025)](https://www.anthropic.com/engineering/multi-agent-research-system)
- [Writing effective tools for agents — with agents (Sep 2025)](https://www.anthropic.com/engineering/writing-tools-for-agents)
- [Building agents that reach production systems with MCP (Apr 2026)](https://www.claude.com/blog/building-agents-that-reach-production-systems-with-mcp)
