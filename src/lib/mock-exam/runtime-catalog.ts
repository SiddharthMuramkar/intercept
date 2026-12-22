import "server-only";
import fs from "node:fs";
import path from "node:path";
import { isE2EAuthSeedEnabled } from "@/core/auth/e2e-seed-guard";
import { MOCK_EXAM_ITEM_COUNT } from "@/core/mock-exam";
import { MISCONCEPTIONS } from "@/curriculum/registries";
import { type AssessmentCatalog, createAssessmentCatalog } from "@/lib/assessment/catalog";
import { getStaticAssessmentCatalog } from "@/lib/assessment/static-catalog";

const FULL_COMPLEMENTARY_MOCK_BANK_SIZE = MOCK_EXAM_ITEM_COUNT * 2;
let cachedOverlay: AssessmentCatalog | null = null;

/**
 * Resolves the Mock Exam catalog:
 * - Production always uses `getStaticAssessmentCatalog()` (60 items after #37, 120 after #38).
 * - Strictly non-production E2E (`NODE_ENV !== "production" && ALLOW_E2E_AUTH_SEED === "true"`)
 *   falls back to the 120-item fixture under `tests/fixtures/mock-exam-120.json` while fewer
 *   than 120 verified production mock items are registered.
 */
export function getRuntimeMockExamCatalog(): AssessmentCatalog {
  const staticCatalog = getStaticAssessmentCatalog();
  if (staticCatalog.getMockItems().length >= FULL_COMPLEMENTARY_MOCK_BANK_SIZE) {
    return staticCatalog;
  }

  if (!isE2EAuthSeedEnabled(process.env)) {
    return staticCatalog;
  }

  if (cachedOverlay) {
    return cachedOverlay;
  }

  const fixturePath = path.join(process.cwd(), "tests", "fixtures", "mock-exam-120.json");
  if (!fs.existsSync(fixturePath)) {
    return staticCatalog;
  }

  const parsed = JSON.parse(fs.readFileSync(fixturePath, "utf8")) as {
    publicItems?: unknown[];
    keys?: unknown[];
  };
  cachedOverlay = createAssessmentCatalog({
    publicItems: Array.isArray(parsed.publicItems) ? parsed.publicItems : [],
    keys: Array.isArray(parsed.keys) ? parsed.keys : [],
    misconceptions: Object.values(MISCONCEPTIONS).map((m) => ({
      code: m.code,
      conceptId: m.conceptId,
      title: m.title,
      remediationHint: m.remediationHint,
      allowSingleItemFallback: m.allowSingleItemFallback,
    })),
  });
  return cachedOverlay;
}
