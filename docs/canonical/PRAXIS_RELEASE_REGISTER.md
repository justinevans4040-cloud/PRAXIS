# PRAXIS | Release integrity and preservation ledger
**Date:** 2026-10-16. Canonical Git hashes must be resolved from published tags.

## Original PRAXIS v0.3
- Signed `PRAXIS-S24-v0.3.0.apk`: SHA-256 `FC56EE147F3333667E83CBD7F11E44472F0999F29AFE80F8ECD6483AF6ED8925`
- `PRAXIS-SOURCE-v0.3.0.zip`: SHA-256 `6651A1BFB0D3847AB9CAB0C5E45D4698C78B9A9A6E34DD4D63C50D0C4AB14E1B`
- Baseline starting Git commit `36bc539`, tag `v0.3.0-baseline`.
- Original signed APK and source archive remain at `C:\Users\justi\Documents\PRAXIS_Android_v0.3_2026-10-15`.

## PRAXIS v0.4 release candidate
- Signed `PRAXIS-S24-v0.4.0.apk`: SHA-256 `1B59172B9321FD40B6FAC4EAB95BBA68BC0F0DDC2633D7B37ADAE56C5DBC106F`.
- `com.forgefront.praxis`, Android versionCode 4 / versionName 0.4.0.
- Android v0.3 and v0.4 signer certificate SHA-256 both `9bfecb8bdf1fa7cfc5fd64073c36bd462d51cc944adfa2d341e2596700c11f1e`.
- Previous staged v0.4 files preserved in Ichabod `PRAXIS_RELEASE_V04/.backups/pre-20261016/`.
- Final v0.4 source ZIP SHA-256 must be generated **after all documents and manifests are finalized**. Refer to GitHub release checksum manifest, not an intermediate pack.
- Only private GitHub release assets should contain signed APK, complete source ZIP and SHA-256 manifest. No APK, credentials or keystores committed to Git.

## Audit requirements
- Verify candidate source at exact commit hash, signing certificate, test report, release assets and download hashes.
- GitHub release v0.4 is a **prerelease** pending Samsung S24 physical acceptance. The CI workflow is a new independent verification gate and does not itself prove native Android build or hardware readiness.
