# Source Repository Research: Institutional Memory Patterns

**Primary source repo:** https://gitlab.com/gitlab-ai-hackathon/participants/35153311  
**Repo name:** `doshikaran` / LORE, the Living Organisational Record Engine  
**Researched:** 2026-05-16  
**Default branch/ref inspected:** `main` at commit `42125ef4e7a7ab61fc929b3cc5b335ca371719ac`  
**Other public refs inspected:** tags `v1.0.0` through `v5.0.0`, branches `demo-redis-cache-auth`, `feature-add`, `lore-v2-complete`, `v3`, `v5`  
**Confidence:** HIGH for repository structure, prompt design, GitLab API artifacts, wiki contents, and file-level behavior. MEDIUM for intended runtime behavior where only prompts or README claims describe behavior. LOW for private note content because public notes endpoints returned `401 Unauthorized`.

## Executive Takeaway

LORE is a GitLab Duo Agent Platform hackathon project that treats institutional memory as an active development participant. Its strongest idea is not just extraction after merge, but a lifecycle loop: issue pre-mortems, MR conflict checks, reply-driven memory evolution, post-merge extraction, health audits, onboarding briefings, conversational retrieval, and a commit ledger. The README frames this as a system that follows work from issue to production and gets smarter with every merge, while the flow implements a triage router that dispatches issue, MR, reply, audit, onboarding, and commit contexts to specialist agents. See `README.md:21-44`, `README.md:46-105`, and `flows/flow.yml:260-293`.

For Parity-Explore, the most reusable pattern is the separation between memory extraction, memory enforcement, memory curation, memory health, and memory retrieval. LORE stores memories in GitLab wiki pages plus a "LORE Memory Bank" issue, then builds a `LORE-INDEX` mapping file paths to memory IDs. That index enables targeted lookup for changed files before doing expensive semantic reasoning. Parity should generalize this into provider-agnostic `source_artifacts`, `memory_evidence`, `memory_scope`, and indexed `memory_scope_paths` tables rather than inheriting wiki or issue-comment storage. See `AGENTS.md:31-87`, `lore-cli/lore_cli/sync.py:1-10`, `lore-cli/lore_cli/sync.py:213-231`, and `lore-cli/lore_cli/sync.py:274-295`.

LORE also exposes important pitfalls. Its demo repository contains synthetic wiki memories that cite nonexistent MRs and phantom users, while live code and issue artifacts then reason about those memories as if they are authoritative. The LORE health issue explicitly calls this out as a trust failure: source MRs `!42`, `!38`, `!45`, and `!50` do not exist in the project history, and users such as `@alice`, `@bob`, and `@charlie` are not real project members. Parity-Explore must make source backing strict, machine-checkable, and visibly degraded when source artifacts cannot be resolved. The "active by default" product decision can work only if active memories carry explicit, verifiable evidence and a visible source-health state.

## Repository Snapshot

### Purpose

LORE's stated purpose is to prevent teams from repeating forgotten technical decisions. It captures decisions from code reviews and diffs, predicts issue-level failures, checks open MRs against stored decisions, tracks sustainability estimates, enforces recurring review rules, and generates onboarding briefings. The README describes the product as a multi-agent GitLab Duo system rather than a standalone SaaS application. See `README.md:1-7`, `README.md:21-24`, and `README.md:140-155`.

### Likely Stack

The source repo uses:

- GitLab Duo Agent Platform flow definitions for the current implementation: `flows/flow.yml` and `.gitlab/duo/flows/lore.yaml`. See `flows/flow.yml:1-8` and `flows/flow.yml:571-605`.
- GitLab API tools exposed to agents: merge request reads, diffs, comments, issue reads, wiki reads, wiki search, issue search, note search, and MR search. See `flows/flow.yml:41-58`, `flows/flow.yml:73-90`, and `flows/flow.yml:137-154`.
- GitLab Wiki as the primary persisted memory store and issue comments as the fallback/write queue. See `AGENTS.md:31-34` and `flows/flow.yml:306-307`.
- A Python CLI package under `lore-cli/` for sync, validation, statistics, and dashboard generation. See `README.md:107-118` and `README.md:187-195`.
- A legacy FastAPI webhook prototype under `legacy/` using `python-gitlab`, Anthropic Claude, and wiki-backed storage. See `legacy/main.py:28-33`, `legacy/main.py:49-79`, and `legacy/core/gitlab_client.py:21-35`.
- Mermaid.js in generated dashboards for dependency graphs. See `README.md:120-128` and `lore-cli/lore_cli/dashboard.py:1-6`.
- GitLab CI for YAML validation, catalog publish, memory sync, scheduled health placeholder, and GitLab Pages dashboard publishing. See `.gitlab-ci.yml:12-16`, `.gitlab-ci.yml:24-65`, `.gitlab-ci.yml:109-119`, and `.gitlab-ci.yml:154-167`.

### Major Directories And Files Inspected

