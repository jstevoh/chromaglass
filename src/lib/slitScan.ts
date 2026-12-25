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
  slitGel: number;     // a coloured gel dropped in front of that lamp for a moment (a cord's place too)
  slitShut: number;    // the shutter nearly closed for an instant: a dark hairline on the film (and a cord's)
}

export const SLIT_DEFAULTS: SlitSettings = {
  slitScan: 0, slitShape: 'tunnel', slitSpeed: 1, slitReach: 0.7, slitAt: 0.5, slitSweep: 0.5, slitTurn: 0, slitFlash: 0, slitGel: 0, slitShut: 0,
};

/** The slits, in the order the desk and the phone list them, and by the number the shader knows them by. */
export const SLIT_SHAPES = [
  { id: 'tunnel', name: 'Ring', hint: 'A ring-shaped slit: the liquid under it streams away from you down a round tunnel' },
  { id: 'gate', name: 'Two lines', hint: 'Two straight slits: two walls of streaks that meet at a line, as in the 1968 film' },
  { id: 'strip', name: 'One line', hint: 'One upright slit in the middle, and the film running out from it both ways' },
] as const;
export const VALID_SLIT_SHAPES: ReadonlySet<string> = new Set(SLIT_SHAPES.map(k => k.id));

export const slitOn = (s: Partial<SlitSettings>): boolean => (s.slitScan ?? 0) > CUT_OFF;
export const blendSlit = (out: Partial<SlitSettings>, from: Partial<SlitSettings>, to: Partial<SlitSettings>, k: number): void =>
  blendKind(SLIT_DEFAULTS, 'slitScan', 'slitShape', out, from, to, k);

/**
 * Seconds the lamp behind the slit takes to charge for another flash. With the
 * newest film at the rim of the frame a flash is seen over the outer part of
 * the wall at once, and a drum part can ask for five a second: more than three
 * is the count a person with photosensitive epilepsy must not be shown (the bar
 * `npm run cutgels` (l) holds every look to). So the lamp is a flash lamp: it
 * fires only fully charged, two and a half times a second at most, and a hit
 * that comes sooner is not lit.
 */
export const SLIT_RECHARGE = 0.4;
/** What the flash dial may rise by in a second without a flash: a hand turning it up is followed, slowly enough that nothing blinks. */
export const SLIT_CREEP = 0.5;
/**
 * The gel a snare drops in front of the lamp at Slit Gel 1: a deep pink, and
 * the lamp turned up behind it until a white wall is as bright through it as
 * without (0.2126, 0.7152 and 0.0722 of these sum to 1), so the band is a
 * change of colour and not a second flash. On a wall already as bright as the
 * picture goes it can only take light away, though, and a kick and a snare
 * together are four hits a second in most songs. So the gel is a flag, not a
 * sheet: it covers SLIT_GEL_SPAN of the slit's length, a fifth, under the
 * quarter of the frame the flash bar allows, and each hit drops it at another
 * place along the slit.
 */
export const SLIT_GEL: readonly [number, number, number] = [2.2, 0.583, 1.6];
export const SLIT_GEL_SPAN = 0.2;

/** The lamp between frames: what its dial asked last, what it gives, its charge (1 is ready), and whether a flash is still rising. */
export interface SlitLamp { asked: number; flash: number; charge: number; firing: boolean }
export const SLIT_LAMP_READY: SlitLamp = { asked: 0, flash: 0, charge: 1, firing: false };

/** The lamp `dt` seconds on, its dial now at `ask`: down with the dial at once, up only as a flash from a full charge, or at a creep. */
export function stepSlitLamp(l: SlitLamp, ask: number, dt: number): SlitLamp {
  let charge = Math.min(1, l.charge + dt / SLIT_RECHARGE), firing = l.firing;
  const rising = ask > l.asked + 1e-4;
  if (!firing && ask > l.asked + 0.05 && ask > l.flash + 0.05 && charge > 1 - 1e-6) { firing = true; charge = 0; }
  if (!rising) firing = false;
  const flash = ask <= l.flash || firing ? ask : Math.min(ask, l.flash + SLIT_CREEP * dt);
  return { asked: ask, flash, charge, firing };
}
