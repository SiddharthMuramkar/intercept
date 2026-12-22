import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-3-1-01",
    pool: "test",
    lessonId: "lesson-3-1",
    scenarioId: "S2",
    scenarioBrief:
      "Twelve engineers maintain a freight-dispatch TypeScript monorepo. One senior engineer documented shared error-handling conventions and PR checklist expectations, yet teammates report Claude never follows them on their machines.",
    artifactExhibit: {
      title: "Senior Engineer's File Location",
      kind: "terminal",
      language: "text",
      filename: "paths.txt",
      content:
        "~/.claude/CLAUDE.md          # contains team error-handling rules\n./CLAUDE.local.md            # gitignored local scratchpad\n./CLAUDE.md                  # missing",
    },
    stem: "Why are teammates not receiving the team conventions, and what change shares them reliably across the engineering team?",
    options: {
      A: "Tell every engineer to copy the senior engineer's home directory file manually during onboarding and paste it into ~/.claude/settings.json.",
      B: "Move the shared conventions into repository-root ./CLAUDE.md (or .claude/CLAUDE.md) committed to git, and verify loaded files with /memory.",
      C: "Store the markdown rules inside ~/.claude.json under a sharedRules array so Claude distributes them when teammates clone the repo.",
      D: "Append the conventions inside ./CLAUDE.local.md so they stay close to the repository root without interfering with git history.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-3-1-02",
    pool: "test",
    lessonId: "lesson-3-1",
    scenarioId: "S2",
    scenarioBrief:
      "A billing-reconciliation repo already has a 420-line root CLAUDE.md that imports five detailed style guides via @docs/*.md syntax. Engineers complain startup context consumption remains high on unrelated bug fixes.",
    stem: "How does @import actually affect context loading, and what change truly defers specialized guidance until needed?",
    options: {
      A: "@import automatically lazy-loads referenced docs only when a file mentions them; the extra tokens come from Markdown headings instead.",
      B: "Split the five style guides into nested @import chains six levels deep so Claude skips parsing files past the first hop at startup.",
      C: "Rename each guide to .md.ignore so Claude fetches it on demand via grep rather than reading it during session initialization.",
      D: "@import expands eagerly at session start for modularity (not token deferral); move file-type rules into .claude/rules/ with paths: globs.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-3-1-03",
    pool: "test",
    lessonId: "lesson-3-1",
    scenarioId: "S2",
    scenarioBrief:
      "A warehouse-inventory team puts both deny and allow entries in two settings files: a broad deny entry in user settings and a narrower allow entry in project settings for a single AWS subcommand.",
    artifactExhibit: {
      title: "Combined Settings Rules",
      kind: "json",
      language: "json",
      filename: "settings-merge.json",
      content:
        '{\n  "user":    { "permissions": { "deny":  ["Bash(aws *)"] } },\n  "project": { "permissions": { "allow": ["Bash(aws s3 ls)"] } }\n}',
    },
    stem: "When Claude attempts to execute `aws s3 ls` inside this repository, what happens and why?",
    options: {
      A: "The call is blocked because deny rules evaluate before allow rules across all scopes, and specificity does not override a broader deny.",
      B: "The call runs without prompting because project-level rules outrank user-level settings and `aws s3 ls` is more specific than `aws *`.",
      C: "The call runs once the workspace trust dialog is accepted, because trusted project allow lists supersede personal deny entries.",
      D: "The call prompts silently in ~/.claude.json until the engineer removes the wildcard character from the user-level allow list.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-3-1-04",
    pool: "test",
    lessonId: "lesson-3-1",
    scenarioId: "S2",
    scenarioBrief:
      "A fintech platform team wants three behaviors configured for Claude Code: (1) prefer named TypeScript exports, (2) strictly forbid reading production `.env.prod` secrets, and (3) run the formatter after every Edit or Write.",
    stem: "Which configuration assigns each requirement to the right CCAR-F v1.2 enforcement layer?",
    options: {
      A: "Put all three requirements in ./CLAUDE.md with bold uppercase phrasing so every team member can review them in a single file.",
      B: "Encode naming style, secret bans, and auto-formatting as PreToolUse regex hooks so nothing relies on model judgment at all.",
      C: "Put naming style in CLAUDE.md, block `.env.prod` with settings permissions.deny, and run the formatter via a PostToolUse hook.",
      D: "Place `.env.prod` bans inside CLAUDE.md, auto-format via permissions.allow rules, and store export naming preferences in a Stop hook.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
