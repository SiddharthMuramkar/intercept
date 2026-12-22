import { describe, expect, it } from "vitest";
import { resolveShortcut, type ShortcutEventLike } from "@/features/lesson/keyboard";

function key(partial: Partial<ShortcutEventLike> & { key: string }): ShortcutEventLike {
  return {
    shiftKey: false,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    target: { tag: "body" },
    ...partial,
  };
}

describe("lesson workspace keyboard map", () => {
  it.each([
    [key({ key: "k", metaKey: true }), "openPalette"],
    [key({ key: "k", ctrlKey: true }), "openPalette"],
    [key({ key: "\\", metaKey: true }), "toggleTutor"],
    [key({ key: "F6" }), "focusNextPane"],
    [key({ key: "F6", shiftKey: true }), "focusPreviousPane"],
    [key({ key: "[" }), "previousStep"],
    [key({ key: "]" }), "nextStep"],
    [key({ key: " " }), "togglePlay"],
    [key({ key: "r" }), "resetWidget"],
    [key({ key: "R", shiftKey: true }), "resetWidget"],
    [key({ key: "?", shiftKey: true }), "dontUnderstand"],
    [key({ key: "Escape" }), "dismiss"],
  ] as const)("maps %j to %s", (event, expected) => {
    expect(resolveShortcut(event)).toBe(expected);
  });

  it("leaves typing alone: bare-key shortcuts are ignored inside text fields", () => {
    for (const tag of ["input", "textarea", "select"]) {
      expect(resolveShortcut(key({ key: "r", target: { tag } }))).toBeNull();
      expect(resolveShortcut(key({ key: "[", target: { tag } }))).toBeNull();
      expect(resolveShortcut(key({ key: "?", shiftKey: true, target: { tag } }))).toBeNull();
    }
    expect(
      resolveShortcut(key({ key: "r", target: { tag: "div", isContentEditable: true } })),
    ).toBeNull();
  });

  it("global chords still work while typing, and Escape always dismisses", () => {
    expect(resolveShortcut(key({ key: "k", metaKey: true, target: { tag: "input" } }))).toBe(
      "openPalette",
    );
    expect(resolveShortcut(key({ key: "\\", ctrlKey: true, target: { tag: "textarea" } }))).toBe(
      "toggleTutor",
    );
    expect(resolveShortcut(key({ key: "Escape", target: { tag: "input" } }))).toBe("dismiss");
  });

  it("does not hijack Space (or Enter) on focused buttons, links, tabs and separators", () => {
    for (const target of [
      { tag: "button" },
      { tag: "a" },
      { tag: "div", role: "button" },
      { tag: "div", role: "tab" },
      { tag: "div", role: "separator" },
      { tag: "summary" },
    ]) {
      expect(resolveShortcut(key({ key: " ", target }))).toBeNull();
    }
  });

  it("allows Space on the step scrubber (a range input) so Space scrubs/plays", () => {
    expect(resolveShortcut(key({ key: " ", target: { tag: "input", type: "range" } }))).toBe(
      "togglePlay",
    );
    expect(resolveShortcut(key({ key: "]", target: { tag: "input", type: "range" } }))).toBe(
      "nextStep",
    );
  });

  it("ignores unrelated keys and modified bare keys (browser shortcuts stay intact)", () => {
    expect(resolveShortcut(key({ key: "a" }))).toBeNull();
    expect(resolveShortcut(key({ key: "r", metaKey: true }))).toBeNull();
    expect(resolveShortcut(key({ key: "[", altKey: true }))).toBeNull();
  });
});
