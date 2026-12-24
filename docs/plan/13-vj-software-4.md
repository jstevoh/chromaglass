# 13. ChromaGlass in popular VJ software (continued)

Part 4 of 5 of §13; it begins at 13-native-6b-12. The section starts in `13-vj-software.md`.

- **13-native-6b-12** (S, open): Mesa's llvmpipe once printed a SPIR-V error ("Operand cannot be a type", OpFunction) on
  standard output from one of the app's pipelines in a full run; it did not repeat. The check
  now passes such lines to standard error instead of failing to parse them; find which
  pipeline's SPIR-V it was (Metal and Chrome take it).
  - 2026-12-18, #1694: the stray SPIR-V line on llvmpipe came back once in two cloud runs here.
  - 2026-12-18, #1772: the stray SPIR-V line on llvmpipe came back once in two cloud runs here.
  - 2026-12-19, #1805: its SPIR-V line is still its own thread's; this PR does not touch it.
  - 2026-12-18, #1792: the stray SPIR-V line on llvmpipe came back once in two cloud runs here.
  - 2026-12-18, #1822: the stray SPIR-V line on llvmpipe came back once in two cloud runs here.
  - 2026-12-19, #1822: its SPIR-V line is still its own thread's; this PR does not touch it.
  - 2026-12-18, #1937: the stray SPIR-V line on llvmpipe came back once in two cloud runs here.
  - 2026-12-19, #1937: its SPIR-V line is still its own thread's; this PR does not touch it.
  - 2026-12-18, #2006: the stray SPIR-V line on llvmpipe came back once in two cloud runs here.
  - 2026-12-19, #2006: its SPIR-V line is still its own thread's; this PR does not touch it.

- **13-native-6b-14c** (S, open): page zoom other than 1 breaks "a CSS px is a point"; the box
  needs `devicePixelRatio / backingScale` folded in, or zoom held at 1 while Metal draws.

- **13-native-6b-14f** (S, open): a resize during a Record take (13-native-9) remakes the
  surfaces under a recorder made at the old size, and the held indices point at the old set;
  end the take, or refuse the resize, before `makeSurfaces`. Unreachable until 6g lets the page
  record with Metal on.

- **13-native-6b-14h** (S, open): the first signed release run after this builds dawn.node from
  scratch on the owner's Mac (about twenty minutes, a few GB under `~/cg-scratch/dawn`), inside
  the native job's 90 minutes; later runs compile only what changed.
  - 2026-12-19, #1817: still open, and now what stands between a release and this default:   cmake, ninja and go on the release Mac.
  - 2026-12-19, #1822: still open, and now what stands between a release and this default:   cmake, ninja and go on the release Mac.
  - 2026-12-21, #1858: (tools part): tools on the always-on Mac done and its Dawn cache warm; the 20-minute cold   build is paid once per Dawn version, not per release. The MacBook Pro's runner also carries   `owner-mac`: read the same day, its `.path` starts with the Homebrew prefix and finds cmake   4.5.1, go 1.27.5 and ninja 1.13.2, so a release job that lands there builds Dawn too.
  - 2026-12-19, #1937: still open, and now what stands between a release and this default:   cmake, ninja and go on the release Mac.
  - 2026-12-21, #1937: (tools part): tools on the always-on Mac done and its Dawn cache warm; the 20-minute cold   build is paid once per Dawn version, not per release. The MacBook Pro's runner also carries   `owner-mac`: read the same day, its `.path` starts with the Homebrew prefix and finds cmake   4.5.1, go 1.27.5 and ninja 1.13.2, so a release job that lands there builds Dawn too.
  - 2026-12-19, #2006: still open, and now what stands between a release and this default:   cmake, ninja and go on the release Mac.
  - 2026-12-21, #2006: (tools part): tools on the always-on Mac done and its Dawn cache warm; the 20-minute cold   build is paid once per Dawn version, not per release. The MacBook Pro's runner also carries   `owner-mac`: read the same day, its `.path` starts with the Homebrew prefix and finds cmake   4.5.1, go 1.27.5 and ninja 1.13.2, so a release job that lands there builds Dawn too.

