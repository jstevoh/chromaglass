# 38. Realism audit: what still imitates, after §18 (continued)

Part 2 of 2 of §38; it begins at 38v. The section starts in `38-realism-audit.md`.

## 38v. A fourth pass (2026-11-21)

A read-only sweep of the whole visualization code at 801a815e (Antigravity, branch
`antigravity/realism-sweep`, commit 7755e5fa), the same question as 38u: what is drawn,
scripted or pushed by sound rather than solved. Every finding was then checked against the
code by a Claude Code pass, line by line: the WRONG ones are dropped, the COVERED ones are
noted on the item that already holds them (only where the check found a new fact), and
where the plan's own text was wrong it is corrected in place (15g-2, `18-physics-3.md`'s
"Already physical", `01-sharp-liquid.md`'s header). Most findings belong to an open section
and went there under its next free id, each ending "(38v, from RS-n.)"; the ones with no
other home are 38v-1 to 38v-9 below. RS-n is the sweep's own numbering, kept so the
verifier's evidence can be found.

Ranked: the live bugs a person sees today first, then High, then Medium from the smallest
cost, then Low.

| # | Id | What | File | Cost | Priority | |
|---|---|---|---|---|---|---|
| 1 | 29a-10 | Every ferrofluid closeup draws the plate through white milk (RS-25) | `29-ferro-drop.md` | S | High, live bug | new |
| 2 | 9ac | Ferrofluid is weightless under Plate Rock and on a standing plate (RS-22) | `09-ferrofluid.md` | S | Medium, live bug | new |
| 3 | 15g-17 | The pointer shoves bubbles and beads; a pop pushes and swirls (RS-37) | `15-tools-on-liquids.md` | S | High | new |
| 4 | 18c-14 | The ambient seed pours dye and heat into every look (RS-38) | `18-physics-2.md` | S–M | High | new |
| 5 | 18c-3b | The mouse's dye stamp and the themes' kicks lay no volume (RS-39) | `18-physics-2.md` | M | High | partly shipped (`spraySplatter.ts`; stationary replay `pour` check owed) |
| 6 | ~~38v-1~~ | Sound Drive's built-in hands become cords on real actuators (RS-43) | here | L | High | shipped |
| 7 | ~~18c-13~~ | ~~Every drop splashes as water, and its satellites add dye (RS-13)~~ | `18-physics-2.md` | S | Medium–High | **shipped** (`npm run dropwindow`; 18c-13b left) |
| 8 | 9ad | The domes rise on \|B\|, not on its normal part (RS-20) | `09-ferrofluid.md` | S–M | Medium–High | new |
| 9 | ~~18i-2~~ | Beads slide, merge and appear on fixed numbers (RS-11) | `18-physics-2.md` | M | Medium–High | shipped |
| 10 | 36e-6 | The lamp's buoyancy rides past the speed cap; heat diffused twice (RS-2) | `36-analog-operators.md` | S | Medium | `heatVisc` shipped; lift open behind 36e-7, 36e-8 |
| 11 | 38v-2 | Comet's pull flickers with the beat, and is absent on the open plate (RS-3) | here | S | Medium | new |
| 12 | ~~29a-11~~ | The closeup drop is clipped to a fixed gap and loses volume (RS-21) | `29-ferro-drop.md` | S | Medium | shipped |
| 13 | ~~9ae~~ | Ferrofluid rounds at the step rate, not in seconds (RS-23) | `09-ferrofluid.md` | S | Medium | shipped |
| 14 | 9t-11 | The domes' film has no upper wall; two magnets start nothing (RS-24) | `09-ferrofluid.md` | S | Medium | new |
| 15 | ~~18e-9~~ | A thin film's optical path steps the wrong way (RS-26) | `18-physics-2.md` | S | Medium | shipped |
| 16 | 32d-6 | Soap film on the plate takes out 8× the light Airy allows (RS-29) | `32-soap-film.md` | S | Medium | shipped #928 |
| 17 | 38r-17 | The milk scatters through 6 mm, not the cover's gap (RS-30, RS-28) | `38-realism-audit.md` | S | Medium | updates |
| 18 | 15g-18 | A press twists the liquid it squeezes (RS-36) | `15-tools-on-liquids.md` | S | Medium | new |
| 19 | 15g-2 | A still breath carries the ferrofluid out (RS-40; plan text corrected) | `15-tools-on-liquids.md` | S | Medium | updates |
| 20 | 9af | The magnet's strength and walk ride the music outside the cords (RS-44) | `09-ferrofluid.md` | S | Medium | new |
| 21 | 38u-6 | The surge's speed terms, measured (RS-45) | `38-realism-audit.md` | S | Medium | updates |
| 22 | 38v-3 | The kick pours soap and seeds the reaction (RS-46) | here | S | Medium | new |
| 23 | ~~38v-4~~ | ~~The spin and the cover read one viscosity and one gap for every layer (RS-50)~~ | here | S | Medium | **shipped** (`spinDrag`, `npm run turntable`) |
| 24 | 32g-2b | A ruptured cell thins on below Newton black (RS-12) | `32-soap-film.md` | S–M | Medium | new |
| 25 | 38h-6 | The ferro glint's nine-arm star lights projected looks (RS-27) | `38-realism-audit.md` | S–M | Medium | updates |
| 26 | 38l-5 | Bass Press lets go in one step (RS-42) | `38-realism-audit.md` | S–M | Medium | updates |
| 27 | 38v-5 | The chorus turns the look's dials outside the cords (RS-47) | here | S–M | Medium | new |
| 28 | 36e-4 | The boil carries heat at the steam's speed (RS-1) | `36-analog-operators.md` | M | Medium | updates |
| 29 | 38v-6 | Cords that drive noise dials, not actuators (RS-49) | here | M | Medium | new |
| 30 | 18l-8 | The gap and the dye's depth are not Beer–Lambert on most looks (RS-51) | `18-physics-3.md` | M | Medium | new |
| 31 | 38v-7 | Thin film and bead cores brighten a backlit plate (RS-33) | here | S | Low–Medium | new |
| 32 | 18d-13 | A dye has no partition coefficient between liquids (RS-14; plan text corrected) | `18-physics-2.md` | M | Low–Medium | new |
| 33 | 1b | Liesegang steps by frames and grid cells (RS-4) | `01-sharp-liquid.md` | S | Low | updates |
| 34 | 22g, 22r | The spin's viscosity misses the glycerine; tanh on the weight (RS-5) | `22-spin.md` | S | Low | updates, 22r spin half shipped |
| 35 | 18m-3 | The slump reads one global viscosity (RS-6) | `18-physics-3.md` | S | Low | updates |
| 36 | 1k | Retire the sharpen pass still behind Sharpness and CC15 (RS-9; plan text corrected) | `01-sharp-liquid.md` | S | Low | new |
| 37 | 18f-4, 38s | Vogel's law for warm glycerine; the cover's density is water's (RS-10) | `18-physics-2.md`, `38-realism-audit.md` | S | Low | updates |
| 38 | 15g-19 | The straw's lobes are clipped at a reach, not conserved (RS-15) | `15-tools-on-liquids.md` | S | Low | shipped |
| 39 | 20b-17 | The lace's solvent evaporates under the cover (RS-17) | `20-lace-and-holes.md` | S | Low | new |
| 40 | 47b-4 | The glint's spikes add light the disc keeps (RS-28) | `47-macro-photography.md` | S | Low | new |
| 41 | 47n-8 | The tank's glow adds white at any exposure (RS-31) | `47-macro-photography.md` | S | Low | new |
| 42 | 18e-2 | The moiré bends by the dye's slope, not the path (RS-34) | `18-physics-2.md` | S | Low | updates |
| 43 | 29a-6, 38p | A hard switch at total reflection; encoded and linear light summed (RS-35) | `29-ferro-drop.md`, `38-realism-audit.md` | S | Low | updates |
| 44 | 38v-8 | The room stir, the video flow and the splat step per frame (RS-41) | here | S | Low | new |
| 45 | 27a-8-3 | Two plate uniforms nothing reads (RS-48) | `27-controls-you-see.md` | S | Low | new |
| 46 | 36e-4b | The boil's bubbles are one size (RS-16) | `36-analog-operators.md` | S–M | Low | new |
| 47 | 38r-1 | The slosh is added after the thin solve (RS-7) | `38-realism-audit.md` | M | Low | updates |
| 48 | 18d-8 | Polarity's forces and the liquids' stir go with the CPU fields (RS-8, RS-19) | `18-physics-2.md` | M | Low | updates |
| 49 | §11.7 | The Lumia from a real reflector (RS-32) | `11-mixer.md` | M | Low | new |
| 50 | 38v-9 | Defaults that keep a fake, and a clean-glass start (RS-53) | here | M | Low | new |
| 51 | 18b-2 | Where the blend modes act on the lamp (RS-52) | `18-physics-2.md` | — | note | updates |

