/**
 * Intercept — Curriculum & Assessment Zod Schemas (Public vs Server-Only Key Split)
 *
 * Physical isolation contract (ADR-0006, ADR-0009):
 * - Client-safe schemas (`TopicPublic`, `LessonPublic`, `WidgetConfig`, `RuntimeNote`,
 *   `AssessmentItemPublic`) NEVER carry answer keys, rationales, or Misconception tags.
 * - `AssessmentItemKey` lives strictly inside `import 'server-only'` files under
 *   `src/curriculum/keys/**` and is NEVER imported by client components or bundled
 *   into `.next/static/**`.
 *
 * Mirrors: `src/curriculum/schema.ts`
 */

import { z } from "zod";
import {
  BreakFixGoalSpecSchema,
  MANDATORY_WIDGET_PRESETS,
  WidgetEngineIdSchema,
  WidgetRefTargetSchema,
} from "@/widgets/contract";
import {
  ACTIVE_BLUEPRINT_VERSION,
  CONCEPT_IDS,
  CONCEPTS,
  DISTRACTOR_ARCHETYPE_IDS,
  EXAM_DOMAIN_IDS,
  EXAM_SCENARIO_IDS,
  EXAM_SCENARIOS,
  isAllowlistedSourceUrl,
  LESSON_IDS,
  MISCONCEPTION_IDS,
  TASK_STATEMENT_IDS,
  TASK_STATEMENTS,
  TOPIC_IDS,
  TOPICS_CATALOG,
} from "./registries";

// ============================================================================
// 1. PRIMITIVE REGISTRY SCHEMAS
// ============================================================================

export const CurriculumStatusSchema = z.enum(["draft", "verified", "retired"]);
export type CurriculumStatus = z.infer<typeof CurriculumStatusSchema>;

export const OptionLetterSchema = z.enum(["A", "B", "C", "D"]);
export type OptionLetter = z.infer<typeof OptionLetterSchema>;

export const AssessmentPoolSchema = z.enum(["test", "drill", "mock"]);
export type AssessmentPool = z.infer<typeof AssessmentPoolSchema>;

export const MockBlockSchema = z.enum(["typeA-half1", "typeA-half2", "typeB-half1", "typeB-half2"]);
export type MockBlock = z.infer<typeof MockBlockSchema>;

export const ExamDomainIdSchema = z.enum(EXAM_DOMAIN_IDS);
export const TaskStatementIdSchema = z.enum(TASK_STATEMENT_IDS);
export const ExamScenarioIdSchema = z.enum(EXAM_SCENARIO_IDS);
export const DistractorArchetypeIdSchema = z.enum(DISTRACTOR_ARCHETYPE_IDS);
export const TopicIdSchema = z.enum(TOPIC_IDS);
export const LessonIdSchema = z.enum(LESSON_IDS);

export const ConceptIdSchema = z.enum(
  CONCEPT_IDS as [(typeof CONCEPT_IDS)[number], ...(typeof CONCEPT_IDS)[number][]],
);

export const MisconceptionIdSchema = z.enum(
  MISCONCEPTION_IDS as [
    (typeof MISCONCEPTION_IDS)[number],
    ...(typeof MISCONCEPTION_IDS)[number][],
  ],
);

export const IsoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected ISO date YYYY-MM-DD");

export const BlueprintVersionSchema = z
  .string()
  .regex(/^\d+\.\d+$/, 'Expected blueprint version like "1.2"');

export const ItemIdSchema = z
  .string()
  .regex(/^item-(test|drill|mock)-[a-z0-9-]+$/, "Item ID must match item-(test|drill|mock)-<slug>");
export type ItemId = z.infer<typeof ItemIdSchema>;

export const AllowlistedSourceUrlSchema = z.string().refine((val) => isAllowlistedSourceUrl(val), {
  message:
    "URL must be an HTTPS link on an allowlisted primary-source domain (platform.claude.com/docs, code.claude.com, docs.anthropic.com, www.anthropic.com, github.com/anthropics, modelcontextprotocol.io) or the official CCAR-F v1.2 Exam Guide PDF.",
});

