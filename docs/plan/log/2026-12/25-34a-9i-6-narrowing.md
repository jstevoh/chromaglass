# 34a-9i-6: bound cover-glass slide and curb song-driven hue narrowing (partial, Mac GPU after-run owed)

Ships: none

Partial work pushed at the session time limit before the post-fix Mac GPU runs completed.

On unmodified main (204fa5fd3), `node scripts/narrowing.mjs --only acid-trip,cyberpunk --secs 180 --sim 256 --silent` failed `3/5`: Acid Trip went `83.4% → 55.3%` (kept `66.3%`, outer `77% → 40%`, `L/R 31%/80%`, mean `0.65 → 0.32`, hue `77.2° → 47.8°`) and Cyberpunk Neon went `98.3% → 74.8%` (kept `76.1%`, outer `98% → 65%`, `L/R 59%/91%`, mean `0.51 → 0.35`, hue `28.2° → 6.7°`). With the 128 bpm club song (`384²`, 180 s), all six fixed looks kept at least 85% coverage (`9/9` passed), while hue spread collapsed on Cyberpunk Neon (`28.5° → 3.3°`, 12%), Acid Trip (`77.6° → 14.4°`, 19%), and Macro Bead (`76.6° → 18.6°`, 24%). With `scripts/fixtures/songs/5-gymnopedie-no-1.opus` (`256²`, 180 s), Acid Trip kept `96.0%` (`min 78.7%`, `L/R 65%/98%`, hue `77.3° → 18.1°`) and Cyberpunk Neon kept `86.0%` (`min 83.6%`, `L/R 72%/96%`, hue `28.2° → 4.4°`). With `scripts/fixtures/songs/2-werq.opus` (`256²`, 180 s), Acid Trip kept `101.1%` (`min 82.9%`, `L/R 73%/98%`, hue `77.1° → 21.2°`) and Cyberpunk Neon kept `87.5%` (`min 84.1%`, `L/R 72%/98%`, hue `28.3° → 2.8°`).

This change adds `scripts/narrowing.mjs` and the `narrowing` script in `package.json`, bounds `glassSmear`'s cover-glass slide in `src/lib/glassSlide.ts` (`GLASS_STROKE = 0.025`, `CoverSlide`) wired from `src/sim/fluidSimulation.ts` (`coverSlide.reset()` and `coverSlide.bound(...)`) so LFO 1 strokes back and forth inside the dish rather than flushing dye off the open rim, and updates `src/presetsBeat.ts` to gate `KICK_STIR` (`threshold 0.3, release 0.08, depth 0.18`), lay Cyberpunk Neon and Acid Trip flat (`plateUpright: 0`), move Cyberpunk Neon and Macro Bead's color route from `timbre` to `treble`, and trigger Acid Trip's `surfactantFlow` on the snare rather than the continuous level.

## Notes
- **34a-9i-6**: Post-fix Mac GPU verification (`npm run narrowing` with song and `--silent`, plus `neonmix`, `forces`, `driftrate`, and `smear`) did not finish before the session stopped waiting on the `owner-mac` deploy queue. If Acid Trip stays under 85% silent over 180 s once `CoverSlide` stops flushing the left side, check its `evaporationRate` decay too.
