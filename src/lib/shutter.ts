/**
 * The camera's shutter (PLAN 52-9b): how fast the plate's picture is moving on
 * the screen this frame, worked out from the numbers the plate was drawn with.
 *
 * A film camera's shutter is open for a time, and everything that moves while
 * it is open is laid across the frame as far as it went: a point r from the
 * axis of a plate turning at ω draws an arc ω·r·t long, and the axis itself
 * stays a point. So the blur is one number, the time the shutter is open, times
 * speeds the show already has. None of it is a look with an amount.
 *
 * What moves the picture is four things, and each is read back from what drew
 * it rather than from the setting that asked for it: the turntable (`turn`),
 * the camera's pan and zoom (`cx`, `cy`, `span`), the liquid's own flow (the
 * solver's velocity, and how far the dye really travelled on it), and the
 * mirrors' own turning. Reading Auto Spin's setting instead would have missed a
 * hand on the platter, the rock, the closeup's moves and the easing at each
 * start, and would have blurred a plate that had stopped.
 *
 * The rates are a change over a time, both on the show's clock (`seconds`), each
 * summed with a short memory before one is divided by the other. One frame's
 * change over one frame's time is not enough: on a 120 Hz screen the solver
 * steps on every other frame, so the flow's speed would read 0, twice, 0,
 * twice, and the blur would flicker at 60 Hz. With the sums a steady speed is
 * exact from its first frame, whatever the frame times are.
 */
import type { RayView } from './rays';
import { CELL_CLOCK_WRAP, CELL_TRAVEL } from './detailFlow';
import { hypot } from './hypot';

/** The longest the shutter stays open, seconds. A film camera at 24 pictures a second stops at 1/24; past that is a time exposure. */
export const SHUTTER_MAX = 2;
/** The rate a shutter's angle is said against: film's 24 pictures a second. */
export const SHUTTER_FILM_RATE = 24;
/** What each pass of the blur averages; two passes, so the square of it lies along the path. */
export const SHUTTER_TAPS = 16;
/** Floats in the pass's uniforms (`SHUTTER_STRUCT`, gpu/wgsl/shutter.ts). */
export const SHUTTER_FLOATS = 20;

/** How long the view's own speed is remembered, seconds: short, so a whip pan's blur leaves with the whip. */
const VIEW_MEMORY = 0.04;
/** And the flow's: several solver steps, however the screen's rate deals them out. */
const FLOW_MEMORY = 0.12;
/**
 * Seconds between two frames past which the show was away (a hidden tab, a
 * stall, a new clock), and the next frame starts afresh. The rates are ratios
 * of fading sums, so one gap of eight seconds with nothing seen in it outweighed
 * every frame after it: the liquid moved and the shutter saw a still plate for
 * its whole next exposure (npm run shutter, (e), left 1.000 of the streak).
 */
const LONGEST_GAP = 0.25;
/** A view that changes by more than this in one frame was cut, not moved: a cut has no speed. In screen heights, in e-foldings of zoom, in radians. */
const CUT_PAN = 0.25;
const CUT_ZOOM = 0.2;
const CUT_TURN = 0.6;

/** Shutter time, seconds, from the setting; 0 is off, today's picture. */
export function shutterSeconds(settings: { cameraShutter?: number }): number {
  const t = settings.cameraShutter ?? 0;
  return t > 0 ? Math.min(SHUTTER_MAX, t) : 0;
}

/** "1/48 s · 180°": the time, and the angle a film camera's disc would be open to at 24 pictures a second. Past 360° there is no such disc and the time stands alone. */
export function shutterLabel(seconds: number): string {
  if (!(seconds > 0)) return 'Off';
  const time = seconds < 0.3 ? `1/${Math.round(1 / seconds)} s` : `${seconds.toFixed(1)} s`;
  const angle = Math.round(360 * SHUTTER_FILM_RATE * seconds);
  return angle <= 360 ? `${time} · ${angle}°` : time;
}

/** The mirrors as the plate drew them this frame; `folds` under 2 is none. */
export interface ShutterMirrors { folds: number; turn: number; zoom: number }

/** What moved the picture this frame. Turns in radians a second, `cx` and `cy` in plate widths a second, `zoom` in e-foldings of the span a second, `flow` in plate widths a second per unit of the solver's velocity. */
export interface ShutterMotion { turn: number; cx: number; cy: number; zoom: number; flow: number; mirrorTurn: number; mirrorZoom: number }

/** A change and the time it took, each with the same fading memory. */
class Rate {
  private change = 0;
  private time = 0;
  constructor(private readonly memory: number) {}
  add(change: number, dt: number): number {
    const keep = Math.exp(-dt / this.memory);
    this.change = this.change * keep + change;
    this.time = this.time * keep + dt;
    return this.change / this.time;
  }
  clear(): void { this.change = 0; this.time = 0; }
}

const turnBy = (from: number, to: number) => { const d = (to - from) % (2 * Math.PI); return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d; };

