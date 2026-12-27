# 9. Ferrofluid after the references

**Partly shipped**: the edge and the two looks, the dye riding the ferrofluid, the magnet standing the pool up, fingers past the spikes, Blow and Finger on the ferrofluid, and the Magnet moving only the ferrofluid that is there. What is open is below. How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

`src/gpu/wgsl/plate.ts`, `src/presets.ts`, `src/presetPlate.ts`, `scripts/ferrolook.mjs`

The reference is Chemical Bouillon's ferrofluid films (frames in
`/mnt/project-files/ferrofluid-look/references/`): razor-sharp edges at any zoom, a fine
scale (fingers or cells about 1/60 of the frame, hundreds of them), thin black walls of
ferrofluid between packed cells of coloured dye, and wet gloss. Ferrofluid is the one
liquid here that *should* shine: a projected look has no speculars, because the light
comes through the liquid, but these films are lit from the front.

What watching the lab clips of Ferro Maze, Ferro Paint and Magnet Garden found
(`/mnt/project-files/ferrofluid-look/watch/`), in the order to fix them:

- **9d. Smaller faults.** A sub-half phase shows as brown ghost smears; Ferro Maze's
  white table clips (32 % of the frame blown); no visible pulse on the kick.

Open, from building 9e (in the order to do them):
  - 2026-12-25, #2332: #2199 is closed unmerged; its branch `antigravity/feed-9d-ferrofaults` keeps the draft   (the tighter labyrinth wall, the light-table filter, the meniscus roll-off, and the draft   harness `scripts/ferrofaults.mjs`). It was stopped at its time limit with `npm run spikes` at   5/7 and `npm run fingers` at 4/5, and its faults need a real GPU to judge. Start the next try   from that branch.
  - 2026-12-25, #2467: #2199 is closed unmerged; its branch `antigravity/feed-9d-ferrofaults` keeps the draft   (the tighter labyrinth wall, the light-table filter, the meniscus roll-off, and the draft   harness `scripts/ferrofaults.mjs`). It was stopped at its time limit with `npm run spikes` at   5/7 and `npm run fingers` at 4/5, and its faults need a real GPU to judge. Start the next try   from that branch.
- **9h-2** (S, open): `npm run fingers` is red on main on the real GPU and no run had said so. On Metal at `cf39f42` it reads 4 of 6: the hand's magnet draws 3 fingers on the +0.06 circle where the bar is 7 (3/18/13/3 on the four circles), and the black is drawn 15% where the bar is under 15%. `npm run culprit` finds the check in none of main's last 40 runs. With 9h's walls it reads 4 of 7: 0/9/16/6 with the hand's magnet and 5/0/0/0 under the spike onset, and the far control's floor `free.end.width > 0.02` sits above a true-wavelength wall (0.0164 at 384², 0.0180 measured). The owner moved the far floor on 2026-12-25 (see above); line 1 waits on the owner's answer (`docs/plan/needs/9h-fingers-bars.md`), and a still of each case, to say whether the fingers under the onset are the thin-gap labyrinth's own (the magnet's normal field raises the local Bond number in `mazePeriod`) or a fault, is owed with it.
  - 2026-12-25, #2332: with the walls alone the black is drawn 14%, under the 15% bar, so line 3 went green with 9h and line 1 is the one line left of the two. On main line 3 is red again for the other half of it, the dish lit 12% where the bar is over a third.
  - 2026-12-25, #2467: with the walls alone the black is drawn 14%, under the 15% bar, so line 3 went green with 9h and line 1 is the one line left of the two. On main line 3 is red again for the other half of it, the dish lit 12% where the bar is over a third.

- **9ab. Fingers thinner than the grid are drawn** (**shipped**): a strand under the half-full line is drawn by Beer–Lambert through its phase's thickness (`npm run fingers`). Judging §41. Open: the maze's haze (9aa) is under half full too and is drawn by the same rule, so it reads browner until 9aa takes the leak out. Story in `docs/plan-shipped.md` §9ab (moved 2026-10-29, 19m-2).
  - 2026-12-25, #2379: 's open line, the haze read browner until 9aa takes the leak out, is closed by this.
  - 2026-12-25, #2467: 's open line, the haze read browner until 9aa takes the leak out, is closed by this.
