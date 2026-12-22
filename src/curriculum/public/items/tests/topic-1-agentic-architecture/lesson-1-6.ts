import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-1-6-01",
    pool: "test",
    lessonId: "lesson-1-6",
    scenarioId: "S2",
    scenarioBrief:
      "A platform engineering team automates weekly API release-note generation from predictable inputs: extract diff changes, verify breaking-change flags against OpenAPI schemas, draft migration snippets, and lint markdown links.",
    stem: "Because every weekly release follows the exact same four sequential stages with crisp intermediate checks, which decomposition strategy provides the best reliability and debuggability?",
    options: {
      A: "Launch an open-ended coordinator that dynamically spawns four exploratory research subagents with unconstrained prompts each week.",
      B: "Use fixed sequential prompt chaining where each predictable stage validates and passes its structured output into the next stage.",
      C: "Train a custom reinforcement-learning scheduler to decide the execution order of the four release-note stages.",
      D: "Combine diff extraction, OpenAPI validation, snippet drafting, and link linting into one single prompt to save API calls.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-1-6-02",
    pool: "test",
    lessonId: "lesson-1-6",
    scenarioId: "S2",
    scenarioBrief:
      "An engineer tasks Claude Code with locating the root cause of an intermittent deadlock inside a 180,000-line legacy railway-signaling codebase with minimal documentation.",
    stem: "No one knows ahead of time which module owns the lock-ordering bug. Should the workflow lock into a rigid 4-step static pipeline or use dynamic adaptive decomposition?",
    options: {
      A: "Use dynamic adaptive decomposition so the agent investigates incrementally—re-scoping searches and hypotheses after reading each tool result as the dependency graph reveals itself.",
      B: "Hardcode a fixed list of four directory paths up front and abort if the deadlock is not located inside them.",
      C: "Require the agent to rate its confidence from 1 to 10 on each hypothesis before opening any source file.",
      D: "Paste the entire 180,000-line codebase into one request and forbid follow-up Grep or Read calls.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-1-6-03",
    pool: "test",
    lessonId: "lesson-1-6",
    scenarioId: "S2",
    scenarioBrief:
      "A CI workflow reviews pull requests modifying 28 to 35 files across billing, authentication, and database migration directories.",
    artifactExhibit: {
      title: "Current Single-Pass Review Behavior",
      kind: "markdown",
      filename: "review-metrics.md",
      content: `| Metric | 3-file PR | 32-file PR |
| --- | --- | --- |
| Contradictory findings | 0% | 29% |
| Missed cross-file signature breaks | 4% | 41% |
| False 'looks unused' warnings | 2% | 34% |`,
    },
    stem: "Reviews look sharp on 3-file PRs but contradict themselves and miss cross-file interface breaks on 32-file PRs. What decomposition change directly eliminates this attention dilution?",
    options: {
      A: "Keep the single-pass review prompt and double max_tokens so the reviewer writes a longer final report.",
      B: "Truncate the PR diff arbitrarily at 10 files and approve the remaining 22 files silently.",
      C: "Run five identical copies of the same single-pass 32-file prompt and merge comments that appear in at least three runs.",
      D: "Split the review into focused per-file local passes (catching line-level logic bugs cleanly) followed by a dedicated cross-file integration pass inspecting exported signatures and callers.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-1-6-04",
    pool: "test",
    lessonId: "lesson-1-6",
    scenarioId: "S2",
    scenarioBrief:
      "An engineering team is refactoring a shared core TypeScript interface alongside four tightly coupled consumer modules that import and mutate the same contract types.",
    stem: "The team considers launching five parallel subagents—one editing the interface and four simultaneously editing consumers—before compiling. Why is this risky, and what approach works better?",
    options: {
      A: "Parallel subagents cannot call Edit concurrently on macOS; run the edits inside a Docker volume instead.",
      B: "If any single consumer edit encounters a transient error, delete the entire refactored branch and restart from scratch.",
      C: "Tightly coupled files sharing evolving contracts conflict under parallel edits and multiply token cost; keep coupled interface-and-consumer updates sequential under one coordinated owner or prompt chain.",
      D: "Give all five parallel subagents full repository write access plus shell admin permissions and trust git merge to reconcile type drift.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
