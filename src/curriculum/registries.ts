/**
 * Intercept — Closed CCAR-F v1.2 Blueprint Registries
 *
 * Canonical source of truth shared across Ticket #19 (curriculum schema & CLIs),
 * Tickets #20-#28 (runtime, grading, FSRS-7, Tutor, Mock Exam), and
 * Tickets #29-#38 (all 6 Topics, 12 Widget engines, 354 Assessment Items).
 *
 * Mirrors: `src/curriculum/registries.ts`
 * Governed by: Spec #17, GLOSSARY.md, ADR-0002, ADR-0006, ADR-0008, ADR-0009.
 */

export const ACTIVE_BLUEPRINT_VERSION = "1.2" as const;

export const OFFICIAL_EXAM_GUIDE_V1_2_URL =
  "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf" as const;

export const STALE_EXAM_GUIDE_URLS = [
  "1783542750", // stale v1.0 PDF asset ID
  "1794946250", // superseded v1.1 PDF asset ID
] as const;

/**
 * Canonical allowlisted primary-source hosts/path prefixes for `sourceRefs` and `RuntimeNote.sourceUrl`.
 * Any URL matching one of these prefixes (over HTTPS) OR equal to `OFFICIAL_EXAM_GUIDE_V1_2_URL` is valid.
 */
export const CANONICAL_ALLOWLISTED_SOURCE_DOMAINS = [
  "platform.claude.com/docs",
  "code.claude.com",
  "docs.anthropic.com",
  "www.anthropic.com",
  "github.com/anthropics",
  "modelcontextprotocol.io",
] as const;

export type AllowlistedSourceDomain = (typeof CANONICAL_ALLOWLISTED_SOURCE_DOMAINS)[number];

/**
 * Strict URL validation against the canonical primary-source allowlist.
 * Uses `new URL()` host + pathname checks so spoofed subdomains/paths are rejected.
 */
export function isAllowlistedSourceUrl(rawUrl: string): boolean {
  if (rawUrl === OFFICIAL_EXAM_GUIDE_V1_2_URL) {
    return true;
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") {
    return false;
  }
  if (parsed.username !== "" || parsed.password !== "" || parsed.port !== "") {
    return false;
  }
  // Reject stale exam guide asset IDs explicitly
  for (const staleId of STALE_EXAM_GUIDE_URLS) {
    if (rawUrl.includes(staleId)) {
      return false;
    }
  }
  const host = parsed.hostname.toLowerCase();
  const pathname = parsed.pathname;

  for (const allowed of CANONICAL_ALLOWLISTED_SOURCE_DOMAINS) {
    const slashIdx = allowed.indexOf("/");
    if (slashIdx === -1) {
      if (host === allowed) {
        return true;
      }
    } else {
      const allowedHost = allowed.slice(0, slashIdx);
      const allowedPathPrefix = allowed.slice(slashIdx); // e.g. '/docs' or '/anthropics'
      if (
        host === allowedHost &&
        (pathname === allowedPathPrefix || pathname.startsWith(`${allowedPathPrefix}/`))
      ) {
        return true;
      }
    }
  }
  return false;
}

// ============================================================================
// 1. EXAM DOMAINS (5 Weighted CCAR-F v1.2 Domains)
// ============================================================================

export const EXAM_DOMAIN_IDS = ["D1", "D2", "D3", "D4", "D5"] as const;
export type ExamDomainId = (typeof EXAM_DOMAIN_IDS)[number];

export interface ExamDomainDefinition {
  readonly id: ExamDomainId;
  readonly domainNumber: 1 | 2 | 3 | 4 | 5;
  readonly name: string;
  readonly weightPercent: number;
  readonly weightFraction: number;
  readonly strictMockItemBudget: number;
  readonly mockBankTotal: number;
  readonly taskStatementIds: readonly TaskStatementId[];
}

export const EXAM_DOMAINS: Readonly<Record<ExamDomainId, ExamDomainDefinition>> = {
  D1: {
    id: "D1",
    domainNumber: 1,
    name: "Agentic Architecture & Orchestration",
    weightPercent: 27,
    weightFraction: 0.27,
    strictMockItemBudget: 16,
    mockBankTotal: 32,
    taskStatementIds: ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "1.7"],
  },
  D2: {
    id: "D2",
    domainNumber: 2,
    name: "Tool Design & MCP Integration",
    weightPercent: 18,
    weightFraction: 0.18,
    strictMockItemBudget: 11,
    mockBankTotal: 22,
    taskStatementIds: ["2.1", "2.2", "2.3", "2.4", "2.5"],
  },
  D3: {
    id: "D3",
    domainNumber: 3,
    name: "Claude Code Configuration & Workflows",
    weightPercent: 20,
    weightFraction: 0.2,
    strictMockItemBudget: 12,
    mockBankTotal: 24,
    taskStatementIds: ["3.1", "3.2", "3.3", "3.4", "3.5", "3.6"],
  },
  D4: {
    id: "D4",
    domainNumber: 4,
    name: "Prompt Engineering & Structured Output",
    weightPercent: 20,
    weightFraction: 0.2,
    strictMockItemBudget: 12,
    mockBankTotal: 24,
    taskStatementIds: ["4.1", "4.2", "4.3", "4.4", "4.5", "4.6"],
  },
  D5: {
    id: "D5",
    domainNumber: 5,
    name: "Context Management & Reliability",
    weightPercent: 15,
    weightFraction: 0.15,
    strictMockItemBudget: 9,
    mockBankTotal: 18,
    taskStatementIds: ["5.1", "5.2", "5.3", "5.4", "5.5", "5.6"],
  },
} as const;

export const STRICT_MOCK_DOMAIN_VECTOR: Readonly<Record<ExamDomainId, number>> = {
  D1: 16,
  D2: 11,
  D3: 12,
  D4: 12,
  D5: 9,
} as const;

export const FULL_MOCK_BANK_DOMAIN_VECTOR: Readonly<Record<ExamDomainId, number>> = {
  D1: 32,
  D2: 22,
  D3: 24,
  D4: 24,
  D5: 18,
} as const;

// ============================================================================
// 2. TASK STATEMENTS (All 30 Official CCAR-F v1.2 Task Statements)
// ============================================================================

export const TASK_STATEMENT_IDS = [
  "1.1",
  "1.2",
  "1.3",
  "1.4",
  "1.5",
  "1.6",
  "1.7",
  "2.1",
  "2.2",
  "2.3",
  "2.4",
  "2.5",
  "3.1",
  "3.2",
  "3.3",
  "3.4",
  "3.5",
  "3.6",
  "4.1",
  "4.2",
  "4.3",
  "4.4",
  "4.5",
  "4.6",
  "5.1",
  "5.2",
  "5.3",
  "5.4",
  "5.5",
  "5.6",
] as const;

export type TaskStatementId = (typeof TASK_STATEMENT_IDS)[number];

export interface TaskStatementDefinition {
  readonly id: TaskStatementId;
  readonly examDomain: ExamDomainId;
  readonly title: string;
  readonly lessonId: LessonId;
  readonly hasV12Additions: boolean;
  readonly v12AdditionsSummary?: string;
}

export const TASK_STATEMENTS: Readonly<Record<TaskStatementId, TaskStatementDefinition>> = {
  "1.1": {
    id: "1.1",
    examDomain: "D1",
    title: "Design and implement agentic loops for autonomous task execution",
    lessonId: "lesson-1-1",
    hasV12Additions: false,
  },
  "1.2": {
    id: "1.2",
    examDomain: "D1",
    title: "Orchestrate multi-agent systems with coordinator-subagent patterns",
    lessonId: "lesson-1-2",
    hasV12Additions: false,
  },
  "1.3": {
    id: "1.3",
    examDomain: "D1",
    title: "Configure subagent invocation, context passing, and spawning",
    lessonId: "lesson-1-3",
    hasV12Additions: false,
  },
  "1.4": {
    id: "1.4",
    examDomain: "D1",
    title: "Implement multi-step workflows with enforcement and handoff patterns",
    lessonId: "lesson-1-4",
    hasV12Additions: false,
  },
  "1.5": {
    id: "1.5",
    examDomain: "D1",
    title: "Apply Agent SDK hooks for tool call interception and data normalization",
    lessonId: "lesson-1-5",
    hasV12Additions: false,
  },
  "1.6": {
    id: "1.6",
    examDomain: "D1",
    title: "Design task decomposition strategies for complex workflows",
    lessonId: "lesson-1-6",
    hasV12Additions: false,
  },
  "1.7": {
    id: "1.7",
    examDomain: "D1",
    title: "Manage session state, resumption, and forking",
    lessonId: "lesson-1-7",
    hasV12Additions: false,
  },
  "2.1": {
    id: "2.1",
    examDomain: "D2",
    title: "Design effective tool interfaces with clear descriptions and boundaries",
    lessonId: "lesson-2-1",
    hasV12Additions: false,
  },
  "2.2": {
    id: "2.2",
    examDomain: "D2",
    title: "Implement structured error responses for MCP tools",
    lessonId: "lesson-2-2",
    hasV12Additions: false,
  },
  "2.3": {
    id: "2.3",
    examDomain: "D2",
    title: "Distribute tools appropriately across agents and configure tool choice",
    lessonId: "lesson-2-3",
    hasV12Additions: false,
  },
  "2.4": {
    id: "2.4",
    examDomain: "D2",
    title: "Integrate MCP servers into Claude Code and agent workflows",
    lessonId: "lesson-2-4",
    hasV12Additions: false,
  },
  "2.5": {
    id: "2.5",
    examDomain: "D2",
    title: "Select and apply built-in tools (Read, Write, Edit, Bash, Grep, Glob) effectively",
    lessonId: "lesson-2-5",
    hasV12Additions: false,
  },
  "3.1": {
    id: "3.1",
    examDomain: "D3",
    title:
      "Configure CLAUDE.md files with appropriate hierarchy, scoping, and modular organization",
    lessonId: "lesson-3-1",
    hasV12Additions: true,
    v12AdditionsSummary:
      "Added settings permission rules and Claude Code hooks as enforced config; choosing among CLAUDE.md (preference), settings permission rules (prohibition), and hooks (must-run action).",
  },
  "3.2": {
    id: "3.2",
    examDomain: "D3",
    title: "Create and configure custom slash commands and skills",
    lessonId: "lesson-3-2",
    hasV12Additions: false,
  },
  "3.3": {
    id: "3.3",
    examDomain: "D3",
    title: "Apply path-specific rules for conditional convention loading",
    lessonId: "lesson-3-3",
    hasV12Additions: false,
  },
  "3.4": {
    id: "3.4",
    examDomain: "D3",
    title: "Determine when to use plan mode vs direct execution",
    lessonId: "lesson-3-4",
    hasV12Additions: false,
  },
  "3.5": {
    id: "3.5",
    examDomain: "D3",
    title: "Apply iterative refinement techniques for progressive improvement",
    lessonId: "lesson-3-5",
    hasV12Additions: false,
  },
  "3.6": {
    id: "3.6",
    examDomain: "D3",
    title: "Integrate Claude Code into CI/CD pipelines",
    lessonId: "lesson-3-6",
    hasV12Additions: true,
    v12AdditionsSummary:
      "Added --max-turns, --max-budget-usd, --system-prompt, --append-system-prompt, and REVIEW.md (repository instructions strictly for code review).",
  },
  "4.1": {
    id: "4.1",
    examDomain: "D4",
    title: "Design prompts with explicit criteria to improve precision and reduce false positives",
    lessonId: "lesson-4-1",
    hasV12Additions: false,
  },
  "4.2": {
    id: "4.2",
    examDomain: "D4",
    title: "Apply few-shot prompting to improve output consistency and quality",
    lessonId: "lesson-4-2",
    hasV12Additions: false,
  },
  "4.3": {
    id: "4.3",
    examDomain: "D4",
    title: "Enforce structured output using tool use and JSON schemas",
    lessonId: "lesson-4-3",
    hasV12Additions: false,
  },
  "4.4": {
    id: "4.4",
    examDomain: "D4",
    title: "Implement validation, retry, and feedback loops for extraction quality",
    lessonId: "lesson-4-4",
    hasV12Additions: false,
  },
  "4.5": {
    id: "4.5",
    examDomain: "D4",
    title: "Design efficient batch processing strategies",
    lessonId: "lesson-4-5",
    hasV12Additions: false,
  },
  "4.6": {
    id: "4.6",
    examDomain: "D4",
    title: "Design multi-instance and multi-pass review architectures",
    lessonId: "lesson-4-6",
    hasV12Additions: false,
  },
  "5.1": {
    id: "5.1",
    examDomain: "D5",
    title: "Manage conversation context to preserve critical information across long interactions",
    lessonId: "lesson-5-1",
    hasV12Additions: true,
    v12AdditionsSummary:
      "Added sliding windows over conversation history and retrieved results, plus context consumed by tool definitions.",
  },
  "5.2": {
    id: "5.2",
    examDomain: "D5",
    title: "Design effective escalation and ambiguity resolution patterns",
    lessonId: "lesson-5-2",
    hasV12Additions: false,
  },
  "5.3": {
    id: "5.3",
    examDomain: "D5",
    title: "Implement error propagation strategies across multi-agent systems",
    lessonId: "lesson-5-3",
    hasV12Additions: false,
  },
  "5.4": {
    id: "5.4",
    examDomain: "D5",
    title: "Manage context effectively in large codebase exploration",
    lessonId: "lesson-5-4",
    hasV12Additions: false,
  },
  "5.5": {
    id: "5.5",
    examDomain: "D5",
    title: "Design human review workflows and confidence calibration",
    lessonId: "lesson-5-5",
    hasV12Additions: false,
  },
  "5.6": {
    id: "5.6",
    examDomain: "D5",
    title: "Preserve information provenance and handle uncertainty in multi-source synthesis",
    lessonId: "lesson-5-6",
    hasV12Additions: false,
  },
} as const;

