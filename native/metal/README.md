# native/metal

The wall drawn by Metal (PLAN 13.8a): a plain Objective-C++ library, Cocoa and Metal only. Nothing of Node or Electron is in it, and its header imports into Swift, so the Electron app and a native Mac shell link the same code.

## Start here

- `CGMetalWall.h`: the whole edge. `CGMetalWallSupported()`; `CGMetalWall` with `initWithLayer:refreshRate:mode:` (a layer the host owns), `+wallOnScreen:windowedRect:windowed:mode:` (a window of its own, for a host with none to give), `pushSurface:visibleWidth:visibleHeight:`, `busy`, `mode`, `stateAndReset:`, `snapshot`, `close`.
- `CGMetalWall.mm`: why it is built the way it is, at length, in its head comment.

## Contracts

- **Frames in, a layer out.** A frame is a BGRA `IOSurfaceRef` (what Electron's offscreen `paint` hands over). The wall wraps it in an `MTLTexture` with no copy, enlarges it with MetalFX's spatial scaler (bilinear where the Mac refuses MetalFX, and one to one when the frame is already the layer's size), and presents it letterboxed.
- **The main thread only stores.** `pushSurface:` keeps the newest surface and returns. A `CAMetalDisplayLink` on the wall's own thread takes it once per refresh of the layer's screen, so a present is on that screen's vsync, at most one a refresh, and the host's thread is never held.
- **A surface is not written again while `busy` lists its frame.** The GPU reads it after `pushSurface:` returns.
- **The solver and the plate are not here.** They are WGSL (`src/gpu`), one engine for the website, the phone and the app. This folder is what Metal adds after them.
- macOS 14 or later (`CAMetalDisplayLink`); MetalFX is linked weakly.

## Who uses it

- `desktop/native/metal/binding.mm`: the Node-API binding, built by `desktop/native/metal/build.mjs` into `metalwall.node`; `desktop/metalWall.js` is the app's side.

## Checks

`npm run desktop` (the "Metal wall" line, `scripts/desktop-metal.mjs`) on a Mac; `npm run metalbench` for what it costs and saves.
