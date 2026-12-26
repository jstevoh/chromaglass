# Archive: 9. Ferrofluid after the references

The closed items of [`docs/plan/09-ferrofluid.md`](../09-ferrofluid.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- **9b. Maze detail**, shipped in #167: Maze Detail (0 to 1) divides `MAZE_PERIOD` by up to three, Ferro Maze at 0.5 (`npm run maze`). Whether it now matches the reference is for the Mac. Story in `docs/plan-shipped.md` §9b (moved 2026-10-29, 19m-2).
- **9w. Carry the ferrofluid across a new solver** (**shipped**): the old solver copies the ferrofluid, the mix and the reactions on the GPU before it goes (`handOver`/`takeOver` in `gpu/fluid.ts`; `npm run regrid`, `npm run magnet` check 8 on the Mac). Not carried: Oil Bodies' share of the dye, the glass's press, the particles, and 20b's clear film (#259; to be carried the same way). Not checked anywhere yet: that the app keeps the carry until the new solver's first readback, so an out-of-memory retry after a climb gets it, and that after a lost device the app's next solver refuses the old carry and lays the look's ferrofluid as before (the lab checks only a second device's refusal). Story in `docs/plan-shipped.md` §9w (moved 2026-10-29, 19m-2).
- ~~**9ae. The ferrofluid rounds at the step rate, not in seconds**~~ **shipped** (#932,
  `npm run ferrorest` 6/6). `phaseCHPlan` (`src/gpu/fluid/phase.ts`) paces Cahn–Hilliard by
  `seconds / dx²` under the explicit limit, and `phaseCapillary` (`phaseForces.ts`) drives
  two-phase Hele-Shaw Darcy rounding on `thinGap` at `σ = (ρ_ff − ρ_w) g l_c²` on Paterson's
  `2(μ_in + μ_out)R³/(b²σ)` timescale (`1.62 s` at 256²/60, `1.74 s` at 256²/30, `1.58 s`
  at 384²/60 vs `1.93 s`). 38e points here. (38v, from RS-23.)
- **9t-2. No pull under the film (shipped, #662, with 38k-7).** The plate's pull
  acts under the standing film's window on each cell's own share. Story in
  `docs/plan-shipped.md` §9t-2 + 38k-7. Landed 2026-11-28 (thread "Re-measure the
  ferrofluid pair") with three checks re-read at the real 2 mm gap on the owner's Mac:
  `standing`'s spacing bar now from the film's own fastest-growing wavelength (0.49 of
  the pitch at the Magnet's G 3.0) and asked to widen as the domes merge; `ferrohold`'s
  compression differential reads the body, as its absolute bar does, since a cone's
  core is past three quarters with or without the pass; `ferropour`'s ring arm is a
  plate by its pour and its mass, not by how much stays black once its drops stand up.
- **9e-2. A dome's top light is a light the size of the sky** (**shipped** 2026-11-28, `npm run ringlight`, `npm run spikes` line 3b; judging §157) (S; Medium). The white dot
  `plate.ts` draws on each dome (the top light, beside the key's glint) is full where the
  surface's lean is under 0.1 and fades out by 0.35: the reflection of an overhead light
  about 75° across in the water, at a reflectance of 0.9, where a black gloss under water
  reflects 0.45% (`ferroDrop.ts`, N_FERRO / N_WATER). At the real onset the domes are flat
  crests on a heap and the dot covers 27% of the ferrofluid past 1.5 full: the ridges draw
  silver, not black with a point (`/mnt/project-files/ferro-spikes-9e1/ring-light-before-after.png`).
  A ring light round a macro lens (12 cm across at 30 cm, 4.2° of normal tilt in the water,
  lean 0.074) drawn at the same brightness (full under 0.074, out by 0.11) covers 8%, and the
  ridges go black with white lines along their crests and points on their peaks, as the
  references. Cloud lab: spikes line 3 reads 11 lit against 2.0 at the feet with it. A look
  change: film it on the Mac for the owner (Magnet Garden, Ferro Paint) before it ships, and
  run `ferrodrop`, `domes`, `ferrolook` and `spikes` with it.
  **Built 2026-11-28** (thread "Add the ring-light top light to ferrofluid",
  `gpu/wgsl/ringLight.ts`): a ring of LEDs 12 cm across round a 6.5 cm lens barrel at 30 cm,
  through the water, reflects up the axis at leans 0.0405 to 0.0740 (traced, `npm run ringlight`);
  inside that the surface shows the lens, black. Each pixel takes the share of its own normals
  (spread by the layer's curvature over the pixel's width) that land on the annulus, the
  pupil's circle overlap again, clipped at 2.5x as a ring's catchlight clips. Cloud lab, the
  spikes check's heap: 17.1% of the 4063 heap pixels past 182 with the sky-sized light, 5.4%
  with the ring (bar 8.5%); line 3 reads 10 lit tops against 1.5 at their feet (was 11
  against 2.5). The owner judges it on the Mac (judging §157).
- **9e-1. The magnet's domes come up short on some Mac runs** (**shipped** 2026-11-28: the Mac on Metal read line 3 10 of 10 lit against 1.0 at the feet, 7/7, and the quarantine came out with 9e-2's PR) (S; Medium). `npm run spikes`
  on main's deploy of 2026-11-22 (f825ee6b, WebGPU plate shard): "held close under a pool,
  the magnet parts it into domes" read 21 domes in 7 pieces (the bar wants 8 pieces), and "the
  plate lights a point on the domes" 7 of the 21 lit (it wants 8, and half). Deploys 869 and
  872 read 28 domes and 16 pieces; 871 (2026-11-21, before #932's Cahn–Hilliard pacing) read
  21 and 6, so it predates #932 but now repeats. Find whether the pool parts later on a busy
  runner (the check's settle counted in frames or in seconds), or whether the Rosensweig
  wavelength the solver resolves sits near the grid's pitch so a pool either breaks into
  pieces or stays joined by thin necks. Don't lower the bar: those two lines are quarantined on
  PRs and main's deploys 2026-11-22 to 2026-12-06 (19ak-18); the fix takes them out.
  At the real onset (9t-2 + 38k-7, 2026-11-28, Mac at b9595e82) the first line passes and
  the lighting line reads 8 of 8 domes lit against 3.0 bright points half a pitch off (the
  bar wants three times as many; main read 16 of 27 against 0.5): the pool now gathers
  into a heap and stands 8 full domes in 4 pieces where main stood 27 in 18, so the few
  domes leave the off-pitch control with a third of their points. The lighting line's
  control wants a ratio over domes of this size (the off-pitch points per dome, not a
  count), read from the optics, before the quarantine ends.
  **Control rebuilt 2026-11-28** (thread "Fix the ferrofluid spikes lighting check"): the
  control is each dome's foot, half the domes' own measured spacing off its top, the two
  ways it falls away fastest (across its crest, from the top's Hessian), and at least half
  those feet must lie over ferrofluid so it reads something. Measured in the cloud lab at the
  real onset (12 domes, 0.0297 apart, 0.74 pitch): of the old control's 13 lit places, 2 were
  the next dome's top and 8 the crest of the ridge joining two domes, which real optics
  lights along its length (9e-2); the new control reads 2.5 against 11 lit tops (bar 3x).
  Same bar, same detector. The line comes out of quarantine when the Mac agrees.
- ~~**9z. The dye at its own grid across a new solver.**~~ (**done** 2026-11-28) `handOver`
  and `takeOver` (`src/gpu/fluid/inputs.ts`, `src/gpu/fluid/constants.ts`, `src/gpu/fluid.ts`)
  now carry `dye` (`carryArea`) and `vel` (`carryArea` + `project` + copy to `velForced`) on
  the GPU at each solver's native resolution, zeroing CPU dye/flow arrays via
  `clearCarriedArrays` (`src/sim/solverLay.ts`) unless the solver fell back to the CPU (`dropGpu`).
  Measured across `384² → 256² → 384²`: `dyeSum` `18266 → 18266` (exact), `ke` `294.10 → 293.20`
  (`maxDiv` `0.00386`), 1-cell dye thread peak `3.4947 → 2.8299`, and `npm run regrid` `7/7`.
- ~~**9g. Domes at the lab's grid.**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2). On 256² a spike's pitch is ten cells and a dome is
  four or five across, so much of each is edge and grey. The app runs 384² and up
  where they are sharper; the Mac should judge whether 256 (the software rung and
  some phones) needs a coarser pitch.
- **9ac. The ferrofluid is weightless when the plate tips or stands (shipped, 2026-12-05)** (S; Medium).
  `FERRO_FALL` / `phaseTiltDrive` (`fluid/phase.ts`) and `phaseForce` `A.a.w < 0` (`phaseForces.ts`,
  with `oilC * (1 - share)` in `thinGap.ts` and `max(1 - oil - ph, 0)` in `liquidDrive`) add EFH1
  buoyancy (`+210 kg/m³` in water, `+330` in 0.88 oil): tipped 5° it slides at `0.7628 cm/s` in water
  (`0.899×` dynamic formula) and `0.2272 cm/s` in `0.45` oil (`1.04–1.08×`), moves `-6.8 cm` on a
  standing plate, and under magnet + upright gravity holds the upper pool (`1995`) while the lower (`529`)
  slides downhill and necks off (`minNeck 0`). Check owed in `scripts/`. (38v, from RS-22.)

- **9ad. The domes rise on |B|, not on its normal part (shipped, 2026-12-05)** (S–M). `lift()` in
  `wgsl/standing.ts` and `spikesClose()` in `shared.ts` read `|B_z|` (`magnetsVec`), with `sin²θ`-weighted
  Cowley–Rosensweig tangential stiffening `1/(2(1+χ₀))` from `|B_xy|`, while Kelvin pull keeps `∇|B|²`.
  At `h = 0.08, r = 0.05, str = 0.9`, `12` domes stand inside the rim (`peak 4.61`) and `0` (`ringPeak 0.40`,
  `0` cells `> 1.2`) in the flat-field ring outside. Check owed in `scripts/`. (38v, from RS-20.)
- ~~**9j. Spikes that follow the music.**~~ **Shipped** with `9af` (`magnet-garden` and `ferro-paint` route `kickHit` through `magnetStrength` cords; height correlation check owed, `41-specs-sound-plates-fluids.md`).

Open, from building 9i:

- ~~**9af. The magnet's strength and walk ride the music outside the cords**~~ (**shipped**; `check owed`).
  Removed `mazeKickRef`, audio `energy` scaling on `magnetWalk`, and `magnetPulse` outside cords in `LiquidVisualizer.tsx` (`magnetFor`) and `engine/clocks.ts`; `magnet-garden` and `ferro-paint` now route kicks/levels through `magnetStrength`, `ferroLabyrinth`, and `magnetWalk` cords (`presets.ts`). `Check owed:` automated silence-vs-music magnet invariance and spike-height correlation tests. (38v, from RS-44.)
- **9p. What `npm run fingers` does not measure.** — **Shipped** 2026-12-22, #1995 (`docs/plan/log/2026-12/22-owed-check-lines-h.md`). The magnet between no spikes
  and full (a low Tool Amount, or a Ferrofluid Scale that holds it higher),
  where the push ramps in; and a maze look's labyrinth far from the hand while
  the hand is held: the hand's share (spikesClose) is one number for the plate,
  so the push leaves the far labyrinth's separation too, and it rests on the
  maze's flow alone there.
  - 2026-12-22, #1937: `phaseMu` (`src/gpu/wgsl/fluid/labyrinth.ts`) computes `close = spikesClose(A.a)` once per workgroup, so while the hand magnet is held, `outVal.y = local + repel * (1.0 - close) * step(1e-6, A.b.z)` removes `repel` from `phaseCH` across the entire plate, including the uniform coil's `A.b.z` share far from the hand. On `N = 384` for the `HAND` magnet (`strength = 0.9`, `height = 0.135`, `radius = 0.05`, `coilChi = 0.45`, `period = 0.045`): `|Bz|` drops to `0.0198` at `r = 0.18` and `0.0066` at `r = 0.25` (`lc(Bz) = 0`), inside `fingers.mjs`'s measurement rings (`edge0 ≈ 0.165` + `[0.06, 0.09, 0.12, 0.15]`), whereas `sat` stays `0.7596` at `r = 0.25`, `0.5889` at `r = 0.30`, and `0.0959` at `r = 0.50` (`lc(|B|) = 0.998` at `r = 0.25`, `0.138` at `r = 0.30`, `0` at `r = 0.35+`). Replacing `close` with local `smoothstep(SPIKE_ONSET, SPIKE_FULL, |Bz|)` would therefore push `repel` back into `phaseCH` diffusion in the finger zone. At `Maze Detail = 0`, `wellNeed` peaks at `0.66 < baseWell = 1.0`, so only `.g`'s `repel` term changes at default Detail.
  - 2026-12-22, #1937: `npm run fingers` on `origin/main` waited >15 min behind `runnerhold.mjs` (`reelreader-mac-2` run `51002175477`, then deploy `51003183771` on `owner-mac`, tools shard) and was stopped per the 15-minute wait limit. No GPU shader edit was made without GPU measurement.
  - 2026-12-22, #2006: `phaseMu` (`src/gpu/wgsl/fluid/labyrinth.ts`) computes `close = spikesClose(A.a)` once per workgroup, so while the hand magnet is held, `outVal.y = local + repel * (1.0 - close) * step(1e-6, A.b.z)` removes `repel` from `phaseCH` across the entire plate, including the uniform coil's `A.b.z` share far from the hand. On `N = 384` for the `HAND` magnet (`strength = 0.9`, `height = 0.135`, `radius = 0.05`, `coilChi = 0.45`, `period = 0.045`): `|Bz|` drops to `0.0198` at `r = 0.18` and `0.0066` at `r = 0.25` (`lc(Bz) = 0`), inside `fingers.mjs`'s measurement rings (`edge0 ≈ 0.165` + `[0.06, 0.09, 0.12, 0.15]`), whereas `sat` stays `0.7596` at `r = 0.25`, `0.5889` at `r = 0.30`, and `0.0959` at `r = 0.50` (`lc(|B|) = 0.998` at `r = 0.25`, `0.138` at `r = 0.30`, `0` at `r = 0.35+`). Replacing `close` with local `smoothstep(SPIKE_ONSET, SPIKE_FULL, |Bz|)` would therefore push `repel` back into `phaseCH` diffusion in the finger zone. At `Maze Detail = 0`, `wellNeed` peaks at `0.66 < baseWell = 1.0`, so only `.g`'s `repel` term changes at default Detail.
  - 2026-12-22, #2006: `npm run fingers` on `origin/main` waited >15 min behind `runnerhold.mjs` (`reelreader-mac-2` run `51002175477`, then deploy `51003183771` on `owner-mac`, tools shard) and was stopped per the 15-minute wait limit. No GPU shader edit was made without GPU measurement.
  - 2026-12-22, #1995: the check half is written (ramp line plus the owed far line); the far fix is the open   part, above, and its needs file is gone because it is buildable work, not a wait.
- **9h. Thick walls in Ferro Paint and the maze.** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-9h-thickwalls.md`). The references' ferrofluid walls
  between dye cells are thin and even; ours still thicken where the maze coarsens.
  - 2026-12-25, #2332: the far control is read on Metal and passes on its moved bar. Line 1 waits on the owner's answer in `docs/plan/needs/9h-fingers-bars.md`; the stills are on the 9h film page.
  - 2026-12-25, #2341: line 1's bar is answered and moved. Nothing of 9h waits on the owner now.
  - 2026-12-25, #2332: check moves owed for `scripts/fingers.mjs` (`free.end.width > 0.02` pins `main`'s coarsened 16-cell walls on 384² where a physical 16-cell labyrinth's half-period is `0.0164` raw `2A/P`; `0.8 * SPIKE_ONSET` rim fingers and `+0.06` ring count under full coil) and `scripts/spikes.mjs` (dome/foot counts with `ferroLabyrinth: 0.58` under sharp-interface `α`).
  - 2026-12-25, #2332: `npm run spikes` reads 7 of 7 on the real GPU with the walls, so the `scripts/spikes.mjs` move the line above expected is not owed.
  - 2026-12-25, #2332: the far control's width bars in `scripts/fingers.mjs` moved on the owner's answer (2026-12-25) from 0.02 to 0.06 of the plate to 0.25 to 0.75 of the wavelength; with them `fingers` is expected at 6 of 7 on Metal with the walls, red on line 1 alone. One Metal run on the new bar is owed.
  - 2026-12-25, #2332: #2200 is not carried and stays open. By its own numbers it takes two registered plate   checks red, `npm run spikes` to 4/7 and `npm run fingers -- --owed=far` to 4/7, and it owes   check moves in `scripts/spikes.mjs` and `scripts/fingers.mjs` that are a judgement, not a   re-pin: under the full coil field the control below the spike onset grows rim fingers (5 where   the line asks none) and the dome and lit-foot counts change. Its `thickwalls`, `ferrolook`,   `maze`, `domes` and `ferropour` readings were also taken before its last edit   (`MAZE_UNIFORM` 0.45 to 1). What it waits on is in `docs/plan/needs/9h-spikes-fingers-checks.md`.

- **9aa. The maze is two to three times coarser than its period, and leaves a haze** — **Shipped** 2026-12-25, #2379 (`docs/plan/log/2026-12/25-9aa-ferro-haze.md`).
  (measured 2026-10-04, building 4a-clock). Ferro Maze, Ferro Paint and Magnet Garden
  in the Mac gallery are fat black blobs with a brown haze round them, where the
  references are dense thin stripes on clean white. The lab reproduces it (256², Ferro
  Maze's settings and pour, Thin Gap on; with it off the same): after 900 steps the
  domains are about 30 cells wide where the period asked is 12, and the black (cells
  past half full) falls from 21% to 15% of the plate as ferrofluid leaks into a film
  under half full, the haze (9d's "ghost smears"). Tried, each 600 steps, none of them
  a fix on its own:
  - the field coil at full strength under the whole plate (MAZE_UNIFORM 0.45 → 1):
    the same blobs, and the leak faster (black 21% → 11.5%);
  - the double well steepened everywhere, not only under the hand (phaseMu's
    `wellNeed`): the leak slowed (black 17.7% kept, against 15.4%), the blobs stayed;
  - MAZE_GAIN ×4 (the maze's Darcy flow): droplets, and the leak faster (12.5%);
  - the dipoles' repulsion nearly unscreened (m² from 0.16 k*² to 0.005 k*²), which is
    the real physics: parallel dipoles in a thin layer repel at long range, and a
    screening shorter than a pool lets a pool sit as a pool. **The haze went entirely
    and the black stayed at 17.8%**, but at that fill the domains became separate dots
    (with the repulsion ×4 and ×16, smaller dots). Ohta–Kawasaki's dots are right for
    a fifth of the plate: a labyrinth needs about half (Magnetic Pattern I's disc is
    half black).
  So the next step is both: the long-range repulsion, and a pour that fills the
  maze's region to about half (a disc for Ferro Maze, as the reference), with the
  period then set by the sharp-interface balance and not the linear one (the dots
  came out about twice the asked period). Every ferrofluid check moves with it
  (`maze`, `fingers`, `domes`, `spikes`, `ferrodye`, `ferropour`), so it is its own PR
  in lane C after 9t. Probes in `/mnt/project-files/clock-ferro-looks/`.
  - 2026-12-25, #2332: measuring `ferro-paint` (`scripts/ferrofront.mjs`, `N = 128`, 40 steps) shows `51.4%` of the plate sits at `phase = 0.12–0.50` (`46–191 um`) and only `6.0%` below `0.01`. Under real EFH1 Beer-Lambert that leak absorbs almost all dye light (`ferrofront` dye luminance `0.28 -> 0.02`, colourfulness `132 -> 24`), whereas `Magnet Garden`'s ground stayed `0.23` and `npm run domes` stayed `4/4` (`gaps 99%`).
  - 2026-12-25, #2332: PR 2274 draws a thin film of ferrofluid at its true darkness, so the haze the maze leaves over the dish now darkens it. The glass between the fingers fell from 42% to 9% at that commit alone, and the film counts as fingers on the first circle with no magnet at all (9 on main). The haze is the thing to remove; the check is right to be red.
  - 2026-12-25, #2341: `npm run fingers` stays red on main on line 3 (the dish lit between the fingers) until the haze is gone.

- **9r. The Finger's carry searches when it need not.** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-9r-carryskip.md`). `phaseCarry` gathers each
  cell's share from every cell within the hop, which only a puff (straight out)
  needs; along a stroke exactly one cell can land on each, and could be read
  directly as `mixCarry` does. The remote's widest directed Blow at 512² is about
  4000 reads a cell over 28 000 cells. Worth doing if a Mac frame-time reading
  under a held Blow shows it.
  - 2026-12-25, #2332: `scripts/carryskip.mjs` is not yet registered in `scripts/checks.json` because the   gather-loop reference baseline (`512²` with `R = 31`) has not yet been timed on SwiftShader.   Time `npm run carryskip -- --software` before placing it in a `lab` shard or `plate`.

- **9ag. The ferrofluid looks lit from the front, in the photos' colours** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-9ag-front-lit.md`). (S-M). Held
  against the owner's photos (2026-11-12, the looks-against-references read), Ferro Paint
  reads luminance 0.14 against 0.56 and colourfulness 62 against 129, all warm, where
  Colored I and II run blue to orange with bright dye between glossy black channels; Magnet
  Garden is dark on dark gold (0.15) where the labyrinth photo is black on near-white (0.74).
  38d-1 set the maze's period and left the light: a lamp from above (the dish's reflection, 38h)
  and the looks' dye contracts. Measure with `npm run watch -- <take> --vs <ref>`.
  - 2026-12-21, #1937: Checked `origin/main` (`d473522cc`) and open PRs: `9ag` has not shipped and no open PR touches it (`#1419` / `18l-5` dropped Magnet Garden's `transmission: 0.5` pin and noted `9ag` still tracks the front-lit colour/luminance pass). On `origin/main`, `public/looks/ferro-paint.webp` measures `Y=0.152`, `Y(non-black)=0.226`, `colourfulness=64.1`, `dark%=34.4` (matching `9ag`'s `0.14` / `62`), and `public/looks/magnet-garden.webp` measures `Y=0.312`, `Y(non-black)=0.405`, `colourfulness=120.7`, `dark%=23.4`. In `src/presets.ts`, `magnet-garden` has `ledColor: '#1a1408'` and `lampGround` unset (`0`), while `ferro-paint` has `ledColor: '#fff6e6'` and `lampGround` unset (`0`); because `phaseDisplace: 1` packs dye along the black edges, `lightThrough` on `lampGround: 0` darkens the packed dye over `#fff6e6` into deep red-brown. In `src/presetPlate.ts`, `ferro-paint` uses warm neighbours `[0, 17, 21, 2, 20]` (changed by `28i-7` before real dye mixing landed), and `magnet-garden` uses `[17, 1, 0]`; `docs/plan/28-preset-palettes-2.md` (`28i-7i`) also tracks Ferro Paint photographing dim. `scripts/ferrolook.mjs` pins its own `LOOK` (`ledColor: '#1a1408'`), while `scripts/domes.mjs` and `scripts/spikes.mjs` render `lab.look('magnet-garden').settings` directly — so any preset lighting or dye change must be verified against `spikes`, `domes`, and `lampjudge` on the Mac GPU.
  - 2026-12-21, #2006: Checked `origin/main` (`d473522cc`) and open PRs: `9ag` has not shipped and no open PR touches it (`#1419` / `18l-5` dropped Magnet Garden's `transmission: 0.5` pin and noted `9ag` still tracks the front-lit colour/luminance pass). On `origin/main`, `public/looks/ferro-paint.webp` measures `Y=0.152`, `Y(non-black)=0.226`, `colourfulness=64.1`, `dark%=34.4` (matching `9ag`'s `0.14` / `62`), and `public/looks/magnet-garden.webp` measures `Y=0.312`, `Y(non-black)=0.405`, `colourfulness=120.7`, `dark%=23.4`. In `src/presets.ts`, `magnet-garden` has `ledColor: '#1a1408'` and `lampGround` unset (`0`), while `ferro-paint` has `ledColor: '#fff6e6'` and `lampGround` unset (`0`); because `phaseDisplace: 1` packs dye along the black edges, `lightThrough` on `lampGround: 0` darkens the packed dye over `#fff6e6` into deep red-brown. In `src/presetPlate.ts`, `ferro-paint` uses warm neighbours `[0, 17, 21, 2, 20]` (changed by `28i-7` before real dye mixing landed), and `magnet-garden` uses `[17, 1, 0]`; `docs/plan/28-preset-palettes-2.md` (`28i-7i`) also tracks Ferro Paint photographing dim. `scripts/ferrolook.mjs` pins its own `LOOK` (`ledColor: '#1a1408'`), while `scripts/domes.mjs` and `scripts/spikes.mjs` render `lab.look('magnet-garden').settings` directly — so any preset lighting or dye change must be verified against `spikes`, `domes`, and `lampjudge` on the Mac GPU.
  - 2026-12-21, #2097: Checked `origin/main` (`d473522cc`) and open PRs: `9ag` has not shipped and no open PR touches it (`#1419` / `18l-5` dropped Magnet Garden's `transmission: 0.5` pin and noted `9ag` still tracks the front-lit colour/luminance pass). On `origin/main`, `public/looks/ferro-paint.webp` measures `Y=0.152`, `Y(non-black)=0.226`, `colourfulness=64.1`, `dark%=34.4` (matching `9ag`'s `0.14` / `62`), and `public/looks/magnet-garden.webp` measures `Y=0.312`, `Y(non-black)=0.405`, `colourfulness=120.7`, `dark%=23.4`. In `src/presets.ts`, `magnet-garden` has `ledColor: '#1a1408'` and `lampGround` unset (`0`), while `ferro-paint` has `ledColor: '#fff6e6'` and `lampGround` unset (`0`); because `phaseDisplace: 1` packs dye along the black edges, `lightThrough` on `lampGround: 0` darkens the packed dye over `#fff6e6` into deep red-brown. In `src/presetPlate.ts`, `ferro-paint` uses warm neighbours `[0, 17, 21, 2, 20]` (changed by `28i-7` before real dye mixing landed), and `magnet-garden` uses `[17, 1, 0]`; `docs/plan/28-preset-palettes-2.md` (`28i-7i`) also tracks Ferro Paint photographing dim. `scripts/ferrolook.mjs` pins its own `LOOK` (`ledColor: '#1a1408'`), while `scripts/domes.mjs` and `scripts/spikes.mjs` render `lab.look('magnet-garden').settings` directly — so any preset lighting or dye change must be verified against `spikes`, `domes`, and `lampjudge` on the Mac GPU.
  - 2026-12-21, #2332: Checked `origin/main` (`d473522cc`) and open PRs: `9ag` has not shipped and no open PR touches it (`#1419` / `18l-5` dropped Magnet Garden's `transmission: 0.5` pin and noted `9ag` still tracks the front-lit colour/luminance pass). On `origin/main`, `public/looks/ferro-paint.webp` measures `Y=0.152`, `Y(non-black)=0.226`, `colourfulness=64.1`, `dark%=34.4` (matching `9ag`'s `0.14` / `62`), and `public/looks/magnet-garden.webp` measures `Y=0.312`, `Y(non-black)=0.405`, `colourfulness=120.7`, `dark%=23.4`. In `src/presets.ts`, `magnet-garden` has `ledColor: '#1a1408'` and `lampGround` unset (`0`), while `ferro-paint` has `ledColor: '#fff6e6'` and `lampGround` unset (`0`); because `phaseDisplace: 1` packs dye along the black edges, `lightThrough` on `lampGround: 0` darkens the packed dye over `#fff6e6` into deep red-brown. In `src/presetPlate.ts`, `ferro-paint` uses warm neighbours `[0, 17, 21, 2, 20]` (changed by `28i-7` before real dye mixing landed), and `magnet-garden` uses `[17, 1, 0]`; `docs/plan/28-preset-palettes-2.md` (`28i-7i`) also tracks Ferro Paint photographing dim. `scripts/ferrolook.mjs` pins its own `LOOK` (`ledColor: '#1a1408'`), while `scripts/domes.mjs` and `scripts/spikes.mjs` render `lab.look('magnet-garden').settings` directly — so any preset lighting or dye change must be verified against `spikes`, `domes`, and `lampjudge` on the Mac GPU.
  - 2026-12-25, #2332: Answered alongside **28i-7i** (on a 32×32 luminance-spread probe matching `landinglooks`'s metric, the updated Ferro Paint reads `67.4` against `28i-7i`'s bar of `20`, up from `13.9–16.6` on main). Before/after pictures dumped with `FERROFRONT_DUMP` and described in the PR; Mac film requested in `docs/plan/needs/9ag-front-lit-film.md`. Alternating warm/cool cells in Ferro Paint (`[0, 17, 21, 7, 9]` checkerboard) dropped colourfulness to `73–76` (failing `89`) because orange and blue mixed across every seam; splitting horizontally keeps colourfulness at `101`. At 200 steps in `ferrofront`'s `N=128` lab loop, both baseline and updated Ferro Paint show `phFilm = 0.63` (diffuse ferrofluid film between 0.12 and 0.5), reflecting the `N=128` phase spread past `STEPS = 40` rather than the dye seed or lighting. Pure Beer-Lambert with `scale = 1` and `ledColor: '#ffffff'` left both looks unchanged (`0.282` / `0.230`) because at densities `5.17–6.00` dye opacity is already saturated.
  - 2026-12-25, #2332: check on `main`. `lampGround: 1` alone makes both looks darker (whole picture 0.177 to   0.097 and 0.170 to 0.008), so that is not the way in; lighting the dye is enough, and the   ferrofluid stays black. Trading half the seed's reds for blues passes the hue line, which goes   against the warm neighbours of 28i-7, so 28i-7i is answered by the same build. `spikes`, `domes`,   `lampjudge` and `ferrolook` must hold.
