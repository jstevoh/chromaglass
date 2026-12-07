/**
 * Frame-loop step for the plate's oil beads (`BeadField`, PLAN 18i-2, 19ai-10).
 *
 * Extracted from `LiquidVisualizer.tsx` so the frame loop stays under its size
 * ceiling and hands the field the live glass gap, carrier and oil viscosities,
 * density contrast, and plate tilt sine each step.
 */
import { beadPopulation, type BeadField, type BeadLiquid } from '../lib/beads';
import { WATER_AIR } from '../lib/bubbles';
import { DISH_GAP_METRES, carrierViscosity, thicknessViscosity } from '../lib/turntable';
import type { VisualizerSettings } from '../types';
import { GRID_SIZE, particleFlowScale } from './constants';
import type { FluidSimulation } from './fluidSimulation';

/** Sunflower oil properties from `src/bottles.ts`: 49 mPa·s, 920 kg/m³, 33 mN/m. */
const OIL_BEAD_MU = 0.049;
const OIL_BEAD_RHO = 920;
const OIL_WATER_SIGMA = 0.033;

/**
 * Reused scratch objects and module-level sampler state for `stepPlateBeads`
 * so stepping beads allocates no liquid object, tuple, or closure per step
 * (PLAN 53-13-1, matching `stepPlateBubbles` in `speciesPoll.ts`).
 */
const liquidScratch: BeadLiquid = {
  gapMetres: DISH_GAP_METRES,
  muOut: WATER_AIR.rho * 0.001,
  muIn: OIL_BEAD_MU,
  deltaRho: OIL_BEAD_RHO - WATER_AIR.rho,
  sigma: OIL_WATER_SIGMA,
};
const popScratch: [number, number] = [0, 1];
const paletteScratch: { r: number; g: number; b: number }[] = [];

let sampleVx: Float32Array | undefined;
let sampleVy: Float32Array | undefined;
let sampleBk = 0;
let sampleDens: Float32Array | undefined;

function sampleBeadCell(v: number): number {
  return Number.isFinite(v) ? Math.max(0, Math.min(GRID_SIZE - 1, Math.round(v))) : -1;
}

function sampleBeadVelocity(bx: number, by: number, out: [number, number]): void {
  if (!sampleVx || !sampleVy) { out[0] = 0; out[1] = 0; return; }
  /*
    The clamp has to reject NaN, which the obvious one does not.
    `Math.round(NaN)` is NaN, `Math.min` and `Math.max` pass NaN through,
    an array indexed by NaN is `undefined` and `undefined * bk` is NaN —
    so a bead that went bad once was fed NaN for ever, and the gradient
    `beads.ts` draws it with throws inside the frame loop.
  */
  const ix = sampleBeadCell(bx);
  const iy = sampleBeadCell(by);
  if (ix < 0 || iy < 0) { out[0] = 0; out[1] = 0; return; }
  const vx = sampleVx[ix + iy * GRID_SIZE] * sampleBk;
  const vy = sampleVy[ix + iy * GRID_SIZE] * sampleBk;
  out[0] = Number.isFinite(vx) ? vx : 0;
  out[1] = Number.isFinite(vy) ? vy : 0;
}

function sampleBeadDensity(bx: number, by: number): number {
  const ix = Math.max(0, Math.min(GRID_SIZE - 1, Math.round(bx)));
  const iy = Math.max(0, Math.min(GRID_SIZE - 1, Math.round(by)));
  return sampleDens![ix + iy * GRID_SIZE];
}

/**
 * Populate (every thirtieth frame while active) and advance `beads` for one
 * simulation step, wiring the live cover gap and carrier/oil properties.
 * Returns `true` when the caller's `beadFrame` counter should advance.
 */
export function stepPlateBeads(
  beads: BeadField,
  lead: FluidSimulation | undefined,
  settings: VisualizerSettings,
  harmony: readonly number[],
  paletteRgb: readonly { r: number; g: number; b: number }[],
  simStep: number,
  beadFrame: number,
  running: boolean,
  simStepS: number,
  sinX: number,
  sinY: number,
): boolean {
  const beadAmt = Math.max(0, Math.min(1, Number.isFinite(settings.beads) ? settings.beads! : 0));
  if (beadAmt <= 0) {
    if (beads.beads.length) beads.clear();
    return false;
  }
  // Drops take their colours from the look's palette (PLAN.md batch 3); set every
  // frame because it is one number, and the palette with the populate below so a
  // new look eases toward its colours over RECOLOUR_S rather than cutting.
  beads.drops = settings.beadDrops ?? 0;
  if (simStep === 0 && (beadFrame % 30 === 0 || !beads.hasPalette) && beads.drops > 0) {
    for (let i = 0; i < harmony.length; i++) {
      paletteScratch[i] = paletteRgb[harmony[i]] ?? paletteRgb[0];
    }
    paletteScratch.length = harmony.length;
    beads.setPalette(paletteScratch);
  }
  const tickFrame = simStep === 0;
  if (tickFrame && beadFrame % 30 === 0) {
    beadPopulation(beadAmt, settings.macroMode, popScratch);
    const dens = lead?.readDensity;
    sampleDens = dens;
    try {
      beads.populate(
        popScratch[0],
        popScratch[1],
        dens ? sampleBeadDensity : undefined,
        // Held to the dial's oil, not its count: merges coarsen the field.
        true,
      );
    } finally {
      sampleDens = undefined;
    }
  }
  if (running) {
    const carrierNu = (settings.thinGap ?? 1) > 0
      ? thicknessViscosity(Number.isFinite(settings.gapThickness) ? settings.gapThickness! : 0.45)
      : carrierViscosity(settings.viscosity);
    liquidScratch.gapMetres = lead?.gpu?.coverMetres ?? DISH_GAP_METRES;
    liquidScratch.muOut = WATER_AIR.rho * carrierNu;
    beads.setLiquid(liquidScratch);
    sampleVx = lead?.readVx;
    sampleVy = lead?.readVy;
    sampleBk = particleFlowScale(lead, settings);
    try {
      beads.step(simStepS, sampleBeadVelocity, sinX, sinY);
    } finally {
      sampleVx = undefined;
      sampleVy = undefined;
    }
  }
  return tickFrame;
}
