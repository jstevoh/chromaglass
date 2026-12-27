# Archive: 60. The native Mac app: one home for tier N

The closed items of [`docs/plan/60-native-app.md`](../60-native-app.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## Risk 2: the projector on Metal is unread

- **13-native-1h** — **Shipped** 2026-12-24, #2118 (`docs/plan/log/2026-12/24-13-native-1h-plate-feeds-wall.md`). *(S, before Gate A)*: the projector the launch show uses. The Metal
  projector against the web view's own on the MacBook Pro and the show's projector (4K at
  60): frames presented a second, paint to light, frames dropped (with 13-native-1c, -1e,
  -1g). The show takes whichever measures better; until 13-native-6 the Metal one pays a read
  through the CPU each frame.
  - 2026-12-19, #1812: with Metal on the projector's page gets no frames at all now (its ask is   not offered, where before it was offered and answered by nothing); the second screen under   Metal is this item's to draw from the helper.
  - 2026-12-19, #1822: with Metal on the projector's page gets no frames at all now (its ask is   not offered, where before it was offered and answered by nothing); the second screen under   Metal is this item's to draw from the helper.
  - 2026-12-19, #1937: with Metal on the projector's page gets no frames at all now (its ask is   not offered, where before it was offered and answered by nothing); the second screen under   Metal is this item's to draw from the helper.
  - 2026-12-19, #2006: with Metal on the projector's page gets no frames at all now (its ask is   not offered, where before it was offered and answered by nothing); the second screen under   Metal is this item's to draw from the helper.
  - 2026-12-19, #2097: with Metal on the projector's page gets no frames at all now (its ask is   not offered, where before it was offered and answered by nothing); the second screen under   Metal is this item's to draw from the helper.
  - 2026-12-24, #2132: its in-app size line asked for surfaces within two pixels of the plate's box, and was   read green on the show Mac at that bar; the bar is now the wall's own drawable size, with a second line   for the size the engine drew. Read green at the new bar on the show Mac in this entry's second reading   (surfaces and canvas 3840 x 2160, 573 presented in 10 seconds).
  - 2026-12-24, #2118: the second screen under Metal is now drawn from the helper (what its notes asked for),   read lit on the projector and with every `plate walls` line green on the show Mac (above). What it left   is in the rows above: sharpness first (13-native-1h-2), the laptop's own plate beside the wall   (13-native-1h-13), and the mode change, HDR and the eye beside the web view's wall, still unread.
  - 2026-12-24, #2111: the wall (the projector window, the web view's or Metal's) is painted by the   page's present step alone (`present.ts` to `__chromaglassMirror`); nothing feeds it from the   helper's surfaces. So after this change's take-back the wall should light again with the   plate (read from the source; the needs file asks for it on the laptop in both kinds of wall),   and a helper's plate that opens well still leaves the wall black until 1h is built.
  - 2026-12-24, #2097: the projector on Metal is now due before 12-30, not before the go or no-go,   because the rehearsal plays through it. It needs the projector plugged into the new Mac.
  - 2026-12-24, #2103: the wall was not read after this fix: a projector was attached during the   reading, but the job read the plate's reports only. The projector reading at the commit before   this fix found a black plate and a black wall from this same fault; the wall after the merge is   that reading's to take.
  - 2026-12-24, #2122: the comparison it asks for has its first half: the Metal wall beat the web view's   on the page's plate at 30 Hz, and at 60 Hz it presented 59 new frames a second (above). The black   wall at default settings is three faults, each in its own pull request: the helper cannot open the   plate (13-native-6b-27), nothing gives the plate back when it cannot (13-native-6b-29), and nothing   feeds the wall from the helper (this item). Still to read: the plate-fed wall, and true 4K.

- **13-native-1h-2** — **Shipped** 2026-12-24, #2132 (`docs/plan/log/2026-12/24-13-native-1h-2-plate-at-wall-size.md`). (M, next, the owner's first complaint): the wall shows the plate at the size and
  shape of the laptop's canvas box, fitted inside the projector's screen. Written before the reading as
  "more pixels than 1080p"; read on the show Mac it is fewer: 1326 x 684 in a 1440 x 830 point window,
  enlarged 2.9 times to 3840 x 1981 with bars above and below, soft to the eye. A second target in the
  helper, drawn at the wall's own size from the same engine state, is the real 4K wall; it costs a second
  plate pass each frame (or the one pass at the wall's size, shown smaller on the laptop), so it wants its
  own reading at 4K. Until it lands, a larger plate box on the laptop is a larger source on the wall
  (unread).
  - 2026-12-24, #2132: shipped. The wall is fed its own 3840 x 2160 pixels on the show Mac and holds them   (second reading: 90 seconds, 57.9 presented a second of 60). The second target its note offered was not   built: one pass at the wall's size, shown smaller on the laptop.

## Risk 3: the plate driven from the page is slow

- **13-native-6b-22c** — **Shipped** 2026-12-25, #2161 (`docs/plan/log/2026-12/25-dawnplate-split.md`). (S, done here): `DawnPlate.swift` is at the repository's limit for one file;
  split it as a pure move. The same item #2093's entry names.

## Risk 2: the projector on Metal is unread

- **13-native-1h-2b** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-plate-surfaces-fit-the-wall.md`). (S, before the show): the laptop's layer makes a 3840 x 2160 surface about three
  times smaller with one bilinear tap, which skips two pixels in three and can shimmer on fine moving
  detail. If the reading shows it, the wall layer wants a downscale that averages (a mip chain, or a
  half-size step first). Unread.
  - 2026-12-25, #2332: not read on the show Mac beside a lit wall; `docs/plan/needs/13-native-1h-2b-mbp.md`.

- **13-native-1h-2c** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-13-native-1h-2c-finger-on-stage.md`). (S, before the show): the pointer under a staged plate. The plate is now shown in the
  stage's shape inside its box, with bars where the box is another shape; the engine is still told the
  box (`rect`), as a staged page is, but a finger near a bar on the native plate has not been read on the
  touch screen.

- **13-native-1h-2d** — **Shipped** 2026-12-25, #2342 (`docs/plan/log/2026-12/25-13-native-1h-2d-metalfx-lowered-rung.md`). (M): a lowered stage rung on a plate-fed wall is drawn up by the engine's last pass
  (bilinear), where the page-fed wall has MetalFX. The plate's own layer could take the rung's size and
  let MetalFX's spatial scaler do the enlargement, as `--upscale` already does for the plate's window.
  - 2026-12-25, #2332: not started, and not blocked: the pull request for 13-native-1h-2n, which edited   the same Swift wall class, has merged. It is layer code that compiles only on a Mac and is judged on   a lit wall, so it is a piece of its own rather than a rider on this one.
  - 2026-12-25, #2342: shipped in code. The wall reading is owed (needs file above).

- **13-native-1h-2g** — **Shipped** 2026-12-25, #2342 (`docs/plan/log/2026-12/25-13-native-1h-2d-metalfx-lowered-rung.md`). (S, before the show): the stage's opening share under the native plate. Answered in
  part by the reading: the helper drew 3840 x 2160 from the first sample, at 7.70 ms of GPU a frame, so a
  stage fed to the helper can open whole; it did not hold it while frames were asked 120 times a second
  (13-native-1h-2h). Closed by the second reading: with the wall's clock it opened whole and held 3840 x
  2160 for 90 seconds at 8.9 to 9.2 ms of GPU a frame.
  - 2026-12-25, #2342: answered by the second reading already in its text (opened whole at 3840 x 2160 and held   it for 90 seconds at 8.9 to 9.2 ms of GPU a frame), and closed here.

- **13-native-1h-2i** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-oil-rims-without-steps.md`). (M, before the show): square steps of about eight wall pixels along the edges of the
  liquid at true 3840 x 2160, one solver cell (512 across 3840). The plate's display pass samples the
  liquid's fields per wall pixel, so the steps are in how a field is read between cells (nearest, or a
  threshold taken before the interpolation), not in the size drawn. Find which field and read it smoothly
  between cells; this is the "upscale honestly" half of the item and the larger part of "grainy" once the
  size is right. With 13-native-1h-2e (the grid under a 4K wall).
  - 2026-12-25, #2332: this does not cure Classic's own runaway at 1024². Read   before #2145 came in, both the old and the new spread went from 8 to about 50 cells a step   there, so that has another cause. It was not read again after #2145.

- **13-native-1h-2j** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-plate-surfaces-fit-the-wall.md`). (S): takes recorded while a wall clocks the plate. The helper's take reads the
  laptop screen's frames a second; under a 60 Hz wall the plate now draws 60, so a take started with a
  wall up may be stamped at the wrong rate. Unread.

