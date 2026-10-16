# PRAXIS Full-Capability Assistant: Secure Gateway & Live Agent Integration

**Date:** 2026-10-15
**Design authority:** User approved PRAXIS full access through the existing Titan governance/approval structure, with meaningful actions requiring confirmation.
**Review state:** Design specification for founder review. This document does not authorize bypassing source-system access controls.
**Project:** Standalone Android `com.forgefront.praxis` v0.3; Ichabod is the always-on integration host.

## 1. Product intent and constraints

PRAXIS must operate as the user's most capable personal voice-and-text assistant. It must answer through real local models and available approved agents; inspect and control the user's existing services; plan multi-step tasks; report verifiable progress; and hand off authorized missions through Titan. For every capability, the app must distinguish **available**, **connected but degraded**, **not authenticated**, **not deployed**, and **unsupported**. A service being active is not evidence its commands work.

Preserve PRAXIS's existing functioning UI, command controls, local note data, and signing identity for future v0.3 upgrades. Previously retired application builds remain unchanged in their historical archive. Do not edit or replace Titan, Athere Mesh, ODIN, The Britt, Miss Vale Prime, QRA Sentinel, WAKE Engine/Omega, or any source system while integrating. An adapter may *call* an existing authorized API but cannot silently alter its controls or registration. Never expose internal or proprietary mechanisms outside the authenticated user surface. No AI-generated text may by itself authorize a destructive action.

## 2. Verified live evidence (read-only, 2026-10-15)

- Ichabod Tailscale IPv4: `100.77.131.28`; Lenovo to Ichabod SSH verified.
- Titan owner API process/service active at `127.0.0.1:5050`; `GET /health` returns **401** without authentication. Source `packages/api/src/titan-api.js` declares authenticated `GET /health`, `GET /api/team`, `POST /api/chat?agent=...`, `POST /api/commands`, and `GET /api/missions/{missionId}`.
- Titan's `/api/chat` enforces advisory-chat agent eligibility and explicitly rejects execution-class commands with 409, requiring the separate `/api/commands` path. Titan uses bearer authentication and origin restrictions; its owner token must not be extracted into the APK or logs.
- Local Ollama `127.0.0.1:11434` responds: ministral-3:3b, qwen2.5-coder:7b, qwen2.5-coder:3b, llama3.2:3b, llama3.1:8b. This proves local runtime discovery only, not latency, quality, or arbitrary tool-use support.
- ForgeFront Content Engine responds HTTP 200 at `http://100.77.131.28:8765/health`; current access and endpoint permissions beyond health are not yet verified.
- ODIN control and other view services, Athere Mesh Redis, and ForgeFront Revenue Console are running. Their authenticated command contracts, if any, are **not yet independently proven**.
- Existing PRAXIS v0.3 APK manifest grants `RECORD_AUDIO`, `SET_ALARM`, **no INTERNET**. Its core functions are local-only. The current private APK distribution service is not an intelligence API.
- Titan architecture authority file `docs/current/ATHERE_AUTHORITY_AND_SENTINEL.md` distinguishes founder, Miss Vale Prime, The Britt, QRA Sentinel, and specialist agents. Its live wiring is explicitly staged; the spec must verify actual enforcement instead of presuming doctrine is executable.

## 3. Architecture and alternatives

**Selected: additive PRAXIS gateway on Ichabod.** Android ⇆ encrypted, authenticated Tailnet connection ⇆ dedicated PRAXIS gateway ⇆ adapter layer ⇆ existing authenticated source APIs. No anonymous public route. Gateway cannot connect via raw Redis keys or databases to circumvent source governance.

**Rejected A, phone directly calling every service:** creates credential proliferation, CORS/origin incompatibilities, permission mismatch, and wider exposure of Titan endpoints.

**Rejected B, adding PRAXIS handlers directly into Titan/Athere Mesh:** violates the user's integrate-by-add/no-modification requirements and ties the phone's UI release cycle to mission control.

