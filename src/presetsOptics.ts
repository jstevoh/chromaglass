import type { Preset } from './presets';
import type { SceneMapping, VisualizerSettings } from './types';

/**
 * Analog clock-glass optics & forward ray-traced caustics overlay (PLAN 34a-14).
 *
 * Activates three dormant physical-optics subsystems on backlit oil-and-water
 * dishes (`clock-glass`, `splodascope`, `foam-cells`, `opal-lava`) without
 * altering `presets.ts` (which sits at its byte ceiling) or disturbing
 * `classic` (`npm run classicdish` requires `lightModel: 0` and zero outer
 * halo):
 *
 *   1. `crispEdges: 1` with `gooeyEffect: 0` and `postBlurRadius: 0`, replacing
 *      blurry 4-cell solver phase bands with a one-pixel antialiased oil-water
 *      interface (`wgsl/plateInterface.ts`).
 *   2. Forward ray-traced wall caustics (`PlateCaustics`, `gpu/caustic.ts`)
 *      via `projectorFocus` slightly off the liquid (`0.63..0.66`, ~25–42 mm
 *      virtual throw) and `meniscus` curvature (`0.62..0.72`), paired with
 *      `Light = Physical` (`presetsLight.ts`) so `PlateSurface` feeds the 3D
 *      multi-interface ray mesh (`causticRaysSurface`) and the filmic tone
 *      curve keeps bright caustic arcs incandescent rather than clipping flat.
 *   3. Full-spectrum musical choreography beyond bass: melodic pitch (`note`)
 *      racks `projectorFocus` through the oil lenses' focal plane, `tonalHigh`
 *      sharpens `boundaryContrast`, `hats` sparks fine interstitial vorticity,
 *      and `tonalMid` sculpts interfacial `oilTension`.
 */
interface AnalogOpticsOverlay {
  patch: Partial<VisualizerSettings>;
  cords: readonly SceneMapping[];
}

const ANALOG_OPTICS: Readonly<Record<string, AnalogOpticsOverlay>> = {
  'clock-glass': {
    patch: {
      crispEdges: 1,
      gooeyEffect: 0,
      postBlurRadius: 0,
      projectorFocus: 0.66,
      boundaryContrast: 0.66,
      meniscus: 0.72,
      edgeRelief: 0.22,
      dyeBudget: 0.42,
    },
    cords: [
      { source: 'hits', feature: 'kickHit', setting: 'platePressure', depth: 0.25 },
      { source: 'hits', feature: 'snareHit', setting: 'fingering', depth: 0.25 },
      { source: 'bands', feature: 'note', setting: 'projectorFocus', depth: 0.14 },
    ],
  },
  splodascope: {
    patch: {
      crispEdges: 1,
      gooeyEffect: 0,
      postBlurRadius: 0,
      projectorFocus: 0.65,
      boundaryContrast: 0.62,
      meniscus: 0.65,
      edgeRelief: 0.18,
    },
    cords: [
      { source: 'hits', feature: 'kickHit', setting: 'platePressure', depth: 0.3 },
      { source: 'bands', feature: 'hats', setting: 'vorticityConfinement', depth: 0.16 },
      { source: 'bands', feature: 'note', setting: 'projectorFocus', depth: 0.13 },
    ],
  },
  'foam-cells': {
    patch: {
      crispEdges: 1,
      gooeyEffect: 0,
      postBlurRadius: 0,
      projectorFocus: 0.63,
      boundaryContrast: 0.58,
      meniscus: 0.65,
      edgeRelief: 0.2,
    },
    cords: [
      { source: 'hits', feature: 'kickHit', setting: 'platePressure', depth: 0.2 },
      { source: 'bands', feature: 'tonalMid', setting: 'oilTension', depth: 0.1 },
      { source: 'bands', feature: 'note', setting: 'projectorFocus', depth: 0.12 },
    ],
  },
  'opal-lava': {
    patch: {
      crispEdges: 1,
      gooeyEffect: 0,
      postBlurRadius: 0,
      projectorFocus: 0.65,
      boundaryContrast: 0.62,
      meniscus: 0.65,
      edgeRelief: 0.18,
    },
    cords: [
      { source: 'hits', feature: 'kickHit', setting: 'platePressure', depth: 0.32 },
      { source: 'hits', feature: 'snareHit', setting: 'physicsLens', depth: 0.22 },
      { source: 'bands', feature: 'note', setting: 'projectorFocus', depth: 0.14 },
    ],
  },
};

/** Apply crisp meniscus rims, forward ray-traced caustics and non-bass optical cords to backlit oil-water dishes (PLAN 34a-14). */
export function layAnalogOptics(looks: Preset[]): void {
  for (const look of looks) {
    const spec = ANALOG_OPTICS[look.id];
    if (!spec) continue;
    // Keep any non-plate-patch helper cords (area cords, stir/slide/shake cords) while replacing the 2-3 fast plate patches cleanly.
    const keep = (look.settings.sceneMappings ?? []).filter(
      (m) => m.setting === 'turbulenceScale' || m.setting === 'glassSmear' || m.setting === 'faraday' || m.setting.startsWith('area'),
    );
    look.settings = {
      ...look.settings,
      ...spec.patch,
      sceneMappings: [...keep, ...spec.cords],
    };
  }
}

/** The backlit oil-water looks upgraded with analog clock-glass caustics and crisp meniscus rims. */
export const ANALOG_OPTICS_LOOKS: readonly string[] = Object.keys(ANALOG_OPTICS);
