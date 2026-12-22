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
      A: "Keep running searches in one session while repeating the original prompt verbatim every five turns.",
      B: "Ask Claude to summarize the monorepo from memory in one markdown reply without re-reading files.",
      C: "Disable search tools and paste all 900 source files into one single prompt message manually.",
      D: "Delegate noisy searches to isolated subagents, coordinate in main, and run /compact when full.",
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
      A: "Maintain a persistent scratchpad file of verified paths, symbols, and invariants for later steps.",
      B: "Ask Claude to memorize exact byte offsets in prose without persisting anything to disk.",
      C: "Re-run full repository grep commands from scratch ahead of every single code edit made.",
      D: "Cap session turns arbitrarily and stop writing design notes once runs pass 10 tool calls.",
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
      A: "Paste every raw file read and grep transcript from Phase 1 into each Phase 2 subagent prompt.",
      B: "Summarize verified Phase 1 findings and inject that concise summary into Phase 2 contexts.",
      C: "Pass a fictional `claude --inherit-all-subagents` flag so child sessions share prior tool calls.",
      D: "Skip Phase 1 summaries and let Phase 2 subagents infer interlock architecture from filenames.",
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
      A: "Discard the partial run and restart all seven agents from scratch after any runner restart.",
      B: "Resume with raw stderr logs only, assuming finished agents left state inside crashed memory.",
      C: "Export per-agent state to a manifest on disk and inject saved progress on resume.",
      D: "Suppress the restart error and mark the migration plan complete from the four finished agents.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
