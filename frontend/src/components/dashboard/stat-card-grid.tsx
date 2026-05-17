// ABOUTME: Responsive stat card grid showing high-level repository overview metrics.
// ABOUTME: Displays total memories, total sources, and last scan time with reveal animation.

import { motion } from "motion/react";

import type { OverviewStats } from "@/api/dashboard";

type StatCardGridProps = {
  stats: OverviewStats;
};

function formatRelativeTime(isoString: string | null): string {
  if (!isoString) return "Never";

  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMinutes = Math.floor(diffMs / 60_000);

  if (diffMinutes < 1) return "Just now";
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;

  return date.toLocaleDateString();
}

const cardVariants = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0 },
};

export function StatCardGrid({ stats }: StatCardGridProps) {
  const totalSources = stats.source_health.reduce((sum, s) => sum + s.artifact_count, 0);

  const cards = [
    { label: "Total Memories", value: stats.total_memories.toLocaleString() },
    { label: "Total Sources", value: totalSources.toLocaleString() },
    { label: "Last Scan", value: formatRelativeTime(stats.last_scan_at) },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {cards.map((card, index) => (
        <motion.div
          key={card.label}
          variants={cardVariants}
          initial="hidden"
          animate="visible"
          transition={{ duration: 0.28, delay: index * 0.06 }}
          className="surface-card rounded-lg border border-line-soft p-6"
        >
          <p className="font-display text-4xl font-bold text-ink">{card.value}</p>
          <p className="mt-1 text-[13px] text-ink-soft">{card.label}</p>
        </motion.div>
      ))}
    </div>
  );
}
