# native/metal

The wall drawn by Metal (PLAN 13.8a): a plain Objective-C++ library, Cocoa and Metal only. Nothing of Node or Electron is in it, and its header imports into Swift, so the Electron app and a native Mac shell link the same code.

## Start here

- `CGMetalWall.h`: the whole edge. `CGMetalWallSupported()`; `CGMetalWall` with `initWithLayer:refreshRate:mode:` (a layer the host owns), `+wallOnScreen:windowedRect:windowed:mode:` (a window of its own, for a host with none to give), `pushSurface:visibleWidth:visibleHeight:`, `pushPixels:width:height:bytesPerRow:`, `busy`, `mode`, `refreshRate` (13-native-1h-9: the refreshes a second of the screen the layer is on; the host says it again when the screen or its mode changes, and it decides what counts as `skipped`), `stateAndReset:`, `snapshot`, `close`, `onRefresh` (13-native-7: a block called once a refresh on the link's thread with that refresh's target time, so a host makes its frames on the display's clock; nil by default, so the Electron app is unchanged), and `useExtendedRange:` / `extendedRange` (13-native-6b-9: the layer half-float in extended sRGB for HDR frames; off by default, so the Electron app is unchanged), and `useDisplayP3:` / `displayP3` (13-native-6b-19: that extended layer tagged extended Display P3, for a plate drawn in P3's primaries; the 8-bit layer stays sRGB).
- `CGMetalWall.mm`: why it is built the way it is, at length, in its head comment.
- `CGWallQueue.h`: how many frames wait for a refresh and which is thrown away, as plain C++ with no Apple header in it, so `npm run wallqueue` compiles and runs it on any machine (PLAN 13-native-1h-2n). `CGMetalWall.mm` includes it; nothing else does.
- `CGWallShrink.h`: how a picture is drawn smaller than it was made (PLAN 13-native-1h-2b): each pixel is the average, in linear light, of the source it covers, so a laptop showing a 4K wall's frames loses no thin thread. The same lines are compiled as C++ by `npm run wallshrink` and handed to the Metal compiler as text by `CGMetalWall.mm`; the scaler reads `averaged` in the stats.

## Contracts

- **Frames in, a layer out.** A frame is a BGRA `IOSurfaceRef` (or an RGBA half-float `'RGhA'` one, extended sRGB, once `useExtendedRange:YES`; MetalFX then runs in its HDR mode on the frame decoded to linear and encoded again onto the layer, 13-native-6b-21, and `snapshot` is RGBA half floats with values past white kept; `snapshot` and `stateAndReset:` name the `format` and `colorSpace`, and `stateAndReset:` splits the GPU time into `gpuMsMeanMetalFX` and `gpuMsMeanOther`), or BGRA bytes (`pushPixels:`, copied at once into one of four surfaces of the wall's own; zero, and `poolFull` counted, when all four are still on the way to the screen). The wall wraps it in an `MTLTexture` with no copy, enlarges it with MetalFX's spatial scaler (bilinear where the Mac refuses MetalFX, and one to one when the frame is already the layer's size), and presents it letterboxed.
- **The main thread only stores.** `pushSurface:` keeps the newest surface and returns (the newest two, in order, while `onRefresh` is set: then the wall's own refresh asked for each frame, and a frame that lands a hair late must not cost the one behind it; `stateAndReset:` counts `skipped`, `pauses`, `noDrawable`, `queueHigh` and `queueKeeps` beside `repeats` and `dropped`). A `CAMetalDisplayLink` on the wall's own thread takes it once per refresh of the layer's screen, so a present is on that screen's vsync, at most one a refresh, and the host's thread is never held.
- **A surface is not written again while `busy` lists its frame.** The GPU reads it after `pushSurface:` returns.
- **The solver and the plate are not here.** They are WGSL (`src/gpu`), one engine for the website, the phone and the app. This folder is what Metal adds after them.
- macOS 14 or later (`CAMetalDisplayLink`); MetalFX is linked weakly.

## Who uses it

- `desktop/native/metal/binding.mm`: the Node-API binding, built by `desktop/native/metal/build.mjs` into `metalwall.node`; `desktop/metalWall.js` is the app's side.
- The native Mac app (`mac/`, PLAN 13-native-1b): its `CGMetalWall` target is four symbolic links to these files (the header under `include/`, the `.mm`, `CGWallQueue.h` and `CGWallShrink.h` beside it), built by SwiftPM with `-fobjc-arc`, linking Cocoa, Metal, QuartzCore and IOSurface and MetalFX weakly (`mac/Package.swift`). Swift calls it as `CGMetalWall(layer:refreshRate:mode:)`, `pushPixels(_:width:height:bytesPerRow:)`, `stateAndReset(_:)`, `snapshot()`; `mac/Sources/ChromaGlassNative/MetalProjector.swift` is that side. A change to the header is a change to both apps.

## Checks

`npm run desktop` (the "Metal wall" line, `scripts/desktop-metal.mjs`) on a Mac. `npm run wallqueue` anywhere with a C++ compiler (`scripts/wallqueuetest.mjs`): the waiting-frame rule against a made producer worked by hand, and the wall's source pinned to that rule. `npm run wallshrink`, the same way (`scripts/wallshrinktest.mjs`): the averaging rule against answers worked by hand, with the old linear tap beside it as the control. `npm run macshell` holds the four links.
