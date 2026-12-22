/**
 * claude-config-cascade — standalone client-safe Zod schemas & types (ADR-0001).
 *
 * Models 5-tier CLAUDE.md / settings / permissions precedence, enforcement triad
 * (CLAUDE.md preference vs settings permission rule vs hook), Skills vs legacy
 * Commands vs Subagents, `.claude/rules/` YAML `paths:` glob scoping, and
 * Plan Mode vs Direct Execution triage (Tasks 3.1–3.4).
 *
 * Standalone client-safe local schemas so client bundles stay strictly isolated.
 */

import { z } from "zod";

export const CONFIG_SCENARIO_MODES = [
  "hierarchy-and-enforcement",
  "commands-and-skills",
  "path-scoped-rules",
  "plan-mode-triage",
] as const;
export type ConfigScenarioMode = (typeof CONFIG_SCENARIO_MODES)[number];

export const CONFIG_TIERS = ["managed", "cli", "local", "project", "user"] as const;
export type ConfigTier = (typeof CONFIG_TIERS)[number];

export const SHARED_RULE_LOCATIONS = ["project_vcs", "local_gitignored", "user_home"] as const;
export const ENFORCEMENT_LAYERS = ["claude_md", "settings_permission", "hook"] as const;
export const IMPORT_EXPECTATIONS = ["eager_startup", "lazy_token_savings"] as const;
export const SETTINGS_FILE_TARGETS = ["claude_settings_json", "claude_json_root"] as const;

export const SKILL_LOCATIONS = [
  "project_skill",
  "project_command",
  "personal_skill",
  "personal_command",
  "fake_config_json",
] as const;
export const COLLISION_SOURCES = ["enterprise", "personal", "skill", "legacy_command"] as const;
export const SKILL_CONTEXT_MODES = ["fork", "inline"] as const;

export const RULE_PLACEMENTS = ["path_scoped_rules", "root_claude_md", "subdir_claude_md"] as const;
export const RULE_TRIGGER_TOOLS = ["Read", "Edit", "sed_i"] as const;

export const TASK_COMPLEXITIES = ["single_file_scoped", "multi_file_ambiguous"] as const;
export const EXECUTION_MODES = [
  "plan",
  "default",
  "acceptEdits",
  "auto",
  "dontAsk",
  "bypassPermissions",
] as const;
export const BLAST_RADII = ["low", "high"] as const;

export const CascadeSettingsSchema = z
  .object({
    // Task 3.1 — Hierarchy, settings precedence & enforcement triad
    sharedRuleLocation: z.enum(SHARED_RULE_LOCATIONS),
    prohibitionLayer: z.enum(ENFORCEMENT_LAYERS),
    mustRunLayer: z.enum(ENFORCEMENT_LAYERS),
    importExpectation: z.enum(IMPORT_EXPECTATIONS),
    settingsFileTarget: z.enum(SETTINGS_FILE_TARGETS),
    workspaceTrusted: z.boolean(),
    broadDenyPresent: z.boolean(),
    narrowAllowPresent: z.boolean(),
    // Task 3.2 — Commands vs Skills vs Subagents
    skillLocation: z.enum(SKILL_LOCATIONS),
    commandCollisionSource: z.enum(COLLISION_SOURCES),
    skillContextMode: z.enum(SKILL_CONTEXT_MODES),
    skillUserInvocable: z.boolean(),
    skillDisableModelInvocation: z.boolean(),
    skillUploadStrictSpec: z.boolean(),
    // Task 3.3 — Path-scoped .claude/rules/
    ruleFrontmatterValid: z.boolean(),
    rulePlacement: z.enum(RULE_PLACEMENTS),
    ruleTriggerTool: z.enum(RULE_TRIGGER_TOOLS),
    afterCompactAwareness: z.boolean(),
    // Task 3.4 — Plan mode vs Direct execution
    taskComplexity: z.enum(TASK_COMPLEXITIES),
    executionMode: z.enum(EXECUTION_MODES),
    exploreSubagentAttached: z.boolean(),
    hasClearReproTrace: z.boolean(),
    blastRadius: z.enum(BLAST_RADII),
  })
  .strict();