**Rejected C, unrestricted model-generated shell execution:** bypasses permission boundaries, makes AI prompt injection an operator, and prevents reliable auditing.

## 4. Capability contracts

### 4.1 Mobile → gateway
Provision `https://<tailnet-only PRAXIS hostname>/v1/...` using valid TLS verification. Hostname/certificate/port selected only after service and certificate inventory. Client must use Android `INTERNET` permission **only** in a new signed v0.4+ APK, explicit network-security restrictions, finite connect/read timeouts, and user-visible connection states. Reject HTTP cleartext and self-signed bypasses. No hard-coded bearer tokens, gateway password, refresh token, or Titan secrets in bundled HTML/JS or APK assets.

Enrollment is explicit from the authenticated founder's S24 using a single-use, short-lived pairing challenge displayed through a trusted local Ichabod/Lenovo owner channel. Persist device-bound key material through Android Keystore (non-exportable when supported). Server maintains revocable device identity, short-lived sessions, IP/Tailscale-peer binding where reliable, rate limits, and failed-pairing throttles. Gate changes in signing identity or paired device behind re-pairing. Avoid placing raw access credentials in conversations or chat artifacts.

The gateway API:
- `GET /v1/health`: redacted gateway readiness only, never credentials.
- `GET /v1/capabilities`: typed capability IDs, availability, auth state, read/write classification, source/version evidence, and timestamp.
- `POST /v1/chat` with `{conversation_id, message, selected_agent?}`: text reply, provider/source identity, bounded timeout, structured error. Streaming may be added once first-response delivery passes.
- `GET /v1/agents`: dynamically discovered authorized Titan agents. An absent name is not reported as deployed.
- `POST /v1/actions/plan` with `{message, requested_capability}`: immutable plan preview, explicit target and risk classification, bounded scope, expiry, approval requirement, audit ID. No execution.
- `POST /v1/actions/execute` with `{plan_id, confirmation_nonce}`: only after fresh founder confirmation on device and source-policy authorization; idempotency key prevents accidental repeats. Source execution may still deny or require its own approval.
- `GET /v1/missions/{mission_id}`: approved read-only status/proof retrieval, no synthetic success.
- `POST /v1/sessions/logout`: revoke current mobile session.

All endpoints return one structured schema: `{ok, data?, error?:{code,message}, request_id, source, observed_at}`. Validate input sizes and types; no arbitrary URL, shell command, filesystem path, service name, or private API route accepted as a model-generated tool argument.

### 4.2 Gateway → sources
- **Titan first:** use authenticated GET `/api/team`, GET `/health` for capability discovery; verified advisory chat through POST `/api/chat`; submit approved mission commands only through POST `/api/commands`; fetch evidence via GET `/api/missions/{id}`. Verify request format, role allowlist, policy results, and actor identity in read-only tests before any real command. Never scrape a same-origin owner bootstrap token from `/api/deck/bootstrap` or otherwise bypass bearer/origin checks.
- **Ollama local reasoning:** loopback-only `/api/chat` or `/api/generate`, default general dialogue model chosen by actual latency/response evaluation, coding routed to a tested coder model. Model text is untrusted content; tool calls always pass through capability policy and founder confirmation. No pretending local LLM is Miss Vale Prime, The Britt, or Titan.
- **ODIN:** read-only health/status/picks adapter only after identifying the authoritative supported view, response freshness and limitations; no model or pipeline modification. Separate future commands require their own documented approval.
- **Content Engine / Revenue Console:** capability discovery and initially read-only status via documented API; only add actions after checking those products' authorization and delivery safeguards. Never auto-post, email, spend, publish, or delete without explicit review and source approval.
- **Athere Mesh/agents:** ask Titan for live allowed agents and mission results, not direct Redis injection or invented agent registrations. Missing agent is marked missing. No edits to Titan, Redis bus, or agent code.

## 5. Action policy and founder control

**Read:** health, roster, current mission status, documented read-only reports, source-backed information. Allowed without additional per-command approval after authenticated device session.

