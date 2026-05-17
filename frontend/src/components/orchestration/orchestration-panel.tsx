// ABOUTME: Collapsible panel rendering the extraction agent DAG using React Flow.
// ABOUTME: Derives node state from useScanStream and auto-expands when extraction begins.

import type { Edge, Node, NodeMouseHandler } from "@xyflow/react";
import { ReactFlow } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ChevronDown } from "lucide-react";
import { motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { AgentNodeData } from "@/components/orchestration/agent-node";
import { AgentNode } from "@/components/orchestration/agent-node";
import type { AnimatedEdgeData } from "@/components/orchestration/animated-edge";
import { AnimatedEdge } from "@/components/orchestration/animated-edge";
import { getLayoutedElements } from "@/components/orchestration/dag-layout";
import type { DispatcherNodeData } from "@/components/orchestration/dispatcher-node";
import { DispatcherNode } from "@/components/orchestration/dispatcher-node";
import type { MergerNodeData } from "@/components/orchestration/merger-node";
import { MergerNode } from "@/components/orchestration/merger-node";
import type { AgentStatus, ScanProgressState } from "@/hooks/use-scan-stream";
import { useScanStream } from "@/hooks/use-scan-stream";
import { cn } from "@/lib/utils";

// CRITICAL: nodeTypes and edgeTypes must be defined at module level
// to prevent React Flow from re-mounting on every render.
const nodeTypes = {
  agent: AgentNode,
  dispatcher: DispatcherNode,
  merger: MergerNode,
};

const edgeTypes = {
  animated: AnimatedEdge,
};

const AGENT_TYPES = [
  "decision",
  "rejected_approach",
  "pattern",
  "bug_lesson",
  "convention",
  "risk",
] as const;

const AGENT_LABELS: Record<string, string> = {
  decision: "Decision",
  rejected_approach: "Rejected Approach",
  pattern: "Pattern",
  bug_lesson: "Bug Lesson",
  convention: "Convention",
  risk: "Risk",
};

const COLLAPSE_TRANSITION = {
  duration: 0.28,
  ease: [0.22, 1, 0.36, 1],
} as const;

function agentStatusToNodeStatus(status: AgentStatus | undefined): AgentNodeData["status"] {
  if (!status) return "queued";
  if (status === "failed") return "error";
  return status;
}

function agentProgress(status: AgentStatus | undefined): number {
  switch (status) {
    case "completed":
      return 100;
    case "running":
      return 50;
    case "failed":
      return 100;
    default:
      return 0;
  }
}

type OrchestrationPanelProps = {
  scanId: string | null;
  repoId: string;
  onAgentSelect: (agentId: string | null) => void;
};

export function OrchestrationPanel({ scanId, onAgentSelect }: OrchestrationPanelProps) {
  const scanProgress = useScanStream(scanId);
  const [isExpanded, setIsExpanded] = useState(false);
  const prevExtractionStatus = useRef(scanProgress.extractionStatus);

  // Auto-expand when extraction transitions to "running"
  useEffect(() => {
    if (scanProgress.extractionStatus === "running" && prevExtractionStatus.current !== "running") {
      setIsExpanded(true);
    }
    prevExtractionStatus.current = scanProgress.extractionStatus;
  }, [scanProgress.extractionStatus]);

  const { nodes, edges } = useMemo(() => {
    return buildGraph(scanProgress);
  }, [scanProgress]);

  const handleNodeClick: NodeMouseHandler = useCallback(
    (_event, node) => {
      if (node.type === "dispatcher" || node.type === "merger") return;
      onAgentSelect(node.id);
    },
    [onAgentSelect],
  );

  const panelTitle =
    scanProgress.extractionStatus === "running" ? "Extraction in Progress" : "Last Extraction Run";

  const hasNoScan = !scanId && scanProgress.extractionStatus === null;

  return (
    <div className="surface-card overflow-hidden">
      <button
        type="button"
        className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors duration-160 hover:bg-surface-2/50"
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        aria-controls="orchestration-dag-panel"
      >
        <span className="font-utility text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
          {panelTitle}
        </span>
        <ChevronDown
          className={cn(
            "size-4 text-ink-muted transition-transform duration-280",
            isExpanded && "rotate-180",
          )}
        />
      </button>

      <motion.div
        id="orchestration-dag-panel"
        initial={false}
        animate={{ height: isExpanded ? 320 : 0 }}
        transition={COLLAPSE_TRANSITION}
        className="overflow-hidden"
      >
        {hasNoScan ? (
          <div className="flex h-full items-center justify-center py-12 text-[13px] text-ink-muted">
            No extractions completed yet
          </div>
        ) : (
          <div className="h-[320px] w-full">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodeClick={handleNodeClick}
              fitView
              proOptions={{ hideAttribution: true }}
              panOnDrag={false}
              zoomOnScroll={false}
              nodesDraggable={false}
              nodesConnectable={false}
              elementsSelectable={false}
              className="bg-transparent"
            />
          </div>
        )}
      </motion.div>
    </div>
  );
}

function buildGraph(scanProgress: ScanProgressState): {
  nodes: Node<Record<string, unknown>>[];
  edges: Edge<Record<string, unknown>>[];
} {
  const agentNodes: Node<AgentNodeData, "agent">[] = AGENT_TYPES.map((agentType) => ({
    id: agentType,
    type: "agent" as const,
    position: { x: 0, y: 0 },
    data: {
      label: AGENT_LABELS[agentType] ?? agentType,
      status: agentStatusToNodeStatus(scanProgress.agentStatuses[agentType]),
      progress: agentProgress(scanProgress.agentStatuses[agentType]),
      memoryCount: scanProgress.agentMemoryCounts[agentType] ?? 0,
    },
  }));

  const dispatcherNode: Node<DispatcherNodeData, "dispatcher"> = {
    id: "dispatcher",
    type: "dispatcher" as const,
    position: { x: 0, y: 0 },
    data: {
      artifactCount: scanProgress.totalArtifacts,
    },
  };

  const mergerNode: Node<MergerNodeData, "merger"> = {
    id: "merger",
    type: "merger" as const,
    position: { x: 0, y: 0 },
    data: {
      memoryCount: scanProgress.totalMemoriesExtracted,
    },
  };

  const allNodes = [dispatcherNode, ...agentNodes, mergerNode] as Node<Record<string, unknown>>[];

  const allEdges: Edge<AnimatedEdgeData>[] = [
    ...AGENT_TYPES.map((agentType) => ({
      id: `dispatcher-${agentType}`,
      source: "dispatcher",
      target: agentType,
      type: "animated" as const,
      data: { active: scanProgress.agentStatuses[agentType] === "running" },
    })),
    ...AGENT_TYPES.map((agentType) => ({
      id: `${agentType}-merger`,
      source: agentType,
      target: "merger",
      type: "animated" as const,
      data: { active: scanProgress.agentStatuses[agentType] === "running" },
    })),
  ];

  return getLayoutedElements(allNodes, allEdges as Edge<Record<string, unknown>>[]);
}
