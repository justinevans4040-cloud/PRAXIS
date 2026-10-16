# PRAXIS Cross-Device Continuity Design

**Date:** 2026-10-16
**Status:** Approved design specification
**Baseline:** `main@5dae0453e7c85b029881c98f4800e3c789353160`
**Product name:** PRAXIS exclusively

## 1. Purpose

PRAXIS must operate as one personal assistant reached through multiple device-appropriate clients. Ichabod is the central runtime and authority for synchronized assistant state. The Galaxy S24 and Lenovo are clients of the same PRAXIS identity, conversation history, tasks, preferences, and owner-approved memory. No client is a separate assistant and no client may become the authority merely because it has newer local files.

## 2. Success criteria

The first cross-device release is complete only when all of the following are proven:

1. A conversation started on the S24 can continue on Lenovo with the same ordered messages and conversation identity.
2. A conversation started on Lenovo can continue on the S24.
3. Each device uses an independently enrolled and revocable cryptographic identity.
4. Revoking one device immediately blocks that device without affecting another approved device.
5. Ichabod remains the only shared runtime; Lenovo does not host the AI model or authoritative state.
6. The S24 remains a native Android client and Lenovo receives a Windows-appropriate client.
7. Offline clients never invent synchronization success and never silently overwrite newer server state.
8. Existing PRAXIS v0.3 and v0.4 artifacts, signing identity, source history, and active gateway service remain preserved.
9. Titan execution, ODIN, Athere Mesh, The Britt, and unrelated ForgeFront systems remain outside this release.
10. Automated tests, clean CI, and an end-to-end two-device acceptance receipt pass at an exact commit.

## 3. Current verified baseline

- Ichabod runs `praxis-gateway.service` from `/mnt/storage/forgefront-vault/02_PROJECTS/PRAXIS_GATEWAY`.
- The gateway backend is loopback-only and exposed through private Tailnet HTTPS.
- The S24 client uses Android Keystore P-256 device identity and signed requests.
- The gateway supports owner-approved pairing, replay resistance, revocation, bounded Ollama chat, and advisory-only Titan access.
- `v0.4.0-rc.1` is a prerelease pending physical S24 acceptance.
- The gateway currently has no durable cross-device conversation authority.
- Lenovo has secure SSH access to Ichabod but no PRAXIS desktop client.

## 4. Architecture

### 4.1 Central authority

Ichabod owns:

- Conversation IDs and ordered message history.
- Device registry, enrollment state, revocation state, and request replay protection.
- Task records, user preferences, and explicitly approved durable memory.
- Provider routing and assistant responses.
- Synchronization cursors and conflict decisions.
- Append-only audit receipts for state-changing operations.

Clients own only:

- Their private device key.
- A bounded local cache of server-confirmed records.
- Device-specific presentation and local capability adapters.
- Unsynchronized drafts that remain visibly marked until accepted by Ichabod.

### 4.2 Components

1. **PRAXIS gateway extensions**
   - Durable SQLite state store.
   - Conversation, message, device, task, preference, memory, and audit repositories.
   - Versioned synchronization protocol.
   - Existing authentication applied to every private route.

2. **S24 client extension**
   - Reuse the existing Android Keystore identity.
   - Replace local-only conversation behavior with the versioned synchronization API.
   - Preserve local notes unless the owner explicitly promotes selected content into shared memory.

3. **Lenovo client**
   - A Windows client with its own cryptographic identity and owner-approved enrollment.
   - Thin presentation and local capability layer only.
   - No model runtime, canonical database, signing material export, or Android code reuse.
   - Distributed through a signed, checksum-addressed Windows package after acceptance.

4. **Acceptance and recovery tooling**
   - Schema migration, export, integrity verification, and restore commands.
   - Two-device continuity and revocation tests.
   - Source-linked release evidence.

## 5. Data model

SQLite is the initial authoritative store because PRAXIS is single-owner, Ichabod-local, and does not require a distributed database for this release. WAL mode, foreign keys, transactions, bounded retention, and regular encrypted backup are required.

Core records:

- `devices`: immutable device ID, label, public key fingerprint, status, enrollment and revocation times.
- `conversations`: immutable UUID, title, created time, update sequence, archive state.
- `messages`: immutable UUID, conversation UUID, author role, originating device, content, server sequence, timestamps, provider receipt, and integrity hash.
- `tasks`: immutable UUID, title, status, due metadata, origin device, update sequence, and audit fields.
- `preferences`: versioned owner settings with compare-and-swap revision.
- `memory_items`: explicitly approved durable memory only, including provenance and revocation state.
- `audit_events`: append-only event ID, actor device, action, target, result, request ID, timestamp, and integrity hash.
- `schema_migrations`: applied migration number and checksum.

Message ordering is assigned by Ichabod. Clients may generate UUIDs for idempotency, but they may not assign authoritative sequence numbers.

## 6. Protocol

All private requests use the existing signed-request envelope and add:

- `X-PRAXIS-Protocol: 2`
- `X-PRAXIS-Device`
- `X-PRAXIS-Timestamp`
- `X-PRAXIS-Nonce`
- `X-PRAXIS-Signature`
- `Idempotency-Key` for state-changing requests

Initial routes:

