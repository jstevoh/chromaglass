# ChromaGlass for the Mac, native

The show in a Swift app, in place of Electron (PLAN.md §13, **13-native**; asked by the
owner on 2026-11-28). It is being built beside the Electron app in `desktop/`, which
keeps shipping until this one does everything it does. Nothing here is released yet:
today it runs from the repository.

## Why

The Electron app carries a whole browser and a Node process that the show server, the
menus and the windows all share, so a fault in any of them is Electron's own error
dialog over the show. A native app is small, opens at once, has real macOS menus and
display handling, reaches CoreAudio and CoreMIDI directly, and can keep its parts in
separate processes so one failing is a line in a log, not a dialog. The second stage,
drawing the plate on a Metal surface the app owns, is what gives one GPU device for
every window, frames shared with projectors, Syphon and NDI without copies, pacing from
the display's own clock at 120 Hz, and HDR out.

## What is here (13-native-1, 13-native-1b, 13-native-2a, 13-native-3)

| Part | File | What it does |
|---|---|---|
| The core | `Sources/ChromaGlassShellCore/` | Everything that is not a window. Foundation only, so it builds on Linux, where its check runs |
| The show server as a helper | `ShowServer.swift`, `Resources/serve.mjs` | Runs `server/remote-server.js`, unchanged, as a child process. Picks the port (3000 or the next free of twenty), brings the helper back on the same port when it dies, and the helper stops when the app does, however the app goes |
| The kept key | `ShowStore.swift` | `show.json`, the Electron app's file and shape, so the day this app takes over that one's identity a linked phone stays linked |
| The bridge | `Bridge.swift`, `Resources/bridge.js` | `window.__CHROMAGLASS_NATIVE__`, the same object `desktop/preload.cjs` makes, over WKWebView's message handler |
| The licence door | `LicenceDoor.swift` | Whether this launch asks for a Home or Pro key, and what of its environment may reach the show server. A packed app asks always and takes no signing key, no sign-in emulator and no other server, site or Node from its environment |
| The Show menu | `ShowMenu.swift` | The menu as data: the Electron app's items and titles, grey and unticked below Pro; the words of Show Server Details; the OSC choice kept in `show.json` |
| MIDI | `Midi.swift`, `Resources/midi.js` | CoreMIDI's packets to the bytes the page speaks and back, and `navigator.requestMIDIAccess` for a web engine that has none |
| The system's sound | `Pcm.swift` | The tap's samples folded to one channel and packed for the page |
| The probe | `Sources/cgshell-probe/` | The core driven from a terminal, for the check |
| The Metal wall | `Sources/CGMetalWall/` | Symbolic links to `native/metal`'s `CGMetalWall.mm` and `.h`, the one library the Electron app's binding wraps too (SwiftPM takes no source from outside the package). The app's alone, a Mac's alone; `npm run macshell -- --core` fails if either stops being a link |
| The projector drawn by Metal | `MetalProjector.swift`, `FrameDoor.swift` | View → Projector Drawn by Metal (off by default). The page's frames arrive as bytes POSTed to `cgframe://frame/projector`, the app's own URL scheme, routed by path for whatever else leaves the page this way; the wall presents them through MetalFX on the projector screen's display link. The page's side is `src/lib/metalProjector.ts` |
| The app | `Sources/ChromaGlassNative/` | AppKit and WKWebView: the show's window, the windows the page opens, the menus, the Mac kept awake. `ShowHost.swift` draws the Show menu and answers the page for the controller (`MidiHost.swift`, CoreMIDI) and the system's sound (`SystemSound.swift`, a CoreAudio tap on the output mix) |

## The bridge is one contract with two hosts

`src/` talks to a Mac app only through `window.__CHROMAGLASS_NATIVE__` and must never
ask which host made it. `npm run macshell` runs `desktop/preload.cjs` and
`Resources/bridge.js` (as the app injects it) and fails on any member one has and the
other lacks, or that differs in kind. A PR that adds a member to one adds it to the
other, or lists it in the check's `OWED` with the step that brings it. Owed today:

- `live` (the stream): 13-native-5
- `updates`: 13-native-4
- `ndi`: 13.3-7

And the other way: `metalProjector` is this app's alone (13-native-1b), so Electron's
preload has it too, answering what is true there, that there is none.

`onSystemAudioPcm` differs in one way the page cannot see: in this app, listening is
the ask. The CoreAudio tap starts with the first listener and stops with the last, so
a show on the microphone never lights the Mac's "recording the system's sound" mark.
The page asking to share the screen, which is how the Electron app is asked for the
same sound, is refused here by the web engine's own rule (the app has no public way to
answer it; PLAN.md 13-native-3e) and the page's own code carries on without it.

