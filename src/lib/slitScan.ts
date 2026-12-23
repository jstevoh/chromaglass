/**
 * The slit-scan camera's settings (PLAN 59-20, docs/filters-plan.md E4). What
 * the camera is and how it is built: gpu/slitScan.ts.
 */
import { blendKind, CUT_OFF } from './cutGels.ts';

export interface SlitSettings {
  slitScan: number;    // how much of the wall is the camera's film: 0 is off, 1 all of it
  slitShape: string;   // the slit's shape, and how the film is shown (SLIT_SHAPES)
  slitSpeed: number;   // how fast the film runs past the slit
  slitReach: number;   // how much film is in view: how deep the tunnel is
  slitAt: number;      // where on the liquid the slit stands: the ring's size, or the line's place
  slitSweep: number;   // how far it is carried across the liquid and back as the film runs
  slitTurn: number;    // how far the camera turns as the film runs
  slitFlash: number;   // the lamp behind the slit, up for a moment (a cord's place to land)
}

export const SLIT_DEFAULTS: SlitSettings = {
  slitScan: 0, slitShape: 'tunnel', slitSpeed: 1, slitReach: 0.7, slitAt: 0.5, slitSweep: 0.5, slitTurn: 0, slitFlash: 0,
};

/** The slits, in the order the desk and the phone list them, and by the number the shader knows them by. */
export const SLIT_SHAPES = [
  { id: 'tunnel', name: 'Ring', hint: 'A ring-shaped slit: the liquid under it streams toward you down a round tunnel' },
  { id: 'gate', name: 'Two lines', hint: 'Two straight slits: two walls of streaks that meet at a line, as in the 1968 film' },
  { id: 'strip', name: 'One line', hint: 'One upright slit in the middle, and the film running out from it both ways' },
] as const;
export const VALID_SLIT_SHAPES: ReadonlySet<string> = new Set(SLIT_SHAPES.map(k => k.id));

export const slitOn = (s: Partial<SlitSettings>): boolean => (s.slitScan ?? 0) > CUT_OFF;
export const blendSlit = (out: Partial<SlitSettings>, from: Partial<SlitSettings>, to: Partial<SlitSettings>, k: number): void =>
  blendKind(SLIT_DEFAULTS, 'slitScan', 'slitShape', out, from, to, k);