// ============================================================================
// 3. EXAM SCENARIOS (All 6 Official CCAR-F v1.2 Scenarios + Mock Block Math)
// ============================================================================

export const EXAM_SCENARIO_IDS = ["S1", "S2", "S3", "S4", "S5", "S6"] as const;
export type ExamScenarioId = (typeof EXAM_SCENARIO_IDS)[number];

export type MockScenarioType = "A" | "B";
export type MockBlockId = "typeA-half1" | "typeA-half2" | "typeB-half1" | "typeB-half2";

export const MOCK_BLOCK_DOMAIN_BUDGETS: Readonly<
  Record<MockBlockId, Readonly<Record<ExamDomainId, number>>>
> = {
  "typeA-half1": { D1: 3, D2: 2, D3: 2, D4: 2, D5: 1 }, // 10 items
  "typeA-half2": { D1: 2, D2: 2, D3: 2, D4: 2, D5: 2 }, // 10 items -> Type A total (5,4,4,4,3) = 20
  "typeB-half1": { D1: 3, D2: 2, D3: 2, D4: 2, D5: 1 }, // 10 items
  "typeB-half2": { D1: 3, D2: 1, D3: 2, D4: 2, D5: 2 }, // 10 items -> Type B total (6,3,4,4,3) = 20
} as const;

export interface ExamScenarioDefinition {
  readonly id: ExamScenarioId;
  readonly number: 1 | 2 | 3 | 4 | 5 | 6;
  readonly name: string;
  readonly slug: string;
  readonly mockBankHalf: "A" | "B";
  readonly mockScenarioType: MockScenarioType;
  readonly allowedMockBlocks: readonly [MockBlockId, MockBlockId];
  readonly mockDomainTotals: Readonly<Record<ExamDomainId, number>>;
  readonly primaryDomains: readonly ExamDomainId[];
  readonly mappedTaskStatements: readonly TaskStatementId[];
  readonly zeroOfficialSamples: boolean;
  readonly synthesisLessonId: LessonId;
}

/**
 * Locked Type-A / Type-B assignment (ADR-0008):
 * - Half A (S1, S2, S3): S1=Type-B (6,3,4,4,3) + S2=Type-A (5,4,4,4,3) + S3=Type-A (5,4,4,4,3) = 16/11/12/12/9 (60)
 * - Half B (S4, S5, S6): S4=Type-B (6,3,4,4,3) + S5=Type-A (5,4,4,4,3) + S6=Type-A (5,4,4,4,3) = 16/11/12/12/9 (60)
 * - Total across all 6: 4 Type-A + 2 Type-B = 32/22/24/24/18 (120)
 */
export const EXAM_SCENARIOS: Readonly<Record<ExamScenarioId, ExamScenarioDefinition>> = {
  S1: {
    id: "S1",
    number: 1,
    name: "Customer Support Resolution Agent",
    slug: "customer-support-resolution-agent",
    mockBankHalf: "A",
    mockScenarioType: "B",
    allowedMockBlocks: ["typeB-half1", "typeB-half2"],
    mockDomainTotals: { D1: 6, D2: 3, D3: 4, D4: 4, D5: 3 },
    primaryDomains: ["D1", "D2", "D5"],
    mappedTaskStatements: ["1.1", "1.4", "1.5", "2.1", "2.2", "2.3", "5.1", "5.2"],
    zeroOfficialSamples: false,
    synthesisLessonId: "lesson-6-1",
  },
  S2: {
    id: "S2",
    number: 2,
    name: "Code Generation with Claude Code",
    slug: "code-generation-with-claude-code",
    mockBankHalf: "A",
    mockScenarioType: "A",
    allowedMockBlocks: ["typeA-half1", "typeA-half2"],
    mockDomainTotals: { D1: 5, D2: 4, D3: 4, D4: 4, D5: 3 },
    primaryDomains: ["D3", "D5"],
    mappedTaskStatements: ["1.7", "3.1", "3.2", "3.3", "3.4", "3.5", "5.4"],
    zeroOfficialSamples: false,
    synthesisLessonId: "lesson-6-2",
  },
  S3: {
    id: "S3",
    number: 3,
    name: "Multi-Agent Research System",
    slug: "multi-agent-research-system",
    mockBankHalf: "A",
    mockScenarioType: "A",
    allowedMockBlocks: ["typeA-half1", "typeA-half2"],
    mockDomainTotals: { D1: 5, D2: 4, D3: 4, D4: 4, D5: 3 },
    primaryDomains: ["D1", "D2", "D5"],
    mappedTaskStatements: ["1.2", "1.3", "2.1", "2.2", "2.3", "5.1", "5.3", "5.6"],
    zeroOfficialSamples: false,
    synthesisLessonId: "lesson-6-3",
  },
  S4: {
    id: "S4",
    number: 4,
    name: "Developer Productivity with Claude",
    slug: "developer-productivity-with-claude",
    mockBankHalf: "B",
    mockScenarioType: "B",
    allowedMockBlocks: ["typeB-half1", "typeB-half2"],
    mockDomainTotals: { D1: 6, D2: 3, D3: 4, D4: 4, D5: 3 },
    primaryDomains: ["D2", "D3", "D1", "D5"],
    mappedTaskStatements: ["1.6", "1.7", "2.4", "2.5", "3.1", "3.2", "3.4", "5.4"],
    zeroOfficialSamples: true,
    synthesisLessonId: "lesson-6-4",
  },
  S5: {
    id: "S5",
    number: 5,
    name: "Claude Code for Continuous Integration",
    slug: "claude-code-for-continuous-integration",
    mockBankHalf: "B",
    mockScenarioType: "A",
    allowedMockBlocks: ["typeA-half1", "typeA-half2"],
    mockDomainTotals: { D1: 5, D2: 4, D3: 4, D4: 4, D5: 3 },
    primaryDomains: ["D3", "D4"],
    mappedTaskStatements: ["1.6", "3.6", "4.1", "4.2", "4.4", "4.5", "4.6"],
    zeroOfficialSamples: false,
    synthesisLessonId: "lesson-6-5",
  },
  S6: {
    id: "S6",
    number: 6,
    name: "Structured Data Extraction",
    slug: "structured-data-extraction",
    mockBankHalf: "B",
    mockScenarioType: "A",
    allowedMockBlocks: ["typeA-half1", "typeA-half2"],
    mockDomainTotals: { D1: 5, D2: 4, D3: 4, D4: 4, D5: 3 },
    primaryDomains: ["D4", "D5", "D2"],
    mappedTaskStatements: ["2.3", "4.2", "4.3", "4.4", "4.5", "5.5", "5.6"],
    zeroOfficialSamples: true,
    synthesisLessonId: "lesson-6-6",
  },
} as const;

// ============================================================================
// 4. DISTRACTOR ARCHETYPES (All 7 Canonical CCAR-F Trap Patterns)
// ============================================================================

export const DISTRACTOR_ARCHETYPE_IDS = [
  "DA-1",
  "DA-2",
  "DA-3",
  "DA-4",
  "DA-5",
  "DA-6",
  "DA-7",
] as const;
export type DistractorArchetypeId = (typeof DISTRACTOR_ARCHETYPE_IDS)[number];

export interface DistractorArchetypeDefinition {
  readonly id: DistractorArchetypeId;
  readonly name: string;
  readonly trapPattern: string;
}

export const DISTRACTOR_ARCHETYPES: Readonly<
  Record<DistractorArchetypeId, DistractorArchetypeDefinition>
> = {
  "DA-1": {
    id: "DA-1",
    name: "Probabilistic Prompt Patch vs. Deterministic Gate",
    trapPattern:
      "Adding emphatic wording or few-shot examples when 100% compliance requires programmatic enforcement (hooks, prerequisite gates, permission rules).",
  },
  "DA-2": {
    id: "DA-2",
    name: "Over-Engineering / Premature ML Infrastructure",
    trapPattern:
      "Building custom classifiers, routing layers, fine-tuned models, or custom servers before fixing root prompt, tool description, or config defects.",
  },
  "DA-3": {
    id: "DA-3",
    name: "Mis-Calibrated Proxy",
    trapPattern:
      "Using sentiment analysis, aggregate accuracy, or raw self-reported confidence (1-10) instead of explicit criteria or labeled validation thresholds.",
  },
  "DA-4": {
    id: "DA-4",
    name: "Plausible Fabricated API / Flag / Config",
    trapPattern:
      "Naming a convincing but non-existent file, CLI flag, env var, or mis-scoped config option (e.g., .claude/config.json, CLAUDE_HEADLESS=true, claude --batch).",
  },
  "DA-5": {
    id: "DA-5",
    name: "Wrong-Agent / Wrong-Layer Blame",
    trapPattern:
      "Blaming downstream subagents or models when logs pinpoint upstream coordinator decomposition, missing context handoff, or config scope.",
  },
  "DA-6": {
    id: "DA-6",
    name: "Error Suppression or Nuclear Termination",
    trapPattern:
      "Silently returning empty success on failures (hiding outages) OR aborting the entire pipeline on a single recoverable subagent error.",
  },
  "DA-7": {
    id: "DA-7",
    name: "Brute-Force Context / Misapplied Tool Scope",
    trapPattern:
      "Throwing a bigger context window, granting all tools to every subagent, consensus voting, or dumping all rules into monolithic root CLAUDE.md.",
  },
} as const;

