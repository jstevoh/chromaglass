# 18. The physics under the look: where the plate imitates a result instead of simulating it (continued)

Part 2 of 3 of §18; it begins at 18b-9. The section starts in `18-physics.md`.

- **18b-9. The rule's colour gates on a look with no colour.** `lampjudge`'s lit-colour
  gates (20% of the dish, 0.6 of black's) fail any look that has no colour on either
  ground, which is a graphite or ferrofluid look's whole point; Sensual Laboratory failed
  them and the owner put it on the lamp by eye. Hold such a look (lit colour on black
  under a fifth) to its contrast instead, the spread between its dark dye and the platen
  on each ground, and see whether the rule then agrees with the owner unaided.
- **18b-2. The dark ground the physical way.** A look that stays dark should get there
  with a dense base dye in the dish or a dimmed lamp, not with the black ground, once
  the owner has picked; then the black ground can go.
  38v (2026-11-21): `blendMode` is read only at `plate.ts:3055`, so on the lamp a layer's
  blend is a filter, as here; additive and exclusion show only on the twelve two-layer looks
  on the black ground. (From RS-52.)
- **18b-3. The painted edges on the lamp (shortcut, until 18e).** The meniscus, the
  boundary line, lacing, cells, gloss and the closeup's detail are drawn on the dye's
  tint; on the lamp ground what they did is carried over as the ratio of the tint's
  brightness after them to before (`reliefOf`). Real edges are refraction: 18e.
- **18b-4. The gooey edge's contrast is not in the amount.** It is an opacity curve
  made for paint on black; as an amount it bent the law (a plate twice as deep let
  through 0.16 of the green where Beer–Lambert says 0.09). On the lamp only its blur
  counts. A look on the lamp that wants crisp blobs needs them from the liquid (18a's
  surface tension, 18d), not from a curve.
- **18b-5. The back plate's mixer blends on the lamp.** With its own blend (the look's
  Blend Mode) the back plate filters the lamp; a mixer row set to screen, add, multiply
  or key still lays its dye as it did. Decide whether a row blend means anything under
  the lamp, or the lamp overrides it.
- **18b-7. What `npm run lamp` does not read yet.** The closeup's and the particles'
  decode (`decodeFluidRaw`, which has no Colour Body factor where `decodeFluid` has
  one), the spectral branch, the chemistry as filters, and the bubbles' rim and lens on
  the lamp. And the Second Lamp is not held to the lamp as the hot-spot is: near its
  spot it can lift a white ground past full and clip (its colour is up to 1.4 in
  blue). Dividing it by its peak dimmed the whole plate by 1/1.4 away from it, which
  is worse; a second lamp on a lamp ground wants its light added, not multiplied. Each wants a case
  in the check, or a reason it does not need one.
## 18c. A pour adds liquid, not only colour

- **18c-3b** **shipped in part** (2026-11-28): `spray`, `splatter`, `streak`, and `pour` add real volume
  via `src/sim/spraySplatter.ts` (`laySpray`, `laySplatter`, `layStreak`, `layPour`, `layVolumeDisc`), and
  radial `addVelocity` kicks (`applyRadialImpulse` in `triggerTheme('light')`, `splatter`, `dropSplash`
  satellites, mouse `pour`) are removed. **Left (check owed)**: `scripts/bottles.mjs` asserts `push.vabs > 0`
  on a stationary `replay('pour')` without `dx/dy`, so `performGesture('pour')` keeps a symmetric
  no-net ring kick only when `!dx && !dy`.
- **18c-6** The window's rim fingers. The reference's about twenty dark spokes at the window's
  rim are not drawn and do not come yet: between two glasses a thin liquid driven into a thicker
  one fingers (Saffman–Taylor), and the solver has that (`npm run flush`'s water into glycerine),
  but a drop's 5 steps on a 192² lab plate gave none against a glycerine pool (the profile the
  same to two decimals as against water: Darcy's source flow does not see a uniform viscosity,
  and a perturbation has no time to grow at that resolution). Measure on the Mac's grid with a
  thick look; then a crown's fingers at impact (Bhola–Chandra's count, `dropImpact().fingers`,
  14 at 10 cm, 22 at 20 cm) as the crater's lift, not a drawn sunburst.
