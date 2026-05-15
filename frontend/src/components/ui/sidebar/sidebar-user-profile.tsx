// ABOUTME: Ready-made user profile row for placement inside SidebarFooter.
// ABOUTME: Supports avatar URL or initials and optional click handler for account menus.
type SidebarUserProfileProps = {
  name: string;
  personTitle: string;
  /** Initials shown in the avatar circle when no image is provided. */
  initials: string;
  /** Optional avatar image URL. Falls back to initials. */
  avatarUrl?: string;
  /** Called when the user clicks the profile block (e.g. open a settings menu). */
  onClick?: () => void;
};

export function SidebarUserProfile({
  name,
  personTitle,
  initials,
  avatarUrl,
  onClick,
}: SidebarUserProfileProps) {
  return (
    <button
      type="button"
      data-slot="sidebar-user-profile"
      onClick={onClick}
      className="group flex w-full items-center gap-3 rounded-xs px-2 py-2.5 text-left transition-colors duration-160 hover:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
    >
      {/* Avatar */}
      <span className="relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand text-white">
        {avatarUrl ? (
          <img src={avatarUrl} alt={name} className="size-full object-cover" />
        ) : (
          <span className="font-utility text-[11px] font-semibold uppercase tracking-wide">
            {initials}
          </span>
        )}
      </span>

      {/* Name + role */}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-body text-[13px] font-medium text-sidebar-foreground">
          {name}
        </span>
        <span className="block truncate font-utility text-[11px] uppercase tracking-[0.08em] text-sidebar-foreground/55">
          {personTitle}
        </span>
      </span>

      {/* Chevron */}
      <svg
        className="size-3.5 shrink-0 text-sidebar-foreground/40 transition-transform duration-160 group-hover:text-sidebar-foreground/70"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M6 4l4 4-4 4"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
