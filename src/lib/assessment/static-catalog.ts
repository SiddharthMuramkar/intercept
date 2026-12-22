import "server-only";
import { itemKeys as lesson11ItemKeys } from "@/curriculum/keys/tests/topic-1-agentic-architecture/lesson-1-1";
import { itemKeys as lesson21ItemKeys } from "@/curriculum/keys/tests/topic-2-tool-design-mcp/lesson-2-1";
import { itemKeys as lesson22ItemKeys } from "@/curriculum/keys/tests/topic-2-tool-design-mcp/lesson-2-2";
import { itemKeys as lesson23ItemKeys } from "@/curriculum/keys/tests/topic-2-tool-design-mcp/lesson-2-3";
import { itemKeys as lesson24ItemKeys } from "@/curriculum/keys/tests/topic-2-tool-design-mcp/lesson-2-4";
import { itemKeys as lesson25ItemKeys } from "@/curriculum/keys/tests/topic-2-tool-design-mcp/lesson-2-5";
import { itemKeys as lesson41ItemKeys } from "@/curriculum/keys/tests/topic-4-prompt-structured-output/lesson-4-1";
import { itemKeys as lesson42ItemKeys } from "@/curriculum/keys/tests/topic-4-prompt-structured-output/lesson-4-2";
import { itemKeys as lesson43ItemKeys } from "@/curriculum/keys/tests/topic-4-prompt-structured-output/lesson-4-3";
import { itemKeys as lesson44ItemKeys } from "@/curriculum/keys/tests/topic-4-prompt-structured-output/lesson-4-4";
import { itemKeys as lesson45ItemKeys } from "@/curriculum/keys/tests/topic-4-prompt-structured-output/lesson-4-5";
import { itemKeys as lesson46ItemKeys } from "@/curriculum/keys/tests/topic-4-prompt-structured-output/lesson-4-6";
import { publicItems as lesson11PublicItems } from "@/curriculum/public/items/tests/topic-1-agentic-architecture/lesson-1-1";
import { publicItems as lesson21PublicItems } from "@/curriculum/public/items/tests/topic-2-tool-design-mcp/lesson-2-1";
import { publicItems as lesson22PublicItems } from "@/curriculum/public/items/tests/topic-2-tool-design-mcp/lesson-2-2";
import { publicItems as lesson23PublicItems } from "@/curriculum/public/items/tests/topic-2-tool-design-mcp/lesson-2-3";
import { publicItems as lesson24PublicItems } from "@/curriculum/public/items/tests/topic-2-tool-design-mcp/lesson-2-4";
import { publicItems as lesson25PublicItems } from "@/curriculum/public/items/tests/topic-2-tool-design-mcp/lesson-2-5";
import { publicItems as lesson41PublicItems } from "@/curriculum/public/items/tests/topic-4-prompt-structured-output/lesson-4-1";
import { publicItems as lesson42PublicItems } from "@/curriculum/public/items/tests/topic-4-prompt-structured-output/lesson-4-2";
import { publicItems as lesson43PublicItems } from "@/curriculum/public/items/tests/topic-4-prompt-structured-output/lesson-4-3";
import { publicItems as lesson44PublicItems } from "@/curriculum/public/items/tests/topic-4-prompt-structured-output/lesson-4-4";
import { publicItems as lesson45PublicItems } from "@/curriculum/public/items/tests/topic-4-prompt-structured-output/lesson-4-5";
import { publicItems as lesson46PublicItems } from "@/curriculum/public/items/tests/topic-4-prompt-structured-output/lesson-4-6";
import { MISCONCEPTIONS } from "@/curriculum/registries";
import { type AssessmentCatalog, createAssessmentCatalog } from "./catalog";

/**
 * Static, server-only registry of authored Test items and answer keys. Next's bundler
 * cannot use the filesystem-based `keys-loader`, so every shipped Lesson Test registers its
 * public item module and its key module here. `tests/server/static-catalog.test.ts`
 * fails when a file under `src/curriculum/keys/` or `src/curriculum/public/items/` is not
 * registered, so later tickets cannot forget a Lesson.
 */
export const REGISTERED_PUBLIC_ITEM_SETS: readonly (readonly unknown[])[] = [
  lesson11PublicItems,
  lesson21PublicItems,
  lesson22PublicItems,
  lesson23PublicItems,
  lesson24PublicItems,
  lesson25PublicItems,
  lesson41PublicItems,
  lesson42PublicItems,
  lesson43PublicItems,
  lesson44PublicItems,
  lesson45PublicItems,
  lesson46PublicItems,
];
export const REGISTERED_KEY_SETS: readonly (readonly unknown[])[] = [
  lesson11ItemKeys,
  lesson21ItemKeys,
  lesson22ItemKeys,
  lesson23ItemKeys,
  lesson24ItemKeys,
  lesson25ItemKeys,
  lesson41ItemKeys,
  lesson42ItemKeys,
  lesson43ItemKeys,
  lesson44ItemKeys,
  lesson45ItemKeys,
  lesson46ItemKeys,
];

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
