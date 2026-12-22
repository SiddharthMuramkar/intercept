import type { WidgetConfig } from "@/curriculum/schema";
import { runtimeNotes } from "./runtime-notes";

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-3-4-plan-mode",
  engineId: "claude-config-cascade",
  title: "Claude Config Cascade — Plan Mode vs Direct Execution Triage",
  simplerViewSummary:
    "Compare Plan Mode vs Direct Execution across all 6 permission modes, attach the read-only Explore subagent for verbose multi-file discovery, and avoid bypassPermissions outside isolated sandboxes.",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description: "Multi-file ambiguous refactor routed to Plan Mode with Explore subagent.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description:
        "Runs a high-blast-radius multi-file change straight in bypassPermissions with no Explore isolation.",
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description:
        "Uses Plan Mode for multi-file ambiguity and attaches the read-only Explore subagent.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-3-4-plan-mode",
    title: "Choose the Safe Workflow Mode for a Multi-File Migration",
    prompt:
      "An engineer is refactoring billing reconciliation across 18 modules with two competing design approaches and launched directly in bypassPermissions without isolating discovery. Switch to the right workflow mode and subagent.",
    successCriteriaSummary:
      "Multi-file ambiguous work uses Plan Mode (not bypassPermissions) with the Explore subagent attached.",
    checks: [
      {
        code: "PLAN_MODE_COMPLEX",
        description: "Select plan mode for multi-file ambiguous architectural changes",
        field: "executionMode",
        expected: "plan",
      },
      {
        code: "EXPLORE_ATTACHED",
        description: "Attach read-only Explore subagent to isolate verbose discovery",
        field: "exploreSubagentAttached",
        expected: true,
      },
    ],
  },
  crossLinkTargets: {
    nodeIds: ["node_cli", "node_project", "node_managed"],
    fileIds: ["plan-workflow.txt"],
    stepCount: 4,
  },
  engineConfig: {
    widgetId: "widget-lesson-3-4-plan-mode",
    scenarioMode: "plan-mode-triage",
    scenarioLabel: "Plan Mode vs Direct Execution & Permission Modes",
    initialStepIndex: 0,
    activeSettingFields: [
      "taskComplexity",
      "executionMode",
      "exploreSubagentAttached",
      "hasClearReproTrace",
      "blastRadius",
    ],
    activeInvariantFields: ["executionMode", "exploreSubagentAttached"],
    nodes: [
      {
        id: "node_cli",
        label: "Permission Mode Gate",
        tier: "cli",
        summary: "Selects plan, default, acceptEdits, auto, dontAsk, or bypassPermissions.",
      },
      {
        id: "node_project",
        label: "Explore Subagent",
        tier: "project",
        summary: "Read-only search worker that skips CLAUDE.md and isolates raw scan output.",
      },
      {
        id: "node_managed",
        label: "Safety Guardrails",
        tier: "managed",
        summary: "Blocks unsafe bypassPermissions under root/sudo or managed policies.",
      },
    ],
    files: [
      {
        fileId: "plan-workflow.txt",
        filename: "plan-triage-checklist.txt",
        language: "text",
        lines: [
          "1. Multi-file / ambiguous design -> --permission-mode plan + Explore subagent",
          "2. Press Ctrl+G to refine the plan before approving edits",
          "3. Single-file bug with clear stack trace -> direct execution (acceptEdits/auto)",
          "4. Never run bypassPermissions outside an isolated container or VM",
        ],
      },
    ],
    steps: [
      {
        stepIndex: 0,
        nodeId: "node_cli",
        title: "Classify Scope & Blast Radius",
        summary: "Multi-file ambiguous tasks justify upfront planning; tiny fixes do not.",
      },
      {
        stepIndex: 1,
        nodeId: "node_project",
        title: "Delegate Discovery to Explore Subagent",
        summary: "Keeps raw grep/file reads out of the coordinator context window.",
      },
      {
        stepIndex: 2,
        nodeId: "node_managed",
        title: "Block Unsafe Permission Escalation",
        summary: "bypassPermissions skips prompts and is refused under root/sudo.",
      },
      {
        stepIndex: 3,
        nodeId: "node_cli",
        title: "Approve Plan Then Execute Directly",
        summary: "Once the approach is locked, switch to direct execution for crisp edits.",
      },
    ],
    candidateFiles: [],
    rules: [],
    skills: [],
    sampleToolCall: "Agent(Explore)",
    runtimeNotes: runtimeNotes.map((note) => ({
      id: note.id,
      title: note.title,
      examTruth: note.examTruth,
      runtimeBehavior: note.runtimeBehavior,
      verifiedAt: note.verifiedAt,
      sourceUrl: note.sourceUrl,
      scope: note.scope,
    })),
    defaultSettings: {
      sharedRuleLocation: "project_vcs",
      prohibitionLayer: "settings_permission",
      mustRunLayer: "hook",
      importExpectation: "eager_startup",
      settingsFileTarget: "claude_settings_json",
      workspaceTrusted: true,
      broadDenyPresent: true,
      narrowAllowPresent: true,
      skillLocation: "project_skill",
      commandCollisionSource: "skill",
      skillContextMode: "fork",
      skillUserInvocable: true,
      skillDisableModelInvocation: true,
      skillUploadStrictSpec: true,
      ruleFrontmatterValid: true,
      rulePlacement: "path_scoped_rules",
      ruleTriggerTool: "Read",
      afterCompactAwareness: true,
      taskComplexity: "multi_file_ambiguous",
      executionMode: "plan",
      exploreSubagentAttached: true,
      hasClearReproTrace: false,
      blastRadius: "high",
    },
    presets: {
      reset: { stepIndex: 0 },
      broken: {
        stepIndex: 2,
        taskComplexity: "multi_file_ambiguous",
        executionMode: "bypassPermissions",
        exploreSubagentAttached: false,
        hasClearReproTrace: false,
        blastRadius: "high",
      },
      reference_fix: {
        stepIndex: 3,
        taskComplexity: "multi_file_ambiguous",
        executionMode: "plan",
        exploreSubagentAttached: true,
        hasClearReproTrace: false,
        blastRadius: "high",
      },
    },
  },
};
