# 13. ChromaGlass in popular VJ software (continued)

Part 3 of 5 of §13; it begins at "The Mac app on Metal". The section starts in `13-vj-software.md`.

**The Mac app on Metal, as much as possible (the owner, 2026-12-08: "I want things running
locally on metal as much as possible").** Re-planned the same night, with the launch show
moved to 2027-01-23 (the owner, 2026-12-09; on 2026-12-17 back to 2027-01-19) and about a week more offered for Metal, held in
reserve. What was measured first, on the Air (M4), 2026-12-08, by scratch benches that use
no app code, kept beside the plan's notes (`~/cg-scratch/metal-replan/` on the Air): a chain of
dependent 5-point sweeps over a square grid, 100 and then 400 dispatches, timed on the GPU's
own clock and fitted as a fixed part plus a cost per dispatch.

| µs a dispatch | 256² | 512² | 768² | 1024² |
|---|---|---|---|---|
| Metal, serial encoder (what WebGPU's Metal back ends use) | 14.1 | 22.4 | 25.5 | 46.1 |
| Metal, concurrent encoder with barriers | 8.4 | 14.9 | 27.9 | 48.8 |
| Chromium's WebGPU (Dawn: the Electron app) | 14.6 | 20.1 | 28.2 | 51.6 |
| WebKit's WebGPU (the native app's web view) | 1.4 | 12.9 | 25.5 | 57.7 |

A step of about 370 dispatches at 768² comes to 9.4 ms in Metal, 9.5 in WebKit and 12.6 in
Chromium (measured, this chain, not the solver). WebKit's 1.4 µs at 256² reads below Metal's
own and is not believed until it is rechecked (its fixed part came out at 1.3 ms, so it may
time the pass differently). MetalFX on the same M4, GPU ms a frame (measured): 1920×1080 to 3840×2160
spatial 1.75, temporal 3.15; 2560×1440 to 4K 1.78 and 4.64; half the laptop's Retina to all of
it 1.26 and 2.10.

So: **up to 768², the grids the Air plays, a dispatch costs the same through every door
within about a tenth**, because the step is limited by memory, not by who sends it; Chromium
adds about 2 to 3 ms a pass on top, and the native app's web view runs at Metal's own price.
On the Air a solver ported to Metal buys no speed. At 1024² the web view's dispatch (57.7 µs)
is a quarter above Metal's (46.1), about 4 ms a step of this chain: that is the M5 Max's
grid, so its rows decide 13-native-10. What the browser does cost is the plumbing around the GPU, and
that is where "on Metal" pays: when a frame is drawn (the page's animation clock, shared with
the desks), and the picture leaving the page. The Metal projector (13-native-1b) gets each
frame by a read through the CPU: on the Air 33 to 94 ms to map, 57 ms from paint to light,
28 to 39 frames a second presented (13-native-1b, -1f), worse than the web view's own
projector; NDI and Record copy the same way. Only the plate leaving the page (13-native-6)
removes all of those at once, so 13-native-6 moves up from "after the launch show" to now,
built beside Gate A and never in its way.

- **13-native-120c** *(S, N)*: at 768² the native app's page counted 133.5 frames a second on a
  120 Hz screen, more than the screen shows: the bench's counter or the page's frames (two
  callbacks for one refresh?) to be read before any 120 Hz pacing number from the native app is
  trusted. One run.
  - 2026-12-19, #1789: (133.5 fps on a 120 Hz screen) is the web view's page counter, not this path. On the Dawn plate the app asks at most once a refresh, so frames a refresh is printed, not a bar.
  - 2026-12-19, #1822: (133.5 fps on a 120 Hz screen) is the web view's page counter, not this path. On the Dawn plate the app asks at most once a refresh, so frames a refresh is printed, not a bar.
  - 2026-12-19, #1937: (133.5 fps on a 120 Hz screen) is the web view's page counter, not this path. On the Dawn plate the app asks at most once a refresh, so frames a refresh is printed, not a bar.
  - 2026-12-19, #2006: (133.5 fps on a 120 Hz screen) is the web view's page counter, not this path. On the Dawn plate the app asks at most once a refresh, so frames a refresh is printed, not a bar.
- **13-native-120d** *(S, N)*: at 512² the first native row failed ("show never drew 120 WebGPU
  frames"); the one that ran stepped 30 a second against Chromium's 61, at about twice the GPU
  time a step. One run: repeat, and if it holds, find why the governor sits lower in the app.
- **13-native-120e** *(S, G)*: the MacBook Pro's macshell run of 2026-12-10 had two reds beside
  the rate's: the take recorded in the native app reads 0.0 s long to the check and to ffprobe
  though all 294 frames decode (13-native-5's take length, #1190, held on the Air), and "Make it
  full screen" with one screen answered true with a window the line does not expect. Read both on the MacBook Pro.
- **13-native-6a** *(M, now, on the MacBook Pro)*: the road out of the page, proven on one
  look before any engine move leans on it. The engine's WGSL runs in the app's own Node helper
  (13-native-node) on Dawn, Chromium's own WebGPU, so the shaders compile as they do in the
  Electron app and the website, and draws into IOSurfaces the app shows on its own
  `CAMetalLayer` with no copy (a small addon importing the IOSurface into Dawn's device as
  shared texture memory; the library in `native/metal` already takes IOSurfaces). Measured
  against the web view on the same look: frame and step time, paint to light, and
  `npm run sameapp`. If the hand-off cannot be made without a copy, the second road is Deno's
  WebGPU presenting on a window surface (another WGSL compiler, so the picture is checked
  harder). Not taken: a Swift port of the engine with its WGSL compiled to Metal ahead of time
  (two engines to keep equal, for no measured speed; the owner's rule since 2026-11-29 is one
  shared engine).
  *Measured 2026-12-11 on the MacBook Pro (M5 Max, 120 Hz)*: the road works with no copy.
  node-webgpu v0.6.2's Dawn, built with the import (`mac/dawn/build.sh`, Command Line Tools,
  CMake and Go, no Xcode), takes the app's global IOSurfaces by `IOSurfaceLookup` from the
  helper process, and the app's wall presented every frame from them: 0 GPU errors, 0
  refused. `npm run dawnplate` offscreen is 4/4 on Metal. Classic, 1024² frame, 20 s
  (`--app --web --webview`): at 512² the app 60.6 frames a second (step 9.9 ms, draw 1.5,
  asked to drawn 11.7, the wall's paint to light 58), Chromium 60.0 (8.9, 2.1, gap 16.7, at
  its own 60 Hz), the web view 48.4 (11.0, 3.0, gap 17); at 768² the app 23.3 (35.2, 2.4,
  38.1, 84), Chromium 21.9 (39.7, 3.1, 42.5), the web view 15.1 (48.0, 6.0, 59). The
  measuring windows float above others: occluded, the web view's canvas waited up to
  seconds a frame on its drawables and its row measured the occlusion.
- **13-native-6a-1** *(S)*: the surfaces handed as mach ports, not `kIOSurfaceIsGlobal`
  (Apple calls the flag deprecated; it still works on macOS 27.2).
  - 2026-12-19, #1789: (mach ports) slips with it: plumbing, `IOSurfaceCreateMachPort` sent over a bootstrap-registered port in place of `kIOSurfaceIsGlobal`, which still works on macOS 27.2.
  - 2026-12-19, #1822: (mach ports) slips with it: plumbing, `IOSurfaceCreateMachPort` sent over a bootstrap-registered port in place of `kIOSurfaceIsGlobal`, which still works on macOS 27.2.
  - 2026-12-19, #1937: (mach ports) slips with it: plumbing, `IOSurfaceCreateMachPort` sent over a bootstrap-registered port in place of `kIOSurfaceIsGlobal`, which still works on macOS 27.2.
  - 2026-12-19, #2006: (mach ports) slips with it: plumbing, `IOSurfaceCreateMachPort` sent over a bootstrap-registered port in place of `kIOSurfaceIsGlobal`, which still works on macOS 27.2.
- **13-native-6a-2b** *(S)*: Dawn's shared fence (an `MTLSharedEvent` the wall's command
  buffer waits on) instead of the helper's `drawn` line, so the wall can present a frame the
  moment the GPU finishes it rather than after a CPU round trip through the helper's event
  loop and the pipe. Worth it only if 6a-2a's paint to light says the round trip shows; it
  needs the event handed across processes (XPC or a mach port, with 13-native-6a-1).
  - 2026-12-19, #1789: (the shared fence) slips: a fence the wall can wait on across processes needs Dawn's `SharedFence` exported as an `MTLSharedEvent` the app can import, which crosses the process line only as a mach port or over XPC, so it waits on 13-native-6a-1, and both need dawn.node rebuilt on a Mac (`mac/dawn/build.sh`). Not buildable from a cloud session; no visible change on its own.
  - 2026-12-19, #1822: (the shared fence) slips: a fence the wall can wait on across processes needs Dawn's `SharedFence` exported as an `MTLSharedEvent` the app can import, which crosses the process line only as a mach port or over XPC, so it waits on 13-native-6a-1, and both need dawn.node rebuilt on a Mac (`mac/dawn/build.sh`). Not buildable from a cloud session; no visible change on its own.
  - 2026-12-19, #1937: (the shared fence) slips: a fence the wall can wait on across processes needs Dawn's `SharedFence` exported as an `MTLSharedEvent` the app can import, which crosses the process line only as a mach port or over XPC, so it waits on 13-native-6a-1, and both need dawn.node rebuilt on a Mac (`mac/dawn/build.sh`). Not buildable from a cloud session; no visible change on its own.
  - 2026-12-19, #2006: (the shared fence) slips: a fence the wall can wait on across processes needs Dawn's `SharedFence` exported as an `MTLSharedEvent` the app can import, which crosses the process line only as a mach port or over XPC, so it waits on 13-native-6a-1, and both need dawn.node rebuilt on a Mac (`mac/dawn/build.sh`). Not buildable from a cloud session; no visible change on its own.
- **13-native-6b** *(L, with 50c-7d onward and 50d)*: one engine, two hosts. 50d's message
  shape is served by the page's worker on the web and by the app's helper on the Mac; the desks
  stay in the web view and send the same messages; what lives in the page today (the ear, the
  hands, MIDI) crosses as messages stamped where it started (54i-2). 50c and 50d are already
  the launch's V1 (frames on time), so this is the same work pointed at two hosts.
  - **13-native-6b-1** *(the shape, 2026-12-12)*: 50d-3's `src/engine/messages.ts` is the
    shape both hosts serve; the helper reads it as JSON lines (`readEngineIn` on its pipe),
    the page's worker as `postMessage`. 6a's `open`/`draw`/`drawn` stay the Mac host's own
    frame lane between the app and the helper (which surface a frame goes into), beside it.
    The owner OK'd the shape as drafted (2026-12-12). *Shipped 2026-12-12*: the helper
    (`scripts/dawnplate-host.mjs`, its lane `scripts/dawnplate-engine.ts`) takes `hello`
    (another version refused with a `fault`), `open` (the page's settings and desk, the grid
    from Simulation Resolution, 512² on auto, IOSurface ids or, with none, two textures of its
    own), `settings` and `desk` patches between frames, `clock` (answered `clockReply`) and
    `close`, and answers in the shape (`ready`, `fault`); a line with no `type` is still 6a's
    frame lane. A message it does not serve yet is counted, not acted on. Each stamped patch's
    lag is read on the helper's clock through `hello`'s origin. `npm run enginehelper`
    (cloud, Mesa's software Vulkan, 256²): the control (Lamp Warmth set to its own value, a
    desk patch, a clock ping) drew the bare run's frame, 0.00 levels apart; Lamp Warmth 0 to
    3.75 moved the frame 36.0 levels, Turbulence 0 to 1 (stir 0 to 4) 4.7 levels after six
    frames; lags 0.7 to 1.5 ms over the pipe. The app's Swift side still opens the helper
    with 6a's `open`: the web view's messages reaching it is 13-native-6b-2.
    - 2026-12-17, #1672: the lab's fixed dt 0.004 against the app's Classic 0.00059 means   6a's and 6b-1's helper ran Classic about seven times as fast as the app; their numbers   read a faster plate than the one the owner sees.
    - 2026-12-17, #1698: the lab's fixed dt 0.004 against the app's Classic 0.00059 means   6a's and 6b-1's helper ran Classic about seven times as fast as the app; their numbers   read a faster plate than the one the owner sees.
    - 2026-12-17, #1772: the lab's fixed dt 0.004 against the app's Classic 0.00059 means   6a's and 6b-1's helper ran Classic about seven times as fast as the app; their numbers   read a faster plate than the one the owner sees.
    - 2026-12-17, #1792: the lab's fixed dt 0.004 against the app's Classic 0.00059 means   6a's and 6b-1's helper ran Classic about seven times as fast as the app; their numbers   read a faster plate than the one the owner sees.
    - 2026-12-17, #1822: the lab's fixed dt 0.004 against the app's Classic 0.00059 means   6a's and 6b-1's helper ran Classic about seven times as fast as the app; their numbers   read a faster plate than the one the owner sees.
    - 2026-12-17, #1937: the lab's fixed dt 0.004 against the app's Classic 0.00059 means   6a's and 6b-1's helper ran Classic about seven times as fast as the app; their numbers   read a faster plate than the one the owner sees.
    - 2026-12-17, #2006: the lab's fixed dt 0.004 against the app's Classic 0.00059 means   6a's and 6b-1's helper ran Classic about seven times as fast as the app; their numbers   read a faster plate than the one the owner sees.
  - **13-native-6b-2** *(S, Mac)*: the hop the desks' messages take on the Mac (the web view
    to Swift by `WKScriptMessageHandler`, Swift to the helper's pipe): time each at the
    lane's full rate (`enginewire`'s 370 KB a second) and the ear's 60 a second. 54i-2's
    fixed delay must sit above that hop's worst.
    - 2026-12-17, #1688: the page's lines now reach the engine lane through the app; the hop's   timing on the MacBook Pro is still owed (see this PR's needs file).
    - 2026-12-17, #1698: the page's lines now reach the engine lane through the app; the hop's   timing on the MacBook Pro is still owed (see this PR's needs file).
    - 2026-12-17, #1772: the page's lines now reach the engine lane through the app; the hop's   timing on the MacBook Pro is still owed (see this PR's needs file).
    - 2026-12-19, #1793: the harness half ships here (every hop timed, median and p95 printed and in the readback); the Mac's own rows (the touch screen through the web view, at the lane's full rate and the ear's sixty) wait on the MacBook Pro, `docs/plan/needs/13-native-6b-2-mbp.md`. 54i-2's fixed delay must then sit above the worst of them.
    - 2026-12-17, #1792: the page's lines now reach the engine lane through the app; the hop's   timing on the MacBook Pro is still owed (see this PR's needs file).
    - 2026-12-19, #1792: the harness half ships here (every hop timed, median and p95 printed and in the readback); the Mac's own rows (the touch screen through the web view, at the lane's full rate and the ear's sixty) wait on the MacBook Pro, `docs/plan/needs/13-native-6b-2-mbp.md`. 54i-2's fixed delay must then sit above the worst of them.
    - 2026-12-17, #1822: the page's lines now reach the engine lane through the app; the hop's   timing on the MacBook Pro is still owed (see this PR's needs file).
    - 2026-12-19, #1822: the harness half ships here (every hop timed, median and p95 printed and in the readback); the Mac's own rows (the touch screen through the web view, at the lane's full rate and the ear's sixty) wait on the MacBook Pro, `docs/plan/needs/13-native-6b-2-mbp.md`. 54i-2's fixed delay must then sit above the worst of them.
    - 2026-12-17, #1937: the page's lines now reach the engine lane through the app; the hop's   timing on the MacBook Pro is still owed (see this PR's needs file).
    - 2026-12-19, #1937: the harness half ships here (every hop timed, median and p95 printed and in the readback); the Mac's own rows (the touch screen through the web view, at the lane's full rate and the ear's sixty) wait on the MacBook Pro, `docs/plan/needs/13-native-6b-2-mbp.md`. 54i-2's fixed delay must then sit above the worst of them.
    - 2026-12-17, #2006: the page's lines now reach the engine lane through the app; the hop's   timing on the MacBook Pro is still owed (see this PR's needs file).
    - 2026-12-19, #2006: the harness half ships here (every hop timed, median and p95 printed and in the readback); the Mac's own rows (the touch screen through the web view, at the lane's full rate and the ear's sixty) wait on the MacBook Pro, `docs/plan/needs/13-native-6b-2-mbp.md`. 54i-2's fixed delay must then sit above the worst of them.
  - **13-native-6b-2b** (S, open): the page's hop is measured through `hello`'s origin, which assumes the web view's `performance.timeOrigin` and the helper's wall clock agree to a millisecond; a `clock` ping's round trip on the Mac would bound that.
  - **13-native-6b-3** *(M, Mac)*: a film's frames for the helper. On the web the page
    decodes and transfers a bitmap; the helper cannot take one, so the app decodes the film
    with AVFoundation into IOSurfaces and sends their ids (`PictureRef.surface`), the road
    6a built for the plate going the other way.
    - 2026-12-17, #1688: films, pours and bitmap pictures stay on the page in page mode (said once   a type in the console) until they cross as IOSurfaces.
    - 2026-12-17, #1698: films, pours and bitmap pictures stay on the page in page mode (said once   a type in the console) until they cross as IOSurfaces.
    - 2026-12-17, #1772: films, pours and bitmap pictures stay on the page in page mode (said once   a type in the console) until they cross as IOSurfaces.
    - 2026-12-19, #1792: the cloud half is done (this PR); the item stays open until the MBP reading in   docs/plan/needs/13-native-6b-3-film-mbp.md lands, and that PR ships it.
    - 2026-12-19, #1792: the helper's `skipped` (named, never drawn) leaves out frames named while the   film was off (`skippedOff`), but frames named while a lost device was being rebuilt still mostly   land in `skipped` (the cloud run: 25 skipped, 1 counted as lost), because the helper's own   device-lost signal resolves after the worker has already closed most of them. The check asserts   only deltas over windows with no loss, and the MBP's 60 s reading has none, so the drop count   it asks for is clean; split them properly if a soak with losses needs the number.
    - 2026-12-19, #1792: the Swift was written in the cloud and never built; whether an   AVPlayerItemVideoOutput pool honours `kIOSurfaceIsGlobal`, so that the helper's IOSurface lookup by   id finds it, is the first thing the MBP reading answers (docs/plan/needs/13-native-6b-3-film-mbp.md).
    - 2026-12-19, #1812: the page no longer copies film frames under the door, so the desk's   film on the Metal plate is wholly this lane's: the page still posts the film's kind and   plays the element.
    - 2026-12-17, #1792: films, pours and bitmap pictures stay on the page in page mode (said once   a type in the console) until they cross as IOSurfaces.
    - 2026-12-19, #1800: The harness's `--film` flag still wins over the follower when both are given.   Phone: none; this is the Mac app's own path and the phone never sees `macFingers`.
    - 2026-12-17, #1822: films, pours and bitmap pictures stay on the page in page mode (said once   a type in the console) until they cross as IOSurfaces.
    - 2026-12-19, #1822: the cloud half is done (this PR); the item stays open until the MBP reading in   docs/plan/needs/13-native-6b-3-film-mbp.md lands, and that PR ships it.
    - 2026-12-19, #1822: the helper's `skipped` (named, never drawn) leaves out frames named while the   film was off (`skippedOff`), but frames named while a lost device was being rebuilt still mostly   land in `skipped` (the cloud run: 25 skipped, 1 counted as lost), because the helper's own   device-lost signal resolves after the worker has already closed most of them. The check asserts   only deltas over windows with no loss, and the MBP's 60 s reading has none, so the drop count   it asks for is clean; split them properly if a soak with losses needs the number.
    - 2026-12-19, #1822: the Swift was written in the cloud and never built; whether an   AVPlayerItemVideoOutput pool honours `kIOSurfaceIsGlobal`, so that the helper's IOSurface lookup by   id finds it, is the first thing the MBP reading answers (docs/plan/needs/13-native-6b-3-film-mbp.md).
    - 2026-12-19, #1822: the page no longer copies film frames under the door, so the desk's   film on the Metal plate is wholly this lane's: the page still posts the film's kind and   plays the element.
    - 2026-12-17, #1937: films, pours and bitmap pictures stay on the page in page mode (said once   a type in the console) until they cross as IOSurfaces.
    - 2026-12-19, #1937: the cloud half is done (this PR); the item stays open until the MBP reading in   docs/plan/needs/13-native-6b-3-film-mbp.md lands, and that PR ships it.
    - 2026-12-19, #1937: the helper's `skipped` (named, never drawn) leaves out frames named while the   film was off (`skippedOff`), but frames named while a lost device was being rebuilt still mostly   land in `skipped` (the cloud run: 25 skipped, 1 counted as lost), because the helper's own   device-lost signal resolves after the worker has already closed most of them. The check asserts   only deltas over windows with no loss, and the MBP's 60 s reading has none, so the drop count   it asks for is clean; split them properly if a soak with losses needs the number.
    - 2026-12-19, #1937: the Swift was written in the cloud and never built; whether an   AVPlayerItemVideoOutput pool honours `kIOSurfaceIsGlobal`, so that the helper's IOSurface lookup by   id finds it, is the first thing the MBP reading answers (docs/plan/needs/13-native-6b-3-film-mbp.md).
    - 2026-12-19, #1937: The harness's `--film` flag still wins over the follower when both are given.   Phone: none; this is the Mac app's own path and the phone never sees `macFingers`.
    - 2026-12-19, #1937: the page no longer copies film frames under the door, so the desk's   film on the Metal plate is wholly this lane's: the page still posts the film's kind and   plays the element.
    - 2026-12-22, #1937: helperfilm 7 ok, 1 FAIL (25 of 30 drawn). **6b-3b**: 584 frames, 0 errors.   **6b-14e**: 85 frames, 1.7 fps, 76.4 Hz. **6b-11-13**: second open 0.3 s, device lost back 1.3 s, the   control FAILs (0.99 levels against a bar of 0.5).
    - 2026-12-17, #2006: films, pours and bitmap pictures stay on the page in page mode (said once   a type in the console) until they cross as IOSurfaces.
    - 2026-12-19, #2006: the cloud half is done (this PR); the item stays open until the MBP reading in   docs/plan/needs/13-native-6b-3-film-mbp.md lands, and that PR ships it.
    - 2026-12-19, #2006: the helper's `skipped` (named, never drawn) leaves out frames named while the   film was off (`skippedOff`), but frames named while a lost device was being rebuilt still mostly   land in `skipped` (the cloud run: 25 skipped, 1 counted as lost), because the helper's own   device-lost signal resolves after the worker has already closed most of them. The check asserts   only deltas over windows with no loss, and the MBP's 60 s reading has none, so the drop count   it asks for is clean; split them properly if a soak with losses needs the number.
    - 2026-12-19, #2006: the Swift was written in the cloud and never built; whether an   AVPlayerItemVideoOutput pool honours `kIOSurfaceIsGlobal`, so that the helper's IOSurface lookup by   id finds it, is the first thing the MBP reading answers (docs/plan/needs/13-native-6b-3-film-mbp.md).
    - 2026-12-19, #2006: The harness's `--film` flag still wins over the follower when both are given.   Phone: none; this is the Mac app's own path and the phone never sees `macFingers`.
    - 2026-12-19, #2006: the page no longer copies film frames under the door, so the desk's   film on the Metal plate is wholly this lane's: the page still posts the film's kind and   plays the element.
    - 2026-12-22, #2006: helperfilm 7 ok, 1 FAIL (25 of 30 drawn). **6b-3b**: 584 frames, 0 errors.   **6b-14e**: 85 frames, 1.7 fps, 76.4 Hz. **6b-11-13**: second open 0.3 s, device lost back 1.3 s, the   control FAILs (0.99 levels against a bar of 0.5).
  - **13-native-6b-3d** (M, open): 10-bit and HDR films (`kCVPixelFormatType_64RGBAHalf` → `rgba16float`) for the XDR
    and projector shows; today the output asks for 8-bit BGRA.
    - 2026-12-23, #2046: (HDR film surfaces) is not in this PR: the pool is 8-bit BGRA. A 10-bit pool   wants the helper's film texture format to follow it.
  - **13-native-6b-3j** (S, Claude, open): the page's window film is a JPEG polled at 10 fps
    while the Metal plate draws (30 otherwise), enough for the page's preview and a recording's
    thumbnail, not for a page-drawn show. If the page plate ever shows a window full time, hand
    it the IOSurface through WebGPU's shared texture instead.
  - **13-native-6b-3k** (S, Claude, open): a camera's frames are taken at the device's own rate;
    nothing yet asks a 120 Hz camera to slow down while the plate draws at 60.
  - **13-native-6b-4b** (S, open): the trackpad's finger reaches the page as the mouse (AppKit's one pointer), not through `Fingers.swift`, so it still takes the page's round trip. Swift could read the trackpad's `NSTouch`es the way it reads the touch screen's, but they are not on the plate's coordinates: it needs the cursor's position as the anchor.
  - 2026-12-17, #1772: the Metal reading of the new lines waits on the MacBook Pro   (docs/plan/needs/13-native-6b-5-enginehelper-mbp.md).
  - 2026-12-17, #1792: the Metal reading of the new lines waits on the MacBook Pro   (docs/plan/needs/13-native-6b-5-enginehelper-mbp.md).
  - 2026-12-17, #1822: the Metal reading of the new lines waits on the MacBook Pro   (docs/plan/needs/13-native-6b-5-enginehelper-mbp.md).
  - 2026-12-17, #1937: the Metal reading of the new lines waits on the MacBook Pro   (docs/plan/needs/13-native-6b-5-enginehelper-mbp.md).
  - 2026-12-17, #2006: the Metal reading of the new lines waits on the MacBook Pro   (docs/plan/needs/13-native-6b-5-enginehelper-mbp.md).
