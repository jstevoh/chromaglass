# 9t-6: measure StandingFilm GPU cost on Mac (1-4 patches of 128² on 384²)
Need: mac
Mac: any
Item: 9t-6
Run: npm run stages -- --looks magnet-garden,ferro-paint --grid 384 --seconds 20
Waits: GPU timestamp cost of StandingFilm on Apple Metal (phase stage and full solver step at 384² for 0, 1, 2, 3, and 4 patches of 128² at 8 substeps each, plus per-kernel split across filmFft, filmPressure, filmFlux, filmApply, filmSum, filmTake, filmGather, filmScatter, and film:window); phone three-finger reading remains separate (docs/judging.md:665)
Added: 2026-12-22

In the 2026-12-22 run on `antigravity/feed-9t-6-the-film-cost`, the `maclock`-wrapped GPU timestamp script waited 15 minutes at position `#4 of 4` behind deploy shards on `owner-mac` and `reelreader-mac-2` and was stopped per the 15-minute wait rule. Source verification on `origin/main` (`29983122d`) confirmed `patchSize(384) = 128`, `subs = 8` at both 60 Hz and 30 Hz (`FILM_SECOND = 0.006862 s`), and `108 / 215 / 322 / 429` dispatches/step for 1 / 2 / 3 / 4 patches (`1` `film:window` + `107` per patch, `13` per substep). Run `stages` above and a 1–4 patch `StandingFilm` timestamp pass when the Mac queue is clear.

Reading 2026-12-24 on the MacBook Pro at `fda70ed91` (screen on: lock flag absent, display on, checked before the run; plan log `docs/plan/log/2026-12/24-late-mbp-air-readings.md`): at 384², one layer: magnet-garden step 6.20 ms, draw 1.42 (phase 2.77, carry heat 1.02, thin gap 0.80); ferro-paint step 4.94 ms, draw 0.94 (phase 2.40, thin gap 0.87, carry heat 0.87); both 60 steps a second in a 16.7 ms frame. The 0 to 4 patch sweep and the per-kernel film split are still owed.
