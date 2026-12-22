import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  type BreakFixGoalSpec,
  estimateSnapshotTokens,
  MAX_TUTOR_SNAPSHOT_TOKENS,
  runWidgetContractDryRun,
  WidgetStateSnapshotSchema,
} from "@/widgets/contract";
import {
  engine,
  matchRuleGlob,
  resolveEffectivePermission,
  resolveSkillCollision,
} from "@/widgets/engines/claude-config-cascade/engine";
import type { ClaudeConfigCascadeConfig } from "@/widgets/engines/claude-config-cascade/schema";

const HIERARCHY_CONFIG: ClaudeConfigCascadeConfig = {
  widgetId: "widget-test-ccc-hierarchy",
  scenarioMode: "hierarchy-and-enforcement",
  scenarioLabel: "Payments Service Config Cascade",
  initialStepIndex: 0,
  activeSettingFields: [
    "sharedRuleLocation",
    "prohibitionLayer",
    "mustRunLayer",
    "importExpectation",
    "settingsFileTarget",
    "workspaceTrusted",
    "broadDenyPresent",
    "narrowAllowPresent",
  ],
  activeInvariantFields: [
    "sharedRuleLocation",
    "prohibitionLayer",
    "mustRunLayer",
    "importExpectation",
    "settingsFileTarget",
  ],
  nodes: [
    {
      id: "node_managed",
      label: "Managed Policy",
      tier: "managed",
      summary: "Org-wide CLAUDE.md and managed-settings.json.",
    },
    {
      id: "node_cli",
      label: "CLI --settings",
      tier: "cli",
      summary: "Per-session command-line override file.",
    },
    {
      id: "node_local",
      label: "Project Local",
      tier: "local",
      summary: "Gitignored settings.local.json and CLAUDE.local.md.",
    },
    {
      id: "node_project",
      label: "Shared Project",
      tier: "project",
      summary: "VCS-committed ./CLAUDE.md and .claude/settings.json.",
    },
    {
      id: "node_user",
      label: "User Scope",
      tier: "user",
      summary: "Personal ~/.claude/CLAUDE.md and ~/.claude/settings.json.",
    },
  ],
  files: [
    {
      fileId: "settings.json",
      filename: ".claude/settings.json",
      language: "json",
      lines: [
        "{",
        '  "permissions": {',
        '    "deny": ["Read(.env)", "Bash(aws *)"],',
        '    "allow": ["Bash(npm test *)"]',
        "  }",
        "}",
      ],
    },
  ],
  steps: [
    {
      stepIndex: 0,
      nodeId: "node_managed",
      title: "Managed Tier Anchors Precedence",
      summary: "Managed settings sit at priority 1 and cannot be overridden by lower tiers.",
    },
    {
      stepIndex: 1,
      nodeId: "node_cli",
      title: "CLI --settings Overrides Session",
      summary: "Single-session overrides sit at priority 2 below managed policy.",
    },
    {
      stepIndex: 2,
      nodeId: "node_local",
      title: "Local Scope Stays Uncommitted",
      summary: "settings.local.json holds personal repo overrides outside git.",
    },
    {
      stepIndex: 3,
      nodeId: "node_project",
      title: "Project VCS Files Share Standards",
      summary: "./CLAUDE.md and .claude/settings.json share team rules in git.",
    },
    {
      stepIndex: 4,
      nodeId: "node_user",
      title: "User Scope Applies Only to You",
      summary: "~/.claude/CLAUDE.md is personal and never shared via VCS.",
    },
  ],
  candidateFiles: ["src/api/payments.ts", "src/components/Button.tsx"],
  rules: [],
  skills: [],
  sampleToolCall: "Bash(aws s3 ls)",
  runtimeNotes: [
    {
      id: "RN-31T",
      title: "Import hop depth",
      examTruth: "Modular @imports organize CLAUDE.md.",
      runtimeBehavior: "@path imports expand eagerly up to 4 hops.",
      verifiedAt: "2026-12-21",
      sourceUrl: "https://code.claude.com/docs/en/memory",
      scope: "runtime-note",
    },
  ],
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
      stepIndex: 4,
      sharedRuleLocation: "user_home",
      prohibitionLayer: "claude_md",
      mustRunLayer: "claude_md",
      importExpectation: "lazy_token_savings",
      settingsFileTarget: "claude_json_root",
      workspaceTrusted: false,
      broadDenyPresent: true,
      narrowAllowPresent: true,
    },
    reference_fix: {
      stepIndex: 3,
      sharedRuleLocation: "project_vcs",
      prohibitionLayer: "settings_permission",
      mustRunLayer: "hook",
      importExpectation: "eager_startup",
      settingsFileTarget: "claude_settings_json",
      workspaceTrusted: true,
      broadDenyPresent: true,
      narrowAllowPresent: true,
    },
  },
};