// ============================================================================
// 5. TOPICS (6) & LESSONS (36) CANONICAL IDENTIFIERS
// ============================================================================

export const TOPIC_IDS = [
  "topic-1-agentic-architecture",
  "topic-2-tool-design-mcp",
  "topic-3-claude-code-workflows",
  "topic-4-prompt-structured-output",
  "topic-5-context-reliability",
  "topic-6-exam-scenarios",
] as const;
export type TopicId = (typeof TOPIC_IDS)[number];

export const LESSON_IDS = [
  "lesson-1-1",
  "lesson-1-2",
  "lesson-1-3",
  "lesson-1-4",
  "lesson-1-5",
  "lesson-1-6",
  "lesson-1-7",
  "lesson-2-1",
  "lesson-2-2",
  "lesson-2-3",
  "lesson-2-4",
  "lesson-2-5",
  "lesson-3-1",
  "lesson-3-2",
  "lesson-3-3",
  "lesson-3-4",
  "lesson-3-5",
  "lesson-3-6",
  "lesson-4-1",
  "lesson-4-2",
  "lesson-4-3",
  "lesson-4-4",
  "lesson-4-5",
  "lesson-4-6",
  "lesson-5-1",
  "lesson-5-2",
  "lesson-5-3",
  "lesson-5-4",
  "lesson-5-5",
  "lesson-5-6",
  "lesson-6-1",
  "lesson-6-2",
  "lesson-6-3",
  "lesson-6-4",
  "lesson-6-5",
  "lesson-6-6",
] as const;
export type LessonId = (typeof LESSON_IDS)[number];

export interface TopicBlueprintSummary {
  readonly id: TopicId;
  readonly sortOrder: 1 | 2 | 3 | 4 | 5 | 6;
  readonly slug: string;
  readonly title: string;
  readonly examDomain: ExamDomainId | null;
  readonly weightPercent: number | null;
  readonly lessonIds: readonly LessonId[];
}

export const TOPICS_CATALOG: Readonly<Record<TopicId, TopicBlueprintSummary>> = {
  "topic-1-agentic-architecture": {
    id: "topic-1-agentic-architecture",
    sortOrder: 1,
    slug: "agentic-architecture",
    title: "Agentic Architecture & Orchestration",
    examDomain: "D1",
    weightPercent: 27,
    lessonIds: [
      "lesson-1-1",
      "lesson-1-2",
      "lesson-1-3",
      "lesson-1-4",
      "lesson-1-5",
      "lesson-1-6",
      "lesson-1-7",
    ],
  },
  "topic-2-tool-design-mcp": {
    id: "topic-2-tool-design-mcp",
    sortOrder: 2,
    slug: "tool-design-mcp",
    title: "Tool Design & MCP Integration",
    examDomain: "D2",
    weightPercent: 18,
    lessonIds: ["lesson-2-1", "lesson-2-2", "lesson-2-3", "lesson-2-4", "lesson-2-5"],
  },
  "topic-3-claude-code-workflows": {
    id: "topic-3-claude-code-workflows",
    sortOrder: 3,
    slug: "claude-code-workflows",
    title: "Claude Code Configuration & Workflows",
    examDomain: "D3",
    weightPercent: 20,
    lessonIds: ["lesson-3-1", "lesson-3-2", "lesson-3-3", "lesson-3-4", "lesson-3-5", "lesson-3-6"],
  },
  "topic-4-prompt-structured-output": {
    id: "topic-4-prompt-structured-output",
    sortOrder: 4,
    slug: "prompt-structured-output",
    title: "Prompt Engineering & Structured Output",
    examDomain: "D4",
    weightPercent: 20,
    lessonIds: ["lesson-4-1", "lesson-4-2", "lesson-4-3", "lesson-4-4", "lesson-4-5", "lesson-4-6"],
  },
  "topic-5-context-reliability": {
    id: "topic-5-context-reliability",
    sortOrder: 5,
    slug: "context-reliability",
    title: "Context Management & Reliability",
    examDomain: "D5",
    weightPercent: 15,
    lessonIds: ["lesson-5-1", "lesson-5-2", "lesson-5-3", "lesson-5-4", "lesson-5-5", "lesson-5-6"],
  },
  "topic-6-exam-scenarios": {
    id: "topic-6-exam-scenarios",
    sortOrder: 6,
    slug: "exam-scenarios",
    title: "The 6 Production Exam Scenarios",
    examDomain: null,
    weightPercent: null,
    lessonIds: ["lesson-6-1", "lesson-6-2", "lesson-6-3", "lesson-6-4", "lesson-6-5", "lesson-6-6"],
  },
} as const;

// ============================================================================
// 6. ALL 12 LOCKED WIDGET ENGINE IDs (ADR-0001)
// ============================================================================

export const WIDGET_ENGINE_IDS = [
  "agent-loop-stepper",
  "orchestration-graph-lab",
  "hook-lifecycle-sandbox",
  "tool-schema-workbench",
  "mcp-protocol-inspector",
  "claude-config-cascade",
  "ci-pipeline-simulator",
  "prompt-output-comparator",
  "schema-retry-pipeline",
  "batch-vs-realtime-calculator",
  "context-window-budgeter",
  "reliability-escalation-router",
] as const;

export type WidgetEngineId = (typeof WIDGET_ENGINE_IDS)[number];

export interface WidgetEngineRegistryEntry {
  readonly id: WidgetEngineId;
  readonly displayName: string;
  readonly primaryDomains: readonly ExamDomainId[];
  readonly ownerTicket: number;
}

export const WIDGET_ENGINES_REGISTRY: Readonly<Record<WidgetEngineId, WidgetEngineRegistryEntry>> =
  {
    "agent-loop-stepper": {
      id: "agent-loop-stepper",
      displayName: "Agent Loop Stepper",
      primaryDomains: ["D1", "D5"],
      ownerTicket: 20,
    },
    "orchestration-graph-lab": {
      id: "orchestration-graph-lab",
      displayName: "Orchestration Graph Lab",
      primaryDomains: ["D1", "D2"],
      ownerTicket: 29,
    },
    "hook-lifecycle-sandbox": {
      id: "hook-lifecycle-sandbox",
      displayName: "Hook Lifecycle Sandbox",
      primaryDomains: ["D1", "D3"],
      ownerTicket: 29,
    },
    "tool-schema-workbench": {
      id: "tool-schema-workbench",
      displayName: "Tool Schema Workbench",
      primaryDomains: ["D2", "D4"],
      ownerTicket: 30,
    },
    "mcp-protocol-inspector": {
      id: "mcp-protocol-inspector",
      displayName: "MCP Protocol Inspector",
      primaryDomains: ["D2", "D5"],
      ownerTicket: 30,
    },
    "claude-config-cascade": {
      id: "claude-config-cascade",
      displayName: "Claude Config Cascade",
      primaryDomains: ["D3"],
      ownerTicket: 31,
    },
    "ci-pipeline-simulator": {
      id: "ci-pipeline-simulator",
      displayName: "CI Pipeline Simulator",
      primaryDomains: ["D3", "D5"],
      ownerTicket: 31,
    },
    "prompt-output-comparator": {
      id: "prompt-output-comparator",
      displayName: "Prompt Output Comparator",
      primaryDomains: ["D4"],
      ownerTicket: 32,
    },
    "schema-retry-pipeline": {
      id: "schema-retry-pipeline",
      displayName: "Schema Retry Pipeline",
      primaryDomains: ["D4", "D5"],
      ownerTicket: 32,
    },
    "batch-vs-realtime-calculator": {
      id: "batch-vs-realtime-calculator",
      displayName: "Batch vs. Realtime Calculator",
      primaryDomains: ["D4", "D5"],
      ownerTicket: 32,
    },
    "context-window-budgeter": {
      id: "context-window-budgeter",
      displayName: "Context Window Budgeter",
      primaryDomains: ["D5", "D1"],
      ownerTicket: 33,
    },
    "reliability-escalation-router": {
      id: "reliability-escalation-router",
      displayName: "Reliability & Escalation Router",
      primaryDomains: ["D5", "D1"],
      ownerTicket: 33,
    },
  } as const;

// ============================================================================
// 7. IMMUTABLE SEMANTIC CONCEPTS (105 Closed Slugs, Decoupled from TS Numbers)
// Format: d<1-5>.<area>.<atomic_skill> (ADR-0009)
// ============================================================================

export interface ConceptDefinition {
  readonly id: ConceptId;
  readonly examDomain: ExamDomainId;
  readonly taskStatementIds: readonly TaskStatementId[];
  readonly title: string;
  readonly blueprintVersion: typeof ACTIVE_BLUEPRINT_VERSION;
  readonly status: "draft" | "verified" | "retired";
  readonly replacedById?: ConceptId;
}

