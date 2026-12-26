# Archive: 38. Realism audit: what still imitates, after §18 (asked 2026-10-30)

The closed items of [`docs/plan/38-realism-audit.md`](../38-realism-audit.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- ~~**38u-5. Mid and treble stir the dye directly**~~, and ~~**38u-4**'s multiplier~~ —
  **Shipped 2026-11-13** (the story is in `docs/plan-shipped.md`). The solver's step takes no
  sound; every look carries one cord, the sound's mids on Turbulence; `npm run musicstir`.
  The rest of 38u-4 (the stir as a tool, not curl noise on a clock) stays open.

## The top picks

- ~~**38a. The lamp is a condenser, not a wandering painted glow**~~ — **Shipped, this PR**
  (the Hot-Spot is the projector's lamp lever: the bulb's image off the lens's aperture,
  `src/gpu/wgsl/lampField.ts`; the heat lit evenly; `npm run lampfield` 9/9, 1 of 7 on the old
  plate; story in `docs/plan-shipped.md` §38a). Left from it: 38a-2, 38a-3.

- ~~**38b. Bubbles that never appear or vanish by a clock**~~ **Shipped** (#603, with 38g and
  38n): no timers, fades, age-as-colour, daughters or wobble; a pocket inflates at a breath's
  rate, leaves at the open round rim (area falling at π·bσ/3μ), by a merge, under a drop, or by
  dissolving at Henry's law's rate, which is years; breakup at a critical deformation from
  the strain. `npm run bubblephysics` 24/24. Story in `docs/plan-shipped.md` §38b.
- ~~**38c-3. A Soap Breakdown dial**~~ (S; the owner chose it, 2026-10-31). **Shipped**
  (`npm run soapbreak`, 4/4; story in `docs/plan-shipped.md` §38c-3).
- ~~**38f-2. The oil's free energy let a smear of it rest.**~~ **Shipped** (2026-11-11, with
  38f-1): mixMu's double well is a deep quench, its spinodal 0.05 from either pure liquid
  (`OIL_SPINODAL`) instead of the quartic's 0.21, so the haze the carried heat's plumes
  left behind comes apart into the bodies. Story in `docs/plan-shipped.md` §38f-2.
- ~~**A standing lamp's cool top.**~~ **Shipped** (27f-9e, 2026-11-12): under a standing
  plate's lamp the heat crosses the gap to the cool upper glass at π²κ/h² on real seconds
  (`lampCoolOf`, mixForce), so Lava Lamp's wax cycles. Every other look still cools by
  Heat Decay on the look's clock (below). Story in `docs/plan-shipped.md` §27f-9e.
- **The heat runs on the look's clock.** `decayVel` heats at `lampHeat·S.dt` and cools
  at `heatDecay^(4·S.dt)`, and S.dt is the look's step (Speed × 0.2), not seconds. On
  Classic's clock (0.0018 a step against a sixtieth) the default 0.98 is about 115 s in
  real time, not the 12.4 s its comment says, and the lamp's 0.24 K a unit is 0.026 K/s
  real, near the physical 1000 W/m² over a 6 mm layer and its two glasses (C ≈ 33 kJ/m²K,
  0.030 K/s). So the physical model in seconds keeps Classic's heat nearly as it is if
  Heat Decay is read as the air on the glass: h ≈ 7200·(−ln v) W/m²K puts 0.98 at a
  strong fan (145, τ ≈ 115 s), 0.998 at still air (τ ≈ 20 min), 0.9 past any fan.
- **The current's cap is 0.75 cells a step** (`maxCurrent` in `sim/fluidSimulation.ts`),
  not the 0.002 the audit read from the lab's BASE; the point stands: past a few
  hundredths of a kelvin every plume goes at the cap.
- Real sizes for the check: water's β ≈ 2.1e-4 /K, so a free column in the reference
  liquid (22.4 cSt) at the 6 mm rest gap rises 0.27 mm/s per kelvin, a round patch half
  that (oillift's inclusion law); in water 22 times faster.

- ~~**38g. Bubbles that merge, crowd and stretch like pockets in a gap**~~ **Shipped** (#603):
  the merged pocket starts as long as the pair was end to end and rounds off at Paterson's
  τ₂ = 2μR³/(b²σ) (times at 10, 15, 20 cells within 1% of the law); the neck's (σ/μ)·t growth
  is a millisecond, inside the step; strain stretches a pocket to ε·τ₂; crowding by Durian's
  stiffness σb/R̃ against each pocket's drag 6πμR²/b, so a pressed pair of 14-cell pockets
  overlaps 6% of its radius where 3-cell ones stay round. Story in `docs/plan-shipped.md` §38g.
- ~~**38h-2**~~ *shipped 2026-10-31.* The rest of the light painted from above: every edge
  takes the lamp's light through the pupil law the lamp lever uses (`edgePass`,
  `plateTransmit.ts`), the camera's view through a light box's wider cone. No lamp
  direction is read on the glass. `npm run nolight` lines 9 to 12. Story in
  `docs/plan-shipped.md` §38.
- ~~**38h-7**~~ *shipped 2026-10-31.* Depth in the closeup's bubbles: the camera's
  bubble wall traced through Snell, Fresnel and total internal reflection against the
  light pad's critical cone (`closeupDepth.ts`), the middle the lamp through clear air,
  the liquid round it seen through the wall (a diverging lens), and Light Play a softbox
  above the glass seen only in a curved wall. Part 2 (the owner: "low resolution",
  "no reflectance or 3d feel"): drawn from each bubble's true centre and radius
  (`camBubble`, fitted to the air texels), a ball's middle tinted by the liquid above and
  below it, the softbox 80 times the pad at Light Play 1. `npm run closeupdepth`,
  `airlens` 9-10. The camera's bubble film is the light through it at Film Physics 1,
  the projector's faint complement, not the reflected gold it wore while painted as if
  lit from the front (`camFilm`; the flat film mirrors only the lens axis, the softbox
  is off it): `npm run filmlook` 8-9, the closeup now on a lit ground. On a black-ground
  look the liquid is its own light, so the column above and below a ball adds it and the
  wall's dark band goes (the Mac's film, 2026-11-01): `npm run closeupdepth` 5. Story in
  `docs/plan-shipped.md` §38.
- ~~**38h-15**~~ *shipped 2026-11-11.* A bubble's outline drawn from its own disc at the
  screen's resolution, not from the air field's texels (`wgsl/bubbleShape.ts`): the owner's
  "they look like a old computer drew them". `npm run bubbleround`. Story in
  `docs/plan-shipped.md` §38.
- ~~**38h-17**~~ *shipped 2026-11-11.* The oil beads' rings read at the screen's resolution
  from their list, not the 512² eight-bit mask (`wgsl/beadShape.ts`). `npm run beadround`.
  Story in `docs/plan-shipped.md` §38.
- ~~**38h-4**~~ *shipped 2026-10-31.* The back plate's lamp takes the pigment's grain as
  dye, T^grain (`lampGrain1`), as the front's does. `npm run grainedge` line 4. Story in
  `docs/plan-shipped.md` §38.
- ~~**38h-3**~~ *shipped 2026-11-01.* The oil's shadowgraph and the dye's are one term:
  `defocusShadow` (`plateTransmit.ts`) draws the whole column's ∇²OPL (dye, oil, pour,
  film, gap) at the defocus disc's scale; the oil block's own term and refractionOptics'
  are gone. `npm run nolight` line 13. Story in `docs/plan-shipped.md` §38.

## Smaller, each worth doing when its area is open

- ~~**38l-2. The kick's sheet lifts by the same law**~~ — **Shipped, this PR** (the sheet
  takes the suction's share cell by cell on the dent it holds and node by node on its own
  solve once the finger has let go (38r-10), so the shader takes it everywhere; `npm run sheet` 18/18; story in
  `docs/plan-shipped.md` §38l).
- ~~**38l-4. The glass's stiffness against the hand**~~ — **Shipped, this PR**
  (STEFAN_FILM 0.25 → 0.30: a held press settles at a·STEFAN_FILM³/k, so the number is
  the glass's stiffness; the Press tool goes to 0.0045, holds a second and lets go by
  2.5 s on the Mac; story in `docs/plan-shipped.md` §38l).
- ~~**38n. Bubbles move by the look's own liquids**~~ **Shipped** (#603): μ from the look's
  Thickness (or its Viscosity word with Thin Gap off), σ and air's solubility from water or
  oil; Taylor–Saffman's 2/(1 + 2.26·Ca^⅔) with no tuned 1.5 and no floor; buoyant climb
  Δρ·g·sinθ·b²/(12μ); the film Bretherton's 1.337·Ca^⅔·(b/2) for the pocket's own speed, kept
  when it stops, packed where the film's age was. Story in `docs/plan-shipped.md` §38n.
- ~~**38r-6**~~ `thingap` 5 read the Spin's one-cell mask edge, not the solve's residual:
  Spin's stir mask is blurred [1 4 1] over a cell's neighbours (#641). Story in §38r.
- ~~**38r-7**~~ The rhythm sheet at 2 mm: its waits are on the film's own clock (#641).
- ~~**38r-8**~~ The Blow's breath is 14 m/s (#641).
- ~~**38r-9**~~ Plate Rock past real above the default: `rockPast` in `lib/plateRock.ts`,
  1 up to the default 0.45, then geometrically to `ROCK_PAST` = (6 mm/h₀)² = 9 at full,
  the 6 mm gap's Darcy pace, so the dial still runs gentle to extreme at the real gap (#641).
  The default stays real.
- ~~**38r-10**~~ The kick's sheet holds against the lift while the finger presses, as the
  hand holds the glass; `rides`' sheet "is local" line reads a dent and a half out against
  the sheet's own bowl stamped, not 70 cells against the glass (#650). Story in §38r.
- ~~**38r-12**~~ The thin solve's warm start fitted to the step: at 2 mm the flow dies inside a
  step and last step's P alone was a worse guess than zero; now the last two pressures are fitted
  to this step's b in the solve's own energy (`wgsl/thinWarm.ts`), `encode`'s thin residual
  1.965e-1 → 1.072e-2 (#655).
  Story in §38r.
- ~~**38r-15**~~ A flushed glycerine dish kept 0.9% too much at 2 mm: the grid's edge cells,
  past the solve's open rim but inside its radius, held what the flow pushed out; the rim's
  clearing now takes the solve's own set (`pastOpenRim`), `npm run flush` 0.759 → 0.751.
  Shipped in #655; the story is in `docs/plan-shipped.md` §38r.

## 38u. A third pass: what is still drawn, scripted or pushed by sound (asked 2026-11-13)

- ~~**38u-1. Edge Detail**~~ — **Shipped, this PR** (47a-7's part a; the setting is gone, on the
  desks and the phone). The closeup read the plate through two octaves of value noise that
  drifted on the clock and swelled on the beat. Surface tension holds an edge smooth at this
  scale. Part b of the owner's report (the beads' scalloped outline at Edge Detail 0) is the
  beads' 512² mask, fixed by 38h-17 in its own PR.
- ~~**38u-2. Depth / Focus drew a lamp above the plate**~~ — **Shipped, this PR.** A paper's
  fibre on the ground, the dye's shadow thrown down-right onto it (20% across a pool's edge in
  the lab) and thick dye brightened over thin. Depth / Focus is the camera's depth of field now.
- ~~**38u-3. The bubble film's colour swayed on a sine of the time**~~ — **Shipped, this PR.**

On in every look, or nearly:

- ~~**38u-5. Mid and treble stir the dye directly**~~ — **Shipped 2026-11-13** with 38u-4's
  multiplier (the owner chose "route it through cords"; see the note at the head of this file,
  `npm run musicstir`, judging 131). As found: (S; High). `sim/fluidSimulation.ts:3076-3082`
  sets `spin` from (0.6·mid + 0.4·treble)·Audio Impact over 0.08, and `forces.ts:134-145`
  turns it into a noise curl wherever there is dye. No actuator and no cord. Either it goes,
  or it is a cord to something real: the motor, Beat Squeeze, a tap on the glass as −∂h/∂t.
  none.