| Path | What it contributes |
|------|---------------------|
| `README.md` | Product narrative, lifecycle, mode descriptions, stack, CLI surface, dashboard claims. |
| `AGENTS.md` | Memory format, lifecycle modes, storage model, labels, code intelligence, reply protocol. |
| `flows/flow.yml` | Condensed GitLab AI Catalog flow with triage router, specialist agents, toolsets, prompts, routing. |
| `.gitlab/duo/flows/lore.yaml` | Full prompt definitions with detailed lookup sequence, output templates, and extraction phases. |
| `agents/lore-ask.yml` | Standalone conversational memory search agent. |
| `agents/lore-migrate.yml` | Cold-start historical MR import agent. |
| `lore-cli/lore_cli/sync.py` | Parser, memory-bank-to-wiki sync, index rebuild. |
| `lore-cli/lore_cli/validate.py` | Required-field checks, enum checks, dependency integrity, cycle detection. |
| `lore-cli/lore_cli/stats.py` | Aggregations by status, confidence, source type, incident type, security, paths, carbon, dependencies. |
| `lore-cli/lore_cli/dashboard.py` | HTML dashboard, Mermaid dependency graph, carbon, file coverage, security inventory, pattern rules. |
| `legacy/main.py` | Webhook event routing for MR, issue, note, and manual health triggers. |
| `legacy/agents/*.py` | Prototype implementations of extraction, guard checks, spec generation, and health audit. |
| `legacy/core/memory.py` | Wiki memory storage and file-path index mechanics. |
| `legacy/core/gitlab_client.py` | Provider client boundary over MRs, issues, notes, diffs, labels, and wiki pages. |
| `examples/sample-memories.txt` | Example memory and pattern formats used by CLI tests and dashboard generation. |
| `src/api/auth.py`, `src/api/retry.py` | Demo code intentionally violating security and retry memories. |

### Public GitLab Artifacts Inspected

- Project metadata: public project, default branch `main`, created 2026-03-17, latest activity 2026-03-25.
- Branch metadata: `main` at `42125ef4`, `demo-redis-cache-auth` at `063a1299`, `feature-add` with conflicting open MR, and catalog-related branches.
- Commit history: shows feature evolution from initial LORE flow through COMMITKEEPER, catalog sync fixes, auth demo code, and cleanup.
- Merge requests: 11 public MRs. Most product-relevant are `!10` open Redis auth caching demo, `!9` merged auth/retry helpers, `!7` stale catalog mapping fix, `!6` v3, and `!3` initial SPECFORGE/LORECAST merge.
- Issues: 9 public issues. Most relevant are `#2` LORE Memory Bank, `#7` secure auth/retry strategy, `#8` onboarding briefing, `#9` LORE health audit, and `#6` Redis caching conflict.
- Wiki pages: `LORE-INDEX` plus `LORE-MEMORY-001` through `LORE-MEMORY-004`.

## Memory Extraction Flow

### Lifecycle Model

LORE's lifecycle is broader than "scan repo and summarize":

1. Issue created or agent assigned -> SPECFORGE runs a pre-mortem, searches memory/history, predicts failures, asks questions, and writes a spec. See `README.md:46-53`, `AGENTS.md:103-107`, and `flows/flow.yml:306-321`.
2. Developer replies on the issue -> SPECFORGE follow-up grades specificity and records promises to verify later. See `.gitlab/duo/flows/lore.yaml:360-395`.
3. MR opened -> GUARDKEEPER checks changed files against memories, checks promises from linked issues, scans security-sensitive patterns, detects technology drift, and enforces extracted code pattern rules. See `README.md:54-76`, `flows/flow.yml:344-363`, and `.gitlab/duo/flows/lore.yaml:613-751`.
4. MR reply contains `lore: intentional`, `lore: accidental`, or `lore: discuss` -> reply handler updates, preserves, or escalates memory. See `README.md:68-76`, `flows/flow.yml:374-401`, and `legacy/agents/guardkeeper.py:49-136`.
5. MR merged -> LOREKEEPER extracts decisions from code and discussion, identifies recurring patterns, detects drift, creates pattern rules, and writes a changelog entry. See `README.md:78-90`, `flows/flow.yml:406-447`, and `.gitlab/duo/flows/lore.yaml:1188-1401`.
6. Health/audit requested -> LORECAST classifies memories by health, aggregates sustainability estimates, checks owner activity, builds dependency maps, and reports coverage gaps. See `README.md:91-94`, `flows/flow.yml:452-483`, and `.gitlab/duo/flows/lore.yaml:1498-1507`.
7. Onboarding requested -> ONBOARDING creates a new-member briefing organized by security, architecture, performance, style conventions, incidents, people, and changelog entries. See `README.md:95-97`, `flows/flow.yml:488-514`, and `.gitlab/duo/flows/lore.yaml:1717-1841`.
8. Conversational query -> LORE Ask retrieves memory pages and answers with source references, status, confidence, dependencies, carbon, and security fields. See `README.md:99-105` and `agents/lore-ask.yml:5-25`.
9. Cold start -> LORE Migrate scans historical merged MRs, extracts confirmed decisions, deduplicates, and writes memory comments. See `README.md:103-105` and `agents/lore-migrate.yml:13-67`.

