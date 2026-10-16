# PRAXIS | Safe recovery and verification
**Verified workspace:** `C:\Users\justi\Documents\PRAXIS_integration_work_2026-10-15\.worktrees\praxis-integration-v04`.
**Original preserved v0.3:** `C:\Users\justi\Documents\PRAXIS_Android_v0.3_2026-10-15`.
**Ichabod gateway:** `/mnt/storage/forgefront-vault/02_PROJECTS/PRAXIS_GATEWAY` (`praxis-gateway.service`, loopback 127.0.0.1:18904, private Tailnet HTTPS :8447).
**Ichabod release assets:** `/mnt/storage/forgefront-vault/02_PROJECTS/PRAXIS_RELEASE_V04` (`praxis-v04-download.service`, allowlisted private Tailnet 100.77.131.28:18877).

1. Fetch private GitHub repo and exact annotated release tag. Confirm `git rev-parse HEAD`, file changes, and inspect all claimed capabilities against tests.
2. Retrieve separately versioned GitHub signed APK/source ZIP assets and compare SHA-256 with published manifest. Use `apksigner verify --print-certs` and Android `aapt dump badging` to validate signer, package and version.
3. Before any deployment, preserve original gateway directory, service unit and live pairing state; never copy state to GitHub or release ZIP. Keep dedicated loopback, owner approval, and Tailnet-only HTTPS. Never use public Funnel or bypass signed requests.
4. Native build is `build.ps1`; it runs local Android structural/security/network contracts, Chrome UI checks, Java/Android 35 build, APK v2/v3 signing, app manifest/identity verification and alignment. Signing material remains user-protected outside source tree and must not be re-generated during normal recovery.
5. When the actual S24 can be operated: enable Tailscale, update existing PRAXIS **without uninstall**, pair using owner-confirmed matching device fingerprint and challenge, check signed capabilities, obtain a real response, test offline behavior, voice, notes retention, permissions and Android background behavior.
6. Never infer “full Titan execution” from an adapter test. Other systems remain untouched by PRAXIS. Architecture plans are future scope until individually code-proven.

**Proof:** `AUDIT_2026-10-15.md`, `AUDIT_2026-10-16.md`, `PRAXIS_CAPABILITY_LEDGER.md`, `PRAXIS_RELEASE_REGISTER.md`, `docs/superpowers`, original progress ledger.
