/**
 * What lays the gap through the sheet's channel each solver step (fluid/gap.ts,
 * which takes a change of gap as given): the clock glass's dent, the piles
 * where bubbles' pockets have shut, the dent under air blown on the film, and
 * the rhythm sheet. On a thin gap the first three go to the solver's own lay for the glass (`layGlass`), which it
 * adds to the dent it holds, springing to rest less that dent (PLAN 59-57m);
 * the sheet reckons the spring's part itself, so it lays the plain way. Moved out of `FluidSimulation.liftStep` whole, order and all, to keep
 * that file under its size budget when the piles came (PLAN 38h-16ay).
 */
import { THIN_GAP_THICKNESS } from '../gpu/fluid/constants';
import type { AirDents } from '../lib/airDent';
import type { PopPiles, PopSource } from '../lib/bubbleClose';
import type { GlassPress } from '../lib/glassPress';
import type { RhythmSheet } from '../lib/sheet';
import { thicknessViscosity } from '../lib/turntable';
import type { Presser } from '../lib/squish';
import type { GpuStepParams, PlateSolver } from '../gpu/solverTypes';
import type { SheetGapSync } from './sheetGapSync';

/** What of a plate these touch: FluidSimulation's own, by these names. */
export interface GapPlate {
  readonly size: number;
  readonly gpu: PlateSolver | null;
  readonly thinGap: boolean;
  readonly dtSeconds: number;
  readonly lastStep: GpuStepParams | null;
  readonly glassPress: GlassPress;
  readonly popPiles: PopPiles;
  readonly popsFrom: PopSource | null;
  /** The dent under a breath (lib/airDent.ts); a check's stand-in plate may have none. */
  readonly airDents?: AirDents;
  readonly sheet: RhythmSheet;
  readonly pressedCells: Record<Presser, number>;
  readonly pressedDepth: Record<Presser, number>;
}

/** One step of all four. `out` hands over the sheet's gap change, made when first asked for. Says whether anything was laid. */
export function layGaps(p: GapPlate, sync: SheetGapSync, out: () => Float32Array): boolean {
  const spring = p.lastStep?.gapSpring ?? 0, curve = p.lastStep?.plateCurve ?? 0;
  let laid = false;
  // The solver keeps the dent on a thin gap only. Where it has not stepped as one yet, what was laid now would be lost to it: one frame later.
  const held = p.thinGap && !!p.gpu?.layGlass, ready = !held || p.gpu!.thinGapLive !== false;
  const layGlass = (add: (to: Float32Array) => number): void => { if ((held ? p.gpu!.layGlass!(add) : add(out())) > 0) laid = true; };
  // The clock glass (pressKick): its dent's change (lib/glassPress.ts).
  if (p.glassPress.live) {
    if (!p.gpu || !p.thinGap) p.glassPress.forget();
    else if (ready) layGlass((to) => p.glassPress.step(p.size, p.dtSeconds, spring, to, curve));
  }
  // The piles where pockets shut (lib/bubbleClose.ts). Either plate has a gap to open.
  const pops = p.popsFrom;
  if (pops && (p.popPiles.live || pops.closing.length > 0)) {
    if (!p.gpu) p.popPiles.forget();
    else if (ready) layGlass((to) => p.popPiles.step(p.size, pops, spring, p.thinGap, curve, to));
  }
  // The dent under a breath: the film's own, so it is on a thin gap only.
  if (p.airDents?.live) {
    const air = p.airDents, nu = thicknessViscosity(p.lastStep?.gapThickness ?? THIN_GAP_THICKNESS);
    if (!held) air.forget();
    else if (ready) layGlass((to) => air.step(p.size, p.dtSeconds, nu, curve, to));
  }
  // Nothing holds the glass: any dent the plate still carries (a layer told to forget, a lay that never landed) is nobody's.
  if (!p.glassPress.live && !p.popPiles.live && !p.airDents?.live) p.gpu?.dentsAtRest?.();
  if (p.sheet.live) {
    if (!p.gpu || !p.thinGap) { p.sheet.forget(); sync.reset(); return laid; }
    const d = p.sheet.closed, c = p.sheet.pressedCells;
    if (sync.stepSheet(p.sheet, p.size, p.dtSeconds, spring, out(), curve) > 0) {
      laid = true;
      p.pressedCells.kick += p.sheet.pressedCells - c;
      p.pressedDepth.kick += p.sheet.closed - d;
    }
  }
  return laid;
}