Parity implication: Explore should model scanning as a pipeline with reusable jobs, not as one monolithic summarizer. The roadmap should separate at least five backend surfaces: ingest, extract, reconcile, retrieve, and curate. UI can then show each stage in the orchestration DAG.

### Sources

LORE uses these source types:

- Merge request metadata, discussions, and diffs for post-merge extraction and open-MR conflict checks. See `legacy/core/gitlab_client.py:46-90`, `legacy/core/gitlab_client.py:98-148`, and `legacy/agents/lorekeeper.py:38-80`.
- Issue title, issue description, and issue notes for pre-mortems and promise verification. See `legacy/agents/specforge.py:53-88`, `legacy/agents/specforge.py:204-231`, and `.gitlab/duo/flows/lore.yaml:629-638`.
- Wiki pages for primary memory reads. See `.gitlab/duo/flows/lore.yaml:303-325` and `agents/lore-ask.yml:11-25`.
- Issue comments on "LORE Memory Bank" for fallback and write queue. See `lore-cli/lore_cli/sync.py:191-210` and `flows/flow.yml:382-383`.
- Commit metadata and diffs for COMMITKEEPER entries. See `flows/flow.yml:519-563`.
- Recent merged MRs and note search for recurring review patterns. See `.gitlab/duo/flows/lore.yaml:1309-1325`.

Parity implication: source artifact normalization matters more than the first extractor. Store raw and summarized source artifacts separately:

```text
provider artifact -> raw_source_artifact -> extractor input bundle
extractor input bundle -> candidate_memory + evidence_spans
candidate_memory -> reconciliation -> active repository_memory
repository_memory -> search index + vector embedding + scope index
```

### Ingestion

The legacy implementation uses a typed-ish provider client boundary. `GitLabClient` wraps project lookup, MRs, MR discussions, changed paths, full diff rendering, linked issue parsing, issue notes, labels, issue creation, and wiki CRUD. See `legacy/core/gitlab_client.py:21-35`, `legacy/core/gitlab_client.py:67-90`, `legacy/core/gitlab_client.py:98-148`, `legacy/core/gitlab_client.py:150-174`, and `legacy/core/gitlab_client.py:211-245`.

The current GitLab Duo flow delegates ingestion to platform tools per agent. The toolsets are intentionally broad and duplicated across agents: fetch MR, list diffs, list notes, build review context, create comments, update MR/issue, read wiki, wiki search, API get, issue search, note search, and MR search. See `flows/flow.yml:41-58`, `flows/flow.yml:73-90`, `flows/flow.yml:105-122`, and `flows/flow.yml:137-154`.

Parity implication: avoid toolset sprawl in extraction agents. Give Parity extractors preassembled, provider-neutral bundles with explicit source metadata. Agents should not all own arbitrary provider search. Backend ingestion can do retries, pagination, rate limits, authorization checks, and artifact typing once.

### Summarization And Extraction

LORE separates discussion extraction from code intelligence:

- Code intelligence is phase zero: inspect diffs for dependencies, endpoints, schema changes, services/modules, config, CI/CD, auth, caching, retries, data access, error handling, logging, removals, and replacements. Code-only memories default to `Source type: code` and `Confidence: MEDIUM`. See `.gitlab/duo/flows/lore.yaml:1188-1228`.
- Discussion extraction asks for confirmed decisions only: conclusion plus why plus future constraint, agreement after alternatives, explicit rejection, or evidence-based constraint. It excludes "LGTM", approvals, style nitpicks, bot comments, and LORE comments. See `.gitlab/duo/flows/lore.yaml:1230-1247`.
- Discussion plus code corroboration can upgrade a memory to `Source type: both` and `Confidence: HIGH`. See `AGENTS.md:123-132` and `.gitlab/duo/flows/lore.yaml:1225-1228`.
- Pattern extraction converts recurring reviewer feedback and explicit style corrections into enforceable rules. See `AGENTS.md:133-158` and `.gitlab/duo/flows/lore.yaml:1355-1375`.

Parity implication: extraction should produce both "memory candidates" and "evidence assessment". A candidate should not become High confidence merely because an LLM sounds confident. It needs a deterministic backing rule such as explicit decision language, code/discussion corroboration, repeated reviewer comments, or linked issue context.

### Persistence

LORE's persistence model is simple but useful:

