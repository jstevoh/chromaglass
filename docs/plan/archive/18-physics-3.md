# Archive: 18. The physics under the look: where the plate imitates a result instead of simulating it (continued)

The closed items of [`docs/plan/18-physics-3.md`](../18-physics-3.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## 18m. A drop slumps under its own weight (replaces a drop that sits or blurs)

- ~~**18m-5. The grid filter makes dye at a drop's rim.**~~ **Shipped**: `dampGrid` takes its clamp's excess back across the 7×7 neighbourhood around the stencil (`dampGridCurv`, `dampGridLimit`, `dampGrid`); story and numbers in [`docs/plan-shipped.md`](docs/plan-shipped.md).
- ~~**18m-5a. Run `npm run slump` with the grid filter on.**~~ **Shipped**: checks 1 to 11 run with `dampGrid` on, and check 14 holds the glycerine drop's dye and front to the filter-off run; story in [`docs/plan-shipped.md`](docs/plan-shipped.md).
- ~~**18m-5b. The grid filter's three passes each work out the stencil again.**~~ **Shipped**: `dampGridCurv` stores c, `dampGrid` writes only near a clamp and reads β once per workgroup; the dye is the same to the bit, and the stage's Metal time fell by a third to a half; story in [`docs/plan-shipped.md`](docs/plan-shipped.md).
- ~~**18m-5c. The grid filter still reshapes a slumping drop's edge.**~~ **Shipped**: `[lo, hi]` is held to `here` unless the cross-curvature `m = δx²δy²f` oscillates along both grid axes (`ax & ay` in `dampGridCurv`, `dampGridLimit`, `dampGrid`), `npm run slump` 14b holds the 2% front to +0.000 mm of the bare run's at 2 s and 20 s, and `--owed=front` is removed from `scripts/checks.json`; story and numbers in [`docs/plan-shipped.md`](docs/plan-shipped.md).
- ~~**18m-1a. Implicit backward-Euler slump step and grid-independent inertial flux.**~~
  **Shipped** (#1038). The explicit substeps (`SLUMP_SUBSTEPS =
  20` against `SLUMP_FACE = 0.24`) and the per-face `min(a, 0.24)` guard are gone: the slump is a
  backward-Euler step `(I − Δt∇·K∇)A = Aⁿ` with lagged K, red-black sweeps from Aⁿ (`slumpSmooth`)
  and the fluxes taken from what they reach (`slumpApply`), so the dye is kept exactly whether the
  sweeps converge or not; the substep's last half-sweep keeps the mean of its two half-states, which
  takes a red-black solve's one-coloured residual off the plate (a checkerboard of 1.4% of the
  pool's dye at three sweeps without it). The inertial regime is a cap on the layer's flux, `|K∇A| ≤
  u_f A`, the Froude speed of the faster of a face's two cells, not `K_inert = u_f Δx`: the deep
  heavy pool of `npm run slump` 12 at 2 s stood at 1.07 in its middle on 256², 1.96 on 1024² before
  (CPU model of main's kernels; lab numbers in the PR), 1.048 on every size after (`npm run slump`
  15, 768² against 1024²). Substeps keep the fastest front under a cell (`SLUMP_COURANT`), up to
  `SLUMP_SUBSTEPS = 8`; sweeps `2a + 2`, 4 to `SLUMP_SWEEPS = 12`; the plan is
  `src/gpu/fluid/slump.ts`. Not the thin gap's multigrid: the solve's reach is a few cells a step,
  and sweeps match a two-cycle V-cycle's front to 0.01 mm at 512² (wgsl/slump.ts says why). Open
  after it: **18m-1b**.
- ~~**18m-2. Coloured water in oil is a puddle, not a current.**~~ (shipped 2026-11-28):
  `slumpPlan` (`src/gpu/fluid/slump.ts`), `stepSlump`, `fluid.ts`, and `wgsl/slump.ts` stop immiscible
  water-in-oil slumping at the capillary puddle height `√(σ / (ρ g′))` when `oilTension > 0`.
- ~~**18l-7. Poster 1969 keeps Transmission 0.5.**~~ **shipped** (`npm run royopen` 6/6; `GRAINEDGE_ONLY=poster-1969 npm run grainedge` lines 1–3 pass: `0%` edge flecks, body texture `0.163 → 0.346`, `2.13x > 2x`, up from `0.199 → 0.386` / `1.94x` fail at 0.5): dropped `transmission: 0.5` from `poster-1969` in `src/presets.ts`. `38h` and `38h-4` already moved the lamp's pigment grain into the Beer–Lambert exponent `T^grain` (`lampGrain0`/`lampGrain1` in `layer0.ts`/`layer1.ts`), and `grainedDepth` already scales opacity as `1 − (1 − a)^grain`, so the colour swing shrinks as `kd` grows and edges no longer fleck at Transmission 1 (`0%` retuned; `0.01%` at `lampGround: 1, exposure: 0`). Whole `npm run grainedge` still throws on `foam-light` (`19ak-31d`), and `poster-1969 (back plate)` fails check 4's `logTex` ratio (`0.46 < 0.9`, `0.43` at 0.5) because `presetsRetune.ts` sets `lampGround: 0.5` and `layer1.ts` screens `painted1` over layer 0's `0.73` half-lamp ground before mixing `lit1`.
  (`npm run royopen`'s black control is now scaled to an opaque ink, since a dye's
  strongest band passes 4% a unit: at that strength the control printed dark grey.)
- ~~**18l-2. The packed dye caps absorbance at 8.**~~ *(shipped 2026-12-09)*: `packVel`,
  `packDyeBodies` and `packOil` (`src/gpu/wgsl/pack.ts`) now pack `sqrt(d / 8)` into
  `rgba16float` (`PACKED_DYE_FORMAT`, `layers[i].dye` in `src/gpu/plate.ts`) and half-float
  words in `oilDyeBuf` (`OIL_PACK_WORDS = 5`, `pack2x16float` / `unpack2x16float` in
  `src/gpu/wgsl/plateInterface.ts`) without clamping at 8, keeping the `sqrt` interpolation
  curve while lifting the cap to 60,000 (#1375, landed 2026-12-10). Check: `npm run densedye`
  (lab27): a cobalt laid at 2.5, 5, 10 and 20 units never draws brighter as it thickens (main
  before: blue 107, 65, 68, 68; after: 107, 63, 63, 63). **18l-2b** (owed): the half-float dye
  is twice the bytes a texel the plate reads; its frame cost on the MacBook Pro against
  `32ffed5a`'s parent (`npm run framecost -- --looks classic,chemical-clock,oil-and-water
  --display native`), and back to 8 bits with a cap of its own only if it is measurable.
