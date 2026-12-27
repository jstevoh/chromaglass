import type { Preset } from './presets';

/**
 * Galaxy, made again as a spiral of lace (PLAN 59-60; the owner's pick of 2026-12-26, off films of
 * it in the Mac app on two songs).
 *
 * The old Galaxy sprayed dye in two arms, and dye is a cloud: the owner "really hate[s]" it. This
 * one is a clear film (Clear Film, wgsl/film.ts) fed as two arms (Film Arms, wgsl/filmArms.ts) with
 * the lamp moved out of the lens (Dark Field), so the only light is what the film's own edges bend
 * in: threads on true black. It has no dye of its own: the colour is the water's under it, gold in
 * the middle, magenta round it, blue and purple out in the arms (sim/areaLays.ts), and a quarter of
 * two gels in the ring (Ring Colour).
 *
 * What the numbers are for:
 *
 *   - Dye Budget 0.25. The light passes the dye, so less of it is brighter: at Saffron Lace's 0.7
 *     the films were 86 to 88% near black, at 0.25, with the outer rings laid thinner, 66 to 67%.
 *   - The middle is yellow with two drops of amber, not all amber as the first films had it: dye reddens as it gathers and as the
 *     magenta comes in, and amber was gold for five seconds and orange-red by eighteen. Yellow,
 *     fifteen seconds in at the same grid, is still gold.
 *   - Kick Bloom 0.25. The kick every look has pours at the core. At 1, forty seconds of it filled
 *     the dish with the core's yellow (filmed in the app, gold 70% of the light at 35 s and the arms
 *     all but gone); at 0 the arms held and their magenta ran into the middle (gold 14%). A little
 *     tops the core up. What a kick is seen by is Film Pulse, which moves light and pours nothing.
 *   - Its two places, the core and one out on an arm, pour glycerine. A soap or an oil area off to
 *     one side tore or thickened the film there and pushed the whole spiral to the dish's edge
 *     within ten seconds.
 *   - The kick is Film Pulse (light from the middle out along the arms) and the clap Film Stars
 *     (a new sky), so the two read apart. On film the clap reads 1.52 and 1.74 times its
 *     surroundings and the kick 1.18 (`reelreader beatlock`), where Saffron Lace's films read the
 *     kick alone. Depth 0.6 is the most a cord may have and still fade in with the look a step at a
 *     time (`npm run desk`); the front's height is the hit's, near the films' 0.7.
 */
export const SPIRAL_GALAXY: Preset = {
  id: 'spiral-galaxy',
  name: 'Galaxy',
  description: 'Two arms of glowing lace wound round a gold middle on black. Each kick runs out along the arms as light, and each clap scatters new stars.',
  settings: {
    lampGround: 1,
    darkField: 1,
    rheinberg: 0.25,
    rheinbergInner: 35,
    rheinbergOuter: 230,
    clearFilm: 0.55,
    clearFilmArms: 0.7,
    globalSpeed: 0.01343,
    surge: 0.35,
    layerCount: 1,
    blendMode: 'screen',
    gooeyEffect: 0.3,
    rotationSpeed: 0.12,
    centerGravity: 0,
    ledPlatform: false,
    ledMode: 'single',
    ledColor: '#000000',
    ledSpeed: 0,
    diffusionRate: 0,
    buoyancy: 0.1,
    advection: 0.45,
    damping: 0.985,
    heatDecay: 0.99,
    automateRate: 0.06,
    platePressure: 0.3,
    glassSmear: 0,
    rainDrip: 0,
    viscosity: 'thick',
    evaporationRate: 0.002,
    airVelocity: 0.02,
    vibrationFrequency: 0.05,
    audioImpact: 0.5,
    boundaryContrast: 0.3,
    saturationBoost: 1.2,
    dyeBudget: 0.25,
    glossiness: 0.2,
    postBlurRadius: 0.05,
    plateCurve: 0.2,
    transmission: 0.5,
    dishVignette: 0.3,
    lampHotspot: 0.35,
    bubbles: 0,
    kickBloom: 0.25,
    sceneMappings: [
      { source: 'hits', feature: 'kickHit', setting: 'clearFilmPulse', depth: 0.6 },
      { source: 'hits', feature: 'snareHit', setting: 'clearFilmStars', depth: 0.6 },
      { source: 'hits', feature: 'kickHit', setting: 'platePressure', depth: 0.25 },
    ],
    audioMappings: { velocity: 'bass', density: 'none', color: 'none', rotation: 'none' },
  },
};

/** Set it where the old Galaxy is listed, before the music's cords are laid on every look. */
export function laySpiralGalaxy(looks: Preset[]): void {
  if (looks.some(p => p.id === SPIRAL_GALAXY.id)) return;
  const at = looks.findIndex(p => p.id === 'galaxy');
  looks.splice(at < 0 ? looks.length : at, 0, SPIRAL_GALAXY);
}
