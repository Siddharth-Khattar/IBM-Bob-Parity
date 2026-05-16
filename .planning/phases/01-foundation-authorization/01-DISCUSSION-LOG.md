# Phase 1: Foundation & Authorization - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md - this log preserves the alternatives considered.

**Date:** 2026-05-16
**Phase:** 1-Foundation & Authorization
**Areas discussed:** Repository onboarding flow, OAuth trigger and session design, Source type selection UX, Artifact content depth

---

## Repository Onboarding Flow

### Initial interaction feel

| Option | Description | Selected |
|--------|-------------|----------|
| Single input field | Paste URL, hit enter, auto-detect provider, minimal friction | ✓ |
| Guided wizard | Step-by-step: choose provider, paste URL, configure scan | |
| You decide | Implementation team picks | |

**User's choice:** Single input field
**Notes:** Compared to Vercel's import flow for reference

### Validation and feedback

| Option | Description | Selected |
|--------|-------------|----------|
| Inline real-time validation | Validate as user types/pastes, show status inline with iconography | ✓ |
| Validate on submit | Accept URL then show validation screen with results | |
| You decide | Implementation team picks | |

**User's choice:** Inline real-time validation

### Source type selection layout

| Option | Description | Selected |
|--------|-------------|----------|
| Same page, expanding section | Form expands to reveal checkboxes and Start Scan button, no navigation | ✓ |
| Slide to next panel | Transition to configuration panel, more guided feel | |
| You decide | Implementation team picks | |

**User's choice:** Same page, expanding section

### Scan history on return

| Option | Description | Selected |
|--------|-------------|----------|
| Show scan history | List previously scanned repos tied to browser session | ✓ |
| Fresh start each visit | Always start with URL input, history surfaced in Phase 5 | |
| You decide | Implementation team picks | |

**User's choice:** Show scan history

---

## OAuth Trigger and Session Design

### Private repo OAuth prompt

| Option | Description | Selected |
|--------|-------------|----------|
| Auto-detect and prompt inline | Probe URL, detect private (403/404), show inline auth prompt | ✓ |
| Try public first, fail gracefully | Attempt public access, show error state with auth button on failure | |
| You decide | Implementation team picks | |

**User's choice:** Auto-detect and prompt inline

### Post-OAuth landing

| Option | Description | Selected |
|--------|-------------|----------|
| Return to form with URL pre-filled | OAuth redirect back to form, URL preserved | |
| Return to form and auto-proceed | URL preserved, auto-advance to source selection | ✓ |
| You decide | Implementation team picks | |

**User's choice:** Return to form and auto-proceed

### OAuth scope model

| Option | Description | Selected |
|--------|-------------|----------|
| Independent per provider | Separate OAuth connection per VCS provider | ✓ |
| Unified connection hub | Settings area showing all VCS connections at once | |
| You decide | Implementation team picks | |

**User's choice:** Independent per provider

### Session strategy

| Option | Description | Selected |
|--------|-------------|----------|
| Encrypted cookie session | Encrypted httpOnly cookie, OAuth tokens server-side keyed to session ID | |
| Database-backed session | PostgreSQL session table, session cookie, OAuth tokens in DB | ✓ |
| You decide | Implementation team picks | |

**User's choice:** Database-backed session
**Notes:** Aligns with database-first durability principle from project decisions

---

## Source Type Selection UX

### Default selections

| Option | Description | Selected |
|--------|-------------|----------|
| All selected by default | All source types checked, user deselects unwanted | ✓ |
| Smart defaults based on repo | Detect available sources, pre-select common ones | |
| Nothing selected | User must explicitly choose each type | |

**User's choice:** All selected by default

### Visual presentation

| Option | Description | Selected |
|--------|-------------|----------|
| Checkbox list with descriptions | Vertical list with name and short description | |
| Icon cards with toggles | Card grid with icon, name, and toggle switch | ✓ |
| You decide | Implementation team picks | |

**User's choice:** Icon cards with toggles

### Estimated artifact counts

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, show estimates | Probe repo API for counts before scanning | ✓ |
| No, just the list | Source type toggles without counts | |
| You decide | Implementation team picks | |

**User's choice:** Yes, show estimates

### Re-configurability

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, re-configurable | Toggle source types for future scans, existing artifacts remain | ✓ |
| Locked after first scan | Fixed after first scan, remove and re-add to change | |
| You decide | Implementation team picks | |

**User's choice:** Yes, re-configurable

---

## Artifact Content Depth

### PR/MR content depth

| Option | Description | Selected |
|--------|-------------|----------|
| Full content | Title, body, diff patches, all review comments, verdicts, linked issues | ✓ |
| Metadata + body only | Title, body, status, timestamps, participants - skip diffs and comments | |
| You decide | Implementation team picks | |

**User's choice:** Full content

### Source code depth

| Option | Description | Selected |
|--------|-------------|----------|
| File tree + metadata only | Directory structure, file names, sizes, languages - no contents | ✓ |
| Tree + key file contents | Tree plus full contents of important files (configs, READMEs, etc.) | |
| Full repository clone | All file contents stored | |
| You decide | Implementation team picks | |

**User's choice:** File tree + metadata only

### Other artifact types

| Option | Description | Selected |
|--------|-------------|----------|
| Full content for all | Everything gets full content treatment | |
| Tiered by value | Issues/commits/wiki: full content. Pipelines: metadata only | ✓ |
| You decide | Implementation team picks | |

**User's choice:** Tiered by value

### Storage strategy

| Option | Description | Selected |
|--------|-------------|----------|
| JSONB payload | Common columns typed, content as JSONB blob per artifact type | ✓ |
| Fully normalized columns | Separate tables per artifact type with typed columns | |
| You decide | Implementation team picks | |

**User's choice:** JSONB payload

---

## Claude's Discretion

No areas were deferred to Claude's discretion.

## Deferred Ideas

None - discussion stayed within phase scope.
