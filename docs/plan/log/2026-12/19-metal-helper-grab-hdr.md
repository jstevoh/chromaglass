# 13-native-6b-10, 6b-9: the Mac helper's grab, and its HDR surfaces

Ships: 13-native-6b-10, 13-native-6b-9

**6b-10.** The helper draws into IOSurfaces the Mac app made, imported into Dawn with
RENDER_ATTACHMENT and TEXTURE_BINDING only: an IOSurface import has no COPY_SRC. The engine's
`grabFrame` (the crash report's frame, the snapshot, Record's path) draws a frame into the
canvas's current texture and copies it out, so on the helper it threw on the import (on Mesa's
Vulkan it met a null texture: `Cannot read properties of null (reading 'createView')` in
`grabFrame`, one fault on each of the check's helpers, 2 lines failed). The canvas facade in
`scripts/dawnplate-app.ts` now hands a grab between frames a texture of its own (the canvas's
size and format, COPY_SRC), drawn once a grab, while the wall's frames still go to the surfaces;
a readable surface is drawn into as before. The host answers `{"grab":…}` on the frame lane with
the picture's format, non-black share, lit share, colours, timing and the facade's count.

**6b-9.** The page's open now names the surfaces' format (`target.format` in `OpenMsg`,
`src/engine/messages.ts`): the Mac app makes half-float 'RGhA' surfaces and turns the wall's
layer extended-range (rgba16float, extended sRGB) when its screen has headroom and the run is in
page mode (`--sdr` keeps 8-bit), and the helper answers `(dynamic-range: high)` from that format,
so the engine configures rgba16float by itself, as the web app does on an XDR. `importIOSurface`
takes the format as a fifth argument and refuses a surface whose pixel format is not it
(`mac/dawn/DawnIOSurface.cpp`, rebuild with `mac/dawn/build.sh`); `CGMetalWall` gains
`useExtendedRange:` and `extendedRange`, off by default, so the Electron app is unchanged.

Measured (`npm run enginehelper -- --grab-only`, Mesa's Vulkan, three helpers in 26 s): 3 of 3
ok, 0 faults on each. Import-like 8-bit surfaces: two grabs 256×256 bgra8unorm, 100% non-zero,
100% lit, 45 and 51 colours, 128 then 30 ms; 2 frames drawn for grabs, 4 wall frames between,
the read refused. Readable half-float surfaces: the engine drew rgba16float into rgba16float; the
grab (its own texture, 2 frames for 2 grabs) and the wall's last frame read from the surface,
taken before the grab, agree to 0.00 levels in a 16×16 thumbnail (bar < 6), 50 colours each.
Half-float surfaces an import's way (the Mac's path): two grabs in rgba16float, 46 and 50
colours, 175 then 52 ms, the read refused. No phone version: this is the Mac helper's plumbing.

## Found
- **13-native-6b-19** (S, open): the helper's HDR plate is told its format but not the
  display's primaries; the XDR is P3 and the web app's `(color-gamut: p3)` is not answered.
- **13-native-6b-20** (S, open): the native app's Record and snapshot still read the wall's
  surface; route them through the helper's `grab` (this PR's lane) so they get the engine's frame.
- **13-native-6b-21** (S, open): with the wall's layer extended-range, MetalFX is skipped (it is
  set up for BGRA) and the frame is enlarged bilinear; the wall's `snapshot` stays 8-bit,
  clipping past white.

## Notes
- **13-native-6b-10**: the facade's branch for a grab asked mid-frame on an unreadable surface is
  defensive; the check's grabs arrive between frames, so it is not exercised. A grab never
  draws into a surface, readable or not: it comes from a promise, outside the helper's frame.
- **13-native-6b-9**: the Swift, C++ and Objective-C++ halves do not build in the cloud: the MBP reading is
  `docs/plan/needs/13-native-6b-9-10-grab-hdr-mbp.md`.
