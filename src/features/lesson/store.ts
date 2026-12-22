/**
 * Per-lesson Zustand store (spec §4: Widget state stays mounted keyed by `lessonId`).
 *
 * Created through a factory (one store per mounted workspace, provided via React Context)
 * so there is never cross-request/cross-lesson shared state on the server.
 */

import { createStore, type StoreApi } from "zustand/vanilla";
import type {
  BreakFixGoalSpec,
  GoalEvaluationResult,
  TutorWidgetCommand,
  WidgetEngine,
  WidgetMode,
  WidgetRefTarget,
  WidgetStateSnapshot,
} from "@/widgets/contract";
import {
  buildTutorSnapshot,
  createWidgetRuntime,
  dismissToast,
  dispatchWidgetAction,
  runTutorCommand,
  undoLastTutorCommand,
  type WidgetRuntime,
} from "@/widgets/runtime";

export type WorkspacePane = "widget" | "lesson" | "tutor";

export interface WidgetStateBase {
  readonly stepIndex: number;
  readonly simplerViewActive: boolean;
}

export interface TutorEscalation {
  readonly snapshot: WidgetStateSnapshot;
  readonly atMs: number;
}

export interface LessonStoreState<
  TState extends WidgetStateBase,
  TAction extends { readonly type: string },
> {
  readonly lessonId: string;
  readonly runtime: WidgetRuntime<TState>;
  readonly goal: GoalEvaluationResult;
  readonly activePane: WorkspacePane;
  readonly tutorOpen: boolean;
  readonly paletteOpen: boolean;
  readonly escalation: TutorEscalation | null;

  dispatch(action: TAction): void;
  activateRef(target: WidgetRefTarget): void;
  applyTutorCommand(command: TutorWidgetCommand): void;
  undoTutor(): void;
  dismiss(): void;
  tapDontUnderstand(): void;
  exitSimplerView(): void;
  toggleTutor(): void;
  setTutorOpen(open: boolean): void;
  setActivePane(pane: WorkspacePane): void;
  openPalette(): void;
  closePalette(): void;
  snapshotForTutor(): WidgetStateSnapshot;
}

export interface CreateLessonStoreOptions<
  TConfig,
  TState extends WidgetStateBase,
  TAction extends { readonly type: string },
> {
  readonly lessonId: string;
  readonly engine: WidgetEngine<TConfig, TState, TAction>;
  readonly engineConfig: unknown;
  readonly goalSpec: BreakFixGoalSpec;
  readonly mode: WidgetMode;
  readonly now?: () => number;
}

export type LessonStore<
  TState extends WidgetStateBase,
  TAction extends { readonly type: string },
> = StoreApi<LessonStoreState<TState, TAction>>;

export function createLessonStore<
  TConfig,
  TState extends WidgetStateBase,
  TAction extends { readonly type: string },
>(options: CreateLessonStoreOptions<TConfig, TState, TAction>): LessonStore<TState, TAction> {
  const { engine, goalSpec, lessonId, mode } = options;
  const config = engine.configSchema.parse(options.engineConfig);
  const clock = options.now ?? (() => (typeof performance !== "undefined" ? performance.now() : 0));
  const nowMs = () => Math.max(0, Math.round(clock()));
  const initial = createWidgetRuntime(engine, config, mode);

  const evaluate = (runtime: WidgetRuntime<TState>) =>
    engine.evaluateGoal(runtime.widget, goalSpec, config);

  return createStore<LessonStoreState<TState, TAction>>()((set, get) => {
    const withRuntime = (runtime: WidgetRuntime<TState>) => ({ runtime, goal: evaluate(runtime) });
    /** Applies a validated engine command as a Learner action (no undo entry, no toast). */
    const applyAsLearner = (command: TutorWidgetCommand) => {
      const { runtime } = get();
      const result = engine.applyTutorCommand(runtime.widget, command, config);
      if (result.applied) {
        set(withRuntime({ ...runtime, widget: result.nextState }));
      }
    };

    return {
      lessonId,
      runtime: initial,
      goal: evaluate(initial),
      activePane: "widget",
      tutorOpen: false,
      paletteOpen: false,
      escalation: null,

      dispatch(action) {
        const stamped = { ...action, atMs: nowMs() } as TAction;
        set(withRuntime(dispatchWidgetAction(engine, config, get().runtime, stamped)));
      },

      activateRef(target) {
        switch (target.kind) {
          case "node":
            applyAsLearner({ type: "highlightNode", nodeId: target.id });
            break;
          case "lines":
            applyAsLearner({
              type: "focusLineRange",
              fileId: target.fileId,
              startLine: target.startLine,
              endLine: target.endLine,
            });
            break;
          case "step":
            applyAsLearner({ type: "setStep", stepIndex: target.stepIndex });
            break;
          case "preset":
            applyAsLearner({ type: "loadPreset", presetId: target.presetId });
            break;
        }
        set({ activePane: "widget" });
      },

      applyTutorCommand(command) {
        const { runtime } = get();
        const outcome = runTutorCommand(engine, config, runtime, command, nowMs());
        set(withRuntime(outcome.runtime));
      },

      undoTutor() {
        set(withRuntime(undoLastTutorCommand(get().runtime)));
      },

      dismiss() {
        const state = get();
        if (state.paletteOpen) {
          set({ paletteOpen: false });
        } else if (state.runtime.toast) {
          set(withRuntime(dismissToast(state.runtime)));
        } else if (state.escalation) {
          set({ escalation: null });
        }
      },

      tapDontUnderstand() {
        const state = get();
        if (!state.runtime.widget.simplerViewActive) {
          // Tap 1: instantaneous, client-only, zero network/LLM.
          const next = engine.applyTutorCommand(
            state.runtime.widget,
            { type: "showSimplerView", active: true },
            config,
          );
          set(withRuntime({ ...state.runtime, widget: next.nextState }));
          return;
        }
        // Tap 2: escalate to the Tutor with the exact simplified Widget snapshot.
        set({
          tutorOpen: true,
          activePane: "tutor",
          escalation: {
            snapshot: buildTutorSnapshot(engine, config, state.runtime),
            atMs: nowMs(),
          },
        });
      },

      exitSimplerView() {
        const state = get();
        const next = engine.applyTutorCommand(
          state.runtime.widget,
          { type: "showSimplerView", active: false },
          config,
        );
        set({ ...withRuntime({ ...state.runtime, widget: next.nextState }), escalation: null });
      },

      toggleTutor() {
        const open = !get().tutorOpen;
        set({
          tutorOpen: open,
          ...(open
            ? {}
            : { activePane: get().activePane === "tutor" ? "lesson" : get().activePane }),
        });
      },
      setTutorOpen(open) {
        set({ tutorOpen: open });
      },
      setActivePane(pane) {
        set({ activePane: pane, ...(pane === "tutor" ? { tutorOpen: true } : {}) });
      },
      openPalette() {
        set({ paletteOpen: true });
      },
      closePalette() {
        set({ paletteOpen: false });
      },
      snapshotForTutor() {
        return buildTutorSnapshot(engine, config, get().runtime);
      },
    };
  });
}
