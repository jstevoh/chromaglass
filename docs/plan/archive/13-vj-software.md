# Archive: 13. ChromaGlass in popular VJ software

The closed items of [`docs/plan/13-vj-software.md`](../13-vj-software.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- ~~**13.5-link**~~ **Shipped** (2026-10-30, #588): the show server joins a Link
  session (`server/abletonLink.js`, the protocol spoken in Node, no native addon) and
  the page's tempo source takes its tempo, beat and bar; the Link switch in Settings →
  Sound → Tempo and on the phone's Sound sheet. `npm run link` 27/27. Story in
  `docs/plan-shipped.md` §13.5-link. **Owed:** the owner's session with Live
  (`docs/judging.md` §95); until it passes, the Pro page keeps Link under "on the way".
- ~~**13.5-link-one**, **-transport**, **-gate**, **-rescan**, **-menu**~~ **Shipped**
  (2026-11-01): Live's bar line is the plate's one from the first bar, Play/Stop lets
  Live's stop pause a running Sequence, Link is Pro, the interfaces are read again
  every thirty seconds, and the Mac app's Show menu has the switch. Story in
  `docs/plan-shipped.md` §13.5-link-one. **Owed:** in the same sitting, §95.
- ~~**13.5-osc-beats**~~ **Shipped** (2026-11-09): the beat line waits for 12 kicks,
  not 15 s; story in `docs/plan-shipped.md` §13.5-osc-beats.
- ~~**13.7-check**~~ (shipped 2026-11-07): the contract, `docs/dawbridge.md` (OSC
  over UDP on `127.0.0.1:9024`, every address and argument, the page's messages and
  the `CGPC` audio frame, the exports the check imports), and `npm run dawbridge`, a
  fake plugin against the real show server and the built app, red on main with its
  lines owed as `app` and `plugin`.
- ~~**13.7b**~~ (shipped 2026-11-07, built by Claude on the owner's Mac): the plugin,
  `plugin/dawbridge/` in JUCE 8, an AU and VST3 effect with `DawBridgeSelfTest`;
  `auval` passes and `npm run dawbridge -- --plugin` is 36 of 36 there. Story in
  `docs/plan-shipped.md` §13.7b.
- ~~**13.7b-film**~~ (shipped 2026-11-08): filmed in Ableton Live on the owner's Mac,
  Slot 4 driving Plate Rock with the tempo locked to Live. Story in
  `docs/plan-shipped.md` §13.7b. Logic waits for 13.7c's sitting (no Logic on that Mac).
- ~~**13-icon**~~ **Shipped** (2026-10-31): the Mac app's own `.icns`, drawn on macOS's grid by `npm run brand`. Story in `docs/plan-shipped.md` §13-icon. **Owed:** how it sits in the Dock beside the other apps, on the owner's Mac after the next release.
- ~~**13-update-signed**~~ **Shipped** (2026-10-27: the first signed and notarised release, 1.3.692; `MAC_APP_NOTARISED` is true and `npm run updates` asserts it). Story in `docs/plan-shipped.md` §13-update-signed (moved 2026-10-29, 19m-2). Owed: judging §75, the owner installs 1.3.692 and confirms the next release replaces it in place.
- ~~**13-update-auto**~~ **Shipped** (2026-11-11): Install Updates Automatically, on
  or off, in the *ChromaGlass* menu and the profile sheet, and never an update in the
  middle of a show (`npm run updates`). Story in `docs/plan-shipped.md` §13-update-auto.
  **Owed:** the next Mac release, then the owner's eye on the menu tick and the card's
  switch.
- ~~**13-first-open**~~ **Shipped**: the release notes, the profile sheet's Mac app card and the landing page say Open Anyway (`npm run updates`). Story in `docs/plan-shipped.md` §13-first-open (moved 2026-10-29, 19m-2).
- *Trap:* the updater reads the repository's **newest** release. Any other kind of
  release on this repo (a `show-*` tag of 14p, an iPhone build) must be published
  with `--latest=false`, or every installed app looks for `latest-mac.yml` in it
  and reports an error.
- ~~**13-version**~~ **Shipped** (2026-10-31): the site inside a release is built with the release's version. Story in `docs/plan-shipped.md` §13-version.
- ~~**13-destroyed**~~ (found 2026-11-28, **shipped** 2026-11-29, `npm run desktop`'s
  "a window gone" line): the owner's Mac put up Electron's "Uncaught Exception:
  TypeError: Object has been destroyed at BrowserWindow.visibilityChanged" box. Electron's
  own listener asked a destroyed window `isVisible()` when the Mac sent it a hide after
  it was gone. `desktop/windowGuard.js` drops a visibility event on a destroyed window
  and logs every main-process error instead of a box. Which teardown sent it on the
  owner's Mac is not known; the log will say if anything else throws.
- ~~**13.7a**~~ **Shipped** (2026-11-28, #694; story in `docs/plan-shipped.md` §13.7a):
  `server/dawBridge.js` beside `abletonLink.js`, on a Home or Pro licence (23.21);
  `src/lib/dawBridge.ts` with sample-rate resampling and ring-overflow handling;
  slots in MIDI learn's map (kind `'slot'`, clamped to setting range, bank-exclusive,
  no action fire on reconnect, > 0.05 move to learn); `'daw'` tempo source ranked
  under Link; the ear's source `"DAW"`; and the switch and slot bindings in Settings
  → Sound, the MIDI panel and the phone's More sheet (`app` removed from `--owed` in
  `scripts/checks.json`).
- **13-native-1** (**shipped**): the show opens in a native app. The show server as a
  helper process that is brought back when it dies and goes when the app goes, the kept
  key in the Electron app's own `show.json`, the bridge (`window.__CHROMAGLASS_NATIVE__`)
  held member for member to `desktop/preload.cjs`, the window, and the plate lit inside
  it with the network off. `npm run macshell` (`mac/README.md`).

## 13.8 The native renderer, in steps (the owner asked 2026-11-28: "as native Metal as possible")

- ~~**13.8a The wall drawn by Metal: the road, and MetalFX's spatial scaler.**~~ **Shipped**
  (2026-11-28), as a library and a checked road, without a switch in the menu.
  `native/metal/` wraps a page's IOSurface in a Metal texture with no copy, enlarges it with
  MetalFX's spatial scaler and presents it from a display link on the wall's own thread,
  once per refresh of that screen; `desktop/metalWall.js` feeds it from a page the app
  renders offscreen. *Measure:* `npm run desktop`'s Metal wall line (a page with a known
  picture, the share asked for kept, the picture upright and in its colours, at the
  wall's rate). On the owner's Mac a 1280x720 page left as 1920x1080 through MetalFX in
  1.1 to 2.4 ms of GPU a frame, every present through the scaler and none refused: 60
  presents a second in the one run where the show beside it had not yet started drawing,
  26 to 34 in three runs where it had (the page is given what the show leaves of the
  GPU), and 59 ms from the page's paint to its refresh in all four (13.8d is where that
  comes down). **What it does not do is carry the projector**, and why is the finding of this
  step: the projector's page must be the window the show opens (it draws from its
  opener's canvas), and Electron gives such a window, made offscreen, a view with no
  size and the opener's settings, so it never paints (read in Electron's source at
  v44.10.0 and at main; on the owner's Mac the page ran at 60 Hz with a 0 by 0 screen
  and no paint in 12 s; on GitHub's Mac the first cut presented 0 frames of 0). A window
  the app makes itself paints textures, but is another process, and a `VideoFrame` sent
  to it does not arrive (333 `messageerror` of 333). Next: 13.8f, in the native shell.
- ~~**13-native-2a**~~ **shipped** (with 13-native-3, one PR): the Show menu and the licence
  door. The menu is the Electron app's item for item (Ambient TV mode, the server's
  details, OSC, Link, Learn More About Pro), drawn from the helper's own word on what the
  key allows, which the helper now says each time it changes; the menu's one question to
  the server (OSC) goes down the pipe the helper already watches. The door: a packed app
  asks for a key always and hands the server no signing key, no sign-in emulator, and
  (which Electron gets for nothing) no other server, site or Node from its environment.
  `npm run macshell` signs a Pro key of its own and proves the real server takes it from
  the repository and stays on Free as a packed app.
