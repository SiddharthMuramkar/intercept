import type { ComponentType } from "react";
import type { WidgetEngineId } from "@/curriculum/registries";
import type { BreakFixGoalSpec, WidgetEngine } from "@/widgets/contract";
import { engine as agentLoopStepper } from "@/widgets/engines/agent-loop-stepper/engine";
import { AgentLoopStepperView } from "@/widgets/engines/agent-loop-stepper/view";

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
};

export function getWidgetModule(engineId: WidgetEngineId): WidgetModule | null {
  return MODULES[engineId] ?? null;
}
