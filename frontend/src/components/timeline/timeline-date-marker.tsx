// ABOUTME: Date group header for the decision timeline showing month + year.
// ABOUTME: Positioned at the left of the connector to visually anchor chronological groups.

type TimelineDateMarkerProps = {
  date: string;
};

export function TimelineDateMarker({ date }: TimelineDateMarkerProps) {
  const formatted = new Date(date).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="relative flex items-center pb-3 pt-6 first:pt-0">
      <span className="pl-10 font-utility text-[11px] uppercase tracking-[0.10em] text-ink-muted">
        {formatted}
      </span>
    </div>
  );
}
