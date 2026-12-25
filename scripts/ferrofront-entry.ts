// Bundled into a page by scripts/lab.mjs for `npm run ferrofront` (PLAN 9ag):
// the lab (window.lab, the real solver and plate shader) plus the app's own
// dye seed for a look. The lab's `look` gives a look's settings and its pour,
// not the dye the app floods the plate with first, and that dye is most of
// what Ferro Paint and Magnet Garden show. `lookstills` lays it too, but it
// draws every look on one device and loses it on software WebGPU part way
// (PLAN 59-33), so this lends the seed and nothing else.
import './lab-entry';
import { createNoise2D } from 'simplex-noise';
import { FluidSimulation } from '../src/sim/fluidSimulation';
import { GRID_SIZE } from '../src/sim/constants';

/** A look's seeded dye as the lab's addDye takes it: rgb and density, four to a cell, `L` cells a side. */
function ferroSeed(id: string): { data: number[]; L: number } {
  // The noise off a fixed generator (Lehmer), so two runs lay the same dye.
  let s = 7;
  const noise = createNoise2D(() => (s = (s * 16807) % 2147483647) / 2147483647);
  const sim = new FluidSimulation(GRID_SIZE, 0, 0.0001, 0.01);
  sim.seedPreset(id, noise);
  const data: number[] = new Array(GRID_SIZE * GRID_SIZE * 4);
  for (let k = 0; k < GRID_SIZE * GRID_SIZE; k++) {
    data[k * 4] = sim.densityR[k];
    data[k * 4 + 1] = sim.densityG[k];
    data[k * 4 + 2] = sim.densityB[k];
    data[k * 4 + 3] = sim.density[k];
  }
  return { data, L: GRID_SIZE };
}

(window as unknown as { ferroSeed: typeof ferroSeed }).ferroSeed = ferroSeed;
