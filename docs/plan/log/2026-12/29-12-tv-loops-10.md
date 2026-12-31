# 12-tv-loops: expand free TV visuals to 10 calm loops and add 16-look gallery

Ships: none

Expanded `TV_LOOPS` in `src/lib/tvLoops.ts`, `androidtv/app/src/main/java/app/chromaglass/tv/Loops.java`,
and `tvos/App/Sources/CalmLoops.swift` from 6 to 10 free playable visuals (adding `cell-bloom`,
`oil-and-water`, `soap-film`, and `neon-coral-reef`), added a 16-still Look Gallery browser to both
Apple TV (`LookGalleryView`) and Google TV (`MainActivity.startGallery`) using the hosted look stills
at `https://chromaglass.art/landing/looks/*.webp`, and updated TV casting copy to cover both
ChromaGlass on Mac and ChromaGlass Lamp CG-L1.

## Found
- **12-tv-loops-10** (S, open): render and upload the 4 new 30-minute calm loop `.mp4` files
  (`cell-bloom`, `oil-and-water`, `soap-film`, `neon-coral-reef`) on a Mac GPU via `npm run tvloops`
  to the `tv-loops-1` release (filed in `docs/plan/needs/12-tv-loops-10-mac.md`).
