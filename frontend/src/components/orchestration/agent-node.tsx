// ABOUTME: Custom React Flow node representing a single extraction agent in the DAG.
// ABOUTME: Displays agent name, status-colored border, progress bar, and memory count badge.

import type { Node, NodeProps } from "@xyflow/react";
import { Handle, Position } from "@xyflow/react";

import { cn } from "@/lib/utils";

export type AgentNodeData = {
  label: string;
  status: "queued" | "running" | "completed" | "error";
  progress: number;
  memoryCount: number;
};

type AgentNodeType = Node<AgentNodeData, "agent">;

const STATUS_STYLES: Record<AgentNodeData["status"], string> = {
  queued: "bg-surface-2 border-line-soft text-ink-soft",
  running: "bg-brand-soft border-brand-soft-border text-brand animate-agent-pulse",
  completed: "bg-success-bg border-success/20 text-success",
  error: "bg-danger-bg border-danger/20 text-danger",
};

export function AgentNode({ data }: NodeProps<AgentNodeType>) {
  const statusStyle = STATUS_STYLES[data.status];

  return (
    <div
      className={cn(
        "flex h-[80px] w-[200px] flex-col justify-between rounded-md border px-3 py-2.5",
        statusStyle,
      )}
    >
      <Handle type="target" position={Position.Left} className="!bg-line-soft" />

      <div className="flex items-center justify-between">
        <span className="font-utility text-[11px] font-semibold uppercase tracking-[0.08em] leading-tight truncate">
          {data.label}
        </span>
        {data.memoryCount > 0 && (
          <span className="ml-1 shrink-0 rounded-sm bg-surface-2 px-1.5 py-0.5 font-utility text-[10px] font-medium text-ink-soft">
            {data.memoryCount}
          </span>
        )}
      </div>

      <div className="h-1 w-full overflow-hidden rounded-full bg-surface-2">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-280",
            data.status === "error" ? "bg-danger" : "bg-brand",
          )}
          style={{ width: `${Math.min(100, Math.max(0, data.progress))}%` }}
        />
      </div>

      <Handle type="source" position={Position.Right} className="!bg-line-soft" />
    </div>
  );
}