Notes that only point here: 38e (to 9ae), 38k-3 and 9t-5 (to 9t-11), 9j (to 9af), 29a-3 (to
29a-11), 38m and 38u-9 (to 38v-7 and §11.7), 38s (to 38v-4), and 38u's straw line under
"Also found" (refreshed: 15g-12 shipped Paterson's count, see 15g-19). RS-18 was dropped
(WRONG, or held whole by an older item), and so was the half of RS-19 that said the
viscosity floor in `liquidProps.ts:84-99` engages: no bottle on the shelf is thinner than
water, so it never does.

- **38v-2. Comet's pull flickers with the beat, and is absent on the open plate** (S;
  Medium). `thinGap.ts:330-357` adds the `cometX/Y` pull inside `hsBody`
  (`fluidSimulation.ts:3205`), but `fluid.ts:814`'s `thinBody` leaves Comet out of the
  test that opens `hsBody`, so the pull acts only while a drip, the air, the breath or the
  rock happens to open it: on Comet River (`presets.ts:103-145`) it switches on and off
  with the beat, and the open plate has none at all. A comet's streaming is a held tilt: a
  dense pool on an inclined plate slides at the Darcy speed Δρ g sinθ h²/(12μ). Make Comet a
  held tilt through `S.up`, so every body slides by its own weight and viscosity. Check: at
  the dial's 0 a dense pool drifts under 0.1 cell in 5 s; at a set angle its speed is within
  15% of the Darcy speed, beat or no beat. (38v, from RS-3.)

