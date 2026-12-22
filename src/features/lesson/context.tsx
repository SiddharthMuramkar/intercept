"use client";

import { createContext, type ReactNode, useContext, useRef } from "react";
import { useStore } from "zustand";
import type { LessonStore, LessonStoreState, WidgetStateBase } from "@/features/lesson/store";

/** Engine-agnostic store view; each Widget view narrows `runtime.widget` to its own state. */
export interface WorkspaceAction {
  readonly type: string;
  readonly [key: string]: unknown;
}
export type WorkspaceStore = LessonStore<WidgetStateBase, WorkspaceAction>;
export type WorkspaceStoreState = LessonStoreState<WidgetStateBase, WorkspaceAction>;

const LessonStoreContext = createContext<WorkspaceStore | null>(null);

export function LessonStoreProvider({
  createStore,
  children,
}: {
  createStore: () => WorkspaceStore;
  children: ReactNode;
}) {
  // One store per mounted workspace, created exactly once (never shared across requests).
  const storeRef = useRef<WorkspaceStore | null>(null);
  if (storeRef.current === null) {
    storeRef.current = createStore();
  }
  return (
    <LessonStoreContext.Provider value={storeRef.current}>{children}</LessonStoreContext.Provider>
  );
}

export function useLessonStoreApi(): WorkspaceStore {
  const store = useContext(LessonStoreContext);
  if (!store) {
    throw new Error("useLessonStore must be used inside <LessonStoreProvider>");
  }
  return store;
}

export function useLessonStore<T>(selector: (state: WorkspaceStoreState) => T): T {
  return useStore(useLessonStoreApi(), selector);
}

export function useWidgetState<TState>(): TState {
  return useLessonStore((s) => s.runtime.widget as unknown as TState);
}
