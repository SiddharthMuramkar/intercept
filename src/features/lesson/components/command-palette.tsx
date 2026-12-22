"use client";

import { Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { PaletteCommand } from "@/features/lesson/commands";
import { useLessonStore } from "@/features/lesson/context";

/** ⌘K command palette: accessible dialog with a combobox filter and a listbox of commands. */
export function CommandPalette({ commands }: { commands: readonly PaletteCommand[] }) {
  const open = useLessonStore((s) => s.paletteOpen);
  const close = useLessonStore((s) => s.closePalette);
  if (!open) {
    return null;
  }
  return <PaletteDialog commands={commands} onClose={close} />;
}

function PaletteDialog({
  commands,
  onClose,
}: {
  commands: readonly PaletteCommand[];
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const listId = useId();

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle ? commands.filter((c) => c.label.toLowerCase().includes(needle)) : commands;
  }, [commands, query]);
  const activeIndex = Math.min(active, Math.max(filtered.length - 1, 0));

  useEffect(() => {
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    inputRef.current?.focus();
    return () => returnFocusRef.current?.focus?.();
  }, []);

  const execute = (command: PaletteCommand | undefined) => {
    if (!command) {
      return;
    }
    onClose();
    command.run();
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((activeIndex + 1) % Math.max(filtered.length, 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((activeIndex - 1 + filtered.length) % Math.max(filtered.length, 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      execute(filtered[activeIndex]);
    } else if (event.key === "Tab") {
      // Focus trap: the input is the only tab stop inside the dialog.
      event.preventDefault();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-[15vh]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        data-testid="command-palette"
        className="w-full max-w-md overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-interactive)] bg-[var(--bg-elevated)] shadow-2xl"
      >
        <div className="flex items-center gap-2 border-b border-[var(--border-default)] px-3">
          <Search className="h-4 w-4 text-[var(--ink-muted)]" aria-hidden="true" />
          <input
            ref={inputRef}
            data-testid="palette-input"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={
              filtered[activeIndex] ? `${listId}-${filtered[activeIndex].id}` : undefined
            }
            aria-label="Search commands"
            placeholder="Type a command…"
            value={query}
            onChange={(event) => {
              setQuery(event.currentTarget.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            className="min-h-[44px] w-full bg-transparent text-sm text-[var(--ink-primary)] outline-none placeholder:text-[var(--ink-muted)]"
          />
        </div>
        <div
          id={listId}
          role="listbox"
          aria-label="Commands"
          className="max-h-[50vh] overflow-y-auto p-1"
        >
          {filtered.length === 0 ? (
            <div className="px-3 py-2 text-sm text-[var(--ink-muted)]">No matching commands</div>
          ) : (
            filtered.map((command, index) => (
              <div
                key={command.id}
                id={`${listId}-${command.id}`}
                role="option"
                tabIndex={-1}
                aria-selected={index === activeIndex}
                data-testid={`palette-command-${command.id}`}
                onMouseEnter={() => setActive(index)}
                onClick={() => execute(command)}
                onKeyDown={undefined}
                className={`flex min-h-[36px] cursor-pointer items-center justify-between gap-3 rounded-[var(--radius-sm)] px-3 text-sm ${
                  index === activeIndex
                    ? "bg-[var(--bg-surface)] text-[var(--ink-primary)]"
                    : "text-[var(--ink-secondary)]"
                }`}
              >
                <span>{command.label}</span>
                {command.shortcut ? (
                  <kbd className="font-metrics rounded-[var(--radius-sm)] border border-[var(--border-default)] px-1.5 text-[11px] text-[var(--ink-muted)]">
                    {command.shortcut}
                  </kbd>
                ) : null}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