- `LORE Memory Bank` issue: append-only comments containing structured memory records. See `lore-cli/lore_cli/sync.py:191-210` and `lore-cli/lore_cli/sync.py:303-321`.
- `LORE-MEMORY-{id}` wiki pages: one page per memory. See `lore-cli/lore_cli/sync.py:213-228` and `legacy/core/memory.py:110-139`.
- `LORE-INDEX` wiki page: markdown table from file path to memory IDs. See `AGENTS.md:35-44`, `lore-cli/lore_cli/sync.py:274-295`, and `legacy/core/memory.py:270-293`.
- `LORE Pattern #{id}` entries: stored alongside memories and synced to wiki pattern pages. See `lore-cli/lore_cli/sync.py:45-57` and `lore-cli/lore_cli/sync.py:224-228`.
- `LORE Changelog` issue: plain-language changelog entries posted after merged MRs. See `.gitlab/duo/flows/lore.yaml:1378-1401`.
- `LORE Commit Ledger` issue: structured commit entries keyed by SHA. See `flows/flow.yml:527-557`.

Parity implication: preserve the conceptual stores but implement them as first-class tables. Do not store institutional memory as markdown blobs. Suggested tables:

- `repositories`
- `scans`
- `source_artifacts`
- `artifact_edges`
- `memory_candidates`
- `repository_memories`
- `memory_evidence`
- `memory_scope_paths`
- `memory_relations`
- `memory_curation_events`
- `pattern_rules`
- `scan_events`
- `diagram_snapshots`

### Retrieval

LORE retrieval uses a hierarchy:

1. Fetch `LORE-INDEX`.
2. Parse known memory IDs by file path.
3. Search wiki blobs by keywords.
4. Fetch memory pages.
5. Search "LORE Memory Bank" issue as a fallback.
6. Traverse dependency and block relationships for context. See `agents/lore-ask.yml:17-25`, `agents/lore-ask.yml:81-96`, and `.gitlab/duo/flows/lore.yaml:303-325`.

GUARDKEEPER's open-MR retrieval is file-scoped first: changed paths -> memory IDs in index -> memory pages -> semantic conflict check. See `.gitlab/duo/flows/lore.yaml:613-621`.

Parity implication: implement two retrieval modes:

- **Scope retrieval:** exact repo, file, directory, module, source type, time range, and memory type filters. Use relational indexes and trigram search.
- **Semantic retrieval:** vector retrieval for "what do we know about auth caching?" or "why did we reject retries?" Use embeddings as recall, but rerank by source specificity, confidence, source health, and scope overlap.

### UI And Visualization

LORE has no production web app, but it has three visualization surfaces:

- GitLab comments/issues as workflow UI: spec comments, MR review comments, memory updates, health reports, onboarding issues.
- Python-generated dashboard with summary cards, Mermaid graph, carbon table, file coverage, security inventory, pattern rules, and memory details. See `README.md:120-128` and `lore-cli/lore_cli/dashboard.py:68-145`.
- Mermaid decision graph from dependency and block relationships. See `lore-cli/lore_cli/dashboard.py:180-216`.

Parity implication: Explore can build a richer dashboard from the same primitives:

- Memory cards with source health, confidence, curation actions, and evidence drawer.
- File coverage heatmap by path and source density.
- Decision dependency graph with source-backed node details.
- Scan orchestration DAG that maps to actual backend jobs, not just agent personas.
- Timeline that mixes changelog entries, decisions, overrides, and supersessions.

## Prompting And Agent Patterns To Reuse

### Triage Router With Strict Priority

LORE uses a router whose only job is classification. It is explicitly told not to execute mode actions and to output a route token after inspecting context. The strict priority order handles reply commands before onboarding/audit keywords, issue handling before MR states, and merged MR extraction after open MR review. See `flows/flow.yml:260-293` and `.gitlab/duo/flows/lore.yaml:223-283`.

Parity implication: make the orchestration backend own routing deterministically where possible, then use LLM classification only for ambiguous artifact intent. The live orchestration UI can still show a router node, but it should represent a real routing decision with inspectable inputs and outputs.

### Wiki-First, Fallback-Explicit Retrieval

Each major agent repeats the same memory read discipline: fetch `LORE-INDEX`, try slug fallbacks, fetch each memory page, search wiki blobs, search issue memory bank, and try at least four lookup strategies before giving up. See `.gitlab/duo/flows/lore.yaml:303-325`, `.gitlab/duo/flows/lore.yaml:557-587`, and `.gitlab/duo/flows/lore.yaml:1118-1145`.

Parity implication: encode retrieval strategy as service code, not prompt text. Agents should receive a memory context packet with:

- query intent
- artifacts searched
- filters used
- memories retrieved
- artifacts not found
- source health warnings
- confidence/rerank rationale

### Decision Versus Noise Discrimination

LORE's prompts define what counts as a decision and what does not. Good signals include clear conclusion plus reason, agreement after alternatives, explicit rejection, and future constraint. Bad signals include approvals, "LGTM", style nits, bot comments, and routine fixes. See `agents/lore-migrate.yml:25-39` and `.gitlab/duo/flows/lore.yaml:1235-1247`.

