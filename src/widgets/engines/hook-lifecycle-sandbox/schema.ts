/**
 * hook-lifecycle-sandbox — standalone client-safe Zod schemas & types (ADR-0001).
 *
 * Models PreToolUse, PostToolUse, Stop hooks, shell exit codes, multi-hook
 * precedence (`deny > defer > ask > allow`), deny-rule override, allowedTools
 * trap, updatedInput full replacement, deterministic enforcement vs prompt-only
 * instructions, and structured human handoffs (Tasks 1.4, 1.5; reused by Topic 3).
 * Zero `@/curriculum/schema` imports so client bundles stay isolated.
 */

import { z } from "zod";

export const HOOK_SCENARIO_MODES = [
  "workflow-enforcement",
  "sdk-hook-lifecycle",
  "enforcement-triad",
] as const;
export type HookScenarioMode = (typeof HOOK_SCENARIO_MODES)[number];

export const ENFORCEMENT_LAYERS = [
  "prompt_only",
  "claude_md_preference",
  "pre_tool_use_hook",
  "settings_deny_and_hook",
] as const;
export type EnforcementLayer = (typeof ENFORCEMENT_LAYERS)[number];

export const HOOK_STAGES = ["PreToolUse", "PostToolUse", "Stop"] as const;
export type HookStage = (typeof HOOK_STAGES)[number];

export const HOOK_DECISIONS = ["none", "allow", "ask", "defer", "deny"] as const;
export type HookDecision = (typeof HOOK_DECISIONS)[number];

export const STDOUT_FORMATS = ["valid_json", "invalid_json", "plain_text"] as const;
export type StdoutFormat = (typeof STDOUT_FORMATS)[number];

export const ON_FAILURE_MODES = ["continue", "block"] as const;
export type OnFailureMode = (typeof ON_FAILURE_MODES)[number];

export const UPDATED_INPUT_MODES = ["full_object", "partial_delta"] as const;
export type UpdatedInputMode = (typeof UPDATED_INPUT_MODES)[number];

export const HANDOFF_PAYLOAD_MODES = ["structured_summary", "bare_escalation"] as const;
export type HandoffPayloadMode = (typeof HANDOFF_PAYLOAD_MODES)[number];

export const HookSettingsSchema = z
  .object({
    enforcementLayer: z.enum(ENFORCEMENT_LAYERS),
    hookStage: z.enum(HOOK_STAGES),
    hookDecision: z.enum(HOOK_DECISIONS),
    secondaryHookDecision: z.enum(HOOK_DECISIONS),
    exitCode: z
      .number()
      .int()
      .refine((v) => v === 0 || v === 1 || v === 2, {
        message: "exitCode must be 0, 1, or 2",
      }),
    stdoutFormat: z.enum(STDOUT_FORMATS),
    onFailure: z.enum(ON_FAILURE_MODES),
    denyRuleActive: z.boolean(),
    allowedToolsOnly: z.boolean(),
    updatedInputMode: z.enum(UPDATED_INPUT_MODES),
    normalizeOutput: z.boolean(),
    handoffPayloadMode: z.enum(HANDOFF_PAYLOAD_MODES),
  })
  .strict();

export type HookSettings = z.infer<typeof HookSettingsSchema>;
export type HookSettingField = keyof HookSettings;
export const HOOK_SETTING_FIELDS = Object.keys(HookSettingsSchema.shape) as HookSettingField[];

export const HookPresetSchema = HookSettingsSchema.partial()
  .extend({
    stepIndex: z.number().int().min(0),
  })
  .strict();

export const HookStagePhaseSchema = z.enum([
  "request",
  "pre_tool_use",
  "deny_rules",
  "ask_rules",
  "permission_mode",
  "allow_rules",
  "execution",
  "post_tool_use",
  "stop",
]);
export type HookStagePhase = z.infer<typeof HookStagePhaseSchema>;

export const HookStageNodeSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(1),
    phase: HookStagePhaseSchema,
    summary: z.string().min(1),
  })
  .strict();
export type HookStageNode = z.infer<typeof HookStageNodeSchema>;

export const HookCodeFileSchema = z
  .object({
    fileId: z.string().min(1),
    filename: z.string().min(1),
    language: z.string().min(1),
    lines: z.array(z.string()).min(1),
  })
  .strict();
export type HookCodeFile = z.infer<typeof HookCodeFileSchema>;

export const HookStepSchema = z
  .object({
    stepIndex: z.number().int().min(0),
    nodeId: z.string().min(1),
    title: z.string().min(3),
    summary: z.string().min(3),
  })
  .strict();
export type HookStep = z.infer<typeof HookStepSchema>;

export const SampleToolCallSchema = z
  .object({
    toolName: z.string().min(1),
    argsSummary: z.string().min(1),
    policyViolation: z.string().min(1),
    rawOutputFormat: z.string().min(1),
    normalizedOutputFormat: z.string().min(1),
  })
  .strict();

export const HookLifecycleSandboxConfigSchema = z
  .object({
    widgetId: z.string().min(1),
    scenarioMode: z.enum(HOOK_SCENARIO_MODES),
    scenarioLabel: z.string().min(1),
    initialStepIndex: z.number().int().min(0),
    activeSettingFields: z.array(z.enum(HOOK_SETTING_FIELDS)).min(1),
    activeInvariantFields: z.array(z.enum(HOOK_SETTING_FIELDS)).min(1),
    sampleToolCall: SampleToolCallSchema,
    nodes: z.array(HookStageNodeSchema).min(2),
    files: z.array(HookCodeFileSchema).min(1),
    steps: z.array(HookStepSchema).min(2),
    defaultSettings: HookSettingsSchema,
    presets: z.record(z.string().min(1), HookPresetSchema),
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

export type HookLifecycleSandboxConfig = z.infer<typeof HookLifecycleSandboxConfigSchema>;

// ---------------------------------------------------------------------------
// State, actions & consequence readout
// ---------------------------------------------------------------------------

export interface HookFocusTarget {
  readonly kind: "node" | "lines";
  readonly id: string;
}

export interface HookRecordedAction {
  readonly type: string;
  readonly target?: string;
  readonly atMs: number;
}

export interface HookLifecycleState {
  readonly stepIndex: number;
  readonly settings: HookSettings;
  readonly activePreset: string | null;
  readonly simplerViewActive: boolean;
  readonly playing: boolean;
  readonly focusTarget: HookFocusTarget | null;
  readonly recentActions: readonly HookRecordedAction[];
}

export type HookLifecycleAction = (
  | { readonly type: "next" }
  | { readonly type: "prev" }
  | { readonly type: "play" }
  | { readonly type: "pause" }
  | { readonly type: "tick" }
  | { readonly type: "reset" }
  | { readonly type: "loadPreset"; readonly presetId: string }
  | { readonly type: "setStep"; readonly stepIndex: number }
  | {
      readonly type: "setSetting";
      readonly field: HookSettingField;
      readonly value: HookSettings[HookSettingField];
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

export type HookConsequenceStatus =
  | "running"
  | "blocked_deterministically"
  | "blocked_by_deny_rule"
  | "probabilistic_bypass"
  | "side_effect_leaked"
  | "exit_code_non_blocking"
  | "allowed_tools_trap"
  | "updated_input_truncated"
  | "unnormalized_output"
  | "bare_handoff";

export interface HookConsequence {
  readonly status: HookConsequenceStatus;
  readonly effectiveDecision: HookDecision;
  readonly precedenceTrace: string;
  readonly sideEffectExecuted: boolean;
  readonly headline: string;
  readonly detail: string;
  readonly healthy: boolean;
}
