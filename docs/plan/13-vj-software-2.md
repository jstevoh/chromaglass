# 13. ChromaGlass in popular VJ software (continued)

Part 2 of 5 of §13; it begins at "The native Mac app". The section starts in `13-vj-software.md`.

The open native-app items on the launch path (tier N) are in [`60-native-app.md`](60-native-app.md) since 2026-12-24.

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
  - **13-native-1d** *(S)*: the web-view projector's frame clock ran at 70 a second while the
    show's rAF ran at 48 on the Air (measurement round 2, condition B): the projector's
    timer asks for frames the show has not drawn. Find whose clock that is and make it the
    show's.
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

- **13-native-6c-9** (S, open): the draft's black sheet lifts at the first frame after an
  `open`; a frame of the engine just closed that was still in flight could lift it early
  when a Preview is left and re-entered within a frame's time. Stamp the frame with its
  engine's open count and lift on a match.

- **13-native-8**: Syphon and NDI published from the surface, replacing the frame copies
  in the two Electron PRs (13.2, 13.3). Syphon's half reuses #723's add-on (13.2-1).
- **Gate B**: `npm run sameapp` passes between the native plate and the website's.
  - 2026-12-24, #2097: Syphon and NDI from the surface, out of the launch set until the show is   played (the owner, 2026-12-24: the show is in person and the projector plugs straight into   the Mac, so no other program has to take the picture). Kept, not deleted.
  - 2026-12-24, #2332: Syphon and NDI from the surface, out of the launch set until the show is   played (the owner, 2026-12-24: the show is in person and the projector plugs straight into   the Mac, so no other program has to take the picture). Kept, not deleted.
  - 2026-12-24, #2089: Syphon and NDI from the surface, out of the launch set until the show is   played (the owner, 2026-12-24: the show is in person and the projector plugs straight into   the Mac, so no other program has to take the picture). Kept, not deleted.