const CONCEPTS_LIST = [
  // ---- Domain 1 (25 Concepts) ----
  {
    id: "d1.loop.stop_reason_control",
    examDomain: "D1",
    taskStatementIds: ["1.1"],
    title: "Inspecting stop_reason (tool_use vs end_turn) to drive agentic loop termination",
  },
  {
    id: "d1.loop.tool_result_appending",
    examDomain: "D1",
    taskStatementIds: ["1.1"],
    title: "Bundling parallel tool_result blocks in a single user turn for continued reasoning",
  },
  {
    id: "d1.loop.dynamic_tool_selection",
    examDomain: "D1",
    taskStatementIds: ["1.1"],
    title: "Model-driven dynamic tool selection over pre-configured decision trees",
  },
  {
    id: "d1.loop.termination_antipatterns",
    examDomain: "D1",
    taskStatementIds: ["1.1"],
    title:
      "Avoiding prose completion parsing, text-presence checks, or iteration caps as primary stops",
  },
  {
    id: "d1.orchestration.hub_and_spoke_routing",
    examDomain: "D1",
    taskStatementIds: ["1.2"],
    title: "Hub-and-spoke coordinator ownership of routing, aggregation, observability, and errors",
  },
  {
    id: "d1.orchestration.isolated_subagent_context",
    examDomain: "D1",
    taskStatementIds: ["1.2"],
    title: "Subagent context isolation without automatic coordinator history inheritance",
  },
  {
    id: "d1.orchestration.dynamic_complexity_dispatch",
    examDomain: "D1",
    taskStatementIds: ["1.2"],
    title: "Selecting subagents dynamically by query complexity rather than fixed full pipelines",
  },
  {
    id: "d1.orchestration.breadth_partitioning_refinement",
    examDomain: "D1",
    taskStatementIds: ["1.2"],
    title: "Non-overlapping breadth partitioning and iterative coordinator gap refinement",
  },
  {
    id: "d1.subagents.task_tool_spawning",
    examDomain: "D1",
    taskStatementIds: ["1.3"],
    title: "Configuring Task in coordinator allowedTools and AgentDefinition boundaries",
  },
  {
    id: "d1.subagents.explicit_context_passing",
    examDomain: "D1",
    taskStatementIds: ["1.3"],
    title: "Passing complete findings and structured content/metadata explicitly to subagents",
  },
  {
    id: "d1.subagents.parallel_turn_fanout",
    examDomain: "D1",
    taskStatementIds: ["1.3"],
    title: "Emitting multiple Task tool calls in one coordinator turn for parallel fan-out",
  },
  {
    id: "d1.subagents.goal_oriented_delegation",
    examDomain: "D1",
    taskStatementIds: ["1.3"],
    title: "Specifying research goals and quality criteria rather than brittle step scripts",
  },
  {
    id: "d1.workflows.programmatic_prerequisite_gates",
    examDomain: "D1",
    taskStatementIds: ["1.4"],
    title: "Programmatic prerequisite gates over probabilistic prompt instructions",
  },
  {
    id: "d1.workflows.multi_concern_decomposition",
    examDomain: "D1",
    taskStatementIds: ["1.4"],
    title: "Decomposing multi-concern requests for parallel investigation and unified synthesis",
  },
  {
    id: "d1.workflows.structured_human_handoff",
    examDomain: "D1",
    taskStatementIds: ["1.4"],
    title: "Structured human handoff payloads when human agents lack conversation transcripts",
  },
  {
    id: "d1.hooks.pre_tool_policy_interception",
    examDomain: "D1",
    taskStatementIds: ["1.5"],
    title: "PreToolUse hooks to intercept and deterministically block policy violations",
  },
  {
    id: "d1.hooks.post_tool_output_normalization",
    examDomain: "D1",
    taskStatementIds: ["1.5"],
    title: "PostToolUse hooks to normalize heterogeneous tool outputs before model reasoning",
  },
  {
    id: "d1.hooks.deterministic_vs_probabilistic_enforcement",
    examDomain: "D1",
    taskStatementIds: ["1.5"],
    title: "Choosing deterministic Agent SDK hooks over prompts for mandatory business rules",
  },
  {
    id: "d1.decomposition.prompt_chaining_pipelines",
    examDomain: "D1",
    taskStatementIds: ["1.6"],
    title: "Fixed sequential prompt chaining for predictable multi-aspect workflows",
  },
  {
    id: "d1.decomposition.adaptive_open_investigation",
    examDomain: "D1",
    taskStatementIds: ["1.6"],
    title: "Dynamic adaptive decomposition for open-ended legacy codebase investigations",
  },
  {
    id: "d1.decomposition.multipass_code_review_split",
    examDomain: "D1",
    taskStatementIds: ["1.6"],
    title:
      "Splitting large code reviews into per-file local passes plus cross-file integration pass",
  },
  {
    id: "d1.sessions.named_session_resumption",
    examDomain: "D1",
    taskStatementIds: ["1.7"],
    title: "Named session resumption via --resume across multi-part work sessions",
  },
  {
    id: "d1.sessions.fork_session_branching",
    examDomain: "D1",
    taskStatementIds: ["1.7"],
    title: "Branching divergent explorations from a shared analysis baseline via fork_session",
  },
  {
    id: "d1.sessions.modified_file_targeted_reanalysis",
    examDomain: "D1",
    taskStatementIds: ["1.7"],
    title: "Informing a resumed session of externally modified files for targeted re-analysis",
  },
  {
    id: "d1.sessions.stale_state_fresh_summary",
    examDomain: "D1",
    taskStatementIds: ["1.7"],
    title:
      "Starting a fresh session seeded with a structured summary when prior tool outputs are stale",
  },

  // ---- Domain 2 (18 Concepts) ----
  {
    id: "d2.tools.rich_tool_descriptions",
    examDomain: "D2",
    taskStatementIds: ["2.1"],
    title: "Authoring rich tool descriptions with formats, examples, edge cases, and boundaries",
  },
  {
    id: "d2.tools.overlap_elimination_splitting",
    examDomain: "D2",
    taskStatementIds: ["2.1"],
    title:
      "Renaming overlapping tools and splitting generic catch-all tools into focused contracts",
  },
  {
    id: "d2.tools.system_prompt_keyword_conflicts",
    examDomain: "D2",
    taskStatementIds: ["2.1"],
    title:
      "Auditing system prompts for keyword-sensitive instructions overriding tool descriptions",
  },
  {
    id: "d2.tools.agent_friendly_return_contracts",
    examDomain: "D2",
    taskStatementIds: ["2.1"],
    title: "Designing concise, unambiguous tool outputs and parameter schemas for reliable routing",
  },
  {
    id: "d2.errors.mcp_is_error_signaling",
    examDomain: "D2",
    taskStatementIds: ["2.2"],
    title: "Using MCP isError signaling to distinguish tool execution failures cleanly",
  },
  {
    id: "d2.errors.structured_error_taxonomy",
    examDomain: "D2",
    taskStatementIds: ["2.2"],
    title: "Returning structured errorCategory, isRetryable, and actionable explanations",
  },
  {
    id: "d2.errors.empty_result_vs_access_failure",
    examDomain: "D2",
    taskStatementIds: ["2.2"],
    title:
      "Distinguishing valid empty query results (isError: false) from access failures (isError: true)",
  },
  {
    id: "d2.errors.bounded_local_retry_propagation",
    examDomain: "D2",
    taskStatementIds: ["2.2"],
    title:
      "Retrying transient MCP failures locally and propagating unresolved errors with partial results",
  },
  {
    id: "d2.distribution.role_scoped_toolsets",
    examDomain: "D2",
    taskStatementIds: ["2.3"],
    title: "Scoping each agent to 4-5 least-privilege role tools to preserve selection accuracy",
  },
  {
    id: "d2.distribution.constrained_tool_alternatives",
    examDomain: "D2",
    taskStatementIds: ["2.3"],
    title: "Replacing unconstrained generic tools with validated domain-scoped alternatives",
  },
  {
    id: "d2.distribution.scoped_fast_path_tools",
    examDomain: "D2",
    taskStatementIds: ["2.3"],
    title: "Granting narrow cross-role fast-path tools while routing complex cases via coordinator",
  },
  {
    id: "d2.distribution.tool_choice_modes",
    examDomain: "D2",
    taskStatementIds: ["2.3"],
    title:
      "Configuring tool_choice (auto, any, forced named tool) for deterministic tool selection",
  },
  {
    id: "d2.mcp.config_scoping_env_expansion",
    examDomain: "D2",
    taskStatementIds: ["2.4"],
    title:
      "Separating VCS-shared .mcp.json (environment variable expansion) from personal ~/.claude.json MCP configs",
  },
  {
    id: "d2.mcp.resources_for_content_catalogs",
    examDomain: "D2",
    taskStatementIds: ["2.4"],
    title:
      "Exposing schemas, issue summaries, and doc trees via MCP resources to cut exploratory calls",
  },
  {
    id: "d2.mcp.server_selection_discoverability",
    examDomain: "D2",
    taskStatementIds: ["2.4"],
    title:
      "Preferring community MCP servers for standard SaaS and improving MCP tool discoverability",
  },
  {
    id: "d2.builtins.grep_vs_glob_discovery",
    examDomain: "D2",
    taskStatementIds: ["2.5"],
    title: "Selecting Grep for content/caller search versus Glob for file-path pattern matching",
  },
  {
    id: "d2.builtins.edit_anchor_and_write_fallback",
    examDomain: "D2",
    taskStatementIds: ["2.5"],
    title:
      "Applying targeted Edit with unique anchors and falling back to Read + Write on collisions",
  },
  {
    id: "d2.builtins.incremental_codebase_tracing",
    examDomain: "D2",
    taskStatementIds: ["2.5"],
    title: "Incremental Grep-to-Read exploration and tracing wrapper module exports systematically",
  },

  // ---- Domain 3 (21 Concepts) ----
  {
    id: "d3.config.claude_md_hierarchy_scoping",
    examDomain: "D3",
    taskStatementIds: ["3.1"],
    title:
      "Configuring user, project, and subdirectory CLAUDE.md hierarchy and team VCS visibility",
  },
  {
    id: "d3.config.modular_imports_and_rules",
    examDomain: "D3",
    taskStatementIds: ["3.1"],
    title: "Organizing modular guidance with @import, .claude/rules/, and auditing with /memory",
  },
  {
    id: "d3.config.settings_permission_rules",
    examDomain: "D3",
    taskStatementIds: ["3.1"],
    title: "Enforcing hard prohibitions via Claude Code settings permission rules (deny/ask/allow)",
  },
  {
    id: "d3.config.enforcement_triad_selection",
    examDomain: "D3",
    taskStatementIds: ["3.1"],
    title: "Choosing among CLAUDE.md preferences, settings permission rules, and must-run hooks",
  },
  {
    id: "d3.skills.command_and_skill_scoping",
    examDomain: "D3",
    taskStatementIds: ["3.2"],
    title: "Scoping team-shared project commands/skills vs personal ~/.claude/ variants",
  },
  {
    id: "d3.skills.frontmatter_isolation_controls",
    examDomain: "D3",
    taskStatementIds: ["3.2"],
    title: "Configuring SKILL.md context: fork, allowed-tools, and argument-hint frontmatter",
  },
  {
    id: "d3.skills.ondemand_skills_vs_claude_md",
    examDomain: "D3",
    taskStatementIds: ["3.2"],
    title: "Separating on-demand task workflow skills from always-loaded CLAUDE.md standards",
  },
  {
    id: "d3.rules.path_glob_frontmatter",
    examDomain: "D3",
    taskStatementIds: ["3.3"],
    title: "Authoring .claude/rules/*.md YAML paths: glob arrays for conditional rule loading",
  },
  {
    id: "d3.rules.scattered_file_targeting",
    examDomain: "D3",
    taskStatementIds: ["3.3"],
    title:
      "Targeting conventions across scattered directories (e.g., colocated tests) with path globs",
  },
  {
    id: "d3.rules.conditional_context_efficiency",
    examDomain: "D3",
    taskStatementIds: ["3.3"],
    title:
      "Reducing irrelevant context tokens by loading specialized conventions only on matching edits",
  },
  {
    id: "d3.workflows.plan_mode_complex_changes",
    examDomain: "D3",
    taskStatementIds: ["3.4"],
    title:
      "Using Plan Mode for multi-file migrations, architectural decisions, and multiple approaches",
  },
  {
    id: "d3.workflows.direct_execution_scoped_tasks",
    examDomain: "D3",
    taskStatementIds: ["3.4"],
    title:
      "Using Direct Execution for well-scoped single-file fixes with clear reproduction/stack traces",
  },
  {
    id: "d3.workflows.explore_subagent_isolation",
    examDomain: "D3",
    taskStatementIds: ["3.4"],
    title:
      "Isolating verbose discovery via Explore subagent and pairing planning with direct execution",
  },
  {
    id: "d3.iteration.concrete_io_examples",
    examDomain: "D3",
    taskStatementIds: ["3.5"],
    title: "Providing 2-3 concrete input/output examples with edge cases over ambiguous prose",
  },
  {
    id: "d3.iteration.test_driven_refinement",
    examDomain: "D3",
    taskStatementIds: ["3.5"],
    title: "Driving iterative implementation via upfront test suites and failure-feedback cycles",
  },
  {
    id: "d3.iteration.interview_clarification_pattern",
    examDomain: "D3",
    taskStatementIds: ["3.5"],
    title: "Using the interview pattern to surface edge cases and failure modes before coding",
  },
  {
    id: "d3.iteration.batched_vs_sequential_feedback",
    examDomain: "D3",
    taskStatementIds: ["3.5"],
    title:
      "Batching interacting issues in one detailed turn vs fixing independent issues sequentially",
  },
  {
    id: "d3.ci.headless_print_and_json_schema",
    examDomain: "D3",
    taskStatementIds: ["3.6"],
    title: "Running CI headlessly with -p/--print, --output-format json, and --json-schema",
  },
  {
    id: "d3.ci.turn_and_budget_caps",
    examDomain: "D3",
    taskStatementIds: ["3.6"],
    title: "Bounding unattended CI loops and spend with --max-turns and --max-budget-usd",
  },
  {
    id: "d3.ci.system_prompt_flags_and_review_md",
    examDomain: "D3",
    taskStatementIds: ["3.6"],
    title:
      "Distinguishing --system-prompt vs --append-system-prompt and tuning reviews via REVIEW.md",
  },
  {
    id: "d3.ci.independent_review_and_deduplication",
    examDomain: "D3",
    taskStatementIds: ["3.6"],
    title:
      "Running independent CI review sessions and injecting prior findings/tests to prevent duplicates",
  },

  // ---- Domain 4 (21 Concepts) ----
  {
    id: "d4.prompting.explicit_report_skip_criteria",
    examDomain: "D4",
    taskStatementIds: ["4.1"],
    title:
      "Specifying explicit categorical report-vs-skip criteria instead of vague conservatism prompts",
  },
  {
    id: "d4.prompting.noisy_category_triage",
    examDomain: "D4",
    taskStatementIds: ["4.1"],
    title: "Temporarily disabling high-false-positive categories while tuning to protect trust",
  },
  {
    id: "d4.prompting.code_anchored_severity_tiers",
    examDomain: "D4",
    taskStatementIds: ["4.1"],
    title:
      "Anchoring concrete severity definitions with code examples for consistent classification",
  },
  {
    id: "d4.fewshot.targeted_ambiguous_examples",
    examDomain: "D4",
    taskStatementIds: ["4.2"],
    title:
      "Using 2-4 targeted few-shot examples to model ambiguous-case reasoning and bug distinctions",
  },
  {
    id: "d4.fewshot.consistent_structured_formatting",
    examDomain: "D4",
    taskStatementIds: ["4.2"],
    title:
      "Demonstrating consistent output structure (location, issue, severity, suggested_fix) via examples",
  },
  {
    id: "d4.fewshot.varied_document_layout_generalization",
    examDomain: "D4",
    taskStatementIds: ["4.2"],
    title:
      "Covering varied source document formats via few-shot examples to reduce empty/hallucinated fields",
  },
  {
    id: "d4.schema.syntax_vs_semantic_guarantee",
    examDomain: "D4",
    taskStatementIds: ["4.3"],
    title:
      "Distinguishing JSON syntax enforcement (tool_use + schema) from semantic/calculation correctness",
  },
  {
    id: "d4.schema.tool_choice_extraction_forcing",
    examDomain: "D4",
    taskStatementIds: ["4.3"],
    title:
      "Using tool_choice (any vs forced named tool) to enforce structured extraction and step ordering",
  },
  {
    id: "d4.schema.nullable_anti_fabrication",
    examDomain: "D4",
    taskStatementIds: ["4.3"],
    title:
      "Making potentially absent fields optional/nullable to prevent fabrication on sparse documents",
  },
  {
    id: "d4.schema.extensible_ambiguity_enums",
    examDomain: "D4",
    taskStatementIds: ["4.3"],
    title:
      "Using unclear enums, other + detail pairs, and prompt normalization rules for extensible schemas",
  },
  {
    id: "d4.validation.retry_with_error_feedback",
    examDomain: "D4",
    taskStatementIds: ["4.4"],
    title:
      "Constructing retry-with-error-feedback loops with original source, failed JSON, and validation errors",
  },
  {
    id: "d4.validation.retry_limits_absent_data",
    examDomain: "D4",
    taskStatementIds: ["4.4"],
    title:
      "Stopping retries when data is genuinely absent from source documents to prevent hallucination",
  },
  {
    id: "d4.validation.self_correction_conflict_fields",
    examDomain: "D4",
    taskStatementIds: ["4.4"],
    title:
      "Extracting calculated_total alongside stated_total and conflict_detected flags for semantic checks",
  },
  {
    id: "d4.validation.dismissal_pattern_analytics",
    examDomain: "D4",
    taskStatementIds: ["4.4"],
    title:
      "Tracking detected_pattern metadata on findings to analyze false-positive dismissal clusters",
  },
  {
    id: "d4.batch.sync_vs_batch_latency_fit",
    examDomain: "D4",
    taskStatementIds: ["4.5"],
    title:
      "Matching Sync API (blocking/multi-turn) vs Message Batches API (async 24h window, no SLA, 50% savings)",
  },
  {
    id: "d4.batch.sla_submission_cadence",
    examDomain: "D4",
    taskStatementIds: ["4.5"],
    title:
      "Sizing batch submission frequency against the 24-hour max processing window plus retry buffer",
  },
  {
    id: "d4.batch.custom_id_correlation_selective_retry",
    examDomain: "D4",
    taskStatementIds: ["4.5"],
    title:
      "Correlating unordered batch results via custom_id and selectively retrying only failed items",
  },
  {
    id: "d4.batch.pre_batch_sync_sample_refinement",
    examDomain: "D4",
    taskStatementIds: ["4.5"],
    title:
      "Validating and refining prompts on a small synchronous sample before bulk batch submission",
  },
  {
    id: "d4.review.independent_fresh_reviewer",
    examDomain: "D4",
    taskStatementIds: ["4.6"],
    title:
      "Using an independent fresh Claude review instance instead of anchored same-session self-review",
  },
  {
    id: "d4.review.per_file_and_cross_file_passes",
    examDomain: "D4",
    taskStatementIds: ["4.6"],
    title:
      "Combining per-file local passes with a separate cross-file integration pass for large PRs",
  },
  {
    id: "d4.review.verification_pass_calibrated_routing",
    examDomain: "D4",
    taskStatementIds: ["4.6"],
    title:
      "Adding a focused verification pass with per-finding confidence for calibrated review routing",
  },

  // ---- Domain 5 (20 Concepts) ----
  {
    id: "d5.context.pinned_case_facts_block",
    examDomain: "D5",
    taskStatementIds: ["5.1"],
    title:
      "Pinning exact IDs, amounts, dates, and expectations in an unsummarized case facts block",
  },
  {
    id: "d5.context.tool_output_trimming_and_summaries",
    examDomain: "D5",
    taskStatementIds: ["5.1"],
    title:
      "Trimming verbose tool outputs and returning structured upstream facts/citations instead of raw dumps",
  },
  {
    id: "d5.context.lost_in_the_middle_ordering",
    examDomain: "D5",
    taskStatementIds: ["5.1"],
    title:
      "Placing key findings summary at the beginning with explicit headers to counter lost-in-the-middle decay",
  },
  {
    id: "d5.context.sliding_windows_and_tool_overhead",
    examDomain: "D5",
    taskStatementIds: ["5.1"],
    title:
      "Applying sliding windows over history/retrieved results and budgeting tool-definition context overhead",
  },
  {
    id: "d5.escalation.explicit_human_and_policy_triggers",
    examDomain: "D5",
    taskStatementIds: ["5.2"],
    title:
      "Honoring explicit human requests immediately and escalating policy gaps or stalled resolution",
  },
  {
    id: "d5.escalation.frustration_vs_solvable_resolution",
    examDomain: "D5",
    taskStatementIds: ["5.2"],
    title: "Acknowledging frustration while resolving solvable issues unless a human is reiterated",
  },
  {
    id: "d5.escalation.unreliable_proxy_rejection",
    examDomain: "D5",
    taskStatementIds: ["5.2"],
    title:
      "Rejecting sentiment analysis and raw self-reported confidence scores as escalation triggers",
  },
  {
    id: "d5.escalation.ambiguous_entity_disambiguation",
    examDomain: "D5",
    taskStatementIds: ["5.2"],
    title:
      "Asking for additional identifiers on multiple entity matches instead of heuristic selection",
  },
  {
    id: "d5.errors.structured_subagent_propagation",
    examDomain: "D5",
    taskStatementIds: ["5.3"],
    title:
      "Propagating failure_type, attempted_query, partial_results, and alternatives to coordinators",
  },
  {
    id: "d5.errors.graceful_degradation_vs_suppression",
    examDomain: "D5",
    taskStatementIds: ["5.3"],
    title:
      "Avoiding silent empty-success masking and full-workflow aborts on partial subagent outages",
  },
  {
    id: "d5.errors.synthesis_coverage_annotations",
    examDomain: "D5",
    taskStatementIds: ["5.3"],
    title:
      "Annotating final synthesis reports with well-supported sections vs source-unavailable coverage gaps",
  },
  {
    id: "d5.exploration.context_degradation_mitigation",
    examDomain: "D5",
    taskStatementIds: ["5.4"],
    title: "Preventing long-session typical-patterns drift via subagent isolation and /compact",
  },
  {
    id: "d5.exploration.scratchpad_and_phase_summaries",
    examDomain: "D5",
    taskStatementIds: ["5.4"],
    title:
      "Persisting codebase discoveries in scratchpad files and phase summaries across workflow phases",
  },
  {
    id: "d5.exploration.crash_recovery_manifests",
    examDomain: "D5",
    taskStatementIds: ["5.4"],
    title:
      "Exporting per-agent state into crash-recovery manifests for clean coordinator resumption",
  },
  {
    id: "d5.calibration.segmented_accuracy_validation",
    examDomain: "D5",
    taskStatementIds: ["5.5"],
    title:
      "Validating extraction accuracy by document type and field segment rather than aggregate accuracy",
  },
  {
    id: "d5.calibration.labeled_threshold_routing",
    examDomain: "D5",
    taskStatementIds: ["5.5"],
    title:
      "Calibrating field-level confidence thresholds on labeled sets to route low-confidence/conflicting cases",
  },
  {
    id: "d5.calibration.stratified_random_audit_sampling",
    examDomain: "D5",
    taskStatementIds: ["5.5"],
    title:
      "Running stratified random sampling on high-confidence automated outputs to detect ongoing drift",
  },
  {
    id: "d5.provenance.claim_source_mapping_preservation",
    examDomain: "D5",
    taskStatementIds: ["5.6"],
    title:
      "Preserving structured claim-source mappings (URLs, doc names, excerpts) through synthesis",
  },
  {
    id: "d5.provenance.temporal_conflict_annotation",
    examDomain: "D5",
    taskStatementIds: ["5.6"],
    title:
      "Recording publication/collection dates and surfacing conflicting credible stats as contested",
  },
  {
    id: "d5.provenance.format_matched_synthesis_rendering",
    examDomain: "D5",
    taskStatementIds: ["5.6"],
    title:
      "Matching synthesis output format to data type (financial tables, news prose, technical lists)",
  },
] as const;

