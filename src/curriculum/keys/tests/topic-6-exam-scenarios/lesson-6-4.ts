import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-6-4-01",
    correctOption: "D",
    winningRationale:
      // biome-ignore lint/suspicious/noTemplateCurlyInString: documents shell env expansion syntax in .mcp.json
      'Claude Code resolves MCP scopes as managed > local > project (.mcp.json) > user via whole-entry replacement with zero field merging, so a local timeoutMs entry wipes the entire project server definition. URL entries also require explicit "type": "http", empty VAR="" overrides ${VAR:-default} fallbacks, and service schemas belong in MCP Resources.',
    distractorRationales: {
      // biome-ignore lint/suspicious/noTemplateCurlyInString: documents shell env expansion syntax in .mcp.json
      A: "Incorrect (DA-6): Hardcoding credentials in VCS .mcp.json leaks secrets across every clone instead of using clean ${VAR} environment expansion.",
      B: 'Incorrect (DA-5): User scope ~/.claude.json never shares team servers across teammates, and set-but-empty VAR="" blocks default fallback expansion.',
      C: "Incorrect (DA-4): Replacing MCP Resources with ad-hoc curl calls drops structured catalog discovery, and omitting type: http breaks URL transport resolution.",
      D: 'Correct: Removing the shadowing local entry, declaring "type": "http", unsetting empty env vars, and exposing schemas as MCP Resources fixes all four traps.',
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-MCP-01",
      B: "MIS-MCP-01",
      C: "MIS-MCP-02",
    },
    primaryConceptId: "d2.mcp.config_scoping_env_expansion",
    secondaryConceptIds: [
      "d2.mcp.resources_for_content_catalogs",
      "d3.config.claude_md_hierarchy_scoping",
    ],
    taskStatementId: "2.4",
    examDomain: "D2",
    sourceRefs: [
      "https://code.claude.com/docs/en/mcp",
      "https://modelcontextprotocol.io/specification/2026-07-28/server/resources",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-6-4-02",
    correctOption: "A",
    winningRationale:
      "Rich MCP tool descriptions overcome Claude's built-in Grep bias for external SaaS history. For local work, Glob finds paths cleanly while Grep searches contents; when Edit encounters repeated non-unique anchors, switching to Read plus Write finishes reliably without failing retry loops.",
    distractorRationales: {
      A: "Correct: Clear MCP descriptions guide server selection, Glob/Grep match their true scopes, and Read+Write resolves non-unique Edit anchors cleanly.",
      B: "Incorrect (DA-2): Rebuilding standard SaaS wrappers wastes engineering effort, and disabling Glob/Grep plus looping Edit degrades productivity.",
      C: "Incorrect (DA-7): Calling Read on all 1,100 files exhausts context immediately and ignores targeted incremental discovery tools.",
      D: "Incorrect (DA-7): Minimal MCP descriptions perpetuate Grep bias, and looping Edit on duplicate anchors never succeeds reliably.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-BUILTIN-01",
      C: "MIS-MCP-03",
      D: "MIS-TOOL-01",
    },
    primaryConceptId: "d2.builtins.grep_vs_glob_discovery",
    secondaryConceptIds: [
      "d2.builtins.edit_anchor_and_write_fallback",
      "d2.mcp.server_selection_discoverability",
    ],
    taskStatementId: "2.5",
    examDomain: "D2",
    sourceRefs: [
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools",
      "https://www.anthropic.com/engineering/writing-tools-for-agents",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-6-4-03",
    correctOption: "B",
    winningRationale:
      "Large-codebase audits degrade when raw reads accumulate in one transcript and become stale after external commits. Delegating verbose discovery to subagents, recording structured facts in scratchpad/phase manifests, compacting history, and passing explicit changed-file lists on --resume (or starting fresh from the manifest) restores accuracy without losing prior work.",
    distractorRationales: {
      A: "Incorrect (DA-7): Continuing a bloated, stale session deepens attention decay and mixes outdated signatures with newly read modules.",
      B: "Correct: Isolated subagents, durable scratchpad manifests, /compact, and explicit changed-file invalidation recover cleanly and accurately.",
      C: "Incorrect (DA-5): fork_session branches conversation transcripts only and never reverts or reconciles files changed on disk.",
      D: "Incorrect (DA-7): Dumping six entire modules without a manifest loses verified audit progress and risks premature context crowding.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-EXPLORE-01",
      C: "MIS-SESS-02",
      D: "MIS-SESS-01",
    },
    primaryConceptId: "d5.exploration.context_degradation_mitigation",
    secondaryConceptIds: [
      "d5.exploration.scratchpad_and_phase_summaries",
      "d1.sessions.modified_file_targeted_reanalysis",
    ],
    taskStatementId: "5.4",
    examDomain: "D5",
    sourceRefs: [
      "https://code.claude.com/docs/en/context-window",
      "https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-6-4-04",
    correctOption: "C",
    winningRationale:
      "Shared on-demand workflows belong in VCS-committed .claude/skills/<name>/SKILL.md files. Setting context: fork with scoped allowed-tools keeps noisy dependency exploration out of the main thread, while adaptive decomposition lets real discovered call graphs steer each next step instead of brittle rigid scripts.",
    distractorRationales: {
      A: "Incorrect (DA-5): ~/.claude/commands/ is strictly user-local, so teammates never receive updates automatically through version control.",
      B: "Incorrect (DA-2): Building a bespoke vector search daemon over-engineers a workflow solved cleanly by forked skills and adaptive investigation.",
      C: "Correct: VCS-committed forked skills with scoped tools and adaptive decomposition deliver sharing, context isolation, and flexible tracing.",
      D: "Incorrect (DA-7): Placing verbose on-demand workflows inside root CLAUDE.md wastes startup context on every session and locks discovery into a rigid script.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      A: "MIS-CC-03",
      B: "MIS-MCP-03",
      D: "MIS-CC-04",
    },
    primaryConceptId: "d3.skills.frontmatter_isolation_controls",
    secondaryConceptIds: [
      "d3.skills.command_and_skill_scoping",
      "d1.decomposition.adaptive_open_investigation",
    ],
    taskStatementId: "3.2",
    examDomain: "D3",
    sourceRefs: [
      "https://code.claude.com/docs/en/skills",
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    verifiedAt: "2026-12-21",
  },
];
