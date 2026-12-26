# 18. The physics under the look: where the plate imitates a result instead of simulating it (continued)

Part 3 of 3 of §18; it begins at 18l-7. The section starts in `18-physics.md`.

- **18l-1. Real dye spectra (the shortcut kept).** Still three bands: a dye's colour is
  three transmissions, and the 4%/96% limits stand in for the tails of a real absorption
  band. Spectral Optics' six bands cannot reproduce the palette's saturated colours (its
  bands are too wide: hot pink comes out 0.66/0.32/0.41), so it is no replacement as
  it stands. The real thing is each dye's absorption spectrum (smooth bands, fitted so
  the dye at one unit is its palette colour) mixed wavelength by wavelength and summed
  through the CIE matching functions, which turns yellow over blue green as paint does;
  it needs either more dye channels in the solver or a smooth three-coefficient basis
  for the absorbance that stays closed under mixing.
  - *Basis study & blocker audit on `origin/main` (`6ea7eb51`, 2026-12-10; no source or check code changed — awaits owner/Claude decision on `K=3` vs `K=6` channels, cross-domain `src/lib/dye.ts`→`src/gpu/` export changes, and Claude Code red checks):*
    1. *Check ownership, missing red check, and check conflicts (`AGENTS.md`, `docs/handoff.md`):* `npm run colours` passes `9/9` (`4.2%` blue leak, yellow hue `59° / 57° / 54°`) and `npm run linearlight` passes `7/7` (`scripts/linearlight.mjs:51-58, 112-127` pins `spectralThrough` to its hardcoded 6-band `R` and `BANDS` matrices). Changing `dyeAbsorbances` (`src/lib/dye.ts`) or solver dye channels changes typed exports/formats across `src/lib/dye.ts`, `src/sim/fluidSimulation.ts`, `src/gpu/solverTypes.ts`, `src/gpu/fluid/`, `src/gpu/wgsl/pack.ts`, `src/gpu/wgsl/plate/shared.ts`, `src/gpu/wgsl/dyeIndex.ts`, and `src/gpu/wgsl/slump.ts`, and `53-19` (`docs/plan/53-speed-then-visuals-2.md`) gates the build on the basis study and `18l-2b`'s Mac `framecost` measurement.
    2. *Measured basis study (16 bands 380–780 nm under 5500 K CIE 1931 `cie`/`planck` from `src/lib/filmTable.ts`, `DYE_FLOOR = 0.04`, `DYE_CEILING = 0.96`, all 23 chromatic palette dyes in `src/constants.ts`):*
       - Current `spectralThrough` (`src/gpu/wgsl/plateLight.ts`, `path = 1`): Hot Pink (`0.960/0.040/0.500`) reads `0.548/0.165/0.315`, Cherry Red (`0.960/0.040/0.040`) reads `0.547/0.079/0.051`, Blue Cheer (`0.040/0.040/0.960`) reads `0.042/0.183/0.388`, and `0.5*Yellow + 0.5*Blue Cheer` reads `0.195/0.193/0.195` (neutral grey).
       - Fixed `a_rgb = -log(rgb)` → 3×16 basis (no solver change): `rms = 0.0475`, `worst = 0.1644` (Blue Cheer), Hot Pink `0.925/0.034/0.464`, oscillatory basis weights (`0.00..3.00`).
       - Fitted `K = 3` smooth non-negative basis (replaces `dyeAbsorbances`, keeps 3 solver channels): `rms = 0.0058`, `worst = 0.0328` (Limpid Green), Hot Pink `0.942/0.041/0.502`, `0.5*Yellow + 0.5*Cobalt` green (`0.347/0.522/0.461`, hue `159°`), `0.5*Yellow + 0.5*Blue Cheer` `0.249/0.432/0.562` (hue `205°`); cannot reproduce dichromatic hue shift (pumpkin-seed oil shifts `56° → 50°` over depth `0.3..6.0` vs exact 16-band `52° → 26°`) or 5 independent inks / blacklight (`47c`).
       - Fitted `K = 6` smooth non-negative basis (`1.5×` dye channels, e.g. two `rgba16float` textures): `rms = 0.0017`, `worst = 0.0106` (Cherry Red), Hot Pink `0.955/0.040/0.501`, `0.5*Yellow + 0.5*Cobalt` `0.365/0.511/0.467` (hue `162°`), pumpkin-seed oil dichromatism `51° → 28°` (within `2°` of exact 16-band `52° → 26°`). (`K = 4`: `rms = 0.0034`, `worst = 0.0206`; `K = 8`: `rms = 0.0016`, `worst = 0.0095`.)
    3. *Split for follow-up:* **18l-1a** (decide `K = 3` vs `K = 6` after `18l-2b` `framecost` + write red checks updating `linearlight.mjs` / `colours.mjs`), **18l-1b** (implement fitted basis in `lib/dye.ts`, solver carries/pack, and CIE summation in `plateLight.ts` / `plate/shared.ts` keeping `dyeIndex.ts` and `slump.ts` physical), **18l-1c** (retune `spectralOptics` presets and verify Mac `framecost` / `colours` / `heat` / `plate`).
  - 2026-12-25, #2332: row 19 of §53 asks named real inks beside the palette's fitted dyes, so it does not settle   18l-1a's choice of bands; 53-19b waits on it.
  - 2026-12-25, #2332: waits on the owner's choice of three dye channels or six, now a needs file   (`docs/plan/needs/18l-1-dye-basis-owner.md`).
  - 2026-12-25, #2184: row 19 of §53 asks named real inks beside the palette's fitted dyes, so it does not settle   18l-1a's choice of bands; 53-19b waits on it.
  - 2026-12-25, #2210: waits on the owner's choice of three dye channels or six, now a needs file   (`docs/plan/needs/18l-1-dye-basis-owner.md`).
