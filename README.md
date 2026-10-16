# PRAXIS v0.4.0 Private Gateway Release Candidate

**Status:** Compiled signed Android installer and a separate live Ichabod gateway. Physical Samsung Galaxy S24 install, enrollment and end-to-end on-device voice/chat are **NOT yet verified**. Titan requires an owner credential that has not been provisioned. No Titan missions or other source systems are enabled for execution.

## What's implemented

- PRAXIS v0.4 Android APK uses existing package `com.forgefront.praxis` and same v0.3 signing identity for a nondestructive update.
- Dedicated Tailnet HTTPS gateway: `https://ichabodcrane.tail988b17.ts.net:8447`, Tailscale Serve private Tailnet-only route, gateway backend bound to loopback `127.0.0.1:18904`.
- Android Keystore P-256 signed device requests; private key stays on phone; user-approved device pairing, expiration, replay resistance across gateway restarts, owner revocation.
- Real Ollama adapter using loopback API on Ichabod (configured `llama3.2:3b`), with explicit model identity and error handling.
- Authenticated Titan advisory agent discovery and chat adapter, **no /api/commands execution**. Titan agent route needs separately provisioned legitimate bearer auth and will return AUTH_REQUIRED without it.
- Five usable PRAXIS screens, local device status, voice and Android actions, notes create/edit/delete/export, assistant status and pairing Settings.
- No fake agent identities. No hardcoded Titan or Ollama credentials, no unrestricted shell execution.

## Galaxy S24 installation and pairing

1. Turn on Tailscale on the S24. The v0.4 installer is provided through a private allowlisted Tailscale-only HTTP download service, separate from the authenticated HTTPS app gateway.
2. Open and install `http://100.77.131.28:18877/PRAXIS-S24-v0.4.0.apk`. **Do not uninstall PRAXIS v0.3**. It should update in place, preserving local notes. If Android reports a signature conflict, stop and report the message; do not delete data.
3. In PRAXIS, go to Settings and tap **PAIR DEVICE**. A pending challenge lasts 120 seconds.
4. Using an authorized owner terminal on Ichabod, run `PRAXIS_STATE_FILE=/mnt/storage/forgefront-vault/02_PROJECTS/PRAXIS_GATEWAY/state/identity.json node /mnt/storage/forgefront-vault/02_PROJECTS/PRAXIS_GATEWAY/src/pair-cli.mjs list` to obtain challenge ID/device fingerprint. Verify this belongs to your phone, then run the CLI `approve <challenge-id>` and type the exact on-screen confirmation.
5. On S24 tap **CHECK PAIRING**, then **CHECK AI CONNECTION**. Once authenticated, choose local AI and type a real question. Titan roster will remain unavailable if source bearer credentials are not provisioned.

## Security and operation

No existing Titan/ODIN/Athere Mesh/The Britt app or code was edited. Never expose ports 18904 directly, never use Tailscale Funnel for PRAXIS, and do not scrape Titan deck bootstrap owner tokens. The new gateway service starts from its own file tree and its state remains outside APK/source archives.
Keep the existing PRAXIS signing secret under `%LOCALAPPDATA%\ForgeFront\PraxisSigning` on Lenovo.

## Acceptance boundaries

Automated gateway tests, Android browser smoke, APK compilation/signing and downloaded artifact checksum can pass without proving S24 pairing. Do **not** claim user-ready full access or physical mobile validation until the installed app can authenticate, get a real local model response, and report disconnections correctly. All Titan mission execution and ODIN/ForgeFront action adapters remain future phases.

## Canonical project records (private)
- [Source-of-truth authority](docs/canonical/PRAXIS_SOURCE_OF_TRUTH.md)
- [Capability and acceptance ledger](docs/canonical/PRAXIS_CAPABILITY_LEDGER.md)
- [Preserved release hashes and signing evidence](docs/canonical/PRAXIS_RELEASE_REGISTER.md)
- [Restore, verification and operating boundaries](docs/canonical/PRAXIS_RECOVERY.md)
- [Original baseline implementation progress](docs/canonical/PRAXIS_ORIGINAL_PROGRESS_2026-10-15.md)
- [Desktop-built UI evidence](docs/evidence/)
- [Full product capability design](docs/superpowers/specs/2026-10-15-praxis-full-capability-gateway-design.md)
- [Original integration implementation plans](docs/superpowers/plans/)
- [Independent source verification workflow](.github/workflows/praxis-verify.yml)

**Provenance discipline:** GitHub `main` is the canonical source tree for PRAXIS. Original v0.3 and the signed v0.4 release candidate are preserved as separately named, SHA-256 verified **private release assets**. The current v0.4 code is not yet certified by the physical S24 acceptance gate. Architectural plans remain proposals until independently proven by executable code and owner-authorized end-to-end testing.