## Web MIDI is not part of the bridge

The Mac's web engine has no Web MIDI, so the app provides the browser's own door,
`navigator.requestMIDIAccess`, over CoreMIDI (`Resources/midi.js`, `MidiHost.swift`).
`src/hooks/useMidi.ts` does not change and the Electron app, whose engine has Web
MIDI, needs nothing. A port's id is CoreMIDI's unique id, which the Mac keeps across
unplugging. System exclusive is refused, as a browser refuses it unasked.

## The licence door

`LicenceDoor.decide` is the whole rule and `Launch.swift` is its only caller. A
release build is packed wherever it runs; a debug build is packed when its binary is
inside an `.app`'s `Contents/MacOS`. A packed app looks for its
server, site and Node only inside itself (13-native-4 puts them there; until then a
packed copy finds no show and says so). `npm run macshell` holds the rule to the
Electron app's and tries it with a Pro key it signs itself.

## Running it

```sh
npm run build                      # the site the app opens
cd mac && swift run ChromaGlassNative
npm run macshell                   # the check; -- --core leaves the app out
```

Environment, named as the Electron app names them: `CHROMAGLASS_USER_DATA` (the app's
folder; default `~/Library/Application Support/ChromaGlass Native`), `CHROMAGLASS_QUERY`
(added to the show's address, `?debug` for the checks), `CHROMAGLASS_OFFLINE` (nothing
leaves this Mac), `CHROMAGLASS_REQUIRE_SIGNIN` (the licence door), `CHROMAGLASS_REPO`
and `CHROMAGLASS_NODE` (where the repository and Node are, when not found by
themselves). A debug build run from the repository also takes `--check-eval <file>`,
which the check uses to read the plate, and then answers the check's own questions
(the menu as the bar holds it, a pick without a mouse, two virtual MIDI ports, what
the sound tap heard); a release build has neither, and a packed one ignores the flag.

The first time the show asks for the microphone, a camera or the system's sound,
macOS asks the person. The sentences it shows are in `Sources/ChromaGlassNative/Info.plist`,
which is written into the binary until 13-native-4 makes a real app bundle. Run from a
terminal, macOS puts the question to the terminal's app, not to this one.

## What it needs

macOS 26 or newer, on Apple silicon. That is where the system's web engine draws
WebGPU. Measured on the owner's Mac (macOS 27.2) on 2026-11-28, in a WKWebView:
`shader-f16`, `timestamp-query`, `float32-filterable`, `texture-formats-tier1` and
`tier2`, an `rgba16float` canvas with extended tone mapping, WebGPU and
`OffscreenCanvas` in workers, WebCodecs, MediaRecorder, WebRTC and AudioWorklet are all
there. Missing: Web MIDI, `getScreenDetails` and the `subgroups` shader feature. Web
MIDI the app now provides; displays are the app's to follow in 13-native-2b.

## What this costs

- **A Node runtime in the app**, for the helper, once it is packed (13-native-4). The
  alternative is the show server rewritten in Swift, all of `server/`, which `npm run show`
  also runs, kept equal by hand for ever.
- **Two Mac apps until the hand-over.** A desktop-only feature lands in both, held by
  the bridge check above.
- **No frame leaves a web view without a copy.** The projector drawn by Metal pays it
  today (13-native-1b): each frame is copied off the GPU in the page, through memory to
  the app and into a surface, 3.7 MB at 1280 x 720. Measured on the Air with the show at
  60: the web engine's process at 36 to 46% of a core against 22% for the web-view
  projector, and 73 to 87 ms from draw to glass against an estimated 30 to 50. With the
  show GPU-bound the copy waits behind the show's own queue (~205 ms) and the wall falls
  to 11 to 14 frames a second, so it is a choice, not the default. Syphon and NDI from
  this app pay the same until the plate is drawn outside the page (13-native-6), which
  waits on the engine leaving the page (§50c, §50d, 52-12).

## The order

PLAN.md §13 "The native Mac app" holds the steps, 13-native-1 to 13-native-8, and the
two gates: 13-native-1, 13-native-1b (the projector drawn by Metal), 13-native-2a and
13-native-3 shipped; 13-native-2b (displays, the projector placed) next. The Metal passes
themselves are `native/metal/`'s: this app links that library (`Sources/CGMetalWall/`)
and gives it a layer of its own.
