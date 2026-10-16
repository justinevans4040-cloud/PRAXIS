# PRAXIS Phase 3: Ecosystem Adapters & Assistant Reliability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make PRAXIS useful across all existing *verified and authorized* ecosystem capabilities: ODIN, ForgeFront Content/Revenue, Titan's live agents, device/voice actions, source-backed status and persistent user-facing task results.

**Architecture:** Add thin, independently tested adapters to the isolated PRAXIS gateway, keeping each source's own authorization/mission controls authoritative. Build a dynamic capabilities registry and explicit source-backed action catalog rather than a global arbitrary-command bus. Use existing Phase 2 founder approval for every source write/external consequence; unreliable or undocumented capabilities remain unavailable with truthful status.

**Tech Stack:** Phase 1/2 Node 24 gateway and Android native client, Titan owner API, documented source HTTP endpoints, existing Tailscale network, Node `node:test`, browser/Android release tests; no new Redis/database owner shortcuts.

**Spec:** `docs/superpowers/specs/2026-10-15-praxis-full-capability-gateway-design.md`
**Prerequisite:** Phase 1 authenticated connection verified; for action-capable adapters, Phase 2 approval pipeline verified. Read-only adapters may be tested before mission execution only if no source-side changes occur.

## Global Constraints

- No writes, schema updates, source edits, new users/agents, restarts or permission changes in Titan, Athere Mesh, ODIN, The Britt, Miss Vale Prime, QRA Sentinel, Content Engine or Revenue Console.
- Use accurate canonical names of projects; agent IDs must be fetched from authenticated source, not invented from memory. No proxy identities; do not call local Ollama text 'The Britt' or 'Miss Vale Prime'.
- Source service active ≠ capability supported. Every exposed action needs a valid endpoint, authentication, input schema, authorization policy, outcome evidence and failure test.
- No auto-post, emails, purchases, trades, market orders, deletions, deployments, social uploads or external calls without explicit, scoped founder confirmation and source-level approval.
- Preserve Android package/signing identity, notes, transcript, and safe offline commands. Never overwrite v0.3 or v0.4 APK artifacts.
- User-visible 'connected' is reserved for proven end-to-end authenticated source calls. Offline, restricted, degraded and unsupported need separate states.

## Review Focus

1. **Stale ODIN picks mistaken for live predictions:** `praxis-gateway/tests/odin.test.mjs` enforces origin, timestamp and authoritative publish/read-only boundary.
2. **Content/Revenue endpoint returns wrong product or misleading 200:** `praxis-gateway/tests/content.test.mjs` and `praxis-gateway/tests/revenue.test.mjs` verify expected schema, owner auth, source-specific version and scope.
3. **Fake/stale agent roster or spoofed 'Britt' response:** `praxis-gateway/tests/agents.test.mjs` must show only current source-authenticated team IDs; Ollama fallback is labeled separately.
4. **Auto-posting triggered by conversational phrases:** `praxis-gateway/tests/workflows.test.mjs` insists source-plan confirmation and explicit user review even when a model recommends 'publish now'.
5. **Offline/reconnect duplicates work or corrupts notes:** `praxis-gateway/tests/reliability.test.mjs` requires bounded retries for reads, no silent retries for writes, stable local note storage and source-proof recheck.

---

### Task 1: Evidence-backed capability discovery

**Files:** Create `praxis-gateway/src/source-registry.mjs`, `tests/source-registry.test.mjs`, `docs/ECOSYSTEM_SOURCE_CONTRACTS.md`.

**Interfaces:** `discoverSources({titan,odin,content,revenue})` → typed `{sourceId,connected,authState,capabilities,lastObservedAt,errorCode}`; `resolveCapability(capabilityId)` → source-bound only.

- [ ] **Step 1: Write tests:** unknown endpoint cannot become available, unauthorized=AUTH_REQUIRED, stale data=DEGRADED, public versus owner data distinguished.
- [ ] **Step 2: Run** `node --test praxis-gateway/tests/source-registry.test.mjs` and verify RED.
- [ ] **Step 3: Implement** strict cache expiry and source-authoritative verification; write a contract ledger from actual read-only local API/route discovery, not guesses.
- [ ] **Step 4: Run** GREEN and compare response to observed service state.
- [ ] **Step 5: Commit** `feat: add truth-backed capability registry`.

### Task 2: ODIN read-only intelligence adapter

**Files:** Create `praxis-gateway/src/odin.mjs`, `praxis-gateway/tests/odin.test.mjs`; update `docs/ECOSYSTEM_SOURCE_CONTRACTS.md`.

**Interfaces:** `odin.status()`, `odin.slate({week,season})`, `odin.game({gameId})` → exact source-backed info with model revision, publish timestamp and readiness; unsupported query → typed NOT_SUPPORTED.

- [ ] **Step 1: Write tests:** no invented game/pick, stale timestamps highlighted, absent markets or week return UNAVAILABLE, source error not silently translated to simulated picks.
- [ ] **Step 2: Run** `node --test praxis-gateway/tests/odin.test.mjs` and verify RED.
- [ ] **Step 3: Identify** authoritative read-only public mirror/source schema from ODIN control documentation. Call only documented read APIs; never write ODIN or launch recalibration/replay.
- [ ] **Step 4: Implement** parser and independent source identity checks, then run GREEN and one real read-only response with redacted evidence.
- [ ] **Step 5: Commit** `feat: add odin evidence-backed read adapter`.

