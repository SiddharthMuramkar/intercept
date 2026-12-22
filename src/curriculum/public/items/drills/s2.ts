import type { AssessmentItemPublic } from "@/curriculum/schema";

/**
 * Client-safe Scenario Drill Assessment Items — Exam Scenario 2:
 * Code Generation with Claude Code.
 * Pool: "drill" | Blueprint: CCAR-F v1.2 | Strictly zero key or rationale fields.
 */
export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-drill-s2-01",
    pool: "drill",
    scenarioId: "S2",
    scenarioBrief:
      "An engineer is halfway through a multi-day payments SDK refactor inside a named Claude Code session. Overnight, a teammate merged edits to two core adapter files that the engineer pulled into the local working tree.",
    stem: "The engineer wants to continue the multi-part refactor without repeating earlier repository exploration, yet needs Claude to stop relying on yesterday's cached reading of the two changed files. Which workflow should they follow?",
    options: {
      A: "Resume with --resume without mentioning the pull, assuming Claude diffs edited files automatically.",
      B: "Resume with --resume and name the two modified files for targeted re-analysis before continuing.",
      C: "Pass --sync-working-tree so Claude rewrites earlier tool outputs in place to match current local disk contents.",
      D: "Discard prior work and paste the full repository tree into a fresh prompt without summarizing decisions.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s2-02",
    pool: "drill",
    scenarioId: "S2",
    scenarioBrief:
      "After spending 30 minutes mapping dependencies in an inventory service inside Claude Code, an engineer wants to explore two competing cache-invalidation architectures—write-through vs. event-driven invalidation—starting from that shared analysis.",
    stem: "Which capability and operational caveat accurately govern branching this session with fork_session?",
    options: {
      A: "Run fork_session to duplicate the repo onto two hidden git branches and merge the winning diff later.",
      B: "Run fork_session with --revert-disk so edits from branch A roll back cleanly before branch B opens in the same tree.",
      C: "Avoid fork_session because Claude Code deletes the baseline analysis once a second branch starts.",
      D: "Use fork_session to branch conversation history; it does not clone or revert filesystem edits on disk.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s2-03",
    pool: "drill",
    scenarioId: "S2",
    scenarioBrief:
      "A backend lead documents strict TypeScript error-wrapping conventions and repository test commands inside ~/.claude/CLAUDE.md. When newly hired teammates clone the service repository and run Claude Code, their generated code ignores every convention.",
    stem: "What explains the missing conventions and how should the team fix and verify them?",
    options: {
      A: "Move shared standards from personal ~/.claude/CLAUDE.md into VCS-tracked ./CLAUDE.md and verify with /memory.",
      B: "Home-directory Markdown files are ignored unless engineers export CLAUDE_SHARED_MEMORY=1 first.",
      C: "Subagents strip root CLAUDE.md unless identical guidance is copied into every source file header across the project.",
      D: "Email ~/.claude/CLAUDE.md to each teammate to place manually inside /etc/claude/ on every laptop.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s2-04",
    pool: "drill",
    scenarioId: "S2",
    scenarioBrief:
      "A developer splits a 950-line root CLAUDE.md into three modular reference files using @docs/api.md, @docs/migrations.md, and @docs/accessibility.md imports, expecting Claude Code to skip reading those files unless matching code is edited.",
    stem: "After splitting the file, initial session context usage remains almost identical even during small README edits. Why did context usage not drop, and what achieves conditional loading?",
    options: {
      A: "Relative @import paths disable lazy loading unless rewritten with absolute filesystem paths anchored at repo root.",
      B: "Root CLAUDE.md ignores @import directives after the first file, logging the rest as errors.",
      C: "@import expands eagerly at startup; use .claude/rules/*.md with YAML paths: globs for conditional loading.",
      D: "Base64-encode the docs inside CLAUDE.md so Claude decodes only the section matching each prompt.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s2-05",
    pool: "drill",
    scenarioId: "S2",
    scenarioBrief:
      "A fintech engineering team configures Claude Code for a ledger monorepo with three requirements: (1) prefer named exports over default exports, (2) strictly forbid edits to migrations/locked/** and destructive rm -rf commands, and (3) run the formatter automatically after every file edit.",
    artifactExhibit: {
      title: "Proposed Repository Config Summary",
      kind: "json",
      filename: "enforcement-plan.json",
      content: `{
  "requirement_1_style_preference": "Named exports over default exports",
  "requirement_2_hard_prohibition": "Block edits to migrations/locked/** and rm -rf",
  "requirement_3_guaranteed_action": "Run formatter after every file edit"
}`,
    },
    stem: "Under CCAR-F v1.2 Task 3.1, which combination maps each requirement to the right Claude Code mechanism?",
    options: {
      A: "Put all three in root CLAUDE.md under bolded CRITICAL sections as the single source of truth.",
      B: "Put (1) in a PostToolUse hook, (2) in CLAUDE.md, and (3) in a manual slash command.",
      C: "Put (1) in permissions.allow, (2) in .claude/rules/, and (3) as a CLAUDE.md reminder before committing code changes.",
      D: "Use CLAUDE.md for (1), settings permissions.deny for (2), and a Claude Code hook for (3).",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s2-06",
    pool: "drill",
    scenarioId: "S2",
    scenarioBrief:
      "A platform team creates a custom project skill at .claude/skills/audit-deps/SKILL.md that inspects lockfiles, runs transitive dependency diffs, and searches changelogs across 120 packages.",
    artifactExhibit: {
      title: "Current SKILL.md Frontmatter",
      kind: "yaml",
      filename: ".claude/skills/audit-deps/SKILL.md",
      content: `---
name: audit-deps
description: Audit outdated packages and summarize breaking changelog entries
---`,
    },
    stem: "Every time an engineer runs the skill, verbose lockfile output floods the main coding session and degrades follow-up implementation quality. Which frontmatter additions isolate execution and constrain permissions cleanly?",
    options: {
      A: "Duplicate the skill into ~/.claude/skills/ with priority: high so it overrides the project copy across every clone.",
      B: "Add context: fork, least-privilege allowed-tools, and argument-hint in SKILL.md frontmatter.",
      C: "Add lazy_load: true and max_output_lines: 20 to root CLAUDE.md to truncate raw skill output.",
      D: "Paste the SKILL.md body into root CLAUDE.md so Claude keeps dependency rules in context.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s2-07",
    pool: "drill",
    scenarioId: "S2",
    scenarioBrief:
      "A SaaS team maintains a 300-line quarterly database schema-cutover runbook containing rollback checklists, smoke commands, and stakeholder notes. The runbook is executed roughly twice a month, yet it currently sits inside root CLAUDE.md.",
    stem: "Engineers notice unnecessary context bloat on ordinary bug-fix tasks unrelated to database cutovers. Where should this procedural workflow live instead?",
    options: {
      A: "Move it to VCS-tracked .claude/skills/schema-cutover/SKILL.md so it loads on demand only when invoked.",
      B: "Move it into personal ~/.claude/commands/ owned by the DBA so other developers skip receiving updates on git pull.",
      C: "Keep it in root CLAUDE.md wrapped in HTML comments so it activates only during release weeks.",
      D: "Put it in tests/migrations/CLAUDE.md so unrelated frontend edits trigger the cutover checklist.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s2-08",
    pool: "drill",
    scenarioId: "S2",
    scenarioBrief:
      "A microservices monorepo stores Protocol Buffer schema definitions in dozens of non-adjacent locations: services/*/proto/**/*.proto, shared/rpc/**/*.proto, and gateways/edge/contracts/*.proto.",
    stem: "The team wants strict backward-compatibility and field-numbering rules loaded automatically whenever Claude edits any .proto file, without polluting TypeScript or Go editing sessions. Which configuration pattern is most maintainable?",
    options: {
      A: "Copy the rules into a separate CLAUDE.md file inside every individual proto directory throughout services and gateways.",
      B: "Paste the Protobuf rules into root CLAUDE.md and rely on Claude ignoring them for Go or UI edits.",
      C: "Create a manual on-demand skill engineers must remember to run before editing any proto file.",
      D: "Create .claude/rules/proto-compat.md with a YAML paths: glob array matching all three .proto patterns.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s2-09",
    pool: "drill",
    scenarioId: "S2",
    scenarioBrief:
      "A billing monorepo previously kept SQL migration conventions inside packages/billing/CLAUDE.md. When developers began adding analytical queries inside apps/reporting/sql/*.sql, Claude stopped applying those conventions there, prompting a teammate to propose copying them into root CLAUDE.md.",
    stem: "Why would moving the SQL rules to root CLAUDE.md create a worse trade-off than using .claude/rules/, and what is the clean fix?",
    options: {
      A: "Subdirectory CLAUDE.md overrides global security, so copy it into personal ~/.claude/CLAUDE.md.",
      B: "Root CLAUDE.md loads unconditionally; centralize SQL rules in .claude/rules/sql-conventions.md scoped to '**/*.sql'.",
      C: "Monorepos ignore subdirectory CLAUDE.md files, so paste the SQL checklist into every database prompt manually.",
      D: "Merge packages/billing/ and apps/reporting/ into one flat folder to share one subdirectory file.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s2-10",
    pool: "drill",
    scenarioId: "S2",
    scenarioBrief:
      "An engineer receives a bug report with a deterministic failing unit test and stack trace pointing to an off-by-one `>=` vs `>` boundary comparison on line 42 of src/discounts/expiry.ts.",
    stem: "Which Claude Code execution mode matches this task most effectively?",
    options: {
      A: "Spawn Explore subagents across the repo to map pricing before drafting three competing designs.",
      B: "Enter extended Plan Mode and write a migration RFC covering unrelated checkout modules first.",
      C: "Use Direct Execution to fix line 42 in src/discounts/expiry.ts and re-run the failing unit test.",
      D: "Start a fresh batch session and run every integration suite twice before reading the stack trace.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s2-11",
    pool: "drill",
    scenarioId: "S2",
    scenarioBrief:
      "Before upgrading a distributed event bus consumed by 40 packages across a large workspace, a lead engineer needs to map every publisher/subscriber boundary and design a phased rollout with minimal rework.",
    stem: "Which Claude Code workflow keeps the main planning context sharp while avoiding premature edits?",
    options: {
      A: "Use Plan Mode with an Explore subagent to map consumers in isolation, finalize the plan, then execute directly.",
      B: "Stay in Direct Execution and edit five packages now, letting compiler errors reveal remaining consumers.",
      C: "Read all 40 packages verbatim into main context first, then ask Claude to summarize its edits afterward.",
      D: "Build a custom topic-indexing daemon outside Claude Code to classify publishers prior to planning.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s2-12",
    pool: "drill",
    scenarioId: "S2",
    scenarioBrief:
      "A developer is implementing a localized invoice-line parser handling European comma decimals, DST clock rollbacks, and negative credit adjustments. After three rounds of prose instructions, Claude keeps producing inconsistent rounding behavior.",
    stem: "Which iterative refinement technique resolves the remaining edge-case ambiguity fastest?",
    options: {
      A: "Write three extra prose paragraphs on 'careful rounding' without concrete inputs or outputs.",
      B: "Delete existing unit tests temporarily so Claude rewrites the parser without failing assertions.",
      C: "Ask Claude to score parser reliability 1–10 after edits and stop once it reports 9 or higher.",
      D: "Supply 2–3 concrete edge-case I/O examples plus upfront failing tests and iterate on test failures.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s2-13",
    pool: "drill",
    scenarioId: "S2",
    scenarioBrief:
      "A product manager hands an engineer a vague one-line ticket: 'Add webhook retry backoff with dead-letter support.' It omits idempotency keys, ordering guarantees, retention duration, and operator replay rules.",
    stem: "Before asking Claude Code to generate code—and later while reviewing three interacting bugs in the retry scheduler plus two unrelated button-label tweaks—how should the engineer structure the interaction?",
    options: {
      A: "Let Claude guess defaults silently, then submit every label tweak and bug as one-line prompts.",
      B: "Use the interview pattern before coding; batch coupled bugs together and handle unrelated tweaks separately.",
      C: "Dump all five unrelated and coupled requests in one unprioritized paragraph after code generation.",
      D: "Run three copies of the vague prompt in parallel and pick whichever diff changes the fewest lines.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s2-14",
    pool: "drill",
    scenarioId: "S2",
    scenarioBrief:
      "Four hours into exploring an unfamiliar legacy ERP codebase, Claude Code starts referencing generic 'typical controller patterns' that contradict actual class names and database wrappers discovered during the first hour.",
    stem: "What combination directly prevents this context degradation across extended exploration phases?",
    options: {
      A: "Isolate queries in subagents, persist notes in a scratchpad, pass phase summaries forward, and run /compact.",
      B: "Keep every raw grep dump and full file read inline so nothing is ever summarized or compacted.",
      C: "Raise sampling temperature mid-session so Claude recalls earlier module names more creatively.",
      D: "Ignore note contradictions and re-read every directory alphabetically at the start of each turn.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-drill-s2-15",
    pool: "drill",
    scenarioId: "S2",
    scenarioBrief:
      "A migration team runs multiple long-lived Claude Code subagents mapping legacy COBOL-to-SQL copybooks, batch jobs, and report queries over a full workday. Twice this week, a runner restart killed the main process mid-investigation.",
    stem: "Which state-persistence design enables clean resumption without losing hours of verified findings?",
    options: {
      A: "Buffer raw scrollback strictly in coordinator memory so no status files write to local disk.",
      B: "Expect each restarted subagent to recall legacy copybook mappings automatically from memory.",
      C: "Export per-agent state files indexed by a coordinator manifest and inject that manifest on resume.",
      D: "Abort the whole migration job and restart every subagent from scratch when one worker exits.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
