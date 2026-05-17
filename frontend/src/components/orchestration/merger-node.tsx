// ABOUTME: Custom React Flow node representing the merger endpoint of the extraction DAG.
// ABOUTME: Shows a "Merger" label and total memory count aggregated from all agents.

import type { Node, NodeProps } from "@xyflow/react";
import { Handle, Position } from "@xyflow/react";

export type MergerNodeData = {
  memoryCount: number;
};

type MergerNodeType = Node<MergerNodeData, "merger">;

export function MergerNode({ data }: NodeProps<MergerNodeType>) {
  return (
    <div className="flex h-[60px] w-[120px] flex-col items-center justify-center rounded-md border border-line-soft bg-surface-card px-2 py-1.5 shadow-soft">
      <span className="font-utility text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-soft">
        Merger
      </span>
      <span className="mt-1 font-utility text-[10px] text-ink-muted">
        {data.memoryCount} memories
      </span>

      <Handle type="target" position={Position.Left} className="!bg-line-soft" />
    </div>
  );
}