- **18l-3. The thin floor.** **Partly shipped** (2026-12-10): `lightThrough` in
  `src/gpu/wgsl/plate/shared.ts` dropped the `4.0` upper clamp (`max(thickness * gapScale, 0.35)`
  instead of `clamp(..., 0.35, 4.0)`) now that `18l-2` packs plate dye as `rgba16float`
  without capping at 8, so deep cores past 4 units keep darkening by Beer–Lambert up to
  `decayDye`'s `6.0` safety cap (`npm run densedye` on Mac GPU: cobalt `5: 0/5/63 → 0/2/45`,
  `10, 20: 0/5/63 → 0/1/32`; `npm run colours` `9/9`; `npm run wgsl` `283` shaders; on
  the lamp ground `18b`, `lampThrough` is already unclamped).
- **18l-3b. The 0.35 thin floor on the black ground** (split from `18l-3`, 2026-12-10;
  needs the owner's eyes on a real GPU / `18b-2`). `lightThrough` still keeps the `0.35`
  lower floor (`max(thickness * gapScale, 0.35)`): on the black ground (`lampGround = 0`),
  `onGround` paints `f.rgb * f.a`, so below `0.35` `unit^th → (1, 1, 1)` faster than
  `alpha = 1 − exp(−2.8·d·…)` goes to `0`, reading as a milky halo on thin washes (`milk`
  aside, `colours.mjs` also checks `d = 0.35` paler than `1.0`). Replacing or dropping
  `0.35` waits on retiring the black ground (`18b-2`) or an owner decision on a real GPU.
- **18l-8. Colour through the gap's depth** (M; Medium). **Partly shipped (18l-8a, 2026-12-10):**
  every look now draws through the gap's depth (`DEFAULT_SETTINGS.thicknessOptics = 1`,
  `oil-and-water` `0.6` and `red-cabbage` `0.4` pins dropped in `src/presets.ts`, `Layer Depth`
  range `1..3` in `deskPins.ts`/`LookSections.tsx`/`plateUniforms.ts` so the dial never switches
  the law off, `layer0.ts` drops the `0.3` floor so `gapScale = (view.gap / 0.03)^thickOptics`
  over `[0.004, 0.06]`, and `detail.ts` `decodeFluidRaw` uses `gapScale` in place of `filmWater`).
  *Its check (2026-12-11, `npm run densedye` lines 4-5):* at the default Layer Depth a plate
  pressed to 0.79 of the rest gap reads `ln T` at the rest's times the amount's ratio times the gap's
  (`0.616/0.615/0.618` against `0.618`; main `0.764/0.771/0.780`, the amount alone), and Layer Depth 2
  squares the gap's share (`0.475/0.488/0.490` against `0.489`); `3/5` on main, `5/5` here. The
  first measure (halving the gap halves `ln T` within 5%), on Mac GPU:
  `gap 0.06 → 0.03 → 0.015 → 0.0075` gives `ln T` ratios `0.497 / 0.502 / 0.505` red and
  `0.501 / 0.502 / 0.504` green across all presets, within 1% of `0.500`, vs `main` `1.000`
  at default, `0.714 / 0.801 / 0.898` on `red-cabbage`, `0.624 / 0.701 / 0.827` on
  `oil-and-water`, and `0.597` at `0.015 → 0.0075` with `1.0` due to the `0.3` clamp). (38v,
  from RS-51.)
