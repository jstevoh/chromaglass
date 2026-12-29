# 12-tv: Night Lamp warm gel, audiophile Now-Playing placard, and calibration/night sync on `/tv` and Phone TV Ear

Ships: none

Brought three ChromaGlass Lamp CG-L1 living-room upgrades into the Google TV `/tv` display and Phone TV Ear companion while keeping all existing v1 wire invariants and receiver DOM contracts intact:

- **Night Lamp (`Warm Gel & Grey Glass`) on `/tv` (`TvDisplay.tsx`):** Reuses `src/lib/nightLamp.ts` (`NIGHT_MAX`, `NIGHT_STEP`, `nightReadout`). Pressing `N` (or sending `cg-night` via `postMessage`) cycles late-night warm amber gel + OLED dimming (`0 → 0.5 → 1.0 → 1.5 → 2.0`), persisted in `localStorage` and shown with a brief readout (`data-testid="tv-night-note"`) and overlay (`data-testid="tv-night-gel"`).
- **Audiophile Now-Playing Placard & Album-Art Palette Rim on `/tv` (`src/lib/tvNowPlaying.ts`, `TvDisplay.tsx`):** Adds a pure, zero-dependency parser (`parseTvNowPlaying`, `nowPlayingFromSearch`, `normalizeTvPalette`) and tasteful lower-third card (`data-testid="tv-now-playing"`) with cover-art accent rim fed via URL query or `postMessage` (`cg-now-playing`), matching CG-L1's RCA Vinyl / Eversolo / Plex placard.
- **Unified Calibration Sync & Optional Night Control in Phone TV Ear (`src/lib/tvNear.ts`, `PhoneTvEar.tsx`):** Adds `isValidNight`, optional `night` state parsing + coalesced `setNight`, and explicit `sendCalibration` (`Sync to TV` button). Both stay strictly opt-in—`tv-ear-night` renders only when the linked receiver advertises `night`, and `calibration` is sent only on explicit tap—so strict v1 TV receivers see zero extra wire traffic.

## Found
- **12-tv-night-nowplaying-check** (XS, open): Add an automated harness check verifying `N` key warm-gel overlay on `/tv`, `tv-now-playing` placard rendering from `postMessage`, and `TvNearClient.setNight`/`sendCalibration` wire lines.

## Notes
- **12-tv**: Existing checks (`npm run lint`, `npm run sizes`, `npm run planlog`, `npm run readmes`, `npm run tvear`, `npm run tvremote`, `npm run tv`) remain green with zero changes to any check bar.
