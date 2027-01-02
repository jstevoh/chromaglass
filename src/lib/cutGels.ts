/**
 * Cut gels (PLAN 59-20): pieces of coloured lighting gel and black card lying
 * on the glass, slid and turned by hand while the lamp shines through them.
 *
 * Why these. The owner asked for a look for every kind of visual in the
 * collected shows, and 31 of the 359 films were flat shapes in motion, which
 * no dish of liquid makes. His rule for how (2026-12-23): only physical
 * objects, as the moiré sheets are, and camera effects as analogue as
 * possible. So nothing here glows and nothing is painted over the picture. A
 * gel takes light away: the pass multiplies what is under it by the gel's own
 * transmission, two gels overlapped are the product of both, and card is the
 * lamp stopped. Every movement is one a hand on an overhead projector can
 * make: a piece slides, turns, or is lifted off the glass, and a lifted piece
 * is larger and out of focus because it is nearer the lens. No piece swells
 * where it lies, because gel does not.
 *
 * This module is numbers only (no DOM, no GPU), so `npm run cutgels` can hold
 * it in Node: from the settings and a clock it writes a list of pieces, each
 * CUT_FLOATS long, and the uniforms of the stage they lie on.
 * `gpu/gelPass.ts` draws them, in the order they are written.
 *
 * Space: the frame's short side is 1, the middle is (0, 0), y is up, and the
 * frame runs to (hx, hy). An arrangement is laid out to those, not to a 16:9
 * frame, so a phone held upright gets a picture composed for it.
 *
 * Sound reaches this only through patch cords, the owner's rule: Kick, Snare
 * and Hats Part are settings that rest at 0, and a look's cords ride them. The
 * clock is Cut Speed integrated (lib/stageClocks.ts), so a cord on the speed
 * carries the hand on faster from where it is and never jumps it.
 */

import { hypot } from './hypot.ts';

export interface CutSettings {
  cutGels: number;     // how strongly the pieces are on the glass: 0 takes them off
  cutKind: string;     // which set of pieces (CUT_KINDS)
  cutSpeed: number;    // how fast the hand moves them: 1 is a move every two seconds
  cutCount: number;    // how many: bars and dots, or tiles across
  cutSize: number;     // how large the pieces are cut
  cutHue: number;      // the first gel's colour, degrees
  cutSpread: number;   // how far the other gels sit from it
  cutLiquid: number;   // how much dye lies on the glass with them: 0 is clean glass and the bare lamp
  cutLift: number;     // how far off the glass the pieces lie: 0 is sharp, more is soft
  cutKick: number;     // the kick's part (a cord's place to land)
  cutSnare: number;    // the snare's part
  cutHats: number;     // the hats' part
}

export const CUT_DEFAULTS: CutSettings = {
  cutGels: 0, cutKind: 'gels', cutSpeed: 1, cutCount: 0.5, cutSize: 0.5, cutHue: 30, cutSpread: 1,
  cutLiquid: 1, cutLift: 0.15, cutKick: 0, cutSnare: 0, cutHats: 0,
};

/** The sets of pieces, in the order the desk and the phone list them. */
export const CUT_KINDS = [
  { id: 'gels', name: 'Loose gels', hint: 'Discs, a half disc, a triangle, strips and dots of coloured gel, slid from one arrangement to the next' },
  { id: 'tiles', name: 'Gel tiles', hint: 'The glass covered in quarter circles, half circles and triangles of gel that turn a quarter at a time' },
  { id: 'card', name: 'Holes in black card', hint: 'The lamp stopped by black card, and the liquid seen only through the shapes cut out of it' },
  { id: 'logo', name: 'Logo stencil', hint: 'Black card cut cleanly to your loaded logo so live liquid flows through its edges' },
] as const;
export type CutKind = typeof CUT_KINDS[number]['id'];
export const VALID_CUT_KINDS: ReadonlySet<string> = new Set(CUT_KINDS.map(k => k.id));

