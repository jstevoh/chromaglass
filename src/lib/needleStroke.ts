/*
  A loaded needle drawn through the liquid (PLAN 62-1): the hand that leaves a
  thread.

  Why it is here. The night looks are mostly black, with thin glowing threads
  of dye in the dark. Every hand the music had leaves something round: a pour
  is a pool, a dropper a drop, a press a ring. A thread is what a marbler's
  stylus leaves: a needle dipped in dye, set down in the dish and drawn across
  it. It drags the liquid it passes through along with it and rinses its dye
  off into that liquid as it goes.

  What a stroke is. Two real things, laid together:

    - The needle is a solid a couple of millimetres across moving through a
      thin layer, so the liquid at its side goes with it and closes behind it.
      That is the paddle's own path into the solver (`fingerDrag`,
      lib/handSolid.ts); a needle is only a thinner one.
    - The dye on it is a wet film, and a film on a rod drawn through clean
      liquid rinses off at a rate that goes as how much is left. So the thread
      is richest where the needle went in and thinner in a falling
      exponential along it (`NEEDLE_RINSE`): under a black light that is one
      stroke going from deep orange to yellow, which is what rhodamine does as
      it thins, and nothing paints it. The film is microlitres in a dish of
      tens of millilitres, so it brings dye and no volume, unlike a dropper,
      whose drops push the liquid aside.

  A flick comes down into the liquid at a slant and leaves it the same way,
  so for the first and last sixth of the stroke only part of the needle is
  under: the thread begins and ends in a point. Laid at full depth from its
  first cell it had square ends, like a cut hose.

  The thread is laid as a line and not as a row of dots. Each step adds the
  share of the line between where the needle was and where it is, softened at
  both ends by one S-curve, so the next step's start takes up exactly where
  this one's end let go and the sum along the thread is the same whatever the
  frame rate (`npm run needle` holds 30, 60 and 120 steps a second to each
  other).

  How fast. Slowly: a marbler's hand, which takes a breath to cross the dish,
  and not a pen's flick. The strokes took 0.42 s at first, which is a tip that
  crosses two and a half pictures a second as it sets out, and a stroke for
  every drum, six to a bar; the owner's word on the look that plays them was
  "very fast" (2027-01-02), and when the song was loud each new thread was cut
  up by the next before it could be read as one (62-1g). In a dark room the
  thread is all there is to see, so how fast it is drawn is how fast the look
  is. So a stroke takes `NEEDLE_S` and a hand that is drawing finishes what it
  is drawing. A drum that lands meanwhile is not lost: the hand leans on the
  needle, more of the film on it lets go (`NEEDLE_LEAN`), and the thread is
  brighter where the needle stood at that beat. The beat is kept along the
  thread, as a pen keeps a pulse, instead of in a new one.

  Where it goes. A hit that finds the hand free is one stroke, begun at its
  fastest and slowing to the end, so the thread is seen to start on the drum
  and not after it. The strokes turn by the golden angle and pass to one side of
  the middle, then the other, so a bar of them weaves over the dish and pushes
  the liquid no one way. A harder drum is a longer and a richer
  stroke. A hand that works to one side of the dish draws across itself and not
  toward the rim: a screen shows the dish to nine sixteenths of its radius the
  short way, and now that a stroke lasts through the next drum, one drawn outward
  had that beat where nobody sees it (22 of 120 hits of the kick, `npm run
  drumplaces`). So the turns fold into a fan about the line across the hand
  (`NEEDLE_FAN`), the whole circle for a hand at the middle and narrower the
  farther out it works, and pass it nearer by the same share. With no gate the needle stays down and is walked round the dish,
  faster and richer as the level is louder, and stands still in silence.
*/

/** How long one stroke takes, seconds: a little under a bar at 120 beats a minute, so at that tempo the next begins on a beat. */
export const NEEDLE_S = 1.9;
/** How much more dye a needle leaned on by a hit as hard as the one that began its stroke lets go: 1 is twice as much, where it stands then. */
export const NEEDLE_LEAN = 1;
/** Seconds a hand takes to lean, and to ease off again. */
export const NEEDLE_LEAN_UP_S = 0.05, NEEDLE_LEAN_OFF_S = 0.18;
/** How long a full hit's stroke is, as a share of the hand's reach: most of the way across. */
export const NEEDLE_LENGTH = 1.3;
/** How far to the side of the hand's middle it passes, as a share of the reach; less by the fan for a hand off the dish's own. */
export const NEEDLE_ASIDE = 0.28;
/** How far the stroke bows, as a share of the reach: a wrist turns about the elbow. */
export const NEEDLE_BOW = 0.16;
/** The thread's half width as a share of the reach: about a millimetre on the whole plate. */
export const NEEDLE_R = 0.011;
/** And the least it is, in cells: under this the grid cannot carry a thread. */
export const NEEDLE_MIN_CELLS = 0.95;
/** The needle itself against its thread: the liquid is dragged a little wider than the dye. */
export const NEEDLE_DRAG = 2;
/** How far it goes, as a share of the reach, while its film thins to 1/e. */
export const NEEDLE_RINSE = 0.5;
/** The dye at the middle of the thread where a full hit's needle goes in, in the plate's density. */
export const NEEDLE_DYE = 0.3;
/** The share of a stroke it takes the needle to sink in, and to lift out again: a flick comes down and goes up at a slant. */
export const NEEDLE_DIP = 0.16;
/** How much of the circle the strokes of a hand far from the middle keep, as a share: the fan they turn in about the line across it. At 0.6 the kick still lost 14 beats of 120 past the picture, at 0.4 it loses 6. */
export const NEEDLE_FAN = 0.4;
/** How far from the middle, as a share of the dish's radius, a hand is that far out. */
export const NEEDLE_FAR = 0.3;
/** With no gate, the times a second a needle held down at full goes round. */
export const NEEDLE_WALK = 0.025;
/** The golden angle. */
const GOLDEN = 2.399963;

