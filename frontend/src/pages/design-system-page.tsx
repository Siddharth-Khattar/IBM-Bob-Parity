// ABOUTME: Live design system showcase at /design-system.
// ABOUTME: Single-page reference for every token, typeface, component, and guideline.

import { ArrowRight, Check, Info, TriangleAlert, Zap } from "lucide-react";
import { useTheme } from "next-themes";
import { type ReactNode, useEffect, useRef, useState } from "react";

// Layout primitives

function Section({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <section id={id} className="space-y-10 scroll-mt-8">
      <div className="space-y-3">
        <p className="font-utility text-[12px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
          {label}
        </p>
        <div className="h-px bg-line-soft" />
      </div>
      {children}
    </section>
  );
}

function SubSection({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-5">
      <p className="font-utility text-[12px] font-semibold uppercase tracking-widest text-ink-muted/60">
        {label}
      </p>
      {children}
    </div>
  );
}

function SpecRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 border-b border-line-soft py-2.5 last:border-0 sm:flex-row sm:items-baseline sm:justify-between">
      <span className="font-body text-[15px] text-ink-soft">{label}</span>
      <span className="wrap-break-word font-utility text-[12px] text-ink-muted sm:text-right">
        {value}
      </span>
    </div>
  );
}

// Color swatch
// Reads the resolved hex value of a CSS variable at runtime so the swatch always reflects what is
// actually live in the stylesheet — no hardcoded values to drift out of sync.