export type ConceptId = (typeof CONCEPTS_LIST)[number]["id"];

export const CONCEPT_IDS: readonly ConceptId[] = CONCEPTS_LIST.map((c) => c.id);

const CONCEPTS_MAP = {} as Record<ConceptId, ConceptDefinition>;
for (const c of CONCEPTS_LIST) {
  CONCEPTS_MAP[c.id] = {
    ...c,
    blueprintVersion: ACTIVE_BLUEPRINT_VERSION,
    status: "verified",
  };
}
export const CONCEPTS: Readonly<Record<ConceptId, ConceptDefinition>> = CONCEPTS_MAP;

// ============================================================================
// 8. CLOSED IN-SCOPE MISCONCEPTIONS (50 Permanently Unique MIS-* Codes)
// ============================================================================

export interface MisconceptionDefinition {
  readonly code: MisconceptionId;
  readonly examDomain: ExamDomainId;
  readonly conceptId: ConceptId;
  readonly distractorArchetype: DistractorArchetypeId;
  readonly title: string;
  readonly remediationHint: string;
  readonly allowSingleItemFallback: boolean;
  readonly replacedById?: MisconceptionId;
  readonly blueprintVersion: typeof ACTIVE_BLUEPRINT_VERSION;
  readonly status: "draft" | "verified" | "retired";
}

