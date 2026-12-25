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

- **13-native-1h-2b** (S, before the show): the laptop's layer makes a 3840 x 2160 surface about three
  times smaller with one bilinear tap, which skips two pixels in three and can shimmer on fine moving
  detail. If the reading shows it, the wall layer wants a downscale that averages (a mip chain, or a
  half-size step first). Unread.

- **13-native-1h-2c** (S, before the show): the pointer under a staged plate. The plate is now shown in the
  stage's shape inside its box, with bars where the box is another shape; the engine is still told the
  box (`rect`), as a staged page is, but a finger near a bar on the native plate has not been read on the
  touch screen.

- **13-native-1h-2d** (M): a lowered stage rung on a plate-fed wall is drawn up by the engine's last pass
  (bilinear), where the page-fed wall has MetalFX. The plate's own layer could take the rung's size and
  let MetalFX's spatial scaler do the enlargement, as `--upscale` already does for the plate's window.

- **13-native-1h-2e** (M): the grid under a 4K wall. The liquid's detail on the wall is the solver grid's
  (a cell of a 512 grid is seven wall pixels wide). What grid the show Mac holds at 60 new frames a second
  with the plate drawn at 3840 x 2160 is a reading, and the governor's choice between a larger grid and a
  higher rung under a wall is not yet anyone's decision.

- **13-native-1h-2g** (S, before the show): the stage's opening share under the native plate. Answered in
  part by the reading: the helper drew 3840 x 2160 from the first sample, at 7.70 ms of GPU a frame, so a
  stage fed to the helper can open whole; it did not hold it while frames were asked 120 times a second
  (13-native-1h-2h). Closed by the second reading: with the wall's clock it opened whole and held 3840 x
  2160 for 90 seconds at 8.9 to 9.2 ms of GPU a frame.

- **13-native-1h-2h** (S, before the show): a plate-fed wall fell from 3840 x 2160 to 1920 x 1080 and a 384
  grid inside 30 seconds and never climbed back, with frames asked on the laptop's 120 Hz refresh for a
  wall that shows 60. This entry's second push asks on the wall's refresh, and the second reading closed
  it: 3840 x 2160 at every sample over 90 seconds, grid 512, 57.9 presented a second. Still true and
  unbuilt: a governor that has stepped down under a wall does not climb back by itself.

- **13-native-1h-2i** (M, before the show): square steps of about eight wall pixels along the edges of the
  liquid at true 3840 x 2160, one solver cell (512 across 3840). The plate's display pass samples the
  liquid's fields per wall pixel, so the steps are in how a field is read between cells (nearest, or a
  threshold taken before the interpolation), not in the size drawn. Find which field and read it smoothly
  between cells; this is the "upscale honestly" half of the item and the larger part of "grainy" once the
  size is right. With 13-native-1h-2e (the grid under a 4K wall).

- **13-native-1h-2j** (S): takes recorded while a wall clocks the plate. The helper's take reads the
  laptop screen's frames a second; under a 60 Hz wall the plate now draws 60, so a take started with a
  wall up may be stamped at the wrong rate. Unread.

- **13-native-1h-2k** (S): one new red line in the whole `npm run macshell` on the show Mac with the
  projector plugged in: "every projector closed by the app is gone, the one in macOS's full screen after
  it has left it". Green on the base in the same hour, red again in the second reading. Not looked into:
  whether the larger surfaces slow the close, or the line races a wall that now takes longer to leave
  full screen.

- **13-native-1h-2l** (S): a mode change with a plate-fed wall up is covered only by its known-answer
  lines; the show Mac has no script tool for changing a display's mode, so the in-app reading waits for
  one (or for the owner's hand on the Displays pane): `docs/plan/needs/13-native-1h-2l-mbp.md`.

- **13-native-1h-2m** (S): the laptop's plate after a plate-fed wall closes. For up to 44 seconds the
  canvas stood at half the box each way (663 x 342, "50% pixels") before it returned to 1326 x 684, and
  the laptop's layer presented every other frame (1202 presented, 1199 dropped in 20 seconds at 120
  frames a second in). Whether either is new with this entry was not read on the base. Not the show's
  picture (the wall is up for a show), so after it.

- **13-native-1h-2n** (S, before the show): the last two frames a second. A fed 60 Hz wall gets 58.9
  surfaces a second and repeats a frame about once a second (93 in 90 seconds) with 9 ms of GPU in a
  16.7 ms refresh and `busyWaits` 0, and the status bar reads "94% speed to hold 60 fps". Find which ask
  goes unanswered (a draw that crosses a refresh, or the wall's link and the helper's answer a hair out
  of step) before spending pixels on it.

- **13-native-1h-2f** (S): about 330 MB of surfaces are held while a 4K half-float wall is up. An SDR
  projector does not need half float; the wall's format could follow the wall's screen and not the
  laptop's (with 13-native-1h-5).

