# 34a-9e-5: dissolved acidity in Marangoni flow

Ships: 34a-9e-5

`marangoniFlux`'s mix pass (mode 1) overrode only the soap monolayer (`.g`) and moved the mix's signed dissolved acidity (`.b`, `+` acid, `−` base) at the raw surface speed `u_s` whatever its column already held. Inside a converging soap ring or between flanking soap bands, acidity heaped past `±1`, where `mixUpdate`'s `clamp(m.b + …, -1, 1)` quietly threw away 33–89% of the acid or base in one second; under a central soap burst on a uniform acid plateau, it blew a clean hole down to `0.0223` and lost 31.9% to the clamp.

Added mode 3 to `marangoniFlux` (`src/gpu/wgsl/fluid/oil.ts`), left `.b` untouched in mode 1, and ran mode 3 for `sp[6]` sub-passes per soap substep with `A.b.y = sp[7]` (`SOAP_EXCHANGE_METRES / dx`, 2 mm rest gap over `dx`) in both the soap-only and alcohol+soap branches of `FluidAlcohol.surfaceFlow` (`src/gpu/fluid/alcohol.ts`). Mode 3 models the zero-net-flux Couette–Poiseuille exchange between neighbouring columns (`D = |u_s| · H`): each face carries `min(|c| · H/dx, 0.25) · (sa.b - sb.b)` in `.b` only, keeping `.r`, `.g` and `.a` untouched. Because `sp[6]` holds `|c| · H/dx <= 0.25`, every cell stays a convex average of itself and its four neighbours: conservative to float32 rounding, monotone, symmetric between acid and base, and grid-independent.

Measured with the new `scripts/acidheaps.mjs` (`npm run acidheaps`, 128² and 256², 60 steps at 1/60 s):

- Before (`origin/main`, `8b9b60e7c`): `2/8 checks passed`
  - Line 1 (0.1 acid spot + soap ring): `max 0.0988 → worst 1.0000 → end 0.0039`, total err `3.35e-1`
  - Line 2 (0.9 acid spot + soap ring): `total 57.8549 → 6.3953`, err `8.89e-1`
  - Line 3 (−0.9 base spot + soap ring): `total -57.8549 → -6.3953`, err `8.89e-1`
  - Line 4 (uniform acid plateau + central soap burst): `mid 1.0000 → 0.0223`, err `3.19e-1`
  - Line 5 (uniform acid plateau + flanking soap bands): `mid 1.0000 → 0.1284`, err `7.11e-1`
  - Line 6 (asymmetric soap at `0.45`, probe): `net drift 1.95e+0 (2.11e-2 of one spot)`; symmetric soap at `0.50` (`r = 0.08`): `net drift 3.42e-7 (3.70e-9 of one spot)`
  - Line 7 (128² vs 256² spread): `4.907e-2` vs `4.932e-2` (rel diff `0.5%`, blasted ~13× further than dissolved dye's `3.79e-3`)
- After: `8/8 checks passed`
  - Line 1: `max 0.0988 → worst 0.0988 → end 0.0314` (`0.318×`, err `3.52e-7`)
  - Line 2: `max 0.8890 → worst 0.8890 → end 0.2823` (`total 57.8549 → 57.8549`, err `1.14e-8`)
  - Line 3: `min -0.8890 → worst -0.8890 → end -0.2823` (`total -57.8549 → -57.8549`, err `1.14e-8`)
  - Line 4: `mid 1.0000 → 1.0000`, `max 1.0000`, `err 2.25e-8`
  - Line 5: `mid 1.0000 → 1.0000`, `max 1.0000`, `err 1.03e-7`
  - Line 6: `max 0.4978 → 0.2427`, `min -0.4978 → -0.2427`, `net drift 6.65e-7 (7.17e-9 of one spot)`
  - Line 7: `r² grows 3.726e-3 at 128², 3.721e-3 at 256²` (rel diff `0.1%`, matching dissolved dye's `3.790e-3` / `3.694e-3` in `npm run soap`; err `8.28e-8`, `3.01e-8`)
- Alcohol branch (`alc > 0`, acid spot + alcohol burst + soap ring): `max 0.8890 → 0.3944`, `total 57.8549 → 57.8549`, err `2.76e-7`, 0 GPU errors.
- Also green: `npm run wgsl` (`checked 373 shaders`), `npm run soap` (`all 13 soap checks pass`), `npm run alcohol` (`all 6 alcohol checks pass`), `npm run liquidsgpu` (`32/32 gating checks passed, 3 owed`).

## Found
- **34a-9e-6** (S, open): `npm run soapheap` fails to build on `main` (unrelated to this PR): `scripts/fixtures/soapheap-old/soap.ts.txt` does not export `soapStrength`, which `src/gpu/fluid.ts:61` and `src/gpu/fluid/layer.ts:36` import. Left untouched per the no-edit rule on existing checks.
- **34a-9e-7** (S, open): `marangoniFlux`'s mode 1 still advects `mix.r` (oil) and `mix.a` (Cahn–Hilliard chemical potential `μ`) at raw surface speed; left untouched here to stay within `34a-9e-5`.

## Notes
- **34a-9e-5**: `acidheaps` is added to `package.json` and not yet registered in `scripts/checks.json`. Mode 3 runs whenever soap or alcohol drives `surfaceFlow`; if profiling at 768² shows cost on plates with no acid/base poured, an `acidLive` guard set by `addMix`/`takeOver`/snapshot restore and cleared by `clear`/`clearOil` would skip it.
