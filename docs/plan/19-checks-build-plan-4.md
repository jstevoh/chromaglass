# 19. The checks, the build and the plan itself (continued)

Part 4 of 4 of §19; it begins at 19al. The section starts in `19-checks-build-plan.md`.

## 19al. The handoff between the two tools waits on whoever notices (2026-11-07)

First built 2026-10-24 as #450 (plan id 19ae then, since given to the phone check),
closed unmerged by an idle-draft sweep and rebuilt on 2026-11-07's `main`.

- **19al-4. Open: the watcher no longer relays "ready".** With `READY` on the PR, the
  reviewing thread can subscribe to each Antigravity PR and wake on the comment itself;
  the Mac watcher keeps only what needs the Mac (full `qa`, driving Antigravity). A
  process note for the coordinator, once the first live `READY` has been seen.
- **19al-5. Open: measure how long each hop takes.** From the `READY`, `PASS`/`CHANGES`
  and merge timestamps on each Antigravity PR: green → review, review → fix, fix →
  merge. The daily scorecard reads open → merge today; split, it would show which hop to
  fix next.
- **19al-7. Open: nothing merges a ready PR by itself.** Found 2026-11-10: those five
  sat labelled and green for a day, unmerged. Three causes, all in the hop after the
  label. (1) `ready.yml` only labels and comments, by design: the merge was the
  reviewing Claude session's, on its own `PASS` (19al-2). The owner's speed rule of
  2026-11-08 dropped that review for Antigravity's PRs (all but payments, sign-in,
  security and the licence Worker) but nothing took its place as the step that merges.
  (2) Nothing wakes a Claude session on the label: no session subscribes to
  Antigravity's PRs (19al-4 is still open), and the start-of-session queue check in
  `CLAUDE.md` runs only when some session happens to start for something else.
  (3) Antigravity does not merge PRs marked `review-owed`, every one of these still
  said `Review owed: before-merge` from its prompt, and Antigravity was out of credit
  from 06:29Z that day anyway. The obvious fix, enabling auto-merge when the label goes
  on, would have shipped a false claim: one of the five (3.1, P7-cpu) was green
  because it changed only `PLAN.md`, marking the CPU stepping deleted with the code
  untouched and its own body saying "in progress". So the fix is: `ready.yml` labels
  `ready-to-merge` (and turns on squash auto-merge, pinned to the head) only when the
  handoff block says `Left: none`, `Done:` is not "in progress", the PR touches more
  than the plan when its plan diff marks an item shipped, and no file is under the
  payments, sign-in or Worker paths; anything else keeps `ready-for-review` for a
  Claude session. Check: a stubbed-`gh` harness over the five PRs of 2026-11-09 (four
  merge, P7-cpu stays) in `scripts/checks.json`.
## 19am. A check red on two deploys running holds every merge but the fix (2026-11-09)

The owner's rule since 2026-11-01, made mechanical on 2026-11-09 (card 14 adopted
13:12Z): on 11-08 the fifth shard was red on deploys 699 and 701 and 16 of 34 merges
landed on a red main.

- **19am-2. Declined (the owner, 2026-11-13): `Main not held red` stays advisory.** It
  was to be added to ruleset 24848041's required checks, so that the status refused a
  merge by itself. The owner chose to keep it a status the ship skill and
  docs/handoff.md's merge step read, and not a rule on main. Nothing to build.
  **Wording fixed 2026-11-29:** the ship skill and docs/handoff.md still told a session
  that a red hold stopped every merge but the fix, so threads that followed the skill
  stalled on green PRs, against the owner's standing yes to merging past the hold
  (2026-11-22) and 19ak-21's ship-fast deploy. Both now call the status advisory: a PR
  green on its own checks merges, the report names the check that holds main, and
  `fixes-main` still marks the fix. docs/ci.md and the header of `scripts/mainhold.mjs`
  say the same.
- **19am-3. Open: the same check line, not the same shard.** A shard holds dozens of
  lines, so two different flakes in `fifth` on two deploys hold main as if one check
  were red. The failing lines are in each red job's log (`FAIL` lines from checks.mjs);
  reading them would let the hold name the line and skip a shard red on two unrelated
  lines. A quarantined line (19ak-1) still turns a deploy's shard red, so it holds main
  today; whether a line-level hold skips quarantined lines is the owner's call.
- **19am-4. Open: a merge during a hold is counted.** The daily scorecard could count
  merges whose PR's status was red when it merged (a bypass by the owner, or a session
  ignoring it), from the statuses API.
