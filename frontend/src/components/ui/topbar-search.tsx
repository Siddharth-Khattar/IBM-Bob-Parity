// ABOUTME: Command-palette-style search control for the app shell sticky header.
// ABOUTME: Renders as a button with optional visibility toggle and display-only shortcut hint.

export type TopbarSearchProps = {
  /** When false the component renders nothing - easy programmatic toggle. */
  visible?: boolean;
  placeholder?: string;
  /** Keyboard shortcut label shown as a hint badge (display only). */
  shortcutLabel?: string;
  onClick?: () => void;
};

export function TopbarSearch({
  visible = true,
  placeholder = "Search...",
  shortcutLabel = "⌘K",
  onClick,
}: TopbarSearchProps) {
  if (!visible) return null;

  return (
    <button
      type="button"
      data-slot="topbar-search"
      onClick={onClick}
      className="group flex h-8 items-center gap-2.5 rounded-md border border-line-soft bg-white/60 px-3 text-left backdrop-blur-md transition-all duration-160 hover:border-brand/30 hover:bg-white/80 hover:shadow-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/25 dark:bg-surface-1/70 dark:hover:border-brand/40 dark:hover:bg-surface-2"
    >
      {/* Magnifier icon */}
      <svg
        className="size-3.5 shrink-0 text-ink-muted transition-colors duration-120 group-hover:text-ink-soft"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="6.5" cy="6.5" r="4" stroke="currentColor" strokeWidth="1.4" />
        <path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      <span className="font-body text-[13px] text-ink-muted">{placeholder}</span>
      <span className="ml-1 rounded-xs border border-line-soft bg-surface-2 px-1.5 py-0.5 font-utility text-[10px] font-semibold tracking-wide text-ink-muted">
        {shortcutLabel}
      </span>
    </button>
  );
}
