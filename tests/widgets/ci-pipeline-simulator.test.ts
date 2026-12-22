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
  buildCliCommand,
  buildGitHubActionSnippet,
  engine,
} from "@/widgets/engines/ci-pipeline-simulator/engine";
import type { CiPipelineSimulatorConfig } from "@/widgets/engines/ci-pipeline-simulator/schema";

const CI_CONFIG: CiPipelineSimulatorConfig = {
  widgetId: "widget-test-ci-pipeline",
  scenarioLabel: "PR Security & Style Review CI Pipeline",
  initialStepIndex: 0,
  requiresSettingsHooks: true,
  preserveDefaultSystemPrompt: true,
  nodes: [
    {
      id: "node_trigger",
      label: "PR Trigger",
      stage: "trigger",
      summary: "GitHub Actions pull_request trigger starts an unattended runner.",
    },
    {
      id: "node_cli",
      label: "Headless CLI",
      stage: "cli",
      summary: "claude -p runs non-interactively and exits cleanly on completion.",
    },
    {
      id: "node_prompt",
      label: "System Prompt & REVIEW.md",
      stage: "prompt",
      summary: "--append-system-prompt keeps defaults; REVIEW.md scopes PR review rules.",
    },
    {
      id: "node_guardrails",
      label: "Turn, Budget & Permissions",
      stage: "guardrails",
      summary: "dontAsk + --allowedTools + --max-turns + --max-budget-usd bound spend.",
    },
    {
      id: "node_output",
      label: "Structured JSON Output",
      stage: "output",
      summary: "--output-format json + --json-schema + jq is_error guard.",
    },
    {
      id: "node_dedup",
      label: "Independent Review & Dedup",
      stage: "dedup",
      summary: "Separate review session deduplicates against prior PR findings.",
    },
  ],
  files: [
    {
      fileId: "review-workflow.yml",
      filename: ".github/workflows/claude-review.yml",
      language: "yaml",
      lines: [
        "name: Claude PR Review",
        "on: [pull_request]",
        "jobs:",
        "  review:",
        "    runs-on: ubuntu-latest",
        "    steps:",
        "      - uses: anthropics/claude-code-action@v1",
      ],
    },
  ],
  steps: [
    {
      stepIndex: 0,
      nodeId: "node_trigger",
      title: "Pull Request Opens",
      summary: "GitHub Actions invokes Claude with App token (not GITHUB_TOKEN).",
    },
    {
      stepIndex: 1,
      nodeId: "node_cli",
      title: "Start Non-Interactive Session",
      summary: "Pass -p so Claude exits after emitting findings instead of hanging.",
    },
    {
      stepIndex: 2,
      nodeId: "node_prompt",
      title: "Layer REVIEW.md & Append Flag",
      summary: "--append-system-prompt keeps built-in safety defaults and git status.",
    },
    {
      stepIndex: 3,
      nodeId: "node_guardrails",
      title: "Bound Turns, Budget & Tools",
      summary: "Pair dontAsk and narrow --allowedTools with --max-turns and --max-budget-usd.",
    },
    {
      stepIndex: 4,
      nodeId: "node_output",
      title: "Validate Schema & is_error",
      summary: "Read .structured_output only after checking .is_error in jq.",
    },
    {
      stepIndex: 5,
      nodeId: "node_dedup",
      title: "Deduplicate Against Prior Comments",
      summary: "Pass prior findings into an independent review session.",
    },
  ],
  runtimeNotes: [
    {
      id: "RN-36T",
      title: "--bare skips --settings hooks",
      examTruth: "Task 3.6 covers headless CI flags and REVIEW.md.",
      runtimeBehavior: "--bare skips hooks passed via --settings and ignores OAuth login.",
      verifiedAt: "2026-12-21",
      sourceUrl: "https://code.claude.com/docs/en/headless",
      scope: "runtime-note",
    },
  ],
  defaultSettings: {
    printMode: true,
    bareMode: false,
    outputFormat: "json",
    jsonSchemaEnabled: true,
    checksIsError: true,
    permissionMode: "dontAsk",
    allowedToolsConfigured: true,
    maxTurns: 10,
    maxBudgetUsd: 2,
    systemPromptFlag: "append",
    reviewMdEnabled: true,
    independentSession: true,
    dedupPriorFindings: true,
    githubTokenOverride: false,
  },
  presets: {
    reset: { stepIndex: 0 },
    broken: {
      stepIndex: 1,
      printMode: false,
      bareMode: true,
      outputFormat: "text",
      jsonSchemaEnabled: false,
      checksIsError: false,
      permissionMode: "bypassPermissions",
      allowedToolsConfigured: false,
      maxTurns: 0,
      maxBudgetUsd: 0,
      systemPromptFlag: "replace",
      reviewMdEnabled: false,
      independentSession: false,
      dedupPriorFindings: false,
      githubTokenOverride: true,
    },
    reference_fix: {
      stepIndex: 5,
      printMode: true,
      bareMode: false,
      outputFormat: "json",
      jsonSchemaEnabled: true,
      checksIsError: true,
      permissionMode: "dontAsk",
      allowedToolsConfigured: true,
      maxTurns: 10,
      maxBudgetUsd: 2,
      systemPromptFlag: "append",
      reviewMdEnabled: true,
      independentSession: true,
      dedupPriorFindings: true,
      githubTokenOverride: false,
    },
  },
};

