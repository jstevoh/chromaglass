# Antigravity notes 2026-12-24
Ships: 54r-1n-b

## Notes
- **54r-1n-b** already shipped by #2047 (`docs/plan/log/2026-12/23-54r-1n-native-soak.md`, folded into `docs/plan/54-gig-instrument-product.md:275` by #2069). It records a known WebKit limitation rather than unbuilt work: `scripts/nativesoak.mjs` lines 219–229 already read memory from `ps` (the app's process tree plus new `com.apple.WebKit.*` processes), and line 276 guards `performance.memory` and returns `null` when absent. No code changed; `54r-1n-b` is listed on `Ships:` so the next plan fold closes and archives it.
