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
    globalSpeed: 0.01125,
    surge: 0.35,
    layerCount: 1,
    blendMode: 'screen',
    gooeyEffect: 0.06,
    rotationSpeed: 0.02,
    centerGravity: 0.15,
    ledPlatform: true,
    ledMode: 'single',
    ledColor: '#f5efe6',
    ledSpeed: 0,
    diffusionRate: 0,
    buoyancy: 0.2,
    advection: 0.35,
    damping: 0.985,
    heatDecay: 0.99,
    automateRate: 0.08,
    platePressure: 0.3,
    glassSmear: 0,
    rainDrip: 0,
    viscosity: 'thick',
    evaporationRate: 0.003,
    airVelocity: 0.02,
    vibrationFrequency: 0,
    audioImpact: 0.5,
    boundaryContrast: 0.68,
    crispEdges: 0.76,
    saturationBoost: 1.65,
    dyeBudget: 1.0,
    glossiness: 0.82,
    postBlurRadius: 0,
    phaseAmount: 0.9,
    phaseScale: 0.52,
    phaseSharp: 0.92,
    phaseDisplace: 1,
    mazeDetail: 0.95,
    magnetStrength: 0.96,
    magnetHeight: 0.08,
    magnetWalk: 0.3,
    macroMode: true,
    macroCamera: 'follow',
    macroZoom: 2,
    macroChase: 0.6,
    macroHold: 5,
    macroRelief: 0.92,
    beatSqueeze: 0,
    lampHotspot: 0.15,
    secondLamp: 0.1,
    exposure: 0,
    sceneMappings: [
      { source: 'hits', feature: 'kickHit', setting: 'magnetStrength', depth: 0.14, mode: 'gate', threshold: 0.45, attack: 0.08, release: 0.65, masters: ['audioImpact'] },
      { source: 'bands', feature: 'tonalHigh', setting: 'phaseSharp', depth: 0.2 },
    ],
    audioMappings: { velocity: 'bass', density: 'mid', color: 'treble', rotation: 'none' },
  }
};
