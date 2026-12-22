import { describe, expect, it } from "vitest";
import {
  DEFAULT_LESSON_LAYOUT,
  getViewportMode,
  LESSON_LAYOUT_COOKIE,
  parseLayoutCookie,
  serializeLayoutCookie,
} from "@/features/lesson/layout";

describe("lesson workspace layout persistence", () => {
  it("defaults to a 55/45 Widget/Lesson split when no cookie is present", () => {
    expect(DEFAULT_LESSON_LAYOUT).toEqual({ widget: 55, lesson: 45 });
    expect(parseLayoutCookie(undefined)).toEqual({ widget: 55, lesson: 45 });
  });

  it("round-trips a resized layout through the cookie value", () => {
    const cookie = serializeLayoutCookie({ widget: 62.5, lesson: 37.5 });
    expect(cookie.startsWith(`${LESSON_LAYOUT_COOKIE}=`)).toBe(true);
    expect(cookie).toContain("Path=/");
    expect(cookie).toContain("SameSite=Lax");
    const value = cookie.split(";")[0]?.split("=").slice(1).join("=");
    expect(parseLayoutCookie(value)).toEqual({ widget: 62.5, lesson: 37.5 });
  });

  it.each([
    ["garbage", "not-json"],
    ["wrong keys", encodeURIComponent('{"a":1,"b":2}')],
    ["sum != 100", encodeURIComponent('{"widget":10,"lesson":10}')],
    ["too narrow widget", encodeURIComponent('{"widget":5,"lesson":95}')],
    ["too wide widget", encodeURIComponent('{"widget":95,"lesson":5}')],
    ["non-numbers", encodeURIComponent('{"widget":"55","lesson":"45"}')],
  ])("falls back to the default for a corrupt cookie (%s)", (_label, raw) => {
    expect(parseLayoutCookie(raw)).toEqual(DEFAULT_LESSON_LAYOUT);
  });

  it("rounds persisted sizes so SSR and client agree on exact percentages", () => {
    const cookie = serializeLayoutCookie({ widget: 61.123456, lesson: 38.876544 });
    const value = cookie.split(";")[0]?.split("=").slice(1).join("=");
    expect(parseLayoutCookie(value)).toEqual({ widget: 61.12, lesson: 38.88 });
  });

  it.each([
    [1440, "desktop"],
    [1024, "desktop"],
    [1023, "tablet"],
    [768, "tablet"],
    [767, "mobile"],
    [390, "mobile"],
  ] as const)("classifies a %ipx viewport as %s", (width, mode) => {
    expect(getViewportMode(width)).toBe(mode);
  });
});
