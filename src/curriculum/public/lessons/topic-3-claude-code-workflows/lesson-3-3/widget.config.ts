import type { WidgetConfig } from "@/curriculum/schema";
import { runtimeNotes } from "./runtime-notes";

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-3-3-path-rules",
  engineId: "claude-config-cascade",
  title: "Claude Config Cascade — .claude/rules/ Glob Scoping",
  simplerViewSummary:
    "Match YAML paths: glob arrays across scattered directories, watch invalid YAML silently load rules unconditionally, test why sed -i skips lazy loading, and account for /compact behavior.",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description: "Valid path-scoped rules firing only when matching files are accessed.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description:
        "Broken YAML frontmatter, rules dumped in root CLAUDE.md, bulk sed -i edits, and no awareness of post-/compact drops.",
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description:
        "Valid YAML paths: globs in .claude/rules/, Read/Edit tool trigger, and compaction reload handled.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-3-3-path-rules",
    title: "Restore Conditional Path-Scoped Rules",
    prompt:
      "Colocated spec files and SQL migrations span dozens of folders, yet every rule is firing at startup because of invalid YAML and root CLAUDE.md placement, and bulk sed -i skipped rules completely. Repair every check.",
    successCriteriaSummary:
      "Valid YAML paths: frontmatter inside .claude/rules/, Read/Edit trigger tool, and compaction awareness enabled.",
    checks: [
      {
        code: "RULE_YAML_VALID",
        description: "Fix malformed YAML paths: frontmatter so conditional loading applies",
        field: "ruleFrontmatterValid",
        expected: true,
      },
      {
        code: "RULE_PLACEMENT",
        description: "Place scattered conventions in .claude/rules/ with paths: globs",
        field: "rulePlacement",
        expected: "path_scoped_rules",
      },
      {
        code: "RULE_TRIGGER_TOOL",
        description: "Access matching files with Read or Edit instead of bulk sed -i",
        field: "ruleTriggerTool",
        expected: "Read",
      },
      {
        code: "COMPACT_AWARENESS",
        description: "Plan for path-scoped rules dropping after /compact until re-triggered",
        field: "afterCompactAwareness",
        expected: true,
      },
    ],
  },
  crossLinkTargets: {
    nodeIds: ["node_project", "node_local", "node_user"],
    fileIds: ["testing-rule.md"],
    stepCount: 4,
  },
  engineConfig: {
    widgetId: "widget-lesson-3-3-path-rules",
    scenarioMode: "path-scoped-rules",
    scenarioLabel: "Monorepo Path-Scoped Rules (.claude/rules/)",
    initialStepIndex: 0,
    activeSettingFields: [
      "ruleFrontmatterValid",
      "rulePlacement",
      "ruleTriggerTool",
      "afterCompactAwareness",
    ],
    activeInvariantFields: [
      "ruleFrontmatterValid",
      "rulePlacement",
      "ruleTriggerTool",
      "afterCompactAwareness",
    ],
    nodes: [
      {
        id: "node_project",
        label: ".claude/rules/ (paths:)",
        tier: "project",
        summary: "Recursive *.md discovery with conditional glob activation.",
      },
      {
        id: "node_local",
        label: "Subdirectory CLAUDE.md",
        tier: "local",
        summary: "Best for cohesive folders—not files scattered across many dirs.",
      },
      {
        id: "node_user",
        label: "~/.claude/rules/",
        tier: "user",
        summary: "Personal rules anchored to primary working directory.",
      },
    ],
    files: [
      {
        fileId: "testing-rule.md",
        filename: ".claude/rules/testing.md",
        language: "markdown",
        lines: [
          "---",
          "paths:",
          '  - "**/*.spec.tsx"',
          '  - "packages/*/migrations/**/*.sql"',
          "---",
          "# Targeted Conventions",
          "- Assert accessible role labels in component specs.",
          "- Wrap destructive SQL migrations in explicit transactions.",
        ],
      },
    ],
    steps: [
      {
        stepIndex: 0,
        nodeId: "node_project",
        title: "Validate YAML paths: Frontmatter",
        summary: "Malformed YAML silently disables filtering and loads the rule at launch.",
      },
      {
        stepIndex: 1,
        nodeId: "node_project",
        title: "Match Scattered Files Without Root Bloat",
        summary: "Globs load testing and SQL rules only when matching paths are touched.",
      },
      {
        stepIndex: 2,
        nodeId: "node_local",
        title: "Avoid Bulk sed -i Lazy-Load Bypass",
        summary: "Built-in Read, Write, and Edit trigger path rules; sed -i does not.",
      },
      {
        stepIndex: 3,
        nodeId: "node_user",
        title: "Verify Post-/compact Behavior",
        summary: "Unscoped rules reload after /compact; path-scoped rules wait for file access.",
      },
    ],
    candidateFiles: [
      "src/orders/LedgerTable.spec.tsx",
      "src/orders/LedgerTable.tsx",
      "packages/billing/migrations/0012_invoices.sql",
      "src/api/webhooks.ts",
    ],
    rules: [
      {
        id: "rule_specs",
        filename: ".claude/rules/component-specs.md",
        paths: ["**/*.spec.tsx"],
        summary: "UI accessibility and assertion rules for colocated specs.",
      },
      {
        id: "rule_migrations",
        filename: ".claude/rules/sql-migrations.md",
        paths: ["packages/*/migrations/**/*.sql"],
        summary: "Transactional safety rules for scattered SQL migrations.",
      },
      {
        id: "rule_api",
        filename: ".claude/rules/api-routes.md",
        paths: ["src/api/**/*.{ts,tsx}"],
        summary: "Validation rules loaded only on API route edits.",
      },
    ],
    skills: [],
    sampleToolCall: "Read(src/orders/LedgerTable.spec.tsx)",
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
        stepIndex: 0,
        ruleFrontmatterValid: false,
        rulePlacement: "root_claude_md",
        ruleTriggerTool: "sed_i",
        afterCompactAwareness: false,
      },
      reference_fix: {
        stepIndex: 3,
        ruleFrontmatterValid: true,
        rulePlacement: "path_scoped_rules",
        ruleTriggerTool: "Read",
        afterCompactAwareness: true,
      },
    },
  },
};
