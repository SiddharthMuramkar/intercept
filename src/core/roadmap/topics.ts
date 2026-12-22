export const CCAR_F_BLUEPRINT_VERSION = "1.2" as const;

export const CCAR_F_EXAM_GUIDE_PDF_URL =
  "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf" as const;

export const CCAR_F_EXAM_SPECS = {
  credentialName: "Claude Certified Architect – Foundations",
  examCode: "CCAR-F",
  blueprintVersion: CCAR_F_BLUEPRINT_VERSION,
  itemCount: 60,
  unscoredItemCount: 0,
  timeLimitMinutes: 120,
  passingScaledScore: 720,
  scaleMin: 100,
  scaleMax: 1000,
  sampledExamScenarios: 4,
  totalExamScenarios: 6,
} as const;

export type LessonProgressStatus = "not_started" | "in_progress" | "completed";

export interface RoadmapLessonStub {
  lessonId: string;
  slug: string;
  sortOrder: number;
  taskStatementId: string | null;
  examScenario: string | null;
  title: string;
  widgetEngineId: string;
  isNewInV12?: boolean;
}

export interface RoadmapTopic {
  topicId: string;
  sortOrder: number;
  examDomain: 1 | 2 | 3 | 4 | 5 | null;
  examWeightPct: number | null;
  title: string;
  subtitle: string;
  scopeLabel: string;
  lessonCount: number;
  testItemCount: number;
  lessons: readonly RoadmapLessonStub[];
}

