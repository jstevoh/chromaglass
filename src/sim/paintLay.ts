import { dyeAbsorbances } from '../lib/dye';
import { placeBlob, type Opening } from './openingPicture';
import { TUFTS, standing, type Tuft } from './tufts';

/**
 * Thick paint combed onto the plate in strokes: how Windblown is laid.
 *
 * Every other look is laid as drops and pools, because that is how a liquid
 * light plate is filled. This one is paint: a stiff liquid put down with a
 * brush, which keeps the ridges the bristles cut and, with two colours loaded
 * side by side on one brush, lays them down as streaks that touch and do not
 * mix. Three things make a mark read as a brush's and not as a smear, and each
 * is here because it is what a brush does:
 *
 *   - the bristles. The amount across a stroke is not smooth: each bunch of
 *     hairs carries its own load, so the stroke is a bundle of ridges running
 *     its length, which the side lamp then lights (wgsl/glint.ts);
 *   - the load. Two dyes sit side by side across the brush, and where one gives
 *     way to the other wanders with the bristles;
 *   - the lift. A brush runs dry from its edges and its thinner bunches first,
 *     so a stroke ends ragged and not round.
 *
 * And a stroke goes over what is under it: thick paint buries the colour below
 * it and does not add to it. The plate's dye is subtractive, so twenty strokes
 * laid by adding would be mud. So a stroke here takes the cell's share it
 * covers and puts its own paint there instead.
 *
 * Laid at the solver's own grid when there is one (SolverSeeds.layPainted): on
 * the 192-cell grid the hand tools use, a stroke is one cell wide and its
 * bristles are nothing.
 */
export type Rgb = { r: number; g: number; b: number };
/** Dye times absorbance in r, g, b and the dye itself in a, as the solver keeps it. */
export type Canvas = { n: number; px: Float32Array };

export type Mark = {
  /** The middle, in plate widths. */
  u: number; v: number;
  /** The way the brush went, radians, 0 to the right and growing downward. */
  angle: number;
  length: number; width: number;
  /** How thick the paint is. */
  amount: number;
  /** How far the stroke bows to one side, in its own lengths. */
  bow?: number;
  /** The share of what is under it that it buries, 1 all of it. */
  cover?: number;
  /** Bunches of bristles across it. */
  bunches?: number;
};
/** A mark and the two paints on its brush, side by side. */
type Stroke = Mark & { a: Paint; b: Paint };

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A row of random heights read between: the bristles' load across a brush. */
function row(rand: () => number, count: number): (x: number) => number {
  const h = Array.from({ length: count + 2 }, rand);
  return x => {
    const t = Math.min(count, Math.max(0, x * count)), i = Math.floor(t), f = t - i;
    return h[i] + (h[i + 1] - h[i]) * (f * f * (3 - 2 * f));
  };
}

/** What a cell takes of a stroke: how much of what was there it buries, and the paint it puts in its place. */
type Touch = (x: number, y: number, k: number, r: number, g: number, b: number, a: number) => void;

/**
 * A stroke with its brush loaded: the bristles' heights are drawn once, so the
 * part of it laid now and the part laid a tenth of a second from now belong to
 * the same brush. `from` and `to` are how far along it, 0 to 1. `y` counts
 * down from the top of the picture.
 *
 * The end that is still being drawn is round and wet, not cut. The first
 * strokes drawn slowly were sliced straight across at the head, and since a
 * slow stroke is on show for two seconds before it is finished, every still of
 * the film had a few hard-ended bars in it, like a rule laid on a painting. A
 * brush has a round tip and lets its paint out as it passes, so a cell fills
 * over WET widths of the brush's travel, its middle before its edges. What a
 * cell has had so far it keeps, and each part tops it up to where it should be
 * by now, so the whole drawn in a hundred parts is still the whole drawn at once.
 */
export type Loaded = (n: number, from: number, to: number, touch: Touch) => void;

/** How much of the brush's travel it takes a cell to fill, and how far its edges trail its middle, in brush widths. */
const WET = 2.5, TIP = 0.5;