- **9aa-1** (S, open): the maze's domain width against its own period. 9aa also said the maze is
  two to three times coarser than its period; what shipped is the haze half. The walls took the
  Bond number's wavelength in 9h, and the width has not been measured since: read `npm run maze` on
  Metal first, then decide if anything is left.

- **9aa-2** (S, open): a pour by hand (`src/sim/fluidSimulation.ts`, the ferrofluid's splat at 0.25
  or less a step) still lays its soft skirt and relies on the solver to separate it. Settle it as
  the opening pour is settled.

- **9aa-3** (S, open): a curved edge holds a little more ferrofluid in the water beside it than a
  flat one does (Gibbs and Thomson), about 1% at 256², and the separation moves it at the same rate
  everywhere. A mobility that falls to nothing in clear glass would stop it travelling. Not needed
  for the looks' light now.

- **9aa-4** (S, open): magnet looks stepped in a lab check without `prepare()` can start before the
  pipelines are ready, and read differently from run to run. The stills and the lab's own plate
  prepare; the checks that step a drop themselves have not been gone through.
- **9k. More fingers, and a labyrinth in the middle.** The reference ("Magnetic
  pattern I") has sixty or more fingers round a pool and its middle turns to
  stripes; ours has about sixteen, and the middle stays a field of domes (9e's
  spikes win there). A finger's neck also thins to about half full on its way
  out, so a finger reads as a round tip on a grey stem in the field: the plate
  draws the half-full line and shows it whole in the lab, but a Mac look should
  say whether it breaks up at 60 fps.
- **9l. The magnet still has to pull under a Labyrinth.** Under a maze field the
  pull under the hand was already halved with the spikes (SPIKE_PULL); the longer
  push now works against it too. `npm run magnet` (Mac only) holds that a pool
  still follows the magnet when it is dragged, on Classic; nothing holds it on
  Magnet Garden.
- **9m. The spikes' outline margin is thin.** `npm run spikes` asks for an outline
  2.78 times a disc's; it reads 2.85 now, 2.62 with the finger push reaching all
  the way in. Anything that softens the spikes' repulsion will turn it red.
- **9o. Fingers on Classic.** With no Labyrinth the Magnet only gathers: no
  fingers past the spikes. A push of the hand's own there (tried in 9i) either
  stopped the magnet gathering scattered drops, with the pull eased, or drew
  grey fingers (7, 1, 0 and 0 on `npm run fingers`' circles), with it whole:
  Classic's Phase Edge, 0.35, separates too slowly to keep up with the flow
  pulling them out. Wants a push that switches on only once the liquid has
  gathered under the hand, and a floor on the separation's speed there.
  - 2026-12-22, #1937: GPU checks owed once the Mac lock clears: `npm run wgsl`, `scratch/probe-9o.mjs` (both `pull = 1.0` and testing whether `pull` needs easing to `SPIKE_PULL` when gathered), `npm run fingers`, `npm run ferro`, and `npm run magnet`. Also check whether `GATHER_RADIUS` / `GATHER_FROM` / `GATHER_FULL` should handle multi-magnet `S.mags[k]` on touch screens.
  - 2026-12-22, #2006: GPU checks owed once the Mac lock clears: `npm run wgsl`, `scratch/probe-9o.mjs` (both `pull = 1.0` and testing whether `pull` needs easing to `SPIKE_PULL` when gathered), `npm run fingers`, `npm run ferro`, and `npm run magnet`. Also check whether `GATHER_RADIUS` / `GATHER_FROM` / `GATHER_FULL` should handle multi-magnet `S.mags[k]` on touch screens.
  - 2026-12-22, #2097: GPU checks owed once the Mac lock clears: `npm run wgsl`, `scratch/probe-9o.mjs` (both `pull = 1.0` and testing whether `pull` needs easing to `SPIKE_PULL` when gathered), `npm run fingers`, `npm run ferro`, and `npm run magnet`. Also check whether `GATHER_RADIUS` / `GATHER_FROM` / `GATHER_FULL` should handle multi-magnet `S.mags[k]` on touch screens.
  - 2026-12-22, #2332: GPU checks owed once the Mac lock clears: `npm run wgsl`, `scratch/probe-9o.mjs` (both `pull = 1.0` and testing whether `pull` needs easing to `SPIKE_PULL` when gathered), `npm run fingers`, `npm run ferro`, and `npm run magnet`. Also check whether `GATHER_RADIUS` / `GATHER_FROM` / `GATHER_FULL` should handle multi-magnet `S.mags[k]` on touch screens.
  - 2026-12-22, #2467: GPU checks owed once the Mac lock clears: `npm run wgsl`, `scratch/probe-9o.mjs` (both `pull = 1.0` and testing whether `pull` needs easing to `SPIKE_PULL` when gathered), `npm run fingers`, `npm run ferro`, and `npm run magnet`. Also check whether `GATHER_RADIUS` / `GATHER_FROM` / `GATHER_FULL` should handle multi-magnet `S.mags[k]` on touch screens.
- **9q. A Mac check of the hands on the ferrofluid.** `npm run ferrohands` measures
  the carry with the app's own numbers (lib/handCarry.ts) but not the app's calls:
  which method each hand reaches, the Finger's carry waiting on each reading of the
  dye, how often a hand acts, and a moving Blow's held direction. A check through
  the real pointer on Magnet Garden, reading the phase before and after, belongs in
  `npm run tools` on the Mac.
- **9t. The ferrofluid stands up as a layer that keeps its volume** (**shipped**). Story in
  `docs/plan-shipped.md` §9t (moved 2026-10-29, 19m).
  - **9t-1. The lift held near the onset.** G under the hand is 2.8 (a real layer's is
    hundreds), so the domes grow at a scale the grid draws; at the lab's G 4.3 they set
    as bars along the grid. A finer film grid under the magnet (the patch at twice the
    plate's cells) would let it rise.
  - **9t-2b. Domes merge slower at 2 mm than at 6 mm.** Under the Magnet they stand 0.67
    then 0.74 of 2π l_c apart (Mac, e60a5262), against about 0.8 at 6 mm: the glass
    holds the layer to the oil. Whether a real EFH1 layer in a 2 mm cell coarsens at
    this rate wants a reference film (Hele-Shaw normal-field experiments) before a look
    is tuned on it.
  - **9t-3. No hysteresis (partly shipped, 2026-12-05).** Real domes stay a few per cent under the field that raised
    them; turned to 0.95 of the onset on the axis, these were all gone two seconds on.
    Subcritical focusing above `SAT_FLAT = 0.36` (`SAT_FOCUS = 0.32`, `SAT_WIDTH = 0.80` in
    `wgsl/standing.ts`) preserves the flat onset `G = 2`, clears the 0.8× onset remnant
    (`peak 1.03, 0 tops` in `npm run standing`), and leaves `0.95×onset` at `peak 1.41` at 2 s
    (`flat95 0.89`). Open: a steeper subcritical fold keeping `> 2.0` domes past 2 s at `0.95×`
    without shrinking `npm run ferrodrag`'s held cone under `50` cells; check owed.
  - **9t-4. Slower than a real layer.** Domes start a second and a half after the Magnet
    arrives and stand by four; a real layer takes a fraction of a second (9t-1 again).
  - **9t-5. The model's own simplifications:** the lift saturating with the layer's
    height (S(h)), small slopes, a flat water top, no finite-depth correction to the
    lift, a (9, 3) wetting law at a 10° angle, the mobility capped at full, a noise of
    a hundredth of the pressure scale to seed it, the window (full to half the
    patch's half-width, none past three quarters, and no further than 0.083 and 0.125
    of the plate on any grid: at 0.65 and 0.9 the fingers at a pool's rim fell to
    7/5/5/4, against 11/10/9/5 with the film off, 9t-8), and each patch stepping its own magnet in turn
    where two fingers' overlap.
    38v (2026-11-21): the patches start only on the primary magnet, and the film has no upper
    wall: 9t-11.
  - **9t-6. The film's cost**, up to four patches of 128² on 384², eight substeps each,
    13 dispatches a substep (eight FFT passes, then pressure, flux, apply, sum and
    take), is not yet measured on a Mac or a phone.
    - 2026-12-22, #1937: Queued `Need: mac` (`docs/plan/needs/9t-6-film-cost-mac.md`) to measure `npm run stages` on `magnet-garden` and `ferro-paint` at `384²`, plus an isolated/per-kernel timestamp pass across 1–4 `128²` patches (8 substeps each) when `owner-mac` is idle. Worth inspecting in that breakdown: `filmSum` runs as a single 256-thread workgroup looping over `16,384` cells (9× per patch), `filmScatter` dispatches across the full `384²` plate once per patch (`48×48` workgroups × 4 patches), and `filmFft` computes `cos`/`sin` per butterfly with column-major strided loads/stores (`64` dispatches per patch). Phone reading (three fingers on Magnet, `status.frameMs`, governor step-down) remains open for a physical phone (`docs/judging.md:665`).
    - 2026-12-22, #2006: Queued `Need: mac` (`docs/plan/needs/9t-6-film-cost-mac.md`) to measure `npm run stages` on `magnet-garden` and `ferro-paint` at `384²`, plus an isolated/per-kernel timestamp pass across 1–4 `128²` patches (8 substeps each) when `owner-mac` is idle. Worth inspecting in that breakdown: `filmSum` runs as a single 256-thread workgroup looping over `16,384` cells (9× per patch), `filmScatter` dispatches across the full `384²` plate once per patch (`48×48` workgroups × 4 patches), and `filmFft` computes `cos`/`sin` per butterfly with column-major strided loads/stores (`64` dispatches per patch). Phone reading (three fingers on Magnet, `status.frameMs`, governor step-down) remains open for a physical phone (`docs/judging.md:665`).
    - 2026-12-22, #2097: Queued `Need: mac` (`docs/plan/needs/9t-6-film-cost-mac.md`) to measure `npm run stages` on `magnet-garden` and `ferro-paint` at `384²`, plus an isolated/per-kernel timestamp pass across 1–4 `128²` patches (8 substeps each) when `owner-mac` is idle. Worth inspecting in that breakdown: `filmSum` runs as a single 256-thread workgroup looping over `16,384` cells (9× per patch), `filmScatter` dispatches across the full `384²` plate once per patch (`48×48` workgroups × 4 patches), and `filmFft` computes `cos`/`sin` per butterfly with column-major strided loads/stores (`64` dispatches per patch). Phone reading (three fingers on Magnet, `status.frameMs`, governor step-down) remains open for a physical phone (`docs/judging.md:665`).
    - 2026-12-22, #2332: Queued `Need: mac` (`docs/plan/needs/9t-6-film-cost-mac.md`) to measure `npm run stages` on `magnet-garden` and `ferro-paint` at `384²`, plus an isolated/per-kernel timestamp pass across 1–4 `128²` patches (8 substeps each) when `owner-mac` is idle. Worth inspecting in that breakdown: `filmSum` runs as a single 256-thread workgroup looping over `16,384` cells (9× per patch), `filmScatter` dispatches across the full `384²` plate once per patch (`48×48` workgroups × 4 patches), and `filmFft` computes `cos`/`sin` per butterfly with column-major strided loads/stores (`64` dispatches per patch). Phone reading (three fingers on Magnet, `status.frameMs`, governor step-down) remains open for a physical phone (`docs/judging.md:665`).
    - 2026-12-25, #2332: magnet-garden 5.21 ms a step, ferro-paint 3.91, at 384². No split by patch count.
    - 2026-12-22, #2467: Queued `Need: mac` (`docs/plan/needs/9t-6-film-cost-mac.md`) to measure `npm run stages` on `magnet-garden` and `ferro-paint` at `384²`, plus an isolated/per-kernel timestamp pass across 1–4 `128²` patches (8 substeps each) when `owner-mac` is idle. Worth inspecting in that breakdown: `filmSum` runs as a single 256-thread workgroup looping over `16,384` cells (9× per patch), `filmScatter` dispatches across the full `384²` plate once per patch (`48×48` workgroups × 4 patches), and `filmFft` computes `cos`/`sin` per butterfly with column-major strided loads/stores (`64` dispatches per patch). Phone reading (three fingers on Magnet, `status.frameMs`, governor step-down) remains open for a physical phone (`docs/judging.md:665`).
    - 2026-12-25, #2467: magnet-garden 5.21 ms a step, ferro-paint 3.91, at 384². No split by patch count.
  - **9t-7. 256².** A capillary length is 1.6 cells there, and the domes are coarse
    (9g).
  - **9t-8. Fewer fingers past a pool's rim: fixed in #247 (0.8× axis remnant cleared 2026-12-05).** With the film's window
    stepping the water's flow aside, nothing carried the layer out of it: the window
    kept 7212 of the pool's 13029 where the plate alone kept 5429, the rim had less to
    finger with, and `npm run fingers` counted 6/4/5/2 on the Mac against main's
    12/9/9/3. The flow now carries the layer's mean under the window (wgsl/fluid.ts,
    carried): 9/12/9/5 in 7 sectors, the domes standing (the flow carrying each cell
    as outside instead poured the domes into slabs). At 0.8× onset in `npm run standing`,
    all domes now lie down (`peak 1.03`, `0` cells past `1.05` in `0` tops); open:
    the window still stands in for the film fingering at its own edge, which a real layer
    does by the same repulsion that raises its domes (9t-1).
  - **9t-9. The magnets still reach the plate's uniforms unread.** The plate drew its
    spikes from them; the domes come from the layer now, and the app still computes and
    uploads them every frame (plateUniforms.ts, magnetsOnPlate). Take them out, with the
    harnesses that tell the plate of them.
  - **9t-10. The first Magnet of a session waits for the film's build.** Its nine kernels
    are built behind the show the first time a magnet passes the onset (a moment or two
    on a cold cache), and until then the pool only gathers. Starting the build at half
    the onset would build it on every Magnet Garden show, whose own magnet is there;
    starting it when the Magnet tool is picked would not.
  - **9t-11. The domes' film has no upper wall, and two magnets together start nothing (shipped in part, 2026-12-05)** (S;
    Medium). `filmPressure` (`standing.ts:347-368`) now adds a live-gap upper-wall disjoining term
    (`wetTop`) with gap-weighted gather/scatter and matching `phaseTop` / conservative `phaseRelax`
    (`phaseForces.ts`): pressed to `0.808 mm`, dome volume holds within `0.0019%` (`90.0722 -> 90.0739`).
    And `planStandingPatches` (`fluid/phase.ts`) + `writeExtraMagnets` + `step.ts` `syncMagnetHands`
    start patches on peak `|ΣB_z|` across all active magnets: two fingers at `0.65×onset` start and
    run the film (`960/960` steps, `peak 1.0 -> 1.122`, while one alone stays `film 0`).
    Open: `0.65 + 0.65` (`1.28×onset`, `G = 2.18` under `LIFT_ONSET = 5.14`) grows slower from flat than
    1920 steps; check owed in `scripts/`. Updates 9t-5 and 38k-3. (38v, from RS-24.)
  - **9t-12. A wide pool dragged by the hand creeps and turns to worms.** Filmed on the
    owner's Mac with 9t-2 and 38k-7 (2026-11-01, Classic, a pool 0.08 in radius, 0.9
    full, the Magnet held 3 s then dragged 0.17 of the plate in 6 s): the pool stands
    into a labyrinth of lit, worm-shaped domes and creeps after the hand, the same as on
    main, where the hand's Magnet was already past the old onset. A small drop keeps up
    (`ferrodrag`, 1.67 R). Open: whether a pool four pitches wide should gather toward
    the axis under the pull before it fingers, and how fast a pool that size follows a
    magnet through a thin gap (Hele-Shaw drag against the Kelvin force over the field's
    reach), measured against the real thing before anything is tuned.
