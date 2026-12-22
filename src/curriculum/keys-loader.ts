import "server-only";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  type LoadedItemSource,
  loadPublicCurriculum,
  type PublicCurriculumDataset,
} from "@/curriculum/loader";
import { type AssessmentItemKey, AssessmentItemKeySchema } from "@/curriculum/schema";

export interface FullCurriculumDataset extends PublicCurriculumDataset {
  readonly keys: readonly AssessmentItemKey[];
  readonly keyFiles: readonly LoadedItemSource<AssessmentItemKey>[];
  readonly keyByItemId: ReadonlyMap<string, AssessmentItemKey>;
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
 * Loads all server-only answer-key modules from `src/curriculum/keys/`.
 * Protected by `import "server-only"` at both the loader and every individual key file.
 */
export async function loadServerCurriculumKeys(
  curriculumRootDir = path.resolve(process.cwd(), "src/curriculum"),
): Promise<{
  keys: readonly AssessmentItemKey[];
  keyFiles: readonly LoadedItemSource<AssessmentItemKey>[];
}> {
  const keysDir = path.join(curriculumRootDir, "keys");
  const keyFilePaths = listTsFilesRecursive(keysDir);

  const keys: AssessmentItemKey[] = [];
  const keyFiles: LoadedItemSource<AssessmentItemKey>[] = [];

  for (const filePath of keyFilePaths) {
    const url = pathToFileURL(filePath).href;
    const mod = (await import(url)) as Record<string, unknown>;
    const rawKeys = mod.itemKeys;
    if (!Array.isArray(rawKeys)) {
      throw new Error(`Expected itemKeys array export in ${filePath}`);
    }
    const parsedFileKeys = rawKeys.map((entry) => AssessmentItemKeySchema.parse(entry));
    keyFiles.push({ filePath, items: parsedFileKeys });
    keys.push(...parsedFileKeys);
  }

  return { keys, keyFiles };
}

/**
 * Server-only helper returning public curriculum payloads paired with answer-key modules.
 */
export async function loadFullCurriculum(
  curriculumRootDir = path.resolve(process.cwd(), "src/curriculum"),
): Promise<FullCurriculumDataset> {
  const pub = await loadPublicCurriculum(curriculumRootDir);
  const { keys, keyFiles } = await loadServerCurriculumKeys(curriculumRootDir);

  const keyByItemId = new Map<string, AssessmentItemKey>();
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