- **18c-7** The window's dark collar. Between two glasses the pushed dye keeps its column, so
  it is not darker round the window; the reference's collar is an open pool's crater rim, the
  liquid heaped where the crater pushed it. Needs the crater as a free surface (with 18a), not
  the glass's bowl the thin gap lays now.
- **18c-12** **measured, check owed**: `R(t)` measured on `768²` (`steps=4, radius=9.77 cells,
  window=12.73 cells, share=0.8483`; half-cleared radius `f=1..4`: `0, 6.60, 8.76, 9.66` vs Hele-Shaw
  `6.36, 9.00, 11.02, 12.73` cells). Switching `dropSchedule.radius` off `D/2` to point spreading waits on
  updating `scripts/dropwindow.mjs` (asserts `sch8.radius === D.dropDiameter(8)/2/D.DISH_METRES` and
  `p.r === s.radius`).
- **18c-4** An oil drop as a lens or a film by the spreading coefficient
  S = γ_w − γ_o − γ_ow (the bottles carry σ now, 18d-1), with 18d-3.
## 18d. Each liquid has its real properties (replaces the property scalars)

- **18d-3** The oil's and silicone's own viscosity. Their phase (mix.r, Oil Tension) is
  as thick as the clear liquid round it. Take its share into hsPrep as the ferrofluid's is.
- **18d-4** Density into the tilt's buoyancy. The species carries Σ share·ρ, and nothing
  reads it yet. It would replace the CPU's `weight` and SINK.
- **18d-4a** Restore or pack density when 18d-4 buoyancy lands. In 18j, species channel 2
  (formerly density, read by nothing yet) was traded for optical scatter $\mu_s'$ to avoid
  adding a second species PingPong texture and preserve 18d-11a's 6.73 ms paired carry.
  When 18d-4 lands, pack density alongside scatter (or into packed velocity/phase) or expand
  species.
- **18d-5** Soap and alcohol into the GPU's surfactant with a σ(Γ) law (the bottles now
  carry σ). Delete the CPU Marangoni force and the dye multiply, and give alcohol its burst
  and evaporation. Its description still says it "rises through water". (Alcohol's burst and
  evaporation are 42n-1's, behind Alcohol Bursts, through the solvent field's ethanol and the
  soap's Marangoni flow; the CPU's force and multiply are still here.)
- **18d-6a** Hold Apart is a tension and no more. Past real it rounds pools and draws streaks
  back, and the colours still blend across their edge at the rate the flow and the grid blend
  them: nothing un-mixes. The whole law for two liquids that will not quite mix is the
  regular solution's, one free energy for both effects: the interaction χ slows the dye's
  interdiffusion, D(1 − 2χc(1 − c)), and past χ = 2 un-mixes it (Cahn–Hilliard, with the same
  K as the stress). Needs a composition the three bands of absorbance are not (which dye is
  which), so with 18l-1's dye channels. (M; Medium on looks that turn the dial up.)
- **18d-6b** Hold Apart on the old plate (Thin Gap off) is laid after that plate's two
  projections, so the part of the stress a pressure would take is carried into the dye for a
  step. Laid whole, a pool lost 88% of its dye in five seconds in the lab; it is laid as the
  share Momentum's loss takes off a step instead, which keeps 99.6% and rounds the pool about
  a sixth as fast as between the glasses (2.50 to 2.42 against 1.99). Move it before the first
  projection with the old plate's other forces if the old plate is kept. (S; Low.)
- **18d-7** Milk's `repel`. Milk is a miscible emulsion, so this goes to 18j (scattering).
- **18d-8** Retire the CPU fields (soap, body, repel at 192²) and their pass once 18d-2 to
  18d-7 have moved each to the GPU.
  38v (2026-11-21): the stir and the polarity still live here, and the edge they leave depends
  on the grid: `forces.ts:30-109` holds Polarity, `liquidPhase.ts:258-299` the stir with
  15e-10's 0.002, and the floor at `liquidProps.ts:84-99` never engages; the comment at
  `bottles.ts:51` has the sign backwards. Check: an edge's width within 15% at 128², 256² and
  512², with no axis bias. (From RS-8, RS-19.)