- ~~**13-native-2b**~~ **shipped**: windows and projector. The page has the Window
  Management API in this web engine, provided by the app from NSScreen
  (`Resources/screens.js`, the arithmetic in the core's `Screens.swift`), told again on
  every `didChangeScreenParameters`, so `useProjector` sees a wall plugged in as it does in
  the Electron app. A window the page opens on a wall covers it at once (a borderless
  window above the menu bar, not macOS's full screen, `Projectors.swift`); a wall unplugged
  parks its projector in the corner of the show's screen instead of macOS moving it, full
  screen, over the desks, and the next wall takes it back. Files the page hands over are
  saved to Downloads under a safe, numbered name (`SavedFiles.swift`, `Saver.swift`). A
  covered show keeps its frames and timers (`KeepDrawing.swift`: the engine's occlusion,
  hidden-timer and process throttling off by their own setting names), measured beside a
  bare web view by `npm run macshell` (scripts/macshell-windows.mjs). The wall's hint
  counts a window covering its screen as filled in the Mac apps (CastDisplay). The
  licence door for a packed app shipped with 13-native-2a.
- ~~**13-native-3**~~ **shipped** (with 13-native-2a): sound and MIDI. A CoreAudio tap on
  the system mix (`AudioHardwareCreateProcessTap`) in place of the screen-share loopback,
  speaking on the bridge's `onSystemAudioPcm` and running only while a page listens;
  CoreMIDI behind a `navigator.requestMIDIAccess` the app provides (`Resources/midi.js`),
  so `useMidi.ts` does not change, every port by a stable id, with the driver's
  timestamps moved onto the page's clock. The app's Info.plist is written into its binary
  so macOS has the sentences to ask for the microphone, the camera and the system's sound.
- ~~**13-native-2e**~~ **shipped** (with 13-native-1b): the Metal projector's window is
  the projector list's (`Projectors.makeOnWall`): it opens covering the wall
  `Screens.wall` picks, or as a rehearsal window with none, and `Projectors.screensChanged`
  parks it and puts it back up as it does the web-view projector's; its layer's drawable
  follows the window (`WallView`). Not yet seen on a real second display (13-native-2d).
- ~~**13.8f**~~ **shipped as 13-native-1b** (above, the native Mac app): the frame leaves
  the page as bytes, one copy, until 13-native-6 takes the plate out of the page. What was
  written here before it was built: **The projector through Metal in the native Mac shell** (the owner,
  2026-11-28). `CGMetalWall initWithLayer:` takes the shell's own layer on the projector's
  screen, and `pushSurface:` takes each frame with no copy. The open question is the same
  one Electron failed: how the plate's frame leaves the page as an IOSurface. A WKWebView
  hands none over, so the road there is the plate drawn outside the page (the shell's
  step 6, after 50c and 50d), or a surface the shell can get from the page's own process.
  Then the switch, `metalbench`, and a film of MetalFX against native pixels for the owner
  to judge (docs/judging.md).
- ~~**13.8i The Metal wall line went red and green on GitHub's Mac.**~~ **Shipped** 2026-11-28. *(S, a check.)* Found
  2026-11-28, the evening 13.8a merged: `npm run desktop`'s "Metal wall: at least 3 frames a
  second" failed on pull requests that touched nothing of it (best stretch 3.0 and 2.7 on
  one, 1.7 and 4.0 on others, 0.0 in single stretches). The line timed the wall with the
  show drawing in the window beside it. Taking the show away (the app on `?tvlink`, its one
  page with no engine; `?cast` runs a plate of its own when nothing opened it) showed the
  cause: the wall's page then painted 85 frames in three seconds and the wall presented
  none, because the wall presents once per refresh of its screen and GitHub's Mac has no
  screen, only a virtual display that is refreshed when something on it changes. The show
  had been the thing that changed, two to four times a second. The bar is not lowered and
  the library gets no fallback timer for a machine nobody projects from: the line keeps the
  show away (on a real Mac the show's share of the GPU is what moved the number: 60 a
  second alone, 26 to 34 beside it, bar 25) and changes a small patch of the app's window
  every frame, counted and printed, so the virtual display refreshes as a real one does.
  `scripts/desktop-metal.mjs` also joins the paths that start the Mac app's job on a pull
  request, which it was missing from. *Measured* on GitHub's Mac, the line's own print:
  before, `0 presents in 3.00 s (each stretch read: 0.0` ten times `) of 85 frames … 85
  replaced unseen`; after, `120 presents in 3.01 s (39.9/s; each stretch read: 39.9) of 174
  frames, 120 of them through MetalFX … 172 refreshes of its screen … its patch changing
  58.5 times a second`, 29 of 29 lines passed.
- **13.3-8.** **Shipped** 2026-11-29: NDI frames at the wall's size, not the rung's.
  `tapNdiFrame` sized its stage from the canvas, which the governor shrinks, so on
  GitHub's Mac VM a receiver got 768x576 from a 1024x768 window and would have seen the
  source change resolution mid-show. It now takes `wallPixelsOf(canvas)` (lib/platform.ts:
  the window at the screen's ratio, or the whole stage), and `npm run desktop`'s NDI line
  reads the wall from the window, not from the largest canvas; `npm run rungs` holds the
  wall's pixels still across every rung.
- ~~**13.3-9.** The frame read off the frame task~~ **Shipped** (#1172, 2026-12-05). The
  Mac app job's NDI line failed on six unrelated PRs on GitHub's Mac VM (0 to 2.3 frames a
  second against its 3). Measured in the line itself: the canvas's VideoFrame `copyTo`
  read the GPU back inside the frame task (501 of 507 ms a frame there), and the plate
  fell from 17.1 frames a second with NDI off to 2.6 with it on. On WebGPU the frame is now
  read the way the pad's picture is (`grabNdiFrame`, gpu/padGrab.ts: a pass into a stage
  texture at the wall's size (13.3-8), a copy into a buffer that maps when the GPU gets there), and the NDI line
  requires that road on the WebGPU engine and prints the plate's rate before and during the take.
  **Owed:** the rate on the owner's Air after it (17 to 24 a second before, against 30),
  under maclock; and whether the Live Show's and the TV's canvas reads (lib/liveFrame.ts,
  lib/tvFeed.ts) pay the same toll, which the live line's 189 ms a canvas frame suggests.
  *The Air's rate, measured 2026-12-05* (four runs alternating, under maclock, load about
  4.7): the NDI line passed all four, a receiver taking 26.3 and 26.0 a second before and
  29.0 and 28.7 after; 31 ms of each frame in the frame task before, 0 after; the GPU read
  itself 70 to 90 ms behind the frame, which is latency, not rate.
- ~~**13.3-9b.** GitHub's Mac VM stops timing NDI's frames~~ **Shipped** (2026-12-05, the
  owner's choice on the Air's numbers above). The VM's GPU process stalls on any readback
  (its plate 0 to 50 a second with NDI off), so its 3-a-second bar measured the VM and went
  red on unrelated PRs. On GitHub's own runners (`RUNNER_ENVIRONMENT` not `self-hosted`) the
  NDI line drops the rate and keeps the rest (the source, the size, a lit moving picture of
  at least two frames, the GPU road, the helper's sends, off); everywhere else it stays 25.
- ~~**13-native-5**~~ **Shipped** *(built 2026-11-29, PR #1178; the stream measured on the
  Air 2026-12-04: 600 s, landscape and portrait, 0 dropped, widest skew 0.044 s; the take's
  length fixed 2026-12-05, below)*: record and live stream. The bridge's `live` is the Electron preload's,
  member for member; the packets leave by the byte door (`cgframe://frame/live`) as records
  (`LiveWire.swift`), the RTMP client is `desktop/liveSession.js` unchanged in a Node
  helper of its own (`LiveHelper.swift`, `Resources/live.mjs`), the keys are in the login
  Keychain (`LiveKeys.swift`). `npm run macshell` (`scripts/macshell-live.mjs`): in the
  cloud, known packets through the real bridge, helper and client arrive byte for byte at
  a local RTMP server (90 of 90 frames each for two outputs, 140 of 140 sound packets),
  83 of 83; on a Mac, the real plate streamed from the app to a landscape and a portrait
  destination on Keychain keys, and a take recorded by the Record key, saved and played.
  `-- --live-seconds 600` is the ten-minute run. The take on the Air played, lit, and read
  0 s in the page and in ffprobe: MediaRecorder writes a WebM with no Duration (Chromium's
  does the same, N/A in ffprobe, Infinity in its player). `lib/webmDuration.ts` writes the
  length into the Info from the file's own block times when Record stops, before the file
  is saved or shown (`npm run takeduration`: 3.029 s for a 3 s Chromium take, every frame
  kept), on the desk, the phone and both Mac apps, which share the recorder.
- ~~**13-native-1f**~~ *(S)* **shipped**: the wall stayed empty on a screen with
  headroom. The Air's run of 2026-12-04 (main 8d56fd6d): Send to wall opened the
  projector, then "drawn  rgba16float" with no size, 596 frames drawn, 0 sent, 0
  presented. The HDR, P3 canvas (52-3, #1141, three hours after 1b) makes the stage's
  canvas half float for life on such a screen, and the copy refused every frame not in
  the wall's BGRA. Now a canvas in another format is drawn into a pooled `bgra8unorm`
  texture first (`src/lib/metalBgra.ts`, one full-screen pass of `textureLoad`), the
  same clamp at white an 8-bit canvas makes: while the wall is open the show is a cast
  and held SDR, so the half floats are the 8-bit picture's levels. `npm run hdrscreen`
  line 7 holds the bytes to the CPU's clamp texel by texel at two sizes; `npm run
  macshell` part 3b says the canvas's format and requires a half-float canvas's frames
  drawn into BGRA. Carrying the half floats to the wall is 13.8e.
- ~~**13-native-speed-3**~~ *(shipped 2026-12-09: measured on the MacBook Pro, M5 Max 40-core
  GPU, on power, 07:35 to 07:55 PST, the benches at 67db275)*. Per dispatch of the same chain:
  Metal serial 8.45 µs at 768² and 13.9 at 1024², Metal concurrent 8.69 and 14.1, WebKit 8.64
  and 14.1, Chromium 8.74 and 14.2: **all four within 3%**, and the concurrent encoder gains
  nothing. A dispatch costs about a third of the Air's, so the step is the kernels' own work,
  not the cost between them: the real step (`stages`, two runs each) is 11.7 to 12.1 ms at
  768² and 25.9 to 27.5 at 1024², of which advect dye, mix, surfaceHeight and carry heat are
  68% and 75%, WGSL work the portable fixes of V2 cut on every machine. The native app against
  Chromium on Classic (two runs each, alternating): GPU ms a step 4.97 against 4.65 at 512²,
  17.3 against 16.4 at 768², 37.8 against 35.8 at 1024² (5 to 7% dearer, inside the tenth),
  steps a second even, CPU lower in the native app (page and GPU processes 40% against 57% at
  512²). MetalFX on the M5 Max: 1080p to 4K 0.36 ms spatial, 1.92 temporal; 1440p to 4K 0.29
  and 2.01. So 13-native-10 is not built, and the projector at 4K is drawn at 1080p and
  brought up by MetalFX for under 2 ms.
- ~~**13-native-10**~~ *(not built: 13-native-speed-3 measured every door within 3% a
  dispatch on the M5 Max)*: the hottest kernels as Metal compute on a concurrent encoder.
  Comes back only if a later machine shows the cost between dispatches past about 15% of a
  step.

Order (dates a guess): 13-native-120 and 13-native-6a this week; 50c-7d onward and 50d (V1) then
13-native-6b and 13-native-6 to about 01-06; Gate B, the display clock and the soak to 01-13;
the go or no-go on 01-13; rehearsals 01-14 to 01-20. Gate A's rows keep first call on the
threads and the MacBook Pro: a Metal step that would hold Gate A waits.

Found on the way:
- **13-native-120** **shipped** 2026-12-10 (#1386, live 10:23 PM PST 12-09) *(S, Gate A, found 2026-12-09 by 13-native-speed-3)*: the native app's
  page draws at 60 frames a second on the MacBook Pro's 120 Hz screen where Chromium draws at
  120 (both runs at 512² and 768², the step rate even), so the laptop's own screen gets half
  the frames in the app the launch show plays in. The likeliest cause is WebKit's own
  preference for page updates near 60 a second (a Safari feature flag; a guess until it is
  read in the app); the window was also unfocused in those runs, which is to be ruled out
  first. Find whether the web view can be told to follow the display, with a line in
  `npm run macshell` reading frames a second on a 120 Hz screen; if it cannot, the laptop's
  120 comes with 13-native-7's display clock. The projector, at 60, is not affected.
  **Built 2026-12-09** (`mac/Sources/ChromaGlassNative/FollowDisplay.swift`): read in WebKit's
  source, the flag is `PreferPageRenderingUpdatesNear60FPSEnabled`, on by default everywhere but
  visionOS, with no setter of its own; it is turned off through WebKit's feature list
  (`+[WKPreferences _features]`, `_setEnabled:forFeature:`) before the show's web view is made,
  so the windows the page opens inherit it. WebKit bug 294338 (a public switch for embedders,
  open) has the same flag off giving about 120 in a WKWebView. The window's focus is not among
  WebKit's reasons for slowing a page, and `npm run macshell` now reads the rate both ways: the
  flag read back off, and the show's frames a second focused and with the app in the background,
  beside a bare web view at the engine's defaults, held to 80% of the screen's rate on a screen
  above 100 Hz (a note on the Air's 60 Hz). **Measured on the MacBook Pro 2026-12-10** (on mains,
  the 12-09 morning's bench, `~/cg-scratch/13-native-120/` there): the flag reads off; macshell's
  show 119 frames/s focused and 120 in the background, a bare web view at the engine's defaults
  61; the native app 60.0 → 120.1 frames/s at 512² and 60.0 → 133.5 at 768² (Chromium 120.0 and
  119.2 beside it). The background line read red that run though the rate was 120:
  `NSApp.deactivate()` left the app active, so the check now hands the front to Finder
  (`yieldActivation`, cooperative since macOS 14) before it reads. The same run found the RTMP
  listener's unheard 'error' throwing on a handshake hang-up and ending `npm run macshell` before
  its window lines; `scripts/rtmpListener.mjs` keeps such a failure in `failures` instead.
  bug 294338's other road (an `OffscreenCanvas` in a worker) was not needed.
- ~~**13-native-4**~~: updates and release. **Shipped 2026-12-11** (PR #1443): Sparkle 2.10.1
  under `desktop/updates.js`'s rules, in the core as `UpdateRules.swift` (never a restart, a
  window or a question on its own; nothing fetched while the show is on the projector or live,
  looked at again ten minutes later; one notification a version, quiet and none over a
  projector; found stays found offline; Install Updates Automatically off fetches nothing until
  a click; Restart to Update mid-show asks first; the assistant refused), held by
  `npm run macshell`'s 49 updater lines (scripts/macshell-updates.mjs, `updates` off its OWED)
  on the same scenarios as `npm run updates`. Sparkle's own scheduler off, its window only after
  a click and only when macOS needs a password. Packed by `scripts/macpack.mjs` as
  "ChromaGlass Native.app" (bundle id `art.chromaglass.native`, beside the Electron app) with
  Node 22.24.0, the server, the site and the stream's client inside (13-native-4a), Sparkle
  without its XPC services, Node with only V8's two entitlements, no `--check-eval` words in
  the binary; `--check` holds each and opens the app to see it serve its own site.
  `desktop.yml`'s `native` job: GitHub's macOS 26 runner for a pull request, the owner's Mac
  for main's runs by hand (the app is written against the macOS 27 SDK; GitHub's newest image
  has 26.5), signed, notarized, and "Publish ChromaGlass Native" releases `native-v<version>`
  without taking GitHub's "latest" (the Electron app's updater reads that one) and re-uploads
  the EdDSA-signed appcast to the fixed `native-feed` release. Found on the way:
- ~~**13-native-4a**~~ *(shipped with 13-native-4, 2026-12-11)*: what a packed app reads is already decided and
  waits for the packing to fill it: the server, the site and Node inside the app's
  Resources (`Launch.swift`), the stream's client beside the server (`desktop/liveSession.js`,
  `live.js`, `rtmp.js` in a `desktop/` folder next to `server/`, where `LiveHost.swift`
  looks), the build's own check key under `ChromaGlassCheckKey` in a
  real Info.plist that replaces the one written into the binary today, and the app's
  final bundle id in place of `art.chromaglass.native.dev`. From the review of the door
  (2026-11-28): the Node inside the app is signed with the hardened runtime and without
  the entitlements that let a loader variable or an unsigned library in; and the packed
  check tries the door on the real packed app (a forged key, a copied-out binary), which
  today is tried on the core and read in `Launch.swift`.
- ~~**13-native-1c**~~ *(M)* **shipped** (2026-12-12, thread "Cap how far the native show
  runs ahead of the GPU"): the show's GPU queue when GPU-bound. At 512² on the Air (26
  frames a second) a copy submitted after the frame's draw mapped ~205 ms later, that is,
  the queue held five or more frames of the show's own work. The draw gate now turns an
  offer down while two of the show's frames are unfinished on the GPU (lib/framesAhead.ts,
  `?ahead=N`, `npm run ahead`, a line in `npm run macshell` part 3b). Air, the app with the
  Metal wall at the plate's own 384²: deepest queue 11 → 2, the copy's map 37.2 → 22.6 ms,
  58-59 frames a second both ways. Pinned at 512²: map 285 → 102 ms, but see 13-native-1c-2.
  On by default in the native app only: in Chromium the cap starved the show (13-native-1c-3).
- **13-native-6a-2** Shipped 2026-12-12 *(M)*: one frame in flight held the app to every
  other refresh at 120 Hz (asked to drawn 11.7 ms against an 8.3 ms refresh), because the
  app asked for a frame only once the last was drawn and the helper waited on the GPU twice a
  frame. Now the helper submits the step and the draw back to back (`submitFrame`, the lab's
  `step` with `wait` false) and takes the next ask while the GPU runs this one, sending
  `drawn` from each frame's own completion; the app keeps two asked (`--in-flight`, 1 the
  control) over five surfaces and reports missed refreshes from the wall's repeats and the
  GPU's own time a frame. `npm run dawnplate` draws two in flight offscreen too (cloud, Mesa:
  4/4). The shared fence the item first named was not needed to lift the rate: it would take
  the CPU's round trip off paint to light, which is 13-native-6a-2b.
- ~~**13-native-6a-2a**~~ **shipped 2026-12-13** *(S, on the MacBook Pro)*: the rows 13-native-6a-2
  shipped without. `npm run dawnplate -- --app --grid G --size 1024 --seconds 20`, Classic, one
  step a frame, the built-in 120 Hz screen unlocked and awake, every row under the lock with no
  deploy on the Mac; "after" is main at 71d7ad3a (with #1488 and #1524), "before" 91c5bf5, the
  same `dawn.node` for both. Frames a second, missed refreshes a minute, the GPU's mean time a
  frame, the gap between frames (the before tree prints no missed count, so it is
  (vsyncs − presented) a minute, within 2% of the printed count on the after rows, and its GPU
  time is step + draw):

  | grid | before | after, 1 in flight | after, 2 in flight |
  |---|---|---|---|
  | 512² | 102.0 /s, ≈1239, 7.66 ms, 7.75 | 115.3, 276, 5.73, 7.30 | 118.9, 621, 6.35, 8.16 |
  | 768² | 33.6 and 26.9, ≈5363–5808, 25.0–30.1 | 31.0, 5324, 23.3, 26.4 | 36.1, 5020, 26.4, 49.4 |
  | 1024² | 18.2 and 17.3, ≈6360–6376, 50.2–56.4 | 11.6 and 12.7, 6487–6419, 65.7–69.3 | 14.2 and 13.2, 6331–6392, 67.8–71.4, gap 134–141 |

  Two frames in flight is worth 3% at 512² (115 → 119, the GPU's 6.4 ms under the 8.3 ms
  refresh, so 512² nearly reaches 120) and 16% at 768² (31.0 → 36.1); at 1024² a frame already
  takes about 70 ms of GPU, so a second one in flight adds 1–2 a second and doubles the gap
  between frames. 0 GPU errors in every row. Two findings became items: 13-native-6a-2c (1024²
  slower on main than before) and 13-native-6a-2d (512²'s missed count rises with two in
  flight). The rows, commands and pictures are in `~/cg-scratch/inflight-6a2a/` on the
  MacBook Pro.
  *Re-run 2026-12-13, GPU idle.* The owner had the app open on the laptop during the first
  rows, so every row was run again, each started only after ten seconds at 0% GPU, the
  three rows of a grid back to back (`~/cg-scratch/inflight-6a2a-rerun/`, `guard.log` says
  why it waited): frames a second, missed a minute, GPU ms a frame:

  | grid | before | after, 1 in flight | after, 2 in flight |
  |---|---|---|---|
  | 512² | 93.1, ≈1779, 7.71 | 116.1, 225, 5.69 | 119.6, 138, 5.53 |
  | 768² | 34.4, ≈5309, 24.47 | 28.3, 5486, 25.82 | 39.6, 4811, 24.20 |
  | 1024² | 18.6, ≈6295, 49.58 | 13.2, 6392, 67.74 | 16.5, 6191, 58.37, gap 113 |

  With the GPU its own, two in flight is worth 3% at 512², 40% at 768² (28.3 → 39.6, ahead of
  before's 34.4) and 25% at 1024². 1024² is still slower than before at both settings (18.6
  against 13.2 and 16.5): 13-native-6a-2c's carry. 512²'s missed count falls with two in
  flight (225 → 138), which settles 13-native-6a-2d.
- ~~**13-native-6a-2c**~~ **shipped 2026-12-13** *(S, on the MacBook Pro; the fix is 47p-7c-2w-d-3g)*:
  something between 91c5bf5 and 71d7ad3a made the 1024² grid's GPU work about 30% heavier
  on the Dawn plate (50–56 ms a frame before, 66–71 after, 17–18 frames a second down to
  12–14), while 512² got faster. It is 06f664d (#1509, 47p-7c-2w-d), the thin gap's most
  carry substeps grown with the grid: 33 on every grid before, 89 on 1024². Found on the
  cloud, not by a bisect on the laptop: the helper's own Classic (dawnplate-entry's
  openClassic, one step a frame) stepped on Dawn over Mesa's software Vulkan, its carry plan
  read back every step (`readCarry`, a scratch probe). At f5ee65d, the commit before, every
  1024² step's fastest face asked 17, 50, 64, 65, 61 cells a step and every step ran the
  cap's 33 substeps (`capped` rising by one a step); at 06f664d the same faces (16, 40,
  66, 74, 61) and from the third step every step ran 89, the step 14 s → 31–38 s on the
  software GPU. 512² asks 3 to 6 cells a step (13 substeps at most, under either cap), which
  is why it did not slow. So the change is right (the carry takes the substeps the
  Courant–Friedrichs–Lewy condition asks for) and what it carries is not: those faces flip
  sign step to step and grow, the oil tension's pull at 1024² (oilTension 0 reads 0 cells a
  step). That is 47p-7c-2w-d-3g. The live app's governor does not open 1024² (its top rung
  is 768²), so this is the Dawn plate's 1024² row and the rungs above 768² to come.
- ~~**13-native-6a-2d**~~ **shipped 2026-12-13** *(S)*: at 512² two frames in flight showed more
  frames a second (115.3 → 118.9) but more missed refreshes (276 → 621 a minute). It was the
  measuring, not the plate: the owner had the ChromaGlass app open on the same laptop during
  those rows, sharing its GPU. Re-run the same day with every row started only after ten
  seconds at 0% GPU (`ioreg` IOAccelerator "Device Utilization %", no ChromaGlass, Electron,
  Chromium or Safari process busy): 512² one in flight 116.1 a second, 225 missed a minute,
  two in flight 119.6 and 138. Two in flight now misses fewer, as it should. The idle rows
  are in 13-native-6a-2a's archive entry.
- **13-native-6b-5** — **Shipped** 2026-12-17, #1672 (`docs/plan/log/2026-12/17-native-6b-5-helper-look.md`). *(M, with 13-native-6b)*: the helper's step takes the look as the
  app does. 6b-1's lane steps the lab's solver with the eleven liquid settings `classicdish`
  steps a look with (`stepOver`); the app derives its step in `FluidSimulation.deriveStep`,
  which reads more (the music's cords, the slosh, the magnet, the back layer). And the desk
  the helper keeps (the layer in hand, whether the show runs) is read by nothing until the
  engine's frame loop (`src/engine/frame/loop.ts`) runs in the helper in place of the lab:
  then a setting the step reads only there, and the desk, reach the Metal plate too. Also
  the look's own dish: `open` lays Classic's whatever the settings, until `command`'s
  `applyPreset` is served.
  - 2026-12-17, #1679: answered on Metal, nothing to fix. Log and machine state are kept on the   MacBook Pro in `~/cg-scratch/13-native-6b-5-mbp/`. The adapter line names the driver, not the   GPU; a later helper line could print `adapter.info.device` so readings name their chip.
  - 2026-12-17, #1684: its needs entry is replaced by 6b-6's: the same command now reads the   app's engine, so the Metal reading is of 6b-6.
- **13-native-6b-6** — **Shipped** 2026-12-17, #1684 (`docs/plan/log/2026-12/17-native-6b-6-helper-loop.md`). (M, open, with 13-native-6b): run the engine's frame loop
  (`src/engine/frame/loop.ts`, `makeLoop`) in the helper in place of 6b-5's step. What the
  helper's step still skips, each a shortcut until then: the cords (the page sends settings
  already folded), the magnet and the hands, the bubbles, the music, the dish's turning, the
  rings, evolve, the back layer, the phrase and the pace (`paceMul` stays at neutral); a look
  lands as a fresh dish with no phase or glide.

- **13-native-6b-7** — **Shipped** 2026-12-17, #1688 (`docs/plan/log/2026-12/17-native-6b-7-page-on-helper.md`). (M, open, with 13-native-6b): the Mac app drives only 6a's frame lane;
  nothing but `npm run enginehelper` sends the engine lane its `open`. Wire `DawnPlate.swift`
  to open the engine lane with the page's settings and forward the page's messages to it.

- **13-train-1** — **Shipped** 2026-12-18, #1692 (`docs/plan/log/2026-12/18-release-train.md`). *(S)* Mac releases can wait in drafts (`hold_feed`) until a smoke run passes,
  then go live with `promote=<version>`; promoting a live version again is the rollback.

- **13-train-5** — **Shipped** 2026-12-18, #1699 (`docs/plan/log/2026-12/18-web-channels-13-train-5.md`). (S) Two web channels on chromaglass.art: every merge publishes to /latest/,
  the root (Stable) moves only by a `promote=<sha>` run of `deploy.yml`, made by the release train
  after its review; rollback is a promote of an older sha.
  - 2026-12-18, #1699: both deploy jobs share one concurrency group, and GitHub cancels a waiting run   when a newer one queues, so a promote that waits behind a deploy is cancelled if another merge   lands meanwhile. The release train's promote step reads the run's result and runs it again   when it was cancelled. Only the merge that adds `scripts/channelbuild.sh` may make itself Stable   when the root has no `version.json`; any later deploy stops there and a promote sets Stable.
  - 2026-12-18, #1699: a promote refuses a commit from before this change (its tree lacks   `scripts/channelbuild.sh`): that build's service worker would delete every cache but its own and   answer for /latest/. A phone that already has the old root worker gets the new one on its next   visit and is right from then on.
- **13-native-6b-8** — **Shipped** 2026-12-18, #1694 (`docs/plan/log/2026-12/18-native-6b-8-drop-6b5-step.md`). (S, open): once the MacBook Pro reads 6b-6 green, delete 6b-5's `openLook`,
  `stepApp`, `camOf` and `takeLane` from `dawnplate-entry.ts` and the host's 6b-5 path.
- **13.3-7.** — **Shipped** 2026-12-19, #1816 (`docs/plan/log/2026-12/19-gate-a-ndi-stereo-rows-23-26.md`). NDI Out in the native Mac app (13-native): its bridge has no `ndi`
  member yet (`npm run macshell` lists it as owed). The native app can hold libndi
  itself in Swift and take the plate from its own Metal texture, with no page readback
  (which also closes 13.3-1's frame-rate gap). Its Show menu has no NDI items either
  (NDI® Out (Pro), About NDI®, the trademark line under them, the About box's NDI
  line): written down as owed to this item in `scripts/macshell-host.mjs`
  (`MENU_OWED`), which is red for any other item the Electron menu has and the native
  one lacks.
4. ~~**Control, written up**~~ **Shipped** (2026-10-31): `docs/osc.md`, every address with a starter Resolume map and a TouchDesigner script (`docs/osc/chromaglass_touchdesigner.py`), held to the code by `npm run rig`. Story in `docs/plan-shipped.md` §13.4. The maps tried in Resolume and TouchDesigner, the owner's sitting in `docs/judging.md` §93: not judged, taken as shipped 2026-11-29 (54h-2).
  - 2026-12-19, #1818: on a packed app the MBP reading no longer needs `CHROMAGLASS_LIBNDI`.
  - 2026-12-19, #1816: NdiHost, ShowHost, ShowWindow and AppDelegate are AppKit and were reviewed by eye   only; the native job in CI is their first compile. Mac readings: `needs/13.3-7-ndi-native-mbp.md`,   `needs/13-native-3b-stereo-take-mbp.md`.
- **13.3-7b** — **Shipped** 2026-12-19, #1818 (`docs/plan/log/2026-12/19-gate-a-ndi-pack-licence-door.md`). (S, open): `scripts/macpack.mjs` must put libndi into the native app's
  `Resources/ndi`, as desktop.yml does for Electron (`desktop/fetch-ndi.mjs`); until then the
  packed native app finds it only where NDI Tools installed it.
- **13-native-2f** — **Shipped** 2026-12-19, #1801 (`docs/plan/log/2026-12/19-gate-a-windows-13-native-2c-2f.md`). *(S)*: on a panel with a notch, macOS's full screen stops below the
  camera housing (measured on the owner's Air, 2026-11-29: a 1470×923 window on a
  1470×956 panel). The show's screen filled that way (one screen, "Make it full screen")
  is then read as not filled by the page's rule (`readWindowFullscreen`, CastDisplay's
  hint: the window against `screen.height`), so the laptop's chip and the wall's hint
  stay up over a filled window. Either the page's rule allows the notch
  (`screen.availHeight` is the panel below it) or the app puts the page itself in full
  screen there.
  - 2026-12-19, #1801: the app's line, "\"Make it full screen\" on the wall: macOS's full screen   below a notch, the wall's hint reads it as filled", is owed on a notched Mac   (docs/plan/needs/13-native-2f-mac.md); the rule itself is proven in the core.
- **13-native-4d-1** — **Shipped** 2026-12-19, #1814 (`docs/plan/log/2026-12/19-gate-a-host-log-rows-32-6.md`). (S, shipped here): the packed native app's version, icon, no debugger,
  entitlements, network off and host-log lines in `macpack.mjs --check`.

- **13-native-4d-2** — **Shipped** 2026-12-19, #1818 (`docs/plan/log/2026-12/19-gate-a-ndi-pack-licence-door.md`). (S, open): the rest of 13-native-4d, the licence door tried on the real
  packed app (a forged key, a binary copied out of its bundle) and the page's own lines under
  WebKit with the network off (a page that reaches out, not only the helper).
  - 2026-12-19, #1818: the page's own lines under WebKit with the network off (the page, not   only the helper, must not reach out) stay an owner's-Mac reading in the needs file.
  - 2026-12-19, #1816: not taken in this batch: still open as 19-gate-a-host-log-rows-32-6 says.

- **13-native-6c** — **Shipped** 2026-12-19, #1812 (`docs/plan/log/2026-12/19-13-native-6c-page-stops-plate.md`). (M, shipped by this entry): the wall. While Plate Drawn by Metal is on, the
  page does none of a plate's work of its own. Named in the Metal week's lane brief and
  13-native-6b-14's entry, with no row of its own until now.

- **13-native-6c-2** — **Shipped** 2026-12-19, #1815 (`docs/plan/log/2026-12/19-13-native-6c-2-preview-plate-on-metal.md`). (M, open): the Design desk's Preview (the draft plate) still mounts the
  page's own WebGPU engine with Metal on, an opaque second plate in a box over the Metal
  layer, and the one place the page still asks for a GPU there. It wants its own helper
  plate, or a view of the wall's.

- **13-native-7** — **Shipped** 2026-12-19, #1789 (`docs/plan/log/2026-12/19-dawn-plate-display-clock.md`).: projectors on each display's clock (`CAMetalDisplayLink`), EDR and P3 out.

- **13-native-6b-4** — **Shipped** 2026-12-19, #1793 (`docs/plan/log/2026-12/19-hands-ear-to-helper.md`). *(S, Mac)*: the touch screen's and trackpad's fingers start in Swift
  (Fingers.swift): send them to the helper as `hands` on the `app` port directly, and to
  the page only for the desks, instead of through the page and back.
- 2026-12-17, #1672: the Metal reading of the new lines waits on the MacBook Pro   (docs/plan/needs/13-native-6b-5-enginehelper-mbp.md).
- 2026-12-17, #1698: the Metal reading of the new lines waits on the MacBook Pro   (docs/plan/needs/13-native-6b-5-enginehelper-mbp.md).
  - 2026-12-19, #1815: the touch screen's fingers now choose a helper: the Preview's while   its engine is open or its open is held for the box, the wall's otherwise.
  - 2026-12-19, #1793: Swift is not built in the cloud; `Fingers.swift` and `ShowWindow.swift` build on the MacBook Pro's run in the needs file. Where the finger lands on the picture (L1's Metal plate drawn on the XDR) is the same reading.
- **13-native-6b-9** — **Shipped** 2026-12-19, #1772 (`docs/plan/log/2026-12/19-metal-helper-grab-hdr.md`). (S, open): the helper's surfaces are 8-bit; the app's HDR plate format
  (rgba16float on the XDR) is not yet asked of the helper.
  - 2026-12-19, #1772: the Swift, C++ and Objective-C++ halves do not build in the cloud: the MBP reading is   `docs/plan/needs/13-native-6b-9-10-grab-hdr-mbp.md`.

- **13-native-6b-10** — **Shipped** 2026-12-19, #1772 (`docs/plan/log/2026-12/19-metal-helper-grab-hdr.md`). (S, open): an IOSurface imported by the helper has no COPY_SRC, so the
  engine's `grabFrame` (the record button, the snapshot) cannot read it; read through a copy.
  - 2026-12-19, #1772: the facade's branch for a grab asked mid-frame on an unreadable surface is   defensive; the check's grabs arrive between frames, so it is not exercised. A grab never   draws into a surface, readable or not: it comes from a promise, outside the helper's frame.

- **13-native-6b-11** — **Shipped** 2026-12-19, #1772 (`docs/plan/log/2026-12/19-metal-helper-reopen-lost-device.md`). (S, open): a lost device remounts the engine on a fresh device, but the
  imported surfaces belong to the old one; the helper must import them again.
  - 2026-12-19, #1772: same needs file; on Metal the import is IOSurface's, so the reimport is the   part llvmpipe cannot show.

- **13-native-6b-13** — **Shipped** 2026-12-19, #1772 (`docs/plan/log/2026-12/19-metal-helper-reopen-lost-device.md`). (S, open, with 13-native-6b): the page plate opens again when it is
  rebuilt (a reload, a GPU-loss retry that remounts); the helper takes one `open` a run, so
  the app refuses a second with a `fault` the page logs. Let the helper close its engine and
  open a new one on the same surfaces.
  - 2026-12-19, #1772: built and run on the MacBook Pro is in docs/plan/needs (the Swift edits do   not build in the cloud): a page reload in page mode, and the two enginehelper cases on Metal.

- **13-native-6b-14** — **Shipped** 2026-12-19, #1795 (`docs/plan/log/2026-12/19-13-native-6b-14-under-page.md`). (S, open): in page mode the Dawn window is its own square window beside
  the page's (blank) canvas; the page's pointer samples are the page canvas's box, not the
  helper's square. Put the helper's surfaces where the page's canvas is (the IOSurface under
  the web view, 13-native-6c's wall) so the hands land where they are drawn.

- **13-native-6b-14d** — **Shipped** 2026-12-19, #1806 (`docs/plan/log/2026-12/19-13-native-6b-14d-pack-helper.md`). (M, open): pack the Dawn helper and dawn.node in the signed app, so View →
  Plate Drawn by Metal reaches the packed build the soak and the owner's set use.

- **13-native-6b-14g** — **Shipped** 2026-12-19, #1817 (`docs/plan/log/2026-12/19-13-native-6g-metal-default.md`). (S, open): `macpack --check` launches the packed app with a fresh
  `CHROMAGLASS_USER_DATA` but the app's defaults are shared, so on a Mac where the owner turned
  Plate Drawn by Metal on, the release check plays through the helper, and a helper failure
  there turns the owner's choice off. Give check launches a defaults suite of their own.

- **13-native-6b-15** — **Shipped** 2026-12-19, #1793 (`docs/plan/log/2026-12/19-hands-ear-to-helper.md`). (S, open): the ear crosses as `ear` messages at sixty a second, not the
  worklet's port (a port cannot cross); measure what the hop costs against the worker's port
  (with 13-native-6b-2's hop timing).

- **13-native-6b-16** — **Shipped** 2026-12-19, #1805 (`docs/plan/log/2026-12/19-metal-helper-cloud-flakes.md`). (S, open): `npm run enginehelper` on Mesa's software Vulkan fails one line
  in about half the runs, on main as on this branch: Speed ×5 once read 41.15× (the bare run's
  dt halved, 0.00118 → 0.00059), the control once 1.86 levels (bar 0.5), and 6b-12's stray
  SPIR-V line once failed the no-fault line. Find what in the pace's real dt makes two bare runs
  differ there and pin it, or read those lines against a twin run.
  - 2026-12-19, #1795: `npm run enginehelper` on software Vulkan still fails one line in about   half the runs; the new size run goes first and reads no timing.

- **13-native-6b-19** — **Shipped** 2026-12-19, #1791 (`docs/plan/log/2026-12/19-metal-p3-metalfx.md`). (S, open): the helper's HDR plate is told its format but not the
  display's primaries; the XDR is P3 and the web app's `(color-gamut: p3)` is not answered.

- **13-native-6b-20** — **Shipped** 2026-12-19, #1790 (`docs/plan/log/2026-12/19-metal-surface-record.md`). (S, open): the native app's Record and snapshot still read the wall's
  surface; route them through the helper's `grab` (this PR's lane) so they get the engine's frame.

- **13-native-6b-21** — **Shipped** 2026-12-19, #1791 (`docs/plan/log/2026-12/19-metal-p3-metalfx.md`). (S, open): with the wall's layer extended-range, MetalFX is skipped (it is
  set up for BGRA) and the frame is enlarged bilinear; the wall's `snapshot` stays 8-bit,
  clipping past white.
  - 2026-12-19, #1791: MetalFX's HDR mode clamps values below 0; a plate drawn in the layer's   own primaries has none, but an sRGB plate on a P3-tagged layer would, so the wall and the   engine are kept on one gamut.

- **13-native-6b-17** — **Shipped** 2026-12-19, #1805 (`docs/plan/log/2026-12/19-metal-helper-cloud-flakes.md`). (S, open): on a lost device the engine's frame loop draws once more before it
  remounts and throws `Cannot read properties of null (reading 'createView')` (the stage's target is
  gone); it logs "a frame threw (1 in a row)" and carries on. Harmless, but the stage could skip a
  frame on a lost device rather than throw (src/gpu, not this lane's files).

- **13-native-6b-18** — **Shipped** 2026-12-19, #1805 (`docs/plan/log/2026-12/19-metal-helper-cloud-flakes.md`). (S, open): `npm run enginehelper`'s Speed ×5 line reads the bare run's dt,
  which software Vulkan ramps when frames are slow: with another check running beside it the bare dt
  doubled (0.00118 against 0.00059) and the ratio halved. It passes alone; in a cloud session run it
  alone, or make the line read the step's dt against its own run's rather than the bare one's.
- **13-native-9** — **Shipped** 2026-12-19, #1790 (`docs/plan/log/2026-12/19-metal-surface-record.md`). *(M, after 13-native-6)*: Record and the stream encoded by the Mac's own
  video encoder (VideoToolbox through AVFoundation) from the surface, in place of the page's
  MediaRecorder: a take with its length and its cues written by the system (13-native-5's
  WebM had neither), and the encoder off the show's frame.

- **13-native-3a** — **Shipped** 2026-12-19, #1807 (`docs/plan/log/2026-12/19-gate-a-page-rows-11-14-31.md`). *(S)*: the app cannot know whether macOS let it hear the system's
  sound: a tap that was refused runs and delivers silence. The page should say so when the
  System audio source has heard nothing at all for some seconds ("allow ChromaGlass under
  System Audio Recording Only"), from the tap's own count (`SystemSound.stats`), which
  needs a bridge member in both hosts.
  - 2026-12-19, #1807: the page side and the bridge member are in; the reading with the app   truly refused is a Mac's (`docs/plan/needs/13-native-3a-mac.md`). An ask the   app fails to answer leaves the page as it is and is asked again ten seconds on; an answer   of nothing (the Electron app) ends the asking.

- **13-native-3b** — **Shipped** 2026-12-19, #1816 (`docs/plan/log/2026-12/19-gate-a-ndi-stereo-rows-23-26.md`). *(S, with 13-native-5)*: the tap is folded to one channel on its way to
  the page, which is all the ear needs; the recorder is given the same stream and wants
  both channels.
- **13-native-3d** — **Shipped** 2026-12-19, #1807 (`docs/plan/log/2026-12/19-gate-a-page-rows-11-14-31.md`). *(S, with 13-native-handover)*: a port's id is CoreMIDI's unique id
  here and Chromium's own hash in the Electron app, so the input and output a performer
  chose in one app are not chosen in the other. At the hand-over, find the saved port by
  its name once.
  - 2026-12-19, #1807: found by name in whichever app opens second, not only at the hand-over.   The reading with a real controller across the two apps is a Mac's   (`docs/plan/needs/13-native-3d-mac.md`) and comes after the hand-over rows.
- **13-native-4d-3** — **Shipped** 2026-12-20, #1838 (`docs/plan/log/2026-12/20-libndi-door.md`). (S, open): `CHROMAGLASS_LIBNDI` is not on LicenceDoor's never-packed list,
  so a packed app loads whatever dylib its environment names, ahead of its own signed copy.
  Library validation refuses one of another team on a Developer ID build, but an ad hoc pack has
  no validation. Drop it when packed (or check the team before dlopen), as `NODE_*` and `DYLD_*` are.
  - 2026-12-20, #1838: done in code and checked in a cloud session with Swift; the packed, signed app's door line naming the variable waits on a Mac (`docs/plan/needs/13-native-4d-3-mac.md`).

- **13-native-6c-8** — **Shipped** 2026-12-20, #1840 (`docs/plan/log/2026-12/20-plate-falls-back.md`). (S, open): the Preview's helper ending is not told to the page and the
  helper is not made again in that launch, so a Preview after it shows the wall's plate
  through the clear box. What this PR does at that end: the helper is given no more lines,
  its layer is put away and the sheet over the wall's plate comes off, and a line written in
  the moment before the app hears of the end is a throwing write whose error is dropped (the
  old write raised an exception nothing caught, which would have ended the app and the wall
  with it; the wall's own helper had the same write and has the same fix). Remake it at the
  next `open`, and say so in the Preview once.
  - 2026-12-20, #1840: done in code: told and remade at the next open.

- **13-native-6b-3b** — **Shipped** 2026-12-19, #1800 (`docs/plan/log/2026-12/19-13-native-6b-3b-desk-film.md`). (M, open): the desk's film (its file and its transport: play, pause, seek, rate) drives
  `FilmFrames` in the app, not only the `--film` harness flag (L1, after 6c). Until it lands the
  harness's `--film` mode holds back the page's own `film` lines (their `kind: none` would close the
  frames); once it lands, the page's line is the one that decides.
- **13-native-6b-14b** — **Shipped** 2026-12-20, #1840 (`docs/plan/log/2026-12/20-plate-falls-back.md`). (S, open): a move to a screen of another backing scale re-sizes only the
  drawable; the helper's engine keeps the old dpr until the canvas's box changes.
  - 2026-12-20, #1840: done in code; the dpr the helper hears after a drag wants the Mac's   reading in the needs file.

- **13-native-6b-14e** — **Shipped** 2026-12-20, #1840 (`docs/plan/log/2026-12/20-plate-falls-back.md`). (S, open): with the switch on, a helper that fails to open shows the
  debug app's fail dialog; it should fall back to the page's own plate.
  - 2026-12-19, #1806: partly: in a packed app with the switch chosen, a helper that will not   open, or ends with an error, turns the choice off (`PlateByMetalChoice.refuse`, logged) and   the page draws its own plate; the debug app started with `--dawn-plate` still shows its fail   dialog. What the owner sees when it happens (a note on the page) is still open.
  - 2026-12-19, #1817: unchanged in what the performer sees. A helper that ends in the middle   of a set still leaves that launch without a plate (the page's engine was given away at its   first open); with the default on, that is now the first thing a failing build shows, so the   note on the page and a plate taken back in the same launch matter more than they did.
  - 2026-12-20, #1840: done in code for the mid-set end; the next launch's refusal (#1806) is   unchanged. The debug app's `--dawn-plate` fail dialog is kept on purpose (a measuring run).

- **13-native-7** — **Shipped** 2026-12-19, #1789 (`docs/plan/log/2026-12/19-dawn-plate-display-clock.md`). and **13-native-8** follow 13-native-6 at once rather than after the launch
  (the display's clock at 120 Hz on the laptop and 60 on the projector, EDR and P3 with 13.8e;
  Syphon and NDI from the surface; 13.3-7 already takes the Metal wall's frames).
  - 2026-12-19, #1800: Since DawnPlate's tick runs on its `frames` queue (PR 1789), the follower is that   queue's: `filmPlay` hears through `frames.sync`, and `PickedFiles` takes a lock because the open   panel fills it on main while tick reads it on `frames`.
- **13-native-2c** — **Shipped** 2026-12-21, #1852 (`docs/plan/log/2026-12/21-air-readings.md`). *(S)*: a show window minimised to the Dock stops drawing in this web
  engine whatever it is told (a page not on any screen is stopped, as in a browser);
  `npm run macshell` writes the reading beside a bare web view and judges only the
  covered case. The wall should carry on through the projector's own frames
  (LiquidVisualizer's `askFrame`); prove it with a real cast open (a receiver page on the
  projector window, the show minimised, the wall's frame count rising), not by reading.
  - 2026-12-19, #1801: the check is written (`judgeWindows`, "minimised with a cast open: the wall   carries on …"); it stays open until a Mac run of `npm run macshell` reads it ok   (docs/plan/needs/13-native-2c-mac.md).
  - 2026-12-19, #1822: the check is written (`judgeWindows`, "minimised with a cast open: the wall   carries on …"); it stays open until a Mac run of `npm run macshell` reads it ok   (docs/plan/needs/13-native-2c-mac.md).
- **13-native-6c-5** — **Shipped** 2026-12-21, #1844 (`docs/plan/log/2026-12/21-13-native-6c-5-6-6b-3c-worker-leftovers.md`). (S, open): the thread under the door still posts the small words the
  door drops (`resize`, `frame`, `calls`, `visibility`, `license`), one JSON test each. Free
  beside what this item stopped, but they are a plate's work too.

- **13-native-6c-6** — **Shipped** 2026-12-21, #1844 (`docs/plan/log/2026-12/21-13-native-6c-5-6-6b-3c-worker-leftovers.md`). (S, open): under `?engine=worker` in a browser the page's early GPU ask
  may be wasted the same way (the worker asks for its own device). Not measured here.
  - 2026-12-21, #1844: Whether the page's early ask warmed Chromium's GPU for the worker's own   device on a cold start is not measured: `npm run startup` has no worker address, and the   software GPU in a cloud session cannot show it. If a cold `?engine=worker` start on the   Mac shows the worker's device arriving later than the page's used to, put the early ask   back for that address and measure both.
- **13-native-6b-3c** — **Shipped** 2026-12-21, #1844 (`docs/plan/log/2026-12/21-13-native-6c-5-6-6b-3c-worker-leftovers.md`). (S, open): a film frame makes one small picture object per frame on the worker; pool it if
  the frame-loop rule's per-frame audit flags it.
- **13-native-6b-17b** — **Shipped** 2026-12-20, #1832 (`docs/plan/log/2026-12/20-lost-device-control.md`). (S, open): the lost-device line has no reachable control for "a frame threw",
  because the helper's canvas stand-in no longer answers null. A control would be an opt-in switch in
  `dawnplate-app.ts` that restores the old null-outside-a-frame answer, run once against the old stage
  (expect an episode) and once against this one (expect none, `skipped` at least 1), with `stage.skipped`
  in the app report.

- **13-native-6b-14i** — **Shipped** 2026-12-21, #1868 (`docs/plan/log/2026-12/21-engine-swap-in-place.md`). (S, open): the take-back reloads the page, which restarts the page's
  session state (the set's place, an open desk). A swap without a reload needs the page to
  change engines after its first open, in `src/engine/start.ts`; wait for #1832 there.
  - 2026-12-21, #1868: the plan's pointer was wrong: `src/engine/start.ts` never reads the   Mac door; the engine is chosen once in `LiquidVisualizer` at mount (`engineInWorker`, then   `makeWorkerPlate` or `mountEngine`), so the swap is a remount there, not a change to the   start. The MacBook Pro reading is owed: `docs/plan/needs/13-native-6b-14i-mbp.md`.
- **13.7b-hostfirst** — **Shipped** 2026-12-22, #1937 (`docs/plan/log/2026-12/22-13-7b-hostfirst.md`). (found filming 13.7b-film, in 13.7a's server on #694): the show
  server follows the first bridge instance that says hello and ignores every other
  until that one says bye or goes quiet. A playing Live never goes quiet (hello once a
  second), so a second instance (the self-test host, a second DAW, a second track) is
  dropped without a word. Show which instance is followed in the More sheet's bridge
  row and give a way to switch to another one, on the desk and the phone.
  - 2026-12-22, #1937: check owed (`docs/plan/needs/13-7b-hostfirst-check.md`) for `daw.instances` listing a second live instance while ignoring its slots, `daw-follow` switching the followed instance (forwarding the new instance's slots and resending slot names to it), and non-display sockets being refused `daw-follow`.
  - 2026-12-22, #1976: Its need file is deleted: its lines are in `scripts/dawbridge.mjs`.
- **13-native-6b-23** — **Shipped** 2026-12-22, #1937 (`docs/plan/log/2026-12/22-bead-list-binding.md`). (S, open): on every page-engine run the WebGPU device reports `[Buffer "bead
  list"] bound with size 16, requires at least 96 bytes` for the bead-rings compute pipeline and the
  display pipeline, and the frame's command buffer is then invalid. The buffer is the `Grown` 'bead list'
  in `src/gpu/beadMask.ts`; the plate binds one empty bead (`blankBeads` in `plate.ts`) that is smaller
  than the shader's struct. Size the empty binding to the struct and add a check that fails on any
  validation error in a page-engine run.

- **13-native-film-1** — **Shipped** 2026-12-23, #1989 (`docs/plan/log/2026-12/23-native-film.md`). (M, Claude, open): a harness that films a look in the native app on the MacBook Pro (open a
  look and seed, start an engine-side take, collect the file, `npm run watch` it), so owner's-eyes
  and release-train before/after films and `film`'s pacing columns come from the launch app.
  - 2026-12-23, #1989: No phone version: this is a Mac filming tool; the phone has no native take.
- **13-native-6b-3e** — **Shipped** 2026-12-23, #2046 (`docs/plan/log/2026-12/23-film-camera-window-metal.md`). (M, open): camera (AVCaptureSession) and a window (ScreenCaptureKit) as IOSurface sources by
  the same picture message.
- **13-native-6b-3f.** — **Shipped** 2026-12-23, #2046 (`docs/plan/log/2026-12/23-film-camera-window-metal.md`). A film dropped on the page (drag and drop into the WKWebView) carries no
  path, so `PickedFiles` cannot find it and the Metal plate shows no film (counted as `unfound`;
  the helper is told the film is off, so no stale frame stays).
  Fix: catch the drop in Swift (the web view's drag destination) and register its URL like the open
  panel does.
- **13-native-6b-3g.** — **Shipped** 2026-12-23, #2046 (`docs/plan/log/2026-12/23-film-camera-window-metal.md`). A camera or a shared window as the film has no file: the Metal plate shows
  no film for them (the helper is told the film is off). They need a capture path in Swift (AVCaptureSession / ScreenCaptureKit) that
  names IOSurfaces the same way.
- **13-native-6b-3h.** — **Shipped** 2026-12-23, #2046 (`docs/plan/log/2026-12/23-film-camera-window-metal.md`). AVPlayer opening a served film at `http://localhost` may be refused by App
  Transport Security: `mac/` declares no `NSAppTransportSecurity` today. If the MacBook Pro reading
  shows `unfound 0` but no frames for a served film, add `NSAllowsLocalNetworking`.
- **13-native-6b-3i.** — **Shipped** 2026-12-23, #2046 (`docs/plan/log/2026-12/23-film-camera-window-metal.md`). After the helper's engine reopens while the film is paused, the decoder has
  no new pixel buffer to hand over, so the new engine shows no film frame until play resumes. Fix:
  have `FilmFrames` re-send its last frame's surface to a new engine (or copy the current item's
  frame on ready).
- **13-native-6g-3** — **Shipped** 2026-12-23, #2045 (`docs/plan/log/2026-12/23-projector-mac-checks.md`). (S, open): View → Projector Drawn by Metal (`MetalProjectorChoice`) is
  still one Bool in the shared defaults, with the same trap 13-native-6b-14g had. Keep it in
  show.json through a rule like `PlateChoice`.

- **13-native-6g-4** — **Shipped** 2026-12-23, #2045 (`docs/plan/log/2026-12/23-projector-mac-checks.md`). (S, open): the build name a refusal is kept under is the app's version
  and build number, or for a debug build the time its binary was written. A release rebuilt
  with the same number (a re-run of the signed job) is the same build to the rule, so a
  refusal kept by the first holds for the second. Say whether that ever happens on the
  release train; if it does, name the build by its binary's hash.
- **13-native-9b** — **Shipped** 2026-12-23, #2041 (`docs/plan/log/2026-12/23-13-native-9b-metal-record-sound.md`). (S, open): the page's Record and snapshot post `record`/`still` on the door
  when View → Plate Drawn by Metal is on (needs L1's switch).

- **13-native-9c** — **Shipped** 2026-12-24, #2065 (`docs/plan/log/2026-12/24-13-native-9c-surface-stream.md`). (M, open): the RTMPS stream (54n-A row 24) rides this encoder: a second
  output fed from the same compressed samples.
  - 2026-12-23, #2041: (the RTMPS stream from the app's surfaces) and **9d** (the HLG take's white   against the grab) stay open; the stream still encodes the page's canvas, which under the   Metal plate is empty. Until 9c lands the rehearsal's stream needs the page's plate.
  - 2026-12-23, #2061: the stream still encodes in the page; riding the surface encoder is open.

- **13-native-9c-sound** — **Shipped** 2026-12-23, #2061 (`docs/plan/log/2026-12/23-13-native-9c-sound.md`). (S, Claude, shipped here) The native app's stream carries its sound:
  the worklet reader in `src/lib/liveAudioRead.ts` where WebKit has no audio track processor,
  and the silent-sound word on the Live Show panel, the On air pill and the phone's live chip.

- **13-native-3a-3** — **Shipped** 2026-12-23, #2045 (`docs/plan/log/2026-12/23-projector-mac-checks.md`). (S, open): **A button on the notice that opens the settings pane.** The
  notice names the pane (Privacy & Security, System Audio Recording Only) in words. A bridge
  member that opens it would save the hunt; whether a refused tap needs the source chosen
  again after the switch is turned on is part of the Mac reading in
  `docs/plan/needs/13-native-3a-mac.md`.
- **13-native-3e** — **Shipped** 2026-12-23, #2046 (`docs/plan/log/2026-12/23-film-camera-window-metal.md`). *(S, with 13-native-5)*: the page asking to share the screen (it was
  only ever how the page asked for the system's sound) has no answer of the app's own. The
  delegate method that would refuse it is not public in the macOS 27.2 SDK (found when the
  app target was first compiled on a Mac, 2026-11-28), so the web engine's own rule stands.
  Measured there by `npm run macshell`'s app part: `refused: InvalidStateError`, at once,
  no picker. That is the answer to a request made by the check's script; which of the
  engine's rules said no is not known from the name, so what a request with a performer's
  click behind it gets is still owed a line (a real click sent to the window, then the
  same question). Filming a window (`lib/filmCapture.ts`) asks the same question and must
  be answered for itself. Record and the stream do not ask it (13-native-5: the plate's
  canvas and the page's own sound graph), so only filming a window is left here.
  - 2026-12-23, #2046: ships as code; its MacBook Pro reading is owed (13-native-3e-b).
- **13-native-9c-sound-d** — **Shipped** 2026-12-24, #2332 (`docs/plan/log/2026-12/24-13-native-9c-sound-d.md`). (S, Claude, shipped here) the stream's resampler made a NaN about one
  chunk in 130 when the sound's rate and the encoder's differ (the native app's worklet road),
  and the native stream's AAC went silent; the next start is now the counting loop's own end.

- **13-native-1v** — **Shipped** 2026-12-24, #2332 (`docs/plan/log/2026-12/24-show-mode.md`). (M, Mac): the native app has a Show mode: Do Not Disturb on, Night Shift held
  off, hot corners parked, the projector, sound and charger read out, and everything put back
  after a switch-off, a quit, a crash or a power cut.
  - 2026-12-25, #2369: Do Not Disturb is proven when no Focus was on. Still unproven for real is Show   mode taking over from another Focus and that one coming back: none was on during the run. The   needs file `13-native-1v-quiet-mbp.md` now asks for only that.

- **13-native-1i** — **Shipped** 2026-12-24, #2332 (`docs/plan/log/2026-12/24-unknown-projector.md`). (M, Mac): the native app copes with a projector nobody has met: a Projector
  menu that says what the cable agreed on, puts the show on the wall, stops mirroring, swaps the
  desks and the show, picks the wall's screen and offers one smoother mode on a slow link. Tried
  on one real projector (4K, 60 Hz); 720p, 4:3 and 16:10 ones only as modes of that one or made up.

- **13-native-1j** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-projector-menu-names.md`). (S, open): with the desks on the projector, the Projector menu's first line
  names the laptop's panel (it is where the show is), above the swap. True, but it may read oddly
  in a hurry.
  - 2026-12-25, #2332: shipped. The real menu with a projector that came up as the main screen is   still owed: `docs/plan/needs/13-native-1j-menu-names-mbp.md`.

- **13-native-1k** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-projector-menu-names.md`). (S, open): a mirrored projector shows whatever the laptop shows, so a film or a
  check run while macOS mirrors still lands on the wall. The app cannot keep off a copy; the
  Projector menu's Stop Mirroring is the way out. A build from before this change does not know the
  switch either.
  - 2026-12-25, #2332: shipped as a warning. The app still cannot keep off a mirrored projector; a   trial, a film or a check run while macOS mirrors is seen by the room until Stop Mirroring.

- **13-train-10** — **Shipped** 2026-12-25, #2306 (`docs/plan/log/2026-12/25-hosting-storage-each-deploy.md`). Old copies pile up again after a clean-up, as every merge adds one. A lasting answer is a release limit in Firebase's console (Hosting, Release History, Release storage settings) or a clean-up in each deploy; both delete without asking, so the owner picks.

- **13-native-1h-2o** — **Shipped** 2026-12-25, #2358 (`docs/plan/log/2026-12/25-wall-share-kept.md`). (S, Claude, open) on the Air the engine draws half the wall each way, 960 x
  540 under a 1080p wall as well as 1920 x 1080 under a 4K one. Half is the lowest share the stage's
  ladder has (`stageLadder` in `src/lib/platform.ts`), and `src/engine/README.md` says a new
  ladder keeps the rung it was on, so a wall that shrinks from 4K to 1080p would start at a
  quarter of its pixels although it has four times less to draw. That is read from the code, not
  measured: nobody has read the governor's rung in this run. To do: print the rung beside the
  canvas in the reading, time how long the 1080p wall takes to climb, and if it does not, open a
  changed stage at the share its own size allows. The Air's 4K rate itself is 13-native-1u-f.
