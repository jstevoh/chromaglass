# Archive: 18. The physics under the look: where the plate imitates a result instead of simulating it (continued)

The closed items of [`docs/plan/18-physics-2.md`](../18-physics-2.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- **18b-6. Light through a film, not the whole gap (for 20b).** *Shipped with 20b
  (#259) for the dye: the front plate's dye path is the gap less the clear film
  (`gapScale *= 1 − film` in the plate, from the packed view).* The path is the dye's
  amount times the gap (Layer Depth). Once a film of clear liquid sits in the gap
  (20b), the water's path is the gap less the film, which is where the reference's
  faint pink and lavender in the white come from. A drop's or bubble's "through"
  colour (the lamp through the clear gap, `through` in the bubbles) is still the old
  tint-towards-white estimate, read off the ring round it (which is on the lamp
  ground now).
- **18b-10. Two projectors.** *Shipped (behind Two Projectors, on in Fillmore; `npm run lamp`).*
  The Two Projectors setting models two projectors aimed at the same screen, each
  filtered by its own plate. Shortcut: each projector's exposure is simply halved
  (exposure normalisation) so clear glass stays at one lamp's level. Outside the back
  plate's disc, the second projector still lights the screen there.

## 18c. A pour adds liquid, not only colour

**18c-1 shipped** (a bottle's pour is volume on a thin gap; `npm run flush`, judging §43; story in
`docs/plan-shipped.md` §18c). **18c-2 shipped and 18c-3 the splash crown's part shipped** (a colour
drop is a pour of its volume and opens a window of its own colour; the splash's ring kick gone,
satellites only past Cossali's K; `npm run dropwindow`; story in `docs/plan-shipped.md` §18c).
Left, each its own PR:

- ~~**18c-2**~~ The colour's own drops as volume. Shipped (see above).

## 18d. Each liquid has its real properties (replaces the property scalars)

**18d-1 shipped** (each poured liquid's own viscosity on a thin gap; `npm run thick`, judging §42; story in
`docs/plan-shipped.md` §18d). The rest of 18d is these items, each its own PR:

- ~~**18d-2**~~ Flushing, not fading: shipped with 18c-1 (`npm run flush`). Nothing fades
  the species; it leaves over the open rim when pours push it there, and the
  automation's headroom for a thick bottle reads the GPU's share (`speciesShare`, once a
  second). The colour still fades (18g), and the CPU's body still fades on the old plate.
- ~~**18d-9**~~ #355 The index into 18e's refraction: the derive pass's optical path reads the species' Σ share·n (`pouredDn`), measured against the shelf's own indices by `npm run derive`. The display's deflection does not read it yet: 18e-2.
- ~~**18d-11c**~~ shipped: `npm run thick` compares the two carries over one step from the
  same plate, not thirty steps that grow a last bit (story in `docs/plan-shipped.md`).

## 18e. Edges come from refraction (replaces the painted rims and highlights)

- ~~**18e-5**~~ #857 No line where two dyes meet: Boundary Contrast's two-dye line (a dark band since 38h-2, the owner's "super thick black lines around things" on Comet River) is off the wall and the photographed look. The closeup's relief still reads the colour step: 18e-7. `npm run holeline`.

## 18g. Colour leaves by flushing, not by fading

**18g-1 shipped** (the open circular rim, $r \ge 0.5$, into the overflow trough; `npm run flush`, story in `docs/plan-shipped.md` §18g; #362). The rest of 18g is these items, each its own PR:

- ~~**18g-1**~~ Flushing, not fading: the open rim (#362). Shipped; story in
  `docs/plan-shipped.md` §18g-1 (moved 2026-10-29, 19m).
- ~~**18g-6**~~ An oil body touching the open rim no longer drains through it by its own surface tension: the rim is held at the oil's Laplace pressure, not the water's zero (CAPILLARY, rimLaplace; `npm run rimhold`, a lens at the rim 9.6% → 97.1% kept over six seconds). Story in `docs/plan-shipped.md` §18g.
- ~~**18g-7**~~ A lens against the rim on the diagonal lost about 0.13% of its oil a second whatever its tension: the mix's Cahn–Hilliard relaxation (mixRelax, mixMu, mixUpdate) and its overfull share read their neighbours past the open rim with no rim condition. They now take zero flux across it (`RIM_SIDE`, `wgsl/fluid/oil.ts`): the tilted lens's oil past the rim 1.71 → 0.03 at 27 s, `npm run oillift`'s rim lens 94.0% → 98.1% before mixRelax's share was added (#641, with 38r part 2). Story in `docs/plan-shipped.md` §38r.
- ~~**18g-9**~~ The lip: across the open rim the oil goes only with an overflow (`lipHolds` in
  `wgsl/fluid/carry.ts`, #650). At 2 mm a lens against the rim leaked its Cahn–Hilliard foot out
  with the water (level, diagonal) and drifted through the rim into the held strip (tilted): rimhold's
  diagonal 0.6% → 0.17% a reading in the probe, oillift's rim lens 98.1% → 100.0%. Story in §38r.
- ~~**18g-12**~~ An overflow takes the body, not the foot (`lipHolds`, #655): the lip let oil over
  wherever p′ > 0, and a level lens at the grid's edge turns water out over the rim beside it, which
  took the profile's foot (rimhold edge 98.5%, 0.9% in its last 3 s on the Mac). Only a cell of the
  body (c ≥ ½) crosses now: edge 100.0%, diagonal 0.01% a reading. Story in §38r.

- **Where:** the dye-budget regulator and "evaporation" (`LiquidVisualizer.tsx`,
  applied in `decayDye`), `capDye`, the `airExclude` multiply, a still bubble's
  `standing` pump, and soap's dye multiply.
- **The shortcuts:** dye over the budget is removed everywhere, in proportion to the
  square of the overage. "Evaporation" removes dye, not water. A bubble destroys the
  dye under it by a multiply, a CPU rim deposit puts some back, and a bubble sitting
  still keeps pumping liquid out of itself every step.
- **The real phenomenon:**
  - Nothing removes dye from a sealed plate. Old colour leaves a real plate by being
    flushed out of the open rim as new liquid goes in (18c).
  - Evaporation removes solvent: the concentration rises and the dye is left in a
    coffee ring.
  - A bubble is a volume with no liquid, so the dye is excluded by volume fraction.
- **What it takes:** 18a's open rim as the outflow, pours as volume (18c), the dye
  carried as concentration × liquid fraction with air as a phase, and evaporation
  acting on a carrier-thickness field (bubbles-plan F's wet carrier). A safety cap
  stays, named as one.
- **Cost:** about 0.3 ms (one r16f texture and a flux pass).
- **Gain:** a show ages the way a real plate does. It turns over, and it can dry.

## 18i. Bubbles and beads live by physics, not timers (shipped)

**Partly shipped** (#358): Bretherton lubrication, agitation-driven wander, Saffman–Taylor fingers on the Straw, Reynolds film-drainage merge and the beads' pancake lag (`npm run bubblephysics`). Story in `docs/plan-shipped.md` §18i (moved 2026-10-29, 19m-2). Its two open items closed with 38b (#603): there is no timed mode left to expose, a pocket
between glasses has no clock, and a pocket reaching the open round rim empties through it.

## 18j. Milky liquids scatter (shipped)

Shipped in #353 (2026-10-10): optical scattering packed into `vel.w` from species channel 2
with conserved flux-form advection; Kubelka–Munk diffuse backscattering on black ground
yielding opaque white milk and pastel food dyes (PLAN §4); two-flux forward extinction with
Rayleigh-Gans wavelength … Story in `docs/plan-shipped.md` §18j (moved 2026-10-29, 19m).

## 18c. A pour adds liquid, not only colour

**18c-1 shipped** (a bottle's pour is volume on a thin gap; `npm run flush`, judging §43; story in
`docs/plan-shipped.md` §18c). **18c-2 shipped and 18c-3 the splash crown's part shipped** (a colour
drop is a pour of its volume and opens a window of its own colour; the splash's ring kick gone,
satellites only past Cossali's K; `npm run dropwindow`; story in `docs/plan-shipped.md` §18c).
**18c-9 and 18c-10 shipped** (a drop enters over its capillary time; a hand's drop from any bottle,
and a stream held on the plate, lay their colour with their own volume; story in
`docs/plan-shipped.md` §18c). Left, each its own PR:

- ~~**18c-2**~~ The colour's own drops as volume. Shipped (see above).
- ~~**18c-9**~~ The drop's entry over its capillary time τ = √(ρD³/σ). Shipped (see above).
- ~~**18c-10**~~ A hand's drop and a held stream lay their colour with their volume. Shipped (see above).

## 18e. Edges come from refraction (replaces the painted rims and highlights)

- ~~**18e-7**~~ #881 The closeup's relief reads the optical path at the lens's disc (`camLap`), not the colour step: no line where two dyes meet up close, the dial moves nothing there, a swell gathers light, bubbles left to the traced bubble. `npm run camrelief`, `holeline` 6 and 6b.
- ~~**18e-9**~~ The optical path's height over a clear film uses the real gap `h = gap / 0.03` (with no `1 - 0.5·film` factor) in `calcOpl` (`wgsl/plate.ts`) and `lampDepthAt` (`wgsl/plateLamp.ts`), so `OPL = (n_water + 0.087·film)·h`. `npm run derive -- --owed=grad` (`height` taken out of `--owed`).

## 18i. Bubbles and beads live by physics, not timers (shipped)
- ~~**18i-2**~~ **shipped**: `BeadField.setLiquid({ gapMetres, muOut, muIn, deltaRho, sigma })` slides by Δρ g sinθ b² / (12 μ_out (1 + λ)), every per-step drop rate is 1 − exp(−dt/τ) (Paterson coalescence, repel, attract, recolour), drops leave over the open circular rim, and `stepPlateBeads` (`src/sim/beadStep.ts`) wires the live gap and carrier/oil properties from the frame loop (`npm run drops` 33/33; story in [`docs/plan-shipped.md`](../plan-shipped.md) §18i-2). Left: retiring the 30-frame `populate` timer once presets/pours seed beads directly (currently required by `npm run webgpu` and presets with `beads > 0`), and `15g-17` (PR #914).

## 18c. A pour adds liquid, not only colour

- ~~**18c-13** The splash is water's, whatever liquid falls, and makes dye~~ — **Shipped** (S; Medium–High; `dropImpact` takes the bottle's ρ, σ, μ and live `coverMetres`, `layDrop` splits drop dye and volume across central drop and satellites; `npm run dropwindow`; trickle and crater left as 18c-13b).
  `dropImpact.ts:82` carries water's ρ, σ and μ, so Cossali's K gates the satellites with
  water's numbers for oil or glycerine; `dropSplash.ts:114` ignores the gap; the satellites
  (`:119-134`) add 22% more dye than the drop held; the trickle (`:75-80`) carries no mass;
  the crater (`:66`) is a fixed size. A splash needs K = We·Oh^-0.4 over about 2100 with the
  falling liquid's own properties, and a drop splits its volume, it does not add to it. Read
  the bottle's ρ, σ, μ, take the gap, and split the drop's dye and volume among crater, crown
  and satellites. Check: total dye and volume after a splash within 0.5% of the drop's; an oil
  drop from the same height does not splash. Lines are at 801a815e; after #905 the water constants
  sit at `dropImpact.ts:89` and the satellites at `dropSplash.ts:193-207`, each still laying 0.22
  of the drop's dye. (38v, from RS-13.)
- ~~**18c-14**~~ The idle plate laid dye and heat by itself (a hidden seeder orbiting the
  plate). Shipped (2026-11-21): it is gone and a plate left alone gains no colour; the
  emergency seed for a drained plate stays (`npm run tools`). Story in
  `docs/plan-shipped.md` §18c-14.

## 18e. Edges come from refraction (replaces the painted rims and highlights)

- ~~**18e-2. A clear pour's edge, and the deflection from the optical path.**~~ **Shipped, this PR** (the derive pass writes `|∇OPL|` in `.z`, the closeup keeps its dye-path Laplacian in `camLap` via `TRANSMIT_WGSL`, and `oplPupilLoss` deflects the front plate's light by `|∇OPL| · DISH_REST_GAP · logicalGrid` against `DROP_NA = 0.25` beside `defocusShadow`; `npm run derive` 5/5, `npm run nolight -- --owed=film` 15/15; story in `docs/plan-shipped.md` §18e).

## 18c. A pour adds liquid, not only colour

- ~~**18c-8**~~ (shipped 2026-11-27) A small window is square-ish on the grid: a source a few cells wide on the
  collocated grid piles the pushed dye on its four diagonals (dark lobes at 192² for a drop of
  amount 10, gone by amount 30). With 18a-8's carry. **Shipped** (2026-11-27): measured in the
  lab at 192², a clear drop of amount 10 in a cyan pool now opens round on main already (the
  drop is a pour through the solve since 18c-2): the fourfold part of its radius 0.013 and of
  its collar 0.0066, and 0.009 and 0.003 with 18a-8's corner transport. `npm run gridiso` line 4
  holds both under 0.02. If the Mac still shows lobes, they are in the plate's drawing, not the
  carry: film it there.

## 18d. Each liquid has its real properties (replaces the property scalars)

- ~~**18d-10**~~ (shipped 2026-11-27) The species is not in FieldCarry, so a rebuilt solver loses it, and now that
  nothing fades it the loss shows: a governor's move drops every poured liquid. Carry it.
  **Shipped** (2026-11-27): `handOver` copies the species and both liquids' fields, `takeOver`
  lays them by area (carryArea) with the last bottle's tension and density. `npm run regrid`
  line 7 (384² → 256²): species share 370.59 → 370.61, its Σ share·lnν 2601.87 → 2601.98, an
  oil's nonpolar sign 112.58 → 112.59; the control (nothing handed over) 0.
  On the old plate (Thin Gap off), the CPU body drag is still the thickness.

## 18d. Each liquid has its real properties (replaces the property scalars)

- ~~**18d-6**~~ (shipped 2026-11-27) Dyes in water mix as real dyes do, with a Hold Apart dial past
  real (the owner's answer, 2026-11-27). The colour-difference push (Polarity times Blob Surface
  Tension, on in every look) is gone with both settings: two dyes in one water are one liquid, no
  force between them, mixing by the dye's diffusion and the flow, absorbance adding band by
  band. `holdApart` (0 in every look) scales Korteweg's stress, K(|∇a|² I − ∇a⊗∇a), up to a
  cooking oil's tension (0.025 N/m) across a sharp unit step at 1, read from a blurred 32-bit
  copy of the dye on a grid of its own (half a logical cell) so it is the same on every solver
  grid and leaves a straight edge alone at any angle. `npm run forces` line 6.

## 18c. A pour adds liquid, not only colour

- ~~**18c-11** The held stream's strength.~~ (shipped 2026-11-28): `layStream` (`src/sim/dropSplash.ts`)
  computes concentration × pour rate (`conc = poured.dose * (bottleDye(liq) / 0.8)` for `pour`), scaled
  by `toolPourFactor` (`18c-5`).
- ~~**18c-13b** The trickle's mass and the crater's size~~ (shipped 2026-11-28): `dropImpact.ts` &
  `dropSplash.ts` hold trickle volume and dye on the tip until `tateDropAmount` falls (`consumeTrickleDye`),
  and `craterProfile` scales `applySquish` crater depth and radius with impact energy `ρ·V·H` and `We`/`Oh`.
- ~~**18c-5** The held pour's rate~~ (shipped 2026-11-28): `TOOL_POUR_FACTORS` / `toolPourFactor`
  (`src/lib/liquidProps.ts`: `dropper: 1, pour: 4, splatter: 2.5, streak: 1.5, spray: 0.6`); Dropper keeps
  fixed nozzle radius so `Amount` sets the volume flow rate.

## 18d. Each liquid has its real properties (replaces the property scalars)

- ~~**18d-12a** The automation's pours of a bottle (`pourLiquid`)~~ (shipped 2026-11-28): `pourLiquid`
  (`src/sim/tools.ts`) lays the bottle's natural colour (`pourTint`, e.g. `#debf45` syrup, `#faf6cc`
  gold oil, white milk unless `sparseDarkLook`) alongside real volume, leaving clear/reagent liquids
  (`acid`, `base`, `activator`) at `0` dye; ready to judge on the Mac.
- ~~**18d-2a**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2). An automated look that pours glycerine keeps it until something pushes it
  out: its headroom stops it at 0.3 of the dish, and only a bottle held or the
  automation's own pours of water and soap flush it (Velvet Underground pours no water),
  until 18c-2 makes the colour's drops volume (shipped 2026-11-14: the automation's colour
  drops are volume now, its pours not yet, 18c-3b). Judge Glycerine Drift, Deep Ocean, Aurora
  Borealis, Velvet Underground and Lumia over ten minutes on the Mac (judging §43).
- ~~**18d-6c**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2). The five looks that set Polarity highest (Macro Bead, Roy 1963, Poster 1969, Milk
  Marbling, Lens Pools) open with Hold Apart 0 like the rest, and so does the owner's own Soapy
  Mess, saved with Polarity 0.83 (its old push 0.036, between the default look's 0.015 and Macro
  Bead's 0.051, which moved a stirred plate by 0.39% and 1.34% in ten seconds). None was given
  Hold Apart to stand for it: the old push was that small and no tension, and the dial's 1 rounds
  a pool from 2.50 to 1.99 in five seconds, so it would add a force these looks never had. Judge
  them on the Mac when filming is allowed again (judging §149) and give `holdApart` to any that
  should keep its colours to bodies. (S; the owner's eyes.)
- ~~**18d-11**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2). The cost on the Mac. ~~**18d-11a**~~ shipped: the species rides the colour's
  own carry (`bodyAdvectPairSub`, `npm run thick`; story in `docs/plan-shipped.md`).
  On CI's Mac it halved: 6.73 ms a step at 768² against 13.54 alone, half the colour's
  carry where it was all of it. The other half is the species' own texels (rgba32f, nine
  reads and a write a cell a substep). Left: read the owner's Mac with `?debug` (judging
  §43) against 18d's budget of 0.5 to 0.7 ms; if it is still over, the next halves are
  the species' bytes (its density and index channels are carried but read by nothing
  yet, 18d-3 and 18d-9: hold them until those land, or pack them) or carrying it at
  half the grid (its own carry again, and hsPrep reading it up a level).

## 18l. A dye has more than one colour (replaces the perfect filters and the three-dye rule)

- ~~**18l-4. Three widened looks read fewer colours on the survey's plate.**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2): Acid Trip
  (146 → 138; its exclusion blend inverts where dyes overlap), Fractal Dream (42 → 38)
  and Sunny Side Up (92 → 79). Look at them on the Mac (judging §37) and reorder or
  trim their families if they read muddier.

## 18e. Edges come from refraction (replaces the painted rims and highlights)

- ~~**18e-3. The heat's index.**~~ **shipped** (`antigravity/pq-heat`): `packVel` (`src/gpu/wgsl/pack.ts`) preserves raw `(u, v)` and packs temperature ΔT (K) into `.z`; `derive` binds `layers[i].vel` (`velSrc` binding 7) and adds `tempDn(uv, v)` (`HEAT_DN_WATER = -1.0e-4`, `HEAT_DN_OIL = -3.6e-4` K⁻¹) in `calcOpl`. Probe: water plume 59.5 K ΔOPL −0.00595 vs −0.00595 law, oil plume −0.02141 vs −0.02141, Focus 0.9 vs 0.5 shadowgraph peak contrast 24 levels vs 1 level cold. Check owed (`scripts/`).

## 18f. Heat comes from the lamp, and a level plate has no "up"

- ~~**18f-1. Full per-channel absorbance across all passes:**~~ **shipped** (`antigravity/pq-heat`): `dye.ts` `decay` and `lampBoil.ts` `plateBoilStep` decode `exp(-max(rgb, 0))` per channel (`1 - mean(through)`), removing scalar `A_dye` averaging and the `outD.a > 1e-4` mismatch; chromatic probe `[0.05, 0.2, 4.0]` matches exact Beer–Lambert within 0.09%, `npm run boilgpu` 54/54.
- ~~**18f-3. Convection shimmer (18e):**~~ **shipped** with **18e-3** (`antigravity/pq-heat`): `packVel` packs temperature ΔT into `.z` while preserving raw `(u, v)` (`npm run cellride` 14/14, `npm run derive` 9/9, `npm run caustics` 10/10).
- ~~**18f-4. Warm water thins only the water (a named shortcut, #352):**~~ **shipped** (`antigravity/pq-heat`): `src/lib/liquidProps.ts` exports `waterThermalViscRatio`, `glycerineThermalViscRatio`, `oilThermalViscRatio`; `thinGap.ts` `hsPrep` replaces uniform `exp(-0.02·clamp(T, 0, 50))` with Vogel water (`3.590×` thinner at ΔT=80 K vs `3.591×` exact **38v** law), Vogel glycerine (`8.54×` at +30 K), Arrhenius mineral oil (`3.12×` at +30 K), and individual factors per liquid and inside `filmDrag`'s two-layer Poiseuille flux. Check owed: `scripts/heat.mjs` line 6 (`gapThickness: 0.45` is glycerine-water and measures `3.974×`; pre-existing `1.890` vs `<1.8` on `main`).
  - ~~38v (2026-11-21)~~ **shipped** with **18f-4**: Vogel's law gives `3.590×` thinner at ΔT = 80 K against `3.58×` / `3.591×` within 0.03%.

## 18e. Edges come from refraction (replaces the painted rims and highlights)

- ~~**18e-13. No pale cell-sized holes in the dark band round a drop, and no stair-edged bright cores inside it**~~ (S; **shipped**, the owner's screenshot of Splodascope on a Retina screen, 2026-12-07: "some pixelation that kinda sucks", "the white-ish section between the red/orange blobs"). Two switches in how the projected plate's pupil loss (`oplPupilLoss`: a drop's curved wall bends the lamp's light past the head lens, a dark band round every drop) is read, each flipping cell by cell. (1) The derive pass read each tap's own oil only where the middle cell held over 0.001 of it; the solver's oil tail runs to zero and under it one to three cells from a rim (Splodascope, 192², 5 s: one water cell in eight within the stencil's reach at 0.001 or less), so cells past that line drew no band, and between two drops the holes ran down the water's middle as a beaded pale line, a cell a bead. Now every tap reads its own view (`plate/derive.ts`). (2) `oplTheta` took Glossiness's gain as 1 wherever the dye's slope read under 1e-4, which on a drop's flat middle is where the whole stencil reads one 8-bit code: bright cores with staircase rims at Glossiness 0.3 (gone at 0). Now the gain is the ratio's own limit there (`plateTransmit.ts`); Glossiness 0 unchanged. **Measured:** `npm run rimshadow` 4/4 (main 2/4: a cell past the tail's cut read 0.0% of its floored twin, now 101%; the bands apart by 15.8% of the peak, now 0.14%); lab Splodascope 192², 5 s, 512 px: small bright specks in the water within three cells of a rim (white top-hat) 7.42 → 3.48 levels (Edge Relief off: 1.38). `nolight` 13/16 here and on main alike in the cloud (lines 2, 9, 13 red on SwiftShader with the same numbers). Phones share the derive pass and the display's edge light, so the phone gets it with no code of its own.
- **~~18e-13c~~. Glossiness gains the oil's and the gap's slope, not only the dye's** (shipped with 19ak-42, 2026-12-08: the derive pass measures the dye's own share of the path beside the whole and the gain steepens that share alone; oplTheta keeps only the bubble mask. #1319's gain on flat dye had turned Foam Light's dark field black, near-black 47% → 72%)

## 18l. A dye has more than one colour (replaces the perfect filters and the three-dye rule)

- ~~**18l-6. The mixer's grades are measured at Transmission 0.5.**~~ **shipped** (`npm run mixer` 68/68 at Transmission 1; brightest tenth `158.4 → 192.5`, spread `50.9 → 68.8`, `1.35x > 1.3`): dropped the temporary `transmission: 0.5` pin from `GRADED` in `scripts/mixer.mjs`. On today's `main` (with linear light `38p` and `lightThrough`), the lab plate at Transmission 1 already has headroom below 255 without lowering `frontBright` (lowering `frontBright` to 0.85 or 0.7 pulls the spread below `1.3`).
- ~~**18l-5. Magnet Garden keeps Transmission 0.5.**~~ **shipped** (`npm run spikes` 7/7 at Transmission 1: `13` of `21` domes lit against `3.0` at their feet, `3.2%` heap white; `npm run domes` 4/4: gaps `0.56` vs `0.55` no-pool, domes `0.09`; `npm run fingers` 4/4: fingers `9%`, gaps `47%`; `LOOKS_ONLY=magnet-garden LOOKS_AB=transmission` `0.5→1`: flat `12%→14%`, dye `2.90→2.93`, colours `98%→99%`, clipped `0.02%→0.05%`): dropped the temporary `transmission: 0.5` pin from `magnet-garden` in `src/presets.ts`. With `9e-1`, `9e-2` (`ringLight.ts`), `38p` (linear light) and `18l-2` (`rgba16float`), the domes' ring-light points clear their feet and the water between them keeps its gold depth at Transmission 1 (`9ag` still tracks the front-lit colour/luminance pass against the reference photos).

## 18g. Colour leaves by flushing, not by fading

- **18g-8c** — **Shipped** 2026-12-23, #2024 (`docs/plan/log/2026-12/23-18g-8c-sealed-rim-wall.md`). (S, open): a sealed bottle binds a net share of 1 in hsPrep, so its rim faces keep the old full face (b = 0) and the sealed path's own hold does the work, as before this change. Check whether a sealed rim should instead read as shut to both water and oil (b = 1, a wall) and what `npm run sealed` reads then.
  - 2026-12-23, #2024: answered, no wall (above). The seal's own hold, not the rim face, keeps wax and oil in.

- **18g-8e** — **Shipped** 2026-12-23, #2055 (`docs/plan/log/2026-12/23-18g-8e-two-edge-rim.md`). (L, open, the owner's choice first): the two-meniscus edge. Pin the water at the edge
  as well (its own 2σ_w sinθ/h against the glass's weight, in place of the p = 0 anchor), and the
  oil against the same pressure with its own σ. Real physics, but it squeezes oil off the open edge
  under a floating glass, the opposite of what rimhold's rest lines assert. Needs a restated rest
  expectation from the owner before anyone builds it.
  - 2026-12-23, #2055: do-not-retry, kept: p′-keyed lip, mirrored blur, rim-cell oil hold, pointwise pin on   p′, lip shut to oil, opening overfull cells, per-cell mobility 0, matching the carry's flux. A   smeared bead (the trough's beads, 47p-7c-2w-d-3e's) now lays in the trough beside it.

- **18g-8f** — **Shipped** 2026-12-23, #2055 (`docs/plan/log/2026-12/23-18g-8e-two-edge-rim.md`). (S, open): any edge rule keyed on the cell next to the rim's p′ reads a discretisation
  artefact (half a cell's Darcy drop, smaller on a finer grid). A real edge criterion needs the edge's
  own pressure (an obstacle condition on the rim face: shut while p < hold, p = hold while spilling).
- **18g-8h** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-three-stuck-checks.md`). (S, open): lavaround's guard control: `let g = vec2f(-8.0, 8.0);` appears three times in
  wgsl/fluid/oil.ts (mixUpdate, a comment, mixPhase), and scripts/lavaround.mjs's GUARD swap
  wants exactly one, so its guard-off control likely throws on main.
