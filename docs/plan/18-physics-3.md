# 18. The physics under the look: where the plate imitates a result instead of simulating it (continued)

Part 3 of 3 of §18; it begins at 18l-7. The section starts in `18-physics.md`.

- ~~**18l-7. Poster 1969 keeps Transmission 0.5.**~~ **shipped** (`npm run royopen` 6/6; `GRAINEDGE_ONLY=poster-1969 npm run grainedge` lines 1–3 pass: `0%` edge flecks, body texture `0.163 → 0.346`, `2.13x > 2x`, up from `0.199 → 0.386` / `1.94x` fail at 0.5): dropped `transmission: 0.5` from `poster-1969` in `src/presets.ts`. `38h` and `38h-4` already moved the lamp's pigment grain into the Beer–Lambert exponent `T^grain` (`lampGrain0`/`lampGrain1` in `layer0.ts`/`layer1.ts`), and `grainedDepth` already scales opacity as `1 − (1 − a)^grain`, so the colour swing shrinks as `kd` grows and edges no longer fleck at Transmission 1 (`0%` retuned; `0.01%` at `lampGround: 1, exposure: 0`). Whole `npm run grainedge` still throws on `foam-light` (`19ak-31d`), and `poster-1969 (back plate)` fails check 4's `logTex` ratio (`0.46 < 0.9`, `0.43` at 0.5) because `presetsRetune.ts` sets `lampGround: 0.5` and `layer1.ts` screens `painted1` over layer 0's `0.73` half-lamp ground before mixing `lit1`.
  (`npm run royopen`'s black control is now scaled to an opaque ink, since a dye's
  strongest band passes 4% a unit: at that strength the control printed dark grey.)
- **18l-1. Real dye spectra (the shortcut kept).** Still three bands: a dye's colour is
  three transmissions, and the 4%/96% limits stand in for the tails of a real absorption
  band. Spectral Optics' six bands cannot reproduce the palette's saturated colours (its
  bands are too wide: hot pink comes out 0.66/0.32/0.41), so it is no replacement as
  it stands. The real thing is each dye's absorption spectrum (smooth bands, fitted so
  the dye at one unit is its palette colour) mixed wavelength by wavelength and summed
  through the CIE matching functions, which turns yellow over blue green as paint does;
  it needs either more dye channels in the solver or a smooth three-coefficient basis
  for the absorbance that stays closed under mixing.
- ~~**18l-2. The packed dye caps absorbance at 8.**~~ *(shipped 2026-12-09)*: `packVel`,
  `packDyeBodies` and `packOil` (`src/gpu/wgsl/pack.ts`) now pack `sqrt(d / 8)` into
  `rgba16float` (`PACKED_DYE_FORMAT`, `layers[i].dye` in `src/gpu/plate.ts`) and half-float
  words in `oilDyeBuf` (`OIL_PACK_WORDS = 5`, `pack2x16float` / `unpack2x16float` in
  `src/gpu/wgsl/plateInterface.ts`) without clamping at 8, keeping the `sqrt` interpolation
  curve while lifting the cap to 60,000. (Check owed: known-answer line for densities
  0.5..10 through pack then decode.)
- **18l-3. The thin floor.** The decode still clamps the depth it draws at 0.35 to 4,
  so the thinnest wash is not paler than a third of a unit and the deepest core not
  deeper than four; inside that range the colour is the stored absorbance exactly. A
  thinner floor reads as a milky halo on the black ground; on the lamp ground (18b) the
  depth is not clamped.
- **18l-8. Colour through the gap's depth** (M; Medium). Only 2 of 34 looks turn on `gapScale`
  (`plate.ts:2346`); transmission is under 1 on 9; and `saturationBoost` (`plate.ts:3475`)
  lifts 31 looks by 1.3 to 1.6. Light through dye falls by Beer–Lambert, T = 10^(−εch), so a
  thinner gap is paler and a deeper one richer with no boost. Draw every look through the
  gap's depth and retune the boosts away. Check: halving the gap halves ln T within 5%. (38v,
  from RS-51.)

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
