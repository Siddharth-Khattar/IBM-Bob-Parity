// ABOUTME: Custom React Flow edge that animates a dashed stroke when the connected agent is active.
// ABOUTME: Falls back to a solid muted stroke when inactive, respecting prefers-reduced-motion.

import type { Edge, EdgeProps } from "@xyflow/react";
import { BaseEdge, getBezierPath } from "@xyflow/react";

export type AnimatedEdgeData = {
  active: boolean;
};

type AnimatedEdgeType = Edge<AnimatedEdgeData, "animated">;

export function AnimatedEdge({
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  markerEnd,
}: EdgeProps<AnimatedEdgeType>) {
  const [edgePath] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const isActive = data?.active ?? false;

  const baseEdgeProps = {
    path: edgePath,
    style: {
      stroke: isActive ? "var(--brand)" : "var(--line-soft)",
      strokeWidth: 2,
      strokeDasharray: isActive ? "5 5" : undefined,
    },
    ...(markerEnd ? { markerEnd } : {}),
  };

  return (
    <g className={isActive ? "animated-dash" : undefined}>
      <BaseEdge {...baseEdgeProps} />
    </g>
  );
}
