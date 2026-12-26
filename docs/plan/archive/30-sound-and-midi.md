# Archive: 30. Shaping the sound and the MIDI: what Imaginando's VS rig showed (2026-10-11)

The closed items of [`docs/plan/30-sound-and-midi.md`](../30-sound-and-midi.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## ~~30a. A sound cord has only a depth~~ (shipped 2026-10-26)

Shipped (`npm run soundcords`, 34/34 lines in `scripts/checks.json`). Story in
`docs/plan-shipped.md` §30a (moved 2026-10-29, 19m).

## ~~30b. The LFOs and envelopes are fixed~~ (shipped 2026-11-08)

Shipped (`npm run soundowed`, id `lfo` taken out of `--owed` in `scripts/checks.json`; `npm run shapes` 15/15). Story in `docs/plan-shipped.md` §30b.

## ~~48c. Bioluminescent trails: the water glows where it is sheared~~ (shipped 2026-11-21)

Shipped behind Glow, Glow Shear and Glow Recharge (`npm run glow` 15/15 on the lab's software
WebGPU). Story in `docs/plan-shipped.md` §48c; written here beside the cords because the music
plays it through them. Not yet seen on the Mac (`docs/judging.md` §145). Three shortcuts are
named in the code and each is an item:
- ~~**48c-5. A look made for the glow.**~~ (shipped 2026-11-27, `npm run glow`, `npm run plate`)
  Night Sea (src/presetsGlow.ts): dark water and a few drops of dye, the lamp off, Glow 1.4 at
  Glow Shear 20 (0.02 Pa in seawater, Latz's low end), the dish on a 30 Hz shaker at 0.03 g
  (a third of the water's 0.084 g threshold), Music Shake 0.15 on the bass and the kick on the glass. The owner judges
  it on the Mac (judging §145, step 6).
- ~~**48c-6. The music's shake lights the sea.**~~ (shipped 2026-11-27, `npm run glow` section 6)
  A Faraday wave is a flow inside the water, and its strain is what lights a shaken flask of
  dinoflagellates. The glow step reads the shaker's amplitude field (wgsl/glow.ts part 3): the
  linear wave's strain at every height of the 3 mm layer from its potential, the share of the
  depth past the threshold in closed form, and the floor's Stokes layer. Measured on the lab
  (2026-11-27): under the threshold dark (brightest 0, charge 1); at 1 g on 30 Hz the lattice
  lights (mean charge spent 0.62), cell by cell as a share worked out independently by sampling
  a thousand heights (r 1.000 over all 65,536 cells, means 0.840 and 0.840; the wave read upside
  down r −0.16); ten times the Glow Shear spends 0.018 against 0.62; the shaker off, dark in a
  second.

## ~~30c. The controller's pads play the liquid~~ (shipped 2026-11-27)

- **What was asked.** The owner, 2026-11-27, for the controller used before (the APC40
  mkII, its map found in the Mac app): "I want the pads to be reactive to momentary
  presses - splatter, presses, etc. can we also combine colors, liquids, and a tool into
  rows in various ways?", then "sliders and dials should make sense and be related to
  each other".
- **What shipped.** A pad is a hold (lib/padHits.ts): note-on starts it with the velocity
  as the squeeze, aftertouch (now parsed: poly and channel pressure) changes it, note-off
  ends it. Drip drips on (Tate's drop, the pace the squeeze over the viscosity through
  Poiseuille's tip), Pour pours (Torricelli or Poiseuille, the lesser), Spray mists (less
  as the Ohnesorge number grows), Splatter re-flicks as the brush empties, Streak climbs
  its lane, Press, Blow and Stir hold. A column is a lane on the wall. Four grid layouts
  (lib/padLayouts.ts: Looks, Tools × Colours, Liquids × Colours, Liquids × Tools), the
  third axis on Track Select, stepped by Bank ◀ ▶ or Settings → Controller, keeping every
  binding off the grid. The APC40's columns are strips (a knob and its fader on one
  subject), the device knobs each tool's Amount (the pads have no velocity), Shift the
  lamp and lens, the crossfader and cue encoder the tilt. `applyGesture` carries a pad's
  own liquid and size (`PlateGesture.liquid`, `gain`). The phone: Motion → Pads, the same
  three layouts through lib/padDoor.ts into the same holds. Check `npm run padhits`.
- **30c-6** **shipped** (S, found 2026-11-28 running the checks for 49c-2) `npm run switches` is red on main, 1119/1127: eight phone Pads lines (`phone-pads-pick-5` to `-7` among them) read "on lights against off 1.00:1 by fill" (`#101012` both ways), so a picked pad on the phone's Pads sheet does not look picked. Make the picked pad lit the way the desk's is. **Shipped:** the picked pad takes `LIT`, as the layout row above it does; `npm run switches` 1133/1133 (was 1119/1127), `npm run phone` 367/367.

## ~~48c. Bioluminescent trails: the water glows where it is sheared~~ (shipped 2026-11-21)

- ~~**48c-1. The plankton are spread evenly.**~~ (shipped 2026-11-28) Every cell of the plate's water holds the same
  population, so a stroke anywhere lights the same. A real bloom is patchy and is carried: a
  concentration field over the plate, carried and diffused with the water as the dye is,
  poured from a bottle (a "Plankton" liquid on the bench) and thinned where the water is
  flushed, would scale both the light and the charge. Its cost: one more field on the glow's
  256² grid and its carry.
- ~~**48c-2. The threshold is a shear rate at seawater's viscosity.**~~ (shipped 2026-11-28) The cells answer the
  stress on them (Latz et al. measure it in pascals), μ·S. The step compares the strain rate
  with Glow Shear as if every liquid were seawater (1 mPa·s), so a stroke through glycerine
  or syrup, which stresses the cells hundreds of times harder at the same rate, lights no
  more than water. The fix reads the local liquid's viscosity (the mix's, 18d-1) and
  compares the stress with a threshold in pascals.
- ~~**48c-3. The light is not filtered by the dye.**~~ (shipped 2026-11-28) The emission is added over the plate's
  colour, so a glow under a thick dye shows as brightly as one in bare water. Real light from
  the water passes through the dye on its way to the lens and is absorbed by it as the
  lamp's is (18b): attenuate it by the dye's absorbance over the path, Beer–Lambert, with
  the blue's own extinction per dye.
- ~~**48c-7. The wave's strain and the flow's are two, taken as the larger**~~ (shipped 2026-11-28) (S). The stroke's
  shear is the gap's (two glasses 2 mm apart) and the wave's the open layer's (48f's 3 mm of
  water with a free surface), and a cell's share is the larger of the two rather than one
  strain from both flows together. One geometry for both (the open dish's layer with the
  stroke's flow in it, or the wave in the gap, 48f-3) would let them add as one tensor.
- ~~**48c-8. The wave does not carry the plankton**~~ (shipped 2026-11-28) (S–M). A standing Faraday wave drives a
  steady streaming (Stokes drift and the boundary layers' own), which over seconds gathers
  floating matter under the lattice's nodes; the glow's state is carried by the plate's flow
  alone. Add the streaming velocity of the amplitude field to the carry, so a long bass note
  herds the bloom into the lattice.

## ~~30a. A sound cord has only a depth~~ (shipped 2026-10-26)

- ~~**30a-3. The plate at Beat Squeeze 0.8 stepped a quarter slower on the Mac runner from
  the first runs carrying #511 (found 2026-10-28, #541).**~~ (shipped 2026-12-05, the
  re-carry of #546.) **Shipped:** both halves of #546 on today's engine. The kick is held
  for the plate's next step: `PlateKick` (`src/lib/plateKick.ts`, as #546 left it) lives on
  the beat clock as `BeatClock.plate`, so a render's new clock (`resetStamps`) starts a new
  hold rather than reading a render's 2^20 ms as a stall; the step loop
  (`src/engine/frame/step.ts`) tells it the clock's kick with the song time and lead, asks it
  once a frame before its loop, and the area move, the accent, Plate Rock's lean, the press
  and the kick's air all read its answer (`kickNow`), the accent at the beat the kick was
  decided for (`meant`). `BandStrip` draws only while an IntersectionObserver says it is on
  screen, and only when the ear hands over a new reading. Checks: `npm run platekick`
  (logic, 14/14; six of its lines red on main), `npm run stripdraw` (browser: 0 draws off
  screen against 180 frames, 181 of 181 on screen; red on main), `npm run squeeze`'s new line
  "every kick reaches the plate on its next step, or is let go only in a stall" (the Mac's
  fifth shard: it needs the GPU, a cloud run steps too little to ask), `downbeat`'s accent
  wiring reads the hold (90/90). Not measured yet: whether the window at 0.8 is back near
  the window at 0 on the runner; read it on main's next fifth-shard run. The story below is
  as it stood. `npm run squeeze`'s fifth-shard
  log on 42 runs: the window at 0.8 read 220–309 steps in 12 s on every base without
  864b4e2 and 170–217 on every base with it, two of them before the governor (#474)
  merged; the window at 0 right after read the same throughout (208–354, then 302–359).
  One branch whose own diff did not move read 299 on f85afa6 and 210 on a24bf12. #541's
  timeline: warm, 241 steps at 0.8 against 326 at 0, the frames halving (about 25 a second
  against 50) while the squeeze is up. Not seen on the owner's M4 (360 steps in every
  window either side of #511, 2026-10-28). Nothing #511 changed is on the press's path
  that reading finds (`pressKick`, `KickRelease`, `flushDeltas`, the slosh dish's
  presses); its per-reading `spectrum` copy (`AudioFeatures.update`) and the patch bay's
  per-cord state are what it adds every frame. *Measure:* the squeeze's cost on the
  runner, a frame's CPU and GPU time with the squeeze up and down (`timestamp-query`), on
  7230f0c and on 864b4e2; then make the dear part cheaper, and the window at 0.8 back
  near the window at 0. #541 made the check's warm-up wait for the rate over three
  seconds of the page's clock (it took one second of the harness's, which ran long), so
  the window no longer opens on a plate still climbing; the bar is unchanged. With #541 in, #550's
  run on 2026-10-30 read 194 at 0.8 against 331 at 0 (bar 200), so the warm-up was not the cause;
  the quarter is, and the line stays red about half the time until it is found.
  **Built once, never landed (#546, branch `claude/project-thread-1sntph`, closed
  2026-11-07 with nothing in its place; found by the closed-PR sweep of 2026-11-29).** It
  found half the quarter: a kick is laid only on a frame's first solver step (`simStep ===
  0`, now in `src/engine/frame/step.ts`), so a frame that takes no step drops its kick
  without a word, and on the runner 16 of 41 kicks in the squeeze's window pressed. Its
  `src/lib/plateKick.ts` holds a kick, with the song time and lead it was decided at, until
  the next frame that steps, and lets it go after `KICK_OWED_MS` (a tenth of a second);
  its other half drew the patch bay's spectrum strips (`BandStrip`) only while on screen.
  Main still lays kicks on the first step only. *Re-carry:* its two checks first
  (`npm run platekick`, `npm run stripdraw`, both on the branch), red on main, then
  `plateKick.ts` as it stands and its `LiquidVisualizer.tsx` hunks ported to `step.ts`.

## 48f. Faraday waves: the music's shake stands up as a pattern (shipped 2026-11-21)

- **48f-3e. Night Sea's Strength back to real water's** (shipped 2026-12-10, PR #1433). The reel's
  Strength 6 (57-1) bent six times real water's light through the wrapped square's lattice, which the
  owner saw as a cross-hatch laid over the picture; at 1 it is as it was before 57-1, and its beat lock
  measured 0.22 against 0.24 (57-15). Back up once 48f-3 has a wall.

## ~~30a. A sound cord has only a depth~~ (shipped 2026-10-26)

- **30a-4. The patch bay re-renders about 65 times a second while it is off screen** — **Shipped** 2026-12-18, #1743 (`docs/plan/log/2026-12/18-30a-4-baycalm.md`).
  (Found by #546, 2026-10-30; carried 2026-12-05.) #546 counted about 2,500 DOM writes a
  second from the patch bay mounted off to the side of the desk, the same with and without
  #511's strips, so it is the bay's own React state changing every frame, not the strips.
  *Measure:* React's profiler (or a MutationObserver count, as `stripdraw` counts draws) on
  Bass Drop with the bay off screen, on main; then hold the bay's live readings in refs read
  by the strips and the meters, so its tree renders only when a cord changes.
  - 2026-12-18, #1743: Permanent `MutationObserver` check line in `scripts/stripdraw.mjs` or `scripts/renders.mjs` (and post-edit `stripdraw`, `phone`, and `scratch/measure-baycalm.mjs` run after Mac deploy `50401094472` clears) tracked in `docs/plan/needs/30a-4-baycalm-check.md`.

## ~~30c. The controller's pads play the liquid~~ (shipped 2026-11-27)

- **30c-1** — **Shipped** 2026-12-19, #1777 (`docs/plan/log/2026-12/19-30c-1-remotepads.md`). (S) The laptop remote's phone (useRemote, remoteProtocol) has no pads: the
  phone stage's Pads play the phone's own plate only. A `pad-hold` message, with its
  lift, would put the grid on the remote too.
  - 2026-12-19, #1777: `docs/plan/needs/30c-1-pad-hold-check.md` records the check line owed in `scripts/` for `pad-hold` press and release on the plate's side.

## 48f. Faraday waves: the music's shake stands up as a pattern (shipped 2026-11-21)

- **48f-11. Folds drawn as caustics** — **Shipped** 2026-12-22, #1937 (`docs/plan/log/2026-12/22-48f-11-folds-caustics.md`). (S). Where the waves are steep enough to fold the
  light (det(I + D′H) below nought) the plate draws dark (wgsl/plateFaraday.ts); a real
  caustic is the sum of the sheets that land there, brighter not darker. At Strength 4 the
  mean brightness falls 3.5% (`npm run faraday`), part the aperture's real loss and part
  this. Sum the folded sheets' light instead of zeroing it.
  - 2026-12-22, #1937: Node numerical verification against 8×8 supersampled ray tracing on a 90 Hz periodic wave: 2D square `kA = 0.35`, Strength 8 (46.9% folded, `kept = 1.0000`): old `mean = 1.0290`, `g255 = 0.4002`, `min = 0.00`, `rms = 1.682`; stretched B-spline `mean = 1.0000`, `g255 = 0.7021`, `min = 0.15`, `max = 13.52`, `rms = 0.104` (ground truth `g255 = 0.6954`, `min = 0.16`, `max = 14.30`). Realistic 12-mode `rmsSlope = 0.35`, Strength 4 (19.2% folded, `kept = 0.9466`): old `mean = 0.9937`, `g255 = 0.6497`, `min = 0.00`; new `mean = 0.9466` (exact `kept`), `g255 = 0.7890`, `min = 0.06`, `max = 9.93`. Mac GPU checks (`npm run wgsl`, `npm run faraday -- --part=draw`, `npm run leandisplay`) waited 15 minutes behind active Mac CI deploy/test runs and are left to run once idle. Check owed: add `FARADAY_CAUSTIC_WGSL` to `scripts/wgsl-entry.ts`, and add a folded-wave caustic assertion to `scripts/faraday.mjs`.

## ~~30c. The controller's pads play the liquid~~ (shipped 2026-11-27)

- **30c-5** — **Shipped** 2026-12-25, #2278 (`docs/plan/log/2026-12/25-apc40-projectors-layout.md`). (S) A layout that claims more than the grid (51h's projector layout wants the
  crossfader and the Activator, Solo and A|B rows): `isGridBinding` is one set for every
  layout; give each layout the sources it lays, so switching away gives them back.