export function loadBrush(A: Load, B: Load, rand: () => number, s: Mark): Loaded {
  const ca = Math.cos(s.angle), sa = Math.sin(s.angle);
  const half = s.length / 2, wide = s.width / 2, bow = s.bow ?? 0, cover = s.cover ?? 0.92;
  const load = row(rand, s.bunches ?? 5), dry = row(rand, s.bunches ?? 5), side = rand() * 0.5 + 0.25, wander = row(rand, 3);
  const wet = WET * s.width / half, tip = TIP * s.width / half, head = (p: number) => -1 + p * (2 + wet + tip);
  return (n, from, to, touch) => {
    const h0 = head(from), h1 = head(to), a0 = Math.max(-1, h0 - wet - tip), a1 = Math.min(1, h1), mu = s.u + ca * half * (a0 + a1) / 2, mv = s.v + sa * half * (a0 + a1) / 2;
    const reach = half * (a1 - a0) / 2, out = wide + Math.abs(bow) * s.length;
    const rx = Math.abs(ca) * reach + Math.abs(sa) * out + 1 / n, ry = Math.abs(sa) * reach + Math.abs(ca) * out + 1 / n;
    const x0 = Math.max(0, Math.floor((mu - rx) * n)), x1 = Math.min(n - 1, Math.ceil((mu + rx) * n));
    const y0 = Math.max(0, Math.floor((mv - ry) * n)), y1 = Math.min(n - 1, Math.ceil((mv + ry) * n));
    // A cell's width across the stroke: its edges are drawn over at least one, or a thin stroke is a row of steps.
    const soft = Math.max(0.12, 0.7 / (wide * n));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const du = (x + 0.5) / n - s.u, dv = (y + 0.5) / n - s.v;
      const along = (du * ca + dv * sa) / half;
      if (along < a0 || along >= a1) continue;
      const across = (dv * ca - du * sa - bow * s.length * (along * along - 0.4)) / wide;
      if (across < -1 - soft || across > 1 + soft) continue;
      const t = (across + 1) / 2;
      const edge = 1 - smooth(1 - soft, 1 + soft, Math.abs(across));
      const late = along + tip * Math.min(1, across * across);
      const start = smooth(-1, -0.86, 2 * along - late);
      const end = 1 - smooth(0.25 + 0.7 * dry(t), 0.45 + 0.7 * dry(t), along);
      const whole = cover * edge * start * end;
      if (whole <= 0.003) continue;
      const had = whole * smooth(0, wet, h0 - late), k = 1 - (1 - whole * smooth(0, wet, h1 - late)) / (1 - had);
      if (k <= 0) continue;
      // The ridge the brush's edge throws up, and the bristles' own.
      const body = s.amount * (0.45 + 1.0 * load(t) + 0.25 * smooth(0.55, 0.9, Math.abs(across)));
      const m = smooth(side - 0.16, side + 0.16, t + 0.3 * (wander((along + 1) / 2) - 0.5));
      touch(x, y, k, body * (A[0] + (B[0] - A[0]) * m), body * (A[1] + (B[1] - A[1]) * m), body * (A[2] + (B[2] - A[2]) * m), body * (A[3] + (B[3] - A[3]) * m));
    }
  };
}

/**
 * The paints, each mixed from the look's own dyes as a painter mixes a green:
 * how much of each dye makes the paint at full strength. The order is
 * PRESET_CONTRACTS['windblown'] (src/presetPlate.ts): cobalt, lavender, coral,
 * amber, jade, midnight, sienna. Dyes from a bottle are far brighter than oil
 * paint, so a stroke of one dye alone is a neon sign. The amounts are the ones
 * whose light through the plate comes nearest a colour sampled off oil
 * paintings in raking light (least squares on the dyes' absorbances, none
 * below nothing), and they follow the dyes: change the look's colours and the
 * paints are mixed from the new ones.
 */
export const PAINTS = {
  sky: [0.109, 0.059, 0, 0, 0, 0.064, 0],
  water: [0.041, 0, 0, 0, 0.061, 0.371, 0],
  lilac: [0, 0.26, 0.067, 0, 0, 0.049, 0],
  peach: [0, 0, 0.172, 0.019, 0, 0, 0.031],
  rose: [0, 0.282, 0.435, 0, 0, 0, 0],
  gold: [0, 0, 0.032, 0.365, 0, 0, 0.119],
  cream: [0, 0, 0, 0.030, 0, 0, 0.066],
  spring: [0, 0, 0, 0.386, 0.069, 0.116, 0],
  leaf: [0, 0, 0, 0.366, 0.187, 0.31, 0],
  night: [0, 0, 0, 0.119, 0, 0.62, 0.113],
  earth: [0, 0, 0, 0.086, 0, 0.049, 0.788],
} as const;
export type Paint = keyof typeof PAINTS;
/** A paint at full strength: the light it takes from red, green and blue, and the dye in it. */
export type Load = readonly [number, number, number, number];

