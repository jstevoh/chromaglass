# 13. ChromaGlass in popular VJ software (continued)

Part 5 of 5 of §13; it begins at "Windows". The section starts in `13-vj-software.md`.

**Windows** (asked 2026-10-04, the owner: "let's add windows plans"). Nothing here has
ever run on a Windows PC. Chrome and Edge on Windows have WebGPU (on Direct3D 12), Web
MIDI and the Window Management API, so the site should play as it does on a Mac, but
CI's GPU checks run only on the Mac runners (the free Windows runners have no GPU,
and no more runners are being added), so NVIDIA, AMD and Intel graphics, Direct3D's
shader compiler and Windows' audio inputs are all unmeasured. In this order:

- **13-win-smoke** *(owner or a tester, beside Wave 2)*: the site in Chrome on two
  PCs, one with NVIDIA graphics and one with Intel integrated graphics: the opening's
  time to the first step, frames a second on Classic and on the heaviest look, a
  projector on a second screen, a USB audio interface picked by the input picker, a
  MIDI controller learned, and a crash report sent from the corner dot. What it finds
  becomes items here. It gates the rest, and should come before any paid beta.
- **13-win-app** (one PR): the Mac app built for Windows too: a `win` target (NSIS
  installer, x64) in `desktop/electron-builder.config.cjs`, a Windows job in
  `desktop.yml` that packs it and runs `npm run desktop -- --packaged` (the lit-plate
  and hidden-window lines skip there as under xvfb, with no GPU), and `desktop/main.js`
  read for anything only a Mac does (the projector's fill, the show key's folder,
  the menu). Then *(owner or tester)*: the installed app on a PC with a projector.
- **13-win-sign** *(owner)*: a Windows code-signing certificate, as secrets the Windows
  job signs with. Unsigned, SmartScreen warns people off the installer, as macOS does
  for the unsigned Mac app (13.1-sign).
- Spout out (the Windows half of **13.3**, whose NDI half shipped) then lands on this build, and **13-update**'s updates serve both.
- Selling it (§23) needs nothing Windows-only: a licence key checked offline works
  the same in both apps.

Until step 2 lands, the plate still reaches a VJ app the way it can today: OBS
captures the projector window and sends it on through its Syphon or NDI plugin, and a
virtual camera brings video in. The phone rule applies to anything with a control: a
Link or OSC-out switch is reachable from the phone's More sheet.

**Found along the way** (from the same beyond-the-web review, for a gig with no
network):

- `public/sw.js` caches files as they are fetched, and loads the page from the
  network first, so parts of the app nobody opened, and the music shelf, are
  missing offline. Cache the whole build ahead of time, and add a check that loads
  the app with the network off.
- Record keeps the whole take in memory until it stops (`src/hooks/useRecorder.ts`).
  That's fine for a song and risky for a set. In Chrome, write to a file as it
  records (File System Access).
- ~~Flexible Canvas Video Recording & Performance Separation~~ **Shipped**. Story in `docs/plan-shipped.md` §13 (moved 2026-10-29, 19m-2).
- The popup projector has only been used with one projector. Run two before rig R1
  counts on it.

**Found building step 1** (2026-09-27):

