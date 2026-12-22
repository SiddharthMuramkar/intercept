import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-3-4-01",
    pool: "test",
    lessonId: "lesson-3-4",
    scenarioId: "S2",
    scenarioBrief:
      "A shipping platform team must replace its legacy webhook retry queue across 22 files spanning API handlers, database jobs, and monitoring alerts, with two viable transaction designs to compare before writing code.",
    stem: "Which Claude Code execution workflow best fits this task before modifying repository files?",
    options: {
      A: "Launch straight in `acceptEdits` mode and edit files as Claude discovers them so you save the time of discussing trade-offs upfront.",
      B: "Run `--permission-mode bypassPermissions` inside a developer laptop shell so edits complete rapidly without stopping for prompts.",
      C: "Paste the entire repository directory tree into `~/.claude/CLAUDE.md` and ask Claude to patch all 22 files in one single turn.",
      D: "Start in Plan Mode (`--permission-mode plan`) paired with discovery to compare both designs and approve file boundaries before editing.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-3-4-02",
    pool: "test",
    lessonId: "lesson-3-4",
    scenarioId: "S2",
    scenarioBrief:
      "A QA alert reports a null-pointer crash on line 48 of `src/invoices/tax.ts` with a failing unit test command and complete stack trace reproducing the defect deterministically.",
    stem: "Which execution workflow fits this defect most efficiently?",
    options: {
      A: "Open Plan Mode with three parallel research subagents to survey every folder across the entire repository before editing line 48.",
      B: "Use Direct Execution on the scoped single file with the exact stack trace and failing test command to fix and verify quickly.",
      C: "Switch permanently to `bypassPermissions` as root so every future test fix avoids permission confirmation dialogs entirely.",
      D: "Create a brand-new `.claude/rules/` glob file documenting this single bug fix before inspecting `src/invoices/tax.ts`.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-3-4-03",
    pool: "test",
    lessonId: "lesson-3-4",
    scenarioId: "S2",
    scenarioBrief:
      "While planning a cross-cutting auth token rotation change, Claude needs to locate every caller across 600 TypeScript files. Running broad greps directly inside the main session quickly fills context with unrelated snippets.",
    stem: "Which built-in pattern keeps bulky discovery output out of the main planning thread while preserving read-only safety?",
    options: {
      A: "Grant the main session `Edit` and `Write` inside Plan Mode so it annotates every caller file inline during discovery.",
      B: "Dump every raw grep match into a root `NOTES.md` file and reference it via `@NOTES.md` inside `./CLAUDE.md` on future turns.",
      C: "Delegate discovery to the built-in read-only `Explore` subagent, which isolates raw search output and returns concise summaries.",
      D: "Enable `--bare` interactively so Claude skips loading all skills, memory, and hooks during every local planning session.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-3-4-04",
    pool: "test",
    lessonId: "lesson-3-4",
    scenarioId: "S2",
    scenarioBrief:
      "A developer tries to speed up local work on a shared Linux workstation by passing `--permission-mode bypassPermissions` while logged in as `root`, alongside an explicit `permissions.ask` rule covering `Bash(rm *)`.",
    stem: "What is true about `bypassPermissions` in this situation?",
    options: {
      A: "`bypassPermissions` is refused under `root`/`sudo` on Linux/macOS and still never auto-approves explicit `ask` rules.",
      B: "`bypassPermissions` suppresses every prompt including `ask` rules, so engineers should use it whenever working under `root`.",
      C: "`bypassPermissions` works safely inside `.claude/settings.json` project defaults to disable confirmations for every teammate.",
      D: "`bypassPermissions` automatically enables OS-level Bash sandboxing on every operating system including native Windows shells.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
