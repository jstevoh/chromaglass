# 29. The closeup's ferrofluid drop: a bead dragged through dye (asked 2026-10-11)

The owner, 2026-10-11: "I'm still not happy with the macroview. I want to see much more
3d drops. I want to see a drop of ferro fluid with light reflecting off of it, with some
dye on top of it as it gets pulled through dyes, causing the dye to spread as the drop
gets pulled through dyes. At some point the dye rolls off of the ferrofluid drip,
leaving some dye around and then the ferrofluid keeps getting pulled through the dye and
making waves of sorts. [...] Calm details and control."

What the closeup drew, rendered in the lab (a drop 0.03 of the plate across, Ferro Paint's
settings, a magnet walked through three dyes; pictures in the project's shared files,
`macro-ferro-drop/`): a flat black disc with a brown line round it and one painted dot;
the drop's inside one value of black to the byte. The solver carries the ferrofluid as a
layer of one depth (a full cell 0.3 l_c, FILM_H0), so there was no surface to light. And
with the look's own magnet walked at a tenth of the plate a second, the drop crept 0.05
of the plate in four seconds; with one strong enough to drag it (0.5 at 0.2) it plowed
through the yellow, parting it round itself and leaving it behind, and then spread into a
brown smear with no cell left half full within two seconds.

One PR each, in this order. The steps after 29a are handed to Antigravity, with the physics,
the code's entry points, the checks to add and the scenes to match, in
`docs/handoff-macro-ferro-drop.md`.

- ~~**29a. The drop as a bead with the light on it.**~~ **Shipped** (this PR; the story in
  `docs/plan-shipped.md` §29a). Its shortcuts, each still open:
  - **29a-1.** A drop smaller than l_c comes out lower than its spherical cap: P is one
    value for every drop (set by the contact angle on a wide drop), not each drop's own
    from its contact angle. Per-drop P (a drop's slope at its line set to tan θ).
  - **29a-2.** The small-slope curvature (∇²h, not the full mean curvature), with the
    plateau set exact: the slope at the contact line is not θ.
  - **29a-3.** The picture's drop is taller than the solver's layer (0.3 l_c a full
    cell); carry the drop's volume in the solver as the bead's thickness, so the drop the
    flow moves is the drop the picture draws.
    38v (2026-11-21): the drop's height was also clipped at a fixed gap and its excess lost
    (~~29a-11~~, shipped): `FerroDrop` now reads the live squeeze field (`view.w`), spreads
    excess above `0.95 · gap` out to neighbours via a conservative Baiocchi obstacle pass
    ($h = h_0 + \Delta\phi$, FMG Red-Black SOR) and `packVelDrop` clamps `z = min(h + domes, gap)`.
    `dropRelax` still bounds the unsqueezed plateau at `0.95 · GAP_LC` until 29a-3 carries the
    drop's volume in the solver itself.
  - **29a-4.** The magnet's volume shift is held to its mean over all the ferrofluid on
    the plate, not drop by drop.
  - **29a-5.** The magnets' radius is the default Magnet Size's in the solve (the plate's
    uniforms carry no radius).
  - **29a-6.** The top glass's own reflection of the room (4% of the tent over everything)
    and the exit losses through the glass are left out, as a photographer's flag and
    polariser would leave them; the reflected plate past total reflection is the plate
    decoded plainly, without the closeup's cells or lacing.
    38v (2026-11-21): the reflected plate switches hard at total reflection
    (`ferroDrop.ts:363-374`, sinθ·1.333 = 1, about a 24° slope), and `plate.ts:2755` sums the
    linear studio light with the encoded `edgeLit`. Blend by Schlick's R_top and sum in linear
    light. Check: adjacent pixels across slopes of 20–28° differ by no more than 3 levels. The
    film-stock half of the look is an art grade, not physics. With 38p. (S; Low; from RS-35.)
  - **29a-7.** Its cost read on the Mac (`npm run stages` with the closeup in over a
    drop): about 18 million texel reads a frame on 384², 24 sweeps warm and 200 from cold.
  - **29a-8.** The drops' mask is 512 px across the plate (`beads.ts`), and at 6x the
    closeup shows a ninth of the plate's width on a 1440 px frame, so the mask is
    magnified about 25× and a drop 0.03 of the plate across is drawn from about fifteen
    mask pixels: its edge reads blocky where the ferrofluid's surface is smooth. Draw the
    edge from the solved surface (29a) or at the closeup's own resolution.
  - **29a-10.** (S; High, a live bug) Every ferrofluid closeup draws the plate through white
    milk. `packVelDrop` (`ferroDrop.ts:167-191`) writes 2 into the packed velocity's w, but
    since 18j that channel is the milk's scatter (`pack.ts:168-178`); `plate.ts:440-490` skips
    `packVel` on layer 0 when the drop has a height, and the plate shader reads it as
    `milkScatter` (`sc0`, `wgsl/plate.ts:2558-2565`). A scatter of 2 is a reflectance R =
    12/13 = 0.923: the ground goes white and the lamp's light through it falls to 16–27%, at
    the default Relief 0.7 (`types.ts:1338`). A merge collision: #365 (29a) wrote w as
    "solved" before #353 (18j) took the channel. Keep w as the scatter and carry "solved" as a
    uniform (`dropSolved`, `ferroDrop.ts:266-267`). Check: a ferro closeup's ground matches
    Relief 0's within a few levels, and milk outside a ferro domain keeps `dropSolved` 0.
    (38v, from RS-25.)
  - **29a-13b. The Magnet's domes sometimes do not stand in ferrodrop's closeup scene on the
    Mac** (S, nil; found landing 29a-13 in the physics batch, 2026-11-28). Of thirteen runs of
    `npm run ferrodrop` section 7 on the owner's Mac, eleven read 19446 px of dome (the pool's
    fullest 3.00) and two read 0 px, on the same commit as passing runs, each straight after a
    heavier lab run (nolight, filmlook, lavacycle); six back-to-back runs alone all passed, and
    the cloud lab stands them every time (20231 px). The line fails rather than passing on
    nothing (it needs over 2000 px). If it reads 0 again, the detail's "the plate's fullest"
    says whether the pool never domed (a GPU state left by the run before: look at what
    `lab.create` resets) or the frame missed them.
  - **29a-14. The domes' ridges and their star, in the closeup** (M, nil; found doing
    29a-13). The references (Colored I) show each dome's sides ridged from the point down,
    the finer spikes a big one carries, and the reflection broken into a star round its top.
    The plate at 1x paints that star (the rays term in the display's ferrofluid block); the
    closeup's surface is the drop solve plus the film's own height, smooth at the grid, so
    it shows none. A real ridge is the instability's own second scale on a peak's flank,
    under a cell on 384²: it needs the surface at a finer scale than the solver's grid (a
    sub-cell height, or the drop solve on its own finer grid), not a pattern laid on top.
    *Measure:* the number of light-dark turns round a dome's top in the closeup at 6x.
  - **29a-15. The dye over a dome's foot in the closeup is the macro's film contrast, not
    the column's** (S, nil; found doing 29a-13). `dyeColumnAt` takes its amount from the
    closeup's Film Level and Film Gain (a contrast for the dye's own picture) when the
    camera is in, so how strongly the dye tints a dome's reflection is a display setting's,
    and a dome's foot, under nearly the whole column twice, reads a deep red-brown. Take the
    column's absorbance from the decode's own amount at every zoom. *Measure:* a dome's foot
    colour against Beer-Lambert over 2(gap - h) of the decoded dye.
