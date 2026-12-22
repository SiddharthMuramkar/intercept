import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-6-2-01",
    pool: "test",
    lessonId: "lesson-6-2",
    scenarioId: "S2",
    scenarioBrief:
      "A 16-engineer fintech team adopts Claude Code in a shared monorepo. They want shared naming style, a hard block on destructive production DB commands, and mandatory formatting after every edit.",
    artifactExhibit: {
      title: "Current Developer Configuration Snapshot",
      kind: "markdown",
      filename: "audit-notes.md",
      content: `- Team style notes stored in ~/.claude/CLAUDE.md on the tech lead's laptop
- "Never run psql against prod" written inside root ./CLAUDE.md
- Auto-formatter hook placed inside ~/.claude.json
- @docs/long-handbook.md imported from ./CLAUDE.md expecting lazy loading`,
    },
    stem: "New teammates miss every convention, prod commands remain runnable, and the formatter hook never fires. Which placement aligns each rule with the Claude Code layer that enforces it?",
    options: {
      A: "Move everything into a single shared root ./CLAUDE.md committed to git and prefix forbidden commands with CRITICAL WARNING so every model turn respects all three requirements.",
      B: "Put style notes in ./CLAUDE.md (eager @import), hard prod bans in .claude/settings.json deny rules, and the required formatter hook in .claude/settings.json.",
      C: "Keep personal defaults in ~/.claude.json, move the prod prohibition into a skill prompt, and rely on teammates running the formatter manually after reviewing generated diffs.",
      D: "Commit all deny rules and hooks into ~/.claude/settings.json during onboarding and split style rules into five @import files to defer loading them until relevant files open.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-6-2-02",
    pool: "test",
    lessonId: "lesson-6-2",
    scenarioId: "S2",
    scenarioBrief:
      "A TypeScript monorepo contains 140 integration test files (`*.int.test.ts`) scattered across 28 service directories that all require isolated database fixtures and zero internal mocks.",
    stem: "Placing those testing rules in root CLAUDE.md crowds unrelated frontend sessions, yet engineers report bulk `sed -i` scripts also ignored subdirectory guidance. What is the right setup?",
    options: {
      A: "Duplicate identical CLAUDE.md files across all 28 service directories and ask developers to paste the test checklist at the top of each prompt when editing fixtures.",
      B: "Move the fixture instructions into ~/.claude/commands/test-rules.md and add a root .claude/config.json block registering the globs for automatic conditional injection.",
      C: "Create .claude/rules/integration-tests.md with valid YAML paths: **/*.int.test.ts globs; Read/Edit triggers conditional loading, while bulk sed -i bypasses it.",
      D: "Leave the YAML frontmatter unclosed intentionally inside .claude/rules/integration-tests.md so the loader falls back to loading the guidance once on every shell command.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-6-2-03",
    pool: "test",
    lessonId: "lesson-6-2",
    scenarioId: "S2",
    scenarioBrief:
      "A platform team uses Claude Code for two simultaneous tickets: (1) migrating auth-free tenant IDs across 22 loosely coupled packages with unclear cross-package callers, and (2) fixing a null check shown in one stack trace.",
    stem: "Running ticket #1 directly causes conflicting edits and wasted context, while using heavyweight planning slows ticket #2 down. How should the team assign modes and refine output quality?",
    options: {
      A: "Use direct execution for both tickets, rely on prose adjectives like 'clean and idiomatic', and paste entire package source trees manually whenever a migration edit fails tests.",
      B: "Mandate plan mode even for one-line stack-trace fixes so every change receives a written blueprint, and let the main session run all raw grep discovery inline during ticket #1.",
      C: "Disable iterative test execution during migrations so Claude finishes all 22 packages in a single pass before running the test suite once at the end of the session.",
      D: "Use plan mode plus an Explore subagent for the 22-package migration, direct execution for the isolated stack-trace fix, and iterate with concrete I/O tests.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-6-2-04",
    pool: "test",
    lessonId: "lesson-6-2",
    scenarioId: "S2",
    scenarioBrief:
      "While refactoring a billing calculator in Claude Code, an engineer forks the session with fork_session to compare a table-driven approach against a visitor pattern in the same working checkout.",
    stem: "After testing the table-driven branch, they switch back to the original session assuming the source files rolled back automatically, and immediately introduce broken edits. Why did this happen and what fixes it?",
    options: {
      A: "fork_session branches conversation history only and never reverts disk edits; isolate parallel code trials using git branches/worktrees or explicit reverts before resuming.",
      B: "fork_session silently corrupts CLAUDE.md caches on disk; running /memory once after switching sessions restores every mutated source file back to its pre-fork baseline state.",
      C: "Named session resumption deletes uncommitted edits automatically; always rename sessions with --resume prod-safe so the runtime isolates filesystem state inside separate sandboxes.",
      D: "Session forks share one combined transcript buffer across branches; closing and reopening the terminal resets both the conversation context and the modified billing files together.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