/** The plate's speed on the screen, frame by frame. `step` reuses one object: it runs in the frame. */
export class ShutterClock {
  readonly motion: ShutterMotion = { turn: 0, cx: 0, cy: 0, zoom: 0, flow: 0, mirrorTurn: 0, mirrorZoom: 0 };
  private readonly turn = new Rate(VIEW_MEMORY);
  private readonly cx = new Rate(VIEW_MEMORY);
  private readonly cy = new Rate(VIEW_MEMORY);
  private readonly zoom = new Rate(VIEW_MEMORY);
  private readonly mirrorTurn = new Rate(VIEW_MEMORY);
  private readonly mirrorZoom = new Rate(VIEW_MEMORY);
  private readonly flow = new Rate(FLOW_MEMORY);
  private seen = false;
  private at = 0; private wasTurn = 0; private wasCx = 0; private wasCy = 0; private wasSpan = 1; private wasClock = 0;
  private wasFolds = 0; private wasMirrorTurn = 0; private wasMirrorZoom = 1;

  /** Forget everything, so the next frame starts with nothing moving: the shutter was off, or the show stopped. */
  reset(): void { this.seen = false; this.stillView(); this.stillMirrors(); this.flow.clear(); this.motion.flow = 0; }

  private stillView(): void {
    this.turn.clear(); this.cx.clear(); this.cy.clear(); this.zoom.clear();
    this.motion.turn = this.motion.cx = this.motion.cy = this.motion.zoom = 0;
  }

  private stillMirrors(): void {
    this.mirrorTurn.clear(); this.mirrorZoom.clear();
    this.motion.mirrorTurn = this.motion.mirrorZoom = 0;
  }

  /**
   * One frame: the view the plate was drawn with, `cellClock` (how far the
   * solver's steps have carried the dye, lib/detailFlow.ts; not the plate's
   * `flowRate`, which is 0 away from the closeup), the mirrors, and the show's
   * own seconds. The seconds stand still while the show
   * is stopped, and a stopped plate in front of a camera is sharp; they go back
   * to 0 when a song starts again, which is no motion either.
   */
  step(view: RayView, cellClock: number, mirrors: ShutterMirrors, seconds: number): ShutterMotion {
    const m = this.motion;
    const dt = seconds - this.at;
    if (this.seen && dt > 0 && dt <= LONGEST_GAP) {
      const dTurn = turnBy(this.wasTurn, view.turn), dZoom = Math.log(view.span / this.wasSpan);
      const dx = view.cx - this.wasCx, dy = view.cy - this.wasCy;
      if (hypot(dx, dy) > CUT_PAN * view.span || Math.abs(dZoom) > CUT_ZOOM || Math.abs(dTurn) > CUT_TURN) this.stillView();
      else {
        m.turn = this.turn.add(dTurn, dt); m.zoom = this.zoom.add(dZoom, dt);
        m.cx = this.cx.add(dx, dt); m.cy = this.cy.add(dy, dt);
      }
      // The cell clock only runs forward and wraps, so a small step past the wrap
      // is travel; a big one is a new solver starting its clock from nothing.
      let went = cellClock - this.wasClock;
      if (went < 0) went += CELL_CLOCK_WRAP;
      m.flow = this.flow.add(went > CELL_CLOCK_WRAP / 4 ? 0 : went * CELL_TRAVEL, dt);
      const dMirror = turnBy(this.wasMirrorTurn, mirrors.turn);
      if (mirrors.folds < 2 || mirrors.folds !== this.wasFolds || Math.abs(dMirror) > CUT_TURN) this.stillMirrors();
      else {
        m.mirrorTurn = this.mirrorTurn.add(dMirror, dt);
        m.mirrorZoom = this.mirrorZoom.add(mirrors.zoom - this.wasMirrorZoom, dt);
      }
    } else if (this.seen) this.reset();
    this.seen = true; this.at = seconds;
    this.wasTurn = view.turn; this.wasCx = view.cx; this.wasCy = view.cy; this.wasSpan = view.span; this.wasClock = cellClock;
    this.wasFolds = mirrors.folds; this.wasMirrorTurn = mirrors.turn; this.wasMirrorZoom = mirrors.zoom;
    return m;
  }
}

/** Is there anything for the shutter to see? The flow's speed is in a texture, so any flow at all counts. */
export function shutterMoves(m: ShutterMotion): boolean {
  return m.turn !== 0 || m.zoom !== 0 || m.cx !== 0 || m.cy !== 0 || m.flow !== 0 || m.mirrorTurn !== 0 || m.mirrorZoom !== 0;
}

/**
 * One pass's uniforms. Two passes of n taps lay n² along the path: the first
 * averages the n taps of one n-th of the exposure, the second takes n of those
 * averages, one n-th apart. Following a steady flow for a time and then for
 * another is following it for both, so nothing is approximated by the split.
 */
export function shutterUniforms(
  out: Float32Array, pass: 0 | 1, seconds: number, view: RayView, m: ShutterMotion, mirrors: ShutterMirrors,
  dish: boolean, width: number, height: number, physical: boolean,
): Float32Array {
  out[0] = pass === 0 ? seconds / (SHUTTER_TAPS * SHUTTER_TAPS) : seconds / SHUTTER_TAPS;
  out[1] = pass === 0 ? 0.5 : 0;
  out[2] = width; out[3] = height;
  out[4] = m.turn; out[5] = m.zoom; out[6] = m.cx; out[7] = m.cy;
  out[8] = view.cx; out[9] = view.cy; out[10] = view.span; out[11] = view.turn;
  out[12] = m.flow; out[13] = mirrors.folds; out[14] = mirrors.turn; out[15] = mirrors.zoom;
  out[16] = m.mirrorTurn; out[17] = m.mirrorZoom; out[18] = dish ? 1 : 0; out[19] = physical ? 1 : 0;
  return out;
}
