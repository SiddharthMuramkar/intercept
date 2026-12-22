/**
 * Framework-free Widget runtime (ADR-0001): wraps any pure `WidgetEngine` with the
 * Tutor-command undo stack and the attributed 1-click Undo toast. All functions are pure
 * and return a new runtime value so they can back a Zustand store or be tested directly.
 */

import type {
  TutorCommandResult,
  TutorWidgetCommand,
  WidgetEngine,
  WidgetMode,
  WidgetStateSnapshot,
  WidgetUndoEntry,
} from "@/widgets/contract";

export const MAX_UNDO_ENTRIES = 20;

export interface TutorToast {
  readonly id: number;
  readonly attribution: "Tutor";
  readonly label: string;
  readonly undoable: boolean;
}

export interface WidgetRuntime<TState> {
  readonly mode: WidgetMode;
  readonly widget: TState;
  readonly undoStack: readonly WidgetUndoEntry<TState>[];
  readonly toast: TutorToast | null;
  readonly toastSeq: number;
}

type AnyEngine<TConfig, TState, TAction extends { readonly type: string }> = WidgetEngine<
  TConfig,
  TState,
  TAction
>;

export function createWidgetRuntime<TConfig, TState, TAction extends { readonly type: string }>(
  engine: AnyEngine<TConfig, TState, TAction>,
  config: TConfig,
  mode: WidgetMode,
  presetId?: string,
): WidgetRuntime<TState> {
  return {
    mode,
    widget: engine.init(config, presetId),
    undoStack: [],
    toast: null,
    toastSeq: 0,
  };
}

export function dispatchWidgetAction<TConfig, TState, TAction extends { readonly type: string }>(
  engine: AnyEngine<TConfig, TState, TAction>,
  config: TConfig,
  runtime: WidgetRuntime<TState>,
  action: TAction,
): WidgetRuntime<TState> {
  const next = engine.reduce(runtime.widget, action, config);
  return next === runtime.widget ? runtime : { ...runtime, widget: next };
}

export function runTutorCommand<TConfig, TState, TAction extends { readonly type: string }>(
  engine: AnyEngine<TConfig, TState, TAction>,
  config: TConfig,
  runtime: WidgetRuntime<TState>,
  command: TutorWidgetCommand,
  nowMs: number,
): { runtime: WidgetRuntime<TState>; result: TutorCommandResult<TState> } {
  if (runtime.mode !== "lesson") {
    return {
      runtime,
      result: {
        nextState: runtime.widget,
        label: "Rejected Tutor command",
        applied: false,
        reason: "Tutor actions on the Widget are only available during Lessons",
      },
    };
  }
  const result = engine.applyTutorCommand(runtime.widget, command, config);
  if (!result.applied) {
    return { runtime, result };
  }
  const entry: WidgetUndoEntry<TState> = {
    previousState: runtime.widget,
    command,
    label: result.label,
    appliedAtMs: nowMs,
  };
  const toastSeq = runtime.toastSeq + 1;
  return {
    result,
    runtime: {
      ...runtime,
      widget: result.nextState,
      undoStack: [...runtime.undoStack, entry].slice(-MAX_UNDO_ENTRIES),
      toast: { id: toastSeq, attribution: "Tutor", label: result.label, undoable: true },
      toastSeq,
    },
  };
}

export function undoLastTutorCommand<TState>(
  runtime: WidgetRuntime<TState>,
): WidgetRuntime<TState> {
  const entry = runtime.undoStack[runtime.undoStack.length - 1];
  if (!entry) {
    return runtime;
  }
  return {
    ...runtime,
    widget: entry.previousState,
    undoStack: runtime.undoStack.slice(0, -1),
    toast: null,
  };
}

export function dismissToast<TState>(runtime: WidgetRuntime<TState>): WidgetRuntime<TState> {
  return runtime.toast ? { ...runtime, toast: null } : runtime;
}

export function buildTutorSnapshot<TConfig, TState, TAction extends { readonly type: string }>(
  engine: AnyEngine<TConfig, TState, TAction>,
  config: TConfig,
  runtime: WidgetRuntime<TState>,
): WidgetStateSnapshot {
  return engine.serializeForTutor(runtime.widget, config, runtime.mode);
}