// ============================================================================
// 2. RUNTIME NOTE SCHEMA (ADR-0002 — Never Graded, Strictly Dated & Cited)
// ============================================================================

export const RuntimeNoteSchema = z
  .object({
    id: z.string().regex(/^RN-\d{2,3}$/, "RuntimeNote id must match RN-01..RN-999"),
    title: z.string().min(4).max(160),
    examTruth: z.string().min(10),
    runtimeBehavior: z.string().min(10),
    verifiedAt: IsoDateSchema,
    sourceUrl: AllowlistedSourceUrlSchema,
    additionalSourceUrls: z.array(AllowlistedSourceUrlSchema).optional(),
    examBlueprintVersion: BlueprintVersionSchema.default(ACTIVE_BLUEPRINT_VERSION),
    scope: z.literal("runtime-note"),
    affectedTaskStatements: z.array(TaskStatementIdSchema).min(1).optional(),
  })
  .strict();

export type RuntimeNote = z.infer<typeof RuntimeNoteSchema>;

// ============================================================================
// 3. DECLARATIVE WIDGET CONFIG SCHEMA (Client-Safe)
// ============================================================================

export const WidgetPresetMetaSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(2),
    description: z.string().min(5),
  })
  .strict();

export const WidgetConfigSchema = z
  .object({
    widgetId: z.string().regex(/^widget-[a-z0-9-]+$/, "widgetId must match widget-<slug>"),
    engineId: WidgetEngineIdSchema,
    title: z.string().min(4).max(140),
    simplerViewSummary: z.string().min(10),
    presets: z
      .array(WidgetPresetMetaSchema)
      .min(3)
      .superRefine((presets, ctx) => {
        const ids = new Set(presets.map((p) => p.id));
        if (ids.size !== presets.length) {
          ctx.addIssue({
            code: "custom",
            message: "Widget presets must have unique ids",
          });
        }
        for (const mandatory of MANDATORY_WIDGET_PRESETS) {
          if (!ids.has(mandatory)) {
            ctx.addIssue({
              code: "custom",
              message: `Widget presets missing mandatory preset "${mandatory}"`,
            });
          }
        }
      }),
    goalSpec: BreakFixGoalSpecSchema,
    crossLinkTargets: z
      .object({
        nodeIds: z.array(z.string().min(1)),
        fileIds: z.array(z.string().min(1)).default([]),
        stepCount: z.number().int().min(1),
      })
      .strict(),
    engineConfig: z.record(z.string(), z.unknown()),
  })
  .strict();

export type WidgetConfig = z.infer<typeof WidgetConfigSchema>;

// ============================================================================
// 4. TOPIC & LESSON PUBLIC SCHEMAS (Client-Safe)
// ============================================================================

export const TopicPublicSchema = z
  .object({
    topicId: TopicIdSchema,
    sortOrder: z.number().int().min(1).max(6),
    slug: z.string().regex(/^[a-z0-9-]+$/),
    title: z.string().min(4),
    subtitle: z.string().min(10),
    examDomain: ExamDomainIdSchema.nullable(),
    weightPercent: z.number().int().min(0).max(100).nullable(),
    lessonIds: z.array(LessonIdSchema).min(5).max(7),
    blueprintVersion: BlueprintVersionSchema,
    status: CurriculumStatusSchema,
  })
  .strict();

export type TopicPublic = z.infer<typeof TopicPublicSchema>;

/**
 * Metadata authored in `meta.ts` inside each Lesson directory.
 * Combined with `lesson.mdx`, `simpler-view.mdx`, `widget.config.ts`, and `runtime-notes.ts`
 * by the curriculum loader into a validated `LessonPublic`.
 */
