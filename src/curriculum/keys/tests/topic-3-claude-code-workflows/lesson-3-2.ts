import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-3-2-01",
    correctOption: "C",
    winningRationale:
      "Project skills under .claude/skills/<name>/SKILL.md are committed to git for the whole team and natively bundle helper files such as reference docs and scripts. Custom commands merged into skills, so this is the recommended shared layout.",
    distractorRationales: {
      A: "Incorrect (DA-5): ~/.claude/commands/ is strictly personal and never synced through repository version control.",
      B: "Incorrect (DA-2): Inlining an on-demand release checklist and script inside CLAUDE.md wastes tokens on every unrelated task.",
      C: "Correct: VCS-committed .claude/skills/<name>/SKILL.md shares the workflow with teammates and supports sibling scripts.",
      D: "Incorrect (DA-4): .claude/workflows.json with customCommands is a fabricated configuration file.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-CC-03",
      B: "MIS-CC-03",
      D: "MIS-CC-03",
    },
    primaryConceptId: "d3.skills.command_and_skill_scoping",
    secondaryConceptIds: ["d3.skills.ondemand_skills_vs_claude_md"],
    taskStatementId: "3.2",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/skills",
      "https://code.claude.com/docs/en/commands",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-3-2-02",
    correctOption: "A",
    winningRationale:
      "Setting `context: fork` runs the skill inside an isolated subagent with zero parent conversation history, keeping bulky AST diffs out of main chat. Pairing `allowed-tools` and `argument-hint` enforces narrow tool pre-approval and input hints.",
    distractorRationales: {
      A: "Correct: `context: fork` isolates verbose output while `allowed-tools` and `argument-hint` scope permissions and arguments.",
      B: "Incorrect (DA-4): `inline-history` and `sandbox-output` are fabricated frontmatter keys that Claude Code silently ignores.",
      C: "Incorrect (DA-7): Moving a verbose on-demand workflow into CLAUDE.md still drags raw diff reads directly into the main context.",
      D: "Incorrect (DA-5): `user-invocable: false` only hides the slash command from the menu; it does not isolate context when invoked.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-CC-04",
      C: "MIS-CC-04",
      D: "MIS-CC-04",
    },
    primaryConceptId: "d3.skills.frontmatter_isolation_controls",
    secondaryConceptIds: ["d3.skills.ondemand_skills_vs_claude_md"],
    taskStatementId: "3.2",
    examDomain: "D3",
    sourceRefs: ["https://code.claude.com/docs/en/skills"],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-3-2-03",
    correctOption: "D",
    winningRationale:
      "Always-loaded CLAUDE.md should stay concise with daily standards, while rare multi-step procedures belong in on-demand skills. Adding `disable-model-invocation: true` keeps even the skill description out of baseline context until a user invokes it.",
    distractorRationales: {
      A: "Incorrect (DA-2): Loading a 180-line quarterly procedure into every session degrades adherence and burns context needlessly.",
      B: "Incorrect (DA-7): Unscoped files in .claude/rules/ still load at every session start, so splitting provides zero token savings.",
      C: "Incorrect (DA-5): Placing shared standards or procedures in personal or gitignored paths hides them from the rest of the team.",
      D: "Correct: Concise standards stay in ./CLAUDE.md while the rare procedure lives in a user-only on-demand SKILL.md.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      A: "MIS-CC-04",
      B: "MIS-CC-06",
      C: "MIS-CC-03",
    },
    primaryConceptId: "d3.skills.ondemand_skills_vs_claude_md",
    secondaryConceptIds: ["d3.skills.command_and_skill_scoping"],
    taskStatementId: "3.2",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/skills",
      "https://code.claude.com/docs/en/memory",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-3-2-04",
    correctOption: "B",
    winningRationale:
      "When skills share a name across scopes, Claude Code resolves Enterprise > Personal (~/.claude/skills/) > Project (.claude/skills/), and any skill beats a legacy .claude/commands/<name>.md entry.",
    distractorRationales: {
      A: "Incorrect (DA-5): Legacy commands lose collisions to skills rather than taking backward-compatibility precedence.",
      B: "Correct: Personal skills outrank project skills and legacy commands under Enterprise > Personal > Project precedence.",
      C: "Incorrect (DA-7): For skills (unlike CLAUDE.md specificity layering), personal overrides project on exact name collision.",
      D: "Incorrect (DA-4): Claude Code selects the single winning skill/command rather than concatenating colliding definitions.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-CC-03",
      C: "MIS-CC-03",
      D: "MIS-CC-03",
    },
    primaryConceptId: "d3.skills.command_and_skill_scoping",
    secondaryConceptIds: ["d3.skills.frontmatter_isolation_controls"],
    taskStatementId: "3.2",
    examDomain: "D3",
    sourceRefs: ["https://code.claude.com/docs/en/skills"],
    verifiedAt: "2026-12-21",
  },
];
