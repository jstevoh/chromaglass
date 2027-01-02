import type { Preset } from './presets';

/**
 * Ferro Drop (PLAN 29e): one black ferrofluid drop walked calmly through
 * three dyes, followed by a closeup lens that rides it, with no cells and no
 * labyrinth round it.
 *
 * It is in a module of its own, beside presets.ts, for the reason Soap Film
 * and Louche are: presets.ts stands at the size line `npm run sizes` holds
 * (100 KB), and the look as it was first written into that file took it 81
 * bytes past the line. Nothing about the look changed in the move; it sits
 * in PRESETS at the place it was written, before Roy, 1963, so the order of
 * the looks in the picker is the one the build chose.
 *
 * What the settings are for. The drop is the subject, so everything that
 * would draw the eye off it is at nought: the labyrinth and the macro cells
 * are off, the hue journey is off, and the plate turns and flows at about a
 * hundredth of full speed, slow enough that the magnet's walk (magnetWalk)
 * is the motion you see. The phase field is nearly full and sharp, which is
 * what keeps the ferrofluid one drop with a rim and not a grey wash. The lens
 * (macroCamera 'follow', zoom 2) chases at 0.6, a little quicker than the
 * default 0.4, so it stays on the drop when the kick tugs the magnet. `npm
 * run ferrodroplook` measures the look against its pass marks.
 */
export const FERRO_DROP: Preset = {
  id: 'ferro-drop',
  name: 'Ferro Drop',
  description: 'One black ferrofluid drop walked slowly through three colours under a closeup lens that rides it, with no cells or labyrinth round it.',
  settings: {
    ferroLabyrinth: 0,
    macroCells: 0,
    hueJourney: 0,
    globalSpeed: 0.004,
    surge: 0.05,
    layerCount: 1,
    blendMode: 'screen',
    gooeyEffect: 0.04,
    rotationSpeed: 0.006,
    centerGravity: 0.10,
    ledPlatform: true,
    ledMode: 'single',
    ledColor: '#1f2b4d',
    ledSpeed: 0,
    diffusionRate: 0,
    buoyancy: 0.08,
    advection: 0.12,
    damping: 0.994,
    heatDecay: 0.994,
    automateRate: 0.02,
    platePressure: 0.20,
    glassSmear: 0,
    rainDrip: 0,
    viscosity: 'thick',
    evaporationRate: 0.002,
    airVelocity: 0.008,
    vibrationFrequency: 0,
    audioImpact: 0.30,
    boundaryContrast: 0.76,
    crispEdges: 0.86,
    saturationBoost: 1.82,
    dyeBudget: 0.94,
    glossiness: 0.58,
    postBlurRadius: 0,
    phaseAmount: 0.74,
    phaseScale: 0.68,
    phaseSharp: 0.92,
    phaseDisplace: 1,
    mazeDetail: 1,
    magnetStrength: 0.94,
    magnetHeight: 0.10,
    magnetWalk: 0.08,
    macroMode: true,
    macroCamera: 'follow',
    macroZoom: 1.32,
    macroChase: 0.32,
    macroHold: 8,
    macroRelief: 0.92,
    beatSqueeze: 0,
    lampHotspot: 0.04,
    secondLamp: 0,
    exposure: 0,
    sceneMappings: [
      { source: 'bands', feature: 'bass', setting: 'magnetStrength', depth: 0.05, masters: ['audioImpact'] },
      { source: 'bands', feature: 'tonalHigh', setting: 'phaseSharp', depth: 0.14 },
    ],
    audioMappings: { velocity: 'bass', density: 'mid', color: 'treble', rotation: 'none' },
  }
};
