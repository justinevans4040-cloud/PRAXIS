# SDD ledger — plan: docs/superpowers/plans/2026-10-15-praxis-secure-conversation-implementation.md

Authority: docs/superpowers/specs/2026-10-15-praxis-full-capability-gateway-design.md
Ruling: existing Android signing identity and original source are immutable; all implementation remains in new Git worktree; Tailscale Serve SSL terminates HTTPS, dedicated gateway binds loopback only.
Pre-flight: Task 2 transport -> Task 3 auth -> Task 4 adapters -> Task 5 chat router -> Task 6 mobile network -> Task 7 UI -> Task 8 release.
Task 1: complete (baseline branch 36bc539; worktree branch praxis-integration-v04; 18 Python tests + 41 browser checks + full Android signed build PASS).
Original APK SHA256:
FC56EE147F3333667E83CBD7F11E44472F0999F29AFE80F8ECD6483AF6ED8925
Original source ZIP SHA256:
6651A1BFB0D3847AB9CAB0C5E45D4698C78B9A9A6E34DD4D63C50D0C4AB14E1B
