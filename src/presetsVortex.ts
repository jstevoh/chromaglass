import type { Preset } from './presets';

/**
 * Vortex Rings (PLAN 56-1b), in a module of its own beside presets.ts
 * because that file is over the size limit (`npm run sizes`) and holds at
 * its ceiling. presetsLay.ts sets it among the house looks after Chemical
 * Garden, before the music's cords are laid on every look.
 *
 * What was asked (the owner, 2026-12-05, after a preview of two smoke rings
 * colliding head on): not a separate mode and no new liquid, a look of its
 * own. So: clear dark water, deep enough for a ring to run, and the ring
 * layer (sim/vortexRingsLayer.ts) on, two rings fired head on in three
 * dimensions over the plate, their slice painted into the water, their light
 * rising with the spin in their cores. Edge sets the race between stretching
 * and viscosity (the Reynolds number), and the music fires the rings: the
 * kick fires a pair whenever none is running, and the bass puts its weight
 * behind the next pair's speed. Nothing else in the music moves the water.
 *
 * Every other number is a still, dark plate:
 *  - the lamp off and no LED platform, so the rings' light is the light;
 *  - thin water, no gap (the water is deep: the Rings tool's 2D pairs run
 *    as far here as anywhere), no stir, no swirl (vorticity confinement
 *    0: it would invent spin the rings did not make), no turntable;
 *  - the paint fades in a couple of seconds (evaporation 0.25: 0.995 a
 *    step, half gone in about 2.3 s at sixty steps a second), so the slice
 *    reads as the rings' wake, not a pile of every collision before;
 *  - no automatic hands: Evolve off and no beads or bubbles, so the only
 *    things in the water are the rings and whatever a hand adds;
 *  - the music's own wiring off (no stir from its loudness, no colour from
 *    it, no rotation) and Sound Drive at 0, so the music's hands every look
 *    is given (lib/musicCords.ts: the kick's bloom, the mids' stream, the
 *    swell) pour nothing: the kick and the bass reach the water through the
 *    rings alone (the layer hears them whatever Sound Drive is). A performer
 *    who wants the hands too turns Sound Drive up.
 */
export const VORTEX_RINGS: Preset = {
  id: 'vortex-rings',
  name: 'Vortex Rings',
  description: 'Two smoke rings fired head on through dark water, in three dimensions over the plate: each grows as it meets the other, its core is drawn thin and spins faster and glows brighter, and its slice is painted into the water where it crosses. Edge races the stretching against the water\'s thickness; the kick fires a new pair.',
  settings: {
    vortexRings: 1,
    vortexEdge: 0.88,
    vortexSpeed: 1,
    vortexAngle: 0,
    vortexLight: 1,
    vortexHold: 0,
    vortexHueA: 325,
    vortexHueB: 190,
    vorticityConfinement: 0,
    globalSpeed: 0.0126,
    surge: 0,
    layerCount: 1,
    blendMode: 'screen',
    gooeyEffect: 0.2,
    rotationSpeed: 0,
    centerGravity: 0,
    ledPlatform: false,
    ledMode: 'single',
    ledColor: '#000000',
    ledSpeed: 0.0,
    lampGround: 0,
    dyeBudget: 0.25,
    bubbles: 0,
    beads: 0,
    diffusionRate: 0.00005,
    buoyancy: 0,
    advection: 0.45,
    damping: 0.99,
    heatDecay: 0.995,
    automateRate: 0,
    platePressure: 0,
    glassSmear: 0,
    rainDrip: 0,
    viscosity: 'thin',
    gapThickness: 0,
    evaporationRate: 0.25,
    airVelocity: 0,
    vibrationFrequency: 0,
    turbulenceScale: 0,
    audioImpact: 0,
    boundaryContrast: 0.2,
    saturationBoost: 1.1,
    transmission: 0.4,
    dishVignette: 0.4,
    /*
      Two answers to the drums, as every look carries (PLAN 28i-3b), and both
      on the rings rather than the water, so the plate keeps only the slice
      the cores paint: the kick fires a pair whenever none is running, and
      its patch onto Ring Speed makes that pair the harder for a harder kick;
      the snare lifts Spin Light, so a running pair flares on the backbeat.
    */
    sceneMappings: [
      { source: 'hits', feature: 'kickHit', setting: 'vortexSpeed', depth: 0.25 },
      { source: 'hits', feature: 'snareHit', setting: 'vortexLight', depth: 0.25 },
    ],
    audioMappings: { velocity: 'none', density: 'none', color: 'none', rotation: 'none' },
  },
};

/** Set Vortex Rings among the house looks, after Chemical Garden (or at the end, if that look is gone). */
export function layVortexLooks(looks: Preset[]): void {
  if (looks.some(p => p.id === VORTEX_RINGS.id)) return;
  const at = looks.findIndex(p => p.id === 'chemical-garden');
  looks.splice(at < 0 ? looks.length : at + 1, 0, VORTEX_RINGS);
}
