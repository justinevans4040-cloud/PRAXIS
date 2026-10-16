# PRAXIS Phase 1: Secure Conversation Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a signed PRAXIS Android v0.4 that pairs to a new authenticated Ichabod gateway, chats through a real local Ollama model and permitted Titan advisory agents, and accurately reports online/offline/error states.

**Architecture:** Keep the existing offline Android UI and native controls; add an isolated Node.js gateway on Ichabod with typed HTTPS endpoints, local device-pair authentication, Titan advisory integration, and loopback Ollama fallback. Treat the WebView as untrusted presentation; Android Keystore/Java owns networking and credentials.

**Tech Stack:** Windows 11 PowerShell + Java 17/Android SDK 35, Android native WebView/Android Keystore/HTTPS, Node.js 24 built-in `node:test`/TLS/crypto/HTTP, systemd user service, Tailscale, Ollama, Titan owner HTTP API. No new build service or public exposure.

**Spec:** `docs/superpowers/specs/2026-10-15-praxis-full-capability-gateway-design.md`

## Global Constraints

- Build in `C:\Users\justi\Documents\PRAXIS_Android_v0.3_2026-10-15`; keep predecessor builds separately archived, existing PRAXIS v0.3 APK, its `%LOCALAPPDATA%\ForgeFront\PraxisSigning` key, and its on-device notes intact.
- On Ichabod use a **new** `/mnt/storage/forgefront-vault/02_PROJECTS/PRAXIS_GATEWAY` directory; do not modify Titan, Athere Mesh, ODIN, Redis, The Britt, Miss Vale Prime, Sentinel, or their units.
- Follow the source authority chain, not model output. Titan `POST /api/chat?agent=` is advisory; `POST /api/commands` is execution and is **out of scope for Phase 1**.
- Gateway binds to Tailscale only and presents a certificate valid for an Android-trusted hostname. If legitimate TLS provisioning is unavailable, stop at an unexposed offline test build; never use `TrustAll`, disabled hostname verification, HTTPS-to-HTTP downgrade, or a guessed URL.
- Never extract `/api/deck/bootstrap` owner tokens. If supported owner credential provisioning is unavailable, expose `AUTH_REQUIRED` for Titan without blocking local Ollama.
- Mobile client identities/signatures are protected by Android Keystore, never JavaScript/localStorage or APK assets. Server-side approved pubkeys and replay nonces reside only in the new gateway's protected state, not Titan storage.
- New Android build versionCode `4`, versionName `0.4.0`, package `com.forgefront.praxis` and the **existing PRAXIS signing key**. No uninstall/reinstall or Android storage reset as an upgrade strategy.
- Tests require red→green, targeted review, full `build.ps1` and real S24 owner validation before status changes from unverified to connected.

## Review Focus

1. **Stolen/replayed signed request:** `praxis-gateway/tests/auth.test.mjs` must reject replay, expired timestamp, wrong body hash, wrong path, and revoked key.
2. **Untrusted voice or page text requesting execution:** `praxis-gateway/tests/chat.test.mjs` must refuse execution-like chat; no Titan `/api/commands` call is allowed in this phase.
3. **Broken TLS, clock skew, or Tailscale offline:** `tests/android/praxis_network_contract.py` and device test must yield clear disconnected states and never cleartext fallback.
4. **Blank agent roster/401/403/429/500:** `praxis-gateway/tests/titan.test.mjs` must provide truthful `AUTH_REQUIRED`/`DENIED`/`BUSY`/`DEGRADED` without an invented assistant identity.
5. **Large/malformed input or cancellation during rotation:** `praxis-gateway/tests/protocol.test.mjs` and `tests/praxis-network-smoke.cjs` must reject oversize, bound output and keep the native callback from crashing a destroyed WebView.

---

## Source tree map