/** Under this the glass is bare, and nothing of it is built or run. */
export const CUT_OFF = 0.001;
export const gelsOn = (s: Partial<CutSettings>): boolean => (s.cutGels ?? 0) > CUT_OFF;

/**
 * A choice's way through a change of look, laid over what the change made of
 * every other setting (`out`): a look fade (lookFade.ts, `k` its eased share)
 * and a sequencer glide (sequencer.ts) both ask it, so they cannot differ. Cut
 * Gels and the slit-scan camera (lib/slitScan.ts) are both a kind and how much
 * of it there is, and both go by it.
 *
 * A kind is a choice, and a choice switches at the middle of a fade. Left at
 * that, a fade from the tiles to a look with nothing on the glass drew them at
 * 0.51 and on the next tick another look's discs at 0.49, because the look it
 * was going to rests on another kind. So:
 *
 *  - One end up: the kind is that end's all the way, dials and all, and only
 *    its amount travels.
 *  - Both up, with different kinds: the amount goes down to nothing at the
 *    middle and comes up on the new one, as `ringDip` does for the ferrofluid.
 *  - The same kind both ends, or none: the dials travel as any others do.
 *
 * Only keys the look being gone to names are written, since a sequencer's
 * stage names what it means to change.
 */
export function blendKind<T extends object>(defaults: T, amount: keyof T & string, kind: keyof T & string, out: Partial<T>, from: Partial<T>, to: Partial<T>, k: number): void {
  if (k <= 0 || k >= 1 || !(amount in to)) return;
  const much = (s: Partial<T>) => Number(s[amount] ?? 0), which = (s: Partial<T>) => s[kind] ?? defaults[kind];
  const a = much(from) > CUT_OFF ? much(from) : 0, b = much(to) > CUT_OFF ? much(to) : 0;
  if ((!a && !b) || (a && b && which(from) === which(to))) return;
  const past = k >= 0.5, held = a && (!b || !past) ? from : to;
  for (const key of Object.keys(defaults) as (keyof T & string)[]) if (key in to) Object.assign(out, { [key]: held[key] ?? defaults[key] });
  Object.assign(out, { [amount]: a && b ? (past ? b * (2 * k - 1) : a * (1 - 2 * k)) : a + (b - a) * k });
}
export const blendGels = (out: Partial<CutSettings>, from: Partial<CutSettings>, to: Partial<CutSettings>, k: number): void =>
  blendKind(CUT_DEFAULTS, 'cutGels', 'cutKind', out, from, to, k);

/** The most pieces a frame lays: tiles seven deep on a wall four times as wide as it is high are 392. */
export const CUT_MAX = 1024;
/** Floats a piece takes: (cx, cy, half w, half h), (turn, shape, a ring's half width, lift), (r, g, b, how much). */
export const CUT_FLOATS = 12;
/** The stage's uniforms, as `GelU` in wgsl/cutGels.ts lays them out. */
export const CUT_UNIFORMS = 12;

/* The shapes, by the number the shader knows them by. */
export const P_BOX = 0, P_DISC = 1, P_HALF = 2, P_QUARTER = 3, P_TRIANGLE = 4, P_RING = 5, P_LOGO = 6;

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

/**
 * Five gels and black card: what each lets through of the lamp, three floats
 * each. Light ones, as the swatch books' ambers and pinks are, because laid
 * over each other they multiply, and two deep ones are black.
 */
const gels = new Float32Array(18);
const CARD = 5;
let gelsFor = NaN, gelsSpread = NaN;
function pickGels(hue: number, spread: number): void {
  if (hue === gelsFor && spread === gelsSpread) return;
  gelsFor = hue; gelsSpread = spread;
  oklch(gels, 0, 0.68, 0.23, hue);                       // the big piece
  oklch(gels, 3, 0.88, 0.18, hue + 62 * spread);         // the one that answers it
  oklch(gels, 6, 0.66, 0.17, hue + 205 * spread);        // its opposite
  oklch(gels, 9, 0.8, 0.15, hue + 160 * spread);         // a pale one, for the ground form
  oklch(gels, 12, 0.6, 0.22, hue - 55 * spread);         // a deep neighbour
  gels.fill(0.02, CARD * 3);                             // card stops the lamp, all but what leaks round it
}