- ~~**38u-7. The force between colours changes sign in patches**~~ — **Shipped (2026-11-13).**
  Polarity's push (`forces.ts`, and the CPU's `applyImmiscibility`) was multiplied by 1 + 2·snoise,
  negative under −0.5: there it pulled unlike colours together. The noise is gone, so the push has
  one sign everywhere (`npm run forces` 6: 76 of 76 rows of a straight boundary push the colours
  apart, the spread along it 0.11 of the mean; 26 of 76 pulled them together on main). The force
  itself is **18d-6**'s (dyes in water mix, only oil and water hold a line).
- ~~**38u-12. Rain Drip pulls heavy dye "down" a level plate**~~ — **Shipped (2026-11-13).**
  Rain Drip is now the dye's weight along the plate, scaled by the tilt (`dripOf`: the dial times
  Gravity, `plateUpright`; g sin θ, nothing flat). The seven looks that set Rain Drip at 0.2 or more
  got `plateUpright: 0.25`, a plate tipped about 15 degrees, so they still streak, at a quarter of
  the pull; Velvet Underground got 0.05, about 3 degrees, so its pools stay pools and still move
  (`npm run pools` on the Mac: level, they moved 8.9% against frozen's 8.5%, under the 1.5x bar; at
  0.05 they keep 95/93/93% and move 44% against 11%; at 0.10 and 0.15 two pools drain to 39–70%); the weak ones (Classic 0.15, Stardust Collapse, Home Movie 0.1) now streak only when
  tipped. A plate rocked by a hand has its own weight in the rock's term. `npm run forces` 7. Open
  for the owner's eye: the tilt turns on the buoyancy and the lamp's heat a standing plate has
  (docs/judging.md §139), and the thick (non-thin-gap) path still runs along -y, not Tilt Direction.
- ~~**38u-14. A clear drop's lens is drawn at a third**~~ — **Shipped (2026-11-13).** The oil
  drop's band is at full strength in clear water (it was 0.35 with no dye: 70% of the plate in the
  band where dyed water gives 24%), and the clear oil's tint is exp(−α·thickness), the same colour on the flat top and
  fading to the water's over the meniscus. `npm run droplens`. Left open: a bubble in clear
  liquid is still drawn at 0.7 of its ring (`mix(0.7, 1.0, filmT)` in `plate.ts`); making it whole
  moved `npm run filmlook`'s closeup00 line by one pixel on the GitHub Mac's Metal GPU (it passes in
  SwiftShader and on the owner's Mac), so it is its own item to be measured on that GPU.
- ~~**38u-16. A look saved before 38u-5 has no stir cord**~~ — **Shipped 2026-11-22** (the
  story is in `docs/plan-shipped.md`). A saved look from before version 3 is read with the cord
  its own dials call for, once (`withStirCordOnce` in `userPresets.ts` `readAsNow`, not in
  `sanitizeSettings`, which clamps every patch); the version is the mark, so a cord pulled and
  saved stays pulled; `npm run musicstir` section 7.

How it is ranked: what a person would see change on the wall, against what it costs to
build and what it adds to the frame. S is under a day, M a few days, L a week or more.
Every item here keeps today's look reachable until the Mac has judged the new one (the
operating rules), and each ships from its own thread with the check that measures it
written first. Line numbers are as read on main at d07ac31.
- ~~**38u-10. The dye's refractive index is three times a stand-in**~~ — **Shipped, this PR**
  (the owner's call, 2026-11-14: "real strength (measured dn/dc), plus a dial named as a
  boost", in every look). The dye raises the path by tartrazine's measured dn/dc over its
  summed absorbance (`wgsl/dyeIndex.ts`, 2e-5 for a dye that takes 96% of a channel), and
  **Dye Index Boost** (×1 real to ×1000) is the dial that says it is past real; Boundary
  Contrast no longer scales it. `npm run derive`'s 38u-10 line. Left: **38u-19**.
- ~~**38u-20. The derived path is stored in half floats, so a real dye's step rounds away**~~ shipped
  2026-11-14 with 38u-10: `.w` holds the path less clear water's. `npm run derive`'s 38u-20 line.
- ~~**38u-8. Granulation is value noise**~~ — **Shipped** (the story is in
  `docs/plan-shipped.md`). The owner's call: default 0 in every look, the dial kept;
  `npm run glassstill`. The real grain (a concentration carried below the grid) stays 47a's.

## The top picks

- ~~**38b-2. An Air Dissolves dial**~~ **Shipped** as **Bubble Melt** (the owner, 2026-10-31:
  "a bubble dial for them to melt away"): a factor on air's diffusivity in the Henry's-law
  shrink, 1 at 0, then 10^(6 + 5v), very gentle to very extreme (`meltFactor`, `lib/bubbles.ts`); Settings → Look, desks,
  MIDI, patches, the phone. `npm run bubblephysics` 28/28. Story in `docs/plan-shipped.md` §38b-2.
- ~~**38e-1**~~ σ in N/m from each bottle: shipped 2026-11-27 (from PR #624, ported onto
  38r's gap and the sealed bottle). The thin gap's pull is `oilMobility(σ)`, Darcy's
  h₀²σ/12μ_ref, times the cover's (h/h₀)² as before; σ is each pour's own against water
  (`interfacialTension`: the bottle's `interfacial`, sunflower 27 mN/m, silicone 37, or
  Antonow's |γ_w − γ_o| for a Designer oil), averaged over the plate by what each covers
  (`oilSigma`, carried and snapshotted with the oil). The dial keeps its 0–1 and is the share
  of the oil's own. The old `OIL_TENSION_GAP` was σ = 0.0239 by the same law, so oil looks
  round 13% faster with sunflower and 55% with silicone. `npm run gap` part 4 holds it.
  Oil a look lays with no bottle (its bodies, a lava lamp's wax) stays at 0.0239, the
  tension the looks were tuned at: with sunflower's 27 for it, `lavacycle`'s no-cool-glass
  control fell 0.88 to 0.71 by 40 s on the Mac (main holds it), so only poured bottles change.
- ~~**38e-2**~~ The cap on a wide body, on the open thin gap: shipped 2026-11-28 (47z-2,
  `npm run droplaw`). At the Mac's 512² the half-cell cap bound on every drop under about
  45 cells' radius (a drop rounded at 2% of the law at R 10); a wide body (no thread
  curvature) on the open thin gap is now capped at six times it (`OIL_WIDE_CELLS`, three
  cells a step), at 0.93, 0.79 and 0.60 of Darcy's rounding at R 10, 20, 40 (bar 0.5–1.3) and as R^−3.3. Film
  Hold takes the blur's waist pull back out in a film (from PR #624): `filmhold` 35 → 33
  held. Only a body two gaps across along its edge's normal and as broad a gap in takes it
  (`WIDE_ACROSS`): with every non-thread body at six caps a thread's beads outpulled the
  slowed neck and `pinch` read 8.18 widths a bead; the normal's width alone 6.70; both
  4.40 (the law 4.7). A curvature gate stretched ovals (capped tips, free flanks). A thread and its beads keep OIL_CELLS and THREAD_PULL, the sealed bottle SEALED_CELLS (27f-9q),
  the old plate OIL_CELLS. Not none: with no cap the edge read half again as wide (cells
  0.1–0.45 oil 890 against the cap's 590) and a faint halo grew three times as fast, the
  spurious current the cap had clipped; six caps 710 and a halo under two thirds of none's.
- ~~**38h-14**~~ *shipped 2026-11-08.* The projector's bubble film at Film Physics 0 is
  the light through it, cp·(1 − 0.55·k·filmC) (`projectorFilm`, bubbleFilm.ts), a
  transmittance in 0.67..1 per channel, never over the lamp: 54 levels over to 0.
  `npm run nolight` line 16. Story in `docs/plan-shipped.md` §38.
- ~~**38d-1. The period from the Bond number, for the coil**~~ — **Shipped** (`npm run
  bondmaze`; story in `docs/plan-shipped.md`). Labyrinth is the coil's field (7.5 mT at 1)
  and the maze's period is λ/h = 1.906·e^{4π/N} − 0.5 from the stripe energy, read from the
  field's mean square over 4 s; the frame loop swings the coil about the setting (0.75 +
  music, was 0.55 +). The physics shipped; the first cut's look retune did not: it moved
  Ferro Paint and Magnet Garden toward the onset (0.65 and 0.58, periods 0.15 and 0.27),
  and the owner, seeing it (2026-11-13): "The reference images have much thinner and more
  complex fingers." Both looks ship at Labyrinth 1 (N 14, period 0.042, Ferro Paint over
  √3 by Maze Detail 0.5) with their magnets as before: no wider than on main.
- ~~**38e-2b**~~ The force at the pressure solve's faces, and no cap on a wide body:
  shipped 2026-11-28 (`npm run droplaw`, `wgsl/fluid/capFace.ts`). On the open thin gap a
  wide body's σκ is laid at each face of the thin solve, ½(σκ_a+σκ_b)(c̃_b−c̃_a) − ΔΦ through
  the face's harmonic mobility, as the pressure's gradient is (Francois 2006): with κ held
  at one number a round drop's current read 2e-5. κ is carried to the edge's middle
  (1/(R+d) back to 1/R) and averaged by |∇c̃|². What was left was not a current but the
  explicit step overshooting the edge's short waves (λ = Mσk³ past 2/Δt for every wave
  under about sixteen cells; halving the step changed nothing), so κ is spread along the
  edge by the narrowest Gaussian that holds every wave's λΔt under 1.5 (`capSpreadFor`,
  about 2.7 cells in the lab), the implicit step's answer drawn locally. OIL_WIDE_CELLS is
  gone. Round drops R 8/16/32 after forty steps: the fastest flow 0.47 → 0.002 round R 32
  and 0.01 at worst (R 8, three gaps across, whose band's tails partly read as a thread's),
  the edge's cells 352 → 291, the halo 1,697 → 597 (541 with κ held at one number). Each edge is
  told wide or thread from a gap in from its middle, not from the cell, so one band reads
  one kind (from the cell, R 8 read 0.06). Ovals at rest: 0.77, 0.83 and 0.86 of the law at R 10, 20 and 40 (38e-2: 0.93, 0.79, 0.60), as R^−2.93;
  `droplaw`'s bar tightens to 0.7–1.3 (0.6 at R 10) and gains check 5 (round drops sit
  still, with the spread taken out and no tension as its controls). `pinch` 6/6, beads 4.41
  widths (law 4.7).

## Smaller, each worth doing when its area is open