export const LessonMetaSchema = z
  .object({
    lessonId: LessonIdSchema,
    topicId: TopicIdSchema,
    sortOrder: z.number().int().min(1).max(7),
    slug: z.string().regex(/^[a-z0-9-]+$/),
    title: z.string().min(5),
    subtitle: z.string().min(10),
    estimatedMinutes: z.number().int().min(4).max(15),
    examDomain: ExamDomainIdSchema.nullable(),
    taskStatementId: TaskStatementIdSchema.nullable(),
    taskStatementIds: z.array(TaskStatementIdSchema).min(1),
    examScenarioId: ExamScenarioIdSchema,
    primaryConceptIds: z.array(ConceptIdSchema).min(1),
    widgetEngineId: WidgetEngineIdSchema,
    testItemIds: z.array(ItemIdSchema).length(4),
    blueprintVersion: BlueprintVersionSchema,
    contentVersion: z.number().int().min(1),
    status: CurriculumStatusSchema,
  })
  .strict()
  .superRefine((meta, ctx) => {
    const topicCatalogEntry = TOPICS_CATALOG[meta.topicId];
    if (!topicCatalogEntry.lessonIds.includes(meta.lessonId)) {
      ctx.addIssue({
        code: "custom",
        path: ["lessonId"],
        message: `lessonId "${meta.lessonId}" does not belong to topic "${meta.topicId}"`,
      });
    }

    const isTopic6 = meta.topicId === "topic-6-exam-scenarios";
    if (isTopic6) {
      if (meta.examDomain !== null) {
        ctx.addIssue({
          code: "custom",
          path: ["examDomain"],
          message: "Topic 6 synthesis Lessons must set examDomain: null",
        });
      }
      if (meta.taskStatementId !== null) {
        ctx.addIssue({
          code: "custom",
          path: ["taskStatementId"],
          message: "Topic 6 synthesis Lessons must set taskStatementId: null",
        });
      }
    } else {
      if (meta.examDomain === null || meta.taskStatementId === null) {
        ctx.addIssue({
          code: "custom",
          path: ["taskStatementId"],
          message: "Topics 1-5 Lessons must specify both examDomain and taskStatementId",
        });
      } else {
        const ts = TASK_STATEMENTS[meta.taskStatementId];
        if (ts.examDomain !== meta.examDomain) {
          ctx.addIssue({
            code: "custom",
            path: ["examDomain"],
            message: `taskStatementId "${meta.taskStatementId}" belongs to ${ts.examDomain}, not ${meta.examDomain}`,
          });
        }
        if (ts.lessonId !== meta.lessonId) {
          ctx.addIssue({
            code: "custom",
            path: ["taskStatementId"],
            message: `taskStatementId "${meta.taskStatementId}" maps to "${ts.lessonId}", not "${meta.lessonId}"`,
          });
        }
        if (!meta.taskStatementIds.includes(meta.taskStatementId)) {
          ctx.addIssue({
            code: "custom",
            path: ["taskStatementIds"],
            message: `taskStatementIds must include primary taskStatementId "${meta.taskStatementId}"`,
          });
        }
      }
    }
    const uniqueTestIds = new Set(meta.testItemIds);
    if (uniqueTestIds.size !== meta.testItemIds.length) {
      ctx.addIssue({
        code: "custom",
        path: ["testItemIds"],
        message: "testItemIds must contain 4 distinct item IDs",
      });
    }
  });

export type LessonMeta = z.infer<typeof LessonMetaSchema>;

export const LessonPublicSchema = LessonMetaSchema.extend({
  widgetConfig: WidgetConfigSchema,
  lessonMdx: z.string().min(80),
  simplerViewMdx: z.string().min(80),
  runtimeNotes: z.array(RuntimeNoteSchema),
  widgetRefTargets: z.array(WidgetRefTargetSchema).default([]),
})
  .strict()
  .superRefine((lesson, ctx) => {
    if (lesson.widgetConfig.engineId !== lesson.widgetEngineId) {
      ctx.addIssue({
        code: "custom",
        path: ["widgetConfig", "engineId"],
        message: `widgetConfig.engineId (${lesson.widgetConfig.engineId}) must match lesson.widgetEngineId (${lesson.widgetEngineId})`,
      });
    }
  });

export type LessonPublic = z.infer<typeof LessonPublicSchema>;

// ============================================================================
// 5. ASSESSMENT ITEM PUBLIC SCHEMA (Client-Safe — Zero Keys/Rationales)
// ============================================================================