// ── Laying pieces ──────────────────────────────────────────────────────

let list: Float32Array = new Float32Array(0);
let n = 0;
let rest = 0;

/** How much larger a piece is drawn, held all the way up under the lens. */
const LIFT_GROWS = 0.3;
/** One piece on the glass, `lift` off it. */
function lay(shape: number, x: number, y: number, hw: number, hh: number, turn: number, gel: number, lift = 0, ring = 0, amount = 1): void {
  if (n >= CUT_MAX) return;
  const o = n * CUT_FLOATS, up = c01(lift), g = 1 + LIFT_GROWS * up;
  list[o] = x; list[o + 1] = y; list[o + 2] = hw * g; list[o + 3] = hh * g;
  list[o + 4] = turn; list[o + 5] = shape; list[o + 6] = ring * g; list[o + 7] = c01(rest + up);
  list[o + 8] = gels[gel * 3]; list[o + 9] = gels[gel * 3 + 1]; list[o + 10] = gels[gel * 3 + 2]; list[o + 11] = amount;
  n++;
}

// ── The arrangements ───────────────────────────────────────────────────

/** How far off the glass a hand carries a piece on the way: up as the move starts, down as it lands. */
const CARRY = 0.35;
export function carried(t: number): number {
  const f = (t - Math.floor(t)) / MOVE_SHARE;
  return f < 1 ? CARRY * Math.sin(Math.PI * f) : 0;
}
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

function looseGels(t: number, s: CutSettings, hx: number, hy: number): void {
  const K = s.cutKick, S = s.cutSnare, H = s.cutHats, holes = s.cutKind === 'card';
  const size = 0.55 + 0.9 * s.cutSize;
  // The far form: a great pale disc under everything, taking four times as long to cross.
  const far = t * 0.25 + 11;
  if (!holes) lay(P_DISC, stand(far, 5, 0) * hx * 1.5, stand(far, 5, 1) * hy * 1.4, 0.56 * size, 0.56 * size, 0, 3);
  // The kick's: the big disc, tapped up off the glass, and a hoop of gel round it that jumps higher.
  const x0 = stand(t, 0, 0) * hx, y0 = stand(t, 0, 1) * hy, r0 = 0.27 * size, up0 = carried(t);
  lay(P_DISC, x0, y0, r0, r0, 0, 0, up0 + 0.55 * K);
  lay(P_RING, x0, y0, r0 * 1.32, r0 * 1.32, 0, 1, up0 + 0.95 * K, 0.014 * size);
  // The one that answers: a half disc that turns a quarter at every move and meets it, with a card disc on it.
  const t1 = t - 0.12, x1 = stand(t1, 1, 0) * hx, y1 = stand(t1, 1, 1) * hy, r1 = 0.27 * size, up1 = carried(t1);
  lay(P_HALF, x1, y1, r1, r1, quarters(t1) * Math.PI / 2, 1, up1);
  if (!holes) lay(P_DISC, x1, y1, r1 * 0.3, r1 * 0.3, 0, CARD, up1);
  // The triangle takes the long way round.
  const t2 = t * 0.5 + 0.3, x2 = stand(t2, 2, 0) * hx * 1.25, y2 = stand(t2, 2, 1) * hy * 1.3;
  lay(P_TRIANGLE, x2, y2, 0.2 * size, 0.18 * size, -quarters(t2) * TAU / 3, 2, carried(t2));
  // The snare's: strips held like a hand of cards, that swing an eighth turn at a move and fan open on the hit.
  const t3 = t - 0.22, bars = 2 + Math.round(s.cutCount * 7), turn = quarters(t3) * Math.PI / 4 + 0.4;
  const cx = -stand(t3, 0, 0) * hx * 1.1, cy = -stand(t3, 0, 1) * hy;
  const gap = 0.056 * size * (1 + 0.7 * S), up3 = carried(t3);
  for (let i = 0; i < bars; i++) {
    const off = (i - (bars - 1) / 2) * gap, a = turn + (i - (bars - 1) / 2) * 0.11 * S;
    const along = 0.12 * Math.sin(t * 0.9 + i * 0.7);
    lay(P_BOX, cx - Math.sin(turn) * off + Math.cos(turn) * along, cy + Math.cos(turn) * off + Math.sin(turn) * along,
      (0.2 + 0.16 * hash(i, 91)) * size, 0.017 * size, a, i % 3 === 1 && !holes ? CARD : 4, up3);
  }
  // The hats': punched dots, on a ring round the disc and off it into a row by turns, that hop.
  const dots = 5 + Math.round(s.cutCount * 14);
  const t4 = t * 0.5, k4 = Math.floor(t4), e4 = move(t4 - k4), row = (k4 & 1) ? e4 : 1 - e4;
  for (let i = 0; i < dots; i++) {
    const u = i / dots, a = u * TAU + t * 0.35, hop = H * (0.3 + 0.7 * hash(i, 37));
    const rx = (u * 2 - 1 + 1 / dots) * hx * 0.9, ry = -hy * 0.78 + 0.03 * Math.sin(t * 2 + i * 0.8) + 0.05 * hop;
    const ring = r0 * (1.85 + 0.3 * hop), ox = x0 + Math.cos(a) * ring, oy = y0 + Math.sin(a) * ring;
    lay(P_DISC, ox + (rx - ox) * row, oy + (ry - oy) * row, 0.02, 0.02, 0, holes ? 0 : CARD, 0.8 * hop);
  }
}