- **9u. A set-down magnet still gathers a pool with no domes.** What the hand leaves
  behind (strength 0.8 at the look's height, 0.225 at Classic's Scale) is a field
  share of 0.15 on its axis, under the spikes' onset (0.18, `spikes.ts`), so it pulls
  the ferrofluid into one flat black pool where the hand let go. A real magnet strong
  enough to pull a pool across the dish raises Rosensweig domes on it, and the pool
  is never one flat disc. That is the pull against the lift: a thin-film lab of the
  Rosensweig instability (2026-10-03, not yet in the repo) found the plate conserves
  the ferrofluid's area where a real layer conserves its volume, so domes standing up
  cannot open gaps, and its magnet case piled the pool 0.84 of a capillary length
  deep before domes came, with the balance of pull and lift left open. It belongs to
  the standing-domes plate PR that lab is for, not to a retune of the set-down
  strength here.
  The liquid's onset is now worked out (38k, 4.0 mT, five times under the lab's), and
  at it this magnet stands its pool up, and since 9t-2 and 38k-7 the plate runs on it.
  - 2026-12-25, #2332: (2026-12-25, no code changed): blocked on Mac GPU availability (`maclock` waited 20.6 min at #2 of 3 behind `needs-2026-12-25-air`, `parity base-again same-tree`, and `deploy: held by owner-mac`), so the baseline probe could not run on Metal WebGPU to verify whether Classic's set-down magnet raises dome rings on `main` before writing `scripts/setdown.mjs`. Pure-Node math shows `SPIKE_ONSET = 0.03255` (`4.001 mT`), so Classic's set-down magnet (`strength 0.8`, `height 0.225`, `radius 0.05`) is at share `0.1591` (`19.56 mT`, `4.89×` onset, `G = 2.785`), well past onset (`magnet-garden` `0.1483`, `ferro-paint` `0.0989`; `magnetSize = 0` drops to `0.0324`, `0.99×`). Classic keeps `pull = 1.0` (`ferroLabyrinth = 0`, 8× Magnet Garden's `0.125`) and `phaseMu` keeps diffusion repulsion off when `A.b.z == 0`, so Metal verification is still needed. Re-run once the Mac queue clears to measure Classic's set-down magnet (plus `magnetSize = 0` and `0.8×` onset control), then either build the fix with `scripts/setdown.mjs` or record `9u` shipped.
  - 2026-12-25, #2467: (2026-12-25, no code changed): blocked on Mac GPU availability (`maclock` waited 20.6 min at #2 of 3 behind `needs-2026-12-25-air`, `parity base-again same-tree`, and `deploy: held by owner-mac`), so the baseline probe could not run on Metal WebGPU to verify whether Classic's set-down magnet raises dome rings on `main` before writing `scripts/setdown.mjs`. Pure-Node math shows `SPIKE_ONSET = 0.03255` (`4.001 mT`), so Classic's set-down magnet (`strength 0.8`, `height 0.225`, `radius 0.05`) is at share `0.1591` (`19.56 mT`, `4.89×` onset, `G = 2.785`), well past onset (`magnet-garden` `0.1483`, `ferro-paint` `0.0989`; `magnetSize = 0` drops to `0.0324`, `0.99×`). Classic keeps `pull = 1.0` (`ferroLabyrinth = 0`, 8× Magnet Garden's `0.125`) and `phaseMu` keeps diffusion repulsion off when `A.b.z == 0`, so Metal verification is still needed. Re-run once the Mac queue clears to measure Classic's set-down magnet (plus `magnetSize = 0` and `0.8×` onset control), then either build the fix with `scripts/setdown.mjs` or record `9u` shipped.
