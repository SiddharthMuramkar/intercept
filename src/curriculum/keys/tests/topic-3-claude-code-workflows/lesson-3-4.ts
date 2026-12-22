import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-3-4-01",
    correctOption: "D",
    winningRationale:
      "Large multi-file changes with multiple viable designs and high blast radius belong in Plan Mode so engineers can compare approaches and review file boundaries before writes happen, then transition to direct execution.",
    distractorRationales: {
      A: "Incorrect (DA-7): Jumping straight into `acceptEdits` on 22 files across two competing designs risks expensive rework and partial edits.",
      B: "Incorrect (DA-6): Running `bypassPermissions` directly on a developer laptop drops guardrails on a high-blast-radius change.",
      C: "Incorrect (DA-2): Stuffing a repo tree into personal `~/.claude/CLAUDE.md` bloats every future session without producing a reviewable plan.",
      D: "Correct: Plan Mode explores trade-offs and locks file boundaries before modifying any code across the 22 files.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CC-07",
      B: "MIS-CC-07",
      C: "MIS-CC-01",
    },
    primaryConceptId: "d3.workflows.plan_mode_complex_changes",
    secondaryConceptIds: ["d3.workflows.explore_subagent_isolation"],
    taskStatementId: "3.4",
    examDomain: "D3",
    sourceRefs: ["https://code.claude.com/docs/en/permission-modes"],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-3-4-02",
    correctOption: "B",
    winningRationale:
      "Well-scoped single-file bugs with a deterministic reproduction command and stack trace are ideal for Direct Execution—Plan Mode and multi-subagent research only add latency and token overhead without improving correctness.",
    distractorRationales: {
      A: "Incorrect (DA-2): Spawning three research subagents for a known line-48 bug with a stack trace wastes context and time.",
      B: "Correct: Direct Execution resolves crisp, isolated single-file defects efficiently using the provided test and stack trace.",
      C: "Incorrect (DA-6): `bypassPermissions` under root is refused on Linux/macOS and is unsafe outside isolated sandboxes.",
      D: "Incorrect (DA-7): `.claude/rules/` holds reusable directory conventions, not one-off bug investigation tickets.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      A: "MIS-CC-07",
      C: "MIS-CC-07",
      D: "MIS-CC-05",
    },
    primaryConceptId: "d3.workflows.direct_execution_scoped_tasks",
    secondaryConceptIds: ["d3.workflows.plan_mode_complex_changes"],
    taskStatementId: "3.4",
    examDomain: "D3",
    sourceRefs: ["https://code.claude.com/docs/en/permission-modes"],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-3-4-03",
    correctOption: "C",
    winningRationale:
      "The built-in read-only `Explore` subagent keeps verbose grep dumps out of the main context window, lacks Edit/Write/NotebookEdit tools, and skips CLAUDE.md and git status overhead at startup.",
    distractorRationales: {
      A: "Incorrect (DA-6): Allowing writes during discovery defeats read-only exploration safety and mixes edits into planning.",
      B: "Incorrect (DA-7): Importing raw grep dumps via `@NOTES.md` loads them eagerly into every future session's startup context.",
      C: "Correct: Delegating searches to `Explore` keeps raw output isolated while returning only concise findings to the main session.",
      D: "Incorrect (DA-5): `--bare` is for stripped headless runs and ignores OAuth/CLAUDE.md rather than isolating subagent discovery.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-CC-07",
      B: "MIS-CC-06",
      D: "MIS-CI-01",
    },
    primaryConceptId: "d3.workflows.explore_subagent_isolation",
    secondaryConceptIds: ["d3.workflows.plan_mode_complex_changes"],
    taskStatementId: "3.4",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/sub-agents",
      "https://code.claude.com/docs/en/permission-modes",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-3-4-04",
    correctOption: "A",
    winningRationale:
      "`bypassPermissions` is reserved for isolated containers/VMs, is refused under `root`/`sudo` on Linux/macOS, and cannot bypass explicit `ask` rules, `AskUserQuestion`, or `requiresUserInteraction` prompts.",
    distractorRationales: {
      A: "Correct: `bypassPermissions` refuses to run as root/sudo and still honors explicit `ask` rules.",
      B: "Incorrect (DA-6): Explicit `ask` rules are never auto-approved even in `bypassPermissions`, and root execution is blocked.",
      C: "Incorrect (DA-5): Project/local `defaultMode` silently ignores `bypassPermissions` for safety.",
      D: "Incorrect (DA-4): Bash sandboxing uses bubblewrap/Seatbelt separately and is not supported on native Windows.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      B: "MIS-CC-07",
      C: "MIS-CC-07",
      D: "MIS-CC-07",
    },
    primaryConceptId: "d3.workflows.plan_mode_complex_changes",
    secondaryConceptIds: ["d3.config.settings_permission_rules"],
    taskStatementId: "3.4",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/permission-modes",
      "https://code.claude.com/docs/en/permissions",
    ],
    verifiedAt: "2026-12-21",
  },
];
