"use client";

import { MotionConfig } from "motion/react";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { Group, Panel, Separator } from "react-resizable-panels";
import type { WidgetEngineId } from "@/curriculum/registries";
import {
  buildPaletteCommands,
  type CommandHost,
  runLessonCommand,
} from "@/features/lesson/commands";
import { CommandPalette } from "@/features/lesson/components/command-palette";
import { type LessonPaneProps, LessonProse } from "@/features/lesson/components/lesson-pane";
import { TutorDock } from "@/features/lesson/components/tutor-dock";
import { UndoToast } from "@/features/lesson/components/undo-toast";
import {
  LessonStoreProvider,
  useLessonStore,
  useLessonStoreApi,
  type WorkspaceStore,
} from "@/features/lesson/context";
import { describeShortcutTarget, resolveShortcut } from "@/features/lesson/keyboard";
import {
  getViewportMode,
  type LessonLayout,
  MAX_PANE_PERCENT,
  MIN_PANE_PERCENT,
  serializeLayoutCookie,
  type ViewportMode,
} from "@/features/lesson/layout";
import { createLessonStore, type WorkspacePane } from "@/features/lesson/store";
import type { BreakFixGoalSpec, TutorWidgetCommand } from "@/widgets/contract";
import { getWidgetModule, type WidgetPresetMeta } from "@/widgets/registry";

export interface LessonWorkspaceProps extends Omit<LessonPaneProps, "runtimeNotes"> {
  readonly lessonId: string;
  readonly engineId: WidgetEngineId;
  readonly engineConfig: unknown;
  readonly widgetTitle: string;
  readonly simplerViewSummary: string;
  readonly presets: readonly WidgetPresetMeta[];
  readonly goalSpec: BreakFixGoalSpec;
  readonly skipToTestHref: string;
  readonly initialLayout: LessonLayout;
  readonly runtimeNotes: ReactNode;
  /** An in-progress Test attempt locks the Tutor (no hints during an assessment). */
  readonly tutorLocked?: boolean;
}

function subscribeToResize(onChange: () => void) {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
}
const currentViewport = (): ViewportMode => getViewportMode(window.innerWidth);
// Server and first client render assume desktop so SSR matches the persisted 55/45 split.
const serverViewport = (): ViewportMode => "desktop";

export function LessonWorkspace(props: LessonWorkspaceProps) {
  const widgetModule = getWidgetModule(props.engineId);
  if (!widgetModule) {
    throw new Error(`No Widget registered for engine "${props.engineId}"`);
  }
  const createStore = useCallback(
    () =>
      createLessonStore({
        lessonId: props.lessonId,
        engine: widgetModule.engine,
        engineConfig: props.engineConfig,
        goalSpec: props.goalSpec,
        mode: "lesson",
      }) as unknown as WorkspaceStore,
    [props.lessonId, props.engineConfig, props.goalSpec, widgetModule.engine],
  );
  return (
    <MotionConfig reducedMotion="user">
      <LessonStoreProvider createStore={createStore}>
        <WorkspaceBody {...props} />
      </LessonStoreProvider>
    </MotionConfig>
  );
}

function visiblePanes(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>("[data-pane]")).filter(
    (el) => el.closest("[hidden]") === null,
  );
}