- **9x. Picking the Magnet poured the hole itself; a magnet you size and play**
  (**shipped**). Story in `docs/plan-shipped.md` §9x (moved 2026-10-29, 19m).
  Open: on one Mac run (PR #230, after main came in) the pool's centre was 0.11 off
  the hand 1.5 s after the touch, before the drag, and the drag then left it behind
  (46% of the way). The lab replaying that run's own step, magnet path and pool kept
  it on the hand and carried it 87–90%, bare plate or dyed, so the cause is in the
  app and not the step (fixed 2026-12-05: `pointer.ts` `handleMouseDown` syncs
  `lastMousePosRef`/`mousePosRef` immediately on pointer down and `step.ts` `syncMagnetHands`
  syncs magnet refs on 0-step/frozen frames; `npm run magnet` 16/16). `npm run magnet` now prints the pool as laid, the solver's
  magnet through the first second and a half, the plate's turn, the step count and
  the automation's hands, so a recurrence names it. Main's deploys went red on
  both magnet checks after 9s: `npm run magnet`'s "poured round the middle does not
  gather into it" (the ring pour this item takes away) and `scripts/ferro.mjs`'s
  "not at its mirror", whose two arms ran on two grids when the governor moved the
  solver (384² then 256²); ferro.mjs now pins its grid (`sim=384`).
- **9v. The magnet as a real magnet, not a deepened dipole (shipped).** Story in
  `docs/plan-shipped.md` §9v (moved 2026-10-29, 19m).
  Open, found here:
  - **9v-cost.** The field is elliptic integrals wherever the magnet reaches (in
    the solver five evaluations a cell a magnet, and per pixel on the plate inside
    twice the rim and gap). Measure it with `npm run stages` on the Mac with the
    Magnet held; if it shows, tabulate the magnet's field once per radius and gap
    (it is a function of ρ/a and z/a only) and sample it.
  - **9v-tilt.** The magnet is held upright under the glass here. A hand tilts
    it, and a tilted magnet's field leans: its spikes lean and its pool slides toward the
    lower rim. Needs the magnet's direction in the step.
  - **9v-grade.** Every magnet is one grade, its strength a share of the hand's.
    A real set (ceramic against neodymium) differs in remanence by about three
    times; a Grade choice beside Size would be that, MIDI-learnable.
  - **9v-height.** Magnet Height is still where the old dipole stood, and the
    face is a fixed 0.06 above it (`MAGNET_FACE`), clamped 0.01 under the liquid.
    Saying the setting as the gap itself would be plainer, but changes every
    saved look's magnet; worth doing with a look version bump.
- **9e-3. A round dome's normals spread from the Laplacian, twice its curvature** (S). The
  ring light (9e-2) spreads each pixel's normals by the height's Laplacian times the pixel,
  which is the curvature across a ridge but twice a round dome's, so a lone round peak's
  point is drawn a little dimmer than the optics gives (its spread taken wide). Take the
  Hessian's larger eigenvalue from the four samples plus the diagonals instead, if the extra
  reads pay for themselves on the phone's GPU; check with `npm run spikes` line 3 on a field
  of separate domes (Magnet Garden under a magnet past the onset).

- **9e-4. The closeup's drop reflects the old key, not the ring light** (S). `ferroDropSeen`
  (`ferroDrop.ts`) lights the macro drop with the corner key and the room; the projected
  plate's domes now carry the ring light's point and crest lines (9e-2). Under Macro Zoom the
  same ring, an annulus of directions round the camera's axis, should draw its ring on the
  drop's cap, so the plate and the closeup agree as the camera pushes in. Check: the
  closeup's brightest pixels on a dome's cap sit at the ring's lean (`ringLean`), not at the
  key's half vector.

- **9aa-5** (M, open): the separation step itself spreads thin film at a carried edge. With superbee
  and no separation the dish stays as clear as with nothing carried (43.8% against 44.1%); with it,
  37.5%. Below a share of about 0.21 its energy well is convex, so film that thin is evened out, not
  collected. 9aa-3's mobility that falls to nothing in clear liquid is the likely cure: do them
  together.

- **9aa-6** (M, open): Ferro Paint loses ferrofluid while music plays, a mean share of 0.449 to 0.363
  in 70 seconds; silent it holds. The same with either carry. Real ferrofluid under glass stays:
  find which press, pour or magnet stroke takes it. The look also dims over the same minute (0.157 at
  10 s to 0.081 at 70 s) though it holds less black, so read the two together.

- **9aa-7** (S, open): the clear-dish line runs the carry's tile kernel for all but its first step, so
  a look with Thin Gap off, which takes the plain kernel, is not covered by it. Same limiter in both
  today; the line should pour once with the gap off as well.

- **9aa-8** (S, open): losing the Rhie–Chow correction alone is only just caught. At 256² the grid
  filter mops up what the flow prints and `physics` stays green (0.0043); `maze` reads 0.0103 against
  0.01. A line that sees it plainly: at 120 steps, counting only cells whose whole nine by nine is
  ferrofluid, it read 0.0029 without the correction and 0.0003 with it (software, one run each). It
  needs its own bar, from readings on a Mac.