- **38k-7. The plate on the real onset (shipped, #662, with 9t-2).** `SPIKE_ONSET`
  is the liquid's 4.0 mT; the owner's films of Magnet Garden, Ferro Paint and a dragged
  Magnet are `docs/judging.md` §154. Story in `docs/plan-shipped.md` §9t-2 + 38k-7.
- ~~**38r-14. `encode`'s H2c-1 "still main's" test is the whole step's dispatch count**~~ Moot 2026-11-29: H2c-1 shipped and its line is no longer owed, so it has no "still main's" test (main had drifted to 329 against the base's 334 and the owed line read red). (S; check
  change, for the check's author). At 2 mm the slump runs 1 substep, not 4, and the warm start's
  fit adds 3, so the total matches main's 365 by chance; any physics that moves an adaptive
  substep count reads as "H2c-1 built and misses". Count the multigrid's own kernels instead.

## The top picks

- ~~**38f-3. The cooling in watts and seconds, redone on today's plate**~~ *shipped
  2026-11-29* (was listed as 38f-2, which the deep-quench oil had already taken). The
  October build (#614) was not landed (its carry was 38f-1's by another road, its lift went
  through the open rim, its Updraft was 18a-16's through-flow); its cooling is what this
  ships, on main's decay pass. The sandwich C = ρc_w·h + 2ρc_g·t (16.8 kJ/m²K at the 2 mm
  cover gap, two 2 mm glasses) takes the lamp's 1000 W/m² times the dye's Beer–Lambert share
  (0.060 K/s dark) and loses 2·h_air·ΔT + 2εσ((T₀+ΔT)⁴ − T₀⁴), with h_air = 5 + 7200·(−ln
  Heat Decay) a face (still air plus a fan; 0.98 a 54 s plate, 0.99 102 s, 0.995 3 min, 1
  still air at 14 min, 0.8 past any fan at 5 s), all in the step's real seconds
  (`heatSlots`, `fluid/constants.ts`). Found on the way and fixed with it: at the app's dt
  of 0.002 main never cooled at all, since Heat Decay's per-step loss was under half the
  half float's last bit and every store rounded it back (`npm run heat` line 11: main 0.000
  K dropped in 10 s at 0.98 and at 0.995, the law 1.558 and 0.495, now 1.574 and 0.509),
  and the lamp's step was lost the same way once a pool was warm (line 12: main +0.000 K in
  10 s at 5 K, the law 0.101, now 0.098); the temperature is now rounded to a half at random
  (`heatRound`, `wgsl/fluid/dye.ts`). Line 10: one second of lamp is the law's 0.0358 K
  at the lab's dt and the app's (0.0352 and 0.0352; main 0.1417 and 0.0170). Cost: the
  decay pass on SwiftShader at 512² 11.7 → 14.6 ms (+25%, median of nine; CPU emulation,
  where the extra exp, frexp and hash are not hidden behind memory as on a GPU); Metal's
  number in the PR. Every heated look moves: a dark pool now settles at about 6 K at
  0.99 in two minutes, where main's stopped near 1 K at its rounding.
- ~~**38e-2c. A thread and its beads at the faces too.**~~ (**shipped**, this PR, 2026-11-29,
  with 47z-2d.) Every pull on the open thin gap is at the faces on the semi-implicit step
  (`capFace.ts`), unclipped: `npm run pinch` 6/6 at Oil Tension 0.9 (beads 4.34 widths, the
  long waves within 8 to 11% of the law), each law spread among its own cells at its own
  width (one spread over a thread's slowed pull and a body's whole one broke two noisy
  threads into 5 and 8 beads). THREAD_PULL stays, measured now as the grid's time
  resolution and not the step's limit: at the solver's own σ a thread's fastest wave grows
  0.93 a step, and pinch at σ 4 reads the law, at σ 20 6 to 36% slow, at 45 worse; it now
  slows a thread's beads too (every open-gap cell that is not a wide body's), where they
  were clipped. Its two loose ends are 38e-2d. As it was: They keep their pull at the
  cells, slowed by THREAD_PULL and clipped at OIL_CELLS (`capillaryAt`, `atFaces`): laid at
  the faces, `pinch` read the right spacing (4.38 widths) but the fastest wave at kr 0.85
  against the law's 0.70, and with the spread on them too the long waves came out slow. A
  thread's pull is its own sum of two curvatures (THREAD), and the spread along one edge
  does not see the other; this goes with the implicit capillary (27f-9s), which also takes
  out the spread (an explicit step's stand-in for 1/(1+λΔt)). With them: the rim's Φ
  (rimLaplace) still integrates the cells' raw pull, not the faces' carried and spread one,
  so a body at the rim is answered by a slightly different force than the solve lays; and
  Film Hold's push (mixFilm) is a cell force with no clip on the open gap since 38e-2b.
  *Measure:* `pinch` 6/6 with the factor and the clip gone, `rimhold` and `filmhold` held.
- ~~**38u-17. The glass's direction is a noise path**~~ — **Shipped 2026-11-28.** Added **Glass
  Direction** (`glassSmearAngle`, 0°..360°, default 0°, circular stage wrap, MIDI-learnable,
  patchable, remote and phone Sound sheet), and replaced `noise2D(0.3 t)` in `deriveStep` with
  `glassSmearVec` (`(cos θ, sin θ) · glassSmear · 12 · dt`). Direction holds steady to 0.00°
  across 240 steps and sweeps with a cord; permanent `glassstill` line owed.

## 38u. A third pass: what is still drawn, scripted or pushed by sound (asked 2026-11-13)

- ~~**38u-4. Turbulence is curl noise on a clock, and the music turns it up with no cord**~~ —
  **Shipped 2026-11-28** (multiplier cord 2026-11-13 with 38u-5; stirring wake 2026-11-28).
  Replaced simplex curl noise in `wgsl/fluid/stir.ts` (`STIR_PSI`) and CPU `applyCurlTurbulence`
  (`lib/stir.ts` `stirStickPsi`) with a circular stirring rod moving on a smooth closed rosette
  path inside the dish plus up to three finer Kármán vortex-pair eddies shed along its trailing
  wake (`Turbulence Detail` 1..4), closed at Φ = 0 on the circular wall (`rimstir` 8/8, `rides`
  36/36, `forces` 1.00× across thickness, `musicstir` 27/27).

## 38x. After the music's hands became cords (38v-1, 2026-11-21)

- ~~**38x-5. A dropper's pace is a regulator**~~ (shipped 2026-11-28): removed `pace` flow scaling from
  `AreaHands.lay` (`src/lib/areaCords.ts`) and the area hands in `src/engine/frame/step.ts` (deprecated optional `LayOptions.pace`
  retained for caller compatibility). Droppers pour by real volume rate across gels and let the gap viscosity
  control spread.

## The top picks

- ~~**38f-3d. Judge the heated looks after 38f-3**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2) (S, owner). Every look under the lamp is
  warmer than it was (its heat no longer stops at the rounding) and cools at its Heat
  Decay's real rate: on a thin gap the water under dark dye is up to 12% runnier at 6 K
  (tempVisc), and an upright look's plumes lift harder. A before/after film of two heated
  looks for the owner (`docs/judging.md` §38f-3), and a preset's Heat Decay retuned only
  if the owner wants the old look.

## Smaller, each worth doing when its area is open

- ~~**38m. Film Physics is built and on in no look**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2) — *pictures taken 2026-10-30: six looks at 0 and
  at 1 in the project's shared files (`film-physics-38m/`), for the owner to pick; judging §101.* (S, judging only; Medium for the soap and
  bubble looks). Airy's thin-film colour through the CIE functions (`src/lib/filmTable.ts`,
  #163) is gated by `filmPhysics`, default 0 and set by no preset (`types.ts:1093`). The
  research's item 8 shipped, and nothing shows it. Photograph the looks with iridescence at
  0 and 1 for the owner to pick, as 18b-1 did for the lamp.
  38v (2026-11-21): on a backlit plate the film gains up to 1.8 from the reflection table
  (`plateThinFilm.ts:128-137`): 38v-7.
- ~~**38r-16. The pinch and the air edge**~~ (Shipped; story in `docs/plan-shipped.md`
  §38r-16). **G1** (`npm run gap`) and **G2** (the air phase in the thin solve, `readWet`,
  `airSeed`, Saffman–Taylor fingering; `npm run airedge` all lines binding and green with the
  bars as written: the Laplace pressure's curvature from walked height columns,
  `wgsl/fluid/edgeCurvature.ts`, which took the gentle pull's two seeds from sharing the
  grid's square, correlation 0.57, to 0.16; the front's faces where the liquid ends inside
  the cell, ghost-fluid at the PLIC distance, `wgsl/thinFace.ts`; and the rim holds the
  liquid while air stands there, which put the field's volume on the ledger's to 0.05%)
  shipped; follow-up (Claude): drop the main-ledger branches of `gap` lines 15–16.

## The top picks

- ~~**38b-3. Music air reaches the rim**~~ (**shipped**; check owed).
  With `#603` + `38u-13`, pockets have no timer (`bubbles.ts`), turn over only by flowing out to the rim and merging, and kick air spawns only at bloom drop sites (`musicDropsRef`). `Check owed:` automated Mac count of kick bubbles/min at steady turnover.

## Smaller, each worth doing when its area is open

- ~~**38k-6. One χ for EFH1**~~ (S, with 38s) — **Shipped, this PR** (`CHI0 = FERRO_CHI = 2.64` imported from `wgsl/spikes.ts` in `gpu/standing.ts`; `npm run standing` / `npm run ferrodrop`).

- ~~**38s. One number per liquid**~~ (S each; Low) — **Shipped, this PR** (`lib/liquidProps.ts`, `lib/cover.ts`, `gpu/standing.ts`, `gpu/wgsl/fluid/forces.ts`, `gpu/wgsl/thinGap.ts`, `gpu/fluid/`: cover-glass beads & Stefan settle read carrier density `rho`; ferrofluid centrifuge, Shliomis viscosity & standing film scale by `Δρ = ρ_ferro − ρ_carrier`; poured oil carries shelf viscosity & density into buoyancy, swirl, capillary faces, and Poiseuille `oilRelMu`; note `fluid.ts` dye diffusion unchanged).

## 38u. A third pass: what is still drawn, scripted or pushed by sound (asked 2026-11-13)

- ~~**38u-6. The music speeds and slows the solver's clock**~~ (**shipped**; check owed).
  `clockLean` (`= 1`), `tempoMul` (`FluidSimulation.step`, `LiquidVisualizer.tsx`), and the `platePressure`/`airVelocity`/`automateRate` terms (`fluidSimulation.ts`, `LiquidVisualizer.tsx`, `tempoPace.ts`) are removed from `dynamicSpeed`, `globalSpeed` is retuned per look across `DEFAULT_SETTINGS` and presets to preserve baseline resting speed, and `Tempo Sync` paces music cords via `setMasters`. Note: open PR #1186 (`53-2`, `53-3`) does not settle `38u-6`. `Check owed:` automated 30 vs 60 fps and quiet-vs-loud dt invariance check.
- ~~**38u-13. Kicks make air from nowhere**~~ (**shipped**; `npm run kickbubbles` 12/12).
  Removed `heldAir` and random-center spawns (`step.ts`); kick air now spawns only at bloom drop sites recorded in `musicDropsRef` (`musicSink.drop`, `step.ts`, `engine/clocks.ts`). `38b-3` moved with it. ~~The treble's shake of every pocket~~ (`lib/bubbles.ts`, two random draws a step, up to 1.2 cells a second) **shipped**: a 2 mm pocket between glasses is not shaken by the room's sound (`0.083` cells in two seconds → `0`).

## The top picks

- ~~**38h-16. The plate still reads the grid's hole round a bubble**~~ *shipped 2026-12-06
  for the projected plate:* the owner, watching the jitter run's takes: "the bubbles are still
  pixelated around the edges." Oil & Water's big bubbles had a round rim and inside it a band
  with a faceted inner edge and a bright relief line along it: the grid's hole, lagging a moving
  bubble by a cell or two, seen through the bubble, which is laid at its strength (0.51 there).
  Inside a rim the main decode now reads the column that is there (`bubbleColumn`,
  `src/gpu/wgsl/bubbleShape.ts`): the liquid round the bubble, read radially out past the hole,
  at the meniscus's share of the gap, 1 − √(1 − t²), none over the window, through
  `gapScale` (Beer–Lambert's path). `npm run bubbleround` line 4: round a circle inside the rim
  the picture varies 4 to 14 levels (74 to 195 on the control, the grid's hole). The rest is
  38h-16b.
- ~~**38h-19d. A pocket's window is the lamp on every look**~~ *shipped 2026-12-11* (S,
  high, the owner's card 2026-12-11). Five real shows (Joshua Light Show 1969 twice, an
  overhead projector, a dark-ground bar show 2016, macro foam): a bubble's inside is
  always lit, even in black dye. Ours was the ground (black) where dye glows on black.
  bubbleLight now adds the bulb's direct light (through the corners' liquid, off the
  aperture by the bend, not under Dark Field) to the dye-as-light ground's glow; the
  lamp ground is unchanged. bubbleoptics 10a/10b and bubblelook line 1 (dark ground)
  read the window against the lamp.
