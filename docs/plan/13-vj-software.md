# 13. ChromaGlass in popular VJ software

Asked on 2026-09-27: "Integrate into popular VJ software." It came up alongside
"have we reached the point where we need to grow beyond the web?" The answer to that
(project files, `beyond-web/beyond-web.md`) was *not yet for the show itself*.
Handing video to another app was the one place a page cannot go. Step 1, the Mac app,
is built (#207); steps 2 to 8 are not.

**What integration means here.** A VJ app (Resolume Arena and Avenue, VDMX,
TouchDesigner, MadMapper, Millumin, OBS) meets ChromaGlass in four ways, and each one
takes a different route:

| | What it is | Route | Needs |
|---|---|---|---|
| **Video out** | The plate as a live layer in the VJ app | Syphon on macOS (Resolume, VDMX, MadMapper, Millumin, TouchDesigner, OBS), Spout on Windows (Resolume, TouchDesigner, OBS), NDI across a network (all of them) | A page cannot publish a GPU texture. **Today:** OBS captures the projector window and sends it out through its Syphon or NDI plugin. **Properly:** the wrapper (steps 1–3) |
| **Control in** | The VJ app or its controller plays ChromaGlass | OSC, which the show server already hears on UDP 9000 (`server/remote-server.js`, `oscToMessage`: `/chromaglass/setting/<key>`, `/action/<name>`, `/preset/<id>`, `/blow`, `/drop`, `/press`, `/tilt`, `/dye`) | The web app plus `npm run show`. Written up and templated, not built again |
| **Tempo** | One beat shared by everything | Ableton Link, which Resolume, VDMX and TouchDesigner all speak. MIDI clock already comes in (`src/lib/midi.ts`) | A page cannot join Link. The show server can |
| **Video in** | A VJ app's output as a ChromaGlass source | Syphon, Spout or NDI, arriving as a camera | **Today:** any virtual camera (OBS Virtual Camera, NDI Webcam Input), picked like a camera. **Properly:** the wrapper (step 6) |
| **A DAW** | Logic or Ableton playing ChromaGlass from the song: its audio, its tempo and transport, and automation lanes moving settings | MIDI from the DAW: clock, Start, Stop and Continue, and MIDI timecode's quarter frames are already read (`src/lib/midi.ts`), and CC from an automation lane reaches any setting through MIDI learn | **Today:** the DAW's output into a loopback device (BlackHole, Loopback) picked as the input, and its MIDI out through the Mac's IAC bus (not written up, never tried end to end; 14s's input picker bug bites here). **Properly:** a bridge plugin (step 7) |

**Not doing: a plugin inside the VJ app.** FFGL (Resolume) and ISF (VDMX, MadMapper)
run OpenGL fragment shaders inside the host. The plate is dozens of WebGPU compute
passes a frame, with a pressure solve, which means porting the solver back to GLSL.
That is the native rewrite `beyond-web.md` argues against (kept for later as step 8).
Streaming the plate into the host gives the VJ the same layer without it.
The same holds for drawing the plate inside a DAW plugin's window (asked 2026-10-04,
about an ad for a visualiser sold as an AU/VST plugin plus a standalone app): a
plugin's window is a native view, and the plate needs Chromium's WebGPU and Web MIDI.
Step 7 is the part of that idea that fits: a plugin that draws nothing.

