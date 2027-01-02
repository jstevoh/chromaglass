# 60. The native Mac app: one home for tier N (continued)

Part 2 of 2 of §60. The section starts in [`60-native-app.md`](60-native-app.md).

## One engine, two hosts: Dawn, the surfaces and the helper

- **13-native-120c** *(S, N)*: at 768² the native app's page counted 133.5 frames a second on a
  120 Hz screen, more than the screen shows: the bench's counter or the page's frames (two
  callbacks for one refresh?) to be read before any 120 Hz pacing number from the native app is
  trusted. One run.
  - 2026-12-19, #1789: (133.5 fps on a 120 Hz screen) is the web view's page counter, not this path. On the Dawn plate the app asks at most once a refresh, so frames a refresh is printed, not a bar.
  - 2026-12-19, #1822: (133.5 fps on a 120 Hz screen) is the web view's page counter, not this path. On the Dawn plate the app asks at most once a refresh, so frames a refresh is printed, not a bar.
  - 2026-12-19, #1937: (133.5 fps on a 120 Hz screen) is the web view's page counter, not this path. On the Dawn plate the app asks at most once a refresh, so frames a refresh is printed, not a bar.
  - 2026-12-19, #2006: (133.5 fps on a 120 Hz screen) is the web view's page counter, not this path. On the Dawn plate the app asks at most once a refresh, so frames a refresh is printed, not a bar.
  - 2026-12-19, #2097: (133.5 fps on a 120 Hz screen) is the web view's page counter, not this path. On the Dawn plate the app asks at most once a refresh, so frames a refresh is printed, not a bar.
  - 2026-12-19, #2332: (133.5 fps on a 120 Hz screen) is the web view's page counter, not this path. On the Dawn plate the app asks at most once a refresh, so frames a refresh is printed, not a bar.
  - 2026-12-19, #2467: (133.5 fps on a 120 Hz screen) is the web view's page counter, not this path. On the Dawn plate the app asks at most once a refresh, so frames a refresh is printed, not a bar.