export type CascadeSettings = z.infer<typeof CascadeSettingsSchema>;
export type CascadeSettingField = keyof CascadeSettings;
export const CASCADE_SETTING_FIELDS = Object.keys(
  CascadeSettingsSchema.shape,
) as CascadeSettingField[];

export const CascadePresetSchema = CascadeSettingsSchema.partial()
  .extend({
    stepIndex: z.number().int().min(0),
  })
  .strict();

export const LocalRuntimeNoteSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(3),
    examTruth: z.string().min(5),
    runtimeBehavior: z.string().min(5),
    verifiedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    sourceUrl: z.string().url(),
    scope: z.literal("runtime-note"),
  })
  .strict();
export type LocalRuntimeNote = z.infer<typeof LocalRuntimeNoteSchema>;

export const CascadeNodeSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(1),
    tier: z.enum(CONFIG_TIERS),
    summary: z.string().min(1),
  })
  .strict();
export type CascadeNode = z.infer<typeof CascadeNodeSchema>;

export const CascadeCodeFileSchema = z
  .object({
    fileId: z.string().min(1),
    filename: z.string().min(1),
    language: z.string().min(1),
    lines: z.array(z.string()).min(1),
  })
  .strict();

export const CascadeStepSchema = z
  .object({
    stepIndex: z.number().int().min(0),
    nodeId: z.string().min(1),
    title: z.string().min(3),
    summary: z.string().min(3),
  })
  .strict();
export type CascadeStep = z.infer<typeof CascadeStepSchema>;

export const CascadeRuleDefSchema = z
  .object({
    id: z.string().min(1),
    filename: z.string().min(1),
    paths: z.array(z.string().min(1)).min(1),
    summary: z.string().min(1),
  })
  .strict();
export type CascadeRuleDef = z.infer<typeof CascadeRuleDefSchema>;

export const CascadeSkillDefSchema = z
  .object({
    name: z.string().min(1),
    kind: z.enum(["skill", "legacy_command", "subagent"]),
    scope: z.enum(["enterprise", "personal", "project"]),
    frontmatterNote: z.string().min(1),
  })
  .strict();
export type CascadeSkillDef = z.infer<typeof CascadeSkillDefSchema>;

export const ClaudeConfigCascadeConfigSchema = z
  .object({
    widgetId: z.string().min(1),
    scenarioMode: z.enum(CONFIG_SCENARIO_MODES),
    scenarioLabel: z.string().min(1),
    initialStepIndex: z.number().int().min(0),
    activeSettingFields: z.array(z.enum(CASCADE_SETTING_FIELDS)).min(1),
    activeInvariantFields: z.array(z.enum(CASCADE_SETTING_FIELDS)).min(1),
    nodes: z.array(CascadeNodeSchema).min(2),
    files: z.array(CascadeCodeFileSchema).min(1),
    steps: z.array(CascadeStepSchema).min(2),
    candidateFiles: z.array(z.string().min(1)),
    rules: z.array(CascadeRuleDefSchema),
    skills: z.array(CascadeSkillDefSchema),
    sampleToolCall: z.string().min(1),
    runtimeNotes: z.array(LocalRuntimeNoteSchema),
    defaultSettings: CascadeSettingsSchema,
    presets: z.record(z.string().min(1), CascadePresetSchema),
  })
  .strict()
  .superRefine((config, ctx) => {
    const nodeIds = new Set(config.nodes.map((n) => n.id));
    if (nodeIds.size !== config.nodes.length) {
      ctx.addIssue({ code: "custom", path: ["nodes"], message: "node ids must be unique" });
    }
    config.steps.forEach((step, i) => {
      if (step.stepIndex !== i) {
        ctx.addIssue({
          code: "custom",
          path: ["steps", i, "stepIndex"],
          message: `steps[${i}].stepIndex must equal ${i}`,
        });
      }
      if (!nodeIds.has(step.nodeId)) {
        ctx.addIssue({
          code: "custom",
          path: ["steps", i, "nodeId"],
          message: `steps[${i}] references unknown node "${step.nodeId}"`,
        });
      }
    });
    for (const required of ["reset", "broken", "reference_fix"]) {
      if (!config.presets[required]) {
        ctx.addIssue({
          code: "custom",
          path: ["presets", required],
          message: `missing mandatory preset "${required}"`,
        });
      }
    }
    for (const [id, preset] of Object.entries(config.presets)) {
      if (preset.stepIndex >= config.steps.length) {
        ctx.addIssue({
          code: "custom",
          path: ["presets", id, "stepIndex"],
          message: `preset "${id}" stepIndex out of range`,
        });
      }
    }
    if (config.initialStepIndex >= config.steps.length) {
      ctx.addIssue({ code: "custom", path: ["initialStepIndex"], message: "out of range" });
    }
  });

