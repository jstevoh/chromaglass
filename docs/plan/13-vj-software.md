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

- **13-native-7b** (new, S, N): the Mac line grades the times the helper hands its engine against the link's targets, not what the engine makes of them. In page mode, read the engine's draw gate through the lane's `read` (`app.report()`'s `drawGate`: `refreshMs`, drawn and skipped by source) and set the bar on its refresh (within 1% of the link's) and on none skipped as a second frame in one refresh (a check-skeptic finding).
- **13-native-8**: Syphon and NDI published from the surface, replacing the frame copies
  in the two Electron PRs (13.2, 13.3). Syphon's half reuses #723's add-on (13.2-1).
- **Gate B**: `npm run sameapp` passes between the native plate and the website's.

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
- **13-native-6a-2b** *(S)*: Dawn's shared fence (an `MTLSharedEvent` the wall's command
  buffer waits on) instead of the helper's `drawn` line, so the wall can present a frame the
  moment the GPU finishes it rather than after a CPU round trip through the helper's event
  loop and the pipe. Worth it only if 6a-2a's paint to light says the round trip shows; it
  needs the event handed across processes (XPC or a mach port, with 13-native-6a-1).
  - 2026-12-19, #1789: (the shared fence) slips: a fence the wall can wait on across processes needs Dawn's `SharedFence` exported as an `MTLSharedEvent` the app can import, which crosses the process line only as a mach port or over XPC, so it waits on 13-native-6a-1, and both need dawn.node rebuilt on a Mac (`mac/dawn/build.sh`). Not buildable from a cloud session; no visible change on its own.
  - 2026-12-19, #1822: (the shared fence) slips: a fence the wall can wait on across processes needs Dawn's `SharedFence` exported as an `MTLSharedEvent` the app can import, which crosses the process line only as a mach port or over XPC, so it waits on 13-native-6a-1, and both need dawn.node rebuilt on a Mac (`mac/dawn/build.sh`). Not buildable from a cloud session; no visible change on its own.
  - 2026-12-19, #1937: (the shared fence) slips: a fence the wall can wait on across processes needs Dawn's `SharedFence` exported as an `MTLSharedEvent` the app can import, which crosses the process line only as a mach port or over XPC, so it waits on 13-native-6a-1, and both need dawn.node rebuilt on a Mac (`mac/dawn/build.sh`). Not buildable from a cloud session; no visible change on its own.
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
  - **13-native-6b-3d** (M, open): 10-bit and HDR films (`kCVPixelFormatType_64RGBAHalf` → `rgba16float`) for the XDR
    and projector shows; today the output asks for 8-bit BGRA.
  - **13-native-6b-3e** (M, open): camera (AVCaptureSession) and a window (ScreenCaptureKit) as IOSurface sources by
    the same picture message.
  - **13-native-6b-3f.** A film dropped on the page (drag and drop into the WKWebView) carries no
    path, so `PickedFiles` cannot find it and the Metal plate shows no film (counted as `unfound`;
    the helper is told the film is off, so no stale frame stays).
    Fix: catch the drop in Swift (the web view's drag destination) and register its URL like the open
    panel does.
  - **13-native-6b-3g.** A camera or a shared window as the film has no file: the Metal plate shows
    no film for them (the helper is told the film is off). They need a capture path in Swift (AVCaptureSession / ScreenCaptureKit) that
    names IOSurfaces the same way.
  - **13-native-6b-3h.** AVPlayer opening a served film at `http://localhost` may be refused by App
    Transport Security: `mac/` declares no `NSAppTransportSecurity` today. If the MacBook Pro reading
    shows `unfound 0` but no frames for a served film, add `NSAllowsLocalNetworking`.
  - **13-native-6b-3i.** After the helper's engine reopens while the film is paused, the decoder has
    no new pixel buffer to hand over, so the new engine shows no film frame until play resumes. Fix:
    have `FilmFrames` re-send its last frame's surface to a new engine (or copy the current item's
    frame on ready).
  - **13-native-6b-4b** (S, open): the trackpad's finger reaches the page as the mouse (AppKit's one pointer), not through `Fingers.swift`, so it still takes the page's round trip. Swift could read the trackpad's `NSTouch`es the way it reads the touch screen's, but they are not on the plate's coordinates: it needs the cursor's position as the anchor.
  - 2026-12-17, #1772: the Metal reading of the new lines waits on the MacBook Pro   (docs/plan/needs/13-native-6b-5-enginehelper-mbp.md).
  - 2026-12-17, #1792: the Metal reading of the new lines waits on the MacBook Pro   (docs/plan/needs/13-native-6b-5-enginehelper-mbp.md).
  - 2026-12-17, #1822: the Metal reading of the new lines waits on the MacBook Pro   (docs/plan/needs/13-native-6b-5-enginehelper-mbp.md).
  - 2026-12-17, #1937: the Metal reading of the new lines waits on the MacBook Pro   (docs/plan/needs/13-native-6b-5-enginehelper-mbp.md).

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

