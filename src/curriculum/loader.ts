import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  type AssessmentItemPublic,
  AssessmentItemPublicSchema,
  type LessonMeta,
  LessonMetaSchema,
  type LessonPublic,
  LessonPublicSchema,
  type RuntimeNote,
  RuntimeNoteSchema,
  type TopicPublic,
  TopicPublicSchema,
  type WidgetConfig,
  WidgetConfigSchema,
} from "@/curriculum/schema";
import { type WidgetRefTarget, WidgetRefTargetSchema } from "@/widgets/contract";

export interface LoadedItemSource<T> {
  readonly filePath: string;
  readonly items: readonly T[];
}

export interface PublicCurriculumDataset {
  readonly rootDir: string;
  readonly topics: readonly TopicPublic[];
  readonly lessons: readonly LessonPublic[];
  readonly items: readonly AssessmentItemPublic[];
  readonly itemFiles: readonly LoadedItemSource<AssessmentItemPublic>[];
}

export function computeContentHash(payload: unknown): string {
  const canonical = JSON.stringify(payload);
  return createHash("sha256").update(canonical).digest("hex");
}

function listTsFilesRecursive(dirPath: string): string[] {
  if (!fs.existsSync(dirPath)) {
    return [];
  }
  const results: string[] = [];
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...listTsFilesRecursive(full));
    } else if (entry.isFile() && entry.name.endsWith(".ts") && !entry.name.endsWith(".d.ts")) {
      results.push(full);
    }
  }
  return results;
}

/**
 * Extracts `<WidgetRef ... />` or `<WidgetRef ...>...</WidgetRef>` inline JSX targets
 * from Lesson MDX prose for static verification against `widget.config.ts`.
 */