**Reversible writes:** create local note, draft content, start an explicitly approved job with bounded scope. Preview target, before/after impact, and undo method; confirm when crossing from personal notes into source systems.

**High-impact / external:** deploy, merge, mass files, agent policy change, restart services, change schedules, publish, email, money transfer, trading, delete/overwrite files, grant permissions, alter networks, or touch protected IP. Present exact plan, affected resources and blast radius. Require explicit fresh on-device founder confirmation and respect Titan/Sentinel/source restrictions. Declined/expired plans must not execute.

**Hard denial:** unverified identity, failed auth, unavailable source, mismatched plan hash, stale endpoint discovery, unsigned/injected requests, mismatched device, missing permission, source-policy refusal, or agent-invented commands. No fallback to direct SSH, Redis writes, shell, browser-owner token scraping, or a weaker model execution path.

Founder authority may authorize high-impact operations through an actual authenticated owner path. It does not convert silent AI action into founder authorization. Capture request and decision evidence with secrets and sensitive text redacted.

## 6. Security and operational reliability

Gateway process runs as dedicated unprivileged account/service, binds exclusively to Tailscale, denies default network/public ingress, reads only its own secrets via protected service credentials, and has no arbitrary subprocess runner. Certificate validity is enforced on Android. Store minimal redacted audit metadata (request ID, device ID, approved plan hash, capability, outcome, source, timestamp) with finite retention, owner-controlled deletion/export, and no raw passwords or bearer tokens. Reject SSRF, path traversal, prompt injection requesting policy changes, command replay, oversized payloads, credential leaks, timeouts, and unauthorized agent identity spoofing.

Backoff/circuit-breaker on source failure; clear 'OFFLINE', 'AUTH REQUIRED', 'AWAITING APPROVAL', 'RUNNING', 'DENIED', 'COMPLETED WITH PROOF' states. Treat 401, 403, 409, 429, and 5xx from Titan separately. Source failures never get represented as success. Never silently retry non-idempotent actions. Keep original PRAXIS APK and its signing key safe until native update verified. Back up gateway data and configuration without bundling secrets into source ZIPs.

## 7. Delivery slices and verification gates

1. **Secure gateway + advisory conversation:** typed health and capability endpoints, device-pairing, TLS, authenticated Titan team and chat, Ollama fallback, Android network client. Automated red/green tests; S24 launch/pair/chat/offline recovery proven before moving on.
2. **Governed Titan mission actions:** immutable plan and one-time approval, safe execution via `/api/commands`, mission evidence, denial/replay tests, founder confirmation and source safeguards. No source code changes.
3. **Operational adapters:** ODIN, Content Engine, Revenue Console, broader agents and voice workflows, one verified adapter at a time. Expose only proven actions. Content/outreach publishing gated.
4. **High-standard release:** hostile security audit, fail-closed policy probes, resilience soak, S24 microphone/TTS/keyboard/background tests, latency and battery profile, visual refinement only after functionality. Actual end-to-end logs with redaction, APK signature/upgrade checks, reproducible release bundle.

**Release acceptance:** From physical S24 on Tailscale, authenticated PRAXIS must enumerate allowed agents, complete a real local-model answer, complete a Titan advisory response, read actual mission status, request a safe Titan task with founder confirmation, and display source-proof results. On revoked token, disconnected tailnet, failed source, or rejected high-impact action it must refuse safely and show the correct status. No phase is 'done' from screenshots, mock responses, compilation alone, or model self-report.

## 8. Boundaries and required review

No changes to Titan/Athere Mesh, ODIN, The Britt, Miss Vale Prime, or source control policies are part of this design. Source integrations are strictly additive from outside. Requested 'full access' means *all supported, authorized capabilities*, not unauthorized credential copying or wholesale opening protected databases. The live owner token and source-specific authentication remain private. Existing founder authority and QRA controls must be preserved, not assumed universally implemented.

**Founder review gate:** Confirm this security and authority model before detailed implementation planning and gateway/APK writes. The desired scope and full-system intent have already been approved, so approval here is for the concrete integration contract, not a request to repeat preferences.