- ~~**38h-18b. Oil's index at the bubble**~~ *shipped 2026-12-11* (S, Medium). `bubbleIndexRgb(oil)`
  (`src/lib/bubbleOptics.ts`) and `bubbleIndex` (`src/gpu/wgsl/bubbleOptics.ts`) mix
  `N_WATER_RGB` and `N_OIL_RGB` (`CAUCHY_WATER` / `CAUCHY_OIL`, 1.4670 / 1.4720 / 1.4763
  at 656 / 546 / 486 nm, 1.4697 at 589 nm) by `viewAt(liqAt).oil` (`bubblesDrops.ts`).
  `npm run bubbleoptics` (18/18 ok): wholly in water byte-identical (0 diff); wholly in
  oil 10.34% wider dark ring (predicts 10.34%, water-only ctrl 0.00%) and 67.0% lower
  s=0.25 pupil light (predicts 67.8%); CPU/WGSL within 0.09 levels (water) and 0.65 (oil,
  ctrl 74.6). Remaining: miscible `species` pours (`38h-18g`); `bubbleround` line 5 reads
  9.6 on both shader and control (bar ≤ 8) at f=0.93 where oil's `sinOut=1` step meets
  its double-blurred `round` reference.

## Smaller, each worth doing when its area is open

- ~~**38q-1. Camera bloom as the lens's PSF on linear light with no threshold**~~
  **shipped (this PR)**: for physical lens types (`lensMode >= 0.5` in `wgsl/camera.ts`),
  bloom replaces the `0.55` encoded (`0.268` linear) threshold and unnormalized additive
  sum with a four-ring concentric veiling-glare PSF on linear light (`mix(lin, psfLight,
  scatter)`, zero threshold, energy-conserving on uniform fields), while `'classic'` keeps
  legacy pixels bit-for-bit. Its check is `npm run lenstypes` line 6 (2026-12-12, the lab,
  through the app's chain at 160 px): an even field keeps 1.0000 of its light through
  Standard's bloom 1 where Classic's adds (1.3908), and a slide whose brightest pixel is
  0.151 of the light (under Classic's knee) still has 0.48% of its light moved and kept
  (1.0000) where Classic's moves none; red on a knee put back into the PSF and on the PSF
  added on top instead of mixed.
- ~~**38q-1b. The glare's own shape**~~ **shipped (this PR)**: replaced the four-ring 8-tap
  stand-in (`0.44/0.28/0.18/0.10` out to `5.2%`) for physical lens types (`lensMode >= 0.5`)
  with a linear-light separable-Gaussian mip pyramid (`GLARE_BLUR_WGSL` in `wgsl/camera.ts`,
  `WebGPUCamera` in `src/gpu/camera.ts`) decoded via `lightIn(textureLoad(scene, ...))` before
  averaging and summed with Student-t scale-mixture weights (`computeGlareWeights`) fitted to
  the ISO 9358 / measured-lens power-law glare spread function (`GLARE_CORE_R = 0.006`,
  `GLARE_POWER = 2.25`, `core + sum(weights) === 1`). Measured on Mac Metal GPU (`512²`
  single bright pixel `L=100`): halo matches `(1 + (r/0.006)^2)^(-2.25/2)` within `0.921–1.007`
  across `r = 4–220 px` (`0.0078–0.4297`), circle `min/max = 0.874–0.953` (no tap gaps),
  4-side symmetry `0.14–2.16%`; `160²` white square on black `lightModel 0` vs `1` agrees to
  `0.952–1.011` at `16–40 px`; `lenstypes` `14/14` (Standard even field `0.9998`, dim slide
  moved `2.24%`, kept `1.0023`).

## 38x. After the music's hands became cords (38v-1, 2026-11-21)

- **38x-6. The phone turns three of the hands' depths only** — **Shipped** 2026-12-19, #1774 (`docs/plan/log/2026-12/19-38x-6-phonepatch.md`). (S; Low). Kick Pour, Bass
  Pulse and Bass Press (PhoneStage.tsx `HAND_SLIDERS`). A phone patch view, a list of a
  look's cords with depth, Size and Volume, would give it the rest.
  - 2026-12-19, #1774: check lines for `scripts/phone.mjs` (listing every cord of Bass Drop and Classic at 390x844 and matching Depth/Size/Volume with the desk's patch bay) requested in `docs/plan/needs/38x-6-phonepatch-check.md`.

## Smaller, each worth doing when its area is open

- **38r-11. The sheet's hold is the whole sheet, the glass's is the kick's discs** — **Shipped** 2026-12-19, #1775 (`docs/plan/log/2026-12/19-38r-11-sheethold.md`). (S). While a
  press is live the sheet skips the suction's keep on every node (`lib/sheet.ts` step, 38r-10),
  the lip past rest and an earlier dent elsewhere included; KickRelease holds only inside the
  kick's own discs. A named shortcut: scale the keep by one less the press's load weight, and add
  a sprung row to `npm run sheet` §6 (nine steps at the app's spring, the volume within reach the
  stamp's to 2%), which §6 asks only unsprung and so let 38l-2's drift through. Found in #655's
  review. Also there: `rides`' "is local" falloff half reads the glass at 36 cells, its inner
  disc's kink, where the glass does not fall off (4.5 against 4.2): its 0.6 now asks under 0.64,
  and a sheet with no lip (about 0.57) would pass it; the 25% half catches that sheet (1.0 against
  0.71). Ask the falloff against the stamp instead (the lip keeps some back).
  - 2026-12-19, #1775: with the `FINGER_SIGMA` (5 mm) Gaussian load-weight shortcut alone, a 9-step sprung   kick (`APP_SPRING = 0.00048`) on `the default oil def` holds `97.00%` of `stampedVolume` in   `heldNow()` and `97.48%` in `volumeWithin()` (against `98.93%` / `100.32%` on `main`), because   suction still pulls outside the 5 mm fingertip across the 25 mm dent; check work owed in   `docs/plan/needs/38r-11-sheet-checks.md`.

## The top picks

- **38c-1. The Marangoni front at its real speed** — **Shipped** 2026-12-21, #1977 (`docs/plan/log/2026-12/21-38c-1-soapfront.md`). (M; High on the soap and milk looks).
  The named shortcut in `src/gpu/fluid/soap.ts`: K is SOAP_SPREAD, 1.04e-4 m²/s, the
  old tuned pull, where h·Δσ/μ is about 0.07 on a 2 mm gap; and the surface speed is
  capped at SOAP_FRONT, 15 mm/s, and the soap's self-spread at 3.9e-6 m²/s, the
  explicit flux's limits, where a drop of dish soap sends its front out at 0.1 to
  0.3 m/s (Jensen 1995: r ∝ t^¾). An implicit self-spread, or the similarity
  solution laid ahead of the explicit one, then the dye's carry on that flow.
  Also: the surface flow is only where θ has a gradient, so clean surface ahead of a
  front is not pushed, where on real water the whole surface moves ahead of it.
  *Measure:* a drop's front radius against Jensen's law at two grids; and `npm run physics`'s
  burst line measured at a tenth of the plate again, not the drop's own radius (moved in #609).
  - 2026-12-21, #1845: its known answer is `npm run soapfront`'s `front`, `slows` and `carry` lines; the PR   that answers them also moves `npm run soap` line 4 (written on the explicit cap's 4·D_cap·t)   and asks the owner's eyes on the soap and milk looks through a needs file.
  - 2026-12-21, #1977: code is built, typechecked and `soapfront` passes F1–F7. `docs/plan/needs/38c-1-soap-looks.md` asks for the owner's eyes on Soap Burst and the milk looks at the real speed. Named shortcuts remaining: fixed `REST_GAP_METRES` (2 mm) and water `SOAP_MU` (1 mPa·s) rather than per-cell live cover gap and Thickness; compressible surface velocity (no 2D pressure projection across clean water far ahead of the front).
  - 2026-12-21, #1937: its known answer is `npm run soapfront`'s `front`, `slows` and `carry` lines; the PR   that answers them also moves `npm run soap` line 4 (written on the explicit cap's 4·D_cap·t)   and asks the owner's eyes on the soap and milk looks through a needs file.
  - 2026-12-22, #1994: with this, soap 12/12, alcohol 6/6, soapheap 6/6, soapfront and physics pass on   software WebGPU (numbers above). The owner's eyes on Soap Burst and the milk looks   (`docs/plan/needs/38c-1-soap-looks.md`) still wait.
- **38c-1a** — **Shipped** 2026-12-22, #1994 (`docs/plan/log/2026-12/22-38c-1a-soap-alcohol-reds.md`). (S, open): run `npm run soap`, `npm run physics`, `npm run alcohol`, `npm run soapheap` (expected `check move owed:` on `soap` line 4, `soap` line 3 where 0.754 mean monolayer over the plate spreads evenly to `θ = 0.754` in 10 s instead of staying piled above 1.0, and `alcohol` line 3 where a 10% ethanol pool reaches `r > 0.45` well within 120 s).
- **38c-2. One soap, not three** — **Shipped** 2026-12-22, #1993 (`docs/plan/log/2026-12/22-38c-2-one-soap.md`). (M). A bottle's soap lands twice on a GPU plate:
  in the mix (.g, this item's) and in the poured liquids' `liquids0.r`, which has its
  own Marangoni as a body force (`liquidForces`, `wgsl/fluid/forces.ts:42`) that the
  projection deletes as a pure gradient (the reason marangoniFlux exists), no
  diffusion, and is carried by MacCormack off a thin gap, which does not conserve.
  The CPU's `LiquidPhase` (no WebGPU) still fades its soap in 6 s
  (`DECAY_SECONDS`, `src/lib/liquidPhase.ts:79`). *Measure:* a bottle of soap moves
  the dye once, by the mix's flux, and its total is kept as `npm run soap` keeps it.
  - 2026-12-22, #1993: Check moves owed (left untouched per feed rules):   - `scripts/encode-owed.mjs`: `LIQUIDS_DISPATCHES` `8` → `7`, `LIQUIDS_THIN` `68` → `67`, `LIQUIDS_PRESSED` `4` → `3` (one fewer dispatch per step without `soapThin`).   - `scripts/liquidpush.mjs`: pins `soapThin` dye thinning with `surfactantFlow` unset (heavy drop slide passed on open plate `1.13e-1` and thin gap `3.75e-1`, `alone`/`two`/`clear` `1.000×`).   - `scripts/regrid.mjs`: line 306 (`named` includes `['l0', 0]`) pins soap in `liquids0.r`; all other channels and `mix` soap (`0.804% → 0.804%`) passed.   - `scripts/liquidsgpu.mjs`: pins `liquids0.r` (`landed(0)`) and `soapThin` dye erasure with `surfactantFlow` unset; glycerine, milk, and all three `carryLiquids` travel checks passed.
  - 2026-12-22, #1993: the check moves Antigravity left owed are made here, on the owner's card: `encode-owed.mjs` counts (8 → 7, 68 → 67, 4 → 3), `liquidpush.mjs` reads the soap's spread from `mix.g`, `regrid.mjs` carries `mix` soap where it carried `liquids0.r`, `soap.mjs` check 2 is now `a poured soap spreads with Surfactant Flow at 0, and the dial adds on top` with its no-bottle control, and `liquidsgpu.mjs`'s two `as strong as the stand-in` lines are gone with the stand-in.
  - 2026-12-22, #1993: the line above that once said soap lands "regardless of surfactantFlow, while marangoniFlux stays gated" no longer holds: the stage runs whenever a bottle has poured.
- **38f-3b. The sandwich's heat at the local gap** — **Shipped** 2026-12-22, #1937 (`docs/plan/log/2026-12/22-38f-3b-local-gap-heat.md`). (S, nil). `heatSlots` takes C at the
  cover's mean gap; a press that thins the liquid to half leaves C at three quarters, and a
  pocket of air holds none of the water's share. Bind the squeeze to the decay pass and read
  h per cell, as #614's decayVel did. *Measure:* `npm run heat` line 10 under a press and at another cover gap (the lab's cover sits at exactly 2 mm, so a C fixed at 2 mm passes today), and line 8 at a cell where the dye's amount is about 0.5 (at 1, a decode that drops the amount reads the same).
  - 2026-12-22, #1937: `scripts/bodydecay.mjs:140-141` invokes `decay` and `decayBodies` directly with the old 2-read / 3-read bindings (without `sq` and `airTex`), and `scripts/heat.mjs` lines 8 and 10 still need the dye-amount-0.5, pressed-gap, alternate-cover-gap, and air-pocket assertions. Filed as `docs/plan/needs/38f-3b-heat-checks.md`.
- **38f-3c. The hand's heat and the other writers of the temperature round to the nearest** — **Shipped** 2026-12-22, #1991 (`docs/plan/log/2026-12/22-38f-3c.md`).
  (S, nil). Only the decay pass rounds the heat at random (`heatRound`); the hand's Heat
  cord (`AREA_HEAT_RATE`, 1.5 K/s), the boil's hand-over and `heatVisc` store through the
  texture's own rounding, so a slow warmth from any of them below half a bit a step is
  lost as the lamp's was. `npm run dispersion` line 5 (heat spreads at water's κ) is red on
  main for this: a 5 K spot's peak drops 0.31% in 1.5 s where water's κ drops it 0.66%
  (κ read 6.7e-8 against the bar's 0.7e-7 to 2.1e-7, SwiftShader, 2026-11-29), each Jacobi
  sweep's sub-bit change rounded off. It reads 1.67e-8 after 38f-3 because it runs with
  the lamp on (the lab's dimmer is 1) over a dyed spot, whose warmth now lands; the line
  wants Dimmer 0 as well, named when this is built. *Measure:* that line, and a Heat cord
  held at a tenth of its depth on a 10 K plate warms by the law's amount.
  - 2026-12-22, #1991: Mac GPU harnesses (`npm run wgsl`, `npm run dispersion`, `npm run heat`, and   a Heat-cord GPU check at depth 0.1 on a 10 K plate) could not run in this session because   `reelreader-mac-2` held the Mac GPU queue for over 15 minutes (`scripts/runnerhold.mjs`).   Check owed: a Heat cord held at 0.1 depth on a 10 K plate warms by `AREA_HEAT_RATE * 0.1 * t`   (both with boil off and boil on).
  - 2026-12-22, #1991: `jacobi` keeps `storeRound_rgba16float` (nearest half) rather than stochastic   rounding so it adds no per-sweep noise; whether tiny `doubleDiffusion > 0` (`heatA < 0.02`   in `heatViscPlan`) also loses sub-bit spread stays unmeasured until run on GPU.
- **38h-9. The closeup's dye hole and the grain at zoom, found doing 38h-7 part 2** — **Shipped** 2026-12-22, #1939 (`docs/plan/log/2026-12/22-38h-9-closeup-dye-hole-grain.md`). (S,
  nil). The bubble's rim is now exact, but the solver cuts the dye's hole on its own grid:
  a soft lighter fringe a cell or two wide sits outside each small bubble (the cleared
  dye's antialiasing; on the lamp ground only, 119 against the liquid's 105 just past an
  18-cell bubble's contact, none on black, measured 2026-11-01), and the dye's grain is a cell-sized noise that reads as coarse at
  zoom 4 and over. Cut the dye's hole in the plate at the fitted rim instead (the solver
  keeps its own for the flow), and draw the grain at screen scale past the solver's cell.
  *Measure:* the fringe's excess brightness 1 to 1.5 radii out in `npm run closeupdepth`.
  - 2026-12-22, #1939: GPU checks (`npm run closeupdepth`, `npm run wgsl`, `npm run airlens`, `npm run bubbleround`, `npm run grainedge`) could not run on this Mac during this run because deploy run `51069978402` (`show` shard, 26+ min) held the Mac GPU lock for over 15 minutes. Check owed: `npm run closeupdepth` should also print and assert the fringe's excess brightness 1 to 1.5 radii out (outside the rim on the lamp ground).
- **38h-12. The bubbles' walls reflect display values, found doing 29a-13** — **Shipped** 2026-12-22, #1980 (`docs/plan/log/2026-12/22-38h-12.md`). (S, nil).
  The closeup's ferrofluid now works its reflection in light and encodes it as a camera
  records it (29a-13): multiplied straight into the display's values, 2% of a white came
  out 5 of 255 rather than about 39. `closeupDepth.ts` multiplies the plate's colour by
  Fresnel's reflectance the same way (the wall's bounce, `camBounce`, the second wall's
  loss), with the softbox's gain (80 times the pad) tuned by eye on top of it. Take the
  same step there, then set the softbox's gain again against the photos, since the eye's
  tuning absorbed part of the curve. *Measure:* `npm run closeupdepth`'s wall lines before
  and after, and a bubble's dark band against encode(R x the liquid behind it).
  - 2026-12-22, #1980: Carried by Claude onto main after 47b-5 (PR 1960) landed. The one conflict, in `bubblesDrops.ts`, keeps 47b-5's dark-field weights (`throughW`, `bouncedW`, the wall's light past the camera's stop) and `camBounce`'s new arguments, both now multiplying decoded light: `displayOf(lightOf(throughCol) * throughW + lightOf(bounceCol) * bouncedW + vec3f(wall.z * softboxRadiance()))`, then `mixLight(c * fm, wallCol, wallB)`. Cloud lab (SwiftShader): `closeupdepth` `5/5 passed` (middle 245.1 against the lamp 254.9, 0.961; meniscus 26.2 against -60.6; Light Play 11943 levels added, 0 outside, 0 pixels darker), `stillcloseup` `all 14 ok`, `nolight` `16/16 passed`, `filmlook` `9/9 checks passed`, `wgsl` 73 lean displays compiled. Still owed: re-tuning `SOFTBOX_GAIN` against the drop references (outside the repo), and the Mac reading (docs/plan/needs/38h-12-softbox.md).
- **38h-11** — **Shipped** 2026-12-22 (`docs/plan/log/2026-12/22-38h-11-cam-bounce-path.md`). **The lamp ground's reflected ray crosses half the liquid, found doing 38h-7 on
  black** (S, nil). The camera's reflection in a bubble's wall (`camBounce`) takes the
  liquid's transmission over half the gap on the lamp ground, as tuned by eye; traced, a
  ray turned back off the upper meniscus crosses rho (1 - cos θ) above and rho (1 + cos θ)
  over |cos 2θ| below, past the critical angle more than the whole gap. The black ground
  now takes the whole depth; work the path out per point on both grounds and let the lamp
  ground's contact line darken to what it is. *Measure:* `npm run closeupdepth` line 2's
  line before the contact, and the lamp ground's contact against the liquid.
  - 2026-12-22, #1937: (GPU reading pending): `npm run closeupdepth` queued for over 15 minutes behind active deploys on the owner's Mac (`51060603458` then `51069978402`). Non-locked checks (`npm run lint`, `npm run sizes`, `npm run build`, `npm run planlog`) pass, and the exact path curve was verified analytically in Node. A follow-up Mac GPU run is owed to record `npm run closeupdepth` line 2's line before the contact and the lamp ground's contact against the liquid.
- **38h-12** — **Shipped** 2026-12-22 (`docs/plan/log/2026-12/22-38h-12.md`). **The back plate is drawn brighter than the front, so its grain moves its edges
  more** (S–M, nil; Low: the back plate shows only with two plates on). Found building
  38h-4. Drawn alone (front level 0) over the lab's plate, the back plate's grainless
  picture is 11 levels from the front's on average in Poster 1969 and 66 in Chemical
  Clock, whose bare glass reads 255 alone against the front's 137: the back plate's
  branch lacks some of the front's pieces (the chemistry's colour, the gap's scale and
  the film, the contact shadow). With the same T^grain the brighter picture moves more of
  its edge past 40 levels: Poster 1969 10%, Milk Marble 4.5% (the front 0.01%), 85% of
  them in patches, the grain's mottle and not one-pixel flecks. Find which pieces the
  back branch is missing and give it what is physical for a second dish (its own gap,
  no contact shadow on the front's screen). *Measure:* `npm run grainedge` line 4 prints
  the back plate's edge moves; ask them under line 1's bar once the pictures agree.
  - 2026-12-22, #1980: Carried by Claude onto main after 47b-5 (PR 1960) landed. The one conflict, in `bubblesDrops.ts`, keeps 47b-5's dark-field weights (`throughW`, `bouncedW`, the wall's light past the camera's stop) and `camBounce`'s new arguments, both now multiplying decoded light: `displayOf(lightOf(throughCol) * throughW + lightOf(bounceCol) * bouncedW + vec3f(wall.z * softboxRadiance()))`, then `mixLight(c * fm, wallCol, wallB)`. Cloud lab (SwiftShader): `closeupdepth` `5/5 passed` (middle 245.1 against the lamp 254.9, 0.961; meniscus 26.2 against -60.6; Light Play 11943 levels added, 0 outside, 0 pixels darker), `stillcloseup` `all 14 ok`, `nolight` `16/16 passed`, `filmlook` `9/9 checks passed`, `wgsl` 73 lean displays compiled. Still owed: re-tuning `SOFTBOX_GAIN` against the drop references (outside the repo), and the Mac reading (docs/plan/needs/38h-12-softbox.md).
- **38h-16c** — **Shipped** 2026-12-23, #2006 (`docs/plan/log/2026-12/23-bubbles-as-lenses.md`). (S, open): the bent ray's sideways shift inside a ball. The plate reads one
  point under a ball, not the point the refracted ray reaches; at 2 mm the shift is under a dye
  texel, so it shows only once the dish is deeper in the middle (the curved-dish piece).
  - 2026-12-23, #2006: shipped for the projector's read. The camera's inside-rim read (`airColumn`)   still reads at the pixel.
  - 2026-12-23, #2006: `npm run bubbleround` has one red on main at 4bdf8d1, the same to the digit with and without   this change: "in oil, no grid in the relief by a bubble", the ring 8.8 levels past a round   picture's against a bar of 8. The bubbles in that check are pancakes (4 cells across a   1.44-cell half gap), so this change's ball read never reaches them.

- **38h-16j** — **Shipped** 2026-12-23, #2028 (`docs/plan/log/2026-12/23-grey-bubble-rings.md`). (S, open): the ring is pure black on the lamp ground, where drops keep 0.15 of
  the lamp for its spread and the oil's scatter (calibrated from photographs). Both should come
  from the lamp's real angular size against the lens's pupil, not a floor.
  - 2026-12-23, #2028: the glow is uniform across its disc, a shortcut: a real condenser's stray light   falls off with angle and carries the groove pattern. `npm run bubbleoptics -- --law` law 15   holds the floor (0.15 ± 0.01 on screen), the glow's angle (30° to 45°), a level plate passing 1,   the fall being monotone, and the shader baking the same constants; laws 13 and 14 now read the   screen through the display curve, and law 14 compares the shader with the CPU read the way the   picture is read (bilinear round the circle), which the steep screen curve in oil had made   disagree by a level. `npm run bubbleround`'s field-drawn control is pinned to the lamp as it   was drawn before (bulb alone, share multiplied as a screen value): with this change its soft   slope greyed past the 40 levels the polygon line reads, so the control could not be called a   polygon; the shader's bubbles read 96 of 96 rays either way.

## Smaller, each worth doing when its area is open

- **38r-2. A drop is a pancake past half the real gap** — **Shipped** 2026-12-22, #2006 (`docs/plan/log/2026-12/22-38r-2-drop-half-gap.md`). (S). `DROP_HALF_GAP`
  (`wgsl/plate.ts`) is 0.016 of the plate, half the 6 mm; half of 2 mm is 0.005, at which
  the common bead touches both glasses, and `lib/beads.ts`'s merge time is in units of it.
  Moves with 14ab-6 (#601), `npm run droplens` re-read.
- **38r-2b** — **Shipped** 2026-12-23, #2006 (`docs/plan/log/2026-12/23-38r-2-drop-edge.md`). (S, open): At `DROP_HALF_GAP = 0.005` (`2.56` texels on a `512²` mask), the projected drop's dark band (`t >= DROP_CORE`, `0.960..1.000` of a `7`-cell drop's radius) lies inside the outer texel of `beadTex`'s antialiasing when a `512²` canvas mask is passed (as `scripts/droplens.mjs` does), and `src/gpu/wgsl/plate/bubblesDrops.ts` softens `DROP_CORE` by `px = 1 / textureDimensions(beadTex).y` (`1/512`) instead of screen pixel `spx`, making `soft = 0.273` (`smoothstep(0.436, 0.982, t)`). Measured in `npm run droplens`: `Rb = 7 / 192` only darkens to `68%` at rest (`edge = Infinity`) and `Infinity` when pressed to half gap (`0.0025`, `1.28` mask texels). Soften by `spx` and/or evaluate the projected band from the analytic bead list (`beadRingsAt`, `38h-17`).

## 38x. After the music's hands became cords (38v-1, 2026-11-21)

- **38x-7. A look change crosses a route as two cords** — **Shipped** 2026-12-23, #2006 (`docs/plan/log/2026-12/23-desk-checks-55-44-38x-7.md`). (S; Low). Two looks whose
  Color route differs (Classic's treble, Jellyfish's timbre) carry Bottle cords on
  different readings, so a Go fades one out and the other in, and `npm run desk` holds
  any cord's depth to 0.03 a tick on a one-second Go: the music's Bottle cord is laid at
  0.6 for that, and timbre reaches four of five bottles where the block reached five.
  Cross a hand of the same `role` as one cord (its depth walking, its reading crossfaded
  as two readings into one act), and lay it back at 1.
  - 2026-12-22, #1937: `readingFade` blending, `CordState` role keying, `sanitizePatch` stripping, and the `role`/`liquid` exact-aim `id` fix are in place with `npm run desk` green. Enabling the same-role pass in `lookFade.ts` and `timbre` depth `1` in `musicCords.ts` awaits `docs/plan/needs/38x-7-desk-role-crossfade.md`.
  - 2026-12-22, #2006: `readingFade` blending, `CordState` role keying, `sanitizePatch` stripping, and the `role`/`liquid` exact-aim `id` fix are in place with `npm run desk` green. Enabling the same-role pass in `lookFade.ts` and `timbre` depth `1` in `musicCords.ts` awaits `docs/plan/needs/38x-7-desk-role-crossfade.md`.
  - 2026-12-23, #2006: `scripts/desk.mjs` passed 40 KB with the new lines; they live in   `scripts/deskRoleFade.mjs` beside it.

## The top picks

- **38h-16f** — **Shipped** 2026-12-24, #2110 (`docs/plan/log/2026-12/24-38h-16f-airdye.md`). (S, open): off the thin gap, `airExclude` multiplies the dye by
  `1 − bubbleClear·air` every step, so a column a ball fills a third of drains to nothing in
  about a second. It did the same before (with share 1); it should keep 1 − share.
  - 2026-12-24, #2110: Moving full pocket bow-wave pileup (off thin gap): sliding a full pocket across a uniform   plate with zero diffusion piles the swept strip into the 4-cell band immediately ahead of its   leading edge (hitting the `6.0` cap in `decay` after 60 steps). The head stays empty (`0.0000`)   after clamping `lNow <= 1e-5` to `keep = 0`, and `total` drifts `+2.294%` from `macCormack`'s   residual divergence across the sharp bow wave.
  - 2026-12-24, #2110: `src/gpu/fluid.ts` (`98,838` bytes) and `src/gpu/fluid/passes.ts` (`102,247` bytes) both remain   under the 100 KB (`102,400` byte) limit.
  - 2026-12-24, #2110: Check owed: `38h-16f still-ball dye` (measured via throwaway `scratch/airdye.mjs`).

- **38h-16k** — **Shipped** 2026-12-24, #2110 (`docs/plan/log/2026-12/24-38h-16f-airdye.md`). (S, open): the air's push clears the dye from a fresh pocket's footprint in two
  steps in the lab (the stripes bow out round every pocket), as it should for a pocket that
  appears; it should not keep draining a ball that sits still (see 38h-16f).

- **38h-16l** — **Shipped** 2026-12-24, #2115 (`docs/plan/log/2026-12/24-38h-16l-ring-light.md`). (S, open): the trapped ring (total internal reflection at the meniscus) stays pure
  black; in real footage the light carried along the liquid layer and scattered by the dye lights
  it faintly. Model that light rather than a floor.
  - 2026-12-24, #2115: shortcuts, named in `src/lib/bubbleOptics.ts`: the uniform filled guide and one   albedo (38h-16n, 38h-16o), and `GUIDE_GAPS` as the guide's loss length (38h-18c).
  - 2026-12-24, #2115: `npm run bubbleoptics` grew by law 18's two lab renders, from 10 min 36 s to   14 min 44 s (main and the change timed on one cloud box), so its minutes in   `scripts/checks.json` went from 10.6 to 14.8, and `driftrate` moved from lab30 to lab35 so   that both parts stay under 18 (lab30 15.3, lab35 17.0).
  - 2026-12-24, #2115: `scripts/bubbleoptics.mjs` is 44.7 KB with this, past the 40 KB warning (31.8 KB before): its   lab laws are the next to move to a module beside it, a pure move in its own PR.
  - 2026-12-24, #2115: the before and after film on the MacBook Pro waits in `docs/plan/needs/38h-16l-ring-film.md`.

- **38h-16m** — **Shipped** 2026-12-24, #2115 (`docs/plan/log/2026-12/24-38h-16l-ring-light.md`). (S, open): the plate's slopes (`plateTransmit`'s edge pass) and the satellites
  (`satellites.ts`) still see the bulb alone; give them `lampPass` too so a steep slope greys the
  same way.
  - 2026-12-24, #2115: the satellites' rest part reads the band again in a lab built with the bulb alone:   2 min 46 s to 3 min 50 s on the same box, its minutes 3.1 to 4.3 (lab32 13.4).

## Smaller, each worth doing when its area is open

- **38r-11b** — **Shipped** 2026-12-23, #2116 (`docs/plan/log/2026-12/23-38r-11b-sheethold.md`). (S, open): replace the `38r-11` per-node load-weight shortcut (`src/lib/sheetHold.ts`)
  with the real law — the press's load spread through the sheet's own stiffness against the
  film's suction, so a held fingertip balances the suction across the full dent rather than
  only inside `FINGER_SIGMA`.
  - 2026-12-20, #1833: the sprung row is where it shows: the default oil 97.48% of the stamp after nine   steps at 0.00048 (2.5% short), against 100.32% before 38r-11 skipped the whole sheet's keep.
  - 2026-12-20, #1937: the sprung row is where it shows: the default oil 97.48% of the stamp after nine   steps at 0.00048 (2.5% short), against 100.32% before 38r-11 skipped the whole sheet's keep.
  - 2026-12-20, #2006: the sprung row is where it shows: the default oil 97.48% of the stamp after nine   steps at 0.00048 (2.5% short), against 100.32% before 38r-11 skipped the whole sheet's keep.
  - 2026-12-23, #2018: the build that closes `hold2`.
  - 2026-12-20, #2097: the sprung row is where it shows: the default oil 97.48% of the stamp after nine   steps at 0.00048 (2.5% short), against 100.32% before 38r-11 skipped the whole sheet's keep.
  - 2026-12-23, #2116: `src/lib/sheet.ts` is smaller than on `main` after moving the unheld spring branch into `applySprungSheetHold`. `src/lib/README.md` now lists `sheetHold` and its four exports (`recordHeldRems`, `sumHeldSheetModes`, `copyPlateQuadrant`, `applySprungSheetHold`).
  - 2026-12-23, #2097: the build that closes `hold2`.
- **38r-11c** — **Shipped** 2026-12-23, #2116 (`docs/plan/log/2026-12/23-38r-11b-sheethold.md`). (S, open): `npm run sheet` 6b asks the sprung volume to 3% while 38r-11's hold covers
  only the fingertip's Gaussian; once 38r-11b spreads the load through the sheet, put it back to
  the 2% §6 keeps, and tighten 8b's half (water keeps 63% of its spring share at 25 cells, the
  subtraction of the press's own run being inexact on a cubed gap).
  - 2026-12-22, #1937: Checked against `origin/main` (`001a9376e`) and PRs #1775 (`38r-11`) and #1833 (owed check lines); no open or merged PR touches `38r-11b` or `38r-11c`.   - Tracked in `docs/plan/needs/38r-11c-sheet-bars.md`.
  - 2026-12-22, #2006: Checked against `origin/main` (`001a9376e`) and PRs #1775 (`38r-11`) and #1833 (owed check lines); no open or merged PR touches `38r-11b` or `38r-11c`.   - Tracked in `docs/plan/needs/38r-11c-sheet-bars.md`.
  - 2026-12-22, #2097: Checked against `origin/main` (`001a9376e`) and PRs #1775 (`38r-11`) and #1833 (owed check lines); no open or merged PR touches `38r-11b` or `38r-11c`.   - Tracked in `docs/plan/needs/38r-11c-sheet-bars.md`.
  - 2026-12-23, #2116: shipped here. `hold2` (6c) landed on `origin/main` in #2018 and is out of `scripts/checks.json` (`npm run sheet -- --owed=hold2` → `npm run sheet`); `scripts/sheet.mjs` 8b asks seven tenths where it asked a half, and 6b keeps its 3% against the stamp with the reason written beside it. The owed line's own machinery (`owedCheck`, `OWED_IDS`) stays in the script, as the other checks keep theirs once an id is built.

## The top picks

- **38c-1b** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-38c-1b-oilsplit.md`). (S, open): `src/gpu/wgsl/fluid/oil.ts` is 41.5 KB, over the 40 KB warning; the two
  Marangoni passes (`marangoniVel`, `marangoniFlux`) would read apart as their own module.
- **38c-4. Acidity diffuses at a grid rate** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-ag-notes.md`). (S). The same mix update spreads the
  acidity at 0.04 cells² a step (`fluid.ts`, 'mix update'), about 6.5e-7 m²/s at 384²
  and 60 Hz, where H⁺ and OH⁻ are 9.3e-9 and 5.3e-9 (and a pH indicator's dye, 4e-10):
  from metres and seconds, as the soap's now is.
  - 2026-12-25, #2332: already shipped by #1609 (`fd7d7fbe2`, `53-3c`, merged 2026-12-14; archived at `docs/plan/archive/53-speed-then-visuals.md:36`). On `origin/main` (`26b15361d`), `src/gpu/fluid/phase.ts:391-406` replaces the literal `0.04` cells²/step with `MIX_ACID_D = 3.3e-9` m²/s (HCl mutual diffusion; acetic `1.2e-9`, NaOH `2.1e-9`, H⁺ `9.3e-9`, OH⁻ `5.3e-9`) via `mixAcidStep(seconds, n, plate = PLATE_METRES)` = `Math.min(MIX_ACID_MAX_K, (MIX_ACID_D * s) / (dx * dx))`, capped at `MIX_ACID_MAX_K = 0.24`. `src/gpu/fluid/filmDrain.ts:198` passes `mixAcidStep(p.magnetSeconds, this.N, this.dishMetres)` once per step to both `mixUpdate` (line 200, when `!(oil > 0)`) and `mixPhase` (line 254, when `oil > 0`, `k === 0` only); `mix.b` is a single signed scalar (+ acid, − base), so it uses the electroneutral mutual diffusivity rather than separate H⁺/OH⁻/indicator diffusivities. Before #1609, `npm run mixpace` failed at `D = 1.46e-6 m²/s`, `30: 0.500 of 60's`, `384²: 0.444 of 256²'s`; on `main` (`ebcfea6303`, `sweep.yml` run `51717953009`, `Checks / Measure · lab35`, job `159877655524`, 2026-12-25), `npm run mixpace` printed `ok   acidity diffuses at a real acid's D, 5e-10 to 1e-8 m²/s (Fick, at 256² and 60 steps a second) — D = 3.31e-9 m²/s (acetic acid 1.2e-9, HCl 3.3e-9, the proton 9.3e-9)`, `ok   and at the same D at 30 steps a second and at 384², within 15% — 30: 0.997 of 60's, 384²: 1.000 of 256²'s (a diffusion per step and cell gives 0.5 and 0.44)`, `ok   the acid and the oil are kept: Σa within 0.5%, Σc within 0.1% — largest drift: acid 0.000%, oil 0.0365%`, and `5/5 checks passed`. No code or `scripts/aciddiff.mjs` harness was added because the fault is no longer on `main` and `npm run mixpace` already proves it in `lab35`; `38c-4` is listed on `Ships:` so the next plan fold closes and archives `docs/plan/38-realism-audit.md:64`. (Open PR #2158 / carried in #2163 is `34a-9e-5`, Marangoni heaping of dissolved acidity, separate from diffusion.)

- **38g-2s** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-38g-2s-closeup-stall.md`). (S, GPU): the closeup's compile and draw stalled by the unrolled shared walls; fixed here.

**38j** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-38j-ferroblack.md`).). The photo style's softbox is a print lit from the front and stays. And the lab
draws only the derived path, so the plain path's rims are checked through the camera's,
which shares `meniscus`. ~~*The camera bubble's film*~~ *shipped 2026-11-08:* `camFilm`
(`src/gpu/wgsl/closeupDepth.ts`) returns the transmitted film `mix(1, filmTableAt(filmP,
true), clamp(irid, 0, 1))` at every Film Physics (22 levels over to 0, 13.36% moved at
each, 0 levels between Film Physics 0 and 1); `npm run nolight` line 15 (`film` taken out
of `--owed`). Story in `docs/plan-shipped.md` §38.
38v (2026-11-21): the ferro glint is drawn, not lit. `plate.ts:2690-2736` paints a
nine-arm star, cos(ang·9 + rise·3), on pow(1 − N_z, 2), with pow(face, 70)·1.2 and a dot
on each crest, from a key at about 44.6°, and the halo multiplies the light by 1 +
0.6·lens·amt (`:2779`, `:2853`). Nothing gates it to the closeup, so it makes light on
projected looks. Gate it to the drop camera, take the face's reflection from Schlick at n
= 1.6, drop the star, and drive the halo from `defocusShadow`. Check: a projected ferro
look added to `scripts/nolight.mjs` gains no pixel over the lamp. (S–M; Medium; from
RS-27.)
  - 2026-12-25, #2332: `npm run spikes` read `6/7` (`10` of `12` domes lit vs `3.5` at their feet, `2.86x` against the `3x` bar). `npm run leandisplay` passed every ferrofluid look (`0 of 102400 bytes differ`); 6 non-ferro looks (`milk-marble`, `red-cabbage`, `roy`, `soapy-mess`, `gel-pool`, `slit-gate`) differed by 1-3 bytes on Apple M4 SwiftShader/Metal.
  - 2026-12-25, #2332: this is the darkening `docs/plan/needs/38j-ferro-checks.md` expected of the fingers, measured.
- **38h-18e. The closeup's bubble from the real gap** — **Shipped** 2026-12-25, #2353 (`docs/plan/log/2026-12/25-38h-18e-closeup-bubble-gap.md`). (S–M, Medium). The camera's bubble
  (closeupDepth.ts) still shapes its wall from DROP_HALF_GAP, three times the real half gap,
  so a 2.5-cell bubble is a ball to the camera and a pancake to the projector. Its
  airlens line is red on main already (2026-12-10, main's shader: the camera 1.58 of the
  liquid through the wall, bar 0.85 to 1.05): over a dark liquid the camera's wall adds
  light of its own. On an even grey of half the lamp, 1.07, the same on main's shader and
  this one.
  *Audit (2026-12-12 on `origin/main` `ec7dbf8f`, no source or check code changed — blocked on Claude Code check re-derivation/updates):*
  Baseline on `origin/main`: `npm run airlens` `10/11` (line 9 `FAIL`, `the camera 1.07 of the liquid round it from 0.4 to 0.55 of the radius, projected 0.05 at tilt 0.4 to 0.55`, bar `0.85` to `1.05`); `npm run closeupdepth` `5/5` (`middle 239.8`, `band 0 at 93 px`, `pool right - left 76.2`, `line 5 ballBlack 85.7 / 191.4 = 0.45`).
  In WGSL, `src/gpu/wgsl/plate/bubblesDrops.ts` (line 169 `let rho = dropHalfGap(fuvAir)`) feeds `tB`, `curvedB`, `softB`, `lensUv`, and `airColumn` in `closeupDepth.ts`, and `src/gpu/wgsl/bubbleShape.ts` (`bubbleColumn` line 304) keeps `dropHalfGap(fuv)` in the blend. A scratch probe (`openLab` plugin swapping both to `airHalfGap`, leaving checks unchanged) shows moving to `airHalfGap` breaks both Claude-owned checks until they are updated:
  1. `scripts/airlens.mjs` line 9 (`m.smallCam`, `2.5` cells on `192²`): `airHalfGap` at rest is `0.96` cells, making `2.5` cells a pancake (`dropFlat = 0.616`), so `ring(0.4, 0.55) / liquid` reads the flat clear window at `1.796` (bar `< 1.05`); even on the tilted wall (`tilt(0.4, 0.55) / liquid`) it reads `1.069` because `lensUv` lands inside `h.rim` where `airLiquid` reads the solver's thinned hole (the same cause of `1.07` / `1.58` on `main`, which `38h-16` noted needs line 9 re-derived from a traced ray through a ball before making the hole sharp). An actual ball (`0.8` cells) at `ring(0.4, 0.55)` reads `1.029`.
  2. `scripts/closeupdepth.mjs` (`384²`, where `airHalfGap` is `1.92` cells): line 5 (`BALL = 4` cells, written for `B / 3 = 6` cells) becomes a pancake (`dropFlat = 0.52`) whose middle has `left = 0` (black on `lampGround: 0`), dropping `ballMid / ballLiquid` from `0.45` to `3.1 / 191.4 = 0.016` (bar `0.25` to `0.70`; at `BALL = 1.3` cells it reads `96.7 / 190.6 = 0.508`); line 2 (`B = 18`, `ZOOM = 4`) narrows the meniscus from `34.5` px to `10.8` px so `prof[band]` rises to `85.4 / 118.7 = 0.719` (bar `< 0.30`; at `EDGE_ZOOM = 12` `eBand` is still `0.0` at `-8` px and `eLine(<-3)` `65.6` at `-4` px vs `eLiquid = 121.3`); line 3 (`right - left > 40`) drops to `37.2` because `2 * rho * tan(turn)` shrinks 3.2×.
  Blocked for Antigravity because rewriting/re-deriving `scripts/airlens.mjs` and `scripts/closeupdepth.mjs` belongs to Claude Code (`AGENTS.md`, `docs/handoff.md`).
  - 2026-12-22, #2006: `bubblesDrops.ts:169` and `bubbleShape.ts:304` now call `camBubbleHalfGap` (`0.016`), isolating them cleanly from `DROP_HALF_GAP` until Claude swaps both to `airHalfGap` together with `scripts/airlens.mjs` and `scripts/closeupdepth.mjs`.
  - 2026-12-22, #2097: `bubblesDrops.ts:169` and `bubbleShape.ts:304` now call `camBubbleHalfGap` (`0.016`), isolating them cleanly from `DROP_HALF_GAP` until Claude swaps both to `airHalfGap` together with `scripts/airlens.mjs` and `scripts/closeupdepth.mjs`.
  - 2026-12-22, #2332: `bubblesDrops.ts:169` and `bubbleShape.ts:304` now call `camBubbleHalfGap` (`0.016`), isolating them cleanly from `DROP_HALF_GAP` until Claude swaps both to `airHalfGap` together with `scripts/airlens.mjs` and `scripts/closeupdepth.mjs`.
- **38h-16e** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-38h-16e-pocket-air-volume.md`). (S, open): `pack()` takes the half-gap from the dish's rest gap, the shader's
  `airHalfGap` from the gap where the pocket sits. On a curved dish they disagree; pack should
  read the local gap.
  - 2026-12-25, #2332: `gapCurve` is not in the bubble snapshot: `stepPlateBubbles` sets it every step.

- **38h-16g** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-38h-16e-pocket-air-volume.md`). (S, open): the solver's splat lays a pocket's share evenly over its disc, not
  the chord profile a ball has (deepest in the middle, nothing at its edge).
  - 2026-12-25, #2332: `npm run bubblelook` is red on main and on this change with the same numbers ("a big   bubble keeps its band on the lamp ground": the meniscus at 47% and 50% of the plate against   under 50%). Not this change's; it needs its own look.

- **38h-16v** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-38h-16v-texel-chord.md`). (M, open): the pancake's meniscus is never drawn narrower than 1.5 texels (the floor
  that stops the stepped halo), so where the half-gap is under 1.5 texels a pancake is widened
  inward and loses air. The app does run there: its lowest rung is 256 texels for 192 cells (1.33
  to a cell, a half-gap of 1.28 texels at rest), and the curved dish's rim has a half-gap of 0.58
  cells (1.15 texels at two to a cell). Measured with `scripts/airchord.mjs` pointed at each (grid
  and ρ changed by hand), a pancake's air against its solid: lowest rung, rest gap, 4.4% low at 1.5
  cells, 3.4% at 2.5, 2.2% at 4, 0.6% at 9.6; two texels, the rim's gap, 6.8% at 0.8, 4.8% at 1.5,
  2.9% at 2.5, 1.9% at 4, 0.9% at 9.6; lowest rung, the rim's gap, 15% at 0.96, 14% at 1.5, 9.4%
  at 2.5, 6.1% at 4, 2.3% at 9.6; one texel to a cell (labs only), 13% at 1.5, 10% at 2.5, 5.6% at
  4, 2.2% at 9.6. Balls are not touched by it. A filter that keeps the volume at any resolution (a
  box filter of the chord over the texel) would hold it; the skirt logic needs reworking, since
  air cannot extend past `edge`. Its check is airchord's volume line at those grids and gaps.
  - 2026-12-25, #2332: is closed by this.

- **38h-16w** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-bubble-carry.md`). (S, open): `pack()` reads the dish's closed-form bow only. Grooves and a live press
  change the gap under a pocket and the shader sees them (`airHalfGap` reads the field); the pack
  does not.

