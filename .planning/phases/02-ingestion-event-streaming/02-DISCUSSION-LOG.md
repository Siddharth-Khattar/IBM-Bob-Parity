# Phase 2: Ingestion & Event Streaming - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md - this log preserves the alternatives considered.

**Date:** 2026-05-16
**Phase:** 02-Ingestion & Event Streaming
**Areas discussed:** Scan Depth Configuration, Error Resilience, SSE Event Granularity, Progress UX, Scan Execution Model, Concurrent vs Sequential Fetching, Reconnection UX

---

## Scan Depth Configuration

### Q1: How should users configure scan depth?

| Option | Description | Selected |
|--------|-------------|----------|
| Hidden advanced toggle | Default depth just works. Expandable 'Advanced' section reveals depth sliders/inputs. | |
| Visible presets | 2-3 presets like Quick/Standard/Deep as selectable chips alongside Start Scan. | ✓ |
| You decide | Let Claude pick the best UX approach. | |

**User's choice:** Visible presets
**Notes:** None

### Q2: Global or per-source-type depth?

| Option | Description | Selected |
|--------|-------------|----------|
| Global depth preset | One preset controls all source types. | ✓ |
| Per-source-type depth | Each source type card gets its own depth control. | |

**User's choice:** Global depth preset
**Notes:** None

### Q3: What should 'Deep' preset fetch?

| Option | Description | Selected |
|--------|-------------|----------|
| All available artifacts | Fetch everything the API returns. | |
| Capped at 100 PRs / 150 commits | Generous but capped to prevent overload. | ✓ |
| You decide | Let Claude pick reasonable caps. | |

**User's choice:** Capped at 100 PRs / 150 commits
**Notes:** None

### Q4: Where should depth presets appear?

| Option | Description | Selected |
|--------|-------------|----------|
| Above source cards | Depth presets as chips above the source-type grid. | |
| Below source cards, above Start Scan | Source types first, then depth presets as a secondary row. | ✓ |
| Inline with Start Scan button | Depth presets on the same row as Start Scan. | |

**User's choice:** Below source cards, above Start Scan
**Notes:** None

---

## Error Resilience

### Q1: What happens when a source-type fetch fails?

| Option | Description | Selected |
|--------|-------------|----------|
| Skip and continue | Mark failed type, continue fetching others. | ✓ |
| Retry then skip | Retry 2-3 times with backoff, then skip. | |
| Abort entire scan | Any failure aborts. | |

**User's choice:** Skip and continue
**Notes:** None

### Q2: How should failures be communicated?

| Option | Description | Selected |
|--------|-------------|----------|
| Inline warning per source type | Warning badge on the source-type card. | ✓ |
| Summary toast at completion | Single toast listing failures after scan finishes. | |
| You decide | Let Claude pick. | |

**User's choice:** Inline warning per source type
**Notes:** None

### Q3: Retry failed types or new scan?

| Option | Description | Selected |
|--------|-------------|----------|
| Retry failed types | "Retry failed" button re-runs only failed types. | ✓ |
| New scan only | Start a fresh scan for missing types. | |

**User's choice:** Retry failed types
**Notes:** None

### Q4: Scan final status model?

| Option | Description | Selected |
|--------|-------------|----------|
| Three-state: completed / partial / failed | Extends enum with PARTIAL. | ✓ |
| Two-state: completed / failed | Any artifacts = completed, none = failed. | |

**User's choice:** Three-state
**Notes:** None

---

## SSE Event Granularity

### Q1: Event detail level?

| Option | Description | Selected |
|--------|-------------|----------|
| Per-source-type lifecycle | Events at source-type boundaries (~10-15 events). | ✓ |
| Per-artifact ticks | Event for each artifact fetched (200+ events). | |
| Lifecycle stages only | Only major milestones (~3-4 events). | |

**User's choice:** Per-source-type lifecycle
**Notes:** None

### Q2: Include artifact counts in events?

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, include counts | artifacts_fetched and artifacts_expected in each event. | ✓ |
| No, just status transitions | Qualitative progress only. | |

**User's choice:** Yes, include counts
**Notes:** None

