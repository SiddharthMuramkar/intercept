/**
 * Allowlisted Tutor -> Widget command schemas and server-side validation (ADR-0001).
 * Reuses `TutorWidgetCommandSchema` and `WidgetStateSnapshotSchema` from `@/widgets/contract`.
 */

import type { TutorToolSchema } from "@/core/ports/tutor-model";
import {
  estimateSnapshotTokens,
  MAX_TUTOR_SNAPSHOT_TOKENS,
  type TutorWidgetCommand,
  TutorWidgetCommandSchema,
  type WidgetStateSnapshot,
  WidgetStateSnapshotSchema,
  type WidgetValidTargets,
} from "@/widgets/contract";
import type { TutorScopeType } from "./types";

const WIDGET_TOOL_TO_COMMAND_TYPE: Readonly<Record<string, TutorWidgetCommand["type"]>> = {
  widget_apply_config_patch: "applyConfigPatch",
  widget_focus_line_range: "focusLineRange",
  widget_highlight_node: "highlightNode",
  widget_load_preset: "loadPreset",
  widget_set_step: "setStep",
  widget_show_simpler_view: "showSimplerView",
};

/**
 * Fixed, deterministically ordered Widget tool schemas for Lesson Tutor Sessions.
 * Debrief scopes (`test_debrief`, `mock_debrief`) return an empty array so Widget
 * mutations are structurally unavailable to the model.
 */
const LESSON_WIDGET_TOOL_SCHEMAS: readonly TutorToolSchema[] = [
  {
    type: "function",
    function: {
      name: "widget_apply_config_patch",
      description:
        "Apply a safe scalar configuration patch to the active Lesson Widget (undoable by the Learner).",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          patch: {
            type: "object",
            description: "Scalar key/value configuration updates for the active Widget.",
            additionalProperties: {
              type: ["string", "number", "boolean", "null"],
            },
          },
          reason: { type: "string", maxLength: 160 },
        },
        required: ["patch"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "widget_focus_line_range",
      description: "Highlight a specific line range inside one of the active Widget code files.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          fileId: { type: "string", minLength: 1 },
          startLine: { type: "integer", minimum: 1 },
          endLine: { type: "integer", minimum: 1 },
          reason: { type: "string", maxLength: 160 },
        },
        required: ["fileId", "startLine", "endLine"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "widget_highlight_node",
      description: "Highlight a specific diagram node inside the active Lesson Widget.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          nodeId: { type: "string", minLength: 1 },
          reason: { type: "string", maxLength: 160 },
        },
        required: ["nodeId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "widget_load_preset",
      description:
        "Load one of the active Lesson Widget presets (e.g. reset, broken, reference_fix).",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          presetId: { type: "string", minLength: 1 },
          reason: { type: "string", maxLength: 160 },
        },
        required: ["presetId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "widget_set_step",
      description: "Jump the active Lesson Widget stepper to a specific 0-based step index.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          stepIndex: { type: "integer", minimum: 0 },
          reason: { type: "string", maxLength: 160 },
        },
        required: ["stepIndex"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "widget_show_simpler_view",
      description: "Toggle Simpler View inside the active Lesson Widget.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          active: { type: "boolean" },
          reason: { type: "string", maxLength: 160 },
        },
        required: ["active"],
      },
    },
  },
];

export function buildWidgetToolSchemas(scopeType: TutorScopeType): TutorToolSchema[] {
  if (scopeType !== "lesson") {
    return [];
  }
  return [...LESSON_WIDGET_TOOL_SCHEMAS];
}

export function isWidgetToolName(name: string): boolean {
  return Object.hasOwn(WIDGET_TOOL_TO_COMMAND_TYPE, name);
}

export type WidgetToolValidationResult =
  | { readonly ok: true; readonly command: TutorWidgetCommand }
  | {
      readonly ok: false;
      readonly errorCode:
        | "widget_mutations_disabled"
        | "unknown_tool"
        | "invalid_arguments"
        | "invalid_target";
      readonly message: string;
    };