/** The way the open paint was brushed at a place, radians: long sweeps up to the right that bend and level out. */
export function sweep(u: number, v: number): number {
  return -0.16 - 0.30 * Math.sin(u * 4.1 + v * 3.0 - 0.6) * Math.sin(v * 7.3 + 0.8) - 0.18 * Math.sin(u * 2.3 - v * 5.1);
}

/** Which ribbon of colour a place is in, 0 to 1 and round again: long bands that follow the sweep. */
function ribbon(u: number, v: number): number {
  const w = v + 0.17 * u + 0.045 * Math.sin(u * 6.2 + 1.1) + 0.03 * Math.sin(u * 11.3 + v * 9);
  return w - Math.floor(w);
}

/** The look's paints, each mixed the first time it is asked for. `col` is the look's dyes. */
function palette(col: (i: number) => Rgb): (p: Paint) => Load {
  const known: Partial<Record<Paint, Load>> = {};
  return p => known[p] ??= PAINTS[p].reduce<[number, number, number, number]>((sum, part, i) => {
    if (!part) return sum;
    const { r, g, b } = col(i), a = dyeAbsorbances(r, g, b);
    return [sum[0] + part * a[0], sum[1] + part * a[1], sum[2] + part * a[2], sum[3] + part];
  }, [0, 0, 0, 0]);
}

/*
  The open paint: ribbons of colour along the sweep, two loads to a brush.
  From the top: clear blue, blue into lilac, lilac into peach, a thin line of
  gold, then deeper water, and at the foot the greens and golds of a field.
*/
const RIBBONS: readonly [number, readonly Paint[], readonly Paint[], number, number][] = [
  [0.20, ['sky'], ['sky', 'lilac', 'water'], 0.58, 1.08],
  [0.33, ['sky', 'lilac'], ['lilac', 'cream'], 0.36, 0.86],
  [0.41, ['peach', 'cream'], ['rose', 'lilac'], 0.43, 0.94],
  [0.44, ['gold'], ['peach', 'cream'], 0.43, 0.79],
  [0.60, ['water', 'sky'], ['sky', 'lilac', 'sky', 'water'], 0.50, 1.01],
  [0.68, ['lilac', 'cream'], ['peach', 'rose'], 0.43, 0.94],
  [0.80, ['spring', 'gold'], ['gold', 'spring', 'leaf'], 0.50, 1.01],
  [0.90, ['rose', 'earth'], ['peach', 'gold'], 0.36, 0.79],
  [1.01, ['spring', 'gold'], ['leaf', 'cream'], 0.50, 1.01],
];
const span = (rand: () => number, a: number, b: number) => a + (b - a) * rand();
const pick = <T,>(rand: () => number, of: readonly T[]): T => of[Math.floor(rand() * of.length) % of.length];

/** A stroke of the open paint at a place. `fine` 0 a broad one, laid first, to 1 a narrow one, laid over. */
function openStroke(rand: () => number, u: number, v: number, fine: number): Stroke {
  const z = ribbon(u, v) + span(rand, -0.022, 0.022);
  const [, a, b, low, high] = RIBBONS.find(r => z < r[0]) ?? RIBBONS[RIBBONS.length - 1];
  return {
    u, v, angle: sweep(u, v) + span(rand, -0.09, 0.09), length: span(rand, 0.09, 0.26) * (1 - 0.45 * fine), width: span(rand, 0.010, 0.026) * (1 - 0.4 * fine),
    a: pick(rand, a), b: pick(rand, b), amount: span(rand, low, high), bow: span(rand, -0.03, 0.03), bunches: 6,
  };
}

/**
 * A stroke of the anchored paint: thrown up and over from the clump's foot, the
 * way a wrist flicks, dark ones of leaf, water and night, light ones of spring
 * green, gold and rose. They are gestures and not foliage (the owner: it need
 * not "be literal with lakes and trees"), so a clump has no outline: a third
 * of its strokes run on past it into the open paint, and a fifth carry the
 * colour that is behind them.
 */