**The wrapper comes first** (the owner, 2026-09-27: "Would a good option be to create a
small native wrapper that allows us to integrate into other VJ apps and have a
complete cached system?" Yes, and he asked for it in the plan). It is one small
native shell that does three jobs:

- **The whole show, cached.** The built site goes inside the app, so it opens and
  plays with no network. That covers a gig with no wifi, which the service worker
  only partly covers (see "Found along the way").
- **The show server, inside it.** OSC, Art-Net and the phone remote without a
  terminal. Electron's main process runs `server/remote-server.js` as it is.
- **A native add-on for the VJ routes.** Syphon, NDI and Spout, out and later in.

It is **Electron**, not Tauri. The show server is already Node. Electron's
Chromium is the WebGPU and Web MIDI that CI's `WebGPU (macOS)` job tests, while
Tauri on a Mac draws in Safari's web view, which has no Web MIDI. And Electron's
offscreen rendering hands over a GPU shared texture, which Syphon and Spout need.
The web app stays the core: every change lands on the site first, and the wrapper
picks it up in its next build. `detectTier()` already reads Electron as the
`native` tier. It is about 150 MB to download, which a show laptop doesn't mind.

**Running order.** Steps marked *(owner)* need the owner's Mac and a VJ app on it.

1. ~~**The wrapper**~~ **Shipped** (2026-09-27, #207): `desktop/`, checked by `npm run desktop` on the packed app in `desktop.yml`. Story in `docs/plan-shipped.md` §13.1 (moved 2026-10-29, 19m-2). **Owed:** the Mac look (`docs/judging.md` §26); signing landed with 13-update-signed.
2. **Syphon out** (one PR): a native add-on that publishes the plate as a Syphon
   server from Electron's offscreen shared texture, with no readback. Then *(owner)*:
   the plate as a layer in Resolume or VDMX on the owner's Mac, with the delay measured
   against the plate's own frame. *Built once on that road and closed unmerged (#723,
   2026-11-29): the road does not work, see 13.2-1.* **Check written** (2026-11-01,
   `scripts/desktop-syphon.mjs`, run by desktop.yml with `DESKTOP_OWED: syphon`):
   the add-on loads, a Show-menu checkbox `syphon-out` (off at start) serves "ChromaGlass"
   with at least 30 frames a second published and each released, through
   `globalThis.__chromaglassSyphon` in the main process; skipped off a Mac. The build
   takes `syphon` out of `DESKTOP_OWED`.
   - **13.2-1. The re-road: Syphon out on NDI's road** (open; from PR #723, closed
     2026-11-29 in the sweep of unmerged PRs, start from branch `antigravity/13-2-syphon`).
     #723 built the step above and found its road shut: an offscreen window paints only 4
     to 13 frames a second beside the show, and never at all when it is opened from the
     show in Electron 44, so the offscreen-shared-texture design is dropped rather than
     mended. The road that works is the one 13.3 took for NDI: the page copies the plate
     in its frame task, reads it back with a VideoFrame's `copyTo`, and posts it on a port
     straight to a helper process, and there #723's native add-on publishes each frame as
     a Syphon Metal server named "ChromaGlass". The add-on is finished work on that branch
     and is carried, not rewritten: `desktop/native/syphon/syphon_addon.mm`, its `index.js`
     and `build.mjs`, and the vendored Syphon.framework sources. What changes is only where
     its frames come from; `scripts/desktop-syphon.mjs`'s contract stays as it is (the
     add-on loads, `syphon-out` off at start, at least 30 frames a second published and
     each released, through `globalThis.__chromaglassSyphon`), with no bar loosened to fit
     the readback. If 13-native-8 (Syphon from the native Metal surface) comes first, the
     same add-on is reused there, fed from the native app's own texture with no readback.
