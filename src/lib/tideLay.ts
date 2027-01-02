/*
  Tide Pool's lay: washes and patterned bodies on a paper-white dish.

  What was asked for (the owner, 2026-12-26) is a look with the
  colours and the marine forms of watercolour: large rounded, see-through bodies that
  overlap and filter each other, each with a pattern of its own the way a
  shell, a sea slug or a pebble has one, and at every edge the thin dark line
  a wash leaves when it dries. No picture is followed: the
  bodies' places, sizes, outlines and patterns are drawn from the show's own
  dice, so every opening is a different pool.

  The physics the lay stands on.

  - A body is oil. Oil and water do not mix, so its outline is an interface and
    its dye cannot leave it (Oil Bodies), which is what lets a picture this
    detailed stand for minutes where dye in water would blur to brown.
  - Two bodies over each other are two plates of glass, one a layer down, and
    light goes through both: the overlap is the product of the two filters
    (`plate` 1 lays the back plate's large pale washes, 0 the front's bodies).
  - The dark edge is the coffee ring (Deegan et al., Nature 389, 827, 1997). A
    drying drop whose edge is pinned loses liquid fastest at that edge, so
    liquid flows outward to replace it and carries the pigment with it, and
    the pigment is left there. `dryEdge` is that transport on a body's own
    shape: what the rim gains is what the inside gave up, so the body holds
    the same dye before and after. It is worked out once, at the lay, as if
    the pool had stood drying before the show opened, rather than run live.
  - A bloom (a backrun) is the same flow the other way: a wetter drop let into
    a drying wash pushes the pigment ahead of it and leaves it in a crinkled
    ring where it stopped.
*/

import { hypot } from './hypot.ts';
import { PRESET_AREAS } from './plateAreas.ts';

/** The five inks everything here is mixed from, as places in PRESET_CONTRACTS' list for the look. */
const ROSE = 1, AMBER = 3, TEAL = 4, BLUE = 5, NIGHT = 7;

const TAU = Math.PI * 2;
/** How far from the dish's middle a body's own middle may lie, in plate units. */
const REACH = 0.4;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const step01 = (a: number, b: number, v: number) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Where the opening's map puts a body meant for (x, y), and how much wider: written into `out` as [x, y, widening], plate units. */
export type Place = (x: number, y: number, out: number[]) => void;

type Pattern = 'comb' | 'bands' | 'ribs' | 'spots' | 'leopard' | 'pool' | 'dashes' | 'stars' | 'wash';
type Dose = readonly [dye: number, amount: number];
type Tint = readonly Dose[];

/*
  The colours, mixed as a painter mixes them: thin, and most of them greyed by
  a little of their opposite. A dye on this plate is strong (a tenth of a unit
  of Midnight is already slate), and a bottle's colour laid at the dose other
  looks lay it at came out as plastic: the first picture of this look was
  royal blue and signal red. So each tint was solved for: the amounts of the
  five inks whose Beer-Lambert transmission over the lamp's white is the
  colour wanted, in linear light, found by least squares against the plate's
  own drawing of a known dose.
*/
const PALE_BLUE: Tint = [[NIGHT, 0.05], [TEAL, 0.005], [AMBER, 0.004]];
const SLATE: Tint = [[NIGHT, 0.118], [AMBER, 0.03]];
const INDIGO: Tint = [[NIGHT, 0.27], [AMBER, 0.025]];
const COBALT: Tint = [[BLUE, 0.1], [TEAL, 0.086], [NIGHT, 0.025]];
const ROSE_WASH: Tint = [[ROSE, 0.026], [AMBER, 0.015], [NIGHT, 0.014]];
const ROSE_DEEP: Tint = [[ROSE, 0.07], [AMBER, 0.034], [NIGHT, 0.036]];
const PLUM: Tint = [[ROSE, 0.074], [AMBER, 0.054], [NIGHT, 0.117]];
const SHELL: Tint = [[ROSE, 0.037], [AMBER, 0.054], [NIGHT, 0.012]];
const STRAW: Tint = [[AMBER, 0.05], [NIGHT, 0.008], [ROSE, 0.008]];
const HONEY: Tint = [[AMBER, 0.095], [ROSE, 0.02], [NIGHT, 0.016]];
const RUST: Tint = [[AMBER, 0.19], [ROSE, 0.051], [NIGHT, 0.063]];
const OLIVE: Tint = [[AMBER, 0.082], [NIGHT, 0.062], [ROSE, 0.009]];
const SAGE: Tint = [[AMBER, 0.036], [NIGHT, 0.036], [TEAL, 0.008]];
const SEA: Tint = [[TEAL, 0.03], [NIGHT, 0.04], [AMBER, 0.012]];
const DEEP_SEA: Tint = [[NIGHT, 0.138], [TEAL, 0.051], [AMBER, 0.041]];
const CHARCOAL: Tint = [[NIGHT, 0.12], [AMBER, 0.066], [ROSE, 0.023]];
const LILAC: Tint = [[NIGHT, 0.03], [ROSE, 0.013], [AMBER, 0.003]];

