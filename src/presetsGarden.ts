import type { Preset } from './presets';

/**
 * Chemical Garden (PLAN 48t), the look made for the garden's two bottles, in
 * a module of its own beside presets.ts for the reason presetsOuzo.ts gives
 * (that file is at its size ceiling). presetsLay.ts sets it among the house
 * looks after Louche, before the music's cords are laid on every look.
 *
 * What it is. A dish of water glass, sodium silicate in water, between the
 * two glasses (Water Glass 1, so the dish's own water holds the bottle's
 * silicate), and a dropper of metal salts: each salt that lands meets the
 * silicate at its edge and precipitates there at once as a solid wall
 * (lib/garden.ts). The next drop on the same place pushes against what the
 * last one built, and the salt finds its way out wherever the wall is
 * weakest, so the walls branch and the garden grows. Every drop's colour is
 * its salt's (the dye it is poured with): cobalt's blue, copper's teal,
 * iron's rust and nickel's green, the four dyes of the dish.
 *
 * The liquid is water glass, so the dish is about fifteen times water's
 * viscosity (Thickness 0.39 on the thin gap's log scale: 15 cSt), and the
 * salt solution, nearly water, is the thinner liquid pushing into the
 * thicker one, which is the Saffman–Taylor case: its front fingers on its
 * own, and the walls the fingers grow keep their shape.
 *
 * The garden is grown by a syringe pump (sim/pump.ts, PLAN 48t-5), as a
 * real confined garden is: the salt pushed in steadily at one point for
 * twenty seconds, then the needle moved to fresh silicate, every fourth run
 * Water Glass pushed back into the last garden's heart. Filmed on the Mac
 * before it, the look grew nothing by itself (96% black for 92 s): Evolve's
 * drops were all it had, and their salt was cut by the grid (the pump's
 * notes say how). Evolve still lets a drop fall now and then, the salt five
 * times in six and Water Glass once (presetPlate.ts PRESET_LIQUIDS), at the
 * app's default rate (0.12; it was 0.3, when the drops were the only hand),
 * so the pump's gardens lead and the drops are small walls between them.
 * The pump runs with Evolve off too: it is the look's own apparatus.
 * No beads and no bubbles, no turbulence, no glass sliding: nothing moves
 * on this plate that the drops do not move, so what grows stays where it
 * grew, as it does between two real glasses. The music presses the glass
 * (the Press every look carries), which pushes the liquid sideways through
 * the gaps in the walls, the snare lifts the glass a little so the salt
 * under it fingers out into the silicate (Fingering, Saffman–Taylor again),
 * and the kick lets a drop go.
 */
export const CHEMICAL_GARDEN: Preset = {
  id: 'chemical-garden',
  name: 'Chemical Garden',
  description: 'Metal salts pumped into water glass between two glasses: wherever a salt meets the silicate a skin of solid grows at once, the salt still coming breaks through it where it pushes hardest and grows a new skin beyond, so the garden branches out in cobalt, copper, iron and nickel.',
  settings: {
    globalSpeed: 0.032,
    surge: 0.35,
    layerCount: 1,
    blendMode: 'screen',
    gooeyEffect: 0.3,
    rotationSpeed: 0,
    centerGravity: 0,
    ledPlatform: false,
    ledMode: 'single',
    ledColor: '#000000',
    ledSpeed: 0.0,
    dyeBudget: 0.85,
    bubbles: 0,
    beads: 0,
    turbulenceScale: 0,
    vorticityConfinement: 0,
    diffusionRate: 0.00002,
    buoyancy: 0.1,
    advection: 0.4,
    damping: 0.99,
    heatDecay: 0.995,
    automateRate: 0.38,        // the pump grows the gardens; Evolve's drops are the small ones between (PLAN 48t-5)
    kickBloom: 0,
    platePressure: 0.32,
    glassSmear: 0,
    rainDrip: 0,
    viscosity: 'thick',
    gapThickness: 0.39,        // water glass: about 15 cSt (lib/turntable.ts thicknessViscosity)
    waterGlass: 1,             // the dish's water holds the Water Glass bottle's silicate (PLAN 48t)
    evaporationRate: 0.001,
    airVelocity: 0,
    vibrationFrequency: 0.05,
    audioImpact: 0.5,
    boundaryContrast: 0.55,
    edgeRelief: 0.48,
    saturationBoost: 1.5,
    exposure: 0,
    bloom: 0.35,
    sceneMappings: [
      { source: 'hits', feature: 'kickHit', setting: 'platePressure', depth: 0.25 },
      { source: 'hits', feature: 'snareHit', setting: 'fingering', depth: 0.25 },
    ],
    audioMappings: { velocity: 'bass', density: 'mid', color: 'none', rotation: 'none' },
  },
};

/** Set Chemical Garden among the house looks, after Louche (or at the end, if that look is gone). */
export function layGardenLooks(looks: Preset[]): void {
  if (looks.some(p => p.id === CHEMICAL_GARDEN.id)) return;
  const at = looks.findIndex(p => p.id === 'louche');
  looks.splice(at < 0 ? looks.length : at + 1, 0, CHEMICAL_GARDEN);
}
