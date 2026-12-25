# The ledger: the sprint list and the order of work

Moved whole out of `PLAN.md` on 2026-12-24. This is the record of what was ordered and where each item stands, not the order of
work now: that is "Launch focus", "Now" and "The order from here" in [`PLAN.md`](../../PLAN.md). The running order is in
[`ledger-running-order.md`](ledger-running-order.md). `planarchive` and `planfold` leave both files alone.

## The sprint of 2026-11-21 to 11-28: beautiful visuals, real physics (ended)

*Kept as the record of what that week shipped and left. Its open lines are carried by the
stages above: lines 1 to 9 by §53's stages D to F, the physics queue as it stands beside
them, and main's slow checks by "Now" line 12. Nothing here is the order of work any more.*

The owner, 2026-11-21: "lets reprioritize the remaining work to focus on beautiful
visualizations/physics for this week", and then "lets rank order them by how big of a
change visually it will make". So the list is ranked by how much a person watching the
wall would see change, biggest first. Each line is its own thread and PR, as always, with
its check first, filmed before and after on the owner's Mac for the owner to judge. The
standing rule holds for every line: the phenomenon is simulated, the dials may ramp past
real, and the plate shader draws only what the solver makes.

1. **Faraday waves: the music's vibration stands up as a pattern** (**48f**, the owner's
   pick from §48: "anything that can be impacted by the music itself"). A whole new kind
   of picture, stripes, squares and hexagons that grow with a note and fade with it, on
   any look a cord drives. Started in its own thread.
2. **Soap Film's big swirls** (**32k**, **32h**, **32d-1**, PR #837: a Brinkman film with
   its own air, and Frame Tilt as gravity in the plane). The look goes from 82–87% black
   (the 2026-11-12 study) to a continuous swirling sheet of Newton's colours, as in the
   "Liquid Tapestry" reference. Built; merge on green, then film. Next in §32: **32i** real
   drag with time as its own dial, **32j** the surfactant moves (Marangoni).