- `POST /v2/sync`: upload pending client operations and receive authoritative changes after a cursor.
- `POST /v2/conversations`: create a conversation.
- `GET /v2/conversations`: list server-authoritative conversations.
- `GET /v2/conversations/:id/messages`: read ordered messages.
- `POST /v2/conversations/:id/messages`: submit a user message and receive the persisted assistant response.
- `GET /v2/tasks` and `POST /v2/tasks`: synchronized task access.
- `GET /v2/preferences` and `PUT /v2/preferences`: revision-checked preferences.
- `GET /v2/devices` and `POST /v2/devices/:id/revoke`: owner device administration.
- `POST /v2/memory/:id/approve` and `POST /v2/memory/:id/revoke`: explicit memory governance.

No generic command execution route is added.

## 7. Synchronization and conflicts

- The server cursor is a monotonically increasing sequence.
- Every accepted mutation is atomic and receives a server sequence.
- Duplicate idempotency keys return the original result.
- Messages are append-only; edits create a new audited revision.
- Preference and task updates require the last observed revision.
- A stale revision returns `409 CONFLICT` with current server state.
- Clients present conflicts; they do not silently select a winner.
- Offline drafts remain local until authenticated synchronization succeeds.
- Deletion is tombstoned and audited so an offline client cannot resurrect removed state.
- Server time and sequence, not client timestamps, determine authority.

## 8. Security boundaries

- Tailnet access is necessary but not sufficient; every private route requires a valid enrolled-device signature.
- Private keys never leave the originating device.
- Pairing requires explicit owner approval through the protected local operator channel.
- Request bodies, timestamps, paths, methods, and nonce are covered by signatures.
- Replay windows and nonce records persist across gateway restarts.
- Responses are bounded and contain no secrets, stack traces, provider credentials, or signing material.
- The database and backups are readable only by the PRAXIS service account.
- The Windows client stores its key with Windows CNG/DPAPI protections.
- The Android client continues using Android Keystore.
- Device revocation is checked before every protected operation.
- Shared memory requires explicit approval and includes provenance.
- PRAXIS does not acquire blanket access to Lenovo files, microphone, messages, email, or other systems. Each capability requires a separate constrained adapter and owner permission.

## 9. Failure behavior

- If Ichabod is unreachable, clients display offline state and retain drafts without claiming synchronization.
- If authentication fails, clients stop retry loops and show the exact enrollment or revocation state.
- If provider inference fails, the user message remains persisted with a typed failed-response receipt; no fabricated assistant answer is inserted.
- If schema migration fails, the gateway refuses to start against a partially migrated database and preserves the prior backup.
- If a client submits malformed, oversized, stale, or replayed input, the request fails without changing state.
- If local cache and server state differ, server sequence and audited conflict handling control reconciliation.

## 10. Migration and rollout

1. Preserve and hash the existing gateway tree, service units, v0.3 baseline, and v0.4 prerelease.
2. Build the SQLite repository and migration tooling behind an inactive protocol-v2 feature gate.
3. Add repository and protocol tests before changing active service behavior.
4. Extend the Android client while preserving package name, signer, local notes, and v0.4 behavior.
5. Build the Lenovo client against the same protocol, with an independent device identity.
6. Deploy the gateway migration to an isolated Ichabod staging path and run recovery tests.
7. Enroll one staging Lenovo identity and one S24 identity.
8. Prove bidirectional conversation continuation, offline recovery, replay rejection, and single-device revocation.
9. Back up the prior service state, deploy protocol v2, and retain a tested rollback.
10. Publish a new prerelease only after exact source, artifacts, checksums, CI, and acceptance receipts agree.

## 11. Test and evidence gates

Required automated evidence:

- Database migration, rollback, foreign-key, WAL recovery, and backup-restore tests.
- Authentication tests for valid signatures, wrong body/path, expiration, replay, revocation, and cross-device impersonation.
- Synchronization tests for ordering, idempotency, stale revisions, tombstones, offline drafts, and bounded pagination.
- Gateway tests for provider failure and persisted response receipts.
- Android contract and regression tests preserving Keystore identity and local notes.
- Windows key-storage, enrollment, cache, reconnect, and uninstall-retention tests.
- End-to-end test showing one conversation continued S24 → Lenovo → S24.
- Hostile tests proving one revoked device cannot read or mutate state.
- Clean CI at the release commit.
- Artifact hashes and signed release manifests.
- Physical S24 and Lenovo acceptance recorded separately from automated tests.

## 12. Explicit exclusions

This release does not:

- Modify or integrate The Britt.
- Modify Athere Mesh or Titan.
- Connect ODIN NFL or ODIN NBA.
- Add Titan mission execution or a generic command endpoint.
- Give PRAXIS autonomous write access to email, files, social platforms, trading, publishing, or system administration.
- Replace the Android client with a desktop interface.
- Run the authoritative PRAXIS runtime on Lenovo.
- Delete prior releases, local notes, signing identities, or recovery archives.
- Claim production readiness before physical two-device acceptance.

## 13. Authority and release rule

The canonical source remains the exact reviewed GitHub commit on `main`. A successful build, newer filename, local service tree, or client cache cannot supersede it alone. The cross-device version becomes canonical only when its implementation commits, clean CI, source-linked artifacts, migration receipts, and two-device acceptance evidence agree. Until then, `5dae0453e7c85b029881c98f4800e3c789353160` and `v0.4.0-rc.1` remain preserved as the prior source and release-candidate baseline.
