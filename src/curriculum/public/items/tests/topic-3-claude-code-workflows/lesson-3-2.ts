import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-3-2-01",
    pool: "test",
    lessonId: "lesson-3-2",
    scenarioId: "S2",
    scenarioBrief:
      "A pharmacy-refill platform team wants every developer to run a shared `/release-check` workflow that runs changelog checks and bundles a helper script alongside its instructions.",
    stem: "Where should the team commit this reusable workflow so every clone inherits it and supporting helper scripts stay neatly organized?",
    options: {
      A: "Save it under ~/.claude/commands/release-check.md so Claude automatically synchronizes personal commands across every branch.",
      B: "Paste the entire release-check checklist and bash script inline inside root CLAUDE.md so it stays active in every chat message.",
      C: "Create .claude/skills/release-check/SKILL.md committed in git, keeping sibling scripts inside that skill folder.",
      D: "Register it inside .claude/workflows.json under a customCommands map alongside the project's linting configuration.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-3-2-02",
    pool: "test",
    lessonId: "lesson-3-2",
    scenarioId: "S2",
    scenarioBrief:
      "A telemetry-collector team has a verbose `/schema-diff` skill that prints hundreds of lines of AST comparisons and executes read-only checks. Developers complain invoking it ruins the main conversation context window.",
    artifactExhibit: {
      title: "Current SKILL.md Frontmatter",
      kind: "yaml",
      language: "yaml",
      filename: ".claude/skills/schema-diff/SKILL.md",
      content: "---\nname: schema-diff\ndescription: Diff protobuf schemas across services\n---",
    },
    stem: "Which frontmatter update keeps verbose diff output out of the main thread while pre-approving only read-only inspection tools?",
    options: {
      A: "Add `context: fork`, `allowed-tools: Read, Grep, Glob`, and `argument-hint: [base-ref]` so execution runs isolated in a fresh subagent.",
      B: "Add `inline-history: false` and `sandbox-output: quiet` so Claude strips tool responses from the parent transcript automatically.",
      C: "Move the instructions into root CLAUDE.md and ask Claude to summarize its own diff tightly after reading every protobuf file.",
      D: "Set `user-invocable: false` alone so the verbose output stops appearing inside the developer's interactive slash-command menu.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-3-2-03",
    pool: "test",
    lessonId: "lesson-3-2",
    scenarioId: "S2",
    scenarioBrief:
      "A design-token CLI repository has a quarterly migration procedure (180 lines) run only four times a year, plus concise daily coding standards (30 lines) needed on every task.",
    stem: "How should the team separate these two assets to protect baseline context efficiency?",
    options: {
      A: "Merge both documents into ./CLAUDE.md so Claude never forgets the quarterly migration steps during routine pull requests.",
      B: "Split the quarterly procedure into four always-loaded unscoped files under .claude/rules/ so each section stays easy to edit.",
      C: "Store the quarterly procedure in ~/.claude/skills/ without committing it, keeping daily standards inside a gitignored local file.",
      D: "Keep daily standards in ./CLAUDE.md and move the quarterly migration into an on-demand SKILL.md with `disable-model-invocation: true`.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-3-2-04",
    pool: "test",
    lessonId: "lesson-3-2",
    scenarioId: "S2",
    scenarioBrief:
      "A repo defines `.claude/commands/audit-deps.md` (legacy) AND `.claude/skills/audit-deps/SKILL.md` (project skill), while one engineer also defines `~/.claude/skills/audit-deps/SKILL.md` locally.",
    stem: "When that engineer runs `/audit-deps` from inside the repository, which definition runs?",
    options: {
      A: "The project legacy command `.claude/commands/audit-deps.md` runs because legacy files hold backward-compatibility precedence.",
      B: "The personal skill `~/.claude/skills/audit-deps/SKILL.md` runs because scope precedence puts Enterprise > Personal > Project.",
      C: "The project skill `.claude/skills/audit-deps/SKILL.md` runs because repository files always override personal home directories.",
      D: "Claude Code merges all three markdown bodies alphabetically into one prompt and executes every instruction sequentially.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
