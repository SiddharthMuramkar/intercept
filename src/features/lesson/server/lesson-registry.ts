import type { MDXProps } from "mdx/types";
import type { ComponentType } from "react";
import Lesson11Prose from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/lesson.mdx";
import { lessonMeta as lesson11Meta } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/meta";
import { runtimeNotes as lesson11RuntimeNotes } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/runtime-notes";
import Lesson11SimplerProse from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/simpler-view.mdx";
import { widgetConfig as lesson11WidgetConfig } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/widget.config";
import {
  type LessonMeta,
  LessonMetaSchema,
  type RuntimeNote,
  RuntimeNoteSchema,
  type WidgetConfig,
  WidgetConfigSchema,
} from "@/curriculum/schema";

/**
 * Static module registry for Lessons rendered by the workspace. Next's bundler cannot
 * import `lesson.mdx` dynamically from the curriculum loader, so each Lesson with a
 * shipped Widget is registered here; the CLI verifier remains the source of truth.
 */
export interface RegisteredLesson {
  readonly meta: LessonMeta;
  readonly widgetConfig: WidgetConfig;
  readonly runtimeNotes: readonly RuntimeNote[];
  readonly Prose: ComponentType<MDXProps>;
  readonly SimplerProse: ComponentType<MDXProps>;
}

function register(entry: {
  meta: unknown;
  widgetConfig: unknown;
  runtimeNotes: readonly unknown[];
  Prose: ComponentType<MDXProps>;
  SimplerProse: ComponentType<MDXProps>;
}): RegisteredLesson {
  return {
    meta: LessonMetaSchema.parse(entry.meta),
    widgetConfig: WidgetConfigSchema.parse(entry.widgetConfig),
    runtimeNotes: entry.runtimeNotes.map((note) => RuntimeNoteSchema.parse(note)),
    Prose: entry.Prose,
    SimplerProse: entry.SimplerProse,
  };
}

const LESSONS: Readonly<Record<string, RegisteredLesson>> = {
  [lesson11Meta.lessonId]: register({
    meta: lesson11Meta,
    widgetConfig: lesson11WidgetConfig,
    runtimeNotes: lesson11RuntimeNotes,
    Prose: Lesson11Prose,
    SimplerProse: Lesson11SimplerProse,
  }),
};

export function getRegisteredLesson(lessonId: string): RegisteredLesson | null {
  return Object.hasOwn(LESSONS, lessonId) ? (LESSONS[lessonId] ?? null) : null;
}

export function hasRegisteredLesson(lessonId: string): boolean {
  return Object.hasOwn(LESSONS, lessonId);
}