- **13-native-1h-4** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-plate-surfaces-fit-the-wall.md`). (S, with the reading): the pool is `inFlight + 3` surfaces, sized for one wall. With
  two walls each holding what they show, read `busyWaits` in the reading; if it climbs, the pool takes one
  more surface per wall. Read: `busyWaits` 0 and pool full 0 over two minutes with both walls up.

- **13-native-1h-9** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-plate-surfaces-fit-the-wall.md`). (S): the wall's stats still say the refresh rate its window opened on (`hz`, kept by
  `CGMetalWall` only to report). Nothing draws by it, but a reading after a mode change should quote the
  state's `screenHz`; give the wall a way to be told, or drop `hz` from its stats.

- **13-native-1h-11** — **Shipped** 2026-12-25, #2327 (`docs/plan/log/2026-12/25-13-native-1h-11-show-window-split.md`). (S): `ShowWindow.swift` passed the 40 KB warning line (40.3 KB) with this; its Metal projector door is the
  part to move out next (a pure move, its own PR).

- **13-native-1h-13** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-13-native-1h-13-plate-seen.md`). (M, before the show): the laptop's own plate shows no picture in a screen capture while the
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
  - 2026-12-24, #2332: the laptop's plate under a wall is now a wall-size surface made smaller, so the   black box of its captures is to be read again on this change, not on the old one.
  - 2026-12-25, #2336: its picture line was right about the app. The style leaves the desk's colours and   layout alone.
  - 2026-12-25, #2332: the owner saw the laptop's own plate lit and moving in 1.3.3397 beside a lit   wall, while two captures of the same run showed the opening splash (12 seconds in) and then a black   box. So a black plate box in a capture of this Mac with the wall up is not evidence of a dark   plate. How long the splash stands over the plate was not timed, so the item stays open for that.

- **13-native-1h-13h** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-54r-6g-lib-readme-split.md`). (S, open): `src/lib/README.md` sits at the size limit to the byte. Main's
  copy was 102,440 bytes when it was brought in here the second time, 40 over the 102,400 a file
  may be, so `npm run sizes` was red on main itself and on every branch that took it. This entry
  brought it to 102,400 by shortening the intro's own line (the loading line's stages are no longer
  listed there; they are in `intro.ts`), which leaves no room for the next export. The file wants a
  split, as a pure move in its own pull request.