- **29b. Dye on the drop: carried, spread, and shed off its back.** The water over the
  drop is the gap less the drop's height and is dragged with the drop's surface (no slip
  on the drop, no shear at the top glass's far side through the thin film), so its dye
  rides along, thins as the column does where the drop is tall, and is left at the rear
  stagnation point as the drop moves on: trails. Today `phaseDisplace` pushes the dye out
  of the ferrofluid as though the drop filled the gap. The dye's own passes belong to
  other threads (18h, the dye's spread along the flow; 18m, a pour's slump): this one
  changes only how the dye is carried where the ferrofluid is, after coordinating.
- ~~**29c. The drop follows the hand and holds together.**~~ Story in `docs/plan-shipped.md`
  §29c (moved 2026-10-29, 19m).
  open:
  - **29c-1. The moving edge is compressed back to the grid's width, and the deep plate keeps
    main's step** (`phaseCompress`: Weller's interface compression, a flux along the edge's normal
    at the flow's own speed, read from the field blurred once a step by `phaseBlur`, and scaled by
    `withheld`, the share of each face's slope the flux step's minmod limiter dropped over
    `phasePlan`'s `psub` substeps: the first form, every moving face alike, sharpened a smooth pool
    the step had not spread, `ferropress`'s lifted ring 0.049 against the 0.03 bar where main has
    0.012; matched to the limiter, 0.002 on the Mac, 7/7). A shortcut standing in for an interface
    the grid cannot draw: a real drop's edge is a molecule thick, the grid's three cells of grey,
    and the flux step spreads a moving one by half a cell times the cells it moves. Nothing at
    rest. Both `phaseCompress` and `phaseCHVolume`'s degenerate mobility (29c-7) run on the thin gap
    only so far: run on the deep plate too, whose looks were measured with main's spreading and
    constant-mobility `phaseCH`, the first form broke three of them on the Mac's `plate` shard
    (spikes 2/6, maze 3/4, fingers 3/4 at #373's third head), so the deep plate keeps main's
    `phaseCH` and no compression (`spikes` 6/6, `maze` 4/4, `fingers` 4/4). Open: run `spikes`,
    `maze` and `fingers` with the limiter-matched compression and degenerate mobility (plus a
    bounded potential for the deep plate's 0.4% overshoot) on the deep plate and decide whether the
    looks take them.
  - **29c-2. The gain is a tenth of EFH1's, and the far pools sit by it.** `npm run
    magnetgain` works the pull out in tesla, metres and seconds: the solver's ψ is the
    Langevin energy of the ferrofluid in the rod's field, so GAIN_phys = (χ/2μ₀)(SPIKE_B_REF·Br)²
    h₀² / (12 ρ ν_ref L² MAGNET_E) = 5.775e-5 s at Ferrotec's χ 2.64 (0.22 of it at the 1.2 some
    papers give); MAGNET_GAIN is 6e-6. Nearer a magnet than 0.3 of the plate it makes no
    difference (29c-5): the pull asks for more than a step can carry at any gain the plate has
    had. The far field it sets: at the real pull Magnet Garden's and Ferro Paint's own magnets
    gather the whole plate at the guard's speed, where today's pools sit as poured, and every
    look with a magnet is tuned on that. A real plate's far pools sit for a reason the solver
    lacks: the contact line's pinning on the glass. A drop does not move until the force on it
    beats its contact angle's hysteresis, σ·2R·(cos θ_r − cos θ_a), of order 10⁻⁴ N for a 5 mm
    drop against water, which a look's own magnet's far field (a few hundred N/m³ on that
    drop) does not. Add the pinning as a yield on the phase's motion under the Kelvin force,
    with the real σ and angles, then set the gain to the physics and re-read every look with
    a magnet.
  - **29c-3. The solver's saturation knee is at 9 mT, EFH1's at 17.** ψ = E b²/(1 + b/Bs)
    meets its plateau at b = Bs/2, 9 mT; a Langevin EFH1 (Ms 440 G, χ 2.64) at μ₀Ms/χ =
    16.7 mT, so nearer a magnet than that the solver's pull is under the real one, by about
    twice at the hand's magnet. It never shows in the pull (the guard is the speed there,
    29c-5), only in how saturated the maze reads the field (phaseMu's `sat`), which every
    labyrinth look is tuned on: move Bs to the physics with the maze looks re-read.
  - **29c-4. The ferrofluid in a rim cell rides the cell's mean velocity, not its own
    column's.** Tried in #373 and dropped (the story in `docs/plan-shipped.md` §29c): replacing a
    rim cell's velocity with the body's Gaussian mean (`phaseVelocity`) packed a pressed pool
    (`ferropress` middle 1.025 of full, lifted ring 0.046) and raised 23 domes with no magnet on
    the Mac (`spikes`), while a first-order least-squares fit of the body's velocity and gradients,
    read as a drift flux `φ(1 − φ)(u_ff − u_mix)` (`phaseDrift`), only held the drop while the
    first over-compressing `phaseCompress` packed its shed tail back on; with the limiter-matched
    compression it still shed (half-full cells 100 → 32, lag 2.49R), so the carry is the mixture's
    velocity again and the trailing-rim loss is open under **29c-8**.
  - **29c-5. The hand's speed limit is the grid's.** A real drop under a hand's magnet is
    pinned to it, its Darcy speed under the Kelvin force metres a second (`npm run magnetgain`
    prints each magnet's); the solver's is MAGNET_CELLS, 2.4 cells a step, 0.375 of the plate
    a second on 384² and 0.19 on 768². The hand's own carry already takes substeps for its speed
    (handSubs, up to CARRY_SUBSTEPS at CARRY_COURANT of a cell each): the magnet's asked cells a
    step should set the phase's substeps the same way, with the velocity's own advection checked at
    that speed.
    - 2026-12-22, #1917: GPU checks owed once the Mac lock clears: `npm run magnetgain`, `npm run ferrodrag`, `npm run ferrohold`, `npm run ferrorest`, `npm run ferro`, `npm run magnet`, `npm run fingers`, `npm run domes`, `npm run spikes`, `npm run maze`, plus a deep-plate (`thin=0`) velocity-advection check at 6–13.2 cells/step on 384² (and 26.8 on 768²).
    - 2026-12-22, #1917: the CPU read of `magnetPeakGrad` against a dense scan was first a scratch script that was removed after its run, so the PR body could name no command that repeats it. It is now check 10 of `npm run carrycap` (error under 0.05% on three magnets; two magnets bound either alone), so the claim can be run again.
    - 2026-12-22, #2097: GPU checks owed once the Mac lock clears: `npm run magnetgain`, `npm run ferrodrag`, `npm run ferrohold`, `npm run ferrorest`, `npm run ferro`, `npm run magnet`, `npm run fingers`, `npm run domes`, `npm run spikes`, `npm run maze`, plus a deep-plate (`thin=0`) velocity-advection check at 6–13.2 cells/step on 384² (and 26.8 on 768²).
    - 2026-12-22, #2097: the CPU read of `magnetPeakGrad` against a dense scan was first a scratch script that was removed after its run, so the PR body could name no command that repeats it. It is now check 10 of `npm run carrycap` (error under 0.05% on three magnets; two magnets bound either alone), so the claim can be run again.
  - **29c-5b** (S, open): on a carrier thinner than EFH1 (e.g. water, `nuRatio < 1`), `phaseForce` clips `f` at the cell cap *before* `hsPrep` divides back by `nuRatio^(1 - φ)`, so an unclipped rim cell can still exceed the cell cap after `hsPrep`. Unchanged from `MAGNET_CELLS` on `main`.
  - **29c-6. The projection reads one mobility.** thinProject takes u = u* − ∇p with the one
    coefficient for every cell, so the pressure that pushes the oil out of a moving drop's way
    moves the oil no more easily than the ferrofluid, where the real oil gives way ν_ff/ν_clear
    (4.48) times as easily. A circular drop driven by a body force f in the gap goes at
    f h²/(12(μ_ff + μ_clear)), its inside under one pressure gradient and the oil's return flow
    a dipole round it: 0.82 of the ferrofluid's own Darcy speed at that ratio, and half of it
    with the oil as hard to move as the ferrofluid. With every cell relaxed to its Darcy speed
    each step the solver's drop would go at that half; its oil's velocity persists between steps
    (the oil's drag relaxes it more slowly than the ferrofluid's), so under `npm run magnetgain`'s
    weak magnet (0.08 at depth 0.2) the drop goes 0.0114 of the plate a second against the
    two-liquid law's 0.0130 (-13% apart). The fix is a mobility per cell in the projection,
    ∇·(k(φ)∇p) = ∇·u* with k the inverse of the cell's viscosity, which costs the pressure solve
    its constant coefficient (the same stencil with k on each face, and a multigrid that
    coarsens it). Until then magnetgain reads the drop's speed against the two-liquid law, with
    the rim's own factor `share·(ν_clear/ν_ff)^(1−φ)` applied per cell as the shader applies it,
    and a bar of 20% (the weak drop reads about -6% on software WebGPU, the strong one about +4%).
  - **29c-12. Key `phaseVel()`'s default off `thinLive` before `phaseCompress` reaches the deep plate.**
    `runPhaseCompress` and `runPhasePlanned` call `phaseVel()` with `thin = true`, which today runs only
    on a thin step. Once `phaseCompress` moves onto the deep plate (29c-1), that default must be keyed
    off `thinLive`, or the stale `phaseVelT` comes back there; `ferrodrag -- --thinoff` would catch the
    carry, not necessarily the compression.
  - **29c-9. Replace `phaseVelocity`'s local window reconstruction with a coupled two-fluid velocity
    solve.** `phaseVelocity` (29c-8) is a named shortcut: instead of solving two coupled momentum
    and Darcy-projection equations for `u_ff` and `u_oil` across the diffuse interface (with
    interfacial drag and capillary stress jumping between the two phase velocities), it reconstructs
    `u_ff` in the rim from the nearby half-full body (`φ >= 0.50`) over an 11-cell Gaussian window
    and gates the pass off on labyrinth and standing-spike scenes (`cohere`). Replace the window
    reconstruction with a two-fluid velocity or slip solve so the rim's ferrofluid velocity comes
    from the momentum balance on every scene without a window or a labyrinth/spike gate. The
    leading toe's carry (`front = 0.72 · …` in `phaseVelocity`) is a tuned value, not a derived one;
    the two-fluid solve replaces it too.
  - **29c-13. A whole-glass kick still pulls a pool off the middle in, where the ferrofluid is the
    thinner liquid.** Found 2026-11-29 on `npm run ferrodrift` red since #1044 (Lava Pop's Kick Glass
    presses the whole clock glass on the band's kicks). Half of the pull was `phaseVelocity`'s rim
    carry, which read the body's mean velocity and so ratcheted under the press's radial flow:
    *shipped* in this item's PR, the carry reads the body's fitted velocity field at the rim
    (`npm run ferrokick`, one kick, 256²: the pool back 0.00079 in → 0.00037; unkicked 0.00009).
    The fit alone broke `ferropress` check 3 (worst ring 0.032, main 0.008): under a press the rim's
    v falls short of the body's field and the carry's lead/trail asymmetry ratchets. So the carry
    also keeps the old guard on the body's mean (it stands aside where the rim already outruns the
    body's translation, as a squeezed pool's rim does), and the fitted speed is clamped to the
    fastest body cell's: ferropress 7/7 (worst ring 0.011), ferrokick 0.00024. Scaling the carry by
    the drop's speed relative to the oil instead left ferropress at 0.030 (the oil is off the body's
    plane under a press that is not linear past the pool). On the Mac, two runs each of
    `npm run ferrodrift`: main's thin-gap band page blew up both times 1.5 s in (coverage hugely
    negative, bubbles 37 → 128), so its passes there read nothing; this PR held both times and is
    red on what is left, +0.0103 and +0.0080 against silence (bar 0.004), nearly all of it in the
    first 1.5 s: the viscosity half below. And `ferrodrift` checks the plate's bounds on its first
    reading only, so a page that blows up later passes: to strengthen in its own PR (29c-14).
    What is left (lab, one kick, the fit on): it comes only with the ferrofluid's viscosity unlike
    the oil's (set to the oil's: 0.00012 in at 256², 0.00009 at 512²), it turns round when the
    ferrofluid is the thicker (4.5 times the oil's: 0.00029 *out*), it does not shrink with a half
    step (0.00044), and it grows with the grid (0.00017 at 128² whatever the viscosity, 0.00037 at
    256², 0.00047 at 512²). Not Cahn–Hilliard, phaseCompress (0.00031), PHASE_RELAX or phaseMomentum
    (0.00051 without). So not a step's lag: something in how the thin solve meets a diffuse front
    of two viscosities (the rim's geometric-mean drag, the faces as state with the ferrofluid's
    slower drag, or the Saffman–Taylor front `ferropress` check 4 asks for, seeded finer as the grid
    grows) and the bar in `ferrokick` (0.0005 a kick) has that room until it is found. Then the
    bar comes down to the unkicked plate's. Also seen: the dye in and beside the pool drifts *out*
    0.0002–0.0007 a kick whatever the ferrofluid does.
    *Found* (2026-11-29, lab `onekick`, 256², one Lava Pop kick, the pool's centroid moved in
    plate widths, negative inward): the viscosity half is the ferrofluid's own momentum. With
    hsPrep's memory u0 zeroed (the drag quasi-steady), the pull no longer depends on the
    ferrofluid's viscosity: −0.00001, −0.00006, −0.00012, −0.00014, −0.00012 for ν 2.5e-6, 5e-6
    (the default), 1e-5, the oil's 2.24e-5 and 1e-4; with it, +0.00029, −0.00033, −0.00050,
    −0.00012, +0.00031. Its drag time in the rest gap is 67 ms against the oil's 15 ms and the
    kick's 150 ms down, 330 ms up: the drop's velocity lags the flow differently down and up, and
    the lag's own time goes as h², which the press changes, so a cycle that brings the gap back
    does not bring the drop back. Carrying the oil's momentum along too (phaseMomentum with every
    cell's share 1, the depth-averaged ∂u/∂t + u·∇u) made it larger, −0.00055, and both viscosities
    ten times thicker (the same ratio, a tenth the drag time) took it to +0.00011. So the plate's
    physics drifts a thin pool in under whole-glass kicks, about 24 × 0.0003–0.0005 over
    `ferrodrift`'s twelve seconds, which is the Mac's +0.008 to +0.010; the check's line asks for
    none. *Shipped* (the owner's choice, 2026-11-29: keep the physics, rewrite the check): the
    band's line now allows ferrokick's per-kick bar, 0.0005 a kick while watched, over silence,
    in place of 0.004 in all. The cost: the old plate's bubble drift (0.009, 0.010) fits inside
    that room, so the band's line no longer tells a bubble's press from the kicks' pull on its own. Not tried: a closed-form known answer (the small-lag estimate
    r(ν_f − ν_c)/6(ν_c + ν_f)²·∫ḣ² dt gets the sign at the default but not the trend).
- **29d. The drop's wake: the dye folding behind it, and the drop's own ripples.** In the
  gap the flow round a moving drop is the potential flow round a cylinder, so the dye
  parts at the bow, wraps the sides and closes behind as folds; and a drop jerked by the
  magnet rings at its capillary frequency, waves on its surface damped by the
  ferrofluid's viscosity. The second needs the drop's surface to carry momentum (a wave
  equation on h), not only the static balance 29a solves.
- **29e. A Ferro Drop look.** One drop, three dyes, a calm magnet walk, the closeup
  following the drop, the cells off: the owner's description as a look, on the desk and
  the phone.
  - 2026-12-22, #1937: No source or check files changed. Tracked in `docs/plan/needs/29e-ferro-drop-look.md`.
  - 2026-12-22, #1937: `macroCells` (`src/types.ts:1669`) already defaults to `0`, `ferroLabyrinth` (`src/types.ts:1378`) defaults to `0`, `macroRelief` (`src/types.ts:1673`) defaults to `0.7`, and `magnetWalk` exists (`src/engine/frame/magnet.ts:102`). Both `PhonePlay.tsx` and `PhoneStage.tsx` list presets from `PRESETS`, so a new preset ships on desk and phone together once the single-drop pour, drop-following camera, and check exist.
  - 2026-12-22, #1937: Upstream `29b` (dye riding on and rolling off the drop) and `29d` (wake folds and capillary ripples) remain open in `docs/plan/29-ferro-drop.md`, `29c-5` (magnet speed cap) is open in PR `#1917`, and `29f` already tracks its own missing controls/checks in `docs/plan/needs/29f-dropcontrols.md` (which cites open `29e` and `9e-4`).
  - 2026-12-22, #2006: No source or check files changed. Tracked in `docs/plan/needs/29e-ferro-drop-look.md`.
  - 2026-12-22, #2006: `macroCells` (`src/types.ts:1669`) already defaults to `0`, `ferroLabyrinth` (`src/types.ts:1378`) defaults to `0`, `macroRelief` (`src/types.ts:1673`) defaults to `0.7`, and `magnetWalk` exists (`src/engine/frame/magnet.ts:102`). Both `PhonePlay.tsx` and `PhoneStage.tsx` list presets from `PRESETS`, so a new preset ships on desk and phone together once the single-drop pour, drop-following camera, and check exist.
  - 2026-12-22, #2006: Upstream `29b` (dye riding on and rolling off the drop) and `29d` (wake folds and capillary ripples) remain open in `docs/plan/29-ferro-drop.md`, `29c-5` (magnet speed cap) is open in PR `#1917`, and `29f` already tracks its own missing controls/checks in `docs/plan/needs/29f-dropcontrols.md` (which cites open `29e` and `9e-4`).
  - 2026-12-22, #2097: No source or check files changed. Tracked in `docs/plan/needs/29e-ferro-drop-look.md`.
  - 2026-12-22, #2097: `macroCells` (`src/types.ts:1669`) already defaults to `0`, `ferroLabyrinth` (`src/types.ts:1378`) defaults to `0`, `macroRelief` (`src/types.ts:1673`) defaults to `0.7`, and `magnetWalk` exists (`src/engine/frame/magnet.ts:102`). Both `PhonePlay.tsx` and `PhoneStage.tsx` list presets from `PRESETS`, so a new preset ships on desk and phone together once the single-drop pour, drop-following camera, and check exist.
  - 2026-12-22, #2097: Upstream `29b` (dye riding on and rolling off the drop) and `29d` (wake folds and capillary ripples) remain open in `docs/plan/29-ferro-drop.md`, `29c-5` (magnet speed cap) is open in PR `#1917`, and `29f` already tracks its own missing controls/checks in `docs/plan/needs/29f-dropcontrols.md` (which cites open `29e` and `9e-4`).
- **29f. Calm control.** The drop's controls where a performer reaches them on the desk
  and the phone: how much it beads up (today Relief / 3D), where the light is, how big
  the drop is.
  - 2026-12-19, #1786: Audited against `origin/main` (`fce4db01b`):   - **Relief / 3D (`macroRelief`)**: `macroRelief` (`src/types.ts:1223`, default `0.7`) is already wired through `src/gpu/plateUniforms.ts:669`, `src/gpu/ferroDrop.ts:41`, `src/gpu/wgsl/plate/phaseChem.ts:187`, `src/lib/deskPins.ts:308` (`FROM_PANEL`, `section: 'macro'`), and `src/components/settings/LookSections.tsx:1182-1190` (`MacroSection`, visible when `macroZoom > 1.05`). It is absent from `src/lib/midi.ts` (`LEARNABLE_SETTINGS`), `src/components/phone/` (`PhoneStage.tsx`, `PhoneLookControls.tsx`), and `PHONE_STAGE_SETTING_KEYS` in `src/components/desk/deskEqual.ts:124-144` (outside territory; `scripts/deskmemo.mjs` fails if `PhoneStage.tsx` reads a `PINNABLE` setting missing from `PHONE_STAGE_SETTING_KEYS`). `src/components/GuidePanel.tsx:410` describes Relief only as the apparent thickness of the film.   - **Light position ("where the light is")**: no setting key exists in `src/types.ts` (`DEFAULT_SETTINGS`), and no uniform exists in `src/gpu/wgsl/plateFields.ts` or `src/gpu/plateUniforms.ts`. `src/gpu/wgsl/plate/phaseChem.ts:119-120` hardcodes `let key = normalize(vec3f(-0.55, 0.45, 0.7));` and passes `keyPlate` to `ferroDropSeen` (`src/gpu/wgsl/ferroDrop.ts:496`). `docs/plan/09-ferrofluid.md:220` (`9e-4`) also keeps an open question on lighting the closeup drop with the ring light instead of the corner key.   - **Light size / drop size ("light size" in brief, "how big the drop is" in `docs/plan/29-ferro-drop.md:251`)**: no setting key or uniform exists for the drop light's size (`src/gpu/wgsl/ferroDrop.ts:346` hardcodes `KEY = { radiance: 200, tanU: Math.tan((35 * Math.PI) / 180), tanV: Math.tan((25 * Math.PI) / 180) }`). For drop size, `phaseScale` ("Domain Size") lives in `src/components/settings/ChemistrySections.tsx:403` (outside territory, not on phone) and `magnetSize` lives in `ChemistrySections.tsx`, `ToolOptions`, and `PhoneStage.tsx` (`tool === 'magnet'`).   - **Upstream & checks**: `29e` ("A Ferro Drop look", `docs/plan/29-ferro-drop.md:248`, paired with `29f` in `docs/handoff-macro-ferro-drop.md:83`) has not shipped, and no `29f` check exists in `scripts/ferrodrop.mjs`, `scripts/desk.mjs`, or `scripts/phone.mjs`. Tracked in `docs/plan/needs/29f-dropcontrols.md`.
  - 2026-12-19, #1792: Audited against `origin/main` (`fce4db01b`):   - **Relief / 3D (`macroRelief`)**: `macroRelief` (`src/types.ts:1223`, default `0.7`) is already wired through `src/gpu/plateUniforms.ts:669`, `src/gpu/ferroDrop.ts:41`, `src/gpu/wgsl/plate/phaseChem.ts:187`, `src/lib/deskPins.ts:308` (`FROM_PANEL`, `section: 'macro'`), and `src/components/settings/LookSections.tsx:1182-1190` (`MacroSection`, visible when `macroZoom > 1.05`). It is absent from `src/lib/midi.ts` (`LEARNABLE_SETTINGS`), `src/components/phone/` (`PhoneStage.tsx`, `PhoneLookControls.tsx`), and `PHONE_STAGE_SETTING_KEYS` in `src/components/desk/deskEqual.ts:124-144` (outside territory; `scripts/deskmemo.mjs` fails if `PhoneStage.tsx` reads a `PINNABLE` setting missing from `PHONE_STAGE_SETTING_KEYS`). `src/components/GuidePanel.tsx:410` describes Relief only as the apparent thickness of the film.   - **Light position ("where the light is")**: no setting key exists in `src/types.ts` (`DEFAULT_SETTINGS`), and no uniform exists in `src/gpu/wgsl/plateFields.ts` or `src/gpu/plateUniforms.ts`. `src/gpu/wgsl/plate/phaseChem.ts:119-120` hardcodes `let key = normalize(vec3f(-0.55, 0.45, 0.7));` and passes `keyPlate` to `ferroDropSeen` (`src/gpu/wgsl/ferroDrop.ts:496`). `docs/plan/09-ferrofluid.md:220` (`9e-4`) also keeps an open question on lighting the closeup drop with the ring light instead of the corner key.   - **Light size / drop size ("light size" in brief, "how big the drop is" in `docs/plan/29-ferro-drop.md:251`)**: no setting key or uniform exists for the drop light's size (`src/gpu/wgsl/ferroDrop.ts:346` hardcodes `KEY = { radiance: 200, tanU: Math.tan((35 * Math.PI) / 180), tanV: Math.tan((25 * Math.PI) / 180) }`). For drop size, `phaseScale` ("Domain Size") lives in `src/components/settings/ChemistrySections.tsx:403` (outside territory, not on phone) and `magnetSize` lives in `ChemistrySections.tsx`, `ToolOptions`, and `PhoneStage.tsx` (`tool === 'magnet'`).   - **Upstream & checks**: `29e` ("A Ferro Drop look", `docs/plan/29-ferro-drop.md:248`, paired with `29f` in `docs/handoff-macro-ferro-drop.md:83`) has not shipped, and no `29f` check exists in `scripts/ferrodrop.mjs`, `scripts/desk.mjs`, or `scripts/phone.mjs`. Tracked in `docs/plan/needs/29f-dropcontrols.md`.
  - 2026-12-19, #1822: Audited against `origin/main` (`fce4db01b`):   - **Relief / 3D (`macroRelief`)**: `macroRelief` (`src/types.ts:1223`, default `0.7`) is already wired through `src/gpu/plateUniforms.ts:669`, `src/gpu/ferroDrop.ts:41`, `src/gpu/wgsl/plate/phaseChem.ts:187`, `src/lib/deskPins.ts:308` (`FROM_PANEL`, `section: 'macro'`), and `src/components/settings/LookSections.tsx:1182-1190` (`MacroSection`, visible when `macroZoom > 1.05`). It is absent from `src/lib/midi.ts` (`LEARNABLE_SETTINGS`), `src/components/phone/` (`PhoneStage.tsx`, `PhoneLookControls.tsx`), and `PHONE_STAGE_SETTING_KEYS` in `src/components/desk/deskEqual.ts:124-144` (outside territory; `scripts/deskmemo.mjs` fails if `PhoneStage.tsx` reads a `PINNABLE` setting missing from `PHONE_STAGE_SETTING_KEYS`). `src/components/GuidePanel.tsx:410` describes Relief only as the apparent thickness of the film.   - **Light position ("where the light is")**: no setting key exists in `src/types.ts` (`DEFAULT_SETTINGS`), and no uniform exists in `src/gpu/wgsl/plateFields.ts` or `src/gpu/plateUniforms.ts`. `src/gpu/wgsl/plate/phaseChem.ts:119-120` hardcodes `let key = normalize(vec3f(-0.55, 0.45, 0.7));` and passes `keyPlate` to `ferroDropSeen` (`src/gpu/wgsl/ferroDrop.ts:496`). `docs/plan/09-ferrofluid.md:220` (`9e-4`) also keeps an open question on lighting the closeup drop with the ring light instead of the corner key.   - **Light size / drop size ("light size" in brief, "how big the drop is" in `docs/plan/29-ferro-drop.md:251`)**: no setting key or uniform exists for the drop light's size (`src/gpu/wgsl/ferroDrop.ts:346` hardcodes `KEY = { radiance: 200, tanU: Math.tan((35 * Math.PI) / 180), tanV: Math.tan((25 * Math.PI) / 180) }`). For drop size, `phaseScale` ("Domain Size") lives in `src/components/settings/ChemistrySections.tsx:403` (outside territory, not on phone) and `magnetSize` lives in `ChemistrySections.tsx`, `ToolOptions`, and `PhoneStage.tsx` (`tool === 'magnet'`).   - **Upstream & checks**: `29e` ("A Ferro Drop look", `docs/plan/29-ferro-drop.md:248`, paired with `29f` in `docs/handoff-macro-ferro-drop.md:83`) has not shipped, and no `29f` check exists in `scripts/ferrodrop.mjs`, `scripts/desk.mjs`, or `scripts/phone.mjs`. Tracked in `docs/plan/needs/29f-dropcontrols.md`.
  - 2026-12-19, #1937: Audited against `origin/main` (`fce4db01b`):   - **Relief / 3D (`macroRelief`)**: `macroRelief` (`src/types.ts:1223`, default `0.7`) is already wired through `src/gpu/plateUniforms.ts:669`, `src/gpu/ferroDrop.ts:41`, `src/gpu/wgsl/plate/phaseChem.ts:187`, `src/lib/deskPins.ts:308` (`FROM_PANEL`, `section: 'macro'`), and `src/components/settings/LookSections.tsx:1182-1190` (`MacroSection`, visible when `macroZoom > 1.05`). It is absent from `src/lib/midi.ts` (`LEARNABLE_SETTINGS`), `src/components/phone/` (`PhoneStage.tsx`, `PhoneLookControls.tsx`), and `PHONE_STAGE_SETTING_KEYS` in `src/components/desk/deskEqual.ts:124-144` (outside territory; `scripts/deskmemo.mjs` fails if `PhoneStage.tsx` reads a `PINNABLE` setting missing from `PHONE_STAGE_SETTING_KEYS`). `src/components/GuidePanel.tsx:410` describes Relief only as the apparent thickness of the film.   - **Light position ("where the light is")**: no setting key exists in `src/types.ts` (`DEFAULT_SETTINGS`), and no uniform exists in `src/gpu/wgsl/plateFields.ts` or `src/gpu/plateUniforms.ts`. `src/gpu/wgsl/plate/phaseChem.ts:119-120` hardcodes `let key = normalize(vec3f(-0.55, 0.45, 0.7));` and passes `keyPlate` to `ferroDropSeen` (`src/gpu/wgsl/ferroDrop.ts:496`). `docs/plan/09-ferrofluid.md:220` (`9e-4`) also keeps an open question on lighting the closeup drop with the ring light instead of the corner key.   - **Light size / drop size ("light size" in brief, "how big the drop is" in `docs/plan/29-ferro-drop.md:251`)**: no setting key or uniform exists for the drop light's size (`src/gpu/wgsl/ferroDrop.ts:346` hardcodes `KEY = { radiance: 200, tanU: Math.tan((35 * Math.PI) / 180), tanV: Math.tan((25 * Math.PI) / 180) }`). For drop size, `phaseScale` ("Domain Size") lives in `src/components/settings/ChemistrySections.tsx:403` (outside territory, not on phone) and `magnetSize` lives in `ChemistrySections.tsx`, `ToolOptions`, and `PhoneStage.tsx` (`tool === 'magnet'`).   - **Upstream & checks**: `29e` ("A Ferro Drop look", `docs/plan/29-ferro-drop.md:248`, paired with `29f` in `docs/handoff-macro-ferro-drop.md:83`) has not shipped, and no `29f` check exists in `scripts/ferrodrop.mjs`, `scripts/desk.mjs`, or `scripts/phone.mjs`. Tracked in `docs/plan/needs/29f-dropcontrols.md`.
  - 2026-12-19, #2006: Audited against `origin/main` (`fce4db01b`):   - **Relief / 3D (`macroRelief`)**: `macroRelief` (`src/types.ts:1223`, default `0.7`) is already wired through `src/gpu/plateUniforms.ts:669`, `src/gpu/ferroDrop.ts:41`, `src/gpu/wgsl/plate/phaseChem.ts:187`, `src/lib/deskPins.ts:308` (`FROM_PANEL`, `section: 'macro'`), and `src/components/settings/LookSections.tsx:1182-1190` (`MacroSection`, visible when `macroZoom > 1.05`). It is absent from `src/lib/midi.ts` (`LEARNABLE_SETTINGS`), `src/components/phone/` (`PhoneStage.tsx`, `PhoneLookControls.tsx`), and `PHONE_STAGE_SETTING_KEYS` in `src/components/desk/deskEqual.ts:124-144` (outside territory; `scripts/deskmemo.mjs` fails if `PhoneStage.tsx` reads a `PINNABLE` setting missing from `PHONE_STAGE_SETTING_KEYS`). `src/components/GuidePanel.tsx:410` describes Relief only as the apparent thickness of the film.   - **Light position ("where the light is")**: no setting key exists in `src/types.ts` (`DEFAULT_SETTINGS`), and no uniform exists in `src/gpu/wgsl/plateFields.ts` or `src/gpu/plateUniforms.ts`. `src/gpu/wgsl/plate/phaseChem.ts:119-120` hardcodes `let key = normalize(vec3f(-0.55, 0.45, 0.7));` and passes `keyPlate` to `ferroDropSeen` (`src/gpu/wgsl/ferroDrop.ts:496`). `docs/plan/09-ferrofluid.md:220` (`9e-4`) also keeps an open question on lighting the closeup drop with the ring light instead of the corner key.   - **Light size / drop size ("light size" in brief, "how big the drop is" in `docs/plan/29-ferro-drop.md:251`)**: no setting key or uniform exists for the drop light's size (`src/gpu/wgsl/ferroDrop.ts:346` hardcodes `KEY = { radiance: 200, tanU: Math.tan((35 * Math.PI) / 180), tanV: Math.tan((25 * Math.PI) / 180) }`). For drop size, `phaseScale` ("Domain Size") lives in `src/components/settings/ChemistrySections.tsx:403` (outside territory, not on phone) and `magnetSize` lives in `ChemistrySections.tsx`, `ToolOptions`, and `PhoneStage.tsx` (`tool === 'magnet'`).   - **Upstream & checks**: `29e` ("A Ferro Drop look", `docs/plan/29-ferro-drop.md:248`, paired with `29f` in `docs/handoff-macro-ferro-drop.md:83`) has not shipped, and no `29f` check exists in `scripts/ferrodrop.mjs`, `scripts/desk.mjs`, or `scripts/phone.mjs`. Tracked in `docs/plan/needs/29f-dropcontrols.md`.
  - 2026-12-19, #2097: Audited against `origin/main` (`fce4db01b`):   - **Relief / 3D (`macroRelief`)**: `macroRelief` (`src/types.ts:1223`, default `0.7`) is already wired through `src/gpu/plateUniforms.ts:669`, `src/gpu/ferroDrop.ts:41`, `src/gpu/wgsl/plate/phaseChem.ts:187`, `src/lib/deskPins.ts:308` (`FROM_PANEL`, `section: 'macro'`), and `src/components/settings/LookSections.tsx:1182-1190` (`MacroSection`, visible when `macroZoom > 1.05`). It is absent from `src/lib/midi.ts` (`LEARNABLE_SETTINGS`), `src/components/phone/` (`PhoneStage.tsx`, `PhoneLookControls.tsx`), and `PHONE_STAGE_SETTING_KEYS` in `src/components/desk/deskEqual.ts:124-144` (outside territory; `scripts/deskmemo.mjs` fails if `PhoneStage.tsx` reads a `PINNABLE` setting missing from `PHONE_STAGE_SETTING_KEYS`). `src/components/GuidePanel.tsx:410` describes Relief only as the apparent thickness of the film.   - **Light position ("where the light is")**: no setting key exists in `src/types.ts` (`DEFAULT_SETTINGS`), and no uniform exists in `src/gpu/wgsl/plateFields.ts` or `src/gpu/plateUniforms.ts`. `src/gpu/wgsl/plate/phaseChem.ts:119-120` hardcodes `let key = normalize(vec3f(-0.55, 0.45, 0.7));` and passes `keyPlate` to `ferroDropSeen` (`src/gpu/wgsl/ferroDrop.ts:496`). `docs/plan/09-ferrofluid.md:220` (`9e-4`) also keeps an open question on lighting the closeup drop with the ring light instead of the corner key.   - **Light size / drop size ("light size" in brief, "how big the drop is" in `docs/plan/29-ferro-drop.md:251`)**: no setting key or uniform exists for the drop light's size (`src/gpu/wgsl/ferroDrop.ts:346` hardcodes `KEY = { radiance: 200, tanU: Math.tan((35 * Math.PI) / 180), tanV: Math.tan((25 * Math.PI) / 180) }`). For drop size, `phaseScale` ("Domain Size") lives in `src/components/settings/ChemistrySections.tsx:403` (outside territory, not on phone) and `magnetSize` lives in `ChemistrySections.tsx`, `ToolOptions`, and `PhoneStage.tsx` (`tool === 'magnet'`).   - **Upstream & checks**: `29e` ("A Ferro Drop look", `docs/plan/29-ferro-drop.md:248`, paired with `29f` in `docs/handoff-macro-ferro-drop.md:83`) has not shipped, and no `29f` check exists in `scripts/ferrodrop.mjs`, `scripts/desk.mjs`, or `scripts/phone.mjs`. Tracked in `docs/plan/needs/29f-dropcontrols.md`.
