import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

const EXAM_GUIDE_V1_2 =
  "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf";

export const itemKeys: readonly AssessmentItemKey[] = [
  // ==========================================================================
  // S2 — typeA-half1 (10 items: 3 D1, 2 D2, 2 D3, 2 D4, 1 D5)
  // Keys: C, A, D, B, C, D, A, B, D, A
  // ==========================================================================
  {
    itemId: "item-mock-s2-h1-01",
    correctOption: "C",
    winningRationale:
      "AlderPay's engineer already paid for 14 turns of settlement analysis. `fork_session` creates two clean independent conversation branches from that shared baseline—while importantly branching conversation state only, NOT cloning or reverting files on disk.",
    distractorRationales: {
      A: "Incorrect (DA-1): Asking one session to 'forget Option 1' does not actually erase prior tokens, so Option 1 anchors and pollutes Option 2.",
      B: "Incorrect (DA-4): Resuming the same named session sequentially cannot fork two isolated clean histories from the original baseline without overwriting context.",
      C: "Correct: `fork_session` diverges conversation history cleanly from the shared 14-turn baseline, and noting it never clones disk files prevents accidental concurrent edit conflicts.",
      D: "Incorrect (DA-4): `fork_session` does not snapshot or isolate the filesystem; concurrent edits to `settlement.ts` require git branches or worktrees.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-SESS-01",
      B: "MIS-SESS-02",
      D: "MIS-SESS-02",
    },
    primaryConceptId: "d1.sessions.fork_session_branching",
    secondaryConceptIds: ["d1.sessions.named_session_resumption"],
    taskStatementId: "1.7",
    examDomain: "D1",
    sourceRefs: [EXAM_GUIDE_V1_2, "https://code.claude.com/docs/en/agent-sdk/sessions"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s2-h1-02",
    correctOption: "A",
    winningRationale:
      "Thirty-eight merged commits invalidated Kestrel Maps' overnight `Read` payloads and stack traces. Starting a fresh session seeded with a crisp structured summary of the bug and verified facts avoids poisoning edits with stale tool outputs.",
    distractorRationales: {
      A: "Correct: Fresh context seeded with a structured summary keeps validated hypotheses while discarding 22 misleading pre-rebase tool outputs.",
      B: "Incorrect (DA-7): Blindly resuming a heavily invalidated session forces Claude to wade through contradictory old module names and line numbers.",
      C: "Incorrect (DA-7): Replaying obsolete pre-rebase `Read` outputs doubles token bloat and actively encourages edits against renamed files.",
      D: "Incorrect (DA-4): `fork_session` preserves the prior conversation history intact; it does not magically diff or prune stale tool outputs.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-SESS-01",
      C: "MIS-SESS-01",
      D: "MIS-SESS-02",
    },
    primaryConceptId: "d1.sessions.stale_state_fresh_summary",
    secondaryConceptIds: ["d1.sessions.modified_file_targeted_reanalysis"],
    taskStatementId: "1.7",
    examDomain: "D1",
    sourceRefs: [EXAM_GUIDE_V1_2, "https://code.claude.com/docs/en/agent-sdk/sessions"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s2-h1-03",
    correctOption: "D",
    winningRationale:
      "Because Meridian Transit's 12-year-old daemon hides implicit global caches across 45 undocumented modules, subtasks cannot be frozen upfront. Adaptive decomposition maps structure first, prioritizes high-impact seams, and updates the plan as discoveries arrive.",
    distractorRationales: {
      A: "Incorrect (DA-7): Rigid sequential prompt chaining fits predictable pipelines, not open-ended legacy discovery with unknown module dependencies.",
      B: "Incorrect (DA-7): Loading 45 modules into one pass triggers severe attention dilution and misses implicit cross-module side effects.",
      C: "Incorrect (DA-5): Partitioning arbitrarily by initials ignores dependency order and leaves isolated agents duplicating shared fixture mapping.",
      D: "Correct: Mapping structure first and adapting test targets iteratively as hidden dependencies emerge matches open-ended legacy work.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-DECOMP-01",
      B: "MIS-EXPLORE-01",
    },
    primaryConceptId: "d1.decomposition.adaptive_open_investigation",
    secondaryConceptIds: ["d5.exploration.scratchpad_and_phase_summaries"],
    taskStatementId: "1.6",
    examDomain: "D1",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s2-h1-04",
    correctOption: "B",
    winningRationale:
      // biome-ignore lint/suspicious/noTemplateCurlyInString: literal .mcp.json env expansion syntax
      "CCAR-F v1.2 Task 2.4 cleanly separates VCS-shared team MCP servers in project-root `.mcp.json` (using `${VAR}` expansion so secrets never enter Git) from personal or experimental servers kept in user-level `~/.claude.json`.",
    distractorRationales: {
      A: "Incorrect (DA-5): Putting team servers in `~/.claude.json` breaks version-controlled onboarding and mixes personal experiments into shared docs.",
      // biome-ignore lint/suspicious/noTemplateCurlyInString: literal .mcp.json env expansion syntax
      B: "Correct: `.mcp.json` with `${JIRA_API_TOKEN}` expansion shares team tooling safely through Git, while `~/.claude.json` isolates personal servers.",
      C: "Incorrect (DA-4): Committing a shared credential in plain text inside `.mcp.json` leaks secrets into repository history unnecessarily.",
      D: "Incorrect (DA-4): Claude Code does not register MCP servers from JSON blocks pasted inside `CLAUDE.md`.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-MCP-01",
      C: "MIS-MCP-01",
      D: "MIS-CC-03",
    },
    primaryConceptId: "d2.mcp.config_scoping_env_expansion",
    secondaryConceptIds: ["d3.config.claude_md_hierarchy_scoping"],
    taskStatementId: "2.4",
    examDomain: "D2",
    sourceRefs: [EXAM_GUIDE_V1_2, "https://code.claude.com/docs/en/mcp"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s2-h1-05",
    correctOption: "C",
    winningRationale:
      "Repeated `Edit` failures show the 6-line `old_string` anchor matches four switch branches. Falling back to `Read` to inspect full context and `Write` (or providing a unique wider anchor) resolves the collision safely without corrupting sibling branches.",
    distractorRationales: {
      A: "Incorrect (DA-7): `Glob` matches file paths rather than file contents, and shortening the fragment creates even more ambiguous matches.",
      B: "Incorrect (DA-6): Running a blind global `sed` replacement modifies all four switch branches when only one branch should change.",
      C: "Correct: `Read` captures exact surrounding lines so `Write` (or a uniquely anchored replacement) updates strictly the intended branch.",
      D: "Incorrect (DA-6): Deleting the file and rewriting from memory risks silently losing subtle error-handling paths in unrelated branches.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-BUILTIN-01",
      B: "MIS-BUILTIN-01",
      D: "MIS-BUILTIN-01",
    },
    primaryConceptId: "d2.builtins.edit_anchor_and_write_fallback",
    secondaryConceptIds: ["d2.builtins.grep_vs_glob_discovery"],
    taskStatementId: "2.5",
    examDomain: "D2",
    sourceRefs: [EXAM_GUIDE_V1_2, "https://code.claude.com/docs/en/large-codebases"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s2-h1-06",
    correctOption: "D",
    winningRationale:
      "QuarryDB's conventions live in `~/.claude/CLAUDE.md`, which is strictly personal and outside version control. Moving team rules to VCS-tracked `./CLAUDE.md`, `.claude/CLAUDE.md`, or `.claude/rules/` distributes them to every developer, and `/memory` confirms loaded files.",
    distractorRationales: {
      A: "Incorrect (DA-4): Root `CLAUDE.md` loads in all modes, not just Plan Mode, and `/compact` summarizes history rather than importing team rules.",
      B: "Incorrect (DA-4): Claude Code reads project Markdown rules on all machines; `.claude/commands/` is for slash commands, not passive memory rules.",
      C: "Incorrect (DA-4): User-level `~/.claude/CLAUDE.md` loads across all repos for that user alone—it is never synced through Git to teammates.",
      D: "Correct: Project-level `CLAUDE.md` or `.claude/rules/` commits standards to VCS for the whole team, and `/memory` inspects exactly what loaded.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-CC-01",
      B: "MIS-CC-03",
      C: "MIS-CC-01",
    },
    primaryConceptId: "d3.config.claude_md_hierarchy_scoping",
    secondaryConceptIds: ["d3.config.modular_imports_and_rules"],
    taskStatementId: "3.1",
    examDomain: "D3",
    sourceRefs: [EXAM_GUIDE_V1_2, "https://code.claude.com/docs/en/memory"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s2-h1-07",
    correctOption: "A",
    winningRationale:
      "Shared slash commands belong in version-controlled project `.claude/commands/` (or `.claude/skills/<name>/SKILL.md`), while personal customizations use distinct names inside `~/.claude/skills/` or `~/.claude/commands/` so teammates remain unaffected.",
    distractorRationales: {
      A: "Correct: Project-scoped `.claude/commands/` or `.claude/skills/` shares `/migrate-check` via Git, and a differently named `~/.claude/` file keeps personal tweaks isolated.",
      B: "Incorrect (DA-4): `.claude/commands.json` is a fabricated file format not recognized by Claude Code.",
      C: "Incorrect (DA-4): `CLAUDE.md` injects always-loaded context instructions and does not register runnable `/migrate-check` slash commands.",
      D: "Incorrect (DA-5): `~/.claude/commands/` is personal-only; distributing copies over email creates stale manual drift instead of Git-tracked workflows.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      B: "MIS-CC-03",
      C: "MIS-CC-03",
      D: "MIS-CC-03",
    },
    primaryConceptId: "d3.skills.command_and_skill_scoping",
    secondaryConceptIds: ["d3.skills.ondemand_skills_vs_claude_md"],
    taskStatementId: "3.2",
    examDomain: "D3",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://code.claude.com/docs/en/commands",
      "https://code.claude.com/docs/en/skills",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s2-h1-08",
    correctOption: "B",
    winningRationale:
      "With `naming_nitpicks` generating 67 of 78 total dismissals (72% dismissal rate), keeping it enabled erodes trust in high-signal alerts like `sql_injection` (7% dismissal). Disabling only the noisy category while refining its criteria preserves trust and value.",
    distractorRationales: {
      A: "Incorrect (DA-1): Vague wording ('do not nitpick') leaves 72%-noise comments spamming PRs while training engineers to ignore the bot.",
      B: "Correct: Temporarily pausing `naming_nitpicks` stops alert fatigue immediately while keeping the four 83%–93%-accepted defect categories active.",
      C: "Incorrect (DA-6): Disabling all five categories throws away high-signal security and null-safety catches unnecessarily.",
      D: "Incorrect (DA-3): Relabeling noisy comments as `info` still clutters pull request threads and slows human reviewers down.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-PROMPT-01",
      C: "MIS-PROMPT-01",
      D: "MIS-PROMPT-01",
    },
    primaryConceptId: "d4.prompting.noisy_category_triage",
    secondaryConceptIds: ["d4.prompting.explicit_report_skip_criteria"],
    taskStatementId: "4.1",
    examDomain: "D4",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s2-h1-09",
    correctOption: "D",
    winningRationale:
      "Generating code and reviewing it inside the same session anchors Claude to its own prior reasoning choices—even with roleplay or extra thinking. A fresh independent review instance inspecting only the diff and requirements catches subtle locking bugs reliably.",
    distractorRationales: {
      A: "Incorrect (DA-1): Roleplaying a hostile auditor inside the same context window cannot erase the anchoring bias of the drafting turns.",
      B: "Incorrect (DA-7): Extra reasoning tokens inside the same context still reinforce the session's original assumptions about transaction locking.",
      C: "Incorrect (DA-3): Self-reported 1–10 confidence scores from the author instance are miscalibrated and miss blind spots the author never noticed.",
      D: "Correct: A separate fresh instance lacks prior generation reasoning, providing unbiased verification of the 320-line diff against requirements.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-REVIEW-01",
      B: "MIS-REVIEW-01",
      C: "MIS-ESC-01",
    },
    primaryConceptId: "d4.review.independent_fresh_reviewer",
    secondaryConceptIds: ["d4.review.verification_pass_calibrated_routing"],
    taskStatementId: "4.6",
    examDomain: "D4",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s2-h1-10",
    correctOption: "A",
    winningRationale:
      "Long codebase explorations accumulate noisy intermediate reads that drown out early repo idioms. Isolating verbose search inside subagents, writing key findings to scratchpad files, and running `/compact` preserves accurate repository-specific conventions.",
    distractorRationales: {
      A: "Correct: Subagent isolation keeps raw search noise out of main context, scratchpad notes anchor discovered patterns, and `/compact` trims accumulated clutter.",
      B: "Incorrect (DA-7): Re-pasting directory listings while leaving verbose `Grep` logs intact accelerates context saturation and drift.",
      C: "Incorrect (DA-5): Disabling `.claude/rules/` removes the very repository standards guarding against generic boilerplate idioms.",
      D: "Incorrect (DA-7): Refusing to compact or reset a degraded session guarantees worsening drift toward generic patterns.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-EXPLORE-01",
      C: "MIS-CC-05",
      D: "MIS-EXPLORE-01",
    },
    primaryConceptId: "d5.exploration.context_degradation_mitigation",
    secondaryConceptIds: ["d5.exploration.scratchpad_and_phase_summaries"],
    taskStatementId: "5.4",
    examDomain: "D5",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://code.claude.com/docs/en/large-codebases",
      "https://platform.claude.com/docs/en/build-with-claude/compaction",
    ],
    verifiedAt: "2026-12-22",
  },

  // ==========================================================================
  // S2 — typeA-half2 (10 items: 2 D1, 2 D2, 2 D3, 2 D4, 2 D5)
  // Keys: B, D, A, C, B, A, C, D, B, C
  // ==========================================================================
  {
    itemId: "item-mock-s2-h2-01",
    correctOption: "B",
    winningRationale:
      "With 57 of 60 files unchanged, resuming `payments-v3` saves substantial exploration—provided the engineer names the 3 modified files explicitly so Claude re-reads only stale snapshots instead of acting on yesterday's file contents.",
    distractorRationales: {
      A: "Incorrect (DA-4): Resuming a session does not automatically refresh cached prior `Read` tool outputs when files changed externally.",
      B: "Correct: Identifying the 3 changed files triggers targeted re-analysis while reusing the 95% valid context already captured in `payments-v3`.",
      C: "Incorrect (DA-7): Discarding 57 valid file reads forces expensive, unnecessary re-exploration for a minor 3-file delta.",
      D: "Incorrect (DA-7): Pasting all 60 files verbatim wastes context budget and recreates the noise targeted resumption avoids.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-SESS-01",
      C: "MIS-SESS-01",
      D: "MIS-CTX-02",
    },
    primaryConceptId: "d1.sessions.modified_file_targeted_reanalysis",
    secondaryConceptIds: ["d1.sessions.named_session_resumption"],
    taskStatementId: "1.7",
    examDomain: "D1",
    sourceRefs: [EXAM_GUIDE_V1_2, "https://code.claude.com/docs/en/agent-sdk/sessions"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s2-h2-02",
    correctOption: "D",
    winningRationale:
      "Lantern Auth's Friday release workflow has a fixed, unchanging four-stage dependency order. Sequential prompt chaining keeps each step narrow, validates intermediate artifacts between stages, and avoids unnecessary autonomous planning overhead.",
    distractorRationales: {
      A: "Incorrect (DA-2): Open-ended adaptive planning adds unpredictability and latency when the release sequence never varies.",
      B: "Incorrect (DA-7): Packing four distinct verification responsibilities into one giant prompt degrades precision and hides stage-specific failures.",
      C: "Incorrect (DA-5): Peer-to-peer subagent messaging discards coordinator observability and deterministic ordering guarantees.",
      D: "Correct: Fixed prompt chaining fits predictable sequential workflows where each stage consumes the validated output of the previous stage.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-DECOMP-01",
      B: "MIS-DECOMP-01",
      C: "MIS-ORCH-01",
    },
    primaryConceptId: "d1.decomposition.prompt_chaining_pipelines",
    secondaryConceptIds: ["d1.orchestration.hub_and_spoke_routing"],
    taskStatementId: "1.6",
    examDomain: "D1",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s2-h2-03",
    correctOption: "A",
    winningRationale:
      "CCAR-F v1.2 Task 2.5 maps `Glob` strictly to file-path pattern matching (`**/migrations/*.sql`) and `Grep` strictly to file-content searching (finding every call site referencing `executeUnsafeBatch`).",
    distractorRationales: {
      A: "Correct: `Glob` discovers matching paths quickly, while `Grep` searches inside file contents for symbol callers.",
      B: "Incorrect (DA-4): That swaps both built-in tools—`Grep` searches contents, not path globs, and `Glob` matches filenames, not source code.",
      C: "Incorrect (DA-7): Reading every repository file upfront wastes massive context when targeted path and content indexes answer directly.",
      D: "Incorrect (DA-7): Dumping all files via `cat` and `wc -l` floods context without locating callers or migration names cleanly.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-BUILTIN-01",
      C: "MIS-MCP-03",
      D: "MIS-MCP-03",
    },
    primaryConceptId: "d2.builtins.grep_vs_glob_discovery",
    secondaryConceptIds: ["d2.builtins.incremental_codebase_tracing"],
    taskStatementId: "2.5",
    examDomain: "D2",
    sourceRefs: [EXAM_GUIDE_V1_2, "https://code.claude.com/docs/en/large-codebases"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s2-h2-04",
    correctOption: "C",
    winningRationale:
      "MCP resources exist specifically to expose read-only content catalogs—such as warehouse schemas, table summaries, and doc trees—so Claude inspects available metadata directly rather than burning 8–12 exploratory tool calls.",
    distractorRationales: {
      A: "Incorrect (DA-7): Inlining DDL for all 190 tables into root `CLAUDE.md` bloats every unrelated frontend or test session permanently.",
      B: "Incorrect (DA-7): Increasing `--max-turns` tolerates wasted exploratory latency instead of eliminating unnecessary round-trips.",
      C: "Correct: Exposing schemas and catalog hierarchies as MCP resources cuts exploratory tool chatter while staying synchronized with the staging server.",
      D: "Incorrect (DA-2): Adding a duplicate caching MCP server introduces stale-schema bugs and unnecessary infrastructure.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      A: "MIS-CC-05",
      B: "MIS-LOOP-01",
      D: "MIS-MCP-02",
    },
    primaryConceptId: "d2.mcp.resources_for_content_catalogs",
    secondaryConceptIds: ["d2.mcp.server_selection_discoverability"],
    taskStatementId: "2.4",
    examDomain: "D2",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://modelcontextprotocol.io/specification/2026-07-28/server/resources",
      "https://code.claude.com/docs/en/mcp",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s2-h2-05",
    correctOption: "B",
    winningRationale:
      "`@import` keeps `CLAUDE.md` readable and modular for maintainers, but referenced files are still expanded eagerly at startup. True conditional loading requires `.claude/rules/*.md` files with YAML `paths:` glob arrays.",
    distractorRationales: {
      A: "Incorrect (DA-4): Neither `/compact` nor `/clear` turns `@import` into a lazy on-demand loader.",
      B: "Correct: `@import` improves organization without saving startup tokens; path-scoped `.claude/rules/` defers specialized guidance until matching files enter scope.",
      C: "Incorrect (DA-4): `@lazy-import` is a fabricated directive not supported by Claude Code.",
      D: "Incorrect (DA-5): `~/.claude/CLAUDE.md` also loads at startup and removes team conventions from repository version control.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CC-06",
      C: "MIS-CC-03",
      D: "MIS-CC-01",
    },
    primaryConceptId: "d3.config.modular_imports_and_rules",
    secondaryConceptIds: ["d3.rules.conditional_context_efficiency"],
    taskStatementId: "3.1",
    examDomain: "D3",
    sourceRefs: [EXAM_GUIDE_V1_2, "https://code.claude.com/docs/en/memory"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s2-h2-06",
    correctOption: "A",
    winningRationale:
      "Task 3.5 pairs concrete input/output examples with test-driven failure feedback and batched prompts for interacting bugs—turning ambiguous DST requirements into deterministic checks Claude iterates against until green.",
    distractorRationales: {
      A: "Correct: Concrete examples, upfront failing tests, and batched feedback on interacting DST edge cases drive rapid, exact convergence.",
      B: "Incorrect (DA-1): Vague one-sentence prompts leave edge cases unspecified, and isolating interacting bugs prevents unified fixes.",
      C: "Incorrect (DA-1): Deferring tests until the end removes concrete verification feedback and asks Claude to grade its own assumptions.",
      D: "Incorrect (DA-6): Disabling failing DST tests hides real appointment-scheduling bugs instead of fixing them.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      B: "MIS-CC-08",
      C: "MIS-CC-08",
      D: "MIS-ERR-01",
    },
    primaryConceptId: "d3.iteration.batched_vs_sequential_feedback",
    secondaryConceptIds: [
      "d3.iteration.concrete_io_examples",
      "d3.iteration.test_driven_refinement",
    ],
    taskStatementId: "3.5",
    examDomain: "D3",
    sourceRefs: [EXAM_GUIDE_V1_2, "https://code.claude.com/docs/en/overview"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s2-h2-07",
    correctOption: "C",
    winningRationale:
      "Cobalt CI's drifting prose and arbitrary severity tags happen because prose descriptions leave structure under-specified. Showing 2–4 concrete few-shot examples with `{ location, issue, severity, suggested_fix }` (plus a non-issue) locks down format and tone immediately.",
    distractorRationales: {
      A: "Incorrect (DA-1): Extra adjectives like 'super consistent' rarely fix structural drift without concrete demonstrations.",
      B: "Incorrect (DA-2): Regex post-processing guesses missing fields downstream rather than making Claude output clean consistent labels directly.",
      C: "Correct: 2–4 targeted few-shot examples calibrate exact field names, severity tiers, and skip criteria simultaneously.",
      D: "Incorrect (DA-7): Interactive interviews break automated refactoring brief pipelines that run non-interactively.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-PROMPT-02",
      B: "MIS-PROMPT-02",
      D: "MIS-CI-01",
    },
    primaryConceptId: "d4.fewshot.consistent_structured_formatting",
    secondaryConceptIds: ["d4.prompting.code_anchored_severity_tiers"],
    taskStatementId: "4.2",
    examDomain: "D4",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/multishot-prompting",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s2-h2-08",
    correctOption: "D",
    winningRationale:
      "To improve review precision over time, Halcyon Docs needs structured attribution linking every dismissal to what fired. Recording `detected_pattern` on each finding lets teams cluster noisy rules and tune or retire them systematically.",
    distractorRationales: {
      A: "Incorrect (DA-3): Sentiment on dismiss comments measures annoyance tone rather than identifying the specific code construct triggering false positives.",
      B: "Incorrect (DA-3): Deleting dismissed records erases the exact feedback dataset needed to diagnose false positives, and raw confidence is uncalibrated.",
      C: "Incorrect (DA-7): Storing full unstructured PR diffs without linking findings makes pattern aggregation slow and ambiguous.",
      D: "Correct: Tagging findings with `detected_pattern` enables deterministic grouping and tuning of recurring false-positive clusters.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      A: "MIS-ESC-01",
      B: "MIS-CAL-01",
    },
    primaryConceptId: "d4.validation.dismissal_pattern_analytics",
    secondaryConceptIds: ["d4.prompting.noisy_category_triage"],
    taskStatementId: "4.4",
    examDomain: "D4",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s2-h2-09",
    correctOption: "B",
    winningRationale:
      "Long multi-phase refactors are vulnerable to both compaction loss and unexpected terminal crashes. Persisting scratchpad notes, phase summaries, and progress manifests on disk gives any recovery session exact grounded state immediately.",
    distractorRationales: {
      A: "Incorrect (DA-7): Keeping discoveries strictly inside volatile chat turns discards all progress on crash and forces costly re-reading.",
      B: "Correct: Disk-persisted scratchpads and phase summaries preserve verified architectural maps across phase transitions and terminal crashes.",
      C: "Incorrect (DA-7): Appending raw scrollback into root `CLAUDE.md` pollutes every future developer session with ephemeral noise.",
      D: "Incorrect (DA-7): Collapsing four complex phases into one giant turn dramatically raises attention dilution and error risk.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-EXPLORE-01",
      C: "MIS-CC-05",
      D: "MIS-DECOMP-01",
    },
    primaryConceptId: "d5.exploration.scratchpad_and_phase_summaries",
    secondaryConceptIds: ["d5.exploration.crash_recovery_manifests"],
    taskStatementId: "5.4",
    examDomain: "D5",
    sourceRefs: [EXAM_GUIDE_V1_2, "https://code.claude.com/docs/en/large-codebases"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s2-h2-10",
    correctOption: "C",
    winningRationale:
      "Pinecrest's breakdown shows 77% of turn context is wasted on 34 idle MCP tool definitions (31%) and six raw 3,000-line test logs (46%). CCAR-F v1.2 Task 5.1 explicitly highlights cutting tool-definition overhead and applying sliding windows/summaries over verbose results.",
    distractorRationales: {
      A: "Incorrect (DA-5): Removing the 11% project rules throws away critical standards while leaving 77% idle tool/log bloat untouched.",
      B: "Incorrect (DA-1): Repeating constraints adds extra noise without reclaiming the window consumed by unused tools and repetitive logs.",
      C: "Correct: Scoping enabled MCP tools eliminates unused tool-definition overhead, and sliding/trimmed test output retains actionable failure tails cleanly.",
      D: "Incorrect (DA-7): Re-encoding full logs as verbose JSON actually increases token overhead while preserving dead history.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CTX-02",
      B: "MIS-CTX-02",
      D: "MIS-CTX-02",
    },
    primaryConceptId: "d5.context.sliding_windows_and_tool_overhead",
    secondaryConceptIds: ["d5.context.tool_output_trimming_and_summaries"],
    taskStatementId: "5.1",
    examDomain: "D5",
    sourceRefs: [
      EXAM_GUIDE_V1_2,
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/manage-tool-context",
      "https://platform.claude.com/docs/en/build-with-claude/context-windows",
    ],
    verifiedAt: "2026-12-22",
  },
];
