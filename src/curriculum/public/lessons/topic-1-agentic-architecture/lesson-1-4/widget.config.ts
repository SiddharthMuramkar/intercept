import type { WidgetConfig } from "@/curriculum/schema";

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-1-4-workflow-gates",
  engineId: "hook-lifecycle-sandbox",
  title: "Hook Lifecycle Sandbox — Prerequisite Gates & Human Handoff",
  simplerViewSummary:
    "See why emphatic prompt text fails compliance rules, how a programmatic gate blocks an unverified or over-limit refund before it executes, and what fields a human agent needs during escalation.",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description: "Programmatic gate plus deny rules and structured escalation active.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description:
        "Relies on prompt wording alone, trusts allowedTools as a restriction list, and escalates with no structured context.",
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description:
        "Enforces prerequisite gates deterministically with deny rules and sends a complete structured handoff summary.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-1-4-prerequisite-gates",
    title: "Enforce Deterministic Prerequisites & Structured Handoffs",
    prompt:
      "A support workflow occasionally skips identity verification and issues refunds over $500, while human agents receive bare ticket IDs with no history. Replace prompt-only wording with deterministic gates, real restrictions, and a structured handoff payload.",
    successCriteriaSummary:
      "Enforcement uses PreToolUse hook plus deny rules, allowedTools is not treated as a deny list, and escalations include a structured summary.",
    checks: [
      {
        code: "DETERMINISTIC_ENFORCEMENT",
        description: "Enforce mandatory prerequisites with PreToolUse hooks plus deny rules",
        field: "enforcementLayer",
        expected: "settings_deny_and_hook",
      },
      {
        code: "ALLOWED_TOOLS_TRAP",
        description:
          "Pair tool restrictions with disallowedTools/deny rules, not allowedTools alone",
        field: "allowedToolsOnly",
        expected: false,
      },
      {
        code: "DENY_RULE_ACTIVE",
        description: "Keep an explicit deny rule backstop active",
        field: "denyRuleActive",
        expected: true,
      },
      {
        code: "STRUCTURED_HANDOFF",
        description: "Attach a structured escalation summary when handing off to humans",
        field: "handoffPayloadMode",
        expected: "structured_summary",
      },
    ],
  },
  crossLinkTargets: {
    nodeIds: [
      "node_request",
      "node_prereq_gate",
      "node_deny_backstop",
      "node_refund_api",
      "node_handoff_stop",
    ],
    fileIds: ["workflow-gates.ts"],
    stepCount: 5,
  },
  engineConfig: {
    widgetId: "widget-lesson-1-4-workflow-gates",
    scenarioMode: "workflow-enforcement",
    scenarioLabel: "Customer Support Refund & Escalation Workflow",
    initialStepIndex: 0,
    activeSettingFields: [
      "enforcementLayer",
      "denyRuleActive",
      "allowedToolsOnly",
      "handoffPayloadMode",
    ],
    activeInvariantFields: [
      "enforcementLayer",
      "denyRuleActive",
      "allowedToolsOnly",
      "handoffPayloadMode",
    ],
    sampleToolCall: {
      toolName: "issue_customer_refund",
      argsSummary: "customerId=cust_84921, amountUsd=750, verified=false",
      policyViolation: "Customer identity unverified AND refund exceeds $500 autonomous cap",
      rawOutputFormat: "error=limit_exceeded",
      normalizedOutputFormat: "handoff_reason=POLICY_THRESHOLD_EXCEEDED",
    },
    nodes: [
      {
        id: "node_request",
        label: "Multi-Concern Request",
        phase: "request",
        summary: "Customer asks about a duplicate charge and a $750 damaged-shipment refund.",
      },
      {
        id: "node_prereq_gate",
        label: "Prerequisite Gate (PreToolUse)",
        phase: "pre_tool_use",
        summary: "Checks verified=true and amountUsd<=500 deterministically before execution.",
      },
      {
        id: "node_deny_backstop",
        label: "Deny Rule Backstop",
        phase: "deny_rules",
        summary: "disallowedTools and settings deny rules still hold if a hook returns allow.",
      },
      {
        id: "node_refund_api",
        label: "Refund API Execution",
        phase: "execution",
        summary: "Executes only when every prerequisite invariant passes.",
      },
      {
        id: "node_handoff_stop",
        label: "Structured Human Handoff",
        phase: "stop",
        summary: "Packages verified facts, root cause, attempted actions, and recommendation.",
      },
    ],
    files: [
      {
        fileId: "workflow-gates.ts",
        filename: "workflow-gates.ts",
        language: "typescript",
        lines: [
          "export function checkRefundPrerequisite(state: TicketState, amountUsd: number) {",
          "  if (!state.customerVerified) return { permissionDecision: 'deny', reason: 'Verify identity first' };",
          "  if (amountUsd > 500) return { permissionDecision: 'deny', reason: 'Escalate >$500 refund' };",
          "  return {};",
          "}",
          "export const humanHandoff = {",
          "  handoffReason: 'POLICY_THRESHOLD_EXCEEDED',",
          "  verified: true, rootCause: 'Carrier damage', attemptedActions: ['get_customer', 'check_tracking'],",
          "  recommendedAction: 'Approve $750 refund or split per manager policy',",
          "};",
        ],
      },
    ],
    steps: [
      {
        stepIndex: 0,
        nodeId: "node_request",
        title: "Decompose Multi-Concern Ticket",
        summary:
          "Split duplicate charge and damaged-shipment refund into distinct tracks using verified context.",
      },
      {
        stepIndex: 1,
        nodeId: "node_prereq_gate",
        title: "Evaluate Programmatic Prerequisite Gate",
        summary:
          "Gate inspects verified state and $500 ceiling in code rather than trusting prompt wording.",
      },
      {
        stepIndex: 2,
        nodeId: "node_deny_backstop",
        title: "Confirm Deny Rules Remain Active",
        summary:
          "allowedTools auto-approves only; disallowedTools or deny rules actually remove forbidden actions.",
      },
      {
        stepIndex: 3,
        nodeId: "node_refund_api",
        title: "Block Unauthorized Refund Call",
        summary: "Zero side effects reach the billing ledger when prerequisite checks fail.",
      },
      {
        stepIndex: 4,
        nodeId: "node_handoff_stop",
        title: "Emit Structured Human Handoff",
        summary:
          "Human agent receives customer ID, root cause, per-concern status, attempted actions, and recommendation.",
      },
    ],
    defaultSettings: {
      enforcementLayer: "settings_deny_and_hook",
      hookStage: "PreToolUse",
      hookDecision: "deny",
      secondaryHookDecision: "none",
      exitCode: 0,
      stdoutFormat: "valid_json",
      onFailure: "block",
      denyRuleActive: true,
      allowedToolsOnly: false,
      updatedInputMode: "full_object",
      normalizeOutput: true,
      handoffPayloadMode: "structured_summary",
    },
    presets: {
      reset: {
        stepIndex: 0,
        enforcementLayer: "settings_deny_and_hook",
        denyRuleActive: true,
        allowedToolsOnly: false,
        handoffPayloadMode: "structured_summary",
      },
      broken: {
        stepIndex: 1,
        enforcementLayer: "prompt_only",
        denyRuleActive: false,
        allowedToolsOnly: true,
        handoffPayloadMode: "bare_escalation",
      },
      reference_fix: {
        stepIndex: 4,
        enforcementLayer: "settings_deny_and_hook",
        denyRuleActive: true,
        allowedToolsOnly: false,
        handoffPayloadMode: "structured_summary",
      },
    },
  },
};