export const CCAR_F_ROADMAP_TOPICS: readonly RoadmapTopic[] = [
  {
    topicId: "topic-1-agentic-architecture",
    sortOrder: 1,
    examDomain: 1,
    examWeightPct: 27,
    title: "Agentic Architecture & Orchestration",
    subtitle:
      "Agent loops, coordinator-subagent delegation, isolated context passing, deterministic hooks, and session management.",
    scopeLabel: "Exam Domain 1 · Task Statements 1.1–1.7",
    lessonCount: 7,
    testItemCount: 28,
    lessons: [
      {
        lessonId: "lesson-1-1",
        slug: "agentic-loops",
        sortOrder: 1,
        taskStatementId: "1.1",
        examScenario: null,
        title: "Design and implement agentic loops for autonomous task execution",
        widgetEngineId: "agent-loop-stepper",
      },
      {
        lessonId: "lesson-1-2",
        slug: "coordinator-subagent-patterns",
        sortOrder: 2,
        taskStatementId: "1.2",
        examScenario: null,
        title: "Orchestrate multi-agent systems with coordinator-subagent patterns",
        widgetEngineId: "orchestration-graph-lab",
      },
      {
        lessonId: "lesson-1-3",
        slug: "subagent-invocation-and-context",
        sortOrder: 3,
        taskStatementId: "1.3",
        examScenario: null,
        title: "Configure subagent invocation, context passing, and spawning",
        widgetEngineId: "orchestration-graph-lab",
      },
      {
        lessonId: "lesson-1-4",
        slug: "multi-step-enforcement-and-handoffs",
        sortOrder: 4,
        taskStatementId: "1.4",
        examScenario: null,
        title: "Implement multi-step workflows with enforcement and handoff patterns",
        widgetEngineId: "hook-lifecycle-sandbox",
      },
      {
        lessonId: "lesson-1-5",
        slug: "agent-sdk-hooks",
        sortOrder: 5,
        taskStatementId: "1.5",
        examScenario: null,
        title: "Apply Agent SDK hooks for tool call interception and data normalization",
        widgetEngineId: "hook-lifecycle-sandbox",
      },
      {
        lessonId: "lesson-1-6",
        slug: "task-decomposition-strategies",
        sortOrder: 6,
        taskStatementId: "1.6",
        examScenario: null,
        title: "Design task decomposition strategies for complex workflows",
        widgetEngineId: "orchestration-graph-lab",
      },
      {
        lessonId: "lesson-1-7",
        slug: "session-state-resumption-forking",
        sortOrder: 7,
        taskStatementId: "1.7",
        examScenario: null,
        title: "Manage session state, resumption, and forking",
        widgetEngineId: "orchestration-graph-lab",
      },
    ],
  },
  {
    topicId: "topic-2-tool-design-mcp",
    sortOrder: 2,
    examDomain: 2,
    examWeightPct: 18,
    title: "Tool Design & MCP Integration",
    subtitle:
      "Clear tool descriptions, structured MCP error contracts, least-privilege tool distribution, server scoping, and built-in tools.",
    scopeLabel: "Exam Domain 2 · Task Statements 2.1–2.5",
    lessonCount: 5,
    testItemCount: 20,
    lessons: [
      {
        lessonId: "lesson-2-1",
        slug: "effective-tool-interfaces",
        sortOrder: 1,
        taskStatementId: "2.1",
        examScenario: null,
        title: "Design effective tool interfaces with clear descriptions and boundaries",
        widgetEngineId: "tool-schema-workbench",
      },
      {
        lessonId: "lesson-2-2",
        slug: "structured-mcp-errors",
        sortOrder: 2,
        taskStatementId: "2.2",
        examScenario: null,
        title: "Implement structured error responses for MCP tools",
        widgetEngineId: "mcp-protocol-inspector",
      },
      {
        lessonId: "lesson-2-3",
        slug: "tool-distribution-and-tool-choice",
        sortOrder: 3,
        taskStatementId: "2.3",
        examScenario: null,
        title: "Distribute tools appropriately across agents and configure tool choice",
        widgetEngineId: "tool-schema-workbench",
      },
      {
        lessonId: "lesson-2-4",
        slug: "mcp-server-integration",
        sortOrder: 4,
        taskStatementId: "2.4",
        examScenario: null,
        title: "Integrate MCP servers into Claude Code and agent workflows",
        widgetEngineId: "mcp-protocol-inspector",
      },
      {
        lessonId: "lesson-2-5",
        slug: "built-in-tools-application",
        sortOrder: 5,
        taskStatementId: "2.5",
        examScenario: null,
        title: "Select and apply built-in tools (Read, Write, Edit, Bash, Grep, Glob) effectively",
        widgetEngineId: "tool-schema-workbench",
      },
    ],
  },
  {
    topicId: "topic-3-claude-code-workflows",
    sortOrder: 3,
    examDomain: 3,
    examWeightPct: 20,
    title: "Claude Code Configuration & Workflows",
    subtitle:
      "CLAUDE.md hierarchy, permissions & hooks enforcement (v1.2), skills, path-scoped rules, plan mode, and headless CI/CD pipelines.",
    scopeLabel: "Exam Domain 3 · Task Statements 3.1–3.6",
    lessonCount: 6,
    testItemCount: 24,
    lessons: [
      {
        lessonId: "lesson-3-1",
        slug: "claude-md-hierarchy-and-enforcement",
        sortOrder: 1,
        taskStatementId: "3.1",
        examScenario: null,
        title: "Configure CLAUDE.md hierarchy, settings permissions, and hooks",
        widgetEngineId: "claude-config-cascade",
        isNewInV12: true,
      },
      {
        lessonId: "lesson-3-2",
        slug: "custom-commands-and-skills",
        sortOrder: 2,
        taskStatementId: "3.2",
        examScenario: null,
        title: "Create and configure custom slash commands and skills",
        widgetEngineId: "claude-config-cascade",
      },
      {
        lessonId: "lesson-3-3",
        slug: "path-specific-rules",
        sortOrder: 3,
        taskStatementId: "3.3",
        examScenario: null,
        title: "Apply path-specific rules for conditional convention loading",
        widgetEngineId: "claude-config-cascade",
      },
      {
        lessonId: "lesson-3-4",
        slug: "plan-mode-vs-direct-execution",
        sortOrder: 4,
        taskStatementId: "3.4",
        examScenario: null,
        title: "Determine when to use plan mode vs direct execution",
        widgetEngineId: "claude-config-cascade",
      },
      {
        lessonId: "lesson-3-5",
        slug: "iterative-refinement-techniques",
        sortOrder: 5,
        taskStatementId: "3.5",
        examScenario: null,
        title: "Apply iterative refinement techniques for progressive improvement",
        widgetEngineId: "hook-lifecycle-sandbox",
      },
      {
        lessonId: "lesson-3-6",
        slug: "claude-code-ci-cd-pipelines",
        sortOrder: 6,
        taskStatementId: "3.6",
        examScenario: null,
        title:
          "Integrate Claude Code into CI/CD pipelines (--max-turns, --max-budget-usd, REVIEW.md)",
        widgetEngineId: "ci-pipeline-simulator",
        isNewInV12: true,
      },
    ],
  },
  {
    topicId: "topic-4-prompt-structured-output",
    sortOrder: 4,
    examDomain: 4,
    examWeightPct: 20,
    title: "Prompt Engineering & Structured Output",
    subtitle:
      "Explicit precision criteria, targeted few-shot examples, tool-use JSON schemas, validation retry loops, Message Batches, and multi-pass review.",
    scopeLabel: "Exam Domain 4 · Task Statements 4.1–4.6",
    lessonCount: 6,
    testItemCount: 24,
    lessons: [
      {
        lessonId: "lesson-4-1",
        slug: "explicit-criteria-precision",
        sortOrder: 1,
        taskStatementId: "4.1",
        examScenario: null,
        title:
          "Design prompts with explicit criteria to improve precision and reduce false positives",
        widgetEngineId: "prompt-output-comparator",
      },
      {
        lessonId: "lesson-4-2",
        slug: "few-shot-prompting",
        sortOrder: 2,
        taskStatementId: "4.2",
        examScenario: null,
        title: "Apply few-shot prompting to improve output consistency and quality",
        widgetEngineId: "prompt-output-comparator",
      },
      {
        lessonId: "lesson-4-3",
        slug: "structured-output-json-schemas",
        sortOrder: 3,
        taskStatementId: "4.3",
        examScenario: null,
        title: "Enforce structured output using tool use and JSON schemas",
        widgetEngineId: "schema-retry-pipeline",
      },
      {
        lessonId: "lesson-4-4",
        slug: "validation-retry-feedback-loops",
        sortOrder: 4,
        taskStatementId: "4.4",
        examScenario: null,
        title: "Implement validation, retry, and feedback loops for extraction quality",
        widgetEngineId: "schema-retry-pipeline",
      },
      {
        lessonId: "lesson-4-5",
        slug: "batch-processing-strategies",
        sortOrder: 5,
        taskStatementId: "4.5",
        examScenario: null,
        title: "Design efficient batch processing strategies",
        widgetEngineId: "batch-vs-realtime-calculator",
      },
      {
        lessonId: "lesson-4-6",
        slug: "multi-instance-multi-pass-review",
        sortOrder: 6,
        taskStatementId: "4.6",
        examScenario: null,
        title: "Design multi-instance and multi-pass review architectures",
        widgetEngineId: "prompt-output-comparator",
      },
    ],
  },
  {
    topicId: "topic-5-context-reliability",
    sortOrder: 5,
    examDomain: 5,
    examWeightPct: 15,
    title: "Context Management & Reliability",
    subtitle:
      "Sliding windows & tool-definition overhead (v1.2), explicit escalation triggers, multi-agent error propagation, codebase memory, and provenance.",
    scopeLabel: "Exam Domain 5 · Task Statements 5.1–5.6",
    lessonCount: 6,
    testItemCount: 24,
    lessons: [
      {
        lessonId: "lesson-5-1",
        slug: "conversation-context-preservation",
        sortOrder: 1,
        taskStatementId: "5.1",
        examScenario: null,
        title: "Manage conversation context, sliding windows, and tool-definition overhead",
        widgetEngineId: "context-window-budgeter",
        isNewInV12: true,
      },
      {
        lessonId: "lesson-5-2",
        slug: "escalation-and-ambiguity-resolution",
        sortOrder: 2,
        taskStatementId: "5.2",
        examScenario: null,
        title: "Design effective escalation and ambiguity resolution patterns",
        widgetEngineId: "reliability-escalation-router",
      },
      {
        lessonId: "lesson-5-3",
        slug: "multi-agent-error-propagation",
        sortOrder: 3,
        taskStatementId: "5.3",
        examScenario: null,
        title: "Implement error propagation strategies across multi-agent systems",
        widgetEngineId: "reliability-escalation-router",
      },
      {
        lessonId: "lesson-5-4",
        slug: "large-codebase-context-management",
        sortOrder: 4,
        taskStatementId: "5.4",
        examScenario: null,
        title: "Manage context effectively in large codebase exploration",
        widgetEngineId: "context-window-budgeter",
      },
      {
        lessonId: "lesson-5-5",
        slug: "human-review-confidence-calibration",
        sortOrder: 5,
        taskStatementId: "5.5",
        examScenario: null,
        title: "Design human review workflows and confidence calibration",
        widgetEngineId: "reliability-escalation-router",
      },
      {
        lessonId: "lesson-5-6",
        slug: "provenance-and-uncertainty-synthesis",
        sortOrder: 6,
        taskStatementId: "5.6",
        examScenario: null,
        title: "Preserve information provenance and handle uncertainty in multi-source synthesis",
        widgetEngineId: "reliability-escalation-router",
      },
    ],
  },
  {
    topicId: "topic-6-exam-scenarios",
    sortOrder: 6,
    examDomain: null,
    examWeightPct: null,
    title: "The 6 Production Exam Scenarios",
    subtitle:
      "Cross-domain architectural synthesis across all 6 official CCAR-F Exam Scenarios—explicitly closing the zero-sample gap on Scenarios 4 and 6.",
    scopeLabel: "Cross-Domain Synthesis · Exam Scenarios 1–6",
    lessonCount: 6,
    testItemCount: 24,
    lessons: [
      {
        lessonId: "lesson-6-1",
        slug: "scenario-1-customer-support-agent",
        sortOrder: 1,
        taskStatementId: null,
        examScenario: "customer-support-resolution-agent",
        title: "Exam Scenario 1: Customer Support Resolution Agent",
        widgetEngineId: "hook-lifecycle-sandbox",
      },
      {
        lessonId: "lesson-6-2",
        slug: "scenario-2-code-generation-claude-code",
        sortOrder: 2,
        taskStatementId: null,
        examScenario: "code-generation-with-claude-code",
        title: "Exam Scenario 2: Code Generation with Claude Code",
        widgetEngineId: "claude-config-cascade",
      },
      {
        lessonId: "lesson-6-3",
        slug: "scenario-3-multi-agent-research",
        sortOrder: 3,
        taskStatementId: null,
        examScenario: "multi-agent-research-system",
        title: "Exam Scenario 3: Multi-Agent Research System",
        widgetEngineId: "orchestration-graph-lab",
      },
      {
        lessonId: "lesson-6-4",
        slug: "scenario-4-developer-productivity",
        sortOrder: 4,
        taskStatementId: null,
        examScenario: "developer-productivity-with-claude",
        title: "Exam Scenario 4: Developer Productivity with Claude",
        widgetEngineId: "mcp-protocol-inspector",
      },
      {
        lessonId: "lesson-6-5",
        slug: "scenario-5-claude-code-ci",
        sortOrder: 5,
        taskStatementId: null,
        examScenario: "claude-code-for-continuous-integration",
        title: "Exam Scenario 5: Claude Code for Continuous Integration",
        widgetEngineId: "ci-pipeline-simulator",
      },
      {
        lessonId: "lesson-6-6",
        slug: "scenario-6-structured-data-extraction",
        sortOrder: 6,
        taskStatementId: null,
        examScenario: "structured-data-extraction",
        title: "Exam Scenario 6: Structured Data Extraction",
        widgetEngineId: "schema-retry-pipeline",
      },
    ],
  },
] as const;