- **18l-8b. Drop remaining `transmission < 1` pins** (split from `18l-8`, 2026-12-10; needs Mac
  look checks and owner's eyes on a real GPU). `18l-5` (#1419) and `18l-6`/`18l-7` (#1379)
  dropped `magnet-garden`, `mixer.mjs`, and `poster-1969`; `13` active looks still pin or inherit
  `transmission < 1` (`classic` 0.4, `jellyfish-bloom` 0.3, `velvet-underground` 0.55,
  `clock-glass` 0.35, `splodascope` 0.4, `roy` 0.5 — documented for `npm run benday` where `1`
  held `88%` vs `90%` — `saffron-lace` 0.5, `foam-cells`/`foam-light` 0.4, `night-sea` 0.4,
  plus `moire-star`/`moire-waves` 0.4 from `classic` and `moire-ripple` 0.35 from `clock-glass`,
  and `vortex-rings` 0.4 on hold). Drop each pin and retune against `looks`, `royopen`, `benday`,
  `dropcolour`, `lace`, `foamlight`, `foamoptics`, `glow`, and `grainedge` (no source code changed on
  `53-18` audit, `10877735`: awaits owner's eyes on a real GPU, owner decisions on `roy`/`benday`,
  and a Claude Code red check).
- **18l-8c. Retune `saturationBoost` away across looks** (split from `18l-8`, 2026-12-10;
  links to `53-18` and `38v-9`; needs the owner's eyes on a real GPU). `saturationBoost` still
  lifts `44` of `48` active looks (`1.05–1.639`, `DEFAULT_SETTINGS.saturationBoost = 1.45`; only
  `classic`, `moire-star`, `moire-waves`, and `foam-light` sit at `1.0`, including
  `presetsOwner.ts` at `1.382`/`1.567`/`1.639` and `magnet-garden` at `1.4` where `npm run spikes`
  relies on `1.4`). Retune the boosts down to `1.0` with real `dyeBudget` / `exposure` / `dimmer`
  adjustments per look (no source code changed on `53-18` audit, `10877735`: awaits owner's eyes
  on a real GPU and a Claude Code red check).

## 18m. A drop slumps under its own weight (replaces a drop that sits or blurs)
**Shipped** (#364): a pool of dye on a level plate runs out along the lower glass as a
viscous gravity current (`wgsl/slump.ts`, its own stage in the dye's step, apart from
18h's blur), measured against Huppert's law by `npm run slump`. How it was found, built and
measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number. Open:

- ~~**18m-1. The slump's cap (a speed shortcut).**~~ **Partly shipped** (#371): a per-cell regime switch min(viscous rate, inertial rate) with the Huppert–Simpson front Froude number in `slumpRate`, in planned substeps (`npm run slump` 13/13). Story in `docs/plan-shipped.md` §18m-1 (moved 2026-10-29, 19m-2); what it keeps is 18m-1a.
- **18m-1b. The slump's cost on a light-oil look.** 18m-1a's step is a faces pass, at least four
  red-black sweeps (eight dispatches) and an apply a substep, where the explicit step on the default
  Thickness ran its rate pass and two substeps: measure the stage on the Mac (`stageTimings`) on
  Classic and a 1024² water look, and if it shows, plan the sweeps from the plate's own largest face
  rate (a readback, so seeded renders would differ: see `slumpPlan`) or skip the solve where the
  largest rate is under ¼ (one explicit step is then exact enough).
- **18m-3. Weight from what the liquid is.** Δρ is the dye's strength times Dye
  Weight's contrast. The species carries each poured liquid's real density (18d-4), and
  the ferrofluid's share of a cell is read as water. Take Δρ from the species, and the
  ferrofluid's share out of the current's room as the oil's is.
  38v (2026-11-21): the thin solve's viscosity (`passes.ts:573-596`) still carries the old
  scale, and the slump (`slump.ts:99-125`) shows it. Divide by exp(lnNu), so a slump spreads
  as r ∝ (t/ν)^(1/8): 0.42 as far for a liquid 1000× thicker. Check: in `npm run slump`,
  within 15%. (From RS-6.)
- **18m-4. The lobes.** A real pool's front is lobed; this one is round. On a still
  plate a viscous current's front is stable (Huppert's own pools were round), so the
  lobes are the plate's: the drop landing off true, the glass not flat, the lamp's heat
  (18f) and the flow streaking it (18h). Look again once 18f and 18h are in; build
  nothing for them here.
## Kept, named as dials or looks

These are not physics and do not pretend to be: vorticity confinement (declared "not
physics a thin film has", off by default), the hand stir (Turbulence and the music's
swirl: a hand or a stick through the layer, which imposes its motion whatever the
liquid, so on a thin gap it is still read as this liquid's speed at the rest gap, PLAN
18a-2), Polarity's hold between colours (until 0-fingering makes it a capillary jump),
Vibration (until the ringing glass, 18a-2's open item), the drift and room stir, the camera and
closeup looks' lens effects (depth of field, bloom, chromatic aberration), film stock,
the corner-pin grade, the lamp's hot spot and warmth, Roy's Ben-Day dots, and the
kaleidoscope. The noise stirring stays as a stir dial once 18a gives the plate its own
motion. The numerical patches of the collocated grid (`dampGrid`, the Rhie–Chow faces,
`mixRelax`) are numerics, not faked physics, and are worth reconsidering with 18a.

38v (2026-11-21): the room stir, the video flow and the splat push per step, not per second,
so they change with the step rate: 38v-8.

## Already physical

The multigrid projection. The gap field, with the press as a −ḣ/h source. The oil's
Cahn–Hilliard phase with a curvature capillary force, moved in flux form and conserved
exactly. Oil Bodies' split of the colour by the oil fraction (no dye has a partition
coefficient yet; corrected 2026-11-21 by 38v, see 18d-13). Marangoni flow as conservative surface
transport. Buoyancy in `mixForce` only when the plate stands up. The dye stored as
per-channel absorbance. Acid and base as signed equivalents. BZ and Liesegang. The
ferrofluid's pull as ∇|B|² with Langevin saturation, and the Ohta–Kawasaki labyrinth.
The drops' and bubbles' aperture optics, shapes set by the gap, Paterson relaxation and
Laplace-arc walls. The Airy thin-film table.