function rootedStroke(rand: () => number, t: Tuft): Stroke {
  const up = Math.pow(rand(), 1.15), side = (rand() + rand() - 1) * 1.15 * Math.sqrt(1 - up * up * 0.6);
  const u = t.u + side * t.wide + 0.35 * t.high * up * up, v = t.v - up * t.high;
  const through = rand() < 0.2, r = rand(), near = RIBBONS.find(z => ribbon(u, v) < z[0]) ?? RIBBONS[0];
  const [a, b, amount]: [Paint, Paint, number] = through ? [pick(rand, near[1]), pick(rand, near[2]), span(rand, 0.5, 0.9)]
    : t.dark
      ? r < 0.12 ? ['earth', 'rose', span(rand, 0.6, 1.0)] : r < 0.45 ? ['water', pick<Paint>(rand, ['sky', 'water']), span(rand, 0.6, 1.0)] : ['leaf', pick<Paint>(rand, ['night', 'leaf', 'spring', 'spring']), span(rand, 0.5, 0.95)]
      : r < 0.45 ? ['spring', pick<Paint>(rand, ['leaf', 'gold']), span(rand, 0.6, 1.0)] : r < 0.68 ? ['gold', 'earth', span(rand, 0.5, 0.9)]
        : r < 0.86 ? ['rose', 'peach', span(rand, 0.5, 0.9)] : ['leaf', 'night', span(rand, 0.4, 0.7)];
  return {
    u, v, angle: -Math.PI / 2 + 0.55 + 0.55 * up + side * 0.8 + span(rand, -0.3, 0.3),
    length: span(rand, 0.045, 0.10) * (0.7 + 0.5 * up), width: span(rand, 0.006, 0.016),
    a, b, amount, bow: span(rand, 0.02, 0.14), cover: 0.92, bunches: 4,
  };
}

/**
 * Paint Windblown on a canvas `n` cells on a side: the open paint first, the
 * anchored over it. `opening` is the look's Opening Variety (openingPicture.ts).
 * The other looks slide their blobs through that map; here each stroke lands
 * where it would have and takes the paint the map finds for the place, so the
 * bands of colour bend and shift from one opening to the next and no edge of
 * the canvas is left bare. The clumps are rooted, so they stay.
 */
export function paintWind(n: number, rand: () => number, col: (i: number) => Rgb, opening: Opening | null = null): Canvas {
  const px = new Float32Array(n * n * 4), mixed = palette(col);
  const lay = (s: Stroke) => loadBrush(mixed(s.a), mixed(s.b), rand, s)(n, 0, 1, (x, y, k, r, g, b, a) => {
    // The solver's rows count up from the foot of the picture.
    const i = (x + (n - 1 - y) * n) * 4;
    px[i] += k * (r - px[i]); px[i + 1] += k * (g - px[i + 1]); px[i + 2] += k * (b - px[i + 2]); px[i + 3] += k * (a - px[i + 3]);
  });
  const from = new Float64Array(3);
  for (let i = 0; i < 1500; i++) {
    const u = rand(), v = rand();
    if (!opening) { lay(openStroke(rand, u, v, i / 1500)); continue; }
    placeBlob(opening, 1, u, v, from);
    const s = openStroke(rand, from[0], from[1], i / 1500);
    lay({ ...s, u, v, width: s.width * from[2] });
  }
  for (const t of TUFTS) for (let i = Math.round(9500 * t.wide * t.high); i > 0; i--) lay(rootedStroke(rand, t));
  return { n, px };
}

/** A brush in the open goes round what is planted once it is this far inside its edge, plate widths. */
const ROUND = 0.005;

/**
 * One more stroke for Windblown as it plays (brushwork.ts), of the paint that
 * belongs where it lands. An open stroke is longer than a clump is wide, so it
 * lifts where it would cross one: laid straight across, the open paint had
 * most of the clumps buried in three minutes.
 */
export function windStroke(rand: () => number, col: (i: number) => Rgb, u: number, v: number): Loaded {
  const mixed = palette(col), at = standing(u, v);
  const s = at ? rootedStroke(rand, at.tuft) : openStroke(rand, u, v, rand());
  const brush = loadBrush(mixed(s.a), mixed(s.b), rand, s);
  if (at) return brush;
  return (n, from, to, touch) => brush(n, from, to, (x, y, k, r, g, b, a) => {
    if ((standing((x + 0.5) / n, (y + 0.5) / n)?.deep ?? 0) < ROUND) touch(x, y, k, r, g, b, a);
  });
}
