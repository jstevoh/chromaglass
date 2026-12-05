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
 * The drops are the salt five times in six and Water Glass once (PLAN
 * presetPlate.ts PRESET_LIQUIDS), so the silicate a garden has used up is
 * brought back now and then and the dish keeps growing. Drops, not a
 * stream (a stream would flood the dish with salt before the walls held it).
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
  description: 'Metal salts dropped into water glass between two glasses: wherever a salt meets the silicate a solid wall grows at once, and every drop after it has to find its way round what the last one built, so the garden branches in cobalt, copper, iron and nickel.',
  settings: {
    globalSpeed: 0.01333,
    surge: 0.2,
    layerCount: 1,
    blendMode: 'screen',
    gooeyEffect: 0.3,
    rotationSpeed: 0,
    centerGravity: 0,
    ledPlatform: false,
    ledMode: 'single',
    ledColor: '#000000',
    ledSpeed: 0.0,
    dyeBudget: 0.5,
    bubbles: 0,
    beads: 0,
    turbulenceScale: 0,
    vorticityConfinement: 0,
    diffusionRate: 0.00002,
    buoyancy: 0.1,
    advection: 0.4,
    damping: 0.99,
    heatDecay: 0.995,
    automateRate: 0.3,
    kickBloom: 0,
    platePressure: 0.15,
    glassSmear: 0,
    rainDrip: 0,
    viscosity: 'thick',
    gapThickness: 0.39,        // water glass: about 15 cSt (lib/turntable.ts thicknessViscosity)
    waterGlass: 1,             // the dish's water holds the Water Glass bottle's silicate (PLAN 48t)
    evaporationRate: 0.001,
    airVelocity: 0,
    vibrationFrequency: 0.05,
    audioImpact: 0.5,
    boundaryContrast: 0.3,
    saturationBoost: 1.1,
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
