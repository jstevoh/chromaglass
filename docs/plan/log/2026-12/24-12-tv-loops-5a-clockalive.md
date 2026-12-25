# 12-tv-loops-5a: add clockalive harness and baseline failure (no fix yet)

Ships: none

Stopped at the time limit with the new reproducer harness (`scripts/clockalive.mjs`, `"clockalive"` in `package.json`) and its baseline failure on `main` (`0760fdc83`), before editing `src/`.

Baseline run (`CLOCKALIVE_OUT=scratch/clockalive-main node scripts/clockalive.mjs` on `0760fdc83`, `320x180`, `10 fps`, `sim 256`, `seed 1101`, `30 s` warm-up + `10 min`, silence, Evolve on, WebGPU on Mac; `2.5 min` render in `152 s`):
- Minute 1: contrast `0.2056` (`100.0%`), light `0.084` (`100.0%`), colour `82.6` (`100.0%`), motion `0.271`.
- Minute 2: contrast `0.2197` (`106.8%`), light `0.092` (`109.7%`), colour `53.7` (`65.1%`), motion `0.269`.
- Minute 5: contrast `0.1496` (`72.8%`), light `0.098` (`116.5%`), colour `54.7` (`66.2%`), motion `0.334`.
- Minute 8: contrast `0.1489` (`72.4%`), light `0.192` (`228.8%`), colour `69.5` (`84.1%`), motion `0.336`.
- Minute 9: contrast `0.1236` (`60.1%`), light `0.209` (`248.9%`), colour `66.8` (`80.8%`), motion `0.368`.
- Minute 10: contrast `0.1196` (`58.2%`), light `0.240` (`285.9%`), colour `70.5` (`85.3%`), motion `0.369`.
- Solver probes (`wallS` `10s` to `150.1s`): `dye mean` dropped `0.692` → `0.126` (`std` `0.475` → `0.059`, `chStd` `1.092` → `0.101`), `bz std` `0.076` → `0.067`, `exc` (with threshold `v > 0.25`) `3.0%` → `0.0%`, `rest` `55.3%` → `31.0%`, `auto` reached `{"thinned":29,"stroked":37,"poured":0,"palettes":0,"kept":0,"rested":23}`.
- Printed verdict: `clockalive: 2 FAIL (worst contrast 58.2% at min 10, min 1 0.2056)` (contrast failed at `58.2%` vs the `80%` bar; BZ `exc` failed at `0.0%` with the harness's `v > 0.25` threshold).

## Notes
- **12-tv-loops-5a**:
  - `src/engine/frame/stepRest.ts` still keeps the reaction feed disabled (`if (wax || reaction) dish.feed = false;`) after `#1620` (`83a069581`, 2026-12-15) reverted `layGelPool`, even though `#1627` (`634274973`) subsequently fixed `Exposure` to an iris gain on light so `npm run gelpool` no longer blows out fresh pools.
  - `scripts/restingdish.mjs:268` currently pins `if (wax || reaction) dish.feed = false;`, `} else if (!s.keepFull && !clear && !reaction) {`, and `!/layGelPool\(/` — any fix that re-enables `layGelPool` in `stepRest.ts` owes a check move there (leave the check untouched and record `check move owed`).
  - Next steps: (1) measure what drives the dye loss (`0.692` → `0.126`) over 10 silent minutes — e.g. `SlowEvolve` drift on `evaporationRate` / `globalSpeed` / `dyeBudget` (via esbuild bundle, since bare Node fails on `src/types`), `stepEvolve.ts` `thinPatch` / `blowAir(..., true)` / zero-dye `autoInject`, and uniform evaporation with no dye return; (2) check the BZ `exc` threshold in `scripts/clockalive.mjs` (currently `v > 0.25`) against Oregonator wave amplitude before treating the second failure as real; (3) implement the physical gel fix (likely restoring diffused `lib/gelPool.ts` pool feeding and/or stopping one-way dye loss on reaction gels) and re-run `npm run clockalive`.