Parity implication: build this as an extraction rubric and expose it in evaluator tests. Candidate memories should include a `decision_signal` enum such as `explicit_decision`, `explicit_rejection`, `review_rule`, `code_inferred`, `issue_requirement`, or `weak_inference`.

### Code Intelligence Before Discussion Summarization

LORE intentionally analyzes code before discussion because "most architectural choices are never discussed". It captures structural changes, pattern introductions, removals, and replacements, then optionally upgrades with discussion corroboration. See `README.md:78-85` and `.gitlab/duo/flows/lore.yaml:1188-1228`.

Parity implication: extraction should not depend on PR comments being high quality. For weak review cultures, code structure, commits, and docs can still produce low-to-medium-confidence memories. The UI should clearly label "inferred from code" memories and invite curation rather than hiding them.

### Semantic Equivalence Examples

GUARDKEEPER's prompt teaches semantic equivalences rather than relying on keywords: exponential backoff as progressive delay, polling as periodic retry loop, in-memory cache as module-level map/dict, plaintext password as unhashed credential. It also defines non-conflicts. See `flows/flow.yml:361-363` and `.gitlab/duo/flows/lore.yaml:728-751`.

Parity implication: maintain a domain-specific equivalence library. Store examples in prompt config and as test fixtures, while allowing product teams to curate custom equivalence rules. This can improve conflict detection and retrieval relevance.

### Promise Verification From Linked Issues

LORE parses MR descriptions for linked issue references, extracts technical claims from issue threads, and checks if the diff satisfies them. See `README.md:52-60`, `.gitlab/duo/flows/lore.yaml:629-638`, and `legacy/core/gitlab_client.py:150-174`.

Parity implication: add a memory type for `Implementation Promise` or a scan sub-artifact type for `technical_claim`. Even if Parity does not block merges, it can surface promise gaps on the dashboard and decision timeline.

### Reply Protocol For Memory Evolution

The `lore:` command pattern is a compact curation loop:

- `lore: intentional` records an override.
- `lore: accidental` preserves the original memory.
- `lore: discuss` pings original decision makers.

See `README.md:68-76`, `AGENTS.md:179-185`, `flows/flow.yml:384-393`, and `legacy/agents/guardkeeper.py:64-136`.

Parity implication: translate this into UI actions rather than chat commands. Memory cards should support "confirm still applies", "supersede with reason", "mark as accidental violation", "needs discussion", and "merge duplicate". Every action should append an audit event and potentially update confidence/status.

### Health Audit As Trust Maintenance

LORECAST classifies memories as healthy, needs review, or at risk based on recency, decision-maker activity, supersession by practice, and coverage on hot files. It also reports coverage gaps and security inventory. See `flows/flow.yml:460-477` and the public issue `#9` health audit.

Parity implication: memory extraction is not a one-time scan. Add a scheduled or manual `memory_health_scan` that checks unresolved sources, stale memories, orphaned owners, superseded code, path churn, and source artifacts that no longer exist.

## Provenance, Confidence, Deduplication, And Curation Lessons

### Provenance Must Be More Than A Text Field

LORE's memory format includes `Source MR`, `Date`, `Governs files`, `Decided by`, `Source type`, and `Security relevant`. See `AGENTS.md:67-87` and `.gitlab/duo/flows/lore.yaml:1147-1166`. This is a good schema seed, but the live wiki data shows the danger of unverified prose provenance: memories cite MRs and users that do not exist in the project.

Parity requirements:

- Store provider, project/repo ID, artifact type, artifact IID/SHA/path, URL, last-seen timestamp, and content hash.
- Validate whether the source artifact still resolves.
- Store evidence spans or line/diff/comment ranges where available.
- Display source health: `verified`, `missing`, `private_unavailable`, `deleted`, `renamed`, `external`, `synthetic`, or `unknown`.
- Prevent High confidence when primary evidence is missing or synthetic.

### Confidence Should Be Computed, Not Just Generated

LORE uses categorical confidence values and gives useful heuristics:

- Discussion-only explicit decisions can be High.
- Code-only inference should be Medium.
- Code plus discussion corroboration can be High. See `AGENTS.md:123-132` and `.gitlab/duo/flows/lore.yaml:1217-1228`.

Parity should expand this into a scored model:

```text
base_score = signal_strength(decision_signal)
+ source_resolution_bonus
+ corroboration_bonus
+ repeated_review_bonus
+ human_confirmation_bonus
- missing_source_penalty
- synthetic_or_imported_penalty
- stale_or_superseded_penalty
- weak_scope_penalty
```

The UI can still show Low, Medium, and High, but the backend should preserve component reasons so users can understand why a memory is trusted.

### Deduplication Is Mentioned But Not Implemented Deeply

