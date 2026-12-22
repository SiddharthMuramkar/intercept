import fs from "node:fs";
import path from "node:path";
import type { FullCurriculumDataset } from "@/curriculum/keys-loader";
import {
  CONCEPT_IDS,
  EXAM_DOMAIN_IDS,
  EXAM_SCENARIO_IDS,
  EXAM_SCENARIOS,
  type ExamDomainId,
  type ExamScenarioId,
  FULL_MOCK_BANK_DOMAIN_VECTOR,
  LESSON_IDS,
  MISCONCEPTION_IDS,
  MISCONCEPTIONS,
  MOCK_BLOCK_DOMAIN_BUDGETS,
  type MockBlockId,
  OFFICIAL_SAMPLE_IP_FINGERPRINTS,
  SECTION_17_OUT_OF_SCOPE_RULES,
  STALE_PRE_V12_EXAM_LINT_RULES,
  STRICT_MOCK_DOMAIN_VECTOR,
  TASK_STATEMENT_IDS,
  TOPIC_IDS,
  WIDGET_ENGINE_IDS,
  type WidgetEngineId,
} from "@/curriculum/registries";
import {
  type AssessmentItemKey,
  AssessmentItemKeySchema,
  type AssessmentItemPublic,
  AssessmentItemPublicSchema,
  type LessonPublic,
  LessonPublicSchema,
  type OptionLetter,
  TopicPublicSchema,
} from "@/curriculum/schema";
import { runWidgetContractDryRun, type WidgetEngine } from "@/widgets/contract";

export type VerificationSeverity = "error" | "warning";

export interface VerificationIssue {
  readonly code: string;
  readonly severity: VerificationSeverity;
  readonly message: string;
  readonly target?: string;
}

export interface VerificationReport {
  readonly ok: boolean;
  readonly releaseMode: boolean;
  readonly summary: {
    readonly topicsCount: number;
    readonly verifiedTopicsCount: number;
    readonly lessonsCount: number;
    readonly verifiedLessonsCount: number;
    readonly activeItemsCount: number;
    readonly verifiedItemsCount: number;
    readonly retiredItemsCount: number;
    readonly poolCounts: Readonly<Record<"test" | "drill" | "mock", number>>;
    readonly answerKeyShares: Readonly<Record<OptionLetter, number>>;
    readonly widgetDryRunsPassed: number;
  };
  readonly issues: readonly VerificationIssue[];
}

export interface VerifyCurriculumOptions {
  readonly release?: boolean;
  readonly srcRoot?: string;
  readonly widgetEngines?: ReadonlyMap<WidgetEngineId, WidgetEngine>;
  readonly postBuildDir?: string;
  readonly skipSourceScan?: boolean;
}

export interface VerifiedMockItemDescriptor {
  readonly itemId: string;
  readonly scenarioId: ExamScenarioId;
  readonly mockBlock: MockBlockId;
  readonly examDomain: ExamDomainId;
}

export interface MockSittingAllocation {
  readonly fullScenarios: readonly [ExamScenarioId, ExamScenarioId];
  readonly half1Scenario: ExamScenarioId;
  readonly half2Scenario: ExamScenarioId;
}

export interface MockAllocationValidation {
  readonly valid: boolean;
  readonly domainTotals: Readonly<Record<ExamDomainId, number>>;
  readonly totalItems: number;
  readonly reason?: string;
}

export interface MockPairingSimulationResult {
  readonly ok: boolean;
  readonly validPairingCount: number;
  readonly errors: readonly string[];
}

const OPTION_LETTERS: readonly OptionLetter[] = ["A", "B", "C", "D"];
const KEY_BALANCE_MIN_SHARE = 0.22;
const KEY_BALANCE_MAX_SHARE = 0.28;
const KEY_BALANCE_MIN_POOL_SIZE = 20;
const OPTION_LENGTH_MAX_SOLE_LONGEST_SHARE = 0.4;
const OPTION_LENGTH_MAX_SOLE_SHORTEST_SHARE = 0.4;
const OPTION_LENGTH_MIN_MEAN_RATIO = 0.85;
const OPTION_LENGTH_MAX_MEAN_RATIO = 1.18;
const NEAR_DUPLICATE_JACCARD_THRESHOLD = 0.75;
const SHINGLE_SIZE = 5;

const FORBIDDEN_PUBLIC_KEY_FIELDS = [
  "correctOption",
  "winningRationale",
  "distractorRationales",
  "distractorMisconceptions",
  "allowOutOfScopeDistractor",
] as const;

// ============================================================================
// 1. 5-WORD SHINGLE JACCARD SIMILARITY
// ============================================================================

function normalizeTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter((token) => token.length > 0);
}

function buildShingles(text: string, shingleSize = SHINGLE_SIZE): Set<string> {
  const tokens = normalizeTokens(text);
  const shingles = new Set<string>();
  if (tokens.length === 0) {
    return shingles;
  }
  if (tokens.length < shingleSize) {
    shingles.add(tokens.join(" "));
    return shingles;
  }
  for (let i = 0; i <= tokens.length - shingleSize; i += 1) {
    shingles.add(tokens.slice(i, i + shingleSize).join(" "));
  }
  return shingles;
}