export interface LessonProgressRecord {
  topicId: string;
  lessonId: string;
  status: LessonProgressStatus;
}

export interface TopicProgressSummary {
  topic: RoadmapTopic;
  totalLessons: number;
  completedLessons: number;
  inProgressLessons: number;
  completionPct: number;
  lessonStatuses: Record<string, LessonProgressStatus>;
}

export interface RoadmapOverview {
  blueprintVersion: typeof CCAR_F_BLUEPRINT_VERSION;
  totalLessons: number;
  completedLessons: number;
  inProgressLessons: number;
  completionPct: number;
  topics: TopicProgressSummary[];
}

export function getRoadmapTopicById(topicId: string): RoadmapTopic | undefined {
  return CCAR_F_ROADMAP_TOPICS.find((topic) => topic.topicId === topicId);
}

export function computeRoadmapOverview(
  progressRecords: readonly LessonProgressRecord[],
): RoadmapOverview {
  const statusByLesson = new Map<string, LessonProgressStatus>();
  for (const record of progressRecords) {
    statusByLesson.set(record.lessonId, record.status);
  }

  let totalLessons = 0;
  let completedLessons = 0;
  let inProgressLessons = 0;

  const topics: TopicProgressSummary[] = CCAR_F_ROADMAP_TOPICS.map((topic) => {
    let topicCompleted = 0;
    let topicInProgress = 0;
    const lessonStatuses: Record<string, LessonProgressStatus> = {};

    for (const lesson of topic.lessons) {
      const status = statusByLesson.get(lesson.lessonId) ?? "not_started";
      lessonStatuses[lesson.lessonId] = status;
      if (status === "completed") {
        topicCompleted += 1;
      } else if (status === "in_progress") {
        topicInProgress += 1;
      }
    }

    totalLessons += topic.lessons.length;
    completedLessons += topicCompleted;
    inProgressLessons += topicInProgress;

    const completionPct =
      topic.lessons.length > 0 ? Math.round((topicCompleted / topic.lessons.length) * 100) : 0;

    return {
      topic,
      totalLessons: topic.lessons.length,
      completedLessons: topicCompleted,
      inProgressLessons: topicInProgress,
      completionPct,
      lessonStatuses,
    };
  });

  return {
    blueprintVersion: CCAR_F_BLUEPRINT_VERSION,
    totalLessons,
    completedLessons,
    inProgressLessons,
    completionPct: totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0,
    topics,
  };
}
