# src/gpu/wgsl/plate

The plate composite's passes and shared WGSL includes (PLAN 50e), split from `../plate.ts` as a pure move with every assembled shader variant byte-for-byte identical. `../plate.ts` joins them through `plateWgsl` and re-exports `DERIVE_WGSL`, `FINISH_WGSL`, `DISPLAY_BINDINGS`, `VIEW`, `PARTICLE_FOLD`, `DISPLAY_MAIN` and `PLATE_PARTS`.

## Files, roughly in the order `plateWgsl` and the passes read them

- `shared.ts`: shared includes read by both `derive.ts` and the display pass: `HEAD` (`PLATE_STRUCT`, uniform and sampler bindings, `tex2`, `modf2`), `SAMPLING` (Catmull-Rom `bicubicSigned` and `textureBicubic`, `decodeDensity`, Beer-Lambert `lampThrough` and `lightThrough`, `LIGHT_WGSL`, `PROJECTOR_WGSL`, milk reflectance, `onGround`, `onMilkyGround` (the same with the milk handed over), `groundOf`, `saturate3`, `reliefOf`, `PH_WGSL`, `chemOnGround`), `DECODE` (`blurAlpha`, `decodeFluid`, `SLOPE_WGSL`, `gradNormal`), and `VERT` (full-screen quad vertex stage and `FLIP_Y`).
- `lighting.ts`: `LIGHTING` (`sobelNormal`, `lampDir`, `thinFilmColour`, Airy soap-film lookup `filmTableAt` and `filmColourAt`, `LAMP_FIELD_WGSL`, `RING_LIGHT_WGSL`, `EDGE_LIGHT_WGSL`, `CLOSEUP_DEPTH_WGSL`, `BUBBLE_FILM_WGSL`, `uvToFluid`, `fluidFlow`, `milkScatterHalo`, `milkTransmission`) and `GEOMETRY` (`layerDish`, `dishToPlate`, `applyBlend`, `ledColor`).
- `detail.ts`: `NOISE` (hashes, `vnoise`, `fbm3`, `pigmentGrain`, `grainedDepth`), `CELLS` (`cellHeight`, `cellField`, `lacing`), and `MACRO` (`resolved`, `decodeFluidRaw`, `decodeFluidDof`, `macroDetail`).
- `derive.ts`: `DERIVE_WGSL`, the derive pass (`SURFACE_PATH_WGSL`, `VIEW_PROPS_WGSL`, `pouredDn`, `DYE_INDEX_WGSL`, `oplIor`, `CALC_OPL_WGSL`, `layerSrc` at binding 9 for Marangoni pool depth h₀·H, `oplAt`, `deriveTexel`).
- `finish.ts`: `FINISH_WGSL`, the finish helpers (`DITHER_HASH_WGSL`, `gradeMix`, `mixBlendOf`, `blendRowKeyed`, `blendRow`, `markLayer`, `finishLight`, `ditherOut`, `finishFrame`, `PICTURE_OUT_WGSL`), shared by the display pass and `../post.ts`, `../glint.ts` and `../focus.ts`.
- `view.ts`: `DISPLAY_BINDINGS` (bindings 2 to 17 and `oilDyeBuf` at 21), `VIEW` (`viewTexel`, `viewAt`, `INTERFACE_WGSL`, drop and bubble aperture constants, `dropHalfGap`, `BEAD_SHAPE_WGSL`, `dropFlat`, `dropBand`, `TRANSMIT_WGSL`, `BUBBLE_SHAPE_WGSL`, `FILM_DYE_WGSL`, `DROP_LENS_WGSL`, `VIEW_OPTICS`), and `PARTICLE_FOLD` (`foldRaw`, `decodeFluidOne` the decode at one point, `decodeFluidParts` which calls it once, or under a camera lens in the closeup once for each tap of the layer's thin-lens disc `U.closeLens` and averages them as light, PLAN 38q-2).
- `mixer.ts`: `DISPLAY_MIXER_WGSL`, `FsOut` and the Mixer's sources (`mixLevelled`, `ledLight`, `gelColor`, `lumiaLight`, `FILM_FRAME_WGSL`, `LAMP_MIX_WGSL`, `screenOver`, `mixSourcesAt`).
- `lumia.ts`: the light off the Lumia row's bent metal (PLAN 59-36): `LUMIA_LAW` built from `src/lib/lumia.ts`, `LUMIA_KERNEL` (the coarse grid, `LUMIA_COLUMNS` by `LUMIA_ROWS`, `../../lumia.ts` runs it) and `LUMIA_WGSL`, the display's `lumiaLight` reading it at binding 28.
- `mirrors.ts`: `MIRRORS_WGSL` (`kaleidoUv`, `mirrorEdge`): the kaleidoscope's fold, and the frame's edges as mirrors, so a turned wedge never draws the edge out into bars (PLAN 59-42, `npm run mirrors`). Called from `layer0.ts`.
- `wax.ts`: `WAX_WGSL` (`waxLamp`): the oil lit as a lava lamp's wax by a bulb under the plate (Wax Glow, PLAN 59-37), and the law's constants (`WAX_REACH`, `WAX_EXTINCTION`, `WAX_TURNED`, `WAX_FACING`, `WAX_FALL`, `WAX_BULB_Y`), which `npm run waxglow` holds it to. Called from `phaseChem.ts`, nothing while the setting is 0.
- `benDay.ts`: `DISPLAY_BENDAY_WGSL`, the five-ink Ben-Day separation, green/violet overprints, `BENDAY_OUTLINE_WGSL` and `benDay`.
- `layer0.ts`: `DISPLAY_LAYER0_WGSL`, `@fragment fn fs` entry, kaleidoscope, closeup depth of field, paper and lamp ground, and Layer 0's `surfaceRays`, `dropLens`, decode, granulation, `surfaceNormal`, relief, lacing, plate cells, closeup detail and photo / `onMilkyGround` composite.
- `phaseChem.ts`: `DISPLAY_PHASE_CHEM_WGSL`, Layer 0's ferrofluid razor edge, meniscus glint, standing domes with `ringTop`, closeup `ferroDropSeen`, sub-grid strands, oil rim, `pupilLight` and `wallLight0`, pH indicator, BZ and Liesegang reactions, `thinFilmOver`, `coversOver`, front-plate mixer grade and `mixBelowBack`.
- `layer1.ts`: `DISPLAY_LAYER1_WGSL`, Layer 1 (back plate) `backRay`, `backFluid`, decode, granulation, `wall1` (the back plate's traced wall light, `wallLight1`, laid on its dye, its clear oil and its lamp ground whenever the wall is what is drawn, PLAN 52-8c; under the dark-field ring it stays 1 and the dye alone takes `wallLight1`, as before, the ring's defocus being the focus pass's), boundary contrast, lacing, meniscus, closeup detail and single-lamp / Two Projectors / `backRingLight` composite.
- `bubblesDrops.ts`: `DISPLAY_BUBBLES_DROPS_WGSL`, stage hot-spot, `microDropsFlow` satellite droplets, `airHere` bubbles and `beadAt` clear and dyed oil drops.
- `bubbleLit.ts`: `BUBBLE_LIT_WGSL`, how the plate reads the light the bubbles threw (PLAN 38h-16ap): in place of the bulb's inside a bubble, added through the dye outside one; `LANDED_FROM` and `LANDED_WHOLE`, the throws (metres) between which it fades in. `wetFilm`: what the dyed film a bubble leaves on the glass takes from the lamp inside it (Bubble Tint, PLAN 38h-16bk).
- `display.ts`: `DISPLAY_MAIN`, joining `DISPLAY_MIXER_WGSL`, `DISPLAY_BENDAY_WGSL`, `DISPLAY_LAYER0_WGSL`, `DISPLAY_PHASE_CHEM_WGSL`, `DISPLAY_LAYER1_WGSL` and `DISPLAY_BUBBLES_DROPS_WGSL` with the closing stage pass (dish rims, over-plate `polar` and `mixSourcesAt`, `lampWarmth`, dish vignette, `gradeOut`, `benDay`, and `pictureOut` / `FsOut` output).

## Contracts

- Pure WGSL strings and shared constants only: imports sibling WGSL modules under `..` and number-only helpers in `src/lib` (`filmTable`, `phIndicator`), never a WebGPU device, `components/` or `hooks/`.
- `../plate.ts` keeps all public exports (`DERIVE_WGSL`, `FINISH_WGSL`, `DISPLAY_BINDINGS`, `VIEW`, `PARTICLE_FOLD`, `DISPLAY_MAIN`, `PLATE_PARTS`, `plateWgsl`), so external callers import `../plate.ts`.

## Checks

`npm run wgsl`, `npm run leandisplay`, `npm run samelook`, and the composite checks listed in `../README.md`. A moved constant: `npm run checkguard`.
