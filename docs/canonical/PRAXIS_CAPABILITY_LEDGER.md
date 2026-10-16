# PRAXIS | Capability and acceptance ledger
**Verified as of 2026-10-16.** Never equate planned interfaces with demonstrated runtime.

| Area | Verified evidence | Actual status |
| --- | --- | --- |
| v0.3 Android | Original signed v0.3 APK and source ZIP SHA-256 verified; immutable baseline Git commit | Preserved historical checkpoint |
| v0.4 Android | Five screens, device status, local notes CRUD, timer/settings/search intents, on-device voice bridge; Android build, signing, app package/version and 23 structural/security/native contract tests | Built, not yet physically installed/accepted |
| Responsive UI | 41 checks at 360×780, 390×844, 412×915 and 844×390; network UI smoke passed | Browser-tested, not a physical S24 test |
| Private Ichabod gateway | Loopback 127.0.0.1:18904, Tailnet-only HTTPS :8447, live HTTP 200 health, active user service | Deployed and reachable |
| Secure identity | Keystore P-256, signed requests, owner-approved pairing, expiry, replay persistence, CLI, 29 gateway Node tests | Implemented; physical S24 enrollment remains unverified |
| Local Ollama | Real server-side llama3.2:3b prompt responded READY; provider and gateway unit tests | Inference verified server-side only |
| Titan advisory roster/chat | Adapter and fail-closed authentication tests | Code ready, owner authentication not provisioned |
| S24 update/voice/offline/data | No physical device installation, signed S24 chat, on-device voice or app-update retention acceptance | **Open release blocker** |
| Titan mission execution | Architecture and planning documents exist, but execution routing not enabled | **Planned, not built** |
| AetherMesh/ODIN/The Britt/ForgeFront/revenue integration | Roadmaps exist, but no confirmed end-to-end integration | **Planned, not built** |

**No production declaration** until owner-approved enrollment, actual model response, local note retention after update, microphone tests and failure/disconnect behavior are verified on the S24.
