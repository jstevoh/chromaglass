/**
 * Drawn light (PLAN 59-20): the pictures a light show throws that no dish of
 * liquid makes. Flat shapes that slide and turn, a wall of turning tiles, a
 * laser's scanned figure, a fan of beams through haze, and two tunnels.
 *
 * Why these. The owner asked for a look for every kind of visual in the
 * collected shows, and 50 of the 359 films were one of these three: flat
 * shapes in motion (31), tunnels and starbursts (14), laser lines (5). The
 * liquid cannot make any of them, so they are a second projector's picture,
 * as they were in the room: the liquid keeps its own projector, and Drawn
 * Liquid and Drawn Ground say how much of it is seen through the figure and
 * round it. Nothing here writes to the solver and nothing here pretends to be
 * liquid.
 *
 * This module is numbers only (no DOM, no GPU), so `npm run drawn` can hold
 * it in Node: from the settings and a clock it writes a list of pieces, each
 * DRAWN_FLOATS long, and the uniforms of the ground they are laid on.
 * `gpu/drawnPass.ts` draws them, in the order they are written.
 *
 * Space: the frame's short side is 1, the middle is (0, 0), y is up, and the
 * frame runs to (hx, hy). A figure is laid out to those, not to a 16:9 frame,
 * so a phone held upright gets a picture composed for it.
 *
 * Sound reaches this only through patch cords, the owner's rule: Kick, Snare
 * and Hats Part are settings that rest at 0, and a look's cords ride them. The
 * clock is Drawn Speed integrated (lib/stageClocks.ts), so a cord on the speed
 * makes a tunnel run faster from where it is and never jumps it.
 */

import { hypot } from './hypot.ts';

export interface DrawnSettings {
  drawnLight: number;    // how strongly the drawn picture is laid over the plate: 0 takes it off
  drawnKind: string;     // which figure (DRAWN_KINDS)
  drawnSpeed: number;    // how fast it moves: 1 is a move every two seconds
  drawnCount: number;    // how many: bars and dots, tiles, echoes, beams, tunnel rings
  drawnSize: number;     // how large the figure is; in a tunnel, how wide
  drawnHue: number;      // the first colour, degrees
  drawnSpread: number;   // how far the other colours sit from it
  drawnGround: number;   // how much of the liquid shows round the figure
  drawnLiquid: number;   // how much of the liquid shows inside the shapes, or on a tunnel's walls
  drawnGlow: number;     // the haze round a line of light, or the shadow under a paper shape
  drawnTwist: number;    // how far a tunnel winds, a fan opens, a laser figure turns in depth
  drawnKick: number;     // the kick's part of the figure (a cord's place to land)
  drawnSnare: number;    // the snare's part
  drawnHats: number;     // the hats' part
}

export const DRAWN_DEFAULTS: DrawnSettings = {
  drawnLight: 0, drawnKind: 'shapes', drawnSpeed: 1, drawnCount: 0.5, drawnSize: 0.5, drawnHue: 30, drawnSpread: 1,
  drawnGround: 0, drawnLiquid: 0, drawnGlow: 0.5, drawnTwist: 0.5, drawnKick: 0, drawnSnare: 0, drawnHats: 0,
};

/** The figures, in the order the desk and the phone list them. */
export const DRAWN_KINDS = [
  { id: 'shapes', name: 'Cut shapes', hint: 'Discs, half discs, bars and dots that slide and turn from one arrangement to the next' },
  { id: 'tiles', name: 'Turning tiles', hint: 'A wall of quarter circles, half circles and triangles that turn a quarter at a time' },
  { id: 'scan', name: 'Laser figure', hint: 'One laser beam scanned round a looping figure faster than the eye' },
  { id: 'beams', name: 'Laser fans', hint: 'Fans of beams through haze, crossing and closing' },
  { id: 'tunnel', name: 'Light tunnel', hint: 'Rings of light running toward you down a winding tunnel' },
  { id: 'gate', name: 'Star gate', hint: 'Streaks of light on two walls that run away to a line' },
] as const;
export type DrawnKind = typeof DRAWN_KINDS[number]['id'];
export const VALID_DRAWN_KINDS: ReadonlySet<string> = new Set(DRAWN_KINDS.map(k => k.id));

/** Under this the drawn picture is off, and nothing of it is built or run. */
export const DRAWN_OFF = 0.001;
export const drawnOn = (s: Partial<DrawnSettings>): boolean => (s.drawnLight ?? 0) > DRAWN_OFF;