LORE Migrate instructs the agent to deduplicate before storing and to continue IDs from the highest existing ID. See `agents/lore-migrate.yml:128-138`. The CLI parser and sync logic do not perform semantic deduplication; they parse blocks and upsert pages by explicit ID. See `lore-cli/lore_cli/sync.py:131-157` and `lore-cli/lore_cli/sync.py:213-231`.

Parity implication: make deduplication a first-class reconciliation step:

- deterministic keys: repository, normalized memory type, canonical scope path, source artifact IDs
- semantic keys: embedding of decision/rejected/rationale
- relation-aware merge: combine evidence and source artifacts without overwriting curated text
- conflict handling: if two memories disagree, create a `memory_conflict` relation rather than silently merging

### Human Curation Should Be Audit-Backed

LORE's curation is reply-driven. Intentional overrides supersede older memories, transfer dependency links, and post confirmation. See `flows/flow.yml:390-393`. The legacy implementation marks old memories Superseded and appends override notes to the reason field. See `legacy/agents/guardkeeper.py:64-99` and `legacy/core/memory.py:228-247`.

Parity should avoid mutating rationale text to represent curation history. Use immutable curation events:

- `memory_created`
- `memory_activated`
- `memory_edited`
- `memory_flagged`
- `memory_removed`
- `memory_superseded`
- `memory_merged`
- `source_unverified`
- `source_reverified`

Then compute current state from the memory row plus audit events.

### Validation Is A Product Feature

LORE's CLI validates required fields, allowed values, dates, dependency references, block/depends back-references, circular dependencies, and active memories depending on superseded ones. See `lore-cli/lore_cli/validate.py:1-10`, `lore-cli/lore_cli/validate.py:32-47`, `lore-cli/lore_cli/validate.py:103-174`, and `lore-cli/lore_cli/validate.py:175-214`.

Parity implication: add backend validation before activation. Active-by-default can still run validation synchronously for schema/source rules and asynchronously for confidence/source-health rules.

## Patterns To Avoid Or Change For Parity-Explore

### Avoid Markdown-As-Database

LORE's wiki/comment storage is clever for a hackathon, but it creates fragile parsing, weak source integrity, and limited concurrency. `sync.py` parses entries with regex and renders wiki pages from field names. See `lore-cli/lore_cli/sync.py:59-89`, `lore-cli/lore_cli/sync.py:92-128`, and `lore-cli/lore_cli/sync.py:236-260`.

Parity should use PostgreSQL structured tables with JSONB for extractor payloads. Markdown can be an export format, never the canonical store.

### Avoid Provider-Locked Storage And Workflows

LORE assumes GitLab Wiki, GitLab issues, GitLab labels, and GitLab Duo flow tools. Parity-Explore is VCS-agnostic and must support GitLab, GitHub, and later providers through an abstraction layer. The useful pattern is "provider artifact -> source artifact -> memory", not GitLab wiki pages.

### Avoid Unverified Synthetic Memories

The live wiki contains memories with fake historical MRs and users. The LORE health issue identifies the mismatch and calls the memories likely synthetic. This is the most important trust lesson. Parity should require all demo/sample memories to be tagged `synthetic` and excluded from repository truth by default unless the user explicitly imports them as examples.

### Avoid Active-By-Default Without Source Health

Parity's PRD requires memories to be active by default. LORE demonstrates both the appeal and danger of that model: a memory can warn about real code conflicts, but if its source is fictional the warning may still create confusion. Active-by-default should be paired with visible badges:

- source verified
- source missing
- inferred from code
- corroborated
- human confirmed
- needs review

### Avoid Agent-Owned Authorization

LORE agents use broad tools and create comments/issues/wiki pages. Parity must require explicit repository and source authorization before scan, while MVP is read-only aside from Parity's own database. Agents should not decide what they are allowed to scan or write. The backend should pass only authorized artifacts into extraction jobs.

### Avoid Prompt-Only Constraints

LORE repeats important rules in prompts: wiki first, at least four lookup strategies, do not invent memories, be conservative, never use `#` before memory numbers. See `agents/lore-ask.yml:88-98`, `.gitlab/duo/flows/lore.yaml:1403-1410`, and `flows/flow.yml:441-447`.

Parity should enforce equivalents in code:

- source lookup attempts are logged in `source_artifact_fetches`
- missing source creates `source_unverified`
- memory ID rendering is UI logic
- confidence thresholds are service logic
- memory schema validation is database/API logic

### Avoid One Giant Prompt As Architecture

The full flow has 1908 lines, while the catalog flow had to be condensed to fit a 64 KiB AI Catalog limit. The repo has commits specifically fixing catalog size and stale mapping failures. See `.gitlab-ci.yml:52-63`, tag `v3.2.0`, and commit message "fix: condense flows/flow.yml to fit AI Catalog 64 KiB limit".

Parity should use modular prompts and versioned extractor specs stored in code/config, with eval fixtures per memory type. Prompt length and platform limits should never define core architecture.

## Concrete Parity-Explore Feature Implications

### Backend