export type ClaudeConfigCascadeConfig = z.infer<typeof ClaudeConfigCascadeConfigSchema>;

// ---------------------------------------------------------------------------
// State, actions, and deterministic readouts
// ---------------------------------------------------------------------------

export interface CascadeFocusTarget {
  readonly kind: "node" | "lines";
  readonly id: string;
}

export interface CascadeRecordedAction {
  readonly type: string;
  readonly target?: string;
  readonly atMs: number;
}

export interface ClaudeConfigCascadeState {
  readonly stepIndex: number;
  readonly settings: CascadeSettings;
  readonly selectedFilePath: string | null;
  readonly activePreset: string | null;
  readonly simplerViewActive: boolean;
  readonly playing: boolean;
  readonly focusTarget: CascadeFocusTarget | null;
  readonly recentActions: readonly CascadeRecordedAction[];
}

export type ClaudeConfigCascadeAction = (
  | { readonly type: "next" }
  | { readonly type: "prev" }
  | { readonly type: "play" }
  | { readonly type: "pause" }
  | { readonly type: "tick" }
  | { readonly type: "reset" }
  | { readonly type: "loadPreset"; readonly presetId: string }
  | { readonly type: "setStep"; readonly stepIndex: number }
  | { readonly type: "selectFile"; readonly filePath: string }
  | {
      readonly type: "setSetting";
      readonly field: CascadeSettingField;
      readonly value: CascadeSettings[CascadeSettingField];
    }
  | { readonly type: "highlight"; readonly nodeId: string }
  | {
      readonly type: "focusLines";
      readonly fileId: string;
      readonly startLine: number;
      readonly endLine: number;
    }
  | { readonly type: "clearFocus" }
  | { readonly type: "setSimplerView"; readonly active: boolean }
) & { readonly atMs?: number };

export type CascadeConsequenceStatus =
  | "healthy"
  | "user_scope_leak"
  | "enforcement_mismatch"
  | "import_token_myth"
  | "claude_json_trap"
  | "skill_scope_misconfigured"
  | "skill_context_pollution"
  | "skill_upload_rejected"
  | "yaml_parse_unconditional"
  | "rule_bloat_or_trigger_miss"
  | "compaction_rule_loss"
  | "plan_mode_mismatch"
  | "explore_missing"
  | "unsafe_permission_mode";

export interface CascadeConsequence {
  readonly status: CascadeConsequenceStatus;
  readonly headline: string;
  readonly detail: string;
  readonly effectivePermission: "deny" | "ask" | "ask_untrusted_project" | "allow";
  readonly healthy: boolean;
}

export interface EvaluatedRuleMatch {
  readonly ruleId: string;
  readonly filename: string;
  readonly paths: readonly string[];
  readonly loadedUnconditionally: boolean;
  readonly matchedFiles: readonly string[];
}
