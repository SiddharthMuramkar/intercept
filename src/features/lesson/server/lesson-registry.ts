import type { MDXProps } from "mdx/types";
import type { ComponentType } from "react";
import Lesson11Prose from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/lesson.mdx";
import { lessonMeta as lesson11Meta } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/meta";
import { runtimeNotes as lesson11RuntimeNotes } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/runtime-notes";
import Lesson11SimplerProse from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/simpler-view.mdx";
import { widgetConfig as lesson11WidgetConfig } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/widget.config";
import Lesson21Prose from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-1/lesson.mdx";
import { lessonMeta as lesson21Meta } from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-1/meta";
import { runtimeNotes as lesson21RuntimeNotes } from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-1/runtime-notes";
import Lesson21SimplerProse from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-1/simpler-view.mdx";
import { widgetConfig as lesson21WidgetConfig } from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-1/widget.config";
import Lesson22Prose from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-2/lesson.mdx";
import { lessonMeta as lesson22Meta } from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-2/meta";
import { runtimeNotes as lesson22RuntimeNotes } from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-2/runtime-notes";
import Lesson22SimplerProse from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-2/simpler-view.mdx";
import { widgetConfig as lesson22WidgetConfig } from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-2/widget.config";
import Lesson23Prose from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-3/lesson.mdx";
import { lessonMeta as lesson23Meta } from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-3/meta";
import { runtimeNotes as lesson23RuntimeNotes } from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-3/runtime-notes";
import Lesson23SimplerProse from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-3/simpler-view.mdx";
import { widgetConfig as lesson23WidgetConfig } from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-3/widget.config";
import Lesson24Prose from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-4/lesson.mdx";
import { lessonMeta as lesson24Meta } from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-4/meta";
import { runtimeNotes as lesson24RuntimeNotes } from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-4/runtime-notes";
import Lesson24SimplerProse from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-4/simpler-view.mdx";
import { widgetConfig as lesson24WidgetConfig } from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-4/widget.config";
import Lesson25Prose from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-5/lesson.mdx";
import { lessonMeta as lesson25Meta } from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-5/meta";
import { runtimeNotes as lesson25RuntimeNotes } from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-5/runtime-notes";
import Lesson25SimplerProse from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-5/simpler-view.mdx";
import { widgetConfig as lesson25WidgetConfig } from "@/curriculum/public/lessons/topic-2-tool-design-mcp/lesson-2-5/widget.config";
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
  [lesson21Meta.lessonId]: register({
    meta: lesson21Meta,
    widgetConfig: lesson21WidgetConfig,
    runtimeNotes: lesson21RuntimeNotes,
    Prose: Lesson21Prose,
    SimplerProse: Lesson21SimplerProse,
  }),
  [lesson22Meta.lessonId]: register({
    meta: lesson22Meta,
    widgetConfig: lesson22WidgetConfig,
    runtimeNotes: lesson22RuntimeNotes,
    Prose: Lesson22Prose,
    SimplerProse: Lesson22SimplerProse,
  }),
  [lesson23Meta.lessonId]: register({
    meta: lesson23Meta,
    widgetConfig: lesson23WidgetConfig,
    runtimeNotes: lesson23RuntimeNotes,
    Prose: Lesson23Prose,
    SimplerProse: Lesson23SimplerProse,
  }),
  [lesson24Meta.lessonId]: register({
    meta: lesson24Meta,
    widgetConfig: lesson24WidgetConfig,
    runtimeNotes: lesson24RuntimeNotes,
    Prose: Lesson24Prose,
    SimplerProse: Lesson24SimplerProse,
  }),
  [lesson25Meta.lessonId]: register({
    meta: lesson25Meta,
    widgetConfig: lesson25WidgetConfig,
    runtimeNotes: lesson25RuntimeNotes,
    Prose: Lesson25Prose,
    SimplerProse: Lesson25SimplerProse,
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
};

export function getRegisteredLesson(lessonId: string): RegisteredLesson | null {
  return Object.hasOwn(LESSONS, lessonId) ? (LESSONS[lessonId] ?? null) : null;
}

export function hasRegisteredLesson(lessonId: string): boolean {
  return Object.hasOwn(LESSONS, lessonId);
}