- **19am-5. Open: `deploys()` against a recorded API.** The self-test drives the rule
  and the early stop on saved runs, but not the HTTP reading itself (paging, the re-run
  attempt lookup, the GraphQL read of each PR's status). A recorded set of responses
  played through a stub `fetch` would cover it.
## 19an. Conflict markers reached main and nothing stopped them (2026-11-11)

A squash merge on 2026-11-10 (25i-10) landed `<<<<<<< HEAD` / `=======` / `>>>>>>>` blocks
in `docs/judging.md` and `PLAN.md`: both sides had added a judging section numbered 121 and
a running-order row. No check reads a file for markers, so CI was green and the deploy
published a site built from a tree that still had them (Markdown only, so nothing broke at
runtime; in a `.ts` file `lint` would have caught it). The judging block was resolved by
hand, keeping both sections (24.3 stays §121, Chemical Clock's 25i-10 becomes §122, and
25i-11's reference follows it).

- **19an-1. Open: a check that fails on a committed conflict marker.** A `Measure` line that
  greps every tracked text file for a line that is exactly `<<<<<<< `-prefixed, `=======` or
  `>>>>>>> `-prefixed (the three together, so a Markdown rule of `=======` alone is not
  caught), with a self-test that plants a block and goes red. An entry in
  `scripts/checks.json`, not a step in `checks.yml`.

## 19ao. The Mac app's ambient TV line fails when the hosted runner draws four frames a second (2026-11-12)

`npm run desktop`'s line "ambient TV: caps solver at 30 steps/s, display at 60 Hz, and holds
the opening rung" went red twice on the hosted macOS runner on PR #820 (runs 43277666913 and
43277185397) with `drawn=4/s, skipped=118 of 120 Hz offers`, passed on the rerun, and passes
on main. The code under test did what it should: the solver was at 30, the rung held, and
118 of 120 offers were skipped. What failed is the floor in `drawCapped`
(`scripts/desktop.mjs`): on the Mac it asks for five frames and five draws in the counted
second, to say the plate is drawing and not stalled. That floor was already lowered once
from 20, with a comment saying it "measured the runner"; at five it still does, because a
loaded hosted runner drew four.

- **19ao-1. Open: the floor counts frames a second on a machine whose speed is not the
  feature.** The ceiling (no more than 60 draws on a 120 Hz offer) is the feature and stays.
  The floor should ask what it means, that the plate is not stalled, without a rate: wait
  for a set number of draws under ambient mode with a generous deadline (a condition, not a
  second on the wall clock), then read the ratio of skipped offers to drawn frames over that
  stretch, which a slow machine does not change. `npm run rungs` already counts the 120 Hz
  cap on a clock the machine cannot touch; this line then only has to show the app is wired
  to it and still drawing. Not a lowered number: four today would be three on a worse day.
  Until then it is a known flake of the `desktop` job: rerun it, and count it in
  `npm run flakes -- --check 'ambient TV'`.

## 19ap. The owner's Mac ran out of disk, and nothing cleared scratch (2026-12-04)

The owner's always-on Mac (460 GB) ran down to under 15 GB free and new sessions failed to
start. Every thread clones the repo into `~/cg-scratch/<name>`, installs `node_modules`,
builds and films there, and nothing removed a folder once its thread ended: about 140 idle
checkouts and their installs held most of the disk, with films and old footage beside them.
A one-off cleanup (each checkout with unpushed work pushed to a `backup/scratch-…` branch
and bundled to the NAS first, footage moved to the NAS) took it back to about 105 GB free.
What keeps it there is 19ap-1.

- **19ap-2. Open: the weekly upkeep job cannot write to the NAS.** Run from launchd, its
  archive step fails ("tar failed") while the same command works from a session: launchd
  is not allowed to reach network volumes. Either give the job's binary access to network
  volumes in the owner's privacy settings, or archive to a local folder and move it from a
  session.
- **19ap-3. Open: the upkeep job's "stale" test always says stale.** It uses
  `find -newermt "-N days"`, which the Mac's `find` (bfs) refuses, so the empty output reads
  as "nothing changed". Use `-mtime -N`. (The job lives in `~/cg-scratch/upkeep`, not in
  this repo; fixed there with this item.)
- **19ap-4. Open: deleted files can stay on the disk in Time Machine's local snapshots.**
  After the cleanup the free space fell back by tens of GB until a local snapshot taken
  that night was deleted (`tmutil listlocalsnapshots /`, `tmutil deletelocalsnapshots
  <date>`). The floor's warning names the command; a prune does not delete snapshots, since
  they are the owner's backups.
- **19ap-5. Open: `lsof` sees nothing from some sandboxed sessions.** On one session it
  returned no lines, so every prune skipped (the safe way). If that becomes common, a
  second test (a recently written file under the folder, or the process list's working
  folders) could stand in for it.
- **19ap-6. Open: the lock does not check that the screen is awake and unlocked.** Found
  2026-12-12 on the MacBook Pro (13-native-6a-2a): its display slept and locked mid-afternoon,
  and nine timed `dawnplate --app` rows ran behind the lock screen with 0 frames each, which
  look like a normal finished run. Before a timed run that draws to a window, read the
  session's lock state (`CGSSessionScreenIsLocked` from `ioreg`/Quartz) and the display's sleep,
  wait (or refuse) while locked, and hold the display awake (`caffeinate -d`) through the run.
  Check: a run started on a locked session waits and says why.
- **19ap-7. Open: a deploy shard's mark is dropped after the Mac sleeps.** Same run,
  2026-12-13: a deploy shard (`show`) from the day before resumed when the MacBook Pro woke,
  and `macdeploy.mjs` ignored its mark because it was older than `LONGEST_S`, so four timed
  rows ran beside it and were thrown away. A shard's mark should hold while its runner worker
  is alive, as a reelreader mark already does (`REELREADER_LONGEST_S`, 47p-7c-2h-2), with the
  same long cap against a wedged worker. Check: a mark older than `LONGEST_S` with a live
  worker pid still holds.

- **19ak-38. Main's remaining Mac reds** (plan run 12-06 5:17 AM; Air reads and probes in
  /mnt/project-files/handoff/main-reds-19ak38.md). ~~a ferrodrift~~ **shipped**: pours with Beat
  Squeeze and Plate Rock 0 (a kick's press straddled the first reading), Air 4/4. ~~b qa gpu-pass ×4~~
  **shipped**: rows get their own test ids. c Draw old-pad control and the zoom: VM only. Open:
  d kickbubbles 0.55: not cleared, carried. A pocket was moved a whole 1/30 s step at the speed it
  had on the drop it was released on (15 to 60 cells a step) and vented at the rim. **d-1 shipped**:
  carried a cell at a time (Air: median 190 → 22 cells/s, splits and vents fewer), still red: every
  music bubble rides out to the rim inside ~5 s (0 on the plate) and "with room" fell to 14 of 15 as
  they last longer. **d-2 in part shipped**: the beads and bubbles counted sixty steps a second
  (`particleFlowScale`) while the solver's dt follows the step, and the Air steps at 30 under the
  band (read 12-06, every run), so a pocket rode at 4× the liquid (Taylor-Saffman's law is 2×) and a
  bead at 1.6× (law 0.8×); now on the step's own seconds (`npm run bubblephysics` 14: pocket
  3.90/1.97/0.99× the dye at 30/60/120 → 1.97 at all three). Still open: main's Mac shard after #1276
  still read 0 on the plate (11 of 20, 12-06), so the merged pair's run is owed on main; the Air's
  readback shows the liquid's own radial speed swinging ±100-200 cells/s on the kicks (Beat Squeeze's
  press and lift) round a median outward 15-20 cells/s at 50-85 cells out: is that much outward
  volume (a dish's worth in ~4 s) the music's drops' real volume, or more than a dropper lays (d-2b)?
  And do ring samples past the rim read flow outside the dish (unmeasured: the per-step probe,
  /mnt/project-files/handoff/kickbubbles-19ak38d2/, owes its Air run, d-2c)? **d-2d shipped** (PR #1288): on GitHub's Mac (0.03 s steps) the dye blew up to its cap over the whole dish 15-35 s into the band (cells over 2: 0 → 28,000, a face at 1.17e29, carries capped and clamped), then the music's regulator laid no drops and no kick released air. Two Mac rounds pulling one cord at a time: only the kick bloom mattered, and not its drops' volume, its oil dose or the f16 shaders, so it was the bubbles its drops release. Each pocket's standing squeeze (sim/speciesPoll.ts, a rate: 0.0063 a step at 0.03 s) held the gap under it at the floor 0.004 beside the kick's pressed glass at 0.02; the liquid squeezed out ran 1000× the plate's speed three cells from the pocket (lab: 14 capped steps by 3.6 s with it, 0 to 4.6 s without). Now no squeeze on a thin gap (15g-8g's thin half), `npm run bubblephysics` 15. **d-2e shipped**: bodyAdvect's floor (`max(src − d, 0)`, wgsl/fluid/carry.ts) made colour wherever a cell's faces together carried out more than it held (four faces at the 0.45 clamp, or 0.4 each under a pour's or a press's divergence). Each face's flux is now held to its donor's share of what it holds (its Courant number over the donor's summed outflow, which carryCourant keeps beside the faces once a step; wgsl/fluid/held.ts), in every planned thin-gap carry of an amount and their Air kernels, and the air's room counts a full cell's held share (airGive). `npm run carryheld` (new, lab7): a checkerboard of sources and sinks at the clamp made 38.6% of the colour in one substep on main, random faces up to four times the clamp 5.2%; now 0.0000%, every source empty, every sink exactly twice; carryCourant's sum matches its faces to 7e-9. Cost on SwiftShader: the colour's carry 97 → 102 ms at 256² (`npm run thick`); substeps' MOVED 0.27273 → 0.27255, dyeedge, gridiso, bubbledye unchanged. **d-2f shipped**: the same hold for the carries with no plan. The maze's sixths on a thin gap (bodyAdvectThin and its Air kernel) now read the faces carryCourant keeps, where they rebuilt them from the solve; the old plate's bodyAdvect, bodyAdvectSharp and both shares' bodyAdvectSplit read faces pressedFaces builds once a step by bodyAdvect's own text (in the pressure's slot, `keptFaces`), where each carry built every face twice; both hold each face over what its donor's four faces carry, read each time (`heldWith(…, exact)`, wgsl/fluid/held.ts), and airGiveThin counts a full cell at that share. `npm run carryheld` grows both plates: with no hold (as main) the old plate made 37.9% of the colour in one pass on a checkerboard at the clamp and 6.0% on random faces, the maze 38.6% and 5.2% (1.6% in the air's room); now 0.0000%, every source empty, every sink exactly 2; pressedFaces' faces match bodyAdvect's arithmetic to 1.3e-7. **d-2g shipped**: on a step whose largest face inside the dish asks past the clamp, carryClamped (sized by carryPlan's new indirect slot, no workgroups on any other step) writes each cell's kept outflow as its faces carry it, so the planned carries hold each face over 0.45 a face and not over what was asked: a source with four faces at 0.9 now gives all it holds (carryheld D: sources 0.5 and sinks 1.5 as #1301 shipped, now 0 and 2, on every carry). Tested face by face inside the carries it cost the colour's carry a fifth on SwiftShader (median 110 → 136 ms), so the test is a pass that runs only on such a step. Faces past the dish's rim are not in carryPlan's largest and keep the tighter hold there. ~~e Press "keeps it"~~ **shipped**: the old plate's press lays only its dent and
  squeezeOut's carry moves the palm's colour to the ring (owner's call: conserve); `npm run lift` 33/33
  with the rim rings' empty palm read as no fingers; Air `npm run tools` "keeps it" owed. ~~f
  render-app Evolve~~ **shipped**: broke at #1258 (38u-6 took Evolve's tempo out of dt); the check's
  Evolve pair runs at Evolve Speed full (owner's call), Air run owed. ~~g offthread~~
  **shipped** (the owner's call 12-06): the quarter judged on the median of three tries, the other
  lines on every try, the draw and quarter lines owed on GitHub's VM; h albumplate Go control at
  its 0.6 on the Air; i (new) a drop's splash still clears and piles by multiplies on any plate.
- **19ak-39. Main's new cloud reds** (plan run 12-06 1:17 PM, main 9d0a163 and 4634113; the owner's
  Mac asleep, so cloud and main's GitHub Mac shard only). ~~a-1 lab7 `substeps`~~ **shipped**: "no other
  kernel builds the thin faces again" named phaseFaces and wetCourant. phaseFaces is 52-13a-6's (landed
  by #1261): it builds the ferrofluid's faces once a step and phaseAdvect and phaseAdvectPlan, which
  built them every substep and stood on the allow list, now read them; it takes their place there.
  wetCourant (the air edge's fastest face, 38r-16) may not read carryFaces: it runs in the `wet` stage
  before the carries are planned (carryFaces still the step before's), and the edge rides velForced,
  the glass's drift and all, where carryFaces are built on velRide, the flow less the drift; the
  reason is written in the check (cloud 14/14). ~~a-2 the jitter run's exit 2 on the tools shard~~
  **shipped**: GitHub's macOS image has no ffmpeg on the PATH; the run now finds it as reelreader
  does (the imageio-ffmpeg wheel the tools shard installs), as loopseam already did; its control's
  lines on GitHub's VM are read on the next deploy (the cloud's SwiftShader recorder fails them on
  its own floor, 318 hitches/min, which is the check doing its job). a-3 `litstage` "no body pixels"
  is 36a-3 (Foam Light, the owner's call), not a new crash: `LITSTAGE_ONLY=foam-light` throws it, every
  other look reads. ~~a-4 the looks browser's flat stills~~ **shipped** as 34b-1c (stills read at full size, in colour).
- **19ak-39b. Open: the air edge's faces built twice a step and every substep.** wetCourant builds
  the edge's faces for its Courant number and wetAdvect builds them again in each of its substeps
  (`flowAt`, `cellFromFlow`, names `substeps`' REBUILDS pattern does not see). Whether the edge can
  keep them once a step as phaseFaces does for the ferrofluid turns on wetAdvect's gap, which it
  reads between the gap seen and the gap now at each substep's time (`gapAt`): read that first. And
  `substeps` could match the edge's helpers too.- **19ak-40. Main's Measure parts finish inside their bound** (plan run 12-06 10:17 PM, main
  445d55f). ~~a the parts cut at 25 minutes~~ **shipped**: from 11-29 to 12-07, 6 to 9 of the 13
  `Measure ·` parts were cancelled at the bound on every main deploy. Not the runners (layout,
  phone, renders unchanged from 11-23): the lab's checks grew with the app's grid and substeps
  (faraday 8.7 → past 24.9, lampzero 3.6 → 11.1, leandisplay 10.5 → its own 15-minute timeout,
  moire 4.6 → 9.1) and new ones joined parts with no room (airedge, glow, garden, oilpace,
  surfaceheight). Every check timed on #1299's two full runs (runners 1.6× apart: garden 13.0 and
  20.0), parts packed to about 14 minutes on the slower, 13 → 32 parts; faraday in four entries
  (`--part`), leandisplay in two halves (`--share`); the bound stays. Cost: the queue runs the
  parts in two waves. **b open, `faraday --part=break` past 25 minutes alone on SwiftShader, never
  finished on CI** (four dishes of 18 to 38 simulated seconds; ride's 15 s took 8 to 16 minutes):
  a Metal home or a cheaper run. Near the bound alone on the slow runners: satellites (20.7 green,
  24.7 cut), garden 20.0, faraday ride and draw 16.1, glow 15.3; ~~darkfield's 6-minute timeout~~
  **shipped (12-07):** 3.3 minutes on one runner and past 6 on the other and on main, stopped while
  its control lab compiled the plate a second time; timeout 12, moved from lab12 (20.7 minutes)
  to lab9 (9.9). ~~**c** the reds the cut parts had hidden~~ **shipped (12-07)**, `frameuploads`
  fixed beside it (#1234's unstepped keeper pressed the clock glass; the keeper is marked stepped,
  14/14): `foamoptics` and `backfoam` were red before measuring, their controls'
  text moved by the plate's pass split (#1206: backfoam's wall into plate/layer1.ts) and by
  53-13-2 (#1289: `pack.get(k)[0]` became `pack.scalar(k)`); `foamlight`'s too (its `poured ||
  U.meniscus` into plate/derive.ts), behind a whole check that took 12.6 minutes on the fast
  runner and past its 20 on the slow. Each control now fails the build when a swap's file is never
  loaded (a swap whose file moved changed nothing, so the control was the shipped build), and
  rimstir's two controls the same. foamlight in two entries (`--part=look` lab24, `--part=cords`
  lab26). `rimstir` "Turbulence 0.5 keeps the dish's dye" 90.71%: bisected on SwiftShader over
  the 280 commits from 18a-25 to 56-1a (#1255, the thin gap carries the liquid's momentum again):
  100.02% before it, 90.81% at it, 100.00% on main with `inertia: 0`. The carry of a turning flow
  flings outward and the gap's solve holds p = 0 at the rim, so its divergence drained through
  the rim. Now, with Turbulence up, the carry's change goes to the dish as a closed dish lets it
  (its curl, Φ = 0 on the rim, relaxed in the stir's own Φ's second channel at Gauss–Seidel: at
  the grid's ω 1.95 eight warm sweeps fed the flow and it blew up, 0.28 → 14): 100.00% at
  Turbulence 0.5 (the stir's middle 0.278, as carried open), 99.96% at full Turbulence; new line 1b
  holds the open carry red. rimstir in two entries (`--part=turb` lab11, `--part=comet` lab27):
  whole it took 10.5 to 18.4 minutes against its 20. **c-2 open:** with Turbulence down the
  carry still goes in open (closing it there is sixteen new sweeps a step on every look, on the
  owner's Mac, whose GPU Classic's 384² fills, 47p-7c-2f); measure what a hand or a tilt turning
  near the rim loses that way, time the closing there, and close it on every look if it fits. ~~**d, `encode`:** "a dispatch allocates under 192 bytes" red since
  H2c-1 (11-29: 212 to 237 B over the 128 direct dispatches, 151 B over all 192 with the 64
  indirect) and H2c-3's "192 against at most 191" since 56-1a's momentum pass (#1255, 12-06)~~
  **shipped** (the owner's card 12-07, "count them"): bytes a dispatch now divide by direct and
  indirect dispatches (encode.mjs), and H2c-3's thin step total is 198 less the six tail zeroings
  (encode-solve.mjs TAIL_TOTAL, the momentum pass is new physics, not a zeroing back); measured
  160 B and 192 against 192, `npm run encode -- --owed=h2c2` no FAIL. **e open, `mirror`:** "Classic, calm, layer 1 turned a quarter: and nowhere
  else" is 19ak-22 back after its quarantine ended 12-06; the cell is the hand's mirror across the
  middle column, 11.7 to 18.5 past drift on all four drops (16.8 against 14.9), so an echo and not
  the VM's noise; read on the Air first. **f open:** main's Mac shards `open`, `plate` and `tools`
  were cut at 25 on the same deploys (GitHub's Mac VMs); not rebalanced here. ~~`fifth`'s
  "the Mixer stack source's frames carry the film and are square"~~ **fixed** (GitHub's Mac
  VM, bc1235c): the square read held each edge to the cell two columns in, which is the film's
  own bar when the bar sits at column 2 or 13 (red with the bar at 2; green at 3, 6, 11, 12 on
  the runs before); in the bar's third it now steps past the bar, proved on all 45 made-up
  frames (`stackJudgeProof`, 7 wrong before, 0 after; pillarbox, wedge and tint still fail).
  **g open, `garden` 4:** "the walls hold" 0.229 against 0.2 since #1301 (19ak-38d-2e), 0.185
  before it: the walls are no faster (0.133 → 0.126 of the salt's) but the salt's own speed
  fell 0.717 → 0.550, the fastest cells no longer minted salt. Bar or reference is the owner's
  card; #1255 had moved it 0.195 → 0.205 and 19ak-36's clamp (#1265) took it back to 0.185.
- **19ak-41a. Open, after launch: land #1202's seven ids** (38i, 38r-17, 38h-6, 38h-12, 38v-7,
  48n, 31d; from 19ak-33c). #1202 is closed; the work waits on branch `antigravity/pq-edges` at
  `829cd80a` (main `0d5ecef6` merged in, on the plate split). At its earlier head `bf9e5669`
  `npm run derive` lost the GPU device in the cloud lab every run. Start from the branch: bisect
  the device loss across the seven items, land those that pass, name the one that loses it.
  #1308 (Antigravity's, today) and #1309 (a live Claude thread's) have owners.
- **19ak-42. Main's foam reds from the rim fix** (plan run 12-07 10:17 PM; main ae9287e).
  ~~a~~ `foamlight`'s control (lab24) failed to build: #1319 took the derive pass's tap test out,
  so the dial's term it took back out has nowhere left; the control now swaps packView's phase
  read alone, and "Meniscus 0 is the plate to the byte as before the dial" holds. ~~b~~
  `backfoam` D (lab22, 22.2% against 25%) and `foamlight`'s near-black band (75.7% → 70.5%
  against 20% to 60%) were #1319's oplTheta taking Glossiness's gain on flat dye, which on Foam
  Light is the oil's own meniscus walls: run at #1319's parent and at it, near-black 47.0% →
  72.3%. Fixed as 18e-13c: the derive pass gives Glossiness's gain to the dye's own share of
  the path's slope alone, so the oil's and the gap's bend at their real slope (taking the gain
  out of the bend altogether gave the parent's foam to the byte, but left Glossiness drawing
  nothing on the projected plate, `nolight` line 2). ~~c~~ `encode-solve` H2c-3 reads 193 dispatches a thin step
  against 192: the 65th indirect is #1309's carryClamped (19ak-38d-2f/2g, a carry past the
  clamp empties its source), dispatched every step through carryPlan's slot, no workgroups
  when nothing clamps. New work the physics asks for, like phaseMomentum's in 19ak-40d; the
  owner's choice (card 12-08): the bar takes it, TAIL_TOTAL 198 → 199, shipped. **d** `backfoam` E and F (the depth is the lens's law;
  Focus A racked swaps them) were red before #1319, from the check's first full read (858088e,
  12-07: law 0.118 against 0.75 of back-sharp's 0.154; racked 0.127 against 0.75 of both-soft's
  0.163), and #1319's black plate turned them green by accident (law 0.127 against 0.267).
  With b they read red again, as at #1319's parent. The check did not build from #1206 to
  #1306, so the merge that moved them is somewhere after 47b-11 shipped: bisect it on the lab
  (`npm run backfoam`, about 12 minutes a run in the cloud).
- **19ak-43. Main's Mac reds now both Macs run them** (plan run 12-08 5:17 AM; main 8e04983,
  deploy 48022314295, the first whose five Mac shards all ran on our own runners: show and open
  on the Air, tools, fifth and plate on the MacBook Pro). 25 red lines over 18 checks, each read
  against the Air's last full run of the same shard (61d3459, 11-29), GitHub's Mac and the MBP.
  **Shipped**: ~~a~~ `dispersion` line 6 read the heat's κ off its peak as a Gaussian's; since
  38f-3 (#1134, bisected in the cloud) rounds the temperature at random, the peak carries noise
  and a flat-topped spot's peak hardly falls (1.7e-8 in the cloud and on the MBP; the Air's
  1.34e-7 before was Metal's truncation). Now by the heat's mean squared radius (4κt), the lamp off: 1.32e-7,
  water's 1.4e-7, same bar, and a Double Diffusion 1 control reads 1.33e-5; 6/6 in the cloud. ~~b~~ `oillift`'s phone-tilt line read
  rockStep's object literal, which 53-13-2 (#1289) made a const (pure refactor); 9/9 on the Air.
  ~~c~~ `pools` wrote Turbulence into the settings in place; since 53-13-1 (#1278) the patch
  bay's fold refreshes only cord-ridden keys of an object it has seen, so 0.5 reached the step
  as 0 and the old-stir control could not drain. Set through `chromaglassSettings` (a new
  object, as the app does): 8/8 on the Air (93.2/95.4/92.5% kept; the stir drains to 39%).
  ~~**c-2**~~ `spin`, `magnet` and `wash` wrote in place too (magnet green only because no cord
  is live on its plate): **shipped**, all three set through `chromaglassSettings` (Air 12-08 from
  the branch: magnet 16/16, spin all 16). **c-3** (new): `gallery`, `killer`, `flick`, `evolve`, `handpour`, `ferro`, `ferrodrift`,
  `plates`, `evolving` and `webgpu-smoke` still write `chromaglassDebug().settings` in place: move
  each with a run of its own (a look with cords live reads them as not written).
  **Open, new since 11-29**: **d** `oilride --plate=air` 98.6% → 97.8% (bar 98.5%), bisected on
  the Air to #1186 (53-2/53-3, the oil un-mixes in real seconds; two clean levels, no noise):
  find whether the leak past a bubble is the real-seconds law or the step it is taken in
  before any bar moves (a bar is the owner's call). **e** `ferrokick` "comes back where it
  was" 5.05e-4 against 5e-4 in the cloud, on the edge on every machine (green on GitHub's Mac
  and the MBP 12-07, red on both 12-08): find which merge moved it from well under. **f**
  `lace` 2 (a thick film's wave): the bump moved 0.89 of the dye's cells at ba72499a, 0.60 on
  main (want 0.96), every machine. Bisected in the cloud to #1258 (19ak-33b, seven stalled PRs
  landed; cafc9702 0.88, #1258 0.60), whose clear film's oil ratio carries both #1201's (18f-1
  heat you can see) and #1197's (38s, RM-D, RM-F) physics: split it by those two to find
  which slows the wave. **g** `renders` on the Air (first Air run of it this week):
  0.7 App renders a second against 0.5, laptop and phone gamepad sweeps and the phone Perform
  desk; 0.0 on the MBP and GitHub's Mac. Re-run on the Air before calling it the Air's pace.
  **Found** (`renders` now names the App's state hooks that moved in each App render): not the
  Air's pace and not Air-only (the MBP read it at 5ae6dfd). On the Air from this branch, 3 runs,
  37/40, 39/40, 38/40: every red window holds the same two App renders, both of state #212, the
  engine status (useBench): `steppedDown` false → true as the governor steps down from 512², then
  the label and grid 512 → 384 when the new grid swaps in (#1339 builds it behind). Two renders of
  the whole App (about 530 components on the laptop) in one three-second window read 0.7 against
  0.5; the run where the step-down fell across two windows, or before the first, was green. The
  ear's beat label (#159/#160) renders it too, inside the band's own allowance. **g-2** (next,
  V1): the engine status as a store its three readers subscribe to (the header via the desk,
  RunLocallyCard, Stage settings), as the ear's view is (46f), so a grid move renders those
  three and not the whole shell on the frame it is already slowest; one publish per step-down
  rather than two. It changes the Desk's and SettingsPanel's props (an edge between `src/app`
  and `src/components`), so its own PR. The check's bar stays.
  ~~**h**~~ `wall` (tools, MBP, first seen 8e04983): every bare read dark, 20 of 20; re-run on the
  MBP (#1339's grid move or #1342 are the merges since its last green tools run there).
  **Closed, not a merge**: green on the MBP's own tools shard at e2e9473 (bare 0.547/0.463) and
  5ae6dfd (0.342/0.426), and on the Air's at 0bf278f (0.265/0.387), all after #1339 and #1342:
  a one-run dark plate at 8e04983, no bisect.
  **MBP-only, the bar set on the Air (50h-5, the owner's call; per-Mac bars shipped, 50h-5 PR)**: `thick` "the species riding
  the colour's carry costs under three quarters" 0.90 on the MBP (Air 0.60 on 11-29: the MBP's
  colour carry is 1.0 ms, so the species' fixed cost is a larger share); `jitter --control` at
  120 Hz (27 hitches a minute in 12 s, worst 9.7 ms; the planted one-refresh gaps are 8 ms and
  not found) and on GitHub's Mac.
  **Old reds, red on the Air 11-29 as well (same lines)**: `forces` Hold Apart on the old plate
  (identical numbers), `airlens` closeup camera 1.58, `airblow` ferro under wind (rimhold/airblow
  since #946), `oilride` 99.0% bar (98.8 then, 98.3 now), `heat` thin-gap mobility (ratio 1.89
  then, 3.91 now: worse, **i** bisect), `grainedge`, `startup` (pipelines asked for not waited
  for), `tools` Press keeps it (19ak-35d), `loopseam --app` (19ak-35c), `offthread` quarter
  (19ak-27c), `rimhold` (38e-2d), `mirror` quarter turn (19ak-22, its quarantine ran out 12-06).
  **Main e2e9473's deploy (12-08 15:59Z, shards moved: open and fifth on the Air, show, plate and
  tools on the MBP)**: 26 red checks, 22 the lines above. Four new, each read against both Macs:
  ~~**j**~~ `foam` 4 "the junctions are three-way, and still there": 44 junctions → 38 (29 or 30
  read of the lay's 35, want 29.75) on every machine and in the cloud, from #1343 (38w-17b): its
  new interface gate on mixFilm, smoothstep(0.10, 0.35, c), took the water half of each film's
  faces out of the disjoining push, so thin films drained and short ones closed (the filmReach
  taper alone moves nothing: 38 junctions; with no gate 43). **Shipped**: the fade runs from c = 0
  to 0.10 (bare water only): foam 41 junctions, 36 read, 72% within 10°, median 7.1° in the cloud.
  MBP at c485f38: foam 7/7 (41 of 41, 36 read, 75% within 10°); classicdish's water web
  (38w-17b's own measure) seeds 2.93 and 2.07 against 2.36 and 2.00 on main (bar 10; 9.87 and 4.79
  before 38w-17b). **j-2**, MBP only and the same on main: classicdish's wash-cleared control
  reads a dark share of about 0.1% where the line asks for exactly 0 (spread 1.21, the Air 0.0%):
  print the raw share and pixel count, then the bar is the owner's (50h-5). **i** (heat) found: #1258 (18f-4, 38v) gave each liquid its own
  viscosity–temperature law; the check pours Thickness 0.45, a carrier 22× water whose law mixes
  toward glycerine's, so +30 °C now thins it ~3.7× (3.93 read; water's old flat 2%/K back gives
  1.89). Real physics, so the check is what is wrong: with plain water poured (Thickness 0) the
  probe reads 1.29, under water's own 1.83, because 30 steps of water are not drag-limited. Next:
  a drag-limited read (a steady push, mobility = speed / force) against the poured liquid's own
  law; the bar is the owner's. **k** `lavacycle` 5 is red on the MBP alone, bit for bit the same at
  ce4a1bd and e2e9473 (its no-cool-glass control falls 0.45 and rises 0.68 in the second minute;
  the Air reads 0.08 and 0.18): the MBP's GPU sends the control's wax round. Not a merge: the
  control's physics on Apple's newer GPU, after launch unless 50h-5 says otherwise. **l** `squeeze`
  "every kick reaches the plate": the Air let 2 of 42 go with 1 stall, 1 with none; the MBP at the
  same commit 43 of 43 and 42 of 42 with 0 stalls. Runner-dependent (the Air, 47p-7c-2h). ~~**m**~~
  `phone` "Play: on a page 600 ms late": a race in the check, red on GitHub's Mac, the Air and the
  MBP, green once (the Press drawn at 4.2 s): when the landing is handled after the finger has
  lifted (1.2 to 1.8 s against a hold of 0.85 s) no frame falls inside the hold. **Shipped**: the
  hold counts from the landing handled and drawn, then the same 150 + HOLD_MS + 250 ms; HOLD_MS and
  every read unchanged (Air 12-08 from the branch: phone 404/404 twice, the slow page's landing handled 1.24 s late and the dropper drawn first; magnet 16/16, spin all).
  **d, e, f, i (plan run 12-08 1:17 PM)**. ~~**f**~~ **Shipped**: not the physics of either PR but
  the step it met. #1197 (38s) has the clear film drag as mineral oil over the plate's own carrier
  (about twice the default clear liquid's viscosity) where it was a fixed fifty times water's; put
  that 50 back and lace 2 passes (0.88, 1.47), so the split is #1197, not #1201 (whose heat laws
  are 1 at room temperature). Real physics, and the flow under a film now runs at the plate's
  speed: the dye went 11.8 cells in the three seconds where it went 1.0. The film was carried in
  two fixed substeps clamped at 0.45 of a cell (on the reasoning that its grid is a third of the
  dye's, untrue at 384² and under, where it is the solver's), so a kick's first steps out-ran it
  and the bump fell behind the flow that carries it. Now the film takes the colour's planned
  substeps (`filmAdvectPlan` on carryPlan's pairs, `src/gpu/fluid/filmCarry.ts`): lace 2 0.88 and
  1.55 (want 0.96 and 1.44 within 12%; main 0.60 and 0.96), the same as eight fixed substeps.
  **d** found: the real-seconds law's amount at 192², not the step it is taken in (the Air,
  maclock, 0bf278f): main 97.7%; the Cahn–Hilliard amount from before #1186 98.6%; the same amount
  as main in four smaller substeps instead of three 97.7% to the digit; main at 384² (the looks'
  grid, where the law gives the old amount) 98.8%. At 192² the 53-3g floor holds the edge at
  256²'s relaxation a second, and a bubble strains it harder than that: the fix is 53-3h (the hold
  read off the flow's strain), which its own audit found passes this line (98.6%) and waits on
  53-3d. A check change (384², or a bar) is the owner's call. **e** found: #1255 (56-1a, the thin
  gap carries momentum again; bisected in the cloud from 50c6ba4, 0.00024, to cafc970, 0.00051).
  With `inertia: 0` on main 0.00024; at 120 steps a second 0.00055 against 0.00051 at 60, so not
  the step: the liquid's own inertia, which the check's premise (Stokes's reversible flow, the
  zero-inertia limit) leaves out. A read with the momentum off for the carry's ratchet, the bar
  unchanged, is the owner's call; ~~**e**~~ **Shipped** (the owner's card, 12-08: heat and ferrokick, oilride stays red): line 2 asks with `inertia: 0`, the momentum's drift printed (2/2, 0.00024; with it 0.00050). ~~**i**~~ **Shipped** (the same card): line 6 reads the gap's drag itself, kΔt = 1/r −
  1 from a kick's per-step decay r (the implicit drag; the projection does not depend on k for one
  viscosity): cold drag times 0.3338 s and 0.0149 s against the gap's 12ν/h² (0.3333, 0.0149); cold
  over warm at +30 K water 1.833 against Vogel's 1.841 (the tables' 1.0016/0.5465 = 1.833), the 0.45
  carrier 3.658 against its law's 3.668; heat 15/15. Bar 5% of the poured liquid's law (was 1.4 to 1.8,
  which water's own 1.84 fails). **d** stays red until 53-3h (the owner's choice).
- **19ak-44. Main's new reds from the Logo Reveal (#1359) and the touch chords (#1362)** (plan run
  12-08 10:17 PM; main 29e0841, deploy 48232703693, its Build and deploy green; read against
  542b947's run by FAIL lines). **Shipped**: ~~**a**~~ `rig` "docs/osc.md: its actions are the
  protocol's": #1359 added the `logo-reveal` remote action and the OSC page lacked it; the page
  now lists it. ~~**b**~~ `readable` "desk Settings › mark: Reveal logo 0.50": the new button
  drew `disabled:opacity-50` with no logo loaded; now 65% and 13 px medium, as the other buttons in
  that section. ~~**c**~~ `assistant` "the relay's room keys are the page's": #1359 put
  `logoRevealBeats` in `RIG_KEYS`; `server/assistant-room-keys.json` rewritten with
  `node scripts/assistant.mjs --write`. ~~**d**~~ `phone` "two fingers landing together are the
  Finger chord on the full layout too" (dropper → dropper, the Air): the pair was landed in two
  CDP dispatches, and on the Air's busy page the second came past the count's 70 ms, a late hand
  of the selected tool, which is the app's rule. Both now land in one touchstart, as Play's pair
  is. ~~**e**~~ `phone` "a finger holding Drop with Drop Height up ... one every
  ten steps after": 6 drops over 27 steps on the Air. The app is right: since 46e-7 (#1352) the
  tools pour six drops a second at any step rate, and the Air's plate steps at 30, so one every
  fifth step. The line asked for ten steps, six a second only at 60; it was green before because
  the show shard ran on the MBP. Now asked as one as it lands and one every rate/6 steps of the
  finger's clock, the rate read from the solver at landing and lift (a rate that moves under the
  hold fails). **Not new**: `offthread` quarter (19ak-27c, the owner's bar), `squeeze` "every kick
  reaches the plate" (19ak-43l, Air-only, the fifth shard on the Air this time), `rimhold`
  (38e-2d), the fifth's clean-take gaps at 3.0 and 6.0 s (the Air's machine, a note only).
- **19ak-46. Main's new reds after the music ride (#1399) and the site's December films (#1383, #1400)**
  (plan run 12-09 10:17 PM; main 7e31885, deploy 48466724517, and 7c7996b, 48475063078, both
  with Build and deploy green; read against 64e1f97's run by FAIL lines, then each tools and
  fifth line traced back through every deploy to 12-07 by runner). **Shipped**: ~~**a**~~
  `presskit` "the TV's sample films are the webpage's films, in the same order": #1383 moved
  Hymn to the Dawn to the Lava Lamp and Permafrost to the Chemical Clock on the site and left
  the TV (tvFilms.ts, Sample.java) naming the November looks on purpose, reading 34a-6e as
  "a TV build has to carry new films first". But no TV build in Play names these films yet
  (build 24 and older play the 1920s ones), so only the TV page and the next TV build read the
  list: the five December masters went into the `tv-films-1` release under the same names
  (the November files kept as `<id>-2026-11.mp4`), Effervescence keeps its November film as
  the site does (34a-9g), and both TV lists name the site's looks; the TV app's YouTube list
  (Sample.FILMS) is the six December channel films. presskit 76/77 → 77/77, tvyoutube all
  passed. **Not this thread's code**: ~~**b**~~ `followview` "its section is the one the band
  is playing" (panel chorus while the band played verse, 7c7996b only): green on the next
  deploy (ea4d6ef, which carries #1399) and 3 runs of 3 in the cloud (13/13 each); #1399 touches
  no song-following code (presets, music cords, eargc), so a one-run slip of the follower on a
  loaded GitHub runner; a second red on main gets a bisect of its own. **c** `tools` "blows no
  straw where it was pressed" (11 straw steps; 49 at 83c064f) and `bottles` "Glycerine with
  Cherry Red lays red" (14.66 against 18.60 per push; 15.36 against 18.35 at 83c064f, with
  Syrup Pour): red only where the tools shard ran on GitHub's Mac (83c064f 12-10 00:35Z and
  7c7996b), green on the Air and the MBP before and after (ea4d6ef on the Air: neither line), and
  last green on GitHub's Mac at ae9287e (12-08). Older than #1383/#1399/#1400; GitHub's Mac
  steps at 30, so read it with 19ak-45 (the thirty-step change's press and drop lines) before
  any bisect. `tools` Blow "keeps it" is 19ak-35d (red on every Mac since 12-07); `albumplate`
  "a look taken with Go keeps the plate" is 19ak-38h (red on both Macs since 542b947, 12-08);
  `rimhold` is 38e-2d; jitter `--control` and drawwall's control are the Mac's own recorder
  and pad (19ak-43, notes only). ~~**d**~~ (**shipped** by #1406, 50c-7d-2, 1a6c4ac: eargc 23/23 on main) `eargc` "50c-7d-1: the fold makes
  under 320 B a frame on Classic": 321 B in CI, 326 B in the cloud, red on main 2cc77e2 itself.
  #1385 (50c-7d-1) set its bar on Classic's cords before #1399 gave Classic its beat hands and
  merged after it: the same fold reads 198 B on Classic with 7e31885's presets and 326 B with
  #1399's (Poster 230 B both). Dropping Classic's Sound Drive cord (mid on Turbulence Scale)
  reads 225 B, its Oil Tension cord 241 B, any one hand cord 305 B. Tried in the cloud, no
  change: a numeric `lastNow`, live cords' values in Float64Arrays, skipping the 1x tempo
  multiply; `now`/`dt` through fields read 358 B (worse). The rest is the patch bay's own
  fold (50c-7d-2): find the boxing there before any bar moves (the bar is the owner's call).
  ~~**e**~~ (**shipped** in #1427, 19ak-46e: guard `askFrame` on `gpu.renderer` in `src/components/LiquidVisualizer.tsx` and wait for `governorUp` before `ndiLine` in `scripts/desktop.mjs`) The Mac app job's `npm run desktop` "NDI out" line
  fails off and on for PRs that touch nothing near it (#1380 and #1396 on 12-09, #1404 twice on
  12-10; green on #1368 and #1406). Every red run reads the same way, and every green one the
  other way: red, the page's engine label is empty (`the page ()`), the plate draws 38-47/s
  with NDI off (no solver running), the picture is "not a picture" (0 of 64 cells moved),
  the readback takes 1.5-2.3 s a frame and the receiver gets 0-1 frames in 3 s; green, the
  label reads `WebGPU · 512² · 1.0x of the wall`, the plate draws 3/s with NDI off (the
  solver on the VM), 0.25 s a readback, 20 frames. So on the red runs the plate's engine never
  came up in the take's window on GitHub's VM, and NDI sent the still it had. Not #1375's
  `painted` guard in `grabNdiFrame`: the 12-09 reds came before it merged (07:01Z 12-10).
  Find why the engine label is empty there (no adapter, a lost device, or the intro still
  holding), from the job's own page log, before any bar or wait moves.
- **19ak-47. Main's `gridiso` ring red after the third-order carry (#1411, 53-11)** (plan run
  12-10 5:17 AM; lab12, first red d53c511 run 48523268562, again 6ea7eb5 run 48534114771).
  **Shipped**: ~~**a**~~ (the owner chose on a card, 12-10: smooth the check's ring, keep the bar) "the ring widened evenly:
  the fourfold part of its gain under 0.27" read 0.278. Bisected in the cloud lab: ec32f44 0.211
  (gain 1.088 cells²), d53c511 0.278 (gain 0.672). Not the corner's share: putting ACROSS back to
  the upwind difference read 0.312, a second-order transverse face (the upwind faces' limited
  values, Colella 1990) 0.303. The check's ring was laid all-or-none by each cell's middle, a
  staircase whose own start width swings 3.05-3.77 cells² round the circle; the turn carries it
  round, so each bin's gain compared different pieces of the ring, and the less the carry
  spreads, the more that is the reading (the fourfold part's sine half, -0.21, is the same on
  both commits: the turn, not the carry). With the ring anti-aliased (each cell's colour and
  amount scaled by its coverage from 8 × 8 points, `npm run gridiso`), bar unchanged:
  third-order 0.044 (gain 0.550, width +0.142), second-order 0.184 (0.985, +0.247); with the
  corner's share taken out 0.356 and 0.350, so the bar still parts a carry with the corner from
  one without; a swirl a tenth as fast gains 0.189 and fails the gain line. 53-11's carry code is
  kept (its smear gain stands; this PR changes no source). **b** (open, the owner's call) the
  ring's bars were set on the staircase: WIDEN 0.33 now has room under it (main +0.142; of the
  controls only the second-order carry without its corner, +0.337, reads over it), so a change
  that rounds the ring by blurring it would pass the width line; set it again between main and a
  blur control (more `diff`) before relying on it. GAIN_LEAST 0.5 holds (main 0.550, a tenth the
  swirl 0.189). **c** (lesson, for AG briefs) a brief that changes a carry must name
  `npm run gridiso` and `npm run smear`: AG PR CI runs no lab checks, so #1411 merged with
  this line red in its own commit message.
- **19ak-48. Main's new reds from the soap and beat PRs (#1414, #1399/#1423)** (plan run 12-10
  1:17 PM; Checks run 48617939968 on d88b539). **Shipped**: ~~**a**~~ lab15 `soapbreak` "a drop
  still bursts with the dial up": 1.6% at the top, 0.0% at 0, **1.7% on clean water**. The
  measured drop landed in a pool of colour r 0.3, as `npm run soap` line 3 did until #1414 (the
  owner's card, 12-10: dissolved colour, so a drop into an even pool opens no hole); #1414 moved
  soap.mjs to the drop's own colour r 0.06 and not this copy. Moved the same way, bars kept: top
  35.9%, 0 -0.0%, clean 44.4%, kept 100.00%, 4/4. ~~**b**~~ (shipped: the owner chose on a card, 12-10, to read it as `npm run soap` line 3 does: the drop's own colour r 0.06, 2 s in 40 steps of 0.05 s, read inside r 0.05, over a fifth gone; cloud lab 186 → 105, 43.5% gone; carry 208 → 208) Mac plate
  `physics` "soap drives the dye away" 418 → 415 under the bar 0.6 (the cloud lab reads the
  same 418 → 415): the same pool r 0.35. Moved to the drop's own colour alone it still reads red,
  0.730 of the colour left inside r 0.06 after 90 steps (0.620 after 180; inside r 0.05, as
  soap.mjs reads, 0.610 and 0.502): dissolved colour moves only by the exchange over the gap, so
  a burst clears less of its own colour than it cleared of a surface pool. Which reading and bar
  the line keeps was the owner's (a card, 12-10). ~~**c**~~ Mac open `bassboost` "the press reads kickHit": since 57-1 the seven silent looks
  (PRESS_ONLY, Classic) squeeze on the kick, a 'hits' cord, and Bass Boost reached only 'sound'
  cords on the bass, so on those looks the slider did nothing to the press. Bass Boost is now a
  gain on kick-hit hands after their gate, as the masters are (areaCords.ts `kickBoost`,
  musicCords.ts `setMasters`, sceneMap.ts for a kick cord the fold plays); 1x is today's hand to
  the bit. The line reads every look's press (a level on its route, or the squeeze on the kick
  for PRESS_ONLY), and a new line plays Classic's own squeeze on AreaHands: 15.90, 31.80, 47.70
  at 1x, 2x, 3x on the same 4 kicks; 11/11. **d** (open, code) browser4 `submits` 46n "add
  liquid drop 2, add mix 1 over 23 frames": NOT #1423. The same red on 8c55b67 (before #1414 and
  #1423), green on 9acc867 and on a cloud rerun of d88b539: since 57-1 Classic pours a liquid
  bottle on the kick (pulse, bloom), and `addLiquidDrop`/`addMix` each submit their own command
  buffer, so a counted frame that holds a kick submits 2 to 4 more. The fix is the code's: a
  frame's liquid pours ride one submit (they share named arg buffers, `core.ts` arg, so they need
  records of their own like `applySplats`), not a wider list in the check. **e** (owed, no id
  before) lab13 `bubbleround` worst 15.6 > 15 (the halo 22.6 < 25) and Mac fifth `grating`
  worst channel 88.7% against < 75%: red with no item.
- **19ak-49. Main's device-lost reds from the bubble PRs (#1435, #1436)** (plan run 12-10
  10:17 PM; deploy runs 48697391335 on 615c5f5 and 48722273127 on 438c17e). ~~**a**~~ lab9
  `framegroups` and `glint`, lab `framereads` (its owed lines) and lab22/lab23 `leandisplay`:
  "device lost A valid external Instance reference no longer exists", green at 4bbfa77. Cause:
  SwiftShader can no longer build the whole display. Its GPU process exits 11; under gdb its
  draw threads call a null routine (the pixel program it failed to build). Not one function:
  with #1435's traced bubble taken out piece by piece, dropping any one of bubbleLight's body,
  airHalfGap's extra viewAt or projectorFilm still crashed, and only all three together passed;
  halving lightThrough's spectral copies (forty fewer six-band spectra, ~8k of ~255k inlined
  tokens) did not help. The view decode did: viewTexel returned a private `array<f32, 9>` per
  texel and viewAt mixed them in a counted loop, in two dozen inlined places; now two vec4s and
  the film, mixed as vectors, the same arithmetic. Shipped: whole display builds (Classic 128,
  ~22 s), with room for one more traced-bubble-sized block on top (tried); framegroups 9/9, glint
  29/29, framereads 30/30, leandisplay both shares (see the PR). Lesson with 47z-1f: the whole
  display sits near SwiftShader's line, so a display change is tried with
  `lab.render(160, look('classic').settings, { wholeDisplay: true })` before pushing.
  ~~**b**~~ (shipped: the owner chose on a card, 12-11, "B's light passes untouched": the line now asks the bubble drawn at A, 20+ levels against it off, and not on the wall at B, at most 1 level and a mean under 0.05; 9/9, B 0 levels) `projectors` line 6, cloud and Mac alike: "middle over the
  wall 0.999 at B, 0.913 at A ... mean 2.43 at A and 0.00 at B". The traced bubble (38h-18) no
  longer darkens B's light: with the crossfade at B, A's lamp is out and B's beam never crosses
  the front plate, so the bubble is not on the wall. The old dark band multiplied the finished
  wall, B's light included, which is how the line's "drawn as at A" clause passed. Physically
  the new picture is right; the clause is the bar. **c** (found) Air shards `tools`, `open`,
  `fifth`, `plate` red three runs running on "after 600s something on the owner's Mac still
  listens on a harness's port": node pid 51391 on [::1]:14178, which is `qa.mjs`'s 4178 in the
  owner-mac block (HARNESS_PORT_SHIFT 10000): a qa server left up by an earlier job on that
  runner (cancelled or timed out before its cleanup). Owed: kill it on the Air (one `kill` of
  that pid), and qa.mjs to close its server on SIGTERM so a cancelled job leaves nothing behind. Taken up by 19ak-50, in the workflow, for every harness rather than qa.mjs alone.
- **19ak-50. The Air's Mac shards blocked by a harness server CI left listening** (plan run
  12-11 5:17 AM). The 19ak-49c leftover: `vite preview --port 14178 --strictPort`, ppid 1, up
  sixteen hours, working folder the owner-mac runner's own checkout; every owner-mac shard red
  on macports.sh's 600 s wait (e.g. job 149811977178, run 48734466898). A session's hand `kill`
  was refused by the Air's permission check, so the fix is in the workflow. Cause: harnesses
  start their servers `detached` (a group of their own) and checks.mjs ended a timed-out or
  cancelled check by signalling the check's group, which never reaches that server; the harness
  died before its `finally`, the server went to launchd and kept the port. ~~**a**~~ shipped:
  macports.sh first stops a listener in its block whose working folder is this checkout (CI's
  own, `scripts/harnessreap.mjs --reap`); anything else is still only waited for and named.
  ~~**b**~~ shipped: checks.mjs reads the check's whole process tree before signalling and
  signals it too, on a timeout and a cancel, and after a red check in a shard stops a server
  from this checkout still listening. Held by `npm run macguard` (harnessreap selftest: the
  timeout case red on the old checks.mjs, the group-only control leaves the server up). **c**
  ~~(owed)~~ confirmed 12-11 on main's 5cefa65 run (48825161873, job 150132198587): macports.sh
  named pid 51391 on 14178 stopped, the ports came free and the plate shard's checks ran. **d** (noted, not CI's, left alone) on the Air, `vite preview`
  :4335 from ~/cg-scratch/diskfloor-pr (6 days) and :4199 from ~/cg-scratch/agy-qa33b-6
  (13 days): sessions' runs by hand that never stopped; the unshifted block, so they block no
  shard, but they hold memory; stopping them needs the owner's typed words on the Air.
- **19ak-51. Main's reds at 5cefa65 once the Air's Mac shards ran again** (plan run 12-11 1:17 PM,
  run 48825161873). Each red set against the last runs that got past the port wait (12-09's
  5d3abed and 3b040aa, 12-10's d88b539 to bdb6069) and bisected in the lab where it reproduces.
  ~~**a**~~ shipped: leandisplay's lacing controls (lab23, "lacing changes 0 bytes") were 18l-8a
  (#1445; its parent 66ec820 green). Its depth law read a view nothing had packed yet (gap 0) as a
  gap of nothing and drew the front plate's dye at 1e-4 of itself; now an unwritten gap is the
  rest gap, as plateSurface's gapOf reads it. Lab `npm run leandisplay -- --looks classic`: 0 →
  463 bytes (the parent's 463), both controls green; densedye's lines kept. **b** (open, a
  check's read; not a bar) surface (f) "the front plate's own disc through the same tilt" is
  #1445 too: parent +0.284 px, #1445 -0.258 (lab), Air -0.264, against the ray's 0.288. #1445
  moves no uv (surfaceRays is untouched); it shades the dye by the gap, which under (f)'s steep
  top runs from a tenth of the rest gap to nearly twice it across the band, and that shading,
  meeting Physical's bright ring round the disc, moves every read of the disc's place tried: the
  shadow's weight, its edges at their own half levels (main 0.027, parent 0.284), a coverage
  normalised by a fitted interior level (main -0.227, parent 0.298), a disc four times as dense
  (main -0.003, parent 0.289). Wants a read the depth's shading cannot move, or a scene whose gap
  is level under the front disc while its top still tilts. **c** (open) bodies "moved the oil as
  it moves with them off" (plate): Air 1.3e-3 against 1e-3 (6.9e-4 on 12-09; the MBP 5.8e-4 on
  12-10). Lab: 7.9e-4 at 3b040aa and ec32f44, 9.0e-4 at d53c511 and on, so the third-order carry
  (#1411, 53-11); 7b54f01 (before #1440) 9.0e-4 too. Why bodies on and off part further under
  PPM is 53-11's to find; the bar is the owner's. **d** (open) grating "and under three quarters of
  what the old plate grows" (fifth, MBP and GitHub's Mac): 88.7% (0.46 when written); green at
  3b040aa (MBP), red from d88b539, so #1375 (dye rgba16float), #1411 (PPM), #1418, #1414 or
  #1404; the lab's grating did not finish section 7 here under load (>30 min), so the bisect is a
  Mac run. **e** (not new) pressfacets (bowl 0) and thick (the species' carry 1.02 of the
  colour's) red on the Air since 12-09 at least, green on the MBP. **f** (not new) on both Macs
  since 12-09 or before: airblow, forces, airlens, oilride, rimhold (38e-2d), lavacycle and
  lavaround (the lava family), offthread (19ak-27c, the owner's card). **g** (one run) pools
  (open, MBP): every line ok, then the process did not exit until its 11-minute timeout (4 to 5
  min before). **h** (cloud, known) nolight 13, litstage; lab22's depth-law lines (Focus A racked,
  the lens's law) red since 12-10 at least, not in this brief.
  **i** (not code) soapheap's 8-minute timeout on lab14: 12-10's 615c5f5 and 5cefa65 side by side
  in one lab take 1013 s and 1007 s; the same shard's bioluminescence went 10 to 15 min in the
  same runs, so that runner was slow.
  - 2026-12-18, #1700: its **c** (bodies) is closed by this. It said "why bodies on and off part further under PPM is 53-11's to find":   PPM, the dye grid filter and #1673 only moved where the dye sits; the parting is the lamp's heat.
  - 2026-12-18, #1772: its **c** (bodies) is closed by this. It said "why bodies on and off part further under PPM is 53-11's to find":   PPM, the dye grid filter and #1673 only moved where the dye sits; the parting is the lamp's heat.
  - 2026-12-18, #1792: its **c** (bodies) is closed by this. It said "why bodies on and off part further under PPM is 53-11's to find":   PPM, the dye grid filter and #1673 only moved where the dye sits; the parting is the lamp's heat.
- **19ak-52. The Measured guard refuses real summary lines** (found 2026-12-12 landing
  #1520 and #1522). `scripts/measured.mjs`'s `looksPrinted` takes the words before the first
  number as the lead and calls any span with "green" or "passed" in it a verdict unless that
  lead is in the command's source. `npm run quick`'s own last line, `4 of 4 green in 45 s`,
  has no lead (it begins with the number) and `npm run pace`'s `all 17 passed` has a one-word
  lead, so both were refused though the scripts print them word for word, and an Antigravity
  plan-only PR went red on `Check changes named` for quoting them. Fix: match the whole span
  against the command's printed templates (a literal with its `${…}` holes as numbers) before
  the verdict rule, with a self-test line for each. Until then, quote a check's `ok` line. (S)- ~~**19ak-54.**~~ shipped (plan run 12-13 5:17 AM): lab7's `npm run substeps` red at 969df67
  and 59c6779, green at 1087773: substeps median 3 → 7, largest 15 → 33, one carry capped.
  Bisected in the lab: the lab's bundle changes in that window only at #1549 (2w-d-3f, a water
  film's whole pull spread at the body's width), and main with that one change undone reads the
  green numbers step for step. (A first bisect also found #1548 red: two lab runs from worktrees
  sharing one `node_modules` write the same `.cache/lab-page.js`, so give each its own.) On the
  lab's Classic at 256² and sixty the slow share is 0.36, not the 0.98 #1549 took it for, so a
  film was spread at 1.51 cells beside the threads' 0.89, and from the third press the carry's
  fastest face climbed between presses (0.8 → 13.9 cells a step): the films' hold let go, as
  19ak-31 had found the body's width does. Each source at its own width, films apart from threads
  and threads and films both at the body's width all ran away the same; a width anchored at the
  thread's and grown with N³Δt passed substeps but read filmrate 2.52 (bar 2.4). Fix: the width
  stays the thread's and a film's pull is slowed by THREAD_PULL as a thread's is (the question
  #1549 left as 47p-7c-2w-d-3f-c): substeps median 3, largest 13, none capped; filmrate 2.11
  (window's end 1.98), none capped, its control now a film's pull put back whole.
  ~~**b**~~ shipped: lab12's `npm run thincurrent` and `scripts/argnames.mjs` threw
  "s.readHalf is not a function" since #1467 folded readHalf into readTextureRgba; both read the
  current through readTextureRgba now (thincurrent 10/10).
- **19ak-55.** classicdish's web line (`WEB_DARK`, PLAN 38w-17) asked its control (wash dye
  cleared) for `dark6 === 0` exactly, and read 0.1% on seed 1 (the same at a1503de, before
  #1561/#1562) and a few hundredths of a percent on seed 2, so the line failed on its control
  alone while the real web read 1.93–2.36 levels of spread and under its bar. The control is
  an instrument check (a clean dish must read clean), not a picture bar, so it gets a floor,
  `WEB_CLEAR_DARK` = 0.5%, still about 30 times under the web's 15.9% dark share when the line was written. It moved a
  check's bar, so the owner chose it on a card (12-13: 0.2%, 0.5% or exactly 0; he took 0.5%). Open: where those few control pixels sit
  (not traced).
  **b** (12-13, one run each, cloud Node): `npm run eargc`'s 50c-7d-4d line "render branches"
  read 1355–1358 B a frame (bar 800) in 3 of 14 runs on 7f15533 and 605–623 B in the other 11, the
  same ~750 B jump each time, so it is intermittent, not a step: what allocates on some runs
  is open (the window 821aa17..7f15533 holds only #1562, which does not touch makeTick).
- **19ak-57. Main's lab parts cut at 25 minutes again** (plan run 12-13 10:17 PM, main 5376616).
  ~~**a** the parts~~ **shipped**: 7 to 10 of the 28 `lab` parts were cancelled at the job's bound
  on every finished main deploy from 12-09 to 12-14 (not 7f15533..a42afb7: 7f15533's own run
  lost seven). Not one commit and not the runners: per-check times read from six deploys' logs
  (48232703693 … 49196436164) show checks added to parts with no room after 19ak-40's
  rebalance (smear in lab8, never finished; bubbleround, bubblenotch, bubblespoke and
  bubbleoptics in lab13, 38 minutes of checks, tiers and the rest never reached; soapheap and
  mixpace beside glow in lab14; gardenpump beside foamoptics; backfoam beside the lean
  display's half; the logo reveal at its 10-minute timeout in lab6) and two checks grown to the
  bound alone (garden 22.9 on 12-09, cut from 12-11; satellites 21.6 to 24.8). Runners still
  draw tiers about 1.8 apart (garden's first five gardens 10.3 and 18.6 minutes). Now: garden
  in three entries (`--part=grow` and `--part=pour` in lab20, `--part=fail` lab36), satellites
  in two (`--part=population` lab25, `--part=rest` lab32; the population and its pushless
  control are 18 of its 21 cloud minutes), 28 → 36 lab parts packed to 18 minutes on the
  slowest of the six runs, and a guard so it does not come back: every lab check carries its
  `minutes` in checks.json and `npm run checks` fails a part of two or more whose minutes add
  past 18 (`PART_ROOM`), on the PR that fills it. The bound stays 25. The Mac's `renders`,
  last in `open` and cut there on every deploy since 12-13, moved to `fifth`.
  ~~**a-2**~~ **shipped with 19ak-59** (2026-12-14): the minutes read off deploy 49263054522
  (main 18d4110, the first finished run after #1579). That run's other lab checks took 0.80 of
  their slowest-runner minutes (median of 56), so a check measured there for the first time is
  set to its time over 0.80: smear 19.5 → 24, backfoam 10.4 → 13, garden grow 4.3 → 5.4, fail
  8.3 → 10.4, pour 4.8 → 6, satellites rest 2.5 → 3.1; ten more ran past their minutes and
  were raised to the time (foamlight cords 19.1, bubbleoptics 10.6, mixpace 5.5, substeps 3.8,
  tiers 2.4, thinlens 1.4, domesurface 1.0) or to the bound where they were cut at it (airedge,
  satellites population 25). Smear has lab33 to itself (timeout 20 → 24), foamlight cords
  timeout 20 → 24, hdrscreen beside bubbleoptics in lab30, and a 37th part, lab37, holds
  soapheap (19ak-59) and darkfield. 37 parts, fullest 18. The logo reveal's 14 is a reading
  from the cloud, to replace with main's next finished run. **a-3 open:** alone near the bound, satellites'
  population (about 21.5 on the slow runner), oilpace 22.4, airedge 21 and glow 20.8; a cheaper
  run of each is a bar change, the owner's. faraday's `break` is still 19ak-40b.
  **b open, one-run lines to read on the next finished run:** `garden` 4 "the walls hold" is
  not new: 0.229 on 12-09, 0.257 on 12-10 and 12-11, 0.251 since 12-12 (19ak-40g, 19ak-38d-2e: the bar or reference is the owner's),
  hidden behind the cut until now; the macOS tools shard's `moving` "with the music through most
  of it — sound in 0 of 1 seconds" (5376616 only, window 77b3b08..5376616); ~~fifth's "mix gap
  seen" buffer without COPY_DST~~ (fixed by 47p-7c-2w-d-3h's PR, #1575: `ensureMixGap` adds COPY_DST) (WebGPU error in 5376616's fifth log), 19ak-53's family (a
  buffer cleared that was made without COPY_DST) on a buffer 19ak-53 did not touch.
  **c open, the Mac's `open`:** neonmix ("Cyberpunk Neon's neons stay apart", joined 12-12)
  takes 10.5 minutes on the owner's Mac and is red, which took open from 15.6 minutes
  (12-09) past its 25; with renders moved, open runs about 23.6, past the Mac's 18-minute room.
  A sixth Mac shard or a cheaper neonmix; the Mac lanes are the owner's (mac-lanes.json).
- **19ak-59. Main's reds after the lab repack** (plan run 12-14 5:17 AM, main 18d4110, deploy
  49263054522, the first finished run after #1579's 36 parts). FAIL lines diffed against
  f47ad83's run 49230273490 by text: one line is new, the album's (b below); every other lab red
  was there too, in the part it had then, and dated from older deploys' logs. **Shipped:**
  - `bubbleround` "in oil, no grid in the relief by a bubble" (lab29): the ring 9.6 levels round
    a circle past a round picture's, bar 8. Green on ac66a8b's deploy (12-12 00:42 UTC, 5.4), red
    from 5a4f9ae's on; in the cloud e990a3c (38h-18b, #1472) reads 9.6 and its parent 5.4. 38h-18b
    gave the meniscus the oil's index, so total internal reflection starts at s 0.68 rather than
    water's 0.75, and that cliff, most of the ring's light in a step, now lies inside the ring the
    line reads (0.85 to 0.97 R); the shader's four samples a quarter pixel apart across the
    radius caught it at a different place on each pixel round the circle. Not the oil read
    itself: the bubble sits wholly in oil, and reading the share off the body round it instead
    of the pixel's own line left 9.6. Eight samples an eighth apart draw 5.7, every line green
    (`wgsl/plate/bubblesDrops.ts`); only pixels on a bubble's band pay for them.
  - `logoreveal` "a MIDI pad's Reveal Logo does nothing": not so. #1462 (31f-2, 12-11) put
    `askMixAction` before `askMoment` in App's action switch default, and the check read the
    old line word for word; it now reads that the default still reaches `askMoment`. Its lab half
    was not hung: 8.2 and 8.9 minutes green on 12-11, then its 10-minute timeout on every
    finished deploy from 12-13; in the cloud every lab line is green in about 19 minutes beside
    two other lab checks. Timeout 16, lab31 to itself, minutes 14 (to re-read, 19ak-57 a-2).
  - `soapheap` (lab30): 5.9 and 7.2 minutes green on main's runners, its 8-minute timeout on
    the other four of six deploys from 12-13 (19ak-51i's slow runner was the same thing).
    Timeout 12, minutes 10, lab37.
  - Old, with items already: `backfoam` E and F (lab34) red the same since 12-07 (19ak-42d);
    `garden` 4 (19ak-40g, 19ak-57b); `nolight` 13 (19ak-51h); fifth's grating and rimhold, plate,
    show and tools as on f47ad83. lab3 (airedge), lab18 (faraday break) and lab25 (satellites
    population) cut at 25 alone: 19ak-57 a-3, 19ak-40b.

  **b open, the album's Go line on the MacBook Pro** (`npm run albumplate -- --owed=carry`,
  fifth): "a look taken with Go keeps the plate", pattern correlation 0.590 against 0.6 on
  owner-mac-b, read 579 ms after the Go. Not a change in the app: the same line read 0.614 to
  0.756 on the previous seven deploys (0.661 on the Air the run before), a reading that sits
  at its bar; it reads at a wall-clock time, so how far the plate has moved by then depends
  on the machine's steps in those milliseconds. Read it at a step count instead of milliseconds, or the bar is the
  owner's. **c open:** the lone parts at the bound are 19ak-57 a-3.
- **19ak-58.** (2026-12-14, found by 47p-7c-2w-d-3h) `npm run pinch`'s last line, "the dish makes
  and loses no oil (its total within 0.1%)", fails on main on the cloud (Dawn, 5376616): 17940.2 →
  17868.1 cells' worth, −0.40%, with the other five lines green, and every variant 2w-d-3h tried
  read the same (−0.40 to −0.48%), so it is not the capillary step. Not traced. pinch sums Σ c̃,
  the oil's area; since #1544 the conserved total is the volume, Σ c·h over the rest gap, and
  since #1569 (2w-d-3e) the oil a trough's bead holds (B, `lab.mixBead()`) is apart from c, which
  oilkept and classichand count and pinch does not. Next: run pinch on a42afb7's parent to see if
  #1569 made it, and read its total as oilkept reads its volume (Σ c·h/rest + Σ B).
- **19ak-60. The 12-14 PR salvage** (weekly sort, docs/handoff.md "When a PR stops moving")
  **shipped**: four PRs open, one labelled `owed-claude`, 39 closed unmerged since 12-07. No draft
  idle 7 days, no open re-carry pair, no ownerless Antigravity PR but #1578. Every closed PR is
  on main through its re-carry (#1586 for #1571/#1574, #1587 #1584, #1526 #1518, #1515 #1503,
  #1556 #1553, #1484 #1466/#1473/#1477, #1460 #1455, #1440 #1437/#1438, #1445 #1422, #1419
  #1412, #1404 #1389, #1363 #1327/#1329/#1344, #1339 #1341, #1358 #1360), already on main (#1454,
  #1356's Logo Reveal), open in its successor (#1582 → #1593), or a plan item naming its branch
  (12-07's #1181, #1202, #1203, #1205; 12-12's #1451, #1459). Nothing lost. #1578 (52-10) sent
  back to 52-10 with its branch and what is left, and closed (rule (c)).
- **19ak-64. Main's reds at c13a98e and f05739c** (plan run 12-16 1:17 PM; deploy runs 49825087348
  and 49871776571). Every red check named against every finished Mac and lab shard on main back to
  f726d78 (12-15), with the runner that ran it (the plate, tools and show shards now land on the
  Air, `owner-mac`, or the MacBook Pro, `owner-mac-b`, run by run, and some lines read differently
  on each). The brief's acb119b list missed the Mac shards that had finished there, so most of
  "new at c13a98e" was already red at f726d78 or acb119b, before #1635, #1634, #1630 and #1637:
  plate `surface` (f), `airblow`, `forces`, `airlens`, `oilride` on three plates (19ak-62 g,
  52-13a-7); fifth `grating`, `rimhold`, `filmhold` 9377→9043 (19ak-62 d), `albumplate` Go's
  control, `rhythm` kick (red at 69ced65); show `lavaround`/`lavacycle` (19ak-63, #1638),
  `engineworker` and the frame's thread (19ak-62 h), `droplands` Classic calm (31.9 at f726d78);
  open `regrid` (19ak-62 e), `startup`, `grain`, `classicdish` 38w-17 (its AG brief); tools
  `jitter` control (47p-7c-2v on the MBP); lab21 `oilpace` (19ak-63 b, #1638), lab20, lab33
  (19ak-62 i), lab34. Gone green: plate `bodies` (#1619), fifth `renders` and `depth`, tools
  `moving` (the take 30.8 s of 30 on the Air: **19ak-62 a confirmed**) and the tool lines.
  - **a. Shipped: `dropwindow` threw before its first line** (fifth, f05739c: `TypeError` reading
    `dyedApart`). #1619's `ownDye` asks `sim.seeds.dyedApart` on every drop; it gave toolrate's
    stand-in plate the field and not dropwindow's. Now dropwindow's plate carries
    `seeds: { dyedApart: null }` (not dyed apart: each drop keeps the colour it is handed, as
    before). 13/13 in the cloud.
  - **b. Shipped: Foam Optics' lab bound** (lab19, alone): main's 42 finished runs from 0cf211f
    (12-14) read the job 8 to 15 minutes green and stopped it at 15 on 10, never at a line, with
    no trend by merge. Minutes 17, timeout 22 (19ak-62 c's logoreveal rule).
  - **c. Open: `splitcarry` "old: the whole dye the same both ways"** 0.000410 of 7.09 (5.8e-5,
    bar 1e-6) on the MBP at f05739c, 4.96e-7 there at acb119b; the Air read 1.51e-7 at 0ea5b0a
    (#1619 in, #1639 not). #1639 changed the plate the check lays (the old plate's largest cell
    6.73 → 7.09, the same in the cloud), and the cloud's software adapter still carries it to the
    bit both ways, so it is Metal's rounding at one cell of the new plate or a real split in the
    old plate's one pass. Read on the MBP under maclock: main, main less #1639, main less #1619's
    edge-only levelling.
  - **d. Open, older: `thick` "the species riding the colour's carry costs"** red on every Air run
    sampled from 12-11 (the pair adds 1.03 to 1.12 of the colour's carry against the Air's 0.75;
    it was 0.60 on 11-29) and at the MBP's 0.95 bar on the MBP (0.93 to 0.95 green, 0.98 at
    f05739c). The pair saves nothing on the Air now: find which merge between 11-29 and 12-11
    made the species ride dearer (50h-5's bars are the owner's).
  - **e. Open, flaky: tools `drawwall --app` control** "lands on the wall elsewhere" red on the Air
    at 6342749, 0ea5b0a and f05739c and on GitHub's Mac at 6bdb71b, green at c13a98e, 4c4e8bb,
    f726d78: the display's own frame changed by a median 10 against the control's 12, so a plate
    moving under the control reads as the touch. The control should hold the plate still.
  - 2026-12-17, #1648: c (now 19ak-64c): the lead in the plan row (Metal's rounding at one cell of #1639's plate, or a real   split in the one pass) was half right: the two orders differ only by Metal's rounding, and the   dye grid filter grew that thirtyfold. The one pass and the three carry the same dye.
  - 2026-12-17, #1654: offthread (19ak-27c) and engineworker (h) read red on every real-Mac run since 12-15 on both   Macs (Air 0.66 median ratio at edde3b3); the owner's call on the line stands, now in   `docs/plan/needs/19ak-64h-worker-lateness-bar.md`. Its "Known, not new" list held for this deploy; the brief's "new at edde3b3" came   from comparing one deploy against one, where these lines flip run to run and the shards swap   Macs. `culprit --line` with `--back 40` dates a line in one call and counts its earlier reds.
  - 2026-12-17, #1656: lab33 red at edde3b3 is the smear timeout (53-4), not a new fault; owned by PR #1651.
  - 2026-12-17, #1656: open e ("drawwall --app control flaky on Air") is explained: same cause as the landing line.
  - 2026-12-17, #1667: d explained; the red is a real cost change, not a regression in the pair kernel.
  - 2026-12-17, #1698: c (now 19ak-64c): the lead in the plan row (Metal's rounding at one cell of #1639's plate, or a real   split in the one pass) was half right: the two orders differ only by Metal's rounding, and the   dye grid filter grew that thirtyfold. The one pass and the three carry the same dye.
  - 2026-12-17, #1698: offthread (19ak-27c) and engineworker (h) read red on every real-Mac run since 12-15 on both   Macs (Air 0.66 median ratio at edde3b3); the owner's call on the line stands, now in   `docs/plan/needs/19ak-64h-worker-lateness-bar.md`. Its "Known, not new" list held for this deploy; the brief's "new at edde3b3" came   from comparing one deploy against one, where these lines flip run to run and the shards swap   Macs. `culprit --line` with `--back 40` dates a line in one call and counts its earlier reds.
  - 2026-12-17, #1698: lab33 red at edde3b3 is the smear timeout (53-4), not a new fault; owned by PR #1651.
  - 2026-12-17, #1698: open e ("drawwall --app control flaky on Air") is explained: same cause as the landing line.
  - 2026-12-17, #1698: d explained; the red is a real cost change, not a regression in the pair kernel.
  - 2026-12-17, #1772: c (now 19ak-64c): the lead in the plan row (Metal's rounding at one cell of #1639's plate, or a real   split in the one pass) was half right: the two orders differ only by Metal's rounding, and the   dye grid filter grew that thirtyfold. The one pass and the three carry the same dye.
  - 2026-12-17, #1772: offthread (19ak-27c) and engineworker (h) read red on every real-Mac run since 12-15 on both   Macs (Air 0.66 median ratio at edde3b3); the owner's call on the line stands, now in   `docs/plan/needs/19ak-64h-worker-lateness-bar.md`. Its "Known, not new" list held for this deploy; the brief's "new at edde3b3" came   from comparing one deploy against one, where these lines flip run to run and the shards swap   Macs. `culprit --line` with `--back 40` dates a line in one call and counts its earlier reds.
  - 2026-12-17, #1772: lab33 red at edde3b3 is the smear timeout (53-4), not a new fault; owned by PR #1651.
  - 2026-12-17, #1772: open e ("drawwall --app control flaky on Air") is explained: same cause as the landing line.
  - 2026-12-17, #1772: d explained; the red is a real cost change, not a regression in the pair kernel.
  - 2026-12-17, #1792: c (now 19ak-64c): the lead in the plan row (Metal's rounding at one cell of #1639's plate, or a real   split in the one pass) was half right: the two orders differ only by Metal's rounding, and the   dye grid filter grew that thirtyfold. The one pass and the three carry the same dye.
  - 2026-12-17, #1792: offthread (19ak-27c) and engineworker (h) read red on every real-Mac run since 12-15 on both   Macs (Air 0.66 median ratio at edde3b3); the owner's call on the line stands, now in   `docs/plan/needs/19ak-64h-worker-lateness-bar.md`. Its "Known, not new" list held for this deploy; the brief's "new at edde3b3" came   from comparing one deploy against one, where these lines flip run to run and the shards swap   Macs. `culprit --line` with `--back 40` dates a line in one call and counts its earlier reds.
  - 2026-12-17, #1792: lab33 red at edde3b3 is the smear timeout (53-4), not a new fault; owned by PR #1651.
  - 2026-12-17, #1792: open e ("drawwall --app control flaky on Air") is explained: same cause as the landing line.
  - 2026-12-17, #1792: d explained; the red is a real cost change, not a regression in the pair kernel.

- **19ak-64c-2** (S, Claude, open) The filter's other two hard gates, the toe (`6.0 * (here - mn)
  > mx - here`) and the room (`|e| > 1e-20`), still switch on one comparison. Neither grew the
  nudge in the lab (the weight alone took it under the bar), but they are the next place a
  device's rounding could tip a cell. Soften them only if a check reads a tie there.

- **19ak-64e-2** drawwall --app's controls prove less on a calm look. The first control's peak bar is
  3 × the drift read once before any drop: 3 on Milk Marble, while the landing drop's leftover still
  moves cell 21 by 15–19, so leftover motion alone could clear it (the Mac's 134–135 shows the drop did
  arrive). The second control has no peak bar at all, so a drop that never arrives passes (true before
  this change too). A fresh drift before each control and a floor such as a quarter of the landing
  peak would close both; that is a bar change, so it waits on the owner's word.

- **19ak-64d-1** (S, open, needs the owner): the fused colour+species carry no longer saves time
  since PPM (#1411). Either the bar follows the new cost (the pair's real saving is now the second
  dispatch and the per-face scalars, a few percent), or the species goes back to riding its own
  carry and the fused kernel is retired, or a pair kernel is written that shares the per-field
  loads too (see Notes for the one tried). Not touched here: never the bar without the owner.
  - 2026-12-17, #1667: tried and dropped: a workgroup tile (14×14 texels with a halo of 3, one load per texel per   field, barriers) for both fields. Bit-faithful (the exactness line 3.58e-7 both fields), but the   pair read 711 ms on SwiftShader against 288 (share 3.50): barriers and workgroup memory are slow   there, so the cloud cannot judge it; only a Metal run could. Not shipped.
  - 2026-12-17, #1667: the cloud's software timing tracked the Air before (0.75 against 0.74–0.83) and after (0.86   against 1.00) only loosely: a candidate that wins in software still needs the Air's reading.
  - 2026-12-17, #1698: tried and dropped: a workgroup tile (14×14 texels with a halo of 3, one load per texel per   field, barriers) for both fields. Bit-faithful (the exactness line 3.58e-7 both fields), but the   pair read 711 ms on SwiftShader against 288 (share 3.50): barriers and workgroup memory are slow   there, so the cloud cannot judge it; only a Metal run could. Not shipped.
  - 2026-12-17, #1698: the cloud's software timing tracked the Air before (0.75 against 0.74–0.83) and after (0.86   against 1.00) only loosely: a candidate that wins in software still needs the Air's reading.
  - 2026-12-17, #1772: tried and dropped: a workgroup tile (14×14 texels with a halo of 3, one load per texel per   field, barriers) for both fields. Bit-faithful (the exactness line 3.58e-7 both fields), but the   pair read 711 ms on SwiftShader against 288 (share 3.50): barriers and workgroup memory are slow   there, so the cloud cannot judge it; only a Metal run could. Not shipped.
  - 2026-12-17, #1772: the cloud's software timing tracked the Air before (0.75 against 0.74–0.83) and after (0.86   against 1.00) only loosely: a candidate that wins in software still needs the Air's reading.
  - 2026-12-17, #1792: tried and dropped: a workgroup tile (14×14 texels with a halo of 3, one load per texel per   field, barriers) for both fields. Bit-faithful (the exactness line 3.58e-7 both fields), but the   pair read 711 ms on SwiftShader against 288 (share 3.50): barriers and workgroup memory are slow   there, so the cloud cannot judge it; only a Metal run could. Not shipped.
  - 2026-12-17, #1792: the cloud's software timing tracked the Air before (0.75 against 0.74–0.83) and after (0.86   against 1.00) only loosely: a candidate that wins in software still needs the Air's reading.
- **19ak-63. Main's oil and Lava Pop reds from 47z-1d (#1632)** (plan run 12-15 10:17 PM, main
  acb119b). Green at 6728099, red from 69ced65: lab21 `oilpace` ("256²/60 lost -0.00% of the small
  drops' oil", 384²'s loss "0.594 of 256²'s") and lab10 `rimdye` line 2 (the control "1.0x").
  #1632 made two changes; the lab split them (SwiftShader, `rimdye`): the control at 29.4x with
  its mobility taken back out and the cap kept, 1.0x with the cap taken out and the mobility kept.
  **One cause for both: the oil no longer dissolves.** The Cahn-Hilliard step's mobility is now
  4c(1-c), zero in pure water, which is 53-3d (real oil barely dissolves, so real drops do not
  ripen), landed by #1632. Both checks were built on the old step's oil dissolved in the water:
  - **a. `rimdye` shipped**: 18a-23's leak was the oil's colour levelled through the haze of oil
    the old step bled into the water out to the rim (0.79% of full in the last 0.05 of the radius,
    measured on the old step). Now the water holds none, so the control's open faces had nothing
    to level through. The dish is laid in a 0.4% mist of oil (droplets too fine for the grid),
    which the new step keeps (0.41% still at the rim after 600 steps): 5/5, kept 99.971%, the
    control 54.55 gone (17.6x); bars unchanged. 0.4% is an input chosen after the runs, and that a
    stir leaves such a mist is assumed, not measured: owed, a stirred Lava Pop's rim read in the
    app. Measured at 0, 0.2, 0.4, 0.8 and 3% (scripts/rimdye.mjs has the table): at 0.8%, the old
    step's own rim haze, line 4 is red (3.88 against 2.90 off, bar 3.73; 11.85 at 3%), so 18a-24 (c).
    Tried and dropped: a Lava Pop body laid across the rim (the dish lost 1% in both builds, 87
    with Oil Bodies off: a body at the rim drains whatever the faces do).
  - **b. `oilpace` stays red (53-3d-1)** (**Shipped 2026-12-17**, #1649: rebuilt on a soft edge, `docs/plan/log/2026-12/17-19ak-63-oilpace-lava.md`): its lab lines measure ripening, which insoluble oil does
    not do at any grid or rate, so lines 0 and 3 cannot pass and line 2 reads 0 against 0. The
    pace itself (mixCHPlan's seconds and cells) is still held to the bit by line 1 in node. The
    lab witness has to be rebuilt on something the degenerate step still does in its own time
    (**53-3d-1**): a water ring between two oil bodies closing with Film Hold 0 (`compounddrop`
    line 1 closes it at 3 s), timed at 60 and 30 steps a second and at two grids. Not loosened
    here. Not a smeared edge either (e).
  - **c. lab6 `inktitle --thin` at its 16-minute timeout** (acb119b): neither #1632 nor #1633.
    The same cloud machine, one run each, nothing beside it: 11 min 02 s at 6728099, 11 min 17 s
    at acb119b, 5/5 both. On CI it took 8 min 38 s at 6342749 and 13 min 40-44 s at 242a74e and
    f726d78 (the runner tiers 37x-10g's why names), so the slow tier already sat at 13.7 of 16.
    A check near its bound (19ak-57 a-3), not a red line; its timeout not touched here.
  - **d. owed: the rest of 53-3d's re-read.** 53-3d's audit (12-06, Metal) found this mobility
    red in `bodies` (16/17), `oilride --plate=old`, `lavaround` (3/5: the wax's small blobs no
    longer dissolve, and its own control blinded as `rimdye`'s was) and `lavacycle` (5/7: faint
    haze clears slower, 53-3i-1). They run on the Mac shards, which were red for other causes
    before #1632 (19ak-62) and could not tell. Re-read them on the Air first: a Lava Lamp haze is
    a launch look's picture.
  - **e. found (53-3j): a soft oil edge spreads into a haze.** A disc laid with an 8-cell ramp
    (Classic's settings, thin gap, Oil Tension 0.9) sharpens at 256²/60 (mean width 5.3 → 2.4
    cells in 3 s) but spreads at 256²/30 and 384²/60 (5.3 → 13.8 and 14.7 cells in half a
    second), with either mobility; with Oil Tension 0 nothing moves. Find which pass spreads it:
    a show's carries leave soft edges at every rung.
  - 2026-12-17, #1649: b shipped (oilpace on a soft edge, 53-3d-1); d-1 `lavacycle` and d-2 `lavaround`   fixed. Open: **d-3** `oilride --plate=old` "the oil's colour stays in the oil" 98.6% → 98.0%   (bar 98.5%), #1632's mobility (98.6% with it reverted; the flux cap reverted 98.0%). Read twice   on Metal byte for byte (98.1%), so no noise. The colour stranded in open water fell (0.35% →   0.32%), so the colour stays with its oil; what moved is the oil's own share in cells over half   full, with insoluble oil's soft edges (53-3i-1). Owed: read the oil's own share over half at the   start and the end; if it is the oil's, the line reads colour per oil, not per cell. Not   loosened. **d-4** `bodies` line 2 (2.4e-3 → 1.5e-3 a cell, bar 1e-3) red at both commits,   older than #1632: 19ak-51 c's.
  - 2026-12-17, #1698: b shipped (oilpace on a soft edge, 53-3d-1); d-1 `lavacycle` and d-2 `lavaround`   fixed. Open: **d-3** `oilride --plate=old` "the oil's colour stays in the oil" 98.6% → 98.0%   (bar 98.5%), #1632's mobility (98.6% with it reverted; the flux cap reverted 98.0%). Read twice   on Metal byte for byte (98.1%), so no noise. The colour stranded in open water fell (0.35% →   0.32%), so the colour stays with its oil; what moved is the oil's own share in cells over half   full, with insoluble oil's soft edges (53-3i-1). Owed: read the oil's own share over half at the   start and the end; if it is the oil's, the line reads colour per oil, not per cell. Not   loosened. **d-4** `bodies` line 2 (2.4e-3 → 1.5e-3 a cell, bar 1e-3) red at both commits,   older than #1632: 19ak-51 c's.
  - 2026-12-17, #1772: b shipped (oilpace on a soft edge, 53-3d-1); d-1 `lavacycle` and d-2 `lavaround`   fixed. Open: **d-3** `oilride --plate=old` "the oil's colour stays in the oil" 98.6% → 98.0%   (bar 98.5%), #1632's mobility (98.6% with it reverted; the flux cap reverted 98.0%). Read twice   on Metal byte for byte (98.1%), so no noise. The colour stranded in open water fell (0.35% →   0.32%), so the colour stays with its oil; what moved is the oil's own share in cells over half   full, with insoluble oil's soft edges (53-3i-1). Owed: read the oil's own share over half at the   start and the end; if it is the oil's, the line reads colour per oil, not per cell. Not   loosened. **d-4** `bodies` line 2 (2.4e-3 → 1.5e-3 a cell, bar 1e-3) red at both commits,   older than #1632: 19ak-51 c's.
  - 2026-12-17, #1792: b shipped (oilpace on a soft edge, 53-3d-1); d-1 `lavacycle` and d-2 `lavaround`   fixed. Open: **d-3** `oilride --plate=old` "the oil's colour stays in the oil" 98.6% → 98.0%   (bar 98.5%), #1632's mobility (98.6% with it reverted; the flux cap reverted 98.0%). Read twice   on Metal byte for byte (98.1%), so no noise. The colour stranded in open water fell (0.35% →   0.32%), so the colour stays with its oil; what moved is the oil's own share in cells over half   full, with insoluble oil's soft edges (53-3i-1). Owed: read the oil's own share over half at the   start and the end; if it is the oil's, the line reads colour per oil, not per cell. Not   loosened. **d-4** `bodies` line 2 (2.4e-3 → 1.5e-3 a cell, bar 1e-3) red at both commits,   older than #1632: 19ak-51 c's.
- **19ak-61. Main's three reds at e329863** (plan run 12-14 10:17 PM; dispatch run 49468638050).
  None started that night; dated by every finished run back to 12-05 and bisected in the cloud.
  - **a. `litstage` "no body pixels to measure"**, red since Foam Light was added (11-28, #1086,
    reproduced at that commit): 36a-3. Foam Light is Dark Field 1, and a dye that only absorbs on a
    level plate has no light to take away under dark field, so its dyed and empty frames are the
    same byte for byte (at Dark Field 0 the same look draws the pools as a 65% body, 86 apart). The
    throw also leaves the 15 looks after it unmeasured. A line of its own (c7: none drawn with the
    ring on, dye drawn at Dark Field 0) was built and offered; **the owner chose (card, 12-15) to
    measure Foam Light on bodies of its own kind, its foam walls**: 36a-3, its own thread. Stays
    red until then; nothing of c7 is on main (its first commit is on this PR's branch history).
    **Shipped with 36a-3** (2026-12-15): Foam Light measured on its laid foam, litstage `--controls`
    6/6 on 48 looks.
  - **b. `nolight` line 13 (the shadowgraph's strength)**, 1.37 against a bar of 1.33. Bisected:
    green at a6f4651 (oil 305.3), red from a2a0604 (31s-2f, #1077), which made the cloud trace as
    the Mac does (1.38 there): the cloud's 1.30 was SwiftShader's snapping (31s-2h). Cause: the
    line predicts the oil's lens as 0.8 of its index step, the oil's share of the column, which
    stopped being its lens at 31s-1 (#1035): the path now reads the oil's real height (1.5 mm seed,
    levelled), 0.0823 rest gaps in its middle against 0.110. Built: the prediction reads each
    lens's own path step (`readPath` at the NEAR shots; the pour's must be its index step 0.1416,
    it is; the oil's must match its surface-solver height within 5%), 1.72; the cloud reads 1.03 of
    it, 16/16; bar kept. The owner chose this on a card (12-15).
    Ruled out on the way (31s-2h's first lead): each wall texel lit by its triangles' overlap area
    instead of one centre point moved both lenses together (pour 538, oil 302, still 1.38),
    `npm run caustics` 10/10 with the ripple 1.0% off its law (2.4% before); not kept, about three
    times the trace's fragments for no change here.
  - **c. lab33 `smear` at its 20-minute timeout**: 19 min 31 s green at 18d4110, at the bound from
    9ba157f. A check at its bound, not a red line; #1588 (19ak-57 a-3) gives it 24 alone in lab33,
    so not touched here.
- **19ak-62. Main's reds at 6342749** (plan run 12-15 1:17 PM; deploy run 49632706569, the first in
  days with all five Mac shards finished). Every red dated against every finished shard run back
  to 12-05 (537 runs; a Mac shard that failed with no check named had waited out another job on
  the Mac and ran nothing, so it says nothing). Not lab2 (its own thread).
  - **a. Shipped: a landscape Record-button take in Chromium had no picture** (tools `moving`,
    "the take is as long as the show was recorded — 0.1 s of 30", red on every run since
    fe315bb..2cb9ce1, 12-12). 47p-7c-2w-e-5 (#1529) makes a Chromium take with `captureStream(0)`
    and asks its track for a frame per image; its one asker returned before asking whenever the
    take had no copy canvas, and only the free site's marked video and a 9:16 clip have one, so
    every landscape paid take, the Electron app's included, asked for no frame. Now two askers
    (lib/takeFrame.ts `takeAskers`): in the frame task the track is always asked, off it only a
    copy. `npm run rungs` line 19ak-62a (0 asked on the old asker, 60 a second on the new). The
    cloud's software browser records no take of any kind (the 9:16 control too), so the film
    itself is read by main's next tools shard. The jitter control's "gap at 2.998 s" in the same
    shard records the same way: read it again then.
  - **b. Shipped: dropwindow 10 named the resting dish's feed drop** (fifth, red from 1e3b05e): a
    source pin counting the hand's `dropBottle` calls found four. The fourth is 12-tv-loops-5g's
    feed (#1603, stepRest.ts), a dropper's drop of the area's bottle with its liquid: a right
    path, so the pin names it (4 calls, 4 with the liquid, 1 the feed's). 13/13 in the cloud.
  - **c. Shipped: lab bounds.** alcohol (42n-1) at its 9-minute bound on four of main's first nine
    runs, 5.9 to 8.7 green: its own part lab40, minutes 9.8 (the slow tier's), timeout 14; lab32
    was 21 minutes against PART_ROOM 18 with it. logoreveal (lab31, alone) 7.7 to 14.1 green and
    at 16 on three of nine: timeout 22. inktitle's minutes 8.4 → 9.1 (read 9.05).
  - **d. Open: filmhold "the hold makes and loses no oil"** 9377.2 → 9038.8 (-3.6%; -0.1% at
    fcd393f), the same on two runs, first red at 1e3b05e; the lay's start moved 9377.6 → 9377.2
    too. 27 merges in the range; the oil ones are 53-3c (#1609, fd7d7fb), 12-tv-loops-5b (#1611,
    e2b8b87), 46e-7e (#1600), 46e-7e-3 (#1615), 46e-7e-5/7 (#1622). The cloud takes over eight
    minutes a run (see e for the bisect).
  - **e. Shipped 2026-12-16 by 19ak-64 (54r-4's PR): regrid "the oil comes across in the same amounts"** 3.020% → 3.073% (open shard),
    green at 0ccbce0 (12-09), red from 2c05799 (12-14), the open shard unrun between. Suspects:
    the trough's bead buffer (47p-7c-2w-d-3e #1569, 3e-c #1583, #1575), oil a grid move does not
    carry or carries twice. Bisect on the MacBook Pro under maclock (one Mac run each).
  - **f. Open: fifth `renders` App renders 0.7 a second against 0.5** (laptop and phone), red
    from 9ba157f (52-4a, #1581, the one merge in the range); the renders are state #212's
    `steppedDown false→true`: the governor steps down in the window. Read whether 52-4a's surface
    write costs the Mac a rung, or the line should not count the governor's own step.
  - **g. Open: plate oilride `--plate=air` "past a bubble"** 98.5% against its 98.5% bar, red from
    fcd393f (0cf211f..fcd393f: 47p-7c-2w-d-3h #1590, 38w-7 #1593); its sibling at the thin plate
    (98.6 vs 99.0) is red since 12-05 (52-13a-7).
  - **h. Open: show `engineworker` "a quarter as late"** red on every Mac run since the check came
    with 50d-5e (efd0c24, 12-13): page 10.3 ms against worker 5.7 at the 95th. Born red on the
    Mac: 50d's to read (the worker is behind `?engine=worker`).
  - **Known, not new** (red through 12-05..12-15, or a flake, by check title): open "The show
    opens without stopping" (11 pipelines built on a frame) and "The grain inside the dye" (Foam
    Light too few pixels); tools "Every tool does what it says" (Blow), "Draw shows the wall"
    (its control, 2 of 45 runs), "The jitter run finds a dropped frame"; fifth "No grating over
    the dye", "The rim holds the oil" (38e-2d), "Depth reaches the flow", "The album's plate
    carries" (19ak-59b), "The rhythm plate presses on the kick"; plate "Every layer's one real
    surface", "Oil and water as bodies", "The air lens", "The forces are forces", "The oil's
    colour rides the oil" (52-13a-7), "The wind is air on the film"; show "A drop lands only
    where it is dropped", both Lava Lamp lines, "The plate's frame on its own thread" (53-13-4);
    lab34 backfoam (19ak-42d); lab20 garden (19ak-40g); lab33 smear (19ak-61c), 21 to 22 minutes
    green against the job's 25: **i. open**, split it; 768² Zalesak alone is 11 of them, and the
    512 → 768 order line needs both grids in one part.
  - Machines: a, f, g, h read the same on the Air and the MacBook Pro; d has run only on the
    Air and e only on the MacBook Pro since they went red.
  - 2026-12-17, #1651: i (now 19ak-62i): the brief's "split or shorten without dropping a read" took the   split, since each pattern's lines read only its own grids and mutant. Rows print as cases finish.

- **19ak-62i-2** (S, Claude, open) The slotted disc alone is about 17 to 20 minutes on main's slow runner,
  768² most of them; if the carry grows again this part meets the bound next, and the only cut left
  that keeps the three-grid shrink lines whole is a cheaper 768² (fewer steps), which changes what
  is measured. Both parts' minutes are estimates from the cloud run scaled to main's runner: set
  them from the first deploy.
- **19ak-64. `npm run regrid` line 4 red: every carry laid Cahn–Hilliard's potential as oil**
  (found 2026-12-16 by 54r-4's thread, shipped in the same PR). Since 47p-7c-2w-d-3e (#1569)
  `takeOver` lays the carried mix's fourth channel back as the trough's bead oil
  (`mixBeadLay`), but only a solver with a bead buffer folds bead oil into it (`mixBeadFold`);
  without one, on the old plate, the channel is the potential `mixMu` makes again, and its
  positive part went into the oil: 3.020% → 3.107% of the plate at one move, cells off the area
  mean by 0.53 (SwiftShader, `npm run regrid` 6 of 7). The carry now says whether it folded beads
  (`FieldCarry.mixBeads`), and only then are they laid: 3.016% → 3.016%. Thin plates (every
  look) folded and laid as before.
