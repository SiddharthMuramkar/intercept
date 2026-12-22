import type { MDXProps } from "mdx/types";
import type { ComponentType } from "react";
import Lesson11Prose from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/lesson.mdx";
import { lessonMeta as lesson11Meta } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/meta";
import { runtimeNotes as lesson11RuntimeNotes } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/runtime-notes";
import Lesson11SimplerProse from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/simpler-view.mdx";
import { widgetConfig as lesson11WidgetConfig } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/widget.config";
import Lesson12Prose from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-2/lesson.mdx";
import { lessonMeta as lesson12Meta } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-2/meta";
import { runtimeNotes as lesson12RuntimeNotes } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-2/runtime-notes";
import Lesson12SimplerProse from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-2/simpler-view.mdx";
import { widgetConfig as lesson12WidgetConfig } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-2/widget.config";
import Lesson13Prose from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-3/lesson.mdx";
import { lessonMeta as lesson13Meta } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-3/meta";
import { runtimeNotes as lesson13RuntimeNotes } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-3/runtime-notes";
import Lesson13SimplerProse from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-3/simpler-view.mdx";
import { widgetConfig as lesson13WidgetConfig } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-3/widget.config";
import Lesson14Prose from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-4/lesson.mdx";
import { lessonMeta as lesson14Meta } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-4/meta";
import { runtimeNotes as lesson14RuntimeNotes } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-4/runtime-notes";
import Lesson14SimplerProse from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-4/simpler-view.mdx";
import { widgetConfig as lesson14WidgetConfig } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-4/widget.config";
import Lesson15Prose from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-5/lesson.mdx";
import { lessonMeta as lesson15Meta } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-5/meta";
import { runtimeNotes as lesson15RuntimeNotes } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-5/runtime-notes";
import Lesson15SimplerProse from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-5/simpler-view.mdx";
import { widgetConfig as lesson15WidgetConfig } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-5/widget.config";
import Lesson16Prose from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-6/lesson.mdx";
import { lessonMeta as lesson16Meta } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-6/meta";
import { runtimeNotes as lesson16RuntimeNotes } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-6/runtime-notes";
import Lesson16SimplerProse from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-6/simpler-view.mdx";
import { widgetConfig as lesson16WidgetConfig } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-6/widget.config";
import Lesson17Prose from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-7/lesson.mdx";
import { lessonMeta as lesson17Meta } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-7/meta";
import { runtimeNotes as lesson17RuntimeNotes } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-7/runtime-notes";
import Lesson17SimplerProse from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-7/simpler-view.mdx";
import { widgetConfig as lesson17WidgetConfig } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-7/widget.config";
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
  [lesson12Meta.lessonId]: register({
    meta: lesson12Meta,
    widgetConfig: lesson12WidgetConfig,
    runtimeNotes: lesson12RuntimeNotes,
    Prose: Lesson12Prose,
    SimplerProse: Lesson12SimplerProse,
  }),
  [lesson13Meta.lessonId]: register({
    meta: lesson13Meta,
    widgetConfig: lesson13WidgetConfig,
    runtimeNotes: lesson13RuntimeNotes,
    Prose: Lesson13Prose,
    SimplerProse: Lesson13SimplerProse,
  }),
  [lesson14Meta.lessonId]: register({
    meta: lesson14Meta,
    widgetConfig: lesson14WidgetConfig,
    runtimeNotes: lesson14RuntimeNotes,
    Prose: Lesson14Prose,
    SimplerProse: Lesson14SimplerProse,
  }),
  [lesson15Meta.lessonId]: register({
    meta: lesson15Meta,
    widgetConfig: lesson15WidgetConfig,
    runtimeNotes: lesson15RuntimeNotes,
    Prose: Lesson15Prose,
    SimplerProse: Lesson15SimplerProse,
  }),
  [lesson16Meta.lessonId]: register({
    meta: lesson16Meta,
    widgetConfig: lesson16WidgetConfig,
    runtimeNotes: lesson16RuntimeNotes,
    Prose: Lesson16Prose,
    SimplerProse: Lesson16SimplerProse,
  }),
  [lesson17Meta.lessonId]: register({
    meta: lesson17Meta,
    widgetConfig: lesson17WidgetConfig,
    runtimeNotes: lesson17RuntimeNotes,
    Prose: Lesson17Prose,
    SimplerProse: Lesson17SimplerProse,
  }),
};

export function getRegisteredLesson(lessonId: string): RegisteredLesson | null {
  return Object.hasOwn(LESSONS, lessonId) ? (LESSONS[lessonId] ?? null) : null;
}

export function hasRegisteredLesson(lessonId: string): boolean {
  return Object.hasOwn(LESSONS, lessonId);
}
