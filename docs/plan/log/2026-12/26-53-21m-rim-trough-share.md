# 53-21m: the Foam Cells control's 1.28 overshoot sat in the open-rim trough, not the dish

Ships: none

Found why `npm run foamage`'s control (`foamCoarsen = 0`, 384² Foam Cells lay, seed 7) swung past full in the first second (reported as 1.0007 at 0.1 s, 1.25 at 0.6 s, 1.18 at 1.0 s, 1.208 at 1.7 s in the 20 s log).

**Inside the dish vs on the rim.** A pure-CPU replica of the mix stage (`mixRelax`, `mixMu` + `mixUpdate`, `mixFilmMu` + `mixPhase`) on the exact 384² lay stayed within `-0.00055..1.00015` at step 1 and `1.00000` at steps 6–60 (and `-0.00453..1.00152` at uniform flow 2 cells/step). On the Mac GPU (steps 1–105, `0.02..1.75 s`), every interior cell (`!pastOpenRim`) stayed in `-0.00029..1.00209` (`1.00069` at 0.10 s, `1.00051` at 0.60 s, `1.00036` at 1.08 s, `1.00026` at 1.75 s; 0 cells over 1.01). Every cell over 1.01 (7 at 0.42 s, 16 at 0.60 s, 19 at 0.83–1.42 s, 12 at 1.75 s) lay in the 1-cell grid-edge trough strip (`x == 383`, `y == 383`) where `OPEN_RIM = 0.5` meets the wall. Total oil volume (`in + rim + bead`) held constant at `2952.8` throughout, while oil squeezed into the trough beads grew from `0.0` to `16.9` (0.57%).

**Not new from 12-25: from `18g-8e` (#2055, `f850c8d9a`, 2026-12-23).** GPU ablations on steps 1–65 (`0.02..1.08 s`):

| Variant | Interior max | Rim max (step) | Rim cells > 1.01 at s=65 | `volIn` / `bead` / `tot` |
| --- | --- | --- | --- | --- |
| base (`origin/main` `0fe81d9f6`, `layGapRest` patched in memory) | `1.00209` | `1.28019` (`193,383`, s=65) | `19` | `2939.5` / `11.9` / `2952.8` |
| `no-oiledge` (`hsOilEdge` returning 0) | `1.00209` | `0.48843` (`150,4`, s=65) | `0` | `2952.4` / `0.3` / `2952.8` |
| `cap-rflux` (rim `rf` clamped to `[0, wf]`) | `1.00209` | `1.23006` (`193,383`, s=65) | `20` | `2939.5` / `11.9` / `2952.8` |
| `no-lipin` (`lipIn` returning 1) | `1.00209` | `0.96660` (`190,383`, s=36) | `0` | `2937.8` / `14.2` / `2952.8` |
| `no-om-lipnet` (`lipNet` `om = 0`) | `1.00209` | `1.25349` (`383,194`, s=36) | `16` | `2936.2` / `15.4` / `2952.8` |
| `lipin-open-when-full` (`lipIn` returns 1 once `c_t > 1`) | `1.00209` | `0.99740` (`0,195`, s=65) | `0` | `2939.3` / `12.3` / `2952.8` |

When `hsOilEdge` squeezed oil and water into a trough cell (bead `2.459`, oil `1.825`, share `0.711` at step 20) and liquid later returned into the dish, `lipIn` kept returning `0` even once the trough cell hit `c >= 1.0` and had no water left, concentrating `mixGap` bead oil/height to `1.2815` at step 36 and `1.333` at step 65. On outflow, `rFlux * lipNet` could also exceed `wFlux` (`cap-rflux`: `1.28019` to `1.23006`).

**Changed.** In `src/gpu/wgsl/fluid.ts` (`mixVolumed`), on a thin-gap rim face: when inflow comes from a trough cell with `c >= 1.0` (no water left), set `rf = wf` (stop preferential water-only return), and clamp `rf` into the same-sign range `[0, wf]` so a rim face never carries more oil than total liquid or opposite-sign oil. Water-rich trough cells (`c < 1.0`) stay unchanged.

**Side finding on `origin/main` (`0fe81d9f6`, #2384).** `squeezeUpdate` gained binding 5 (`handT`), updated in `src/gpu/fluid.ts:587` and `src/gpu/fluid/inputs.ts:707-708`, but `layGapRest` in `src/gpu/fluid/core.ts:1204-1205` still passed 3 textures instead of 4, causing a WebGPU validation error in every `clear()`. Reported on PR #2384; left out of this PR to stay in batch.

## Notes
- **53-21m**: stays open for the check change in `scripts/foamage.mjs` (read the share's range every step, compare the coarsening run against the control's range; `docs/plan/needs/53-21m-foamage-step-share.md`) and Mac GPU re-verification of this fix alongside `rimhold`, `oilkept`, `foam`, and `foamage -- --seconds 20`.
