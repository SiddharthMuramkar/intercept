/**
 * Pure keyboard shortcut resolution for the Lesson workspace (WCAG 2.1.4-friendly:
 * bare-key shortcuts never fire while typing or on focused interactive controls).
 */

export type LessonCommandId =
  | "openPalette"
  | "toggleTutor"
  | "focusNextPane"
  | "focusPreviousPane"
  | "previousStep"
  | "nextStep"
  | "togglePlay"
  | "resetWidget"
  | "dontUnderstand"
  | "dismiss";

export interface ShortcutTarget {
  readonly tag: string;
  readonly role?: string | null;
  readonly type?: string | null;
  readonly isContentEditable?: boolean;
}

export interface ShortcutEventLike {
  readonly key: string;
  readonly shiftKey: boolean;
  readonly metaKey: boolean;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly target: ShortcutTarget;
}

const TEXT_ENTRY_TAGS = new Set(["input", "textarea", "select"]);
const NON_TEXT_INPUT_TYPES = new Set(["range", "checkbox", "radio", "button"]);
const SPACE_OWNING_TAGS = new Set(["button", "a", "summary"]);
const SPACE_OWNING_ROLES = new Set([
  "button",
  "tab",
  "link",
  "separator",
  "slider",
  "menuitem",
  "option",
  "switch",
  "checkbox",
]);

function isTextEntry(target: ShortcutTarget): boolean {
  if (target.isContentEditable) {
    return true;
  }
  const tag = target.tag.toLowerCase();
  if (!TEXT_ENTRY_TAGS.has(tag)) {
    return false;
  }
  return !(tag === "input" && target.type && NON_TEXT_INPUT_TYPES.has(target.type));
}

function ownsSpace(target: ShortcutTarget): boolean {
  const tag = target.tag.toLowerCase();
  if (tag === "input" && target.type === "range") {
    return false;
  }
  if (isTextEntry(target)) {
    return true;
  }
  if (tag === "input") {
    return true;
  }
  if (SPACE_OWNING_TAGS.has(tag)) {
    return true;
  }
  return Boolean(target.role && SPACE_OWNING_ROLES.has(target.role));
}

export function resolveShortcut(event: ShortcutEventLike): LessonCommandId | null {
  const { key, shiftKey, metaKey, ctrlKey, altKey, target } = event;
  const chord = metaKey || ctrlKey;

  if (chord && !altKey) {
    if (key.toLowerCase() === "k") {
      return "openPalette";
    }
    if (key === "\\") {
      return "toggleTutor";
    }
    return null;
  }

  if (key === "Escape") {
    return "dismiss";
  }
  if (key === "F6") {
    return shiftKey ? "focusPreviousPane" : "focusNextPane";
  }
  if (altKey || chord) {
    return null;
  }
  if (isTextEntry(target)) {
    return null;
  }

  switch (key) {
    case "[":
      return "previousStep";
    case "]":
      return "nextStep";
    case " ":
      return ownsSpace(target) ? null : "togglePlay";
    case "r":
    case "R":
      return "resetWidget";
    case "?":
      return "dontUnderstand";
    default:
      return null;
  }
}

/** Adapts a DOM event target to the pure `ShortcutTarget` shape. */
export function describeShortcutTarget(el: EventTarget | null): ShortcutTarget {
  if (!(el instanceof HTMLElement)) {
    return { tag: "body" };
  }
  return {
    tag: el.tagName.toLowerCase(),
    role: el.getAttribute("role"),
    type: el instanceof HTMLInputElement ? el.type : null,
    isContentEditable: el.isContentEditable,
  };
}
