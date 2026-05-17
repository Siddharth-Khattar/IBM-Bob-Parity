// ABOUTME: Computes a left-to-right DAG layout for the orchestration panel using dagre.
// ABOUTME: Converts dagre center-based coordinates to React Flow top-left position format.

import dagre from "@dagrejs/dagre";
import type { Edge, Node } from "@xyflow/react";

const AGENT_NODE_WIDTH = 200;
const AGENT_NODE_HEIGHT = 80;
const CONTROL_NODE_WIDTH = 120;
const CONTROL_NODE_HEIGHT = 60;

type LayoutableNode = Node<Record<string, unknown>>;
type LayoutableEdge = Edge<Record<string, unknown>>;

/**
 * Applies a dagre LR layout to the given nodes and edges, returning
 * new arrays with computed positions. Nodes typed "agent" use 200x80,
 * while dispatcher/merger nodes use 120x60.
 */
export function getLayoutedElements(
  nodes: LayoutableNode[],
  edges: LayoutableEdge[],
): { nodes: LayoutableNode[]; edges: LayoutableEdge[] } {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: "LR", nodesep: 60, ranksep: 120 });

  for (const node of nodes) {
    const isAgent = node.type === "agent";
    const width = isAgent ? AGENT_NODE_WIDTH : CONTROL_NODE_WIDTH;
    const height = isAgent ? AGENT_NODE_HEIGHT : CONTROL_NODE_HEIGHT;
    g.setNode(node.id, { width, height });
  }

  for (const edge of edges) {
    g.setEdge(edge.source, edge.target);
  }

  dagre.layout(g);

  const layoutedNodes = nodes.map((node) => {
    const dagreNode = g.node(node.id);
    const isAgent = node.type === "agent";
    const width = isAgent ? AGENT_NODE_WIDTH : CONTROL_NODE_WIDTH;
    const height = isAgent ? AGENT_NODE_HEIGHT : CONTROL_NODE_HEIGHT;

    return {
      ...node,
      position: {
        x: dagreNode.x - width / 2,
        y: dagreNode.y - height / 2,
      },
    };
  });

  return { nodes: layoutedNodes, edges };
}