export function computeShingleJaccard(
  textA: string,
  textB: string,
  shingleSize = SHINGLE_SIZE,
): number {
  const setA = buildShingles(textA, shingleSize);
  const setB = buildShingles(textB, shingleSize);
  if (setA.size === 0 && setB.size === 0) {
    return 0;
  }
  let intersection = 0;
  for (const shingle of setA) {
    if (setB.has(shingle)) {
      intersection += 1;
    }
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function itemComparisonText(item: AssessmentItemPublic): string {
  return [item.stem, item.options.A, item.options.B, item.options.C, item.options.D].join(" ");
}

// ============================================================================
// 2. STRICT MOCK EXAM BLOCK BUDGET & COMPLEMENTARY PAIRING SIMULATION (ADR-0008)
// ============================================================================

function emptyDomainVector(): Record<ExamDomainId, number> {
  return { D1: 0, D2: 0, D3: 0, D4: 0, D5: 0 };
}

function addDomainVector(
  acc: Record<ExamDomainId, number>,
  delta: Readonly<Record<ExamDomainId, number>>,
): void {
  for (const dom of EXAM_DOMAIN_IDS) {
    acc[dom] += delta[dom];
  }
}

function domainVectorsEqual(
  a: Readonly<Record<ExamDomainId, number>>,
  b: Readonly<Record<ExamDomainId, number>>,
): boolean {
  return EXAM_DOMAIN_IDS.every((dom) => a[dom] === b[dom]);
}

function formatDomainVector(v: Readonly<Record<ExamDomainId, number>>): string {
  return `(${v.D1}/${v.D2}/${v.D3}/${v.D4}/${v.D5})`;
}

/**
 * Validates whether a 4-scenario `20+20+10+10` sitting allocation satisfies
 * the exact CCAR-F v1.2 blueprint vector `(16, 11, 12, 12, 9) = 60`.
 */
export function validateMockSittingAllocation(
  allocation: MockSittingAllocation,
): MockAllocationValidation {
  const distinct = new Set<ExamScenarioId>([
    allocation.fullScenarios[0],
    allocation.fullScenarios[1],
    allocation.half1Scenario,
    allocation.half2Scenario,
  ]);
  const totals = emptyDomainVector();

  for (const sId of allocation.fullScenarios) {
    addDomainVector(totals, EXAM_SCENARIOS[sId].mockDomainTotals);
  }
  const h1Block = EXAM_SCENARIOS[allocation.half1Scenario].allowedMockBlocks[0];
  const h2Block = EXAM_SCENARIOS[allocation.half2Scenario].allowedMockBlocks[1];
  addDomainVector(totals, MOCK_BLOCK_DOMAIN_BUDGETS[h1Block]);
  addDomainVector(totals, MOCK_BLOCK_DOMAIN_BUDGETS[h2Block]);

  const totalItems = EXAM_DOMAIN_IDS.reduce((sum, dom) => sum + totals[dom], 0);
  if (distinct.size !== 4) {
    return {
      valid: false,
      domainTotals: totals,
      totalItems,
      reason: "Sitting must select 4 distinct Exam Scenarios",
    };
  }

  const valid = domainVectorsEqual(totals, STRICT_MOCK_DOMAIN_VECTOR);
  return {
    valid,
    domainTotals: totals,
    totalItems,
    ...(valid
      ? {}
      : {
          reason: `Expected strict blueprint vector ${formatDomainVector(STRICT_MOCK_DOMAIN_VECTOR)}, got ${formatDomainVector(totals)}`,
        }),
  };
}

/**
 * Validates all 12 ten-item blocks (6 scenarios x 2 blocks) and exhaustively simulates
 * every valid complementary 2-sitting 4-scenario pairing (`20+20+10+10`), confirming
 * zero item overlap, full 6-scenario coverage, and exact `16/11/12/12/9 = 60` proportions.
 */
export function simulateComplementaryMockPairings(
  mockItems: readonly VerifiedMockItemDescriptor[],
): MockPairingSimulationResult {
  const errors: string[] = [];

  // Bucket items by (scenarioId, mockBlock)
  const buckets = new Map<string, VerifiedMockItemDescriptor[]>();
  for (const item of mockItems) {
    const key = `${item.scenarioId}::${item.mockBlock}`;
    const arr = buckets.get(key) ?? [];
    arr.push(item);
    buckets.set(key, arr);
  }

  // 1. Validate every present 10-item block against MOCK_BLOCK_DOMAIN_BUDGETS
  for (const scenarioId of EXAM_SCENARIO_IDS) {
    const scenario = EXAM_SCENARIOS[scenarioId];
    for (const block of scenario.allowedMockBlocks) {
      const bucketKey = `${scenarioId}::${block}`;
      const bucket = buckets.get(bucketKey) ?? [];
      if (bucket.length !== 10) {
        errors.push(
          `Strict Mock block ${bucketKey} must contain exactly 10 verified items (found ${bucket.length})`,
        );
        continue;
      }
      const observed = emptyDomainVector();
      for (const item of bucket) {
        observed[item.examDomain] += 1;
      }
      const expected = MOCK_BLOCK_DOMAIN_BUDGETS[block];
      if (!domainVectorsEqual(observed, expected)) {
        errors.push(
          `Strict Mock block ${bucketKey} domain vector ${formatDomainVector(observed)} != expected ${formatDomainVector(expected)}`,
        );
      }
    }
  }

  // 2. Validate full 120-item bank vector (32/22/24/24/18) and Half A / Half B (16/11/12/12/9)
  const bankTotals = emptyDomainVector();
  for (const item of mockItems) {
    bankTotals[item.examDomain] += 1;
  }
  if (!domainVectorsEqual(bankTotals, FULL_MOCK_BANK_DOMAIN_VECTOR)) {
    errors.push(
      `Full Strict Mock bank vector ${formatDomainVector(bankTotals)} != expected ${formatDomainVector(FULL_MOCK_BANK_DOMAIN_VECTOR)}`,
    );
  }

  if (errors.length > 0) {
    return { ok: false, validPairingCount: 0, errors };
  }

  // 3. Exhaustively enumerate all complementary 2-sitting 4-scenario allocations
  let validPairingCount = 0;
  const scenarios = [...EXAM_SCENARIO_IDS];

  const getBlockItems = (sId: ExamScenarioId, half: 0 | 1): VerifiedMockItemDescriptor[] => {
    const block = EXAM_SCENARIOS[sId].allowedMockBlocks[half];
    return buckets.get(`${sId}::${block}`) ?? [];
  };

  for (let i = 0; i < scenarios.length; i += 1) {
    for (let j = i + 1; j < scenarios.length; j += 1) {
      const full1A = scenarios[i];
      const full1B = scenarios[j];
      if (!full1A || !full1B) continue;
      const remaining = scenarios.filter((s) => s !== full1A && s !== full1B);

      // Choose ordered pair (half1Scenario, half2Scenario) from remaining 4 scenarios
      for (let a = 0; a < remaining.length; a += 1) {
        for (let b = 0; b < remaining.length; b += 1) {
          if (a === b) continue;
          const h1 = remaining[a];
          const h2 = remaining[b];
          if (!h1 || !h2) continue;
          const alloc1: MockSittingAllocation = {
            fullScenarios: [full1A, full1B],
            half1Scenario: h1,
            half2Scenario: h2,
          };
          const check1 = validateMockSittingAllocation(alloc1);
          if (!check1.valid) {
            continue;
          }

          // Exact complement for Sitting #2:
          // The 2 scenarios unused in Sitting #1 become full; h1 uses its half-2; h2 uses its half-1
          const unused = remaining.filter((s) => s !== h1 && s !== h2);
          const unusedA = unused[0];
          const unusedB = unused[1];
          if (!unusedA || !unusedB) continue;
          const alloc2: MockSittingAllocation = {
            fullScenarios: [unusedA, unusedB],
            half1Scenario: h2,
            half2Scenario: h1,
          };
          const check2 = validateMockSittingAllocation(alloc2);
          if (!check2.valid) {
            errors.push(
              `Complement of valid Sitting #1 (${full1A},${full1B},${h1}-h1,${h2}-h2) failed blueprint balance: ${check2.reason}`,
            );
            continue;
          }

          // Assemble actual items for both sittings and assert zero overlap + exact vectors
          const sitting1Items = [
            ...getBlockItems(full1A, 0),
            ...getBlockItems(full1A, 1),
            ...getBlockItems(full1B, 0),
            ...getBlockItems(full1B, 1),
            ...getBlockItems(h1, 0),
            ...getBlockItems(h2, 1),
          ];
          const sitting2Items = [
            ...getBlockItems(unusedA, 0),
            ...getBlockItems(unusedA, 1),
            ...getBlockItems(unusedB, 0),
            ...getBlockItems(unusedB, 1),
            ...getBlockItems(h2, 0),
            ...getBlockItems(h1, 1),
          ];

          const s1Ids = new Set(sitting1Items.map((it) => it.itemId));
          const s2Ids = new Set(sitting2Items.map((it) => it.itemId));
          const unionIds = new Set([...s1Ids, ...s2Ids]);

          if (s1Ids.size !== 60 || s2Ids.size !== 60 || unionIds.size !== 120) {
            errors.push(
              `Complementary pairing overlap detected: sitting1=${s1Ids.size}, sitting2=${s2Ids.size}, union=${unionIds.size}`,
            );
            continue;
          }

          const vec1 = emptyDomainVector();
          const vec2 = emptyDomainVector();
          for (const it of sitting1Items) vec1[it.examDomain] += 1;
          for (const it of sitting2Items) vec2[it.examDomain] += 1;

          if (
            !domainVectorsEqual(vec1, STRICT_MOCK_DOMAIN_VECTOR) ||
            !domainVectorsEqual(vec2, STRICT_MOCK_DOMAIN_VECTOR)
          ) {
            errors.push(
              `Simulated sitting domain vector mismatch: S1=${formatDomainVector(vec1)}, S2=${formatDomainVector(vec2)}`,
            );
            continue;
          }

          validPairingCount += 1;
        }
      }
    }
  }

  if (validPairingCount === 0 && errors.length === 0) {
    errors.push("No valid complementary 2-sitting 4-scenario Strict Mock pairings found");
  }

  return {
    ok: errors.length === 0,
    validPairingCount,
    errors,
  };
}

// ============================================================================
// 3. 3-LAYER SERVER-ONLY LEAKAGE & BUILD ARTIFACT SCANNERS
// ============================================================================

function listFilesByExtensions(dirPath: string, extensions: readonly string[]): string[] {
  if (!fs.existsSync(dirPath)) {
    return [];
  }
  const files: string[] = [];
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...listFilesByExtensions(full, extensions));
    } else if (entry.isFile() && extensions.some((ext) => entry.name.endsWith(ext))) {
      files.push(full);
    }
  }
  return files;
}