const CI_GOAL: BreakFixGoalSpec = {
  id: "goal-test-ci-pipeline",
  title: "Harden headless CI pipeline",
  prompt: "Fix hang risk, caps, --append-system-prompt, REVIEW.md, schema, and dedup.",
  successCriteriaSummary: "All CI safety and structured-output checks pass.",
  checks: [
    {
      code: "PRINT_FLAG",
      description: "Enable -p/--print mode",
      field: "printMode",
      expected: true,
    },
    {
      code: "NO_BARE_HOOKS_CONFLICT",
      description: "Disable --bare when hooks are required",
      field: "bareMode",
      expected: false,
    },
    {
      code: "JSON_SCHEMA",
      description: "Enable --json-schema",
      field: "jsonSchemaEnabled",
      expected: true,
    },
    { code: "TURN_CAP", description: "Set --max-turns", field: "maxTurns", expected: 10 },
    { code: "BUDGET_CAP", description: "Set --max-budget-usd", field: "maxBudgetUsd", expected: 2 },
    {
      code: "APPEND_PROMPT",
      description: "Use --append-system-prompt",
      field: "systemPromptFlag",
      expected: "append",
    },
    {
      code: "REVIEW_MD",
      description: "Enable REVIEW.md",
      field: "reviewMdEnabled",
      expected: true,
    },
    {
      code: "DEDUP",
      description: "Deduplicate prior findings",
      field: "dedupPriorFindings",
      expected: true,
    },
  ],
};

