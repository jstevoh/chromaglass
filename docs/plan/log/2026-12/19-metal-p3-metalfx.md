# 13-native-6b-19, 6b-21: P3 and MetalFX on the Metal plate's HDR layer

Ships: 13-native-6b-19, 13-native-6b-21

**P3 (6b-19).** The web app draws its HDR plate in Display P3's primaries on a screen that
answers `(color-gamut: p3)` (`chooseScreenRange`, `P3_FROM_SRGB`); the Mac's Dawn helper never
answered it, so its plate stayed sRGB on the XDR. The open's surfaces target now carries
`gamut` (`'srgb' | 'p3'`, `src/engine/messages.ts`, additive); the helper answers the query only
on a half-float wall told `p3` and its grab says the canvas's colour space. The Metal wall gains
`useDisplayP3:`, which tags the extended layer kCGColorSpaceExtendedDisplayP3 (the 8-bit layer
stays sRGB, as the browser's 8-bit canvas does), and `DawnPlate.swift` turns both on together
when the screen `canRepresent(.p3)`. Measured in the cloud (`npm run enginehelper -- --grab-only`,
Dawn on Mesa): the P3 grab of the same plate sits 19.57 levels from the sRGB grab (bar >= 10)
and 5.09 from that grab carried through `P3_FROM_SRGB` with the finish's 2.2 power (bar < 8, and
at most a third of the first); the 8-bit grab, told p3, stays sRGB in name and numbers (0.08
levels from the sRGB half-float grab, bar < 1). A review fed the check simulated wrong engines:
no conversion reads 14.90, matrix transposed 18.16, inverted 27.81, on encoded values 12.02,
applied twice 0.40 of raw, all fail.

**MetalFX on the extended layer (6b-21).** MetalFX was skipped on the half-float layer (set up
for BGRA, perceptual mode undefined past 1) and the frame enlarged bilinearly. Now the wall
decodes the frame to linear half floats, scales it in MetalFX's HDR mode, and re-encodes it onto
the non-linear extended layer; the snapshot keeps the layer's format (half floats, values past 1
kept) and names `format` and `colorSpace`; `stateAndReset:` splits GPU time into
`gpuMsMeanMetalFX` and `gpuMsMeanOther`. `--upscale <k>` and `--metalfx` on `--dawn-plate` give
the on/off timing reading. The ObjC++ and Swift do not build in the cloud: the MacBook Pro
reading is `docs/plan/needs/13-native-6b-19-21-mbp.md`. No phone version: Mac wall plumbing.

**Takes and stills on a P3 wall.** Native Record (13-native-9, merged beside this) read every
half-float surface as extended sRGB; on a P3 wall its source space is now extended Display P3,
so a take's colours match the wall. A page's still (the helper's grab written to a PNG) is
tagged with P3's primaries and a 2.2 gamma (cHRM + gAMA) when the engine drew in P3; an sRGB
wall's still stays untagged. The enginehelper's new `P3 still` line reads the chunks of every
grab's PNG: the P3 wall's carry gAMA and cHRM with P3's red, the sRGB walls' carry none.

## Notes
- **13.8b**: not started this week; it slips past the Metal move. The temporal scaler needs the
  solver's velocity as a motion-vector texture beside the colour, a second field out of the
  engine (engine-seam work), and a jitter the plate does not have. The spatial path above is the
  one it would replace, and its timing split is where its arm would read.
- **13-native-6b-21**: MetalFX's HDR mode clamps values below 0; a plate drawn in the layer's
  own primaries has none, but an sRGB plate on a P3-tagged layer would, so the wall and the
  engine are kept on one gamut.
