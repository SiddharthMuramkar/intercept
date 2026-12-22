import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-3-1-01",
    correctOption: "B",
    winningRationale:
      "Files committed under repository-root ./CLAUDE.md or .claude/CLAUDE.md propagate to every engineer cloning the repo. User-level ~/.claude/CLAUDE.md and gitignored CLAUDE.local.md stay strictly local, and /memory lets engineers confirm loaded instruction files.",
    distractorRationales: {
      A: "Incorrect (DA-2): Manual copying drifts quickly across twelve engineers, and ~/.claude/settings.json stores runtime config rather than prose instructions.",
      B: "Correct: Committing shared standards to ./CLAUDE.md or .claude/CLAUDE.md shares them via git, and /memory audits active instruction files.",
      C: "Incorrect (DA-4): ~/.claude.json tracks account state, trust flags, and MCP servers—it has no sharedRules mechanism and is never synced by git.",
      D: "Incorrect (DA-5): CLAUDE.local.md is intentionally gitignored for personal single-checkout overrides, so teammates never receive it.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-CC-01",
      C: "MIS-CC-01",
      D: "MIS-CC-01",
    },
    primaryConceptId: "d3.config.claude_md_hierarchy_scoping",
    secondaryConceptIds: ["d3.config.modular_imports_and_rules"],
    taskStatementId: "3.1",
    examDomain: "D3",
    sourceRefs: ["https://code.claude.com/docs/en/memory"],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-3-1-02",
    correctOption: "D",
    winningRationale:
      "Modular @path imports expand eagerly at launch rather than deferring token load (and recurse up to 4 hops max). Conditional loading that trims irrelevant startup context requires .claude/rules/*.md files with YAML paths: globs.",
    distractorRationales: {
      A: "Incorrect (DA-7): @import does not lazy-load on reference; imported files join startup context right away.",
      B: "Incorrect (DA-4): Deep chains beyond 4 hops simply stop expanding rather than deferring safely on demand.",
      C: "Incorrect (DA-4): There is no .md.ignore lazy-fetching convention in Claude Code memory loading.",
      D: "Correct: @import improves modularity while still loading eagerly at session start; paths:-scoped rules handle conditional loading.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CC-06",
      B: "MIS-CC-06",
      C: "MIS-CC-06",
    },
    primaryConceptId: "d3.config.modular_imports_and_rules",
    secondaryConceptIds: ["d3.rules.conditional_context_efficiency"],
    taskStatementId: "3.1",
    examDomain: "D3",
    sourceRefs: ["https://code.claude.com/docs/en/memory"],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-3-1-03",
    correctOption: "A",
    winningRationale:
      "Claude Code checks permission rules across every scope in strict order: deny first, then ask, then allow. The first match wins, so a broad user-level deny blocks a narrower project-level allow even inside a trusted workspace.",
    distractorRationales: {
      A: "Correct: Global deny-before-allow evaluation blocks `aws s3 ls` regardless of scope or rule specificity.",
      B: "Incorrect (DA-7): Permission arrays merge across scopes and evaluate deny before allow rather than letting narrow project rules win.",
      C: "Incorrect (DA-5): Workspace trust unlocks project allow rules relative to prompting, never relative to an explicit deny rule.",
      D: "Incorrect (DA-4): ~/.claude.json ignores permission lists entirely and never prompts on wildcard syntax.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-CC-02",
      C: "MIS-CC-02",
      D: "MIS-CC-01",
    },
    primaryConceptId: "d3.config.settings_permission_rules",
    secondaryConceptIds: ["d3.config.enforcement_triad_selection"],
    taskStatementId: "3.1",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/permissions",
      "https://code.claude.com/docs/en/settings",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-3-1-04",
    correctOption: "C",
    winningRationale:
      "The CCAR-F v1.2 enforcement triad maps each guarantee cleanly: CLAUDE.md captures flexible preferences, settings permissions.deny blocks forbidden actions deterministically, and hooks run mandatory side actions like formatting on every edit.",
    distractorRationales: {
      A: "Incorrect (DA-1): CLAUDE.md is advisory context, so bold text cannot guarantee `.env.prod` blocks or automatic formatter execution.",
      B: "Incorrect (DA-2): Putting subjective export style rules inside regex hooks creates brittle failures where advisory guidance works better.",
      C: "Correct: Preferences belong in CLAUDE.md, hard prohibitions in permissions.deny, and must-run actions in lifecycle hooks.",
      D: "Incorrect (DA-5): Every layer is swapped—CLAUDE.md cannot hard-block secrets, allow rules cannot format code, and Stop is too late for naming rules.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-CC-02",
      B: "MIS-CC-02",
      D: "MIS-CC-02",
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
    verifiedAt: "2026-12-21",
  },
];
