# 38j: ferrofluid Beer-Lambert attenuation from real column thickness

Ships: 38j

Replaced the ferrofluid's invented optical depth (`1.2 + 12 * t^1.3` from cell distance `dc / 1.1` inside the half-full line, plus separate invented film/strand depths with a `0.12` leak subtraction) and invented spectrum `(0.45, 0.7, 1.0)` in `src/gpu/wgsl/plate/phaseChem.ts` with Beer-Lambert attenuation through the actual column thickness in metres:

- **EFH1 optical constants**: Maxwell-Garnett effective medium theory for 7.9% vol magnetite (`Fe3O4`, Querry 1985 CRDC-CR-85034 anchored at 587.6 nm `n = 2.3435, k = 0.12956`) in hydrocarbon carrier (`n = 1.45`, matching `wgsl/ferroDrop.ts`), giving `alpha = (121480, 169404, 261066) m^-1` at `(650, 550, 450) nm`. Divided by `2.2` for display-encoded `outColor` so linear light attenuates by exact `exp(-alpha * h)`.
- **Actual column height**: `view.phase * gapRatio * FILM_H0 * FERRO_LC_METRES` (`~382 um` per full resting cell) from the standing film's pack, and `dropHeight(fuvBase) * FERRO_LC_METRES` in the closeup where `FerroDrop` packs `vel0.z`. Applied consistently to the pool interior, closeup drop `edgeLit`, films (`phFar`), sub-grid strands (`peak < 0.5`), and bioluminescence `glowFilter`.
- **Proof (`npm run ferroblack`, `scripts/ferroblack.mjs`)**: failed on `main` (`2/7` passed: `15 um` read `T=(1.2544, 1.2292, 1.2044)` because of the `0.12` floor, `95 um` read `T=(0.1871, 0.0637, 0.0176)`, thick pool interior rim `501/19332` brown `2.59%`, two magnets `10464/14481` `>= 50 um` pixels brown `72.26%`), and passes with the fix (`7/7` passed: `15.0 um` `T=(0.1633, 0.0798, 0.0203)` vs pred `(0.1619, 0.0789, 0.0200)`, worst rel error `1.8%`; `30.0 um` `T=(0.0264, 0.0063, 0.0004)`, `alpha_R` err `0.3%`; `94.9 um` and `382.0 um` `(0.0000, 0.0000, 0.0000)`; pool rim `0/19332` brown `0.00%`; two magnets `61/14481` `>= 50 um` pixels brown `0.42%`; closeup `ferroDrop` `0/7770` brown `0.00%`).

## Found
- **38j-b** (S, open): `scripts/ferrolook.mjs`, `scripts/ferrodrop.mjs`, `scripts/fingers.mjs`, and `scripts/ferrofront.mjs` surface real downstream effects of removing the fake optical depth and `0.12` floor (tracked in `docs/plan/needs/38j-ferro-checks.md`).

## Notes
- **9aa**: measuring `ferro-paint` (`scripts/ferrofront.mjs`, `N = 128`, 40 steps) shows `51.4%` of the plate sits at `phase = 0.12–0.50` (`46–191 um`) and only `6.0%` below `0.01`. Under real EFH1 Beer-Lambert that leak absorbs almost all dye light (`ferrofront` dye luminance `0.28 -> 0.02`, colourfulness `132 -> 24`), whereas `Magnet Garden`'s ground stayed `0.23` and `npm run domes` stayed `4/4` (`gaps 99%`).
- **29a-11**: `npm run ferrodrop -- --owed=29a-11` already passes `29a-11` on this branch (pre-existing on `main`), so `29a-11` is owed removal from `--owed` in `scripts/checks.json`.
- **38j**: `npm run spikes` read `6/7` (`10` of `12` domes lit vs `3.5` at their feet, `2.86x` against the `3x` bar). `npm run leandisplay` passed every ferrofluid look (`0 of 102400 bytes differ`); 6 non-ferro looks (`milk-marble`, `red-cabbage`, `roy`, `soapy-mess`, `gel-pool`, `slit-gate`) differed by 1-3 bytes on Apple M4 SwiftShader/Metal.
