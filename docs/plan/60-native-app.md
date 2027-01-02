# 60. The native Mac app: one home for tier N

Part 1 of 2 of §60. The open work of the native app on the launch path (tier N of the launch set in `PLAN.md`), in one place:
the risks as ranked, then the items under the risk each one closes, then the rest of the path. It continues in
[`60-native-app-2.md`](60-native-app-2.md). The items keep their ids; their history and after-the-show neighbours stay in §13 and §54.
The one tier N item that is a table row, 54n-4, stays in its table (`54-gig-instrument-product-2.md`, 54n-A).

## The risks, ranked

- **Native risks, ranked (2026-12-24, from the new Mac's readings of 12-23 and 12-24).** Tier N
  is taken in this order, not by id; each risk is closed by a reading on the new Mac, not by a
  merge. The rehearsal show of 12-30 is played in person through the projector, not streamed and
  not recorded (the owner, 2026-12-24), so this is the order a projector show needs. (1) **The
  page's process leaks** (13-native-11): the first native soak grew 63% against a bar of 25%,
  about 190 MB an hour in the page's process, the GPU's process flat. It was measured with the
  stream on and is read again in the show's shape, the stream off and the projector on
  (54r-1n-f); it holds the native cut, so it is due before the 12-30 rehearsal. (2) **The
  projector on Metal is unread** (13-native-1h, 13-native-6g-2): the rehearsal plays through it,
  so its reading is due before 12-30 and no longer before the go or no-go; it needs the
  projector plugged into the new Mac. (3) **The plate driven from the page is slow**
  (13-native-6b-22): 4.2 to 4.5 frames a second at a 7 Hz refresh, against 119 at 120 Hz without
  the page; due before the rehearsal. (4) **The helper ends with code 11** (13-native-9e) in a
  grab after 111 frames and in a take after 66; due before the owner's set of 12-31. (5)
  **Frames dropped at the wall** (13-native-1e, 13-native-6b-7a); due before Gate A. (6) **Takes
  filmed through the worker come out short and silent** (50c-2i, 50c-2m); it slows every film
  that judges the rest. **After the show** (the owner, 2026-12-24: "live in person - not
  streamed or even recorded", "we can move things like online streaming and recording to after
  the show"): the stream's sound that goes silent (13-native-9c-sound-d, -e and -b), record and
  stream in the native app (13-native-5, and 13-native-9 but for its helper crash 13-native-9e)
  and Record streaming to disk (13-recmem). What is merged stays in the app, what is built is
  landed, the open faults wait, and nothing is deleted. Closed 2026-12-24: sound heard about 200
  ms late (54i-13e: 212.5 → 52.8 ms on the new Mac). Likely to slip past 12-26 and said so now:
  13.8b (MetalFX temporal), 13-native-6a-1 (the mach ports). 13-native-8 (Syphon and NDI from
  the surface) waits until the show is played (the owner, 2026-12-24).

## Risk 2: the projector on Metal is unread

- **13-native-1h-2c-1** (S): a first touch on a fast-turning dish. The page's copy of the camera is up
  to 32 ms old, 11.5 cells at one turn a second (0.6 at three a minute). The lane has the live camera
  and Swift's own start point, so it could place the first touch as well as the moves.

- **13-native-1h-2c-2** (S): `aim`, where the engine holds the page's pointer, is still counted and
  dropped by the helper. Nothing was seen to go wrong for it; what the page would do with it under
  the app has not been read.

- **13-native-1h-2e** (M): the grid under a 4K wall. The liquid's detail on the wall is the solver grid's
  (a cell of a 512 grid is seven wall pixels wide). What grid the show Mac holds at 60 new frames a second
  with the plate drawn at 3840 x 2160 is a reading, and the governor's choice between a larger grid and a
  higher rung under a wall is not yet anyone's decision.
  - 2026-12-25, #2342: the grid a show Mac holds under a 4K wall stays a reading, asked for in the same   sitting (step 4 of the needs file). The choice itself (a larger solver grid or a higher drawing size when   there is time to spare) is recorded as open: this change makes a lowered drawing size cost less sharpness,   which is an argument for spending spare time on the grid, but nothing has been measured that decides it.
  - 2026-12-25, #2467: the grid a show Mac holds under a 4K wall stays a reading, asked for in the same   sitting (step 4 of the needs file). The choice itself (a larger solver grid or a higher drawing size when   there is time to spare) is recorded as open: this change makes a lowered drawing size cost less sharpness,   which is an argument for spending spare time on the grid, but nothing has been measured that decides it.

- **13-native-1h-2h** (S, before the show): a plate-fed wall fell from 3840 x 2160 to 1920 x 1080 and a 384
  grid inside 30 seconds and never climbed back, with frames asked on the laptop's 120 Hz refresh for a
  wall that shows 60. This entry's second push asks on the wall's refresh, and the second reading closed
  it: 3840 x 2160 at every sample over 90 seconds, grid 512, 57.9 presented a second. Still true and
  unbuilt: a governor that has stepped down under a wall does not climb back by itself.

- **13-native-1h-2i-1** (S, open): under S 8 (256² at sixty steps a second) each cell still reads its own
  law, so a 256² grid keeps some of its stair. With the vote on there the plate was livelier: `npm run
  substeps`' plate moved 23.7 grids over sixty steps with 33 cells at the fastest and one step capped,
  against 14.7, 17 and none with each cell's own read. It starts as single teeth where a blob's convex
  corner is voted whole. Why a corner minds at S 3.77 and not at 12.7 is not traced. The stage and the
  desktop open at 512² and the governor's next grid is 384², so this reaches only the smallest grid.

- **13-native-1h-2i-2** (S, open): the wall itself, before and after, at 3840x2160: the picture of an edge
  one to one and the frames a second. Needs `docs/plan/needs/13-native-1h-2i-2-mbp.md`.

- **13-native-1h-2i-3** (S, open): Lava Lamp's two long readings on the joined tension, on a real GPU. In the
  lab its hardest step (512² at thirty) was read beside main for one second of lamp time: the oil kept on
  both, roundness 0.836 against main's 0.829. Two minutes of it takes a Mac. Needs
  `docs/plan/needs/13-native-1h-2i-3-mac.md`.

- **13-native-1h-2k** (S): one new red line in the whole `npm run macshell` on the show Mac with the
  projector plugged in: "every projector closed by the app is gone, the one in macOS's full screen after
  it has left it". Green on the base in the same hour, red again in the second reading. Not looked into:
  whether the larger surfaces slow the close, or the line races a wall that now takes longer to leave
  full screen.

- **13-native-1h-2l** (S): a mode change with a plate-fed wall up is covered only by its known-answer
  lines; the show Mac has no script tool for changing a display's mode, so the in-app reading waits for
  one (or for the owner's hand on the Displays pane): `docs/plan/needs/13-native-1h-2l-mbp.md`.
  - 2026-12-25, #2332: unchanged, its need file stays; the same sitting can read it.
  - 2026-12-25, #2333: The reading on the show Mac is owed; its need now names the one command.   Read once on the Air (above): the wall follows a changed mode; the canvas follows it at half size.
  - 2026-12-25, #2358: The reading on the show Mac is still owed, and its need now says which part of   the line answers this item.
  - 2026-12-25, #2467: unchanged, its need file stays; the same sitting can read it.
  - 2026-12-25, #2467: The reading on the show Mac is owed; its need now names the one command.   Read once on the Air (above): the wall follows a changed mode; the canvas follows it at half size.
  - 2026-12-25, #2467: The reading on the show Mac is still owed, and its need now says which part of   the line answers this item.

- **13-native-1h-2m** (S): the laptop's plate after a plate-fed wall closes. For up to 44 seconds the
  canvas stood at half the box each way (663 x 342, "50% pixels") before it returned to 1326 x 684, and
  the laptop's layer presented every other frame (1202 presented, 1199 dropped in 20 seconds at 120
  frames a second in). Whether either is new with this entry was not read on the base. Not the show's
  picture (the wall is up for a show), so after it.
  - 2026-12-25, #2332: fixed in the engine and held by `npm run rungsreturn`; its reading on the show Mac is   step 3 of the same need file.
  - 2026-12-25, #2332: a trap for governor checks, met while writing its check. `QualityGovernor.failRung` marks the rung failed for good and   `carry` takes failed grids onto every later ladder, so a control that makes the plate fall with it cannot   tell one re-ladder rule from another (it passed with the rule broken). The new check falls by the   governor's ordinary rule, a drawing too dear for the refresh.
  - 2026-12-25, #2332: nothing left to build. The half size was the governor's ladder, fixed with   13-native-1h-2n and held by `npm run rungsreturn`; its reading is step 3 of   `docs/plan/needs/13-native-1h-2n-mbp.md`.
  - 2026-12-25, #2333: Nothing left to build here: the laptop's ladder was fixed with PR 2166   (`npm run rungsreturn`). The new check also writes down, with no bar, what the laptop's plate   shows of its refreshes and the size it draws into for 45 seconds after the wall closes, which   is step 3 of `13-native-1h-2n-mbp.md` except the engine's canvas. On the Air,   after the 4K wall closed, the laptop's plate showed 25, 24, 15, 20 and 48 of 60 in the first   five seconds and 56 to 61 for the other forty, so there it is about five seconds and not forty.
  - 2026-12-25, #2467: fixed in the engine and held by `npm run rungsreturn`; its reading on the show Mac is   step 3 of the same need file.
  - 2026-12-25, #2467: a trap for governor checks, met while writing its check. `QualityGovernor.failRung` marks the rung failed for good and   `carry` takes failed grids onto every later ladder, so a control that makes the plate fall with it cannot   tell one re-ladder rule from another (it passed with the rule broken). The new check falls by the   governor's ordinary rule, a drawing too dear for the refresh.
  - 2026-12-25, #2467: nothing left to build. The half size was the governor's ladder, fixed with   13-native-1h-2n and held by `npm run rungsreturn`; its reading is step 3 of   `docs/plan/needs/13-native-1h-2n-mbp.md`.
  - 2026-12-25, #2467: Nothing left to build here: the laptop's ladder was fixed with PR 2166   (`npm run rungsreturn`). The new check also writes down, with no bar, what the laptop's plate   shows of its refreshes and the size it draws into for 45 seconds after the wall closes, which   is step 3 of `13-native-1h-2n-mbp.md` except the engine's canvas. On the Air,   after the 4K wall closed, the laptop's plate showed 25, 24, 15, 20 and 48 of 60 in the first   five seconds and 56 to 61 for the other forty, so there it is about five seconds and not forty.

- **13-native-1h-2m-1** (S): on made frames the old climb from 512 at 1 back to 512 at 2 takes about 10
  seconds; the show Mac took 24 to 44. The ladder is the cause of the half size, not of all that time.
  After the wall closed the laptop's layer presented 1202 and dropped 1199 frames in 20 seconds, which is
  what two clocks asking (about 120 surfaces a second into a layer showing 60) would read. Not verified:
  it is in the need file as a reading.
  - 2026-12-25, #2332: two clocks asking is ruled out by reading: closing the wall takes the wall's   `onRefresh` away and gives the asking back in the same call. The dropped frames are still unexplained.
  - 2026-12-25, #2467: two clocks asking is ruled out by reading: closing the wall takes the wall's   `onRefresh` away and gives the asking back in the same call. The dropped frames are still unexplained.

- **13-native-1h-2m-2** (S): a launch with the wall already up has no laptop rung to return to, so closing
  that wall opens the laptop on its launch rung and it climbs as before. A remembered rung across launches
  would be a setting of the Mac, not of the plate; left until the reading says it matters.

- **13-native-1h-2m-3** (S): the other direction. A laptop that had climbed above 512 at 1 opens the 4K wall
  on the wall ladder's opening rung, 512 at 0.75 (2880 x 1620 drawn up to the wall), and on made frames
  reaches 512 at 1 (3840 x 2160) about 30 seconds later. With this change a wall attached again opens at
  once where it was left. Unread on the wall; in the need file. If the first 30 seconds show, open a
  plate-fed wall one rung higher when the laptop was holding its top rung.

- **13-native-1h-2n** (S, before the show): the last two frames a second. A fed 60 Hz wall gets 58.9
  surfaces a second and repeats a frame about once a second (93 in 90 seconds) with 9 ms of GPU in a
  16.7 ms refresh and `busyWaits` 0, and the status bar reads "94% speed to hold 60 fps". Find which ask
  goes unanswered (a draw that crosses a refresh, or the wall's link and the helper's answer a hair out
  of step) before spending pixels on it.
  - 2026-12-25, #2332: the cause is read from the first reading's own counts and reproduced on made frames;   the fix is in and held by a cloud check, and the wall reading is `docs/plan/needs/13-native-1h-2n-mbp.md`.   The edited Objective-C++ wall was first compiled by CI's Mac jobs, not by hand.
  - 2026-12-25, #2332: the wall's frames mark (95% of the refreshes, each minute) is the long-run   reading of that item's fix.
  - 2026-12-25, #2467: the cause is read from the first reading's own counts and reproduced on made frames;   the fix is in and held by a cloud check, and the wall reading is `docs/plan/needs/13-native-1h-2n-mbp.md`.   The edited Objective-C++ wall was first compiled by CI's Mac jobs, not by hand.
  - 2026-12-25, #2467: the wall's frames mark (95% of the refreshes, each minute) is the long-run   reading of that item's fix.

- **13-native-1h-2n-1** (S): the wall's refresh rate is read once when the wall is made. After a mode change
  to a slower rate the new `skipped` count is worked against the old rate and reads high. Read the rate on
  the mode change (with 13-native-1h-2l, whose need file stays).
  - 2026-12-25, #2332: shipped here, as 1h-9.
  - 2026-12-25, #2467: shipped here, as 1h-9.

- **13-native-1h-2n-2** (S): if the reading still finds missing frames with `skipped` near their count, the
  screen's link itself passes over refreshes. The next experiment is the link's `preferredFrameLatency` at
  2; no knob was added before a reading asks for it.

- **13-native-1h-2n-3** (S): the one-refresh delay of the second waiting frame is unmeasured against sound.
  At 60 Hz it is 16.7 ms on top of the wall's own latency; read it with the wall's `latencyMsMean` and, if
  the kick reads late on the wall, weigh it in the sound's lead and not by going back to one slot.

- **13-native-1h-2f** (S): about 330 MB of surfaces are held while a 4K half-float wall is up. An SDR
  projector does not need half float; the wall's format could follow the wall's screen and not the
  laptop's (with 13-native-1h-5).

- **13-native-1h-3** (S): the helper's frames are asked on the laptop screen's clock (120 a second on the
  show Mac); a projector at 60 or 30 shows every second or fourth and the wall counts the rest as
  `dropped`. Harmless to the picture, but it is GPU work nobody sees: ask at the slower of the two clocks
  while a wall is open, or let the performer choose which screen leads. Read on the show Mac: 7771 of
  14250 surfaces dropped at the 60 Hz wall in two minutes, and about 4.5 refreshes a second repeated the
  frame before (53.6 to 55.1 new frames of 60), which a helper paced by the wall's clock would not.

- **13-native-1h-5** (M, after the show): HDR on the projector. The plate is half-float on an XDR laptop
  and the projector's layer is given the same format, so a projector that offers HDR would show it. The
  one read on 2026-12-24 offered none (extended range 1.0 on an HDMI 1.4 class link): there, values past
  white clip at the wall, where the laptop shows them. What it takes: read the wall screen's own headroom
  when the window opens and on every change, tell the helper the lower of the two headrooms (or tone-map
  for the wall in the wall's own pass), and a check with a known bright patch read back from the wall.
  Until then a show on an SDR projector can be run with the plate in 8 bits (`--sdr` in a debug launch);
  whether that should be automatic when any wall screen is SDR is this item's first question.

- **13-native-1h-6** (S): if the projector's layer refuses the plate's format (`feedFromPlate` answers
  nil), the app stops saying `byPlate` and the page opens the wall its menu chose, which under the helper
  has no picture. Not seen; the honest way out is to take the plate back to the page with a note, as a
  failed helper does (13-native-6b-14e).

- **13-native-1h-7** (S): the Plate Rays overlay on a wall fed by the plate. `raysDraw` makes the
  projector drop frames while the rays own the wall (counted `yielded`, the plate's as the page's); under the helper the rays have no page
  canvas to come from. Unread.

- **13-native-1h-8** (S): the page-fed Metal wall keeps its 1920 x 1080 cap. Lifting it toward 4K means
  reading 33 MB a frame back through the CPU, four times what the 1080p read costs (13-native-1c is
  that read's wait behind a busy GPU); with the plate-fed wall there is no reason to pay that, so the cap stays and the path is
  the fallback for a page-drawn plate only. Retire it when no show plays the page's plate under the native app.

- **13-native-1h-9a** (S): `WallRate` is set up for the plate under the page and for the projector's
  wall. A plate in its own window (a measuring run) and the Preview plate keep the rate they opened
  with. Neither is on a show's screen.

- **13-native-1h-10** (S, with the reading): two things found by reading that only a Mac can show. A
  projector window in macOS full screen closes late, so a close and reopen in one breath may be answered
  with the window that is going, and the page then opens a web-view wall until the late `closed` word
  swaps it back. And if the Metal wall keeps failing to open while the app says `byPlate`, each later
  word from the app closes and reopens the web-view wall once (a blink, not a loop): remember the failed
  open until the wanted kind changes.

- **13-native-1h-12** (S): the in-app wall line runs only where `CG_DAWN_NODE` names a dawn.node. The Mac that builds a pull
  request has none (13-native-6b-14h), so until one does, the show Mac's `npm run macshell` is the only
  place the line is read.
  - 2026-12-25, #2327: not moved on: CI has nowhere to run the in-app wall line yet. It needs the full   `npm run macshell` on a Mac runner that has a dawn.node; no workflow runs the full check, and   `desktop.yml` builds dawn.node only on the hand-run signed build (the hosted runner lacks cmake and   go). It still waits on 13-native-6b-14h, and `docs/plan/needs/13-native-1h-12-mac.md` stands.
  - 2026-12-25, #2332: (note): the cover and surface readings need no dawn.node on the Mac that   builds a pull request: their known answers run in the core check, in the cloud too.
  - 2026-12-25, #2467: not moved on: CI has nowhere to run the in-app wall line yet. It needs the full   `npm run macshell` on a Mac runner that has a dawn.node; no workflow runs the full check, and   `desktop.yml` builds dawn.node only on the hand-run signed build (the hosted runner lacks cmake and   go). It still waits on 13-native-6b-14h, and `docs/plan/needs/13-native-1h-12-mac.md` stands.
  - 2026-12-25, #2467: (note): the cover and surface readings need no dawn.node on the Mac that   builds a pull request: their known answers run in the core check, in the cloud too.

- **13-native-1h-13a** (S, open, before the show): the laptop's plate beside the lit wall. With a
  projector plugged in and the show sent to the wall: the time from launch to the laptop's plate
  showing, by the plate's report (`npm run plateseen -- --pid`) and by eye, a few seconds and not a
  minute; and the plate lit on the laptop while the wall is lit. The capture of 2026-12-24 that
  read 11.3 was taken with a wall up, and the owner saw the laptop's plate lit on the release build
  that day while a capture read black: the reading above had no projector, so which of the two was
  so with a wall up is still not known. `docs/plan/needs/13-native-1h-13a-mbp.md`.

- **13-native-1h-13g** (S, open): the plate's report is one fixed file. The app writes
  `chromaglass-plate.json` in the system's temporary folder and does not follow `TMPDIR`, so two
  launches, one after the other or side by side, write the same file and the later report replaces
  the earlier: on the show Mac the before launch's report was lost that way. `--pid` keeps a reader
  from taking another launch's report for its own, and cannot bring the lost one back. A name that
  carries the pid, or a folder the launch is told, would let both be read.

- **13-native-1h-13b** (S, open): the cover reading's limits. It tests five points (the box's
  middle and the middles of its quarters), so a cover smaller than a quarter that misses them is not
  seen (the hint card over 13.3% of the box is one); it does not clip by an ancestor's
  `overflow: hidden`; several half-transparent layers each under 0.5 are not summed; another canvas
  over the box is named `unread`, not judged; and it names an element by `#id` or its tag and first
  class only, so the desk reads as `div.fixed`. A finer grid and summed alpha would close the first
  and third. It reads `#liquid-canvas` only, so the Preview's plate and a wall's have no cover
  reading; and the built page is read at 1280 by 720 on the desk alone.

- **13-native-1h-13f** (S, open): what the verdict's new words still take on trust. A stepped film
  or a measuring run that has finished draws no frame between reports and so reads `stalled`, which
  is right for a smoke and wrong for those runs (they should pass `--expect stalled` or read before
  they stop). The checks of the app's half pin the source's text (where `helperEnded`, `frameAge`
  and the shown surface are set), not what a running app writes: a helper killed on a Mac, read as
  `helper ended`, is the proof, and belongs with 13a's reading.

- **13-native-1h-13c** (S, open): a macOS prompt, "node" wants to record the screen and audio, has
  stood unanswered on the show Mac since the afternoon of 2026-12-24. It is not the cause of the
  dark captures (a capture without that permission shows the desktop picture only, and these showed
  the app's desk), but which job raised it is not read: most likely a screen capture taken inside a
  locked Mac job, whose root is a node program. Read the permission log for that hour, and answer
  the prompt only once it is known to be ours.

- **13-native-1h-13d** (S, open): `npm run quick` on a cloud session reads the Mac core check red at
  0 s when Swift is installed but not on the path, with no word why. It should find the toolchain
  where the session start put it, or say "no Swift here" as a skip the way the Mac-only checks do.

- **13-native-1h-13e** (S, open): under the helper the desk's background glow is not drawn (it sat
  under the desk's root and would have covered the plate's hole). If the desk looks flat without it
  on the Mac, paint it into the hole's surround instead of a layer of its own.

- **13-native-1h-14** (M): with a projector plugged in, `npm run macshell` on the show Mac is red on fourteen
  lines that are not the wall's, on the base as on this branch (322 of 336 on 13-native-6b-27's branch, 362
  of 375 here, none red here and green there): Record's take (0.0 s), the Show menu, a projector the page
  opens, "Make it full screen" twice, one `screenschange`, projectors closed by the page and by the app
  (this one flickers), the show's rate above 60 twice and with the copy running, the app's answers to the
  page, the saved take to ffprobe, the View menu's choice with "nothing open yet" (it read open true).
  They read as lines written for one screen: every launch puts the show on the second screen by itself.
  The projector thread's change that keeps check launches on the laptop unless `CHROMAGLASS_WALL=1` is
  set should turn most of them green; read them again after it, and give this check's app lines that word.

- **13-native-6g-2** (S, open, before the Electron app goes): the Mac checks that launch the
  native app (`macpack --check`, the `--check-eval` door) play the page's plate, by this PR's
  rule for a check launch. When Metal is the only path they should play what a performer
  plays: run them with `CG_METAL_PLATE=1` on a Mac that has the helper, and move each line that
  reads the page's canvas to the helper's report.
  - 2026-12-23, #2045: — Running the CG_METAL_PLATE=1 launches and moving the canvas-reading lines   to the helper's report needs the Mac: docs/plan/needs/13-native-6g-2-metal-plate-mac.md.
  - 2026-12-23, #2097: — Running the CG_METAL_PLATE=1 launches and moving the canvas-reading lines   to the helper's report needs the Mac: docs/plan/needs/13-native-6g-2-metal-plate-mac.md.
  - 2026-12-24, #2118: `macshell` now has one launch under `CG_METAL_PLATE=1` (the wall's), which reads the   helper's plate through the app's own counts and never through a page canvas; the pattern its other   lines can follow.
  - 2026-12-24, #2097: its Mac reading in `docs/plan/needs/` is owed before 12-30 for the same   reason.
  - 2026-12-24, #2122: the black wall at default settings is what this item is for. Check launches play   the page's plate, so no check played what a performer's first launch plays.
  - 2026-12-23, #2332: — Running the CG_METAL_PLATE=1 launches and moving the canvas-reading lines   to the helper's report needs the Mac: docs/plan/needs/13-native-6g-2-metal-plate-mac.md.
  - 2026-12-24, #2332: `macshell` now has one launch under `CG_METAL_PLATE=1` (the wall's), which reads the   helper's plate through the app's own counts and never through a page canvas; the pattern its other   lines can follow.
  - 2026-12-24, #2332: its Mac reading in `docs/plan/needs/` is owed before 12-30 for the same   reason.
  - 2026-12-24, #2332: the black wall at default settings is what this item is for. Check launches play   the page's plate, so no check played what a performer's first launch plays.
  - 2026-12-25, #2332: 367 of 370 with `CG_DAWN_NODE` named. FAILs: 0 frames before the stream and the   take, ambient TV stepRate null, `window.chromaglassDebug()` null in the check.
  - 2026-12-23, #2467: — Running the CG_METAL_PLATE=1 launches and moving the canvas-reading lines   to the helper's report needs the Mac: docs/plan/needs/13-native-6g-2-metal-plate-mac.md.
  - 2026-12-24, #2467: `macshell` now has one launch under `CG_METAL_PLATE=1` (the wall's), which reads the   helper's plate through the app's own counts and never through a page canvas; the pattern its other   lines can follow.
  - 2026-12-24, #2467: its Mac reading in `docs/plan/needs/` is owed before 12-30 for the same   reason.
  - 2026-12-24, #2467: the black wall at default settings is what this item is for. Check launches play   the page's plate, so no check played what a performer's first launch plays.
  - 2026-12-25, #2467: 367 of 370 with `CG_DAWN_NODE` named. FAILs: 0 frames before the stream and the   take, ambient TV stepRate null, `window.chromaglassDebug()` null in the check.

## Risk 3: the plate driven from the page is slow

- **13-native-6b-22d** (S, open): the split could only take what no check pins. `npm run enginewire`
  and `npm run macshell -- --core` read `DawnPlate.swift` as text and look for `makeSurfaces`,
  `attachUnder`, `rescaled`, `fitToPlace`, `stageOwed`, `staged`, `tick`, `feedWall`, `retire`,
  `filmShown`, `fromPage` and the `private` on several of them in that one file, so the plate's life
  (about 60 KB with its stored state and their comments) cannot move until those checks read the
  plate's sources as a set (every `DawnPlate*.swift` joined), which is a change to the checks' input
  and wants its own pull request and a skeptic's read. With all four open branches in, the file is
  about 4.1 KB under the limit again: this is the next cut, and `fromPage` (103 lines) and `report`
  (89 lines) are its largest pieces.

- **13-native-6b-22b** (S, open): page-driven and floated, the wall presents about half of the
  frames the helper draws: 1252 of 2366 in 20 s (63 new pictures a second) and 1503 of 2104 (75),
  where a run without the page presents 1980 of 2371 (99). All three draw at 105 to 119 a second on
  a 120 Hz refresh with no pool-full count, so frames arrive in pairs and one of each pair is
  replaced before a refresh shows it. Find why the page's presence bunches them (the main thread
  carries the page's messages and the tick's asks) and whether the plate under the page does the
  same; the bar is the no-page run's 99 a second or better. Motion at 63 pictures a second is what
  an audience would see.

## Risk 4: the helper ends with code 11

- **13-native-9e-1** (S, before the show): the repair lives in `dawn.node`, not in the page, so an
  installed app keeps the crash until a native release is built from a commit with this in it. The
  release run builds `dawn.node` itself. Nothing before that release has it.

- **13-native-9e-2** (S): the same binding keeps a bare pointer to its instance, and aborts if the `GPU`
  object is collected while work waits. `scripts/dawnplate-host.mjs` holds its own for the process's
  life, so the app cannot meet it; a new script on Dawn in Node must hold it too.

- **13-native-9e-3** (S): both faults are upstream's. Report them to Dawn with `scripts/dawnmaps.mjs`'s
  few lines, on the owner's word, and drop our patch when a release carries a repair.

- **13-native-9e-4** (S): 9e also said a take asked for in HDR without `--from-page` came out H.264
  bt709 (still so on 12-24). That is another fault, not read here.

- **13-native-9e-5** (S): the engine's own trigger is unnamed (above). To name it, log every `destroy` and
  `unmap` that meets a waiting map, with its stack, in an unrepaired build until one launch dies.

## Risk 5: frames dropped at the wall

- **13-native-1e** *(S)*: the wall shows about two in three of the frames it is sent.
  `npm run macshell` part 3b on the Air at 1280x720 into a 1920x1080 wall (2026-11-29): the
  page drew, sent and the app took 600 of 600 in ten seconds (2.3 ms page to app), but the
  wall presented 389 (38.9 a second, every one through MetalFX), repeated 208 refreshes and
  replaced 212 frames unseen, with its GPU at 1.42 ms a frame and the pool never full. So
  frames arrive faster than the display link presents them, not too slowly: find whether
  the link runs at the display's 60 or slower, and whether two frames landing inside one
  refresh (the page posts as each map resolves, not on the display's clock) is the cause.
  - 2026-12-25, #2332: the wall line now prints the link's refreshes a second beside repeats and dropped.
  - 2026-12-25, #2467: the wall line now prints the link's refreshes a second beside repeats and dropped.

- **13-native-6b-7a** *(Claude Code; S, mac: mbp)* the Dawn wall in the built app presented 77 of
  2237 frames (11.2 Hz, about 46 ms latency) with the screen locked; read its presentation rate
  again with the screen awake and unlocked (need filed).
  - 2026-12-19, #1757: skipped again for the lock. The run script left on that Mac from 2026-12-18   does not build the app; `swift build` in `mac/` comes first (added to the need file).
  - 2026-12-19, #1772: skipped again for the lock. The run script left on that Mac from 2026-12-18   does not build the app; `swift build` in `mac/` comes first (added to the need file).
  - 2026-12-19, #1792: skipped again for the lock. The run script left on that Mac from 2026-12-18   does not build the app; `swift build` in `mac/` comes first (added to the need file).
  - 2026-12-19, #1822: skipped again for the lock. The run script left on that Mac from 2026-12-18   does not build the app; `swift build` in `mac/` comes first (added to the need file).
  - 2026-12-21, #1848: 206 frames, 5.1 fps, 7.9 Hz, 238 missed a minute, GPU 8.1 ms, 0 errors:   locked, not a reading.
  - 2026-12-19, #1937: skipped again for the lock. The run script left on that Mac from 2026-12-18   does not build the app; `swift build` in `mac/` comes first (added to the need file).
  - 2026-12-21, #1937: 206 frames, 5.1 fps, 7.9 Hz, 238 missed a minute, GPU 8.1 ms, 0 errors:   locked, not a reading.
  - 2026-12-19, #2006: skipped again for the lock. The run script left on that Mac from 2026-12-18   does not build the app; `swift build` in `mac/` comes first (added to the need file).
  - 2026-12-21, #2006: 206 frames, 5.1 fps, 7.9 Hz, 238 missed a minute, GPU 8.1 ms, 0 errors:   locked, not a reading.
  - 2026-12-19, #2097: skipped again for the lock. The run script left on that Mac from 2026-12-18   does not build the app; `swift build` in `mac/` comes first (added to the need file).
  - 2026-12-21, #2097: 206 frames, 5.1 fps, 7.9 Hz, 238 missed a minute, GPU 8.1 ms, 0 errors:   locked, not a reading.
  - 2026-12-19, #2332: skipped again for the lock. The run script left on that Mac from 2026-12-18   does not build the app; `swift build` in `mac/` comes first (added to the need file).
  - 2026-12-21, #2332: 206 frames, 5.1 fps, 7.9 Hz, 238 missed a minute, GPU 8.1 ms, 0 errors:   locked, not a reading.
  - 2026-12-24, #2332: the wall's rate with the plate's window in front is read (118.3 drawn, 62.6   presented a second at 120 Hz). The fader half of that need was not exercised and stays open.
  - 2026-12-19, #2467: skipped again for the lock. The run script left on that Mac from 2026-12-18   does not build the app; `swift build` in `mac/` comes first (added to the need file).
  - 2026-12-21, #2467: 206 frames, 5.1 fps, 7.9 Hz, 238 missed a minute, GPU 8.1 ms, 0 errors:   locked, not a reading.
  - 2026-12-24, #2467: the wall's rate with the plate's window in front is read (118.3 drawn, 62.6   presented a second at 120 Hz). The fader half of that need was not exercised and stays open.

## The plate on Metal

- **13-native-6g** *(the owner's, 2027-01-13)*: the Metal plate plays the launch show only if
  Gate B, a three-hour soak (54r-1a) and a set the owner plays on it all pass by then.
  Otherwise the show plays the web view's plate, with Gate A unchanged, and the Metal plate
  ships after it. If it is close, the owner is asked then whether to take the week he offered.
  - 2026-12-19, #1815: the Preview has its answer under Metal, so the switch waits only on the   MacBook Pro's reading of this item (`docs/plan/needs/13-native-6c-2-mbp.md`) and its own   list.
  - 2026-12-19, #1817: the switch's default is on from this PR, which is the build half of the   item. The decision the item names (whether the launch show plays on the Metal plate, by   Gate B, the soak and the owner's set, 2027-01-13) is unchanged and still the owner's; turning   the default back is `PlateChoice.onByDefault`, one line.
  - 2026-12-19, #1822: the Preview has its answer under Metal, so the switch waits only on the   MacBook Pro's reading of this item (`docs/plan/needs/13-native-6c-2-mbp.md`) and its own   list.
  - 2026-12-19, #1822: the switch's default is on from this PR, which is the build half of the   item. The decision the item names (whether the launch show plays on the Metal plate, by   Gate B, the soak and the owner's set, 2027-01-13) is unchanged and still the owner's; turning   the default back is `PlateChoice.onByDefault`, one line.
  - 2026-12-21, #1848: the ten quits ran after the `/nowhere` launch had refused the build, so none of   them ran the helper and the reading that matters most was not taken. The need file now runs the   ten quits first, on their own fresh data folder.
  - 2026-12-19, #1937: the Preview has its answer under Metal, so the switch waits only on the   MacBook Pro's reading of this item (`docs/plan/needs/13-native-6c-2-mbp.md`) and its own   list.
  - 2026-12-19, #1937: the switch's default is on from this PR, which is the build half of the   item. The decision the item names (whether the launch show plays on the Metal plate, by   Gate B, the soak and the owner's set, 2027-01-13) is unchanged and still the owner's; turning   the default back is `PlateChoice.onByDefault`, one line.
  - 2026-12-21, #1937: the ten quits ran after the `/nowhere` launch had refused the build, so none of   them ran the helper and the reading that matters most was not taken. The need file now runs the   ten quits first, on their own fresh data folder.
  - 2026-12-22, #1937: SIGTERM five of five quit cleanly; SIGINT five of five never quit (likely the test:   bash ignores SIGINT for background jobs), so a real Ctrl-C and menu Quit are still owed. macshell 290 ok,   6 FAIL.
  - 2026-12-19, #2006: the Preview has its answer under Metal, so the switch waits only on the   MacBook Pro's reading of this item (`docs/plan/needs/13-native-6c-2-mbp.md`) and its own   list.
  - 2026-12-19, #2006: the switch's default is on from this PR, which is the build half of the   item. The decision the item names (whether the launch show plays on the Metal plate, by   Gate B, the soak and the owner's set, 2027-01-13) is unchanged and still the owner's; turning   the default back is `PlateChoice.onByDefault`, one line.
  - 2026-12-21, #2006: the ten quits ran after the `/nowhere` launch had refused the build, so none of   them ran the helper and the reading that matters most was not taken. The need file now runs the   ten quits first, on their own fresh data folder.
  - 2026-12-22, #2006: SIGTERM five of five quit cleanly; SIGINT five of five never quit (likely the test:   bash ignores SIGINT for background jobs), so a real Ctrl-C and menu Quit are still owed. macshell 290 ok,   6 FAIL.
  - 2026-12-19, #2097: the Preview has its answer under Metal, so the switch waits only on the   MacBook Pro's reading of this item (`docs/plan/needs/13-native-6c-2-mbp.md`) and its own   list.
  - 2026-12-19, #2097: the switch's default is on from this PR, which is the build half of the   item. The decision the item names (whether the launch show plays on the Metal plate, by   Gate B, the soak and the owner's set, 2027-01-13) is unchanged and still the owner's; turning   the default back is `PlateChoice.onByDefault`, one line.
  - 2026-12-21, #2097: the ten quits ran after the `/nowhere` launch had refused the build, so none of   them ran the helper and the reading that matters most was not taken. The need file now runs the   ten quits first, on their own fresh data folder.
  - 2026-12-22, #2097: SIGTERM five of five quit cleanly; SIGINT five of five never quit (likely the test:   bash ignores SIGINT for background jobs), so a real Ctrl-C and menu Quit are still owed. macshell 290 ok,   6 FAIL.
  - 2026-12-19, #2332: the Preview has its answer under Metal, so the switch waits only on the   MacBook Pro's reading of this item (`docs/plan/needs/13-native-6c-2-mbp.md`) and its own   list.
  - 2026-12-19, #2332: the switch's default is on from this PR, which is the build half of the   item. The decision the item names (whether the launch show plays on the Metal plate, by   Gate B, the soak and the owner's set, 2027-01-13) is unchanged and still the owner's; turning   the default back is `PlateChoice.onByDefault`, one line.
  - 2026-12-21, #2332: the ten quits ran after the `/nowhere` launch had refused the build, so none of   them ran the helper and the reading that matters most was not taken. The need file now runs the   ten quits first, on their own fresh data folder.
  - 2026-12-22, #2332: SIGTERM five of five quit cleanly; SIGINT five of five never quit (likely the test:   bash ignores SIGINT for background jobs), so a real Ctrl-C and menu Quit are still owed. macshell 290 ok,   6 FAIL.
  - 2026-12-25, #2332: ten quits clean again (5 AppKit Quit, 5 Ctrl-C); `CG_METAL_PLATE=0` and   `/nowhere` behave as before. The View tick by hand still owed.
  - 2026-12-19, #2467: the Preview has its answer under Metal, so the switch waits only on the   MacBook Pro's reading of this item (`docs/plan/needs/13-native-6c-2-mbp.md`) and its own   list.
  - 2026-12-19, #2467: the switch's default is on from this PR, which is the build half of the   item. The decision the item names (whether the launch show plays on the Metal plate, by   Gate B, the soak and the owner's set, 2027-01-13) is unchanged and still the owner's; turning   the default back is `PlateChoice.onByDefault`, one line.
  - 2026-12-21, #2467: the ten quits ran after the `/nowhere` launch had refused the build, so none of   them ran the helper and the reading that matters most was not taken. The need file now runs the   ten quits first, on their own fresh data folder.
  - 2026-12-22, #2467: SIGTERM five of five quit cleanly; SIGINT five of five never quit (likely the test:   bash ignores SIGINT for background jobs), so a real Ctrl-C and menu Quit are still owed. macshell 290 ok,   6 FAIL.
  - 2026-12-25, #2467: ten quits clean again (5 AppKit Quit, 5 Ctrl-C); `CG_METAL_PLATE=0` and   `/nowhere` behave as before. The View tick by hand still owed.

- **13-native-6**: the plate on a Metal surface, outside the page (moved up to now, 2026-12-08: see "The Mac app on Metal" below). Waits on the engine
  leaving the page (50c, 50d, 52-12) and decides, with the Metal thread, how the engine's
  own code runs without a browser. The desks stay in the web view and speak the 50d
  message shape.
  - 2026-12-19, #1795: the switch exists (debug, next launch); 6g makes it the default.
  - 2026-12-19, #1812: the wall is in; the switch can go on by default (6g) once 6c-2 has an   answer for Preview.
  - 2026-12-19, #1817: its line "off until 13-native-6g" is now "on by default where the app   carries the helper; the page's plate where it does not, where the performer unticked it, or   in a build whose helper failed".
  - 2026-12-19, #1794: the native app on Metal is now the only Mac path after the launch; Gate A's   items moved from tier G into N (2026-12-19).
  - 2026-12-19, #1792: the native app on Metal is now the only Mac path after the launch; Gate A's   items moved from tier G into N (2026-12-19).
  - 2026-12-19, #1822: the switch exists (debug, next launch); 6g makes it the default.
  - 2026-12-19, #1822: the wall is in; the switch can go on by default (6g) once 6c-2 has an   answer for Preview.
  - 2026-12-19, #1822: its line "off until 13-native-6g" is now "on by default where the app   carries the helper; the page's plate where it does not, where the performer unticked it, or   in a build whose helper failed".
  - 2026-12-19, #1822: the native app on Metal is now the only Mac path after the launch; Gate A's   items moved from tier G into N (2026-12-19).
  - 2026-12-19, #1937: the switch exists (debug, next launch); 6g makes it the default.
  - 2026-12-19, #1937: the wall is in; the switch can go on by default (6g) once 6c-2 has an   answer for Preview.
  - 2026-12-19, #1937: its line "off until 13-native-6g" is now "on by default where the app   carries the helper; the page's plate where it does not, where the performer unticked it, or   in a build whose helper failed".
  - 2026-12-19, #1937: the native app on Metal is now the only Mac path after the launch; Gate A's   items moved from tier G into N (2026-12-19).
  - 2026-12-19, #2006: the switch exists (debug, next launch); 6g makes it the default.
  - 2026-12-19, #2006: the wall is in; the switch can go on by default (6g) once 6c-2 has an   answer for Preview.
  - 2026-12-19, #2006: its line "off until 13-native-6g" is now "on by default where the app   carries the helper; the page's plate where it does not, where the performer unticked it, or   in a build whose helper failed".
  - 2026-12-19, #2006: the native app on Metal is now the only Mac path after the launch; Gate A's   items moved from tier G into N (2026-12-19).

- **13-native-6c-3** (S, open): a film and a poured video still decode on the page with Metal
  on though no frame of them is read. Stop the page's playback once the surface lane
  (13-native-6b-3) plays the desk's file, keeping the element only for its clock and sound.
  - 2026-12-25, #2332: not built, and its text is out of date. "No frame of them is read" is not so   with a file playing: the film sense reads the film element's pixels twenty times a second while   Film Drive or Film Impact is up (`src/hooks/useFilmSense.ts`), and the desk's little screen draws   the element every tenth of a second (`src/components/VideoShelf.tsx`). There is no sound to keep,   since the element is muted. Its clock is what the app's film follows (`src/engine/macFilm.ts`), and   pausing a poured video tells the app that the pour stopped (`src/app/usePour.ts`). So stopping it   needs a kept clock and another road for those two readers, such as small pictures back from the   app's own decoder. It still waits on the film lane's readings (`needs/13-native-6b-3-film-mbp.md`   and `needs/13-native-6b-3b-desk-film-mbp.md`), which say what the page's decode costs beside it.
  - 2026-12-25, #2467: not built, and its text is out of date. "No frame of them is read" is not so   with a file playing: the film sense reads the film element's pixels twenty times a second while   Film Drive or Film Impact is up (`src/hooks/useFilmSense.ts`), and the desk's little screen draws   the element every tenth of a second (`src/components/VideoShelf.tsx`). There is no sound to keep,   since the element is muted. Its clock is what the app's film follows (`src/engine/macFilm.ts`), and   pausing a poured video tells the app that the pour stopped (`src/app/usePour.ts`). So stopping it   needs a kept clock and another road for those two readers, such as small pictures back from the   app's own decoder. It still waits on the film lane's readings (`needs/13-native-6b-3-film-mbp.md`   and `needs/13-native-6b-3b-desk-film-mbp.md`), which say what the page's decode costs beside it.

- **13-native-6c-4a** (S, gap): poured words with no logo pour nothing on the Metal plate. `inkTitleMask`
  (`src/lib/inkTitle.ts`) sets the type on a 2D canvas, and the helper has none, so its mask comes
  back empty, with no error. The page could draw the mask and send it as `pixels`, the way the logo goes now.

- **13-native-6c-4b** (S, gap): a film poured or laid on the plate still does not cross to the helper. Sixty
  frames a second cannot go as text; it needs the shared surface (`PictureRef`'s `surface` kind).

- **13-native-7b** (new, S, N): the Mac line grades the times the helper hands its engine against the link's targets, not what the engine makes of them. In page mode, read the engine's draw gate through the lane's `read` (`app.report()`'s `drawGate`: `refreshMs`, drawn and skipped by source) and set the bar on its refresh (within 1% of the link's) and on none skipped as a second frame in one refresh (a check-skeptic finding).
  - 2026-12-25, #2332: has its grade (7b-1); only the MacBook Pro's reading is left.
  - 2026-12-25, #2332: stays open until `npm run dawnplate -- --app --page` has run on a Mac (need `13-native-7b-mbp.md`: the line, then its control with `--clock view`). The control's bar was set on made frames and is unmeasured on the real pipe; if the real view clock is steadier than the made one the control line will read red, and its bar does not move without the owner. At 120 Hz the made control's scattered times break the gate's image screen, so the gate draws nearly every refresh (1866 of 2031); the refresh bar and the once-an-image count catch that, the skip bar does not. The solver report's `stepRate` reads 60 before the governor exists while the gate's own is undefined, so the grade takes the gate's and says "not graded" without it, and also when it changes between readings: if the app's governor moves the step rate during the minute and a half the line reads, the run is no reading and is read again (the needs file says what to write down if it keeps happening).
  - 2026-12-25, #2467: has its grade (7b-1); only the MacBook Pro's reading is left.
  - 2026-12-25, #2467: stays open until `npm run dawnplate -- --app --page` has run on a Mac (need `13-native-7b-mbp.md`: the line, then its control with `--clock view`). The control's bar was set on made frames and is unmeasured on the real pipe; if the real view clock is steadier than the made one the control line will read red, and its bar does not move without the owner. At 120 Hz the made control's scattered times break the gate's image screen, so the gate draws nearly every refresh (1866 of 2031); the refresh bar and the once-an-image count catch that, the skip bar does not. The solver report's `stepRate` reads 60 before the governor exists while the gate's own is undefined, so the grade takes the gate's and says "not graded" without it, and also when it changes between readings: if the app's governor moves the step rate during the minute and a half the line reads, the run is no reading and is read again (the needs file says what to write down if it keeps happening).

- **13-native-7b-2** (S, N, open): count second frames in the gate instead of bounding them from outside. The skip bar of 13-native-7b is a ceiling worked out from the link's rate and the step rate, so it loosens as the app passes refreshes by (a busy run at 120 Hz passed the skip bar 20 of 20 in `npm run dawnplategate` while 5 of 20 failed the refresh; the grade's text now names the room, 683 in that run's first seed). A counter in `src/lib/drawGate.ts` of offers turned down less than half a refresh after the last offer would make it a count; the bar then becomes "that counter is 0". Changes the gate's report, so the engine README in the same PR.
  - 2026-12-25, #2332: was not taken here: it changes `src/lib/drawGate.ts`, which the open   worker-plate pull request also changes. After that one.
  - 2026-12-25, #2467: was not taken here: it changes `src/lib/drawGate.ts`, which the open   worker-plate pull request also changes. After that one.

- **13-native-7b-3** (S, N, open): on a 60 Hz screen one clock alone is never turned down, so the skip bar cannot see scattered times there (the control at 60 Hz fails on the refresh only, 20 of 20, never on skips). A frame handed twice is now caught by the count of offers against the link's refreshes, but scatter that keeps the count is seen by the refresh bar alone. If the Mac's first run shows the refresh bar is too noisy on a 60 Hz link, the 60 Hz line needs its own measure, the spread of the gate's gaps, which the gate does not report today.

- **13.8b** after 13-native-6: MetalFX's temporal upscaler fed the solver's own velocity
  (in the same device by then), so a projector at 4K is drawn at 1080p to 1440p (1.9 to 2.0 ms
  on the M5 Max, 3.2 to 4.6 on the Air).
  - 2026-12-19, #1791: not started this week; it slips past the Metal move. The temporal scaler needs the   solver's velocity as a motion-vector texture beside the colour, a second field out of the   engine (engine-seam work), and a jitter the plate does not have. The spatial path above is the   one it would replace, and its timing split is where its arm would read.
  - 2026-12-19, #1787: MetalFX on macOS 26+ also does frame interpolation. The Not-doing list rules   interpolation out for films (it invents motion); whether the live plate on a 120 Hz screen may   use it is the owner's call: `docs/plan/needs/13.8b-frame-interpolation-owner.md`.
  - 2026-12-19, #1792: MetalFX on macOS 26+ also does frame interpolation. The Not-doing list rules   interpolation out for films (it invents motion); whether the live plate on a 120 Hz screen may   use it is the owner's call: `docs/plan/needs/13.8b-frame-interpolation-owner.md`.
  - 2026-12-19, #1822: not started this week; it slips past the Metal move. The temporal scaler needs the   solver's velocity as a motion-vector texture beside the colour, a second field out of the   engine (engine-seam work), and a jitter the plate does not have. The spatial path above is the   one it would replace, and its timing split is where its arm would read.
  - 2026-12-19, #1822: MetalFX on macOS 26+ also does frame interpolation. The Not-doing list rules   interpolation out for films (it invents motion); whether the live plate on a 120 Hz screen may   use it is the owner's call: `docs/plan/needs/13.8b-frame-interpolation-owner.md`.
  - 2026-12-19, #1937: not started this week; it slips past the Metal move. The temporal scaler needs the   solver's velocity as a motion-vector texture beside the colour, a second field out of the   engine (engine-seam work), and a jitter the plate does not have. The spatial path above is the   one it would replace, and its timing split is where its arm would read.
  - 2026-12-19, #1937: MetalFX on macOS 26+ also does frame interpolation. The Not-doing list rules   interpolation out for films (it invents motion); whether the live plate on a 120 Hz screen may   use it is the owner's call: `docs/plan/needs/13.8b-frame-interpolation-owner.md`.
  - 2026-12-19, #2006: not started this week; it slips past the Metal move. The temporal scaler needs the   solver's velocity as a motion-vector texture beside the colour, a second field out of the   engine (engine-seam work), and a jitter the plate does not have. The spatial path above is the   one it would replace, and its timing split is where its arm would read.
  - 2026-12-19, #2006: MetalFX on macOS 26+ also does frame interpolation. The Not-doing list rules   interpolation out for films (it invents motion); whether the live plate on a 120 Hz screen may   use it is the owner's call: `docs/plan/needs/13.8b-frame-interpolation-owner.md`.

- **13.8d The projector's display link as the show's clock.** (After 13.8f.) Measured with
  13-native-1b's scratch (2026-11-28): the wall's CAMetalDisplayLink hands out a drawable
  three refreshes ahead, a fixed ~50 ms of the 73 to 87 ms from the show's draw to glass;
  `preferredFrameLatency` and `maximumDrawableCount` changed nothing, and turning
  `displaySyncEnabled` off halved the reported latency but not the real time on glass. Try a
  CADisplayLink presenting at the next refresh. The hidden
  page's own timer asks the show for each frame, at the projector's rate but not on its
  vsync, so the two drift: `metalbench`'s `repeats` and `drops` are that drift, counted. If they are more
  than the browser's own window shows, let the wall's display link ask for the frame.

- **13.8e The wall in linear half-float and P3.** The frame crosses as 8-bit sRGB. With
  PLAN 52-2's linear HDR scene the shared texture is `rgbaf16` and the layer is extended
  range, which is what an XDR screen or an HDR projector can show.

## The wall, the displays and the show window

- **13-native-1c-2** *(S)*: a show pinned past the GPU draws fewer frames held to two ahead.
  Air, the app with the Metal wall at `?sim=512` (12-12, ~/cg-scratch/ahead-1c/ on the Air):
  29.2 frames a second with the cap off (11 deep), 17.3 at two ahead and 17.5 at three, the
  GPU 99 and 157 ms behind; without the wall 28.3 against 26.2. Chromium (`npm run framecost
  -- --query '&sim=512'`): frame 116 → 158 ms, GPU lag 355-453 → 184-280 ms. The node model
  (one frame at a time on the GPU) loses nothing at two, so the Mac's GPU must be doing
  queued frames' work side by side: a deep queue fills the idle gaps between a step's many
  small passes. Find which (Metal's GPU counters on one frame, capped and not) and fill the
  gaps inside the frame (fewer passes, H2c, §53) rather than across frames, which is the
  lateness. The governor steps the grid down from such a state within seconds, so the
  show itself rarely sits there; a pinned grid (`?sim=`) does.

- **13-native-1g** *(S)*: the Metal projector's show drew smaller than it asked, and not
  the same twice. `npm run macshell` part 3b on the Air, 2026-12-05, four runs a few minutes
  apart (thread "Make the native app ask for the local network"): asked 1280x720 into a
  1920x1080 wall, drawn 960x540, 640x360, 960x540 and 640x360 in four runs, every other 3b line
  green (frames, presents, the lit wall, closing). On 12-04 (13-native-1f) the same line
  passed. 0.75 then 0.5 of the asked size reads like the governor's resolution steps under
  load: find whether the show's render scale is being taken as the wall's size, and whether
  the wall should ask for its own pixels whatever the governor does (as NDI's 13.3-8 did).
  - 2026-12-18, #1719: Four macshell runs (one built, three `--no-build`): part 3b asked 1280x720 on   a 1920x1080 wall and drew 640x360 bgra8unorm every time. Not fixed; the size steps as before.   The same runs also failed "Record take plays" (0.0 s at 1440x900, ffprobe 135 to 142 frames "in   0.0 s") and the MIDI clock (121.44 and 130.80 BPM against 120). Projector 30.7 presents a   second, GPU 1.43 ms, latency 57.3 ms; frames drawn, sent, taken 351/351/351 in 10 s.
  - 2026-12-18, #1772: Four macshell runs (one built, three `--no-build`): part 3b asked 1280x720 on   a 1920x1080 wall and drew 640x360 bgra8unorm every time. Not fixed; the size steps as before.   The same runs also failed "Record take plays" (0.0 s at 1440x900, ffprobe 135 to 142 frames "in   0.0 s") and the MIDI clock (121.44 and 130.80 BPM against 120). Projector 30.7 presents a   second, GPU 1.43 ms, latency 57.3 ms; frames drawn, sent, taken 351/351/351 in 10 s.
  - 2026-12-18, #1792: Four macshell runs (one built, three `--no-build`): part 3b asked 1280x720 on   a 1920x1080 wall and drew 640x360 bgra8unorm every time. Not fixed; the size steps as before.   The same runs also failed "Record take plays" (0.0 s at 1440x900, ffprobe 135 to 142 frames "in   0.0 s") and the MIDI clock (121.44 and 130.80 BPM against 120). Projector 30.7 presents a   second, GPU 1.43 ms, latency 57.3 ms; frames drawn, sent, taken 351/351/351 in 10 s.
  - 2026-12-18, #1822: Four macshell runs (one built, three `--no-build`): part 3b asked 1280x720 on   a 1920x1080 wall and drew 640x360 bgra8unorm every time. Not fixed; the size steps as before.   The same runs also failed "Record take plays" (0.0 s at 1440x900, ffprobe 135 to 142 frames "in   0.0 s") and the MIDI clock (121.44 and 130.80 BPM against 120). Projector 30.7 presents a   second, GPU 1.43 ms, latency 57.3 ms; frames drawn, sent, taken 351/351/351 in 10 s.
  - 2026-12-18, #1937: Four macshell runs (one built, three `--no-build`): part 3b asked 1280x720 on   a 1920x1080 wall and drew 640x360 bgra8unorm every time. Not fixed; the size steps as before.   The same runs also failed "Record take plays" (0.0 s at 1440x900, ffprobe 135 to 142 frames "in   0.0 s") and the MIDI clock (121.44 and 130.80 BPM against 120). Projector 30.7 presents a   second, GPU 1.43 ms, latency 57.3 ms; frames drawn, sent, taken 351/351/351 in 10 s.
  - 2026-12-18, #2006: Four macshell runs (one built, three `--no-build`): part 3b asked 1280x720 on   a 1920x1080 wall and drew 640x360 bgra8unorm every time. Not fixed; the size steps as before.   The same runs also failed "Record take plays" (0.0 s at 1440x900, ffprobe 135 to 142 frames "in   0.0 s") and the MIDI clock (121.44 and 130.80 BPM against 120). Projector 30.7 presents a   second, GPU 1.43 ms, latency 57.3 ms; frames drawn, sent, taken 351/351/351 in 10 s.
  - 2026-12-18, #2097: Four macshell runs (one built, three `--no-build`): part 3b asked 1280x720 on   a 1920x1080 wall and drew 640x360 bgra8unorm every time. Not fixed; the size steps as before.   The same runs also failed "Record take plays" (0.0 s at 1440x900, ffprobe 135 to 142 frames "in   0.0 s") and the MIDI clock (121.44 and 130.80 BPM against 120). Projector 30.7 presents a   second, GPU 1.43 ms, latency 57.3 ms; frames drawn, sent, taken 351/351/351 in 10 s.
  - 2026-12-18, #2332: Four macshell runs (one built, three `--no-build`): part 3b asked 1280x720 on   a 1920x1080 wall and drew 640x360 bgra8unorm every time. Not fixed; the size steps as before.   The same runs also failed "Record take plays" (0.0 s at 1440x900, ffprobe 135 to 142 frames "in   0.0 s") and the MIDI clock (121.44 and 130.80 BPM against 120). Projector 30.7 presents a   second, GPU 1.43 ms, latency 57.3 ms; frames drawn, sent, taken 351/351/351 in 10 s.
  - 2026-12-25, #2332: the size line now prints the governor's rung (share and grid) after its ten seconds.
  - 2026-12-18, #2467: Four macshell runs (one built, three `--no-build`): part 3b asked 1280x720 on   a 1920x1080 wall and drew 640x360 bgra8unorm every time. Not fixed; the size steps as before.   The same runs also failed "Record take plays" (0.0 s at 1440x900, ffprobe 135 to 142 frames "in   0.0 s") and the MIDI clock (121.44 and 130.80 BPM against 120). Projector 30.7 presents a   second, GPU 1.43 ms, latency 57.3 ms; frames drawn, sent, taken 351/351/351 in 10 s.
  - 2026-12-25, #2467: the size line now prints the governor's rung (share and grid) after its ten seconds.

- **13-native-2d** *(S, needs a second display)*: the cover and park paths on real
  windows. The check proves the rules on made-up displays (the core) and the page hearing a
  made-up wall through the app's own door, but a borderless window covering a real wall,
  above its menu bar on its own Space, and parked when the cable is pulled, has been seen
  by no check: the owner's MacBook Pro with a monitor or projector, or a headless-display
  plug on the Air, filmed.

- **54n-11f** — windows (row 20): one screen means no projector window, no pointer on the wall, and the
  projector chip with its button and its X have no native line; the bundle's window code is read
  from source, not the built app; the made-up display is filled, not read.

- **54n-11h** — a crash in the show server (row 32): the native app logs it and dies, Electron logs and
  keeps serving. Decide which is wanted, then a line for it.