- `praxis-gateway/src/protocol.mjs`: stable typed JSON success/error envelopes.
- `praxis-gateway/src/auth.mjs`: public-key proof, request signing verification, bounded time window, nonce replay cache, key revocation.
- `praxis-gateway/src/pairing.mjs` + `src/pair-cli.mjs`: short-lived pairing challenges, single-owner approval and protected state persistence.
- `praxis-gateway/src/transport.mjs`: HTTPS listener, routing, per-route body size limits, timeouts and response headers.
- `praxis-gateway/src/capabilities.mjs`: health/agent capability registry from actual adapters only.
- `praxis-gateway/src/titan.mjs`: authenticated advisory Titan calls and error mapping (no command executor).
- `praxis-gateway/src/ollama.mjs`: bounded local model messages, response parsing and fallback.
- `praxis-gateway/src/chat.mjs`: route classification and verified provider selection.
- `praxis-gateway/src/server.mjs` + `deploy/praxis-gateway.service`: entrypoint, TLS config, restricted systemd deployment.
- `app/src/main/java/com/forgefront/praxis/PairingIdentity.java`: Android Keystore EC P-256 key, signed request canonicalization.
- `app/src/main/java/com/forgefront/praxis/GatewayClient.java`: native HTTPS transport, pairing, authenticated requests and callbacks.
- `app/src/main/java/com/forgefront/praxis/MainActivity.java`: strictly typed UI bridge, never generic `fetch(url)`.
- `app/src/main/assets/index.html`: enroll/settings/conversation status and native callbacks while preserving current local command flows.
- `app/src/main/AndroidManifest.xml`, `build.ps1`, `package_source.py`: permission, Java compilation, signing, tests and archive.
- `praxis-gateway/tests/*.test.mjs`, `tests/android/praxis_network_contract.py`, `tests/praxis-network-smoke.cjs`: independent contract/e2e tests.

### Task 1: Preserve v0.3 and establish a reviewed working baseline

**Files:** Create `.gitignore`, `docs/PRAXIS_BASELINE_LEDGER.md`; use existing `tests/praxis_acceptance.py`, `tests/praxis_security.py`, `tests/praxis-smoke.cjs`, `build.ps1`.

**Interfaces:** Produces immutable SHA256 of v0.3 APK/source, PRAXIS key reference (not key material), and an isolated `praxis-integration-v04` branch. Existing Java/HTML contracts remain authoritative.

- [ ] **Step 1: Assert baseline:** inspect signed v0.3 package/name, source hashes, `git status` and on-host signing path; explicitly block missing signing identity or mismatched package.
- [ ] **Step 2: Verify baseline:** copy the existing app to an isolated audit workspace first, then run `powershell -NoProfile -File build.ps1` **inside the copy**, plus all three existing test suites. Expected: exit 0; the original v0.3 APK and source hashes remain unchanged; no signing key exported.
- [ ] **Step 3: Create isolation:** if repository has no `.git`, initialize an **unpublished local** Git repository and baseline commit without `build/`, APKs, keys, `*.idsig` or secrets; follow `superpowers:using-git-worktrees` before creating the feature worktree.
- [ ] **Step 4: Capture evidence:** record exact project/head/signing verifier SHA256 in `docs/PRAXIS_BASELINE_LEDGER.md`; test `git status --short` and ignored secret artifact list.
- [ ] **Step 5: Commit** only tracked source and ledger as `chore: preserve praxis v03 integration baseline`.

### Task 2: Secure gateway transport and protocol (no live-source calls)

**Files:** Create `praxis-gateway/src/protocol.mjs`, `src/transport.mjs`, `src/server.mjs`, `praxis-gateway/tests/protocol.test.mjs`, `deploy/praxis-gateway.service`; no modifications to existing distribution service.

**Interfaces:** `envelope({ok,data,error,requestId,source,observedAt})`; `startServer({host,port,tls,router})` → closeable HTTPS server; `GET /v1/health` → redacted, timestamped readiness.

