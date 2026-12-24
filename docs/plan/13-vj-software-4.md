# 13. ChromaGlass in popular VJ software (continued)

Part 4 of 5 of §13; it begins at 13-native-6b-12. The section starts in `13-vj-software.md`.

The open native-app items on the launch path (tier N) are in [`60-native-app.md`](60-native-app.md) since 2026-12-24.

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

- **13-native-6b-14f** (S, open): a resize during a Record take (13-native-9) remakes the
  surfaces under a recorder made at the old size, and the held indices point at the old set;
  end the take, or refuse the resize, before `makeSurfaces`. Unreachable until 6g lets the page
  record with Metal on.

- **13-native-6b-14j** (S, open): the page has no "helper lost" message of its own; the note is
  put on by the app. A page-side line (`plateMac.ts`) would let the desk show it in its own
  place and let the phone hear of it.
  - 2026-12-23, #2045: — Its follow-ups 14m (Preview alone drops the helper, Swift) and 14n (the app   drops its 8 s note) wait on PR 1882, another thread's: docs/plan/needs/13-native-6b-14mn.md.

- **13-native-6b-24** (S, open): `scripts/sameapp.mjs`, the 50i parity run of main against a branch,
  opens both in Playwright Chromium and has no native or Metal host, so it cannot answer Gate B
  (the native app on the Metal plate matching the web build). Give it a native host (the app's
  `--film-step` path or the helper's grab) before Gate B is read.

- **13-native-6** itself, behind View → Plate Drawn by Metal, off until 13-native-6g.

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