- **38h-16z** — **Shipped** 2026-12-25, #2348 (`docs/plan/log/2026-12/25-bubble-flux-carry.md`). (S, open): a rig that hands a hole in as the whole column (a share of exactly 1, lab
  rigs only) keeps the old soft disc, 0.7688 of its area. The rigs should pack a real share.
  - 2026-12-25, #2332: (the one in `25-bubble-carry.md`): stays open. Its reading shipped as 38h-16ah; the   fix it names (the dye's carry for the other fields) was built, measured and not shipped, for   the numbers above. It waits on 38h-16ag. Its lines are `liquids` and `chem` in `--owed` of   `npm run bubblecarry`.
  - 2026-12-25, #2332: the id is used twice. `25-38h-16e-pocket-air-volume.md` gave it to a rig that   hands a hole in as the whole column; `25-bubble-carry.md` to the carry of the other fields.   This entry means the second. The plan run should give one of them a new id.
  - 2026-12-25, #2348: the one in `25-bubble-carry.md` (the carry of the other fields), not the rig of   `25-38h-16e-pocket-air-volume.md`, which has the same id and stays as it was.

- **38h-16ae** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-38h-16v-texel-chord.md`). A pocket packed as the whole column of the layer (most of the labs' bubble rigs) was drawn as a
  flat soft-rimmed disc holding a third to three quarters of its air. Found by `bubblelook`, shipped here.

- **38h-16ah** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-bubble-carry-totals.md`). (S, Claude, done here): the first half of 38h-16z, "read their totals with Thin
  Gap off": `npm run bubblecarry` reads the plate's total of dye, poured liquid and chemistry
  through a bubble put down, standing, popped, drifting and growing (35 lines held, 7 owed).

