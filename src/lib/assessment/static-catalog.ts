import "server-only";
import { itemKeys as lesson11ItemKeys } from "@/curriculum/keys/tests/topic-1-agentic-architecture/lesson-1-1";
import { publicItems as lesson11PublicItems } from "@/curriculum/public/items/tests/topic-1-agentic-architecture/lesson-1-1";
import { MISCONCEPTIONS } from "@/curriculum/registries";
import { type AssessmentCatalog, createAssessmentCatalog } from "./catalog";

/**
 * Static, server-only registry of authored Test items and answer keys. Next's bundler
 * cannot use the filesystem-based `keys-loader`, so every shipped Lesson Test registers its
 * public item module and its key module here. `tests/server/static-catalog.test.ts`
 * fails when a file under `src/curriculum/keys/` or `src/curriculum/public/items/` is not
 * registered, so later tickets cannot forget a Lesson.
 */
export const REGISTERED_PUBLIC_ITEM_SETS: readonly (readonly unknown[])[] = [lesson11PublicItems];
export const REGISTERED_KEY_SETS: readonly (readonly unknown[])[] = [lesson11ItemKeys];

let cached: AssessmentCatalog | null = null;

export function getStaticAssessmentCatalog(): AssessmentCatalog {
  cached ??= createAssessmentCatalog({
    publicItems: REGISTERED_PUBLIC_ITEM_SETS.flat(),
    keys: REGISTERED_KEY_SETS.flat(),
    misconceptions: Object.values(MISCONCEPTIONS).map((m) => ({
      code: m.code,
      conceptId: m.conceptId,
      title: m.title,
      remediationHint: m.remediationHint,
      allowSingleItemFallback: m.allowSingleItemFallback,
    })),
  });
  return cached;
}