const DRAWN_KEYS = Object.keys(DRAWN_DEFAULTS) as (keyof DrawnSettings)[];
/**
 * The figure's way through a change of look, laid over what the change made of
 * every other setting (`out`): a look fade (lookFade.ts, `k` its eased share)
 * and a sequencer glide (sequencer.ts) both ask it, so they cannot differ.
 *
 * A figure is a choice, and a choice switches at the middle of a fade. Left at
 * that, a fade from Liquid Tunnel to a look with no figure drew the tunnel at
 * 0.51 of its light and on the next tick Cut Paper's discs at 0.49, because
 * the look it was going to rests on `shapes`; and one from Tunnel to Fans cut
 * at full light. So:
 *
 *  - One end lit: the figure is the lit end's all the way, dials and all, and
 *    only its light travels. What leaves is the tunnel that was there.
 *  - Both lit, with different figures: the light goes down to nothing at the
 *    middle and comes up on the new one, as `ringDip` does for the ferrofluid.
 *  - The same figure both ends, or none: the dials travel as any others do.
 *
 * Only keys the look being gone to names are written, since a sequencer's
 * stage names what it means to change.
 */
export function blendDrawn(out: Partial<DrawnSettings>, from: Partial<DrawnSettings>, to: Partial<DrawnSettings>, k: number): void {
  if (k <= 0 || k >= 1 || !('drawnLight' in to)) return;
  const lit = drawnOn(from), next = drawnOn(to);
  const kind = (s: Partial<DrawnSettings>) => s.drawnKind ?? DRAWN_DEFAULTS.drawnKind;
  if ((!lit && !next) || (lit && next && kind(from) === kind(to))) return;
  const past = k >= 0.5, held = lit && (!next || !past) ? from : to;
  for (const key of DRAWN_KEYS) if (key in to) Object.assign(out, { [key]: held[key] ?? DRAWN_DEFAULTS[key] });
  const a = lit ? from.drawnLight! : 0, b = next ? to.drawnLight! : 0;
  out.drawnLight = lit && next ? (past ? b * (2 * k - 1) : a * (1 - 2 * k)) : a + (b - a) * k;
}

/** The most pieces a frame draws. The tunnel is the most: 30 rings of 48 lines and 8 rails. */
export const DRAWN_MAX = 2048;
/** Floats a piece takes: a shape is (cx, cy, half w, half h), (turn, kind, part, liquid), (r, g, b, a); a line is (ax, ay, bx, by), (half width at a, kind, half width at b, glow), (r, g, b, a). */
export const DRAWN_FLOATS = 12;
/** The ground's uniforms, as `DrawnU` in wgsl/drawn.ts lays them out. */
export const DRAWN_UNIFORMS = 28;

/* The pieces, by the number the shader knows them by. */
export const P_BOX = 0, P_DISC = 1, P_HALF = 2, P_QUARTER = 3, P_TRIANGLE = 4, P_RING = 5;
export const P_LINE = 10, P_BEAM = 11, P_SPOT = 12;

