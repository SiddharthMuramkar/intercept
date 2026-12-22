import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

const OFFICIAL_EXAM_GUIDE_V1_2_URL =
  "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf" as const;

export const itemKeys: readonly AssessmentItemKey[] = [
  // =========================================================================
  // typeA-half1 (10 items: 3 D1, 2 D2, 2 D3, 2 D4, 1 D5)
  // =========================================================================
  {
    itemId: "item-mock-s5-h1-01",
    correctOption: "C",
    winningRationale:
      "ClearPathCI's 19-file PR suffered attention dilution—missing an identical unguarded loop and approving a call to a removed field. Per-file local passes catch intra-file bugs evenly, and a separate cross-file integration pass resolves interface mismatches.",
    distractorRationales: {
      A: "Incorrect (DA-7): Enlarging the context window does not prevent attention dilution or contradictory findings across 19 simultaneous diffs.",
      B: "Incorrect (DA-7): Consensus gating across repeated full-PR passes suppresses legitimate intermittent bugs instead of reducing cognitive load per pass.",
      C: "Correct: Separating per-file local reviews from a dedicated cross-file data-flow pass directly eliminates uneven coverage and missed cross-module breaks.",
      D: "Incorrect (DA-2): Forcing engineers to slice PRs into 4-file fragments pushes workflow friction onto humans instead of structuring the automated reviewer.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-DECOMP-01",
      B: "MIS-REVIEW-02",
      D: "MIS-DECOMP-01",
    },
    primaryConceptId: "d1.decomposition.multipass_code_review_split",
    secondaryConceptIds: ["d4.review.per_file_and_cross_file_passes"],
    taskStatementId: "1.6",
    examDomain: "D1",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s5-h1-02",
    correctOption: "A",
    winningRationale:
      "ShieldDeploy already proved bold prompt warnings still allowed 5 prod Terraform write attempts and 3 `git push` calls in 200 runs. Intercepting tool calls in `PreToolUse` (backed by settings deny rules) blocks prohibited actions deterministically before execution.",
    distractorRationales: {
      A: "Correct: `PreToolUse` hooks fire before execution and combine with deny rules to block `terraform/prod/**` writes and `git push` with 100% enforcement.",
      B: "Incorrect (DA-5): `PostToolUse` runs only after the write or push already executed, so it cannot stop irreversible side effects.",
      C: "Incorrect (DA-1): Few-shot refusals stay probabilistic and still fail on adversarial or unusual CI failure traces.",
      D: "Incorrect (DA-1): Stronger warning text repeats the exact probabilistic control that already leaked 8 violations across 200 jobs.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      B: "MIS-HOOK-03",
      C: "MIS-HOOK-01",
      D: "MIS-HOOK-01",
    },
    primaryConceptId: "d1.hooks.pre_tool_policy_interception",
    secondaryConceptIds: ["d1.hooks.deterministic_vs_probabilistic_enforcement"],
    taskStatementId: "1.5",
    examDomain: "D1",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://code.claude.com/docs/en/agent-sdk/hooks",
      "https://code.claude.com/docs/en/hooks",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s5-h1-03",
    correctOption: "D",
    winningRationale:
      "BuildPulse's `changelogVerifier` receives zero prior findings because every subagent starts with a clean, isolated context window rather than inheriting coordinator messages. The coordinator must embed Stage 1's breaking-change JSON explicitly inside Stage 2's prompt.",
    distractorRationales: {
      A: "Incorrect (DA-5): Raising turn caps does not magically expose coordinator memory to an isolated subagent that was handed no payload.",
      B: "Incorrect (DA-7): Merging distinct read/verify stages into one agent gives up separation of concerns and exposes release notes to unreviewed edits.",
      C: "Incorrect (DA-5): `CLAUDE.md` stores persistent repo standards, not ephemeral per-PR Stage 1 API diff results.",
      D: "Correct: Passing Stage 1's structured breaking-change list directly into Stage 2's prompt satisfies subagent isolation cleanly.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-ORCH-01",
      B: "MIS-ORCH-01",
      C: "MIS-CC-02",
    },
    primaryConceptId: "d1.orchestration.isolated_subagent_context",
    secondaryConceptIds: ["d1.subagents.explicit_context_passing"],
    taskStatementId: "1.2",
    examDomain: "D1",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://www.anthropic.com/engineering/multi-agent-research-system",
      "https://code.claude.com/docs/en/agent-sdk/subagents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s5-h1-04",
    correctOption: "B",
    winningRationale:
      "MergeGuard hit a classic CCAR-F trap: `allowedTools` only auto-approves the four read-only tools and leaves all 13 inherited ops tools callable. Restricting the reviewer to 4–5 read-only tools via `disallowedTools` / `AgentDefinition.tools` / deny rules removes misuse paths.",
    distractorRationales: {
      A: "Incorrect (DA-1): Listing forbidden ops tools in prose leaves them present in the tool schema where selection errors still fire.",
      B: "Correct: Removing extraneous ops tools with `disallowedTools` or `AgentDefinition.tools` enforces least privilege and boosts selection precision.",
      C: "Incorrect (DA-2): Routing all 17 tools through an LLM-judged wrapper meta-tool over-engineers around over-provisioned tool definitions.",
      D: "Incorrect (DA-4): Putting team CI ops tools into `~/.claude.json` still fails to restrict the security reviewer's exposed toolset.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-HOOK-02",
      C: "MIS-TOOL-05",
      D: "MIS-MCP-01",
    },
    primaryConceptId: "d2.distribution.role_scoped_toolsets",
    secondaryConceptIds: ["d2.distribution.constrained_tool_alternatives"],
    taskStatementId: "2.3",
    examDomain: "D2",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://code.claude.com/docs/en/agent-sdk/permissions",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s5-h1-05",
    correctOption: "C",
    winningRationale:
      "AuditTrailCI inverted MCP `isError` semantics: zero matching security waivers on a healthy query is a valid empty outcome (`isError: false`), whereas an HTTP 503 database timeout is a real access failure (`isError: true`) needing structured retryability details.",
    distractorRationales: {
      A: "Incorrect (DA-6): Returning `isError: true` on clean PRs with no waivers causes bogus retry loops and breaks normal triage flow.",
      B: "Incorrect (DA-6): Returning `isError: false` on HTTP 503 outages masks governance database failures as clean PRs with zero waivers.",
      C: "Correct: Separating valid empty queries (`isError: false`) from execution/access failures (`isError: true` with `errorCategory` and `isRetryable`) enables accurate recovery.",
      D: "Incorrect (DA-6): Unbounded retry loops without `isError` stall CI runners indefinitely whenever the governance DB degrades.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-TOOL-04",
      B: "MIS-TOOL-04",
      D: "MIS-TOOL-03",
    },
    primaryConceptId: "d2.errors.empty_result_vs_access_failure",
    secondaryConceptIds: ["d2.errors.structured_error_taxonomy"],
    taskStatementId: "2.2",
    examDomain: "D2",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://modelcontextprotocol.io/specification/2026-07-28/server/tools",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s5-h1-06",
    correctOption: "D",
    winningRationale:
      "PipeStream invented `CLAUDE_HEADLESS` and `--batch`, which do not exist in Claude Code CLI. Headless CI runs require `-p`/`--print` paired with `--output-format json` and `--json-schema`, plus checking `.is_error == false` before trusting output.",
    distractorRationales: {
      A: "Incorrect (DA-4): `CLAUDE_HEADLESS` is nonexistent, and piping `yes` blindly accepts interactive prompts without emitting structured JSON.",
      B: "Incorrect (DA-1): Redirecting stdin from `/dev/null` is an indirect workaround, and prose JSON instructions still break `jq` intermittently.",
      C: "Incorrect (DA-6): Dropping structured parsing for regex scraping over terminal text breaks whenever phrasing shifts slightly.",
      D: "Correct: `-p` plus `--output-format json --json-schema` is the documented non-interactive CI contract; checking `.is_error` catches API errors cleanly.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-CI-01",
      B: "MIS-CI-01",
      C: "MIS-CI-01",
    },
    primaryConceptId: "d3.ci.headless_print_and_json_schema",
    secondaryConceptIds: ["d3.ci.turn_and_budget_caps"],
    taskStatementId: "3.6",
    examDomain: "D3",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://code.claude.com/docs/en/headless",
      "https://code.claude.com/docs/en/cli-reference",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s5-h1-07",
    correctOption: "A",
    winningRationale:
      "ApexCI ran an unbounded `claude -p` audit that burned 52 minutes repeating read/grep calls. CCAR-F v1.2 Task 3.6 specifies `--max-turns` to cap agentic loops and `--max-budget-usd` to cap estimated print-mode spend cleanly.",
    distractorRationales: {
      A: "Correct: Pairing `--max-turns` with `--max-budget-usd` (with modest headroom for client-side estimation) stops runaway headless jobs early.",
      B: "Incorrect (DA-4): `--timeout-loops`, `--cost-ceiling-cents`, and `.claude/config.json` are fabricated flags and configuration paths.",
      C: "Incorrect (DA-1): `--interactive=false` is nonexistent and prose requests to stop early carry no deterministic spend or turn bound.",
      D: "Incorrect (DA-6): Waiting for a 6-hour CI runner timeout allows runaway token burn instead of bounding turns and budget directly.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      B: "MIS-CI-02",
      C: "MIS-LOOP-01",
      D: "MIS-CI-02",
    },
    primaryConceptId: "d3.ci.turn_and_budget_caps",
    secondaryConceptIds: ["d3.ci.headless_print_and_json_schema"],
    taskStatementId: "3.6",
    examDomain: "D3",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://code.claude.com/docs/en/headless",
      "https://code.claude.com/docs/en/cli-reference",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s5-h1-08",
    correctOption: "B",
    winningRationale:
      "VeloCI's weekly digest fits the Message Batches API (50% savings, 32-hour lead window comfortably exceeding 24h max, zero tool turns). The <3-minute PR gate and interactive edit-test-retest loop both require the synchronous Messages API.",
    distractorRationales: {
      A: "Incorrect (DA-2): Polling Batch status every 15 seconds cannot give a 3-minute SLA guarantee or enable mid-request tool execution.",
      B: "Correct: Async latency-tolerant digests capture the 50% batch discount safely while blocking PR gates and multi-turn tool loops remain synchronous.",
      C: "Incorrect (DA-4): Batch results arrive out of order intentionally and are correlated deterministically via per-request `custom_id` keys.",
      D: "Incorrect (DA-2): Running batch plus a 2-minute sync fallback duplicates cost and adds fragile orchestration for blocking PR checks.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      A: "MIS-BATCH-01",
      C: "MIS-BATCH-02",
      D: "MIS-BATCH-01",
    },
    primaryConceptId: "d4.batch.sync_vs_batch_latency_fit",
    secondaryConceptIds: ["d4.batch.custom_id_correlation_selective_retry"],
    taskStatementId: "4.5",
    examDomain: "D4",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://platform.claude.com/docs/en/build-with-claude/batch-processing",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s5-h1-09",
    correctOption: "D",
    winningRationale:
      "NimbusCode sees 62% rollback bugs survive self-review because the same session retains the generator's reasoning context, anchoring judgment toward its own patch. A fresh, independent Claude instance reviews the diff objectively without prior bias.",
    distractorRationales: {
      A: "Incorrect (DA-1): Harsher skepticism wording and 1–10 ratings inside the anchored session leave confirmation bias intact.",
      B: "Incorrect (DA-1): Wrapping SQL inside XML tags still executes in the same context containing the generator's rationale.",
      C: "Incorrect (DA-7): Consensus voting over anchored copies repeats the same blind spot while tripling token cost.",
      D: "Correct: Evaluating the migration in an isolated fresh review instance strips anchoring bias and catches subtle rollback flaws.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-REVIEW-01",
      B: "MIS-REVIEW-01",
      C: "MIS-REVIEW-01",
    },
    primaryConceptId: "d4.review.independent_fresh_reviewer",
    secondaryConceptIds: ["d4.review.verification_pass_calibrated_routing"],
    taskStatementId: "4.6",
    examDomain: "D4",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s5-h1-10",
    correctOption: "A",
    winningRationale:
      "GateKeep had three healthy checks and one timed-out license MCP server. Publishing well-supported results alongside an explicit coverage-gap annotation delivers maximum visibility without faking compliance or wasting healthy checks.",
    distractorRationales: {
      A: "Correct: Graceful degradation preserves static-type, advisory, and coverage insights while clearly calling out the unavailable license-compliance section.",
      B: "Incorrect (DA-6): Masking a 30-second timeout as `'0 license violations'` misleads teams into shipping unaudited dependencies.",
      C: "Incorrect (DA-6): Aborting the entire nightly report discards three healthy signals over one isolated server timeout.",
      D: "Incorrect (DA-6): A vague `'check unavailable'` footer hides both the root timeout cause and which checks succeeded.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      B: "MIS-ERR-01",
      C: "MIS-ERR-01",
      D: "MIS-ERR-01",
    },
    primaryConceptId: "d5.errors.synthesis_coverage_annotations",
    secondaryConceptIds: ["d5.errors.graceful_degradation_vs_suppression"],
    taskStatementId: "5.3",
    examDomain: "D5",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://www.anthropic.com/engineering/multi-agent-research-system",
    ],
    verifiedAt: "2026-12-22",
  },

  // =========================================================================
  // typeA-half2 (10 items: 2 D1, 2 D2, 2 D3, 2 D4, 2 D5)
  // =========================================================================
  {
    itemId: "item-mock-s5-h2-01",
    correctOption: "B",
    winningRationale:
      "LintBridge confused pre- and post-execution hook phases. `PostToolUse` fires after a command already finished—making it ideal for normalizing Jest/pytest/Go outputs—whereas blocking token exfiltration requires `PreToolUse` interception before `curl` runs.",
    distractorRationales: {
      A: "Incorrect (DA-5): Returning exit code 2 from `PostToolUse` cannot undo an outbound HTTP upload that already completed.",
      B: "Correct: Normalizing runner schemas in `PostToolUse` while intercepting token-leaking commands in `PreToolUse` matches each lifecycle hook to its exact guarantee.",
      C: "Incorrect (DA-1): `PreToolUse` sees inputs rather than runner output text, and `CLAUDE.md` guidance cannot deterministically stop exfiltration.",
      D: "Incorrect (DA-1): Relying on prompt instructions loses deterministic blocking and uniform output normalization.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-HOOK-03",
      C: "MIS-HOOK-03",
      D: "MIS-HOOK-01",
    },
    primaryConceptId: "d1.hooks.post_tool_output_normalization",
    secondaryConceptIds: ["d1.hooks.pre_tool_policy_interception"],
    taskStatementId: "1.5",
    examDomain: "D1",
    sourceRefs: [OFFICIAL_EXAM_GUIDE_V1_2_URL, "https://code.claude.com/docs/en/agent-sdk/hooks"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s5-h2-02",
    correctOption: "D",
    winningRationale:
      "SpecRunner exited on turn 1 whenever Claude paired a brief status sentence with a `read_build_log` call. Governing loop continuation strictly via `res.stop_reason` (`'tool_use'` vs `'end_turn'` vs `'max_tokens'`) fixes premature termination cleanly.",
    distractorRationales: {
      A: "Incorrect (DA-1): Asking Claude never to write status text still relies on probabilistic compliance for core loop control.",
      B: "Incorrect (DA-1): Parsing a magic string like `FINAL_VERDICT` breaks whenever prose quotes or omits that token.",
      C: "Incorrect (DA-7): Running a fixed 6 iterations wastes turns on simple logs and cuts off longer build investigations.",
      D: "Correct: `stop_reason` provides the authoritative contract distinguishing pending tool execution from genuine completion.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-LOOP-01",
      B: "MIS-LOOP-01",
      C: "MIS-LOOP-01",
    },
    primaryConceptId: "d1.loop.stop_reason_control",
    secondaryConceptIds: ["d1.loop.termination_antipatterns"],
    taskStatementId: "1.1",
    examDomain: "D1",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s5-h2-03",
    correctOption: "C",
    winningRationale:
      "RepoWatch's 41% misrouting stems from two near-identical one-line tool descriptions competing with the keyword `'check'` in the system prompt. Clarifying/splitting tool contracts and cleaning conflicting prompt keywords resolves routing directly.",
    distractorRationales: {
      A: "Incorrect (DA-2): Adding a custom keyword router treats symptoms with extra infrastructure instead of fixing ambiguous descriptions.",
      B: "Incorrect (DA-7): Merging unrelated operations into a 14-parameter mega-tool worsens schema ambiguity and parameter errors.",
      C: "Correct: Crisp tool boundaries, explicit examples, and de-conflicted system-prompt keywords fix the root LLM routing signal.",
      D: "Incorrect (DA-6): Leaving ambiguous descriptions untouched and repeating calls multiplies latency and inconsistent tool choice.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      A: "MIS-TOOL-01",
      B: "MIS-TOOL-02",
      D: "MIS-TOOL-02",
    },
    primaryConceptId: "d2.tools.system_prompt_keyword_conflicts",
    secondaryConceptIds: [
      "d2.tools.overlap_elimination_splitting",
      "d2.tools.rich_tool_descriptions",
    ],
    taskStatementId: "2.1",
    examDomain: "D2",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://www.anthropic.com/engineering/writing-tools-for-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s5-h2-04",
    correctOption: "A",
    winningRationale:
      "PatchBot hit non-unique match collisions because the identical 4-line timeout snippet repeats three times in `config.ts`. Expanding the `Edit` anchor to make it unique—and falling back to `Read` + `Write` when collisions remain—preserves turn budget.",
    distractorRationales: {
      A: "Correct: Unique anchors let `Edit` target the exact block cleanly, while `Read` + `Write` provides a deterministic fallback when repetition prevents uniqueness.",
      B: "Incorrect (DA-4): Adding a trailing space fails exact anchor matching and wastes yet another CI turn.",
      C: "Incorrect (DA-7): `Grep` searches contents rather than `*.ts` filenames and does not disambiguate duplicate text blocks inside one file.",
      D: "Incorrect (DA-6): Unanchored global `sed -i` risks corrupting unrelated timeout constants across the entire repository.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-BUILTIN-01",
      C: "MIS-BUILTIN-01",
      D: "MIS-BUILTIN-01",
    },
    primaryConceptId: "d2.builtins.edit_anchor_and_write_fallback",
    secondaryConceptIds: ["d2.builtins.grep_vs_glob_discovery"],
    taskStatementId: "2.5",
    examDomain: "D2",
    sourceRefs: [OFFICIAL_EXAM_GUIDE_V1_2_URL, "https://code.claude.com/docs/en/large-codebases"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s5-h2-05",
    correctOption: "B",
    winningRationale:
      "FoundryGit hit two CCAR-F v1.2 Task 3.6 traps: `--system-prompt` replaces built-in defaults (losing safety/editing guidance), whereas `--append-system-prompt` preserves them; and repository review-only rules belong in `REVIEW.md` instead of `CLAUDE.md`.",
    distractorRationales: {
      A: "Incorrect (DA-7): Keeping `--system-prompt` discards default instructions, and copying the rubric into subdirectories bloats ordinary coding sessions.",
      B: "Correct: `--append-system-prompt` layers focus onto defaults safely, and `REVIEW.md` scopes repository review criteria strictly to code reviews.",
      C: "Incorrect (DA-4): `--review-override` and `~/.claude/review-notes.txt` are fabricated flags and non-shared personal paths.",
      D: "Incorrect (DA-7): Deleting `CLAUDE.md` and overriding system prompts on laptops destroys shared team guidance and consistency.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-CI-02",
      C: "MIS-CI-02",
      D: "MIS-CC-01",
    },
    primaryConceptId: "d3.ci.system_prompt_flags_and_review_md",
    secondaryConceptIds: ["d3.ci.headless_print_and_json_schema"],
    taskStatementId: "3.6",
    examDomain: "D3",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://code.claude.com/docs/en/cli-reference",
      "https://code.claude.com/docs/en/headless",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s5-h2-06",
    correctOption: "C",
    winningRationale:
      "DraftFlow annoyed engineers because Push 2 and Push 3 re-ran stateless reviews with no awareness of prior dismissed findings or existing tests. Providing prior PR findings and existing test files to an independent session deduplicates incremental output cleanly.",
    distractorRationales: {
      A: "Incorrect (DA-7): Reusing the generator's warm session anchors review bias toward its own edits instead of deduplicating cleanly.",
      B: "Incorrect (DA-6): Disabling reviews after Push 1 leaves new commits completely unchecked for bugs or regressions.",
      C: "Correct: Independent sessions seeded with prior findings and existing tests suppress repeats while catching net-new issues on later pushes.",
      D: "Incorrect (DA-6): Starving turn budgets truncates genuine analysis randomly instead of deduplicating prior feedback.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-REVIEW-01",
      B: "MIS-CI-03",
      D: "MIS-CI-03",
    },
    primaryConceptId: "d3.ci.independent_review_and_deduplication",
    secondaryConceptIds: ["d4.review.independent_fresh_reviewer"],
    taskStatementId: "3.6",
    examDomain: "D3",
    sourceRefs: [OFFICIAL_EXAM_GUIDE_V1_2_URL, "https://code.claude.com/docs/en/github-actions"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s5-h2-07",
    correctOption: "D",
    winningRationale:
      "CodeSentry's style/comment categories run 88%–94% noise while SQL/auth findings run 89% precision. Explicit categorical report-vs-skip rules plus temporarily disabling noisy categories protects trust in real security bugs immediately.",
    distractorRationales: {
      A: "Incorrect (DA-1): Vague conservatism phrases like `'99%-confidence'` fail to separate actionable bugs from subjective style nits.",
      B: "Incorrect (DA-3): Filtering on raw self-reported 1–10 certainty leaves noisy categories enabled and mis-calibrated.",
      C: "Incorrect (DA-2): Building a custom classifier model before defining clear prompt criteria and muting broken categories over-engineers the fix.",
      D: "Correct: Explicit report/skip criteria, acceptable-code examples, and pausing high-FP categories restore developer trust rapidly.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-PROMPT-01",
      B: "MIS-PROMPT-01",
      C: "MIS-TOOL-01",
    },
    primaryConceptId: "d4.prompting.explicit_report_skip_criteria",
    secondaryConceptIds: [
      "d4.prompting.noisy_category_triage",
      "d4.fewshot.consistent_structured_formatting",
    ],
    taskStatementId: "4.1",
    examDomain: "D4",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://platform.claude.com/docs/en/test-and-evaluate/develop-tests",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s5-h2-08",
    correctOption: "A",
    winningRationale:
      "ReviewLens tracks only a boolean `dismissed: true`, blinding prompt tuning to root causes. Adding a `detected_pattern` field on every structured finding lets engineers group dismissals by specific code construct and eliminate high-noise rules systematically.",
    distractorRationales: {
      A: "Correct: Tagging structured findings with `detected_pattern` creates an actionable feedback loop highlighting which constructs generate false positives.",
      B: "Incorrect (DA-3): Averaging self-reported 1–10 confidence scores is an uncalibrated proxy that cannot identify noisy AST/code patterns.",
      C: "Incorrect (DA-6): Purging dismissed comments hides noise metrics instead of fixing underlying false-positive precision.",
      D: "Incorrect (DA-3): Author sentiment from PR replies is noisy and fails to pinpoint which specific review pattern triggered dismissal.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      B: "MIS-ESC-01",
      C: "MIS-ERR-01",
      D: "MIS-ESC-01",
    },
    primaryConceptId: "d4.validation.dismissal_pattern_analytics",
    secondaryConceptIds: ["d4.prompting.noisy_category_triage"],
    taskStatementId: "4.4",
    examDomain: "D4",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s5-h2-09",
    correctOption: "C",
    winningRationale:
      "StackCI illustrates CCAR-F v1.2 Task 5.1 directly: 24 unused MCP schemas consume ~30% of context and raw 800-line logs bury root causes mid-input. Pruning tools, trimming outputs, sliding windows, and front-loaded summaries with clear headers solve both issues.",
    distractorRationales: {
      A: "Incorrect (DA-7): Leaving 28 tools loaded keeps overhead high, while summarizing exact exit codes loses critical diagnostic precision.",
      B: "Incorrect (DA-7): Retaining 4,000-line verbatim logs amplifies token bloat and lost-in-the-middle omission.",
      C: "Correct: Bounding tool-definition overhead, trimming logs, applying sliding windows, and placing structured summaries first keeps key errors salient.",
      D: "Incorrect (DA-7): Placing key summaries in the middle worsens position-dependent omission rather than fixing it.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CTX-01",
      B: "MIS-CTX-02",
      D: "MIS-CTX-02",
    },
    primaryConceptId: "d5.context.sliding_windows_and_tool_overhead",
    secondaryConceptIds: [
      "d5.context.tool_output_trimming_and_summaries",
      "d5.context.lost_in_the_middle_ordering",
    ],
    taskStatementId: "5.1",
    examDomain: "D5",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s5-h2-10",
    correctOption: "B",
    winningRationale:
      "ShipCheck's generic `'analysis unavailable'` string hides the shallow-clone root cause from the coordinator. Returning `failure_type`, `attempted_query`, `partial_results`, and alternatives lets the coordinator choose intelligently between unshallowing or annotating a gap.",
    distractorRationales: {
      A: 'Incorrect (DA-6): Returning `status: "ok"` with empty uncovered lines silently hides a failed diff check as clean coverage.',
      B: "Correct: Structured error propagation surfaces exact failure context, partial progress, and recovery options so the coordinator can act intelligently.",
      C: "Incorrect (DA-6): Aborting the entire pipeline throws away unrelated security and lint checks over one recoverable shallow-clone error.",
      D: "Incorrect (DA-6): Dumping a raw 300-line stack trace without structured fields bloats coordinator context and obscures recovery choices.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-ERR-01",
      C: "MIS-ERR-01",
      D: "MIS-TOOL-03",
    },
    primaryConceptId: "d5.errors.structured_subagent_propagation",
    secondaryConceptIds: ["d5.errors.graceful_degradation_vs_suppression"],
    taskStatementId: "5.3",
    examDomain: "D5",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://www.anthropic.com/engineering/multi-agent-research-system",
    ],
    verifiedAt: "2026-12-22",
  },
];
