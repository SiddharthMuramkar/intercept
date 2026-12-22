/**
 * Command executor shared by keyboard shortcuts and the ⌘K palette, so each Learner
 * action has exactly one implementation.
 */

import type { WorkspaceStore } from "@/features/lesson/context";
import type { LessonCommandId } from "@/features/lesson/keyboard";

export interface PaletteCommand {
  readonly id: string;
  readonly label: string;
  readonly shortcut?: string;
  readonly run: () => void;
}

export interface CommandHost {
  readonly store: WorkspaceStore;
  /** Moves keyboard focus to the next/previous visible pane (F6 / Shift+F6). */
  readonly cyclePane: (direction: 1 | -1) => void;
}

function isPlaying(store: WorkspaceStore): boolean {
  return (store.getState().runtime.widget as unknown as { playing?: boolean }).playing === true;
}

export function runLessonCommand(host: CommandHost, id: LessonCommandId): void {
  const state = host.store.getState();
  switch (id) {
    case "openPalette":
      state.openPalette();
      return;
    case "toggleTutor":
      state.toggleTutor();
      return;
    case "focusNextPane":
      host.cyclePane(1);
      return;
    case "focusPreviousPane":
      host.cyclePane(-1);
      return;
    case "previousStep":
      state.dispatch({ type: "prev" });
      return;
    case "nextStep":
      state.dispatch({ type: "next" });
      return;
    case "togglePlay":
      state.dispatch({ type: isPlaying(host.store) ? "pause" : "play" });
      return;
    case "resetWidget":
      state.dispatch({ type: "loadPreset", presetId: "reset" });
      return;
    case "dontUnderstand":
      state.tapDontUnderstand();
      return;
    case "dismiss":
      state.dismiss();
      return;
  }
}

export function buildPaletteCommands(
  host: CommandHost,
  presets: readonly { id: string; label: string }[],
): PaletteCommand[] {
  const run = (id: LessonCommandId) => () => runLessonCommand(host, id);
  const commands: PaletteCommand[] = [
    { id: "next-step", label: "Next step", shortcut: "]", run: run("nextStep") },
    { id: "previous-step", label: "Previous step", shortcut: "[", run: run("previousStep") },
    {
      id: "play-pause",
      label: "Play or pause the Widget",
      shortcut: "Space",
      run: run("togglePlay"),
    },
    { id: "reset", label: "Reset the Widget", shortcut: "R", run: run("resetWidget") },
    ...presets
      .filter((preset) => preset.id !== "reset")
      .map((preset) => ({
        id: `preset-${preset.id}`,
        label: preset.label,
        run: () => host.store.getState().dispatch({ type: "loadPreset", presetId: preset.id }),
      })),
    {
      id: "simpler-view",
      label: "Simpler View (I don't understand)",
      shortcut: "Shift+?",
      run: run("dontUnderstand"),
    },
    {
      id: "toggle-tutor",
      label: "Toggle the Tutor drawer",
      shortcut: "⌘\\",
      run: run("toggleTutor"),
    },
    { id: "next-pane", label: "Focus the next pane", shortcut: "F6", run: run("focusNextPane") },
  ];
  return commands;
}