- **38h-16ag** — **Shipped** 2026-12-25, #2348 (`docs/plan/log/2026-12/25-bubble-flux-carry.md`). (L, Claude, open): on the old plate the air's displacement is counted twice, by
  the carry along the projection's source and sink and by `airExclude`'s lift and levelling. A
  growing bubble adds 0.573% of the plate's dye and takes 0.402% of a poured liquid and 0.339% of
  the chemistry. Needs the face-centred projection and flux carry of 38h-16ab; a fix inside
  `macCormackAir` was tried four ways (above) and should not be tried a fifth. Done when
  `grow` comes out of `--owed` of `npm run bubblecarry`.

- **38h-16ab** — **Shipped** 2026-12-25, #2348 (`docs/plan/log/2026-12/25-bubble-flux-carry.md`). (M, Claude, open): the hold in (2) is a shortcut. It gives up a press's thinning
  in the two cells beside a moving bubble's edge for the step it moves, and its reach is the
  stencil of this projection written down by hand. The real quantity is the divergence the
  projection left, which is known from the pressure it solved: read the carry's divergence from
  that (or move the old plate's projection to faces, as the thin gap's is) and the hold goes.
  It is also what is left of the drift's error: after the put-down the drifting bubble still
  loses 0.018% over its sixty steps, about 0.0003% a step where main made 0.0017% a step, so a
  bubble that drifts for six hundred steps would pass the bar's 0.1% the other way.
  - 2026-12-25, #2332: stays open, and is now the way to 38h-16ag and 38h-16z both. Its first reading   (the carry's divergence read from the pressure the projection solved) was tried in two forms   (the whole divergence with a flux-form source; the same less the liquid share's own) and both   lose more than the hold does. Its second reading (the projection on faces) is the one to   build, as one piece with the flux carry; size L, not M.

