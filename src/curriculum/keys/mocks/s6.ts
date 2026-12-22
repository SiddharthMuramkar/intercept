import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

const OFFICIAL_EXAM_GUIDE_V1_2_URL =
  "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf" as const;

export const itemKeys: readonly AssessmentItemKey[] = [
  // =========================================================================
  // typeA-half1 (10 items: 3 D1, 2 D2, 2 D3, 2 D4, 1 D5)
  // =========================================================================
  {
    itemId: "item-mock-s6-h1-01",
    correctOption: "D",
    winningRationale:
      "ClaimIntake suffered $84,000 in improper payouts because prompt warnings left an 11% skip rate on `verify_policy_coverage`. A programmatic prerequisite gate (enforced via workflow state and `PreToolUse`) guarantees deterministic blocking.",
    distractorRationales: {
      A: "Incorrect (DA-1): Repeating bold warnings at the top and bottom of prompts still leaves a non-zero non-compliance rate on financial payouts.",
      B: "Incorrect (DA-1): Few-shot examples nudge ordering probabilistically without enforcing mandatory tool prerequisites.",
      C: "Incorrect (DA-3): Sentiment spot audits detect tone after improper payouts already fired instead of blocking unverified calls.",
      D: "Correct: Programmatic prerequisite gates prevent `submit_reimbursement` from executing until `verify_policy_coverage` records success for that claim ID.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-HOOK-01",
      B: "MIS-HOOK-01",
      C: "MIS-ESC-01",
    },
    primaryConceptId: "d1.workflows.programmatic_prerequisite_gates",
    secondaryConceptIds: ["d1.hooks.deterministic_vs_probabilistic_enforcement"],
    taskStatementId: "1.4",
    examDomain: "D1",
    sourceRefs: [OFFICIAL_EXAM_GUIDE_V1_2_URL, "https://code.claude.com/docs/en/agent-sdk/hooks"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s6-h1-02",
    correctOption: "B",
    winningRationale:
      "LexExtract routes 78% of incoming contracts (simple 1-page NDAs) through four specialists when only one is relevant, quadrupling median turnaround. Dynamic coordinator dispatch matches subagent depth to actual document complexity.",
    distractorRationales: {
      A: "Incorrect (DA-7): Running three irrelevant specialists unconditionally wastes tokens, startup latency, and noisy empty outputs on 78% of traffic.",
      B: "Correct: Inspecting document structure first lets simple NDAs hit the fast single-agent path while 90-page MSAs fan out to all four specialists.",
      C: "Incorrect (DA-6): Removing currency normalization and cross-reference auditing breaks accuracy on complex 90-page MSAs.",
      D: "Incorrect (DA-5): Cramming all four specialist tasks into one prompt degrades focus on long multi-currency contracts.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-ORCH-04",
      C: "MIS-ORCH-04",
      D: "MIS-ORCH-04",
    },
    primaryConceptId: "d1.orchestration.dynamic_complexity_dispatch",
    secondaryConceptIds: ["d1.orchestration.hub_and_spoke_routing"],
    taskStatementId: "1.2",
    examDomain: "D1",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s6-h1-03",
    correctOption: "C",
    winningRationale:
      "LedgerParse triggered HTTP 400 validation errors by splitting parallel `tool_result` blocks across three separate user turns and inserting text before them. Messages API requires all matching `tool_result` blocks first inside one user turn.",
    distractorRationales: {
      A: "Incorrect (DA-4): Plain-text bullet lists drop `tool_result` blocks altogether, leaving dangling `tool_use_id` references.",
      B: "Incorrect (DA-4): Removing only the leading text still leaves three consecutive user turns, breaking immediate-next-turn pairing.",
      C: "Correct: Appending the assistant message intact plus one user message containing all three `tool_result` blocks first keeps parallel lookups valid.",
      D: "Incorrect (DA-7): Disabling parallel tool use throws away 3× enrichment speedup instead of fixing message-history assembly.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-LOOP-02",
      B: "MIS-LOOP-02",
      D: "MIS-ORCH-02",
    },
    primaryConceptId: "d1.loop.tool_result_appending",
    secondaryConceptIds: ["d1.loop.stop_reason_control"],
    taskStatementId: "1.1",
    examDomain: "D1",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s6-h1-04",
    correctOption: "A",
    winningRationale:
      'BillScan\'s `auto` mode emitted 19% plain-text replies instead of structured tool calls. Under CCAR-F v1.2 canon, `tool_choice: "any"` forces selection among multiple extraction schemas when type is unknown, and a named forced tool locks step 1.',
    distractorRationales: {
      A: "Correct: `any` guarantees one of the extraction schemas runs on unknown doc types, while forcing `extract_header_metadata` locks mandatory step ordering.",
      B: "Incorrect (DA-1): Leaving `auto` active with emphatic prompt text keeps plain-text responses possible whenever inputs look ambiguous.",
      C: "Incorrect (DA-7): Forcing `extract_purchase_order` unconditionally mislabels credit memos and packing slips into the wrong schema.",
      D: "Incorrect (DA-6): Replacing typed extraction tools with regex parsing over free text re-introduces fragile syntax errors.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      B: "MIS-TOOL-06",
      C: "MIS-TOOL-06",
      D: "MIS-SCHEMA-01",
    },
    primaryConceptId: "d2.distribution.tool_choice_modes",
    secondaryConceptIds: ["d4.schema.tool_choice_extraction_forcing"],
    taskStatementId: "2.3",
    examDomain: "D2",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s6-h1-05",
    correctOption: "D",
    winningRationale:
      "CustomsFlow collapsed timeouts, invalid HS codes, and revoked permissions into `'Operation failed'`, driving wasteful retries on permanent errors. Structured MCP errors (`isError: true`, `errorCategory`, `isRetryable`, actionable guidance) route recovery cleanly.",
    distractorRationales: {
      A: "Incorrect (DA-6): Returning `isError: false` with `{}` masks failed tariff validations and permission outages as clean empty results.",
      B: "Incorrect (DA-6): Retrying opaque strings 6 times triples turn waste on permanent permission or validation errors.",
      C: "Incorrect (DA-6): Crashing the MCP server on ordinary validation errors disconnects healthy concurrent requests.",
      D: "Correct: Structured error taxonomy tells the agent immediately which failures merit retry (`transient`) versus correction (`validation`) or escalation (`permission`).",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-TOOL-04",
      B: "MIS-TOOL-03",
      C: "MIS-ERR-01",
    },
    primaryConceptId: "d2.errors.structured_error_taxonomy",
    secondaryConceptIds: [
      "d2.errors.mcp_is_error_signaling",
      "d2.errors.bounded_local_retry_propagation",
    ],
    taskStatementId: "2.2",
    examDomain: "D2",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://modelcontextprotocol.io/specification/2026-07-28/server/tools",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s6-h1-06",
    correctOption: "C",
    winningRationale:
      "SchemaStudio's schema files live scattered across 24 `pipelines/*/schemas/*.ts` paths. Putting conventions in `.claude/rules/extraction-schemas.md` with YAML `paths:` glob targeting loads rules conditionally across all 24 pipelines without polluting UI work.",
    distractorRationales: {
      A: "Incorrect (DA-7): Dumping specialized schema conventions into root `CLAUDE.md` inflates context for unrelated frontend sessions.",
      B: "Incorrect (DA-7): Maintaining 24 copied subdirectory `CLAUDE.md` files invites silent rule drift across pipelines.",
      C: "Correct: YAML `paths:` globs inside `.claude/rules/` centralize conventions in one VCS file while loading them only on matching edits.",
      D: "Incorrect (DA-5): Storing team rules in `~/.claude/` excludes teammates and CI from VCS-managed standards.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-CC-05",
      B: "MIS-CC-05",
      D: "MIS-CC-01",
    },
    primaryConceptId: "d3.rules.path_glob_frontmatter",
    secondaryConceptIds: [
      "d3.rules.scattered_file_targeting",
      "d3.rules.conditional_context_efficiency",
    ],
    taskStatementId: "3.3",
    examDomain: "D3",
    sourceRefs: [OFFICIAL_EXAM_GUIDE_V1_2_URL, "https://code.claude.com/docs/en/memory"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s6-h1-07",
    correctOption: "B",
    winningRationale:
      "TaxNorm kept whac-a-mole breaking US/EU/Swiss number formatting when guided by vague prose. An upfront test suite of concrete edge-case I/O fixtures drives iterative refinement against deterministic pass/fail feedback.",
    distractorRationales: {
      A: "Incorrect (DA-1): Vague adjectives like `'ultra-carefully'` give Claude zero concrete acceptance boundaries across conflicting decimal conventions.",
      B: "Correct: Upfront multi-locale unit tests catch regressions immediately and anchor every refinement turn on exact failing assertions.",
      C: "Incorrect (DA-3): Asking Claude for self-reported confidence without running tests misses real locale parsing failures.",
      D: "Incorrect (DA-6): Checking one US example visually ignores EU comma-decimal and Swiss apostrophe edge cases.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-CC-08",
      C: "MIS-ESC-01",
      D: "MIS-CC-08",
    },
    primaryConceptId: "d3.iteration.test_driven_refinement",
    secondaryConceptIds: ["d3.iteration.concrete_io_examples"],
    taskStatementId: "3.5",
    examDomain: "D3",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s6-h1-08",
    correctOption: "A",
    winningRationale:
      "FreightBill proved `tool_use` + JSON Schema eliminates syntax errors yet misses arithmetic mismatches (`$4,180` vs `$4,810`) and misplaced surcharges (`tax_amount: 580`). Adding `calculated_total`, `stated_total`, `conflict_detected`, and code checks catches semantic flaws.",
    distractorRationales: {
      A: "Correct: Separating syntactic schema guarantees from semantic verification catches transposed totals and double-counted surcharges reliably.",
      B: "Incorrect (DA-4): Converting numeric fields to strings weakens validation without checking whether line items sum correctly.",
      C: "Incorrect (DA-1): Telling the model in prose to obey JSON Schema arithmetic fails to verify sums deterministically.",
      D: "Incorrect (DA-7): Replacing typed JSON with plain CSV throws away schema structure and still fails field-placement semantics.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      B: "MIS-SCHEMA-01",
      C: "MIS-SCHEMA-01",
      D: "MIS-SCHEMA-01",
    },
    primaryConceptId: "d4.schema.syntax_vs_semantic_guarantee",
    secondaryConceptIds: ["d4.validation.self_correction_conflict_fields"],
    taskStatementId: "4.3",
    examDomain: "D4",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://platform.claude.com/docs/en/build-with-claude/structured-outputs",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s6-h1-09",
    correctOption: "C",
    winningRationale:
      "LeaseExtract's retry loop pressured Claude into inventing `30` days on attempt 2 even though `commercial-lease-884.txt` never stated a refund window. Retries fix recoverable format/mismatch errors—not facts genuinely absent from the source text.",
    distractorRationales: {
      A: "Incorrect (DA-6): Raising retries from 3 to 6 worsens hallucination pressure on missing clauses and burns extra tokens.",
      B: "Incorrect (DA-6): Silently filling `30` contaminates lease records with unverified default legal obligations.",
      C: "Correct: Halting retries when source data is absent and accepting `null` prevents coerced fabrication while keeping retries for real format defects.",
      D: "Incorrect (DA-6): Dropping the entire lease record destroys all valid extracted clauses over one absent optional term.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-VALID-01",
      B: "MIS-SCHEMA-02",
      D: "MIS-ERR-01",
    },
    primaryConceptId: "d4.validation.retry_limits_absent_data",
    secondaryConceptIds: ["d4.schema.nullable_anti_fabrication"],
    taskStatementId: "4.4",
    examDomain: "D4",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s6-h1-10",
    correctOption: "B",
    winningRationale:
      "HealthClaims' 96.4% headline masks a severe 61.0% accuracy hole on `dental_orthodontics` / `discount_adjustment_code` (only 4% of volume). Segmenting metrics by form type and field prevents automating unsafe low-accuracy segments.",
    distractorRationales: {
      A: "Incorrect (DA-3): Trusting aggregate 96.4% accuracy automates a 61%-accurate specialty segment and injects errors into claims payouts.",
      B: "Correct: Per-document-type and per-field segmentation routes reliable office visits automatically while keeping risky specialty fields under human review.",
      C: "Incorrect (DA-3): Raw self-reported 1–10 confidence scores are poorly calibrated proxies compared with measured segment accuracy.",
      D: "Incorrect (DA-7): Keeping 100% manual review on 99.1%-accurate standard visits wastes reviewer capacity needed on hard segments.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      A: "MIS-CAL-01",
      C: "MIS-ESC-01",
      D: "MIS-CAL-01",
    },
    primaryConceptId: "d5.calibration.segmented_accuracy_validation",
    secondaryConceptIds: ["d5.calibration.labeled_threshold_routing"],
    taskStatementId: "5.5",
    examDomain: "D5",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents",
    ],
    verifiedAt: "2026-12-22",
  },

  // =========================================================================
  // typeA-half2 (10 items: 2 D1, 2 D2, 2 D3, 2 D4, 2 D5)
  // =========================================================================
  {
    itemId: "item-mock-s6-h2-01",
    correctOption: "D",
    winningRationale:
      "GrantLedger bundled three independent documents into one giant prompt, diluting focus and dropping revoked attestation checkboxes. Decomposing the packet into parallel focused specialist calls plus unified synthesis raises recall and cuts latency.",
    distractorRationales: {
      A: "Incorrect (DA-1): Leaving all three artifacts concatenated with `'read every section carefully'` preserves the exact attention dilution.",
      B: "Incorrect (DA-7): Sequential accumulation lets budget table tokens crowd out compliance attestation details later in the context.",
      C: "Incorrect (DA-6): Dropping compliance attestation extraction leaves regulatory grant violations completely unchecked.",
      D: "Correct: Dedicated parallel extractors handle budget, compliance, and milestones cleanly before merging into one validated packet record.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-DECOMP-01",
      B: "MIS-ORCH-02",
      C: "MIS-ERR-01",
    },
    primaryConceptId: "d1.workflows.multi_concern_decomposition",
    secondaryConceptIds: ["d1.subagents.parallel_turn_fanout"],
    taskStatementId: "1.4",
    examDomain: "D1",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s6-h2-02",
    correctOption: "A",
    winningRationale:
      "EscrowOps reviewers lack access to the agent's transcript, so `'please review'` forces them to re-read whole closing packets. A structured handoff payload with page IDs, conflicting numbers, excerpts, and checks attempted makes resolution immediate.",
    distractorRationales: {
      A: "Correct: Structured escalation handoffs carry all transactional facts and validation evidence required when humans lack chat transcripts.",
      B: "Incorrect (DA-7): Dumping a 60-turn transcript into a ticket subject buries conflicting routing numbers under raw noise.",
      C: "Incorrect (DA-3): Sentiment summaries omit the exact account numbers, excerpts, and page citations officers need.",
      D: "Incorrect (DA-6): Guessing whichever bank account appears later creates severe wire-fraud exposure.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      B: "MIS-CTX-02",
      C: "MIS-ESC-01",
      D: "MIS-ERR-01",
    },
    primaryConceptId: "d1.workflows.structured_human_handoff",
    secondaryConceptIds: ["d5.context.pinned_case_facts_block"],
    taskStatementId: "1.4",
    examDomain: "D1",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s6-h2-03",
    correctOption: "C",
    winningRationale:
      "PermitParse's two municipal tools share identical parameter shapes and terse four-word descriptions, causing 27% misrouting. Expanding descriptions with formats, examples, edge cases, and explicit boundaries fixes the primary LLM selection signal directly.",
    distractorRationales: {
      A: "Incorrect (DA-2): Standing up a separate filename-routing microservice over-engineers around sparse four-word tool descriptions.",
      B: "Incorrect (DA-7): Collapsing typed schemas into an untyped `record_zoning_doc` blob forfeits structured field integrity.",
      C: "Correct: Rich descriptions with usage examples and variance-vs-easement boundaries give the model everything needed to route accurately.",
      D: "Incorrect (DA-7): Attaching 14 extra municipal tools worsens selection dilution instead of disambiguating the two colliding tools.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      A: "MIS-TOOL-01",
      B: "MIS-TOOL-02",
      D: "MIS-TOOL-05",
    },
    primaryConceptId: "d2.tools.rich_tool_descriptions",
    secondaryConceptIds: ["d2.tools.overlap_elimination_splitting"],
    taskStatementId: "2.1",
    examDomain: "D2",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://www.anthropic.com/engineering/writing-tools-for-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s6-h2-04",
    correctOption: "B",
    winningRationale:
      "TreasurySync handed raw `run_sql_update` to an extraction agent, enabling accidental cross-table writes. Replacing unconstrained SQL with narrow, schema-validated domain tools eliminates bad-table mutations deterministically.",
    distractorRationales: {
      A: "Incorrect (DA-1): Bold prompt reminders to check `WHERE` clauses still leave raw SQL mutation power exposed.",
      B: "Correct: Domain-scoped persistence tools restrict table access and validate typed arguments before touching production payouts.",
      C: "Incorrect (DA-7): Adding `run_sql_delete` expands blast radius instead of constraining privileges.",
      D: "Incorrect (DA-3): Raw self-reported safety scores cannot guarantee table-level data integrity.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-HOOK-01",
      C: "MIS-TOOL-05",
      D: "MIS-ESC-01",
    },
    primaryConceptId: "d2.distribution.constrained_tool_alternatives",
    secondaryConceptIds: ["d2.distribution.role_scoped_toolsets"],
    taskStatementId: "2.3",
    examDomain: "D2",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://www.anthropic.com/engineering/writing-tools-for-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s6-h2-05",
    correctOption: "D",
    winningRationale:
      "ParseCorp saved team-wide extraction naming conventions inside `~/.claude/CLAUDE.md`, which lives strictly on one laptop outside Git. Moving shared conventions into VCS-tracked `./CLAUDE.md` (or `.claude/rules/`) and checking `/memory` aligns everyone.",
    distractorRationales: {
      A: "Incorrect (DA-4): There is no hidden global flag that syncs personal `~/.claude/CLAUDE.md` over Git remotes.",
      B: "Incorrect (DA-4): `~/.claude.json` stores local MCP servers and UI preferences, not shared naming conventions.",
      C: "Incorrect (DA-5): Manual Slack copy-paste breaks CI automation and drifts across engineers immediately.",
      D: "Correct: Checking project `./CLAUDE.md` or `.claude/rules/` into Git distributes conventions automatically to all nine teammates and CI.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-CC-01",
      B: "MIS-MCP-01",
      C: "MIS-CC-01",
    },
    primaryConceptId: "d3.config.claude_md_hierarchy_scoping",
    secondaryConceptIds: ["d3.config.modular_imports_and_rules"],
    taskStatementId: "3.1",
    examDomain: "D3",
    sourceRefs: [OFFICIAL_EXAM_GUIDE_V1_2_URL, "https://code.claude.com/docs/en/memory"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s6-h2-06",
    correctOption: "A",
    winningRationale:
      "FormCraft pays token overhead for a 450-line quarterly rebate checklist on every unrelated daily edit. Extracting task-specific workflows into a project skill (`.claude/skills/reconcile-rebates/SKILL.md`) keeps always-loaded `CLAUDE.md` lean while staying VCS-shared.",
    distractorRationales: {
      A: "Correct: Project skills load on demand when invoked, preserving shared team access in Git without inflating daily sessions.",
      B: "Incorrect (DA-5): `~/.claude/commands/` is personal and excluded from repository version control.",
      C: "Incorrect (DA-7): `@import` expands eagerly at startup rather than lazy-loading quarterly checklists.",
      D: "Incorrect (DA-7): Duplicating 450 lines into every pipeline folder multiplies bloat and creates maintenance drift.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-CC-03",
      C: "MIS-CC-06",
      D: "MIS-CC-05",
    },
    primaryConceptId: "d3.skills.ondemand_skills_vs_claude_md",
    secondaryConceptIds: ["d3.skills.command_and_skill_scoping"],
    taskStatementId: "3.2",
    examDomain: "D3",
    sourceRefs: [OFFICIAL_EXAM_GUIDE_V1_2_URL, "https://code.claude.com/docs/en/skills"],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s6-h2-07",
    correctOption: "C",
    winningRationale:
      "FilingBatch needs reliable correlation across unordered batch JSONL output, targeted recovery for just 63 oversized PDFs, and SLA buffer inside 30 hours. Pre-validating on a sync sample, keying by `custom_id`, spacing cadence for retries, and chunking only failed IDs delivers all three.",
    distractorRationales: {
      A: "Incorrect (DA-7): Resubmitting 3,937 healthy filings wastes budget, and JSONL line order is never guaranteed.",
      B: "Incorrect (DA-2): Forfeiting the 50% batch discount unnecessarily ignores `custom_id` correlation built specifically for unordered outputs.",
      C: "Correct: Small sync prompt validation, `custom_id` correlation, buffered submission cadence, and selective chunked retries optimize both reliability and cost.",
      D: "Incorrect (DA-6): Silently omitting 63 regulatory filings creates dangerous compliance gaps in the archive.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-BATCH-02",
      B: "MIS-BATCH-02",
      D: "MIS-ERR-01",
    },
    primaryConceptId: "d4.batch.custom_id_correlation_selective_retry",
    secondaryConceptIds: [
      "d4.batch.sla_submission_cadence",
      "d4.batch.pre_batch_sync_sample_refinement",
    ],
    taskStatementId: "4.5",
    examDomain: "D4",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://platform.claude.com/docs/en/build-with-claude/batch-processing",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s6-h2-08",
    correctOption: "D",
    winningRationale:
      "ContractSense failed on two-column tables, inline footnotes, and novel escrow clauses because prose rules lacked multi-layout examples and the closed 5-value enum forced misclassifications. Concrete multi-layout few-shot examples, normalization rules, and `unclear`/`other`+detail fix both.",
    distractorRationales: {
      A: "Incorrect (DA-7): Dropping structured schemas entirely sacrifices downstream programmatic contract indexing.",
      B: "Incorrect (DA-2): Building a custom neural layout parser from scratch over-engineers before fixing examples and enum extensibility.",
      C: "Incorrect (DA-1): Uppercase prose leaves novel clauses trapped inside a closed 5-value enum without layout demonstrations.",
      D: "Correct: Varied-layout examples reduce empty extractions, normalization unifies phrasing, and `unclear`/`other`+detail capture novel clauses cleanly.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      A: "MIS-SCHEMA-02",
      B: "MIS-TOOL-01",
      C: "MIS-PROMPT-02",
    },
    primaryConceptId: "d4.fewshot.varied_document_layout_generalization",
    secondaryConceptIds: ["d4.schema.extensible_ambiguity_enums"],
    taskStatementId: "4.2",
    examDomain: "D4",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/multishot-prompting",
      "https://platform.claude.com/docs/en/build-with-claude/structured-outputs/schema-rules",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s6-h2-09",
    correctOption: "B",
    winningRationale:
      "PayExtract calibrated thresholds once and stopped auditing auto-approved >= 0.92 items, so a vendor layout change quietly eroded accuracy from 98% to 84%. Stratified random sampling of high-confidence outputs catches production drift early.",
    distractorRationales: {
      A: "Incorrect (DA-3): Auditing only low-confidence items blinds operations completely to silent drift inside the auto-approved stream.",
      B: "Correct: Continuous stratified random audits across high-confidence vendor segments detect layout drift before bad AP postings compound.",
      C: "Incorrect (DA-6): Lowering the threshold from 0.92 to 0.80 pushes even more degraded invoices into unreviewed auto-posting.",
      D: "Incorrect (DA-3): Syntactically valid JSON proves formatting only—not semantic accuracy after a table redesign.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      A: "MIS-CAL-01",
      C: "MIS-CAL-01",
      D: "MIS-SCHEMA-01",
    },
    primaryConceptId: "d5.calibration.stratified_random_audit_sampling",
    secondaryConceptIds: ["d5.calibration.labeled_threshold_routing"],
    taskStatementId: "5.5",
    examDomain: "D5",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-mock-s6-h2-10",
    correctOption: "A",
    winningRationale:
      "SecDigest erased the distinction between audited FY2025 ARR (`$412M`) and Q2 2026 forward guidance (`$448M`). Preserving claim-source-date mappings, labeling established vs divergent figures, and rendering financial metrics as structured tables maintains full provenance.",
    distractorRationales: {
      A: "Correct: Structured provenance retains filing, page, date, and basis while tabular financial rendering makes temporal divergence immediately legible.",
      B: "Incorrect (DA-6): Picking one number from the newest filename hides the audited baseline and erases guidance vs actual basis.",
      C: "Incorrect (DA-6): Averaging `$412M` historical actuals with `$448M` guidance fabricates a `$430M` figure supported by zero sources.",
      D: "Incorrect (DA-6): Stripping dates converts normal temporal progression into an unexplained contradiction.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      B: "MIS-PROV-01",
      C: "MIS-PROV-01",
      D: "MIS-PROV-01",
    },
    primaryConceptId: "d5.provenance.format_matched_synthesis_rendering",
    secondaryConceptIds: [
      "d5.provenance.claim_source_mapping_preservation",
      "d5.provenance.temporal_conflict_annotation",
    ],
    taskStatementId: "5.6",
    examDomain: "D5",
    sourceRefs: [
      OFFICIAL_EXAM_GUIDE_V1_2_URL,
      "https://www.anthropic.com/engineering/multi-agent-research-system",
    ],
    verifiedAt: "2026-12-22",
  },
];