type Kind = {
  pattern: Pattern;
  /** The wash the body is filled with. */
  base: Tint;
  /** What the pattern is drawn in, over the wash. */
  mark?: Tint;
  /** A second wash let in at one side of the body, wet into wet. */
  second?: Tint;
};

/** The front plate's bodies. */
const BODIES: readonly Kind[] = [
  { pattern: 'comb', base: ROSE_WASH, second: LILAC, mark: ROSE_DEEP },
  { pattern: 'bands', base: PALE_BLUE, mark: COBALT },
  { pattern: 'pool', base: HONEY, second: STRAW, mark: DEEP_SEA },
  { pattern: 'leopard', base: SHELL, second: STRAW, mark: RUST },
  { pattern: 'comb', base: SLATE, second: SEA, mark: INDIGO },
  { pattern: 'ribs', base: STRAW, second: ROSE_WASH, mark: RUST },
  { pattern: 'spots', base: SAGE, second: SEA, mark: DEEP_SEA },
  { pattern: 'leopard', base: OLIVE, second: STRAW, mark: INDIGO },
  { pattern: 'pool', base: SHELL, second: ROSE_WASH, mark: PLUM },
  { pattern: 'dashes', base: SEA, second: PALE_BLUE, mark: CHARCOAL },
  { pattern: 'ribs', base: PALE_BLUE, second: LILAC, mark: INDIGO },
  { pattern: 'bands', base: STRAW, second: HONEY, mark: OLIVE },
  { pattern: 'pool', base: PALE_BLUE, second: SEA, mark: COBALT },
  { pattern: 'stars', base: CHARCOAL, second: SLATE },
];

/** The back plate's washes: large, pale and plain, since what they are for is to be looked through. */
const WASHES: readonly Kind[] = [
  { pattern: 'stars', base: PALE_BLUE, second: LILAC },
  { pattern: 'wash', base: STRAW, second: SHELL },
  { pattern: 'wash', base: SEA, second: SAGE },
  { pattern: 'wash', base: ROSE_WASH, second: STRAW },
  { pattern: 'stars', base: SAGE, second: STRAW },
  { pattern: 'wash', base: LILAC, second: PALE_BLUE },
];

export type TideBody = {
  x: number; y: number;
  /** Half its longer and shorter axes, plate units, and the way the long one points. */
  a: number; b: number; turn: number;
  /** The outline's departures from an ellipse, by how many times they go round. */
  wave: readonly (readonly [times: number, amount: number, phase: number])[];
  kind: Kind;
  /** The body's own draw, for the places of its spots and the run of its lines. */
  seed: number;
  /** Lines or spots across it. */
  count: number;
};