describe("ci-pipeline-simulator deterministic engine", () => {
  it("passes the full Widget contract dry-run harness across all mandatory presets", () => {
    const result = runWidgetContractDryRun(engine, CI_CONFIG, CI_GOAL);
    expect(result.errors).toEqual([]);
    expect(result.passed).toBe(true);
    expect(result.snapshotTokens.reset).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    expect(result.snapshotTokens.broken).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    expect(result.snapshotTokens.referenceFix).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
  });

  it("renders deterministic CLI command strings reflecting all v1.2 CI flags", () => {
    const fixed = engine.init(CI_CONFIG, "reference_fix");
    const cmd = buildCliCommand(fixed.settings);
    expect(cmd).toContain("-p");
    expect(cmd).toContain("--output-format json");
    expect(cmd).toContain("--json-schema");
    expect(cmd).toContain("--max-turns 10");
    expect(cmd).toContain("--max-budget-usd 2.00");
    expect(cmd).toContain("--append-system-prompt");
    expect(cmd).toContain("REVIEW.md");
    expect(cmd).toContain("--permission-mode dontAsk");
    expect(cmd).toContain("jq -e");
    expect(cmd).toContain(".is_error");

    const gha = buildGitHubActionSnippet(fixed.settings);
    expect(gha).toContain("anthropics/claude-code-action@v1");
    expect(gha).not.toContain("GITHUB_TOKEN");

    const broken = engine.init(CI_CONFIG, "broken");
    const brokenCmd = buildCliCommand(broken.settings);
    expect(brokenCmd).toContain("--bare");
    expect(brokenCmd).toContain("--system-prompt ");
    expect(brokenCmd).not.toContain("--append-system-prompt");
    expect(buildGitHubActionSnippet(broken.settings)).toContain("GITHUB_TOKEN");
  });

  it("diagnoses hang risk, --bare hooks conflict, uncapped loops, system-prompt replacement, and missing REVIEW.md", () => {
    const base = engine.init(CI_CONFIG, "reference_fix");

    const noPrint = engine.reduce(
      base,
      { type: "setSetting", field: "printMode", value: false },
      CI_CONFIG,
    );
    expect(engine.describeConsequence(noPrint, CI_CONFIG).status).toBe("ci_hang_interactive");

    const bareConflict = engine.reduce(
      base,
      { type: "setSetting", field: "bareMode", value: true },
      CI_CONFIG,
    );
    expect(engine.describeConsequence(bareConflict, CI_CONFIG).status).toBe("bare_hooks_conflict");

    const noTurns = engine.reduce(
      base,
      { type: "setSetting", field: "maxTurns", value: 0 },
      CI_CONFIG,
    );
    expect(engine.describeConsequence(noTurns, CI_CONFIG).status).toBe("unbounded_turns");

    const noBudget = engine.reduce(
      base,
      { type: "setSetting", field: "maxBudgetUsd", value: 0 },
      CI_CONFIG,
    );
    expect(engine.describeConsequence(noBudget, CI_CONFIG).status).toBe("unbounded_budget");

    const replacePrompt = engine.reduce(
      base,
      { type: "setSetting", field: "systemPromptFlag", value: "replace" },
      CI_CONFIG,
    );
    expect(engine.describeConsequence(replacePrompt, CI_CONFIG).status).toBe(
      "system_prompt_dropped_defaults",
    );

    const noReviewMd = engine.reduce(
      base,
      { type: "setSetting", field: "reviewMdEnabled", value: false },
      CI_CONFIG,
    );
    expect(engine.describeConsequence(noReviewMd, CI_CONFIG).status).toBe("missing_review_md");
  });

  it("supports Tutor commands cleanly, rejects invalid patches, and keeps snapshots <= 400 tokens", () => {
    const start = engine.init(CI_CONFIG, "reset");
    const patched = engine.applyTutorCommand(
      start,
      { type: "applyConfigPatch", patch: { maxTurns: 15, maxBudgetUsd: 3.5 } },
      CI_CONFIG,
    );
    expect(patched.applied).toBe(true);
    expect(patched.nextState.settings.maxTurns).toBe(15);
    expect(patched.nextState.settings.maxBudgetUsd).toBe(3.5);

    const bad = engine.applyTutorCommand(
      start,
      { type: "applyConfigPatch", patch: { maxTurns: -5 } },
      CI_CONFIG,
    );
    expect(bad.applied).toBe(false);
    expect(bad.nextState).toBe(start);

    const snap = engine.serializeForTutor(patched.nextState, CI_CONFIG, "lesson");
    expect(WidgetStateSnapshotSchema.safeParse(snap).success).toBe(true);
    expect(estimateSnapshotTokens(snap)).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
  });

  it("never imports curriculum schema or keys modules inside ci-pipeline-simulator", () => {
    const dir = path.resolve(process.cwd(), "src/widgets/engines/ci-pipeline-simulator");
    for (const file of fs.readdirSync(dir)) {
      if (!/\.(ts|tsx)$/.test(file)) continue;
      const content = fs.readFileSync(path.join(dir, file), "utf8");
      expect(content, file).not.toMatch(/@\/curriculum\/schema/);
      expect(content, file).not.toMatch(/@\/curriculum\/keys/);
    }
  });
});
