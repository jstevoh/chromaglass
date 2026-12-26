# 12-ctl-weight: trim unused site media from phone app copies

Ships: none

Added `scripts/cap-trim.mjs` and wired it into `package.json` as Capacitor's
`capacitor:copy:after` hook so every `cap copy` and `cap sync` for Android and
iOS drops the website-only media folders (`video`, `press`, `landing`, `live`)
from the app's copied web directory without altering `dist/` (which Firebase
Hosting, the desktop app and the browser harnesses still use) or either CI
workflow (`android.yml`, `ios.yml`).

On `origin/main` `8bb205bfc`, `dist/` is 94178771 bytes (`android.yml` run
51917790862 artifact `chromaglass-android-debug-apk` is 92761764 bytes zipped;
`dist/video` was already removed in #850). After trimming `landing` (15331051
bytes), `live` (4028917 bytes) and `press` (27415792 bytes), each phone app's
copied web directory drops by 46775760 bytes to 47403011 bytes.

## Found
- **12-ctl-weight-music** (S, open): `dist/music` (37708667 bytes) still ships
  inside the phone apps because `src/lib/musicLibrary.ts` serves the four
  ambient shelf tracks from same-origin `/music/...`, `firebase.json` sends no
  `Access-Control-Allow-Origin` header on `/music/**`, and
  `src/app/useSoundSource.ts` sets no `crossOrigin = 'anonymous'`. Removing
  `music` without both CORS changes (or an owner decision to drop the offline
  shelf on the phone apps) would break playback or feed the Web Audio analyser
  silence.

## Notes
- **12-ctl-weight**: `dist/video` (81 MB) was already removed in #850. `press`,
  `landing`, `live` (and `video` as a guard) are now trimmed on every Android
  and iOS Capacitor copy. Leaving `music` (37.7 MB) is tracked above as
  `12-ctl-weight-music`, and the size line owed in `scripts/controller.mjs` is
  tracked in `docs/plan/needs/12-ctl-weight-check.md`.