export function describeWidgetCommand(command: TutorWidgetCommand): string {
  if (command.reason && command.reason.trim().length > 0) {
    return command.reason.trim();
  }
  switch (command.type) {
    case "highlightNode":
      return `Highlighted ${command.nodeId}`;
    case "focusLineRange":
      return `Focused ${command.fileId} lines ${command.startLine}–${command.endLine}`;
    case "loadPreset":
      return `Loaded preset "${command.presetId}"`;
    case "setStep":
      return `Moved to step ${command.stepIndex + 1}`;
    case "showSimplerView":
      return command.active ? "Switched to Simpler View" : "Returned to full Widget view";
    case "applyConfigPatch":
      return `Updated ${Object.keys(command.patch).join(", ")}`;
  }
}

export function parseAndValidateWidgetToolCall(
  toolName: string,
  rawArguments: string,
  validTargets: WidgetValidTargets | null,
  scopeType: TutorScopeType,
): WidgetToolValidationResult {
  if (scopeType !== "lesson") {
    return {
      ok: false,
      errorCode: "widget_mutations_disabled",
      message: "Tutor Widget actions are disabled during Test and Mock Exam debriefs.",
    };
  }

  const commandType = WIDGET_TOOL_TO_COMMAND_TYPE[toolName];
  if (!commandType) {
    return {
      ok: false,
      errorCode: "unknown_tool",
      message: `Unknown Widget tool "${toolName}".`,
    };
  }

  let parsedArgs: unknown;
  try {
    parsedArgs = JSON.parse(rawArguments);
  } catch {
    return {
      ok: false,
      errorCode: "invalid_arguments",
      message: `Invalid JSON arguments for ${toolName}.`,
    };
  }

  if (parsedArgs === null || typeof parsedArgs !== "object" || Array.isArray(parsedArgs)) {
    return {
      ok: false,
      errorCode: "invalid_arguments",
      message: `Arguments for ${toolName} must be a JSON object.`,
    };
  }

  const validated = TutorWidgetCommandSchema.safeParse({
    type: commandType,
    ...(parsedArgs as Record<string, unknown>),
  });
  if (!validated.success) {
    return {
      ok: false,
      errorCode: "invalid_arguments",
      message: `Invalid parameters for ${toolName}: ${validated.error.message}`,
    };
  }

  const command = validated.data;
  if (!validTargets) {
    return {
      ok: false,
      errorCode: "invalid_target",
      message: "Active Widget targets are unavailable for this session.",
    };
  }

  switch (command.type) {
    case "highlightNode":
      if (!validTargets.nodeIds.includes(command.nodeId)) {
        return {
          ok: false,
          errorCode: "invalid_target",
          message: `Node "${command.nodeId}" is not in the active Lesson Widget.`,
        };
      }
      break;
    case "focusLineRange":
      if (!validTargets.fileIds.includes(command.fileId)) {
        return {
          ok: false,
          errorCode: "invalid_target",
          message: `File "${command.fileId}" is not in the active Lesson Widget.`,
        };
      }
      break;
    case "loadPreset":
      if (!validTargets.presetIds.includes(command.presetId)) {
        return {
          ok: false,
          errorCode: "invalid_target",
          message: `Preset "${command.presetId}" is not valid for the active Lesson Widget.`,
        };
      }
      break;
    case "setStep":
      if (command.stepIndex < 0 || command.stepIndex > validTargets.maxStepIndex) {
        return {
          ok: false,
          errorCode: "invalid_target",
          message: `Step ${command.stepIndex} is outside 0..${validTargets.maxStepIndex}.`,
        };
      }
      break;
    case "showSimplerView":
    case "applyConfigPatch":
      break;
  }

  return { ok: true, command };
}

export type SnapshotValidationResult =
  | { readonly ok: true; readonly snapshot: WidgetStateSnapshot; readonly estimatedTokens: number }
  | {
      readonly ok: false;
      readonly errorCode: "invalid_snapshot" | "snapshot_too_large";
      readonly message: string;
    };

export function validateWidgetSnapshot(raw: unknown): SnapshotValidationResult {
  const parsed = WidgetStateSnapshotSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      errorCode: "invalid_snapshot",
      message: `WidgetStateSnapshot failed schema validation: ${parsed.error.message}`,
    };
  }
  const tokens = estimateSnapshotTokens(parsed.data);
  if (tokens > MAX_TUTOR_SNAPSHOT_TOKENS) {
    return {
      ok: false,
      errorCode: "snapshot_too_large",
      message: `WidgetStateSnapshot exceeds ${MAX_TUTOR_SNAPSHOT_TOKENS} tokens (got ${tokens}).`,
    };
  }
  return { ok: true, snapshot: parsed.data, estimatedTokens: tokens };
}
