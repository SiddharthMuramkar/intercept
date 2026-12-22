import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-304",
    title: "YAML parse failures, /compact drops, and sed -i non-triggers",
    examTruth:
      "CCAR-F v1.2 Task 3.3 covers .claude/rules/*.md YAML paths: glob arrays for conditional convention loading across scattered files while saving root context tokens.",
    runtimeBehavior:
      "In current Claude Code docs: paths is the only supported frontmatter key in .claude/rules/*.md. If YAML frontmatter fails to parse, Claude Code drops the filter and loads the rule unconditionally at launch (debug with claude --debug). After /compact, root CLAUDE.md and unscoped rules reload automatically, whereas paths:-scoped rules and nested subdir CLAUDE.md stay dropped until a matching file is touched via Read, Write, or Edit (bulk sed -i does not trigger lazy loading).",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://code.claude.com/docs/en/memory",
    additionalSourceUrls: ["https://code.claude.com/docs/en/context-window"],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["3.3"],
  },
];
