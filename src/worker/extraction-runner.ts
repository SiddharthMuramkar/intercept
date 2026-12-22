import { and, asc, eq } from "drizzle-orm";
import { domainIdToNumber } from "@/core/drills/selection";
import {
  buildSessionExtractionJsonSchema,
  buildSessionExtractionMessages,
  EXTRACTION_COMPACTED_MAX_COMPLETION_TOKENS,
  EXTRACTION_DEFAULT_MAX_COMPLETION_TOKENS,
  parseSessionExtractionOutput,
  type SessionExtractionOutput,
  shouldSkipExtraction,
} from "@/core/memory/extraction";
import type { Clock } from "@/core/ports/clock";
import type { EmbeddingPort } from "@/core/ports/embedding";
import type { TutorModelPort } from "@/core/ports/tutor-model";
import { parseQuotaConfig } from "@/core/quotas/config";
import type { QuotaConfig } from "@/core/quotas/types";
import { RAG_EMBEDDING_MODEL, TEI_INGEST_TIMEOUT_MS } from "@/core/rag/constants";
import { computeLithosAiCostMicroUsd, LITHOSAI_TUTOR_MODEL } from "@/core/tutor/constants";
import { LithosAiError } from "@/core/tutor/errors";
import type { TutorScopeType } from "@/core/tutor/types";
import { CONCEPT_IDS, MISCONCEPTION_IDS, MISCONCEPTIONS } from "@/curriculum/registries";
import type { AppDb } from "@/db/client";
import {
  markSessionExtractionFailed,
  markSessionExtractionSkipped,
  persistSessionExtraction,
} from "@/db/repositories/memory-episodes";
import {
  admitExtractionJob,
  latchBillingBreaker,
  recordGlobalAiSpend,
} from "@/db/repositories/quotas";
import { withLearnerTx } from "@/db/rls";
import { lessons, tutorMessages, tutorSessions } from "@/db/schema";

const EXTRACTION_JSON_SCHEMA = buildSessionExtractionJsonSchema(MISCONCEPTION_IDS);

export interface RunSessionExtractionDeps {
  readonly db: AppDb;
  readonly model: TutorModelPort;
  readonly embeddingPort: EmbeddingPort | null;
  readonly clock: Clock;
  readonly extractionModel?: string;
  readonly embeddingModel?: string;
  readonly quotaConfig?: QuotaConfig;
}

export type SessionExtractionOutcome =
  | { readonly status: "skipped"; readonly reason: string }
  | {
      readonly status: "completed";
      readonly compactedRetry: boolean;
      readonly persistedEpisodes: number;
      readonly inferredApplied: number;
      readonly inferredPreserved: number;
    };

function resolveDomainNumber(examDomain: number | null): number | null {
  if (examDomain !== null && examDomain >= 1 && examDomain <= 5) {
    return examDomain;
  }
  return null;
}

async function embedEpisodesSafely(
  embeddingPort: EmbeddingPort | null,
  output: SessionExtractionOutput,
): Promise<{
  readonly vectors: (number[] | null)[];
  readonly model: string | null;
}> {
  if (!embeddingPort || output.episodes.length === 0) {
    return {
      vectors: output.episodes.map(() => null),
      model: null,
    };
  }
  try {
    const texts = output.episodes.map((ep) =>
      ep.evidenceExcerpt ? `${ep.summary}\n${ep.evidenceExcerpt}` : ep.summary,
    );
    const result = await embeddingPort.embedTexts(texts, "document", {
      timeoutMs: TEI_INGEST_TIMEOUT_MS,
    });
    if (result.vectors.length !== output.episodes.length) {
      return { vectors: output.episodes.map(() => null), model: null };
    }
    return {
      vectors: result.vectors.map((v) => v ?? null),
      model: result.model || RAG_EMBEDDING_MODEL,
    };
  } catch {
    // Graceful degradation: TEI outage never blocks session extraction persistence.
    return { vectors: output.episodes.map(() => null), model: null };
  }
}

/**
 * Extracts structured Layer 3-4 memory for one Tutor Session under FORCE RLS.
 * - Never sends `reasoning_content` to the extraction model.
 * - On `finish_reason === "length"`, retries once in compact mode at `49_152` tokens.
 * - Strictly validates output against the closed CCAR-F v1.2 `MIS-*` registry.
 */
