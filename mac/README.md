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

## What is here (13-native-1)

| Part | File | What it does |
|---|---|---|
| The core | `Sources/ChromaGlassShellCore/` | Everything that is not a window. Foundation only, so it builds on Linux, where its check runs |
| The show server as a helper | `ShowServer.swift`, `Resources/serve.mjs` | Runs `server/remote-server.js`, unchanged, as a child process. Picks the port (3000 or the next free of twenty), brings the helper back on the same port when it dies, and the helper stops when the app does, however the app goes |
| The kept key | `ShowStore.swift` | `show.json`, the Electron app's file and shape, so the day this app takes over that one's identity a linked phone stays linked |
| The bridge | `Bridge.swift`, `Resources/bridge.js` | `window.__CHROMAGLASS_NATIVE__`, the same object `desktop/preload.cjs` makes, over WKWebView's message handler |
| The probe | `Sources/cgshell-probe/` | The core driven from a terminal, for the check |
| The app | `Sources/ChromaGlassNative/` | AppKit and WKWebView: the show's window, the windows the page opens, the standard menus, the Mac kept awake |

## The plate drawn by rays (52-13c)

`Sources/ChromaGlassRay/` is a library with no window in it: bubbles, drops and the
liquid's surfaces as real shapes in Metal's hardware ray tracing (Apple silicon from the
M3), finished by the MetalFX denoiser. `RayRenderer.swift` opens with what a frame is and
why. The app does not link it yet: the live step (52-13d) hands it the page's fields each
frame and shows its picture through the Metal projector (13-native-1b). Today
`cgray-probe` drives it from a terminal, and `npm run raytrace` holds its pictures to the
physics.

| Export | What it is |
|---|---|
| `RayScene` | A frame's scene, in metres: up to two liquid surfaces as grids of heights (the solver's SurfaceHeight), the dye as absorbance a metre, spheres, lights, a camera with a real pupil |
| `RaySphere` | A bubble (soap film above the waterline, liquid against air below it) or a drop of another liquid, exact |
| `RayLight` | The shared optics' `OpticsLight`, field for field: a disc or a ring |
| `RayTier` | `still`, `low`, `high`, `max` and the judge, `reference`: the same physics at fewer pixels, paths and bounces |
| `RayRenderer` | `load(scene)` then `draw()`: the frame as a Metal texture in linear, unclipped light; `ms` its GPU cost by part |

Its laws of light are not written here. `Resources/optics.msl` is
`src/gpu/wgsl/optics.ts` rewritten for Metal by `node scripts/opticsmsl.mjs`, never
edited by hand; change a law in `src/lib/optics.ts` and its WGSL twin, run the script,
and `npm run raytrace` is red until you do. `Resources/trace.msl` is the frame's work.
`node scripts/rayscene.mjs <folder>` writes a solver's plate out of the lab as scene
files (bright field, dark field, dark field under gels: only the lamps differ), with
the plate shader's own pictures of the same square, for judging one against the other.
On a Mac, `npm run raytrace` (under the Mac lock on the owner's) builds `cgray-probe`
and holds the finished pictures to the CPU's answers; anywhere else it fails and says
so, and `npm run raytrace -- --core` is the part that needs no Metal.

## The bridge is one contract with two hosts

`src/` talks to a Mac app only through `window.__CHROMAGLASS_NATIVE__` and must never
ask which host made it. `npm run macshell` runs `desktop/preload.cjs` and
`Resources/bridge.js` (as the app injects it) and fails on any member one has and the
other lacks, or that differs in kind. A PR that adds a member to one adds it to the
other, or lists it in the check's `OWED` with the step that brings it. Owed today:

- `live` (the stream): 13-native-5
- `updates`: 13-native-4

Present but with nothing behind them yet: `onSystemAudioPcm` (13-native-3),
`onAmbientChange`, `onLinkMenu`, `onOpenAccount` and `setAmbient` (the Show menu,
13-native-2).

## Running it

```sh
npm run build                      # the site the app opens
cd mac && swift run ChromaGlassNative
npm run macshell                   # the check; -- --core leaves the app out
npm run raytrace                   # the ray tracer's check (Metal ray tracing; -- --bench prints each tier's cost)
```

Environment, named as the Electron app names them: `CHROMAGLASS_USER_DATA` (the app's
folder; default `~/Library/Application Support/ChromaGlass Native`), `CHROMAGLASS_QUERY`
(added to the show's address, `?debug` for the checks), `CHROMAGLASS_OFFLINE` (nothing
leaves this Mac), `CHROMAGLASS_REQUIRE_SIGNIN` (the licence door), `CHROMAGLASS_REPO`
and `CHROMAGLASS_NODE` (where the repository and Node are, when not found by
themselves). A debug build also takes `--check-eval <file>`, which the check uses to
read the plate; a release build has no such flag.

## What it needs

macOS 26 or newer, on Apple silicon. That is where the system's web engine draws
WebGPU. Measured on the owner's Mac (macOS 27.2) on 2026-11-28, in a WKWebView:
`shader-f16`, `timestamp-query`, `float32-filterable`, `texture-formats-tier1` and
`tier2`, an `rgba16float` canvas with extended tone mapping, WebGPU and
`OffscreenCanvas` in workers, WebCodecs, MediaRecorder, WebRTC and AudioWorklet are all
there. Missing: Web MIDI, `getScreenDetails` and the `subgroups` shader feature. The
first two are the app's to provide (CoreMIDI in 13-native-3, displays in 13-native-2).

## What this costs

- **A Node runtime in the app**, for the helper, once it is packed (13-native-4). The
  alternative is the show server rewritten in Swift, all of `server/`, which `npm run show`
  also runs, kept equal by hand for ever.
- **Two Mac apps until the hand-over.** A desktop-only feature lands in both, held by
  the bridge check above.
- **No frame leaves a web view without a copy.** The Metal projector, Syphon and NDI
  need the plate drawn outside the page (13-native-6), which waits on the engine
  leaving the page (§50c, §50d, 52-12). Until then those stay the Electron app's.

## The order

PLAN.md §13 "The native Mac app" holds the steps, 13-native-1 to 13-native-8, and the
two gates. The Metal passes themselves are another thread's (`native/metal/`): this app
will link that library and publish its surface.