- [ ] **Step 1: Write tests:** malformed JSON returns 400; oversized body 413; unsupported method 405; unknown path 404; missing/mismatched trusted TLS material **prevents binding**; no raw stack or secrets emitted. Probe specific authenticated/unauthenticated paths.
- [ ] **Step 2: Red:** `node --test praxis-gateway/tests/protocol.test.mjs` fails on missing modules.
- [ ] **Step 3: Implement:** strict protocol validation, bounded content types, fail-closed HTTPS, modest timeouts, no CORS wildcard, loopback/mock service for tests. TLS hostname must come from verified Tailnet certificate inventory, not a baked-in example.
- [ ] **Step 4: Green:** `node --test praxis-gateway/tests/protocol.test.mjs` passes; remote `ss -ltn` confirms no public listener. Do not activate production systemd until auth exists.
- [ ] **Step 5: Commit** `feat: add isolated TLS gateway protocol`.

### Task 3: Device enrollment and request verification

**Files:** Create `praxis-gateway/src/auth.mjs`, `src/pairing.mjs`, `src/pair-cli.mjs`, `praxis-gateway/tests/auth.test.mjs`.

**Interfaces:** `verifyRequest({method,path,body,timestamp,nonce,deviceId,signature},store)` → authorized device or typed error; `beginPairing({publicKey,deviceLabel},store)` → 120-second challenge; `approvePairing(challengeId,ownerConfirmation,store)` → bound device; `revokeDevice(deviceId,store)` → revoked record. Pairing routes: unauthenticated *request only* `POST /v1/pair/request`, pending `GET /v1/pair/status/{challengeId}`, cryptographic `POST /v1/pair/complete` after trusted CLI approval. Pair requests limited to 5/10 min per peer, maximum 3 pending. Signed requests use ±120-second clock tolerance and one-use nonce. Canonical signature payload: `PRAXIS-V1\n<METHOD>\n<PATH>\n<SHA256-HEX-BODY>\n<UNIX-MS>\n<NONCE>`, ECDSA P-256/SHA256 DER signatures base64 encoded.

- [ ] **Step 1: Write tests:** valid public key + owner-confirmed challenge enables session; unconfirmed pairing forbidden; expiry, replay, wrong body/path/timestamp, revoked key and request flood rejected; directory and files have restrictive ownership/permissions.
- [ ] **Step 2: Red:** `node --test praxis-gateway/tests/auth.test.mjs` fails.
- [ ] **Step 3: Implement:** Android-compatible SPKI public-key verification with Node crypto, explicit owner approval through authenticated local operator channel (CLI over existing SSH); no pairing by mere Tailscale membership. Persist device registry/used nonces only under isolated gateway state with atomic writes.
- [ ] **Step 4: Green:** all tests pass, permission check on Ichabod, logs redacted. No exposed pair endpoint accepts unauthenticated activation.
- [ ] **Step 5: Commit** `feat: add founder-approved device pairing`.

### Task 4: Titan advisory and Ollama provider adapters

**Files:** Create `praxis-gateway/src/titan.mjs`, `src/ollama.mjs`, `src/capabilities.mjs`, `tests/titan.test.mjs`, `tests/ollama.test.mjs`, `tests/capabilities.test.mjs`.

**Interfaces:** `titan.team()` / `titan.chat({agentId,text})` / `titan.health()` via 127.0.0.1:5050 owner bearer credential provisioned by a supported owner procedure; `ollama.chat({model,messages})` via 127.0.0.1:11434; `discoverCapabilities(adapters)` → supported/available status.

- [ ] **Step 1: Write tests:** Titan 200/401/403/409/429/5xx, allowed/disallowed advisory agent, request timeout; Ollama unavailable/unknown model/invalid JSON/oversize answer; cap registry never names agents the live team API did not return.
- [ ] **Step 2: Red:** `node --test praxis-gateway/tests/titan.test.mjs praxis-gateway/tests/ollama.test.mjs praxis-gateway/tests/capabilities.test.mjs` fails.
- [ ] **Step 3: Implement:** authenticated Titan GET `/health`, GET `/api/team`, POST `/api/chat?agent=<allowed>`; do not call `/api/commands` in Phase 1. Source owner credential provisioned separately through protected service configuration; if unavailable, Titan stays AUTH_REQUIRED. Ollama default is a latency-tested installed model; verify the exact deployment response schema.
- [ ] **Step 4: Green:** automated tests pass, redacted read-only live health/roster checks; local Ollama generated response verified with source/model identity.
- [ ] **Step 5: Commit** `feat: add governed advisory providers`.

