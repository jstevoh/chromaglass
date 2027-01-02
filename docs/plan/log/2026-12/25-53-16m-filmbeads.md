# 53-16m: filmPush checks soft for bridged films while measuring h on raw mix

Ships: 53-16m

When `53-16m` was filed (`24-53-16a-oil-speckle.md`), `capCurve` still carried a separate film law (`KIND_FILM` and `filmFaces`). `13-native-1h-2i` (`972dffbc4`, `#2145`) removed that law and moved Film Hold's disjoining push onto the edge's own pressure jump (`filmPush` in `src/gpu/wgsl/fluid/capFace.ts`).

After merging `origin/main` (`5678193bc`, including `#2523` and `#2611`), what `main` does wrong on the closing-ring line in `scripts/filmhold.mjs` has changed: the beads and ragged cells are gone (`2 water, 0 oil, 5 ragged` on `43a7f9806`), and now the small drop has not closed through the film by step 40 (`held: 1 water, 0 oil, 0 ragged, mid 0.23; drops alone: 0 water, 0 oil, 0 ragged, mid 0.99`, reviewer reading on `2cdbae8`, 2027-01-02). `#2523` and `#2611` also eliminated the `oilspeckle` oil specks (`2 water, 3 oil, 5 ragged` → `2 water, 0 oil, 0 ragged` on both `main` and this branch) and the `dropsalive` oil specks across all four tested seeds (`11`, `1`, `7`, `23`).

**Cause.** In `capCurve`, `grad`, `d`, `curvMid` and `capFlux` all read `soft` (`cs`, the `[1 4 6 4 1]²` blurred oil field from `mixSmooth`), while `filmPush` alone walked raw `mix` (`cc`). Once a closing film thinned below `soft`'s width (~1.5 cells), `soft` had already bridged the two drops into one body with a concave neck (`curvMid`), while raw `mix` still held a thin water slit (`c < 0.5`), so `filmPush` pushed back against the neck, trapping water (`mid 0.23` on current `main`) or breaking it into beads (before `#2523`/`#2611`).

**Why walking `soft` alone regressed `foamcrowd`.** Replacing `oilAt` with `softAt` everywhere in `filmPush` (the earlier `61c21ad0` patch) passed `filmhold` (`7/7`), `oilspeckle` (`6/6`, `2` water, `0` oil, `0` ragged), and `dropsalive` (`0` oil specks on all four seeds), but after `#2523`/`#2611` it failed `foamcrowd` (`6/9`, `stick` merged `7 → 5`, films `4.38 → 2.99`) and `filmrate`'s control (`2.06`, `2` steps capped vs `main`'s `2.52`, `81` capped). Measuring `filmPush` on `foamcrowd`'s `stick` arm showed two effects:
- On thin slits where `soft >= 0.5` while `mix < 0.5` (e.g. step 75 at `(59, 55)`, step 100 at `(60, 39)`), `softAt` walked straight through the adjacent drop to a farther water gap (`h = 5.77–6.91`) and returned `-1.0·σ` full `filmStickWell` attraction where raw `mix` saw `h = 0.07–0.22` (`+1.38 to +1.46·σ` repulsion).
- Even on separated drops (steps 1–15), the 2D `[1 4 6 4 1]²` blur shifted curved drops' `0.5` contours inward, inflating `h` by `+0.10 to +0.14` cells (`mean(hS - hR)`), which strengthened `filmStickWell` (`0.605` vs `0.556` at step 1) and slightly weakened `rep` (`0.072` vs `0.087`).

**Fix.** In `src/gpu/wgsl/fluid/capFace.ts`, `filmPush` keeps `oilAt` (raw `mix`) to measure the unblurred film thickness `h`, and checks `softAt` (`soft`) along the walked water film (`minS`), returning `0.0` if `soft` has already bridged the film (`minS >= 0.5`). `capFilmDrain` stays on `cc` (`mix`) to match `filmDrainStep`. Also added `--seed=<n>` (default `11`) to `scripts/dropsalive.mjs` (no other input or bar changed), and kept the `512²` small-drop-into-ring closing reproduction line in `scripts/filmhold.mjs`.