/** A needle in the hand: which stroke it is on, how far through it is, and where it last was. */
export interface Needle {
  /** Which stroke this is, counted by the strokes drawn and not by the hits heard, 0 before the first. */
  n: number;
  /** Seconds into it; past `NEEDLE_S` it is out of the liquid. */
  t: number;
  /** How hard the hit was: 1 a full one. */
  hard: number;
  /** How hard the hand leans on it now, and how hard the last drum asks it to, against the hit that began the stroke. */
  lean: number; leanTo: number;
  /** The way from the dish's middle to the hand, radians, and the share of the circle its strokes turn in. */
  out: number; fan: number;
  /** Where it is, in cells, and where it was the step before. */
  x: number; y: number; x0: number; y0: number;
  /** The dye it lays now, at the thread's middle. */
  dye: number;
  /** How far along the held walk it is, turns. */
  walk: number;
}
export const newNeedle = (): Needle => ({ n: 0, t: NEEDLE_S, hard: 0, lean: 0, leanTo: 0, out: 0, fan: 1, x: 0, y: 0, x0: 0, y0: 0, dye: 0, walk: -1 });

/** Set the needle down for stroke `n`, `hard` its hit's strength (1 a full one). */
export function strike(nd: Needle, n: number, hard: number, cx: number, cy: number, R: number): void {
  nd.n = n; nd.t = 0; nd.lean = nd.leanTo = 0; nd.hard = Math.min(1.5, Math.max(0, hard));
  place(nd, 0, cx, cy, R);
  nd.x0 = nd.x; nd.y0 = nd.y;
}

/** Where the hand works: `dx`, `dy` from the dish's middle, in the dish's radii. Read as a stroke begins, so none turns on its way. */
function standAt(nd: Needle, dx: number, dy: number): void {
  nd.out = Math.atan2(dy, dx);
  nd.fan = 1 - (1 - NEEDLE_FAN) * Math.min(1, Math.sqrt(dx * dx + dy * dy) / NEEDLE_FAR);
}

/** A drum, `hard` its strength: a free hand begins its next stroke (true), one still drawing leans on the needle and draws on. `dx`, `dy`: how far from the dish's middle the hand is, in the dish's radii. */
export function drum(nd: Needle, hard: number, cx: number, cy: number, R: number, dx = 0, dy = 0): boolean {
  if (nd.t < NEEDLE_S && nd.hard > 0) { nd.leanTo = Math.max(nd.leanTo, Math.min(1.5, Math.max(0, hard / nd.hard))); return false; }
  standAt(nd, dx, dy);
  strike(nd, nd.n + 1, hard, cx, cy, R);
  return true;
}

/** A softer hit is a shorter stroke, down to half of a full one's. */
export const strokeLength = (hard: number): number => NEEDLE_LENGTH * (0.5 + 0.5 * Math.min(1, hard));

function place(nd: Needle, s: number, cx: number, cy: number, R: number): void {
  // The turn as a share of the circle; each half of it is a fan, one drawn each way across. With `fan` 1 the two make the circle again, and this is `n` golden angles.
  const turn = (nd.n * GOLDEN / (2 * Math.PI)) % 1, half = turn < 0.5 ? 0 : 1;
  const a = (nd.fan < 1 ? nd.out : 0) + Math.PI * (half + 0.5 + (2 * turn - half - 0.5) * nd.fan), ux = Math.cos(a), uy = Math.sin(a), side = nd.n % 2 ? 1 : -1;
  const along = R * strokeLength(nd.hard) * (s - 0.5);
  const across = side * R * (NEEDLE_ASIDE * nd.fan - NEEDLE_BOW * 4 * s * (1 - s));
  nd.x = cx + ux * along - uy * across;
  nd.y = cy + uy * along + ux * across;
}