function rgbStringToHex(rgb: string): string {
  const match = rgb.match(/\d+/g);
  if (!match || match.length < 3) return rgb.trim();
  return (
    "#" +
    match
      .slice(0, 3)
      .map((n) => Number.parseInt(n, 10).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

function Swatch({ cssVar, label, token }: { cssVar: string; label: string; token: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [resolvedHex, setResolvedHex] = useState<string>("");
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    void resolvedTheme;
    if (!ref.current) return;
    const computed = getComputedStyle(ref.current);
    // backgroundColor resolves the CSS variable applied via `style` to a concrete rgb() string.
    setResolvedHex(rgbStringToHex(computed.backgroundColor));
  }, [resolvedTheme]);

  return (
    <div className="space-y-2.5">
      <div
        ref={ref}
        className="h-16 w-full rounded-md border border-line-soft"
        style={{ backgroundColor: `var(${cssVar})` }}
      />
      <div className="space-y-0.5">
        <p className="text-[15px] font-medium text-ink">{label}</p>
        <p className="font-utility text-[12px] text-ink-muted">{token}</p>
        <p className="font-utility text-[12px] text-ink-muted/60">{resolvedHex || cssVar}</p>
      </div>
    </div>
  );
}

// Shadow demo card

function ShadowCard({ label, className }: { label: string; className: string }) {
  return (
    <div className="flex flex-col items-center gap-4">
      <div className={`h-20 w-full rounded-lg bg-surface-1 border border-line-soft ${className}`} />
      <p className="font-utility text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
        {label}
      </p>
    </div>
  );
}

// Radius demo

function RadiusTile({ label, px, className }: { label: string; px: string; className: string }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <div className={`h-16 w-16 bg-brand-soft border border-brand-soft-border ${className}`} />
      <div className="text-center">
        <p className="font-utility text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft">
          {label}
        </p>
        <p className="font-utility text-[12px] text-ink-muted">{px}</p>
      </div>
    </div>
  );
}

// Page

export function DesignSystemPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      {/* Main content */}
      <div className="space-y-24">
        {/* Page intro */}
        <div className="space-y-6">
          <div className="chip">
            <Zap className="size-3" />
            Design System
          </div>
          <div className="space-y-4 max-w-2xl">
            <h1 className="font-display text-4xl font-semibold leading-[0.98] text-ink sm:text-[64px]">
              Numbers, <span className="text-brand">not promises</span>
            </h1>
            <p className="max-w-2xl text-xl leading-relaxed text-ink-soft">
              A crisp light-mode system with thin dividers, restrained glass surfaces, bold brand
              actions, and blue reserved for proof points.
            </p>
          </div>
        </div>

        {/* TYPOGRAPHY */}
        <Section id="typography" label="Typography">
          {/* Display */}
          <SubSection label="Display - Space Grotesk">
            <div className="glass-panel space-y-8 p-8">
              {(
                [
                  {
                    size: "text-4xl sm:text-[88px]",
                    lh: "leading-[0.96]",
                    weight: "font-bold",
                    spec: "88 / 0.96 / 700",
                    label: "Display XL",
                    text: "Foundation",
                  },
                  {
                    size: "text-4xl sm:text-[72px]",
                    lh: "leading-[0.98]",
                    weight: "font-bold",
                    spec: "72 / 0.98 / 700",
                    label: "Display L",
                    text: "Design system",
                  },
                  {
                    size: "text-3xl sm:text-[56px]",
                    lh: "leading-[1.02]",
                    weight: "font-semibold",
                    spec: "56 / 1.02 / 600",
                    label: "Display M",
                    text: "Product surfaces",
                  },
                  {
                    size: "text-3xl sm:text-[44px]",
                    lh: "leading-[1.08]",
                    weight: "font-semibold",
                    spec: "44 / 1.08 / 600",
                    label: "Display S",
                    text: "Interface detail",
                  },
                ] as const
              ).map(({ size, lh, weight, spec, label, text }) => (
                <div
                  key={label}
                  className="flex flex-col gap-3 border-b border-line-soft pb-6 last:border-0 last:pb-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
                >
                  <span
                    className={`min-w-0 wrap-break-word font-display ${weight} ${size} ${lh} text-brand`}
                  >
                    {text}
                  </span>
                  <div className="shrink-0 sm:text-right">
                    <p className="font-utility text-[12px] uppercase tracking-[0.12em] text-ink-muted">
                      {label}
                    </p>
                    <p className="font-utility text-[12px] text-ink-muted/60">{spec}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="font-body text-base text-ink-muted">
              Use display type for page titles, prominent metrics, and editorial emphasis. Keep it
              tight, confident, and free of decorative alternates.
            </p>
          </SubSection>

          {/* UI / Body */}
          <SubSection label="Body - Inter">
            <div className="glass-panel p-8">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                {(
                  [
                    {
                      size: "text-[40px]",
                      weight: "font-bold",
                      spec: "40 / 1.10 / 700",
                      label: "Title XL",
                    },
                    {
                      size: "text-[32px]",
                      weight: "font-bold",
                      spec: "32 / 1.15 / 700",
                      label: "Title L",
                    },
                    {
                      size: "text-[24px]",
                      weight: "font-semibold",
                      spec: "24 / 1.25 / 600",
                      label: "Title M",
                    },
                    {
                      size: "text-[20px]",
                      weight: "font-semibold",
                      spec: "20 / 1.30 / 600",
                      label: "Title S",
                    },
                    {
                      size: "text-[20px]",
                      weight: "font-normal",
                      spec: "20 / 1.50 / 400",
                      label: "Body L",
                    },
                    {
                      size: "text-[18px]",
                      weight: "font-normal",
                      spec: "18 / 1.55 / 400",
                      label: "Body M",
                    },
                    {
                      size: "text-base",
                      weight: "font-normal",
                      spec: "16 / 1.60 / 400",
                      label: "Body S",
                    },
                    {
                      size: "text-[15px]",
                      weight: "font-normal",
                      spec: "15 / 1.50 / 400",
                      label: "Caption",
                    },
                    {
                      size: "text-sm",
                      weight: "font-medium",
                      spec: "14 / 1.40 / 500",
                      label: "Label",
                    },
                  ] as const
                ).map(({ size, weight, spec, label }) => (
                  <div
                    key={label}
                    className="flex items-baseline justify-between gap-4 border-b border-line-soft pb-4 last:border-0 last:pb-0 sm:nth-last-2:border-0 sm:nth-last-2:pb-0"
                  >
                    <span className={`font-body tracking-normal ${size} ${weight} text-ink`}>
                      The quick brown fox
                    </span>
                    <div className="shrink-0 text-right">
                      <p className="font-utility text-[12px] uppercase tracking-widest text-ink-muted">
                        {label}
                      </p>
                      <p className="font-utility text-[12px] text-ink-muted/60">{spec}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </SubSection>

          {/* Utility */}
          <SubSection label="Utility - IBM Plex Mono">
            <div className="glass-panel space-y-5 p-8">
              {(
                [
                  {
                    size: "text-[15px]",
                    spec: "15 / 1.2 / 600 / 0.08em",
                    label: "Action",
                  },
                  {
                    size: "text-[13px]",
                    spec: "13 / 1.2 / 600 / 0.08em",
                    label: "Navigation",
                  },
                  {
                    size: "text-[12px]",
                    spec: "11 / 1.2 / 600 / 0.10em",
                    label: "Eyebrow",
                  },
                ] as const
              ).map(({ size, spec, label }) => (
                <div
                  key={label}
                  className="flex items-baseline justify-between gap-6 border-b border-line-soft pb-5 last:border-0 last:pb-0"
                >
                  <span
                    className={`font-utility font-semibold uppercase tracking-[0.08em] ${size} text-ink-soft`}
                  >
                    Ship polished interfaces
                  </span>
                  <div className="shrink-0 text-right">
                    <p className="font-utility text-[12px] uppercase tracking-widest text-ink-muted">
                      {label}
                    </p>
                    <p className="font-utility text-[12px] text-ink-muted/60">{spec}</p>
                  </div>
                </div>
              ))}
            </div>
          </SubSection>
        </Section>

        {/* COLORS */}
        <Section id="colors" label="Colors">
          <SubSection label="Neutral Surfaces">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              <Swatch cssVar="--color-canvas" label="Canvas" token="bg-canvas" />
              <Swatch cssVar="--color-surface-1" label="Surface 1" token="bg-surface-1" />
              <Swatch cssVar="--color-surface-2" label="Surface 2" token="bg-surface-2" />
              <Swatch cssVar="--color-surface-card" label="Surface Card" token="bg-surface-card" />
              <Swatch cssVar="--color-line-soft" label="Line Soft" token="border-line-soft" />
            </div>
          </SubSection>

          <SubSection label="Ink / Text">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Swatch cssVar="--color-ink" label="Ink" token="text-ink" />
              <Swatch cssVar="--color-ink-soft" label="Ink Soft" token="text-ink-soft" />
              <Swatch cssVar="--color-ink-muted" label="Ink Muted" token="text-ink-muted" />
            </div>
          </SubSection>

          <SubSection label="Brand Blue">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              <Swatch cssVar="--color-brand" label="Brand" token="bg-brand" />
              <Swatch cssVar="--color-brand-hover" label="Brand Hover" token="bg-brand-hover" />
              <Swatch cssVar="--color-brand-active" label="Brand Active" token="bg-brand-active" />
              <Swatch cssVar="--color-brand-soft" label="Brand Soft" token="bg-brand-soft" />
              <Swatch
                cssVar="--color-brand-soft-border"
                label="Soft Border"
                token="border-brand-soft-border"
              />
            </div>
          </SubSection>

          <SubSection label="Functional States">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              <Swatch cssVar="--color-success" label="Success" token="text-success" />
              <Swatch cssVar="--color-success-bg" label="Success Bg" token="bg-success-bg" />
              <Swatch cssVar="--color-warning" label="Warning" token="text-warning" />
              <Swatch cssVar="--color-warning-bg" label="Warning Bg" token="bg-warning-bg" />
              <Swatch cssVar="--color-danger" label="Danger" token="text-danger" />
              <Swatch cssVar="--color-danger-bg" label="Danger Bg" token="bg-danger-bg" />
            </div>
          </SubSection>
        </Section>

        {/* BUTTONS */}
        <Section id="buttons" label="Buttons">
          <div className="space-y-10">
            <SubSection label="Primary - brand action">
              <div className="glass-panel flex flex-wrap items-center gap-4 p-8">
                <button type="button" className="btn-primary">
                  Book a demo
                </button>
                <button type="button" className="btn-primary">
                  Open workspace
                  <ArrowRight className="size-3" />
                </button>
                <button
                  type="button"
                  className="btn-primary opacity-40 cursor-not-allowed"
                  disabled
                >
                  Disabled
                </button>
              </div>
            </SubSection>

            <SubSection label="Secondary - frosted white">
              <div className="glass-panel flex flex-wrap items-center gap-4 p-8">
                <button type="button" className="btn-secondary">
                  Product
                </button>
                <button type="button" className="btn-secondary">
                  Analytics
                  <ArrowRight className="size-3" />
                </button>
                <button
                  type="button"
                  className="btn-secondary opacity-40 cursor-not-allowed"
                  disabled
                >
                  Disabled
                </button>
              </div>
            </SubSection>

            <SubSection label="Ghost - quiet navigation">
              <div className="glass-panel flex flex-wrap items-center gap-4 p-8">
                <button type="button" className="btn-ghost">
                  Product
                </button>
                <button type="button" className="btn-ghost">
                  Contact
                </button>
                <button type="button" className="btn-ghost opacity-40 cursor-not-allowed" disabled>
                  Disabled
                </button>
              </div>
            </SubSection>

            <SubSection label="Scale - size variants">
              <div className="glass-panel space-y-6 p-8">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-utility text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted w-full sm:w-24 shrink-0">
                    Primary
                  </span>
                  <button type="button" className="btn-primary btn-as-sm">
                    Small
                  </button>
                  <button type="button" className="btn-primary">
                    Default
                  </button>
                  <button type="button" className="btn-primary btn-as-lg">
                    Large
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-utility text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted w-full sm:w-24 shrink-0">
                    Secondary
                  </span>
                  <button type="button" className="btn-secondary btn-as-sm">
                    Small
                  </button>
                  <button type="button" className="btn-secondary">
                    Default
                  </button>
                  <button type="button" className="btn-secondary btn-as-lg">
                    Large
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-utility text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted w-full sm:w-24 shrink-0">
                    Ghost
                  </span>
                  <button type="button" className="btn-ghost btn-as-sm">
                    Small
                  </button>
                  <button type="button" className="btn-ghost">
                    Default
                  </button>
                  <button type="button" className="btn-ghost btn-as-lg">
                    Large
                  </button>
                </div>
              </div>
            </SubSection>
          </div>
        </Section>

        {/* INPUTS & CHIPS */}
        <Section id="inputs" label="Inputs & Chips">
          <SubSection label="Text Input">
            <div className="glass-panel grid gap-6 p-8 sm:grid-cols-2">
              <div className="space-y-2">
                <label
                  htmlFor="design-system-input-default"
                  className="font-utility text-[12px] uppercase tracking-[0.12em] text-ink-soft"
                >
                  Default
                </label>
                <input
                  id="design-system-input-default"
                  type="text"
                  className="input-brand"
                  placeholder="Enter something..."
                />
              </div>
              <div className="space-y-2">
                <label
                  htmlFor="design-system-input-value"
                  className="font-utility text-[12px] uppercase tracking-[0.12em] text-ink-soft"
                >
                  With value
                </label>
                <input
                  id="design-system-input-value"
                  type="text"
                  className="input-brand"
                  defaultValue="Manufacturing line 7"
                />
              </div>
              <div className="space-y-2">
                <label
                  htmlFor="design-system-input-success"
                  className="font-utility text-[12px] uppercase tracking-[0.12em] text-success"
                >
                  Success state
                </label>
                <input
                  id="design-system-input-success"
                  type="text"
                  className="input-brand border-success focus:border-success"
                  defaultValue="Validated input"
                />
              </div>
              <div className="space-y-2">
                <label
                  htmlFor="design-system-input-error"
                  className="font-utility text-[12px] uppercase tracking-[0.12em] text-danger"
                >
                  Error state
                </label>
                <input
                  id="design-system-input-error"
                  type="text"
                  className="input-brand border-danger focus:border-danger"
                  defaultValue="Invalid value"
                />
              </div>
            </div>
          </SubSection>

          <SubSection label="Chips / Tags">
            <div className="glass-panel flex flex-wrap gap-3 p-8">
              <div className="chip">Default</div>
              <div className="chip">
                <Info className="size-3" />
                With icon
              </div>
              <div className="chip-active">Active chip</div>
              <div className="chip-active">
                <Check className="size-3" />
                Selected
              </div>
              <div className="chip">Manufacturing</div>
              <div className="chip">Logistics</div>
              <div className="chip-active">Operations</div>
              <div className="chip">Analytics</div>
            </div>
          </SubSection>

          <SubSection label="Status indicators">
            <div className="glass-panel flex flex-wrap gap-3 p-8">
              <div className="inline-flex items-center gap-1.5 rounded-sm border border-success/20 bg-success-bg px-2.5 py-1 font-utility text-[12px] uppercase tracking-[0.12em] text-success">
                <Check className="size-3" />
                Success
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-sm border border-warning/20 bg-warning-bg px-2.5 py-1 font-utility text-[12px] uppercase tracking-[0.12em] text-warning">
                <TriangleAlert className="size-3" />
                Warning
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-sm border border-danger/20 bg-danger-bg px-2.5 py-1 font-utility text-[12px] uppercase tracking-[0.12em] text-danger">
                <Info className="size-3" />
                Error
              </div>
            </div>
          </SubSection>
        </Section>

        {/* CARDS */}
        <Section id="cards" label="Cards">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {/* Surface card */}
            <div className="surface-card p-6 space-y-4">
              <div className="chip-active">
                <Zap className="size-3" />
                Live
              </div>
              <div className="space-y-1">
                <h3 className="font-body text-xl font-semibold tracking-tight text-ink">
                  No-touch rate
                </h3>
                <p className="font-display text-[64px] font-medium leading-none text-ink">
                  90<span className="text-[44px] text-ink">%</span>
                </p>
              </div>
              <p className="text-base text-ink-soft leading-relaxed">
                High-confidence workflows move without having to touch every record.
              </p>
              <div className="h-px bg-line-soft" />
              <div className="flex justify-between">
                <span className="font-utility text-[12px] uppercase tracking-widest text-ink-muted">
                  Updated 2 min ago
                </span>
                <button
                  type="button"
                  className="font-utility text-[12px] uppercase tracking-widest text-brand hover:text-brand-hover transition-colors duration-120"
                >
                  View -&gt;
                </button>
              </div>
            </div>

            {/* Metric card */}
            <div className="surface-card p-6 space-y-4 relative overflow-hidden">
              <div className="chip">Measurable impact</div>
              <div className="space-y-1">
                <h3 className="font-body text-xl font-semibold tracking-tight text-ink">
                  Throughput
                </h3>
                <p className="font-display text-[64px] font-medium leading-none text-ink">
                  5<span className="text-[44px] text-ink">x</span>
                </p>
              </div>
              <p className="text-base text-ink-soft leading-relaxed">
                A compact metric card style inspired by the reference page.
              </p>
              <div className="h-px bg-line-soft" />
              <div className="flex items-center gap-2">
                <Check className="size-3.5 text-success" />
                <span className="font-utility text-[12px] uppercase tracking-widest text-success">
                  On target
                </span>
              </div>
            </div>

            {/* CTA card */}
            <div className="glass-panel p-6 space-y-6 relative overflow-hidden">
              <div className="space-y-2">
                <p className="font-body text-base text-ink-soft">Numbers,</p>
                <p className="font-display font-semibold text-[36px] leading-none text-brand">
                  not promises
                </p>
              </div>
              <button type="button" className="btn-secondary">
                View analytics
                <ArrowRight className="size-3" />
              </button>
            </div>
          </div>

          {/* Surface styles reference */}
          <div className="grid gap-4 sm:grid-cols-3 mt-6">
            <div className="surface-card p-5 text-center">
              <p className="font-utility text-[12px] uppercase tracking-[0.12em] text-ink-muted mb-1">
                surface-card
              </p>
              <p className="font-utility text-[12px] text-ink-muted/60">
                bg-white/70 / border-white/70 / blur / shadow-card
              </p>
            </div>
            <div className="surface-soft p-5 text-center">
              <p className="font-utility text-[12px] uppercase tracking-[0.12em] text-ink-muted mb-1">
                surface-soft
              </p>
              <p className="font-utility text-[12px] text-ink-muted/60">
                bg-surface-2/70 / border-line-soft / blur
              </p>
            </div>
            <div className="glass-panel p-5 text-center">
              <p className="font-utility text-[12px] uppercase tracking-[0.12em] text-brand mb-1">
                glass-panel
              </p>
              <p className="font-utility text-[12px] text-brand/60">
                bg-white/68 / border-white/70 / shadow-soft
              </p>
            </div>
          </div>
        </Section>

        {/* SIDEBAR */}
        <Section id="sidebar" label="Sidebar">
          <SubSection label="Floating Glass Overlay">
            <p className="font-body text-base leading-relaxed text-ink-soft">
              The sidebar is a fixed glassmorphic panel that floats over the canvas rather than
              pushing content. Opening it shows a soft blurred backdrop; closing it removes it from
              the DOM entirely, leaving the full canvas to the user.
            </p>
          </SubSection>
          <SubSection label="Usage Notes">
            <div className="glass-panel space-y-0.5 p-6">
              <SpecRow label="Composition" value="SidebarProvider + Sidebar + SidebarInset" />
              <SpecRow label="Collapse mode" value="offcanvas - slides fully off-screen" />
              <SpecRow label="Default open" value="false - canvas-first on load" />
              <SpecRow label="Toggle" value="SidebarTrigger (top-left) or cmd+b / ctrl+b" />
              <SpecRow label="Profile slot" value="SidebarUserProfile in SidebarFooter" />
              <SpecRow
                label="Search"
                value="TopbarSearch in app shell header - visible prop toggles it"
              />
            </div>
          </SubSection>
        </Section>

        {/* ELEVATION */}
        <Section id="elevation" label="Elevation">
          <SubSection label="Shadows">
            <div className="glass-panel grid grid-cols-1 gap-6 p-6 sm:grid-cols-3 sm:p-8">
              <ShadowCard label="shadow-soft" className="shadow-soft" />
              <ShadowCard label="shadow-card" className="shadow-card" />
              <ShadowCard label="shadow-glow" className="shadow-glow" />
            </div>
            <div className="space-y-0.5">
              <SpecRow
                label="shadow-soft"
                value="0 1px 2px rgba(35,35,38,0.04) / 0 8px 20px rgba(35,35,38,0.04)"
              />
              <SpecRow
                label="shadow-card"
                value="0 1px 2px rgba(35,35,38,0.05) / 0 18px 48px rgba(35,35,38,0.07)"
              />
              <SpecRow label="shadow-glow" value="brand ring 0.14 / blue ambient 0.12" />
            </div>
          </SubSection>

          <SubSection label="Border Radius Scale">
            <div className="glass-panel flex flex-wrap items-end gap-8 p-8">
              <RadiusTile label="rounded-xs" px="3px" className="rounded-xs" />
              <RadiusTile label="rounded-sm" px="5px" className="rounded-sm" />
              <RadiusTile label="rounded-md" px="7px" className="rounded-md" />
              <RadiusTile label="rounded-lg" px="10px" className="rounded-lg" />
              <RadiusTile label="rounded-xl" px="14px" className="rounded-xl" />
              <RadiusTile label="rounded-pill" px="9999px" className="rounded-pill w-32" />
            </div>
            <div className="space-y-0.5">
              <SpecRow label="xs" value="3px - tiny affordances and row hovers" />
              <SpecRow label="sm" value="5px - chips and compact controls" />
              <SpecRow label="md" value="7px - buttons and inputs" />
              <SpecRow label="lg" value="10px - cards and glass panels" />
              <SpecRow label="xl" value="14px - modals and large containers" />
              <SpecRow label="pill" value="9999px - rare status dots or counters" />
            </div>
          </SubSection>
        </Section>

        {/* MOTION */}
        <Section id="motion" label="Motion">
          <div className="glass-panel grid gap-4 p-8 sm:grid-cols-2">
            <div className="space-y-0">
              <p className="font-utility text-[12px] uppercase tracking-[0.14em] text-ink-muted mb-4">
                Timing
              </p>
              <SpecRow label="Hover" value="160ms" />
              <SpecRow label="Focus / Press" value="120ms" />
              <SpecRow label="Modal / Panel open" value="220ms" />
              <SpecRow label="Page section reveal" value="280ms" />
            </div>
            <div className="space-y-0">
              <p className="font-utility text-[12px] uppercase tracking-[0.14em] text-ink-muted mb-4">
                Easing
              </p>
              <SpecRow label="Default easing" value="cubic-bezier(0.22, 1, 0.36, 1)" />
              <SpecRow label="Button lift" value="translateY(-1px)" />
              <SpecRow label="Card lift" value="translateY(-2px) - rare" />
              <SpecRow label="Modal enter" value="fade + y shift 8px" />
            </div>
          </div>

          {/* Live motion demo */}
          <SubSection label="Live Examples">
            <div className="glass-panel flex flex-wrap items-center gap-6 p-8">
              <div className="space-y-2 text-center">
                <button
                  type="button"
                  className="btn-primary block"
                  style={{
                    transition: "all 160ms cubic-bezier(0.22,1,0.36,1)",
                  }}
                >
                  Hover me
                </button>
                <p className="font-utility text-[12px] text-ink-muted">160ms ease-out</p>
              </div>
              <div className="space-y-2 text-center">
                <button
                  type="button"
                  className="btn-secondary block"
                  style={{
                    transition: "all 160ms cubic-bezier(0.22,1,0.36,1)",
                  }}
                >
                  Hover me
                </button>
                <p className="font-utility text-[12px] text-ink-muted">Soft lift</p>
              </div>
              <div className="space-y-2 text-center">
                <div className="surface-card px-5 py-4 transition-all duration-160 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:shadow-card cursor-default">
                  <p className="font-utility text-[12px] uppercase tracking-widest text-ink-muted">
                    Card hover
                  </p>
                </div>
                <p className="font-utility text-[12px] text-ink-muted">Barely moves</p>
              </div>
            </div>
          </SubSection>
        </Section>

        {/* Footer */}
        <footer className="border-t border-line-soft pt-10 pb-4">
          <div className="flex items-center justify-between">
            <p className="font-utility text-[12px] uppercase tracking-[0.12em] text-ink-muted">
              Parity Design System
            </p>
            <p className="font-utility text-[12px] text-ink-muted/60">
              Clean foundations / Product polish / Premium software
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
