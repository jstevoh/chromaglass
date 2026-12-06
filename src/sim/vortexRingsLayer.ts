/**
 * The Vortex Rings look's ring layer (PLAN 56-1b): two smoke rings fired
 * head on in the water over the plate, in three dimensions, drawn over the
 * plate and painting their slice into it.
 *
 * The plate is a slice. A real tank of water holding two rings colliding is
 * three dimensional, and the plate is the sheet of it through the rings'
 * shared axis, as a laser sheet lights one plane of a real ring collision in
 * a lab. Where a ring's core crosses that sheet it is the vortex pair the
 * Rings tool lays (56-1a), and the dye rolled into the core is what the sheet
 * shows. So the layer does three things a frame:
 *
 *  1. It steps the rings (lib/vortexFilaments.ts, the whole physics: Biot–
 *     Savart, the Gaussian core, stretching against viscosity).
 *  2. It paints their slice into the plate: a disc of the ring's dye where
 *     each core crosses the sheet, the core's own size, and the dye grains
 *     the flow carries round the core where they are in the sheet. The
 *     plate's water then holds that dye and spreads it, as it would any dye.
 *  3. It hands the GPU the rings themselves (gpu/ringLayer.ts), drawn as
 *     light over the plate in an oblique view, so the sheet's crossing points
 *     lie exactly where the dye is laid and the rest of each ring stands out
 *     of the plate toward and away from the viewer. A ring's light is its
 *     core's spin to the power 0.4 (Spin Light): brightness as the eye's
 *     magnitude estimates follow it is a power function of intensity with an
 *     exponent near a third (Stevens), so a core spinning up eight times
 *     reads about twice as bright, and a spin-up of 2.9× reads as the clear
 *     brightening it is without blowing out.
 *
 * The Edge dial is the race. Viscosity widens each core by 4νΔt a step and
 * stretching thins it; Edge sets ν, so the Reynolds number Γ/ν runs from
 * about 300 at 0 (the cores widen faster than they are drawn out: the rings
 * dim as they meet) to 100,000 at 1 (they are drawn thin and spin up about
 * three times before they touch). Ring Speed is the rings' circulation, so it
 * raises the Reynolds number too, as firing a ring harder from the same
 * nozzle does; the bass feeds the next ring's speed only (the push the
 * nozzle gives it), never the whole frame.
 *
 * Once the cores are within two core radii they overlap, and a real pair
 * cancels the spin between them and cuts and re-joins its lines, which the
 * line model cannot follow. From there the layer lets the circulation decay
 * over one model time unit (a stand-in for that cancellation, said so here
 * and in PLAN 56-1b) while the rings ride outward, then fades them, as the
 * preview the owner approved does (12-05).
 *
 * The layer is state of the frame loop's (engine/frame/stepRings.ts), one
 * for the lead plate, and runs only while the look asks for it
 * (vortexRings 1): every other look never constructs a ring.
 */
import { makeRings, stepRings, ringsGap, ringSpin, seedRingDye, type Rings } from '../lib/vortexFilaments.ts';

/** The settings the layer reads, by the part it reads. */
export interface RingsLayerSettings {
  vortexRings?: number;
  vortexEdge?: number;
  vortexSpeed?: number;
  vortexAngle?: number;
  vortexLight?: number;
  vortexHold?: number;
  vortexHueA?: number;
  vortexHueB?: number;
}