### Q3: Event persistence for reconnection?

| Option | Description | Selected |
|--------|-------------|----------|
| Events table in PostgreSQL | Row per event with scan_id, event_id, type, JSONB payload. | ✓ |
| In-memory buffer with periodic snapshot | Events in memory, snapshots persisted periodically. | |
| You decide | Let Claude pick. | |

**User's choice:** Events table in PostgreSQL
**Notes:** None

### Q4: Heartbeat events?

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, periodic heartbeat | Lightweight heartbeat every ~15 seconds. | ✓ |
| No heartbeat | Rely on SSE EventSource reconnection. | |

**User's choice:** Yes, periodic heartbeat
**Notes:** None

---

## Progress UX

### Q1: Where should progress be displayed?

| Option | Description | Selected |
|--------|-------------|----------|
| Same page, form transitions to progress | Source-type cards transform into progress indicators. | ✓ |
| Navigate to dedicated scan page | Redirect to /scan/:id with full dashboard. | |
| Overlay/modal on current page | Modal/slide-over shows progress. | |

**User's choice:** Same page transition
**Notes:** None

### Q2: How should each card show progress?

| Option | Description | Selected |
|--------|-------------|----------|
| Card states: waiting / fetching / done / failed | Visual state transitions per card. | ✓ |
| Progress bars per card | Horizontal progress bar per card. | |
| Single overall progress bar | One bar for entire scan. | |

**User's choice:** Card states
**Notes:** None

### Q3: What happens after scan completes?

| Option | Description | Selected |
|--------|-------------|----------|
| Show summary, then CTA to dashboard | Brief summary with "View Repository" button. | ✓ |
| Auto-navigate to dashboard | Redirect immediately. | |
| Stay on progress view | Keep completed view until user navigates. | |

**User's choice:** Summary then CTA
**Notes:** None

### Q4: Show time estimates?

| Option | Description | Selected |
|--------|-------------|----------|
| Counts only, no time estimate | Artifact counts but no ETA. | ✓ |
| Show elapsed time + rough ETA | Timer with estimate. | |

**User's choice:** Counts only
**Notes:** None

---

## Scan Execution Model

### Q1: How should the scan execute in the background?

| Option | Description | Selected |
|--------|-------------|----------|
| In-process async task | asyncio task in the same FastAPI process. | ✓ |
| FastAPI BackgroundTasks | Built-in background tasks tied to response. | |
| Separate worker process | Dedicated worker with job queue. | |

**User's choice:** In-process async task
**Notes:** None

### Q2: Multiple concurrent scans?

| Option | Description | Selected |
|--------|-------------|----------|
| One active scan at a time | Only one scan per session. | ✓ |
| Multiple concurrent scans | Queue multiple scans. | |

**User's choice:** One active scan at a time
**Notes:** None

---

## Concurrent vs Sequential Fetching

### Q1: Concurrent or sequential source-type fetching?

| Option | Description | Selected |
|--------|-------------|----------|
| Sequential (current pattern) | One source type at a time. | ✓ |
| Concurrent with bounded parallelism | 2-3 source types simultaneously. | |
| You decide | Let Claude pick. | |

**User's choice:** Sequential
**Notes:** None

---

## Reconnection UX

### Q1: What happens when user returns mid-scan?

| Option | Description | Selected |
|--------|-------------|----------|
| Auto-reconnect to live progress | Detect active scan, fetch snapshot, reconnect SSE. | ✓ |
| Banner with manual reconnect | "Scan in progress" banner with click to view. | |
| Show progress on landing page | Condensed indicator on landing page. | |

**User's choice:** Auto-reconnect
**Notes:** None

### Q2: What if scan finished while user was away?

| Option | Description | Selected |
|--------|-------------|----------|
| Show completed summary directly | Display scan summary with CTA. | ✓ |
| Show landing page with updated history | Return to landing, scan appears in history. | |

**User's choice:** Show completed summary directly
**Notes:** None

---

## Claude's Discretion

No areas were deferred to Claude's discretion. All decisions were made explicitly.

## Deferred Ideas

None - discussion stayed within phase scope.