export async function runSessionExtraction(
  deps: RunSessionExtractionDeps,
  input: {
    readonly learnerId: string;
    readonly tutorSessionId: string;
    readonly markFailedOnError?: boolean;
  },
): Promise<SessionExtractionOutcome> {
  const { learnerId, tutorSessionId } = input;
  const extractionModel = deps.extractionModel ?? LITHOSAI_TUTOR_MODEL;

  const sessionData = await withLearnerTx(deps.db, learnerId, async (tx) => {
    const [session] = await tx
      .select()
      .from(tutorSessions)
      .where(
        and(
          eq(tutorSessions.learnerId, learnerId),
          eq(tutorSessions.tutorSessionId, tutorSessionId),
        ),
      )
      .limit(1);
    if (!session) {
      return null;
    }

    const messages = await tx
      .select({
        role: tutorMessages.role,
        content: tutorMessages.content,
      })
      .from(tutorMessages)
      .where(
        and(
          eq(tutorMessages.learnerId, learnerId),
          eq(tutorMessages.tutorSessionId, tutorSessionId),
        ),
      )
      .orderBy(asc(tutorMessages.seq));

    let examDomain: number | null = null;
    if (session.lessonId) {
      const [lesson] = await tx
        .select({ examDomain: lessons.examDomain })
        .from(lessons)
        .where(eq(lessons.lessonId, session.lessonId))
        .limit(1);
      examDomain = resolveDomainNumber(lesson?.examDomain ?? null);
    }

    return { session, messages, examDomain };
  });

  if (!sessionData) {
    return { status: "skipped", reason: "session_not_found" };
  }

  const { session, messages, examDomain } = sessionData;
  if (session.extractionStatus === "completed") {
    return { status: "skipped", reason: "already_completed" };
  }

  const transcript = messages.map((m) => ({
    role: m.role as "user" | "assistant" | "tool",
    content: m.content,
  }));

  const skipCheck = shouldSkipExtraction(transcript);
  if (skipCheck.skip) {
    await markSessionExtractionSkipped(
      deps.db,
      learnerId,
      tutorSessionId,
      skipCheck.reason ?? "insufficient_turns",
    );
    return { status: "skipped", reason: skipCheck.reason ?? "insufficient_turns" };
  }

  const quotaConfig = deps.quotaConfig ?? parseQuotaConfig(process.env);
  const admission = await admitExtractionJob(deps.db, {
    learnerId,
    config: quotaConfig,
    now: deps.clock.now(),
  });
  if (!admission.allowed) {
    await markSessionExtractionSkipped(deps.db, learnerId, tutorSessionId, admission.reason);
    return { status: "skipped", reason: admission.reason };
  }

  const callExtraction = async (compact: boolean) => {
    const promptMessages = buildSessionExtractionMessages({
      scopeType: session.scopeType as TutorScopeType,
      lessonId: session.lessonId,
      transcript,
      compact,
    });
    const maxCompletionTokens = compact
      ? EXTRACTION_COMPACTED_MAX_COMPLETION_TOKENS
      : EXTRACTION_DEFAULT_MAX_COMPLETION_TOKENS;

    const result = await deps.model.completeJson({
      messages: promptMessages,
      maxCompletionTokens,
      responseFormat: {
        type: "json_schema",
        json_schema: {
          name: "learner_session_extraction",
          strict: true,
          schema: EXTRACTION_JSON_SCHEMA,
        },
      },
      telemetry: {
        purpose: "session_extraction",
        turnIndex: null,
      },
    });
    if (result.usage) {
      await recordGlobalAiSpend(deps.db, {
        provider: "lithosai",
        costMicroUsd: computeLithosAiCostMicroUsd(result.usage),
        config: quotaConfig,
        now: deps.clock.now(),
      }).catch(() => undefined);
    }
    return result;
  };

  try {
    let compactedRetry = false;
    let completion = await callExtraction(false);

    if (
      completion.finishReason === "length" ||
      !completion.content ||
      completion.content.trim().length === 0
    ) {
      compactedRetry = true;
      completion = await callExtraction(true);
    }

    if (!completion.content || completion.content.trim().length === 0) {
      throw new Error(
        `Extraction returned empty content (finishReason=${completion.finishReason ?? "null"})`,
      );
    }

    const parsed = parseSessionExtractionOutput(completion.content, MISCONCEPTION_IDS, CONCEPT_IDS);
    if (!parsed.ok) {
      throw new Error(`Extraction output validation failed: ${parsed.reason}`);
    }

    const embedded = await embedEpisodesSafely(deps.embeddingPort, parsed.value);
    const now = deps.clock.now();
    const endedAt = session.closedAt ?? session.lastActivityAt;

    const persisted = await persistSessionExtraction(deps.db, {
      learnerId,
      tutorSessionId,
      scopeType: session.scopeType as TutorScopeType,
      lessonId: session.lessonId,
      examDomain:
        examDomain ??
        (parsed.value.inferredMisconceptions[0]
          ? (() => {
              const misDef =
                MISCONCEPTIONS[
                  parsed.value.inferredMisconceptions[0].code as keyof typeof MISCONCEPTIONS
                ];
              return misDef ? domainIdToNumber(misDef.examDomain) : null;
            })()
          : null),
      extractionModel,
      compactedRetry,
      endedAt,
      now,
      output: parsed.value,
      episodeEmbeddings: embedded.vectors,
      embeddingModel: deps.embeddingModel ?? embedded.model,
    });

    return {
      status: "completed",
      compactedRetry,
      ...persisted,
    };
  } catch (error) {
    if (error instanceof LithosAiError && error.kind === "insufficient_quota") {
      await latchBillingBreaker(deps.db, {
        reason: error.message,
        errorCode: error.errorCode,
        now: deps.clock.now(),
      }).catch(() => undefined);
      await markSessionExtractionSkipped(
        deps.db,
        learnerId,
        tutorSessionId,
        "lithosai_billing_latched",
      );
      return { status: "skipped", reason: "lithosai_billing_latched" };
    }
    if (input.markFailedOnError) {
      const reason = error instanceof Error ? error.message : "extraction_failed";
      await markSessionExtractionFailed(deps.db, learnerId, tutorSessionId, reason);
    }
    throw error;
  }
}
