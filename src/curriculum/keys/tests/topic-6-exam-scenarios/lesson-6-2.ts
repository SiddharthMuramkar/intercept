import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-6-2-01",
    correctOption: "B",
    winningRationale:
      "CCAR-F v1.2 Task 3.1 separates the enforcement triad cleanly: shared advisory preferences live in VCS ./CLAUDE.md (where @import expands eagerly at startup, not lazily), hard prohibitions belong in .claude/settings.json permissions.deny, and must-run checks belong in hooks inside settings.json rather than ~/.claude.json.",
    distractorRationales: {
      A: "Incorrect (DA-1): CLAUDE.md is advisory guidance even with emphatic headers; it cannot deterministically enforce bans or guaranteed formatter runs.",
      B: "Correct: VCS ./CLAUDE.md handles shared preferences, settings.json permissions.deny enforces prohibitions, and settings.json hooks execute required actions.",
      C: "Incorrect (DA-5): Permissions and hooks placed in ~/.claude.json are ignored, and manual formatting drops deterministic automation.",
      D: "Incorrect (DA-4): ~/.claude/settings.json stays personal rather than team-shared, and @import expands eagerly at startup without lazy savings.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-CC-02",
      C: "MIS-CC-01",
      D: "MIS-CC-06",
    },
    primaryConceptId: "d3.config.enforcement_triad_selection",
    secondaryConceptIds: [
      "d3.config.claude_md_hierarchy_scoping",
      "d3.config.modular_imports_and_rules",
    ],
    taskStatementId: "3.1",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/settings",
      "https://code.claude.com/docs/en/memory",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-6-2-02",
    correctOption: "C",
    winningRationale:
      "Cross-directory conventions across scattered files belong in .claude/rules/ with valid YAML paths: globs so rules load conditionally when matching files are read or edited. Bulk shell transforms like sed -i bypass tool-mediated conditional loading.",
    distractorRationales: {
      A: "Incorrect (DA-7): Copy-pasting 28 identical CLAUDE.md files causes drift and maintenance failure across scattered directories.",
      B: "Incorrect (DA-4): ~/.claude/commands/ is user-local rather than shared, and .claude/config.json is a fabricated configuration path.",
      C: "Correct: Valid YAML paths: globs in .claude/rules/ target scattered integration tests conditionally on Read/Edit without polluting unrelated sessions.",
      D: "Incorrect (DA-6): Broken YAML frontmatter silently drops glob scoping and loads the rule unconditionally everywhere instead of targeting shell commands.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-CC-05",
      B: "MIS-CC-03",
      D: "MIS-CC-05",
    },
    primaryConceptId: "d3.rules.scattered_file_targeting",
    secondaryConceptIds: ["d3.rules.path_glob_frontmatter", "d3.config.modular_imports_and_rules"],
    taskStatementId: "3.3",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/memory",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-6-2-03",
    correctOption: "D",
    winningRationale:
      "Workflow selection scales with ambiguity and blast radius: ambiguous multi-package refactors benefit from plan mode plus an isolated Explore subagent to keep raw discovery out of main context, whereas scoped single-file bugs run fastest in direct execution. Concrete I/O examples and failing tests outperform vague prose refinement.",
    distractorRationales: {
      A: "Incorrect (DA-7): Skipping plan mode on a 22-package migration invites conflicting edits, and vague prose slows convergence.",
      B: "Incorrect (DA-7): Forcing plan mode on trivial isolated fixes adds overhead, and inline raw greps bloat main session context during discovery.",
      C: "Incorrect (DA-6): Deferring all test feedback until after 22 packages are edited allows compounding mistakes to spread unchecked.",
      D: "Correct: Matching plan mode + Explore isolation to high ambiguity, direct execution to clear traces, and concrete tests maximizes speed and accuracy.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CC-07",
      B: "MIS-EXPLORE-01",
      C: "MIS-CC-08",
    },
    primaryConceptId: "d3.workflows.plan_mode_complex_changes",
    secondaryConceptIds: [
      "d3.iteration.concrete_io_examples",
      "d5.exploration.context_degradation_mitigation",
    ],
    taskStatementId: "3.4",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/permission-modes",
      "https://code.claude.com/docs/en/sub-agents",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-6-2-04",
    correctOption: "A",
    winningRationale:
      "fork_session creates an independent branch of conversation history only—it never snapshots or rolls back files modified on disk. Teams running parallel architectural experiments must isolate the working tree with git branches/worktrees or revert changes explicitly via checkpoints.",
    distractorRationales: {
      A: "Correct: fork_session isolates transcript history without altering on-disk files, so parallel code trials require git isolation or explicit reverts.",
      B: "Incorrect (DA-5): /memory inspects loaded instruction files and does not restore source code edits left on disk by another session branch.",
      C: "Incorrect (DA-4): Named session resumption never creates automatic filesystem sandboxes or rolls back uncommitted working-tree changes.",
      D: "Incorrect (DA-5): Forks do not share a live transcript buffer, and restarting the terminal leaves mutated workspace files untouched.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      B: "MIS-SESS-02",
      C: "MIS-SESS-01",
      D: "MIS-SESS-02",
    },
    primaryConceptId: "d1.sessions.fork_session_branching",
    secondaryConceptIds: [
      "d5.exploration.context_degradation_mitigation",
      "d1.sessions.modified_file_targeted_reanalysis",
    ],
    taskStatementId: "1.7",
    examDomain: "D1",
    sourceRefs: [
      "https://code.claude.com/docs/en/agent-sdk/sessions",
      "https://code.claude.com/docs/en/agent-sdk/session-storage",
    ],
    verifiedAt: "2026-12-21",
  },
];