Measured (Metal on Mac, against merged `origin/main` `5678193bc`; `filmhold` line 7 `main` reading from the reviewer's 2027-01-02 run on `2cdbae8`):

| Check | `origin/main` (`5678193bc`) | Branch (`oilAt` + `minS >= 0.5` gate) |
|---|---|---|
| `npm run filmhold` (new `512²` line) | `FAIL` — `held: 1 water, 0 oil, 0 ragged, mid 0.23; drops alone: 0 water, 0 oil, 0 ragged, mid 0.99` (reviewer on `2cdbae8`) | `7/7` — `held: 0 water, 0 oil, 0 ragged, mid 1.00; drops alone: 0 water, 0 oil, 0 ragged, mid 0.99` (crowd `35 → 29`, volume `11024.7 → 11024.7`) |
| `npm run filmwait` (`192²`) | `6/6` (`4.27 / 16.00 s`, ratio `4.21`) | `6/6` (`4.27 / 16.00 s`, ratio `4.07`) |
| `npm run oilspeckle` (`512²`, 25 steps) | `6/6` (`2` water, `0` oil, `0` ragged; 30/s: `1` water, `0` oil, `0` ragged) | `6/6` (`2` water, `0` oil, `0` ragged; 30/s: `1` water, `0` oil, `0` ragged) |
| `dropsalive` (`512²`, 60/s, 30 s, seeds `11, 1, 7, 23`) | oil `0` on all 4 seeds, water `0`, bodies `35/34/39/39`, peaks `2.48/2.70/2.84/2.29` | oil `0` on all 4 seeds, water `0`, bodies `35/34/39/39`, peaks `2.48/2.70/2.84/2.29` |
| `npm run foamcrowd` | `9/9` (`2.29 -> 3.00`, `4.44 -> 3.85`, flat `12.3`, `7` bodies) | `9/9` (`2.29 -> 3.00`, `4.44 -> 3.82`, flat `12.2`, `7` bodies) |
| `npm run foam` | `6/7` (`97814.9 → 96122.2`, line 7 red on main) | `6/7` (`97814.9 → 96119.1`, same line 7) |
| `npm run edgesteps` | `1 FAIL` (control `384²` `0.0582 < 0.08`; `512²` `0.0218/0.0446`, `384²` `0.0261/0.0557`) | `1 FAIL` (control `384²` `0.0582 < 0.08`; `512²` `0.0218/0.0446`, `384²` `0.0261/0.0557`) |
| `npm run droplaw` | `14/14` | `14/14` |
| `npm run pinch` | `6/6` | `6/6` |
| `npm run substeps` | `17/17` (`0.27362`, `13.6` grids) | `17/17` (`0.27363`, `13.6` grids) |
| `npm run filmrate` | `2/2` (ask `1.94`, control `2.52`, `81` capped) | `2/2` (ask `1.92`, control `2.34`, `29` capped, `5` kicks capped) |
| `npm run capbound` | `16/16` | `16/16` |
| `npm run oilgrid` | `13/13` | `13/13` |
| `npm run oiltrace` | `16/16` | `16/16` |
| `npm run beadstand` | `2 failed` (same lines: `0.72`, `acid-trip 4.36 vs 3.67`) | `2 failed` (same lines: `0.72`, `acid-trip 4.36 vs 3.67`) |
| `npm run beadmask` | `26/27` (same line: `moved() into the view false`) | `26/27` (same line: `moved() into the view false`) |
| `npm run wgsl` | — | `checked 436 shaders` |

The two water specks in `oilspeckle` (line 3, identical on `main` and this branch) sit at `(303.7, 67.4)` / `(253.4, 134.4)` on `main` and `(303.8, 67.5)` / `(253.8, 134.8)` on the earlier `softAt` build, sizes `27–28` and `25–26` cells; there are `0` oil specks and `0` ragged cells.

**Tried and rejected.**
- Pure `softAt` replacing `oilAt` in `filmPush` (`61c21ad0` merged onto `5678193bc`): passed `filmhold` (`7/7`), `oilspeckle` (`6/6`, `2` water, `0` oil, `0` ragged), and `dropsalive` (4 seeds, `0` oil specks, peaks `2.04/1.83/2.43/2.20`), but failed `foamcrowd` (`6/9`, `stick` merged `7 → 5`, films `4.38 → 2.99`) and `filmrate` control (`2.06`, `2` steps capped).
- `softAt` with `if (!out) { ... else if (i >= 4) { return 0.0; } }` (`cand1`) and with `filmStickWell` alone switched back to `oilAt` (`cand4`): both still failed `foamcrowd` `stick` (`7 → 3` and `7 → 5` at 4 s) and `filmrate` control (`2.20`, `0` steps capped on 1 kick).
- `oilAt` + `minS >= 0.5` with an extra midpoint sample `softAt(start - into * 0.5 * (near + at), n)`: dropped `foamcrowd` `stick` to `6` bodies at step 111 (`8/9`), whereas without the extra sample it stayed at `7` bodies through 4 s (`d = 3.24–3.86` across steps 31–116).
- Earlier `43a7f9806` dead ends (kept from the first round): `if (was < 0.5) { return 0.0; }` inside `filmPush` let `pair 60/60 gap=2` merge (`mid 0.71`); disabling `mixFilmMu` dropped `filmhold` to `35 → 28`; `smoothstep(0, 2, h)` and `smoothstep(0, 1, h)` failed `pair 40/12 gap=1` or `pair 60/60 gap=2`; gating `rep` by `smoothstep(0.6, 0.35, midS)` or `smoothstep(0.5, 1.5, h)` lost `pair 60/60 gap=2`; scaling `capSpread` width (`0.5×` or `2×`) still beaded; halving `filmPush` worsened `pair 60/60 gap=1`.

## Notes
- **53-16m**: `origin/main` with `#2523` and `#2611` no longer breaks the closing ring into beads (`2 water, 0 oil, 5 ragged`); instead it leaves the water unclosed at step 40 (`1 water, 0 oil, 0 ragged, mid 0.23`). Gating `oilAt`'s film push on `minS >= 0.5` closes it cleanly (`0 water, 0 oil, 0 ragged, mid 1.00`) while keeping `foamcrowd` `9/9`, `oilspeckle` `6/6` (`0` oil specks), `dropsalive` `0` oil specks across 4 seeds, and `filmrate` `2/2`.
- **53-16m**: `pair_check.mjs` (`512²`, 40 steps at rest) on `origin/main` (`5678193bc`) reads `p60_60_g2` `0/0/0 mid 0.793`, `p40_12_g2` `0/0/0 mid 0.007`, `p40_12_g1` `2 water, mid 0.653`, `p60_60_g1` `2 water, mid 0.795`; with this fix: `p60_60_g2` `0/0/0 mid 0.943`, `p40_12_g2` `0/0/0 mid 0.007`, `p40_12_g1` `0/0/0 mid 0.994`, `p60_60_g1` `0/0/0 mid 0.842`.
