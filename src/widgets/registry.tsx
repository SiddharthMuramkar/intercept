import type { ComponentType } from "react";
import type { WidgetEngineId } from "@/curriculum/registries";
import type { BreakFixGoalSpec, WidgetEngine } from "@/widgets/contract";
import { engine as agentLoopStepper } from "@/widgets/engines/agent-loop-stepper/engine";
import { AgentLoopStepperView } from "@/widgets/engines/agent-loop-stepper/view";
import { engine as batchVsRealtimeCalculator } from "@/widgets/engines/batch-vs-realtime-calculator/engine";
import { BatchVsRealtimeCalculatorView } from "@/widgets/engines/batch-vs-realtime-calculator/view";
import { engine as ciPipelineSimulator } from "@/widgets/engines/ci-pipeline-simulator/engine";
import { CiPipelineSimulatorView } from "@/widgets/engines/ci-pipeline-simulator/view";
import { engine as claudeConfigCascade } from "@/widgets/engines/claude-config-cascade/engine";
import { ClaudeConfigCascadeView } from "@/widgets/engines/claude-config-cascade/view";
import { engine as contextWindowBudgeter } from "@/widgets/engines/context-window-budgeter/engine";
import { ContextWindowBudgeterView } from "@/widgets/engines/context-window-budgeter/view";
import { engine as hookLifecycleSandbox } from "@/widgets/engines/hook-lifecycle-sandbox/engine";
import { HookLifecycleSandboxView } from "@/widgets/engines/hook-lifecycle-sandbox/view";
import { engine as mcpProtocolInspector } from "@/widgets/engines/mcp-protocol-inspector/engine";
import { McpProtocolInspectorView } from "@/widgets/engines/mcp-protocol-inspector/view";
import { engine as orchestrationGraphLab } from "@/widgets/engines/orchestration-graph-lab/engine";
import { OrchestrationGraphLabView } from "@/widgets/engines/orchestration-graph-lab/view";
import { engine as promptOutputComparator } from "@/widgets/engines/prompt-output-comparator/engine";
import { PromptOutputComparatorView } from "@/widgets/engines/prompt-output-comparator/view";
import { engine as reliabilityEscalationRouter } from "@/widgets/engines/reliability-escalation-router/engine";
import { ReliabilityEscalationRouterView } from "@/widgets/engines/reliability-escalation-router/view";
import { engine as schemaRetryPipeline } from "@/widgets/engines/schema-retry-pipeline/engine";
import { SchemaRetryPipelineView } from "@/widgets/engines/schema-retry-pipeline/view";
import { engine as toolSchemaWorkbench } from "@/widgets/engines/tool-schema-workbench/engine";
import { ToolSchemaWorkbenchView } from "@/widgets/engines/tool-schema-workbench/view";

export interface WidgetPresetMeta {
  readonly id: string;
  readonly label: string;
  readonly description: string;
}

export interface WidgetViewProps {
  /** Engine config already parsed with the engine's `configSchema`. */
  readonly config: unknown;
  readonly title: string;
  readonly simplerViewSummary: string;
  readonly presets: readonly WidgetPresetMeta[];
  readonly goalSpec: BreakFixGoalSpec;
  readonly skipToTestHref: string;
}

export interface WidgetModule {
  // biome-ignore lint/suspicious/noExplicitAny: engines are heterogeneous behind one registry boundary
  readonly engine: WidgetEngine<any, any, any>;
  readonly View: ComponentType<WidgetViewProps>;
}

const MODULES: Partial<Record<WidgetEngineId, WidgetModule>> = {
  "agent-loop-stepper": { engine: agentLoopStepper, View: AgentLoopStepperView },
  "orchestration-graph-lab": { engine: orchestrationGraphLab, View: OrchestrationGraphLabView },
  "hook-lifecycle-sandbox": { engine: hookLifecycleSandbox, View: HookLifecycleSandboxView },
  "tool-schema-workbench": { engine: toolSchemaWorkbench, View: ToolSchemaWorkbenchView },
  "mcp-protocol-inspector": { engine: mcpProtocolInspector, View: McpProtocolInspectorView },
  "claude-config-cascade": { engine: claudeConfigCascade, View: ClaudeConfigCascadeView },
  "ci-pipeline-simulator": { engine: ciPipelineSimulator, View: CiPipelineSimulatorView },
  "prompt-output-comparator": {
    engine: promptOutputComparator,
    View: PromptOutputComparatorView,
  },
  "schema-retry-pipeline": { engine: schemaRetryPipeline, View: SchemaRetryPipelineView },
  "batch-vs-realtime-calculator": {
    engine: batchVsRealtimeCalculator,
    View: BatchVsRealtimeCalculatorView,
  },
  "context-window-budgeter": {
    engine: contextWindowBudgeter,
    View: ContextWindowBudgeterView,
  },
  "reliability-escalation-router": {
    engine: reliabilityEscalationRouter,
    View: ReliabilityEscalationRouterView,
  },
};

export function getWidgetModule(engineId: WidgetEngineId): WidgetModule | null {
  return MODULES[engineId] ?? null;
}