export function extractWidgetRefsFromMdx(mdx: string): WidgetRefTarget[] {
  const targets: WidgetRefTarget[] = [];
  const tagRegex = /<WidgetRef\b([^>]*?)(?:\/>|>([\s\S]*?)<\/WidgetRef>)/g;

  for (const match of mdx.matchAll(tagRegex)) {
    const attrsRaw = match[1] ?? "";
    const innerLabel = match[2]?.trim();

    const getStringAttr = (name: string): string | undefined => {
      const m = attrsRaw.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`));
      return m?.[1] ?? m?.[2];
    };

    const getNumberAttr = (name: string): number | undefined => {
      const m = attrsRaw.match(new RegExp(`\\b${name}\\s*=\\s*\\{\\s*(-?\\d+)\\s*\\}`));
      if (!m?.[1]) {
        return undefined;
      }
      return Number.parseInt(m[1], 10);
    };

    const kind = getStringAttr("kind");
    const label =
      getStringAttr("label") ?? (innerLabel && innerLabel.length > 0 ? innerLabel : undefined);

    let candidate: unknown;
    if (kind === "node") {
      candidate = { kind: "node", id: getStringAttr("id"), ...(label ? { label } : {}) };
    } else if (kind === "lines") {
      candidate = {
        kind: "lines",
        fileId: getStringAttr("fileId"),
        startLine: getNumberAttr("startLine"),
        endLine: getNumberAttr("endLine"),
        ...(label ? { label } : {}),
      };
    } else if (kind === "step") {
      candidate = {
        kind: "step",
        stepIndex: getNumberAttr("stepIndex"),
        ...(label ? { label } : {}),
      };
    } else if (kind === "preset") {
      candidate = {
        kind: "preset",
        presetId: getStringAttr("presetId"),
        ...(label ? { label } : {}),
      };
    } else {
      throw new Error(
        `Unsupported or missing <WidgetRef kind="..."> attribute in MDX: <WidgetRef${attrsRaw}>`,
      );
    }

    const parsed = WidgetRefTargetSchema.safeParse(candidate);
    if (!parsed.success) {
      throw new Error(`Invalid <WidgetRef${attrsRaw}> target in MDX: ${parsed.error.message}`);
    }
    targets.push(parsed.data);
  }

  return targets;
}

async function importTsModule(filePath: string): Promise<Record<string, unknown>> {
  const url = pathToFileURL(filePath).href;
  return (await import(url)) as Record<string, unknown>;
}

/**
 * Loads all client-safe public curriculum artifacts from `src/curriculum/public/`.
 * Never touches `src/curriculum/keys/`.
 */
export async function loadPublicCurriculum(
  curriculumRootDir = path.resolve(process.cwd(), "src/curriculum"),
): Promise<PublicCurriculumDataset> {
  const publicDir = path.join(curriculumRootDir, "public");

  // 1. Topics
  const topicFiles = listTsFilesRecursive(path.join(publicDir, "topics"));
  const topics: TopicPublic[] = [];
  for (const filePath of topicFiles) {
    const mod = await importTsModule(filePath);
    const parsed = TopicPublicSchema.parse(mod.topic);
    topics.push(parsed);
  }
  topics.sort((a, b) => a.sortOrder - b.sortOrder);

  // 2. Lessons (each directory containing meta.ts)
  const lessonsDir = path.join(publicDir, "lessons");
  const metaFiles = listTsFilesRecursive(lessonsDir).filter(
    (filePath) => path.basename(filePath) === "meta.ts",
  );
  const lessons: LessonPublic[] = [];

  for (const metaPath of metaFiles) {
    const lessonDir = path.dirname(metaPath);
    const widgetConfigPath = path.join(lessonDir, "widget.config.ts");
    const runtimeNotesPath = path.join(lessonDir, "runtime-notes.ts");
    const lessonMdxPath = path.join(lessonDir, "lesson.mdx");
    const simplerViewMdxPath = path.join(lessonDir, "simpler-view.mdx");

    const metaMod = await importTsModule(metaPath);
    const meta: LessonMeta = LessonMetaSchema.parse(metaMod.lessonMeta);

    const widgetMod = await importTsModule(widgetConfigPath);
    const widgetConfig: WidgetConfig = WidgetConfigSchema.parse(widgetMod.widgetConfig);

    const notesMod = await importTsModule(runtimeNotesPath);
    const rawNotes = notesMod.runtimeNotes;
    if (!Array.isArray(rawNotes)) {
      throw new Error(`Expected runtimeNotes array export in ${runtimeNotesPath}`);
    }
    const runtimeNotes: RuntimeNote[] = rawNotes.map((entry) => RuntimeNoteSchema.parse(entry));

    const lessonMdx = fs.readFileSync(lessonMdxPath, "utf8");
    const simplerViewMdx = fs.readFileSync(simplerViewMdxPath, "utf8");
    const widgetRefTargets = extractWidgetRefsFromMdx(lessonMdx);

    const lesson = LessonPublicSchema.parse({
      ...meta,
      widgetConfig,
      lessonMdx,
      simplerViewMdx,
      runtimeNotes,
      widgetRefTargets,
    });
    lessons.push(lesson);
  }

  lessons.sort((a, b) => {
    const topicCompare = a.topicId.localeCompare(b.topicId);
    return topicCompare !== 0 ? topicCompare : a.sortOrder - b.sortOrder;
  });

  // 3. Public Assessment Items (tests, drills, mocks)
  const itemFilePaths = listTsFilesRecursive(path.join(publicDir, "items"));
  const items: AssessmentItemPublic[] = [];
  const itemFiles: LoadedItemSource<AssessmentItemPublic>[] = [];

  for (const filePath of itemFilePaths) {
    const mod = await importTsModule(filePath);
    const rawItems = mod.publicItems;
    if (!Array.isArray(rawItems)) {
      throw new Error(`Expected publicItems array export in ${filePath}`);
    }
    const parsedFileItems = rawItems.map((entry) => AssessmentItemPublicSchema.parse(entry));
    itemFiles.push({ filePath, items: parsedFileItems });
    items.push(...parsedFileItems);
  }

  return {
    rootDir: curriculumRootDir,
    topics,
    lessons,
    items,
    itemFiles,
  };
}