## Risk 3: the plate driven from the page is slow

- **13-native-6b-22** — **Shipped** 2026-12-24, #2332 (`docs/plan/log/2026-12/24-page-plate-window-in-front.md`). (S, open): with the screen on and the display awake, every `--from-page` plate run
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
  - 2026-12-22, #2332: the slow from-page pace (about 4.5 fps on about 7 Hz, the plate still on   "Starting the graphics · 0 s" at 15 s) was read beside this error on every run. Whether this   fix was its cause is the MacBook Pro's to say: the reading is   `docs/plan/needs/13-native-6b-22-bead-list-mbp.md`, taken from this thread if the Mac is free.
  - 2026-12-23, #2332: still slow after the bead-list fix, with the screen on (0.7 fps, 3.1 Hz, 6b-7a).
  - 2026-12-24, #2332: after the bead-list fix the MacBook Pro's page plate read 3.0 fps at a 39.3 Hz   refresh with one helper error ("helper ended (11) after 120 frames"); at `15d0c3a` it read 4.6 fps   and no error. The fix did not bring the pace up.
  - 2026-12-24, #2332: still slow with the screen on and the window in front, on the page-driven path   only.
  - 2026-12-24, #2332: cause found and fixed in the debug arrangement; the rate is kept by   `docs/plan/needs/13-native-6b-22-page-plate-rate-mbp.md`, because no Mac check script reads a   page-driven rate. The show's own path gets its rate from   `docs/plan/needs/13-native-6b-22-under-page-rate-mbp.md` once the helper opens there. The older   need `13-native-6b-22-bead-list-mbp.md` asked for the page-driven rate after the bead-list fix; it   is answered above (no bead-list error, and the pace was the covered window) and deleted. The   covered window's rate is not stable: 4.2 to 4.5 frames a second on 12-23 night and 0.9 to 1.2 on   12-24, same Mac, same display. It is whatever the stalled display link happens to give, so no   reading of a covered window is worth comparing with another.
  - 2026-12-24, #2332: after main was brought in, `DawnPlate.swift` was 105,808 bytes (main's   own was 96,831), over the 100 KB limit of `npm run sizes`. What this PR added and could stand   alone (the start's stages, the refresh arrivals, the windows' state) is now three free types in   `DawnPlateReadings.swift` (6,143 bytes), handed what they read the way `PackedPlateHelper` is.   `DawnPlate.swift` is 101,795 bytes and keeps where each is touched; nothing of main's changed,   and enginewire's two seams read the same text as before the move (138 of 138).
  - 2026-12-24, #2332: `Measure · logic` went red on this PR once main had its plate clock   pins: `npm run macshell -- --core` holds the wall refresh's hop onto the plate's queue to its   exact text (`scripts/macshell-platewall.mjs`), and the refresh arrival reading sat inside that   closure. The reading now takes a hop of its own ahead of the tick's on the same serial queue,   so the order holds and the pinned text is back. That check's 14 text pins, read alone on this   tree: 14 of 14 (13 of 14 with the one closure put back, failing the line CI failed). The whole   check stops where Swift is missing, as in the cloud, so its first full run here is CI's.
  - 2026-12-24, #2332: main was brought in twice more. PR 2111's open-fault flag met this PR's   readings on the same lines (both kept), and PR 2161's split took main's `DawnPlate.swift` to   88,523 bytes. With this PR's part (5,302 bytes) it is 93,825, 8,575 under the limit:   `npm run sizes` passes, enginewire reads 139 of 139 and its two seams read the same text.
  - 2026-12-24, #2332: second in the review's first draft as "no item"; it has this item and is   in tier N. Third in the ranked list, due before the rehearsal.
  - 2026-12-25, #2332: `KeepDrawing.swift` held on the Air under a real cover by another app: the page   stayed visible at 60 animation frames a second with the window counted as not seen.
  - 2026-12-25, #2332: the split of `DawnPlate.swift` (its 22c, a PR of its own) and this PR both touch the file: this one adds   two lines (in `begin` and in `tookFrame`, each a call on `PlateMinuteMeter.shared`), which   whichever merges second carries by hand. The pins in `scripts/macshell-plateminute.mjs` read   every `DawnPlate*.swift` joined, so they hold after the split.
  - 2026-12-25, #2332: `scripts/dawnplateclocktest.mjs` names where `frameClock` and its `onGrid`   bar live; three comments there now say `DawnPlatePlumbing.swift`. No bar or input changed.
  - 2026-12-25, #2332: FAIL. From-page plate 4.8 fps at 7.6 Hz, GPU 12.3 ms, 0 errors; under the page   118. The older-commit arm was not re-run.

