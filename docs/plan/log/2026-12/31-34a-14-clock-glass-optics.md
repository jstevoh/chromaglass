# 34a-14: Analog Clock-Glass Optics & Forward Ray-Traced Caustics

Ships: 34a-14

Unlocks ChromaGlass's existing physical-optics pipeline on backlit oil-and-water clock-glass dishes (`clock-glass`, `splodascope`, `foam-cells`, `opal-lava`) via a dedicated overlay module (`src/presetsOptics.ts`) without growing `src/presets.ts` past its byte ceiling or disturbing `classic` (`npm run classicdish`):

- **Razor-sharp 1-pixel oil-water menisci (`crispEdges: 1`, `gooeyEffect: 0`, `postBlurRadius: 0`):** Replaces blurry 4-cell solver phase bands on `clock-glass`, `splodascope`, `foam-cells`, and `opal-lava` with crisp antialiased optical interfaces (`wgsl/plateInterface.ts`).
- **Dormant forward ray-traced caustics activated (`PlateCaustics` + `PlateSurface`):** Sets `projectorFocus` (`0.63–0.66`), `boundaryContrast` (`0.58–0.66`), and real half-round `meniscus` curvature (`0.65–0.72`), and places all four dishes on `Light = Physical` (`src/presetsLight.ts`) so `PlateSurface` feeds the 3D multi-interface ray mesh (`causticRaysSurface`) and the filmic tone curve preserves incandescent focal caustic arcs without flat highlight clipping.
- **Derived-look isolation (`src/presetsLay.ts`):** Runs `layAnalogOptics` and `layLightLooks` after `laySlitLooks` so derived copies (`bead-mandala`, `broken-signal`, `moire-garden`) keep their own `Light` and `Focus` settings.
- **Full-spectrum musical choreography beyond bass:** Routes melodic pitch (`note`) to `projectorFocus` (smoothly racking caustic focal arcs across curved oil lenses), `tonalHigh` to `boundaryContrast`, `hats` to `vorticityConfinement`, and `tonalMid` to `oilTension`.

## Found
- **34a-14** (S, open): Activate dormant `PlateCaustics`, `PlateSurface`, `crispEdges: 1`, real `meniscus` curvature, and non-bass optical modulation on backlit oil-and-water dishes (`clock-glass`, `splodascope`, `foam-cells`, `opal-lava`).

## Notes
- **34a-14**: Verified with side-by-side PRE | POST real-WebGPU renders plus `npm run plate`, `npm run panel`, `npm run sizes`, `npm run readmes`, `npm run lampcontrol`, `npm run planlog`, `npm run lint`, and `npm run build`.