- **38v-3. The kick pours soap and seeds the reaction** (S; Medium). On a kick
  `LiquidVisualizer.tsx:2606-2623` lays `addMix({soap: 1})`, and `3025-3030` calls
  `seedChemistry` when bass > 0.5 and a 12% roll lands, or on a 0.4% roll a frame
  (Turing Print and Neon Coral Reef; `reactions.ts:142-162`). Soap on water is a Marangoni
  stress τ = ∇σ with Δσ from 1e-3 to 3e-2 N/m, and only where someone puts it; a reaction
  starts where its reagents meet. Make each a bottle on the bench poured through an
  `areaPour` cord, so the look keeps its pulse and a person can see and change it. Check:
  over 60 s the soap and seed totals are the same under loud music and silence with no
  cord, and follow the cord's depth with one. (38v, from RS-46.)

- **38v-4b. The cover glass and the bubbles still read Layer 0's gap (found with 38v-4)**
  (S; Medium). 38v-4 gave the spin each layer's own ν and gap (`spinDrag`), but the cover's
  drag (`coverDrag`, one shared cover), `LiquidVisualizer.tsx`'s cover read near the press,
  `bubbles.ts`'s gap and `fluidSimulation.ts`'s slosh still take Layer 0's `coverUnits`. A
  back layer under a thicker glass then drains, presses and holds its pockets at the front
  glass's pace (Stefan's squeeze goes as h³). Read each from that layer's `gpu.coverMetres`.
  Check: `npm run turntable` or `npm run stefan`, a two-layer plate with 1.5 mm and 3 mm
  covers giving each layer its own squeeze time.