const TAU = Math.PI * 2;
const c01 = (v: number) => (v > 0 ? (v < 1 ? v : 1) : 0);
const num = (v: number | undefined, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** 0..1 from two whole numbers: the same arrangement every time the clock comes to it. */
function hash(a: number, b: number): number {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * A move: from 0 to 1 over the first MOVE_SHARE of its time, a little past
 * and back, then held. A shape that slides at one speed reads as a screen
 * saver; one that goes, lands and waits reads as someone moving it.
 */
export const MOVE_SHARE = 0.55;
const OVERSHOOT = 1.1;
export function move(f: number): number {
  const x = c01(f / MOVE_SHARE) - 1;
  return 1 + x * x * ((OVERSHOOT + 1) * x + OVERSHOOT);
}

// ── Colour ─────────────────────────────────────────────────────────────

/** OKLCH to display sRGB, clipped: inks chosen at one lightness look equally light, which HSV's do not. */
function oklch(out: Float32Array, at: number, L: number, C: number, deg: number): void {
  const h = deg * Math.PI / 180, a = C * Math.cos(h), b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const enc = (v: number) => (v <= 0.0031308 ? Math.max(0, v) * 12.92 : Math.min(1, 1.055 * v ** (1 / 2.4) - 0.055));
  out[at] = enc(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
  out[at + 1] = enc(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
  out[at + 2] = enc(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
}

/** Five inks and the paper they lie on, three floats each. */
const inks = new Float32Array(18);
const INK_PAPER = 5;
let inksFor = NaN, inksSpread = NaN;
function mixInks(hue: number, spread: number): void {
  if (hue === inksFor && spread === inksSpread) return;
  inksFor = hue; inksSpread = spread;
  oklch(inks, 0, 0.66, 0.21, hue);                       // the big form
  oklch(inks, 3, 0.83, 0.16, hue + 58 * spread);         // the one that answers it
  oklch(inks, 6, 0.62, 0.13, hue + 185 * spread);        // its opposite
  oklch(inks, 9, 0.94, 0.035, hue + 58 * spread);        // a cream, for small things
  oklch(inks, 12, 0.52, 0.18, hue - 48 * spread);        // a deep neighbour
  oklch(inks, 15, 0.21, 0.05, hue + 235 * spread);       // the paper
}

/** A laser's colour: one or two lines of the spectrum, so always at full saturation. */
const beam = new Float32Array(3);
function laser(deg: number): void {
  const h = (((deg % 360) + 360) % 360) / 60;
  const x = 1 - Math.abs((h % 2) - 1);
  beam[0] = h < 1 || h >= 5 ? 1 : h < 2 || h >= 4 ? x : 0;
  beam[1] = h < 1 || (h >= 3 && h < 4) ? x : h < 3 ? 1 : 0;
  beam[2] = h < 2 ? 0 : h < 3 || h >= 5 ? x : 1;
}

// ── Writing pieces ─────────────────────────────────────────────────────

let list: Float32Array = new Float32Array(0);
let n = 0;
let glow = 0.5;

function piece(a: number, b: number, c: number, d: number, e: number, kind: number, f: number, g: number, r: number, gr: number, bl: number, al: number): void {
  if (n >= DRAWN_MAX) return;
  const o = n * DRAWN_FLOATS;
  list[o] = a; list[o + 1] = b; list[o + 2] = c; list[o + 3] = d;
  list[o + 4] = e; list[o + 5] = kind; list[o + 6] = f; list[o + 7] = g;
  list[o + 8] = r; list[o + 9] = gr; list[o + 10] = bl; list[o + 11] = al;
  n++;
}
function shape(kind: number, x: number, y: number, hw: number, hh: number, turn: number, ink: number, liquid: number, part = 0, alpha = 1): void {
  piece(x, y, hw, hh, turn, kind, part, liquid, inks[ink * 3], inks[ink * 3 + 1], inks[ink * 3 + 2], alpha);
}
/** A line of light in the colour last given `laser`. */
function line(ax: number, ay: number, bx: number, by: number, wa: number, wb: number, bright: number): void {
  piece(ax, ay, bx, by, wa, P_LINE, wb, glow, beam[0] * bright, beam[1] * bright, beam[2] * bright, 1);
}

// ── The figures ────────────────────────────────────────────────────────

/** Where a big form may stand, as shares of the frame's half sides. */
const STANDS = [[-0.42, 0.1], [0.4, -0.16], [0, 0], [-0.36, -0.34], [0.44, 0.3], [0.12, 0.32], [-0.1, -0.26], [0.3, 0.02]] as const;

/** Part `i`'s place along x or y (`axis`) at `t`, sliding between stands. */
function stand(t: number, i: number, axis: 0 | 1): number {
  const k = Math.floor(t), e = move(t - k);
  const at = (m: number) => STANDS[(Math.floor(hash(m >> 1, i * 7 + 3) * 4) * 2 + ((m + i) & 1)) % STANDS.length][axis];
  const a = at(k);
  return a + (at(k + 1) - a) * e;
}
/** Quarter turns taken by `t`, the last one eased. */
const quarters = (t: number) => Math.floor(t) + move(t - Math.floor(t));

function cutShapes(t: number, s: DrawnSettings, hx: number, hy: number): void {
  const K = s.drawnKick, S = s.drawnSnare, H = s.drawnHats, L = s.drawnLiquid;
  const size = 0.55 + 0.9 * s.drawnSize;
  // The far form: a great disc sliding slowly behind everything, one tone off the paper.
  const far = t * 0.25 + 11;
  shape(P_DISC, stand(far, 5, 0) * hx * 1.5, stand(far, 5, 1) * hy * 1.4, 0.56 * size, 0.56 * size, 0, 4, 0, 0, 0.55);
  // The kick's: a disc, and the rings it throws out.
  const x0 = stand(t, 0, 0) * hx, y0 = stand(t, 0, 1) * hy;
  const r0 = 0.27 * size * (1 + 0.24 * K);
  for (let i = 3; i >= 1; i--) shape(P_RING, x0, y0, r0 * (1 + i * (0.16 + 0.2 * K)), 0, 0, 3, 0, 0.004 + 0.004 * K);
  shape(P_DISC, x0, y0, r0, r0, 0, 0, L);
  // The one that answers: a half disc that turns a quarter at every move and meets it.
  const t1 = t - 0.12, x1 = stand(t1, 1, 0) * hx, y1 = stand(t1, 1, 1) * hy;
  const r1 = 0.25 * size * (1 + 0.1 * K);
  shape(P_HALF, x1, y1, r1, r1, quarters(t1) * Math.PI / 2, 1, L);
  shape(P_DISC, x1, y1, r1 * 0.34, r1 * 0.34, 0, 2, 0);
  // The triangle takes the long way round.
  const t2 = t * 0.5 + 0.3, x2 = stand(t2, 2, 0) * hx * 1.25, y2 = stand(t2, 2, 1) * hy * 1.3;
  shape(P_TRIANGLE, x2, y2, 0.16 * size, 0.15 * size, -quarters(t2) * TAU / 3, 2, L * 0.6);
  // The snare's: bars that swing an eighth turn together and grow thick on the hit.
  const t3 = t - 0.22, bars = 2 + Math.round(s.drawnCount * 7);
  const turn = quarters(t3) * Math.PI / 4 + 0.4;
  const cx = -stand(t3, 0, 0) * hx * 1.1, cy = -stand(t3, 0, 1) * hy;
  const gap = 0.052 * size * (1 + 0.5 * S);
  for (let i = 0; i < bars; i++) {
    const off = (i - (bars - 1) / 2) * gap;
    const along = 0.12 * Math.sin(t * 0.9 + i * 0.7);
    const len = (0.2 + 0.16 * hash(i, 91)) * size * (1 + 0.35 * S);
    shape(P_BOX, cx - Math.sin(turn) * off + Math.cos(turn) * along, cy + Math.cos(turn) * off + Math.sin(turn) * along,
      len, gap * (0.2 + 0.22 * S), turn, i % 3 === 1 ? 3 : 1, 0);
  }
  // The hats': a string of dots, on a ring round the disc and off it into a row by turns.
  const dots = 5 + Math.round(s.drawnCount * 14);
  const t4 = t * 0.5, k4 = Math.floor(t4), e4 = move(t4 - k4), row = (k4 & 1) ? e4 : 1 - e4;
  for (let i = 0; i < dots; i++) {
    const u = i / dots, a = u * TAU + t * 0.35;
    const rx = (u * 2 - 1 + 1 / dots) * hx * 0.9, ry = -hy * 0.78 + 0.03 * Math.sin(t * 2 + i * 0.8);
    const ox = x0 + Math.cos(a) * r0 * 2.05, oy = y0 + Math.sin(a) * r0 * 2.05;
    const r = 0.013 + 0.016 * H * (0.4 + 0.6 * hash(i, Math.floor(t * 2)));
    shape(P_DISC, ox + (rx - ox) * row, oy + (ry - oy) * row, r, r, 0, 3, 0);
  }
}

/** The last tile's lag over two, in moves: under (1 - MOVE_SHARE) / 2, so every tile is at rest when the wave picks a new corner. */
const TILE_LAG = 0.22;
function turningTiles(t: number, s: DrawnSettings, hx: number, hy: number): void {
  const K = s.drawnKick, S = s.drawnSnare, H = s.drawnHats, L = s.drawnLiquid;
  const rows = 2 + Math.round(c01(s.drawnCount) * 5);
  const cell = 1 / rows, half = cell / 2;
  const nx = Math.ceil(hx * 2 / cell - 1e-6), ny = Math.ceil(hy * 2 / cell - 1e-6);
  const fill = 0.7 + 0.3 * c01(s.drawnSize * 2);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = (i - (nx - 1) / 2) * cell, y = (j - (ny - 1) / 2) * cell;
    const id = i * 8191 + j * 131071 + 17, kind = hash(id, 1), way = hash(id, 2) < 0.5 ? 1 : -1;
    // The move sweeps the wall from a corner, a new corner each time, so it reads as a wave and not a blink.
    const corner = Math.floor(t / 2) & 3;
    const du = ((corner & 1 ? -x : x) / hx + 1) / 2, dv = ((corner & 2 ? -y : y) / hy + 1) / 2;
    const tt = t - TILE_LAG * (du + dv);
    const rot = way * quarters(tt) * Math.PI / 2;
    const ground = Math.floor(hash(id, 3) * 3);
    shape(P_BOX, x, y, half, half, 0, ground === 0 ? INK_PAPER : ground === 1 ? 4 : 2, 0);
    const ink = ground === 1 ? (hash(id, 4) < 0.5 ? 1 : 3) : hash(id, 4) < 0.45 ? 0 : hash(id, 4) < 0.8 ? 1 : 3;
    // Two tiles in three are windows onto the liquid, which turns with the tile it is seen through.
    const wet = hash(id, 5) < 0.67 ? L : 0;
    const w = half * fill;
    if (kind < 0.42) {
      shape(P_QUARTER, x, y, w, w, rot, ink, wet);
      shape(P_QUARTER, x - (w - half * 0.5 * fill) * (Math.cos(rot) - Math.sin(rot)), y - (w - half * 0.5 * fill) * (Math.sin(rot) + Math.cos(rot)),
        half * (0.5 + 0.2 * K) * fill, half * (0.5 + 0.2 * K) * fill, rot, ink === 3 ? 0 : 3, 0);
    } else if (kind < 0.68) shape(P_HALF, x, y, w, w, rot + (S > 0 ? S * 0.35 * way : 0), ink, wet);
    else if (kind < 0.84) shape(P_TRIANGLE, x, y, w, w, rot, ink, wet);
    else {
      shape(P_DISC, x, y, w * (0.78 + 0.22 * K), w * (0.78 + 0.22 * K), 0, ink, wet);
      const d = half * (0.2 + 0.3 * H);
      shape(P_DISC, x, y, d, d, 0, ink === 3 ? 0 : 3, 0);
    }
  }
}

/** Points on the laser's figure. */
export const SCAN_POINTS = 520;
/** The figures a scanner is set to: two circles' turns, and the second's size. Whole numbers, so each one closes. */
const FIGURES = [[3, -7, 0.62], [2, -5, 0.8], [1, 12, 0.3], [5, -8, 0.7], [3, 10, 0.45], [2, -11, 0.5], [5, -6, 0.95], [1, -9, 0.4], [4, 9, 0.6], [3, -4, 0.85]] as const;
/** Half a line's width, of the short side. At 0.0017 the figure lit so little of a wall that its menu picture was as good as black: its light spread 14.5 levels of 255 where `npm run looksgrid` asks 20. */
const SCAN_WIDTH = 0.0032;
const scanAt = new Float64Array(3);
function scanFigure(k: number, u: number, wob: number): void {
  const f = FIGURES[((k % FIGURES.length) + FIGURES.length) % FIGURES.length];
  const a = u * TAU * f[0], b = u * TAU * f[1] + wob, r = 1 / (1 + f[2]);
  scanAt[0] = (Math.cos(a) + f[2] * Math.cos(b)) * r;
  scanAt[1] = (Math.sin(a) + f[2] * Math.sin(b)) * r;
  // Depth: a third mirror's slow throw, which turns a flat rosette into a cage.
  scanAt[2] = Math.sin(u * TAU * (f[0] + 1) + wob * 0.7) * 0.6;
}

function laserFigure(t: number, s: DrawnSettings, hx: number, hy: number): void {
  const K = s.drawnKick, S = s.drawnSnare, H = s.drawnHats;
  const echoes = 1 + Math.round(s.drawnCount * 3);
  const reach = Math.min(hx, hy * 1.25) * (0.6 + 0.9 * s.drawnSize) * (1 + 0.16 * K);
  const points = echoes > 3 ? 480 : SCAN_POINTS;
  for (let c = echoes - 1; c >= 0; c--) {
    const tc = t * 0.25 - c * (0.05 + 0.05 * S), k = Math.floor(tc), e = tc - k;
    // A long morph with a short hold, eased both ways: the scanner's dials turned by hand.
    const m = c01((e - 0.45) / 0.55), mm = m * m * (3 - 2 * m);
    const wob = tc * 1.9, spin = tc * 0.8 + c * 0.05, lean = (0.25 + 1.1 * s.drawnTwist) * Math.sin(tc * 1.7), lean2 = tc * 1.1;
    const cs = Math.cos(spin), sn = Math.sin(spin), cl = Math.cos(lean), sl = Math.sin(lean), c2 = Math.cos(lean2), s2 = Math.sin(lean2);
    const bright = (c === 0 ? 1 : 0.7 * 0.82 ** (c - 1)) * (1 + 0.35 * K);
    let px = 0, py = 0;
    for (let i = 0; i <= points; i++) {
      const u = i / points;
      scanFigure(k, u, wob); const ax = scanAt[0], ay = scanAt[1], az = scanAt[2];
      scanFigure(k + 1, u, wob);
      let x = ax + (scanAt[0] - ax) * mm, y = ay + (scanAt[1] - ay) * mm, z = (az + (scanAt[2] - az) * mm) * s.drawnTwist;
      const y1 = y * cl - z * sl; z = y * sl + z * cl; y = y1;
      const x1 = x * c2 * 0.35 + x * 0.65 + z * s2 * 0.6; z = z * c2 - x * s2 * 0.35; x = x1;
      const p = 1.7 / (1.7 + z * 0.55);
      const qx = (x * cs - y * sn) * p * reach, qy = (x * sn + y * cs) * p * reach;
      if (i > 0) {
        /*
          One beam is shared along the whole line, so it is bright where the
          mirrors turn and slow and dim where they sweep fast. This is what
          makes a scanned figure look scanned and not drawn with a pen.
        */
        const step = hypot(qx - px, qy - py), even = reach * 9 / points;
        const dwell = Math.min(2.1, Math.max(0.5, (even / Math.max(step, even * 0.15)) ** 0.6));
        // The hats' part is the chopper: a wheel that cuts the beam into dashes.
        const cut = H > 0.02 ? 1 - 0.85 * H * (((u * 48 + t * 2) % 1 + 1) % 1 < 0.45 ? 1 : 0) : 1;
        laser(s.drawnHue + s.drawnSpread * (150 * Math.abs(u * 2 - 1) + c * 26 + t * 6));
        line(px, py, qx, qy, SCAN_WIDTH, SCAN_WIDTH, bright * dwell * cut);
      }
      px = qx; py = qy;
    }
  }
}

function laserFans(t: number, s: DrawnSettings, hx: number, hy: number): void {
  const K = s.drawnKick, S = s.drawnSnare, H = s.drawnHats;
  const each = 3 + Math.round(s.drawnCount * 11);
  const long = 2.4 * hypot(hx, hy);
  const k = Math.floor(t / 2), e = move(t / 2 - k);
  for (let f = 0; f < 3; f++) {
    // Two heads at the foot of the stage and one over it, in the frame's own corners.
    const x = f === 0 ? -hx * 0.72 : f === 1 ? hx * 0.72 : 0, y = f === 2 ? hy * 1.04 : -hy * 1.04;
    const up = f === 2 ? -Math.PI / 2 : Math.PI / 2;
    const m = f === 1 ? -1 : 1, seed = f === 2 ? 2 : 0;
    const aim = (q: number) => (hash(q, seed) - 0.5) * 1.3;
    const lean = m * (aim(k) + (aim(k + 1) - aim(k)) * e) * (f === 2 ? 0.5 : 1) - (f === 2 ? 0 : m * 0.28) + 0.1 * m * Math.sin(t * 0.8);
    const wide = (q: number) => 0.18 + 1.25 * hash(q, seed + 5) * (0.4 + 1.2 * s.drawnTwist);
    const open = (wide(k) + (wide(k + 1) - wide(k)) * e) * (0.75 + 0.5 * s.drawnSize) * (1 + 0.3 * K);
    const hue = s.drawnHue + s.drawnSpread * (f === 2 ? 170 : 0) + t * 4;
    for (let i = 0; i < each; i++) {
      const u = each === 1 ? 0 : i / (each - 1) - 0.5;
      const a = up + lean + u * open + 0.03 * Math.sin(t * 1.3 + i * 0.9);
      laser(hue + s.drawnSpread * 90 * (u + 0.5));
      // The hats' part blanks every other beam; the snare's lifts the head over the stage.
      const on = (f === 2 ? 0.55 + 0.75 * S : 0.9 + 0.35 * K) * (i & 1 ? 1 - 0.75 * H : 1);
      piece(x, y, x + Math.cos(a) * long, y + Math.sin(a) * long, 0.0022, P_BEAM, 0.0065, glow, beam[0] * on, beam[1] * on, beam[2] * on, 1);
    }
    laser(hue + s.drawnSpread * 45);
    const r = 0.16 * (1 + 0.5 * (f === 2 ? S : K));
    piece(x, y, r, r, 0, P_SPOT, 0, 0, beam[0] * 0.8, beam[1] * 0.8, beam[2] * 0.8, 1);
  }
}

/** How far down the tunnel the farthest ring stands, in tunnel half widths, and the near one. */
export const TUNNEL_FAR = 15, TUNNEL_NEAR = 0.34;
/** Tunnel half widths travelled in one move at Drawn Speed 1. */
export const TUNNEL_STRIDE = 2.6;
/** How far the tunnel's middle wanders from straight, in half widths: the same sums as `bend` in wgsl/drawn.ts, so the rings sit on the walls. */
export const bendX = (z: number) => 0.62 * Math.sin(z * 0.21) + 0.3 * Math.sin(z * 0.093 + 1.3);
export const bendY = (z: number) => 0.42 * Math.sin(z * 0.17 + 0.7) + 0.26 * Math.sin(z * 0.071);
/** The tunnel's sides: round, six, four, three, and back, two at a time as it goes from one to the next. */
const SIDES = [0, 6, 4, 8, 3] as const;
/** A regular figure's edge at angle `a`, as a share of its corner's distance; 0 sides is a circle. */
export function sideAt(sides: number, a: number): number {
  if (sides < 3) return 1;
  const w = TAU / sides, d = ((a % w) + w) % w - w / 2;
  return Math.cos(Math.PI / sides) / Math.cos(d);
}
export const TUNNEL_LINES = 48;
/** The liquid's picture down a wall: its heights per half width travelled. Laid mirrored, so it repeats every two. */
const WALL_SCALE = 0.3;
function wallAt(u: Float32Array, at: number, wide: number, roll: number): void {
  u[12] = (at * WALL_SCALE) % 2; u[13] = wide; u[15] = roll; u[25] = WALL_SCALE;
}

function lightTunnel(t: number, s: DrawnSettings, u: Float32Array): void {
  const K = s.drawnKick, S = s.drawnSnare, H = s.drawnHats;
  const at = t * TUNNEL_STRIDE, wide = 0.42 + 0.5 * s.drawnSize;
  const rings = 8 + Math.round(s.drawnCount * 22), gap = TUNNEL_FAR / rings;
  const ks = Math.floor(t / 8), ms = c01((t / 8 - ks - 0.6) / 0.4), m = ms * ms * (3 - 2 * ms);
  const nA = SIDES[((ks % SIDES.length) + SIDES.length) % SIDES.length], nB = SIDES[(((ks + 1) % SIDES.length) + SIDES.length) % SIDES.length];
  const wind = (s.drawnTwist - 0.5) * 0.5 + 0.12 * S;
  const roll = t * 0.12;
  wallAt(u, at, wide, roll);
  u[14] = wind; u[16] = nA; u[17] = nB; u[18] = m;
  // The bend's four phases here, wrapped, so the shader never takes the sine of an hour's travel.
  u[21] = (at * 0.21) % TAU; u[22] = (at * 0.093 + 1.3) % TAU; u[23] = (at * 0.17 + 0.7) % TAU; u[24] = (at * 0.071) % TAU;
  const bx = bendX(at), by = bendY(at);
  const first = Math.ceil((at + TUNNEL_NEAR) / gap);
  let ox = 0, oy = 0;
  // Far to near, so a near ring lies over a far one.
  for (let r = first + rings - 1; r >= first; r--) {
    const z = r * gap - at;
    if (z < TUNNEL_NEAR) continue;
    const p = wide / z, cx = (bendX(at + z) - bx) * p, cy = (bendY(at + z) - by) * p;
    const fog = Math.exp(-z * 0.2) * c01((TUNNEL_FAR - z) / 2.5) * c01((z - TUNNEL_NEAR) / 0.25);
    // Every fourth ring is a bright one, and the kick runs its light along the near ones.
    const mark = (r & 3) === 0 ? 1.25 : 0.55 + 0.3 * H * ((r & 1) ? 1 : 0);
    const bright = fog * mark * (0.95 + 0.5 * K);
    const w = Math.min(0.016, 0.0055 * p * (1 + 0.5 * K));
    laser(s.drawnHue + s.drawnSpread * r * 14);
    for (let i = 0; i <= TUNNEL_LINES; i++) {
      const a = i / TUNNEL_LINES * TAU, sa = sideAt(nA, a), rad = p * (sa + (sideAt(nB, a) - sa) * m);
      const q = a + roll + z * wind, x = cx + Math.cos(q) * rad, y = cy + Math.sin(q) * rad;
      if (i > 0) line(ox, oy, x, y, w, w, bright);
      ox = x; oy = y;
    }
  }
  // The rails: eight lines down the walls, which are what the eye follows round a bend.
  laser(s.drawnHue + s.drawnSpread * 150);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU, sa = sideAt(nA, a), rad = sa + (sideAt(nB, a) - sa) * m;
    let pw = 0;
    for (let j = 0; j <= 20; j++) {
      const z = TUNNEL_NEAR * (TUNNEL_FAR / TUNNEL_NEAR) ** (j / 20), p = wide / z, q = a + roll + z * wind;
      const x = (bendX(at + z) - bx + Math.cos(q) * rad) * p, y = (bendY(at + z) - by + Math.sin(q) * rad) * p;
      const w = Math.min(0.008, 0.0024 * p);
      if (j > 0) line(ox, oy, x, y, pw, w, 0.6 * Math.exp(-z * 0.18) * (1 + 0.8 * S));
      ox = x; oy = y; pw = w;
    }
  }
}

/** How far the gate's walls run, and the streaks on them. */
const GATE_FAR = 16, GATE_NEAR = 0.16;
function starGate(t: number, s: DrawnSettings, u: Float32Array): void {
  const K = s.drawnKick, S = s.drawnSnare, H = s.drawnHats;
  const at = t * TUNNEL_STRIDE * 1.3, wide = 0.14 + 0.3 * s.drawnSize;
  // Level, then upright, then level: the gate rolls a quarter turn every sixteen moves.
  const kr = Math.floor(t / 16), er = c01((t / 16 - kr - 0.8) / 0.2);
  const roll = (kr + er * er * (3 - 2 * er)) * Math.PI / 2 + (s.drawnTwist - 0.5) * 0.7 * Math.sin(t * 0.21) + 0.05 * S;
  const cr = Math.cos(roll), sr = Math.sin(roll);
  wallAt(u, at, wide, roll);
  const streaks = 60 + Math.round(s.drawnCount * 380);
  for (let i = 0; i < streaks; i++) {
    const lane = hash(i, 11) * 2 - 1, side = i & 1 ? 1 : -1;
    // Lanes crowd to the middle, where the walls run longest.
    const x = lane * (0.35 + 0.65 * Math.abs(lane)) * 7;
    const len = 0.6 + 3.4 * hash(i, 12), run = GATE_FAR + len;
    const go = at * (0.75 + 0.5 * hash(i, 13)) + hash(i, 14) * run, lap = Math.floor(go / run);
    const z1 = GATE_FAR - (go - lap * run) + len, z0 = z1 - len;
    if (z1 < GATE_NEAR) continue;
    const a = Math.max(GATE_NEAR, z0), b = Math.min(GATE_FAR, z1), pa = wide / a, pb = wide / b;
    if (b <= a) continue;
    const ax = x * pa, ay = side * pa, bx = x * pb, by = side * pb;
    // The colours come in bands that run down the walls together, as they do when a coloured gel is drawn past the slit.
    const band = Math.floor((at + z0) * 0.22) + (side > 0 ? 3 : 0);
    laser(s.drawnHue + s.drawnSpread * (hash(band, 15) * 200 + hash(i, lap) * 50));
    const fog = Math.exp(-a * 0.13) * c01((GATE_FAR - z0) / 4);
    const bright = fog * (0.5 + 0.9 * hash(i, 16)) * (1 + 0.45 * K) * (hash(i, 17) < 0.3 ? 1 + H : 1);
    line(ax * cr - ay * sr, ax * sr + ay * cr, bx * cr - by * sr, bx * sr + by * cr,
      Math.min(0.02, 0.0075 * pa), Math.min(0.02, 0.0075 * pb), bright);
  }
  // The line they run to.
  laser(s.drawnHue + s.drawnSpread * 60);
  const reach = 2.2;
  line(-reach * cr, -reach * sr, reach * cr, reach * sr, 0.0022, 0.0022, 0.55 + 0.5 * K);
}

/**
 * A drum's part answers fast at first and eases to full: 0.6 of the dial is
 * already 0.84 of the part. A look fade carries its cords across in a second at
 * the shortest, and a cord deeper than 0.6 is seen to step on the way (`npm run
 * desk`'s bar, 0.03 of a depth a tick), so the looks' cords stop at 0.6 and this
 * is what gives them their whole reach there, with no dead end on the dial.
 */
const part = (v: number | undefined) => { const p = c01(num(v, 0)); return p * (2 - p); };

/**
 * One frame's figure: pieces into `out` (DRAWN_MAX × DRAWN_FLOATS), the
 * ground's uniforms into `u` (DRAWN_UNIFORMS), and how many pieces there are.
 * `turn` is the figure's clock in moves; the frame is `width` by `height`
 * pixels; `physical` when the plate hands on light and not a picture.
 */
export function fillDrawn(out: Float32Array, u: Float32Array, settings: Partial<DrawnSettings>, turn: number, width: number, height: number, physical = false): number {
  const s = read(settings);
  const short = Math.max(1, Math.min(width, height)), hx = width / short / 2, hy = height / short / 2;
  const t = Number.isFinite(turn) ? turn : 0;
  list = out; n = 0; glow = s.drawnGlow;
  u.fill(0);
  mixInks(s.drawnHue, s.drawnSpread);
  const flat = s.drawnKind === 'shapes' || s.drawnKind === 'tiles';
  u[0] = width; u[1] = height; u[2] = hx; u[3] = hy;
  u[4] = s.drawnLight; u[5] = s.drawnGround; u[6] = s.drawnLiquid; u[7] = s.drawnKind === 'tunnel' ? 1 : s.drawnKind === 'gate' ? 2 : 0;
  // Paper under the paper shapes; a dark room under the lights.
  if (flat) { u[8] = inks[INK_PAPER * 3]; u[9] = inks[INK_PAPER * 3 + 1]; u[10] = inks[INK_PAPER * 3 + 2]; }
  u[11] = flat ? s.drawnGlow : 0;
  // A slow clock for the haze, wrapped where a 32-bit float still has the room.
  // Wrapped for the shader's floats, and where nobody will see it: the smoke does not repeat, so the haze changes at the wrap, eighteen hours in at speed 1.
  u[19] = (t * 0.5) % 16384;
  u[20] = physical ? 1 : 0;
  switch (s.drawnKind) {
    case 'tiles': turningTiles(t, s, hx, hy); break;
    case 'scan': laserFigure(t, s, hx, hy); break;
    case 'beams': laserFans(t, s, hx, hy); break;
    case 'tunnel': lightTunnel(t, s, u); break;
    case 'gate': starGate(t, s, u); break;
    default: cutShapes(t, s, hx, hy);
  }
  return n;
}

const held: DrawnSettings = { ...DRAWN_DEFAULTS };
/** The settings with every number finite and in range, in one object kept for the purpose. */
function read(s: Partial<DrawnSettings>): DrawnSettings {
  const D = DRAWN_DEFAULTS;
  held.drawnKind = VALID_DRAWN_KINDS.has(s.drawnKind ?? '') ? s.drawnKind! : D.drawnKind;
  held.drawnLight = c01(num(s.drawnLight, D.drawnLight));
  held.drawnSpeed = num(s.drawnSpeed, D.drawnSpeed);
  held.drawnCount = c01(num(s.drawnCount, D.drawnCount));
  held.drawnSize = c01(num(s.drawnSize, D.drawnSize));
  held.drawnHue = num(s.drawnHue, D.drawnHue);
  held.drawnSpread = c01(num(s.drawnSpread, D.drawnSpread));
  held.drawnGround = c01(num(s.drawnGround, D.drawnGround));
  held.drawnLiquid = c01(num(s.drawnLiquid, D.drawnLiquid));
  held.drawnGlow = c01(num(s.drawnGlow, D.drawnGlow));
  held.drawnTwist = c01(num(s.drawnTwist, D.drawnTwist));
  held.drawnKick = part(s.drawnKick);
  held.drawnSnare = part(s.drawnSnare);
  held.drawnHats = part(s.drawnHats);
  return held;
}

/** Moves a second at Drawn Speed 1. */
export const DRAWN_PACE = 0.5;