- **38h-20** — **Shipped** 2026-12-25, #2340 (`docs/plan/log/2026-12/25-bubble-drift-and-rafts.md`). (M, shipped here): **a bubble moves by itself on a level plate and gathers into rafts.**
  Bubble Drift (the gap's slope, warmth, soap, alcohol) and Bubble Raft, off by default.

- **38h-16ap** — **Shipped** 2026-12-25, #2347 (`docs/plan/log/2026-12/25-bubble-glow.md`). (M, Claude, open): the levelling that is left is a shortcut. If the flow's source were
  exact there would be nothing to level. It is clamped at forty a second (`AIR_RATE_MOST`), so a
  bubble put down whole in one step is pushed out only in part; its sink is spread over every cell and
  not by the liquid in it; and on the step the last bubble pops there is no push at all, so the hole
  is filled from the ring round it. Make the source the air's real rate, weight the sink by the
  liquid, and push on the pop, and `airExclude` can go. 38h-16v's height field is the other way there.

- **38h-21** — **Shipped** 2026-12-25, #2350 (`docs/plan/log/2026-12/25-fizz-bubbles-born.md`). (L, this entry): *Bubbles are only ever put on the plate; none is born from the liquid and none grows by itself.*

## Smaller, each worth doing when its area is open

- **38k-3. The film's patches step their own magnet's field** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-ag-notes.md`). (S). The pull and the drop
  add the magnets as vectors now; each standing patch (`wgsl/standing.ts`, `lift`) still
  reads its own magnet alone, so two fingers' domes between them stand on half the field.
  38v (2026-11-21): and the patches start only on the primary magnet's field (`fluid.ts:461,
  474-476`), so two magnets each under the onset start nothing: 9t-11.
  - 2026-12-25, #2332: already shipped by #1204 (`9506e6fcc`, merged 2026-12-05; tracked under `9t-11` at `docs/plan/09-ferrofluid.md:147-155`, which says `Updates 9t-5 and 38k-3`, and pointed there from `docs/plan/38-realism-audit-2.md:75`). On `origin/main` (`6c46e85b2`), `src/gpu/wgsl/standing.ts:205` adds `mags: array<vec4f, 3>` to `struct Film`, `lift()` (`:271`) reads `magnetsVec(p, F.mag, F.mags)` (taking `bn = abs(bv.z)` and `bt = length(bv.xy)`, with thin-layer demagnetised `filmLayerM` since `57-10` / #2126), and `kelvin()` (`:285`) reads `magnetsShare(p, F.mag, F.mags)`; `filmGather` (`:361`), `filmPressure` (`:479`) and `filmTake` (`:580`) all call `lift()`. `src/gpu/standing.ts:184,218,301,309` adds `FilmMagnet.others` and packs `o0..o2` into the 144-byte `Film` uniform (zeros when absent, leaving a single magnet unchanged). `src/gpu/fluid/phase.ts:489,516-593` (`writeExtraMagnets`, `planStandingPatches`, called at `src/gpu/fluid.ts:520`) computes `bestBz = max |ΣB_z|` across every magnet axis, 7 interior points per pair and a 7×7 bbox grid, starts patches on `bestBz` even when each magnet alone is under onset, merges into one patch when `!soloSuper || (active.length === 2 && closePair)` (`< 1/12`), and attaches `others` to every patch (`src/gpu/fluid.ts:1341` steps each patch); `src/gpu/wgsl/fluid/shared.ts:627` (`spikesClose`) likewise checks `abs(magnetsVec(..., m, S.mags).z)` at each magnet and midpoint. The feed picked it up because `docs/plan/38-realism-audit.md:610` is still unmarked. No code or `scripts/magsum.mjs` harness was added because the `38k-3` fault is no longer on `origin/main` and cannot fail there first; `38k-3` is listed on `Ships:` so the next plan fold closes and archives `docs/plan/38-realism-audit.md:610`. Still noted (no code change): `docs/plan/09-ferrofluid.md:155` owes a `scripts/` check for `9t-11`/`38k-3` (since `57-10` / #2126, `1.28×` onset gives `G = 2.1232` and `1.30×` gives `G = 2.1309`, down from the `G = 2.18` noted there), `src/gpu/wgsl/standing.ts:93` keeps a stale comment (`Each patch steps its own magnet's field`), and two supercritical magnets `>= 1/12` and `< 1/4` apart get two overlapping patches (`WIN_NONE_PLATE = 1/8`) that each read `m0 + m1` but step overlap cells in turn (tracked under `9t-5`).
- **38l-3. The sheet's suction reads the plate's own gap** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-38l-3-sheetgap.md`). (S; Low). The sheet works out
  each cell's share at rest less its own dent, not the plate's gap, which it cannot read
  (the gap is on the GPU): where a hand presses on a kick's cells the plate's film is
  thinner than the sheet thinks, so the sheet's part of the dent there lifts at the
  shallower film's pace. Measured small (a hand press beside a live kick keeps its memory
  to 0.04%), but on the same cells it is a shortcut. Found building 38l-2.
  - 2026-12-25, #2332: registering `npm run sheetgap` in `scripts/checks.json` (shard `open`) is left   for the manifest owner so this PR changes no existing check file; `src/gpu/fluid/reads.ts`   and `src/lib/sheet.ts` remain above the 40 KB warning (well under 100 KB), with new code   placed in `src/lib/sheetHold.ts` and `src/sim/sheetGapSync.ts`.
- **38r-16b. The rim's pinned meniscus in the solve** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-38r-16b-rimpin.md`). (S-M; found landing G2). With air at
  the rim the carry (`wetAdvect`) refuses liquid out past the cover's edge, so the field
  keeps the ledger's volume, but the pressure solve still asks for that outflow on rim faces
  where the rim's roughness outweighs a gentle pull's suction: the refused liquid stacks in
  the rim's cells (w up to 2.4 at hand −0.15) until `wetRelax` spreads it. The real
  phenomenon is a contact line pinned at a sharp edge (Gibbs): a no-flux face while the
  meniscus sits between the two faces' angles. Make those faces no-flux in the solve itself
  (a complementarity step: solve, close the faces that push out, solve again).
  - 2026-12-25, #2332: `scripts/rimpin.mjs` (`npm run rimpin`) is added without modifying `scripts/checks.json` or any existing check; `npm run onepass` matched bit for bit on all thin-gap and open-plate pressure solves (`0` words differ at 128², 256², and 130²), while `256²: the levelled surface height` differed by `1.61e-8` in untouched `surfaceHeight`; `npm run encode` matched `193` dispatches on the thin step (`<= 193`), with pre-existing `46v-2` lines (`3 functions made in step's source`, untouched `src/gpu/fluid.ts`) and owed `H2c-2`; `npm run lint` reported `linthypot` note `src/lib/lens.ts 6 → 0` (untouched).

