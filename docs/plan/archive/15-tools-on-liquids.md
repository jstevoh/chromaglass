# Archive: 15. Every tool on every liquid

The closed items of [`docs/plan/15-tools-on-liquids.md`](../15-tools-on-liquids.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
## 15a. Only the Dropper lays the bottle's liquid (shipped)

**Shipped** (#201): every laying tool lays the bottle's liquid (`npm run bottles`); the Splat line's "following the hand" was fixed in #214. How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

## 15i. Picking a bottle pours nothing (shipped)

**Shipped** (2026-10-04): picking a bottle sets the bottle in the hand and pours nothing (`npm run bottles`). How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

  Maze, Ferro Paint) carry their own amount and lay their own pour when they load.

## 15c. Blow's wind erases colour rather than pushing it (shipped)

**Shipped** (#215): Blow's wind carries the colour and the oil the way the hand went, rather than erasing them (`npm run wind`, `npm run tools`). Its follow-ups are 15f and 15g. How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

*Shipped so far* (#254): the wind is drawn both ways from the plate's middle and each stroke beats the window before it; the drift after turns round with the wind. Story in `docs/plan-shipped.md` §15c (moved 2026-10-29, 19m-2). Not yet seen: the line failing on a wind with its carry turned off.

## 15g. Blow as air on a thin film, not a carry (replaces 15c's shortcut)

- ~~**15g-5 A remote's wind.**~~ **Shipped** with 15g-11: a remote hand's directed Blow
  (the phone's pad, a pen, a game controller, OSC, the assistant, a replayed take) is the
  same air as the pointer's, held a quarter of a second between its messages and laid by
  the solver's step (`holdBreath`, `breatheHeld`, `REMOTE_BREATH_HOLD` in
  `src/lib/breath.ts`); its push and carries no longer run on a thin gap. Story in
  `docs/plan-shipped.md` §15g-11. Not yet driven through the app by a check (15c's last
  note still stands: a gesture sent through the remote's link in `npm run tools`).
- ~~**15g-7 Blow's stroke to the right moves less than to the left in the app.**~~
  **Shipped** (#623): the pointer handler pressed the glass under the pointer (a bowl 24
  cells across) and stirred along the move on every pointer event with the button down, for
  every tool but the Magnet, the Spin, the Drop and the Finger, and the Blow was never taken
  out of it. The pointer leads the pool it blows across, so each press sent the pool's liquid
  back against the breath, and the gap it closed crept open for seconds after; thirty presses
  a stroke whatever the pace against the breath's steps, which came with the runner's. Story
  in `docs/plan-shipped.md` §15g-7; `npm run tools` now counts the glass the hand presses in a
  Blow stroke and asks for none; the touch path shares the fix, and a bubble's squeeze on its
  footprint is counted as the bubble's, not the hand's.
- ~~**15g-8b A bubble's dye accounting across the readback mirror.**~~ **Shipped**: on a thin
  gap a bubble's colour goes where its liquid goes. The air's source in the thin solve is no
  longer clamped at a fortieth of what a bubble put down whole asks; the amounts' carries move
  colour per unit of liquid, a donor with air in it handing on its liquid mixed with what comes
  in (airLiquid, airGive); `airExclude` is off a thin gap and `depositBubbleRims` stands down
  there. Lab (`npm run bubbledye`): whole, growing, drifting and popped bubbles all keep the
  plate's colour to 0.00% (main −2.6%, −3.2%, −6.4%), no ring (deepest 1.01–1.08), 3.3%, 1.0%
  and 4.8% left under them. Story in `docs/plan-shipped.md` §15g-8b.
- ~~**15g-8d Liquid runs through a bubble in the thin solve.**~~ **Shipped**: standing air has
  no mobility in the thin solve, so the liquid goes round a bubble; its drift reads the flow on a
  ring past its rim. Lab: nothing left under a moving or growing bubble (was 6.6%, 1.0%). Story in
  `docs/plan-shipped.md` §15g-8d.
- ~~**15g-11 The breath is a jet along the surface, with a direction.**~~ **Shipped**
  (the owner, 2026-11-13, on the desktop app: "it doesn't blow across the surface like I
  would expect (unless you're blowing hard), it doesn't seem to have a direction in mind").
  The stress landed in a disc under the hand, so nothing ahead of the hand moved, and its
  direction was each pointer move's own, which swings with every pixel and was dropped the
  moment the hand stopped (a hand that stopped became the straw). Now the stress is a wall
  jet's: whole over its landing and a core of five footprints, then falling as one over
  the distance squared, spreading as it goes, 135 mm of reach on the dish
  (`layBreath`, `jetShare`); and the direction is read from a point trailing the hand on a
  leash and kept while the hand is down (`src/lib/blowAim.ts`). Story and numbers in
  `docs/plan-shipped.md` §15g-11; `npm run blowrange`, `npm run airblow` (check 7).
- ~~**15g-12 The wind lays no bubbles, and a straw's bubble is round.**~~ **Shipped** (the
  owner, the same day: "the bubble spawning is weird at best", and flower-like things round
  the floating bubbles after a Blow). The moving wind spawned two bubbles ten times a
  second, a held straw's bubble shed satellites and broke into fingers at a gap 21 times
  too small. A breath does not entrain air through a 2 mm film (it presses it aside), and
  Paterson's fastest mode at the real gap is under one finger for the default liquid, so:
  no bubbles from wind, one round bubble from a straw, fingers only where the liquid is
  thick enough for two or more (`strawFingers` in `src/lib/bubbles.ts`). Story in
  `docs/plan-shipped.md` §15g-12; `npm run blowrange`, `npm run straw`.
- ~~**15g-19 The straw's lobes are clipped at a reach, not conserved**~~ **Shipped**:
  `rimAt` (`src/gpu/wgsl/air.ts`) now applies a zero-mean perturbation in r² (orthogonal
  low-harmonic lobe modulation minus the exact mean `63/256` of `cos^10`) so a fingered
  bubble keeps the round bubble's area (`A = V / b`), and `BubbleField` (`src/lib/bubbles.ts`)
  computes area from volume and the live `gapMetres` with no `rMax` clip (`npm run straw`
  `663` fingered against `669` round, `0.991x`). Story in `docs/plan/archive/15-tools-on-liquids.md`
  §15g-19. (38v, from RS-15.)

*The item as first written* (what air on a thin layer does: shear, pressure, the film, and why the carries were a shortcut) is in `docs/plan-shipped.md` §15g (moved 2026-10-29, 19m-2); its pressure and film halves are 15g-2 and 15g-3.

## 15e. The liquids' own forces on the GPU plate

- ~~**15e-1. The liquids' forces act only on a frame something else is laid in.**~~
  **Shipped** (2026-11-13, met again as 14ab-16): the step runs them itself, once a step,
  on any plate a bottle was poured on (`stepLiquids`); `npm run liquidpush`, and
  `liquidsgpu`'s five "a still plate" lines owed to it gate. Story in
  `docs/plan-shipped.md` §15e-1.
- ~~**15e-10. On a thin gap the liquids' push is momentum, not a drive (found with 15e-1).**~~
  **Shipped** (2026-11-14): a bottle's weight down a rocked thin gap is a drive laid after
  the gap keeps its flow (`liquidDrive`, `driveLiquids`), Darcy's w g sinθ h²/12ν read as
  every body force is; a light bottle's lightness has a field of its own so the carry keeps
  it; the soap's pull and the polar push no longer act between two glasses.
  `npm run liquidfall` (a drop at Hele-Shaw's speed to 4%), and `liquidpush`'s thin-gap
  reach asks the rock's way. Story in `docs/plan-shipped.md` §15e-10.

## 15g. Blow as air on a thin film, not a carry (replaces 15c's shortcut)

- **15g-15 The halo round floating bubbles was not rebuilt in isolation.** Shipped 2026-11-22: the flower was the slope's stencil, not the bubbles. The plate's Sobel read the dye nine times three cells apart, so a drop narrower than three cells was drawn once per tap: eight dark copies round it at 3 and 3√2 cells (45 and 63 px at 1080p), darkened by the aperture loss. The slope is now a derivative of Gaussian one cell apart (`src/gpu/wgsl/plateSlope.ts`), a stopgap until the light is traced (31s-2); the other sparse stencils are 31s-3, and an audit of how fields are sampled is 31s-5. Films before and after in the PR. The owner's
  recording (2026-11-13, Foam Cells on the desktop) shows a big bubble ringed by small
  ones with pale patches between them, a flower. On the Mac the same hands left about a
  hundred bubbles (two wind spawns ten times a second, the straw's satellites) and after
  15g-12 leave two round ones (films in the PR). What the lab ruled out as its cause by
  themselves: the straw's bubble alone, the app's press under each bubble (15g-8g), and
  popped holes (they heal in half a second). So the ring was the spawned crowd round the
  straw's bubble and the puff's pale discs together, but no check holds a picture of it.
  If it is seen again with no Blow in play (bubbles from the music, 15e), look first at
  the bead and rim drawing in the open bubble-outline work (38h-15, 38h-17) and at
  `depositBubbleRims`.
- ~~**15g-17**~~ The pointer shoved bubbles and beads, and a pop pushed and swirled the
  liquid. Shipped (2026-11-21): a pocket and a bead move only with the liquid round them,
  liquid laid over a pocket takes it, and a pop is the gap reopening, a curl-free sink
  (`npm run bubblephysics`). Story in `docs/plan-shipped.md` §15g-17.

- ~~**15g-18**~~ A press twisted the liquid it squeezed (the local press only; the remote
  press had none). Shipped (2026-11-21): a press is its squeeze and squeeze-out on both
  paths and turns nothing (`npm run tools`). Story in `docs/plan-shipped.md` §15g-18.

## 15e. The liquids' own forces on the GPU plate

- ~~**15e-13. A bottle's polarity loses its sign to the carry (found with 15e-10).**~~ (shipped 2026-11-27) The
  carries floor every field at zero (`bodyAdvect`, there for the dye), and `liquids1.r`
  holds a signed polarity (oil −0.9, soap −0.25, silicone −0.95), so every nonpolar bottle's
  polarity is zero after its first carried step, on the thin gap and on the open plate
  wherever it is carried by `bodyAdvect`. 15e-10 moved the weight's sign out of the way (a
  light bottle's lightness in `liquids1.g`) and retired the polar push on the thin gap, where
  an oil's keeping to itself is its own tension in the mix (38e) and the miscible ones have
  none; the open plate's push still reads only the polar half. Split it as the weight was, or
  retire it on the open plate too. *Measure:* `liquidsgpu`'s open-plate oil scene against
  the stand-in, before and after. **Shipped** (2026-11-27), split as the weight was: a polar
  bottle's polarity in `liquids1.r`, a nonpolar one's in `liquids1.b`, and `liquidForces` reads
  r − b. `liquidsgpu` has no oil-polarity scene (its oil-like bottle, silicone, lays soap and
  repel), so the measure is `npm run regrid` line 7: an oil's drop (−0.9) keeps over nine tenths
  of its sign through five thin-gap steps, where every carry floored all of it to zero. An
  open-plate scene of two bottles of opposite polarity against the stand-in is still owed.

## 15b. A tool's push lasts one step (why Blow and Finger barely move anything)

- ~~**15b-blow.**~~ **Shipped** (`pq-hands`): on a thin gap (`airsFilm`), `blowWind` lays `breathDimple` via `pressBowl` and never runs `blowAir`, `blowOil`, or `blowDye`; `blowPhase` skips `carryPhase` whenever `airsFilm` is true (`npm run straw` 11/11).
- ~~**15b-remote.**~~ **Shipped** (`pq-hands`): remote and pointer-rate Finger moves
  carry per-step velocity smoothly across solver steps between events until the next
  event or stop (`src/lib/remoteHands.ts`: `holdRemoteFinger`, `smoothPointerFinger`,
  `stepRemoteHands`).

## 15g. Blow as air on a thin film, not a carry (replaces 15c's shortcut)

- ~~**15g-2 The jet's dimple.**~~ **Shipped** (`pq-hands`): on a thin gap (`airsFilm`),
  `blowWind` presses `breathDimple` (`breathPressure`) into the gap field via `pressBowl`
  without calling `blowAir`, `blowOil`, or `blowDye`, and `blowPhase` skips `carryPhase`
  whenever `airsFilm` is true (`npm run straw` 11/11).
- ~~**15g-9 The press and stir on every pointer event, for the tools that still take them.**~~
  **Shipped** (`pq-hands`): removed `stirAlongMove` from `src/sim/tools.ts` and `src/engine/pointer.ts` (`0` pressed hand cells on dragged `spray`/`streak`; `node scripts/bottles.mjs` 45/45).

## 15e. The liquids' own forces on the GPU plate

- ~~**15e-6. A remote Finger is half as strong as the mouse's.**~~ **Shipped** (`pq-hands`):
  `holdRemoteFinger` (`src/lib/remoteHands.ts`) uses `Math.min(0.25, 0.09 * amt)`, matching
  the mouse.
- ~~**15e-7. A remote Blow never makes a straw bubble.**~~ **Shipped** (`pq-hands`):
  `RemoteControl.tsx` keeps resending held `blow` every 50 ms and `holdRemoteBlow` /
  `stepRemoteHands` (`src/lib/remoteHands.ts`) run `blowStep`/`blowHeld` +
  `bubbles.blow(..., strawFlow(amt))` after `BLOW_DIR_HOLD_MS` / `BLOW_STRAW_FRAMES`.
- ~~**15e-2. Where they act, the liquids' passes are about a fifth of the stand-in's.**~~ —
  **Shipped 2026-11-28.** `stepLiquids` passes the step's real seconds (`magnetSeconds`, 1/60 s)
  to `soapThin` (`A.a.x`) and `liquidForces` (`A.b.w`) in place of Speed's `S.dt`. Soap's
  thinning in `liquidpush` rose from 8.24% / 8.26% to 30.65% / 30.72% (9/9 passed); in
  `liquidsgpu`, soap at 0.5 s rose from 0.107 to 0.291 (2 s: 0.456 against 0.456), silicone
  from 0.383 to 0.827 (17.3% left), and milk's spread tightening to 0.969 (all four `15e-2`
  and three `15e-4` lines now pass and are ready to come out of `OWED`).
- ~~**15e-14. A thin gap reads the magnet's, the maze's and the mix's forces against a
  different drag when nothing else is a body force that step (found with 15e-10).**~~ —
  **Shipped 2026-11-28.** `hsMid` is kept whenever `liquidDriveOn`, `magnetOn`, `mazeFlow`,
  `mixOn`, `thinBody` or `phaseCapOn` ran, and the stale comment above `thinBody` now names
  every body force between `'thin gap keep'` and `'thin gap mid'`. On a thick look (Thickness
  0.8) a ferrofluid pool's speed toward the magnet reads `6.701e-5` still and `6.701e-5` rocked
  (`1.000×`; `11.22×` jump on a control without `magnetOn`/`phaseCapOn` in `hsMid`); permanent
  harness line owed.
- **15e-9. Two lab checks at once share one bundle.** — **Shipped** 2026-12-18, #1723 (`docs/plan/log/2026-12/18-15e-9-labbundle.md`). `scripts/lab.mjs` writes the plain
  lab's page to one file in `node_modules/.cache` for every run, so two lab checks started
  together (`npm run quick` runs them side by side) can load a bundle the other is writing.
  Name the file per run (the process id), or build once before the runs start.
- **15e-5. Soap and silicone erase the dye they should push (both plates).** — **Shipped** 2026-12-22, #1993 (`docs/plan/log/2026-12/22-38c-2-one-soap.md`). What clears
  soap's spot is the multiply on the dye under it (the CPU's `mul`; the GPU's `deltaDye`,
  `soap² · 0.22 · dt · 60` a fold), "the film it broke thinning": of the dye that leaves
  the spot none is still on the plate, on either plate. The push is there and does
  nothing: liquidForces adds −MARANGONI·∇soap to the depth-mean velocity, a pure gradient,
  which the plate's projection takes away whole. With liquidForces made a no-op every soap
  and silicone reading stays as it was (89.0%, 71.6%, 61.3%); with the multiply made 1 the
  spot keeps all its dye, and so it does with the multiply off and the fold at 1/60 s
  (99.8%, 98.7%). The plate already knows this: `marangoniFlux`'s comment (wgsl/fluid.ts)
  records the same gradient deleted whole for the mix's soap, which since moves what rides
  the surface away from the soap in flux form (u = −k∇Γ, nothing made or lost), every
  step by the step's seconds. But a bottle's soap reaches the mix only when Surfactant Flow
  is over 0.001 (onDeposit), 0 in the defaults. So: a soap or silicone bottle's soap goes
  into the mix and moves the surface by marangoniFlux; liquidForces' soap term and the
  dye's multiply are deleted; and the GPU's liquid fields, which never fade (liquidPhase.ts
  fades soap over 6 s), stop erasing for as long as soap sits. Left for the owner: what
  Surfactant Flow means once every poured soap moves the surface (today it is the pull's
  strength, and at 0 a bottle of soap would move nothing). *Measure:* liquidsgpu's
  "moves the dye rather than erasing it" lines, over half of what left still on the plate.
  This is 18d's "soap into the surfactant field" for the GPU's liquid fields; the σ(Γ)
  law itself stays 18d's.
  - 2026-12-22, #1993: `soapThin` is removed and `liquidForces`'s soap term is gone. On `npm run liquidsgpu`, the four `15e-5` owed lines now print `passes now` only because `surfactantFlow` is 0 and dye stays put (`0.938` / `0.930` from tiny float drift, not soap motion). What `Surfactant Flow` should mean once every poured soap moves the surface at 0 was the owner's to decide; the answer is in the next note.
  - 2026-12-22, #1993: shipped by this carry. The four owed `15e-5` lines in `scripts/liquidsgpu.mjs` gate now: soap and silicone push their dye out of the spot through the real Marangoni stage and keep every bit of it. The old lines read `liquids0.r` and an erasing of dye; they read `mix.g` and a 10× margin over the same pour with no bottle behind it (the control).
- **15e-11. The CPU's stand-aside copy of the first pour (found with 15e-1).** — **Shipped** 2026-12-22, #1937 (`docs/plan/log/2026-12/22-15e-11-cpu-stand-aside.md`).
  `FluidSimulation.stepLiquid` sets `gpuNative` only after its `active` test, so the first
  pour on a new solver lands in the CPU's copy too, which then never decays
  (`LiquidPhase.step` returns early), so `stepLiquid` runs its tilt and its species poll on
  every step until a Clear for a copy nobody reads. The fold it also asked for each step
  **shipped** with 14ab-11 (the step asks for no flush; `npm run frameuploads`). Left: set
  `gpuNative` before the pour can land and return from `stepLiquid` when the GPU has the
  liquids.
  - 2026-12-22, #1937: check owed for the lifecycle invariants above (`gpuNative` set at `attachGpu` and cleared at `detachGpu`/`dropGpu`, first pour leaves CPU `LiquidPhase` inactive and zeroed, `stepLiquid` skips `setTilt`/`apply`/`step`/`dirty`, and `speciesPoll` still polls on a thin gap with `pour` before and after a Clear).
  - 2026-12-22, #1937: `src/sim/fluidSimulation.ts` stayed inside its size ceiling.
- **15e-12. A heavy bottle's weight goes through the dish's open rim (found with 15e-10).** — **Shipped** 2026-12-22, #1937 (`docs/plan/log/2026-12/22-15e-12-heavy-bottle-weight.md`).
  `liquidDrive` lays w ρ g sinθ on every cell, as the colour's weight is laid (hsBody), and
  the thin solve holds the rim open (p = 0, where a press's liquid leaves). A drop in the
  middle is a Darcy dipole that closes inside the dish (`npm run liquidfall` reads it at
  1.04× Hele-Shaw's speed), but a drop that reaches the downhill rim on a steady tilt goes
  on out through it, where a clock glass's wall would hold it in a pool, and a plate mostly
  full of syrup would translate through the rim. The oil's lift met the same and was laid as
  the closed dish's circulation (27f-5: Ψ relaxed a few sweeps a step, ψ = 0 on the rim).
  Lay the liquids' weight the same way, one Ψ for the column's whole Δρ/ρ (the oil's share
  and the liquids' w together), which also retires the (1 − oil) guard `liquidDrive` keeps
  against counting the oil twice. *Measure:* `oillift`'s rim line for a heavy drop held
  against the downhill rim by a steady 6° tilt (keeps 98.5% over six readings), and
  `liquidfall` unchanged.
  - 2026-12-22, #1937: Retained `max(1 − oil − ph, 0)` in `liquidOf` because `scripts/liquidfall.mjs` check 5 pours an oil lens into both `mixT` and `liquids1.g` and requires it to rise once rather than twice, and `#1204` (`9x`/`9ac`) added `− ph` so ferrofluid buoyancy from `phaseTilt` is not double-counted.
  - 2026-12-22, #1937: `npm run liquidfall` waited over 15 minutes behind deploy run `51014296609` (`open` and `show` shards active, `tools` and `plate` queued) and was stopped per instructions. `npm run wgsl`, `npm run liquidfall`, `npm run oillift`, `npm run liquidpush`, `npm run draught`, and the heavy-drop-at-rim measurement remain to run once the Mac runner is free (or in CI / review).
  - 2026-12-22, #1937: Check owed: `oillift`'s rim line for a heavy drop held against the downhill rim by a steady 6° tilt (keeps 98.5% over six readings).

## 15g. Blow as air on a thin film, not a carry (replaces 15c's shortcut)

- **15g-8f A popped bubble's hole fills unevenly.** — **Shipped** 2026-12-26, #2382 (`docs/plan/log/2026-12/26-bubble-ring-refill.md`). The donor rule counts what comes into a cell
  with air at the least it can be (two rings deep), so where liquid runs through cells the air is
  leaving, a pop's hole fills to 0.6 of the pool in its middle and 1.09 a few cells out
  (`npm run bubbledye`'s pop, 128²), and a bubble put down whole leaves 4–6% in the cells round
  its middle, which `airShed` now hands to the rim, a correction rather than the carry getting it
  right. The fix is a donor that mixes what comes in at what it is: the cell's own same-substep
  balance solved across the ring, not bounded from below.
  Check written first: `npm run bubbleair` id `donor`, in a lab with airShed's call off: under
  0.02 left in a whole bubble of radius 0.05 and 0.08 (main 0.026, 0.040; with airShed 0.006,
  0.033), every cell within three radii 0.95–1.05 of the pool thirty steps after the pop (main
  0.68–1.08, 0.58–1.07; with airShed 0.60–1.09), and the airShed kernel gone.
  The same error is the owner's grey blotches on Oil & Water (38h-16b, 2026-12-07): a
  bubble shrinking as its air dissolves leaves its freed ring 3 to 15% short of the oil's
  colour; `npm run bubbleair` id `refill` asks the donor for that ring too.
  - 2026-12-25, #2332: (`bubbleair`'s owed `donor` lines): without `airShed` the bubble of radius 0.05 now leaves   0.0198 of the pool in its middle, under the 0.02 bar, so that one line is held and no longer owed. The   0.08 one still leaves 0.033, and both holes are still uneven after a pop (0.67 and 0.57 of the pool at   worst), so the rest stays owed.
  - 2026-12-26, #2382: Tried and not enough: two passes whatever the bubble (a pop at radius 0.08 left cells   at 0.948), and colour followed one cell a pass (eight passes, the same pop at 0.84).   `npm run splitcarry`'s "and cheaper" is a clock on the machine it runs on: in a cloud container   it is red on main too (1.13 there, 1.10 here, bar 0.95).
- **15g-8e Every carry of what the liquid holds takes the air.** — **Shipped** 2026-12-26, #2532 (`docs/plan/log/2026-12/26-15g-8e.md`). With 15g-8b the colour, the
  poured liquids, the oil's colour, the reaction and the species riding with the colour move per
  unit of liquid under a bubble; the species carried alone (`passes.ts`, A.a.y 0), the maze's own
  path and the oil's mix (`mixAdvectSub`) do not. So under a bubble with Oil Bodies a body's
  colour and its edge can part, and two setups `npm run thick` holds equal differ under air.
  Give each the same accounting (airLiquid takes any amount carry), with a lab case per carry.
  *The oil's mix shipped 2026-12-11* (`mixAdvectSubAir`, wgsl/fluid/airCarry.ts; 38h-19c's first
  half): the mix's upwind values take the colour's donor rule where a face has air, airGive
  before each substep on the colour's own arguments, airShed after. Left in a whole bubble's
  middle: 0.220 of the pool's oil (main) to -0.008, the amount kept to 0.000%.
  Check written first: `npm run bubbleair` ids `species`, `mix`, `maze` (no more left in a whole
  bubble's middle than the colour's own carry leaves there, 0.005 over it at most, today a bar of
  0.011; main 0.343 for the species alone, 0.203 for the oil's mix, 0.031 on the maze's path,
  which takes the air but has no airShed after it).
  - 2026-12-26, #2532: All three sub-cases in `npm run bubbleair` (`species`, `mix`, `maze`) now pass with no `--owed` entry; `press` (15g-8g) remains owed in `scripts/checks.json:4637`.
  - 2026-12-26, #2532: `npm run thick` fails its timing line on this Mac both before and after this change (`1 of 9 failed`): `origin/main` measured `0.85` of its own stage (`pair 16.183 ms`, `dye 8.524 ms`, `alone 8.979 ms`) and this branch measured `0.92` then `0.89` (`pair 17.788 / 15.756 ms`) against the default `0.75` `speciesShare` bar (`scripts/macbars.mjs:103` only sets a `0.95` override for `mbp`). Every physics and equality line passed identically (`4.17e-7` in colour, `3.58e-7` in species, `0.044`, `1.000`, `1.970`, `332.0`).
  - 2026-12-26, #2532: `npm run ouzo` failed line 12 (`15/16 checks passed`): `186 at 1.0% oil, a take of 0.131; ground 0` against `90 to 185` on a bubble-free Louche render (untouched by this change, since `this.airCarry` is false with no bubbles).
  - 2026-12-26, #2532: `stepGarden`'s and `cover.ts`'s `pouredShear` fall-back carries were updated identically (`argsAt` handed to `carrySubsteps`), though neither was verified against a live non-zero pool under a bubble in this run (`metalsalt` returned `0.000` in the scratch script's channel-0 read; `pouredShear` was not poured in the scratch script).
  - 2026-12-26, #2532: `src/gpu/fluid/passes.ts` is now 99.0 KB (under the 100 KB limit); `src/gpu/fluid.ts` was not modified.
- **15g-8g The app still presses the glass under every bubble.** — **Shipped** 2026-12-27, #2551 (`docs/plan/log/2026-12/27-15g-8g.md`). `LiquidVisualizer` lays a
  standing 'press' squish on each bubble's footprint "so the field flows round the bubbles". With
  the solve's air shut (15g-8d) the liquid goes round them by itself; the press is a shortcut that
  dents the gap under the air, a source the solve then has to answer. Measure the plate with and
  without it (`npm run holeline`, `bubbles`, the Mac's `tools`), and take it out if the flow round
  a bubble is the same. Measured (`npm run bubbleair`): in the lab the flow round a drifting
  bubble is the same with the app's press and without it to 0.09%, nothing runs through it
  either way, and the press dents the gap under it 0.0300 → 0.0273, so it goes; owed id `press`
  (no applySquish with the presser 'bubble' left in src/). Still the Mac's `bubbles`/`tools`. **Thin-gap half shipped** (PR #1288, 19ak-38d-2d): no squeeze under a pocket on a thin gap (it held the gap at the solver's floor and, beside the kick's pressed glass, blew the dye up on GitHub's Mac; `npm run bubblephysics` 15). The old plate keeps it until its own air carries the colour (15g-8c), so the owed `press` line stays owed.
  - 2026-12-26, #2382: Still owed in `npm run bubbleair` (`--owed=species,press`), as is the species' own line.
  - 2026-12-26, #2467: Still owed in `npm run bubbleair` (`--owed=species,press`), as is the species' own line.
  - 2026-12-27, #2551: On the old plate (`Thin Gap` off), `through` is nonzero and exceeds `round` (`2.779e-1` vs `1.445e-1` at 0.04, `2.860e-1` vs `1.528e-1` at 0.08 without the press; higher with it) because the projection pushes fluid outward as a source inside the bubble rather than shutting air mobility as the thin solve does. Colour inside remained `0.0000` in every run.