3. **Video as the lamp** (**14ag-3**, PR #899): any footage under the dish, seen through
   the liquid, refracted and coloured by the oil. A new source for every look. Shipped
   by PR #899; filmed on the owner's Mac 2026-11-14 (`docs/judging.md` §141).
   **14ag-9** shipped (asked 2026-11-27): the camera's or window's own row with a live
   preview, Plate / Lamp / LED ring / Pour for any input (the camera pours too), the video
   on the spinning LED ring (`filmRing`), the Video dot opening the desk's panel (§147).
4. **The liquid looks at a real show's pace** (**48q**): 25 of 33 liquid looks turn over
   several times slower than real shows, and the cause is the forcing, not the camera.
   The widest change on the list, since it touches most looks: work the liquid harder by
   real means on the looks meant to be lively, measured by `npm run watch` against the
   reference library. **First part shipped (#944):** four lively looks
   in a thin water-and-glycerine (4–8 cSt) with a firmer hand, median 1.87x faster on the
   Mac's film (`npm run pace`); the calm looks, Comet, water's mud and Splodascope are 48q-1 to 48q-5.
5. **Polarised light: stress rainbows** (**31p-1**, PR #855, the liquid's flow
   birefringence between a polariser and a turnable analyser; **31p-3**, PR #895, Dish
   Stress, the moulded dish's own rainbows in series). A new look mode of saturated
   rainbow bands that follow the flow, where it is turned on. Built; merge on green, then
   film.
6. **Ferrofluid fingers, thin and branched** (**38d-1 physics shipped**, PR #838: the
   magnetic Bond number sets the labyrinth's period, `npm run bondmaze`; Ferro Paint and
   Magnet Garden at the top of the coil, as thin as before; reference `photism-morphogen`).
   Still open: a crisp branching maze in place of today's fine hatch, from the same
   instability far above onset (high Bond number) over big poured pools, and 38d-3's dipole
   kernel if that is not enough. The wide retune was dropped (the owner, 2026-11-13).
7. **Real drops: a colour drop pushes the dye aside** (**18c-9** the contact patch and its
   steps on the capillary time, then **18c-8** the round window, **18c-6** the rim's
   fingers, **18c-7** the dark collar; `18-physics-2.md`). In progress in its own thread.
   Every drop parts the liquid like a real one: seen on each drop, but each drop is small.
8. **The physics calls already built, landed** (each a PR waiting on green, merge as each
   goes green). Mostly subtle one by one, together a cleaner plate: **38u-8** and **38u-11**
   Granulation and Glass Smear still unless something moves them (#889, looks open a
   touch brighter and steadier); **18e-7** no line where two dyes meet up close (#881);
   **18e-2** a clear pour's edge from the optical path (#755); **38u-10** the dye's index
   at its measured strength with Dye Index Boost (#882); **38u-7**, **38u-12**, **38u-14**
   (#848); **38u-9** Macro Lacing rides the flow (#883); **38h-6** the bubble film by
   transmission (#750); **15e-10** a bottle slides down a rocked gap at Hele-Shaw's speed
   (#877); **38r-16** the pinch and the puddle (#873); **47a** the closeup's fine dye (#835).
9. **The rest of the third realism pass** (§38u): ~~**38u-6**~~ the music no longer speeds the
   solver's clock, ~~**38u-13**~~ kicks no longer make air from nowhere, **38u-15** the drain
   flushes the dye rather than fading it. Small to see, right to have.
10. **The physics-shortcut audit's findings** (the fourth pass after §18, §38, §38u; running
    now in its own thread). A slot held: its findings go into §38 as ranked items, and each
    takes its place in this list by how much it would change on the wall.

After this week, the ideas the music can move through a cord, in the owner's order
(§48): **48c** bioluminescent trails where the music's cords stir, **48a** the chemical
clock with a cord on the light that holds its waves back, **48d** lifting the glass into
ferns, **48i** the ferrofluid's stripes turned by the field, and **48r** timbre and harmony
as cord sources, which every one of them can use.

**Still missing from the plate (asked 2026-11-27, §48 second pass).** Eight real phenomena no
item held, ranked for the wall against GPU cost and jitter, all waiting on the owner's pick:
**48s** ouzo clouding (built, #1007: the Ouzo bottle and its look, Louche; its check 48s-1 and Louche's retune so the cloud leads, 48s-6, shipped together; Louche's middle version 48s-7 shipped; its swells back, 48s-8, shipped; `npm run ouzo` passes 16/16 on Metal, #1111, `docs/judging.md` §150), **48t** chemical gardens in the gap (built: the Water Glass and Metal Salt bottles, the Water Glass setting and the look Chemical Garden, where a held pour grows a fingered flower of precipitate walls; `npm run garden`; the look grows by itself from a syringe pump, 48t-5, built and filmed; the plate's break after 80 to 160 s of pumping, 48t-8, fixed (the solve lost liquid between walls of a thousandfold drag; the walls now four hundred, `npm run gardenpump`; a solve that carries a thousand, 48t-9); the membrane tears and the garden breaks out, 48t-2, built, its branches on the grid's axes, 48t-6, and the paper's regimes owed), **48u** a shear-thinning gum whose
fingers crack, **48v** an electric field on the oil, **48w** Marangoni bursting, **48x** dancing
droplets, ~~**48y**~~ drops drifting to the lamp's heat (shipped, `antigravity/pq-heat`), **48z** partial coalescence in the closeup.

**The physics queue (the owner's picks, 2026-11-27).** The owner rated every open
liquid-physics theme on one board (about 230 items in 25 themes) and said "Queue it all up.
Let's group things in testing so we can move quickly." Each batch below is one PR whose items
the same checks prove, so a batch is built and tested once. **Next**, in this order: land the
built PRs (#838, #662, #935, #882, #735, #664; #624 and #614 checked against main); caustics
(~~31s-2, 48b~~ shipped, 47j's closeup half); a clean grid with less jitter (18a-8 and the grid-size items); the music's
physics (48f, 48c, 48r, the cord-only honesty items); real dye colour (18l, 38p); oil that breaks
up (38w-27 and the bead and foam items); the ferrofluid (9aa, 9t, 38j); the new phenomena
(48s–48z); heat (18f-2, ~~18e-3, 18f-1, 18f-3, 18f-4~~ shipped `antigravity/pq-heat`); tools that move liquid (18a-3, 15b, 15e); drops and pours (18c,
18a-19); edges and glow from real optics (18b-3, 18e, 38i); each liquid by its own numbers
(~~38s, RM-D~~ shipped; 18d-3/18d-4 open); and the closeup (47a–47d, 29a–29d). Antigravity has fourteen of the batches
(briefs in the project's files, `antigravity/physics-queue-2026-11-27/`); Claude threads take
the rest, one PR each. **Later**: the chemical clock (48a), air fingers and ferns (38r-16 G2,
48d, 48u), thin-film rainbows (48e, §32), bubbles (38g-2, §33), tilt and spin (18a-13, §22),
pressing the glass (38l, 38r-18), lace (§20), polarised extras (31p), the lens (38q, 31a), the
tank (47n, 48k, 48l) and the other ideas (48m, 48o, 15h, 15k). The owner's answers, 2026-11-27
(decision cards): ~~**18d-6**~~ dyes in water mix as real dyes do, with a Hold Apart dial past real
(shipped 2026-11-27; **18d-6a** to **18d-6c** are what it left);
**18d-7** milk blends like milk, no held edge; **18d-5** Surfactant Flow scales soap's real
spreading strength (1 is real); **38m**, **38n-2** bubble films show their true interference
colours, Iridescence a boost past real; ~~**38p**~~, ~~**18k**~~ every look re-baselined for light added
in linear light (shipped 2026-11-27, `npm run linearlight`); **22l** the middle glass turned against the dish is built as a control;
**33q-4** air bubbles are on by default only in looks made for them. The other open questions
wait on their themes.

**What was parked that week** (the launch, the stores and the money, the VJ software and the
gig's plumbing, the assistant, the controls' polish, the efficiency hunt) is un-parked: the
sprint ended on 2026-11-28, and "Now" and "The order from here" above are the order again.
The physics queue of 2026-11-27 below keeps its own order beside the stages. The waves
below are unchanged as the ledger of every item.

**Main's slow checks after the 2026-11-26 merge sweep (19ak-22).** Fifteen PRs merged
that day; deploy 967 (main at f3414ffd) went live green, and its slow checks came back red
on lines that were green or cancelled before. ~~`presskit`: `/press` and `/pro` showed a
broken Ferro Paint picture~~ (34a-2 removed `public/landing/looks/ferro-paint.webp`, which
both pages still show; restored, `npm run presskit` 58/61 → 61/61). ~~`qa` "no section is
more than three screens deep" (`3.1`)~~ (19ak-24e: `#889` `glassSlide` cord pushed `Crowd
Plate`'s `Patches` to `2327/758`; paired LFOs/Envelopes in `PatchesSection.tsx`; full `qa`
awaits `49c-2`; `live --codec aac` 3/3 and `liveshow --stack` 3/3 were load; `videolamp`
9/11 bisected to `#755` `18e-2` vs `videolamp.mjs` coords/control, owed to Claude Code).
Still owed, each to its own thread: `looksgrid --owed=preview` (19ak-24b fixed `scripts/lookstills.mjs` `MAX_BYTES` cap and re-shot `velvet-underground`, `moire-star`, `moire-ripple`, `moire-groove`; check-side `32x32` Rec.709 luminance spread < 20 on dark-blue `velvet-underground` and 34–50-line moiré cards owed to Claude Code, `49c`'s `preset-title-button` fixed by 49c-2; Night Sea and Louche stills shipped, 49c-2b), `nolight` 9 (Beads 0.8 rims brighter than the wash), `benday` (19ak-24b found culprit `#889`/`38u-8` `3bb0899b`: `granulation` `0.5 -> 0` removed the `0.75` blank-grain factor `benday.mjs`'s `[0.10, 0.11]` washes assumed, pushing `0.11` past `0.55`; re-laying `benday.mjs`'s washes owed to Claude Code), the open-rim oil meter on WebGPU · fifth, `heldpress
--owed=presstwist` (after 15g-18), `openingtime` (`startup`'s 3 frame builds,
`framereads` H2c-9, and `encode`'s grain carry fixed under 19ak-24a; `openingtime`'s 52 bar
remains at 74 / ledger 72 for the owner since Classic became Lava Pop under 38w-1 and 27f-9m), and ~~the Lava
Lamp wax cycle on WebGPU · show (after 27f-9q and 38w-31 met)~~ (19ak-25: `lavaround`
handed the wax's thickness, Oil Weight 0.5; with `lampzero`'s Classical Vibe and `qa`
driving the desk, deploy 1053's three reds). `holeline` on lab4 was red
before the sweep.

## Order of work: the waves (the ledger of every item)

*The waves are the standing ledger: every item, its lane and size as first written, and
where it stands. A PR still marks its item here. The order to work in is "Now" and "The
order from here" above, which carry the waves like this: Wave 0, only what stops a PR from
merging, plus §53's step-time gate; Wave 1, stage R, first; Wave 2, the owner's queue, skipped
on 2026-11-29 (54h-2); Wave 3, 50c and stage C; Wave 4, stages A to C; Wave 5, stage I and
then its own order; Wave 6, stages D to G in §53's order; Wave 7, stages M and L. Sizes
written here before 2026-11-29 are effort only; §53 has the measured scale.*

*Ids with no text of their own before 2026-11-01 (H2c-2 to H2c-10, 10.2-*, 10.3-*, 16a-*, 14a-timers and the rest) are written, each with a pass mark and its check, in §40 and §41; the table at the end of §41 says where every other thin id's text lives.*


### Wave 0. Every change cheaper and faster to ship (lanes E, F)

Ordered by minutes saved, from the Actions API over 2026-09-27 to 10-04 (19i to 19t
have the evidence). A change merged today waits a median 90 minutes to be live, at most
313; a PR runs its checks about four times; the account's five Mac runners were 87 to
91 % busy; and 14 of 26 failed jobs re-run by hand went green with nothing changed.

- **0.1** ~~**19j** (E, S): a merge that changes no file the site is built from deploys nothing
  and waits for nothing. Eight of the last thirty merges changed no site file, and a
  docs-only merge still ran the whole Mac; #245, which wrote this order, waited 79
  minutes.~~ #253 (3 of those 30 answer `nothing`; the other five rightly carried a site
  change that was not yet live)
- **0.2** ~~**19i** (E, M): a green Mac result carries across a merge of main that is disjoint
  from the PR's own site files. Those pushes were 56 % of the PRs' Mac minutes and 16
  of their 29 reds; this is the largest saving in the file.~~ #429, and carrying at all
  since 19k (#502): it asked for four shards where there were five
- **0.3** **19s, then one PR per check** (E, S each): the checks that go red on trees they do
  not measure, each to its root cause and never by loosening it, worst first by the
  ledger: the drop map's "nowhere else" (19h-1, #238), the phone's two-finger Drop
  (19h-2, #240, found: the old push), ~~the tapped clock's two stopwatches (0-tap)~~ #308, ~~the Finger's "adds none"
  on thin pools (0-finger)~~ #314, ~~the wall's gain (0-wallgain)~~ #131, ~~`qa` with no adapter
  (11-qaguard)~~ #316, ~~the other deploy reds (0-deployreds)~~ #194, ~~the wall's stamps (21-wall,
  14b-askline, 19c-wallmutant)~~, ~~the Magnet's drag (11-magnetdrag)~~ #313, ~~"Blow held still"
  (11-blowbubble)~~ #315, and ~~`tools`' "Pour lays more than Drop", which passes at 0 against 0~~ #314. And `magnet`'s second press
  (11-magnetpress): held over the poured pool, some runs never see the press as a hold
  (Ferrofluid stays 0, the hand's path reads one spot through the whole drag), 13/15 on
  #382's merged head and three times on #376's branch, then green on the next run with
  nothing changed. `held` is the hand's last pointer sample within 250 ms of the show's
  clock (`LiquidVisualizer.tsx`): find what the second press lands on, or what stalls the
  sample, and make the check say which.
- **0.4** **19r** (E, S): the open shard evened again, **shipped** (the phone's fingers to show;
  docs/plan-shipped.md 19r).
- **0.5** ~~**19k** (E, M): one manifest of checks, so a PR that changes only check scripts runs
  only their shards, a new check edits no shared file, and `npm run quick` runs what
  the diff needs, in parallel.~~ #502; 19k-1, 19k-3, 19k-4 shipped, 19k-2 (measure it over
  the next 25 merges) and the rest of 19k-5 open
- **0.6** **19m** (F, M, at a quiet moment): ~~this file as an index with one file per
  section~~ (2026-10-29, the index half: `docs/plan/`); open, the fragment files for the
  shared documents (19m-1); 23 of the last 25 merge conflicts were in `PLAN.md`,
  `docs/judging.md`, the changelog or `package.json`.
- **0.7** **19l** (E, M): app frames readable in a cloud session (headed Chromium under xvfb), so
  a session reproduces a Mac check's logic before it pushes.
- **0.8** **19o with 14p** (E, S then M): a rollback in under a minute, and show night played from
  a tag the owner judged.
- **0.9** **19p** (E, S): a preview URL on every PR, so the owner judges on a real GPU before
  merge rather than after.
- **0.10** **19q** (owner's settings, S): auto-merge with `Measure` and `WebGPU (macOS)` required.
- **0.11** **19n** (E, S): a Measure-only deploy in about 5.5 minutes, not 8.
- **0.12** **19c, 19e, 19d-perms, 19d-maps, 19d-deps** (E, S each): the checks nothing runs or that
  can pass unmeasured (with a `?cast` harness, which S15 needs), shared harness helpers,
  least-privilege workflows, hidden source maps, `engines`.
- **0.13** **19t** (E, S): the owner's judging sheet, generated, with a link per item.
- **0.14** **19f** (F, S): the rest of the docs out of step with the code.

### Wave 1. Nothing at a gig can stop the show or hand it to a stranger

- **1.1** ~~**14m, then 14o**~~ (A, M then S): the show key to loopback only, long and timing-safe,
  a lockout, `maxPayload` and a hello deadline; then the song-ID Worker's origin list
  and limits. **Shipped, this PR** (`npm run showkey` 11 of 33 → 33 of 33, `npm run
  fingerprint-worker` 7 → 19 of 19). 14m-mark and 14m-lan shipped in the follow-up
  (`npm run phonelink` 29 → 36 of 36), and the live Worker answered a lookup (14o-smoke).
  14m-https shipped (`npm run netdisplay` 3 → 11 of 11). Left: 14m-guest, 14m-tunnel, 14m-budget, 14o-count.
- **1.2** ~~**14n**~~ (B, S): one `sanitizePatch` for the socket, MIDI map files and loaded looks. **Shipped, #322** (`sanitizePatch`, `npm run sanitize`, `npm run remotemix`: malformed patches/gestures dropped, MIDI writes sanitized, DEFAULT_SETTINGS and all 41 presets intact).
- **1.3** ~~**S19**~~, ~~**S18**~~ (C, S each): ~~the particle dispatch at 1024²~~, and ~~finite guards on the
  carried fields~~ (`npm run finite`). **S20** after them (C+G, M).
- **1.4** ~~**S14** (B, S): an error boundary per panel, desk and phone component, the plate
  outside them all.~~ **Shipped, this PR** (`PanelGuard`; `npm run crash` §1b: the
  faulted panel is a card and a `panel` line, 0 new fatals, the canvas still mounted, and
  Try again brings it back; with the guard rethrowing, as main had it, 1 new fatal and 0
  canvases). Story under S14 in `docs/stability-plan.md`.
- **1.5** **14s** (B+D, M): Safari's second song, song ID's latch (the input picker **shipped**, `npm run inputpick`).
- **1.6** **14g** (B, M): a knocked cable brings the input and the projector back.
- **1.7** **14h** (B+E, M): precache the build, never `startOver()` offline, fonts from the site
  (#207's note), timeouts on song ID and lyrics.
- **1.8** **14k**'s build version in the cast hello (B, S), after 0.8's show tag: a projector
  window from another build says so.
- **1.9** ~~**S17**~~ (C, M): ~~a pipeline that fails to build is skipped, not fatal (#212 has merged).~~
- **1.10** **S16** (G, S): a GPU rebuild keeps the film. **Shipped 2026-12-17** (#1681, no code change: the film already survives a rebuild; measured by `scratch/s16.mjs`; `docs/plan/log/2026-12/17-s16-filmkeep.md`).
  - **S16b** (S) The native app's local server would not play `/landing/films/effervescence.mp4` in
    the wall's page (MediaError 4). No video MIME type or byte-range handling was found in
    `mac/Sources/ChromaGlassShellCore`; serve video with its type and 206 ranges. Likely cause, not
    proven. (Found 2026-12-19, `docs/plan/log/2026-12/19-air-readings-night.md`.)
  - **S16c** (M, bug) After WebKit's GPU process is killed, a new one starts but the page sends no
    frames for at least 30 s and the Metal wall stays dark. Watch longer, then make the page rebuild
    its device. (Found 2026-12-19, same log.)
- **1.11** **13-recmem** (B, M): Record streams to disk; a set-length take cannot run out of memory.
- **1.12** ~~**14i-guard, then 14r**~~ (shipped 2026-11-29: the flash guard in linear light, on HDR
  and P3 screens too, by quarter-wall and the red rule; `npm run wall` with nothing owed, `npm run
  gpufeat`), **then S21** (M): the watchdog and a Rescue Go. Parked: 14r-5, the window sized from
  the room (the owner's choice, future). Flash Limit off by default with a photosensitivity
  warning at the show's start (14r-7, shipped 2026-11-29). Open: 14r-6, 14r-8.
- **1.13** ~~**S15** wall half~~ (shipped 2026-10-10): a reload re-attaches the wall, dark meanwhile (`npm run rewall`).
  **S15-b** (B, M): the reloaded show resumes the set (its place, the stage, the armed look,
  the tempo, the Mixer's takes) from `sessionStorage`, with "resumed at …" on the desk and the
  phone; today it opens on the opening look, and the wall cuts to it. **S7** (E, M): an hour in CI, nightly.

### Wave 2. The owner's judging queue (the owner's lane, beside the code)

*2026-11-29, the owner: the judging that was waiting is skipped. Every line below that waited
only to be judged is taken as it shipped, and nothing is held for it (54h-2). The lines stay
as the record of what was never judged and how to judge it.*

Judged in this order, because these gate code:

- **2.1** ~~**18a-11** Thin Gap's cost (`docs/judging.md` §19): gates 18a-10, and says whether
  Thin Gap, on in every look since #248, needs a look turned back off.~~ (measured on Mac GPU; needs no look turned off)
- **2.2** **15b** the tools' feel (the Finger as a solid shipped; judging §33): gates 15g.
- **2.3** **16b-cost** a source pass's cost and **13-twoproj** two popup projectors: gate 16d.
- **2.4** **10.0** the first `film.yml` baseline (a session gets 403 on dispatch): gates every
  §10 film judgment, then **10.1** Light Show Night with Pacing up.
- **2.5** **14b-repeat** wall smoothness against cost; **H2b** 30 steps a second; **22h** the
  look's own turning (shipped, judge the eleven music looks against the last deploy before it); **21c** dots and zoom; **3-highlight**; **18i** #358 timed pops (partly shipped: Bretherton speedup, Saffman-Taylor lobes, Reynolds film drainage merge, bead speed lag; timed pops stay default pending physical pop setting);
  ~~**0-bandbubbles**~~ #251 (the owner asked for the fix, 2026-10-04: Audio Impact 0 drops no bubbles; its Classic line listens a minute since #346, having counted under its 15 chances on 6 of 38 Mac runs in 25 s).
- **2.6** ~~**P7-cpu**, a decision rather than a look: delete the CPU solver's stepping (the
  roadmap and webgpu-plan say it is unreachable) or extend it (18a-9, 22d say so).~~
  **Decided by the owner, 2026-10-06: delete.** The deletion is 3.1; 18a-9's and 22d's
  CPU halves go with it.

Then the rest of `docs/judging.md` in its own order, an area a sitting (the looks, the
Mixer, the ferrofluid, the wall, the phone and the apps), from the judging sheet (0.13),
with each PR's preview URL (0.9) so a look is judged before it merges. **13-win-smoke**, the site on two Windows PCs, by hand (§13).
The owner's account steps sit here too: **39b** (switch Settings → Feedback on), **S8-on** (switch the crash reports on),
**19g** (more Mac runners), **12.2** (the store accounts). ~~**13.1-sign**~~ (the Mac app's
Developer ID and notarisation) is in, 2026-10-27: the five secrets are set and a pull
request's build came back "Notarized Developer ID"; it shipped with the
first signed release, 1.3.692 (**13-update-signed**, §13); judging §75 is owed.

### Wave 3. Seams in the two big files (one session, in a quiet week)

Each a mechanical PR that moves code and changes no behaviour: the same checks, the same
numbers, merged the day it is green so no other branch has to chase it. The point is what a
session has to read to make a change, and the faults that come from scattered state; the
merge conflicts are the shared documents', which 0.6 ends.

- **3.1** ~~**P7-cpu** (G): delete the CPU solver's stepping, about 1,000 lines (2.6 decided: delete).~~ **Shipped** (`docs/plan-shipped.md` §P7-cpu).
- **3.2** **14l** (G, L): `FluidSimulation` out of `LiquidVisualizer.tsx`; then device recovery as
  `useGpuStage` (which S16's fault came from); then the pointer and touch handlers as
  `usePlateInput`; then the frame loop as a module; then the imperative handle.
- **3.3** **App seams** (B, L, from 14u): the audio source as `useAudioSource` (14s's faults live
  there); one settings-writer layer that tags each write with its source (14u's Evolve
  anchor and 11-back come from those rules being scattered); one action table for MIDI,
  the remote, the keyboard and ⌘K.
- **3.4** **Keep this file small** (F): after 0.6, a batch whose open items are all done moves to
  `docs/plan-shipped.md` in the PR that closes it.

### Wave 4. The frame budget (lane C, measured with `npm run stages` and `npm run renders`)

The owner's hunt (2026-11-09) takes this wave's written items to Antigravity under §46
(`docs/plan/46-quality-efficiency-hunt.md`), each held to `npm run samelook`: the look kept.

- ~~**4.1** **H2c-4** constant arguments written once and `kernel()` cached (S): CPU, every step.~~
  Shipped with 14aa (`npm run encode`, 512², thin gap: 506 KB allocated a step → 31 KB,
  249 writes for 267 dispatches → 2, the main thread in `step()` 3.4 ms → 0.4). Story in
  `docs/plan-shipped.md` §14aa.
- **4.2** ~~**H2c-1**~~, ~~**H2c-3**~~, ~~**H2c-2**~~ (M, S, S; H2c-2 closed unbuilt): the coarse multigrid levels in one workgroup,
  `mgZero` folded in, then a warm start and one V-cycle: about 250 dispatches a step. H2c-1
  **shipped** 2026-11-29 (the thin solve's and the levelling's levels of 48² or less one dispatch
  a V-cycle, `npm run onepass` bit for bit, `encode` 265 → 133 a thin step at 512²); H2c-1b (the
  open plate's) **shipped** 2026-12-07 (`mgTail`, `onepass` bit for bit, `encode` open 465 → 221 a step
  at 512², the residual the same to the digit; Air timing owed, H2c-1c). H2c-3 **shipped** 2026-11-29 (each level's first sweep reads its zero
  guess, `npm run foldzero` bit for bit, mgZero 36 → 0 a step, thin 133 → 127, open 495 → 465).
  H2c-2 **tried 2026-12-08 and not shipped**: one V-cycle leaves 16x (thin) and 100x (open) main's
  residual whatever the warm start, against a 1.5x bar; numbers in `docs/plan/40-specs-frame-gig-desk.md`.
  **Closed 2026-12-11** (H2c-2 and H2c-2b): the owner chose "Keep the full solve", so the
  projection keeps two V-cycles and the warm start is never rebuilt.
- **4.3** **14j with H2c-9** and ~~**14b-120**~~ (M): a draw cap, readbacks only after a step, pack only
  after a step, a heat-aware governor. (The governor's doubling retry shipped with 14aa; **14b-120** shipped, `npm run rungs`: 60.0 to 60.0/s over ten phases; story in `docs/plan-shipped.md`.)
  H2c-9 **shipped** (pack only after a write, `framereads` 30 packs in 60 frames, main 60). H2c-9b
  **shipped** 2026-11-29 (the remainder of #985): each layer's pack is keyed on its source textures
  and `bodies` too, so a texture handed over with no write (a print ending, a species or oil view
  going null) repacks; `framereads` line H2c-9b 2385 → 0 pixels off a fresh plate.
  Open: **H2c-9c** a known-answer line for the other hand-overs (velForced, species, oil, mix),
  which `framereads` does not yet swap on their own (check-skeptic, 2026-11-29).
- **4.3b** **14ab** (M): the rest of the per-frame CPU work found with 14aa (14ab-1, the
  video pour's pause and play every frame, shipped with 14ac; 14ab-7, -8 with #533; 14ab-3,
  -5, -9 with #549; 14ab-4 with #579; 14ab-2 with #584; 14ab-12 closed by measurement, #590;
  14ab-13 with #591, finished in #596; 14ab-6 the beads' mask on the GPU). Left: 14ab-10, -11,
  -14.
- **4.4** ~~**H2c-7**~~, ~~H2c-6~~ (shipped 2026-11-13), ~~**H2c-8, H2c-5**~~ (S each): ~~the readback straight into its ring~~ (shipped), no aux
  target without the camera, air only where there are bubbles (**H2c-8** shipped: `encode` 0 air passes / 0 air textures on a bare plate, `bubblephysics` 24/24, `pops` 9/9; story in `docs/plan-shipped.md`), first-order velocity (**H2c-5** shipped: `encode` open plate 500 → 498 dispatches, `samelook` passed, story in `docs/plan-shipped.md`).
- ~~**4.5** **14f-midi** (B, S): a MIDI ride without an App render.~~ Shipped (`npm run renders`: 121 App renders a second under a fader, now 10).
- **4.6** **19d-lazy** (B+E, M, after 1.7): load the panels when first opened; drop `motion`.
- **4.7** ~~**14c-4k, 14c-governor, H2c-10**~~ (shipped, `npm run rungs`; story in `docs/plan-shipped.md`), ~~**H2c-labels**~~ (S, shipped, `npm run timelabels`: 133 → 0 readings off their pass, `gpuFrameMs` move on a change 30.0 % → 0.0 %; story in `docs/plan-shipped.md`). Then **H2a**, **H1**, **H3a**.
  14c-4k's first-10-s clause and H2c-10's residual guard written 2026-11-07 (#706) and green with the three shipped; H2c-labels' `npm run timelabels` green with `labels` out of `--owed`.

### Wave 5. Playing it: the instrument

**§27, every control does something you can see** (the owner, 2026-10-05): ~~27a-c Plate
Rock, Beat Squeeze, Turbulence~~ (#305); **27d** the rest of the sweep (M, lanes B and G; its camera controls are shipped,
`npm run camerahand`: Chase Speed is Hold's weight, 3 s at 0 to a snap at 3, 0.27 s at the
default 0.4 as before; the arrow keys pan the closeup; Music Sync greys with "needs Frame
Sway" in Hold and Follow. Open: **27d-c1** the aim sliders' outer ends are clamp, at 4x 8%
each side does nothing; **27d-c2** Follow's Chase has no visible effect, the lead cancels
the lag, so it wants a meaning or a fold into Hold's; **27d-c3** the Lens section, Settings →
Camera: Lens, Focus, Aperture, Bloom, Chromatic Aberration, Refraction, off by default and
gated on Lens, each moving only 1 to 5 px at 1440 wide by the shader's arithmetic, so it
needs a Mac measurement before a fix; see 31f's Lens Type, which may already cover part
and handoff `camera-controls.md`);
~~27e Sound Drive's bass as the glass~~ (#307), then **27e-1** the kick's drop, **27e-2** the
film's measure.

Lane D: **5-downbeat** (S); **14t with 10.3-fast** (M: half tempo in the clock and in the
bar grid together); **14e** (M, output latency and one lead per source); **10.2-shelf**
(S) then **10.3-4otf, 10.3-sure, 10.3-half, 10.3-newsong, 10.3-fill** (S each);
**10.2-snare** then **10.2-build** (M); **10.3-rest** (M); from §30 (VS, 2026-10-11,
re-read 2026-10-24): the owner's 2026-10-24 ask for parts of the plate answering the
music, explored as four directions the same day and all four taken, in this order:
~~**25h** areas that listen for themselves~~ (shipped), ~~**24.3-place** the melody walks across the plate~~ (shipped), ~~**25i**
colour that answers the music~~ (shipped; ~~**25i-6** its three looks fixed after filming~~, shipped; ~~**25i-10** no dye on a reagent from the loop's hands~~, shipped), then **25j** a lamp under each area (D, M, with
14r read per area); then ~~**30a**'s rest, shaped sound cords~~ (shipped; `npm run soundcords`), ~~**14t-pc** Program Change (S)~~ (shipped; `npm run soundowed`), ~~**24.3** notes as voices
with 30's envelope (M)~~ (shipped; `npm run soundowed`), ~~**30b** LFOs and envelopes you set~~ (shipped; `npm run soundowed`, `30b-loop` open); from §31 (Continuum,
2026-10-11): **31c** a cord that reads where in its band, and a delay (S, with 30a).

Lane B: **10-go** Go on the music and a T-bar (M); **5-looklink** (S); **11-back** (S);
**16a-render, 16a-cast, 16a-remote, 16a-follow** (S each); **16b-logo** (S); **5-learncast**
(S); ~~**14a-timers**~~ (S, shipped, `npm run timers`); ~~**14c-readout**~~ (S, shipped, `npm run rungs`); **14k**'s remote lag and coalesced pointer
(M); **5-actions** (S); **11-pinch** (S).

Lane A: **14q** (S) then **R8** room lights as fixtures (M); **R4-card** the load-in card
(S); **14m-guest** (M), **14m-tunnel** (S, the Mac), ~~**14m-mark**~~ (S, shipped), ~~**14m-https**~~ (M, shipped); **31b** a warp grid for curved walls (M, §31).

Then: **6-recordset** (after 1.11), **8-pictures**, **5-shutter**, **5-channels**,
**5-follow-a** (M, an instrument followed in a mix; then 5-follow-b with §17),
**R5-kit** the show kit, **14t-decks**, **15h** the Comb, **9j**; ~~**13.5-link**~~ and its five follow-ups (shipped 2026-11-01; Link
2026-10-30, owed judging §95), ~~**13.5-osc**~~ (shipped 2026-11-01, owed judging §106), **13.4-ipad**, later **13.7-ipad**; **31e** halation in the Photograph
style (§31).

### Wave 6. The physics under the look (lane C, one solver change at a time)

- **6.1** ~~**18a-every** Thin Gap in every look~~ #248 (the owner's pick came before 2.1's
  reading; 2.1 still reads it), then ~~**15b**~~ (the Finger, shipped), **15g** (the moving
  wind as air on the film shipped, a jet along the surface with a kept direction and no
  bubbles from wind since 15g-11 and 15g-12; 15g-2, the jet's dimple, next),
  **15d-maze**, **18a-7**, **18a-10**, **RM-E**.
- **6.2** ~~**18b** the lamp through the dye~~ #256 (behind Lamp Ground); ~~**18b-1** which looks
  go on it~~ #262 (eleven, by `npm run lampjudge` and the owner; **18b-8** thins the dye of the dishes too deep for
  it), then ~~**18f** heat from the lamp~~ #352 (which unblocks 10.6
  and the slide plan's S2) and ~~**18j** milk~~ #353 (which replaces 4-milk), and **20a**.
- **6.3** ~~**18c-1**~~ a bottle's pour adds liquid (with 18d-2), then ~~**18c-2**~~ the colour's drops too
  (with 18c-3's splash crown, `npm run dropwindow`; ~~18c-9~~ a capillary entry and ~~18c-10~~ every bottle's drop and a held stream as volume; ~~18c-13~~ splash by liquid and conserved across satellites; ~~18c-13b~~ trickle dye/mass & scaled crater, ~~18c-5~~ tool pour rates, ~~18c-11~~ stream concentration × rate, ~~18a-19~~ edge pour measured, ~~18a-20~~ pour stream momentum shipped 2026-11-28; 18c-3b partly shipped, 18c-12 measured/check owed; 18c-6..8, 18c-14 open),
  ~~**18g-1**~~ colour leaves by flushing #362 (18g-2..4 open, 18g-5 check owed) and ~~**18k-spray**~~ (shipped 2026-11-28, `spraySplatter.ts`).
- **6.4** **18e** edges from refraction, partly shipped #355 (the front plate's edges from projector pupil aperture loss and shadowgraph Becke lines; #219's 20d; ~~18e-5~~ no line where two dyes meet, shipped #857, ~~18e-7~~ none up close either, the closeup's relief from the dye's path, shipped #881, ~~18e-9~~ clear film OPL height shipped, with **18e-6** what Boundary Contrast is for now, **18e-10**, **18e-11** and **18e-12**; ~~18e-13~~ no pale holes in a drop's dark rim band and no stair-edged cores, shipped, the owner's Splodascope screenshot of 2026-12-07, open **18e-13b**; ~~18e-13c~~ the oil's and gap's bend at their real slope, Glossiness on the dye's share alone, shipped with 19ak-42), then ~~**18e-2** a clear pour's edge~~ (shipped, `npm run derive` 5/5, `npm run nolight -- --owed=film` 15/15; story in `docs/plan-shipped.md` §18e; **18e-2b** moiré bend open; ~~38h-6's camera bubble film~~ shipped), **31a** the projector's
  focus across the two dishes (with **18e-1**, retiring Layer 1's painted boundary line) and **31d** colour at a defocused edge (§31), then **31f** Lens Type, real projector and camera lenses
  (31f-1 one lens model, then 31f-2 projector types, 31f-3 camera types, 31f-4 the picker on desks and phone, 31f-5 Pro's own lens types).
  ~~**31p-1** polarised light~~ (shipped; `npm run polar`), then **31p-2** colour that lingers after the stir, ~~**31p-3** stressed dishes~~ (shipped; `npm run polar`), **31p-3a** a dish that warms, **31p-3b** cellophane, 31p-4 to 31p-7 (§31).
- **6.5** **18d** each liquid's real properties (~~**18d-1**~~ viscosity a column, ~~**18d-2**~~ flushing, ~~**18d-11a**~~ its cost, ~~**18d-6**~~ dyes that mix with Hold Apart past real, then **18d-3** to **18d-11**), then **10.5-bodies** and **H8** more bottles.
- **6.6** ~~**18m**~~ a drop slumps under its own weight (then ~~**18m-1**~~ #371 inertial regime, ~~**18m-1a**~~ implicit step (then **18m-1b** its cost), ~~**18m-2**~~ capillary puddle height in oil shipped 2026-11-28, **18m-3** to **18m-4**, ~~**18m-5**~~ conservative grid filter, ~~**18m-5a**~~ slump check with grid filter on, ~~**18m-5b**~~ its cost, ~~**18m-5c**~~ the filter's edge reshaping), ~~**18h**~~ #357, ~~**18a-2**~~ #255 (then **0-fingering** and **22g**), **18a-3**, **18a-4**, **18a-6**,
  ~~**18a-8**~~ (the corner, the checkerboard and 18a-8b `dampGrid` off the thin gap shipped 2026-11-27, `npm run gridiso`, `npm run gridnull`, `npm run grating`; 18a-8c, the grid filter built with the old plate, shipped 2026-11-27), **18k-film**, ~~**18k-linear**~~ (shipped 2026-11-27 with ~~**16c-linear**~~, `npm run linearlight`; 38p-1, 38p-2 left), **18k-chem**.
- **6.7** §20 after its prerequisites: ~~**20b**~~ #259, **20c, 20e, 20f** (and 20b's own leftovers, 20b-1 to 20b-12, 20b-14 to 20b-16; ~~20b-13~~ the film's dye).
- **6.8** The ferrofluid: **9t** (**shipped**; then **9u**, **9k**, and 9t's own items), **9h**, **9o**, **9d**, ~~**9v**~~, ~~**9w**~~ #266, **9z**, **9aa** (with **9d**), **9m**,
  **9l**, **9p**, **9q**, **9r**. Spin: **22b** to **22m** (~~22h~~ #252, ~~22j~~ #261, ~~22k~~ #258). Painters: **21b**, **21d**. The
  wall's picture: **14i** (then **16c-clip**). Smaller: **0-gridband**, **0-seam**,
  **10-small**, **16c-stack**, ~~**RM-F**~~ then ~~**RM-D**~~ (shipped), **RM-desk**.
- **6.8b** The closeup's ferrofluid drop (§29, the owner, 2026-10-11): ~~**29a**~~ the drop
  as a lit bead, then ~~**29c**~~ #373 it follows the hand, ~~**29a-13**~~ the domes' gloss in
  the closeup, **29b** the dye on it, **29d** its wake, **29e** the look, **29f** its controls.
- **6.9** Several areas of interest (§25, lane G): ~~**25a**~~ areas of the dish, with Velvet
  Underground, Lumia and Cell Bloom, then **25b** the next looks in its order, **25e**,
  **25c**, **25f** (after 18f and 18d).
- **6.10** The realism audit's top picks (§38), each its own thread, in its order: ~~**38a** the lamp
  as a condenser~~ (shipped; 38a-2 the always-on cos⁴ waits on the Mac's eyes), ~~**38c**~~ soap conserved (and ~~**38c-3**~~ Soap Breakdown), ~~**38e**~~ oil's σ (~~38e-1~~ in N/m from each bottle; ~~38e-2~~ the cap on a wide body, six times looser, `npm run droplaw`; ~~38e-2b~~ balanced force, no cap on a wide body; ~~38e-2c~~ threads too, on a semi-implicit step; 38e-2d the rim's Φ and Film Hold on it, 38e-2e one law where a thread leaves a pool, 38e-3 lava wax σ), ~~**38b**~~ bubbles without clocks (with ~~38g~~ and ~~38n~~, #603; ~~38b-2~~ Bubble Melt), ~~**38h**~~
  nothing on the plate makes light (~~38h-2~~ the edges lit from beneath, ~~38h-7~~ the closeup's bubbles traced, shipped; ~~38h-4~~ the back plate's grain and ~~38h-3~~ one shadowgraph for the whole column, ~~38h-6's camera bubble film~~, ~~38h-15~~ bubbles and ~~38h-17~~ beads drawn at the screen's resolution shipped; 38h-5, the rest of 38h-6, 38h-8, 38h-9, 38h-11, 38h-12 and 38h-16b open, ~~38h-16~~ the projected plate's column inside a bubble's rim shipped; ~~38h-14~~ the projector's bubble film shipped), then **38d** (after 38k's fields add, #630, and its real onset, 38k-7, #662), **38f** (~~38f-1~~ the heat carried and ~~38f-2~~ the deep-quench oil shipped; ~~27f-9e~~ a standing lamp's cool top shipped; ~~27f-9m~~ a look's oil laid before its solver shipped; ~~38f-3~~ every look's lamp and cooling in watts and real seconds shipped; 38f-3b, 38f-3c open), **38g-2**, **38i**, **38j**; **38r** (the rest
  gap, shipped: one number, #613, then a real 2 mm, #655; **38r-5** the liquid's amount sets it, Liquid
  and Cover Weight, part 1 shipped, then ~~**38r-16**~~ the pinch and the air edge shipped: ~~G1~~
  (`npm run gap`) and ~~G2~~ (`npm run airedge` all lines binding and green, bars unchanged: the Laplace pressure's curvature from height columns ends the grid's square fingers (38r-16d, 38r-16e open), ghost-fluid faces at the PLIC distance, and the rim holds the liquid while air stands there; drop main-ledger branches of gap 15–16 is Claude's follow-up)) is read before 38d and 38i.
  A third pass (**38u**, 2026-11-13) ranked what is still drawn or pushed by sound: ~~38u-1~~ Edge
  Detail, ~~38u-2~~ the closeup's drawn lamp, ~~38u-3~~ the film's clock, ~~38u-4~~ Turbulence as a stirring stick's wake and ~~38u-5~~ the music's stir
  through a cord shipped, and ~~38u-7~~ the colour force's noise, ~~38u-12~~ Rain Drip
  on a level plate, ~~38u-14~~ the clear drop's lens, ~~38u-8~~ Granulation, ~~38u-11~~ Glass Smear at rest
  by default and ~~38u-17~~ Glass Direction shipped, and ~~38u-9~~'s Paint Cells, Cells, Satellite Droplets and glitter timer shipped, and ~~38u-10~~ the dye's index at its measured strength with
  ~~38u-20~~ (the path kept past half floats), ~~38u-6~~, ~~38u-13~~; next, each a thread,
  **38u-18** (saved looks), **38u-19** (each dye's own dn/dc).
  A fourth pass (**38v**, 2026-11-21, `38-realism-audit-2.md`) ranked what was left: first the
  two live bugs, **29a-10** and ~~9ac~~ (shipped 2026-12-05), then **15g-17**, **18c-14**, **18c-3b** and ~~38v-1~~.
  38v-1, the music's own hands (pulse, press, bloom, stream, swell), are cords on every look,
  shipped 2026-11-21; what it left outside a cord is **38x** (the kick's bubbles, the plate spin's
  Driven by, one press a plate, a hand that moves between areas, the droppers' pace, the phone).
  ~~**38w-1**~~ Classic Light Show as a real dish (oil cells in a coloured water on the lamp,
  2026-11-21, `npm run classicdish`; no motor and no music hands; full screen, no grain, about forty smaller cells after the owner's second look) shipped; ~~38w-8~~, ~~38w-9~~ (the lay at the solver's grid), ~~38w-13~~ (seed survives regrid and device loss, check owed), ~~38w-14~~ (each capture keeps its own seed) and ~~38w-15~~ (Crisp Edges: the rims one pixel) and ~~38w-16~~ (already shipped via `38w-8`/`38w-21`/`38w-23`: inner-90% CV `0.000000` at 768², check owed) shipped; 38w-2 to 38w-6, 38w-11, 38w-12 and 38w-18 open, ~~38w-7~~ (small cells as rounded squares: the capillary step's normals read isotropically, `npm run cellround`) shipped and 38w-7b (a sheared drop stretches a third past the law, `npm run droplaw` 3a) open, ~~38w-17~~ (flat dyed water in `src/lib/oilLay.ts`, `npm run classicdish`) and ~~38w-17b~~ (continuous `FILM_REACH` taper in `filmReach`/`mixFilm`, `src/gpu/wgsl/fluid/capillary.ts`) shipped, and 38w-19 (a held Press on a domed gap never rests, found by main's checks after it; Classic flat until then). ~~38w-20~~ to ~~38w-24~~ shipped 2026-11-22 (round four: the lay reaches the GPU, poured not packed, Edge Relief off so no dark lattice, the dish rocks harder); 38w-25 (the meniscus from the oil, after 18e-2) open and ~~38w-26~~ (`cpuN`/`gpuN`, `readField(which, 'gpu')`, `src/lib/checkHooks.ts`, `npm run framereads`) shipped; round five (2026-11-22) gave the oil its own gap viscosity (27f-7 part) and found 38w-27 (the oil edge smears under a hand) part shipped (superbee on the oil's carry, PR #946) and its threads pinching into beads part shipped 2026-11-27 (a thread narrower than the gap curved across it, `npm run beads`; Classic under a hand still to judge), ~~38w-28~~ (the water moves a tenth of the 1969 speed; whole clock glass press + real rock shipped 2026-11-28 via #1044/#1058, drift fixed via 38w-37 #1372, `npm run classichand` 7/7; remainder split to 38w-36) shipped, ~~38w-35~~ (the glass kick pumped the oil to the rim, Bass Drop's too) shipped, 38w-36 (the rest of the pace), ~~38w-37~~ (volume carry in `mixAdvectSub` & `driftShift` `mixVol` stops the middle-third drift: `65.9 → 65.0 %` over 20 s, settled) and 38w-38 open; ~~38w-29~~ (the oil's colour rides the oil's flux, thin gap with no air: `npm run oilride`) shipped, ~~38w-32~~ (with air and on the old plate, `npm run oilride -- --plate=air`, `--plate=old`) shipped, ~~38w-33~~ (the split carried in one pass, `npm run splitcarry`) shipped, 38w-34 (the species on it) open; ~~38w-30~~ (the look renamed Lava Pop) shipped. ~~38w-31~~ (every oil its own thickness: Lava Lamp's paraffin cycles again) shipped.
- **6.11** What Liquid Light Lab's tutorials and gear showed (§42, asked 2026-11-07), each its own
  thread: **42m** the tutorials watched on the owner's Mac first, then **42a** the glass pair
  (Fast and Slow glass from real radii; after #655), **42e** the classic mixture's numbers (with
  18d-3), **42b** the top glass by hand, **42f** the RGB turntable's patterns, **42d** the open
  dish, **42g** moiré, **42c** the triple plate, **42h** diffraction; **42i** the owner's call.
- **6.12** The closeup as a macro photographer films liquid (§47, asked 2026-11-11), each its own
  thread: ~~**47a-1**~~ (dropped for 47a), ~~**47b**~~ dark-field
  and Rheinberg lighting (on the projected plate, shipped 2026-11-28, `npm run darkfield`; ~~47b-6~~ Foam Light and ~~47b-7~~ the Meniscus's glassy borders shipped 2026-11-28, `npm run foamlight`; ~~47b-11~~ the back foam a layer down shipped 2026-11-28, `npm run backfoam`; ~~47b-8~~ satellite bubbles shipped 2026-11-28, `npm run satellites`; ~~47b-12~~ Foam Optics, the foam lit from its own surface, shipped 2026-11-29, `npm run foamoptics`; ~~47b-16~~ thin lines, one macro lens for both layers, shipped 2026-11-29; ~~47b-18~~ azure walls, the ring's outer gel blue, shipped 2026-11-29; 47b-4, 47b-5, 47b-7b, 47b-8b..d, 47b-9, 47b-10, 47b-11b to 47b-11e, 47b-13 to 47b-15, 47b-17 open), **47j** caustics (most of the picture in the films watched over
  time), **47c** blacklight (fluorescent dyes under a UV lamp), **47d** depth of
  field from the gap's depth (built under 38q), ~~**47a**~~ the fine window (shipped, PR 835; 47a-2 to 47a-6 open, 47a-7 closed by PRs 842 and 807), **47e** sparkle (~~its glitter~~, ~~**47d-1**~~ the lens's discs and stars and ~~**47b-1**~~ a side lamp shipped 2026-11-13), **47f** the
  stir bar, ~~**47k**~~ threads that bead (the beading shipped 2026-11-28, `npm run pinch`; 47k-2 tendrils, 47k-3 ink open); **47g**, **47h**, **47i** when wanted; ~~**47n-1**~~ the tank seen through its side (shipped, this PR), then **47n-2** to **47n-6**; **47m** the owner's reference kit; ~~**47w-1**~~ (shipped) and
  ~~**47v**~~ (shipped): any link watched with a design, physics and techniques read;
  ~~**47w-2**~~ dissolves, ~~**47v-2**~~ a reference library and ~~**47v-3**~~ real-footage bars
  (shipped, this PR), then **47v-4** a third real show filmed square-on (Liquid Light Lab's films tried, kept as a reference only), ~~**47v-5**~~
  carried on real footage with the grain taken out and ~~**47v-6**~~ a too-small crop says so (shipped, this PR), then **47v-8** what still keeps carried low, **47v-7** watching in the page where a file can't be fetched, **47w-3** *Streams II* again; **47x** the watch tool in words, and what changed between two films (~~47x-1~~ to ~~47x-5~~, ~~47x-7~~ and ~~47x-8~~, the overall read, ~~47x-10~~, ~~47x-12~~ to ~~47x-14~~ — footage honesty, report card, and gap-to-settings — shipped, then ~~47x-6~~ and ~~47x-11~~ (shipped, 47p-2), 47x-6b, 47x-9, ~~47x-15~~ (shipped, the owner's ratings in), 47x-17 and 47x-18); **47p** the watch tool packaged for anyone (~~47p-1~~ unhooked from this repository, ~~47p-2~~ the self-test green on a stock ffmpeg and ~~47p-3~~ general mode by default and ~~47p-5b~~ the public judging skill and ~~47p-4~~ the HTML report and best moment and ~~47p-5~~ the shot list, batch runs, rating page, refit and notes' themes and ~~47p-6~~ the release build, shipped; 47p-6b publishing, 47p-6c community lists, 47p-6d, 47p-6e, 47p-3b, 47p-3c, 47p-4b, 47p-5c to 47p-5j with ~~47p-5f~~ shipped), **47q** the structure and light read (~~47q-1~~ cells, edges, light, specks, focus and motion layers and the illustrated index, shipped; ~~47q-10~~ a long clip's stills read, shipped, this PR; 47q-2 to 47q-9 open); **47y** what Poster 1969 against a real
  projection found; **47z** a crowd of drops in vivid colour (~~47z-1~~ the drop takes the water out of the
  light, shipped; 47z-1a to 47z-1f found doing it (~~47z-1f~~ the whole display crashing SwiftShader, fixed); 47z-2 sizes from a stir (measured: the cap was the first fault, fixed as 38e-2; ~~47z-2b~~ the check's shear, a body force now; ~~47z-2d~~ the steady pull exact, on a semi-implicit step; 47z-2c open), ~~47z-3~~ films that drain, then join, **shipped 2026-12-14** (`npm run filmwait` 6/6, the wait 4.40 for twice the radius), 47z-4 each drop a lens, ~~47z-5~~ a packed foam at 120°, shipped as Foam Cells; then 47z-6
  a crowd that packs itself, 47z-7 films that pop by draining, 47z-8 smaller cells).
- **6.13** Projectors that blend on the wall, and focus that moves (§51, asked 2026-11-27 after
  Liquid Light Lab's films), each its own thread: **51a** a bank of projectors (lamps, shutters, an
  A/B crossfade in linear light; on today's two plates shipped 2026-11-27, four with 16d is 51a-3), **51b** each projector's own focus (builds **31a**; shipped 2026-11-27, the rack to the shadowgraph is 51b-2), **51c** focus
  dissolve (shipped 2026-11-27, with a melt boxed at a smaller picture; the A/B deck dissolve, Decks, 51c-2, shipped 2026-11-28), **51d** hands, cards and irises, **51e** aim and throw, **51f** one wheel across
  projectors, **51g** a dark plate and a light plate, **51h** a Projectors layout for the APC40.

### Wave 7. Reach

- **7.1** The stores (§12), after the owner's accounts (2.x): **12.3**, **12.5**, ~~**12.6**~~ (the listings, Play's pictures and the apps' privacy lines, 2026-11-01; **12.6-shots** waits on step 7), then
  **12.7**, **12.8**; **12.4a**; later **12.9**. When the owner says go: **12-ship**, **12-play-org**; later **12-link**; **12-mas** not for now. The phone apps as the controller (asked 2026-11-08): ~~**12-ctl-1**~~ (the songs on the phone, shipped 2026-11-11), ~~**12-ctl-3**~~ (the Android app, shipped 2026-11-11), ~~**12-ctl-2**~~ (Scan, shipped 2026-11-12); **12-ctl-find** (12-tv-2's advert is in); the TV app on Play: **12-tv-2b**'s Play Console steps (done 2026-11-13, on Internal testing), **12-tv-2f** (the logo and the YouTube films as the sample, built 2026-11-14), then **12-tv-2c**, **12-tv-2e**; the LG and Samsung TV stores (asked 2026-11-27, plan only): **12-tv-web-0** first, then **12-tv-web**, **12-tv-lg**, **12-tv-samsung**; **12-ctl-ship** Claude's.
- **7.2** VJ software (§13): ~~**13.4**~~ the OSC write-up (shipped 2026-10-31, with ~~**13-icon**~~ and ~~**13-version**~~), **13-win-app** then
  **13-win-sign** (after 13-win-smoke, which runs beside Wave 2), ~~**13.5**~~ OSC out (shipped 2026-11-01; Link 2026-10-30),
  **13-port**, **13-intel**, **13-exit**, ~~**13-update-signed**~~ (shipped, 1.3.692), then **13.2**
  Syphon (13.2-1: re-roaded onto NDI's frame copy, #723's add-on carried), ~~**13.3** NDI~~ (shipped 2026-11-29) and Spout, **13.6** video in, **13.7** the DAW bridge plugin (~~13.7-check~~ the contract and
  its check shipped 2026-11-07; ~~13.7a~~ the app's half (shipped #694), ~~13.7b~~ the plugin (shipped 2026-11-07), 13.7c signing; its
  MIDI route written up with 13.4); **13.8** the native renderer, asked 2026-11-28 (WGSL stays the engine, Metal finishes the frame): ~~**13.8a**~~ the wall drawn by Metal with MetalFX shipped as a library and a checked road (`npm run desktop`), without a switch: the projector's page cannot take the road in Electron as it is opened today, and the owner chose the native Mac app as the way round (~~**13.8f**~~, shipped as 13-native-1b below), then 13.8b to 13.8g (`docs/plan/13-vj-software.md`); ~~**13.8i**~~ the Metal wall line steady on GitHub's Mac (shipped: that Mac has no screen to refresh, so the check gives it one), **13.8i-2** a wall whose screen stops refreshing says nothing. **13-native**, the
  native Mac app in place of Electron (asked 2026-11-28, top priority): ~~**13-native-1**~~ the show lit in a Swift
  app (shipped), ~~**13-native-1b**~~ the projector drawn by Metal, a choice in the View menu, with ~~**13-native-2e**~~ its window on the projector list (shipped; 13-native-1c, -1d, -1e found; ~~**13-native-1f**~~ its wall empty on a half-float canvas, shipped), ~~**13-native-2a**~~ the Show menu and the licence door and ~~**13-native-3**~~ CoreAudio and CoreMIDI
  (shipped together), ~~**13-native-2b**~~ displays followed, the projector placed and parked, files saved and a covered plate kept drawing (shipped; 13-native-2c the minimised show's wall, 13-native-2d a real second display), then
  ~~**13-native-4**~~ Sparkle and the release (shipped 2026-12-11; 13-native-4e the first release and an update round trip, -4b the assistant's door, -4c signed deltas, -4d the packed app's page lines, -4f a download's percent), ~~**13-native-5**~~ record and stream (shipped: the stream measured on the Air, the take's length 2026-12-05; 13-native-5a the Electron app's keys at the hand-over, 13-native-5c a take's Cues), gate A (the hand-over), then with the
  Metal work **13-native-6** the plate on a Metal surface, **13-native-7** display-clock pacing and HDR, **13-native-8**
  Syphon and NDI from the surface; **13-popup** the Electron dialog the owner saw. ~~**13-native-touch**~~ the touch-screen Mac's fingers on the plate (asked by the owner 2026-12-08; shipped: no web engine on a touch Mac hands a page touch events, Chrome, Safari, WKWebView and so Electron included, measured on the owner's Mac, so only the native app can; it catches the screen's direct touches on the plates the page names, up to six measured, 6 ms from glass to app, and the page plays them as the phone's fingers; chords: 1 the selected tool, 2 Finger, 3 Blow, 4 Press, 5 grab the dish, turned by the hand's twist and tipped by its slide, `npm run nativefingers`, `npm run macshell`'s fingers lines); open: **13-native-touch-b** tune the 70 ms chord count on the owner's hand (a one-finger pour starts that late), **13-native-touch-c** the owner's further ideas (a finger held still warms the liquid, a flick throws it, a flat palm), ~~**13-native-touch-d**~~ the same chords on the phone and iPad (asked by the owner 2026-12-08; shipped: their own touch events on a plate are stopped at the window's capture phase and counted by the Mac's code, so every glass has one count, one set of chords and one replay; Play reads two, three and four as Finger, Blow and Press, a pair that opens or closes still squeezes the glass and the hint says the counts; on the closeup a pair is the camera, three and four still blow and press; a finger joining a held one is a hand of the selected tool, so two magnets are a held one joined; `npm run nativefingers`' phone lines, `npm run phone`), **13-native-touch-l** a phone's first touch now waits the 70 ms count too (every glass's, -b): measure it on the owner's phone and iPad against a tap's own latency, **13-native-touch-m** iPad's four- and five-finger system gestures take the hand unless Settings → Multitasking & Gestures turns them off (the guide says so; the iPad app's first run should, -f's twin), **13-native-touch-e** a `pointerType: 'touch'` path the day a Mac browser hands pages touch, **13-native-touch-f** the touch screen's own 3- and 4-finger system gestures take the hand unless turned off in System Settings > Touch: say so in the app's first run, or ask macOS for the hand (`NSIsTouchNative` is set; whether it keeps the system's gestures off the plate is unmeasured), **13-native-touch-g** the phone tilt path (`externalTiltRef`) is not turned into the dish (18a-13e) while the grab's is: one rule for both; **13-native-touch-h** measure on the Mac whether WebKit's mousedown for a finger the app took can reach the page before the app's own start (the page hushes the mouse only from that start, so it would paint a stroke of the selected tool for the count's 70 ms); **13-native-touch-i** a lent Finger, Blow or Press plays at the selected tool's Amount, not its own (a choice for now: the one Amount dial the performer sees); **13-native-touch-j** *(after launch: lower priority, the owner 2026-12-08)* a pen display's pen (asked by the owner 2026-12-08 about Wacom's Cintiq Pro): pressure and tilt reach any page as `pointerType: 'pen'` pointer events, website and Electron included, so pressure can set how hard a tool pours or presses and tilt lean its stream, the graded force a finger lacks; **13-native-touch-k** *(after launch: lower priority, the owner 2026-12-08)* external touch screens: macOS 27 passes direct touch from some external displays and from an iPad in Sidecar; try Sidecar on the owner's iPad first (no new code if its touches are `.direct`), and a Cintiq's fingers only once Wacom's driver supports macOS 27; **55-46** the desks' touch targets on the 14-inch touch Mac: every control measured at the owner's window size against a fingertip (about 44 points), the small ones enlarged (asked 2026-12-08, next).
- **7.3** Many plates (§16): **16d** (after 2.3), **16e**, then **R2**, **R5**, **R4**.
- **7.4** **§17** hear the set ahead (after 1.7): **17a–17f** shipped (2026-11-14; `npm run hearahead`, no `--owed`; `17e`'s Web Audio player waits with **17g**), then **17g** (its desk and phone check first), **17h**. **R6** watching a real rig. **H4**, **H5**.
- **7.5** Accounts first (the owner, 2026-10-11, ahead of Wave 1): **23.9** and **23.13**
  *(owner)*, **23.10**, then **23.14** (after #380), **23.12**, **23.11**, **23.15**.
  Selling it (§23), after Wave 1, a judging pass, **13.1-sign** and a free beta:
  **23.1** *(owner)*, **23.2**, **23.3** (after 14o), **23.4**, **23.5**, **23.6**, **23.8**, then
  **23.7**.
  Art packs (§45): ~~**45a**~~ the moiré pack's sheets (2026-11-07), ~~**45a-11**~~ Moiré Waves (2026-11-08), ~~**45a-2**~~ selling it to Home
  (2026-11-07), ~~**45a-13**~~ random looks weigh the pack as one choice, ~~**45a-14**~~ Randomise lays sheets now and then (2026-11-11), then **45a-3** a hand on the sheet, **45a-10** Song Groove's missing fringes.
  The slide plan: **RM-S4**, then **RM-S135** after 6.2's heat.
- **7.6** Modular rigs (§24): **24.1a** (after 1.5 and 1.6), ~~**24.3**~~ (shipped; `npm run soundowed`), then **24.1b** (after
  13.1-sign), then **24.4**.
- **7.7** Marketing (§37), tied to the store going live: before any link is posted, the share
  card (~~34a-5~~: its price fixed with ~~**34a-7b**~~, the selling pages true to what ships and `/pro`
  buyable, shipped 2026-11-29, `npm run presskit` holding every page's price and Buy link to the
  landing page's; the store's Home and upgrade prices set to $29 and $170 the same day) and ~~the hero (34a-2)~~ (shipped 2026-11-21); then **37a** *(owner)*, **37b**, **37c**, ~~**37k**~~ (`/press`, 2026-11-01), the
  launch **37f** (**37g**, **37h**, **37i**), **37l** from the first post, **37n**; **37m** and
  **37o** are the owner's calls; **37j** the cadence after. The week that runs itself,
  **37p** to **37s** (37s's API audit filed early: it takes weeks), then the album show:
  **37x-1** and **37x-2** (the music) from now, the builds **37x-4** (go live from the
  Mac app; OBS until then) and **37x-3** (the album sheet; its checks shipped 2026-11-08,
  `npm run album` and `albumplate`; Antigravity builds; 37x-4d-4's chip is superseded by 49c-3, whose folded desk keeps the Live Show panel), each its own thread, then
  **37x-7**'s routine. **37x-10**, the song's title painted as ink and swept away
  (shipped 2026-11-08 with 37x-10d, `npm run inktitle`), and **37x-10g** (thick ink on a
  clear pad, washed off by a rinse, so a busy look cannot smear a title before it is read)
  with **37x-10e** shipped 2026-11-09 (`npm run inktitle -- --thin`), superseded 2026-11-10
  by **37x-10j** (the title as a 1980s music channel's corner caption, on screen and in the
  stream, `npm run caption`); then **37x-10b**;
  **37x-10c** (words poured from the phone, the show server and the assistant) shipped
  2026-11-08 and pours through 37x-10's ink. **37x-10m** shelved the poured-ink titles
  2026-11-12: every title, the phone's box and `pour_text` included, is the corner
  caption; **37x-10n** (take the dormant ink settings out) open. **37x-11**, the logo melted at the start
  of a film or a stream, shipped 2026-11-10 (`npm run logomelt`); 37x-11a to 11d open. **37x-12**, the
  Logo Reveal (a client's logo poured as ink, held in beats, torn on a kick by rods drawn through
  it), shipped 2026-12-09 (`npm run logoreveal`); 37x-12a to 12c open.

### One home for work written twice

Each of these was written in more than one place; the first location is the one to read
and to mark shipped, and the others now point to it.

| Work | Home | Also written in |
|---|---|---|
| Real viscous fingering | 18a (18a-2) | §0, 10.4, 15d, roadmap Stage 1 G, #228 |
| A tool's push lasts one step | 18a (18a-3) | 15b, roadmap §H |
| Milk's opacity | 18j | §4 |
| Heat and a plate that lives on its own | 18f | 10.6, roadmap S2 |
| More liquids as bodies | 18d | 10.5, roadmap §I |
| Standing domes | 9t | 9u, 15d, 18k |
| The lamp through the dye, edges by refraction | 18b, 18e | #219's 20a, 20d |
| Linear light | 18k-linear | 16c, §14's opening, rig R3 |
| A Mixer row per plate | 16e | 11 step 6, rig R7 |
| Layers at their own speeds | 16d | 10.7, roadmap Stage 4 |
| Sound learn's bar on the one | §5 | 10.3 |
| A beat track on the shelf | 10.2 | 10.3 |
| Half tempo | 14t (the clock), 10.3 (the bar grid) | done together, 5 |
| MIDI clock phase | 14e (Start, dropout), 14t (Continue, SPP) | done together |
| Precache, fonts, offline | 14h | §13, 19d |
| Source maps, `CRASH_GPU` | 19d, 19c | `docs/crash-plan.md` |
| The song-ID Worker (retired 2026-11-27, `archive/song-id/`) | 14o | `docs/crash-plan.md` |
| The show kit | rig R5 (R5-kit) | §13 |
| Draw cap, pack and read back after a step | 14j | 14b, H2c-9 |
| Probe pixels and timestamp labels | 14r, H2c-labels | |
| Mixed versions at the projector | 14p | 14k |
| The checks red on trees they do not measure | Wave 0's list | §0, §11, 19h |
| Press dye on the GPU | 18a-3 | 15d |
| An input per channel | 24.1 | 5-channels |
| The camera's lens and depth of field | 38q | 47d, 52-9 |
| Heated cells (Bénard-Marangoni) | 18f-2 | 48h |
| Real dye spectra | 18l-1 | 52-7's spectra (its Airy film and Lamp Ground parts stay in 52-7) |
| The plate on its own thread | 50d | 52-12 |
| MetalFX fed the solver's motion | 13.8b | 52-13b's step |
| Precache and offline; Record to disk | 14h, 13-recmem | §13's "Found along the way" |
| A knocked cable; the second song | 14g, 14s | 24.2 |
| The governor's cost model | 14aa-4 | H3a (`docs/roadmap.md`) |
