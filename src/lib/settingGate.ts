import type { VisualizerSettings } from '../types';
import { isClassicLensType, isPrismLensType } from './lensUi';
import { lensDialsActive, lensPrismActive } from './lensFile';

export interface SettingGateOpts {
  /** The back plate holds a look of its own, which draws as a second layer. */
  backLook?: boolean;
}

/**
 * A parent control is live: its dial past `above`, or a patch-bay cord aimed
 * at it. The plate draws the settings after the cords are added
 * (`sceneMap.ts`'s `ride`, current + value·depth·impact·travel), so a dial at
 * zero with a cord on it still moves: the music's stir cord sits on every look
 * whose Sound Drive is above zero (`lib/stir.ts`), Turbulence at zero or not.
 * A gate that read only the dial would grey a control that is working, which
 * is worse than leaving a dead one lit (found 2026-11-29 re-carrying #1017).
 */
function corded(settings: Partial<VisualizerSettings>, key: keyof VisualizerSettings): boolean {
  return (settings.sceneMappings ?? []).some(m => m.setting === key && m.area == null && m.depth !== 0);
}
function live(settings: Partial<VisualizerSettings>, key: keyof VisualizerSettings, above: number, rest = 0): boolean {
  const v = settings[key];
  return (typeof v === 'number' ? v : rest) > above || corded(settings, key);
}

/**
 * Why a control does nothing in the current settings, or `false` when it is
 * live.
 *
 * Shared by the desk panels (which keep every control mounted as a knob and
 * grey the inactive ones) and the settings and phone sheets, so every surface
 * agrees on which dials are gated off and tells the performer what turns each
 * one on. A gate is written only where the plate's own code skips the
 * setting's effect on the same condition, with the place named, because a
 * greyed control that in fact works is a control the performer stops
 * touching. Two were proposed and left out for that reason (QA-33b-4):
 * Turbulence Detail (the music's stir cord drives Turbulence on most looks)
 * and Glossiness (Dark Field and a loaded film read its slope with no Edge
 * Relief, `plateDarkField.ts`, `filmOver` in `wgsl/plate.ts`; the film is not
 * a setting this function can see).
 */