/** The fluid's viscosity at Edge e (0..1), in model units: Re = Γ/ν from about 316 at 0 to 100,000 at 1 for a ring at Ring Speed 1. */
export const nuOfEdge = (e: number): number => 10 ** -(2.5 + 2.5 * Math.min(1, Math.max(0, e)));
/** Model time units a second at Ring Speed 1: the preview's pace, a collision in about four seconds. */
export const TIME_RATE = 2.4;
/** The largest Γ·dt a step may take: measured, 0.04 matches 0.02's spin-up (2.91 both), 0.06 cut it short (2.37 at a kinked contact). */
export const MAX_G_DT = 0.04;
/** How far the plate is from the rings' model units: the starting ring is 0.11 of the plate across, and at contact it fills most of the screen's height. */
export const PLATE_PER_UNIT = 0.055;
/** Model time units the rings ride on after their cores touch, and the fade after. */
const AFTER_UNITS = 2.4;
const FADE_UNITS = 0.6;
/** Points a ring starts with, the starting core radius, and the half-distance between the rings' planes. */
const N0 = 120, A0 = 0.12, D0 = 1.5;
/** Dye grains rolled round each core. */
const GRAINS = 48;
/** How thick the sheet is that the plate shows, in model units (about a starting core). */
const SHEET = 0.15;
/** Seconds of quiet (no fire, no kick) before an idle layer fires on its own, unless held. */
const IDLE_FIRE_S = 1.6;
/*
  Each collision seen along its own axis on the plate and from its own side:
  the axis's angle on the plate and the oblique view's angle off it, in
  turn. The preview changed its camera for every collision; here the plate
  is the camera's plane, so what turns is the collision itself.
*/
const VIEWS: readonly [number, number][] = [[0, 0.35], [0.45, -0.5], [-0.35, 0.6], [0.2, Math.PI - 0.4], [-0.6, 0.25], [0.9, -0.3]];
/** How far a point's height out of the sheet leans it on the plate: 0.8 of its height, so a ring reads as an open ellipse, as seen from three quarters. */
const LEAN = 0.8;

/** A hue (degrees) as the ring's dye: full saturation, light enough to glow (HSL, lightness 0.62). */
export function hueRgb(h: number): [number, number, number] {
  const l = 0.62, c = (1 - Math.abs(2 * l - 1)), hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const [r, g, b] = hp < 1 ? [c, x, 0] : hp < 2 ? [x, c, 0] : hp < 3 ? [0, c, x] : hp < 4 ? [0, x, c] : hp < 5 ? [x, 0, c] : [c, 0, x];
  const m = l - c / 2;
  return [r + m, g + m, b + m];
}

/** Where dye goes: the lead plate's addDensity, and its size in cells. */
export interface DyeSink {
  size: number;
  addDensity(x: number, y: number, amount: number, r: number, g: number, b: number): void;
}

export type RingsPhase = 'idle' | 'run' | 'after';

export class VortexRingsLayer {
  st: Rings | null = null;
  dye: Float64Array | null = null;
  dyeRing: Uint8Array | null = null;
  phase: RingsPhase = 'idle';
  /** Model time since the cores touched. */
  afterT = 0;
  /** Seconds since the last ring was fired or the last collision ended. */
  quietS = 0;
  /** How many collisions have been fired (picks the view). */
  fired = 0;
  /** This collision's axis angle on the plate and oblique angle. */
  axis = 0;
  oblique = 0.8;
  /** The spin each ring had when the cores touched (the check reads it), and whether they touched or the run timed out. */
  touchSpin = 0;
  touched = false;

  /** Fire two rings head on now, replacing any running. G is their circulation (Ring Speed, the bass on it). */
  fire(G: number, s: RingsLayerSettings): void {
    const tilt = ((s.vortexAngle ?? 0) * Math.PI) / 180;
    this.st = makeRings({ N: N0, G: Math.max(0.05, G), a0: A0, d: D0, tilt, seed: 7 + this.fired * 13 });
    const grains = seedRingDye(this.st, GRAINS, 11 + this.fired);
    this.dye = grains.pos;
    this.dyeRing = grains.ring;
    const [ax, ob] = VIEWS[this.fired % VIEWS.length];
    this.axis = ax;
    this.oblique = ob;
    this.fired++;
    this.phase = 'run';
    this.afterT = 0;
    this.quietS = 0;
    this.touchSpin = 0;
    this.touched = false;
  }

  /** How bright the whole layer is now: 1 while running, falling to 0 over the fade. */
  fade(): number {
    if (this.phase === 'idle' || !this.st) return 0;
    if (this.phase === 'run') return 1;
    const f = (this.afterT - AFTER_UNITS) / FADE_UNITS;
    return f <= 0 ? 1 : Math.max(0, 1 - f);
  }