- **38v-5. The chorus turns the look's dials outside the cords** (S–M; Medium).
  `useMusicIntelligence.ts:595-614`, on a chorus, adds 0.2 to turbulence, 0.15 to
  saturation and 0.2 to Impact, and scales turbulence by 0.7 + 0.6·energy;
  `LiquidVisualizer.tsx:4290` (`plateRock`) and `4319-4359` (`beatSqueeze`) ride it too. A
  section change is the operator's cue, not a dial that moves itself. Make each a cord depth
  on the look (default patches that keep today's lift), so it shows on the desk and
  answers Impact 0. Check: a chorus at Impact 0 with no cords leaves every setting at the
  look's value; with the default patch, the lift is today's within 5%. (38v, from RS-47.)

- **38v-6. Cords that drive noise dials, not actuators** (M; Medium). The house looks'
  patches cord `vorticityConfinement` 16 times, `platePressure` 8, the beads 7,
  `oilTension` 6, `buoyancy` 5, `fingering` 5 and `lacing` 3, and Turing Print cords a dead
  `mazeDetail`. A cord onto a property (a tension, a buoyancy) changes what the liquid is
  on the beat; onto a noise dial it is the old scripted motion with a cable. Move each onto
  the actuator a performer would use (a pour, a press, the motor, the lamp's heat), one
  look at a time with the owner judging. Check: a static audit in `npm run soundpatch`
  that lists every cord whose target is not an actuator and fails on a new one; the dead
  cord goes. (38v, from RS-49.)

- **38v-7. Thin film and bead cores brighten a backlit plate** (S; Low–Medium).
  `plateThinFilm.ts:128-137` multiplies the light by up to 1.8 using the reflection table
  on a plate lit from behind (`filmColourAt`, `plate.ts:579-583`), and the beads' cores add
  30% at any focus (`plate.ts:3376`, `plateTransmit.ts:123`). A film or a bead in
  transmission can only take light away (T ≤ 1); a bead's bright core is its lens focusing,
  which depends on the focus. Use `filmTableAt(t, true)` capped at 1, and drive the core
  from `defocusShadow`. Check: add thin film and beads to `scripts/nolight.mjs`, so no pixel
  passes the lamp's level. Updates 38m and 38u-9. (38v, from RS-33.)

- **38v-8. The room stir, the video flow and the splat step per frame** (S; Low).
  `roomStir.ts:97-131` pushes each step with no dt (capped at `ROOM_MAX` 0.25), as do
  `videoFlow.ts:67-84` and `splat.ts:237-251`, so at the governor's 30 steps a second they
  move the liquid half as far in a second as at 60. A stir is a force over time. Scale each
  by the step's seconds over 1/60. `inkTitleWash` already does. Check: a tracer's
  displacement over 5 s at 30 and 60 steps a second within 10%. The "Kept, named as dials or
  looks" list in `18-physics-3.md` points here. (38v, from RS-41.)

- **38v-9. Defaults that keep a fake, and a clean-glass start** (M; Low). `DEFAULT_SETTINGS`
  (`types.ts:1070-1333`) still turns on most of what §38 calls drawn or scripted, and
  `LOOK_BASE` (`lookFade.ts:91-104`) zeroes only the beads, cells and fingering. Each default
  moves to its physical value as its own item ships, never in one sweep: turbulence 38u-4,
  polarity 38u-7, granulation 38u-8, Glass Smear 38u-11, surge 38u-6, evaporation 18g-4 and
  18c-2, the black ground 18b-2, the gooey edge 18b-4, Film Physics 38m, the vignette 38a-2
  and 38u-9, Sound Drive 38v-1, saturation 18l-8. Until then a "clean glass" start on the
  Design desk: the lamp, a thin gap, Transmission 1, Thickness Optics 1, saturation 1, Sound
  Drive off, the noise dials at 0. Check: the clean start under loud music adds nothing
  without a cord; every built-in look renders as before (`npm run panel`, `npm run desk`).
  (38v, from RS-53.)

## 38w. Classic Light Show as a real dish (2026-11-21)

The owner, 2026-11-21: Classic "looks nothing like a traditional liquid light show". Watched
against the Joshua Light Show, Glenn McKay, Bill Ham and the period photographs (the gap list
is in the project's files).

- **38w-2. Classic's motion as a hand's, measured** (S–M; Medium). The references rest about
  40% of the time and swell every 12 to 20 s from a tilt, a press or a fresh pour. 38w-1 gave
  the look a hand (Plate Rock, the kick's press) and stopped the motor, but nothing measures
  the rest-and-swell rhythm in the app. Check: on the Mac, the flow's speed over a minute of
  the band has a median under a third of its peaks, peaks 12–20 s apart (`moving` style).
- **38w-3. A fresh pour's radial streaks** (M; Low–Medium). After a pour the references show
  dye streaming out from the drop in rays, the Marangoni spread of a new drop on the water.
  Classic's automation pours, but a drop lands as a disc. Model the spreading drop's surface
  tension gradient (18c's drop impact is where it lands); measure the angular structure round
  a fresh drop in the lab.
- **38w-4. The old Classic's plate as a look of its own** (S; Low). The neon pools on black
  that Classic was (11 blobs, screen blend, gooey) are the opposite of a real dish but were a
  look some may want. Offer it as "Neon Pools" if the owner asks; until then it is gone.
- **38w-5. The song's chorus stirs a dish that does not stir** (S; Medium). Classic and Lava
  Lamp hold Turbulence and Sound Drive at 0 (no curl noise, no stir cord, no music hands), but
  `useMusicIntelligence` still adds 0.2 to both in a chorus when the song has a map
  (`src/hooks/useMusicIntelligence.ts`, the section switch), so a mapped song's chorus stirs and
  pours into the dish again: the red flood and kick bubbles 38w-1 took out. A section should
  change what the look's hand does (a harder rock, a press), not switch on a motor the look
  turned off. Check: Classic with a song map through a chorus keeps classicdish's cells apart.
- **38w-6. The snare's swirl is vorticity confinement** (S–M; Low). Classic's snare cord
  raises Vorticity Confinement, a numerical device that puts back the small eddies the solver's
  diffusion loses; nothing in a dish does that. The real snare in a show is a finger or a
  straw flicking the water. Replace the cord with a flick (the hand tools' impulse, 27f) and
  measure the cells still apart after a run of snares.
- **38w-7. Small cells come out as rounded squares** (S–M; Med). Filmed 2026-11-21 at gpu=mid:
  the smallest orange cells in Classic read as rounded squares, not discs. A real oil drop
  squashed between two glasses is round, because surface tension minimises its rim. Two
  suspects: the Cahn–Hilliard Laplacian's five-point stencil, which is anisotropic at a few
  cells across and favours the grid's axes, and the lay packing cells on a grid. Measure
  roundness (perimeter² / 4π·area, or the spread of rim radius by angle) for each cell after
  classicdish's run at 192² and 384²; if it worsens with smaller cells and lifts at 384², use
  the isotropic nine-point Laplacian in the oil's chemical potential.
  *Measured 2026-11-27 (lab, Classic's liquid, 192², 30 drops of radius 3–7 cells left 300
  steps):* the Laplacian is not it. At rest every drop is round on the five-point stencil
  (four-fold harmonic of the rim radius 0.002 at radius 3–4, a square is about 0.07), and the
  nine-point read the same (0.003). So the squares come from the lay or the flow: look at
  `classicCell`'s floors (38w-16, the same squares in the dye) first.
- **38w-11. classicdish's size bar on the references' own measure** (S; Medium). The bar is a
  cell diameter, 5–15% of the frame's height, a proxy chosen after the owner's call for more
  detail; the stills were measured by the watch tool's form scale, a correlation length against
  the width (9.0% on the round-two film, 5.1% on the stills). Render the lab plate
  (`lab.render`), crop it to the wall's frame, run watchdesign's `corrLen` on it and bound
  that against the stills' band, so the check and the references read the same quantity.
- **38w-12. Splodascope and Clock Glass laid at the solver's grid too** (M; Medium). Both still
  lay their dye on the CPU's 192 and carry it up, so their colour edges are a 192 cell soft
  under an oil rim sharp at 768. Lay them through `SolverSeeds` as Classic is.
- **38w-13. The solver's seed survives a regrid and a lost device** (S; Medium). Classic's
  dye lives only in the solver's texture: a regrid (Quality) or a device loss rebuilds the
  solver from the CPU's fields, which never held it, so the dish comes back empty. Keep the
  laid arrays (SolverSeeds.capture) and lay them again on a rebuild.
- **38w-14. One seed texture for every capture** (S; Low). SolverSeeds keeps a single seed, so a
  second Classic captured later (a set list arming it twice with different seeds) overwrites the
  first. Key the kept seed by the look's id or drop it once laid.
- **38w-16. The dye inside Classic's cells lays as soft rounded squares** (S–M; Medium). With the
  rims crisp, the colour inside the bigger cells still shows a soft square-cornered patch where
  the lay put it (`classicCell` in `src/lib/oilLay.ts`). A drop of dyed oil is one colour to
  its rim. Lay each cell's oil dye to fill its disc, and measure the dye's spread inside each
  cell (its coefficient of variation) in classicdish.
- **38w-17. A darker mottled network in Classic's water** (S; Medium). In the 1024 render the
  water between cells shows a faint darker web, which the references' flat dyed water does not.
  Suspects: the wash's dye pooling in the films between cells, or the relief's shading. Measure
  the water's luminance spread away from the rims, find which field carries it, fix it there.
- **38w-18. The oil/water interface sharp in the solver** (L; Low). 38w-15 draws the rim sharp
  from the solver's tanh band; the solver still carries the band (Cahn–Hilliard's width is set
  by the grid). A conservative level set or a volume-of-fluid interface would carry the step
  itself, and the dye's own mixing across the band with it. Worth it only if a check finds the
  band's mixing showing through somewhere 38w-15 cannot reach (the chemistry, the oil's dye).
- **38w-19. A held Press on a domed gap never comes to rest** (M; Medium). 38w-1 gave Classic a
  plateCurve of 0.2 and main's deploy found `npm run heldpress` red: with the Press held on the
  thin gap, the far plate's speed stayed at 4.5e-4 against the check's 3e-4, and the bubbles'
  at 7.4e-5, not a twentieth of the closing. The same glass flat (plateCurve 0) reads 4.3e-5
  and 1.2e-5; platePressure 0.25 with the dome still fails, so it is the dome. The rest gap is
  `cover - GAP_REST·plateCurve·(r²-0.5)·2` (gap.ts), and a held press clamps it at rest under
  Stefan's law, so the gap's slope along the radius stays and drives a flow the Press never
  stops: a lubrication pressure gradient with nothing to balance it. Clock glasses are curved,
  so the dome is the real geometry; a held press on one should squeeze the film to its
  equilibrium and stop. Classic is flat until this is fixed (the fix after #917), and Comet
  River (0.6), and the looks at 0.45 and 0.2, carry it. Find which term keeps the far plate
  moving (the squeeze's source against the gap's own gradient) and run heldpress on a 0.6
  dome as its check. Flat, the press's weight shows the same leak: at 38w-1's platePressure
  of 0.4 the far plate is still (4.3e-5) but 0.51 of what is left points out from the press,
  against the check's half (0.44 at 0.25). A held press on the floor has no squeeze, so it
  should push nothing; Classic is back at 0.25 until both are found, and the fix runs
  heldpress at 0.4 flat as well.
  - **38w-19a. Found along the way (50c-7c): `heldpress`'s control is red in a cloud
    session, on main.** `npm run heldpress` at d4eda2c on a cloud machine: 11 of 12, the
    red line "control: a turning is seen when there is one", vortex alone 0.016 to 1.000
    where it asks over 0.9 at every circle (press + 2% vortex reads 0.0200 on both gaps,
    which passes). The same on a branch that only moved the step loop, so it is main's or
    the machine's. It is a Mac `plate` check, so a pull request never runs it; find whether
    the Mac reads the same, and if not what the cloud's solver path does to a lone vortex. (S)
- **38w-25. Classic's meniscus from the oil, not the dye** (M; High, after 18e-2). A real cell's
  rim is the light its curved oil surface bends: a thin dark and bright line at the oil's edge,
  set by the oil's index step (about 1.47 against 1.33), not by the dye. Build 18e-2 (deflection
  by the gradient of the optical path, the oil's thickness in it), then give Classic a narrow
  rim at the crisp edge from it and turn the classicdish no-halo line into "a rim, and no halo".
  Untraced on the way: at Edge Relief 0 the water 2–8 px outside a rim is already about 5%
  darker than open water (94.9% and 94.6% on Metal), with no slope shading drawn. Find what
  darkens it (dye crowded at the rim by the flow, or the plate's own blur) before the rim goes in.
- **38w-26. `readField` and `fluids[0].n` report the CPU mirror, not the GPU grid** (S; Medium).
  In the app on Metal the solver runs at 512² or 768², but `chromaglassDebug().fluids[0].n`
  and `readField` answer 192², the CPU mirror's. A check or probe reading them thinks the plate
  is coarser than it is (this thread lost an hour to it). Report the GPU grid, or name the field
  `cpuN`, and say in `src/lib/checkHooks.ts` which grid each hook reads.
- **38w-27. Classic's oil edge holds under stretch** (L; High, the owner's round five). Filmed
  2026-11-22 with a hand on the dish (Beat Squeeze 0.6, Plate Rock 1.6): cells merge and are
  pushed, but their edges blur into soft blobs and the colour washes out, where the 1969
  footage (Liquid Loops) stretches pressed oil into sharp threads and bead strings. A real
  interface is molecularly thin and its tension pulls a stretched thread into beads
  (Rayleigh–Plateau); the Cahn–Hilliard band is a few cells wide and the strain smears it
  faster than the chemical potential restores it. Measure the band's width against the strain
  rate first, then sharpen the interface (mobility and ε matched to the grid, or a sharp-
  interface reconstruction) so a press makes threads that pinch into beads.
  *Part shipped 2026-11-22 (PR #946):* superbee limits the oil's flux in the carry
  (mixAdvect). Measured on the live app under the hand (Beat Squeeze 0.6, Plate Rock 1.6):
  the interface share of oil cells fell from 0.24–0.28 to 0.11–0.14 (a still plate: 0.07),
  the oil level inside bodies rose from 0.78–0.82 to 0.88–0.90, and body cells from about
  2,360 to about 5,070. Eight Cahn–Hilliard substeps gained a little more but were left out
  (less of the oil's colour kept, and a half-built 15g-8e mix line in `npm run bubbleair`).
  Still open: threads that pinch into beads (Rayleigh–Plateau) want a sharper interface.
  *Beads part shipped 2026-11-27 (`npm run beads`):* not a sharper interface after all. A strip
  whose tension is only its outline in the plane cannot bead in any model (a varicose wave
  lengthens the outline), so the edge's curvature now gains the thread's own across the gap,
  2/w − 2/h, where the oil is narrower than the gap (w read across the oil along the edge's
  normal; a ribbon wider than the gap is flat against both glasses and gains nothing, which is
  confinement holding it, Humphry et al. 2009). THREAD in `wgsl/fluid/capillary.ts`, the local
  gap from the squeeze, so a pressed ribbon holds and beads as the glass lets it go. Lab, 512²
  (the gap 5.1 cells), a thread 3.5 cells wide with a 2.5% wobble, the plate level, 120 steps:
  main one body, its width ± 10% (36% by 360 steps, the ends drawing in); now 11 bodies,
  ± 59% (12–14 by 360 steps, 6.6 widths a bead); a ribbon 8 cells wide stays one at 180. No
  effect at 192² (the 2 mm gap is 1.9 cells, under the narrowest thread the field draws,
  THREAD_CELLS). Still open: Classic under a hand in the app at 512² judged (judging 151, skipped 2026-11-29, 54h-2), and
  the band's width against the strain rate, which a press thins into threads only once 38w-28
  gives the water its shear.
- **38w-28. Classic's water moves at the 1969 speed** (M; High, after 38w-27). The round-five
  motion read (`npm run watch`): flow median 0.7 %/s against Liquid Loops' 6.9, turnover 10.7 s
  against 1.8, curl ±0.01 against ±0.13, and 80% of the motion is the whole picture sliding
  (17% in the reference). Liquids only interact where the water shears; ours barely does, so
  cells never stretch or meet. The period hand drives it: a pressed second glass (radial
  squeeze-out) and a deep rock. Give Classic that hand once 38w-27 keeps the edges.
  *Part shipped 2026-11-28 (`npm run classichand`, the owner chose the whole glass):* Lava Pop's
  kick presses the whole clock glass (Press the Whole Glass, lib/glassPress.ts) at Beat Squeeze
  1, and Plate Rock is a real hand's 0.3 (it was 0.8, 4.5x past real, sliding every cell
  together). In the lab at 256², 6 s at 120 bpm, read as `npm run watch` reads a film: own
  motion 0.42 → 0.79 %/s, turnover 7.78 → 4.22 s, the whole picture's slide 0.77 → 0.22 of what
  moves; the oil in the middle third 65.6 → 63.9%, colourfulness 137 → 134. The rest of the
  way to the real shows is 38w-36. *Failed:* a quicker press (down in 0.05 s): 0.97 %/s and
  3.5 s but twice the oil's drift outward (−3.6 points in 5 s); less rock (0.15) changed
  nothing (0.95, 3.56 s); thinner water and the rhythm sheet at full (the handoff's).
- **38w-36. Lava Pop at the real shows' pace** (M; High, after 38w-28). The rigid glass and a
  real rock reach 0.79 %/s own and 4.2 s turnover against the real shows' 1.96–8.0 and 1.5–2.4
  (`npm run classichand`, whose bars are this PR's). A reciprocal press brings the liquid back,
  so its shear is the breathing and little stays; the 1969 hand also slid and turned the second
  glass, not only pressed it. Find what the period hand did besides (the films), model that,
  and raise the check's bars to the real shows'.
- **38w-37. The oil still drifts outward under the rigid glass** (S; High). With the gap back
  at rest to five places after every kick, Lava Pop's oil in the middle third still loses about
  0.3 points a second at full Beat Squeeze (none under the rock alone), an eighth of the old
  discs' pump, and it had not settled in 20 s (65.6 → 59.7%, `node scripts/classichand.mjs
  --hand=look --oil` with SECS=20). Stokes flow round a reciprocal stroke should return it: find
  whether it is mixing toward an even dish (the lay starts two thirds of its oil in the middle
  third), the solver's inertia (the drag time h²/12ν is 0.3 s in 2 mm of water, as long as a
  kick), the advection's diffusion or Cahn–Hilliard.
- **38w-38. oilride's hand is 60x the app's** (S; Low, a note from 38w-28's probe). oilride.mjs
  passes Beat Squeeze's dial (0.6) as lab.sheetPress's amount; the app passes kickDepth × share
  (about 0.01). Hand it the app's amount and re-read its numbers. Red on main meanwhile
  (2026-11-28, software WebGPU, 9e226c1 and 38e-2b alike): "the oil's colour stays in the
  oil" reads 99.0% against its 99.0% bar (96.1% of the share at the start); start here.
- **38w-29. The oil's colour rides the oil's own flux** (M; High, the owner's round five: "the
  colors seem to get washed out"). A shortcut named in PR #946: the dye and the oil's dye are
  carried on their own (minmod) and the Cahn–Hilliard step moves the oil fraction `c` but not
  what is dissolved in it, so a sharper edge leaves the oil's colour behind the oil, and
  `bodyPartition` hands that stray colour to the water. Measured on Classic under a hand: the
  oil's dye falls 10,070 to 9,250 in 41 s (8% washes to the water); putting superbee on the
  colour made it four times worse (9,200 to 5,300). In the real dish a dye dissolved in oil
  moves with the oil, so the fix is to carry the oil's dye as its concentration times the
  oil's own flux, in the carry and in the Cahn–Hilliard flux alike, so no colour is stranded.
  *Shipped 2026-11-27 (`npm run oilride`):* on a thin gap the dye is carried as its two
  liquids' shares, the water's (dye less the oil's) with MC and the corner as before, the
  oil's with the oil's own superbee and no corner (bodyWater, bodyAdvectSharp, bodyJoin).
  Classic's liquid at 192² under Beat Squeeze kicks and Plate Rock, 300 steps: the oil's
  share 5193.2 → 5164.9 before (0.54% to the water), 5193.1 → 5193.4 after. *Failed:* the
  oil's colour riding Cahn–Hilliard's flux as well (each mixUpdate substep's face flux
  M(μa − μb) times the colour's concentration in the oil, conservative): 5132.5, twice the
  loss (and bodyPartition's own note records the same direction in its drift). CH in a
  diffuse band is the profile restoring itself, not oil going anywhere, so the colour is
  left to bodyPartition there.
- **38w-34. The poured liquids' species rides the split carry too** (S; Low, after 38w-33).
  With Oil Bodies and a pour on the plate the species is carried in its own stage again
  (bodyAdvectPairSub could no longer take it: the dye's carry is now the split's one pass).
  A third field in the split kernels (three storage targets and the species' rgba32float
  fits the four allowed) would put it back on the same faces; `npm run thick` with Oil
  Bodies on says what it saves.