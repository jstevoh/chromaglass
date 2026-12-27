# tv-ear: the phone app as the TV's ear

Ships: none

Added the phone app's direct home-network link to the ChromaGlass TV app (`src/lib/tvNear.ts`, `src/lib/tvEar.mjs`, `src/lib/tvMeasures.mjs`, `src/lib/tvEarWorklet.ts`, `src/lib/tvEarListen.ts`, `src/components/phone/PhoneTvEar.tsx`, `ios/App/App/TvNear.swift`, and `android/app/src/main/java/app/chromaglass/TvNearPlugin.java`), with the `More → Listen for a TV` entry (`data-testid="tv-ear-open"`) shown inside the phone apps or when `window.__tvNear` is installed.

## Found

No plan item or check exists on `main` yet for this work; a check against `window.__tvNear` and the page's `data-testid`s is owed.

This Mac has no Android SDK, Gradle, ADB or emulator, so `TvNearPlugin.java` was written against Capacitor 8's Java signatures and API 24–36 Android NSD/socket APIs without compiling or running it here.

On the iPhone 17 simulator, `dns-sd -lo -R` (loopback only) was not visible to `NWBrowser`; plain `dns-sd -R` was visible, and the probe completed hello and sent 10/10 UDP measures with `hit 0.78`.

## Notes

`src/lib/tvEar.mjs` and `src/lib/tvMeasures.mjs` are byte-for-byte copies of the kit's `ear/ear.mjs` and `link/measures.mjs` (SHA-256 matched; zero numerical difference across all six made signals).

`ios/App/App/Info.plist` now lists `_chromaglass-tv._tcp` under `NSBonjourServices` and mentions ChromaGlass TVs in `NSLocalNetworkUsageDescription`.

`docs/plan/needs/tv-ear-android-compile.md` tracks compiling and smoke-testing the Android plugin against the pretend TV; `docs/plan/needs/tv-ear-real-devices.md` tracks real iPhone and Android runs against a real TV on Wi-Fi and Apple's local network prompt on first use. Both use `Item: 12-tv-2` because `tv-ear` has no plan item on `main` yet.
