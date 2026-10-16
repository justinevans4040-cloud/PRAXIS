# PRAXIS Android v0.3.0

**Release:** Standalone installable Android APK, not a picture or a browser-only prototype.

PRAXIS is an independent Android application, package `com.forgefront.praxis`. Its interactive Control Deck is programmed in bundled HTML/CSS/JS and hosted inside a restricted native Android WebView. It has a custom WAKE-themed futuristic runic orb, layered artwork, responsive chrome, a functional navigation deck, and a new PRAXIS launcher icon.

## Real installed features

- **Home:** animated rune ring / microphone activation button, real battery and device information, honest offline Ichabod AI status, local command entry, quick actions.
- **Devices:** model, battery percentage, Android version, diagnostics, Android settings.
- **Notes:** write, save, edit, delete, Android Sharesheet export; persisted in this app's local storage only.
- **Tools:** battery, status, time/date, Android timer intent, Android settings intent, Android browser searches, transcript and commands.
- **Settings:** spoken replies, reduce animation, clear command transcript. Voice activated only by tap, not passive recording.
- **Native Java bridge:** Android microphone permission flow, on-device speech recognition only if supported, Android TTS, battery query, share text, external Android intents. No INTERNET permission.

## Installation

1. Connect Samsung Galaxy S24 to Tailscale and open `http://100.77.131.28:18876/PRAXIS-S24-v0.3.0.apk`.
2. In Android Chrome Downloads open the APK and allow **Install unknown apps** for Chrome if prompted. Review permission request; PRAXIS requests microphone only when activating voice.
3. Open **PRAXIS**, type `status` and `battery`, test Notes create/edit/delete, confirm the timer app opens, then test on-device voice recognition. No always-on listening.

## Security and limits

- No API keys or Wi-Fi network credentials; no internet permission; no remote AI endpoint fabricated. **Ichabod AI is NOT CONNECTED.**
- Screens are working app UI, but the visual is an **authored functional interpretation** of the screenshot reference, not pixel-perfect reproduction of the generated cinematic landscape.
- The source and artifact are separate from v0.1/v0.2 JARVIS. No Odin, Titan, AetherMesh, or Britt file edits.
- Android APK and browser logic tests pass; **physical S24 on-device runtime, voice provider and battery behavior remain unverified** until installed. Do not claim production release readiness.
- APK signing identity resides in `%LOCALAPPDATA%\ForgeFront\PraxisSigning` on the Lenovo; safeguard that directory for future updates.
- Uninstalling PRAXIS clears local notes; share/export them first.

## Rebuild
Run `build.ps1` using Windows PowerShell on the Lenovo with JDK 17, Android SDK build-tools 35, Node/Chrome present.
