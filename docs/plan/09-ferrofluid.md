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
- **9h. Thick walls in Ferro Paint and the maze.** The references' ferrofluid walls
  between dye cells are thin and even; ours still thicken where the maze coarsens.

- **9ab. Fingers thinner than the grid are drawn** (**shipped**): a strand under the half-full line is drawn by Beer–Lambert through its phase's thickness (`npm run fingers`). Judging §41. Open: the maze's haze (9aa) is under half full too and is drawn by the same rule, so it reads browner until 9aa takes the leak out. Story in `docs/plan-shipped.md` §9ab (moved 2026-10-29, 19m-2).
- **9aa. The maze is two to three times coarser than its period, and leaves a haze**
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
- **9q. A Mac check of the hands on the ferrofluid.** `npm run ferrohands` measures
  the carry with the app's own numbers (lib/handCarry.ts) but not the app's calls:
  which method each hand reaches, the Finger's carry waiting on each reading of the
  dye, how often a hand acts, and a moving Blow's held direction. A check through
  the real pointer on Magnet Garden, reading the phase before and after, belongs in
  `npm run tools` on the Mac.
- **9r. The Finger's carry searches when it need not.** `phaseCarry` gathers each
  cell's share from every cell within the hop, which only a puff (straight out)
  needs; along a stroke exactly one cell can land on each, and could be read
  directly as `mixCarry` does. The remote's widest directed Blow at 512² is about
  4000 reads a cell over 28 000 cells. Worth doing if a Mac frame-time reading
  under a held Blow shows it.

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

- **9ag. The ferrofluid looks lit from the front, in the photos' colours** (S-M). Held
  against the owner's photos (2026-11-12, the looks-against-references read), Ferro Paint
  reads luminance 0.14 against 0.56 and colourfulness 62 against 129, all warm, where
  Colored I and II run blue to orange with bright dye between glossy black channels; Magnet
  Garden is dark on dark gold (0.15) where the labyrinth photo is black on near-white (0.74).
  38d-1 set the maze's period and left the light: a lamp from above (the dish's reflection, 38h)
  and the looks' dye contracts. Measure with `npm run watch -- <take> --vs <ref>`.
  - 2026-12-21, #1937: Checked `origin/main` (`d473522cc`) and open PRs: `9ag` has not shipped and no open PR touches it (`#1419` / `18l-5` dropped Magnet Garden's `transmission: 0.5` pin and noted `9ag` still tracks the front-lit colour/luminance pass). On `origin/main`, `public/looks/ferro-paint.webp` measures `Y=0.152`, `Y(non-black)=0.226`, `colourfulness=64.1`, `dark%=34.4` (matching `9ag`'s `0.14` / `62`), and `public/looks/magnet-garden.webp` measures `Y=0.312`, `Y(non-black)=0.405`, `colourfulness=120.7`, `dark%=23.4`. In `src/presets.ts`, `magnet-garden` has `ledColor: '#1a1408'` and `lampGround` unset (`0`), while `ferro-paint` has `ledColor: '#fff6e6'` and `lampGround` unset (`0`); because `phaseDisplace: 1` packs dye along the black edges, `lightThrough` on `lampGround: 0` darkens the packed dye over `#fff6e6` into deep red-brown. In `src/presetPlate.ts`, `ferro-paint` uses warm neighbours `[0, 17, 21, 2, 20]` (changed by `28i-7` before real dye mixing landed), and `magnet-garden` uses `[17, 1, 0]`; `docs/plan/28-preset-palettes-2.md` (`28i-7i`) also tracks Ferro Paint photographing dim. `scripts/ferrolook.mjs` pins its own `LOOK` (`ledColor: '#1a1408'`), while `scripts/domes.mjs` and `scripts/spikes.mjs` render `lab.look('magnet-garden').settings` directly — so any preset lighting or dye change must be verified against `spikes`, `domes`, and `lampjudge` on the Mac GPU.
  - 2026-12-21, #2006: Checked `origin/main` (`d473522cc`) and open PRs: `9ag` has not shipped and no open PR touches it (`#1419` / `18l-5` dropped Magnet Garden's `transmission: 0.5` pin and noted `9ag` still tracks the front-lit colour/luminance pass). On `origin/main`, `public/looks/ferro-paint.webp` measures `Y=0.152`, `Y(non-black)=0.226`, `colourfulness=64.1`, `dark%=34.4` (matching `9ag`'s `0.14` / `62`), and `public/looks/magnet-garden.webp` measures `Y=0.312`, `Y(non-black)=0.405`, `colourfulness=120.7`, `dark%=23.4`. In `src/presets.ts`, `magnet-garden` has `ledColor: '#1a1408'` and `lampGround` unset (`0`), while `ferro-paint` has `ledColor: '#fff6e6'` and `lampGround` unset (`0`); because `phaseDisplace: 1` packs dye along the black edges, `lightThrough` on `lampGround: 0` darkens the packed dye over `#fff6e6` into deep red-brown. In `src/presetPlate.ts`, `ferro-paint` uses warm neighbours `[0, 17, 21, 2, 20]` (changed by `28i-7` before real dye mixing landed), and `magnet-garden` uses `[17, 1, 0]`; `docs/plan/28-preset-palettes-2.md` (`28i-7i`) also tracks Ferro Paint photographing dim. `scripts/ferrolook.mjs` pins its own `LOOK` (`ledColor: '#1a1408'`), while `scripts/domes.mjs` and `scripts/spikes.mjs` render `lab.look('magnet-garden').settings` directly — so any preset lighting or dye change must be verified against `spikes`, `domes`, and `lampjudge` on the Mac GPU.
  - 2026-12-21, #2097: Checked `origin/main` (`d473522cc`) and open PRs: `9ag` has not shipped and no open PR touches it (`#1419` / `18l-5` dropped Magnet Garden's `transmission: 0.5` pin and noted `9ag` still tracks the front-lit colour/luminance pass). On `origin/main`, `public/looks/ferro-paint.webp` measures `Y=0.152`, `Y(non-black)=0.226`, `colourfulness=64.1`, `dark%=34.4` (matching `9ag`'s `0.14` / `62`), and `public/looks/magnet-garden.webp` measures `Y=0.312`, `Y(non-black)=0.405`, `colourfulness=120.7`, `dark%=23.4`. In `src/presets.ts`, `magnet-garden` has `ledColor: '#1a1408'` and `lampGround` unset (`0`), while `ferro-paint` has `ledColor: '#fff6e6'` and `lampGround` unset (`0`); because `phaseDisplace: 1` packs dye along the black edges, `lightThrough` on `lampGround: 0` darkens the packed dye over `#fff6e6` into deep red-brown. In `src/presetPlate.ts`, `ferro-paint` uses warm neighbours `[0, 17, 21, 2, 20]` (changed by `28i-7` before real dye mixing landed), and `magnet-garden` uses `[17, 1, 0]`; `docs/plan/28-preset-palettes-2.md` (`28i-7i`) also tracks Ferro Paint photographing dim. `scripts/ferrolook.mjs` pins its own `LOOK` (`ledColor: '#1a1408'`), while `scripts/domes.mjs` and `scripts/spikes.mjs` render `lab.look('magnet-garden').settings` directly — so any preset lighting or dye change must be verified against `spikes`, `domes`, and `lampjudge` on the Mac GPU.
