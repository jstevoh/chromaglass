# 22o: update spinslosh mass weighting and water overshoot bar
Need: check
Item: 22o
Run: npm run spinslosh
Waits: two updates in scripts/spinslosh.mjs after PR #1907 replaces the staircase rim with merged cut cells
Added: 2026-12-22

PR #1907 (`src/lib/slosh.ts`, `src/gpu/wgsl/slosh.ts`) removes the staircase rim (22o) by giving
each rim cell its merged cut-cell area fraction `alpha` (`0.5224..1.4559`, total `3216.9908772759477`
against exact `3216.990877275948`, diff `-4.55e-13`). Four lines in `npm run spinslosh` now fail
strictly on pre-22o assumptions in `scripts/spinslosh.mjs` (which this branch leaves untouched):

1. `scripts/spinslosh.mjs:140` `mass(d)` sums `d.h[k]` without `d.alpha[k]`. Because `h[k]` is
   physical depth and merged rim cells do not have unit area, unweighted sums drift when water
   heaps against the rim (`5.89e-4` in test 1, `2.57e-4` and `2.07e-3` in test 8 on water at 4.7
   and 9.4 rad/s). `d.mass()` (weighted by `alpha`) reads `5.77e-8`, `7.70e-9`, and `-2.82e-8` on
   those same three runs. Update `mass(d)` to call `d.mass()` (or weight by `d.alpha[k]`).
2. `scripts/spinslosh.mjs:237` pins water hard-stop overshoot to `angle / angleWant < 0.9` with
   the comment `(22o's rim takes a quarter)`. With 22o's staircase drag removed (`-20.82%` ->
   `-0.39%` at `r = 0`, `t = 0.40 s`), water overshoots `6.24 rad (357°)` past the stopped glass,
   `104%` of `Ω/k_0 = 6.00 rad` (`k_0 = 0.3333 /s`, heaped `k_eff = 0.3022 /s` at the stop;
   integrating `dω/dt = -k_eff(t) ω` from `t = 16.05 s` gives `angOde = 6.085 rad` vs
   `angSim = 6.207 rad`, ratio `1.0201`). Default Thickness moved from `74%` to `88%` of `Ω/k`.
   Update the water overshoot bar (and consider weighting `relSpin` / `kEff` by `d.alpha[k]`) to
   match the cut-cell rim.

When `scripts/spinslosh.mjs` is updated on PR #1907 and `Measure · logic` turns green, delete this
file.