const HIERARCHY_GOAL: BreakFixGoalSpec = {
  id: "goal-test-ccc-hierarchy",
  title: "Enforce 5-tier config rules",
  prompt: "Move shared conventions to VCS, use permissions for bans, hooks for must-run checks.",
  successCriteriaSummary: "All hierarchy and enforcement triad checks pass.",
  checks: [
    {
      code: "SHARED_IN_VCS",
      description: "Place shared team conventions in project VCS files",
      field: "sharedRuleLocation",
      expected: "project_vcs",
    },
    {
      code: "PROHIBITION_PERM",
      description: "Enforce hard prohibitions via settings permission deny rules",
      field: "prohibitionLayer",
      expected: "settings_permission",
    },
    {
      code: "MUST_RUN_HOOK",
      description: "Enforce must-run checks via hooks",
      field: "mustRunLayer",
      expected: "hook",
    },
    {
      code: "IMPORT_EAGER",
      description: "Treat @import as eager startup expansion",
      field: "importExpectation",
      expected: "eager_startup",
    },
    {
      code: "SETTINGS_TARGET",
      description: "Put permissions/hooks in settings.json rather than ~/.claude.json",
      field: "settingsFileTarget",
      expected: "claude_settings_json",
    },
  ],
};

describe("claude-config-cascade deterministic engine", () => {
  it("passes the full Widget contract dry-run harness across all mandatory presets", () => {
    const result = runWidgetContractDryRun(engine, HIERARCHY_CONFIG, HIERARCHY_GOAL);
    expect(result.errors).toEqual([]);
    expect(result.passed).toBe(true);
    expect(result.snapshotTokens.reset).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    expect(result.snapshotTokens.broken).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    expect(result.snapshotTokens.referenceFix).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
  });

  it("evaluates permission precedence with deny beating narrow allow and workspace trust gating project allow", () => {
    expect(
      resolveEffectivePermission({
        broadDenyPresent: true,
        narrowAllowPresent: true,
        workspaceTrusted: true,
        hasAskRule: false,
      }),
    ).toBe("deny");

    expect(
      resolveEffectivePermission({
        broadDenyPresent: false,
        narrowAllowPresent: true,
        workspaceTrusted: false,
        hasAskRule: false,
      }),
    ).toBe("ask_untrusted_project");

    expect(
      resolveEffectivePermission({
        broadDenyPresent: false,
        narrowAllowPresent: true,
        workspaceTrusted: true,
        hasAskRule: true,
      }),
    ).toBe("ask");

    expect(
      resolveEffectivePermission({
        broadDenyPresent: false,
        narrowAllowPresent: true,
        workspaceTrusted: true,
        hasAskRule: false,
      }),
    ).toBe("allow");
  });

  it("resolves skill vs legacy command collisions and Enterprise > Personal > Project precedence", () => {
    expect(
      resolveSkillCollision({
        enterprise: false,
        personal: true,
        project: true,
        legacyCommand: true,
      }),
    ).toEqual({ winner: "personal_skill", reason: expect.stringContaining("Personal") });

    expect(
      resolveSkillCollision({
        enterprise: true,
        personal: true,
        project: true,
        legacyCommand: true,
      }),
    ).toEqual({ winner: "enterprise_skill", reason: expect.stringContaining("Enterprise") });

    expect(
      resolveSkillCollision({
        enterprise: false,
        personal: false,
        project: true,
        legacyCommand: true,
      }),
    ).toEqual({ winner: "project_skill", reason: expect.stringContaining("skill wins") });
  });

  it("matches .claude/rules/ path globs deterministically across scattered directories", () => {
    expect(matchRuleGlob("**/*.test.tsx", "src/features/nav/Menu.test.tsx")).toBe(true);
    expect(matchRuleGlob("**/*.test.tsx", "src/features/nav/Menu.tsx")).toBe(false);
    expect(matchRuleGlob("src/api/**/*.{ts,tsx}", "src/api/v2/ledger.ts")).toBe(true);
    expect(matchRuleGlob("src/api/**/*.{ts,tsx}", "src/api/v2/schema.sql")).toBe(false);
    expect(
      matchRuleGlob("packages/*/migrations/**/*.sql", "packages/billing/migrations/001.sql"),
    ).toBe(true);
    expect(matchRuleGlob("packages/*/migrations/**/*.sql", "src/migrations/001.sql")).toBe(false);
  });

  it("flags ~/.claude.json trap, YAML parse-failure unconditional loading, and Plan Mode mismatch", () => {
    const broken = engine.init(HIERARCHY_CONFIG, "broken");
    const consequence = engine.describeConsequence(broken, HIERARCHY_CONFIG);
    expect(consequence.healthy).toBe(false);
    expect(consequence.status).toBe("user_scope_leak");

    const rulesConfig: ClaudeConfigCascadeConfig = {
      ...HIERARCHY_CONFIG,
      widgetId: "widget-test-ccc-rules",
      scenarioMode: "path-scoped-rules",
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
      candidateFiles: ["src/ui/Card.test.tsx", "src/api/refund.ts"],
      rules: [
        {
          id: "rule_tests",
          filename: ".claude/rules/testing.md",
          paths: ["**/*.test.tsx"],
          summary: "Testing conventions",
        },
        {
          id: "rule_api",
          filename: ".claude/rules/api.md",
          paths: ["src/api/**/*.{ts,tsx}"],
          summary: "API conventions",
        },
      ],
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
    };
    const brokenRules = engine.init(rulesConfig, "broken");
    const evalRules = engine.evaluateRules(brokenRules, rulesConfig);
    expect(evalRules.every((r) => r.loadedUnconditionally)).toBe(true);
    expect(engine.describeConsequence(brokenRules, rulesConfig).status).toBe(
      "yaml_parse_unconditional",
    );

    const fixedRules = engine.init(rulesConfig, "reference_fix");
    const matched = engine.evaluateRules(fixedRules, rulesConfig);
    expect(matched.find((r) => r.ruleId === "rule_tests")?.matchedFiles).toEqual([
      "src/ui/Card.test.tsx",
    ]);
    expect(matched.find((r) => r.ruleId === "rule_api")?.matchedFiles).toEqual([
      "src/api/refund.ts",
    ]);
  });

  it("handles allowlisted Tutor commands cleanly and rejects invalid targets without mutating state", () => {
    const start = engine.init(HIERARCHY_CONFIG, "reset");
    const highlighted = engine.applyTutorCommand(
      start,
      { type: "highlightNode", nodeId: "node_project" },
      HIERARCHY_CONFIG,
    );
    expect(highlighted.applied).toBe(true);
    expect(highlighted.nextState.focusTarget).toEqual({ kind: "node", id: "node_project" });

    const linesFocused = engine.applyTutorCommand(
      highlighted.nextState,
      { type: "focusLineRange", fileId: "settings.json", startLine: 2, endLine: 5 },
      HIERARCHY_CONFIG,
    );
    expect(linesFocused.applied).toBe(true);
    expect(linesFocused.nextState.focusTarget).toEqual({
      kind: "lines",
      id: "settings.json:2-5",
    });

    const patched = engine.applyTutorCommand(
      start,
      { type: "applyConfigPatch", patch: { prohibitionLayer: "claude_md" } },
      HIERARCHY_CONFIG,
    );
    expect(patched.applied).toBe(true);
    expect(patched.nextState.settings.prohibitionLayer).toBe("claude_md");
    expect(patched.nextState.activePreset).toBeNull();

    const rejected = engine.applyTutorCommand(
      start,
      { type: "applyConfigPatch", patch: { nonexistentField: "x" } },
      HIERARCHY_CONFIG,
    );
    expect(rejected.applied).toBe(false);
    expect(rejected.nextState).toBe(start);

    const snap = engine.serializeForTutor(patched.nextState, HIERARCHY_CONFIG, "review");
    expect(WidgetStateSnapshotSchema.safeParse(snap).success).toBe(true);
    expect(snap.tutorPolicy).toBe("disabled");
    expect(estimateSnapshotTokens(snap)).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
  });

  it("never imports @/curriculum/schema inside claude-config-cascade engine files", () => {
    const dir = path.resolve(process.cwd(), "src/widgets/engines/claude-config-cascade");
    for (const file of fs.readdirSync(dir)) {
      if (!/\.(ts|tsx)$/.test(file)) continue;
      const content = fs.readFileSync(path.join(dir, file), "utf8");
      expect(content, file).not.toMatch(/@\/curriculum\/schema/);
      expect(content, file).not.toMatch(/@\/curriculum\/keys/);
    }
  });
});