/**
 * Layer 1 & IP Hygiene static source scanner:
 * - Every `src/curriculum/keys/**\/*.ts` file must open with `import "server-only"` / `import 'server-only'`
 * - Zero client/widget/public/core or `"use client"` files may import `curriculum/keys` or `keys-loader`
 * - Zero forbidden answer-key property keys may appear in `src/curriculum/public/**`
 * - Zero scraped `.html`/`.htm` third-party doc files inside `src/curriculum/`
 */
export function scanSourceForKeyLeakage(srcRoot: string): VerificationIssue[] {
  const issues: VerificationIssue[] = [];
  const keysDir = path.join(srcRoot, "curriculum", "keys");
  const publicDir = path.join(srcRoot, "curriculum", "public");
  const curriculumDir = path.join(srcRoot, "curriculum");

  // A. Every key file must import "server-only" at top (ignoring leading comments/blank lines)
  for (const keyFile of listFilesByExtensions(keysDir, [".ts", ".tsx"])) {
    if (keyFile.endsWith(".d.ts")) continue;
    const content = fs.readFileSync(keyFile, "utf8");
    const stripped = content
      .replace(/^\s*\/\*[\s\S]*?\*\//, "")
      .replace(/^(?:\s*\/\/[^\n]*\n)*/, "")
      .trimStart();
    if (!/^import\s+["']server-only["']\s*;?/.test(stripped)) {
      issues.push({
        code: "MISSING_SERVER_ONLY_GUARD",
        severity: "error",
        target: path.relative(srcRoot, keyFile),
        message: `Key module ${path.relative(srcRoot, keyFile)} MUST start with import "server-only";`,
      });
    }
  }

  // B. Public curriculum files must never contain forbidden key properties
  for (const pubFile of listFilesByExtensions(publicDir, [".ts", ".tsx"])) {
    const content = fs.readFileSync(pubFile, "utf8");
    for (const forbidden of FORBIDDEN_PUBLIC_KEY_FIELDS) {
      const propRegex = new RegExp(`\\b${forbidden}\\s*:`);
      if (propRegex.test(content)) {
        issues.push({
          code: "PUBLIC_FILE_CONTAINS_KEY_FIELD",
          severity: "error",
          target: path.relative(srcRoot, pubFile),
          message: `Client-safe public file ${path.relative(srcRoot, pubFile)} contains forbidden answer-key field "${forbidden}"`,
        });
      }
    }
  }

  // C. Disallowed imports of server-only keys from client/widget/public/core/use-client files
  const restrictedDirs = [
    path.join(srcRoot, "components"),
    path.join(srcRoot, "widgets"),
    path.join(srcRoot, "curriculum", "public"),
    path.join(srcRoot, "core"),
  ];
  const allSrcTsFiles = listFilesByExtensions(srcRoot, [".ts", ".tsx"]);
  const forbiddenImportRegex =
    /(?:from\s+["'][^"']*(?:curriculum\/keys|keys-loader)[^"']*["']|import\s*\(\s*["'][^"']*(?:curriculum\/keys|keys-loader)[^"']*["']\s*\))/;

  for (const filePath of allSrcTsFiles) {
    const inRestrictedDir = restrictedDirs.some((dir) => filePath.startsWith(`${dir}${path.sep}`));
    const content = fs.readFileSync(filePath, "utf8");
    const isUseClient = /^\s*["']use client["']\s*;?/.test(content);
    if ((inRestrictedDir || isUseClient) && forbiddenImportRegex.test(content)) {
      issues.push({
        code: "FORBIDDEN_KEY_IMPORT",
        severity: "error",
        target: path.relative(srcRoot, filePath),
        message: `Client-reachable module ${path.relative(srcRoot, filePath)} imports server-only curriculum keys`,
      });
    }
  }

  // D. Public-repo IP hygiene: forbid scraped third-party doc HTML/snapshot artifacts in src/curriculum/
  const scrapedFiles = listFilesByExtensions(curriculumDir, [".html", ".htm"]);
  for (const scraped of scrapedFiles) {
    issues.push({
      code: "FORBIDDEN_SCRAPED_DOCS_IN_REPO",
      severity: "error",
      target: path.relative(srcRoot, scraped),
      message: `Scraped HTML document ${path.relative(srcRoot, scraped)} must never be committed to the public repository`,
    });
  }

  return issues;
}

/**
 * Layer 3 post-build artifact scanner: inspects `.next/static/**` client bundles
 * to prove zero answer-key rationales, Misconception mappings, or key module markers leaked.
 */
export function scanBuildArtifactsForKeyLeakage(
  nextStaticDir: string,
  keys: readonly AssessmentItemKey[],
): VerificationIssue[] {
  const issues: VerificationIssue[] = [];
  if (!fs.existsSync(nextStaticDir)) {
    return [
      {
        code: "BUILD_STATIC_DIR_MISSING",
        severity: "error",
        target: nextStaticDir,
        message: `Post-build scan directory does not exist: ${nextStaticDir}`,
      },
    ];
  }

  const bundleFiles = listFilesByExtensions(nextStaticDir, [
    ".js",
    ".mjs",
    ".cjs",
    ".json",
    ".map",
    ".css",
  ]);

  const forbiddenMarkers = [
    "distractorMisconceptions",
    "distractorRationales",
    "winningRationale",
    "src/curriculum/keys/",
    "content/curriculum/keys",
  ];

  // Build distinctive 40-char excerpts from each key's winning & distractor rationales
  const secretSnippets: Array<{ itemId: string; label: string; snippet: string }> = [];
  for (const key of keys) {
    if (key.winningRationale.length >= 25) {
      secretSnippets.push({
        itemId: key.itemId,
        label: "winningRationale",
        snippet: key.winningRationale.slice(0, 48),
      });
    }
    for (const opt of OPTION_LETTERS) {
      const rat = key.distractorRationales[opt];
      if (rat.length >= 25) {
        secretSnippets.push({
          itemId: key.itemId,
          label: `distractorRationales.${opt}`,
          snippet: rat.slice(0, 48),
        });
      }
    }
  }

  for (const filePath of bundleFiles) {
    const content = fs.readFileSync(filePath, "utf8");
    const relPath = path.relative(nextStaticDir, filePath);

    for (const marker of forbiddenMarkers) {
      if (content.includes(marker)) {
        issues.push({
          code: "BUILD_ARTIFACT_KEY_LEAK",
          severity: "error",
          target: relPath,
          message: `Client build bundle "${relPath}" contains forbidden server-only marker "${marker}"`,
        });
      }
    }

    for (const secret of secretSnippets) {
      if (content.includes(secret.snippet)) {
        issues.push({
          code: "BUILD_ARTIFACT_KEY_LEAK",
          severity: "error",
          target: relPath,
          message: `Client build bundle "${relPath}" leaks ${secret.label} from ${secret.itemId}`,
        });
      }
    }
  }

  return issues;
}

// ============================================================================
// 4. MASTER VERIFICATION ENGINE
// ============================================================================

function stripRuntimeNoteBlocks(mdx: string): string {
  return mdx.replace(/<RuntimeNote\b[\s\S]*?<\/RuntimeNote>/g, " ");
}

function checkStaleExamText(
  text: string,
  target: string,
  fieldLabel: string,
  issues: VerificationIssue[],
): void {
  for (const rule of STALE_PRE_V12_EXAM_LINT_RULES) {
    if (rule.pattern.test(text)) {
      issues.push({
        code: "STALE_EXAM_CLAIM",
        severity: "error",
        target,
        message: `[${rule.id}] ${fieldLabel} in ${target} contains stale pre-v1.2 exam claim: ${rule.description}`,
      });
    }
  }
}

function checkOfficialSampleFingerprints(
  text: string,
  target: string,
  issues: VerificationIssue[],
): void {
  for (const fp of OFFICIAL_SAMPLE_IP_FINGERPRINTS) {
    if (fp.pattern.test(text)) {
      issues.push({
        code: "OFFICIAL_SAMPLE_IP_FINGERPRINT",
        severity: "error",
        target,
        message: `[${fp.sampleId}] ${target} matches forbidden official Anthropic sample fingerprint: ${fp.description}`,
      });
    }
  }
}

function findMatchingSection17Rules(
  text: string,
): (typeof SECTION_17_OUT_OF_SCOPE_RULES)[number][] {
  const matches: (typeof SECTION_17_OUT_OF_SCOPE_RULES)[number][] = [];
  for (const rule of SECTION_17_OUT_OF_SCOPE_RULES) {
    if (rule.patterns.some((pat) => pat.test(text))) {
      matches.push(rule);
    }
  }
  return matches;
}

function validateLessonWidgetRefs(lesson: LessonPublic, issues: VerificationIssue[]): void {
  const nodeSet = new Set(lesson.widgetConfig.crossLinkTargets.nodeIds);
  const fileSet = new Set(lesson.widgetConfig.crossLinkTargets.fileIds);
  const presetSet = new Set(lesson.widgetConfig.presets.map((p) => p.id));
  const maxStepIndex = lesson.widgetConfig.crossLinkTargets.stepCount - 1;

  for (const ref of lesson.widgetRefTargets) {
    if (ref.kind === "node" && !nodeSet.has(ref.id)) {
      issues.push({
        code: "INVALID_WIDGET_REF",
        severity: "error",
        target: lesson.lessonId,
        message: `Lesson ${lesson.lessonId} <WidgetRef kind="node" id="${ref.id}"> not found in widget.config.ts crossLinkTargets.nodeIds`,
      });
    } else if (ref.kind === "lines" && !fileSet.has(ref.fileId)) {
      issues.push({
        code: "INVALID_WIDGET_REF",
        severity: "error",
        target: lesson.lessonId,
        message: `Lesson ${lesson.lessonId} <WidgetRef kind="lines" fileId="${ref.fileId}"> not found in widget.config.ts crossLinkTargets.fileIds`,
      });
    } else if (ref.kind === "preset" && !presetSet.has(ref.presetId)) {
      issues.push({
        code: "INVALID_WIDGET_REF",
        severity: "error",
        target: lesson.lessonId,
        message: `Lesson ${lesson.lessonId} <WidgetRef kind="preset" presetId="${ref.presetId}"> not found in widget.config.ts presets`,
      });
    } else if (ref.kind === "step" && (ref.stepIndex < 0 || ref.stepIndex > maxStepIndex)) {
      issues.push({
        code: "INVALID_WIDGET_REF",
        severity: "error",
        target: lesson.lessonId,
        message: `Lesson ${lesson.lessonId} <WidgetRef kind="step" stepIndex={${ref.stepIndex}}> out of range [0..${maxStepIndex}]`,
      });
    }
  }
}

export function verifyCurriculum(
  dataset: FullCurriculumDataset,
  options: VerifyCurriculumOptions = {},
): VerificationReport {
  const releaseMode = options.release ?? false;
  const issues: VerificationIssue[] = [];

  // 1. Re-validate all records with strict Zod schemas
  for (const topic of dataset.topics) {
    const parsed = TopicPublicSchema.safeParse(topic);
    if (!parsed.success) {
      issues.push({
        code: "SCHEMA_INVALID_TOPIC",
        severity: "error",
        target: topic.topicId,
        message: `Topic ${topic.topicId} failed schema validation: ${parsed.error.message}`,
      });
    }
  }

  for (const lesson of dataset.lessons) {
    const parsed = LessonPublicSchema.safeParse(lesson);
    if (!parsed.success) {
      issues.push({
        code: "SCHEMA_INVALID_LESSON",
        severity: "error",
        target: lesson.lessonId,
        message: `Lesson ${lesson.lessonId} failed schema validation: ${parsed.error.message}`,
      });
    }
  }

  // 2. Pool disjointness, unique itemId, and 1:1 public <-> server-only key parity
  const itemById = new Map<string, AssessmentItemPublic>();
  for (const item of dataset.items) {
    const parsed = AssessmentItemPublicSchema.safeParse(item);
    if (!parsed.success) {
      issues.push({
        code: "SCHEMA_INVALID_PUBLIC_ITEM",
        severity: "error",
        target: item.itemId,
        message: `Public item ${item.itemId} failed schema validation: ${parsed.error.message}`,
      });
    }
    if (itemById.has(item.itemId)) {
      issues.push({
        code: "DUPLICATE_ITEM_ID",
        severity: "error",
        target: item.itemId,
        message: `Duplicate itemId "${item.itemId}" detected across or within curriculum pools`,
      });
    } else {
      itemById.set(item.itemId, item);
    }
  }

  const keyById = new Map<string, AssessmentItemKey>();
  for (const key of dataset.keys) {
    const parsed = AssessmentItemKeySchema.safeParse(key);
    if (!parsed.success) {
      issues.push({
        code: "SCHEMA_INVALID_ITEM_KEY",
        severity: "error",
        target: key.itemId,
        message: `Key ${key.itemId} failed schema validation: ${parsed.error.message}`,
      });
    }
    if (keyById.has(key.itemId)) {
      issues.push({
        code: "DUPLICATE_KEY_ID",
        severity: "error",
        target: key.itemId,
        message: `Duplicate server-only key for itemId "${key.itemId}"`,
      });
    } else {
      keyById.set(key.itemId, key);
    }
  }

  for (const itemId of itemById.keys()) {
    if (!keyById.has(itemId)) {
      issues.push({
        code: "MISSING_SERVER_KEY",
        severity: "error",
        target: itemId,
        message: `Public item "${itemId}" has no matching server-only key entry`,
      });
    }
  }

  for (const itemId of keyById.keys()) {
    if (!itemById.has(itemId)) {
      issues.push({
        code: "ORPHAN_SERVER_KEY",
        severity: "error",
        target: itemId,
        message: `Server-only key "${itemId}" has no matching public item`,
      });
    }
  }

  // 3. supersession lineage validation (ADR-0009)
  for (const key of dataset.keys) {
    if (!key.supersedesId) continue;
    const supersededItem = itemById.get(key.supersedesId);
    const currentItem = itemById.get(key.itemId);
    if (!supersededItem) {
      issues.push({
        code: "INVALID_SUPERSEDES_REF",
        severity: "error",
        target: key.itemId,
        message: `Key "${key.itemId}" references unknown supersedesId "${key.supersedesId}"`,
      });
    } else {
      if (supersededItem.status !== "retired") {
        issues.push({
          code: "SUPERSEDED_ITEM_NOT_RETIRED",
          severity: "error",
          target: key.itemId,
          message: `Superseded item "${key.supersedesId}" must have status "retired" (found "${supersededItem.status}")`,
        });
      }
      if (currentItem && supersededItem.pool !== currentItem.pool) {
        issues.push({
          code: "SUPERSEDES_CROSS_POOL",
          severity: "error",
          target: key.itemId,
          message: `Item "${key.itemId}" (${currentItem.pool}) cannot supersede "${key.supersedesId}" (${supersededItem.pool}) across pools`,
        });
      }
    }
  }

  // 4. Lesson validation: testItemIds parity, stale claims, §17 prose guards, IP hygiene, WidgetRef, Widget dry-run
  let widgetDryRunsPassed = 0;
  for (const lesson of dataset.lessons) {
    for (const testItemId of lesson.testItemIds) {
      const testItem = itemById.get(testItemId);
      if (!testItem) {
        issues.push({
          code: "MISSING_LESSON_TEST_ITEM",
          severity: "error",
          target: lesson.lessonId,
          message: `Lesson ${lesson.lessonId} references missing Test item "${testItemId}"`,
        });
      } else if (testItem.pool !== "test" || testItem.lessonId !== lesson.lessonId) {
        issues.push({
          code: "MISMATCHED_LESSON_TEST_ITEM",
          severity: "error",
          target: lesson.lessonId,
          message: `Lesson ${lesson.lessonId} testItemId "${testItemId}" must belong to pool "test" and lessonId "${lesson.lessonId}"`,
        });
      }
    }

    // Stale-exam lint & IP hygiene on lesson prose
    checkStaleExamText(lesson.lessonMdx, lesson.lessonId, "lesson.mdx", issues);
    checkStaleExamText(lesson.simplerViewMdx, lesson.lessonId, "simpler-view.mdx", issues);
    checkOfficialSampleFingerprints(lesson.lessonMdx, lesson.lessonId, issues);
    for (const rn of lesson.runtimeNotes) {
      checkStaleExamText(
        rn.examTruth,
        `${lesson.lessonId}:${rn.id}`,
        "RuntimeNote.examTruth",
        issues,
      );
    }

    // §17 check on graded lesson prose (stripping explicit <RuntimeNote> blocks)
    const gradedLessonProse = stripRuntimeNoteBlocks(lesson.lessonMdx);
    for (const rule of findMatchingSection17Rules(gradedLessonProse)) {
      issues.push({
        code: "SECTION_17_OUT_OF_SCOPE",
        severity: "error",
        target: lesson.lessonId,
        message: `Lesson ${lesson.lessonId} lesson.mdx mentions §17 out-of-scope topic #${rule.id} (${rule.topic}) outside a RuntimeNote`,
      });
    }

    // WidgetRef cross-link validation
    validateLessonWidgetRefs(lesson, issues);

    // Deterministic Widget dry-run hook
    const engine = options.widgetEngines?.get(lesson.widgetEngineId);
    if (engine) {
      const dryRun = runWidgetContractDryRun(
        engine,
        lesson.widgetConfig.engineConfig,
        lesson.widgetConfig.goalSpec,
      );
      if (dryRun.passed) {
        widgetDryRunsPassed += 1;
      } else {
        for (const err of dryRun.errors) {
          issues.push({
            code: "WIDGET_DRY_RUN_FAILED",
            severity: "error",
            target: lesson.lessonId,
            message: err,
          });
        }
      }
    } else if (releaseMode) {
      issues.push({
        code: "MISSING_WIDGET_ENGINE",
        severity: "error",
        target: lesson.lessonId,
        message: `Release mode requires registered WidgetEngine for "${lesson.widgetEngineId}"`,
      });
    }
  }

  // 5. Per-item content lint (active items only; retired items remain immutable archive)
  const activeItems = dataset.items.filter((i) => i.status !== "retired");
  const retiredItems = dataset.items.filter((i) => i.status === "retired");
  const verifiedItems = dataset.items.filter((i) => i.status === "verified");

  for (const item of activeItems) {
    const key = keyById.get(item.itemId);
    if (!key) continue;

    // Stale pre-v1.2 claims across all public & key text
    const combinedItemText = [
      item.scenarioBrief,
      item.artifactExhibit?.content ?? "",
      item.stem,
      item.options.A,
      item.options.B,
      item.options.C,
      item.options.D,
      key.winningRationale,
      key.distractorRationales.A,
      key.distractorRationales.B,
      key.distractorRationales.C,
      key.distractorRationales.D,
    ].join("\n");
    checkStaleExamText(combinedItemText, item.itemId, "AssessmentItem", issues);

    // Official sample IP hygiene
    checkOfficialSampleFingerprints(
      `${item.scenarioBrief}\n${item.stem}\n${item.options.A}\n${item.options.B}\n${item.options.C}\n${item.options.D}`,
      item.itemId,
      issues,
    );

    // Distractor-aware §17 out-of-scope guards
    // (a) Strictly banned in scenarioBrief, exhibit, stem, winning option, winningRationale
    const strictlyInScopeText = [
      item.scenarioBrief,
      item.artifactExhibit?.content ?? "",
      item.stem,
      item.options[key.correctOption],
      key.winningRationale,
    ].join("\n");

    for (const rule of findMatchingSection17Rules(strictlyInScopeText)) {
      issues.push({
        code: "SECTION_17_OUT_OF_SCOPE",
        severity: "error",
        target: item.itemId,
        message: `Item ${item.itemId} violates §17 out-of-scope topic #${rule.id} (${rule.topic}) in stem, exhibit, winning option, or winning rationale`,
      });
    }

    // (b) Validate allowOutOfScopeDistractor only references rules that permit distractor exceptions
    if (key.allowOutOfScopeDistractor) {
      for (const topicId of key.allowOutOfScopeDistractor.section17TopicIds) {
        const rule = SECTION_17_OUT_OF_SCOPE_RULES.find((r) => r.id === topicId);
        if (!rule?.allowDistractorException) {
          issues.push({
            code: "SECTION_17_DISALLOWED_EXCEPTION",
            severity: "error",
            target: item.itemId,
            message: `Item ${item.itemId} allowOutOfScopeDistractor cites §17 topic #${topicId}, which does not permit distractor exceptions`,
          });
        }
      }
    }

    // (c) Wrong options & their rationales: allowed ONLY if explicitly exempted for EVERY triggered rule
    for (const opt of OPTION_LETTERS) {
      if (opt === key.correctOption) continue;
      const optText = `${item.options[opt]}\n${key.distractorRationales[opt]}`;
      const triggeredRules = findMatchingSection17Rules(optText);
      for (const rule of triggeredRules) {
        const exempted =
          rule.allowDistractorException &&
          key.allowOutOfScopeDistractor?.options.includes(opt) &&
          key.allowOutOfScopeDistractor.section17TopicIds.includes(rule.id);
        if (!exempted) {
          issues.push({
            code: "SECTION_17_OUT_OF_SCOPE",
            severity: "error",
            target: item.itemId,
            message: `Item ${item.itemId} wrong option ${opt} triggers §17 topic #${rule.id} (${rule.topic}) without a valid allowOutOfScopeDistractor exemption`,
          });
        }
      }
    }
  }

  // 6. Cross-pool & intra-pool 5-word shingle Jaccard near-duplicate detection (>= 0.75)
  const shingleCache = activeItems.map((item) => ({
    itemId: item.itemId,
    shingles: buildShingles(itemComparisonText(item)),
  }));

  for (let i = 0; i < shingleCache.length; i += 1) {
    const a = shingleCache[i];
    if (!a) continue;
    for (let j = i + 1; j < shingleCache.length; j += 1) {
      const b = shingleCache[j];
      if (!b) continue;
      let intersection = 0;
      for (const s of a.shingles) {
        if (b.shingles.has(s)) intersection += 1;
      }
      const union = a.shingles.size + b.shingles.size - intersection;
      const jaccard = union === 0 ? 0 : intersection / union;
      if (jaccard >= NEAR_DUPLICATE_JACCARD_THRESHOLD) {
        issues.push({
          code: "NEAR_DUPLICATE_ITEM",
          severity: "error",
          target: `${a.itemId} <-> ${b.itemId}`,
          message: `Items "${a.itemId}" and "${b.itemId}" exceed 5-word shingle Jaccard threshold (${jaccard.toFixed(3)} >= ${NEAR_DUPLICATE_JACCARD_THRESHOLD})`,
        });
      }
    }
  }

  // 7. Answer-key distribution balance (22%-28% per letter globally & per pool, <=2 per 4-item Test, <=3 consecutive)
  const globalLetterCounts: Record<OptionLetter, number> = { A: 0, B: 0, C: 0, D: 0 };
  const poolLetterCounts: Record<"test" | "drill" | "mock", Record<OptionLetter, number>> = {
    test: { A: 0, B: 0, C: 0, D: 0 },
    drill: { A: 0, B: 0, C: 0, D: 0 },
    mock: { A: 0, B: 0, C: 0, D: 0 },
  };
  const poolCounts: Record<"test" | "drill" | "mock", number> = {
    test: 0,
    drill: 0,
    mock: 0,
  };

  for (const item of activeItems) {
    poolCounts[item.pool] += 1;
    const key = keyById.get(item.itemId);
    if (!key) continue;
    globalLetterCounts[key.correctOption] += 1;
    poolLetterCounts[item.pool][key.correctOption] += 1;
  }

  const checkLetterShares = (
    counts: Record<OptionLetter, number>,
    total: number,
    scopeLabel: string,
  ): void => {
    if (total === 0) return;
    if (!releaseMode && total < KEY_BALANCE_MIN_POOL_SIZE) return;
    for (const letter of OPTION_LETTERS) {
      const share = counts[letter] / total;
      if (share < KEY_BALANCE_MIN_SHARE || share > KEY_BALANCE_MAX_SHARE) {
        issues.push({
          code: "ANSWER_KEY_IMBALANCE",
          severity: "error",
          target: scopeLabel,
          message: `${scopeLabel} key share for "${letter}" is ${(share * 100).toFixed(1)}% (${counts[letter]}/${total}), outside allowed 22%-28% range`,
        });
      }
    }
  };

  checkLetterShares(globalLetterCounts, activeItems.length, "global");
  for (const pool of ["test", "drill", "mock"] as const) {
    checkLetterShares(poolLetterCounts[pool], poolCounts[pool], `pool:${pool}`);
  }

  // Per-4-item Test max 2 identical keys
  for (const lesson of dataset.lessons) {
    const lessonCounts: Record<OptionLetter, number> = { A: 0, B: 0, C: 0, D: 0 };
    for (const itemId of lesson.testItemIds) {
      const key = keyById.get(itemId);
      if (key) {
        lessonCounts[key.correctOption] += 1;
      }
    }
    for (const letter of OPTION_LETTERS) {
      if (lessonCounts[letter] > 2) {
        issues.push({
          code: "TEST_KEY_CONCENTRATION",
          severity: "error",
          target: lesson.lessonId,
          message: `Lesson ${lesson.lessonId} Test assigns key "${letter}" to ${lessonCounts[letter]}/4 items (max 2 allowed)`,
        });
      }
    }
  }

  // Max 3 consecutive identical keys within each ordered item file
  for (const fileSource of dataset.itemFiles) {
    let prev: OptionLetter | null = null;
    let streak = 0;
    for (const item of fileSource.items) {
      if (item.status === "retired") continue;
      const key = keyById.get(item.itemId);
      if (!key) continue;
      if (key.correctOption === prev) {
        streak += 1;
        if (streak > 3) {
          issues.push({
            code: "CONSECUTIVE_KEY_RUN",
            severity: "error",
            target: item.itemId,
            message: `More than 3 consecutive "${key.correctOption}" answer keys ending at ${item.itemId} in ${fileSource.filePath}`,
          });
        }
      } else {
        prev = key.correctOption;
        streak = 1;
      }
    }
  }

  // 8. Strict Mock Exam block & complementary pairing checks
  const activeMockItems = activeItems.filter((i) => i.pool === "mock");
  if (activeMockItems.length > 0 || releaseMode) {
    const descriptors: VerifiedMockItemDescriptor[] = [];
    for (const item of activeMockItems) {
      const key = keyById.get(item.itemId);
      if (key && item.mockBlock) {
        descriptors.push({
          itemId: item.itemId,
          scenarioId: item.scenarioId,
          mockBlock: item.mockBlock,
          examDomain: key.examDomain,
        });
      }
    }

    // In incremental PR mode, validate any complete 10-item blocks present; in full 120 or --release, run full simulation
    if (releaseMode || descriptors.length === 120) {
      const sim = simulateComplementaryMockPairings(descriptors);
      for (const err of sim.errors) {
        issues.push({
          code: "MOCK_EXAM_BLUEPRINT_MATH",
          severity: "error",
          target: "pool:mock",
          message: err,
        });
      }
    } else {
      const partialBuckets = new Map<string, VerifiedMockItemDescriptor[]>();
      for (const d of descriptors) {
        const bKey = `${d.scenarioId}::${d.mockBlock}`;
        const list = partialBuckets.get(bKey) ?? [];
        list.push(d);
        partialBuckets.set(bKey, list);
      }
      for (const [bKey, bucket] of partialBuckets.entries()) {
        const firstEntry = bucket[0];
        if (!firstEntry) continue;
        const blockId = firstEntry.mockBlock;
        const expected = MOCK_BLOCK_DOMAIN_BUDGETS[blockId];
        if (bucket.length > 10) {
          issues.push({
            code: "MOCK_EXAM_BLUEPRINT_MATH",
            severity: "error",
            target: bKey,
            message: `Strict Mock block ${bKey} exceeds 10 items (${bucket.length})`,
          });
        } else if (bucket.length === 10) {
          const obs = emptyDomainVector();
          for (const d of bucket) obs[d.examDomain] += 1;
          if (!domainVectorsEqual(obs, expected)) {
            issues.push({
              code: "MOCK_EXAM_BLUEPRINT_MATH",
              severity: "error",
              target: bKey,
              message: `Strict Mock block ${bKey} vector ${formatDomainVector(obs)} != expected ${formatDomainVector(expected)}`,
            });
          }
        }
      }
    }
  }

  // 9. Strict `--release` completion & blueprint coverage gates
  const verifiedTopicsCount = dataset.topics.filter((t) => t.status === "verified").length;
  const verifiedLessonsCount = dataset.lessons.filter((l) => l.status === "verified").length;

  if (releaseMode) {
    if (dataset.topics.length !== TOPIC_IDS.length || verifiedTopicsCount !== TOPIC_IDS.length) {
      issues.push({
        code: "RELEASE_TOPIC_COUNT",
        severity: "error",
        message: `Release mode requires all ${TOPIC_IDS.length} Topics to be verified (found ${verifiedTopicsCount}/${dataset.topics.length})`,
      });
    }

    if (
      dataset.lessons.length !== LESSON_IDS.length ||
      verifiedLessonsCount !== LESSON_IDS.length
    ) {
      issues.push({
        code: "RELEASE_LESSON_COUNT",
        severity: "error",
        message: `Release mode requires all ${LESSON_IDS.length} Lessons to be verified (found ${verifiedLessonsCount}/${dataset.lessons.length})`,
      });
    }

    const draftItems = dataset.items.filter((i) => i.status === "draft");
    if (draftItems.length > 0) {
      issues.push({
        code: "RELEASE_DRAFT_ITEMS_PRESENT",
        severity: "error",
        message: `Release mode forbids draft items (found ${draftItems.length} draft items)`,
      });
    }

    if (verifiedItems.length !== 354) {
      issues.push({
        code: "RELEASE_ITEM_COUNT",
        severity: "error",
        message: `Release mode requires exactly 354 verified Assessment Items (found ${verifiedItems.length})`,
      });
    }

    if (poolCounts.test !== 144 || poolCounts.drill !== 90 || poolCounts.mock !== 120) {
      issues.push({
        code: "RELEASE_POOL_COUNTS",
        severity: "error",
        message: `Release mode requires pool counts test=144, drill=90, mock=120 (found test=${poolCounts.test}, drill=${poolCounts.drill}, mock=${poolCounts.mock})`,
      });
    }

    // All 30 Task Statements covered by verified items
    const coveredTs = new Set<string>();
    const conceptPrimaryCounts = new Map<string, number>();
    const misItemSets = new Map<string, Set<string>>();
    const drillCountsByScenario = new Map<ExamScenarioId, number>();

    for (const item of verifiedItems) {
      if (item.pool === "drill") {
        drillCountsByScenario.set(
          item.scenarioId,
          (drillCountsByScenario.get(item.scenarioId) ?? 0) + 1,
        );
      }
      const key = keyById.get(item.itemId);
      if (!key) continue;
      coveredTs.add(key.taskStatementId);
      conceptPrimaryCounts.set(
        key.primaryConceptId,
        (conceptPrimaryCounts.get(key.primaryConceptId) ?? 0) + 1,
      );
      for (const opt of OPTION_LETTERS) {
        const mis = key.distractorMisconceptions[opt];
        if (mis) {
          const set = misItemSets.get(mis) ?? new Set<string>();
          set.add(item.itemId);
          misItemSets.set(mis, set);
        }
      }
    }

    for (const tsId of TASK_STATEMENT_IDS) {
      if (!coveredTs.has(tsId)) {
        issues.push({
          code: "RELEASE_TASK_STATEMENT_UNCOVERED",
          severity: "error",
          target: tsId,
          message: `Release mode requires verified coverage for Task Statement ${tsId}`,
        });
      }
    }

    for (const sId of EXAM_SCENARIO_IDS) {
      const drillCount = drillCountsByScenario.get(sId) ?? 0;
      if (drillCount !== 15) {
        issues.push({
          code: "RELEASE_DRILL_SCENARIO_COUNT",
          severity: "error",
          target: sId,
          message: `Release mode requires exactly 15 verified Scenario Drill items for ${sId} (found ${drillCount})`,
        });
      }
    }

    for (const cId of CONCEPT_IDS) {
      const count = conceptPrimaryCounts.get(cId) ?? 0;
      if (count < 2) {
        issues.push({
          code: "RELEASE_CONCEPT_UNDERCOVERED",
          severity: "error",
          target: cId,
          message: `Concept "${cId}" has only ${count} primary verified item(s) (minimum 2 required in --release)`,
        });
      }
    }

    for (const misCode of MISCONCEPTION_IDS) {
      const def = MISCONCEPTIONS[misCode];
      const minRequired = def.allowSingleItemFallback ? 1 : 2;
      const count = misItemSets.get(misCode)?.size ?? 0;
      if (count < minRequired) {
        issues.push({
          code: "RELEASE_MISCONCEPTION_UNDERCOVERED",
          severity: "error",
          target: misCode,
          message: `Misconception "${misCode}" appears in ${count} distinct verified item(s) (minimum ${minRequired} required in --release)`,
        });
      }
    }

    const checkOptionLengthBalance = (
      scopedItems: readonly AssessmentItemPublic[],
      scopeLabel: string,
    ): void => {
      let total = 0;
      let winSoleLongest = 0;
      let winSoleShortest = 0;
      let ratioSum = 0;
      let ratioCount = 0;

      for (const item of scopedItems) {
        const key = keyById.get(item.itemId);
        if (!key) continue;
        const winLen = item.options[key.correctOption].length;
        const loseLens = OPTION_LETTERS.filter((opt) => opt !== key.correctOption).map(
          (opt) => item.options[opt].length,
        );
        if (loseLens.length === 0) continue;
        total += 1;
        if (winLen > Math.max(...loseLens)) {
          winSoleLongest += 1;
        }
        if (winLen < Math.min(...loseLens)) {
          winSoleShortest += 1;
        }
        const loseAvg = loseLens.reduce((sum, len) => sum + len, 0) / loseLens.length;
        if (loseAvg > 0) {
          ratioSum += winLen / loseAvg;
          ratioCount += 1;
        }
      }

      if (total === 0) return;
      const soleLongestShare = winSoleLongest / total;
      if (soleLongestShare > OPTION_LENGTH_MAX_SOLE_LONGEST_SHARE) {
        issues.push({
          code: "RELEASE_OPTION_LENGTH_IMBALANCE",
          severity: "error",
          target: scopeLabel,
          message: `${scopeLabel} winning option is strictly sole longest on ${(soleLongestShare * 100).toFixed(1)}% (${winSoleLongest}/${total}) of items, exceeding max ${(OPTION_LENGTH_MAX_SOLE_LONGEST_SHARE * 100).toFixed(0)}%`,
        });
      }
      const soleShortestShare = winSoleShortest / total;
      if (soleShortestShare > OPTION_LENGTH_MAX_SOLE_SHORTEST_SHARE) {
        issues.push({
          code: "RELEASE_OPTION_LENGTH_IMBALANCE",
          severity: "error",
          target: scopeLabel,
          message: `${scopeLabel} winning option is strictly sole shortest on ${(soleShortestShare * 100).toFixed(1)}% (${winSoleShortest}/${total}) of items, exceeding max ${(OPTION_LENGTH_MAX_SOLE_SHORTEST_SHARE * 100).toFixed(0)}%`,
        });
      }
      if (ratioCount > 0) {
        const meanWinToLoseLenRatio = ratioSum / ratioCount;
        if (
          meanWinToLoseLenRatio < OPTION_LENGTH_MIN_MEAN_RATIO ||
          meanWinToLoseLenRatio > OPTION_LENGTH_MAX_MEAN_RATIO
        ) {
          issues.push({
            code: "RELEASE_OPTION_LENGTH_IMBALANCE",
            severity: "error",
            target: scopeLabel,
            message: `${scopeLabel} mean win/lose length ratio is ${meanWinToLoseLenRatio.toFixed(3)} (n=${ratioCount}), outside allowed [${OPTION_LENGTH_MIN_MEAN_RATIO.toFixed(2)}, ${OPTION_LENGTH_MAX_MEAN_RATIO.toFixed(2)}]`,
          });
        }
      }
    };

    checkOptionLengthBalance(verifiedItems, "global");
    for (const pool of ["test", "drill", "mock"] as const) {
      checkOptionLengthBalance(
        verifiedItems.filter((item) => item.pool === pool),
        `pool:${pool}`,
      );
    }

    if (options.widgetEngines) {
      for (const engineId of WIDGET_ENGINE_IDS) {
        if (!options.widgetEngines.has(engineId)) {
          issues.push({
            code: "RELEASE_MISSING_WIDGET_ENGINE",
            severity: "error",
            target: engineId,
            message: `Release mode requires all 12 Widget engines; missing "${engineId}"`,
          });
        }
      }
    }
  }

  // 10. Source-level key leakage & IP scan + optional post-build `.next/static` scan
  if (!options.skipSourceScan) {
    const srcRoot = options.srcRoot ?? path.resolve(dataset.rootDir, "..");
    if (fs.existsSync(srcRoot)) {
      issues.push(...scanSourceForKeyLeakage(srcRoot));
    }
  }

  if (options.postBuildDir) {
    issues.push(...scanBuildArtifactsForKeyLeakage(options.postBuildDir, dataset.keys));
  }

  const totalActive = activeItems.length || 1;
  const answerKeyShares: Record<OptionLetter, number> = {
    A: Number((globalLetterCounts.A / totalActive).toFixed(4)),
    B: Number((globalLetterCounts.B / totalActive).toFixed(4)),
    C: Number((globalLetterCounts.C / totalActive).toFixed(4)),
    D: Number((globalLetterCounts.D / totalActive).toFixed(4)),
  };

  return {
    ok: issues.every((i) => i.severity !== "error"),
    releaseMode,
    summary: {
      topicsCount: dataset.topics.length,
      verifiedTopicsCount,
      lessonsCount: dataset.lessons.length,
      verifiedLessonsCount,
      activeItemsCount: activeItems.length,
      verifiedItemsCount: verifiedItems.length,
      retiredItemsCount: retiredItems.length,
      poolCounts,
      answerKeyShares,
      widgetDryRunsPassed,
    },
    issues,
  };
}
