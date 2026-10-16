# PRAXIS Phase 2: Governed Titan Missions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permit the authenticated PRAXIS founder to preview, confirm, execute, and monitor explicitly authorized Titan missions with exact provenance, bounded scope, and replay protection.

**Architecture:** Extend the isolated Phase 1 gateway; do not modify Titan. All actionable instructions become immutable, short-lived plans. The native S24 confirmation signs the plan digest, while the gateway sends only permitted instructions through Titan's pre-existing authenticated `POST /api/commands` and retrieves proof via `GET /api/missions/{id}`.

**Tech Stack:** Phase 1 Node 24 HTTPS gateway, Titan owner API (127.0.0.1:5050), Android Keystore native signing/Java networking, browser-local PRAXIS UI, Node `node:test`, Python contract tests.

**Spec:** `docs/superpowers/specs/2026-10-15-praxis-full-capability-gateway-design.md`
**Prerequisite:** Phase 1 release gate passed on physical S24, verified configured Titan owner credential and authenticated execution-authority mapping. No production source actions before explicit founder approval.

## Global Constraints

- Maintain exact Phase 1 package/signing identity and existing notes; increment app versionCode/name when building the next signed APK. Never uninstall to resolve an update problem.
- Keep source engines, Titan, Athere Mesh, ODIN, QRA Sentinel, The Britt, and Miss Vale Prime untouched. No direct Redis calls, shell command bridges, raw database writes, owner-token scraping, or impersonation.
- A recognized founder has broad capabilities **within existing source authority gates**, not permission for models to issue unapproved commands. Even when Titan plans executable work, PRAXIS must obtain fresh on-device confirmation for consequential operations.
- Source policies, active mission state and existing agent authorizations remain authoritative; do not fabricate success. Each execution produces a source-proof reference, an actionable error, or a clearly pending status.
- All tests run with mocked Titan execution by default; any real write-class mission requires explicit operation-specific founder consent outside test execution.

## Review Focus

1. A repeated notification/button tap must submit no more than one mission; `praxis-gateway/tests/actions.test.mjs` exercises idempotency and concurrency.
2. A plan approved for `inspect` must not accept altered `delete` arguments; `praxis-gateway/tests/plans.test.mjs` checks plan hash and strict source command.
3. Expired/invalid/mismatched owner confirmation must not reach Titan; `praxis-gateway/tests/approvals.test.mjs` verifies this.
4. Titan 401/403/409/429/5xx or missing mission proof must not display COMPLETED; `praxis-gateway/tests/mission.test.mjs` verifies state mapping.
5. Prompt-injected text masquerading as an owner decision must never count as an approval; `praxis-gateway/tests/actions.test.mjs` checks model output isolation.

---

### Task 1: Ground the exact live Titan execution contract without running work

**Files:** Create `docs/TITAN_COMMAND_CONTRACT.md`, `praxis-gateway/tests/titan-command-contract.test.mjs`; inspect existing Titan source `packages/api/src/titan-api.js`, planner, orchestrator contracts and tests read-only.

**Interfaces:** Define `TitanCommandRequest` (actual accepted content-type/body text, authentication/origin behavior, state and errors), `TitanMissionResponse` and `MissionProof` strictly from source/test evidence. **No invented command types.**

- [ ] **Step 1: Write tests** for valid mock command grammar, 401/403/409/429 results, exact return shape, and mission lookup failures.
- [ ] **Step 2: Run** `node --test praxis-gateway/tests/titan-command-contract.test.mjs` and require RED until contract parser exists.
- [ ] **Step 3: Read authoritative code and records**; document allowed bounded operations, approval state and proof fields. If command authentication/delegation is unsupported, document `BLOCKED_AUTH` and stop here rather than bypassing it.
- [ ] **Step 4: Implement** read-only `parseTitanCommandContract(raw)` and `parseTitanMissionState(raw)`; run GREEN and human-check against authentic test fixtures.
- [ ] **Step 5: Commit** `test: freeze observed titan mission contracts`.

### Task 2: Immutable plan previews and risk classifications

**Files:** Create `praxis-gateway/src/plans.mjs`, `src/risk-policy.mjs`, `tests/plans.test.mjs`.

**Interfaces:** `createPlan({deviceId,requestText,capabilityId,target,args},sourceCatalog)` → `{planId,planHash,expiresAt,operation,source,risk,confirmationRequired,preview}`; `getPlan(planId)` is read-only; `classifyRisk(capabilityId,args)` returns `read | reversible | high_impact | denied`.

- [ ] **Step 1: Write tests:** fresh plans hash immutable target/arguments; unknown/oversized operations denied; user-visible exact blast radius/undo shown; expiry and modified arguments rejected; source-catalog mismatch denied.
- [ ] **Step 2: Run** `node --test praxis-gateway/tests/plans.test.mjs` and require RED.
- [ ] **Step 3: Implement** explicit allowlisted capability schema and normalized plan hash; `POST /v1/actions/plan` authenticates but **never executes**. Plans do not store model-created shell/URL/path commands.
- [ ] **Step 4: Run** GREEN plus fake injection attempting to add hidden actions; verify no Titan request occurred.
- [ ] **Step 5: Commit** `feat: add exact action previews and risk policy`.