- **13-native-6b-6a** *(Claude Code; S, mac: mbp)* `enginehelper`'s control line is red on Metal:
  Lamp Warmth set to its own value, a desk patch and a clock ping leave one block 1.21 levels from
  the bare run (bar 0.5); every other line, and the whole run on software Vulkan, is green. Find
  whether the control run is a frame apart from the bare one on a real GPU's pacing or truly drawn
  differently, and fix the cause, not the bar. Blocks 13-native-6b-8.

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

- **13-native-6b-14i-2** (S, open): a film playing on the plate stops at the take-back (the
  remount starts a fresh plate; the reload stopped it too). Hand the film's file and time to
  the new plate as the remount mounts it.

- **13-native-6b-14i-3** (S, idea): the liquid on the plate is lost at the take-back (the new
  engine starts from a still plate, as the reload's did). The helper's last fields could be
  read back over the door before it shuts, when the helper froze rather than died.

- **13-native-6b-14j** (S, open): the page has no "helper lost" message of its own; the note is
  put on by the app. A page-side line (`plateMac.ts`) would let the desk show it in its own
  place and let the phone hear of it.
  - 2026-12-23, #2045: — Its follow-ups 14m (Preview alone drops the helper, Swift) and 14n (the app   drops its 8 s note) wait on PR 1882, another thread's: docs/plan/needs/13-native-6b-14mn.md.

- **13-native-6b-14k** (S, open): a projector window open while the page reloads is not
  measured; it follows the page's own reload path, but nobody has watched it.
  - 2026-12-21, #1868: with no reload, an open projector window no longer has a reload to   follow; whether it picks up the page's own plate is part of the owed reading.
  - 2026-12-21, #1937: with no reload, an open projector window no longer has a reload to   follow; whether it picks up the page's own plate is part of the owed reading.
  - 2026-12-21, #2006: with no reload, an open projector window no longer has a reload to   follow; whether it picks up the page's own plate is part of the owed reading.
  - 2026-12-23, #2045: — A projector open while the page reloads is a Mac reading:   docs/plan/needs/13-native-6b-14k-mac.md.

- **13-native-6b-14l** (S, open): on the MacBook Pro with its screen locked, the debug app launched
  `--dawn-plate <out> --from-page --under-page` (alone, with `--film`, with `--grab`) writes no report
  and nothing on stdout or stderr, so 6c, 6c-2 and 6b-14 have no reading. Find whether the launch
  stops before the plate (a window that never comes up behind the lock) or the report is never
  written, and make it write a report that says which.
  - 2026-12-22, #1937: `--under-page` wrote no report with the screen on too, so it is not the lock.   6b-14, 6c-2 and 6c have no reading; 6c's WebContent CPU read 5.4–8.1%.
  - 2026-12-22, #2006: `--under-page` wrote no report with the screen on too, so it is not the lock.   6b-14, 6c-2 and 6c have no reading; 6c's WebContent CPU read 5.4–8.1%.

- **13-native-6b-11a** (S, open): `npm run enginehelper` on the MacBook Pro, 31 ok, 2 FAIL: "a grab
  reads the plate from surfaces an import's way (no COPY_SRC): … again after 1 wall frames (bar 4)"
  and "Turbulence → 1 between frames reaches the app's step (stir 0.000 → 4.000): 0.42 levels from a
  bare run … (bar > 1 and 4× a second bare run's 0.17)". Both after the screen locked; take again
  unlocked before reading them as faults.

- **13-native-6b-22** (S, open): with the screen on and the display awake, every `--from-page` plate run
  on the MacBook Pro paces at about 4.5 fps on a refresh it reads as about 7 Hz (6b-7a, 6b-2, 6b-3b,
  6b-11-13), while `--size 1024 --upscale 2` holds 119.7 fps at 120 Hz and `dawnplate --app` 118.8/s at
  grid 512. 6b-7a's screenshot shows "Starting the graphics · 0 s". Find what holds the from-page path
  (look at 13-native-6b-23 first).
  - 2026-12-22, #1937: the slow from-page pace (about 4.5 fps on about 7 Hz, the plate still on   "Starting the graphics · 0 s" at 15 s) was read beside this error on every run. Whether this   fix was its cause is the MacBook Pro's to say: the reading is   `docs/plan/needs/13-native-6b-22-bead-list-mbp.md`, taken from this thread if the Mac is free.
  - 2026-12-22, #2006: the slow from-page pace (about 4.5 fps on about 7 Hz, the plate still on   "Starting the graphics · 0 s" at 15 s) was read beside this error on every run. Whether this   fix was its cause is the MacBook Pro's to say: the reading is   `docs/plan/needs/13-native-6b-22-bead-list-mbp.md`, taken from this thread if the Mac is free.
  - 2026-12-23, #2066: still slow after the bead-list fix, with the screen on (0.7 fps, 3.1 Hz, 6b-7a).

- **13-native-6b-24** (S, open): `scripts/sameapp.mjs`, the 50i parity run of main against a branch,
  opens both in Playwright Chromium and has no native or Metal host, so it cannot answer Gate B
  (the native app on the Metal plate matching the web build). Give it a native host (the app's
  `--film-step` path or the helper's grab) before Gate B is read.

- **13-native-6** itself, behind View → Plate Drawn by Metal, off until 13-native-6g.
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

- **13-native-6g-2** (S, open, before the Electron app goes): the Mac checks that launch the
  native app (`macpack --check`, the `--check-eval` door) play the page's plate, by this PR's
  rule for a check launch. When Metal is the only path they should play what a performer
  plays: run them with `CG_METAL_PLATE=1` on a Mac that has the helper, and move each line that
  reads the page's canvas to the helper's report.
  - 2026-12-23, #2045: — Running the CG_METAL_PLATE=1 launches and moving the canvas-reading lines   to the helper's report needs the Mac: docs/plan/needs/13-native-6g-2-metal-plate-mac.md.

- **13-native-1h** *(S, before Gate A)*: the projector the launch show uses. The Metal
  projector against the web view's own on the MacBook Pro and the show's projector (4K at
  60): frames presented a second, paint to light, frames dropped (with 13-native-1c, -1e,
  -1g). The show takes whichever measures better; until 13-native-6 the Metal one pays a read
  through the CPU each frame.
  - 2026-12-19, #1812: with Metal on the projector's page gets no frames at all now (its ask is   not offered, where before it was offered and answered by nothing); the second screen under   Metal is this item's to draw from the helper.
  - 2026-12-19, #1822: with Metal on the projector's page gets no frames at all now (its ask is   not offered, where before it was offered and answered by nothing); the second screen under   Metal is this item's to draw from the helper.
  - 2026-12-19, #1937: with Metal on the projector's page gets no frames at all now (its ask is   not offered, where before it was offered and answered by nothing); the second screen under   Metal is this item's to draw from the helper.
  - 2026-12-19, #2006: with Metal on the projector's page gets no frames at all now (its ask is   not offered, where before it was offered and answered by nothing); the second screen under   Metal is this item's to draw from the helper.
- **13-native-9b-2** (S, open): a portrait clip (9:16) is not cut from the app's take: under
  the Metal plate Record makes the landscape take only. The crop belongs in `SurfaceRecorder`
  (a source rect into the writer's buffer) or in a pass after it.

- **13-native-9b-3** (S, open): the remote phone and the owner's assistant cannot ask for a still:
  `server/assistantRecord.js` `RECORD_DO` has no `still` verb. Needs a server change and its
  `askRecord` case, which calls `saveStill()`.

- **13-native-9c-sound-b** (S, Claude, open) the worklet's stamps run about 20 ms later than the processor's on the
  same lab (Chromium); within the bar, but the remaining lead is likely the gap between the
  rendering and `currentTime` read on the main thread. Read WebKit's on the MBP before tuning.

- **13-native-9c-sound-c** (S, Claude, open) the take's sound (`SurfaceRecorder`, 9b) and the stream's are now two
  readers of two taps; one tap for both would keep a take and the stream in step.
  - 2026-12-24, #2065: one tap for the take and the stream is still open; the stream's sound   is still the page's.

- **13-native-9c-2** (S, Claude, open) the stand-by card goes to the app as a JPEG every tick
  (about 30 a second per output, near 6 MB/s at 1080p over the bridge); the app should play
  `standby.mp4` itself, as `FilmFrames` plays films, and the page send only its strength.

- **13-native-9c-3** (S, Claude, open) a plate taken back by the page mid-stream
  (`ShowWindow.takePlateBack`, 6b-14e) leaves the app's streamer repeating its last frame until
  the stream stops; the page should switch the stream to its own encoder at the hand-back.

- **13-native-9c-4** (S, Claude, open) the `'stack'` source (the plate with the desk's layers)
  under the Metal plate is still encoded by the page, so it is black there; it needs the stack
  drawn over the surface in the app, or the source refused with a word on the panel.

- **13-native-9c-5** (S, Claude, open) the app's counts' field names (`encoded`, `keys`,
  `bytes`, `behind`, `repeats`, `failed`, `unwritten`) are copied by hand between
  `SurfaceStreamer.counts()` and `appVideoCounts`; a probe verb printing them would let
  macshell-live hold the two equal.

- **13-native-9d** (S, open): check the HLG take's diffuse white against the grab on the XDR;
  Core Image's extended-sRGB to HLG mapping may put page white at the wrong level.
  - 2026-12-24, #2065: the HLG take's white is still open; this stream is SDR whatever the surfaces'   format, so a half-float surface is tone-mapped by Core Image's working space, not by 9d's rule.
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
- **13-native-speed**: the Mac's web engine against Chromium on the same looks, frame and
  step times side by side. If it is slower by more than a tenth, stage 1 stays a second
  download and 13-native-6 moves up.
  *Measured 2026-11-29 on the Air* (main at 1bd6a0f6, the native app's `--check-eval`
  against Playwright's Chromium 153 headed at the same 1440 x 805 points, `?debug&look=classic`,
  the grid pinned with `sim`, warm 20 s, 60 s measured, N C N C, two rounds under maclock;
  scratch `~/cg-scratch/native-speed/RESULTS.md`). At 256²: even everywhere, 60.0 frames a
  second both, and the GPU's solver step (`webgpu.solver[layer]['solver step']`) 6.3 ms
  native against 7.3 in Chromium. At 512² (GPU-bound): frames a second 49.3 against 49.1,
  steps a second 29.6 against 29.8 and late steps even, pooled over four runs each; the one
  gap past a tenth is the solver step, 22.5 ms native against 19.8 (1.14), in both rounds,
  partly the Air heating (native's first run of each round matched Chromium, its second was
  the worst of the round). CPU: the web engine's page process about 6 points above
  Chromium's renderer, its GPU process 11 to 15 points below, about even in all. So the
  show runs as fast in the native app by every measure the performer sees; the 512² step
  gap is to rerun cool and on the M5 Max before it decides anything (13-native-speed-2).
- **13-popup** *(S, a bug in the Electron app, which ships for weeks yet)*: the dialog the
  owner saw, "TypeError: Object has been destroyed at BrowserWindow.visibilityChanged".
  Electron's own handler for a window's show and hide reads a window that is already
  destroyed. The likeliest place: the show window's `closed` handler (`desktop/main.js`)
  calls `destroy()` on a projector window still in macOS's full screen, whose late
  visibility event then lands on nothing; the source picker's `destroy()`
  (`desktop/pickSource.js`) is the second. Leave full screen and `close()`, with the
  sequence added to `npm run desktop`.
- **13-native-3a-2** (S, open): **The notice on a phone that is a remote.** A phone driving
  the Mac's show reads the display's state, not its own ear, so it does not yet say that the
  Mac's System audio has heard nothing. The display's count would ride in the remote
  snapshot.

- **13-native-3c** *(S)*: system exclusive is refused by the app's Web MIDI, as a browser
  refuses it unasked. The day a controller needs it (an APC's mode message), carry it both
  ways with the permission question a browser asks.
- **13-native-3d-2** (S, open): **A store that holds ids only.** A performer whose saved
  choice predates this change has no name beside the id, so the native app cannot find it:
  the name is written the first time the Electron app runs a build with this change with
  the controller plugged in. If the hand-over (rows 9, 29, 30) carries a store that old, the
  pickers read "none" and say nothing; the hand-over could say which choice it could not
  carry.
- **13-native-3e-b** (S, Claude, open): the MacBook Pro reading list in
  docs/plan/needs/13-native-3e-film-window-mac.md (picker shows, window on page and Metal
  plate, camera on the Metal plate, a dropped film found, a paused film after an engine swap, a
  served http film plays).
- **13-native-node**: the helper needs a Node runtime inside the app. Measure what a
  stripped one adds to the download against the Electron app's size before 13-native-4
  picks how it is packed.
