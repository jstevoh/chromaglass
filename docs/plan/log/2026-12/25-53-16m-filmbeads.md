# 53-16m: filmPush reads the same blurred oil field as the interface it acts on

Ships: 53-16m

When `53-16m` was filed (`24-53-16a-oil-speckle.md`), `capCurve` still carried a separate film law (`KIND_FILM` and `filmFaces`). `13-native-1h-2i` (`972dffbc4`, `#2145`) removed that law and moved Film Hold's disjoining push onto the edge's own pressure jump (`filmPush` in `src/gpu/wgsl/fluid/capFace.ts`).

The closing-film beading still reproduced on `origin/main` (`43a7f9806`) wherever two drops close across a thin water film at `512²`:

- `pair 40/12`, gap 1 cell, 40 steps: `2` water specks, `4` ragged cells (`0` / `0` with Film Hold 0).
- `ring 40/12` (outer 40, hole 22, small drop 12), gap 1 cell, 40 steps: `2` water specks, `5` ragged cells (`0` / `0` with Film Hold 0), and at 80 steps the two water beads (`w3, w2`) remained trapped inside the joined body.
- `pair 60/60`, gap 1 cell, 25 steps: `6` ragged cells (`pair 80/80`: `10` ragged cells).
- `pair 60/60`, gap 2 cells, pushed together (`0.4`, `0.8`, `1.6`): `1` water speck, `2` ragged cells (`mid 0.09`, `0.93`, `1.00`).

**Cause.** In `capCurve`, `grad`, `d`, `curvMid` and `capFlux` all read `soft` (`cs`, the `[1 4 6 4 1]²` blurred oil field from `mixSmooth`). Only `filmPush` walked raw `mix` (`cc`). Once a closing film thinned past `soft`'s width (~1 cell), `soft` had already merged the two drops into a coalescing concave neck (`curvMid`), while raw `mix` still held a 1-cell water slit (`c < 0.5`), so `filmPush` pushed back at full `+1.5·σ·exp(-h/2.5)` and dropped discontinuously to `0` wherever `mix` crossed `0.5`.

**Fix.** In `src/gpu/wgsl/fluid/capFace.ts`, `filmPush`'s sampler was renamed `oilAt` → `softAt` and switched from `cc` (`mix`) to `cs` (`soft`), keeping `capFilmDrain` on `cc` (`mix`) to match `filmDrainStep`. Added the `512²` small-drop-into-ring reproduction line to `scripts/filmhold.mjs` (no existing line, bar or input changed).

Measured (Metal on Mac, plus SwiftShader check on `oilspeckle`):

| Check | Before (`origin/main`) | After (`softAt`) |
|---|---|---|
| `npm run filmhold` (new `512²` line) | `FAIL` — `held: 2 water, 0 oil, 5 ragged, mid 1.00; drops alone: 0 water, 0 oil, 0 ragged, mid 0.97` (`6/7`) | `ok` — `held: 0 water, 0 oil, 0 ragged, mid 1.00; drops alone: 0 water, 0 oil, 0 ragged, mid 0.97` (`7/7`) |
| `npm run filmhold` (crowd, `192²`, 10 s) | `35 → 30` (on `43a7f9806` during control run; `35 → 29` in `test-fixes`) | `35 → 30`, volume `11024.7 → 11024.7` |
| `npm run filmwait` (`192²`) | `4.27 s, 16.00 s` (probe, held arm) | `4.27 s, 16.27 s`, ratio `4.29` (`6/6`) |
| `npm run oilspeckle` (`512²`, 25 steps) | `1` water, `1` oil, `3` ragged (30 Hz: `0`, `0`, `0`) | Metal & SwiftShader: `2` water, `3` oil, `5` ragged (30 Hz: `0`, `0`, `0`; `6/6`; s30 `1` water, `0` oil, `0` ragged) |
| `npm run dropsalive` (`512²`, 60/s, 30 s) | `bodies 35 34 33 34 34 32 32`, oil `0 0 0 0 0 0 0`, water `0`, peak `5.03` | `bodies 35 33 34 34 33 33 30`, oil `0 0 6 1 1 2 4`, water `0`, peak `6.34`, `0` capped/clamped |
| `npm run classicdish` (`384²`) | `10/13` (held `3/18; 2/16`, halo `91.6%/92.8%`, spread `12.49/11.92`) | `10/13` (held `3/18; 2/16`, halo `91.6%/92.8%`, spread `12.49/11.92`) |
| `npm run edgesteps` | — | `6/6` (`0.0271/0.0568` at `512²`, `0.0276/0.0593` at `384²`) |
| `npm run droplaw` | — | `14/14` |
| `npm run foam` | `6/7` (`5.5°`, `82%`, area `97814.9 → 96181.4`) | `6/7` (`6.4°`, `82%`, area `97814.9 → 96184.3`) |

**Tried and rejected.**
- `if (was < 0.5) { return 0.0; }` inside `filmPush` cleaned `dropsalive` oil specks (`0 0 1 3 0 0 0`, `32` bodies, peak `5.80`) and gave `filmwait` `4.53 / 16.00` (ratio `3.93`), but let `pair 60/60 gap=2` at rest merge (`mid 0.71` vs `0.00`), so it was reverted.
- Turning off `mixFilmMu` gave `w=0` on `40/12` but dropped `filmhold` to `35 → 28`, lost `pair 60/60 gap=2` (`mid 0.15`), and worsened `pair 60/60 gap=2` pushed (`w=2`).
- `smoothstep(0, 2, h)` left `rag=2` on `40/12 gap=1` and lost `pair 60/60 gap=2` (`mid 0.74`).
- `smoothstep(0, 1, h)` left `w=2, rag=2` on `40/12 gap=1`.
- Gating `rep` by `smoothstep(0.6, 0.35, midS)` or `smoothstep(0.5, 1.5, h)` lost `pair 60/60 gap=2` (`mid 0.75`, `0.74`).
- Changing `capSpread` width (`0.5×` or `2×`) still beaded (`w=1` and `w=2`).
- Halving `filmPush` made `pair 60/60 gap=1` worse (`w=5`) and lost `pair 40/12 gap=2`.

## Notes
- **53-16m**: `oilspeckle` on `softAt` lands right on the 5-speck bar (`2` water + `3` oil = `5`, step 25 catching the small water drop `(256, 136)` exiting the disc rim; step 30 reads `1` water, `0` oil, `0` ragged). Verified identical on SwiftShader (`{ water: 2, oil: 3, ragged: 5 }`).
