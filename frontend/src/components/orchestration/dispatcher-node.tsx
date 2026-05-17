// ABOUTME: Custom React Flow node representing the dispatch origin of the extraction DAG.
// ABOUTME: Shows a "Dispatcher" label and total artifact count fed to downstream agents.

import type { Node, NodeProps } from "@xyflow/react";
import { Handle, Position } from "@xyflow/react";

export type DispatcherNodeData = {
  artifactCount: number;
};

type DispatcherNodeType = Node<DispatcherNodeData, "dispatcher">;

export function DispatcherNode({ data }: NodeProps<DispatcherNodeType>) {
  return (
    <div className="flex h-[60px] w-[120px] flex-col items-center justify-center rounded-md border border-line-soft bg-surface-card px-2 py-1.5 shadow-soft">
      <span className="font-utility text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-soft">
        Dispatcher
      </span>
      <span className="mt-1 font-utility text-[10px] text-ink-muted">
        {data.artifactCount} artifacts
      </span>

      <Handle type="source" position={Position.Right} className="!bg-line-soft" />
    </div>
  );
}
