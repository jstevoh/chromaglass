import type { Preset } from './presets';

/** Windblown: thick paint in strokes, some rooted and some free, with wind over it. */
export const WINDBLOWN: Preset = {
  id: 'windblown',
  name: 'Windblown',
  description: 'Thick brush strokes in sky and meadow colors. Bass sends slow gusts through the open paint while rooted clumps sway in place, and high notes make them shiver.',
  settings: {
    lampGround: 1,
    wind: 0.45,
    windFlutter: 0.22,
    brushwork: 0.4,
    shearThinning: 0.6,
    sideLight: 0.55,
    sideLightHue: 40,
    sideLightGel: 0.25,
    sideLightAngle: 140,
    globalSpeed: 0.008,
    layerCount: 1,
    blendMode: 'multiply',
    gooeyEffect: 0,
    rotationSpeed: 0,
    centerGravity: 0,
    ledPlatform: false,
    ledMode: 'single',
    ledColor: '#000000',
    ledSpeed: 0,
    diffusionRate: 0,
    buoyancy: 0,
    advection: 0.5,
    damping: 0.97,
    heatDecay: 0.99,
    automateRate: 0,
    platePressure: 0.1,
    glassSmear: 0,
    rainDrip: 0,
    viscosity: 'thick',
    evaporationRate: 0,
    airVelocity: 0,
    vibrationFrequency: 0,
    turbulenceScale: 0,
    // The music plays the wind and the brush, by the cords below. The hands Sound Drive rides are
    // there to turn up, and silent: their thin pour saved itself up and fell as one dark blue
    // ball the size of a clump, at 83 s and at 230 s of a four-minute film.
    audioImpact: 0,
    boundaryContrast: 0.2,
    saturationBoost: 1.05,
    dyeBudget: 0.7,
    glossiness: 0.5,
    postBlurRadius: 0,
    plateCurve: 0,
    transmission: 0.5,
    dishVignette: 0,
    lampHotspot: 0.15,
    bubbles: 0,
    kickBloom: 0,
    melodyWalk: 0,
    sceneMappings: [
      { source: 'bands', feature: 'bass', setting: 'wind', depth: 0.5 },
      { source: 'bands', feature: 'treble', setting: 'windFlutter', depth: 0.4 },
      { source: 'bands', feature: 'mid', setting: 'brushwork', depth: 0.25 },
      { source: 'hits', feature: 'snareHit', setting: 'brushwork', depth: 0.6, mode: 'gate', threshold: 0.3, attack: 0, release: 0.5 },
    ],
    audioMappings: { velocity: 'none', density: 'none', color: 'none', rotation: 'none' },
  },
};

/** Set it after Oil & Water, before the music's cords are laid on every look. */
export function layWindblown(looks: Preset[]): void {
  if (looks.some(p => p.id === WINDBLOWN.id)) return;
  const at = looks.findIndex(p => p.id === 'oil-and-water');
  looks.splice(at < 0 ? looks.length : at + 1, 0, WINDBLOWN);
}