- **13-native-1h-3** (S): the helper's frames are asked on the laptop screen's clock (120 a second on the
  show Mac); a projector at 60 or 30 shows every second or fourth and the wall counts the rest as
  `dropped`. Harmless to the picture, but it is GPU work nobody sees: ask at the slower of the two clocks
  while a wall is open, or let the performer choose which screen leads. Read on the show Mac: 7771 of
  14250 surfaces dropped at the 60 Hz wall in two minutes, and about 4.5 refreshes a second repeated the
  frame before (53.6 to 55.1 new frames of 60), which a helper paced by the wall's clock would not.

- **13-native-1h-4** (S, with the reading): the pool is `inFlight + 3` surfaces, sized for one wall. With
  two walls each holding what they show, read `busyWaits` in the reading; if it climbs, the pool takes one
  more surface per wall. Read: `busyWaits` 0 and pool full 0 over two minutes with both walls up.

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

- **13-native-1h-9** (S): the wall's stats still say the refresh rate its window opened on (`hz`, kept by
  `CGMetalWall` only to report). Nothing draws by it, but a reading after a mode change should quote the
  state's `screenHz`; give the wall a way to be told, or drop `hz` from its stats.

- **13-native-1h-10** (S, with the reading): two things found by reading that only a Mac can show. A
  projector window in macOS full screen closes late, so a close and reopen in one breath may be answered
  with the window that is going, and the page then opens a web-view wall until the late `closed` word
  swaps it back. And if the Metal wall keeps failing to open while the app says `byPlate`, each later
  word from the app closes and reopens the web-view wall once (a blink, not a loop): remember the failed
  open until the wanted kind changes.

- **13-native-1h-11** (S): `ShowWindow.swift` passed the 40 KB warning line (40.3 KB) with this; its Metal projector door is the
  part to move out next (a pure move, its own PR).

- **13-native-1h-12** (S): the in-app wall line runs only where `CG_DAWN_NODE` names a dawn.node. The Mac that builds a pull
  request has none (13-native-6b-14h), so until one does, the show Mac's `npm run macshell` is the only
  place the line is read.