function WorkspaceBody(props: LessonWorkspaceProps) {
  const store = useLessonStoreApi();
  const viewport = useSyncExternalStore(subscribeToResize, currentViewport, serverViewport);
  const [announcement, setAnnouncement] = useState("");

  const widgetModule = getWidgetModule(props.engineId);
  const config = useMemo(
    () => widgetModule?.engine.configSchema.parse(props.engineConfig),
    [widgetModule, props.engineConfig],
  );

  const cyclePane = useCallback(
    (direction: 1 | -1) => {
      const panes = visiblePanes();
      if (panes.length === 0) {
        return;
      }
      const current = panes.findIndex((el) => el.contains(document.activeElement));
      const next = panes[(current + direction + panes.length) % panes.length];
      if (!next) {
        return;
      }
      const paneName = next.dataset.pane as WorkspacePane;
      if (viewport === "mobile") {
        store.getState().setActivePane(paneName);
      }
      next.focus();
      setAnnouncement(`${next.getAttribute("aria-label") ?? paneName} pane focused`);
    },
    [store, viewport],
  );

  const host: CommandHost = useMemo(() => ({ store, cyclePane }), [store, cyclePane]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const command = resolveShortcut({
        key: event.key,
        shiftKey: event.shiftKey,
        metaKey: event.metaKey,
        ctrlKey: event.ctrlKey,
        altKey: event.altKey,
        target: describeShortcutTarget(event.target),
      });
      if (!command) {
        return;
      }
      const state = store.getState();
      if (state.paletteOpen && command !== "dismiss" && command !== "openPalette") {
        return;
      }
      if (command === "dismiss") {
        const hasSomethingToDismiss =
          state.paletteOpen || state.runtime.toast !== null || state.escalation !== null;
        if (!hasSomethingToDismiss) {
          return;
        }
      }
      event.preventDefault();
      runLessonCommand(host, command);
      if (command === "dontUnderstand") {
        setAnnouncement(
          store.getState().escalation
            ? "Tutor notified with your simplified Widget"
            : "Simpler View on",
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [host, store]);

  // Non-production hook so browser tests can drive Tutor commands before the Tutor ships.
  useEffect(() => {
    if (process.env.NODE_ENV === "production") {
      return;
    }
    const w = window as unknown as { __lessonTutorCommand?: (c: TutorWidgetCommand) => void };
    w.__lessonTutorCommand = (command) => store.getState().applyTutorCommand(command);
    return () => {
      delete w.__lessonTutorCommand;
    };
  }, [store]);

  if (!widgetModule || config === undefined) {
    return null;
  }
  const { View } = widgetModule;

  const widgetPane = (
    <section
      id="lesson-widget"
      aria-label="Widget"
      data-pane="widget"
      data-testid="pane-widget"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable region must be keyboard reachable
      tabIndex={0}
      className="h-full min-w-0 overflow-y-auto bg-[var(--bg-canvas)] p-4 sm:p-5"
    >
      <h2 className="mb-4 text-sm font-medium text-[var(--ink-primary)]">{props.widgetTitle}</h2>
      <View
        config={config}
        title={props.widgetTitle}
        simplerViewSummary={props.simplerViewSummary}
        presets={props.presets}
        goalSpec={props.goalSpec}
        skipToTestHref={props.skipToTestHref}
      />
    </section>
  );

  const lessonPane = (
    <section
      aria-label="Lesson"
      data-pane="lesson"
      data-testid="pane-lesson"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable region must be keyboard reachable
      tabIndex={0}
      className="min-h-0 flex-1 overflow-y-auto bg-[var(--bg-canvas)]"
    >
      <LessonProse {...props} />
    </section>
  );

  return (
    <div
      className="flex h-[calc(100dvh-52px)] min-h-0 flex-col"
      data-testid="lesson-workspace"
      data-viewport={viewport}
    >
      <PaletteHost host={host} presets={props.presets} />
      <p className="sr-only" role="status" data-testid="announcer">
        {announcement}
      </p>
      {viewport === "mobile" ? (
        <MobilePanes
          widget={widgetPane}
          lesson={lessonPane}
          tutorLocked={props.tutorLocked === true}
        />
      ) : (
        <DesktopPanes
          mode={viewport}
          initialLayout={props.initialLayout}
          widget={widgetPane}
          rightColumn={
            <div className="flex h-full min-h-0 flex-col" data-testid="right-column">
              {lessonPane}
              <TutorDock locked={props.tutorLocked === true} />
            </div>
          }
        />
      )}
      <UndoToast />
    </div>
  );
}

function PaletteHost({
  host,
  presets,
}: {
  host: CommandHost;
  presets: readonly WidgetPresetMeta[];
}) {
  const commands = useMemo(() => buildPaletteCommands(host, presets), [host, presets]);
  return <CommandPalette commands={commands} />;
}

function DesktopPanes({
  mode,
  initialLayout,
  widget,
  rightColumn,
}: {
  mode: ViewportMode;
  initialLayout: LessonLayout;
  widget: ReactNode;
  rightColumn: ReactNode;
}) {
  const fixed = mode === "tablet";
  const layout = fixed ? { widget: 50, lesson: 50 } : initialLayout;
  return (
    <Group
      orientation="horizontal"
      id="lesson-split"
      defaultLayout={{ widget: layout.widget, lesson: layout.lesson }}
      disabled={fixed}
      resizeTargetMinimumSize={{ coarse: 24, fine: 24 }}
      onLayoutChanged={(next) => {
        if (fixed) {
          return;
        }
        const widgetSize = next.widget;
        if (typeof widgetSize === "number") {
          // biome-ignore lint/suspicious/noDocumentCookie: Cookie Store API is not universally available; SSR reads this cookie
          document.cookie = serializeLayoutCookie({ widget: widgetSize, lesson: 100 - widgetSize });
        }
      }}
      className="min-h-0 flex-1"
      data-testid="split-group"
    >
      <Panel id="widget" minSize={`${MIN_PANE_PERCENT}%`} maxSize={`${MAX_PANE_PERCENT}%`}>
        {widget}
      </Panel>
      <Separator
        aria-label="Resize Widget and Lesson panes"
        data-testid="split-separator"
        className="relative w-1.5 shrink-0 bg-[var(--border-default)] transition-colors hover:bg-[var(--accent-sand-dim)] focus-visible:bg-[var(--accent-sand)] data-[separator=active]:bg-[var(--accent-sand)]"
      />
      <Panel
        id="lesson"
        minSize={`${100 - MAX_PANE_PERCENT}%`}
        maxSize={`${100 - MIN_PANE_PERCENT}%`}
      >
        {rightColumn}
      </Panel>
    </Group>
  );
}

const MOBILE_TABS: readonly { id: WorkspacePane; label: string }[] = [
  { id: "widget", label: "Widget" },
  { id: "lesson", label: "Lesson" },
  { id: "tutor", label: "Tutor" },
];

function MobilePanes({
  widget,
  lesson,
  tutorLocked,
}: {
  widget: ReactNode;
  lesson: ReactNode;
  tutorLocked: boolean;
}) {
  const activePane = useLessonStore((s) => s.activePane);
  const setActivePane = useLessonStore((s) => s.setActivePane);
  const store = useLessonStoreApi();
  const onKeyDown = (event: React.KeyboardEvent, index: number) => {
    const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (delta === 0) {
      return;
    }
    event.preventDefault();
    const target = MOBILE_TABS[(index + delta + MOBILE_TABS.length) % MOBILE_TABS.length];
    if (target) {
      store.getState().setActivePane(target.id);
      document.getElementById(`mobile-tab-${target.id}`)?.focus();
    }
  };
  return (
    <>
      <div
        role="tablist"
        aria-label="Workspace panes"
        data-testid="mobile-tabs"
        className="flex shrink-0 gap-1 border-b border-[var(--border-default)] bg-[var(--bg-surface)] p-1"
      >
        {MOBILE_TABS.map((tab, index) => (
          <button
            key={tab.id}
            id={`mobile-tab-${tab.id}`}
            type="button"
            role="tab"
            data-testid={`mobile-tab-${tab.id}`}
            aria-selected={activePane === tab.id}
            aria-controls={`mobile-panel-${tab.id}`}
            tabIndex={activePane === tab.id ? 0 : -1}
            onClick={() => setActivePane(tab.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={`min-h-[44px] flex-1 rounded-[var(--radius-sm)] text-sm ${
              activePane === tab.id
                ? "bg-[var(--bg-elevated)] text-[var(--accent-sand)]"
                : "text-[var(--ink-secondary)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {/* All three panes stay mounted; inactive ones are only hidden, so Widget state survives. */}
      <div
        id="mobile-panel-widget"
        role="tabpanel"
        aria-labelledby="mobile-tab-widget"
        hidden={activePane !== "widget"}
        className="min-h-0 flex-1"
      >
        {widget}
      </div>
      <div
        id="mobile-panel-lesson"
        role="tabpanel"
        aria-labelledby="mobile-tab-lesson"
        hidden={activePane !== "lesson"}
        className="flex min-h-0 flex-1 flex-col"
      >
        {lesson}
      </div>
      <div
        id="mobile-panel-tutor"
        role="tabpanel"
        aria-labelledby="mobile-tab-tutor"
        hidden={activePane !== "tutor"}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        <TutorDock forceOpen locked={tutorLocked} />
      </div>
    </>
  );
}