- Build a provider abstraction similar in spirit to `GitLabClient`, but provider-neutral and typed. Minimum methods: list repositories, authorize repository, fetch code tree, fetch file content, list MRs/PRs, fetch review comments, fetch diffs, list issues, fetch issue comments, list commits, fetch pipeline metadata, fetch docs/wiki pages.
- Persist raw artifacts before extraction. Every memory should reference `source_artifact_id`, not just a URL string.
- Implement extraction as a scan graph: `IngestSourceJob`, `CodeStructureJob`, `ReviewDiscussionJob`, `IssueContextJob`, `CommitHistoryJob`, `PipelineMetadataJob`, `MemoryReconciliationJob`, `DiagramGenerationJob`, `EmbeddingIndexJob`, and `HealthAssessmentJob`.
- Add `source_health` checks that resolve each referenced PR/MR, issue, commit, path, wiki/doc page, and line range.
- Add `memory_validation` as a backend service based on LORE's CLI validator, expanded for Parity fields and source backing.
- Treat confidence as a computed aggregate with stored reason components.
- Add a `memory_relation` table for `depends_on`, `blocks`, `supersedes`, `duplicates`, `conflicts_with`, `corroborates`, and `same_topic_as`.
- Add scan event streaming for orchestration view. LORE's `ui_log_events` show status events are useful, but Parity needs durable `scan_events` with replay for SSE/WebSocket reconnect. See `flows/flow.yml:27-30` and similar event declarations for workers.

### Frontend

- Make source backing visible on every memory card: source artifact chips, source health, confidence reason, and evidence count.
- Build inline curation inspired by LORE replies, but native to the UI: dismiss, edit, flag, merge, confirm, supersede, and request discussion.
- Add a "Why surfaced?" panel for each memory that explains scope match, semantic match, source type, confidence factors, and retrieval query.
- Add file/module coverage views like LORE dashboard's file coverage map, but backed by actual repository paths and scan recency. See `lore-cli/lore_cli/dashboard.py:260-287`.
- Add a decision dependency graph inspired by LORE's Mermaid graph, but interactive and source-linked. See `lore-cli/lore_cli/dashboard.py:180-216`.
- Add a health tab with source-missing, stale, orphaned, disputed, and low-confidence groups.
- Keep onboarding as a dashboard view or generated report, not a GitLab issue. The LORE onboarding prompt gives the right information architecture: security first, architecture by file, performance, conventions, incidents, people. See `flows/flow.yml:496-508`.

### Extraction Agents

- Use specialist extractors: Code Pattern Extractor, Decision Extractor, Rejected Approach Extractor, Review Rule Extractor, Bug Lesson Extractor, Pipeline Lesson Extractor, Ownership Extractor, Changelog Extractor, Health Auditor.
- Give agents structured artifact bundles rather than unrestricted provider tools.
- Require every candidate to include:
  - memory type
  - summary
  - rationale
  - scope paths/modules
  - trigger conditions
  - source artifact references
  - evidence snippets or spans
  - extraction signal type
  - proposed confidence components
  - possible duplicates
  - possible contradictions
- Add an extraction rubric based on LORE's "what counts as a decision" and "what is not" lists. See `agents/lore-migrate.yml:25-39`.
- Keep semantic equivalence examples as tested prompt inputs, especially for security, caching, retry, auth, database, and frontend conventions. See `.gitlab/duo/flows/lore.yaml:728-737`.

### Storage

Parity's planned PostgreSQL stack should support:

- JSONB payloads for extractor output and provider-specific metadata.
- `pg_trgm` indexes for fuzzy search over memory title, summary, rationale, path, source title, and participants.
- `pgvector` embeddings for semantic retrieval over memory text and source snippets.
- relational indexes for repo ID, memory type, status, confidence band, source type, scope path, source health, and updated time.
- immutable audit log for curation and source verification events.

LORE's `LORE-INDEX` should become a materialized relation or denormalized table keyed by repo and canonical path. That gives the same targeted lookup benefit without parsing markdown.

### UX

- Preserve LORE's best trust-building behavior: explain what was checked, what was not found, which source backed the memory, and why a warning is being shown.
- Replace haunted/persona-heavy prose with a restrained product tone suitable for an enterprise dashboard. LORE's voice helped hackathon demo attention, but Parity should optimize for trust, auditability, and low-friction correction.
- Show "active by default" memories immediately, but avoid hiding uncertainty. Newly extracted low-confidence memories can be active with visual distinction and lightweight actions.
- Make sample or demo memories impossible to confuse with real repo memories.
- Include "coverage gaps" so the absence of memories is not mistaken for proof that no decisions exist.

## Pseudocode Flow For Parity