## Risk 4: the helper ends with code 11

- **13-native-9e** — **Shipped** 2026-12-25, #2372 (`docs/plan/log/2026-12/25-13-native-9e-helper-exit-11.md`). (S, open): the Dawn helper ends with SIGSEGV (exit 11) twice on the MacBook Pro:
  after 147 frames in a `--png` run after a P3 grab, and after 81 frames in a `--record --from-page`
  take (HEVC Main10 HLG, 13.7 s of 30). Also the "hdr" take without `--from-page` came out h264
  bt709 SDR, 28.6 s. Read both again unlocked; if the crash stays, take the crash log.
  - 2026-12-23, #2049: the Dawn helper died with SIGSEGV (exit 11) in 3 of 4 app runs on the MacBook Pro   12-23, 15 to 25 s in, `EXC_BAD_ACCESS` in dawn.node `AsyncRunner::Reject` → `Promise::Deferred::Reject`;   seen only with the screen on the lock screen, unlocked not tried. Crash reports are on the MBP in   ~/Library/Logs/DiagnosticReports (node-2026-12-23-120924, -122255, -122808 .ips). In the app the   page's `getDisplayMedia` loopback reads "refused", so the PCM tap alone carries the sound.
  - 2026-12-23, #2097: the Dawn helper died with SIGSEGV (exit 11) in 3 of 4 app runs on the MacBook Pro   12-23, 15 to 25 s in, `EXC_BAD_ACCESS` in dawn.node `AsyncRunner::Reject` → `Promise::Deferred::Reject`;   seen only with the screen on the lock screen, unlocked not tried. Crash reports are on the MBP in   ~/Library/Logs/DiagnosticReports (node-2026-12-23-120924, -122255, -122808 .ips). In the app the   page's `getDisplayMedia` loopback reads "refused", so the PCM tap alone carries the sound.
  - 2026-12-24, #2097: the Dawn helper's SIGSEGV is not the lock screen's doing. It hit 3 of 5 app runs   12-24 with the screen unlocked, 10 to 15 s in, exit 11, the same stack (dawn.node   `AsyncRunner::Reject` → `Promise::Deferred::Reject` → `ConcludeDeferred`); reports on the MBP in   ~/Library/Logs/DiagnosticReports (node-2026-12-24-063529, -064618, -064947 .ips).
  - 2026-12-24, #2108: two more on the MacBook Pro on 12-24, unlocked, the owner at the machine, in   `--from-page` runs of the built app with the Mac's sound as the source: after 325 frames (about   65 s) and after 68 frames (about 15 s). Same stack (`EXC_BAD_ACCESS` in `AsyncRunner::Reject`,   `Deferred::Reject`, `ConcludeDeferred`); reports node-2026-12-24-133021 and -133117 .ips in   ~/Library/Logs/DiagnosticReports. So the lock screen is not what brings it on. The no-page run   (`dawnplate -- --app`, 60 s, 7054 frames) lived. After the helper died the page's sound source   read "microphone" and the tap stopped: a show would lose its sound with its plate.
  - 2026-12-24, #2097: two more exits with code 11; the HDR take is still H.264 bt709.
  - 2026-12-23, #2332: the Dawn helper died with SIGSEGV (exit 11) in 3 of 4 app runs on the MacBook Pro   12-23, 15 to 25 s in, `EXC_BAD_ACCESS` in dawn.node `AsyncRunner::Reject` → `Promise::Deferred::Reject`;   seen only with the screen on the lock screen, unlocked not tried. Crash reports are on the MBP in   ~/Library/Logs/DiagnosticReports (node-2026-12-23-120924, -122255, -122808 .ips). In the app the   page's `getDisplayMedia` loopback reads "refused", so the PCM tap alone carries the sound.
  - 2026-12-24, #2332: the Dawn helper's SIGSEGV is not the lock screen's doing. It hit 3 of 5 app runs   12-24 with the screen unlocked, 10 to 15 s in, exit 11, the same stack (dawn.node   `AsyncRunner::Reject` → `Promise::Deferred::Reject` → `ConcludeDeferred`); reports on the MBP in   ~/Library/Logs/DiagnosticReports (node-2026-12-24-063529, -064618, -064947 .ips).
  - 2026-12-24, #2332: two more on the MacBook Pro on 12-24, unlocked, the owner at the machine, in   `--from-page` runs of the built app with the Mac's sound as the source: after 325 frames (about   65 s) and after 68 frames (about 15 s). Same stack (`EXC_BAD_ACCESS` in `AsyncRunner::Reject`,   `Deferred::Reject`, `ConcludeDeferred`); reports node-2026-12-24-133021 and -133117 .ips in   ~/Library/Logs/DiagnosticReports. So the lock screen is not what brings it on. The no-page run   (`dawnplate -- --app`, 60 s, 7054 frames) lived. After the helper died the page's sound source   read "microphone" and the tap stopped: a show would lose its sound with its plate.
  - 2026-12-24, #2332: two more exits with code 11; the HDR take is still H.264 bt709.
  - 2026-12-25, #2332: the helper still ended with code 11 in four runs (6b-9 HDR, 6b-9 `--sdr`, 6c-2,   and the launch after 6b-29's).

