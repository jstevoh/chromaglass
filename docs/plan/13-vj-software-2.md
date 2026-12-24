# 13. ChromaGlass in popular VJ software (continued)

Part 2 of 5 of §13; it begins at "The native Mac app". The section starts in `13-vj-software.md`.

**The native Mac app** (asked 2026-11-28, the owner: "I hate all the electron stuff
popping up", then "Let's do this", top priority). A Swift app in place of Electron, built
in `mac/` beside `desktop/`, which keeps shipping until the native app does everything it
does. Two stages. Stage 1 removes Electron: native windows, menus, sound, MIDI, licence
and updates, with the show's page drawn by the Mac's own web engine (WKWebView), whose
WebGPU was measured on the owner's Mac (macOS 27.2): `shader-f16`, `timestamp-query`, an
HDR canvas and WebGPU in workers are there; Web MIDI, `getScreenDetails` and `subgroups`
are not. Stage 2 takes the plate out of the page onto a Metal surface the app owns, with
the Metal passes from `native/metal/` (the Metal thread's library): one GPU device for
every window, frames shared with projectors, Syphon and NDI without copies, pacing from
each display's clock at 120 Hz, HDR out. It needs macOS 26, which every Apple silicon Mac
can run; the last Electron build stays for older systems. This is not step 8 above: the
renderer stays WGSL and the desks stay the web app, so nothing forks from the web and the
phone. In this order, one PR each:

- ~~**13-native-1b**~~ **shipped** (takes 13.8f): the projector drawn by Metal, as a choice
  beside the web-view projector (View → Projector Drawn by Metal, off by default). The page
  copies each frame it draws out of the GPU (copyTextureToBuffer into one of six pooled
  buffers, `mapAsync`, the newest wins) and POSTs the bytes to the app's own URL scheme,
  `cgframe://frame/projector` (`FrameDoor.swift`, routed by path so the ray tracer's
  fields, 52-13d, take a sibling path on the same door); the app copies them into one of the
  Metal wall's four IOSurfaces (`pushPixels:`, back in `native/metal`) and the wall presents
  them through MetalFX on the projector screen's display link. The page draws at two thirds
  of the projector screen, at most 1920 x 1080. The library is linked into the app from
  `native/metal` itself, through symbolic links `npm run macshell -- --core` holds to it.
  Measured before it was built (the Air, 2026-11-28, scratch): with the show at 60 every frame
  arrives and the show loses none; with the show GPU-bound the read waits ~205 ms behind the
  show's own queue and the wall gets 11 to 14 a second, which is why it is a choice and the
  page says so when fewer than three in five frames reach it. `npm run macshell` part 3b
  opens it from the palette and reads the frames drawn, sent, taken and presented, and the
  wall's own picture back. Toggling the menu while a projector is up swaps it there and then
  (13.8g, for this app).
  Found on the way:
  - **13-native-1c-3** *(S)*: the frames-in-flight cap in Chromium (the page and the Electron
    app). Counted on `onSubmittedWorkDone`, it starved the show there: `npm run desktop`'s
    ambient TV line on the Air (12-12, one run each) drew 9 frames a second capped against
    34 on main, and GitHub's Mac VM 7, so Chromium reports a frame done well after the GPU
    finished it. The cap is on by default only in the native app (`nativeShow`); elsewhere
    the count runs without capping (`?ahead=2` caps by hand). Measure Chromium's answer
    delay against the GPU's own timestamps, and find a reading it gives in time (the
    canvas's `getCurrentTexture` back-pressure, a timestamp query's resolve) before turning
    it on in the page.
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
  - **13-native-1d** *(S)*: the web-view projector's frame clock ran at 70 a second while the
    show's rAF ran at 48 on the Air (measurement round 2, condition B): the projector's
    timer asks for frames the show has not drawn. Find whose clock that is and make it the
    show's.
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
  - **13-native-1e** *(S)*: the wall shows about two in three of the frames it is sent.
    `npm run macshell` part 3b on the Air at 1280x720 into a 1920x1080 wall (2026-11-29): the
    page drew, sent and the app took 600 of 600 in ten seconds (2.3 ms page to app), but the
    wall presented 389 (38.9 a second, every one through MetalFX), repeated 208 refreshes and
    replaced 212 frames unseen, with its GPU at 1.42 ms a frame and the pool never full. So
    frames arrive faster than the display link presents them, not too slowly: find whether
    the link runs at the display's 60 or slower, and whether two frames landing inside one
    refresh (the page posts as each map resolves, not on the display's clock) is the cause.
- **13-native-2d** *(S, needs a second display)*: the cover and park paths on real
  windows. The check proves the rules on made-up displays (the core) and the page hearing a
  made-up wall through the app's own door, but a borderless window covering a real wall,
  above its menu bar on its own Space, and parked when the cable is pulled, has been seen
  by no check: the owner's MacBook Pro with a monitor or projector, or a headless-display
  plug on the Air, filmed.
- **13-native-4e** *(S, next)*: the first Native release, and an update round trip proven on a
  throwaway copy: release N, install it, release N+1, and see N find, fetch and install it on
  quit (and hold it while a projector is open). Needs `SPARKLE_ED_PRIVATE_KEY` in the
  `mac-signing` environment and its public half in `mac/packaging/sparkle-public-key.txt` (both
  done 2026-12-11). The first run by hand was refused by the owner's runner (it takes only
  main's deploy.yml); by the owner's choice the guard now also takes main's desktop.yml run by
  hand, so releases build on the owner's Mac with the macOS 27 SDK.
- **13-native-4b** *(S)*: the owner's assistant's update door in this app (Electron's
  `updatesHook` reaches the show server's `assistantUpdates.js`; the rules' `install()` is
  written and checked, nothing calls it here yet).
- **13-native-4c** *(S)*: signed deltas (Sparkle's `generate_appcast` from the last releases),
  so an update is megabytes, not the whole app (Gate A row 4).
- **13-native-4d** *(S)*: `npm run desktop`'s packed-app lines ("network off", "version",
  "icon", "no debugger", "entitlements", the licence door on the build's check key) run on
  the packed native app (Gate A row 6); `--check` covers the bundle, the signature, Node and
  the site served, not yet the page's own lines. With them, 13-native-4a's last line: the
  licence door tried on the real packed app (a forged key, a binary copied out of its bundle),
  today tried on the core and read in `Launch.swift`.

- **13-native-4d-4** (S, open): the Electron app's `desktop/libndi.js` still reads `CHROMAGLASS_LIBNDI` when packed. Left alone on purpose: Electron takes fixes only and retires in late January, its hardened runtime keeps library validation on, and `scripts/desktop-ndi.mjs` points the packed app at the stand-in through that variable. If Electron outlives Gate A, gate it on `app.isPackaged` and move that check to a repository launch.

- **13-native-4d-5** (XS, open): `docs/checks-map.md` and the header of `scripts/macpack-door.mjs` name "`swift test`'s LicenceDoorTests", but `mac/` has no test target; the rule is held by `scripts/macshell-host.mjs`'s door lines through the probe. Correct the two references.

- **13-native-4d-6** (XS, open, the owner's call): `NDI_RUNTIME_DIR_V6` still reaches a packed app's list, so with the app's own copy missing it names a folder to load from. On a Developer ID build library validation refuses any libndi not signed by the app's team (and so also Vizrt's own runtime and NDI Tools), so it matters only on an ad hoc pack; decide whether a packed app drops it too, or drops those two places altogether since validation already makes them dead.
- **13-native-4g** *(S)*: `macshell`'s app part in a Mac shard of `checks.yml` (the owner's
  Macs, macOS 27), so a PR that changes the app's Swift is checked on main's deploy and not
  only by hand; held back from 13-native-4 because the app part's known reds (13-native-120e)
  would turn main's Mac shards red on the day it joined.
- **13-native-4f** *(S)*: a download's percent in the menu and the profile sheet (Sparkle's
  silent path reports none; its user driver's progress could be read).
- **13-native-5c** *(S)*: a WebM take has its length now, but still no Cues, so a player
  seeks in it by reading from the start (fine for a show's take in an editor, slow for an
  hour's in a browser). Write Cues at the end from the walk `withTakeDuration` already
  does (each Cluster's place and time), with a SeekHead in a Void placed before the
  first Cluster; or prefer MP4 where the recorder offers it (Chromium's MP4 take carries
  its length and an index already).
- **13-native-5a** *(S, with 13-native-handover)*: the Electron app keeps the stream keys in
  `live-keys.json` under Chromium's Safe Storage key, which this app cannot read without
  macOS asking the person. At the hand-over the Live panel asks for each key once (the
  names are readable; only the keys are not), or the app reads the Safe Storage item with
  the person's yes and moves them into its own Keychain items.
- **13-native-reach** *(S)*: `npm run quick` (and so a PR's reach) traces no check to the
  files under `mac/Sources/` (found 2026-11-29: "read by no check traced" for every Swift
  file and `Resources/*.js` of #1178), so a PR that touches only the app's Swift would run
  no `macshell` in CI. Teach `scripts/reach.mjs` that `macshell` reads `mac/`.
- **13-native-5b** *(S)*: a debug build run from the repository is a new binary each
  build, so macOS may ask before it reads a key an older build kept (the Keychain's rule for
  an unsigned app). A signed packed app (13-native-4) is one identity across updates and is
  not asked; the check keeps its keys under a service of its own and makes and reads them
  in one launch, so it is never asked either.
- **Gate A**: `npm run desktop`'s proofs all pass on the native app and the owner has
  played a set on it. Then it takes the Electron app's bundle id and signing, so installed
  copies update into it by themselves (**13-native-handover**: proven on a throwaway copy
  first; `show.json`, `license.json` and the page's storage must all carry over, and the
  storage is the open question, since it belongs to Chromium's profile today).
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

- **13-native-6c-9** (S, open): the draft's black sheet lifts at the first frame after an
  `open`; a frame of the engine just closed that was still in flight could lift it early
  when a Preview is left and re-entered within a frame's time. Stamp the frame with its
  engine's open count and lift on a match.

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

- **13-native-7b** (new, S, N): the Mac line grades the times the helper hands its engine against the link's targets, not what the engine makes of them. In page mode, read the engine's draw gate through the lane's `read` (`app.report()`'s `drawGate`: `refreshMs`, drawn and skipped by source) and set the bar on its refresh (within 1% of the link's) and on none skipped as a second frame in one refresh (a check-skeptic finding).
- **13-native-8**: Syphon and NDI published from the surface, replacing the frame copies
  in the two Electron PRs (13.2, 13.3). Syphon's half reuses #723's add-on (13.2-1).
- **Gate B**: `npm run sameapp` passes between the native plate and the website's.