const MISCONCEPTIONS_LIST = [
  // ---- Domain 1 (12) ----
  {
    code: "MIS-LOOP-01",
    examDomain: "D1",
    conceptId: "d1.loop.termination_antipatterns",
    distractorArchetype: "DA-1",
    title: "Stopping agent loops on prose signals or arbitrary turn caps instead of stop_reason",
    remediationHint:
      'Drive loop exit from response.stop_reason ("tool_use" vs "end_turn") rather than checking assistant text presence, regexing "DONE", or relying on max_turns as the primary exit.',
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-LOOP-02",
    examDomain: "D1",
    conceptId: "d1.loop.tool_result_appending",
    distractorArchetype: "DA-4",
    title:
      "Splitting parallel tool_result blocks across user turns or placing text before tool_result",
    remediationHint:
      "Return all matching tool_result blocks first inside a single user turn immediately following the assistant tool_use message.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-ORCH-01",
    examDomain: "D1",
    conceptId: "d1.orchestration.isolated_subagent_context",
    distractorArchetype: "DA-5",
    title:
      "Assuming subagents inherit coordinator conversation history or sibling outputs automatically",
    remediationHint:
      "Subagents run in isolated context; pass complete prior findings and structured source metadata explicitly inside each subagent prompt.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-ORCH-02",
    examDomain: "D1",
    conceptId: "d1.subagents.parallel_turn_fanout",
    distractorArchetype: "DA-7",
    title:
      "Spawning independent subagents sequentially across turns instead of single-turn parallel fan-out",
    remediationHint:
      "Emit multiple Task tool calls in the same coordinator turn so independent subagents execute concurrently instead of serializing round-trips.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-ORCH-03",
    examDomain: "D1",
    conceptId: "d1.subagents.task_tool_spawning",
    distractorArchetype: "DA-4",
    title: 'Omitting "Task" from coordinator allowedTools when configuring subagent delegation',
    remediationHint:
      'In CCAR-F v1.2 canon, the coordinator must include "Task" in allowedTools alongside AgentDefinition specs to spawn subagents.',
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-ORCH-04",
    examDomain: "D1",
    conceptId: "d1.orchestration.breadth_partitioning_refinement",
    distractorArchetype: "DA-5",
    title:
      "Blaming downstream subagents when narrow coordinator decomposition caused missing coverage",
    remediationHint:
      "Inspect coordinator subtask decomposition first: overly narrow delegated topics starve downstream synthesis regardless of subagent prompt quality.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-HOOK-01",
    examDomain: "D1",
    conceptId: "d1.workflows.programmatic_prerequisite_gates",
    distractorArchetype: "DA-1",
    title:
      "Using emphatic prompt wording instead of programmatic gates/PreToolUse hooks for mandatory rules",
    remediationHint:
      "Prompt instructions carry a non-zero non-compliance rate; enforce mandatory prerequisites (identity checks, refund caps) via PreToolUse hooks or programmatic state gates.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-HOOK-02",
    examDomain: "D1",
    conceptId: "d1.subagents.task_tool_spawning",
    distractorArchetype: "DA-4",
    title: "Assuming allowedTools restricts unlisted tools instead of auto-approving listed tools",
    remediationHint:
      "allowedTools only auto-approves listed tools; enforce hard tool restrictions using disallowedTools, AgentDefinition.tools, or settings deny rules.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-HOOK-03",
    examDomain: "D1",
    conceptId: "d1.hooks.post_tool_output_normalization",
    distractorArchetype: "DA-5",
    title: "Using PostToolUse expecting it to block side effects instead of normalizing outputs",
    remediationHint:
      "PostToolUse fires after execution and is for normalizing heterogeneous outputs; use PreToolUse to intercept and block disallowed tool calls before execution.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-DECOMP-01",
    examDomain: "D1",
    conceptId: "d1.decomposition.multipass_code_review_split",
    distractorArchetype: "DA-7",
    title:
      "Reviewing large multi-file PRs in a single pass instead of per-file plus cross-file passes",
    remediationHint:
      "Split large reviews into focused per-file local passes followed by a dedicated cross-file integration pass to prevent attention dilution and contradictory findings.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-SESS-01",
    examDomain: "D1",
    conceptId: "d1.sessions.stale_state_fresh_summary",
    distractorArchetype: "DA-7",
    title:
      "Blindly resuming stale sessions after external file edits instead of starting fresh with a summary",
    remediationHint:
      "When external edits invalidate prior tool outputs, either inform the resumed session of exact changed files or start a fresh session seeded with a structured summary.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-SESS-02",
    examDomain: "D1",
    conceptId: "d1.sessions.fork_session_branching",
    distractorArchetype: "DA-4",
    title:
      "Assuming fork_session clones or reverts files on disk instead of branching conversation state",
    remediationHint:
      "fork_session branches conversation history from a shared analysis baseline without cloning or reverting filesystem edits.",
    allowSingleItemFallback: false,
  },

  // ---- Domain 2 (10) ----
  {
    code: "MIS-TOOL-01",
    examDomain: "D2",
    conceptId: "d2.tools.rich_tool_descriptions",
    distractorArchetype: "DA-2",
    title:
      "Adding a custom keyword router or ML classifier before fixing sparse/overlapping tool descriptions",
    remediationHint:
      "Tool descriptions are the primary LLM routing signal; clarify input formats, examples, edge cases, and explicit usage boundaries before adding routing infrastructure.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-TOOL-02",
    examDomain: "D2",
    conceptId: "d2.tools.overlap_elimination_splitting",
    distractorArchetype: "DA-7",
    title:
      "Keeping overlapping generic catch-all tools or ignoring system-prompt keyword conflicts",
    remediationHint:
      "Rename ambiguous tools, split generic multi-purpose tools into distinct contracts, and audit system prompts for keywords overriding tool descriptions.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-TOOL-03",
    examDomain: "D2",
    conceptId: "d2.errors.structured_error_taxonomy",
    distractorArchetype: "DA-6",
    title: 'Returning opaque "Operation failed" strings instead of structured MCP error metadata',
    remediationHint:
      "Return MCP isError: true with structured errorCategory (transient/validation/business/permission), isRetryable, and actionable guidance.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-TOOL-04",
    examDomain: "D2",
    conceptId: "d2.errors.empty_result_vs_access_failure",
    distractorArchetype: "DA-6",
    title:
      "Conflating valid empty query results (isError: false) with transient access failures (isError: true)",
    remediationHint:
      "A successful search with zero matches must return isError: false with empty results; reserve isError: true for timeouts, auth denials, and execution errors.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-TOOL-05",
    examDomain: "D2",
    conceptId: "d2.distribution.role_scoped_toolsets",
    distractorArchetype: "DA-7",
    title:
      "Granting all 18+ tools to every subagent instead of 4-5 role-scoped tools and narrow fast paths",
    remediationHint:
      "Over-provisioning tools degrades selection reliability and encourages cross-role misuse; scope to 4-5 role tools plus constrained or narrow fast-path tools where justified.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-TOOL-06",
    examDomain: "D2",
    conceptId: "d2.distribution.tool_choice_modes",
    distractorArchetype: "DA-1",
    title:
      'Using tool_choice: "auto" when guaranteed tool invocation or mandatory first-step ordering is required',
    remediationHint:
      'In CCAR-F v1.2 canon, use tool_choice: "any" to prevent plain conversational text and forced {"type":"tool","name":"..."} to guarantee a required first tool.',
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-MCP-01",
    examDomain: "D2",
    conceptId: "d2.mcp.config_scoping_env_expansion",
    distractorArchetype: "DA-4",
    title:
      "Placing team MCP servers in ~/.claude.json or hardcoding credentials instead of .mcp.json env expansion",
    remediationHint:
      "Commit shared team MCP servers in project-root .mcp.json using environment variable expansion; keep personal/experimental servers in ~/.claude.json.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-MCP-02",
    examDomain: "D2",
    conceptId: "d2.mcp.resources_for_content_catalogs",
    distractorArchetype: "DA-2",
    title:
      "Building custom MCP servers for standard SaaS or ignoring MCP resources for content catalogs",
    remediationHint:
      "Use proven community MCP servers for standard tools (e.g., Jira) and expose doc trees, issue summaries, or DB schemas as MCP resources to reduce exploratory tool calls.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-MCP-03",
    examDomain: "D2",
    conceptId: "d2.builtins.incremental_codebase_tracing",
    distractorArchetype: "DA-7",
    title:
      "Reading all codebase files upfront or leaving MCP descriptions too sparse to beat built-in Grep",
    remediationHint:
      "Explore incrementally via Grep entry points into selective Read calls, and enrich MCP tool descriptions so Claude selects specialized MCP capabilities over generic Grep.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-BUILTIN-01",
    examDomain: "D2",
    conceptId: "d2.builtins.edit_anchor_and_write_fallback",
    distractorArchetype: "DA-7",
    title:
      "Using Grep for filename globs or retrying Edit endlessly on non-unique anchors instead of Read + Write",
    remediationHint:
      "Use Glob for file-path patterns, Grep for file contents, and fall back cleanly to Read + Write whenever Edit fails due to non-unique anchor text.",
    allowSingleItemFallback: false,
  },

  // ---- Domain 3 (11) ----
  {
    code: "MIS-CC-01",
    examDomain: "D3",
    conceptId: "d3.config.claude_md_hierarchy_scoping",
    distractorArchetype: "DA-5",
    title:
      "Putting team-shared conventions in user-level ~/.claude/CLAUDE.md instead of project VCS files",
    remediationHint:
      "~/.claude/CLAUDE.md is personal and outside VCS; move shared team standards into ./CLAUDE.md, .claude/CLAUDE.md, or .claude/rules/ and audit via /memory.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-CC-02",
    examDomain: "D3",
    conceptId: "d3.config.enforcement_triad_selection",
    distractorArchetype: "DA-1",
    title:
      "Placing hard prohibitions or must-run checks in CLAUDE.md instead of settings permissions or hooks",
    remediationHint:
      "Apply the CCAR-F v1.2 triad: CLAUDE.md for preferences, settings permission rules for hard prohibitions, and hooks for actions that must execute every time.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-CC-03",
    examDomain: "D3",
    conceptId: "d3.skills.command_and_skill_scoping",
    distractorArchetype: "DA-4",
    title:
      "Putting shared slash commands in ~/.claude/commands/, CLAUDE.md, or fabricated .claude/config.json",
    remediationHint:
      "Share team commands via project .claude/commands/ or .claude/skills/<name>/SKILL.md committed in VCS; ~/.claude/ is strictly personal.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-CC-04",
    examDomain: "D3",
    conceptId: "d3.skills.frontmatter_isolation_controls",
    distractorArchetype: "DA-7",
    title:
      "Running verbose exploratory skills inline in main chat instead of context: fork with allowed-tools",
    remediationHint:
      "Set context: fork in SKILL.md frontmatter to keep verbose output out of main context, and pair with allowed-tools and argument-hint.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-CC-05",
    examDomain: "D3",
    conceptId: "d3.rules.scattered_file_targeting",
    distractorArchetype: "DA-7",
    title:
      "Using root or subdirectory CLAUDE.md for scattered file conventions instead of .claude/rules/ paths globs",
    remediationHint:
      "Use .claude/rules/*.md with YAML paths: glob arrays (e.g., **/*.test.tsx) so rules load conditionally across scattered directories without bloating root context.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-CC-06",
    examDomain: "D3",
    conceptId: "d3.config.modular_imports_and_rules",
    distractorArchetype: "DA-7",
    title:
      "Expecting @import to defer token loading or expecting CLAUDE.md to deterministically override conflicts",
    remediationHint:
      "@import expands eagerly at startup for modularity (not lazy token savings); use path-scoped .claude/rules/ for conditional loading and permissions/hooks for enforcement.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-CC-07",
    examDomain: "D3",
    conceptId: "d3.workflows.plan_mode_complex_changes",
    distractorArchetype: "DA-7",
    title:
      "Using Direct Execution on large multi-file migrations or Plan Mode on trivial single-file fixes",
    remediationHint:
      "Use Plan Mode (plus Explore subagent) for large architectural changes with multiple valid approaches, and Direct Execution for simple well-scoped single-file edits.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-CC-08",
    examDomain: "D3",
    conceptId: "d3.iteration.concrete_io_examples",
    distractorArchetype: "DA-1",
    title:
      "Iterating with vague prose instead of concrete I/O examples, TDD failure loops, or interview pattern",
    remediationHint:
      "Supply 2-3 concrete input/output examples (including edge cases), drive fixes with upfront tests, use the interview pattern upfront, and batch interacting fixes.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-CI-01",
    examDomain: "D3",
    conceptId: "d3.ci.headless_print_and_json_schema",
    distractorArchetype: "DA-4",
    title:
      "Invoking claude in CI without -p/--print (or using fake flags) or omitting --output-format json --json-schema",
    remediationHint:
      "Always pass -p/--print for non-interactive CI runs (never fabricated CLAUDE_HEADLESS=true or --batch) and pair --output-format json with --json-schema for structured findings.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-CI-02",
    examDomain: "D3",
    conceptId: "d3.ci.turn_and_budget_caps",
    distractorArchetype: "DA-4",
    title:
      "Omitting --max-turns/--max-budget-usd in CI, mixing system-prompt flags, or omitting REVIEW.md",
    remediationHint:
      "Cap unattended CI runs with --max-turns and --max-budget-usd, use --append-system-prompt to preserve defaults (--system-prompt replaces them), and tune PR reviews in REVIEW.md.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-CI-03",
    examDomain: "D3",
    conceptId: "d3.ci.independent_review_and_deduplication",
    distractorArchetype: "DA-7",
    title:
      "Re-running CI reviews or test generation without prior findings or existing tests in context",
    remediationHint:
      "Use an independent review session and supply prior PR findings (or existing test files) so subsequent CI runs report only new/unaddressed issues without duplicates.",
    allowSingleItemFallback: false,
  },

  // ---- Domain 4 (9) ----
  {
    code: "MIS-PROMPT-01",
    examDomain: "D4",
    conceptId: "d4.prompting.explicit_report_skip_criteria",
    distractorArchetype: "DA-1",
    title:
      "Using vague conservatism prompts instead of explicit report-vs-skip rules and disabling noisy categories",
    remediationHint:
      'Replace vague instructions ("be conservative", "only high confidence") with explicit categorical report/skip rules, code-anchored severities, and temporarily disable high-FP categories.',
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-PROMPT-02",
    examDomain: "D4",
    conceptId: "d4.fewshot.targeted_ambiguous_examples",
    distractorArchetype: "DA-1",
    title:
      "Omitting 2-4 targeted few-shot examples when prose alone fails format consistency or ambiguous judgment",
    remediationHint:
      "Include 2-4 targeted few-shot examples demonstrating exact output fields, ambiguous-case reasoning, and varied document layouts.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-SCHEMA-01",
    examDomain: "D4",
    conceptId: "d4.schema.syntax_vs_semantic_guarantee",
    distractorArchetype: "DA-1",
    title: "Assuming tool_use + JSON Schema prevents semantic or calculation errors",
    remediationHint:
      "JSON Schema guarantees syntactic structure only; catch semantic bugs by extracting calculated_total alongside stated_total plus conflict_detected and running code validation.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-SCHEMA-02",
    examDomain: "D4",
    conceptId: "d4.schema.nullable_anti_fabrication",
    distractorArchetype: "DA-7",
    title:
      "Marking potentially absent extraction fields as non-null required, forcing model fabrication",
    remediationHint:
      'Use nullable/optional fields for data that may be absent from source documents, and provide "unclear" or "other" + detail fields for ambiguous/extensible categories.',
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-VALID-01",
    examDomain: "D4",
    conceptId: "d4.validation.retry_limits_absent_data",
    distractorArchetype: "DA-6",
    title: "Retrying extraction when information is genuinely absent from the source document",
    remediationHint:
      "Retry-with-error-feedback fixes format/structural/calculation errors, but retrying genuinely absent fields wastes tokens and induces hallucination—return null instead.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-BATCH-01",
    examDomain: "D4",
    conceptId: "d4.batch.sync_vs_batch_latency_fit",
    distractorArchetype: "DA-2",
    title: "Using Message Batches API for blocking pre-merge checks or multi-turn tool workflows",
    remediationHint:
      "Message Batches has up to a 24-hour window, no guaranteed latency SLA, and no multi-turn tool calls; reserve it for async workloads and keep blocking/interactive checks on Sync API.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-BATCH-02",
    examDomain: "D4",
    conceptId: "d4.batch.custom_id_correlation_selective_retry",
    distractorArchetype: "DA-7",
    title:
      "Resubmitting entire failed batches, assuming ordered output, or skipping small sync prompt refinement",
    remediationHint:
      "Validate prompts on a small sync sample first, correlate unordered batch results via custom_id, and selectively retry only failed custom_ids with targeted fixes (e.g., chunking).",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-REVIEW-01",
    examDomain: "D4",
    conceptId: "d4.review.independent_fresh_reviewer",
    distractorArchetype: "DA-7",
    title:
      "Using same-session self-review or consensus voting instead of an independent fresh Claude reviewer",
    remediationHint:
      "Same-session reasoning anchors Claude to its own code choices even with extra thinking; launch a fresh independent review instance.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-REVIEW-02",
    examDomain: "D4",
    conceptId: "d4.review.per_file_and_cross_file_passes",
    distractorArchetype: "DA-7",
    title:
      "Brute-forcing large PRs with a larger context window instead of per-file + cross-file review passes",
    remediationHint:
      "A bigger context window does not prevent attention dilution or contradictory PR feedback; split into per-file local passes plus a cross-file integration pass.",
    allowSingleItemFallback: false,
  },

  // ---- Domain 5 (8) ----
  {
    code: "MIS-CTX-01",
    examDomain: "D5",
    conceptId: "d5.context.pinned_case_facts_block",
    distractorArchetype: "DA-7",
    title:
      "Relying on progressive summarization to retain exact amounts, dates, and IDs across long chats",
    remediationHint:
      'Progressive summarization softens exact figures; extract critical transactional facts into a persistent unsummarized "case facts" block injected each turn.',
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-CTX-02",
    examDomain: "D5",
    conceptId: "d5.context.sliding_windows_and_tool_overhead",
    distractorArchetype: "DA-7",
    title:
      "Ignoring verbose tool output bloat, tool-definition context overhead, sliding windows, and position decay",
    remediationHint:
      "Trim verbose tool payloads to essential fields, bound tool definitions, apply sliding windows over long history/results, and place key summaries at the beginning with clear headers.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-ESC-01",
    examDomain: "D5",
    conceptId: "d5.escalation.unreliable_proxy_rejection",
    distractorArchetype: "DA-3",
    title:
      "Using sentiment/raw confidence proxies for escalation, delaying explicit human requests, or guessing duplicate matches",
    remediationHint:
      "Honor explicit human requests immediately, ask for extra identifiers on duplicate entity matches, and replace sentiment/raw confidence proxies with explicit policy criteria.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-ESC-02",
    examDomain: "D5",
    conceptId: "d5.escalation.frustration_vs_solvable_resolution",
    distractorArchetype: "DA-3",
    title:
      "Auto-escalating frustrated users on solvable issues OR attempting silent policy exceptions without escalating",
    remediationHint:
      "Acknowledge frustration and offer resolution on straightforward covered issues (escalating if reiterated), while always escalating genuine policy gaps/exceptions.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-ERR-01",
    examDomain: "D5",
    conceptId: "d5.errors.graceful_degradation_vs_suppression",
    distractorArchetype: "DA-6",
    title:
      "Masking subagent timeouts as empty success, returning generic strings, or aborting the entire workflow",
    remediationHint:
      "Retry transient errors locally, propagate structured failure context with partial results and alternatives, and include explicit coverage-gap annotations in final synthesis.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-EXPLORE-01",
    examDomain: "D5",
    conceptId: "d5.exploration.context_degradation_mitigation",
    distractorArchetype: "DA-7",
    title:
      "Continuing degraded long codebase sessions instead of isolating discovery and persisting state artifacts",
    remediationHint:
      'Counter "typical patterns" drift with subagent isolation, scratchpad files, phase summaries, crash-recovery manifests, and /compact.',
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-CAL-01",
    examDomain: "D5",
    conceptId: "d5.calibration.segmented_accuracy_validation",
    distractorArchetype: "DA-3",
    title:
      "Trusting aggregate accuracy (e.g., 97%) without doc-type/field segmentation, labeled calibration, and stratified audits",
    remediationHint:
      "Segment accuracy by document type and field before reducing human review, calibrate confidence thresholds on labeled validation sets, and run stratified random sampling on high-confidence outputs.",
    allowSingleItemFallback: false,
  },
  {
    code: "MIS-PROV-01",
    examDomain: "D5",
    conceptId: "d5.provenance.temporal_conflict_annotation",
    distractorArchetype: "DA-6",
    title:
      "Dropping claim-source mappings, picking one conflicting statistic arbitrarily, or omitting source dates",
    remediationHint:
      "Preserve structured claim-source-date mappings through synthesis, annotate both conflicting credible figures in well-established vs contested sections, and match format to data type.",
    allowSingleItemFallback: false,
  },
] as const;

