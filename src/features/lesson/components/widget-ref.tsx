"use client";

import { Link2 } from "lucide-react";
import type { ReactNode } from "react";
import { useLessonStore, useLessonStoreApi } from "@/features/lesson/context";
import { type WidgetRefTarget, WidgetRefTargetSchema } from "@/widgets/contract";

export interface WidgetRefProps {
  kind: "node" | "lines" | "step" | "preset";
  id?: string;
  fileId?: string;
  startLine?: number;
  endLine?: number;
  stepIndex?: number;
  presetId?: string;
  children: ReactNode;
}

function toTarget(props: WidgetRefProps): WidgetRefTarget | null {
  const parsed = WidgetRefTargetSchema.safeParse({
    kind: props.kind,
    ...(props.id === undefined ? {} : { id: props.id }),
    ...(props.fileId === undefined ? {} : { fileId: props.fileId }),
    ...(props.startLine === undefined ? {} : { startLine: props.startLine }),
    ...(props.endLine === undefined ? {} : { endLine: props.endLine }),
    ...(props.stepIndex === undefined ? {} : { stepIndex: props.stepIndex }),
    ...(props.presetId === undefined ? {} : { presetId: props.presetId }),
  });
  return parsed.success ? parsed.data : null;
}

function refKey(props: WidgetRefProps): string {
  switch (props.kind) {
    case "node":
      return props.id ?? "";
    case "lines":
      return `${props.fileId}:${props.startLine}-${props.endLine}`;
    case "step":
      return String(props.stepIndex);
    case "preset":
      return props.presetId ?? "";
  }
}

/** Inline prose cross-link pill: clicking highlights the matching target in the Widget. */
export function WidgetRef(props: WidgetRefProps) {
  const store = useLessonStoreApi();
  const active = useLessonStore((s) => {
    const widget = s.runtime.widget as unknown as {
      focusTarget?: { kind: string; id?: string } | null;
      stepIndex?: number;
      activePreset?: string | null;
    };
    const focus = widget.focusTarget;
    switch (props.kind) {
      case "node":
        return Boolean(focus && focus.kind === "node" && focus.id === props.id);
      case "lines":
        return Boolean(
          focus &&
            focus.kind === "lines" &&
            focus.id === `${props.fileId}:${props.startLine}-${props.endLine}`,
        );
      case "step":
        return (
          (focus?.kind === "step" && focus.id === String(props.stepIndex)) ||
          widget.stepIndex === props.stepIndex
        );
      case "preset":
        return widget.activePreset === props.presetId;
    }
  });
  const target = toTarget(props);
  if (!target) {
    return <span>{props.children}</span>;
  }
  return (
    <button
      type="button"
      data-testid={`widget-ref-${props.kind}-${refKey(props)}`}
      data-active={active}
      aria-describedby="widget-ref-hint"
      onClick={() => store.getState().activateRef(target)}
      className="mx-0.5 inline-flex min-h-[24px] items-center gap-1 rounded-full border border-[var(--accent-sand-dim)]/60 bg-[var(--bg-elevated)] px-2 py-0 align-baseline text-[0.92em] text-[var(--accent-sand)] transition-colors hover:border-[var(--accent-sand)] data-[active=true]:border-[var(--accent-sand)] data-[active=true]:bg-[var(--accent-sand)]/15"
    >
      <Link2 className="h-3 w-3 shrink-0" aria-hidden="true" />
      {props.children}
    </button>
  );
}