### Task 3: Content Engine and creative-workflow adapter

**Files:** Create `praxis-gateway/src/content-engine.mjs`, `praxis-gateway/tests/content.test.mjs`; update `docs/ECOSYSTEM_SOURCE_CONTRACTS.md`.

**Interfaces:** `content.status()`, `content.librarySummary()`, `content.job({jobId})` are read-only. `content.planProduction({inputId,templateId})` returns a source-bounded **preview** routed to Phase 2 plan/approval if source supports it.

- [ ] **Step 1: Write tests:** 401/404/error, missing asset, hidden/PII-flagged media excluded, unsupported write blocked, public sharing/posting never default.
- [ ] **Step 2: Run** `node --test praxis-gateway/tests/content.test.mjs` and verify RED.
- [ ] **Step 3: Inspect** source's documented API and owner auth, confirm `/health` (HTTP 200 observed on Ichabod) and tested library/job routes. No direct writes to media catalog SQLite.
- [ ] **Step 4: Implement** read-only views first; enable bounded production planning only when source authorization and review screens are confirmed. Run GREEN.
- [ ] **Step 5: Commit** `feat: add content-engine source-backed adapter`.

### Task 4: Revenue Console adapter

**Files:** Create `praxis-gateway/src/revenue.mjs`, `praxis-gateway/tests/revenue.test.mjs`; update `docs/ECOSYSTEM_SOURCE_CONTRACTS.md`.

**Interfaces:** `revenue.status()`, `revenue.summary({range})`, `revenue.queue()` return validated, redacted, owner-authorized data only. Prospective `revenue.planAction()` is a preview, never a direct send/spend endpoint.

- [ ] **Step 1: Write tests:** non-owner authentication refused, cross-tenant exposure denied, missing records and stale information not fabricated, external action requires source approval.
- [ ] **Step 2: Run** `node --test praxis-gateway/tests/revenue.test.mjs` and verify RED.
- [ ] **Step 3: Read** live console source/API contracts and service owner policy (service running alone is not permission). Do not parse private databases directly or expose customer records on unsecured endpoints.
- [ ] **Step 4: Implement** authorized read-only endpoints where validated; label unsupported features; run GREEN and real redacted read-only proof.
- [ ] **Step 5: Commit** `feat: add governed revenue status adapter`.

### Task 5: Live agent discovery and orchestrated task tracking

**Files:** Create `praxis-gateway/src/agents.mjs`, `src/task-timeline.mjs`, `praxis-gateway/tests/agents.test.mjs`, `praxis-gateway/tests/workflows.test.mjs`; modify `app/src/main/assets/index.html`.

**Interfaces:** `agents.listAuthorized()` from Titan GET `/api/team`; `agents.chat({agentId,text})` through existing Phase 1 Titan advisory; `timeline.get(taskId)` from source mission/approval evidence. UI routes agent choice and task progress only after authenticated gateway response.

- [ ] **Step 1: Write tests:** unavailable Miss Vale Prime/The Britt not auto-listed, revoked agent forbidden, tool plan requires Phase 2 confirmation, source-authored completion proof not model statement.
- [ ] **Step 2: Run** `node --test praxis-gateway/tests/agents.test.mjs praxis-gateway/tests/workflows.test.mjs` and verify RED.
- [ ] **Step 3: Implement** real available agent picker, source-aware roles/status, multi-step read-only task view and approved-action workflow. No proxy agent creation or edits to Titan teams.
- [ ] **Step 4: Run** GREEN, browser UI tests and real allowed-agent advisory chat if authorization exists; do not claim unavailable persona agents.
- [ ] **Step 5: Commit** `feat: present live agents and verified work progress`.

### Task 6: End-to-end resilience, source consistency and final release

**Files:** Create `praxis-gateway/tests/reliability.test.mjs`, `docs/PRAXIS_ECOSYSTEM_RELEASE_GATE.md`; update `README.md`, Android/gateway build verification only as necessary.

**Interfaces:** Cross-service source contract audit: `{requested_capability,provider,authorization,source_timestamp,proof,status}` present for every exposed capability.

- [ ] **Step 1: Write failure tests:** source timeout, half-available mesh, disconnected ODIN, stale picks, agent auth expiry, offline S24, expired approval, duplicate tool action, local notes preserved.
- [ ] **Step 2: Run** `node --test praxis-gateway/tests/reliability.test.mjs` and verify RED.
- [ ] **Step 3: Implement** bounded source-health checks, circuit breaker and read-only retries; never retry non-idempotent writes, never downgrade to unsafe network/credential path.
- [ ] **Step 4: Run** entire Node test suite, Android build/signature, browser E2E, hostile audit and physical S24 acceptance. Collect real request IDs and source-proof records, compare Titan/Mesh/ODIN source hashes before/after.
- [ ] **Step 5: Commit** `release: verify praxis ecosystem adapters`; package source, unit configuration, SHA256 ledger and owner manual for verified release.

## Definition of completion

Complete means PRAXIS can answer using verified local intelligence, discover and advise via authorized agents, run approved Titan tasks with proof, and expose every *available* source capability through tested, truthful adapters. An unavailable, undocumented or unauthorized source remains explicitly marked as such; 'full access' does not mean inventing endpoints or bypassing the owner's existing governance.