export const ArtifactExhibitSchema = z
  .object({
    title: z.string().min(3).max(120),
    kind: z.enum([
      "code",
      "json",
      "yaml",
      "markdown",
      "terminal",
      "log",
      "architecture_table",
      "diff",
    ]),
    language: z.string().min(1).max(32).optional(),
    filename: z.string().min(1).max(160).optional(),
    content: z.string().min(10),
  })
  .strict();

export type ArtifactExhibit = z.infer<typeof ArtifactExhibitSchema>;

export const OptionsRecordSchema = z
  .object({
    A: z.string().min(5),
    B: z.string().min(5),
    C: z.string().min(5),
    D: z.string().min(5),
  })
  .strict();

export type OptionsRecord = z.infer<typeof OptionsRecordSchema>;

export const AssessmentItemPublicSchema = z
  .object({
    itemId: ItemIdSchema,
    pool: AssessmentPoolSchema,
    lessonId: LessonIdSchema.optional(),
    scenarioId: ExamScenarioIdSchema,
    mockBlock: MockBlockSchema.optional(),
    scenarioBrief: z.string().min(20),
    artifactExhibit: ArtifactExhibitSchema.optional(),
    stem: z.string().min(20),
    options: OptionsRecordSchema,
    status: CurriculumStatusSchema,
    contentVersion: z.number().int().min(1),
    blueprintVersion: BlueprintVersionSchema,
  })
  .strict()
  .superRefine((item, ctx) => {
    // Pool <-> itemId prefix check
    const expectedPrefix = `item-${item.pool}-`;
    if (!item.itemId.startsWith(expectedPrefix)) {
      ctx.addIssue({
        code: "custom",
        path: ["itemId"],
        message: `Pool "${item.pool}" itemId must start with "${expectedPrefix}" (got "${item.itemId}")`,
      });
    }

    // lessonId required iff pool === 'test'
    if (item.pool === "test" && !item.lessonId) {
      ctx.addIssue({
        code: "custom",
        path: ["lessonId"],
        message: 'Test items (pool: "test") MUST specify lessonId',
      });
    }
    if (item.pool !== "test" && item.lessonId !== undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["lessonId"],
        message: `Pool "${item.pool}" items MUST NOT set lessonId`,
      });
    }

    // mockBlock required iff pool === 'mock', and must match scenario Type A/B
    if (item.pool === "mock") {
      if (!item.mockBlock) {
        ctx.addIssue({
          code: "custom",
          path: ["mockBlock"],
          message: 'Strict Mock Exam items (pool: "mock") MUST specify mockBlock',
        });
      } else {
        const scenario = EXAM_SCENARIOS[item.scenarioId];
        if (!scenario.allowedMockBlocks.includes(item.mockBlock)) {
          ctx.addIssue({
            code: "custom",
            path: ["mockBlock"],
            message: `Scenario ${item.scenarioId} is Type-${scenario.mockScenarioType} and only allows mockBlock in [${scenario.allowedMockBlocks.join(", ")}]`,
          });
        }
      }
    } else if (item.mockBlock !== undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["mockBlock"],
        message: `Pool "${item.pool}" items MUST NOT set mockBlock`,
      });
    }
  });

export type AssessmentItemPublic = z.infer<typeof AssessmentItemPublicSchema>;

// ============================================================================
// 6. ASSESSMENT ITEM KEY SCHEMA (STRICTLY `import 'server-only'` FILES)
// ============================================================================

export const AllowOutOfScopeDistractorSchema = z
  .object({
    options: z.array(OptionLetterSchema).min(1).max(3),
    section17TopicIds: z.array(z.number().int().min(1).max(16)).min(1),
    reason: z.string().min(10),
  })
  .strict();

export type AllowOutOfScopeDistractor = z.infer<typeof AllowOutOfScopeDistractorSchema>;

export const DistractorRationalesSchema = z
  .object({
    A: z.string().min(20),
    B: z.string().min(20),
    C: z.string().min(20),
    D: z.string().min(20),
  })
  .strict();