/** A repeatable number in 0..1 for a lattice point: the noise's and the spots' dice, so one draw gives a whole pattern. */
function hash(i: number, j: number, seed: number): number {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul((seed * 1e6) | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function noise(x: number, y: number, seed: number): number {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
  const s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
  const a = hash(i, j, seed), b = hash(i + 1, j, seed), c = hash(i, j + 1, seed), d = hash(i + 1, j + 1, seed);
  return a + (b - a) * s + (c - a) * t + (a - b - c + d) * s * t;
}

/** Three octaves, 0..1: pigment settles in clouds, not evenly. */
const cloud = (x: number, y: number, seed: number) =>
  (noise(x, y, seed) * 4 + noise(x * 2.1 + 9, y * 2.1, seed + 0.1) * 2 + noise(x * 4.3, y * 4.3 + 5, seed + 0.2)) / 7;

/** How far out a body's outline is, along the way `q` round it (before the turn), over its ellipse. */
function outline(b: TideBody, q: number): number {
  const c = Math.cos(q) / b.a, s = Math.sin(q) / b.b;
  let r = 1 / Math.sqrt(c * c + s * s);
  for (const [times, amount, phase] of b.wave) r *= 1 + amount * Math.cos(times * q + phase);
  return r;
}

/** Where a point is in a body: how far in from its edge (plate units, negative outside), and its place along and across it. */
export function within(b: TideBody, x: number, y: number): { in: number; u: number; v: number; far: number } {
  const dx = x - b.x, dy = y - b.y, c = Math.cos(b.turn), s = Math.sin(b.turn);
  const u = dx * c + dy * s, v = -dx * s + dy * c, d = hypot(u, v), r = outline(b, Math.atan2(v, u));
  return { in: r - d, u, v, far: d / r };
}

const drawBody = (float: () => number, x: number, y: number, size: number, kind: Kind): TideBody => {
  const long = 1 + 1.1 * float() ** 1.5;
  return {
    x, y, a: size * Math.sqrt(long), b: size / Math.sqrt(long), turn: float() * TAU, kind, seed: float(),
    wave: [[2, 0.09 * float(), float() * TAU], [3, 0.11 * float(), float() * TAU], [4, 0.05 * float(), float() * TAU], [7, 0.018 * float(), float() * TAU]],
    count: 9 + Math.floor(float() * 6),
  };
};

/** Whether two bodies keep `gap` between their outlines, asked round the smaller one's edge. */
function apart(a: TideBody, b: TideBody, gap: number): boolean {
  const reach = 1.35;
  if (hypot(a.x - b.x, a.y - b.y) > (Math.max(a.a, a.b) + Math.max(b.a, b.b)) * reach + gap) return true;
  for (const [p, q] of [[a, b], [b, a]]) {
    if (within(q, p.x, p.y).in > -gap) return false;
    for (let k = 0; k < 32; k++) {
      const t = (k / 32) * TAU, r = outline(p, t), c = Math.cos(p.turn), s = Math.sin(p.turn);
      const u = r * Math.cos(t), v = r * Math.sin(t);
      if (within(q, p.x + u * c - v * s, p.y + u * s + v * c).in > -gap) return false;
    }
  }
  return true;
}

/**
 * The bodies of one plate, the largest first so the small ones fill what is
 * left, as pebbles do in a pool. No body touches another on its own plate:
 * bodies overlap only through the glass between the two plates.
 *
 * `place` is the look's Opening Variety, the map every other opening is laid
 * through (sim/openingPicture.ts). It moves a body before the bodies are asked
 * whether they are apart, and never bends one already laid, so a varied pool
 * keeps the same clear water between its bodies as a plain one.
 *
 * The largest body of each plate lies where that plate's drum lands
 * (lib/plateAreas.ts: the kick behind, the snare in front). Left to the dice,
 * the middle of a drum's place was bare paper on 57% of 400 openings behind
 * and 53% in front, and a palm on clear liquid moves nothing that can be seen.
 */
export function tideBodies(float: () => number, plate: number, place: Place | null = null): TideBody[] {
  const front = plate === 0, kinds = front ? BODIES : WASHES;
  const sizes = front
    ? [0.1, 0.095, 0.088, 0.085, 0.08, 0.075, 0.07, 0.068, 0.062, 0.058, 0.055, 0.052, 0.05, 0.047, 0.044, 0.04, 0.038, 0.035, 0.032, 0.03, 0.028, 0.025, 0.022, 0.02]
    : [0.15, 0.14, 0.125, 0.115, 0.105, 0.095, 0.085, 0.07];
  const gap = front ? 0.006 : 0.012, out: TideBody[] = [];
  const at = Math.floor(float() * kinds.length), drum = PRESET_AREAS['tide-pool'][front ? 1 : 0];
  sizes.forEach((size, k) => {
    const kind = kinds[(at + k * (front ? 5 : 1)) % kinds.length];
    for (let t = 0; t < 160; t++) {
      const r = REACH * Math.sqrt(float()), q = float() * TAU;
      const p = k === 0 ? [drum.x, drum.y, 1] : [0.5 + r * Math.cos(q), 0.5 + r * Math.sin(q), 1];
      if (place) place(p[0], p[1], p);
      const b = drawBody(float, p[0], p[1], size * p[2], kind);
      if (hypot(p[0] - 0.5, p[1] - 0.5) > REACH + 0.001) continue;
      if (out.every(o => apart(b, o, gap))) { out.push(b); break; }
    }
  });
  return out;
}

/** Half the rim's width, plate units: a few tenths of a millimetre on a dish this size. */
const RIM = 0.0021;

/**
 * The pigment a pinned, drying edge has drawn to itself, as the share of the
 * wash's own depth left at `into` plate units from the edge of a body of
 * radius `size`. The rim comes to about three times the wash, and the band
 * inside it is the paler one that pigment was drawn from.
 *
 * The two are one amount. The rim's extra is `rise` times 1.633 RIM (a
 * Gaussian from the edge inward) round a circle of radius size - RIM, the
 * band's lack is `lack` times its reach round one of size - from, and `lack`
 * is what makes them equal, so no body gains or loses dye by drying. A small
 * drop has little to give, so its rim is held to what a band 45% paler can
 * supply: without that a drop two cells wide would have needed less than
 * nothing in its middle. `npm run tidepool` adds both up over real bodies.
 */
export function dryEdge(into: number, size: number): number {
  const from = Math.min(0.018, size * 0.3), ring = 1.633 * RIM * (size - RIM), band = from * (size - from);
  const rise = Math.min(1.9, (0.45 * band) / ring), lack = (rise * ring) / band;
  const t = (into - RIM) / RIM;
  return 1 + rise * Math.exp(-t * t) - lack * Math.exp(-into / from);
}

/** A line of width `w` (share of its spacing) every whole `t`, soft at its sides: 0..1. */
const line = (t: number, w: number, soft: number) => 1 - step01(w - soft, w + soft, Math.abs(t - Math.round(t)) * 2);

/** The pattern's ink at a place in a body, 0..1. `n` is the grid, so no line is drawn finer than it can carry. */
function ink(b: TideBody, p: { in: number; u: number; v: number; far: number }, n: number): number {
  const size = Math.sqrt(b.a * b.b), u = p.u / size, v = p.v / size;
  const bend = noise(u * 1.3 + 7, v * 1.3, b.seed) - 0.5, fine = noise(u * 5, v * 5 + 3, b.seed + 0.3) - 0.5;
  switch (b.kind.pattern) {
    case 'comb': case 'bands': {
      const wide = b.kind.pattern === 'bands';
      // Lines no closer than six of the grid's cells, or the first minute's flow would smear them into the wash.
      const across = Math.min(wide ? 4.5 : 1.15 * b.count, (2 * size * n) / 7);
      const t = (v * 0.5 + bend * (wide ? 0.35 : 0.22)) * across + fine * 0.25;
      // A brush runs dry and is loaded again, so a line is dark in places and gone in others.
      const dry = 0.15 + 0.95 * step01(0.2, 0.75, noise(u * 2.2, t * 1.3, b.seed + 0.6));
      return line(t, wide ? 0.5 : 0.34, wide ? 0.3 : 0.2) * dry * step01(0.002, 0.008, p.in);
    }
    case 'ribs': {
      // A shell's ribs: every line from one hinge at the end of the body, further apart as they go.
      const hx = u + 1.05 * (b.a / size), q = Math.atan2(v + bend * 0.5, hx) / 2.1, far = hypot(hx, v);
      const ribs = Math.min(b.count * 1.6, (2.4 * size * n) / 7);
      return line(q * ribs + bend * 0.7, 0.3, 0.2) * step01(0.25, 0.8, far) * (0.2 + 0.9 * step01(0.2, 0.75, noise(q * ribs, far * 2.4, b.seed)));
    }
    case 'spots': case 'leopard': case 'stars': {
      const big = b.kind.pattern === 'leopard', per = big ? 2.7 : 4.2;
      const gx = u * per + bend * 1.4, gy = v * per + fine * 0.3, i = Math.floor(gx), j = Math.floor(gy);
      let best = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const a = i + di, c = j + dj, luck = hash(a, c, b.seed + 0.7);
        // Not every place has a spot, few are large and each took its own load of pigment: spots all alike read as printed cloth.
        if (hash(a, c, b.seed + 0.9) < 0.22) continue;
        const sx = a + 0.1 + 0.8 * hash(a, c, b.seed), sy = c + 0.1 + 0.8 * hash(a, c, b.seed + 0.4), r = (big ? 0.18 : 0.08) + (big ? 0.34 : 0.24) * luck * luck;
        const q = hash(a, c, b.seed + 0.2) * Math.PI, ex = gx - sx, ey = gy - sy, d = hypot((ex * Math.cos(q) + ey * Math.sin(q)) * 1.35, ey * Math.cos(q) - ex * Math.sin(q)) + fine * (big ? 0.3 : 0.12);
        // Each spot is itself a drop that dried: darker at its edge than in its middle, and its edge soft where the wash was wet.
        const wet = 0.05 + 0.14 * hash(a, c, b.seed + 0.5);
        const s = step01(r + wet, r - wet * 0.5, d) * (0.5 + 0.5 * step01(0, r, d)) * (0.35 + 0.65 * hash(a, c, b.seed + 0.3));
        if (s > best) best = s;
      }
      return best;
    }
    case 'dashes': {
      const rows = b.count * 0.8, t = v * 0.5 * rows + bend * 1.6, row = Math.round(t), k = u * 2.4 + hash(row, 1, b.seed) * 7, at = Math.round(k);
      const long = 0.12 + 0.28 * hash(row, at, b.seed + 0.2);
      return line(t, 0.24, 0.18) * step01(long + 0.06, long - 0.06, Math.abs(k - at)) * (0.3 + 0.7 * hash(row, at, b.seed + 0.4));
    }
    case 'pool': {
      // The wet bloom: pigment let into the middle of a wet wash, feathering out and stopping in a crinkled ring.
      const r = p.far + 0.55 * (cloud(u * 2.4, v * 2.4, b.seed) - 0.5) + 0.12 * fine;
      return step01(0.72, 0.18, r) * 0.75 + 0.45 * Math.exp(-(((r - 0.6) / 0.035) ** 2));
    }
    default: return 0;
  }
}

/**
 * Lay one plate of the look on an n x n grid. `oil` is asked for the share of
 * oil anywhere on the plate (FluidInputs.layOil); `dye` takes an amount of one
 * dye in one cell, `inOil` for a body's own and false for the water's.
 */
export function layTide(
  float: () => number, plate: number, n: number,
  dye: (x: number, y: number, amount: number, colour: number, inOil: boolean) => void, place: Place | null = null,
): (x: number, y: number, m: number) => number {
  const bodies = tideBodies(float, plate, place);
  const paper = float();
  for (const b of bodies) {
    const pad = Math.max(b.a, b.b) * 1.3, size = Math.sqrt(b.a * b.b), k = b.kind;
    const side = b.seed * TAU, sx = Math.cos(side), sy = Math.sin(side);
    const x0 = Math.max(1, Math.floor((b.x - pad) * n)), x1 = Math.min(n - 2, Math.ceil((b.x + pad) * n));
    const y0 = Math.max(1, Math.floor((b.y - pad) * n)), y1 = Math.min(n - 2, Math.ceil((b.y + pad) * n));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = (x + 0.5) / n, py = (y + 0.5) / n, p = within(b, px, py), c = clamp01(p.in * n + 0.5);
      if (c <= 0) continue;
      const u = p.u / size, v = p.v / size;
      const settle = 0.25 + 1.5 * step01(0.2, 0.8, cloud(u * 1.5 + 3, v * 1.5, b.seed + 0.5)) + 0.3 * (noise(px * n * 0.4, py * n * 0.4, paper) - 0.5);
      let wash = c * settle * dryEdge(Math.max(0, p.in), size);
      if (k.pattern === 'stars') wash *= 1 - 0.8 * ink(b, p, n) * (hash(Math.floor(u * 4), Math.floor(v * 4), b.seed) > 0.4 ? 1 : 0);
      // Wet into wet: the second wash comes in from one side and the first gives way to it.
      const turn = k.second ? step01(-0.35, 0.75, u * sx + v * sy + 0.7 * (cloud(u * 2, v * 2, b.seed + 0.8) - 0.5)) : 0;
      for (const [d, amount] of k.base) dye(x, y, wash * amount * (1 - 0.8 * turn), d, true);
      if (k.second && turn > 0) for (const [d, amount] of k.second) dye(x, y, wash * amount * turn, d, true);
      if (k.mark && k.pattern !== 'stars') {
        const m = c * ink(b, p, n) * (0.55 + 0.9 * cloud(u * 1.2, v * 1.2 + 4, b.seed + 0.15));
        if (m > 0) for (const [d, amount] of k.mark) dye(x, y, m * amount, d, true);
      }
    }
  }
  return (x, y, m) => {
    let o = 0;
    for (const b of bodies) {
      const pad = Math.max(b.a, b.b) * 1.3;
      if (Math.abs(x - b.x) > pad || Math.abs(y - b.y) > pad) continue;
      const c = clamp01(within(b, x, y).in * m + 0.5);
      if (c > o) o = c;
    }
    return o;
  };
}
