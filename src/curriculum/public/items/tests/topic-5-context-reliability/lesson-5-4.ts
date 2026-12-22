import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-5-4-01",
    pool: "test",
    lessonId: "lesson-5-4",
    scenarioId: "S4",
    scenarioBrief:
      "An engineering team runs an extended Claude Code session to map dependencies across a 900-file aviation telemetry monorepo before modifying replay-deduplication logic.",
    stem: "Two hours into the single continuous session, Claude begins contradicting its earlier notes and citing 'typical event-bus patterns' instead of the actual `ReplayWindowGuard` class it read earlier. Which mitigation directly addresses this context degradation?",
    options: {
      A: "Keep running searches inside the same session while repeating the original task prompt verbatim every five turns.",
      B: "Ask Claude to summarize the entire monorepo from memory inside one single giant markdown response without checking files again.",
      C: "Disable file search tools and manually paste all 900 source files into one single prompt message.",
      D: "Delegate noisy investigative questions (finding test targets, tracing dependencies) to isolated subagents while keeping high-level coordination in the main session, and use /compact when context fills with verbose discovery output.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-5-4-02",
    pool: "test",
    lessonId: "lesson-5-4",
    scenarioId: "S4",
    scenarioBrief:
      "A utility-grid firmware team conducts a multi-hour audit tracing interrupt-vector tables, CRC validators, and ring-buffer offsets across 65 embedded C modules.",
    stem: "Even after spawning isolated discovery subagents, later refactoring turns occasionally misremember exact struct field offsets confirmed during early exploration. What should the workflow add?",
    options: {
      A: "Have agents maintain a persistent scratchpad file recording verified paths, symbols, and invariants, and reference that scratchpad in subsequent steps.",
      B: "Ask Claude to memorize exact byte offsets inside conversational prose without persisting anything to disk.",
      C: "Re-run full repository grep commands from scratch before every single line edit.",
      D: "Lower the session turn count arbitrarily and stop writing design notes once exploration crosses 10 tool calls.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-5-4-03",
    pool: "test",
    lessonId: "lesson-5-4",
    scenarioId: "S4",
    scenarioBrief:
      "A railroad signaling migration coordinator splits work into Phase 1 (tracing dispatch interlock dependencies) and Phase 2 (spawning implementation subagents to write targeted regression tests).",
    stem: "When Phase 2 subagents spawn with empty context, they waste turns rediscovering interlock modules Phase 1 already mapped. How should the coordinator bridge the two phases?",
    options: {
      A: "Paste every raw file read and grep transcript from Phase 1 verbatim into every Phase 2 subagent prompt.",
      B: "Summarize the key verified findings from Phase 1 before spawning Phase 2 subagents, and inject that concise summary into each Phase 2 subagent's initial context.",
      C: "Run a nonexistent flag `claude --inherit-all-subagents` so child sessions automatically share every prior tool call.",
      D: "Skip Phase 1 summaries entirely and let Phase 2 subagents infer architecture solely from filenames.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-5-4-04",
    pool: "test",
    lessonId: "lesson-5-4",
    scenarioId: "S4",
    scenarioBrief:
      "A clinical genomics pipeline team runs seven coordinated agents analyzing data-retention hooks across a multi-repo platform. The runner restarts abruptly after agent 4 finishes.",
    artifactExhibit: {
      title: "Coordinator Crash-Recovery State",
      kind: "json",
      filename: "recovery-manifest.json",
      content: `{
  "completedAgents": ["mapper", "schema_audit", "hook_trace", "test_inventory"],
  "pendingAgents": ["migration_plan", "doc_update", "verify_pass"],
  "artifacts": {
    "scratchpad": ".audit/scratchpad.md",
    "phaseSummary": ".audit/phase-1-summary.md"
  }
}`,
    },
    stem: "Which recovery design enables the coordinator to resume cleanly without losing completed work or drifting into stale assumptions?",
    options: {
      A: "Discard the partial run and restart all seven agents from scratch on every infrastructure interruption.",
      B: "Resume by injecting the raw stderr crash log only, assuming completed agents left enough context inside the crashed process memory.",
      C: "Have each agent export structured state into a known manifest location on disk so the coordinator loads the manifest on resume and injects saved progress into subsequent agent prompts.",
      D: "Suppress the restart error and immediately report the migration plan as complete based on the four finished agents.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