/** The last tile's lag over two, in moves: under (1 - MOVE_SHARE) / 2, so every tile is at rest when the wave picks a new corner. */
const TILE_LAG = 0.22;
function gelTiles(t: number, s: CutSettings, hx: number, hy: number): void {
  const K = s.cutKick, S = s.cutSnare, H = s.cutHats;
  const rows = 2 + Math.round(c01(s.cutCount) * 5);
  const cell = 1 / rows, half = cell / 2;
  const nx = Math.ceil(hx * 2 / cell - 1e-6), ny = Math.ceil(hy * 2 / cell - 1e-6);
  const w = half * (0.7 + 0.3 * c01(s.cutSize * 2));
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = (i - (nx - 1) / 2) * cell, y = (j - (ny - 1) / 2) * cell;
    const id = i * 8191 + j * 131071 + 17, kind = hash(id, 1), way = hash(id, 2) < 0.5 ? 1 : -1;
    // The move sweeps the glass from a corner, a new corner each time, so it reads as a hand going across and not a blink.
    const corner = Math.floor(t / 2) & 3;
    const du = ((corner & 1 ? -x : x) / hx + 1) / 2, dv = ((corner & 2 ? -y : y) / hy + 1) / 2;
    const tt = t - TILE_LAG * (du + dv), up = 0.6 * carried(tt);
    const rot = way * quarters(tt) * Math.PI / 2;
    // One in three lies on a square of pale gel, and the rest on the glass.
    if (hash(id, 3) < 0.34) lay(P_BOX, x, y, half, half, 0, 3);
    const pick = hash(id, 4), gel = pick < 0.34 ? 0 : pick < 0.62 ? 1 : pick < 0.82 ? 2 : pick < 0.93 ? 4 : CARD;
    if (kind < 0.42) {
      lay(P_QUARTER, x, y, w, w, rot, gel, up);
      const q = w * 0.55, back = w - q;
      lay(P_QUARTER, x - back * (Math.cos(rot) - Math.sin(rot)), y - back * (Math.sin(rot) + Math.cos(rot)), q, q, rot, gel === 1 ? 0 : 1, up + 0.8 * K);
    } else if (kind < 0.68) lay(P_HALF, x, y, w, w, rot + S * 0.5 * way, gel, up + 0.25 * S);
    else if (kind < 0.84) lay(P_TRIANGLE, x, y, w, w, rot, gel, up);
    else {
      lay(P_DISC, x, y, w * 0.86, w * 0.86, 0, gel, up + 0.6 * K);
      lay(P_DISC, x, y + half * 0.25 * H, half * 0.26, half * 0.26, 0, gel === CARD ? 1 : CARD, up + 0.9 * H);
    }
  }
}

