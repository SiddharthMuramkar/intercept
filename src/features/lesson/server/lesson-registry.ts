import type { MDXProps } from "mdx/types";
import type { ComponentType } from "react";
import Lesson11Prose from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/lesson.mdx";
import { lessonMeta as lesson11Meta } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/meta";
import { runtimeNotes as lesson11RuntimeNotes } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/runtime-notes";
import Lesson11SimplerProse from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/simpler-view.mdx";
import { widgetConfig as lesson11WidgetConfig } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/widget.config";
import Lesson41Prose from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-1/lesson.mdx";
import { lessonMeta as lesson41Meta } from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-1/meta";
import { runtimeNotes as lesson41RuntimeNotes } from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-1/runtime-notes";
import Lesson41SimplerProse from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-1/simpler-view.mdx";
import { widgetConfig as lesson41WidgetConfig } from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-1/widget.config";
import Lesson42Prose from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-2/lesson.mdx";
import { lessonMeta as lesson42Meta } from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-2/meta";
import { runtimeNotes as lesson42RuntimeNotes } from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-2/runtime-notes";
import Lesson42SimplerProse from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-2/simpler-view.mdx";
import { widgetConfig as lesson42WidgetConfig } from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-2/widget.config";
import Lesson43Prose from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-3/lesson.mdx";
import { lessonMeta as lesson43Meta } from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-3/meta";
import { runtimeNotes as lesson43RuntimeNotes } from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-3/runtime-notes";
import Lesson43SimplerProse from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-3/simpler-view.mdx";
import { widgetConfig as lesson43WidgetConfig } from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-3/widget.config";
import Lesson44Prose from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-4/lesson.mdx";
import { lessonMeta as lesson44Meta } from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-4/meta";
import { runtimeNotes as lesson44RuntimeNotes } from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-4/runtime-notes";
import Lesson44SimplerProse from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-4/simpler-view.mdx";
import { widgetConfig as lesson44WidgetConfig } from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-4/widget.config";
import Lesson45Prose from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-5/lesson.mdx";
import { lessonMeta as lesson45Meta } from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-5/meta";
import { runtimeNotes as lesson45RuntimeNotes } from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-5/runtime-notes";
import Lesson45SimplerProse from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-5/simpler-view.mdx";
import { widgetConfig as lesson45WidgetConfig } from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-5/widget.config";
import Lesson46Prose from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-6/lesson.mdx";
import { lessonMeta as lesson46Meta } from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-6/meta";
import { runtimeNotes as lesson46RuntimeNotes } from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-6/runtime-notes";
import Lesson46SimplerProse from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-6/simpler-view.mdx";
import { widgetConfig as lesson46WidgetConfig } from "@/curriculum/public/lessons/topic-4-prompt-structured-output/lesson-4-6/widget.config";
import Lesson51Prose from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-1/lesson.mdx";
import { lessonMeta as lesson51Meta } from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-1/meta";
import { runtimeNotes as lesson51RuntimeNotes } from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-1/runtime-notes";
import Lesson51SimplerProse from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-1/simpler-view.mdx";
import { widgetConfig as lesson51WidgetConfig } from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-1/widget.config";
import Lesson52Prose from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-2/lesson.mdx";
import { lessonMeta as lesson52Meta } from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-2/meta";
import { runtimeNotes as lesson52RuntimeNotes } from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-2/runtime-notes";
import Lesson52SimplerProse from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-2/simpler-view.mdx";
import { widgetConfig as lesson52WidgetConfig } from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-2/widget.config";
import Lesson53Prose from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-3/lesson.mdx";
import { lessonMeta as lesson53Meta } from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-3/meta";
import { runtimeNotes as lesson53RuntimeNotes } from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-3/runtime-notes";
import Lesson53SimplerProse from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-3/simpler-view.mdx";
import { widgetConfig as lesson53WidgetConfig } from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-3/widget.config";
import Lesson54Prose from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-4/lesson.mdx";
import { lessonMeta as lesson54Meta } from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-4/meta";
import { runtimeNotes as lesson54RuntimeNotes } from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-4/runtime-notes";
import Lesson54SimplerProse from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-4/simpler-view.mdx";
import { widgetConfig as lesson54WidgetConfig } from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-4/widget.config";
import Lesson55Prose from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-5/lesson.mdx";
import { lessonMeta as lesson55Meta } from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-5/meta";
import { runtimeNotes as lesson55RuntimeNotes } from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-5/runtime-notes";
import Lesson55SimplerProse from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-5/simpler-view.mdx";
import { widgetConfig as lesson55WidgetConfig } from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-5/widget.config";
import Lesson56Prose from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-6/lesson.mdx";
import { lessonMeta as lesson56Meta } from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-6/meta";
import { runtimeNotes as lesson56RuntimeNotes } from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-6/runtime-notes";
import Lesson56SimplerProse from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-6/simpler-view.mdx";
import { widgetConfig as lesson56WidgetConfig } from "@/curriculum/public/lessons/topic-5-context-reliability/lesson-5-6/widget.config";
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
  [lesson41Meta.lessonId]: register({
    meta: lesson41Meta,
    widgetConfig: lesson41WidgetConfig,
    runtimeNotes: lesson41RuntimeNotes,
    Prose: Lesson41Prose,
    SimplerProse: Lesson41SimplerProse,
  }),
  [lesson42Meta.lessonId]: register({
    meta: lesson42Meta,
    widgetConfig: lesson42WidgetConfig,
    runtimeNotes: lesson42RuntimeNotes,
    Prose: Lesson42Prose,
    SimplerProse: Lesson42SimplerProse,
  }),
  [lesson43Meta.lessonId]: register({
    meta: lesson43Meta,
    widgetConfig: lesson43WidgetConfig,
    runtimeNotes: lesson43RuntimeNotes,
    Prose: Lesson43Prose,
    SimplerProse: Lesson43SimplerProse,
  }),
  [lesson44Meta.lessonId]: register({
    meta: lesson44Meta,
    widgetConfig: lesson44WidgetConfig,
    runtimeNotes: lesson44RuntimeNotes,
    Prose: Lesson44Prose,
    SimplerProse: Lesson44SimplerProse,
  }),
  [lesson45Meta.lessonId]: register({
    meta: lesson45Meta,
    widgetConfig: lesson45WidgetConfig,
    runtimeNotes: lesson45RuntimeNotes,
    Prose: Lesson45Prose,
    SimplerProse: Lesson45SimplerProse,
  }),
  [lesson46Meta.lessonId]: register({
    meta: lesson46Meta,
    widgetConfig: lesson46WidgetConfig,
    runtimeNotes: lesson46RuntimeNotes,
    Prose: Lesson46Prose,
    SimplerProse: Lesson46SimplerProse,
  }),
  [lesson51Meta.lessonId]: register({
    meta: lesson51Meta,
    widgetConfig: lesson51WidgetConfig,
    runtimeNotes: lesson51RuntimeNotes,
    Prose: Lesson51Prose,
    SimplerProse: Lesson51SimplerProse,
  }),
  [lesson52Meta.lessonId]: register({
    meta: lesson52Meta,
    widgetConfig: lesson52WidgetConfig,
    runtimeNotes: lesson52RuntimeNotes,
    Prose: Lesson52Prose,
    SimplerProse: Lesson52SimplerProse,
  }),
  [lesson53Meta.lessonId]: register({
    meta: lesson53Meta,
    widgetConfig: lesson53WidgetConfig,
    runtimeNotes: lesson53RuntimeNotes,
    Prose: Lesson53Prose,
    SimplerProse: Lesson53SimplerProse,
  }),
  [lesson54Meta.lessonId]: register({
    meta: lesson54Meta,
    widgetConfig: lesson54WidgetConfig,
    runtimeNotes: lesson54RuntimeNotes,
    Prose: Lesson54Prose,
    SimplerProse: Lesson54SimplerProse,
  }),
  [lesson55Meta.lessonId]: register({
    meta: lesson55Meta,
    widgetConfig: lesson55WidgetConfig,
    runtimeNotes: lesson55RuntimeNotes,
    Prose: Lesson55Prose,
    SimplerProse: Lesson55SimplerProse,
  }),
  [lesson56Meta.lessonId]: register({
    meta: lesson56Meta,
    widgetConfig: lesson56WidgetConfig,
    runtimeNotes: lesson56RuntimeNotes,
    Prose: Lesson56Prose,
    SimplerProse: Lesson56SimplerProse,
  }),
};

export function getRegisteredLesson(lessonId: string): RegisteredLesson | null {
  return Object.hasOwn(LESSONS, lessonId) ? (LESSONS[lessonId] ?? null) : null;
}

export function hasRegisteredLesson(lessonId: string): boolean {
  return Object.hasOwn(LESSONS, lessonId);
}
