import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "dist");
const serverOnlyShim = path.join(root, "scripts", ".server-only-shim.mjs");

function listTsFilesRecursive(dirPath) {
  if (!fs.existsSync(dirPath)) {
    return [];
  }
  const results = [];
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

function toImportSpecifier(absPath) {
  return absPath.replace(/\\/g, "/");
}

function generateBundledCurriculumSource(repoRoot) {
  const curriculumRoot = path.join(repoRoot, "src", "curriculum");
  const publicDir = path.join(curriculumRoot, "public");
  const keysDir = path.join(curriculumRoot, "keys");

  const imports = [
    'import { extractWidgetRefsFromMdx } from "@/curriculum/loader";',
    'import { AssessmentItemKeySchema, AssessmentItemPublicSchema, LessonMetaSchema, LessonPublicSchema, RuntimeNoteSchema, TopicPublicSchema, WidgetConfigSchema } from "@/curriculum/schema";',
  ];

  const topicFiles = listTsFilesRecursive(path.join(publicDir, "topics"));
  const topicEntries = topicFiles.map((filePath, idx) => {
    const ident = `topicMod_${idx}`;
    imports.push(
      `import { topic as ${ident} } from ${JSON.stringify(toImportSpecifier(filePath))};`,
    );
    return ident;
  });

  const metaFiles = listTsFilesRecursive(path.join(publicDir, "lessons")).filter(
    (filePath) => path.basename(filePath) === "meta.ts",
  );
  const lessonEntries = metaFiles.map((metaPath, idx) => {
    const lessonDir = path.dirname(metaPath);
    const metaIdent = `lessonMeta_${idx}`;
    const widgetIdent = `widgetConfig_${idx}`;
    const notesIdent = `runtimeNotes_${idx}`;
    imports.push(
      `import { lessonMeta as ${metaIdent} } from ${JSON.stringify(toImportSpecifier(metaPath))};`,
    );
    imports.push(
      `import { widgetConfig as ${widgetIdent} } from ${JSON.stringify(toImportSpecifier(path.join(lessonDir, "widget.config.ts")))};`,
    );
    imports.push(
      `import { runtimeNotes as ${notesIdent} } from ${JSON.stringify(toImportSpecifier(path.join(lessonDir, "runtime-notes.ts")))};`,
    );
    const lessonMdx = fs.readFileSync(path.join(lessonDir, "lesson.mdx"), "utf8");
    const simplerViewMdx = fs.readFileSync(path.join(lessonDir, "simpler-view.mdx"), "utf8");
    return `{ meta: ${metaIdent}, widgetConfig: ${widgetIdent}, runtimeNotes: ${notesIdent}, lessonMdx: ${JSON.stringify(lessonMdx)}, simplerViewMdx: ${JSON.stringify(simplerViewMdx)} }`;
  });

  const itemFiles = listTsFilesRecursive(path.join(publicDir, "items"));
  const itemFileEntries = itemFiles.map((filePath, idx) => {
    const ident = `publicItems_${idx}`;
    imports.push(
      `import { publicItems as ${ident} } from ${JSON.stringify(toImportSpecifier(filePath))};`,
    );
    const relPath = path.relative(repoRoot, filePath).replace(/\\/g, "/");
    return `{ filePath: ${JSON.stringify(relPath)}, items: ${ident} }`;
  });

  const keyFiles = listTsFilesRecursive(keysDir);
  const keyFileEntries = keyFiles.map((filePath, idx) => {
    const ident = `itemKeys_${idx}`;
    imports.push(
      `import { itemKeys as ${ident} } from ${JSON.stringify(toImportSpecifier(filePath))};`,
    );
    const relPath = path.relative(repoRoot, filePath).replace(/\\/g, "/");
    return `{ filePath: ${JSON.stringify(relPath)}, items: ${ident} }`;
  });

  return `${imports.join("\n")}

const BUNDLED_ROOT_DIR = "src/curriculum";

export async function loadPublicCurriculum(curriculumRootDir = BUNDLED_ROOT_DIR) {
  const topics = [${topicEntries.join(", ")}]
    .map((raw) => TopicPublicSchema.parse(raw))
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const lessons = [${lessonEntries.join(", ")}]
    .map((entry) => {
      const meta = LessonMetaSchema.parse(entry.meta);
      const widgetConfig = WidgetConfigSchema.parse(entry.widgetConfig);
      const runtimeNotes = entry.runtimeNotes.map((note) => RuntimeNoteSchema.parse(note));
      const widgetRefTargets = extractWidgetRefsFromMdx(entry.lessonMdx);
      return LessonPublicSchema.parse({
        ...meta,
        widgetConfig,
        lessonMdx: entry.lessonMdx,
        simplerViewMdx: entry.simplerViewMdx,
        runtimeNotes,
        widgetRefTargets,
      });
    })
    .sort((a, b) => {
      const topicCompare = a.topicId.localeCompare(b.topicId);
      return topicCompare !== 0 ? topicCompare : a.sortOrder - b.sortOrder;
    });

  const itemFiles = [];
  const items = [];
  for (const source of [${itemFileEntries.join(", ")}]) {
    const parsedItems = source.items.map((entry) => AssessmentItemPublicSchema.parse(entry));
    itemFiles.push({ filePath: source.filePath, items: parsedItems });
    items.push(...parsedItems);
  }

  return {
    rootDir: curriculumRootDir,
    topics,
    lessons,
    items,
    itemFiles,
  };
}

export async function loadServerCurriculumKeys() {
  const keyFiles = [];
  const keys = [];
  for (const source of [${keyFileEntries.join(", ")}]) {
    const parsedKeys = source.items.map((entry) => AssessmentItemKeySchema.parse(entry));
    keyFiles.push({ filePath: source.filePath, items: parsedKeys });
    keys.push(...parsedKeys);
  }
  return { keys, keyFiles };
}

export async function loadFullCurriculum(curriculumRootDir = BUNDLED_ROOT_DIR) {
  const pub = await loadPublicCurriculum(curriculumRootDir);
  const { keys, keyFiles } = await loadServerCurriculumKeys();
  const keyByItemId = new Map();
  for (const key of keys) {
    keyByItemId.set(key.itemId, key);
  }
  return {
    ...pub,
    keys,
    keyFiles,
    keyByItemId,
  };
}
`;
}

function createBundledCurriculumPlugin(repoRoot) {
  const virtualId = "virtual:intercept-bundled-curriculum";
  const resolvedVirtualId = `\0${virtualId}`;
  const loaderFile = path.resolve(repoRoot, "src", "curriculum", "loader.ts");
  const keysLoaderFile = path.resolve(repoRoot, "src", "curriculum", "keys-loader.ts");

  return {
    name: "intercept-bundled-curriculum",
    resolveId(source) {
      if (source === virtualId) {
        return resolvedVirtualId;
      }
      return null;
    },
    load(id) {
      if (id === resolvedVirtualId) {
        return generateBundledCurriculumSource(repoRoot);
      }
      const cleanId = id.split("?")[0] ?? id;
      const resolvedId = path.resolve(cleanId);
      if (resolvedId === keysLoaderFile) {
        return `export { loadFullCurriculum, loadServerCurriculumKeys } from "${virtualId}";\n`;
      }
      if (resolvedId === loaderFile) {
        const src = fs.readFileSync(loaderFile, "utf8");
        const target = "export async function loadPublicCurriculum(";
        if (!src.includes(target)) {
          throw new Error(`Expected "${target}" in ${loaderFile}`);
        }
        return `${src.replace(target, "async function _unusedDiskLoadPublicCurriculum(")}\nexport { loadPublicCurriculum } from "${virtualId}";\n`;
      }
      return null;
    },
  };
}

async function buildBundle({ entry, outputFile, bundleCurriculum = false }) {
  await build({
    root,
    logLevel: "warn",
    plugins: bundleCurriculum ? [createBundledCurriculumPlugin(root)] : [],
    resolve: {
      alias: {
        "@": path.join(root, "src"),
        "server-only": serverOnlyShim,
      },
    },
    ssr: {
      noExternal: true,
      external: ["pg", "pg-boss"],
    },
    build: {
      target: "node26",
      outDir,
      emptyOutDir: false,
      ssr: path.join(root, entry),
      rollupOptions: {
        // Only pg and pg-boss stay external (both are traced into .next/standalone/node_modules via
        // next.config.ts `serverExternalPackages`); all other deps bundle cleanly into dist/*.js.
        external: [/^node:/, "pg", "pg-boss"],
        output: {
          entryFileNames: outputFile,
          format: "es",
        },
      },
    },
  });
  console.info(`Built bundle at dist/${outputFile}`);
}

const bundles = [
  { entry: "src/worker/index.ts", outputFile: "worker.js", bundleCurriculum: false },
  { entry: "src/db/migrate.ts", outputFile: "migrate.js", bundleCurriculum: false },
  {
    entry: "src/db/cli/sync-curriculum.ts",
    outputFile: "curriculum-sync.js",
    bundleCurriculum: true,
  },
  {
    entry: "src/db/cli/ingest-rag.ts",
    outputFile: "rag-ingest.js",
    bundleCurriculum: true,
  },
];

// Ensure runner COPY stages always see dist/worker directory as expected by Dockerfile checks.
fs.mkdirSync(path.join(outDir, "worker"), { recursive: true });
fs.writeFileSync(serverOnlyShim, "export {};\n", "utf8");

try {
  for (const bundle of bundles) {
    await buildBundle(bundle);
  }
} finally {
  fs.rmSync(serverOnlyShim, { force: true });
}
