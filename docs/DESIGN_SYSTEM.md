# Parity Design System

This document serves as the canonical reference for LLMs implementing the Parity UI. It defines the foundational design tokens, component recipes, and visual rules that should be consistently applied throughout the frontend codebase (e.g., `frontend/src/styles/globals.css`).

> **Instruction for AI Agents:** Do not invent new colors, corners, shadows, fonts, motion, density, or component treatments. Use the exact tokens, recipes, and constraints provided below unless a human explicitly overrides this system.

## 1. Design Intent

- **Core mood:** A crisp light-mode system with clean foundations, product polish, and premium software feel.
- **Visual tension:** Thin dividers and restrained glass surfaces contrasted against bold brand actions.
- **Intensity rule:** Interface should remain mostly calm with light backgrounds; reserve visual intensity for brand blue primary CTAs and use blue strictly for proof points.
- **Vibe check:** The system should feel premium, crisp, confident, and polished. It should NOT feel cluttered, heavy, or overly colorful.

## 2. Fonts

| Role | Font Family | Primary Use Cases | Avoid Using For |
| --- | --- | --- | --- |
| Display | Space Grotesk | Hero headings, prominent metrics, editorial emphasis | Long paragraphs |
| UI and Body | Inter | Body copy, forms, product UI, standard text | Brand emphasis |
| Mono/Utility | IBM Plex Mono | Navigation, actions, eyebrows, metadata | Long prose |

**Implementation Font Stacks:**
```css
--font-display: "Space Grotesk", sans-serif;
--font-sans: "Inter", sans-serif;
--font-mono: "IBM Plex Mono", monospace;
```

**Typography Scale:**

| Role/Token | Font | Size | Line Height | Weight | Tracking | Typical Use |
| --- | --- | ---: | ---: | ---: | --- | --- |
| Display XL | Space Grotesk | 88px | 0.96 | 700 | normal | Hero word or statement |
| Display L | Space Grotesk | 72px | 0.98 | 700 | normal | Page titles |
| Display M | Space Grotesk | 56px | 1.02 | 600 | normal | Product surfaces |
| Display S | Space Grotesk | 44px | 1.08 | 600 | normal | Interface detail |
| Title XL | Inter | 40px | 1.10 | 700 | normal | Major page section |
| Title L | Inter | 32px | 1.15 | 700 | normal | Section title |
| Title M | Inter | 24px | 1.25 | 600 | normal | Small section title |
| Title S | Inter | 20px | 1.30 | 600 | normal | Subsection title |
| Body L | Inter | 20px | 1.50 | 400 | normal | Large paragraph |
| Body M | Inter | 18px | 1.55 | 400 | normal | Default body |
| Body S | Inter | 16px | 1.60 | 400 | normal | Small body |
| Caption | Inter | 15px | 1.50 | 400 | normal | Supporting copy |
| Label | Inter | 14px | 1.40 | 500 | normal | Form or compact label |
| Action | IBM Plex Mono | 15px | 1.20 | 600 | 0.08em | Actions |
| Navigation | IBM Plex Mono| 13px | 1.20 | 600 | 0.08em | Nav links |
| Eyebrow | IBM Plex Mono| 11px | 1.20 | 600 | 0.10em | Small tags, eyebrow labels |

## 3. Colors

**Neutral Surfaces:**
| Logical Token | Utility Class | Hex Value | Primary Use Case |
| --- | --- | --- | --- |
| Canvas | `bg-canvas` | `#FBFBFA` | Base page background |
| Surface 1 | `bg-surface-1` | `#FFFFFF` | Secondary panels, inputs |
| Surface 2 | `bg-surface-2` | `#F4F3F1` | Soft secondary surfaces |
| Surface Card | `bg-surface-card` | `#FFFFFF` | Cards, raised surfaces |
| Line Soft | `border-line-soft` | `#E7E5E1` | Default thin dividers |

**Ink / Text:**
| Logical Token | Utility Class | Hex Value | Primary Use Case |
| --- | --- | --- | --- |
| Ink | `text-ink` | `#232326` | Primary high-contrast text |
| Ink Soft | `text-ink-soft` | `#8F8F94` | Secondary text |
| Ink Muted | `text-ink-muted` | `#B3B3B7` | Muted supporting text |

**Accent Blue:**
| Logical Token | Utility Class | Hex Value | Primary Use Case |
| --- | --- | --- | --- |
| Brand | `bg-brand`, `text-brand` | `#2238CC` | Primary brand color, proof points |
| Brand Hover | `bg-brand-hover` | `#3A52E0` | Brand hover state |
| Brand Active | `bg-brand-active` | `#0F22B0` | Brand active state |
| Brand Soft | `bg-brand-soft` | `#ECEFFD` | Soft brand backgrounds |
| Soft Border | `border-brand-soft-border` | `#BEC8FA` | Soft brand borders |