## The top picks

- **38j. The ferrofluid is black by its thickness, not by its distance from an edge** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-38j-ferroblack.md`). (S–M,
  low; Medium: rim width, the haze's colour, the domes' feet). Sharpens **9aa**, **29b**
  (after 9ab). *Now:* its optical depth is 1.2 + 12·t^1.3, with t the number of cells
  inside its half-full line, through an invented spectrum (0.45, 0.7, 1.0)
  (`plate.ts:2855-2857`); its strands read the phase instead (`:3041-3060`). *Real:*
  Beer–Lambert through the actual column: a magnetite colloid is opaque in tens of
  microns, so a millimetre layer is black and only a meniscus or strand under about 50 µm
  shows brown. The height is already packed for the display by the standing film and the
  drop (`ferroDrop.ts`'s pack). *Measure:* brown only where the column is under 50 µm, at
  two magnets.
  - 2026-12-25, #2332: `npm run spikes` read `6/7` (`10` of `12` domes lit vs `3.5` at their feet, `2.86x` against the `3x` bar). `npm run leandisplay` passed every ferrofluid look (`0 of 102400 bytes differ`); 6 non-ferro looks (`milk-marble`, `red-cabbage`, `roy`, `soapy-mess`, `gel-pool`, `slit-gate`) differed by 1-3 bytes on Apple M4 SwiftShader/Metal.
  - 2026-12-25, #2332: this is the darkening `docs/plan/needs/38j-ferro-checks.md` expected of the fingers, measured.
- **38h-16bk** — **Shipped** 2026-12-26, #2386 (`docs/plan/log/2026-12/26-bubble-tint.md`). (M, done): Bubble Tint, the film of dyed liquid a bubble leaves on the glass, read through by the lamp.
- **38h-21b** — **Shipped** 2026-12-26, #2395 (`docs/plan/log/2026-12/26-fizz-calmed.md`). (S, open): *Every bead breaks loose at one size, 0.4 of a cell.* A real one leaves when its lift, or the flow's drag, beats
  the surface tension round its own scratch (Fritz), so sizes differ from scratch to scratch and with the flow.

- **38h-22** — **Shipped** 2026-12-25, #2380 (`docs/plan/log/2026-12/25-bubble-crowds.md`). A crowd of 128 bubbles must neither jolt when the solver changes its grid nor crush
  itself under Bubble Raft (`npm run bubblemove`, `npm run bubbledrift` 9c).

- **38h-16ax** — **Shipped** 2026-12-26, #2375 (`docs/plan/log/2026-12/26-merges-and-pops-move-the-liquid.md`). (M, shipped here): **a merged bubble rounds as a ringing outline and moves the
  liquid.** Bubble Wobble, off by default.

- **38h-16ay** — **Shipped** 2026-12-26, #2375 (`docs/plan/log/2026-12/26-merges-and-pops-move-the-liquid.md`). (M, shipped here): **a popped bubble shuts over several steps and its liquid
  heaves.** The same dial.

- **38w-19h** — **Shipped** 2026-12-26, #2384 (`docs/plan/log/2026-12/26-press-rim-partial-palm.md`). (S, shipped here): five `heldpress` lines read the far plate "while the press
  closes" at step 20, after the press has landed. Read at step 8 now.

- **38w-19i** — **Shipped** 2026-12-26, #2384 (`docs/plan/log/2026-12/26-press-rim-partial-palm.md`). (S, shipped here): `lift`'s rim rings skipped the span between 0.9 and 1.0 of the
  press, where the ring of dye on the fast glass stands. 0.93 and 0.96 added.