### Task 5: Authenticated conversation router and gateway deployment

**Files:** Create `praxis-gateway/src/chat.mjs`, `tests/chat.test.mjs`; modify `src/server.mjs`, `deploy/praxis-gateway.service`.

**Interfaces:** `routeChat({conversationId,message,selectedAgent,identity},providers)` → `{message,source,model?,agent?,requestId,observedAt}`; `GET /v1/capabilities`, `GET /v1/agents`, `POST /v1/chat` are authenticated, typed routes.

- [ ] **Step 1: Write tests:** ordinary question returns tagged Ollama answer, named authorized Titan advisory agent calls only Titan chat; execution-like prompts return `ACTION_NOT_ENABLED`; revoked/suspicious auth fails before provider call; source outage returns honest `DEGRADED`.
- [ ] **Step 2: Red:** `node --test praxis-gateway/tests/chat.test.mjs` fails.
- [ ] **Step 3: Implement:** user-controlled agent selection, no injected tool execution, bounded context, schema validation; deploy under a new unprivileged systemd user unit using already-authenticated host setup, verify trust chain and Tailnet-only binding.
- [ ] **Step 4: Green:** full `node --test praxis-gateway/tests/*.test.mjs`, HTTP auth rejection test, authenticated chat, 5xx and disconnection simulation pass. Verify pre-existing Titan/Mesh/ODIN units and files unchanged.
- [ ] **Step 5: Commit** `feat: deploy authenticated praxis conversation gateway`.

### Task 6: Native Android pairing, TLS and constrained gateway bridge

**Files:** Create `app/src/main/java/com/forgefront/praxis/PairingIdentity.java`, `GatewayClient.java`, `tests/android/praxis_network_contract.py`; modify `MainActivity.java`, `AndroidManifest.xml`, `build.ps1`.

**Interfaces:** `PairingIdentity.getOrCreateKeyPair()`, `PairingIdentity.signCanonicalRequest(method,path,body,ts,nonce)`; `GatewayClient.pair(challenge)`, `GatewayClient.requestJson(route,body,callback)`; WebView only accesses named `Native.requestGatewayAction(op,validatedJson)` operations and `window.PRAXIS.onGatewayResult(safeJson)`. Response envelope is capped at 256 KiB, one conversation input at 2048 UTF-8 bytes, and gateway reply text at 16 KiB; all larger payloads fail with a typed error.

- [ ] **Step 1: Write tests:** `INTERNET` permission only added with `usesCleartextTraffic=false`; no `trustAll`/insecure hostname verifier; no arbitrary URLs in JS bridge; per-operation length cap; key alias is AndroidKeystore only; no secret in HTML.
- [ ] **Step 2: Red:** `python tests/android/praxis_network_contract.py` fails.
- [ ] **Step 3: Implement:** Android KeyStore EC P-256 signing, background-thread `HttpsURLConnection` or restricted Android TLS client, fixed verified host, 8-second connect/20-second read timeout, response-size cap, transient error mapping; update build to compile all Java sources instead of hardcoding one, increment app version to 0.4.0/4, reuse exact signing identity. Keep existing note data untouched.
- [ ] **Step 4: Green:** contract tests plus `powershell -NoProfile -File build.ps1` pass; `aapt dump badging` confirms `com.forgefront.praxis` versionCode 4 with only expected permissions; APK v2/v3 signer certificate fingerprint equals v0.3.
- [ ] **Step 5: Commit** `feat: add protected android gateway connection`.

### Task 7: Real conversation, enrollment and status UI

**Files:** Modify `app/src/main/assets/index.html`; create `tests/praxis-network-smoke.cjs`.