```text
function scanRepository(repositoryAuthorization):
    assert repositoryAuthorization.explicitly_grants(repository_id, source_types)

    scan = createScan(repository_id, source_types, status="running")
    emit(scan, "started")

    artifacts = ingestAuthorizedArtifacts(scan)
    emit(scan, "artifacts_ingested", counts=artifacts.counts_by_type)

    bundles = buildExtractorBundles(artifacts)
    candidates = []

    for extractor in enabledExtractors(source_types):
        result = extractor.run(bundles[extractor.input_type])
        candidates.extend(result.memory_candidates)
        emit(scan, "extractor_completed", extractor=extractor.name, count=result.count)

    reconciled = reconcileCandidates(candidates)
    verified = verifySourceBacking(reconciled)
    scored = computeConfidence(verified)
    active = activateValidMemories(scored, active_by_default=True)

    indexMemories(active)
    generateDiagrams(scan, artifacts, active)
    assessMemoryHealth(repository_id)

    emit(scan, "completed", memories=active.count)
```

```text
function computeConfidence(candidate):
    score = signalStrength(candidate.extraction_signal)
    score += sourceResolution(candidate.sources)
    score += corroboration(candidate.sources)
    score += repeatedReviewEvidence(candidate.review_occurrences)
    score += humanConfirmation(candidate.curation_events)
    score -= staleSourcePenalty(candidate.sources)
    score -= weakScopePenalty(candidate.scope)
    score -= missingEvidencePenalty(candidate.evidence_spans)

    return confidenceBand(score), explainComponents(score)
```

```text
function reconcileCandidates(candidates):
    for candidate in candidates:
        matches = findDuplicates(candidate)
        contradictions = findContradictions(candidate)

        if matches.high_confidence:
            mergeEvidence(matches.best, candidate)
        elif contradictions.any:
            createMemoryRelation(candidate, contradictions, "conflicts_with")
        else:
            createCandidate(candidate)
```

## Roadmap Implications

### Phase 1: Source Artifact And Authorization Foundation

Build explicit repo/source authorization, provider abstraction, artifact ingestion, and source artifact persistence before any extraction UI. LORE's greatest trust failure comes from memories whose source references do not resolve. Parity must avoid that from day one.

### Phase 2: Minimal Memory Extraction And Evidence Model

Start with a narrow extractor set: discussion decisions, code-inferred structural memories, and review rules. Require evidence spans and source health. Implement active-by-default with visible confidence bands and source chips.

### Phase 3: Reconciliation, Deduplication, And Curation

Add merge, supersede, flag, dismiss, and edit flows. Persist curation events rather than mutating memory rationale. Add duplicate detection and conflict relations.

### Phase 4: Retrieval And Dashboard

Build Memory Browser, file coverage, Decision Timeline, source-backed detail drawers, and search. Use scope retrieval first, semantic retrieval second.

### Phase 5: Orchestration View And Health Audits

Add scan event streaming and agent DAG UI once backend jobs are real. Add memory health: stale, orphaned, source-missing, weak-confidence, and coverage gaps.

### Phase 6: Diagrams And Onboarding

Generate source-validated Mermaid diagrams and onboarding summaries after memory/source foundations are stable.

## Open Questions And Risks

- How much source text can Parity retain for evidence spans while respecting provider permissions and privacy? This affects search, citations, and source-backed memory cards.
- Should Parity store deleted/renamed source snapshots, or only references and hashes? For institutional memory, preserving source snippets may help, but authorization and retention policies need to be explicit.
- What confidence threshold keeps active-by-default useful without causing trust loss? LORE's synthetic memory issue suggests source health should be a hard gate for High confidence.
- How should Parity detect "hot files" and coverage gaps? LORE mentions frequently changed files but does not implement robust churn analysis in the public code.
- How should provider rate limits shape initial scan depth? The PRD default of three months is sensible, but deep historical imports may need staged background scans.
- How should memory ownership work when original decision makers are gone, renamed, or outside the authorized provider scope?
- Should commit-level ledgers be first-class in MVP? LORE's COMMITKEEPER is useful for history, but Parity should probably prioritize PR/MR, issues, docs, and code structure before commit summaries.
- How should Parity distinguish product decisions from implementation patterns in UI filters? LORE stores both memory and pattern records, which is a useful separation.
- How will evaluation test extraction quality? We need fixtures with noisy MR discussions, weak code-only inferences, contradictory comments, source-missing memories, duplicated decisions, and semantic conflict examples.
- How should Parity present low-confidence active memories so users see value without mistaking them for firm policy?

## Source Notes

- Public GitLab notes endpoints for MR and issue comments returned `401 Unauthorized`, so I relied on public MR/issue list metadata, public issue descriptions, public wiki content, repository files, commit metadata, tags, and MR changes endpoints.
- The wiki API returned `LORE-INDEX` plus four memory pages. These are useful as format examples, but the LORE health issue itself indicates the current memories are synthetic or imported from another context.
- The repo contains a deliberate auth caching demo branch and MR `!10`. Its diff adds auth response caching with a 30-minute TTL despite the MR promise of 30 seconds and lacks password-change invalidation, which validates the product idea of promise verification plus memory conflict detection.