- **18d-11b** The same pairing for the other carries that ride one flow: Oil Bodies
  carries the colour and the oil's share of it in two passes through the same faces
  (`advect dye`, bodiesOn), and under the maze's flow the species still takes a stage of
  its own (the colour goes in the maze's sixths there, not carryPlan's substeps). Found
  in 18d-11a; Oil Bodies' pair would save a whole carry on every look with Oil Bodies.
- **18d-12 shipped** (each liquid pours its own colour, a dye picked tints it;
  `npm run natural`, judging §44; story in `docs/plan-shipped.md` §18d). Found with it:
  - **18d-12b** Soap and Silicone still clear any colour where they land, a dye picked for
    them included: the CPU's dye multiply (18d-5) thins whatever dye is under the soap,
    and cannot tell the soap's own dye from the plate's. On a thin gap their pour is
    volume and pushes the colour aside, which is the real clear disc; deleting the
    multiply there (18d-5) is what lets a dyed soap show its dye.
  - **18d-12c** Milk is laid as a white body (its `scatter`), which is milk seen by
    reflected light on the black ground. On the lamp's ground real milk throws a warm grey
    shadow, and a dye in milk is a pastel, not the dye: both are 18j's scattering.
- **18d-13** Each dye takes its own side of the oil (M; Low–Medium). `bodyLand`
  (`oil.ts:143-155`) and `bodyPartition` (`:230-335`) split every dye by the oil fraction
  alone, so all colours sit in water and oil the same way. A real dye has a partition
  coefficient K between oil and water: oil-soluble dyes go into the oil, food dyes stay in the
  water. Give each bottle a log K from −3 to +3 and partition by it at each cell. Check: a dye
  of log K +3 keeps over 95% of itself in the oil after a stir, and K = 1 spreads evenly
  within 5%. Corrects 18-physics-3's "Already physical". (38v, from RS-14.)
- **Found:** at the plate's 6 mm rest gap, a liquid as thin as water has a drag time of
  about 3 s, so for a second or so it moves as a free liquid, not a Hele-Shaw one. Alcohol
  in a thick look read 14 times a pool of colour, where Darcy's bound is 2. That is right
  for 6 mm, but real light-show glasses sit closer, which is a question for 18a's rest gap.

- **Where:** `src/lib/liquidPhase.ts` and the bottles in `src/types.ts`. The viscosity
  is one global switch (`thick ? 1.5 : 0.5`).
- **The shortcuts:**
  - **Soap, milk, silicone and glycerine** are channels on the CPU at 192², read back a
    frame late, and each fades on a timer (soap 6 s, glycerine 22 s). A liquid does not
    evaporate as a property.
  - **Glycerine's "body"** is a drag against last frame's velocity, projected and then
    clamped.
  - **Soap's Marangoni force** is a pure gradient added before the projection, which
    deletes it. The clear disc people see comes from a dye multiply that destroys the
    colour. The GPU already moves soap correctly (`marangoniFlux`), so soap is modelled
    twice.
  - **Colour-difference "tension"** (`forcesB` `tension`, the Immiscibility dial) makes
    two dyes of different hue in the same water repel. Interfacial tension exists only
    between immiscible liquids; food dyes in water mix. Many looks are tuned on the
    cohesion this gives, so retiring it is a look change and the oil or silicone
    bottles have to take over the job.
  - **Milk** has `repel: 1`, but milk is a miscible emulsion.
  - **Alcohol** "rises through water". Nothing rises in a level dish. Alcohol's real
    effect is a strong Marangoni burst (σ about 22 against 72 mN/m) plus evaporation:
    the hole it punches in a film.
- **What it takes:**
  - Each bottle carries a viscosity, a surface tension (or its drop against water), a
    density and a refractive index.
  - One rgba32f species texture on the GPU, moved in flux form (the `mixAdvect`
    kernel exists), with no decay.
  - A mixture viscosity μ = μ_w^(1−c) μ_g^c (spanning about 1000×) feeds 18a's
    mobility. Density feeds the tilt's buoyancy. Soap and alcohol go into the GPU's
    surfactant field with a σ(Γ) law. Immiscible bottles get a Cahn–Hilliard phase
    each, as the oil has.
  - The CPU soap force, the dye multiply and the colour-difference tension are then
    deleted.
