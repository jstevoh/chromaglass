# native/metal

The wall drawn by Metal (PLAN 13.8a): a plain Objective-C++ library, Cocoa and Metal only. Nothing of Node or Electron is in it, and its header imports into Swift, so the Electron app and a native Mac shell link the same code.

## Start here

- `CGMetalWall.h`: the whole edge. `CGMetalWallSupported()`; `CGMetalWall` with `initWithLayer:refreshRate:mode:` (a layer the host owns), `+wallOnScreen:windowedRect:windowed:mode:` (a window of its own, for a host with none to give), `pushSurface:visibleWidth:visibleHeight:` (a frame already on the GPU, no copy), `pushPixels:width:height:bytesPerRow:` (a frame as bytes, one copy), `busy`, `mode`, `stateAndReset:`, `snapshot`, `close`.
- `CGMetalWall.mm`: why it is built the way it is, at length, in its head comment.

## Contracts

- **Frames in, a layer out.** A frame is a BGRA `IOSurfaceRef`, wrapped in an `MTLTexture` with no copy, or BGRA bytes, copied once into a surface from the wall's own pool of four (what the Electron app has to use: its head comment says why). The wall enlarges it with MetalFX's spatial scaler (bilinear where the Mac refuses MetalFX, and one to one when the frame is already the layer's size), and presents it letterboxed.
- **The main thread only stores.** A push keeps the newest frame and returns. A `CAMetalDisplayLink` on the wall's own thread takes it once per refresh of the layer's screen, so a present is on that screen's vsync, at most one a refresh, and the host's thread is never held.
- **A surface is not written again while `busy` lists its frame.** The GPU reads it after `pushSurface:` returns. The pool behind `pushPixels:` keeps that rule itself.
- **The solver and the plate are not here.** They are WGSL (`src/gpu`), one engine for the website, the phone and the app. This folder is what Metal adds after them.
- macOS 14 or later (`CAMetalDisplayLink`); MetalFX is linked weakly.

## Who uses it

- `desktop/native/metal/binding.mm`: the Node-API binding, built by `desktop/native/metal/build.mjs` into `metalwall.node`; `desktop/metalWall.js` is the app's side.

## Checks

`npm run desktop` (the "Metal wall" line, `scripts/desktop-metal.mjs`) on a Mac; `npm run metalbench` for what it costs and saves.
