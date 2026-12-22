import { describe, expect, it } from "vitest";
import {
  buildWidgetToolSchemas,
  parseAndValidateWidgetToolCall,
  validateWidgetSnapshot,
} from "@/core/tutor/widget-sync";
import { widgetConfig as lesson11WidgetConfig } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/widget.config";
import type { WidgetStateSnapshot, WidgetValidTargets } from "@/widgets/contract";

const LESSON_11_TARGETS: WidgetValidTargets = {
  nodeIds: lesson11WidgetConfig.crossLinkTargets.nodeIds,
  fileIds: lesson11WidgetConfig.crossLinkTargets.fileIds,
  presetIds: lesson11WidgetConfig.presets.map((p) => p.id),
  maxStepIndex: lesson11WidgetConfig.crossLinkTargets.stepCount - 1,
};

const VALID_SNAPSHOT: WidgetStateSnapshot = {
  widgetId: lesson11WidgetConfig.widgetId,
  engineKind: "agent-loop-stepper",
  mode: "lesson",
  stepIndex: 1,
  totalSteps: 5,
  activePreset: "broken",
  simplerViewActive: false,
  summary: "Loop exited early on prose while stop_reason was tool_use.",
  metrics: { terminationMode: "text_presence" },
  brokenInvariants: [
    { code: "STOP_REASON_GATE", message: "Checks assistant text instead of stop_reason." },
  ],
  diffFromInitial: [{ field: "terminationMode", from: "stop_reason", to: "text_presence" }],
  recentActions: [{ type: "loadPreset", target: "broken", atMs: 1200 }],
  tutorPolicy: "full-coaching",
};

describe("Tutor -> Widget sync & allowlisted commands (ADR-0001)", () => {
  it("exposes exactly the 6 allowlisted Widget tool schemas for Lessons and zero for debriefs", () => {
    const lessonTools = buildWidgetToolSchemas("lesson");
    expect(lessonTools.map((t) => t.function.name).sort()).toEqual([
      "widget_apply_config_patch",
      "widget_focus_line_range",
      "widget_highlight_node",
      "widget_load_preset",
      "widget_set_step",
      "widget_show_simpler_view",
    ]);
    // Every tool schema must be a strict JSON Schema object (LithosAI 400 prevention).
    for (const tool of lessonTools) {
      expect(tool.function.parameters.type).toBe("object");
      expect(tool.function.parameters.additionalProperties).toBe(false);
    }

    expect(buildWidgetToolSchemas("test_debrief")).toEqual([]);
    expect(buildWidgetToolSchemas("mock_debrief")).toEqual([]);
  });

  it("validates all 6 allowlisted commands against active Lesson target IDs", () => {
    expect(
      parseAndValidateWidgetToolCall(
        "widget_highlight_node",
        JSON.stringify({ nodeId: "node_stop_reason_router", reason: "Check stop_reason routing" }),
        LESSON_11_TARGETS,
        "lesson",
      ),
    ).toEqual({
      ok: true,
      command: {
        type: "highlightNode",
        nodeId: "node_stop_reason_router",
        reason: "Check stop_reason routing",
      },
    });

    expect(
      parseAndValidateWidgetToolCall(
        "widget_focus_line_range",
        JSON.stringify({ fileId: "agent-loop.ts", startLine: 9, endLine: 13 }),
        LESSON_11_TARGETS,
        "lesson",
      ),
    ).toMatchObject({
      ok: true,
      command: { type: "focusLineRange", fileId: "agent-loop.ts", startLine: 9, endLine: 13 },
    });

    expect(
      parseAndValidateWidgetToolCall(
        "widget_load_preset",
        JSON.stringify({ presetId: "reference_fix" }),
        LESSON_11_TARGETS,
        "lesson",
      ),
    ).toMatchObject({ ok: true, command: { type: "loadPreset", presetId: "reference_fix" } });

    expect(
      parseAndValidateWidgetToolCall(
        "widget_set_step",
        JSON.stringify({ stepIndex: 3 }),
        LESSON_11_TARGETS,
        "lesson",
      ),
    ).toMatchObject({ ok: true, command: { type: "setStep", stepIndex: 3 } });

    expect(
      parseAndValidateWidgetToolCall(
        "widget_show_simpler_view",
        JSON.stringify({ active: true }),
        LESSON_11_TARGETS,
        "lesson",
      ),
    ).toMatchObject({ ok: true, command: { type: "showSimplerView", active: true } });

    expect(
      parseAndValidateWidgetToolCall(
        "widget_apply_config_patch",
        JSON.stringify({ patch: { terminationMode: "stop_reason" } }),
        LESSON_11_TARGETS,
        "lesson",
      ),
    ).toMatchObject({
      ok: true,
      command: { type: "applyConfigPatch", patch: { terminationMode: "stop_reason" } },
    });
  });

  it("rejects unknown target IDs, out-of-range steps, invalid JSON, and debrief mutations", () => {
    expect(
      parseAndValidateWidgetToolCall(
        "widget_highlight_node",
        JSON.stringify({ nodeId: "node_does_not_exist" }),
        LESSON_11_TARGETS,
        "lesson",
      ),
    ).toMatchObject({ ok: false, errorCode: "invalid_target" });

    expect(
      parseAndValidateWidgetToolCall(
        "widget_set_step",
        JSON.stringify({ stepIndex: 99 }),
        LESSON_11_TARGETS,
        "lesson",
      ),
    ).toMatchObject({ ok: false, errorCode: "invalid_target" });

    expect(
      parseAndValidateWidgetToolCall(
        "widget_load_preset",
        JSON.stringify({ presetId: "hack" }),
        LESSON_11_TARGETS,
        "lesson",
      ),
    ).toMatchObject({ ok: false, errorCode: "invalid_target" });

    expect(
      parseAndValidateWidgetToolCall("widget_set_step", "{not-json", LESSON_11_TARGETS, "lesson"),
    ).toMatchObject({ ok: false, errorCode: "invalid_arguments" });

    expect(
      parseAndValidateWidgetToolCall(
        "widget_set_step",
        JSON.stringify({ stepIndex: 1 }),
        LESSON_11_TARGETS,
        "test_debrief",
      ),
    ).toMatchObject({ ok: false, errorCode: "widget_mutations_disabled" });
  });

  it("validates WidgetStateSnapshot schema and enforces the <= 400 token cap", () => {
    expect(validateWidgetSnapshot(VALID_SNAPSHOT).ok).toBe(true);

    const oversized: WidgetStateSnapshot = {
      ...VALID_SNAPSHOT,
      summary: "x".repeat(320),
      brokenInvariants: Array.from({ length: 12 }, (_, i) => ({
        code: `INV_${i}`,
        message: "m".repeat(140),
      })),
    };
    expect(validateWidgetSnapshot(oversized)).toMatchObject({
      ok: false,
      errorCode: "snapshot_too_large",
    });
  });
});