export const DistractorMisconceptionsSchema = z
  .object({
    A: MisconceptionIdSchema.optional(),
    B: MisconceptionIdSchema.optional(),
    C: MisconceptionIdSchema.optional(),
    D: MisconceptionIdSchema.optional(),
  })
  .strict();

export const AssessmentItemKeySchema = z
  .object({
    itemId: ItemIdSchema,
    correctOption: OptionLetterSchema,
    winningRationale: z.string().min(25),
    distractorRationales: DistractorRationalesSchema,
    distractorArchetype: DistractorArchetypeIdSchema,
    distractorMisconceptions: DistractorMisconceptionsSchema,
    primaryConceptId: ConceptIdSchema,
    secondaryConceptIds: z.array(ConceptIdSchema).max(2),
    taskStatementId: TaskStatementIdSchema,
    examDomain: ExamDomainIdSchema,
    sourceRefs: z.array(AllowlistedSourceUrlSchema).min(1),
    verifiedAt: IsoDateSchema,
    supersedesId: ItemIdSchema.optional(),
    allowOutOfScopeDistractor: AllowOutOfScopeDistractorSchema.optional(),
  })
  .strict()
  .superRefine((key, ctx) => {
    // 1. Task Statement <-> Exam Domain consistency
    const ts = TASK_STATEMENTS[key.taskStatementId];
    if (ts.examDomain !== key.examDomain) {
      ctx.addIssue({
        code: "custom",
        path: ["examDomain"],
        message: `taskStatementId "${key.taskStatementId}" belongs to ${ts.examDomain}, not ${key.examDomain}`,
      });
    }

    // 2. Primary Concept <-> Exam Domain consistency
    const primaryConcept = CONCEPTS[key.primaryConceptId];
    if (primaryConcept.examDomain !== key.examDomain) {
      ctx.addIssue({
        code: "custom",
        path: ["primaryConceptId"],
        message: `primaryConceptId "${key.primaryConceptId}" belongs to ${primaryConcept.examDomain}, not ${key.examDomain}`,
      });
    }

    // 3. Secondary Concepts distinct and not duplicating primaryConceptId
    const seenSecondary = new Set<string>();
    for (const secId of key.secondaryConceptIds) {
      if (secId === key.primaryConceptId) {
        ctx.addIssue({
          code: "custom",
          path: ["secondaryConceptIds"],
          message: `secondaryConceptIds must not repeat primaryConceptId "${key.primaryConceptId}"`,
        });
      }
      if (seenSecondary.has(secId)) {
        ctx.addIssue({
          code: "custom",
          path: ["secondaryConceptIds"],
          message: `Duplicate secondaryConceptId "${secId}"`,
        });
      }
      seenSecondary.add(secId);
    }

    // 4. Correct option MUST NOT carry a Misconception
    if (key.distractorMisconceptions[key.correctOption] !== undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["distractorMisconceptions", key.correctOption],
        message: `correctOption "${key.correctOption}" must not map to a Misconception`,
      });
    }

    // 5. At least one wrong option must map to a closed MIS-* Misconception
    const mappedWrongOptions = (["A", "B", "C", "D"] as const).filter(
      (opt) => opt !== key.correctOption && key.distractorMisconceptions[opt] !== undefined,
    );
    if (mappedWrongOptions.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["distractorMisconceptions"],
        message: "At least one wrong distractor must map to a closed MIS-* Misconception",
      });
    }

    // 6. allowOutOfScopeDistractor must NEVER mark the correctOption
    if (key.allowOutOfScopeDistractor?.options.includes(key.correctOption)) {
      ctx.addIssue({
        code: "custom",
        path: ["allowOutOfScopeDistractor", "options"],
        message: `correctOption "${key.correctOption}" cannot be exempted via allowOutOfScopeDistractor`,
      });
    }

    // 7. supersedesId must not equal itemId
    if (key.supersedesId && key.supersedesId === key.itemId) {
      ctx.addIssue({
        code: "custom",
        path: ["supersedesId"],
        message: "supersedesId must reference an older retired itemId, not itself",
      });
    }
  });

export type AssessmentItemKey = z.infer<typeof AssessmentItemKeySchema>;