## The plate on Metal

- **13-native-6c-7** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-preview-put-away-and-corners.md`). (S, open): the Preview's box has rounded corners on the desk and the
  Metal layer under it is square (the `rect` line carries no radius). Carry the radius in
  `rect`, or square the box when the draft's door is there. Look at it on the MacBook Pro
  first: the page's own frame may already cover the corners.

- **13-native-6c-10** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-preview-put-away-and-corners.md`). (S, open): the draft's layer is put away by giving it no size; whether
  the wall library's display link on a layer of no size keeps asking (a helper drawing
  frames nobody sees) or stops and resumes is not known from a cloud session. Read it on
  the MacBook Pro (the needs file) and stop the asks while put away if they run.

- **13-native-7b-1** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-native-mac-free-four.md`). (S, N): the Mac line for 13-native-7b written (`npm run dawnplate -- --app --page`) and its grading held by known answers in the cloud (`npm run dawnplategate`, node, `logic` shard). Shipped here; the first run on a Mac is 13-native-7b itself (`docs/plan/needs/13-native-7b-mbp.md`).

## The wall, the displays and the show window

- **54n-11g** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-show-runs-on-through-resizes.md`). — a minimised show is not throttled (rows 2/3): the native line covers a covered window only.
  - 2026-12-25, #2332: no Mac-free code is safe here. Row 2 already has its covered line and row 3's native promise its own (13-native-2c, a minimised show with a cast open) in `scripts/macshell-windows.mjs`; a minimised show's own page frames are a note on purpose, since `mac/Sources/ChromaGlassNative/KeepDrawing.swift` says nothing the app may do keeps a minimised page drawing. What is unmeasured is the Metal plate: its frame clock under a minimised show, and a Metal-fed wall under a minimised show. Both need a hide hook in the `--dawn-plate` run, in `DawnPlate.swift` and `ShowWindowCheck.swift`, which open PRs hold and which 13-native-6b-22c is about to split; write it after the split. Until then the reading is the whole `npm run macshell` on a Mac (need `54n-11g-mbp.md`).
  - 2026-12-25, #2332: done here for a window in the Dock, on a Mac whose screens mirror each other. The same   reading with the projector as its own screen is `docs/plan/needs/54n-11g-windowed-projector.md`,   which takes the place of the older request for a first reading.

