/**
 * Fractal Tunnel as a cartridge: its name, its dials and its looks (PLAN 34a-10b).
 *
 * The tunnel came into the app as an eleventh "lens" (`physicsLensType` 10, the
 * look `fractal-tunnel`), a shader with four fixed numbers in it. The owner asked
 * for it to launch as a cartridge, the first the app plays, and asked what else
 * could go in one. A cartridge is three things in one file: the shader, the dials
 * that turn it, and named settings of those dials. So what went in, beside the
 * shader, is nine dials over what were constants in the shader and eight looks
 * that are nothing but settings of those nine.
 *
 * The shader's text stays where shaders live (`src/gpu/wgsl/fractalTunnelCartridge.ts`)
 * and the engine plays it from there by name, so the page never carries shader
 * text for a cartridge the app already holds. This file is the half the page
 * needs. `npm run cartridge -- --pack` (scripts/cartridge.mjs) joins the two into the file a person can
 * share or open in the Studio (`public/cartridges/fractal-tunnel.cartridge.json`),
 * and `npm run cartridge` holds the three to each other: the packed file is what
 * the two sources make, the app's reader takes it, and each dial's rest here is
 * the number in the shader's `defaultParams`, which is what a saved look that
 * uses the tunnel as a lens still draws.
 *
 * Each dial rests where the shader's constant was, so the tunnel as it opens is
 * the tunnel as it was. Each scales a real quantity in the picture (a count of
 * mirrors, an angle per metre of hall, the fog's extinction per metre) and runs
 * from none of it to well past where it rested.
 *
 * Flight speed is not a dial, on purpose. The flight is `time * speed` in the
 * shader, so a dial on the speed would move the camera by the whole of the time
 * so far the moment it was touched: a jump of hundreds of metres, not a change of
 * pace. A speed that can be turned needs the engine to keep a running position
 * and hand that to the shader (34a-10d).
 */

import type { CartridgeFile } from './cartridgeFile.ts';

/** What the page holds of a cartridge the engine has built in: everything but the shader's text. */
export type CartridgeManifest = Omit<CartridgeFile, 'wgsl'>;

const REST = [0.8, 3, 1, 1, 1, 1, 1, 1, 0.5];
/** A look as the dials it moves off their rest: the others stay where the tunnel keeps them. */
const look = (name: string, moved: Partial<Record<number, number>>): { name: string; values: number[] } =>
  ({ name, values: REST.map((v, i) => moved[i] ?? v) });

export const TUNNEL_CARTRIDGE: CartridgeManifest = {
  id: 'fractal-tunnel',
  name: 'Fractal Tunnel',
  description: 'A flight down a hall of mirrors carved by a folding fractal, lit by the colours of the liquid on the plate, with a turning mandala at the far end that answers the music.',
  dials: [
    // How fine the carving is: the scale each fold of the fractal shrinks by.
    { key: 'detail', name: 'Detail', min: 0.2, max: 1, value: 0.8, step: 0.01 },
    // How many mirrors the hall is folded in: 3 is the triangle it was built as, 8 an octagon.
    { key: 'mirrors', name: 'Mirrors', min: 3, max: 8, value: 3, step: 1 },
    // How far the camera leans from side to side as it flies: 0 is level flight.
    { key: 'roll', name: 'Roll', min: 0, max: 4, value: 1, step: 0.01 },
    // How much the hall turns about its own axis per metre of its length: 0 is a straight hall.
    { key: 'twist', name: 'Twist', min: 0, max: 4, value: 1, step: 0.01 },
    // How far the walls breathe between their two shapes over time: 0 holds them still.
    { key: 'morph', name: 'Morph', min: 0, max: 2, value: 1, step: 0.01 },
    // The fog's extinction per metre: 0 sees to the end of the hall, 3 closes it in.
    { key: 'fog', name: 'Fog', min: 0, max: 3, value: 1, step: 0.01 },
    // The light in the inlaid veins and the haze they throw.
    { key: 'glow', name: 'Glow', min: 0, max: 3, value: 1, step: 0.01 },
    // How bright the mandala at the far end is: 0 leaves the hall open to the dark.
    { key: 'portal', name: 'Portal', min: 0, max: 2, value: 1, step: 0.01 },
    // How much of the walls' colour is the liquid on the plate: 0 is the tunnel's own jewel colours.
    { key: 'liquid', name: 'Liquid', min: 0, max: 1, value: 0.5, step: 0.01 },
  ],
  looks: [
    look('Triangle Hall', {}),
    look('Hexagon Hall', { 1: 6 }),
    look('Octagon Vault', { 1: 8, 3: 0.5, 6: 1.4 }),
    look('Still Nave', { 2: 0, 3: 0, 4: 0.25 }),
    look('Corkscrew', { 2: 2.5, 3: 3 }),
    look('Deep Fog', { 5: 2.4, 6: 1.6, 7: 1.4 }),
    look('Liquid Walls', { 6: 0.7, 8: 1 }),
    look('Crystal', { 1: 5, 5: 0.5, 8: 0 }),
  ],
  palette: ['#ff9d1c', '#e0119d', '#00e5d4'],
  usesFeedback: true,
  made: {
    id: 'chromaglass.fractal-tunnel',
    version: '1.0',
    by: 'ChromaGlass',
    about: 'The first cartridge the app plays, and an example to build from: open it in the Cartridge Studio to see how the shader reads its nine dials.',
  },
};

/** The cartridges every copy of the app carries, in the order the shelf shows them. */
export const BUILT_IN_CARTRIDGES: readonly CartridgeManifest[] = [TUNNEL_CARTRIDGE];
