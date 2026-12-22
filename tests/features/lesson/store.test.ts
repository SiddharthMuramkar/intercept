import { describe, expect, it } from "vitest";
import { widgetConfig } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/widget.config";
import { createLessonStore } from "@/features/lesson/store";
import { engine } from "@/widgets/engines/agent-loop-stepper/engine";

function makeStore(mode: "lesson" | "review" = "lesson") {
  let t = 0;
  const store = createLessonStore({
    lessonId: "lesson-1-1",
    engine,
    engineConfig: widgetConfig.engineConfig,
    goalSpec: widgetConfig.goalSpec,
    mode,
    now: () => {
      t += 10;
      return t;
    },
  });
  return store;
}

describe("lesson workspace store", () => {
  it("boots the Widget live on frame 1 at the Reset preset with a passing-or-failing goal readout", () => {
    const s = makeStore().getState();
    expect(s.runtime.widget.activePreset).toBe("reset");
    expect(s.runtime.widget.stepIndex).toBe(0);
    expect(s.runtime.widget.playing).toBe(false);
  });

  it("Break/Fix flow is live: Load Broken State fails the goal, repairing each setting reaches Reference Fix parity", () => {
    const store = makeStore();
    store.getState().dispatch({ type: "loadPreset", presetId: "broken" });
    expect(store.getState().goal.passed).toBe(false);
    expect(store.getState().goal.diagnostics).toHaveLength(4);
    for (const [field, value] of [
      ["terminationMode", "stop_reason"],
      ["toolResultBundling", "single_user_turn_first"],
      ["guardMaxTokensToolUse", true],
      ["pauseTurnHandling", "resume_unchanged"],
    ] as const) {
      store.getState().dispatch({ type: "setSetting", field, value });
    }
    expect(store.getState().goal.passed).toBe(true);
  });

  it("Tap 1 of 'I don't understand' swaps to the simplified view synchronously with no escalation", () => {
    const store = makeStore();
    store.getState().tapDontUnderstand();
    const s = store.getState();
    expect(s.runtime.widget.simplerViewActive).toBe(true);
    expect(s.escalation).toBeNull();
    expect(s.tutorOpen).toBe(false);
  });

  it("Tap 2 opens the Tutor escalation slot carrying the simplified Widget snapshot", () => {
    const store = makeStore();
    store.getState().tapDontUnderstand();
    store.getState().tapDontUnderstand();
    const s = store.getState();
    expect(s.tutorOpen).toBe(true);
    expect(s.activePane).toBe("tutor");
    expect(s.escalation?.snapshot.simplerViewActive).toBe(true);
    expect(s.escalation?.snapshot.engineKind).toBe("agent-loop-stepper");
  });

  it("returning to the full view clears the escalation", () => {
    const store = makeStore();
    store.getState().tapDontUnderstand();
    store.getState().tapDontUnderstand();
    store.getState().exitSimplerView();
    expect(store.getState().runtime.widget.simplerViewActive).toBe(false);
    expect(store.getState().escalation).toBeNull();
  });

  it("cross-link pills highlight exact Widget targets and bring the Widget pane forward", () => {
    const store = makeStore();
    store.getState().setActivePane("lesson");
    store.getState().activateRef({ kind: "node", id: "node_tool_executor" });
    expect(store.getState().runtime.widget.focusTarget).toEqual({
      kind: "node",
      id: "node_tool_executor",
    });
    expect(store.getState().activePane).toBe("widget");

    store
      .getState()
      .activateRef({ kind: "lines", fileId: "agent-loop.ts", startLine: 5, endLine: 8 });
    expect(store.getState().runtime.widget.focusTarget).toEqual({
      kind: "lines",
      id: "agent-loop.ts:5-8",
    });

    store.getState().activateRef({ kind: "step", stepIndex: 1 });
    expect(store.getState().runtime.widget.stepIndex).toBe(1);

    store.getState().activateRef({ kind: "preset", presetId: "broken" });
    expect(store.getState().runtime.widget.activePreset).toBe("broken");
    expect(store.getState().runtime.undoStack).toHaveLength(0);
  });

  it("Tutor commands show an attributed toast and Undo restores state; Esc dismisses toast", () => {
    const store = makeStore();
    store.getState().applyTutorCommand({ type: "loadPreset", presetId: "broken" });
    expect(store.getState().runtime.toast?.attribution).toBe("Tutor");
    store.getState().undoTutor();
    expect(store.getState().runtime.widget.activePreset).toBe("reset");

    store.getState().applyTutorCommand({ type: "setStep", stepIndex: 2 });
    expect(store.getState().runtime.toast).not.toBeNull();
    store.getState().dismiss();
    expect(store.getState().runtime.toast).toBeNull();
    expect(store.getState().runtime.undoStack).toHaveLength(1);
  });

  it("Esc dismisses the topmost layer first: palette, then toast, then escalation", () => {
    const store = makeStore();
    store.getState().tapDontUnderstand();
    store.getState().tapDontUnderstand();
    store.getState().applyTutorCommand({ type: "setStep", stepIndex: 2 });
    store.getState().openPalette();

    store.getState().dismiss();
    expect(store.getState().paletteOpen).toBe(false);
    expect(store.getState().runtime.toast).not.toBeNull();
    store.getState().dismiss();
    expect(store.getState().runtime.toast).toBeNull();
    expect(store.getState().escalation).not.toBeNull();
    store.getState().dismiss();
    expect(store.getState().escalation).toBeNull();
  });

  it("toggleTutor opens/closes the dock", () => {
    const store = makeStore();
    expect(store.getState().tutorOpen).toBe(false);
    store.getState().toggleTutor();
    expect(store.getState().tutorOpen).toBe(true);
    store.getState().toggleTutor();
    expect(store.getState().tutorOpen).toBe(false);
  });

  it("builds a Tutor snapshot only when asked (no snapshot on drags/keystrokes)", () => {
    const store = makeStore();
    store.getState().dispatch({ type: "next" });
    expect(store.getState().escalation).toBeNull();
    expect(store.getState().snapshotForTutor().stepIndex).toBe(1);
  });

  it("review mode rejects Tutor mutations", () => {
    const store = makeStore("review");
    store.getState().applyTutorCommand({ type: "setStep", stepIndex: 2 });
    expect(store.getState().runtime.widget.stepIndex).toBe(0);
    expect(store.getState().runtime.toast).toBeNull();
  });
});
