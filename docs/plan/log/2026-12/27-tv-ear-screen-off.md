# TV ear: listening with the screen off

Ships: none

Moved TV-ear microphone capture, analysis, UDP sending and the 5 s `still` keepalive into the native iPhone (`TvEar.swift`, `TvNear.swift`) and Android (`TvEar.java`, `TvEarService.java`, `TvNearPlugin.java`) apps so listening continues with the screen off, stopped holding the screen awake on the TV Ear page, and landed the two leftovers from PR #2621.

## Found

No JDK or Android SDK is installed on this Mac, so `TvEar.java`, `TvEarService.java`, and the updated `TvNearPlugin.java` and `AndroidManifest.xml` were written against API 24–36 and Capacitor 8 signatures without compiling or running them here; CI's Android build compiles them.

`df -g /` reported 15 GB free (under the 17 GB floor), so the iOS simulator app build and locked-screen simulator run were skipped; `TvEar.swift` and `TvNear.swift` were typechecked against the iPhone Simulator SDK (`arm64-apple-ios26.0-simulator`) using a local Capacitor stub module instead.

No check on `main` tests the new Swift or Java ears against the kit's made signals, and `scripts/tvear.mjs` is not on `main` yet (it was fetched into `scratch/tvear-look.mjs` for comparison only and never committed). Its checks that expect `awake(true)` while listening and `awake(false)` after Stop/replaced fail by design now that the screen is no longer held awake.

In this Mac's headless Chromium runs, `getUserMedia` produced 0 microphone tracks before and after our edits (27/33 passed before, 25/33 after; the two new failures are the `awake` lines, and `npm run phone`'s own `Recalibrate room` check also reported `Waiting for audio`). Neither `scripts/chromium.mjs` nor `scripts/tvear.mjs` was modified.

`MainActivity.java` still sets `FLAG_KEEP_SCREEN_ON` at launch for the pocket plate and remote. `PhoneTvEar.tsx` calls `releaseAwake()` on Android mount and `TvNearPlugin.listen()` clears `FLAG_KEEP_SCREEN_ON` so the screen is free to sleep while listening; navigating back to the plate within the same Activity leaves the flag cleared until the app restarts.

Battery use over an hour of screen-off listening on real hardware and how Apple's App Review evaluates `UIBackgroundModes: audio` used for room listening rather than playback or recording cannot be verified here; both are tracked in `docs/plan/needs/tv-ear-screen-off-proofs.md`.

The web view's listening (`src/lib/tvEarListen.ts`) is now reached only by the check (`scripts/tvear.mjs` without a native listener).

On the iPhone 17 (iOS 27.2) simulator, `xcodebuild` stalled in `Resolve Package Graph` (empty binary artifacts on this Mac), so a probe app (`TvEarProbe.app`, removed after running) linked `ios/App/App/TvEar.swift` and an instrumented copy of `ios/App/App/TvNear.swift` against the real Capacitor/Cordova xcframeworks (SHA-256 matched) and fed the kit's generated `beat.f32` PCM signal instead of this Mac's microphone. Against the pretend TV (`127.0.0.1:47800`): Stop took `0.015 s` (`isIdleTimerDisabled` stayed `false` when it began `false`), `0.014 s` (kept `true` until Listen, cleared during Listen, restored `true` after), `replaced` took `0.030 s` (`reason=replaced`, restored `true`), and 15 s silence took `15.026 s` (`reason=gone`, restored `true`), releasing the audio session each time. Over 301.68 s in `.background` (with Settings in front; hardware lock cannot be driven by `simctl`), the TCP link, `AVAudioSession`, and `still` heartbeat stayed alive and Stop took `0.088 s` restoring `isIdleTimerDisabled=true`; however, iOS coalesced the probe's `DispatchSourceTimer` feeder to ~3.3 ticks/s (`1170` measures received in `301.685 s`, `96–102` per 30 s), so the 95/100 rate bar and hardware lock screen remain owed on a real iPhone using the hardware `AVAudioEngine` tap. `NWBrowser` transitioned to `ready` and found `Pretend TV` once on the first run; on subsequent runs in the same simulator session it missed the advertisement and the probe fell back to `127.0.0.1:47800` after 6 s.

## Notes

`ios/App/App/TvEar.swift` and `android/app/src/main/java/app/chromaglass/TvEar.java` port `kit/ear/ear.mjs` and `kit/link/measures.mjs` line for line with double arithmetic and float buffers matching JS `Float32Array` rounding and zero allocations inside `push()` and `step()`. Standalone `swiftc -O` verification of `TvEar.swift` against 8 exported kit signals (8136 measures, 237 drums, 4068 packets) measured `maxDiff=3.331e-16`, `drumMismatch=0`, `pktMismatch=0`.

Two leftovers from PR #2621 landed in their own commits first: `TvNearPlugin.java` retries a failed NSD resolve once after 2.5 s (cancelled when discovery stops or the plugin is destroyed), and `PhoneTvEar.tsx` compares `gen !== genRef.current` inside the failed-start `.catch` handler.

`ios/App/App/Info.plist` adds `UIBackgroundModes: audio` and updates `NSMicrophoneUsageDescription`; `public/privacy.html` updates both the iPhone/iPad and Android items to describe screen-off listening, that sound never leaves the phone, that nothing is kept, and that only eight numbers a measure go to the TV on the home network.

`PhoneTvEar.tsx` uses the native plugin's `listen`, `stopListening`, `listeningState`, `level` (~10 Hz) and `listening` events inside the phone apps, shows the platform-specific screen-off sentence, reports interruptions on return without resuming on its own, and falls back to `src/lib/tvEarListen.ts` when a test seam exposes no native listener.