- **Cost:** about +0.5–0.7 ms on the GPU, less the CPU pass (1.5–3.5 ms of CPU at 192²).
- **Gain:** glycerine crawls because it is thick, a thin liquid fingers into a thick one
  (Saffman–Taylor, with 18a), alcohol blasts holes, and nothing silently disappears.
  Extends 15e, which found these forces measured only on a stand-in plate.

## 18e. Edges come from refraction (replaces the painted rims and highlights)
**Partly shipped** (#355): on projected looks the front plate's edges come from the projector's pupil loss and the shadowgraph's Becke doublets, from the optical path n·h in the derive pass, with a Projector Focus control (0.5, in focus, by default); the painted highlights are gone from projected looks. The named shortcuts are in `refractionOptics`' notes; story and measurements in `docs/plan-shipped.md` §18e (moved 2026-10-29, 19m-2). What did not ship is below (18e-1 to 18e-4); follow-ons **31a** (the defocus Δz as a control) and **31d** (the shadowgraph per band). Open:

- **18e-1. Layer 1's painted boundary line (a painted shortcut until 31a separates the two dishes' heights).** On projected looks with `derivedOn > 0.5`, Layer 1 keeps a painted boundary line (`edge1 * boundaryContrast * 1.6` from `smoothstep(0.1, 0.6, length(near1.xy))`, gated on `fluid1.a > 0.03`) alongside `refractionOptics(near1, 0.0, 0.0, 0.0)`. At default `projectorFocus = 0.5`, both dishes currently sit at Δz = 0 so the shadowgraph Becke term is 1 and `refractionOptics` only darkens by pupil loss; without the painted line on Layer 1, the back plate's Screen vs Multiply separation in `npm run mixer` falls to 9.9 (bar > 10, 11.0 on main, 10.3 with the line), while applying that brightening to Layer 0 clips the 90th-percentile thin-dye rim in `mixer`'s single-dish mid-grey contrast check (`129.5 → 136.4` without it, `130.9 → 134.7` with it). Replace the painted line when **31a** gives the upper dish its inter-dish focal offset Δz₁ in the projector cone.
- **18e-2b (38v, 2026-11-21, RS-34).** The moiré's bend is a fixed index, `MOIRE_N` 1.40 (`plateMoire.ts:51`, used at `:220-237`), and `gradNormal` (`plate.ts:450`) carries a gain of 0.9. Check: the bend is over 1 px across a lens and under 0.2 px across flat dye.
- **18e-4. Edge Relief does not decide whether light bends.** On a projected look with the derive pass on, the meniscus slope's pupil loss is scaled by `reliefK = edgeRelief × plateAmt`, and is zero when Edge Relief is under 0.005 (`plate.ts`: `reliefK0` before the front plate's `refractionOptics` call, which scales the aperture's `smoothstep(0, 1, u) · reliefK`). So Edge Relief 0 draws no refraction at a slope, though a slope in the gap bends the lamp's light whatever a dial says. Edge Relief was the painted meniscus's strength; on projected looks the slope's loss should come from the optics alone (`plateAmt` and the pupil's NA), and Edge Relief either leave projected looks or become a named contrast on top of that. A look change at Edge Relief 0 only; with 18e-2, which moves the same term onto ∇OPL. *Measure:* the lab's `derive` or `holeline` at Edge Relief 0 and 1 draws the same slope's loss within a stated share.
- **18e-6. What Boundary Contrast is for now** (S; found doing 18e-5). The dial (Boundary Glow on the desks) draws nothing in focus on the front plate since 18e-5, nor up close since 18e-7 (the closeup's relief reads the path with the dye's stand-in index at gain 1). What it still scales: `defocusShadow`'s gain (the dye's stand-in index it scaled is gone since 38u-10: the dye bends light by its measured dn/dc, and Dye Index Boost is the dial past real), and the back plate's painted bright rim (18e-1). Every look still carries a value, 0 to 0.9, tuned first for a bright seam and then living with a dark one; Lucky, drift, the evolution and the music's complexity still turn it. Decide it with **18e-2**: once the in-focus rim comes from ∇OPL the dial is the gain on a rim where the index really steps (oil, glycerine, air), named for that and its values retuned on the Mac, or it is retired and its three gains become constants. Until then `shaderdials`' owed `glow` line (27h-3, "still changes the picture in its last quarter") cannot be met in focus: in the lab 0→0.5 now moves 0.00 levels (0.34 on main). The dial's help text says what it does today.
- **18e-8. A closeup's frame-locked render takes a different plate when only the drawing changes** (S to find, found filming 18e-5 on the Mac). Two frame-locked renders of Comet River in the closeup (zoom 4, camera held, seed 2, 384², 30 fps), one of main and one of a branch that changed only the plate's drawing (`plate.ts`, `plateTransmit.ts`), matched frame for frame (PSNR 52 to 60 dB) until about 9.5 s and then the bubbles took different paths (PSNR about 19 by 13 s). Main rendered twice was bit-identical, and the same pair plate-wide matched on every one of 720 frames, so it is the closeup alone and it is repeatable. Physics must not depend on how the plate is drawn. Not yet found; the first suspect is a readback that lands a frame apart when the draw costs more or less: the dye budget in `fluidSimulation.ts` regulates on `meanDensity`, which arrives through the readback ring (`collect` in `src/gpu/kit.ts`), and the closeup pulls that budget down hard (`targetMean`). **Build:** in the frame-locked render, wait for each readback to land before the next step (or step the regulator on a fixed lag), the live plate unchanged. **Measure:** a check that renders the closeup twice with a drawing-only uniform changed and asserts the solver's fields digest the same at 15 s. Until then a before and after film of a closeup compares the same dye and different bubbles past 9 s.
- **18e-10. What the closeup's relief costs on the Mac** (S; found doing 18e-7). `camLap` reads 24 taps of the derived path and, where bubbles are on, 25 of the air field, at every closeup pixel with Macro Relief up (both layers on a two-layer look). Cheap beside the closeup's other work in the lab, but not timed on Metal: time the drawing pass in the closeup at 4x with Macro Relief 0 and 0.7 (`npm run stages`), and if it costs over a millisecond at 1080p, read the ring at half the taps or from a half-resolution path.
- **18e-11. The closeup's depth from the dye's stand-in index** (S; found doing 18e-7). Up close, where there are no cells and the gap is level, what Macro Relief shades is the dye's stand-in index (`calcOpl`'s `d · 0.015`, note 6 of `refractionOptics`) stepping at a pool's edge or a change in the dye's depth: a soft shadow and bright pair as wide as the lens's disc. A dye barely moves water's index, so this is a named shortcut for the depth a thick pool has; the real one is the column's own height at a pool's edge (the meniscus the gap field does not yet carry for dye). Replace it with that when the gap or 18e-2's index table carries it, and judge the closeup on the Mac again.
- **18e-12. The gap, the oil and the pours back in the closeup's relief, read smoothly** (M; found filming 18e-7 on the Mac). The first build of 18e-7 read the wall's whole optical path up close, and on Metal Classic at 6x drew a jagged ribbon clipped bright and rows of scalloped shells round a bubble cluster, Splodascope a hard pale patch inside an oil drop. `viewProps` (gap, oil, film) and `pouredDn` read their fields texel by texel (`textureLoad`: a packed u32 or a 32-bit float field cannot be filtered), so at 4x to 6x every step is a cell-sized stair, the gap bows hard round each bubble, and oil's and glycerine's index steps (0.137, 0.14) are about ten times the dye's stand-in, straight to `camShadow`'s clamp. So the closeup reads the dye's path alone. **Build:** a filtered copy of the column's index and height at the derive pass's resolution (interpolated by hand between the four texels, or written to a filterable target once a frame), the gap under a bubble left to the bubble's lens, then the whole path back in `camLap`. **Measure:** `camrelief`'s 1d turned to ask that a gap dome lifts as a dye dome does, and a closeup film of Classic at 6x and Splodascope at 4x on the Mac with no stair or clipped band.
- **18e-13b. The rim's dark band is as wide as the derive stencil, not the meniscus** (S to measure; found doing 18e-13). The pupil loss band round a drop is |∇OPL| over a Gaussian stencil three cells wide (`SLOPE_SIGMA`, `SLOPE_REACH2`), so it is 3 cells at every grid: 1.2 mm at 512², 0.8 mm at 768², while the real curved wall is half the gap (3 mm at the 6 mm rest gap) whatever the grid. With Meniscus up the wall is the real one (47b-7); at 0 the band's width is the grid's. Measure the band's width against gap/2 across 192²..1024² in the lab, then decide whether the stencil scales with the gap.
- **18f-2. Bénard–Marangoni cells:** surface stress −∇T inside an existing force pass (replacing separate marangoniFlux dispatch) so that cellular convection patterns emerge without breaking soap/oil conservation.
  - 2026-12-25, #2332: heat pulls on the surface and `npm run heathole` passes `7/7`; Bénard–Marangoni convection cells (from a uniformly heated floor) are not shown by this check, so the item stays open for that half. Note open draft PR #2228 (`38c-1b`) moves the Marangoni passes out of `src/gpu/wgsl/fluid/oil.ts` into `marangoni.ts`.
  - 2026-12-25, #2332: has a red check now: `npm run heathole -- --owed=oil,soap`. The repository has no figure for   water's own tension against temperature (`OIL_THERMAL_DSIGMA` is the oil's), so the fix adds   1.64e-4 N/m/K. The check does not cover the cells of Bénard–Marangoni convection.
  - 2026-12-25, #2467: heat pulls on the surface and `npm run heathole` passes `7/7`; Bénard–Marangoni convection cells (from a uniformly heated floor) are not shown by this check, so the item stays open for that half. Note open draft PR #2228 (`38c-1b`) moves the Marangoni passes out of `src/gpu/wgsl/fluid/oil.ts` into `marangoni.ts`.
  - 2026-12-25, #2467: has a red check now: `npm run heathole -- --owed=oil,soap`. The repository has no figure for   water's own tension against temperature (`OIL_THERMAL_DSIGMA` is the oil's), so the fix adds   1.64e-4 N/m/K. The check does not cover the cells of Bénard–Marangoni convection.
