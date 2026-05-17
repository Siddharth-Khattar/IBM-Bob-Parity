// ABOUTME: Vertical connector line for the decision timeline layout.
// ABOUTME: Renders a 2px wide line positioned at the left edge of the timeline track.

export function TimelineConnector() {
  return <div className="absolute left-4 top-0 h-full w-0.5 bg-line-soft" aria-hidden="true" />;
}
