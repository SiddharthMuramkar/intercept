import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-1-7-01",
    pool: "test",
    lessonId: "lesson-1-7",
    scenarioId: "S2",
    scenarioBrief:
      "An engineer spent 40 minutes yesterday guiding Claude Code through an audit of a multi-package billing monorepo. Today they want to continue directly from that same context without re-reading unchanged packages.",
    stem: "Which workflow resumes that multi-part session directly across work blocks?",
    options: {
      A: "Pass --reload-last-cache with a copied .claude/cache.bin snapshot inside the repository root.",
      B: "Export the entire terminal scrollback into CLAUDE.md and start an unrelated session every morning.",
      C: "Resume the named session using claude --resume <session-name-or-id> to preserve the prior conversation context.",
      D: "Re-run the entire 40-minute discovery prompt from scratch inside a brand-new empty session.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-1-7-02",
    pool: "test",
    lessonId: "lesson-1-7",
    scenarioId: "S2",
    scenarioBrief:
      "After completing a shared database-schema analysis baseline in session 'schema-audit', an architect wants to test two competing migration designs (denormalized read table vs. materialized view) without corrupting the original baseline transcript.",
    stem: "Which assumption about fork_session is WRONG and causes subtle workspace corruption?",
    options: {
      A: "fork_session prevents the second branch from mutating the baseline session's conversation history.",
      B: "fork_session lets both divergent analyses share the same initial read-only baseline context.",
      C: "Multiple forked sessions can be created from one shared baseline session ID.",
      D: "fork_session automatically clones and reverts modified source files on disk back to the baseline state when switching branches.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-1-7-03",
    pool: "test",
    lessonId: "lesson-1-7",
    scenarioId: "S2",
    scenarioBrief:
      "Between two coding sessions on the same feature, a teammate merged a small commit updating only src/billing/tax.ts and src/billing/tax.test.ts while the other 40 files in the session remained untouched.",
    stem: "How should the engineer bring the resumed session up to date cleanly?",
    options: {
      A: "Resume the session, explicitly list the two modified files (src/billing/tax.ts and src/billing/tax.test.ts), and request targeted re-analysis of those changes.",
      B: "Resume silently without mentioning the edits and trust Claude to guess which files changed on disk.",
      C: "Check a self-reported familiarity score from 1 to 10 inside the prompt before trusting any prior edit.",
      D: "Wait until tests fail in CI after pushing before re-reading the two modified files.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-1-7-04",
    pool: "test",
    lessonId: "lesson-1-7",
    scenarioId: "S2",
    scenarioBrief:
      "Over the weekend, another squad renamed directories, split two core services into four packages, and replaced the auth middleware—invalidating nearly every earlier file-read tool output stored inside Friday's long debugging session.",
    stem: "On Monday morning, what continuation approach avoids stale-context hallucinations while retaining verified design decisions?",
    options: {
      A: "Resume Friday's session directly and prepend 'be careful, some files moved' without listing specifics.",
      B: "Start a fresh session seeded with a compact structured summary of verified decisions, remaining tasks, and current constraints so stale tool outputs are discarded.",
      C: "Append another 200,000 tokens of fresh Read outputs onto the end of Friday's stale transcript.",
      D: "Fork Friday's session hoping fork_session automatically purges outdated tool_result blocks from disk.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