3. **NDI out, then Spout on Windows** (one PR each). ~~**13.3 NDI out**~~ **Shipped**
   (2026-11-29, the owner: "lets get the NDI output built and put into Pro"): Show →
   NDI® Out (Pro) in the Mac app and an NDI out row on the phone remote send the plate as
   "ChromaGlass" to any NDI receiver on the network, through NDI's own libndi carried in
   the app (fetched from NDI at build, `desktop/fetch-ndi.mjs`; the owner accepted NDI's
   SDK licence the same day, and the terms gained §5a for it). Not the Syphon PR's road
   (#723's offscreen window paints 4–13 times a second beside the show, and not at all
   when opened from it in Electron 44): the page copies the plate in its frame task and
   reads it back with a VideoFrame's `copyTo`, posts it on a port straight to an NDI
   helper process, which sends with libndi bound through koffi (desktop/ndi.js has the
   road). Checks: `npm run ndiout` (a stand-in libndi in CI; NDI's own where
   `CHROMAGLASS_LIBNDI` names it) and `npm run desktop`'s NDI line (the packed app's own
   libndi, a receiver in the check). The owner's sitting, `docs/judging.md` §160: judging skipped 2026-11-29, 54h-2.
   Spout not started.
   - **13.3-1.** Sixty frames a second, and the colour turned into NDI's own UYVY on the
     GPU before the readback (half the bytes between the processes, and NDI's own
     conversion skipped). 30 at no more than 1080p is the first version's bar, with its
     cost measured on the owner's Mac in the PR; a VJ app at 60 shows each frame twice.
   - **13.3-2.** The owner's assistant: `outputs` reads NDI's state through the display
     (it is in `RemoteState.outputs.ndi`) but cannot switch it; a `do: 'ndi'` beside
     `osc-out` in `app/outputsNow.ts` and its rule in `server/assistantOutputs.js`.
   - **13.3-3.** The Mixer stack without the wall's geometry as NDI's picture (as 37x-4d-1
     gave the Live Show), for a VJ app that maps the picture itself; and Syphon (13.2) on
     the same tap, if its offscreen window is not mended.
   - **13.3-4.** Sound with the picture (`NDIlib_send_send_audio_v3`, the ear's own PCM),
     for a capture box that takes NDI as one feed.
   - **13.3-5.** NDI asks to be told of commercial apps that use it
     (ndi.video/resources/get-in-touch); a request, not a term. The owner's to send.
   - **13.3-6.** NDI Out on a Windows build (13-win-app): `NDI_RUNTIME_DIR_V6` and the
     DLL beside the app are already looked for (desktop/libndi.js).
   - **13.4-ipad** (from §30): the same write-up for playing the show from an iPad in
     AUM, with no new code. The iPad joins a network MIDI session, which a Mac shows to
     Chrome as a Web MIDI port; AUM's MIDI matrix then sends clock, notes, CC and Program
     Change (14t-pc) to the show; the audio arrives on the interface's line in; Link
     joins once 13.5-link ships. The network MIDI path is inferred, not tested: then
     *(owner)* tried once on the Mac with an iPad, a `docs/judging.md` entry (next free
     number at merge; judging skipped 2026-11-29, 54h-2).
5. **ChromaGlass talks back and keeps time**, now two PRs in the show server, Link
   first (§30, 2026-10-11: Link is the shared clock of the iPad's music apps, AUM, Loopy
   Pro, Drambo, Koala, as well as of Resolume, VDMX and TouchDesigner, and VS offers it
   as a clock source):
   - **13.5-link-rescan-2.** Found 2026-11-21: `npm run link`'s "an interface that
     comes up later is found on the next rescan" went red on main's deploy 854
     (Measure · logic: "peers 0, 0.000 bpm, 5027 ms after it came up"), where it
     reads 100 ms on every run in a cloud session. The stand-in Live announces on
     loopback multicast beside the other harnesses of the logic shard; read whether
     another check on the shard binds the same group or port in the same seconds
     (the shard runs its checks side by side), and give the line its own port or
     group if so, before calling it a flake.
   - ~~**13.5-osc**~~ **Shipped** (2026-11-01): OSC out of the plate's colour, the ear's
     readings and bands, the tempo and the beat, from Settings → Sound and the phone
     layout (`npm run oscout`); story in `docs/plan-shipped.md` §13.5-osc. **Owed:** the
     owner's sitting with Resolume (`docs/judging.md` §106).
     - **13.5-osc-menu.** A Show menu item in the Mac app beside OSC input's, with Show
       Server Details naming the target, for an operator who never opens Settings
       (`setOscOut` and `oscOutState` are exported for it; with 13.5-link-menu).
     - **13.5-osc-rate.** The report rides the Art-Net report's 50 ms; a VJ app's own
       frame is 16 ms. Measure on the Mac whether a hue on `/colour/hue` steps visibly,
       and send at 30 or 60 Hz only if it does (the beat already goes at once).
     - **13-pack-imports.** `desktop/electron-builder.config.cjs` copies the server's
       files by name, so a new module the server imports starts in `npm run show` and
       fails the packed app only on the Mac's CI (#658: `osc.js`). `npm run desktop`
       (or `checks`) should fail when a relative import of a packed server file is not
       on that list.
     - **13.5-osc-scale.** Every value is 0..1 except `/bpm`; Resolume's tempo input
       wants its own range. Write the range a Resolume BPM shortcut takes into docs/osc.md
       once the owner's sitting has read it.
   - **13.5-adm. Sound objects place the liquid** (*after launch*, S; found 2026-12-14
     looking at Wavefield, a spatial-audio toy made for the Sonic Sphere venue). Spatial
     audio tools (SPAT Revolution, Atmos renderers, Wavefield once it ships) send each
     sound's place over OSC as ADM-OSC, an open dictionary: `/adm/obj/<n>/azim`, `elev`,
     `dist`, `xyz`, `aed` and `gain`, azimuth in degrees, distance and x y z normalised
     (version 1.0 and the 0.5 draft disagree on azimuth's sign, so the map carries a flip).
     OSC in already plays `/chromaglass/drop`, `press` and `blow` at a point
     (`docs/osc.md`). *Build:* an ADM mode beside `OSC_IN`'s maps: an object's azimuth
     becomes an angle round the dish, its distance (or, for a dome, its elevation, zenith
     at the centre) a radius, its gain the amount; an onset in the gain fires the object's
     chosen tool there, and a held level keeps a gentle pour. Every push is local, never
     the whole frame. *Why:* the plate already lands in time with the sound; this makes it
     land where the ear places the sound as well. Spatial congruence on top of temporal
     congruence should bind sound and picture more strongly, and the ventriloquism effect
     forgives a small misplacement. *Check:* `npm run admosc` sends a made stream (one
     object circling at 0.25 Hz with a gain pulse each quarter turn) and reads the dye's
     centre of mass turning with it, within one cell of the expected angle, each pulse
     landing within a frame of its message.
6. **Video in from a VJ app** (one PR): Syphon and NDI arrive as a Mixer source
   (§11), not through a virtual camera. *Not started.* Beside the Mixer layer, the
   picture can also be poured into the liquid as dye that the flow then carries (the
   `pourVideo` path), the way the 1960s shows laid film loops and slides under the oil;
   VS 2 (§30, 2026-10-24) takes a camera, Syphon or Spout feed as a source, and this
   is ours. The phone gets the source picker.

7. **A DAW bridge plugin** (asked 2026-10-04; two or three PRs, after step 2): an
   AU and VST3 plugin for Logic and Ableton that draws nothing and plays the running
   app (the Mac app of step 1, which is the "standalone" half) over the show server
   on localhost. It carries three things MIDI from a DAW carries badly or not at all:
   - *Automation.* A fixed bank of automatable parameters (say 32 slots, so the DAW
     sees a stable list), each bound to a setting, a preset or an action by the same
     learn flow and binding map as MIDI learn (§5), at full resolution rather than
     CC's 128 steps, named in the DAW's lane by what they are bound to.
   - *Transport.* The host's tempo, play state and bar position every block, into the
     beat clock the way MIDI clock goes in (`beatClock.setExternal`), with the bar's
     phase exact rather than counted from 24 pulses, and a locate that lands a set
     list's cue where the song is (what 14t's missing Song Position Pointer and full
     MTC frames are for over MIDI).
   - *Audio.* The track or sidechain the plugin sits on, as PCM to the app's one ear,
     so kicks, bands, Audio Impact and song shape read the DAW's own mix with no
     loopback device; and the host's latency report, so the ear can line the kick up
     with the picture (14e).
   Built in JUCE (C++), the AU validated with `auval` and both formats built on the
   macOS runner, signed and notarised with the same Developer ID secrets the Mac app
   waits on. The app side is a bridge link in the show server, which a node fake of
   the plugin can check with no DAW: slots move settings, transport moves the clock,
   PCM moves the bands. *Measure:* a settings move written in the fake arrives within
   one frame; a tempo change reaches `musicPace` within a beat; the fake's kick and
   the plate's kick within 14e's window. Then *(owner)*: Logic and Ableton on the
   owner's Mac, an automation lane playing a look change on the bar. The phone rule:
   the link's switch and its slot bindings are in the More sheet.
   Before any of it, the MIDI route in the table above, tried once in Logic and
   Ableton and written up with step 4 (34a-7e). Off hold 2026-11-01 (the owner),
   cut into four PRs, the wire between
   the halves written first so the two builders work apart:
   - **13.7b-ahead** (found building 13.7b): the transport's `ahead` comes from the host's
     own host-time stamp, which Live and Logic fill but other hosts may not (it is then
     0 and the app's clock carries the latency alone). Measure `ahead` and the host's
     reported latency in Live, Logic and Reaper, and write each host's figure into
     `docs/dawbridge.md`.
   - **13.7c** (Claude: signing): the macOS runner builds the AU and VST3, signs and
     notarises them with the Mac app's Developer ID, and a Mac shard runs the check
     without `plugin` owed. The owner's sitting in Logic and Live: judging skipped 2026-11-29, 54h-2.
   - **13.7-ipad** (later, from §30; after step 7 and §12's iPad app): the iPad sibling.
     An AUv3 that draws nothing, sits on an AUM (or Loopy Pro, Drambo) channel, and
     sends that channel's readings, its notes and the host's transport to the show over
     Wi-Fi, so each instrument has its own ear with no cables, as 24.1's patch inputs
     give a rack. The same bridge link in the show server as step 7, so the node fake
     checks both.

8. **Later: one renderer core, native as well as on the web** (asked 2026-10-04,
   the owner: "add it to the plan for later"). Not scheduled: it is what the plate
   drawing *inside* a host would need (a DAW plugin's window, a Resolume FFGL effect,
   a TouchDesigner operator), which steps 2 to 7 do without. Sized on main that day:
   the renderer is about 9.2k lines of WGSL (26 compute, 11 fragment and 8 vertex
   entry points) and 8.4k lines of TypeScript in `src/gpu/`; what decides each frame
   (settings, presets, sound, MIDI, the Mixer, the tools, much of it in
   `LiquidVisualizer.tsx`) is most of the other 62k lines; and 96 of the 135 scripts
   in `scripts/` drive a browser. The route that does not fork the show: `src/gpu/`
   ported to Rust on wgpu, whose WGSL is ours nearly as written, built to
   WebAssembly on WebGPU for the site and natively for a plugin, with the web app
   still the brain and handing the core a frame's settings and splats. One kernel
   group at a time, each held to the lab's numbers (`physics`, `derive`, `maze` and
   the rest) on both builds. What it would buy beyond hosts: shaders shipped
   compiled (most of the opening is compiling, 14v), the projector's frame timing,
   120 Hz and HDR (H4) in our hands, and CoreMIDI on the iPhone and iPad. Not frame
   speed: Chrome's WebGPU already runs on Metal (inferred, not measured). Start only
   when the owner wants the plate drawn inside a host. *Not started.*

- **13-native-11** (M, Claude, open) the native app's page process grows while it runs: the
  first three-hour soak on the new Mac grew 63% against a bar of 25%, about 190 MB an hour in
  the page's process with the GPU's process flat, and a look change was measured at about 11 MB,
  so the stream may not be its only cause. It holds the native cut for the rehearsal of 12-30.
  Closed by a passing `npm run nativesoak` on the new Mac.
  - 2026-12-26, #2467: the soak half of the native cut's gate is still open. It needs one three-hour `--show`   run judged this way, on the build that plays the next rehearsal. The owner set rehearsals aside until   about 01-10, so the run waits for that week: `docs/plan/needs/54r-1n-u-mbp.md`. A pass is   not given: the first soak's 22% is three points under the limit. Nor are 22% and 8% exactly what this   mark would have read, because neither soak sampled the app's own footprint (its resident memory held   between 165 and 208 MB).
  - 2026-12-26, #2467: the soak half of the native cut's gate is met with the stream off, which is how   the 12-30 show runs. Growth with the stream on is not measured at this main (`54r-1n-mbp`). Next is   the same soak with the whole `footprint` table saved every minute for the page and GPU processes,   to name the two steps (`docs/plan/needs/54r-1n-n-nolava-mbp.md`).
  - 2026-12-26, #2467: Ruled out by earlier runs, not worth another: grid moves, uploads and readbacks   being kept, the liquid ring in looks other than Lava Lamp, script objects being kept.
  - 2026-12-26, #2467: stays open on that answer. The late graphics steps come back, so they are not a   leak; the WebKit Malloc step was seen once in two runs.

- **13-native-1p** (S, open): after a display sleep the page-fed Metal wall comes back smaller and
  stays so for at least 30 s: 960x540 from 1920x1080 on the 30 Hz link, 1440x810 on the 60 Hz one,
  where it then presented 34 to 43 new frames a second against 59 before. The sizes are 0.5 and 0.75
  of the old one, which reads like the page's quality steps taken while frames stalled and not taken
  back (inferred from the sizes, not read from the code). Part of 54r-0e's show after sleep. The
  plate-fed wall (13-native-1h, in its own pull request) reads its screen's size live; whether that
  also cures the page-fed one is unread.
  - 2026-12-24, #2332: it is not the display sleep. The page-fed wall slows by itself with the displays awake,   and the governor's steps down are not given back. It is the way back on the day and not the default, so   it stays open at a lower place.
  - 2026-12-24, #2467: it is not the display sleep. The page-fed wall slows by itself with the displays awake,   and the governor's steps down are not given back. It is the way back on the day and not the default, so   it stays open at a lower place.

- **13-native-1q** (S, open, read before 13-native-1h closes): the way back on the day, the page's
  plate with the web view's wall, steps itself to 1920x1080 and solver 384 on the 30 Hz link and on
  the 60 Hz one, so the link's rate is not the cause. What it is stepping down for is unread.
  - 2026-12-24, #2332: the same slowdown is what the ladder steps down for: the page's frames go from 120 to   about 75 a second without the governor having moved. What slows them is still unread.
  - 2026-12-24, #2467: the same slowdown is what the ladder steps down for: the page's frames go from 120 to   about 75 a second without the governor having moved. What slows them is still unread.

- **13-native-1r** (S, open): in both 30 Hz launches with a black wall the app ended by itself after 39
  to 45 s, exit 0 and nothing said; the two 60 Hz ones were still up when the kit closed them. The kit
  ran a debug build through `--check-eval`, so read a normal launch first; and read what a second
  normal launch draws (it may have had its own data folder).

- **13-native-1s** (S, open): with the projector plugged in, the sound output stays the laptop's
  speakers. Nothing in the app says where the sound goes or chooses it, so a show that means to play
  through the projector needs System Settings; the show-day card should say which is wanted.

- **13-native-1t** (S, open): the web view's wall has two states, about 72 paints a second and about
  120, and which one a show gets is not known. At 30 Hz it went from 72 to 118 after a cable pull; at
  60 Hz its page started at 50 refreshes a second with 80% of refreshes filled and ran at 60 with 99
  to 100% after a display sleep. The canvas and solver grid were not read again after the pull.

- **13-native-1u** (S, open): another app's window over the show window on the laptop froze the wall:
  no frame in 1,201 refreshes, the last one staying on the projector (seen once, page plate with the
  Metal wall). The same family as 13-native-6b-22, macOS starving a covered window.
  - 2026-12-25, #2332: stays open: measured, not fixed. The check exists and passes where the freeze   does not happen; see 13-native-1u-a for the reading that decides the repair.
  - 2026-12-25, #2332: the covered show has the same answer now if it ever needs one, since the ask   looks at whether a frame came and not at why it did not.
  - 2026-12-25, #2467: stays open: measured, not fixed. The check exists and passes where the freeze   does not happen; see 13-native-1u-a for the reading that decides the repair.
  - 2026-12-25, #2467: the covered show has the same answer now if it ever needs one, since the ask   looks at whether a frame came and not at why it did not.

- **13-native-1u-a** (S, Claude, open) the freeze is still unexplained. Read the covered check on the
  MacBook Pro, on its own screen and with the projector (the needs file). The decision the reading
  makes: if the page-fed wall's animation frames and sent frames fall away under the cover while the
  helper-fed wall keeps presenting, the cause is that nothing asks the page for a frame from the
  wall's side (13-native-1u-b); if both stop, read the display links before anything is written.
  - 2026-12-25, #2332: the MacBook Pro's own-screen reading is taken (above). Only the reading with   the projector as its own screen is left.
  - 2026-12-25, #2467: the MacBook Pro's own-screen reading is taken (above). Only the reading with   the projector as its own screen is left.

- **13-native-1u-b** (S, Claude, open) a page-fed Metal wall has no clock of its own: the page's
  frame task posts each frame to it (`src/lib/metalProjector.ts`) and the wall only receives, so
  whatever stops the page's animation frames stops the wall on its last frame with nothing said.
  The helper-fed wall asks for frames on its own refresh (`PlateClock`). The repair to write once a
  reading shows the stop: on the page-fed wall's refresh, when nothing has arrived for about two
  refreshes, the app asks the page for a frame (`window.__chromaglassFrame`), one ask outstanding at
  most, the rule a core struct beside `PlateClock` with known answers. Not written here: unproven.

- **13-native-1u-c** (S, Claude, open) a cover with a title bar and a shadow does not make macOS
  count the window under it as covered (`occlusionState` kept `.visible`, readings 1 and 1b). Any
  check that means "covered by another app" must read that state, not assume it.

- **13-native-1u-d** (S, Claude, open) for 6 to 21 s after the wall opens it takes in about 10
  frames a second of the 60 on offer, then jumps to all of them (the page-fed wall) or climbs (the
  helper-fed one). Seen in every reading on the Air; the first two readings' reds were this. Cause
  unread.

- **13-native-1u-e** (S, Claude, open) on the Air the wall shows a new frame on about half its
  refreshes, covered or not: 243 to 281 new frames of about 479 taken in over 8 s, the rest repeats,
  whether fed by the page or the helper, mirrored or on its own screen. The family of 13-native-1h-2n.

- **13-native-1u-f** (S, Claude, open) on the Air with a 3840 x 2160 screen of its own the helper's
  plate hands the wall 35 to 50 frames a second of 60 and drifts down over two minutes, so the
  covered check's helper arm never reaches its steady rate there and reads red at the warm-up. The
  check is right to stop (a baseline that moves judges nothing); the rate at that size is the fault.

- **13-native-1u-g** (S, Claude, open) the covered check has never been seen red on a Mac for the
  fault itself, only on made readings. The control to run once: a debug-only switch that leaves
  out `KeepDrawing` for one launch, under which the page-fed arm's covered lines should go red with
  the page's animation frames near nothing. Until then a green says the wall kept its counts, and
  that the check can see the freeze is argued from its known answers, not shown.

- **13-native-1u-h** (S, Claude, open) the wall's "presented" is counted when the GPU finishes the
  frame (`native/metal/CGMetalWall.mm`, the command buffer's completed handler), not when the
  screen showed it. A wall whose frames finish and never reach the glass would read as live in this
  check and every other that reads the count. The reading to add: the drawable's presented handler
  with a time above zero. Not the freeze reported (that one sent nothing), so not done here.

- **13-native-1u-i** (S, Antigravity, open) the gate part of the app run asks the system for a free
  port (`freePort` in `scripts/macshell-gate.mjs`) and starts the show server on it, and the server
  opens its HTTPS door at that port plus 443 (`server/remote-server.js`). A free port in the top 443
  of the range puts the door past 65535 and the server dies at `listen`: reading 4 drew 65304, the
  door came to 65747, and "the gate part ran to its end" was the run's one red line. About one run
  in forty on a Mac, whose free ports run from 49152 to 65535. The repair is the check's: ask again
  while the port is above 65092, or hand the server `HTTPS_PORT=0`. Not the cover and not the app,
  so not done here.

- **13-native-1u-j** (S, Claude, open) on the MacBook Pro the page-fed wall's feed dips to about
  30 a second in seconds 4 to 8 of the CLEAR phase, before any cover, in both runs: taken in 120 119
  120 90 31 38 32 43, then 120 121 120 90 29 32 41 78, while the page's animation frames stayed about
  125 a second. The dip pulls the clear baseline to 74.3 and 78.8 a second, so the 80% bar under the
  cover is about 60 a second on a 120 Hz screen, looser than meant. The cause has not been read. The
  repair is a longer settle before the clear phase, or a baseline from the steady seconds, with no
  bar lowered.

- **13-native-3a-4** (S, open): in one launch of a dry run on the laptop's own screen the system sound
  tap said it was running and made no callback in about 80 s; the launch two minutes later made 6,926.
  In the 60 Hz run the web view's arm counted 0 too, cause not read.

- **13-native-film-1g** (S, Claude, open): the music's song position (`useMusicIntelligence.ts` `positionNow()`) reads `performance.now`, so a song show's cues in a stepped film follow the wall. Put it on `showNow()`.

- **13-native-film-1h** (S, Claude, open): plateWorker's readings interval (50 ms, `setInterval`) and its `now = () => performance.now()` stamp the page's readings by the wall in a stepped film; harmless to the picture, wrong for a reading taken from one.

- **13-native-film-1i** (S, Claude, open): the desk's own film beside the plate (FilmFollow) still follows the wall in a stepped film; only the plate's `--film` picture is stepped.

- **13-native-film-1j** (S, Claude, open): a press held on a pad (usePadHits) and App.tsx's ride flush throttle time themselves by the wall; a stepped film of a played show would hold them for wall time, not film time.

- **13-native-9c-sound-e** (S, Claude, open) a belt for the show: the encoder could refuse, and
  count in its state, any sample that is not a finite number before it reaches the AAC encoder,
  so one bad sample from any source (a film's sound, a future reader) never silences a set.

- **13-native-1w** (S, open): Show mode cannot stop macOS installing an update by itself in the
  middle of a show, nor turn down the alert sound. The menu could at least say when an automatic
  install is waiting.

- **13-native-1x** (S, open): Do Not Disturb is told from another Focus by its English name. On a Mac
  in another language one that was on already goes off after the show. And a Focus that gave way is
  asked about when the switch ends the show, not when a crash does.

- **13-native-1h-2r** (S, after the show): a still saved while a lowered size is held has the lowered size's
  pixels, not the wall's (1920 x 1080 at the half rung of a 4K wall), because a still is the surface itself.
  A film is held to the stage's size; a still could be enlarged the same way, or drawn once at full size.

- **13-native-1h-2s** (S, after the show): `SurfaceStreamer.swift` was not read against surfaces that change
  size under a live output. No show streams before the public launch, so nothing depends on it yet.

- **13-train-9** (S, open): the smoke run on a held native build cannot get past the sign-in screen,
  so the plate and the wall are read only while the owner is at the Mac. 1.3.3392 opened and quit
  cleanly and its picture was never seen. The packing check already draws a look through the packed
  helper; what is missing is the packed app's own window, on a real Mac, with a check-only way past
  sign-in that no shipped copy can use.

- **13-native-1y** (S, Mac): with the laptop's panel free and two outside screens copying each
  other, the Projector menu says "The projector is showing a copy of this screen". It is a copy of
  the other outside screen, and the room does not see the desks. Older than this change.

- **13-native-1h-2p** (S, Claude, open) a plate that has fallen to the 256 grid opens a smaller
  wall at half all the same, since that grid has one share on the ladder (`256@0.5`): it climbs
  by the slow clock. Also a 4K wall that is closed, and a smaller one opened later as a new
  wall, returns to its remembered share the same way. To do: only if a real reading shows either;
  both are read from the code.

- **13-native-1h-2q** (S, Claude, open) the native app keeps none of the solver's grid from the
  helper's report, so a reading on a wall can say the canvas's share and not which rung it is.
  To do: keep the grid beside the canvas where the app reads the report.