- **13-native-6b-14i-2** (S, open): a film playing on the plate stops at the take-back (the
  remount starts a fresh plate; the reload stopped it too). Hand the film's file and time to
  the new plate as the remount mounts it.

- **13-native-6b-14i-3** (S, idea): the liquid on the plate is lost at the take-back (the new
  engine starts from a still plate, as the reload's did). The helper's last fields could be
  read back over the door before it shuts, when the helper froze rather than died.

- **13-native-6b-14j** (S, open): the page has no "helper lost" message of its own; the note is
  put on by the app. A page-side line (`plateMac.ts`) would let the desk show it in its own
  place and let the phone hear of it.

- **13-native-6b-14k** (S, open): a projector window open while the page reloads is not
  measured; it follows the page's own reload path, but nobody has watched it.
  - 2026-12-21, #1868: with no reload, an open projector window no longer has a reload to   follow; whether it picks up the page's own plate is part of the owed reading.
  - 2026-12-21, #1937: with no reload, an open projector window no longer has a reload to   follow; whether it picks up the page's own plate is part of the owed reading.

- **13-native-6b-14l** (S, open): on the MacBook Pro with its screen locked, the debug app launched
  `--dawn-plate <out> --from-page --under-page` (alone, with `--film`, with `--grab`) writes no report
  and nothing on stdout or stderr, so 6c, 6c-2 and 6b-14 have no reading. Find whether the launch
  stops before the plate (a window that never comes up behind the lock) or the report is never
  written, and make it write a report that says which.
  - 2026-12-22, #1937: `--under-page` wrote no report with the screen on too, so it is not the lock.   6b-14, 6c-2 and 6c have no reading; 6c's WebContent CPU read 5.4–8.1%.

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

- **13-native-6g-2** (S, open, before the Electron app goes): the Mac checks that launch the
  native app (`macpack --check`, the `--check-eval` door) play the page's plate, by this PR's
  rule for a check launch. When Metal is the only path they should play what a performer
  plays: run them with `CG_METAL_PLATE=1` on a Mac that has the helper, and move each line that
  reads the page's canvas to the helper's report.

- **13-native-6g-3** (S, open): View → Projector Drawn by Metal (`MetalProjectorChoice`) is
  still one Bool in the shared defaults, with the same trap 13-native-6b-14g had. Keep it in
  show.json through a rule like `PlateChoice`.

- **13-native-6g-4** (S, open): the build name a refusal is kept under is the app's version
  and build number, or for a debug build the time its binary was written. A release rebuilt
  with the same number (a re-run of the signed job) is the same build to the rule, so a
  refusal kept by the first holds for the second. Say whether that ever happens on the
  release train; if it does, name the build by its binary's hash.
- **13-native-1h** *(S, before Gate A)*: the projector the launch show uses. The Metal
  projector against the web view's own on the MacBook Pro and the show's projector (4K at
  60): frames presented a second, paint to light, frames dropped (with 13-native-1c, -1e,
  -1g). The show takes whichever measures better; until 13-native-6 the Metal one pays a read
  through the CPU each frame.
  - 2026-12-19, #1812: with Metal on the projector's page gets no frames at all now (its ask is   not offered, where before it was offered and answered by nothing); the second screen under   Metal is this item's to draw from the helper.
  - 2026-12-19, #1822: with Metal on the projector's page gets no frames at all now (its ask is   not offered, where before it was offered and answered by nothing); the second screen under   Metal is this item's to draw from the helper.
  - 2026-12-19, #1937: with Metal on the projector's page gets no frames at all now (its ask is   not offered, where before it was offered and answered by nothing); the second screen under   Metal is this item's to draw from the helper.
- **13-native-9b** (S, open): the page's Record and snapshot post `record`/`still` on the door
  when View → Plate Drawn by Metal is on (needs L1's switch).

- **13-native-9c** (M, open): the RTMPS stream (54n-A row 24) rides this encoder: a second
  output fed from the same compressed samples.

- **13-native-9d** (S, open): check the HLG take's diffuse white against the grab on the XDR;
  Core Image's extended-sRGB to HLG mapping may put page white at the wrong level.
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

- **13-native-3a-3** (S, open): **A button on the notice that opens the settings pane.** The
  notice names the pane (Privacy & Security, System Audio Recording Only) in words. A bridge
  member that opens it would save the hunt; whether a refused tap needs the source chosen
  again after the switch is turned on is part of the Mac reading in
  `docs/plan/needs/13-native-3a-mac.md`.
- **13-native-3c** *(S)*: system exclusive is refused by the app's Web MIDI, as a browser
  refuses it unasked. The day a controller needs it (an APC's mode message), carry it both
  ways with the permission question a browser asks.
- **13-native-3d-2** (S, open): **A store that holds ids only.** A performer whose saved
  choice predates this change has no name beside the id, so the native app cannot find it:
  the name is written the first time the Electron app runs a build with this change with
  the controller plugged in. If the hand-over (rows 9, 29, 30) carries a store that old, the
  pickers read "none" and say nothing; the hand-over could say which choice it could not
  carry.
- **13-native-3e** *(S, with 13-native-5)*: the page asking to share the screen (it was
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
- **13-native-node**: the helper needs a Node runtime inside the app. Measure what a
  stripped one adds to the download against the Electron app's size before 13-native-4
  picks how it is packed.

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

- **13-native-film-1b** (S, Claude, open): the MacBook Pro run of `npm run nativefilm` (docs/plan/needs/13-native-film-1-mbp.md). First run 12-23 on 633b99b: the stepping held (kept 430, held 0; take appended 430, dropped 0, stepped; ffprobe 430 frames at 60/1, HEVC Main 10, `arib-std-b67`, `bt2020`, 1024x1024), but the page-mode wall drew at 8.4 Hz (3.7 frames a second, 9 ms GPU and 3.6 ms encode a frame) and the old stall cap, ten times the show time, ended the film at 430 of 600 though it would have been whole in 196 s. This PR's second commit makes the stall watch wait on progress (no frame for 15 s) and the harness's backstop allow one frame a second. Second run 12-23 on c094853: whole, kept 600 of 600 after 120 warm, held 0; take appended 600, dropped 0; ffprobe 600 frames at 60/1, HEVC, `arib-std-b67`, `bt2020`, 1024x1024; the app quit 0 after 218 s with the wall at 7.93 Hz; `npm run watch` exit 0, no hitches, jitter 0 ms. The harness failed one line, the take's `stepped` compared against the rate though the recorder writes a flag; the third commit reads it as a flag and takes the rate from `steppedFilm.fps`. Left open only for one green harness run on the fixed line.

- **13-native-film-1f** (M, Claude, open): a stepped film from the native app runs at the page-mode wall's rate, 8.4 Hz on the MacBook Pro (the same slow page plate as 13-native-6b-22; `--app` holds about 119 fps there). A 10 s take costs about 3 min; a 60 s YouTube film would cost about 16. Films want either that fix or a stepped path that asks frames as fast as the helper draws them instead of on the wall's refresh.

- **13-native-film-1c** (S, Claude, open): a page's automations (tours, timed looks, `?look=` journeys) still run on the wall's clock, so a stepped film of one is not stepped. Put them on `showNow()`.

- **13-native-film-1d** (M, Claude, open): a stepped take has no sound. Sound for a film would be the track rendered at the film's clock, not the Mac's live sound.

- **13-native-film-1e** (S, Claude, open): `--film` pictures (the page's own film frames) are still timed by the app, not stepped.

- **13-native-film-2** (M, Claude, open): HDR, Display P3 channel films from the native app's engine-side take (YouTube
  takes HDR uploads); the website's loops stay SDR.
  - 2026-12-23, #1989: HDR, P3 YouTube films can start from `npm run nativefilm` takes.

- **13-native-film-3** (S, Claude, open): `jitter` and `smooth` readings in the native app, so launch pacing numbers are
  the native app's, not Chromium's.

- **13-native-9f** (S, open): no take from the native Record button has an audio stream (the HDR, page
  and SDR takes of 13-native-9), so a recorded show is silent.

