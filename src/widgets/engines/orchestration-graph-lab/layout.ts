/**
 * Pure @dagrejs/dagre layout helper for orchestration-graph-lab.
 * DOM-free so layout invariants are deterministic and directly unit-testable.
 */

import dagre from "@dagrejs/dagre";
import type { OrchestrationEdge, OrchestrationNode } from "./schema";

export const DEFAULT_NODE_WIDTH = 212;
export const DEFAULT_NODE_HEIGHT = 84;

export interface PositionedGraphNode {
  readonly node: OrchestrationNode;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface ComputedDagLayout {
  readonly nodes: readonly PositionedGraphNode[];
  readonly edges: readonly OrchestrationEdge[];
  readonly canvasWidth: number;
  readonly canvasHeight: number;
}

export function computeOrchestrationDagLayout(
  nodes: readonly OrchestrationNode[],
  edges: readonly OrchestrationEdge[],
  rankdir: "TB" | "LR" = "TB",
): ComputedDagLayout {
  const graph = new dagre.graphlib.Graph();
  graph.setDefaultEdgeLabel(() => ({}));
  graph.setGraph({
    rankdir,
    nodesep: 38,
    ranksep: 62,
    marginx: 24,
    marginy: 24,
  });

  for (const node of nodes) {
    graph.setNode(node.id, {
      width: DEFAULT_NODE_WIDTH,
      height: DEFAULT_NODE_HEIGHT,
    });
  }

  const nodeIdSet = new Set(nodes.map((n) => n.id));
  const validEdges = edges.filter((e) => nodeIdSet.has(e.source) && nodeIdSet.has(e.target));
  for (const edge of validEdges) {
    graph.setEdge(edge.source, edge.target);
  }

  dagre.layout(graph);

  let maxX = 480;
  let maxY = 280;

  const positioned: PositionedGraphNode[] = nodes.map((node, index) => {
    const point = graph.node(node.id) as { x?: number; y?: number } | undefined;
    const centerX = typeof point?.x === "number" ? point.x : 140 + (index % 3) * 240;
    const centerY = typeof point?.y === "number" ? point.y : 80 + Math.floor(index / 3) * 140;
    const x = Math.round(centerX - DEFAULT_NODE_WIDTH / 2);
    const y = Math.round(centerY - DEFAULT_NODE_HEIGHT / 2);
    maxX = Math.max(maxX, x + DEFAULT_NODE_WIDTH + 24);
    maxY = Math.max(maxY, y + DEFAULT_NODE_HEIGHT + 24);
    return { node, x, y, width: DEFAULT_NODE_WIDTH, height: DEFAULT_NODE_HEIGHT };
  });

  return {
    nodes: positioned,
    edges: validEdges,
    canvasWidth: maxX,
    canvasHeight: maxY,
  };
}