/**
 * What a cord puts on a part, bent so that the first of it does most: 0.6 is
 * already 0.84 of the part. A look fade carries its cords across in a second at
 * the shortest, and a cord deeper than 0.6 is seen to step on the way (`npm run
 * desk`'s bar, 0.03 of a depth a tick), so the looks' cords stop at 0.6 and this
 * is what gives them their whole reach there, with no dead end on the dial.
 */
const part = (v: number | undefined) => { const p = c01(num(v, 0)); return p * (2 - p); };

function logoStencil(t: number, s: CutSettings, hx: number, hy: number): void {
  const K = s.cutKick, S = s.cutSnare, H = s.cutHats;
  // Subtle handheld projector breathing & drum-driven optical focus / tilt, never jumping the stencil.
  const cx = 0.014 * Math.sin(t * 0.85) * hx;
  const cy = 0.011 * Math.cos(t * 0.67) * hy;
  const scale = (0.42 + 0.54 * s.cutSize) * (1 + 0.07 * K);
  const turn = 0.025 * Math.sin(t * 0.52) + 0.06 * S;
  lay(P_LOGO, cx, cy, scale, scale, turn, 0, 0.35 * H, s.cutSpread, 1);
}

/**
 * One frame's pieces into `out` (CUT_MAX × CUT_FLOATS), the stage's uniforms
 * into `u` (CUT_UNIFORMS), and how many pieces there are. `turn` is the clock
 * in moves; the frame is `width` by `height` pixels; `physical` when the plate
 * hands on light and not a picture.
 */
export function fillGels(out: Float32Array, u: Float32Array, settings: Partial<CutSettings>, turn: number, width: number, height: number, physical = false): number {
  const s = read(settings);
  const short = Math.max(1, Math.min(width, height)), hx = width / short / 2, hy = height / short / 2;
  const t = Number.isFinite(turn) ? turn : 0;
  list = out; n = 0; rest = s.cutLift;
  u.fill(0);
  pickGels(s.cutHue, s.cutSpread);
  u[0] = width; u[1] = height; u[2] = hx; u[3] = hy;
  u[4] = s.cutGels; u[5] = s.cutLiquid; u[6] = s.cutKind === 'logo' ? 2 : s.cutKind === 'card' ? 1 : 0; u[7] = physical ? 1 : 0;
  u[8] = hypot(hx, hy);
  if (s.cutKind === 'logo') logoStencil(t, s, hx, hy);
  else if (s.cutKind === 'tiles') gelTiles(t, s, hx, hy);
  else looseGels(t, s, hx, hy);
  return n;
}

const held: CutSettings = { ...CUT_DEFAULTS };
/** The settings with every number finite and in range, in one object kept for the purpose. */
function read(s: Partial<CutSettings>): CutSettings {
  const D = CUT_DEFAULTS;
  held.cutKind = VALID_CUT_KINDS.has(s.cutKind ?? '') ? s.cutKind! : D.cutKind;
  for (const k of ['cutGels', 'cutCount', 'cutSize', 'cutSpread', 'cutLiquid', 'cutLift'] as const) held[k] = c01(num(s[k], D[k]));
  held.cutSpeed = num(s.cutSpeed, D.cutSpeed);
  held.cutHue = num(s.cutHue, D.cutHue);
  for (const k of ['cutKick', 'cutSnare', 'cutHats'] as const) held[k] = part(s[k]);
  return held;
}

/** Moves a second at Cut Speed 1. */
export const CUT_PACE = 0.5;