  /**
   * One frame of `seconds`: fire on `fire` (the Fire button or a pad) or on
   * the kick when no collision is running, or on its own after a quiet spell
   * unless held, then step the rings unless held. `bass01` is the bass this
   * frame (0..1), which only the next ring's speed hears.
   */
  step(seconds: number, s: RingsLayerSettings, fire: boolean, kick: boolean, bass01: number): void {
    const hold = (s.vortexHold ?? 0) > 0.5;
    const speed = s.vortexSpeed ?? 1;
    const G = speed * (1 + 0.6 * Math.min(1, Math.max(0, bass01)));
    if (fire || (kick && this.phase !== 'run') || (!hold && this.phase === 'idle' && this.quietS > IDLE_FIRE_S)) {
      this.fire(G, s);
    }
    if (this.phase === 'idle') { this.quietS += seconds; return; }
    if (hold || !this.st) return;
    const st = this.st;
    const nu = nuOfEdge(s.vortexEdge ?? 0.88);
    const dtModel = Math.min(0.1, TIME_RATE * Math.max(0, seconds));
    const ns = Math.max(1, Math.ceil((dtModel * st.G0) / MAX_G_DT));
    const d = dtModel / ns;
    for (let k = 0; k < ns; k++) {
      if (this.phase === 'after' && this.afterT >= AFTER_UNITS) break;
      stepRings(st, d, nu, this.dye);
      if (this.phase === 'after') {
        // The cores overlap: the spin between them cancels (a stand-in for what the line model cannot hold).
        st.G *= Math.exp(-d);
        this.afterT += d;
      } else if (ringsGap(st) < 2 * Math.sqrt(st.rings[0].a2)) {
        this.phase = 'after';
        this.touched = true;
        this.touchSpin = ringSpin(st, st.rings[0]);
      } else if (st.t > 40) {
        // Never met (a wide tilt can send them past each other): let them go as if they had.
        this.phase = 'after';
      }
    }
    if (this.phase === 'after' && this.afterT >= AFTER_UNITS) {
      this.afterT += d * ns;
      if (this.afterT >= AFTER_UNITS + FADE_UNITS) { this.phase = 'idle'; this.st = null; this.dye = null; this.quietS = 0; }
    }
  }

  /** Where toPlate puts its answer (one array for the layer's life: no new objects in the frame). */
  readonly at = new Float64Array(2);

  /**
   * A model point (x, y, z) on the plate (0..1 of the grid), into `at`, with y
   * the height out of the sheet. In the sheet: along the axis z, across it x.
   * Out of it, y leans along the oblique view at LEAN of its length (an
   * oblique view), so a point in the sheet lands exactly where its dye is laid.
   */
  toPlate(x: number, y: number, z: number): Float64Array {
    const S = PLATE_PER_UNIT, ca = Math.cos(this.axis), sa = Math.sin(this.axis), k = LEAN * y;
    const u = z + k * Math.cos(this.oblique), v = x + k * Math.sin(this.oblique);
    this.at[0] = 0.5 + S * (u * ca - v * sa);
    this.at[1] = 0.5 + S * (u * sa + v * ca);
    return this.at;
  }

  /**
   * Paint the slice into the plate: a disc of each ring's dye where its core
   * crosses the sheet (the core's size, at least a cell and a bit), and the
   * grains in the sheet. Amounts are a second's worth times `seconds`, so the
   * paint is the same at any frame rate.
   */
  paint(sink: DyeSink, seconds: number, s: RingsLayerSettings): void {
    const st = this.st;
    if (!st || (s.vortexHold ?? 0) > 0.5) return;
    const fade = this.fade() * (st.G / st.G0);
    if (fade <= 0.01) return;
    const N = sink.size, cols = [hueRgb(s.vortexHueA ?? 325), hueRgb(s.vortexHueB ?? 190)];
    st.rings.forEach((r, ri) => {
      const [cr, cg, cb] = cols[ri % 2];
      const rad = Math.max(1.2, 1.1 * Math.sqrt(r.a2) * PLATE_PER_UNIT * N);
      const p = r.p, n = r.n;
      for (let j = 0; j < n; j++) {
        const k = j + 1 === n ? 0 : j + 1, y0 = p[j * 3 + 1], y1 = p[k * 3 + 1];
        if ((y0 < 0) === (y1 < 0)) continue;
        const f = y0 / (y0 - y1);
        const at = this.toPlate(p[j * 3] + (p[k * 3] - p[j * 3]) * f, 0, p[j * 3 + 2] + (p[k * 3 + 2] - p[j * 3 + 2]) * f);
        disc(sink, at[0] * N, at[1] * N, rad, 1.2 * seconds * fade, cr, cg, cb);
      }
    });
    const dye = this.dye, ring = this.dyeRing;
    if (dye && ring) {
      for (let m = 0; m < ring.length; m++) {
        const y = dye[m * 3 + 1];
        if (Math.abs(y) >= SHEET) continue;
        const at = this.toPlate(dye[m * 3], 0, dye[m * 3 + 2]);
        const [cr, cg, cb] = cols[ring[m] % 2];
        disc(sink, at[0] * N, at[1] * N, 1.2, 1.5 * seconds * fade * (1 - Math.abs(y) / SHEET), cr, cg, cb);
      }
    }
  }

