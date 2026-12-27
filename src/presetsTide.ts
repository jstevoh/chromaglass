import type { Preset } from './presets';
import { PRESS_ATTACK_S, PRESS_RELEASE_S } from './lib/musicCords';

export const TIDE_POOL: Preset = {
  id: 'tide-pool',
  name: 'Tide Pool',
  description: 'Pebbles, shells and soft washes of colour on a white-lit dish, a second pool showing through the first: striped, ribbed and spotted, each with the thin dark edge a wash leaves as it dries.',
  settings: {
    lampGround: 1,
    oilTension: 0.005,            // enough to hold an edge under a press (at 0 it tore into teeth and threads), too little to round a small pebble into a disc within twenty seconds, as 0.02 and 0.05 did
    oilThickness: 1,
    oilBodies: 1,
    filmHold: 1,
    globalSpeed: 0.008,
    surge: 0.2,
    layerCount: 2,
    blendMode: 'multiply',
    gooeyEffect: 0,
    rotationSpeed: 0.2,           // a turn in three and a half minutes: at 0.01 the first films stood still (0.28% of the width a second; it is 1.2% now)
    rockStyle: 'sway',            // one slow lean a bar (lib/rockStyles.ts): the liquid here is thick, and a quick tip only makes its edges twitch
    centerGravity: 0,
    ledPlatform: false,
    ledMode: 'single',
    ledColor: '#000000',
    ledSpeed: 0,
    bubbles: 0,
    beads: 0,
    turbulenceScale: 0,
    vorticityConfinement: 0,
    diffusionRate: 0,
    buoyancy: 0,
    advection: 0.45,
    damping: 0.985,
    heatDecay: 0.99,
    automateRate: 0,
    kickBloom: 0,
    platePressure: 0.2,
    glassSmear: 0,
    rainDrip: 0,
    viscosity: 'thick',
    evaporationRate: 0,
    airVelocity: 0,
    vibrationFrequency: 0,
    audioImpact: 0.6,
    boundaryContrast: 0,
    edgeRelief: 0,
    crispEdges: 1,
    granulation: 0,
    saturationBoost: 1,
    dyeBudget: 0.5,
    glossiness: 0,
    postBlurRadius: 0,
    depthDrag: 1.2,
    transmission: 0.4,
    dishVignette: 0,
    lampHotspot: 0.1,
    sceneMappings: [],
    audioMappings: { velocity: 'none', density: 'none', color: 'none', rotation: 'none' },
  },
};

/** Set Tide Pool among the house looks, after Chemical Garden (or at the end, if that look is gone). */
export function layTideLooks(looks: Preset[]): void {
  if (looks.some(p => p.id === TIDE_POOL.id)) return;
  const at = looks.findIndex(p => p.id === 'chemical-garden');
  looks.splice(at < 0 ? looks.length : at + 1, 0, TIDE_POOL);
}

/**
 * Tide Pool's own hands on the music, in place of the ones every look is given.
 *
 * The family's cords would undo this look within a song: the mids stir the
 * dish, which draws eighty laid edges out into threads and then into one
 * grey-brown; the kick, the melody and the swell each pour from the look's
 * dyes, eight of them, whose sum is that same brown; and the kick lets
 * bubbles go, which a wash of paint has none of. So this look is given only what
 * a wet painting does:
 *
 * - The snare is a fingertip on the glass, on a body in the pool in front. The gap
 *   closes under it, the colour is squeezed out into a ring and the middle goes
 *   pale, which is the bloom a wet brush leaves in a damp wash; as the finger
 *   lifts, the liquid comes back and the wash heals. A drop of clean water was
 *   tried first, as the painter does it. Water will not mix into an oil body,
 *   so each one stayed as a hard white hole, a song's worth of them for good.
 * - The kick does the same, broader, on a body in the pool behind and across
 *   the dish from it, so the two drums are seen at two depths and in two
 *   places (lib/plateAreas.ts).
 * - The bass leans a broad slow palm on the pool behind, and the washes there
 *   swell and settle back. It leaned on the pool in front at first. A press
 *   pushes liquid all across its plate, and carrying a pattern to and fro on
 *   the grid blurs it, so that palm cost the front its ribs and spots and
 *   slid the whole picture by 0.8 of a pixel on a hit (0.25 without it).
 * - The snare also gives the water behind one short stir, and none of the
 *   liquid in front: the pale washes shiver behind shapes that hold still.
 * - The cymbals bring up the grain: pigment lying in the tooth of the paper,
 *   which shows as they come in and is gone as they stop.
 */
export function finishTidePool(looks: Preset[]): void {
  const s = looks.find((p) => p.id === TIDE_POOL.id)?.settings;
  if (!s) return;
  // No pulse and no heat, so no route for them; Kick Bloom's pour and its air stay on the desk at 0, there to turn up as on every look.
  s.audioMappings = { ...(s.audioMappings ?? { velocity: 'bass', color: 'none', rotation: 'none' }), density: 'none' };
  const spare = (s.sceneMappings ?? []).filter(m => m.role === 'bloom' || m.role === 'air')
    .map(m => ({ ...m, masters: [...new Set([...(m.masters ?? []), 'kickBloom' as const])] }));
  // The kick's is first: Bass Boost and the desk read a look's first press as its squeeze, and a look that pours nothing is squeezed on the kick (presetsBeat.ts PRESS_ONLY).
  s.sceneMappings = [
    { source: 'hits', feature: 'kickHit', setting: 'areaPress', depth: 0.5, mode: 'gate', threshold: 0.4, attack: PRESS_ATTACK_S, release: PRESS_RELEASE_S, area: 0, wander: 0.2, layer: 1, masters: ['audioImpact'], role: 'press' },
    { source: 'hits', feature: 'snareHit', setting: 'areaPress', depth: 0.5, mode: 'gate', threshold: 0.3, attack: PRESS_ATTACK_S, release: PRESS_RELEASE_S, area: 1, wander: 0.2, layer: 0, masters: ['audioImpact'], role: 'press' },
    { source: 'sound', feature: 'bass', setting: 'areaPress', depth: 0.25, mode: 'follow', attack: 0.4, release: 1.2, wander: 0.7, size: 0.6, layer: 1, masters: ['audioImpact'], role: 'press' },
    { source: 'hits', feature: 'snareHit', setting: 'turbulenceScale', depth: 0.25, mode: 'gate', threshold: 0.3, attack: 0, release: 0.3, layer: 1 },
    { source: 'bands', feature: 'band7', setting: 'granulation', depth: 0.3 },
    ...spare,
  ];
}