- The app's storage is its own, like a second browser: presets, MIDI maps and
  settings saved in Chrome are not in it, and moving them is one file at a time
  (each preset's download button, the MIDI map). One "take everything with you"
  file (every user preset, the MIDI and sound-learn maps, the set list, the room's
  settings), written in Chrome and opened in the app, would make the move one step.
  The same file is a backup before a gig.
- The storage belongs to the origin, port included: if port 3000 is taken when the
  app opens (a `npm run show` still running), the app moves to 3001 and opens with
  none of its saved looks. It says so in Show → Show Server Details…, but a
  performer would not look there. Either warn in the show window, or give the app
  its own origin (a custom protocol for the show window, with the relay still on
  the port), which needs `relayInfo()` to learn the relay's address another way.
- Built for Apple silicon only. An Intel Mac needs an `x64` (or universal) target in
  `desktop/electron-builder.config.cjs`, about doubling the build.
- **13-update** (**shipped** ad hoc, asked 2026-10-25; the story is in
  `docs/plan-shipped.md` §13) Story in `docs/plan-shipped.md` §13-update (moved 2026-10-29,
  19m).
  - **13-update-auto-a. A recording counts as a show.** *(S, found building
    13-update-auto.)* `busy()` knows the projector window and the live stream, both the
    main process's; a Plate video recording on the laptop alone is the page's, so a
    Restart to Update clicked mid-recording does not ask first, and the recording ends
    with the restart. The page could tell the main process it is recording (the
    preload's updates bridge) so the confirm covers it.
  - **13-exit** (found 2026-10-25): the first launch from /Applications on the owner's
    Mac exited by itself after a few seconds, with no crash report; the second has
    stayed up. The app writes nothing about why it quits. Write the main process's
    errors and `render-process-gone` / `child-process-gone` to
    `userData/logs/main.log`, so the next one says why; then find it. The main
    process's uncaught errors now go to `~/Library/Logs/ChromaGlass/main.log`
    (13-destroyed, 2026-11-29); `render-process-gone` and `child-process-gone`
    are still unwritten.
    - 2026-12-19, #1814: the native app now writes why it quit or crashed (39e above); the Electron half   stays as it is, fixes-only. The first-launch exit on /Applications was never seen again.
    - 2026-12-19, #1822: the native app now writes why it quit or crashed (39e above); the Electron half   stays as it is, fixes-only. The first-launch exit on /Applications was never seen again.
    - 2026-12-19, #1937: the native app now writes why it quit or crashed (39e above); the Electron half   stays as it is, fixes-only. The first-launch exit on /Applications was never seen again.
    - 2026-12-19, #2006: the native app now writes why it quit or crashed (39e above); the Electron half   stays as it is, fixes-only. The first-launch exit on /Applications was never seen again.
  - **13-sync** (asked 2026-10-25): the app's storage is its own, so Pro looks saved
    on the site were not in it. Shipped as **23.18** (cloud sync for Pro, its own PR);
    the one-file-at-a-time move below is what Free and Home still have.
- The hidden-window lines are judged only where a window in a bare Electron is seen
  to slow down when minimised or covered: never under xvfb (no window manager), and
  on CI's Mac runner only if its window server really hides a minimised window.
  The first run's control, a window inside the app, stayed visible at 46 frames/s
  minimised because the app's switches reach every window in its process. Where
  it is not measured, it is `docs/judging.md` §26 on the owner's Mac.
- In a cloud session `npm run desktop` can fail "the run finished" on a 30 s
  `page.reload` timeout, after software WebGPU starves the page (its covered-window
  reading shows 2 s of timers taking about 54 s, and once the GPU process exited).
  Measured on 2026-10-03 in one container: 3 of 6 runs failed this way after main's
  #231 and #233 came in, and 1 of 4 failed on the head before them. So it is the
  container, not those PRs. The Mac runner has never shown it. Worth fixing: a
  check that times out because its machine is slow says nothing about the app.
  Wait for the reload on the page's own first frame rather than `load`, or say
  "skip" when the covered reading shows the page was starved, as the lit plate does.
- ~~`npm run desktop`'s projector line goes red on CI's Mac on PRs that never touched it
  ("the mirror's canvas missing", #255 and #262 on 2026-10-04)~~ **Fixed 2026-10-04
  (#263):** Story in `docs/plan-shipped.md` §13 (moved 2026-10-29, 19m).
- **desktop-cast-late** *(found 2026-10-27 on #507, which touched only the workflow's
  timeout)*: the projector line went red again on CI's Mac, the mirror's canvas
  "missing at 8.15 s" because the `CastDisplay` chunk itself arrived at 8.12 s (the
  index scripts by 1.69 s, the page's longest frame 1.19 s with 0 ms of script). So
  the 8 s wait was spent fetching one lazy chunk from the app's own server, not in
  the page. The re-run, and every other Mac app run that day, passed. Find what held
  that chunk (the server busy with the show's reload, or the runner's disk while the
  notary upload ran beside it) before touching the 8 s: the bar is the app's own
  loading bar, and a projector that takes eight seconds to appear at a gig is a fault.
  *Measure:* `npm run desktop` printing when each chunk was asked for and answered.
  Keeping the solver's 668 kB chunk out of the mirror's page was tried and moved
  nothing in the cloud (0.42–0.63 s against 0.39–0.65 s), so it was left out. *Still
  open:* whether the Mac's 3 s is Chromium's GPU-start hold (`npm run startup` reads
  a cold show's at 2.5–3.2 s) or the show's own opening code is what the printed
  frame says; if it is script, it is the show's opening to shorten (§14), since the
  wall is black for those seconds after the projector is plugged in.

## 13.8 The native renderer, in steps (the owner asked 2026-11-28: "as native Metal as possible")

What was measured first (the spike of 2026-11-28, on the owner's Mac): the app already
draws through Metal, because Chromium's WebGPU is Dawn and Dawn's backend on a Mac is
Metal; the same WGSL run through Dawn outside the browser costs the same per dispatch
(14.5 against 15.1 µs at 256², 39.3 against 38.0 at 768²). So a port of the solver buys
no speed and would cost the website and the phone their shared engine. What Metal has
that WebGPU has no words for is MetalFX (upscaling, the denoiser, frame interpolation),
hardware ray tracing, and a present timed by the projector's own display link. The plan
is therefore: WGSL stays the engine; Metal finishes the frame, in a plain library
(`native/metal/`) that the Electron app binds today and the native Mac shell links later.

- **13.8h The projector's page on the road, in Electron: holds in a harness, not built.**
  The one arrangement left: the wall's hidden window is made first, by the app, and the
  show's window is opened *from* it, so the two share a process; the show then opens its
  projector by name into the window that already exists, which sets that window's opener
  to the show, and `CastDisplay`'s mirror draws from it as it always has. Tried in a
  harness on the owner's Mac (2026-11-28, Electron 44.10.0): the window opened from the
  offscreen one was an ordinary, visible window in the same process; `window.open(url,
  name)` from it made no new window and landed in the offscreen one, which then had an
  opener with a canvas and a 640x360 screen of its own; and in 4 s of mirroring it painted
  240 frames, all 240 as textures. To build it: the app's start (the wall's window first,
  only when the wall is wanted), the projector's name (the show numbers its windows,
  `chromaglass-cast-N`), which display is chosen (a named open carries no features to the
  main process) and how the projector closes. **Not to be built** (the owner, 2026-11-28,
  with this result in hand: the native app only, 13.8f).
  `metalbench` (the show's frame time and the wall's repeats and drops, the browser's
  window against Metal at two thirds and at a half) was written with 13.8a's first cut
  and is set aside until there is a projector to time.
- **13.8b MetalFX's temporal scaler, fed the solver's own velocity.** The velocity field
  is a true motion-vector field, which is what the temporal scaler takes and what lets it
  hold fine dye threads the spatial one smears. Needs a second field out of the page: the
  projector's page draws colour and motion side by side into one offscreen frame (the
  shared texture can be `rgbaf16`), and the wall splits them. The show must push the
  motion field to the mirror, which is a change in `src/`. *Measure:* `metalbench` with a
  third arm, and reelreader's structure read of a filmed closeup against native pixels.
- **13.8c Hardware ray tracing and the denoiser, on the owner's new Mac.** The spike read
  hardware ray tracing of a single heightfield as a wash against the ray-march on the M4
  (6.2 against 7.8 ms at one ray a pixel) and the denoiser at 18.7 ms, too slow there. Both
  are for the 40-core GPU: rerun `~/cg-scratch/metal-spike/all.sh` on it first. What ray
  tracing buys is what a march cannot do: bubbles and drops as real geometry, several
  layers of glass, bounces off any surface. Needs the surface height and the bubbles' list
  out of the page (PLAN 52).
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
- **13.8g Change the wall while it is up.** (After 13.8f.) The tick applies when the projector next
  opens, because a window cannot change how it renders once it exists. Reopen the
  projector window from the app's side when the tick changes, with the wall held black
  for the swap.
- **13.8i-2 A wall whose screen stops refreshing says nothing.** *(S.)* Found with 13.8i: the
  wall presents only on its display link, so on a screen that is not being refreshed (a
  virtual display with nothing moving; perhaps a display asleep, unplugged or mirrored
  away, none of which has been tried) it holds its newest frame for ever and reports
  nothing wrong. Count a stall in `stateAndReset:` (frames replaced with no refresh
  between them) and decide with 13.8d what the app does about one.

- **13-train-2** *(S)* A script for the smoke run on a held release: download the drafts, run the
  packed Electron app (`npm run soak -- --packaged`), and an update round trip from the draft's
  `latest-mac.yml` through `CHROMAGLASS_UPDATE_FEED` on a local server, printing ok/FAIL per line.

- **13-train-3** *(S)* The native app's half of that round trip waits on 13-native-4e (an update
  round trip proven on a real Mac): there is no tested way yet to point an installed native app at a
  draft appcast (`SUFeedURL` is read from Info.plist; a `defaults` override is untried).

- **13-train-4** *(S)* Releases from before this change carry no `appcast.xml`, so `promote` cannot
  roll the native feed back to one of them; the first held release is the earliest native rollback
  point.

- **13-train-6** (M) A Latest channel for the Mac apps too: the Electron updater's feed and the
  native app's Sparkle appcast each offer only one build today. A setting that opts a Mac into the
  newest build would mirror the web, once the native update round trip (13-train-3) is proven.

- **13-train-7** (S) Both channels share one origin's storage (saved looks, settings, sign-in).
  Good for trying Latest with your own looks, but a setting Latest writes in a newer shape reaches
  Stable too. Settings already load through defaults for unknown keys; a check that Stable loads
  what Latest saved would make that a rule.

- **13-train-8** (S) Each release uploads the public media twice (/ and /latest/, about 80 MB of
  music, press and landing). Hosting stores files by hash, so the second copy should cost no
  upload time; if deploys slow, serve /latest/'s copies of those folders from the root instead.

- **13-native-9e** (S, open): the Dawn helper ends with SIGSEGV (exit 11) twice on the MacBook Pro:
  after 147 frames in a `--png` run after a P3 grab, and after 81 frames in a `--record --from-page`
  take (HEVC Main10 HLG, 13.7 s of 30). Also the "hdr" take without `--from-page` came out h264
  bt709 SDR, 28.6 s. Read both again unlocked; if the crash stays, take the crash log.
  - 2026-12-23, #2049: the Dawn helper died with SIGSEGV (exit 11) in 3 of 4 app runs on the MacBook Pro   12-23, 15 to 25 s in, `EXC_BAD_ACCESS` in dawn.node `AsyncRunner::Reject` → `Promise::Deferred::Reject`;   seen only with the screen on the lock screen, unlocked not tried. Crash reports are on the MBP in   ~/Library/Logs/DiagnosticReports (node-2026-12-23-120924, -122255, -122808 .ips). In the app the   page's `getDisplayMedia` loopback reads "refused", so the PCM tap alone carries the sound.

- **13-native-film-1b** (S, Claude, open): the MacBook Pro run of `npm run nativefilm` (docs/plan/needs/13-native-film-1-mbp.md). First run 12-23 on 633b99b: the stepping held (kept 430, held 0; take appended 430, dropped 0, stepped; ffprobe 430 frames at 60/1, HEVC Main 10, `arib-std-b67`, `bt2020`, 1024x1024), but the page-mode wall drew at 8.4 Hz (3.7 frames a second, 9 ms GPU and 3.6 ms encode a frame) and the old stall cap, ten times the show time, ended the film at 430 of 600 though it would have been whole in 196 s. This PR's second commit makes the stall watch wait on progress (no frame for 15 s) and the harness's backstop allow one frame a second. Second run 12-23 on c094853: whole, kept 600 of 600 after 120 warm, held 0; take appended 600, dropped 0; ffprobe 600 frames at 60/1, HEVC, `arib-std-b67`, `bt2020`, 1024x1024; the app quit 0 after 218 s with the wall at 7.93 Hz; `npm run watch` exit 0, no hitches, jitter 0 ms. The harness failed one line, the take's `stepped` compared against the rate though the recorder writes a flag; the third commit reads it as a flag and takes the rate from `steppedFilm.fps`. Left open only for one green harness run on the fixed line.

- **13-native-film-1f** (M, Claude, open): a stepped film from the native app runs at the page-mode wall's rate, 8.4 Hz on the MacBook Pro (the same slow page plate as 13-native-6b-22; `--app` holds about 119 fps there). A 10 s take costs about 3 min; a 60 s YouTube film would cost about 16. Films want either that fix or a stepped path that asks frames as fast as the helper draws them instead of on the wall's refresh.

- **13-native-film-1c** (S, Claude, open): a page's automations (tours, timed looks, `?look=` journeys) still run on the wall's clock, so a stepped film of one is not stepped. Put them on `showNow()`.

- **13-native-film-1d** (M, Claude, open): a stepped take has no sound. Sound for a film would be the track rendered at the film's clock, not the Mac's live sound.
  - 2026-12-23, #2041: answered for Song films by appfilm (59-24, the draft this builds on),   which muxes the track at the film's clock. A stepped `nativefilm` take stays silent by design:   in a stepped take the plate hears nothing live, so there is no live sound to mux, and a fake   mux of the wall clock's sound would not line up with the stepped picture.
  - 2026-12-23, #2039: (a stepped take has no sound) is not this work: the take and stream's sound are another thread's (13-native-9 area). 54i-14's process list must not change what `onSamples` hands the recorder without that thread.

- **13-native-film-1e** (S, Claude, open): `--film` pictures (the page's own film frames) are still timed by the app, not stepped.

- **13-native-film-2** (M, Claude, open): HDR, Display P3 channel films from the native app's engine-side take (YouTube
  takes HDR uploads); the website's loops stay SDR.
  - 2026-12-23, #1989: HDR, P3 YouTube films can start from `npm run nativefilm` takes.
  - 2026-12-23, #2006: HDR, P3 YouTube films can start from `npm run nativefilm` takes.

- **13-native-film-3** (S, Claude, open): `jitter` and `smooth` readings in the native app, so launch pacing numbers are
  the native app's, not Chromium's.

- **13-native-9f** (S, open): no take from the native Record button has an audio stream (the HDR, page
  and SDR takes of 13-native-9), so a recorded show is silent.
  - 2026-12-23, #2066: all three record takes now carry a stereo AAC track, so 9f looks fixed; keep it   open until a take from the Record button is heard.