## 18g. Colour leaves by flushing, not by fading

- **18g-2** airExclude and the standing bubble pump: replace the destructive multiply with volume-fraction exclusion.
- **18g-3** capDye and solvent evaporation: model real evaporation as solvent loss leaving a coffee ring at the rim, rather than dye loss.
- **18g-4** r16f flux pass: carrier-thickness field for evaporation and liquid volume fraction.
- **18g-5** **check owed**: `Pour`, `Splatter`, `Spray`, and `Streak` now add real volume (`18c-3b`),
  making `regulatorEvap` ready to retire once `scripts/handpour.mjs` Checks 2–3 (which assert `regulatorEvap`
  draining `jellyfish-bloom` and `handBank`) are updated.
- **18g-8, open (a shortcut named). The gap's own curvature, 2σ/h across the gap, is not in the solve.** The thin gap's surface tension is the in-plane curvature alone; across an even gap the other curvature is the same everywhere and moves nothing, but where the gap changes (a press, a domed plate, and the cover glass's edge, where the gap opens into the reservoir) it pushes a non-wetting oil body toward the deeper liquid (Dangla, Kayi & Baroud 2013, drops moved by gradients of confinement). So whether a body at the rim is drawn out under the cover's edge into the reservoir, or held there by its in-plane interface as 18g-6 now has it, depends on a term the solve does not have. Add it as a force from the gap's gradient, σ·c̃·∇(2/h), and measure a lens in a wedge against the confinement speed before it is let near the rim. And the rim sets no contact angle: 18g-6's held pressure assumes the body's interface carries on past the rim, so the angle it meets the rim at is the grid's. At the middle of the grid's edge clampP mirrors the oil's blur (about 90°) and a lens there spreads along the rim (13.8 → 37.8 cells' worth of oil on the rim's cells over six seconds, review of #455); on the diagonal it draws itself off the rim (8.3 → 1.2), so part of what `npm run rimhold` reads as held there is a lens that has left the rim. A contact-line condition at the cover glass's edge (a pinned or angled interface, Gibbs' criterion at a sharp edge) belongs with the gap's curvature here, since both are what happens to the interface at the cover's edge.

- **18g-8b** (M, open): the rim's net-overflow lip (19ak-63 d-5) is a shortcut to replace (the owner's standing rule on real physics). The
  net-overflow share is one number for the whole rim: an overflow on one side of the dish lets
  oil over on the other side too, in proportion, and it stands in for what a real lip does, pin
  the interface at the cover glass's sharp edge by Gibbs' criterion up to about 2σ/h and let it
  over locally past that. Replace it with the contact-line condition at the cover's edge
  (18g-8), then take the share out (lipShare in carry.ts, carrySub slot 31, and the face share b in hsPrep).
  - 2026-12-23, #2030: the local p′-keyed Gibbs lip is now on the do-not-retry list with d-5's tries (pours   0.09 and 0.10). The net-overflow share stays until 18g-8e is decided. `npm run sealed` line 5 was   not touched (src unchanged).
  - 2026-12-23, #2024: whatever it does to rim faces on the sealed plate, `npm run sealed` line 5 stays   green. The rim cell is the water solve's only anchor: a face shut by oil is fine (the contact   line sits there), faces shut for every cell are not.
  - 2026-12-23, #2055: closed by this item; docs/plan/needs/18g-8b-edge-owner.md retired.
  - 2026-12-23, #2097: the local p′-keyed Gibbs lip is now on the do-not-retry list with d-5's tries (pours   0.09 and 0.10). The net-overflow share stays until 18g-8e is decided. `npm run sealed` line 5 was   not touched (src unchanged).
  - 2026-12-23, #2097: whatever it does to rim faces on the sealed plate, `npm run sealed` line 5 stays   green. The rim cell is the water solve's only anchor: a face shut by oil is fine (the contact   line sits there), faces shut for every cell are not.
  - 2026-12-23, #2097: closed by this item; docs/plan/needs/18g-8b-edge-owner.md retired.
  - 2026-12-23, #2332: the local p′-keyed Gibbs lip is now on the do-not-retry list with d-5's tries (pours   0.09 and 0.10). The net-overflow share stays until 18g-8e is decided. `npm run sealed` line 5 was   not touched (src unchanged).
  - 2026-12-23, #2332: whatever it does to rim faces on the sealed plate, `npm run sealed` line 5 stays   green. The rim cell is the water solve's only anchor: a face shut by oil is fine (the contact   line sits there), faces shut for every cell are not.
  - 2026-12-23, #2332: closed by this item; docs/plan/needs/18g-8b-edge-owner.md retired.
  - 2026-12-23, #2467: the local p′-keyed Gibbs lip is now on the do-not-retry list with d-5's tries (pours   0.09 and 0.10). The net-overflow share stays until 18g-8e is decided. `npm run sealed` line 5 was   not touched (src unchanged).
  - 2026-12-23, #2467: whatever it does to rim faces on the sealed plate, `npm run sealed` line 5 stays   green. The rim cell is the water solve's only anchor: a face shut by oil is fine (the contact   line sits there), faces shut for every cell are not.
  - 2026-12-23, #2467: closed by this item; docs/plan/needs/18g-8b-edge-owner.md retired.

- **18g-8g** (M, open): the two-edge rim's shortcuts, for speed: the water's inflow stays at p = 0
  (a pour's own meniscus is not modelled); the oil's valve reads last step's p′, one step late; the
  hold uses the cell's local gap, not the edge's; and the glass's weight is P·A over the whole cover,
  not over the wetted area. Replace each with the real quantity.

- **18g-8i** (M, open): the carry moves a rim face's net flux only, so on an open face it carries
  about half the oil the solve drives out (1.06 against 2.15 by step 108 on the edge lens): the real
  face exchanges oil out at G·c·(p′ − e_o) and water in at G·(1 − c)·p′, counter-current. Carry the
  two phases' fluxes per face (the oil's from J and Ω) instead of the net one.

- **18g-10, open. The oil's colour crosses the rim with the water while its oil is held** (S). `oilDye`
  is carried by bodyAdvect, which has no lip: at the rim the colour can part from its oil. Read it with
  `colourInWater`, then give bodyAdvect the same lip. And have rimhold's level lines and oillift's rim
  line sum the oil's colour in the dish too, to the same bars: since the lip they read the oil (.r)
  only, so a leak of the old kind (outward flow at p′ ≤ 0, or a p′ near zero whose sign differs on
  Metal) or colour parting from its oil is blind to them (#655's review). Found building 18g-9.
- **18g-11, open. Oil already past the rim stays there** (S). A splat's tail laid past the rim (0.39 of a
  cell's worth in rimhold's probe) has no way back since 18g-7 and does not drain to the trough as the soap
  does. Found building 18g-9.
## 18h. Dye diffuses physically; heat its own kappa (replaces isotropic diffusion)
**Partly shipped** (#357): single explicit finite-volume stage (`dyeDisperse`) replaces 4-iteration isotropic Jacobi diffusion; molecular diffusion $D_m \approx 4\times 10^{-10}\text{ m}^2/\text{s}$ holds sharp edges; water thermal diffusivity ($\kappa \approx 1.4\times 10^{-7}\text{ m}^2/\text{s}$) decoupled from dye diffusion slider; limiter handles mass conservation correctly; measured by `npm run dispersion` (6/6). How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

Left from 18h, each its own item:

- **18h-1. Flux-form dye transport and removal of MacCormack clamp.** The dye advection stage on the open plate (`!thinGap && !bodiesOn` in `src/gpu/fluid.ts`) still uses MacCormack backtracing with neighbor bounding clamps (`npm run dispersion` check 4: `+0.435%` delta across 60 steps; `thinGap` plates already use flux-form `bodyAdvect` and `npm run grating` stays within `+1.21 ppm/s`). Switching the open-plate branch off `macCormack` is blocked here because `scripts/encode-owed.mjs` (`46g` / `H2c-5`, run by CI `npm run encode -- --owed=h2c1,h2c3,h2c2`) explicitly asserts `1` MacCormack correction + `3` carries without liquids (`3` and `7` with liquids); needs `encode-owed.mjs` updated in a check-authorized change alongside the open-plate switch.
- **18h-2. Dye spreads along the flow (visible streaking).** On show timescales ($t \ll 25\text{ hours}$ across 6 mm gap), shear dispersion is in the unsteady pre-asymptotic regime ($\sigma^2 \approx 0.2 v^2$). This draws the dye out into visible streaks along the flow. It requires a multi-layer or sub-stepped flux scheme to model the flow's shear without capping the dispersion at the explicit face flux limit.

## 18k. Smaller ones

- **Thin-film colour:** the film's thickness is the dye's opacity ×16 plus drifting
  noise, through a cosine rainbow at 85%. The physical Airy table (`filmTable.ts`,
  `filmPhysics`) exists and is 0 in every preset. Real film colour in transmission is
  faint (0–8%), so a strong rainbow is a look and should be named one. The honest
  version is a transported film-thickness field driven by the soap. **Planned as §32**
  (a draining soap film in reflection; its check is written first). Cost: about 0.2 ms.
- **Linear light** (shipped 2026-11-27 as 38p / 18k-linear: the sums and fades now add light,
  `wgsl/plateLight.ts`; leftovers 38p-1, 38p-2): everything was composited in sRGB-encoded values. The six-band
  spectral sums, every mix, screen and add, the camera's blur and its bloom are biased
  by that. Decoding at the inputs and encoding in the finish is free, but it moves every
  look a few per cent against the "same picture to the bit" gates, so it goes with a
  re-baseline.
- **Stacked dishes multiply, beams add:** layers combine by "screen" in gamma space.
  Two dishes in one beam multiply their transmittances, and two projectors on one wall
  add in linear light. Free once linear; rig-plan R3 covers the projector half.
- **Chemistry sits still under the stir:** Gray–Scott runs on a static 192² CPU grid
  that the flow does not carry, and soap "breaks down" on a 10 s timer. The reactants
  should be moved with the flow (one flux pass, about 0.1 ms), and soap should be left
  to dilution. BZ (the Oregonator) and Liesegang (Keller–Rubinow) are real models.
- ~~**Spray and Splatter:**~~ (shipped 2026-11-28): droplets land vertically with log-normal sizes
  (`dropRadius`) and real volume via `laySpray` / `laySplatter` (`src/sim/spraySplatter.ts`), no outward fling.
- **The ferrofluid's spikes are placed** on a fixed hexagonal lattice
  (`src/gpu/wgsl/spikes.ts`) rather than emerging from the Rosensweig instability.
  Noted for the ferrofluid thread (9f onward), not audited further here.

## 18l. A dye has more than one colour (replaces the perfect filters and the three-dye rule)
**Partly shipped**: finite dyes, depth drawn, the hue-keeping grade and five dyes on the plate (#281). What is open is below. How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.