**Functional States:**
| Logical Token | Utility Class | Hex Value | Primary Use Case |
| --- | --- | --- | --- |
| Success | `text-success` | `#197A55` | Success text/icons |
| Success Bg | `bg-success-bg` | `#EDF8F2` | Success background |
| Warning | `text-warning` | `#9A6818` | Warning text/icons |
| Warning Bg | `bg-warning-bg` | `#FFF6E8` | Warning background |
| Danger | `text-danger` | `#B42318` | Error text/icons |
| Danger Bg | `bg-danger-bg` | `#FFF0EF` | Error background |

## 4. Gradients and Texture

- **Page-level:** Solid canvas (`#FBFBFA`).
- **Gradients:** Not heavily used; flat colors are preferred for a crisp look.
- **Glass / Blurs:** Heavily used for panels.
  - **surface-card:** `bg-white/70`, `border-white/70`, `blur`, `shadow-card`
  - **surface-soft:** `bg-surface-2/70`, `border-line-soft`, `blur`
  - **glass-panel:** `bg-white/68`, `border-white/70`, `shadow-soft`

## 5. Radius (Corners)

| Token | Utility Class | Pixel Value | Typical Use Case |
| --- | --- | ---: | --- |
| xs | `rounded-xs` | 3px | Tiny affordances and row hovers |
| sm | `rounded-sm` | 5px | Chips and compact controls |
| md | `rounded-md` | 7px | Buttons and inputs |
| lg | `rounded-lg` | 10px | Cards and glass panels |
| xl | `rounded-xl` | 14px | Modals and large containers |
| pill | `rounded-pill` | 9999px | Rare status dots or counters |

## 6. Shadows and Elevation

| Level/Token | CSS Box-Shadow Value | Typical Use Case |
| --- | --- | --- |
| Soft | `0 1px 2px rgba(35,35,38,0.04) / 0 8px 20px rgba(35,35,38,0.04)` | Secondary panels, glass panels |
| Card | `0 1px 2px rgba(35,35,38,0.05) / 0 18px 48px rgba(35,35,38,0.07)` | Surface cards |
| Glow | `brand ring 0.14 / blue ambient 0.12` | Active brand elements (shadow-glow) |

## 7. Spacing and Layout Rhythm

- Base unit: 4px grid (standard Tailwind)
- Standard panel padding: `p-8` (32px) or `p-6` (24px)
- Top-level page section spacing: `space-y-24` (96px)
- Max Page Width: `max-w-7xl` for standalone marketing-style pages.
- **Sidebar app shells:** Put `mx-auto max-w-*` on the **inner** content column inside `SidebarInset`, not on a wrapper that spans the full inset. That keeps the top bar edge-to-edge and left-aligned while the article column stays centered. The design system page uses `max-w-5xl` for the main column as a reference.

## 8. Application shell (Sidebar)

The stack ships a composable application sidebar aligned with this system (shadcn-style API, project tokens). Use it for persistent navigation and split-pane layouts.

**Source files:**

| Role | Path |
| --- | --- |
| Sidebar primitives | `frontend/src/components/ui/sidebar.tsx` |
| Optional reference composition | `frontend/src/components/layout/app-sidebar-sample.tsx` |
| Theme variables | `frontend/src/styles/globals.css` (`:root` / `.dark` and `@theme` sidebar color bridges) |
| Live integration example | `frontend/src/pages/design-system-page.tsx` |

**Composition (typical shell):**

```text
SidebarProvider
├── Sidebar
│   ├── SidebarHeader
│   ├── SidebarContent (groups + menus)
│   ├── SidebarFooter
│   └── SidebarRail (optional toggle affordance)
└── SidebarInset (main column: header + scrollable content)
```

Export surface includes `SidebarTrigger`, `SidebarMenu`, `SidebarMenuButton`, `SidebarGroup`, nested menu pieces, and `useSidebar` for imperative control.

**CSS variables (semantic mapping):**

| Variable | Role |
| --- | --- |
| `--sidebar` | Sidebar surface (aligned with canvas / chrome) |
| `--sidebar-foreground` | Primary text on the sidebar |
| `--sidebar-primary` | Active row / strong emphasis (brand-aligned, not shadcn “primary” ink) |
| `--sidebar-primary-foreground` | Text on primary emphasis |
| `--sidebar-accent` | Hover / soft row fill |
| `--sidebar-accent-foreground` | Text on accent rows |
| `--sidebar-border` | Dividers |
| `--sidebar-ring` | Focus ring tint |

Tailwind exposes these as `bg-sidebar`, `text-sidebar-foreground`, `border-sidebar-border`, etc., via the `@theme` bridge in `globals.css`.

