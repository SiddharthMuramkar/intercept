/**
 * Lesson workspace layout helpers (ADR-0001 / spec §4).
 *
 * The desktop split is persisted in a cookie so the server can render the exact
 * proportions on first paint (no layout jump on reload).
 */

export const LESSON_LAYOUT_COOKIE = "intercept-lesson-layout";
export const LESSON_LAYOUT_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export interface LessonLayout {
  readonly widget: number;
  readonly lesson: number;
}

export const DEFAULT_LESSON_LAYOUT: LessonLayout = { widget: 55, lesson: 45 };
export const MIN_PANE_PERCENT = 30;
export const MAX_PANE_PERCENT = 75;

export type ViewportMode = "desktop" | "tablet" | "mobile";

export const DESKTOP_MIN_WIDTH = 1024;
export const TABLET_MIN_WIDTH = 768;

export function getViewportMode(width: number): ViewportMode {
  if (width >= DESKTOP_MIN_WIDTH) {
    return "desktop";
  }
  if (width >= TABLET_MIN_WIDTH) {
    return "tablet";
  }
  return "mobile";
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function normalizeLayout(layout: LessonLayout): LessonLayout {
  const widget = round2(layout.widget);
  return { widget, lesson: round2(100 - widget) };
}

function isValidLayout(value: unknown): value is LessonLayout {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const { widget, lesson } = value as Record<string, unknown>;
  if (typeof widget !== "number" || typeof lesson !== "number") {
    return false;
  }
  if (!Number.isFinite(widget) || !Number.isFinite(lesson)) {
    return false;
  }
  if (Math.abs(widget + lesson - 100) > 0.5) {
    return false;
  }
  return (
    widget >= MIN_PANE_PERCENT &&
    widget <= MAX_PANE_PERCENT &&
    lesson >= 100 - MAX_PANE_PERCENT &&
    lesson <= 100 - MIN_PANE_PERCENT
  );
}

/** Parses the raw (URL-encoded JSON) cookie value; any corruption yields the default. */
export function parseLayoutCookie(raw: string | undefined): LessonLayout {
  if (!raw) {
    return DEFAULT_LESSON_LAYOUT;
  }
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(raw));
    return isValidLayout(parsed) ? normalizeLayout(parsed) : DEFAULT_LESSON_LAYOUT;
  } catch {
    return DEFAULT_LESSON_LAYOUT;
  }
}

/** Builds a full `document.cookie` assignment string for the layout. */
export function serializeLayoutCookie(layout: LessonLayout): string {
  const normalized = normalizeLayout(layout);
  const value = encodeURIComponent(JSON.stringify(normalized));
  return `${LESSON_LAYOUT_COOKIE}=${value}; Path=/; Max-Age=${LESSON_LAYOUT_MAX_AGE_SECONDS}; SameSite=Lax`;
}