export function settingDisabledReason(
  key: keyof VisualizerSettings | string,
  settings: Partial<VisualizerSettings>,
  opts?: SettingGateOpts,
): string | false {
  // Asked only by the cases that need them, so a key's answer reads only the
  // fields its own gate depends on: `npm run deskmemo` runs every case on a
  // settings object that logs each field read, and holds that list to what its
  // source scan says the case reads (46h-2b). Computed up front, these two would
  // be read for every key and the runtime list could not tell the cases apart.
  const twoLayers = (): boolean => (settings.layerCount ?? 1) >= 2 || !!opts?.backLook || live(settings, 'layerCount', 1, 1);
  const camera = (): boolean => settings.renderStyle === 'photo' || (settings.macroZoom ?? 1) > 1.05;
  switch (key) {
    case 'focus':
    case 'aperture':
    case 'bloom':
    case 'chromaticAberration':
    case 'refraction':
    case 'cameraShutter':
      return !live(settings, 'camera', 0.001) && 'needs Lens above 0';
    case 'lensFNumber':
    case 'lensDistortion':
    case 'lensDispersion':
      // An own Lens Type (PLAN 31f-5) is never Classic: its own glass is drawn
      // with the same dials, so they are live whatever built-in `lensType` holds.
      return !lensDialsActive(settings, isClassicLensType) && !corded(settings, key) && 'needs Lens Type off Classic';
    case 'prismAngle':
      return !lensPrismActive(settings, isPrismLensType) && !corded(settings, 'prismAngle') && 'needs Prism Lens Type';
    case 'filmPhysics': {
      const thin = live(settings, 'thinFilm', 0.001);
      const zoom = (settings.macroZoom ?? 1) > 1.05;
      // On the wide plate (`wgsl/plate.ts`), bubble iridescence begins past 0.25.
      const irid = live(settings, 'iridescence', zoom ? 0.001 : 0.25);
      return !thin && !irid && 'needs Thin Film or Iridescence';
    }
    case 'soapFilmRate':
    case 'soapFilmAngle':
    case 'soapFilmTilt':
    case 'soapFilmLamp':
    case 'soapFilmElastic':
    case 'soapFilmThin':
      return !live(settings, 'soapFilm', 0.001) && 'needs Soap Film above 0';
    case 'glowShear':
    case 'glowRecharge':
      return !live(settings, 'glow', 0.001) && 'needs Glow above 0';
    case 'lensStop':
      return !live(settings, 'glitter', 0.001) && 'needs Glitter above 0';
    case 'tankFeed':
    case 'tankWeight':
    case 'tankNozzle':
    case 'tankDrain':
    case 'tankHue':
      return !live(settings, 'tank', 0.001) && 'needs Tank above 0';
    // With none on the glass `gelsOn` is false and the post chain skips them (post.ts). No cord can aim at Cut Gels (sceneMap.ts), so the dial is the whole of it.
    case 'cutKind':
    case 'cutSpeed':
    case 'cutCount':
    case 'cutSize':
    case 'cutLiquid':
    case 'cutLift':
    case 'cutKick':
    case 'cutSnare':
    case 'cutHats':
      return (settings.cutGels ?? 0) <= 0.001 && 'needs Cut Gels above 0';
    // Card has holes in it and no colour (gpu/wgsl/cutGels.ts `hole`).
    case 'cutHue':
    case 'cutSpread':
      if ((settings.cutGels ?? 0) <= 0.001) return 'needs Cut Gels above 0';
      return settings.cutKind === 'card' && 'needs gels, not black card';
    // The same for the slit-scan camera: at 0 it is not built.
    case 'slitShape':
    case 'slitSpeed':
    case 'slitReach':
    case 'slitAt':
    case 'slitSweep':
    case 'slitTurn':
    case 'slitFlash':
    case 'slitGel':
    case 'slitShut':
      return (settings.slitScan ?? 0) <= 0.001 && 'needs Slit-Scan above 0';
    // The particle fold runs only under `U.particles > 0.001` (wgsl/plate.ts, foldRaw).
    case 'particleMix':
      return !live(settings, 'particles', 0.001) && 'needs Dye Particles above 0';
    /*
      pigmentGrain runs under `U.granulation > 0.002`, and that uniform is
      granulation × (1 − Film Stock) (`plateUniforms.ts`): a full Film Stock
      lays its own grain in place of the pigment's.
    */
    case 'grainScale': {
      if (!live(settings, 'granulation', 0.002)) return 'needs Granulation above 0';
      return (settings.stock ?? 0) >= 0.9999 && !corded(settings, 'stock') && 'off at Film Stock 1';
    }
    // The second layer's zoom and its loop act only on `layerCount > 1` (wgsl/plate.ts, fluidSimulation.ts's layerIndex > 0).
    case 'layerScaleVariety':
    case 'backgroundLoop':
      return !twoLayers() && 'needs 2 Layers';
    /*
      Both uses return at |dz| ≤ 0.001 (plateTransmit.ts, caustic.ts), which
      is Projector Focus within about 0.00067 of the middle; 0.0006 so the
      gate never greys a focus the plate still draws. The camera paths skip
      it (caustic.ts, wgsl/plate.ts), and the back plate's rim needs two
      layers.
    */
    case 'boundaryContrast':
      if (camera()) return 'off in Photograph and Macro';
      return (
        Math.abs((settings.projectorFocus ?? 0.5) - 0.5) <= 0.0006 &&
        !corded(settings, 'projectorFocus') &&
        !twoLayers() &&
        'needs Projector Focus off 50% or 2 Layers'
      );
    /*
      wgsl/plate.ts blurs only when gooey × postBlur > 0.01, and Post Blur
      tops out at 1.5, so Gooey Blending at or under 0.0066 never blurs.
    */
    case 'postBlurRadius':
      return !live(settings, 'gooeyEffect', 0.0066) && 'needs Gooey Blending above 0';
    // Each old video machine reads its own dials only while it is up (gpu/videoSignal.ts `signalOn`, wgsl/videoSignal.ts).
    case 'tapeTear':
    case 'tapeRoll':
    case 'tapeSmear':
    case 'tapeSnow':
    case 'tapeLines':
      return !live(settings, 'tape', 0.001) && 'needs Worn Tape above 0';
    case 'colorizerBands':
    case 'colorizerTurn':
      return !live(settings, 'colorizer', 0.001) && 'needs Colouriser above 0';
    case 'rasterLines':
    case 'rasterHeight':
    case 'rasterSmooth':
      return !live(settings, 'raster', 0.001) && 'needs Scan Relief above 0';
    // Without the loop none of its passes run (gpu/post.ts `videoLoop`, `loopOn` ≤ 0.001); the mirrored view is filmed only under feedbackGlass > 0.001 (wgsl/videoLoop.ts).
    case 'feedbackZoom':
    case 'feedbackTurn':
    case 'feedbackShiftX':
    case 'feedbackShiftY':
    case 'feedbackDelay':
    case 'feedbackFocus':
    case 'feedbackPeaking':
    case 'feedbackContrast':
    case 'feedbackGain':
    case 'feedbackHue':
    case 'feedbackKey':
    case 'feedbackGlass':
    case 'feedbackEdge':
      return !live(settings, 'feedback', 0.001) && 'needs Video Feedback above 0';
    // The arms are a film's (gpu/fluid.ts feeds them only inside the film's stage), and the two strikes are the arms'.
    case 'clearFilmArms':
      return !live(settings, 'clearFilm', 0.001) && 'needs Clear Film above 0';
    case 'clearFilmPulse':
    case 'clearFilmStars':
      if (!live(settings, 'clearFilm', 0.001)) return 'needs Clear Film above 0';
      return !live(settings, 'clearFilmArms', 0.001) && 'needs Film Arms above 0';
    // The lumia's kernel is not run under `lumia ≤ 0.001` (gpu/lumia.ts throwLumia), so its metal's pace moves nothing then.
    // With Shuffle off no clock is armed (app/useShuffle.ts), so a look's stay counts down to nothing.
    case 'lookShuffleEvery':
      return (settings.lookShuffle ?? 'off') === 'off' && 'needs Shuffle on a Timer or on a Drop';
    case 'lumiaSpeed':
      return !live(settings, 'lumia', 0.001) && 'needs Lumia above 0';
    case 'feedbackGlassTurn':
      if (!live(settings, 'feedback', 0.001)) return 'needs Video Feedback above 0';
      return !live(settings, 'feedbackGlass', 0.001) && 'needs Half Mirror above 0';
    // The stock pass returns at `stock ≤ 0.001` (post.ts); grain size is read only under stockGrain > 0.001 (wgsl/post.ts).
    case 'stockGrain':
    case 'stockWeave':
    case 'stockGate':
      return !live(settings, 'stock', 0.001) && 'needs Film Stock above 0';
    case 'stockGrainSize':
      if (!live(settings, 'stock', 0.001)) return 'needs Film Stock above 0';
      return !live(settings, 'stockGrain', 0.001) && 'needs Grain above 0';
    case 'physicsLensDetail':
      return !live(settings, 'physicsLens', 0.001) && 'needs Physics Lens above 0';
    case 'ssfrGloss':
      return !live(settings, 'ssfrDroplets', 0.001) && 'needs 3D Droplets above 0';
    case 'causticDispersion':
      return !live(settings, 'photonCaustics', 0.001) && 'needs Photon Caustics above 0';
    case 'falloffRadius':
    case 'falloffSoftness':
      return Math.round(settings.falloffMode ?? 0) <= 0 && 'needs an Optical Zone';
    case 'tracerShimmer':
      return !live(settings, 'particleTracers', 0.001) && 'needs Lagrangian Tracers above 0';
    case 'physarumSense':
      return !live(settings, 'physarum', 0.001) && 'needs Slime Network above 0';
    case 'dlaBranching':
      return !live(settings, 'dlaGrowth', 0.001) && 'needs Crystal Growth above 0';
    default:
      return false;
  }
}