- **13-native-120d** *(S, N)*: at 512² the first native row failed ("show never drew 120 WebGPU
  frames"); the one that ran stepped 30 a second against Chromium's 61, at about twice the GPU
  time a step. One run: repeat, and if it holds, find why the governor sits lower in the app.
  - 2026-12-25, #2332: the item's numbers came from one hand run on the Air of the page's plate in the web view, by a scratch script that is not in the repository; a show now plays the helper's engine, so the repeat is `npm run dawnplate -- --app --page --sim 512`, twice (need `13-native-120d-mbp.md`). A pinned grid turns the governor off (`src/lib/governor.ts`), so "the governor sits lower in the app" can only be about the step rate; the line prints the rate asked beside the rate stepped, and says so in capitals if the engine's status reports a grid other than the one pinned. Nothing is barred until the row has been read twice.
  - 2026-12-25, #2467: the item's numbers came from one hand run on the Air of the page's plate in the web view, by a scratch script that is not in the repository; a show now plays the helper's engine, so the repeat is `npm run dawnplate -- --app --page --sim 512`, twice (need `13-native-120d-mbp.md`). A pinned grid turns the governor off (`src/lib/governor.ts`), so "the governor sits lower in the app" can only be about the step rate; the line prints the rate asked beside the rate stepped, and says so in capitals if the engine's status reports a grid other than the one pinned. Nothing is barred until the row has been read twice.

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
  - 2026-12-19, #2097: (mach ports) slips with it: plumbing, `IOSurfaceCreateMachPort` sent over a bootstrap-registered port in place of `kIOSurfaceIsGlobal`, which still works on macOS 27.2.
  - 2026-12-19, #2332: (mach ports) slips with it: plumbing, `IOSurfaceCreateMachPort` sent over a bootstrap-registered port in place of `kIOSurfaceIsGlobal`, which still works on macOS 27.2.
  - 2026-12-25, #2332: stays open for 6a-1b and 6a-1c. With the word on and `CG_METAL_PLATE=1`   forcing the plate, a helper that cannot open by port writes no refusal (a forced run never   does), so the first reading should be taken without the force as well.
  - 2026-12-19, #2467: (mach ports) slips with it: plumbing, `IOSurfaceCreateMachPort` sent over a bootstrap-registered port in place of `kIOSurfaceIsGlobal`, which still works on macOS 27.2.
  - 2026-12-25, #2467: stays open for 6a-1b and 6a-1c. With the word on and `CG_METAL_PLATE=1`   forcing the plate, a helper that cannot open by port writes no refusal (a forced run never   does), so the first reading should be taken without the force as well.

- **13-native-6a-1b** (S, open): film frames still cross by number (`FilmFrames.swift` makes
  global surfaces, `scripts/dawnplate-film.mjs` calls `dawn.importIOSurface`). Give them the
  same road: the plate's answer is a lookup by number inside the app, which finds a film
  frame as it finds a plate surface, so it is the helper's film import and the flag in
  `FilmFrames.swift`.

- **13-native-6a-1c** (S, open): make ports the default and drop `kIOSurfaceIsGlobal` from the
  plate, after the reading in `docs/plan/needs/13-native-6a-1-ports-mbp.md` and after a release
  build has carried a dawn.node with `importIOSurfaceByPort`. Until then a release whose
  dawn.node is older would open nothing with the word on, which is why the word is off.

- **13-native-6a-1d** (S, open): `macpack --check` proves the message and the surface between
  two copies of the app's binary, not through Node and dawn.node. On the release Mac, where the
  packed app carries the helper, add a line that runs the packed helper with
  `CG_SURFACE_SERVICE` set and reads `by: port` from its `ready`. That would also be the
  first automated run of the app's own answer, if the service is the app's and not the check's.

- **13-native-6a-2b** *(S)*: Dawn's shared fence (an `MTLSharedEvent` the wall's command
  buffer waits on) instead of the helper's `drawn` line, so the wall can present a frame the
  moment the GPU finishes it rather than after a CPU round trip through the helper's event
  loop and the pipe. Worth it only if 6a-2a's paint to light says the round trip shows; it
  needs the event handed across processes (XPC or a mach port, with 13-native-6a-1).
  - 2026-12-19, #1789: (the shared fence) slips: a fence the wall can wait on across processes needs Dawn's `SharedFence` exported as an `MTLSharedEvent` the app can import, which crosses the process line only as a mach port or over XPC, so it waits on 13-native-6a-1, and both need dawn.node rebuilt on a Mac (`mac/dawn/build.sh`). Not buildable from a cloud session; no visible change on its own.
  - 2026-12-19, #1822: (the shared fence) slips: a fence the wall can wait on across processes needs Dawn's `SharedFence` exported as an `MTLSharedEvent` the app can import, which crosses the process line only as a mach port or over XPC, so it waits on 13-native-6a-1, and both need dawn.node rebuilt on a Mac (`mac/dawn/build.sh`). Not buildable from a cloud session; no visible change on its own.
  - 2026-12-19, #1937: (the shared fence) slips: a fence the wall can wait on across processes needs Dawn's `SharedFence` exported as an `MTLSharedEvent` the app can import, which crosses the process line only as a mach port or over XPC, so it waits on 13-native-6a-1, and both need dawn.node rebuilt on a Mac (`mac/dawn/build.sh`). Not buildable from a cloud session; no visible change on its own.
  - 2026-12-19, #2006: (the shared fence) slips: a fence the wall can wait on across processes needs Dawn's `SharedFence` exported as an `MTLSharedEvent` the app can import, which crosses the process line only as a mach port or over XPC, so it waits on 13-native-6a-1, and both need dawn.node rebuilt on a Mac (`mac/dawn/build.sh`). Not buildable from a cloud session; no visible change on its own.
  - 2026-12-19, #2097: (the shared fence) slips: a fence the wall can wait on across processes needs Dawn's `SharedFence` exported as an `MTLSharedEvent` the app can import, which crosses the process line only as a mach port or over XPC, so it waits on 13-native-6a-1, and both need dawn.node rebuilt on a Mac (`mac/dawn/build.sh`). Not buildable from a cloud session; no visible change on its own.
  - 2026-12-19, #2332: (the shared fence) slips: a fence the wall can wait on across processes needs Dawn's `SharedFence` exported as an `MTLSharedEvent` the app can import, which crosses the process line only as a mach port or over XPC, so it waits on 13-native-6a-1, and both need dawn.node rebuilt on a Mac (`mac/dawn/build.sh`). Not buildable from a cloud session; no visible change on its own.
  - 2026-12-25, #2332: not built, and not only for want of a Mac. The plan says it is worth it   only if 6a-2a's paint to light shows the round trip, and the readings on file (57 ms at 512   squared on the wall clock, 2026-12-22) do not split the helper's `drawn` line out of that   figure. The public way to hand an `MTLSharedEvent` across processes is an   `MTLSharedEventHandle` in an XPC coder, and the app and its Node helper share a pipe and now   a mach name, not an XPC connection; a handle's mach port is not public API. So the order is:   time the `drawn` round trip alone on the show Mac (sent-to-drawn against the GPU's own   completion), and only if it costs a refresh build a small XPC listener beside the surface   ports for the one handle.
  - 2026-12-19, #2467: (the shared fence) slips: a fence the wall can wait on across processes needs Dawn's `SharedFence` exported as an `MTLSharedEvent` the app can import, which crosses the process line only as a mach port or over XPC, so it waits on 13-native-6a-1, and both need dawn.node rebuilt on a Mac (`mac/dawn/build.sh`). Not buildable from a cloud session; no visible change on its own.
  - 2026-12-25, #2467: not built, and not only for want of a Mac. The plan says it is worth it   only if 6a-2a's paint to light shows the round trip, and the readings on file (57 ms at 512   squared on the wall clock, 2026-12-22) do not split the helper's `drawn` line out of that   figure. The public way to hand an `MTLSharedEvent` across processes is an   `MTLSharedEventHandle` in an XPC coder, and the app and its Node helper share a pipe and now   a mach name, not an XPC connection; a handle's mach port is not public API. So the order is:   time the `drawn` round trip alone on the show Mac (sent-to-drawn against the GPU's own   completion), and only if it costs a refresh build a small XPC listener beside the surface   ports for the one handle.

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
    - 2026-12-17, #2097: the lab's fixed dt 0.004 against the app's Classic 0.00059 means   6a's and 6b-1's helper ran Classic about seven times as fast as the app; their numbers   read a faster plate than the one the owner sees.
    - 2026-12-17, #2332: the lab's fixed dt 0.004 against the app's Classic 0.00059 means   6a's and 6b-1's helper ran Classic about seven times as fast as the app; their numbers   read a faster plate than the one the owner sees.
    - 2026-12-17, #2467: the lab's fixed dt 0.004 against the app's Classic 0.00059 means   6a's and 6b-1's helper ran Classic about seven times as fast as the app; their numbers   read a faster plate than the one the owner sees.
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
    - 2026-12-17, #2097: the page's lines now reach the engine lane through the app; the hop's   timing on the MacBook Pro is still owed (see this PR's needs file).
    - 2026-12-19, #2097: the harness half ships here (every hop timed, median and p95 printed and in the readback); the Mac's own rows (the touch screen through the web view, at the lane's full rate and the ear's sixty) wait on the MacBook Pro, `docs/plan/needs/13-native-6b-2-mbp.md`. 54i-2's fixed delay must then sit above the worst of them.
    - 2026-12-17, #2332: the page's lines now reach the engine lane through the app; the hop's   timing on the MacBook Pro is still owed (see this PR's needs file).
    - 2026-12-19, #2332: the harness half ships here (every hop timed, median and p95 printed and in the readback); the Mac's own rows (the touch screen through the web view, at the lane's full rate and the ear's sixty) wait on the MacBook Pro, `docs/plan/needs/13-native-6b-2-mbp.md`. 54i-2's fixed delay must then sit above the worst of them.
    - 2026-12-17, #2467: the page's lines now reach the engine lane through the app; the hop's   timing on the MacBook Pro is still owed (see this PR's needs file).
    - 2026-12-19, #2467: the harness half ships here (every hop timed, median and p95 printed and in the readback); the Mac's own rows (the touch screen through the web view, at the lane's full rate and the ear's sixty) wait on the MacBook Pro, `docs/plan/needs/13-native-6b-2-mbp.md`. 54i-2's fixed delay must then sit above the worst of them.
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
    - 2026-12-17, #2097: films, pours and bitmap pictures stay on the page in page mode (said once   a type in the console) until they cross as IOSurfaces.
    - 2026-12-19, #2097: the cloud half is done (this PR); the item stays open until the MBP reading in   docs/plan/needs/13-native-6b-3-film-mbp.md lands, and that PR ships it.
    - 2026-12-19, #2097: the helper's `skipped` (named, never drawn) leaves out frames named while the   film was off (`skippedOff`), but frames named while a lost device was being rebuilt still mostly   land in `skipped` (the cloud run: 25 skipped, 1 counted as lost), because the helper's own   device-lost signal resolves after the worker has already closed most of them. The check asserts   only deltas over windows with no loss, and the MBP's 60 s reading has none, so the drop count   it asks for is clean; split them properly if a soak with losses needs the number.
    - 2026-12-19, #2097: the Swift was written in the cloud and never built; whether an   AVPlayerItemVideoOutput pool honours `kIOSurfaceIsGlobal`, so that the helper's IOSurface lookup by   id finds it, is the first thing the MBP reading answers (docs/plan/needs/13-native-6b-3-film-mbp.md).
    - 2026-12-19, #2097: The harness's `--film` flag still wins over the follower when both are given.   Phone: none; this is the Mac app's own path and the phone never sees `macFingers`.
    - 2026-12-19, #2097: the page no longer copies film frames under the door, so the desk's   film on the Metal plate is wholly this lane's: the page still posts the film's kind and   plays the element.
    - 2026-12-22, #2097: helperfilm 7 ok, 1 FAIL (25 of 30 drawn). **6b-3b**: 584 frames, 0 errors.   **6b-14e**: 85 frames, 1.7 fps, 76.4 Hz. **6b-11-13**: second open 0.3 s, device lost back 1.3 s, the   control FAILs (0.99 levels against a bar of 0.5).
    - 2026-12-17, #2332: films, pours and bitmap pictures stay on the page in page mode (said once   a type in the console) until they cross as IOSurfaces.
    - 2026-12-19, #2332: the cloud half is done (this PR); the item stays open until the MBP reading in   docs/plan/needs/13-native-6b-3-film-mbp.md lands, and that PR ships it.
    - 2026-12-19, #2332: the helper's `skipped` (named, never drawn) leaves out frames named while the   film was off (`skippedOff`), but frames named while a lost device was being rebuilt still mostly   land in `skipped` (the cloud run: 25 skipped, 1 counted as lost), because the helper's own   device-lost signal resolves after the worker has already closed most of them. The check asserts   only deltas over windows with no loss, and the MBP's 60 s reading has none, so the drop count   it asks for is clean; split them properly if a soak with losses needs the number.
    - 2026-12-19, #2332: the Swift was written in the cloud and never built; whether an   AVPlayerItemVideoOutput pool honours `kIOSurfaceIsGlobal`, so that the helper's IOSurface lookup by   id finds it, is the first thing the MBP reading answers (docs/plan/needs/13-native-6b-3-film-mbp.md).
    - 2026-12-19, #2332: The harness's `--film` flag still wins over the follower when both are given.   Phone: none; this is the Mac app's own path and the phone never sees `macFingers`.
    - 2026-12-19, #2332: the page no longer copies film frames under the door, so the desk's   film on the Metal plate is wholly this lane's: the page still posts the film's kind and   plays the element.
    - 2026-12-22, #2332: helperfilm 7 ok, 1 FAIL (25 of 30 drawn). **6b-3b**: 584 frames, 0 errors.   **6b-14e**: 85 frames, 1.7 fps, 76.4 Hz. **6b-11-13**: second open 0.3 s, device lost back 1.3 s, the   control FAILs (0.99 levels against a bar of 0.5).
    - 2026-12-25, #2332: FAIL. 5.0 fps at 7.5 Hz, 0 errors, `film.helper` `{}`, decoderDrops 3014, grab   centre (141, 78, 12) against the film's (48, 192, 96), 114 levels off, bar 24.
    - 2026-12-17, #2467: films, pours and bitmap pictures stay on the page in page mode (said once   a type in the console) until they cross as IOSurfaces.
    - 2026-12-19, #2467: the cloud half is done (this PR); the item stays open until the MBP reading in   docs/plan/needs/13-native-6b-3-film-mbp.md lands, and that PR ships it.
    - 2026-12-19, #2467: the helper's `skipped` (named, never drawn) leaves out frames named while the   film was off (`skippedOff`), but frames named while a lost device was being rebuilt still mostly   land in `skipped` (the cloud run: 25 skipped, 1 counted as lost), because the helper's own   device-lost signal resolves after the worker has already closed most of them. The check asserts   only deltas over windows with no loss, and the MBP's 60 s reading has none, so the drop count   it asks for is clean; split them properly if a soak with losses needs the number.
    - 2026-12-19, #2467: the Swift was written in the cloud and never built; whether an   AVPlayerItemVideoOutput pool honours `kIOSurfaceIsGlobal`, so that the helper's IOSurface lookup by   id finds it, is the first thing the MBP reading answers (docs/plan/needs/13-native-6b-3-film-mbp.md).
    - 2026-12-19, #2467: The harness's `--film` flag still wins over the follower when both are given.   Phone: none; this is the Mac app's own path and the phone never sees `macFingers`.
    - 2026-12-19, #2467: the page no longer copies film frames under the door, so the desk's   film on the Metal plate is wholly this lane's: the page still posts the film's kind and   plays the element.
    - 2026-12-22, #2467: helperfilm 7 ok, 1 FAIL (25 of 30 drawn). **6b-3b**: 584 frames, 0 errors.   **6b-14e**: 85 frames, 1.7 fps, 76.4 Hz. **6b-11-13**: second open 0.3 s, device lost back 1.3 s, the   control FAILs (0.99 levels against a bar of 0.5).
    - 2026-12-25, #2467: FAIL. 5.0 fps at 7.5 Hz, 0 errors, `film.helper` `{}`, decoderDrops 3014, grab   centre (141, 78, 12) against the film's (48, 192, 96), 114 levels off, bar 24.
  - **13-native-6b-3d** (M, open): 10-bit and HDR films (`kCVPixelFormatType_64RGBAHalf` → `rgba16float`) for the XDR
    and projector shows; today the output asks for 8-bit BGRA.
    - 2026-12-23, #2046: (HDR film surfaces) is not in this PR: the pool is 8-bit BGRA. A 10-bit pool   wants the helper's film texture format to follow it.
    - 2026-12-23, #2097: (HDR film surfaces) is not in this PR: the pool is 8-bit BGRA. A 10-bit pool   wants the helper's film texture format to follow it.
    - 2026-12-23, #2332: (HDR film surfaces) is not in this PR: the pool is 8-bit BGRA. A 10-bit pool   wants the helper's film texture format to follow it.
    - 2026-12-23, #2467: (HDR film surfaces) is not in this PR: the pool is 8-bit BGRA. A 10-bit pool   wants the helper's film texture format to follow it.
  - **13-native-6b-3j** (S, Claude, open): the page's window film is a JPEG polled at 10 fps
    while the Metal plate draws (30 otherwise), enough for the page's preview and a recording's
    thumbnail, not for a page-drawn show. If the page plate ever shows a window full time, hand
    it the IOSurface through WebGPU's shared texture instead.
  - 2026-12-17, #2332: the Metal reading of the new lines waits on the MacBook Pro   (docs/plan/needs/13-native-6b-5-enginehelper-mbp.md).
  - 2026-12-17, #2467: the Metal reading of the new lines waits on the MacBook Pro   (docs/plan/needs/13-native-6b-5-enginehelper-mbp.md).
