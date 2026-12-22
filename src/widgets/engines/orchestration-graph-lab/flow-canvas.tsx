"use client";

import {
  Background,
  Controls,
  type Edge,
  Handle,
  MarkerType,
  type Node,
  type NodeProps,
  Position,
  ReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useMemo } from "react";
import { computeOrchestrationDagLayout, DEFAULT_NODE_HEIGHT, DEFAULT_NODE_WIDTH } from "./layout";
import type { OrchestrationEdge, OrchestrationNode } from "./schema";

interface GraphNodeData extends Record<string, unknown> {
  nodeId: string;
  label: string;
  role: OrchestrationNode["role"];
  contextScope: string;
  isIsolated: boolean;
  isActive: boolean;
  isFocused: boolean;
  isBroken: boolean;
  onSelect: (nodeId: string) => void;
}

type GraphFlowNode = Node<GraphNodeData, "orchestrationNode">;

const ROLE_LABELS: Readonly<Record<OrchestrationNode["role"], string>> = {
  coordinator: "Coordinator",
  subagent: "Subagent",
  synthesizer: "Synthesizer",
  pipeline_stage: "Stage",
  session: "Session",
  filesystem: "Filesystem",
};

const ROLE_BADGE_CLASS: Readonly<Record<OrchestrationNode["role"], string>> = {
  coordinator: "border-[var(--accent-sand-dim)]/50 text-[var(--accent-sand)]",
  subagent: "border-[var(--status-teal)]/50 text-[var(--status-teal)]",
  synthesizer: "border-[var(--status-emerald)]/50 text-[var(--status-emerald)]",
  pipeline_stage: "border-[var(--status-cobalt)]/50 text-[var(--status-cobalt)]",
  session: "border-[var(--accent-sand-dim)]/40 text-[var(--accent-sand-dim)]",
  filesystem: "border-[var(--status-amber)]/50 text-[var(--status-amber)]",
};

function OrchestrationNodeCard({ data }: NodeProps<GraphFlowNode>) {
  const borderClass = data.isFocused
    ? "border-[var(--accent-sand)] ring-2 ring-[var(--accent-sand)]/60"
    : data.isBroken
      ? "border-[var(--status-coral)]"
      : data.isActive
        ? "border-[var(--status-cobalt)]"
        : "border-[var(--border-default)]";

  return (
    <button
      type="button"
      data-testid={`flow-node-${data.nodeId}`}
      aria-pressed={data.isFocused}
      onClick={() => data.onSelect(data.nodeId)}
      className={`flex h-full w-full flex-col justify-between rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-3 py-2 text-left transition-colors ${borderClass}`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-2 !w-2 !border-0 !bg-[var(--border-interactive)]"
      />
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-xs font-medium text-[var(--ink-primary)]">{data.label}</span>
        <span
          className={`font-metrics shrink-0 rounded-[var(--radius-sm)] border bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] ${ROLE_BADGE_CLASS[data.role]}`}
        >
          {ROLE_LABELS[data.role]}
        </span>
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[10px] text-[var(--ink-muted)]">{data.contextScope}</span>
        {data.isIsolated ? (
          <span className="font-metrics shrink-0 text-[10px] text-[var(--status-teal)]">
            isolated
          </span>
        ) : null}
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-2 !w-2 !border-0 !bg-[var(--border-interactive)]"
      />
    </button>
  );
}

const NODE_TYPES = {
  orchestrationNode: OrchestrationNodeCard,
};

export interface OrchestrationFlowCanvasProps {
  readonly nodes: readonly OrchestrationNode[];
  readonly edges: readonly OrchestrationEdge[];
  readonly rankdir: "TB" | "LR";
  readonly activeNodeId: string | undefined;
  readonly activeEdgeIds: ReadonlySet<string>;
  readonly focusNodeId: string | undefined;
  readonly brokenNodeIds: ReadonlySet<string>;
  readonly onSelectNode: (nodeId: string) => void;
}

export function OrchestrationFlowCanvas({
  nodes,
  edges,
  rankdir,
  activeNodeId,
  activeEdgeIds,
  focusNodeId,
  brokenNodeIds,
  onSelectNode,
}: OrchestrationFlowCanvasProps) {
  const layout = useMemo(
    () => computeOrchestrationDagLayout(nodes, edges, rankdir),
    [nodes, edges, rankdir],
  );

  const flowNodes: GraphFlowNode[] = useMemo(
    () =>
      layout.nodes.map((positioned) => ({
        id: positioned.node.id,
        type: "orchestrationNode",
        position: { x: positioned.x, y: positioned.y },
        width: DEFAULT_NODE_WIDTH,
        height: DEFAULT_NODE_HEIGHT,
        draggable: false,
        data: {
          nodeId: positioned.node.id,
          label: positioned.node.label,
          role: positioned.node.role,
          contextScope: positioned.node.contextScope,
          isIsolated: positioned.node.isIsolated === true,
          isActive: positioned.node.id === activeNodeId,
          isFocused: positioned.node.id === focusNodeId,
          isBroken: brokenNodeIds.has(positioned.node.id),
          onSelect: onSelectNode,
        },
      })),
    [layout.nodes, activeNodeId, focusNodeId, brokenNodeIds, onSelectNode],
  );

  const flowEdges: Edge[] = useMemo(
    () =>
      layout.edges.map((edge) => {
        const isActive = activeEdgeIds.has(edge.id);
        const color = isActive ? "#f0d2a0" : edge.kind === "disk_warning" ? "#e5887e" : "#616a80";
        return {
          id: edge.id,
          source: edge.source,
          target: edge.target,
          label: edge.label,
          animated: false,
          markerEnd: { type: MarkerType.ArrowClosed, color },
          style: { stroke: color, strokeWidth: isActive ? 2 : 1.25 },
          labelStyle: {
            fill: isActive ? "#f0d2a0" : "#969db0",
            fontSize: 10,
            fontFamily: "var(--font-jetbrains-mono), monospace",
          },
          labelBgStyle: { fill: "#0d0f14", fillOpacity: 0.9 },
        };
      }),
    [layout.edges, activeEdgeIds],
  );

  return (
    <div
      data-testid="orchestration-flow-canvas"
      className="h-[300px] w-full overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-terminal)]"
    >
      <ReactFlow
        nodes={flowNodes}
        edges={flowEdges}
        nodeTypes={NODE_TYPES}
        fitView
        fitViewOptions={{ padding: 0.16 }}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#202532" gap={20} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
