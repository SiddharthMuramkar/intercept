import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

/**
 * Server-only Answer Keys & Distractor Metadata — Exam Scenario 2:
 * Code Generation with Claude Code.
 * Strictly isolated from client bundles (ADR-0006).
 */
export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-drill-s2-01",
    correctOption: "B",
    winningRationale:
      "Resuming with --resume preserves prior architectural context, while explicitly flagging externally edited files prompts targeted re-analysis instead of reasoning over stale cached file reads.",
    distractorRationales: {
      A: "Incorrect (DA-5): Prior tool outputs remain static inside session history unless Claude is explicitly told to re-read changed files.",
      B: "Correct: Named --resume plus naming the two modified files avoids wasted rediscovery while preventing stale-state edits.",
      C: "Incorrect (DA-4): --sync-working-tree is a fabricated CLI flag that does not exist in Claude Code.",
      D: "Incorrect (DA-7): Dumping the whole repository discards hard-won context and bloats a fresh session unnecessarily.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-SESS-01",
      C: "MIS-SESS-01",
      D: "MIS-SESS-01",
    },
    primaryConceptId: "d1.sessions.modified_file_targeted_reanalysis",
    secondaryConceptIds: ["d1.sessions.named_session_resumption"],
    taskStatementId: "1.7",
    examDomain: "D1",
    sourceRefs: [
      "https://code.claude.com/docs/en/cli-reference",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s2-02",
    correctOption: "D",
    winningRationale:
      "fork_session creates an independent conversation branch from a shared baseline so competing designs can be evaluated cleanly, but it operates purely on session history and never clones or reverts files on disk.",
    distractorRationales: {
      A: "Incorrect (DA-4): fork_session never manages git branches or merges code changes automatically.",
      B: "Incorrect (DA-4): --revert-disk is a fabricated option; disk isolation requires git branches or worktrees managed separately.",
      C: "Incorrect (DA-6): Branching a session preserves the baseline analysis instead of wiping prior exploration.",
      D: "Correct: Conversation history forks cleanly while filesystem state stays shared unless isolated externally.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-SESS-02",
      B: "MIS-SESS-02",
      C: "MIS-SESS-01",
    },
    primaryConceptId: "d1.sessions.fork_session_branching",
    secondaryConceptIds: ["d1.sessions.stale_state_fresh_summary"],
    taskStatementId: "1.7",
    examDomain: "D1",
    sourceRefs: [
      "https://code.claude.com/docs/en/agent-sdk/sessions",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s2-03",
    correctOption: "A",
    winningRationale:
      "Conventions stored under ~/.claude/CLAUDE.md apply strictly to that individual machine and are never committed to Git. Moving team standards into project-level ./CLAUDE.md or .claude/CLAUDE.md shares them via version control, and /memory verifies what loaded.",
    distractorRationales: {
      A: "Correct: VCS-tracked project CLAUDE.md files reach every teammate, and /memory confirms active hierarchy resolution.",
      B: "Incorrect (DA-4): CLAUDE_SHARED_MEMORY=1 is a fabricated environment variable; user-level files are intentionally personal.",
      C: "Incorrect (DA-7): Duplicating global rules into every source-file header causes massive maintenance drift and token waste.",
      D: "Incorrect (DA-5): Manually emailing files to /etc/claude/ bypasses repository version control and drifts immediately.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      B: "MIS-CC-01",
      C: "MIS-CC-06",
      D: "MIS-CC-01",
    },
    primaryConceptId: "d3.config.claude_md_hierarchy_scoping",
    secondaryConceptIds: ["d3.config.modular_imports_and_rules"],
    taskStatementId: "3.1",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/memory",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s2-04",
    correctOption: "C",
    winningRationale:
      "Importing Markdown with @path in CLAUDE.md improves maintainability but eagerly expands every referenced file at startup. True conditional token loading requires .claude/rules/*.md files with YAML paths: glob arrays.",
    distractorRationales: {
      A: "Incorrect (DA-4): Absolute paths do not turn @import into a lazy loader; expansion always happens upfront.",
      B: "Incorrect (DA-5): @import does not drop files after the first directive—the high startup context confirms all three loaded eagerly.",
      C: "Correct: Modular @imports expand eagerly; path-scoped .claude/rules/ files load specialized guidance only on matching file edits.",
      D: "Incorrect (DA-2): Base64-encoding documentation makes instructions unreadable and fails to reduce startup prompt size.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CC-06",
      B: "MIS-CC-06",
      D: "MIS-CC-06",
    },
    primaryConceptId: "d3.config.modular_imports_and_rules",
    secondaryConceptIds: ["d3.rules.conditional_context_efficiency"],
    taskStatementId: "3.1",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/memory",
      "https://code.claude.com/docs/en/settings",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s2-05",
    correctOption: "D",
    winningRationale:
      "CCAR-F v1.2 Task 3.1 explicitly separates the three enforcement layers: CLAUDE.md holds team preferences, settings permissions.deny enforces hard prohibitions deterministically, and hooks guarantee actions run after edits every time.",
    distractorRationales: {
      A: "Incorrect (DA-1): CLAUDE.md guidance is probabilistic, so it cannot enforce hard blocks on locked migrations or guarantee formatter execution.",
      B: "Incorrect (DA-5): Each requirement is assigned to the wrong layer, leaving prohibitions advisory and formatting manual.",
      C: "Incorrect (DA-1): permissions.allow auto-approves tools rather than expressing style preferences, and prose reminders still fail to guarantee formatting.",
      D: "Correct: Preferences belong in CLAUDE.md, hard prohibitions in permissions.deny, and must-run automation in hooks.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-CC-02",
      B: "MIS-CC-02",
      C: "MIS-HOOK-02",
    },
    primaryConceptId: "d3.config.enforcement_triad_selection",
    secondaryConceptIds: ["d3.config.settings_permission_rules"],
    taskStatementId: "3.1",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/memory",
      "https://code.claude.com/docs/en/permissions",
      "https://code.claude.com/docs/en/hooks",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s2-06",
    correctOption: "B",
    winningRationale:
      "Setting context: fork inside SKILL.md runs noisy lockfile analysis inside an isolated subagent so only a concise summary returns to main context, while allowed-tools scopes permissions and argument-hint clarifies invocation.",
    distractorRationales: {
      A: "Incorrect (DA-4): Copying into ~/.claude/skills/ makes it personal-only, and priority: high does not isolate noisy output from main chat.",
      B: "Correct: context: fork keeps raw audit logs out of the primary session, paired cleanly with allowed-tools and argument-hint.",
      C: "Incorrect (DA-4): lazy_load and max_output_lines in root CLAUDE.md are fabricated configuration fields.",
      D: "Incorrect (DA-7): Inlining the full skill inside CLAUDE.md loads it eagerly on every single turn, worsening context bloat.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CC-03",
      C: "MIS-CC-04",
      D: "MIS-CC-04",
    },
    primaryConceptId: "d3.skills.frontmatter_isolation_controls",
    secondaryConceptIds: ["d3.skills.ondemand_skills_vs_claude_md"],
    taskStatementId: "3.2",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/skills",
      "https://code.claude.com/docs/en/sub-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s2-07",
    correctOption: "A",
    winningRationale:
      "Rarely executed multi-step task workflows belong in on-demand project skills under .claude/skills/<name>/SKILL.md committed to Git, reserving always-loaded root CLAUDE.md strictly for universal repository standards.",
    distractorRationales: {
      A: "Correct: Project-scoped SKILL.md shares the cutover workflow with the team while loading context only when actually invoked.",
      B: "Incorrect (DA-5): Personal ~/.claude/commands/ files are excluded from VCS, preventing teammates from receiving updates.",
      C: "Incorrect (DA-4): Wrapping instructions in HTML comments does not reliably hide them from context windows.",
      D: "Incorrect (DA-7): Placing an operational cutover runbook inside tests/migrations/ ties it to the wrong directory scope.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-CC-03",
      C: "MIS-CC-06",
      D: "MIS-CC-05",
    },
    primaryConceptId: "d3.skills.ondemand_skills_vs_claude_md",
    secondaryConceptIds: ["d3.skills.command_and_skill_scoping"],
    taskStatementId: "3.2",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/skills",
      "https://code.claude.com/docs/en/memory",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s2-08",
    correctOption: "D",
    winningRationale:
      "Path-scoped rules in .claude/rules/ with YAML paths: glob arrays target scattered files automatically across any matching directory hierarchy without duplicating CLAUDE.md files or bloating unrelated sessions.",
    distractorRationales: {
      A: "Incorrect (DA-7): Duplicating rules across dozens of directories guarantees drift whenever compatibility policies evolve.",
      B: "Incorrect (DA-7): Stuffing specialized Protobuf rules into root CLAUDE.md loads them unconditionally during non-proto edits.",
      C: "Incorrect (DA-1): Manual on-demand skills rely on humans remembering to invoke them instead of automatic file-path matching.",
      D: "Correct: A single .claude/rules/proto-compat.md with paths: globs applies rules conditionally across all scattered .proto locations.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CC-05",
      B: "MIS-CC-05",
      C: "MIS-CC-03",
    },
    primaryConceptId: "d3.rules.path_glob_frontmatter",
    secondaryConceptIds: ["d3.rules.scattered_file_targeting"],
    taskStatementId: "3.3",
    examDomain: "D3",
    sourceRefs: ["https://code.claude.com/docs/en/memory"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s2-09",
    correctOption: "B",
    winningRationale:
      "Promoting directory-specific conventions to root CLAUDE.md forces them into every unrelated task context. A .claude/rules/ file with paths: ['**/*.sql'] provides both cross-directory coverage and conditional context efficiency.",
    distractorRationales: {
      A: "Incorrect (DA-5): Copying team SQL standards to personal ~/.claude/CLAUDE.md breaks version control and fails to target only SQL files.",
      B: "Correct: Glob-scoped .claude/rules/ keeps UI and docs prompts clean while automatically covering every SQL file across packages.",
      C: "Incorrect (DA-4): Subdirectory CLAUDE.md files do work inside monorepos—they simply apply only to that subtree.",
      D: "Incorrect (DA-2): Collapsing distinct service boundaries just to share a Markdown file causes massive unnecessary architectural churn.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-CC-01",
      C: "MIS-CC-05",
      D: "MIS-CC-05",
    },
    primaryConceptId: "d3.rules.conditional_context_efficiency",
    secondaryConceptIds: ["d3.rules.path_glob_frontmatter"],
    taskStatementId: "3.3",
    examDomain: "D3",
    sourceRefs: ["https://code.claude.com/docs/en/memory"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s2-10",
    correctOption: "C",
    winningRationale:
      "Direct Execution is optimal for narrowly scoped single-file defects with a deterministic reproduction and exact stack trace, avoiding unnecessary planning overhead.",
    distractorRationales: {
      A: "Incorrect (DA-2): Spawning a multi-phase Explore fleet across unrelated services wastes tokens on a known one-line defect.",
      B: "Incorrect (DA-7): Extended Plan Mode and an RFC are disproportionate when scope and location are already verified by the stack trace.",
      C: "Correct: Direct Execution resolves a pinpointed single-file bug cleanly and validates immediately against the failing test.",
      D: "Incorrect (DA-7): Running unrelated full-suite batches before reading the stack trace slows feedback with zero diagnostic benefit.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CC-07",
      B: "MIS-CC-07",
      D: "MIS-CC-07",
    },
    primaryConceptId: "d3.workflows.direct_execution_scoped_tasks",
    secondaryConceptIds: ["d3.workflows.plan_mode_complex_changes"],
    taskStatementId: "3.4",
    examDomain: "D3",
    sourceRefs: ["https://code.claude.com/docs/en/common-workflows"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s2-11",
    correctOption: "A",
    winningRationale:
      "Pairing Plan Mode with an Explore subagent isolates verbose multi-package discovery from main context, producing a clean dependency map and rollout plan before transitioning to Direct Execution for edits.",
    distractorRationales: {
      A: "Correct: Explore handles noisy discovery in isolation, Plan Mode aligns the phased design, and Direct Execution applies approved edits.",
      B: "Incorrect (DA-7): Diving straight into edits across 40 interdependent packages invites rework and broken contracts.",
      C: "Incorrect (DA-7): Loading 40 packages raw into the main session causes severe context bloat and degrades planning quality.",
      D: "Incorrect (DA-2): Building a custom indexing daemon over-engineers a workflow Claude Code handles natively with Plan Mode and Explore.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      B: "MIS-CC-07",
      C: "MIS-EXPLORE-01",
      D: "MIS-TOOL-01",
    },
    primaryConceptId: "d3.workflows.explore_subagent_isolation",
    secondaryConceptIds: ["d3.workflows.plan_mode_complex_changes"],
    taskStatementId: "3.4",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/common-workflows",
      "https://code.claude.com/docs/en/sub-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s2-12",
    correctOption: "D",
    winningRationale:
      "When narrative prose leaves edge cases ambiguous, 2–3 concrete input/output examples combined with an upfront failing test suite give Claude exact acceptance boundaries and deterministic failure feedback.",
    distractorRationales: {
      A: "Incorrect (DA-1): Adding more abstract prose repeats the same ambiguous strategy that already failed three iterations.",
      B: "Incorrect (DA-6): Deleting tests strips the deterministic verification signal needed to confirm correctness.",
      C: "Incorrect (DA-3): Self-reported 1–10 confidence scores are unreliable proxies that mask genuine arithmetic or DST bugs.",
      D: "Correct: Concrete edge-case I/O examples plus failing tests turn vague requirements into verifiable iterative feedback.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-CC-08",
      B: "MIS-CC-08",
      C: "MIS-ESC-01",
    },
    primaryConceptId: "d3.iteration.concrete_io_examples",
    secondaryConceptIds: ["d3.iteration.test_driven_refinement"],
    taskStatementId: "3.5",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/common-workflows",
      "https://code.claude.com/docs/en/best-practices",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s2-13",
    correctOption: "B",
    winningRationale:
      "The interview pattern uncovers missing requirements before coding begins. Afterward, batching interacting bugs lets Claude solve coupled invariants together, while handling unrelated tweaks sequentially prevents cross-task confusion.",
    distractorRationales: {
      A: "Incorrect (DA-5): Letting Claude guess unstated idempotency or retention contracts pushes costly rework downstream.",
      B: "Correct: Upfront clarification removes ambiguity early, and separating coupled vs. unrelated feedback improves fix quality.",
      C: "Incorrect (DA-7): Mixing unrelated label tweaks with coupled scheduler defects in one unprioritized dump blurs review focus.",
      D: "Incorrect (DA-3): Fewest lines changed is a flawed proxy that rewards incomplete dead-letter and retry implementations.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-CC-08",
      C: "MIS-CC-08",
      D: "MIS-CC-08",
    },
    primaryConceptId: "d3.iteration.interview_clarification_pattern",
    secondaryConceptIds: ["d3.iteration.batched_vs_sequential_feedback"],
    taskStatementId: "3.5",
    examDomain: "D3",
    sourceRefs: ["https://code.claude.com/docs/en/best-practices"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s2-14",
    correctOption: "A",
    winningRationale:
      "Extended codebase sessions degrade into generic assumptions as verbose discovery crowds out earlier facts. Subagent isolation, scratchpad files, phase summaries, and /compact keep verified architecture findings intact.",
    distractorRationales: {
      A: "Correct: Persisting discoveries in scratchpads, isolating searches, summarizing phases, and running /compact counter drift directly.",
      B: "Incorrect (DA-7): Retaining raw grep dumps inline accelerates attention dilution and worsens generic-pattern drift.",
      C: "Incorrect (DA-1): Higher temperature increases random variation rather than restoring accurate recall of real module names.",
      D: "Incorrect (DA-7): Re-reading every directory alphabetically each turn wastes context without curing the lack of persistent notes.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-EXPLORE-01",
      C: "MIS-EXPLORE-01",
      D: "MIS-EXPLORE-01",
    },
    primaryConceptId: "d5.exploration.scratchpad_and_phase_summaries",
    secondaryConceptIds: ["d5.exploration.context_degradation_mitigation"],
    taskStatementId: "5.4",
    examDomain: "D5",
    sourceRefs: [
      "https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents",
      "https://code.claude.com/docs/en/sub-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-drill-s2-15",
    correctOption: "C",
    winningRationale:
      "Exporting structured per-agent state files indexed by a coordinator manifest lets resumed workflows reload exact completed and remaining tasks without repeating hours of exploration after a process crash.",
    distractorRationales: {
      A: "Incorrect (DA-6): In-memory scrollback vanishes the instant the coordinator process terminates.",
      B: "Incorrect (DA-5): Fresh processes retain no undocumented memory of prior subagent discoveries.",
      C: "Correct: Persisted state exports and a coordinator manifest support deterministic crash recovery across multi-agent sessions.",
      D: "Incorrect (DA-6): Discarding completed work on every single worker restart wastes hours and fails gracefully-resumable design.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-EXPLORE-01",
      B: "MIS-ORCH-01",
      D: "MIS-ERR-01",
    },
    primaryConceptId: "d5.exploration.crash_recovery_manifests",
    secondaryConceptIds: ["d5.exploration.scratchpad_and_phase_summaries"],
    taskStatementId: "5.4",
    examDomain: "D5",
    sourceRefs: [
      "https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-22",
  },
];