/**
 * Move a struck needle on by `dt`. True while it is in the liquid; its place,
 * the place before and the dye it lays are on `nd`.
 */
export function strokeOn(nd: Needle, dt: number, cx: number, cy: number, R: number): boolean {
  if (!(nd.t < NEEDLE_S) || !(nd.hard > 0) || !(dt > 0)) return false;
  nd.x0 = nd.x; nd.y0 = nd.y;
  const left0 = 1 - nd.t / NEEDLE_S;
  nd.t = Math.min(NEEDLE_S, nd.t + dt);
  const left = 1 - nd.t / NEEDLE_S;
  // Fastest at the start, still at the end: a constant slowing.
  place(nd, 1 - left * left, cx, cy, R);
  const mid = 1 - 0.5 * (left * left + left0 * left0);
  const wet = soft(2 * mid / NEEDLE_DIP - 1) * soft(2 * (1 - mid) / NEEDLE_DIP - 1);
  nd.leanTo *= Math.exp(-dt / NEEDLE_LEAN_OFF_S);
  nd.lean += (nd.leanTo - nd.lean) * (1 - Math.exp(-dt / NEEDLE_LEAN_UP_S));
  nd.dye = NEEDLE_DYE * nd.hard * (1 + NEEDLE_LEAN * nd.lean) * wet * Math.exp(-mid * strokeLength(nd.hard) / NEEDLE_RINSE);
  return true;
}

/** A needle held down and walked round by a level: `amount` 0..1. True when it moved. */
export function walkOn(nd: Needle, amount: number, dt: number, phase: number, cx: number, cy: number, R: number): boolean {
  const k = Math.min(2, Math.abs(amount)) * (amount < 0 ? -1 : 1);
  const first = nd.walk < 0;
  if (first) nd.walk = phase / (2 * Math.PI) + 1;
  else if (k === 0) return false;
  nd.walk += NEEDLE_WALK * k * dt;
  nd.x0 = nd.x; nd.y0 = nd.y;
  // Two turns whose rates share no beat, so the thread crosses itself and never closes.
  const a = 2 * Math.PI * nd.walk, b = a * 1.618034;
  nd.x = cx + R * (0.42 * Math.cos(a) + 0.28 * Math.cos(-b));
  nd.y = cy + R * (0.42 * Math.sin(a) + 0.28 * Math.sin(-b));
  if (first) { nd.x0 = nd.x; nd.y0 = nd.y; return false; }
  nd.dye = 0.5 * NEEDLE_DYE * Math.min(1, Math.abs(k));
  return true;
}

/** An S-curve from 0 at −1 to 1 at 1: the line's soft end, which the next step's start undoes exactly. */
const soft = (u: number): number => {
  const v = u <= -1 ? 0 : u >= 1 ? 1 : 0.5 + 0.5 * u;
  return v * v * (3 - 2 * v);
};

/** The thread's half width in cells for a hand reaching `R` cells. */
export const threadCells = (R: number): number => Math.max(NEEDLE_MIN_CELLS, NEEDLE_R * R);

/** What the thread is laid into: the hands' sink (lib/areaCords.ts). */
interface ThreadSink { dye(x: number, y: number, amount: number, rgb: { r: number; g: number; b: number }): void }

/**
 * Lay the thread between where the needle was and where it is, `share` of its
 * dye let through, on a `size`-cell plate: a Gaussian across, whole along.
 */
export function layThread(sink: ThreadSink, nd: Needle, R: number, size: number, share: number, rgb: { r: number; g: number; b: number }): void {
  const dx = nd.x - nd.x0, dy = nd.y - nd.y0, len = Math.sqrt(dx * dx + dy * dy);
  const k = nd.dye * share;
  if (!(len > 1e-6) || !(k > 0)) return;
  const w = threadCells(R), reach = 3 * w, ux = dx / len, uy = dy / len;
  const bx0 = Math.max(1, Math.floor(Math.min(nd.x, nd.x0) - reach)), bx1 = Math.min(size - 2, Math.ceil(Math.max(nd.x, nd.x0) + reach));
  const by0 = Math.max(1, Math.floor(Math.min(nd.y, nd.y0) - reach)), by1 = Math.min(size - 2, Math.ceil(Math.max(nd.y, nd.y0) + reach));
  for (let y = by0; y <= by1; y++) {
    for (let x = bx0; x <= bx1; x++) {
      const px = x + 0.5 - nd.x0, py = y + 0.5 - nd.y0;
      const t = px * ux + py * uy, d = py * ux - px * uy;
      if (Math.abs(d) > reach) continue;
      const on = soft(t / w) - soft((t - len) / w);
      if (on > 0) sink.dye(x, y, k * on * Math.exp(-0.5 * (d / w) * (d / w)), rgb);
    }
  }
}
