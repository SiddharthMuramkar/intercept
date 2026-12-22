import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-3-3-01",
    correctOption: "A",
    winningRationale:
      "When conventions span scattered directories across a monorepo, a single .claude/rules/*.md file with a YAML paths: glob array loads conditionally only when matching files are touched, avoiding root CLAUDE.md bloat and duplicate maintenance.",
    distractorRationales: {
      A: "Correct: One paths:-scoped rule matches all 14 migration folders cleanly and loads only on matching SQL work.",
      B: "Incorrect (DA-7): Placing SQL-specific rules in root CLAUDE.md injects irrelevant guidance into every unrelated TypeScript or CSS task.",
      C: "Incorrect (DA-2): Duplicating the same rule into 14 subdirectory CLAUDE.md files causes drift and heavy maintenance overhead.",
      D: "Incorrect (DA-4): Unscoped .claude/rules/*.md files load unconditionally at launch; Claude never infers glob scoping from headings.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-CC-05",
      C: "MIS-CC-05",
      D: "MIS-CC-05",
    },
    primaryConceptId: "d3.rules.scattered_file_targeting",
    secondaryConceptIds: [
      "d3.rules.path_glob_frontmatter",
      "d3.rules.conditional_context_efficiency",
    ],
    taskStatementId: "3.3",
    examDomain: "D3",
    sourceRefs: ["https://code.claude.com/docs/en/memory"],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-3-3-02",
    correctOption: "C",
    winningRationale:
      "In .claude/rules/*.md, malformed YAML between `---` markers is silently dropped, causing Claude Code to treat the rule as unscoped and load it unconditionally at session start. Running `claude --debug` reveals parse issues.",
    distractorRationales: {
      A: "Incorrect (DA-7): Valid project-level `paths:` arrays do load conditionally when matching files are accessed.",
      B: "Incorrect (DA-4): Unknown frontmatter keys like `scope:` are silently ignored rather than promoting a rule to global load.",
      C: "Correct: The unclosed quote breaks YAML frontmatter parsing, so the rule silently falls back to unconditional startup loading.",
      D: "Incorrect (DA-5): Leading `**/` globs work inside project `.claude/rules/` relative to the directory containing `.claude/`.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-CC-06",
      B: "MIS-CC-06",
      D: "MIS-CC-05",
    },
    primaryConceptId: "d3.rules.path_glob_frontmatter",
    secondaryConceptIds: ["d3.config.modular_imports_and_rules"],
    taskStatementId: "3.3",
    examDomain: "D3",
    sourceRefs: ["https://code.claude.com/docs/en/memory"],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-3-3-03",
    correctOption: "B",
    winningRationale:
      "Lazy loading of path-scoped rules and nested subdirectory CLAUDE.md triggers on built-in Read, Write, Edit, and single-file shell reads (such as cat/head)—bulk shell writes like `sed -i` bypass lazy loading entirely.",
    distractorRationales: {
      A: "Incorrect (DA-7): `**/*.spec.tsx` matches colocated spec files across any directory tree depth.",
      B: "Correct: Bulk shell mutations like `sed -i` do not fire lazy path-glob matching; built-in Read/Write/Edit do.",
      C: "Incorrect (DA-4): There is no `--reload-rules` CLI flag or ten-file threshold.",
      D: "Incorrect (DA-4): Claude Code does not suppress rules based on the number of files edited in one command.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      A: "MIS-CC-05",
      C: "MIS-CC-06",
      D: "MIS-CC-06",
    },
    primaryConceptId: "d3.rules.conditional_context_efficiency",
    secondaryConceptIds: ["d3.rules.scattered_file_targeting"],
    taskStatementId: "3.3",
    examDomain: "D3",
    sourceRefs: ["https://code.claude.com/docs/en/memory"],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-3-3-04",
    correctOption: "D",
    winningRationale:
      "After `/compact`, project-root CLAUDE.md, unscoped `.claude/rules/*.md`, and MEMORY.md reload fresh from disk. Path-scoped rules (`paths:`) and nested subdir CLAUDE.md are NOT auto-reloaded until a matching file is accessed again.",
    distractorRationales: {
      A: "Incorrect (DA-1): Only root CLAUDE.md and unscoped rules reload automatically on compaction—`paths:` rules do not.",
      B: "Incorrect (DA-5): The rule reactivates as soon as Claude reads, writes, or edits a matching `src/billing/**/*.ts` file again.",
      C: "Incorrect (DA-4): Auto-memory never automatically ingests `.claude/rules/` YAML files during compaction.",
      D: "Correct: Path-scoped rules drop after `/compact` until re-triggered by touching a matching file.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-CC-06",
      B: "MIS-CC-05",
      C: "MIS-CC-06",
    },
    primaryConceptId: "d3.rules.conditional_context_efficiency",
    secondaryConceptIds: ["d3.rules.path_glob_frontmatter"],
    taskStatementId: "3.3",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/context-window",
      "https://code.claude.com/docs/en/memory",
    ],
    verifiedAt: "2026-12-21",
  },
];