**Interfaces:** Native `onGatewayResult` returns a typed object with `request_id`, `source`, `observed_at`, `ok`, `data` or `error`; JS `openView` and `run` retain local commands, while unmatched free-text is sent via typed `chat` only after pairing.

- [ ] **Step 1: Write browser tests:** settings shows unpaired/pairing/connected/degraded, chat updates transcript with **real source identity**, failed pairing and airplane mode visibly fail, native bridge errors do not discard local notes or change UI state to connected.
- [ ] **Step 2: Red:** `node tests/praxis-network-smoke.cjs` fails.
- [ ] **Step 3: Implement:** pairing screen, connection/agent selector, chat reply cards and accurate status; no fabricated messages; preserve existing Home/Devices/Notes/Tools/Settings navigation and all local commands. Voice transcript uses the same routed text path only after native SpeechRecognizer result.
- [ ] **Step 4: Green:** full browser tests at 360×780, 390×844, 412×915, 844×390 and existing notes CRUD suite pass.
- [ ] **Step 5: Commit** `feat: connect praxis conversation experience`.

### Task 8: Device acceptance, hostile audit and signed release

**Files:** Create `docs/PRAXIS_V04_RELEASE_GATE.md`; modify `package_source.py`, `README.md` and gateway deployment config as required by verified test findings.

**Interfaces:** Concrete release proof includes signed APK checksum, saved installer, gateway health/auth evidence, Titan/Ollama identity, S24 test matrix, 401/403/409/429 handling, revocation proof and source diff.

- [ ] **Step 1: Run negative suite:** no Tailscale, invalid TLS chain, unauthorized phone, replay request, expired pairing, model outage, Titan 401, very long input, malicious tool instruction, logout/revoked device. Expected: explicit error and no source action.
- [ ] **Step 2: Run integration suite:** pair real S24 through owner approval, Ollama chat, Titan allowed-agent conversation, discover agent roster; confirm no Titan commands executed. Capture redacted proof and compare source-unit hashes before/after.
- [ ] **Step 3: Run Android acceptance:** install **as upgrade** to existing PRAXIS using original signer, verify note persistence, tap-to-talk/TTS, device rotation, keyboard/safe area, app background/resume, 15-min runtime, screen fidelity. If no physical device access, label this gate BLOCKED rather than PASS.
- [ ] **Step 4: Run full `build.ps1`, Node gateway tests, browser tests, `apksigner verify --verbose`, APK download/head/checksum; package reproducible source without key/cert/secrets. Do not publish installer if any security/physical gate failed.
- [ ] **Step 5: Commit** `release: verify praxis v04 secure conversation`, preserve signed artifacts and source on Ichabod in a new versioned folder; never overwrite PRAXIS v0.3 or source engines.

## Follow-on execution plans after this release gate

- **Phase 2: Governed Titan missions** will get its own `2026-10-15-praxis-governed-missions-implementation.md` plan before code: immutable plan preview, per-action founder confirmation, direct Titan `/api/commands` authorization (no control-plane bypass), mission proof, replay resistance, deny/timeout paths.
- **Phase 3: Operational adapters** will get its own `2026-10-15-praxis-ecosystem-adapters-implementation.md` plan before code: source-authenticated ODIN read-only first, Content Engine/Revenue Console, agent roster/roles, then individually authorized tools; publishing, trading, sending messages, destructive operations remain specifically approved.
- These are *not* silently considered delivered by Phase 1. Together the plans implement the full approved architecture in verifiable independent slices.

## Phase 1 handoff

- Owner reviews this plan before execution.
- Preferred execution when a fresh subagent executor exists: **Subagent-driven with independent review per task and final whole-branch hostile review**; pairing, permissions and mission governance cannot tolerate unchecked integration mistakes.
- Current available environment has no dedicated fresh subagent executor; **Native** is the executable default with strict task-by-task red/green tests, explicit source diff review, and final hostile audit. If the user connects an approved subagent executor later, switch only at a task boundary.
