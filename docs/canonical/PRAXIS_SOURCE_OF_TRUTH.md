# PRAXIS | Canonical source of truth
**Authority:** 2026-10-16. **Name:** PRAXIS exclusively. **Android package:** `com.forgefront.praxis`. **GitHub repository:** `justinevans4040-cloud/PRAXIS` (private).

## Immutable provenance
- The `v0.3.0-baseline` Git tag fixes the original PRAXIS Android source before secure network integration. Original v0.3 APK and ZIP are separate, SHA-256 verified archival release assets.
- The `praxis-integration-v04` branch records the individual security, protocol and Ollama foundation commits followed by the v0.4 full integration and release gate commits.
- `main` is canonical source head, not a declaration that a phone-side installation has passed. Release `v0.4.0-rc.1` is a test candidate until S24 validation.
- Never amend published tags, force-push, overwrite original 0.3 files, re-key Android signing or silently replace release files. Prefer new version numbers and independently verifiable hashes.
- Plans/specifications describe intent. Verified status lives in `PRAXIS_CAPABILITY_LEDGER.md` and audit ledgers.
- Prior deprecated code is preserved in immutable Git ancestry and separately isolated historical archives, never as the active PRAXIS runtime. No retired product identity is valid for PRAXIS.
- PRAXIS owns its isolated Android UI and gateway, **not** Titan, AetherMesh, ODIN, The Britt, WAKE Engine or their control plane. Integrations are additive authorized clients only.
- Credentials, signing key, identity state, pending pairing challenges, local private records, and unreviewed build intermediates must never enter the repository.

## Conflict resolution
When GitHub, on-disk worktrees, Ichabod service files, archive ZIPs, historical proposals or prose disagree, compare the executable code, commit SHA, artifact hashes, signing certificate and test evidence. Never trust timestamps or names alone, and never auto-overwrite a competing version. Read-only investigation before any change.