**Defaults baked into the primitive:** width tokens `--sidebar-width` (17rem) and `--sidebar-width-mobile` (18rem). Override via `SidebarProvider` `style` when an app needs different widths.

**Interaction preferences:**

- Toggle shortcut: **⌘B** (macOS) / **Ctrl+B** (Windows), handled by `SidebarProvider`.
- Collapsible modes on `Sidebar`: `offcanvas` or `none`. Use the project `AppShellSidebar` for the persistent ribbon-to-panel behavior in the main shell.
- On narrow viewports the primitive behaves as an overlay drawer; desktop uses the same floating offcanvas model. The main app shell owns the animated ribbon-to-panel pattern.
- **Page shell:** wrap the route in `SidebarProvider` with **`h-svh overflow-hidden`** so the sidebar column stays full viewport height; give **`SidebarInset`** **`overflow-y-auto`** so only the main column scrolls.

**Motion and labels:** Sidebar width animates over ~200ms. Header, footer, and scroll regions inside the sidebar use **horizontal overflow clipping** so labels never bleed past the rail during the transition. Secondary labels that hide when collapsed should avoid snapping from `hidden` to visible at the start of expand (that causes jitter next to a narrow rail). Prefer **opacity with a short delay** on expand so text fades in after the rail has mostly opened; collapse can stay immediate.

**Typography:** Sidebar nav rows follow **Navigation** mono rules (13px, semibold, uppercase tracking) via `SidebarMenuButton` styling.

**Companion primitives added for composition:** `frontend/src/components/ui/separator.tsx`, `frontend/src/components/ui/skeleton.tsx`.

## 9. Core Component Recipes

### Buttons
- **Primary:** Bold brand actions (`bg-brand`, white text). Sizes: Default, Small (`btn-as-sm`), Large (`btn-as-lg`).
- **Secondary:** Frosted white (`bg-white` with soft border/shadow).
- **Ghost:** Quiet navigation. Transparent base, soft lift on hover.

### Inputs & Forms
- **Border Radius:** `md` (7px).
- **Border:** `1px solid line-soft`
- **States:** Focus rings use success/danger borders if validation applies.
- **Labels:** Mono uppercase labels (`font-utility text-[12px] uppercase tracking-[0.12em] text-ink-soft`).

### Cards & Panels
- **Surface Card:** `bg-white/70`, `border-white/70`, blurred background, `shadow-card`, `rounded-lg` (10px).
- **Surface Soft:** `bg-surface-2/70`, `border-line-soft`, blurred background.
- **Glass Panel:** `bg-white/68`, `border-white/70`, `shadow-soft`.

### Chips / Badges
- **Shape:** Compact, `rounded-sm` (5px) or pills.
- **Typography:** Utility Mono, uppercase, wide tracking.
- **Status Chips:** Distinct success, warning, danger variants with corresponding background, border, and text colors.

### Sidebar (application shell)
- **See:** Section 8 for composition, tokens, keyboard shortcut, layout rules, and motion notes.
- **Recipe summary:** `SidebarProvider` + `Sidebar` + `SidebarInset`; navigation rows use mono navigation typography; brand-aligned active state via sidebar primary tokens.

## 10. Motion and Animation

- **Hover Duration:** 160ms
- **Focus / Press Duration:** 120ms
- **Modal / Panel Open:** 220ms
- **Page Section Reveal:** 280ms
- **Default Easing:** `cubic-bezier(0.22, 1, 0.36, 1)`
- **Button Lift:** `translateY(-1px)`
- **Card Lift:** `translateY(-2px)` (rare, bare minimum movement)
- **Modal Enter:** Fade + Y shift 8px.
- **Motion Rules:** Keep it snappy and minimal. Cards barely move. Easing is `ease-out` based.

## 11. Signature Patterns & Recipes

- **Metric Card:**
  - Eyebrow chip (e.g. "Live")
  - Metric title (Body XL semi-bold)
  - Big metric (Display font, huge size, small unit)
  - Muted description text
  - Soft line divider (`h-px bg-line-soft`)
  - Status or timestamp footer
- **Glass Sections:**
  - Using frosted containers (`glass-panel`) extensively to create layers over the `canvas` background.

## 12. Do's and Don'ts

**DO:**
- Use thin dividers (`h-px bg-line-soft`) to separate content elegantly.
- Stick to the designated typography roles (Space Grotesk for metrics/headers, Inter for body, IBM Plex Mono for UI utility labels).
- Use glass and blurred surfaces to create a premium, deep feel.

**DO NOT:**
- Do not add arbitrary drop shadows. Stick to the refined `shadow-soft` and `shadow-card`.
- Do not mix colors heavily. Keep it monochrome (ink/canvas) and use brand blue strictly for accents.
- Do not over-animate. Minimal 160ms transitions with a very subtle 1px or 2px lift are the limit.