export type MisconceptionId = (typeof MISCONCEPTIONS_LIST)[number]["code"];

export const MISCONCEPTION_IDS: readonly MisconceptionId[] = MISCONCEPTIONS_LIST.map((m) => m.code);

const MISCONCEPTIONS_MAP = {} as Record<MisconceptionId, MisconceptionDefinition>;
for (const m of MISCONCEPTIONS_LIST) {
  MISCONCEPTIONS_MAP[m.code] = {
    ...m,
    blueprintVersion: ACTIVE_BLUEPRINT_VERSION,
    status: "verified",
  };
}
export const MISCONCEPTIONS: Readonly<Record<MisconceptionId, MisconceptionDefinition>> =
  MISCONCEPTIONS_MAP;

// ============================================================================
// 9. SECTION 17 OUT-OF-SCOPE LINT RULES & STALE PRE-v1.2 EXAM GUARDS
// ============================================================================

export interface Section17Rule {
  readonly id: number;
  readonly topic: string;
  readonly patterns: readonly RegExp[];
  readonly allowDistractorException: boolean;
}

export const SECTION_17_OUT_OF_SCOPE_RULES: readonly Section17Rule[] = [
  {
    id: 1,
    topic: "Fine-tuning Claude models or training custom models",
    patterns: [
      /\bfine-?tun(e|ed|ing)\b/i,
      /\bLoRA\b/,
      /\bSFT\b/,
      /\btrain(ing)? a custom model\b/i,
      /\bmodel weights\b/i,
    ],
    allowDistractorException: true,
  },
  {
    id: 2,
    topic: "Claude API authentication, billing, or account management",
    patterns: [
      /\bx-api-key\b/i,
      /\bConsole workspace\b/i,
      /\bbilling tier\b/i,
      /\bAPI key management\b/i,
    ],
    allowDistractorException: false,
  },
  {
    id: 3,
    topic: "Detailed implementation of specific programming languages or frameworks",
    patterns: [/\buseEffect\b/, /\bDjango ORM\b/i, /\bSpring Boot\b/i, /\bExpress middleware\b/i],
    allowDistractorException: false,
  },
  {
    id: 4,
    topic: "Deploying or hosting MCP servers (infrastructure, networking, container orchestration)",
    patterns: [
      /\bKubernetes\b/i,
      /\bDockerfile\b/i,
      /\bHelm chart\b/i,
      /\bTLS termination\b/i,
      /\bnginx reverse proxy\b/i,
    ],
    allowDistractorException: true,
  },
  {
    id: 5,
    topic: "Claude's internal architecture, training process, or model weights",
    patterns: [
      /\btransformer layers\b/i,
      /\battention heads\b/i,
      /\bpretraining corpus\b/i,
      /\bweight quantization\b/i,
    ],
    allowDistractorException: false,
  },
  {
    id: 6,
    topic: "Constitutional AI, RLHF, or safety training methodologies",
    patterns: [/\bConstitutional AI\b/i, /\bRLHF\b/, /\bRLAIF\b/, /\breward model\b/i],
    allowDistractorException: false,
  },
  {
    id: 7,
    topic: "Embedding models or vector database implementation details",
    patterns: [
      /\bpgvector\b/i,
      /\bHNSW\b/,
      /\bcosine similarity\b/i,
      /\bPinecone\b/i,
      /\bMilvus\b/i,
      /\bembedding dimension\b/i,
    ],
    allowDistractorException: true,
  },
  {
    id: 8,
    topic: "Computer use (browser automation, desktop interaction)",
    patterns: [
      /\bcomputer_toolset\b/i,
      /\bbrowser_toolset\b/i,
      /\bcomputer use\b/i,
      /\bdesktop screenshot\b/i,
      /\bGUI automation\b/i,
    ],
    allowDistractorException: false,
  },
  {
    id: 9,
    topic: "Vision/image analysis capabilities",
    patterns: [
      /\bbase64 image\b/i,
      /\bmultimodal vision\b/i,
      /\bimage_url\b/i,
      /\bimage content block\b/i,
    ],
    allowDistractorException: false,
  },
  {
    id: 10,
    topic: "Streaming API implementation or server-sent events",
    patterns: [
      /\bstream:\s*true\b/i,
      /\btext\/event-stream\b/i,
      /\bserver-sent events?\b/i,
      /\bSSE\b/,
      /\bTTFT\b/,
      /\bcontent_block_delta\b/i,
      /\bmessage_delta\b/i,
    ],
    allowDistractorException: false,
  },
  {
    id: 11,
    topic: "Rate limiting, quotas, or API pricing calculations",
    patterns: [
      /\bITPM\b/,
      /\bOTPM\b/,
      /\$\/MTok\b/i,
      /\bper million tokens\b/i,
      /\b429 rate limit tier\b/i,
    ],
    allowDistractorException: false,
  },
  {
    id: 12,
    topic: "OAuth, API key rotation, or authentication protocol details",
    patterns: [
      /\bOAuth 2\.1\b/i,
      /\bPKCE\b/,
      /\bOIDC\b/,
      /\bRFC 8707\b/i,
      /\bRFC 9728\b/i,
      /\bJWKS\b/,
      /\bkey rotation\b/i,
    ],
    allowDistractorException: false,
  },
  {
    id: 13,
    topic: "Specific cloud provider configurations (AWS, GCP, Azure)",
    patterns: [
      /\bAmazon Bedrock\b/i,
      /\bBedrock\b/,
      /\bVertex AI\b/i,
      /\bMicrosoft Foundry\b/i,
      /\bbedrock-runtime\b/i,
      /\bIAM role\b/i,
      /\bS3 bucket\b/i,
      /\bGCP project\b/i,
    ],
    allowDistractorException: false,
  },
  {
    id: 14,
    topic: "Performance benchmarking or model comparison metrics",
    patterns: [/\bSWE-bench\b/i, /\bBrowseComp\b/i, /\bMMLU\b/, /\bOpus vs Sonnet benchmark\b/i],
    allowDistractorException: false,
  },
  {
    id: 15,
    topic: "Prompt caching implementation details (beyond knowing it exists)",
    patterns: [
      /\bcache_control\b/i,
      /\bcache_read_input_tokens\b/i,
      /\b20-block lookback\b/i,
      /\bttl:\s*["']1h["']\b/i,
      /\bprefix hash\b/i,
    ],
    allowDistractorException: false,
  },
  {
    id: 16,
    topic: "Token counting algorithms or tokenization specifics",
    patterns: [
      /\bcount_tokens\b/i,
      /\b30% more tokens\b/i,
      /\bBPE tokenizer\b/i,
      /\bchars per token\b/i,
    ],
    allowDistractorException: false,
  },
] as const;

export interface StaleExamLintRule {
  readonly id: string;
  readonly description: string;
  readonly pattern: RegExp;
}

export const STALE_PRE_V12_EXAM_LINT_RULES: readonly StaleExamLintRule[] = [
  {
    id: "STALE-CODE-CCAF",
    description: "Exam code must be CCAR-F (not CCA-F).",
    pattern: /\bCCA-F\b/i,
  },
  {
    id: "STALE-MULTI-RESPONSE",
    description: "CCAR-F v1.2 is single-select multiple-choice only (multiple-response removed).",
    pattern:
      /\b(multiple-response|multi-response|select two|select three|select all that apply|each item states how many responses to select)\b/i,
  },
  {
    id: "STALE-ITEM-COUNT-70",
    description:
      "CCAR-F v1.2 has 60 scored items and zero unscored items (not 70 questions / 10 unscored).",
    pattern: /\b(70 questions|70 items|10 unscored)\b/i,
  },
  {
    id: "STALE-FEE-99",
    description: "CCAR-F list fee is $125 USD (not $99).",
    pattern: /\$99\b/,
  },
  {
    id: "STALE-VALIDITY-6M",
    description: "CCAR-F credential validity is 12 months (not 6 months).",
    pattern: /\b(6-month validity|valid for 6 months|six-month validity)\b/i,
  },
  {
    id: "STALE-RAW-72-PASS",
    description: "Passing score is 720 scaled on 100-1,000 (not 72% raw passing).",
    pattern:
      /\b(72%\s*(raw|passing|pass score|to pass)|(passing(\s+score)?|pass(\s+score)?|requires?)\s+(of\s+)?72%)\b/i,
  },
  {
    id: "STALE-GUIDE-URL",
    description: "Stale v1.0 (1783542750) or v1.1 (1794946250) exam guide PDF URL referenced.",
    pattern: /\b(1783542750|1794946250)\b/,
  },
  {
    id: "STALE-NO-CHANGES-DEC-2026",
    description: "CCAR-F v1.2 added explicit content in Tasks 3.1, 3.6, and 5.1.",
    pattern: /CCAR-F had no content changes/i,
  },
  {
    id: "STALE-V10-V11-CURRENT",
    description: "Exam Blueprint v1.0 and v1.1 are superseded; current blueprint is v1.2.",
    pattern: /\b(current|active|latest)\s+(exam\s+)?(blueprint|guide)\s+(is\s+)?v1\.[01]\b/i,
  },
  {
    id: "STALE-PRACTICE-EXAM-ACTIVE",
    description: "The official Anthropic practice exam was retired June 30, 2026.",
    pattern: /\bofficial\s+(Anthropic\s+)?practice\s+exam\s+is\s+(still\s+)?available\b/i,
  },
] as const;

/**
 * Thematic phrase fingerprints from the 12 official Anthropic CCAR-F sample questions
 * that MUST NOT be duplicated in Intercept items (public-repo IP hygiene).
 */
export const OFFICIAL_SAMPLE_IP_FINGERPRINTS: readonly {
  readonly sampleId: string;
  readonly description: string;
  readonly pattern: RegExp;
}[] = [
  {
    sampleId: "OFFICIAL-Q1",
    description: "Official Q1 signature phrasing (12% of cases skipping get_customer)",
    pattern: /12%\s+of\s+cases.*get_customer/is,
  },
  {
    sampleId: "OFFICIAL-Q2",
    description: "Official Q2 signature phrasing (order #12345 + minimal Retrieves customer/order)",
    pattern: /order\s+#12345|Retrieves customer information.*Retrieves order details/is,
  },
  {
    sampleId: "OFFICIAL-Q3",
    description: "Official Q3 signature metrics (55% first-contact resolution vs 80% target)",
    pattern: /55%\s+first-contact resolution/i,
  },
  {
    sampleId: "OFFICIAL-Q4",
    description: "Official Q4 team-wide /review command with .claude/config.json distractor",
    pattern: /team-wide\s+\/review\s+command.*\.claude\/config\.json/is,
  },
  {
    sampleId: "OFFICIAL-Q5",
    description:
      "Official Q5 restructuring monolithic application into microservices across dozens of files",
    pattern: /restructuring a monolithic application into microservices/i,
  },
  {
    sampleId: "OFFICIAL-Q6",
    description: "Official Q6 colocated Button.test.tsx next to Button.tsx verbatim example",
    pattern: /Button\.test\.tsx.*Button\.tsx/is,
  },
  {
    sampleId: "OFFICIAL-Q7",
    description: "Official Q7 creative industries visual-arts-only example",
    pattern: /impact of AI on creative industries/i,
  },
  {
    sampleId: "OFFICIAL-Q8",
    description: "Official Q8 web search subagent generic search unavailable verbatim stem",
    pattern: /web search subagent.*times out.*generic\s+"search unavailable"/is,
  },
  {
    sampleId: "OFFICIAL-Q9",
    description: "Official Q9 synthesis 40% latency / 85% simple vs 15% deeper",
    pattern: /85%\s+simple.*15%\s+deeper|adding\s+40%\s+latency/is,
  },
  {
    sampleId: "OFFICIAL-Q10",
    description: "Official Q10 verbatim CLI hang command",
    pattern: /claude\s+"Analyze this pull request for security issues"/i,
  },
  {
    sampleId: "OFFICIAL-Q11",
    description:
      "Official Q11 manager proposes Message Batches API for blocking pre-merge + overnight tech debt",
    pattern: /blocking pre-merge.*overnight technical debt report/is,
  },
  {
    sampleId: "OFFICIAL-Q12",
    description: "Official Q12 14 files across the stock tracking module",
    pattern: /14 files across the stock tracking module/i,
  },
] as const;
