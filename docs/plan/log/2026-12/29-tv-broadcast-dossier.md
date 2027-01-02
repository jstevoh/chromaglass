# 12-tv: Borderless Google TV broadcast lower-third, recording-specific sleeve art, rotating spin snippets, and click-in full dossier on `/tv`

Ships: none

Upgraded the Google TV `/tv` now-playing presentation (`TvNowPlayingOverlay.tsx`, `TvDisplay.tsx`, `src/lib/tvNowPlaying.ts`) to match ChromaGlass's broadcast-minimal 1980s MTV × Criterion visual direction (`songCaption.ts`, `androidtv/films.html`) while adding recording-specific sleeve matching, rotating per-spin listening snippets, and an interactive click-in audiophile dossier:

- **Borderless Google TV Broadcast Lower-Third (`TvNowPlayingOverlay.tsx`):** Replaces the legacy opaque rounded box with floating typography over a feather-soft bottom scrim and analog broadcast key-shadow, keeping the liquid-light plate unobstructed while presenting the track title, artist, album, pressing catalog provenance, rotating discovery snippet, and inline Sound & Craft credit whisper.
- **Recording-Specific Sleeve Matching (`resolveTvSleeveUrl`, `TvPressing`):** Prefers the exact Cover Art Archive release sleeve (`/release/<mb_release_id>/front-500`) whenever a specific recording/pressing is matched, falling back gracefully to release-group or stream artwork on load error.
- **Rotating Per-Spin Discovery Snippets & Click-In Full Dossier (`rotateTvSnippet`, `data-testid="tv-dossier"`):** Tracks per-track spins across repeat plays so listeners discover a fresh angle each listen, and lets them click the lower-third or press `I` (`Info`) on a Google TV remote to open a slide-over Full Audiophile Dossier with all rotating notes (`R` / button to cycle), pressing metadata, studio/recording notes, gear chain, Sound & Craft engineer bios, and lineup (`Esc`/`Back` closes and signals `window.ChromaglassTv?.menu`).

## Found
- **12-tv-dossier-check** (XS, open): Add an automated harness check verifying `resolveTvSleeveUrl`, `rotateTvSnippet` spin rotation, and `tv-dossier` open/close/cycle interaction on `/tv`.

## Notes
- **12-tv**: Existing checks (`npm run lint`, `npm run sizes`, `npm run planlog`, `npm run readmes`, `npm run tv`, `npm run tvremote`) stay green with zero changes to any check bar.
