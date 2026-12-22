import "server-only";
import { itemKeys as drillS1ItemKeys } from "@/curriculum/keys/drills/s1";
import { itemKeys as drillS2ItemKeys } from "@/curriculum/keys/drills/s2";
import { itemKeys as drillS3ItemKeys } from "@/curriculum/keys/drills/s3";
import { itemKeys as drillS4ItemKeys } from "@/curriculum/keys/drills/s4";
import { itemKeys as drillS5ItemKeys } from "@/curriculum/keys/drills/s5";
import { itemKeys as drillS6ItemKeys } from "@/curriculum/keys/drills/s6";
import { itemKeys as mockS1ItemKeys } from "@/curriculum/keys/mocks/s1";
import { itemKeys as mockS2ItemKeys } from "@/curriculum/keys/mocks/s2";
import { itemKeys as mockS3ItemKeys } from "@/curriculum/keys/mocks/s3";
import { itemKeys as mockS4ItemKeys } from "@/curriculum/keys/mocks/s4";
import { itemKeys as mockS5ItemKeys } from "@/curriculum/keys/mocks/s5";
import { itemKeys as mockS6ItemKeys } from "@/curriculum/keys/mocks/s6";
import { itemKeys as lesson11ItemKeys } from "@/curriculum/keys/tests/topic-1-agentic-architecture/lesson-1-1";
import { itemKeys as lesson12ItemKeys } from "@/curriculum/keys/tests/topic-1-agentic-architecture/lesson-1-2";
import { itemKeys as lesson13ItemKeys } from "@/curriculum/keys/tests/topic-1-agentic-architecture/lesson-1-3";
import { itemKeys as lesson14ItemKeys } from "@/curriculum/keys/tests/topic-1-agentic-architecture/lesson-1-4";
import { itemKeys as lesson15ItemKeys } from "@/curriculum/keys/tests/topic-1-agentic-architecture/lesson-1-5";
import { itemKeys as lesson16ItemKeys } from "@/curriculum/keys/tests/topic-1-agentic-architecture/lesson-1-6";
import { itemKeys as lesson17ItemKeys } from "@/curriculum/keys/tests/topic-1-agentic-architecture/lesson-1-7";
import { itemKeys as lesson21ItemKeys } from "@/curriculum/keys/tests/topic-2-tool-design-mcp/lesson-2-1";
import { itemKeys as lesson22ItemKeys } from "@/curriculum/keys/tests/topic-2-tool-design-mcp/lesson-2-2";
import { itemKeys as lesson23ItemKeys } from "@/curriculum/keys/tests/topic-2-tool-design-mcp/lesson-2-3";
import { itemKeys as lesson24ItemKeys } from "@/curriculum/keys/tests/topic-2-tool-design-mcp/lesson-2-4";
import { itemKeys as lesson25ItemKeys } from "@/curriculum/keys/tests/topic-2-tool-design-mcp/lesson-2-5";
import { itemKeys as lesson31ItemKeys } from "@/curriculum/keys/tests/topic-3-claude-code-workflows/lesson-3-1";
import { itemKeys as lesson32ItemKeys } from "@/curriculum/keys/tests/topic-3-claude-code-workflows/lesson-3-2";
import { itemKeys as lesson33ItemKeys } from "@/curriculum/keys/tests/topic-3-claude-code-workflows/lesson-3-3";
import { itemKeys as lesson34ItemKeys } from "@/curriculum/keys/tests/topic-3-claude-code-workflows/lesson-3-4";
import { itemKeys as lesson35ItemKeys } from "@/curriculum/keys/tests/topic-3-claude-code-workflows/lesson-3-5";
import { itemKeys as lesson36ItemKeys } from "@/curriculum/keys/tests/topic-3-claude-code-workflows/lesson-3-6";
import { itemKeys as lesson41ItemKeys } from "@/curriculum/keys/tests/topic-4-prompt-structured-output/lesson-4-1";
import { itemKeys as lesson42ItemKeys } from "@/curriculum/keys/tests/topic-4-prompt-structured-output/lesson-4-2";
import { itemKeys as lesson43ItemKeys } from "@/curriculum/keys/tests/topic-4-prompt-structured-output/lesson-4-3";
import { itemKeys as lesson44ItemKeys } from "@/curriculum/keys/tests/topic-4-prompt-structured-output/lesson-4-4";
import { itemKeys as lesson45ItemKeys } from "@/curriculum/keys/tests/topic-4-prompt-structured-output/lesson-4-5";
import { itemKeys as lesson46ItemKeys } from "@/curriculum/keys/tests/topic-4-prompt-structured-output/lesson-4-6";
import { itemKeys as lesson51ItemKeys } from "@/curriculum/keys/tests/topic-5-context-reliability/lesson-5-1";
import { itemKeys as lesson52ItemKeys } from "@/curriculum/keys/tests/topic-5-context-reliability/lesson-5-2";
import { itemKeys as lesson53ItemKeys } from "@/curriculum/keys/tests/topic-5-context-reliability/lesson-5-3";
import { itemKeys as lesson54ItemKeys } from "@/curriculum/keys/tests/topic-5-context-reliability/lesson-5-4";
import { itemKeys as lesson55ItemKeys } from "@/curriculum/keys/tests/topic-5-context-reliability/lesson-5-5";
import { itemKeys as lesson56ItemKeys } from "@/curriculum/keys/tests/topic-5-context-reliability/lesson-5-6";
import { itemKeys as lesson61ItemKeys } from "@/curriculum/keys/tests/topic-6-exam-scenarios/lesson-6-1";
import { itemKeys as lesson62ItemKeys } from "@/curriculum/keys/tests/topic-6-exam-scenarios/lesson-6-2";
import { itemKeys as lesson63ItemKeys } from "@/curriculum/keys/tests/topic-6-exam-scenarios/lesson-6-3";
import { itemKeys as lesson64ItemKeys } from "@/curriculum/keys/tests/topic-6-exam-scenarios/lesson-6-4";
import { itemKeys as lesson65ItemKeys } from "@/curriculum/keys/tests/topic-6-exam-scenarios/lesson-6-5";
import { itemKeys as lesson66ItemKeys } from "@/curriculum/keys/tests/topic-6-exam-scenarios/lesson-6-6";
import { publicItems as drillS1PublicItems } from "@/curriculum/public/items/drills/s1";
import { publicItems as drillS2PublicItems } from "@/curriculum/public/items/drills/s2";
import { publicItems as drillS3PublicItems } from "@/curriculum/public/items/drills/s3";
import { publicItems as drillS4PublicItems } from "@/curriculum/public/items/drills/s4";
import { publicItems as drillS5PublicItems } from "@/curriculum/public/items/drills/s5";
import { publicItems as drillS6PublicItems } from "@/curriculum/public/items/drills/s6";
import { publicItems as mockS1PublicItems } from "@/curriculum/public/items/mocks/s1";
import { publicItems as mockS2PublicItems } from "@/curriculum/public/items/mocks/s2";
import { publicItems as mockS3PublicItems } from "@/curriculum/public/items/mocks/s3";
import { publicItems as mockS4PublicItems } from "@/curriculum/public/items/mocks/s4";
import { publicItems as mockS5PublicItems } from "@/curriculum/public/items/mocks/s5";
import { publicItems as mockS6PublicItems } from "@/curriculum/public/items/mocks/s6";
import { publicItems as lesson11PublicItems } from "@/curriculum/public/items/tests/topic-1-agentic-architecture/lesson-1-1";
import { publicItems as lesson12PublicItems } from "@/curriculum/public/items/tests/topic-1-agentic-architecture/lesson-1-2";
import { publicItems as lesson13PublicItems } from "@/curriculum/public/items/tests/topic-1-agentic-architecture/lesson-1-3";
import { publicItems as lesson14PublicItems } from "@/curriculum/public/items/tests/topic-1-agentic-architecture/lesson-1-4";
import { publicItems as lesson15PublicItems } from "@/curriculum/public/items/tests/topic-1-agentic-architecture/lesson-1-5";
import { publicItems as lesson16PublicItems } from "@/curriculum/public/items/tests/topic-1-agentic-architecture/lesson-1-6";
import { publicItems as lesson17PublicItems } from "@/curriculum/public/items/tests/topic-1-agentic-architecture/lesson-1-7";
import { publicItems as lesson21PublicItems } from "@/curriculum/public/items/tests/topic-2-tool-design-mcp/lesson-2-1";
import { publicItems as lesson22PublicItems } from "@/curriculum/public/items/tests/topic-2-tool-design-mcp/lesson-2-2";
import { publicItems as lesson23PublicItems } from "@/curriculum/public/items/tests/topic-2-tool-design-mcp/lesson-2-3";
import { publicItems as lesson24PublicItems } from "@/curriculum/public/items/tests/topic-2-tool-design-mcp/lesson-2-4";
import { publicItems as lesson25PublicItems } from "@/curriculum/public/items/tests/topic-2-tool-design-mcp/lesson-2-5";
import { publicItems as lesson31PublicItems } from "@/curriculum/public/items/tests/topic-3-claude-code-workflows/lesson-3-1";
import { publicItems as lesson32PublicItems } from "@/curriculum/public/items/tests/topic-3-claude-code-workflows/lesson-3-2";
import { publicItems as lesson33PublicItems } from "@/curriculum/public/items/tests/topic-3-claude-code-workflows/lesson-3-3";
import { publicItems as lesson34PublicItems } from "@/curriculum/public/items/tests/topic-3-claude-code-workflows/lesson-3-4";
import { publicItems as lesson35PublicItems } from "@/curriculum/public/items/tests/topic-3-claude-code-workflows/lesson-3-5";
import { publicItems as lesson36PublicItems } from "@/curriculum/public/items/tests/topic-3-claude-code-workflows/lesson-3-6";
import { publicItems as lesson41PublicItems } from "@/curriculum/public/items/tests/topic-4-prompt-structured-output/lesson-4-1";
import { publicItems as lesson42PublicItems } from "@/curriculum/public/items/tests/topic-4-prompt-structured-output/lesson-4-2";
import { publicItems as lesson43PublicItems } from "@/curriculum/public/items/tests/topic-4-prompt-structured-output/lesson-4-3";
import { publicItems as lesson44PublicItems } from "@/curriculum/public/items/tests/topic-4-prompt-structured-output/lesson-4-4";
import { publicItems as lesson45PublicItems } from "@/curriculum/public/items/tests/topic-4-prompt-structured-output/lesson-4-5";
import { publicItems as lesson46PublicItems } from "@/curriculum/public/items/tests/topic-4-prompt-structured-output/lesson-4-6";
import { publicItems as lesson51PublicItems } from "@/curriculum/public/items/tests/topic-5-context-reliability/lesson-5-1";
import { publicItems as lesson52PublicItems } from "@/curriculum/public/items/tests/topic-5-context-reliability/lesson-5-2";
import { publicItems as lesson53PublicItems } from "@/curriculum/public/items/tests/topic-5-context-reliability/lesson-5-3";
import { publicItems as lesson54PublicItems } from "@/curriculum/public/items/tests/topic-5-context-reliability/lesson-5-4";
import { publicItems as lesson55PublicItems } from "@/curriculum/public/items/tests/topic-5-context-reliability/lesson-5-5";
import { publicItems as lesson56PublicItems } from "@/curriculum/public/items/tests/topic-5-context-reliability/lesson-5-6";
import { publicItems as lesson61PublicItems } from "@/curriculum/public/items/tests/topic-6-exam-scenarios/lesson-6-1";
import { publicItems as lesson62PublicItems } from "@/curriculum/public/items/tests/topic-6-exam-scenarios/lesson-6-2";
import { publicItems as lesson63PublicItems } from "@/curriculum/public/items/tests/topic-6-exam-scenarios/lesson-6-3";
import { publicItems as lesson64PublicItems } from "@/curriculum/public/items/tests/topic-6-exam-scenarios/lesson-6-4";
import { publicItems as lesson65PublicItems } from "@/curriculum/public/items/tests/topic-6-exam-scenarios/lesson-6-5";
import { publicItems as lesson66PublicItems } from "@/curriculum/public/items/tests/topic-6-exam-scenarios/lesson-6-6";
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
  drillS1PublicItems,
  drillS2PublicItems,
  drillS3PublicItems,
  drillS4PublicItems,
  drillS5PublicItems,
  drillS6PublicItems,
  mockS1PublicItems,
  mockS2PublicItems,
  mockS3PublicItems,
  mockS4PublicItems,
  mockS5PublicItems,
  mockS6PublicItems,
  lesson11PublicItems,
  lesson12PublicItems,
  lesson13PublicItems,
  lesson14PublicItems,
  lesson15PublicItems,
  lesson16PublicItems,
  lesson17PublicItems,
  lesson21PublicItems,
  lesson22PublicItems,
  lesson23PublicItems,
  lesson24PublicItems,
  lesson25PublicItems,
  lesson31PublicItems,
  lesson32PublicItems,
  lesson33PublicItems,
  lesson34PublicItems,
  lesson35PublicItems,
  lesson36PublicItems,
  lesson41PublicItems,
  lesson42PublicItems,
  lesson43PublicItems,
  lesson44PublicItems,
  lesson45PublicItems,
  lesson46PublicItems,
  lesson51PublicItems,
  lesson52PublicItems,
  lesson53PublicItems,
  lesson54PublicItems,
  lesson55PublicItems,
  lesson56PublicItems,
  lesson61PublicItems,
  lesson62PublicItems,
  lesson63PublicItems,
  lesson64PublicItems,
  lesson65PublicItems,
  lesson66PublicItems,
];
export const REGISTERED_KEY_SETS: readonly (readonly unknown[])[] = [
  drillS1ItemKeys,
  drillS2ItemKeys,
  drillS3ItemKeys,
  drillS4ItemKeys,
  drillS5ItemKeys,
  drillS6ItemKeys,
  mockS1ItemKeys,
  mockS2ItemKeys,
  mockS3ItemKeys,
  mockS4ItemKeys,
  mockS5ItemKeys,
  mockS6ItemKeys,
  lesson11ItemKeys,
  lesson12ItemKeys,
  lesson13ItemKeys,
  lesson14ItemKeys,
  lesson15ItemKeys,
  lesson16ItemKeys,
  lesson17ItemKeys,
  lesson21ItemKeys,
  lesson22ItemKeys,
  lesson23ItemKeys,
  lesson24ItemKeys,
  lesson25ItemKeys,
  lesson31ItemKeys,
  lesson32ItemKeys,
  lesson33ItemKeys,
  lesson34ItemKeys,
  lesson35ItemKeys,
  lesson36ItemKeys,
  lesson41ItemKeys,
  lesson42ItemKeys,
  lesson43ItemKeys,
  lesson44ItemKeys,
  lesson45ItemKeys,
  lesson46ItemKeys,
  lesson51ItemKeys,
  lesson52ItemKeys,
  lesson53ItemKeys,
  lesson54ItemKeys,
  lesson55ItemKeys,
  lesson56ItemKeys,
  lesson61ItemKeys,
  lesson62ItemKeys,
  lesson63ItemKeys,
  lesson64ItemKeys,
  lesson65ItemKeys,
  lesson66ItemKeys,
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