## Risk 2: the projector on Metal is unread

- **13-native-1h-2n-4** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-13-native-1h-2n-4-harness-gaps.md`). (S): `npm run quick` does not trace a change under `native/` to `npm run wallqueue`,
  so a session that edits the wall's source and trusts `quick` alone never runs the check that pins it. CI's
  Measure runs it in full for `native/`; the reach map should name it too.

## The plate on Metal

- **13-native-6c-4** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-13-native-6c-4-stills-and-logo-on-metal.md`). (M, open): a poured still, the mark and poured words' logo cannot reach
  the helper: `PictureRef`'s `pixels` kind is declared in `src/engine/messages.ts` and read by
  no engine. The client's logo reveal needs it (or the surface kind) before it can play on
  Metal.
  - 2026-12-19, #1815: the draft's helper is opened with no film, take or picture, as the   wall's has none from the desk yet; a poured still or the mark in a Preview waits on this   item as the wall's does.
  - 2026-12-19, #1822: the draft's helper is opened with no film, take or picture, as the   wall's has none from the desk yet; a poured still or the mark in a Preview waits on this   item as the wall's does.
  - 2026-12-19, #1937: the draft's helper is opened with no film, take or picture, as the   wall's has none from the desk yet; a poured still or the mark in a Preview waits on this   item as the wall's does.
  - 2026-12-19, #2006: the draft's helper is opened with no film, take or picture, as the   wall's has none from the desk yet; a poured still or the mark in a Preview waits on this   item as the wall's does.
  - 2026-12-19, #2097: the draft's helper is opened with no film, take or picture, as the   wall's has none from the desk yet; a poured still or the mark in a Preview waits on this   item as the wall's does.
  - 2026-12-19, #2332: the draft's helper is opened with no film, take or picture, as the   wall's has none from the desk yet; a poured still or the mark in a Preview waits on this   item as the wall's does.
  - 2026-12-19, #2467: the draft's helper is opened with no film, take or picture, as the   wall's has none from the desk yet; a poured still or the mark in a Preview waits on this   item as the wall's does.
  - 2026-12-26, #2467: its poured still on the Metal plate now follows the dish's angle.