  /**
   * The rings for the GPU: per segment two vec4s, (ax, ay, bx, by) on the
   * plate and (r, g, b, half width on the plate), the colour already its
   * light (Spin Light × spin^0.4 × the fade × a depth cue: the half of the
   * ring toward the viewer a little brighter). Returns how many segments.
   */
  segments(out: Float32Array, s: RingsLayerSettings): number {
    const st = this.st;
    if (!st || this.phase === 'idle') return 0;
    const fade = this.fade(), gain = s.vortexLight ?? 1;
    if (fade <= 0 || gain <= 0) return 0;
    const cols = [hueRgb(s.vortexHueA ?? 325), hueRgb(s.vortexHueB ?? 190)];
    let m = 0;
    st.rings.forEach((r, ri) => {
      const spin = ringSpin(st, r);
      const glow = Math.min(2, 0.5 * Math.pow(Math.max(0, spin), 0.4) + 0.08) * gain * fade;
      // A core spun up whitens toward the lamp's warm white, as a bright saturated light reads (the preview's lift).
      const lift = Math.min(1, Math.max(0, (spin - 1) / 6)) * 0.7, [r0, g0, b0] = cols[ri % 2];
      const cr = r0 + (1 - r0) * lift, cg = g0 + (0.95 - g0) * lift, cb = b0 + (0.84 - b0) * lift;
      const w = Math.max(0.0008, 0.9 * Math.sqrt(r.a2) * PLATE_PER_UNIT * 0.5);
      const p = r.p, n = r.n;
      for (let j = 0; j < n && (m + 1) * 8 <= out.length; j++, m++) {
        const k = j + 1 === n ? 0 : j + 1;
        let at = this.toPlate(p[j * 3], p[j * 3 + 1], p[j * 3 + 2]);
        const ax = at[0], ay = at[1];
        at = this.toPlate(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]);
        const bx = at[0], by = at[1];
        const depth = 0.8 + 0.2 * Math.tanh((p[j * 3 + 1] + p[k * 3 + 1]) * 0.5);
        const o = m * 8, l = glow * depth;
        out[o] = ax; out[o + 1] = ay; out[o + 2] = bx; out[o + 3] = by;
        out[o + 4] = cr * l; out[o + 5] = cg * l; out[o + 6] = cb * l; out[o + 7] = w;
      }
    });
    return m;
  }
}

/** A soft disc of dye, radius `rad` cells, `amount` at its middle. */
function disc(sink: DyeSink, cx: number, cy: number, rad: number, amount: number, r: number, g: number, b: number): void {
  const N = sink.size, R2 = rad * rad;
  for (let j = Math.max(1, Math.floor(cy - rad)); j <= Math.min(N - 2, Math.ceil(cy + rad)); j++) {
    for (let i = Math.max(1, Math.floor(cx - rad)); i <= Math.min(N - 2, Math.ceil(cx + rad)); i++) {
      const d2 = (i + 0.5 - cx) ** 2 + (j + 0.5 - cy) ** 2;
      if (d2 < R2) sink.addDensity(i, j, amount * (1 - d2 / R2), r, g, b);
    }
  }
}
