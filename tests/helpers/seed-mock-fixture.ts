import fs from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { computeContentHash } from "@/curriculum/loader";
import { EXAM_DOMAINS, EXAM_SCENARIOS } from "@/curriculum/registries";
import type { AssessmentItemKey, AssessmentItemPublic } from "@/curriculum/schema";
import type { AppDb } from "@/db/client";
import { assessmentItems } from "@/db/schema/curriculum";

export interface MockFixtureDataset {
  readonly publicItems: readonly AssessmentItemPublic[];
  readonly keys: readonly AssessmentItemKey[];
}

export function loadMockExamFixture120(): MockFixtureDataset {
  const raw = fs.readFileSync(
    path.resolve(process.cwd(), "tests/fixtures/mock-exam-120.json"),
    "utf8",
  );
  return JSON.parse(raw) as MockFixtureDataset;
}

/**
 * Seeds ONLY non-sensitive metadata from the 120-item test fixture into `assessment_items`
 * (no stems, options, answer keys, or rationales ever enter Postgres).
 * Must be run with the migrator/admin connection after `curriculum:sync`.
 */
export async function seedMockFixtureMetadata(
  adminDb: AppDb,
  fixture: MockFixtureDataset = loadMockExamFixture120(),
): Promise<number> {
  const keyById = new Map(fixture.keys.map((k) => [k.itemId, k]));

  for (const item of fixture.publicItems) {
    const key = keyById.get(item.itemId);
    if (!key || !item.mockBlock) {
      throw new Error(`Invalid mock fixture item ${item.itemId}`);
    }
    const mockScenarioType = item.mockBlock.startsWith("typeA") ? "A" : "B";
    const mockHalf = item.mockBlock.endsWith("half1") ? "half-1" : "half-2";
    const contentHash = computeContentHash({ item, keyId: key.itemId });

    await adminDb
      .insert(assessmentItems)
      .values({
        itemId: item.itemId,
        contentVersion: item.contentVersion,
        pool: "mock",
        lessonId: null,
        examDomain: EXAM_DOMAINS[key.examDomain].domainNumber,
        taskStatementId: key.taskStatementId,
        examScenario: EXAM_SCENARIOS[item.scenarioId].slug,
        mockScenarioType,
        mockBlock: mockHalf,
        primaryConceptId: key.primaryConceptId,
        secondaryConceptIds: [...key.secondaryConceptIds],
        blueprintVersion: item.blueprintVersion,
        status: item.status,
        contentHash,
      })
      .onConflictDoUpdate({
        target: assessmentItems.itemId,
        set: {
          status: item.status,
          contentHash,
          updatedAt: sql`now()`,
        },
      });
  }

  return fixture.publicItems.length;
}