### Task 3: Device-bound one-time founder confirmation

**Files:** Create `praxis-gateway/src/approvals.mjs`, `tests/approvals.test.mjs`; modify `PairingIdentity.java`, `GatewayClient.java` only to sign typed plan confirmations.

**Interfaces:** `issueConfirmationChallenge(planId,deviceId)` → one-use `{challengeId,planHash,expiresAt}`; `verifyConfirmation({challengeId,deviceId,planHash,signature},store)` → approval record or reject. Signature domain `PRAXIS-ACTION-V1`; no generic message confirmation.

- [ ] **Step 1: Write tests:** wrong public key, expired challenge, replay, different plan hash, canceled plan, revoked device, non-foreground confirmation and source change all deny.
- [ ] **Step 2: Run** `node --test praxis-gateway/tests/approvals.test.mjs` and require RED.
- [ ] **Step 3: Implement** secure native confirmation UX with explicit target/impact, single-use signed payload; enforce gateway policy check again after native proof and before execution.
- [ ] **Step 4: Run** GREEN and native code static contract tests; keep pairing secrets out of JavaScript.
- [ ] **Step 5: Commit** `feat: require founder-signed action confirmation`.

### Task 4: Titan execution with no replay, no fallback bypass

**Files:** Create `praxis-gateway/src/actions.mjs`, `tests/actions.test.mjs`; extend `src/titan.mjs` with `titan.executeApprovedCommand(text)`.

**Interfaces:** `executePlan({planId,confirmation,deviceId},titan)` → `{actionId,missionId?,status,proofRef?,requestId}`; `POST /v1/actions/execute` accepts only approved and unconsumed plan IDs.

- [ ] **Step 1: Write tests:** at-most-once dispatch, double-tap, crash/retry acknowledgment uncertainty, source 401/403/409/429/500, and agent policy rejection; no hidden tool execution.
- [ ] **Step 2: Run** `node --test praxis-gateway/tests/actions.test.mjs` and require RED.
- [ ] **Step 3: Implement** persistent idempotency and operation lock; fail CLOSED on uncertain dispatch rather than repeating a non-idempotent mission; enforce whitelist and actual Titan authentication. No direct fallback to SSH or model tool-run.
- [ ] **Step 4: Run** GREEN and mock contract tests; real execute gate remains closed until founder approves one specified safe live task.
- [ ] **Step 5: Commit** `feat: route confirmed plans through titan owner api`.

### Task 5: Mission evidence and accurate UI progress

**Files:** Create `praxis-gateway/src/missions.mjs`, `tests/mission.test.mjs`; modify `app/src/main/assets/index.html`, `tests/praxis-network-smoke.cjs`.

**Interfaces:** `getMissionProof({missionId,deviceId},titan)` maps authenticated `GET /api/missions/{id}` into `pending | running | completed_with_proof | denied | failed | unknown`; API `GET /v1/missions/{id}` includes source timestamp/proof pointer and hides unrelated missions.

- [ ] **Step 1: Write tests:** nonexistent/inaccessible missions denied, 401/403/429 mapped, pending never called completed, completed lacks proof → `unknown` with explanatory status.
- [ ] **Step 2: Run** `node --test praxis-gateway/tests/mission.test.mjs` and require RED.
- [ ] **Step 3: Implement** source-grounded status projection, bounded polling and mobile review/approve/progress surfaces; use source mission ID, not model text.
- [ ] **Step 4: Run** GREEN and mock S24 UI smoke; simulate cancellation, pause and eventual proof with truthful message.
- [ ] **Step 5: Commit** `feat: show governed mission status with proof`.

### Task 6: Hostile mission audit and controlled physical acceptance

**Files:** Create `docs/PRAXIS_MISSIONS_RELEASE_GATE.md` and source/action audit fixtures; update existing QA scripts and `build.ps1`.

**Interfaces:** Reproducible audit of source hashes, input plan, signed approval, dispatch ID, Titan response, mission proof and human-visible outcome.

- [ ] **Step 1: Run complete gateway security, replay and UI suites** including prompt injection, invalid approvals, network interruptions, out-of-order messages, 429/5xx, and full denial chain.
- [ ] **Step 2: Validate** S24 display, fresh confirmation, canceled confirmation, revoked device and seamless APK update retaining notes; no silent permission escalation.
- [ ] **Step 3: Request a separate explicit founder go-ahead for ONE identified non-destructive live Titan mission**; if not given, keep execution unproven and label gate BLOCKED rather than fake a pass.
- [ ] **Step 4: Capture** sanitized evidence; run complete Android build/signature and gateway tests; compare Titan/Mesh/ODIN source hashes and live services before/after.
- [ ] **Step 5: Commit** `release: verify governed praxis mission execution`; ship release only after permission and physical-device gates pass.

## Handoff

Execution follows Phase 1 verified release; if Phase 1 is incomplete, do not start mission development. No raw 'full access' privilege flips, unapproved command runs or modifications to engine/source governance are part of this plan.