- **13-native-1h-13** (M, before the show): the laptop's own plate shows no picture in a screen capture while the
  app plays the plate under the page, though the layer there counts 60.0 presents a second, showing, 0 GPU
  errors. Three captures in one job on the show Mac: the plate in its own window is lit in the capture (box
  mean 52.4 of 255, brightest 251, the same as the app's own picture of that surface at 50.6), so a capture
  does see a Metal plate layer. Under the page, 42 s after launch, the box held the page's own opening
  splash ("Starting the graphics"), opaque over the plate (mean 33.7); with the show sent to the wall and
  the splash gone it was black (mean 11.3, brightest 216 from the hint's white words), as in the first
  hold. Read in the code, not run: the splash leaves when the page's own frame takes it
  (`src/engine/frame/present.ts`) or at its 60 s cap (`src/lib/intro.ts`), and under the helper the page
  draws no frame, so it stands a minute over the plate; let the helper's `ready` take it down. Why the box
  is black after that is not known: the page may paint the box, or a capture may miss a half-float layer
  under a web view (the own-window layer was 8-bit). No run without a wall was had, since with a projector
  plugged in the app opens the wall by itself. The owner's eyes on the laptop beside a lit wall, or a
  photograph of it, settle which (`docs/plan/needs/13-native-1h-13-mbp.md`).
  - 2026-12-24, #2132: the laptop's plate under a wall is now a wall-size surface made smaller, so the   black box of its captures is to be read again on this change, not on the old one.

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

## Risk 3: the plate driven from the page is slow

- **13-native-6b-22** (S, open): with the screen on and the display awake, every `--from-page` plate run
  on the MacBook Pro paces at about 4.5 fps on a refresh it reads as about 7 Hz (6b-7a, 6b-2, 6b-3b,
  6b-11-13), while `--size 1024 --upscale 2` holds 119.7 fps at 120 Hz and `dawnplate --app` 118.8/s at
  grid 512. 6b-7a's screenshot shows "Starting the graphics · 0 s". Find what holds the from-page path
  (look at 13-native-6b-23 first).
  - 2026-12-22, #1937: the slow from-page pace (about 4.5 fps on about 7 Hz, the plate still on   "Starting the graphics · 0 s" at 15 s) was read beside this error on every run. Whether this   fix was its cause is the MacBook Pro's to say: the reading is   `docs/plan/needs/13-native-6b-22-bead-list-mbp.md`, taken from this thread if the Mac is free.
  - 2026-12-22, #2006: the slow from-page pace (about 4.5 fps on about 7 Hz, the plate still on   "Starting the graphics · 0 s" at 15 s) was read beside this error on every run. Whether this   fix was its cause is the MacBook Pro's to say: the reading is   `docs/plan/needs/13-native-6b-22-bead-list-mbp.md`, taken from this thread if the Mac is free.
  - 2026-12-23, #2066: still slow after the bead-list fix, with the screen on (0.7 fps, 3.1 Hz, 6b-7a).
  - 2026-12-22, #2097: the slow from-page pace (about 4.5 fps on about 7 Hz, the plate still on   "Starting the graphics · 0 s" at 15 s) was read beside this error on every run. Whether this   fix was its cause is the MacBook Pro's to say: the reading is   `docs/plan/needs/13-native-6b-22-bead-list-mbp.md`, taken from this thread if the Mac is free.
  - 2026-12-23, #2097: still slow after the bead-list fix, with the screen on (0.7 fps, 3.1 Hz, 6b-7a).
  - 2026-12-24, #2097: after the bead-list fix the MacBook Pro's page plate read 3.0 fps at a 39.3 Hz   refresh with one helper error ("helper ended (11) after 120 frames"); at `15d0c3a` it read 4.6 fps   and no error. The fix did not bring the pace up.
  - 2026-12-24, #2097: still slow with the screen on and the window in front, on the page-driven path   only.
  - 2026-12-24, #2097: second in the review's first draft as "no item"; it has this item and is   in tier N. Third in the ranked list, due before the rehearsal.
  - 2026-12-25, #2161: `scripts/dawnplateclocktest.mjs` names where `frameClock` and its `onGrid`   bar live; three comments there now say `DawnPlatePlumbing.swift`. No bar or input changed.

- **13-native-6b-22d** (S, open): the split could only take what no check pins. `npm run enginewire`
  and `npm run macshell -- --core` read `DawnPlate.swift` as text and look for `makeSurfaces`,
  `attachUnder`, `rescaled`, `fitToPlace`, `stageOwed`, `staged`, `tick`, `feedWall`, `retire`,
  `filmShown`, `fromPage` and the `private` on several of them in that one file, so the plate's life
  (about 60 KB with its stored state and their comments) cannot move until those checks read the
  plate's sources as a set (every `DawnPlate*.swift` joined), which is a change to the checks' input
  and wants its own pull request and a skeptic's read. With all four open branches in, the file is
  about 4.1 KB under the limit again: this is the next cut, and `fromPage` (103 lines) and `report`
  (89 lines) are its largest pieces.

## Risk 4: the helper ends with code 11

- **13-native-9e** (S, open): the Dawn helper ends with SIGSEGV (exit 11) twice on the MacBook Pro:
  after 147 frames in a `--png` run after a P3 grab, and after 81 frames in a `--record --from-page`
  take (HEVC Main10 HLG, 13.7 s of 30). Also the "hdr" take without `--from-page` came out h264
  bt709 SDR, 28.6 s. Read both again unlocked; if the crash stays, take the crash log.
  - 2026-12-23, #2049: the Dawn helper died with SIGSEGV (exit 11) in 3 of 4 app runs on the MacBook Pro   12-23, 15 to 25 s in, `EXC_BAD_ACCESS` in dawn.node `AsyncRunner::Reject` → `Promise::Deferred::Reject`;   seen only with the screen on the lock screen, unlocked not tried. Crash reports are on the MBP in   ~/Library/Logs/DiagnosticReports (node-2026-12-23-120924, -122255, -122808 .ips). In the app the   page's `getDisplayMedia` loopback reads "refused", so the PCM tap alone carries the sound.
  - 2026-12-23, #2097: the Dawn helper died with SIGSEGV (exit 11) in 3 of 4 app runs on the MacBook Pro   12-23, 15 to 25 s in, `EXC_BAD_ACCESS` in dawn.node `AsyncRunner::Reject` → `Promise::Deferred::Reject`;   seen only with the screen on the lock screen, unlocked not tried. Crash reports are on the MBP in   ~/Library/Logs/DiagnosticReports (node-2026-12-23-120924, -122255, -122808 .ips). In the app the   page's `getDisplayMedia` loopback reads "refused", so the PCM tap alone carries the sound.
  - 2026-12-24, #2097: the Dawn helper's SIGSEGV is not the lock screen's doing. It hit 3 of 5 app runs   12-24 with the screen unlocked, 10 to 15 s in, exit 11, the same stack (dawn.node   `AsyncRunner::Reject` → `Promise::Deferred::Reject` → `ConcludeDeferred`); reports on the MBP in   ~/Library/Logs/DiagnosticReports (node-2026-12-24-063529, -064618, -064947 .ips).
  - 2026-12-24, #2108: two more on the MacBook Pro on 12-24, unlocked, the owner at the machine, in   `--from-page` runs of the built app with the Mac's sound as the source: after 325 frames (about   65 s) and after 68 frames (about 15 s). Same stack (`EXC_BAD_ACCESS` in `AsyncRunner::Reject`,   `Deferred::Reject`, `ConcludeDeferred`); reports node-2026-12-24-133021 and -133117 .ips in   ~/Library/Logs/DiagnosticReports. So the lock screen is not what brings it on. The no-page run   (`dawnplate -- --app`, 60 s, 7054 frames) lived. After the helper died the page's sound source   read "microphone" and the tap stopped: a show would lose its sound with its plate.
  - 2026-12-24, #2097: two more exits with code 11; the HDR take is still H.264 bt709.

## Risk 5: frames dropped at the wall

- **13-native-1e** *(S)*: the wall shows about two in three of the frames it is sent.
  `npm run macshell` part 3b on the Air at 1280x720 into a 1920x1080 wall (2026-11-29): the
  page drew, sent and the app took 600 of 600 in ten seconds (2.3 ms page to app), but the
  wall presented 389 (38.9 a second, every one through MetalFX), repeated 208 refreshes and
  replaced 212 frames unseen, with its GPU at 1.42 ms a frame and the pool never full. So
  frames arrive faster than the display link presents them, not too slowly: find whether
  the link runs at the display's 60 or slower, and whether two frames landing inside one
  refresh (the page posts as each map resolves, not on the display's clock) is the cause.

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

- **13-native-6c-7** (S, open): the Preview's box has rounded corners on the desk and the
  Metal layer under it is square (the `rect` line carries no radius). Carry the radius in
  `rect`, or square the box when the draft's door is there. Look at it on the MacBook Pro
  first: the page's own frame may already cover the corners.

- **13-native-6c-10** (S, open): the draft's layer is put away by giving it no size; whether
  the wall library's display link on a layer of no size keeps asking (a helper drawing
  frames nobody sees) or stops and resumes is not known from a cloud session. Read it on
  the MacBook Pro (the needs file) and stop the asks while put away if they run.

- **13-native-6c-3** (S, open): a film and a poured video still decode on the page with Metal
  on though no frame of them is read. Stop the page's playback once the surface lane
  (13-native-6b-3) plays the desk's file, keeping the element only for its clock and sound.

- **13-native-6c-4** (M, open): a poured still, the mark and poured words' logo cannot reach
  the helper: `PictureRef`'s `pixels` kind is declared in `src/engine/messages.ts` and read by
  no engine. The client's logo reveal needs it (or the surface kind) before it can play on
  Metal.
  - 2026-12-19, #1815: the draft's helper is opened with no film, take or picture, as the   wall's has none from the desk yet; a poured still or the mark in a Preview waits on this   item as the wall's does.
  - 2026-12-19, #1822: the draft's helper is opened with no film, take or picture, as the   wall's has none from the desk yet; a poured still or the mark in a Preview waits on this   item as the wall's does.
  - 2026-12-19, #1937: the draft's helper is opened with no film, take or picture, as the   wall's has none from the desk yet; a poured still or the mark in a Preview waits on this   item as the wall's does.
  - 2026-12-19, #2006: the draft's helper is opened with no film, take or picture, as the   wall's has none from the desk yet; a poured still or the mark in a Preview waits on this   item as the wall's does.
  - 2026-12-19, #2097: the draft's helper is opened with no film, take or picture, as the   wall's has none from the desk yet; a poured still or the mark in a Preview waits on this   item as the wall's does.

- **13-native-7b** (new, S, N): the Mac line grades the times the helper hands its engine against the link's targets, not what the engine makes of them. In page mode, read the engine's draw gate through the lane's `read` (`app.report()`'s `drawGate`: `refreshMs`, drawn and skipped by source) and set the bar on its refresh (within 1% of the link's) and on none skipped as a second frame in one refresh (a check-skeptic finding).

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

- **13-native-2d** *(S, needs a second display)*: the cover and park paths on real
  windows. The check proves the rules on made-up displays (the core) and the page hearing a
  made-up wall through the app's own door, but a borderless window covering a real wall,
  above its menu bar on its own Space, and parked when the cable is pulled, has been seen
  by no check: the owner's MacBook Pro with a monitor or projector, or a headless-display
  plug on the Air, filmed.

- **54n-11f** — windows (row 20): one screen means no projector window, no pointer on the wall, and the
  projector chip with its button and its X have no native line; the bundle's window code is read
  from source, not the built app; the made-up display is filled, not read.

- **54n-11g** — a minimised show is not throttled (rows 2/3): the native line covers a covered window only.

- **54n-11h** — a crash in the show server (row 32): the native app logs it and dies, Electron logs and
  keeps serving. Decide which is wanted, then a line for it.