- **13-native-6b-14c** (S, open): page zoom other than 1 breaks "a CSS px is a point"; the box
  needs `devicePixelRatio / backingScale` folded in, or zoom held at 1 while Metal draws.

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
  - 2026-12-19, #2097: still open, and now what stands between a release and this default:   cmake, ninja and go on the release Mac.
  - 2026-12-21, #2097: (tools part): tools on the always-on Mac done and its Dawn cache warm; the 20-minute cold   build is paid once per Dawn version, not per release. The MacBook Pro's runner also carries   `owner-mac`: read the same day, its `.path` starts with the Homebrew prefix and finds cmake   4.5.1, go 1.27.5 and ninja 1.13.2, so a release job that lands there builds Dawn too.
  - 2026-12-19, #2332: still open, and now what stands between a release and this default:   cmake, ninja and go on the release Mac.
  - 2026-12-21, #2332: (tools part): tools on the always-on Mac done and its Dawn cache warm; the 20-minute cold   build is paid once per Dawn version, not per release. The MacBook Pro's runner also carries   `owner-mac`: read the same day, its `.path` starts with the Homebrew prefix and finds cmake   4.5.1, go 1.27.5 and ninja 1.13.2, so a release job that lands there builds Dawn too.
  - 2026-12-19, #2467: still open, and now what stands between a release and this default:   cmake, ninja and go on the release Mac.
  - 2026-12-21, #2467: (tools part): tools on the always-on Mac done and its Dawn cache warm; the 20-minute cold   build is paid once per Dawn version, not per release. The MacBook Pro's runner also carries   `owner-mac`: read the same day, its `.path` starts with the Homebrew prefix and finds cmake   4.5.1, go 1.27.5 and ninja 1.13.2, so a release job that lands there builds Dawn too.

