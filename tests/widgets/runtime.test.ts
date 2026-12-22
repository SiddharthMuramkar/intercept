import { describe, expect, it } from "vitest";
import { widgetConfig } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/widget.config";
import { engine } from "@/widgets/engines/agent-loop-stepper/engine";
import {
  buildTutorSnapshot,
  createWidgetRuntime,
  dismissToast,
  dispatchWidgetAction,
  runTutorCommand,
  undoLastTutorCommand,
} from "@/widgets/runtime";

const config = engine.configSchema.parse(widgetConfig.engineConfig);

describe("widget runtime — Tutor command undo stack and attributed toast", () => {
  it("applies an allowlisted Tutor command, attributes it in a toast and pushes an undo entry", () => {
    const rt = createWidgetRuntime(engine, config, "lesson");
    const { runtime, result } = runTutorCommand(
      engine,
      config,
      rt,
      { type: "loadPreset", presetId: "broken" },
      1234,
    );
    expect(result.applied).toBe(true);
    expect(runtime.widget.settings.terminationMode).toBe("text_presence");
    expect(runtime.undoStack).toHaveLength(1);
    expect(runtime.toast).toMatchObject({
      attribution: "Tutor",
      label: "Loaded preset broken",
      undoable: true,
    });
  });

  it("1-click Undo restores the exact previous state and clears the toast", () => {
    const start = dispatchWidgetAction(
      engine,
      config,
      createWidgetRuntime(engine, config, "lesson"),
      {
        type: "setStep",
        stepIndex: 2,
      },
    );
    const afterTutor = runTutorCommand(
      engine,
      config,
      start,
      { type: "loadPreset", presetId: "broken" },
      10,
    ).runtime;
    const undone = undoLastTutorCommand(afterTutor);
    expect(undone.widget).toEqual(start.widget);
    expect(undone.undoStack).toHaveLength(0);
    expect(undone.toast).toBeNull();
  });

  it("undoes multiple Tutor commands in LIFO order", () => {
    let rt = createWidgetRuntime(engine, config, "lesson");
    rt = runTutorCommand(engine, config, rt, { type: "setStep", stepIndex: 3 }, 1).runtime;
    rt = runTutorCommand(engine, config, rt, { type: "setStep", stepIndex: 1 }, 2).runtime;
    rt = undoLastTutorCommand(rt);
    expect(rt.widget.stepIndex).toBe(3);
    rt = undoLastTutorCommand(rt);
    expect(rt.widget.stepIndex).toBe(0);
  });

  it("rejected commands change nothing: no undo entry, no toast", () => {
    const rt = createWidgetRuntime(engine, config, "lesson");
    const { runtime, result } = runTutorCommand(
      engine,
      config,
      rt,
      { type: "highlightNode", nodeId: "node_missing" },
      5,
    );
    expect(result.applied).toBe(false);
    expect(runtime).toBe(rt);
  });

  it("disables Tutor mutations outside Lessons (review mode)", () => {
    const rt = createWidgetRuntime(engine, config, "review");
    const { runtime, result } = runTutorCommand(
      engine,
      config,
      rt,
      { type: "setStep", stepIndex: 1 },
      5,
    );
    expect(result.applied).toBe(false);
    expect(result.reason).toMatch(/Lessons/);
    expect(runtime.widget).toEqual(rt.widget);
  });

  it("Learner actions never create undo entries or toasts; toast can be dismissed", () => {
    let rt = createWidgetRuntime(engine, config, "lesson");
    rt = dispatchWidgetAction(engine, config, rt, { type: "next" });
    expect(rt.undoStack).toHaveLength(0);
    expect(rt.toast).toBeNull();
    rt = runTutorCommand(engine, config, rt, { type: "setStep", stepIndex: 4 }, 1).runtime;
    expect(dismissToast(rt).toast).toBeNull();
    expect(dismissToast(rt).undoStack).toHaveLength(1);
  });

  it("caps the undo stack so long sessions stay bounded", () => {
    let rt = createWidgetRuntime(engine, config, "lesson");
    for (let i = 0; i < 40; i += 1) {
      rt = runTutorCommand(engine, config, rt, { type: "setStep", stepIndex: i % 5 }, i).runtime;
    }
    expect(rt.undoStack.length).toBeLessThanOrEqual(20);
  });

  it("builds a bounded snapshot on demand (submit / chip click) without mutating the runtime", () => {
    const rt = createWidgetRuntime(engine, config, "lesson");
    const frozen = JSON.stringify(rt);
    const snap = buildTutorSnapshot(engine, config, rt);
    expect(snap.engineKind).toBe("agent-loop-stepper");
    expect(JSON.stringify(rt)).toBe(frozen);
  });
});
