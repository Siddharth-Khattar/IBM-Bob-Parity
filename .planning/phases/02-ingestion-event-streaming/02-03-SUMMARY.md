---
phase: 2
plan: "02-03"
subsystem: frontend
tags: [sse, react, onboarding, scan-progress, depth-presets, reconnection]
dependency_graph:
  requires: ["02-02"]
  provides: ["scan-progress-ui", "depth-preset-selector", "sse-hook", "completion-summary"]
  affects: ["onboarding-page", "scan-api-adapter"]
tech_stack:
  added: ["EventSource (native browser API)"]
  patterns: ["useScanStream SSE hook", "sessionStorage reconnection", "AnimatePresence view transitions"]
key_files:
  created:
    - frontend/src/hooks/use-scan-stream.ts
    - frontend/src/components/onboarding/depth-preset-chips.tsx
    - frontend/src/components/onboarding/scan-progress-grid.tsx
    - frontend/src/components/onboarding/scan-completion-summary.tsx
  modified:
    - frontend/src/api/scans.ts
    - frontend/src/pages/onboarding-page.tsx
    - frontend/src/components/onboarding/repo-url-input.tsx
decisions:
  - "ARIA radiogroup pattern with biome-ignore suppression for custom chip buttons (D-01)"
  - "Completion state hydrated from snapshot OR live SSE (D-21 dual-path)"
  - "View mode derived from isScanning + scanStatus + snapshotCompletion state"
metrics:
  duration_minutes: 7
  completed: "2026-05-16T21:47:00Z"
---

# Phase 2 Plan 03: Frontend Depth Chips, SSE Hook, Progress View, and Completion Summary

Complete user-facing scan experience: depth preset chips, native EventSource hook with reconnection, animated per-source-type progress grid, and post-scan completion summary with Retry Failed and Explore Repository CTAs.

## Commits

| Task | Commit | Description |
|------|--------|-------------|
| 2 | c114556 | useScanStream hook with SSE and sessionStorage reconnect |
| 1 | 75dc0e2 | DepthPresetChips, ScanProgressGrid, ScanCompletionSummary components |
| 3 | ce58ae1 | Wire onboarding page with full Phase 2 UX integration |

## What Was Built

### useScanStream Hook (OBS-01, OBS-04, D-20)
- Native EventSource with `withCredentials: true` for session cookie
- Handles `source_fetching`, `source_complete`, `source_failed`, `scan_complete`, `heartbeat` events
- Persists `lastEventId` and `scanId` to sessionStorage for page-reload reconnect
- On `scan_complete`: clears storage, closes EventSource
- On `onerror`: logs warning, does NOT close (allows browser auto-reconnect with Last-Event-ID)
- Exports `getStoredScanSession()` for on-mount detection

### DepthPresetChips (D-01, D-04)
- Quick/Standard/Deep chip selector with `role="radiogroup"` accessibility
- Arrow key cycling via `onKeyDown` on container
- Selected state uses `bg-brand` (design system CTA rule)
- Exact copy from UI-SPEC copywriting contract

### ScanProgressGrid (D-14, D-16)
- Grid layout matching `source-type-grid.tsx` responsive columns
- Four card states: waiting (opacity-50), fetching (brand-soft + animated ring + Loader2), done (success-bg + CheckCircle2), failed (danger-bg + AlertTriangle)
- Artifact counts with correct format per state
- Error message truncation at 40 chars with ellipsis
- `aria-live="polite"` on count containers

### ScanCompletionSummary (D-15, D-07)
- Display S metric with staggered reveal animation
- Stat line showing succeeded/failed counts
- Failed source type chips for PARTIAL status
- Retry Failed button (secondary variant, `aria-label="Retry failed source types"`)
- Explore Repository CTA (full-width, `bg-brand`, links to `/repos/{repositoryId}`)
- Background color adapts: `bg-success-bg` for completed, `bg-warning-bg` for partial, `bg-danger-bg` for failed

### Onboarding Page Integration
- Three view modes (form/progress/complete) via AnimatePresence
- On mount: restores active scan from sessionStorage, fetches snapshot for state hydration
- D-21: if scan completed while away, shows completion summary directly
- Reconnect notice auto-dismisses after 3s
- 409 conflict error inline banner
- Retry Failed calls `retryFailedScan(activeScanId)` (D-07: same scan row, no new scan)
- URL input disabled during active scan
- Scan history hidden during active or completed scan
- `depth_preset` passed to `createScan` (D-19)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] RepoUrlInput missing disabled prop**
- **Found during:** Task 3
- **Issue:** Plan required `disabled={isScanning}` on RepoUrlInput, but the component's props type didn't include `disabled`
- **Fix:** Added `disabled?: boolean` prop to `RepoUrlInputProps` and wired to the `<Input>` element
- **Files modified:** `frontend/src/components/onboarding/repo-url-input.tsx`
- **Commit:** ce58ae1

**2. [Rule 3 - Blocking] Biome useSemanticElements lint error on role="radio"**
- **Found during:** Task 1
- **Issue:** Biome's `useSemanticElements` rule flagged `role="radio"` on `<button>` elements
- **Fix:** Added `biome-ignore` suppression with explanation (ARIA radiogroup pattern required by D-01 design spec)
- **Files modified:** `frontend/src/components/onboarding/depth-preset-chips.tsx`
- **Commit:** 75dc0e2

## Verification

- [x] `cd frontend && make typecheck` passes with zero errors
- [x] `cd frontend && make lint` passes with zero Biome errors
- [x] `cd frontend && make build` succeeds (production build: 408 kB index bundle)
- [x] All tests pass (16 tests across 2 test files)

## Self-Check: PASSED