- **13-native-6b-6a** *(Claude Code; S, mac: mbp)* `enginehelper`'s control line is red on Metal:
  Lamp Warmth set to its own value, a desk patch and a clock ping leave one block 1.21 levels from
  the bare run (bar 0.5); every other line, and the whole run on software Vulkan, is green. Find
  whether the control run is a frame apart from the bare one on a real GPU's pacing or truly drawn
  differently, and fix the cause, not the bar. Blocks 13-native-6b-8.

- **13-native-6b-14i-3** (S, idea): the liquid on the plate is lost at the take-back (the new
  engine starts from a still plate, as the reload's did). The helper's last fields could be
  read back over the door before it shuts, when the helper froze rather than died.

- **13-native-6b-14k** (S, open): a projector window open while the page reloads is not
  measured; it follows the page's own reload path, but nobody has watched it.
  - 2026-12-21, #1868: with no reload, an open projector window no longer has a reload to   follow; whether it picks up the page's own plate is part of the owed reading.
  - 2026-12-21, #1937: with no reload, an open projector window no longer has a reload to   follow; whether it picks up the page's own plate is part of the owed reading.
  - 2026-12-21, #2006: with no reload, an open projector window no longer has a reload to   follow; whether it picks up the page's own plate is part of the owed reading.
  - 2026-12-23, #2045: — A projector open while the page reloads is a Mac reading:   docs/plan/needs/13-native-6b-14k-mac.md.
  - 2026-12-21, #2097: with no reload, an open projector window no longer has a reload to   follow; whether it picks up the page's own plate is part of the owed reading.
  - 2026-12-23, #2097: — A projector open while the page reloads is a Mac reading:   docs/plan/needs/13-native-6b-14k-mac.md.
  - 2026-12-21, #2332: with no reload, an open projector window no longer has a reload to   follow; whether it picks up the page's own plate is part of the owed reading.
  - 2026-12-23, #2332: — A projector open while the page reloads is a Mac reading:   docs/plan/needs/13-native-6b-14k-mac.md.
  - 2026-12-21, #2467: with no reload, an open projector window no longer has a reload to   follow; whether it picks up the page's own plate is part of the owed reading.
  - 2026-12-23, #2467: — A projector open while the page reloads is a Mac reading:   docs/plan/needs/13-native-6b-14k-mac.md.

- **13-native-6b-11a** (S, open): `npm run enginehelper` on the MacBook Pro, 31 ok, 2 FAIL: "a grab
  reads the plate from surfaces an import's way (no COPY_SRC): … again after 1 wall frames (bar 4)"
  and "Turbulence → 1 between frames reaches the app's step (stir 0.000 → 4.000): 0.42 levels from a
  bare run … (bar > 1 and 4× a second bare run's 0.17)". Both after the screen locked; take again
  unlocked before reading them as faults.

- **13-native-6b-14m** (S, Claude, open) *The Preview's helper dropping on its own sends the page
  nothing.* The app's `.previewDown` path (the draft helper ends while the wall's plate stays on
  Metal) puts up its note but fires no event, so the page cannot say "Metal Preview" lost. It
  needs a Swift event of its own (a cancelable `chromaglass:preview-taken-back`, or the same
  event with a `detail.plate`); the page side already has the 'draft' case.
  - 2026-12-25, #2332: no longer waits on anything: 14j is on main.
  - 2026-12-25, #2467: no longer waits on anything: 14j is on main.

- **13-native-6b-29c** (S, Claude, open) why IOSurface 280 was gone at open. The app names the
  surfaces it made in the `open` it holds for the page; if the box changed size while the open
  was held, the ids in it may be of surfaces already remade. The plate-speed thread has the two
  reports; with this change the show survives it, but the plate is the page's, not Metal's.
  A lead from this PR's review, read from the source and not proven: after the open has gone down
  the pipe, a move of the box to a size the surfaces do not fit makes new surfaces at once and
  sends a `resize` (`DawnPlate`'s place handler), while the helper is still mounting the engine
  (about 2 s on the laptop, and the fault came at 1.90 s) and imports the open's ids only after
  that, by when the app has let those surfaces go. If so the cure is to keep the open's surfaces
  until `ready`, or to hold the resize until then.
  - 2026-12-24, #2111: seen again the same day, and at default settings: the projector   reading's dry run at `c58f94e` (arm A) had the open fail on "no IOSurface 163" with nothing   moved by hand, plate 0 frames and wall 0 paints in 110 s. So on the laptop a default launch   meets it, not only the plate-speed runs: until 29c is cured every such launch ends on the   page's plate through this change, and Metal draws no plate there. It is the item to take next.
  - 2026-12-24, #2332: seen again the same day, and at default settings: the projector   reading's dry run at `c58f94e` (arm A) had the open fail on "no IOSurface 163" with nothing   moved by hand, plate 0 frames and wall 0 paints in 110 s. So on the laptop a default launch   meets it, not only the plate-speed runs: until 29c is cured every such launch ends on the   page's plate through this change, and Metal draws no plate there. It is the item to take next.
  - 2026-12-24, #2467: seen again the same day, and at default settings: the projector   reading's dry run at `c58f94e` (arm A) had the open fail on "no IOSurface 163" with nothing   moved by hand, plate 0 frames and wall 0 paints in 110 s. So on the laptop a default launch   meets it, not only the plate-speed runs: until 29c is cured every such launch ends on the   page's plate through this change, and Metal draws no plate there. It is the item to take next.

- **13-native-6b-29e** (S, Claude, open) a line thrown on outside `engineIn`'s try (the stdin
  chain's own `{ error }`) can leave an open unanswered without the word; 29b's watchdog covers it.
  - 2026-12-25, #2332: covered by 29b's watch, as its entry said: an open left without the word by   a throw outside the lane's own catch is ended after 30 s.
  - 2026-12-25, #2467: covered by 29b's watch, as its entry said: an open left without the word by   a throw outside the lane's own catch is ended after 30 s.

- **13-native-6b-29f** (S, Claude, open) a Preview's helper whose open failed idles until the
  page's next `open` retires it; retiring it at once would free its memory sooner.

- **13-native-6b-29g** (S, Claude, open) a `resize` that throws in the helper says `{ error }`
  and never `resized`, so the app's `resizing` stays set and it asks for no more frames: the
  plate freezes with a living helper, the same shape as this item one message later. Say
  `{ resized: null, error }` there (the app already reads that word) and hold it in enginehelper.

- **13-native-6b-26** (S, open): on the MacBook Pro a reload from inside `--check-eval` ends the eval
  (exit 1 at about 13 s), so the reopen-after-reload reading (6b-11/6b-13) cannot be taken on the
  MacBook Pro the way the Air took it. Let the eval survive a reload (re-inject after the page's
  next load) or give the reload reading its own switch.

- **13-native-6b-28** (S, open): in every two-window run the show window's stage still read
  "Starting the graphics · 0 s" 22 to 26 s after launch, the floated runs included, where the
  plate's own window was drawing at 118 a second. The count never moved off 0 s either. Find whether
  the page hears the helper's `ready` in this arrangement, and read the same thing under the page
  once the helper opens there: an intro left over the stage would cover the plate.

- **13-native-6b-14p** (S, Claude, idea): with no phone linked and the desk closed, a lost helper
  is now seen only when the desk is next opened (its strip keeps the word for the launch) and in
  the app's log. That is what a projected show wants, but an operator on the show's own Mac might
  want a mark on the menu bar's item.

- **13-native-6b-14i-5** (S, Claude, bug): `npm run metalpage` is red on main in 2 of its 29 lines, before this change and with it, the
  same numbers both times (at 49d68e2, in the cloud): with the film and the pour playing the page
  posted one `picture` to the door where it should post none, and the counter then moved 1 with no
  bitmap named. Both the kept film (13-native-6b-14i-2) and the page's small words (50d-5) landed
  within a day of each other, each green by its own log. Not looked into here; the next worker-plate change owns it.

- **13-native-6b-14i-4** (S, open): what else the take-back's fresh plate drops. The film's two boxes are now kept; a poured video (`videoPourRef`) and the mark (`markRef`) are made by the same fresh state and were not measured here. Pour a video and lay a mark, force the take-back in `npm run metalpage`, and keep whichever is lost the way the film is kept (`FilmKeep`).

- **13-native-6b-14j-1** (S, Claude, idea): the lost-plate warning is drawn on the remote's Controls
  view alone. The phone opens on Draw, so a performer painting from Draw, or on Songs, is not told.

- **13-native-6b-29i** (S, Claude, open) a helper that sticks while only drawing, with no open and
  no resize owed, is still not noticed: the plate freezes on its last frame. Frames are not counted
  as asks because the app stops asking when the window is covered or the show is held, and an answer
  can come from before the stick; it wants a rule for "asked for a frame and nothing came" that a
  sleeping display does not trip.

- **13-native-6b-29j** (S, Claude, open) the app writes to the helper on its main thread, and a
  helper that reads nothing fills the pipe, so the app itself can hang until the watch ends the
  helper (up to 30 s). A write queue of its own would keep the desk alive. Read from
  `DawnPlate.write`, not seen.

- **13-native-6b-27i** (XS): the app's box line never reached the helper's engine while a wall held
  the plate's size. Fixed here.

- **13-native-6b-27j** (S, N, open): the same drag read slower once main was merged into this
  branch: 23.4 and 34.0 frames a second with longest gaps of 155 and 339 ms, against 44.8 and 41.9
  with 74 and 204 before the merge. Resizes were the same (27 and 28), nothing was refused, and it is
  still above the 13.6 of the unfixed app and inside the check's 500 ms bar. What this branch added
  after the first pair does not run in that drag (no wall is up), which leaves the newer main or a Mac
  busy with other work; neither was isolated. Next: the same drag at both commits, turn about.

## Taking the Electron app out

The owner, 2027-01-01: "yes" to stopping new Electron builds now and planning the removal for
after the show. So this section is in two parts: what stopped that day (13-electron-off), and
the order in which the Electron app leaves the repository afterwards. Nothing in the second
part starts before its own "first" lines are true, and the deleting itself waits for the
owner's word after the show on 01-19 (`docs/plan/needs/13-electron-out-owner.md`).

**Where things stood when it stopped** (read on GitHub, 2027-01-01 evening, Pacific):

- The last Electron release is `desktop-v1.3.4038`, and it is the release GitHub marks
  "latest". Two things follow that mark through the public downloads repository: the site's
  Download for Mac button (`MAC_DOWNLOAD_URL` in `src/lib/macApp.ts`, the Electron `.dmg`) and
  the Electron app's updater (`latest-mac.yml`, `desktop/updates.js`). With no newer Electron
  release both stay on 1.3.4038, which is what stopping means; neither breaks.
- The native app does not use that mark. Sparkle reads the appcast on the fixed `native-feed`
  release, and a native release is made with `--latest=false`, so it never takes the mark
  from the Electron release. That flag stays as it is until 13-electron-out-3 decides what
  the button offers: the button asks the latest release for `ChromaGlass-mac-arm64.dmg`, the
  native release's file is `ChromaGlass-Native-mac-arm64.dmg`, so a native release marked
  latest today would leave the button with nothing to download.
- A native-only release run already skipped both Electron jobs and still updated the public
  downloads (the run for native 1.3.4036, 2026-12-31: Electron build and release skipped,
  native release and public downloads green), so the switch puts every release run in a
  state that has been seen to work.
- One held Electron draft is left, `desktop-v1.3.4026`. It is never promoted: it is older
  than the live release and would take the "latest" mark.

**Until the removal**: the Electron app takes no new work and gets no new build; its code,
its checks (`npm run desktop` and the rest), its releases, its feed and the installed copies
all stay exactly as they are. The copies on the owner's Macs are the show's spare.

- **13-electron-off** (S, Claude, shipped 2027-01-01) `desktop.yml` no longer builds or
  releases the Electron app: `build` and `release` run only while the repository variable
  `ELECTRON_BUILDS` is `on` (unset, so off), and a run by hand that would have built it runs
  `electron-stopped` instead, which builds nothing and warns. A switch and not a deletion,
  so that one more Electron release (a fix the spare needs before the show, or a last release
  for 13-electron-out-4) is the owner setting one variable, not a revert. The native jobs,
  `promote` and `downloads` do not read it. Check: `npm run macguard` (macretry's self-test,
  three lines). `docs/handoff.md` carries the rule for both tools.

**The order afterwards.** Each step is its own PR; a step that deletes is a pure deletion
with the checks it removes named in its body.

- **13-electron-out-1** (XS, owner, open) the go. First: the Metal go on 01-13, and the show
  on 01-19 played on the native app. A no-go on 01-13 ends this list where it stands: the
  Electron app is then the show's fallback, the owner turns `ELECTRON_BUILDS` on and a fresh
  Electron build is cut for the show. After the show, the owner's own word starts the steps
  below; until then nobody deletes anything.
- **13-electron-out-2** (S, Claude, open) read the Gate A list again, row by row, against the
  live native release (54n-A in `54-gig-instrument-product-2.md`, `npm run gatelist`). Its
  "Native today" column was written in November and most rows shipped since; the deletion is
  decided on what is true that day. What this plan knows Electron still has and the native
  app does not, each to be closed, moved after launch by the owner, or accepted as a loss
  before `desktop/` goes:
  - a Mac below macOS 26 cannot run the native app at all (13-electron-out-3 sends it to the
    web version);
  - stream keys do not come across, they are typed again (13-native-5a), and paired gadgets
    are not carried (61a-12);
  - system exclusive is refused (13-native-3c);
  - a crash in the show server: Electron logs it and keeps serving, the native app logs it
    and dies (54n-11h, undecided which is wanted);
  - Syphon and NDI still go out by frame copies, not from the surface (13-native-8);
  - the rows that read unproven, partly, owed or refused when the list was written (3, 6, 7,
    9, 11, 13, 14 and 19 among its first nineteen), until each is read again.
- **13-electron-out-3** (S, Claude, open; the owner's call first,
  `docs/plan/needs/13-electron-out-download-owner.md`) the site's Download for Mac gives the
  native app. Today it gives Electron 1.3.4038, and it must not point at a deleted thing.
  The change is `MAC_DOWNLOAD_URL` and the words beside the button (`src/lib/macApp.ts`, the
  help page), what `scripts/downloads.mjs` copies, and whether a native release takes
  GitHub's "latest" mark. The button has to say macOS 26, and a Mac below it is sent to the
  web version (chromaglass.art in Chrome) rather than to a download that will not open.
- **13-electron-out-4** (S, owner then Claude, open) the installed Electron copies. The
  owner's two Macs move by hand (`docs/plan/needs/54n-13-move-by-hand.md`, 54n-2c for the
  carry on a real Mac) and keep the Electron app until this list reaches 13-electron-out-7.
  Any other copy (the button has offered Electron to anyone, so there may be some, uncounted)
  has three ways, and the choice is in the same needs file as the download: leave it as it
  is, working and never updated again, with its feed kept in place (recommended: nothing
  breaks and nothing is built); one last Electron release that only says the app has moved
  and where to get it (needs `ELECTRON_BUILDS` on once; the owner said no hand-over release
  on 2026-12-23); or the hand-over feed of 54n-1 (`scripts/handoverfeed.mjs`), which moves the
  app but not what its page had stored (why the owner chose the move by hand that day).
  Whichever it is, `latest-mac.yml` stays on the public downloads for as long as a copy may
  read it.
- **13-electron-out-5** (M, Claude, open) move what the native app shares out of `desktop/`
  before anything there is deleted, as a pure move with a table of old paths to new. The
  native build and its checks read these today: `desktop/electron-builder.config.cjs` (the
  server's file list, `scripts/macpack.mjs`), `fetch-ndi.mjs` (the native job), `liveSession.js`,
  `live.js` and `rtmp.js` (packed into the native app's live helper; `scripts/live.mjs`,
  `livedrop.mjs`, `rtmpListener.mjs`, `nativesoak.mjs`, `soak.mjs`), `libndi.js`, `ndi.js` and
  `ndiHelper.js` (`scripts/macshell-ndi.mjs`, `ndiout.mjs`, `ndiReceiver.mjs`), `keys.js`,
  `updates.js` (`scripts/handover.mjs`), `preload.cjs` (`scripts/macshell.mjs` reads the
  bridge's names from it) and `pickSource.js`, `main.js` (`scripts/assistant*.mjs`). With it:
  13-native-6g-2 (the Mac checks play the Metal plate, "before the Electron app goes") and
  13-native-4d-4.
- **13-electron-out-6** (M, Claude, open) the checks. Each Electron check (`npm run desktop` and
  `scripts/desktop*.mjs`) and each line about Electron in a script that names it
  (`macshell-host`, `soak`, `updates`, `tiers`, `brand`, `reach`, `helppage`, `tv`,
  `assistant*`, `handover`, `downloads`) is either a rule the native app has its own line for,
  named line for line in the PR, or a rule that ends with the app and is deleted with the
  owner's yes for that list. No check is dropped because its subject is gone without the
  list being read: "never delete a check to get green" holds here too.
- **13-electron-out-7** (M, Claude, open; needs the owner's typed word) delete `desktop/`
  and what only it used: the `desktop` script in `package.json`, `desktop/native/` (the
  Electron binding; the library it wraps, `native/metal`, is the native app's too and
  stays), the Electron branches in `src/` and `server/` (about
  three dozen files name it; each is read, not swept), `desktop.yml`'s `build`, `release` and
  `electron-stopped` jobs, the `release` input and the `ELECTRON_BUILDS` variable, and the
  docs that describe it (`desktop/README.md`, `docs/ci.md`, `docs/guide.md`, `mac/README.md`'s
  "in place of Electron" lines). Sizes before and after in the PR.
- **13-electron-out-8** (XS, owner, open) the releases. The `desktop-v*` releases and the
  draft `desktop-v1.3.4026` are the only way back to a signed Electron app once the code is
  gone, so they are kept for one more show after 13-electron-out-7 and deleted only by the
  owner, last of all. The signing and notarizing secrets are the native app's too and stay.
