"use client";

import { json } from "@codemirror/lang-json";
import { type Diagnostic, linter, lintGutter } from "@codemirror/lint";
import { EditorState, RangeSetBuilder } from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  EditorView,
  lineNumbers,
  ViewPlugin,
} from "@codemirror/view";
import { useEffect, useRef } from "react";
import { lintToolCatalogJson } from "./engine";
import type { ToolWorkbenchMode } from "./schema";

export interface CodeMirrorToolEditorProps {
  readonly value: string;
  readonly mode: ToolWorkbenchMode;
  readonly systemPromptKeywordConflict: boolean;
  readonly strictToolsRequired: boolean;
  readonly maxAllowedToolsPerAgent: number;
  readonly forbiddenRoleTools: readonly string[];
  readonly focusedLines?: {
    readonly startLine: number;
    readonly endLine: number;
  } | null;
  readonly onChange: (nextJson: string) => void;
}

const obsidianTheme = EditorView.theme(
  {
    "&": {
      backgroundColor: "var(--bg-canvas)",
      color: "var(--ink-primary)",
      fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
      fontSize: "12.5px",
      lineHeight: "1.55",
      borderRadius: "var(--radius-sm)",
      border: "1px solid var(--border-default)",
      maxHeight: "340px",
    },
    ".cm-scroller": {
      overflow: "auto",
      maxHeight: "340px",
    },
    ".cm-content": {
      caretColor: "var(--accent-sand)",
      padding: "10px 0",
    },
    ".cm-gutters": {
      backgroundColor: "var(--bg-surface)",
      color: "var(--ink-muted)",
      borderRight: "1px solid var(--border-default)",
    },
    ".cm-activeLine": {
      backgroundColor: "rgba(240, 210, 160, 0.06)",
    },
    ".cm-selectionBackground": {
      backgroundColor: "rgba(240, 210, 160, 0.18)",
    },
    ".cm-focused-line": {
      backgroundColor: "rgba(240, 210, 160, 0.12)",
    },
    ".cm-lintRange-error": {
      backgroundImage: "none",
      textDecoration: "underline wavy var(--status-coral)",
    },
    ".cm-lintRange-warning": {
      backgroundImage: "none",
      textDecoration: "underline wavy var(--status-amber)",
    },
    ".cm-tooltip": {
      backgroundColor: "var(--bg-elevated)",
      border: "1px solid var(--border-interactive)",
      color: "var(--ink-primary)",
    },
  },
  { dark: true },
);

function buildFocusLinePlugin(
  focusedLines: { readonly startLine: number; readonly endLine: number } | null | undefined,
) {
  const lineMark = Decoration.line({ class: "cm-focused-line" });
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      constructor(view: EditorView) {
        const builder = new RangeSetBuilder<Decoration>();
        if (focusedLines) {
          const maxLine = view.state.doc.lines;
          const start = Math.max(1, Math.min(focusedLines.startLine, maxLine));
          const end = Math.max(start, Math.min(focusedLines.endLine, maxLine));
          for (let ln = start; ln <= end; ln += 1) {
            const line = view.state.doc.line(ln);
            builder.add(line.from, line.from, lineMark);
          }
        }
        this.decorations = builder.finish();
      }
    },
    { decorations: (v) => v.decorations },
  );
}

export default function CodeMirrorToolEditor({
  value,
  mode,
  systemPromptKeywordConflict,
  strictToolsRequired,
  maxAllowedToolsPerAgent,
  forbiddenRoleTools,
  focusedLines,
  onChange,
}: CodeMirrorToolEditorProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const initialValueRef = useRef(value);
  initialValueRef.current = value;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const focusStart = focusedLines?.startLine ?? null;
  const focusEnd = focusedLines?.endLine ?? null;

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const toolLinter = linter((view) => {
      const text = view.state.doc.toString();
      const items = lintToolCatalogJson(text, {
        mode,
        strictToolsRequired,
        systemPromptKeywordConflict,
        maxAllowedToolsPerAgent,
        forbiddenRoleTools,
      });
      const diags: Diagnostic[] = items.map((d) => {
        const lineNum = Math.max(1, Math.min(d.line, view.state.doc.lines));
        const line = view.state.doc.line(lineNum);
        return {
          from: line.from,
          to: Math.max(line.from + 1, line.to),
          severity: d.severity,
          message: `[${d.code}] ${d.message}`,
        };
      });
      return diags;
    });

    const activeFocus =
      focusStart !== null && focusEnd !== null
        ? { startLine: focusStart, endLine: focusEnd }
        : null;

    const state = EditorState.create({
      doc: initialValueRef.current,
      extensions: [
        lineNumbers(),
        json(),
        lintGutter(),
        toolLinter,
        obsidianTheme,
        buildFocusLinePlugin(activeFocus),
        EditorView.contentAttributes.of({
          "aria-label": "Tool definitions JSON editor",
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent: container });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, [
    focusStart,
    focusEnd,
    mode,
    strictToolsRequired,
    systemPromptKeywordConflict,
    maxAllowedToolsPerAgent,
    forbiddenRoleTools,
  ]);

  // Synchronize external preset/reset updates into the live editor buffer
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  return (
    <div
      ref={hostRef}
      data-testid="codemirror-tool-editor"
      className="min-w-0 overflow-hidden rounded-[var(--radius-sm)]"
    />
  );
}
