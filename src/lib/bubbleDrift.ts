/*
  How a bubble moves by itself on a level plate, and how bubbles gather.

  Until this module a bubble had no motion of its own unless the plate was
  tilted: `stepBubbleMotions` carries it at the liquid's own speed, and in
  still liquid it sat where it was put for as long as it lived. Real ones do
  not. Three things push a bubble that nothing is stirring, and all three are
  forces already set by numbers the plate holds:

  1. The gap. A bubble squeezed flat between two glasses has a surface
     pressure of σ(2/b + 1/R), set by the gap b. Where the glass is curved the
     gap is wider on one side, the surface is less bent there, and the bubble
     slides that way: it lowers its surface energy by letting its faces grow
     apart. The default dish is 3 mm deep in the middle and 1 mm at the rim,
     so flattened bubbles creep inward. A bubble smaller than the gap touches
     neither glass, is a ball wherever it goes, and feels nothing.
  2. The liquid's surface tension (Marangoni). Where one side of a bubble
     sits in warmer, soapier or more alcoholic liquid, the surface on the
     strong side drags the surface on the weak side round, that sheet of
     surface rows the liquid with it, and the bubble swims toward the WEAK
     side (Young, Goldstein and Block 1959).
  3. Its neighbours. A floating bubble dimples the surface it floats on, and
     another bubble near it climbs that slope: they fall together and stay,
     the "Cheerios effect" (Nicolson 1949; Vella and Mahadevan 2005). This is
     the one that makes rafts.

  The first two are one dial (Bubble Drift) and the third another (Bubble
  Raft). Each dial multiplies its FORCE, not the speed, so the drag laws below
  decide what the push is worth, and past-real settings still slow down the
  way a real bubble shoved that hard would.

  What is assumed, said plainly:

  - The raft pull is the law of an OPEN liquid surface. Under a cover glass
    there is no surface to dimple and that pull is zero, so the raft dial
    reads "as if the dish were open". What gathers bubbles under a cover is
    the suction of the liquid's own corners between them, which acts only once
    they touch (PLAN 38h-20b holds that).
  - A flattened bubble's faces are films stuck to the glass, so only its rim
    is free to be dragged round, and its Marangoni force is written here as
    2πR·h·|∇σ| (h half the gap). It meets the ball's 2πR²·|∇σ| where the two
    shapes meet, at R = h. That form is ours, not a published one.
  - The three drags (the liquid's own, the films on the glass, and the
    liquid's inertia) are added. Each is right where it rules; the sum is a
    bridge between them, not a law.
  - A bubble is taken to be at its settled speed at once. One this size
    reaches it in well under a tenth of a second.

  Written as one long function on purpose: TurboFan inlines callees until
  their bytecode adds up to a budget, and one it leaves out returns its double
  boxed (the note on `stepBubbleMotions`). Everything a bubble hands to the
  next loop goes through the typed arrays in `BubbleDriftWork`, made once.
*/

import { liquidAtCell, type BubbleLiquid } from './bubbleLiquid';
import { pairReach, type BubbleStepScratch } from './bubbleStep';
import type { Bubble } from './bubbles';
import { DISH_GAP_FIELD_METRES, DISH_GAP_RANGE } from './turntable';

const G = 9.81;
/**
 * How a liquid's surface tension falls as it warms, N/m a kelvin. Water's is
 * −1.5e-4 and light oils' −0.6 to −1.0e-4; one number for all of them, the
 * oils', since oil is the default carrier.
 */
export const SIGMA_PER_KELVIN = -1.0e-4;
/** Bretherton's film drag, front and back menisci together: Δp = 4.70·(σ/h)·Ca^⅔. */
const FILM_PRESSURE = 4.7;
/** ∫|cos θ|^{5/3} dθ over a whole circle: that pressure, summed along the way the disc is going. */
const FILM_ROUND = 2 * 1.683;
/** Drag coefficient of a blunt body once the liquid's inertia rules. */
const BLUNT_DRAG = 1;
/**
 * Past this many capillary lengths of clear liquid between two rims the pull
 * is left out. It was 6, where the pull is under a four-hundredth of its near
 * value, and at the top of the dial that is still a pull: seven bubbles a
 * centimetre apart stood dead still for a minute at any setting, then would
 * have started with a jerk once anything brought them inside the line. At 10
 * (a fifty-thousandth) they gather in half a minute at the top, and a longer
 * reach measures the same.
 */
const RAFT_REACH = 10;
/**
 * Passes over the touching pairs: a raft hands a push along one bubble a pass,
 * so what matters is how many bubbles stand between its rim and its middle. It
 * was 10, checked on rafts of a few bubbles. A raft of 120 with the pull near
 * the top of its dial then never settled: each step's answer was wrong by a
 * different amount, and the raft shook at 14.7 cells a second with nothing
 * stirring it. At 40, with the overshoot below, Bubble Raft 0.8 settled with
 * no overlap, while at 1 one to four pairs still overlapped by up to a tenth
 * of a radius (PLAN 38h-22b). At 80 none overlapped in three crowds at 1 before
 * bubbles kept their air in the 3 mm middle (38h-16d, 38h-20c); once pancakes
 * shrink there the raft packs tighter and seed 7 hit 2.2% at 80 passes, so the
 * cap is 120. Passes past 40 run only when a pair is still closing faster than
 * half a percent of its smaller radius a step, so looser rafts do not spend the
 * extra passes.
 */
const BASE_CONTACT_PASSES = 40;
const CONTACT_PASSES = 120;
/** Per-step closing share of the smaller radius that keeps the solver past `BASE_CONTACT_PASSES`. */
const TIGHT_OVERLAP = 0.005;
/**
 * Each correction is taken this much too far, which carries a push across a
 * raft in fewer passes (successive over-relaxation; it converges below 2).
 * Measured on the same raft: 1 leaves 8 pairs overlapping by up to half a cell
 * during the gathering, 1.4 leaves 2 by a tenth.
 */
const CONTACT_OVERSHOOT = 1.4;
/** Times each touching bubble's drag is read again at the speed the contacts leave it. */
const CONTACT_ROUNDS = 4;
/** Closing speed two touching bubbles may keep, cells a second: a hair's breadth a minute. */
const CONTACT_SLACK = 1e-3;
/** The slowest speed a drag is read at, m/s. A film's drag per speed has no bound at rest. */
const STILL = 1e-9;
/** Room for every bubble the field can hold (`MAX_BUBBLES`, 128) and the few a split can add. */
const ROOM = 256;
/** Room for pairs in reach of touching: a packed raft has at most three a bubble, fast ones a few more. */
const PAIRS = 2048;
/** Slots for the pushes kept from one step to the next, a power of two with half of them spare. */
const KEPT = 2 * PAIRS;

/** The dial's ramp: this many decades of force from its bottom to its top, nature in the middle. */
const DIAL_DECADES = 3;
/** The raft dial's decades of film life, bottom to top. */
const FILM_DECADES = 2.5;

function dial(v: number | undefined): number {
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v as number)) : 0;
}

/**
 * Bubble Drift and Bubble Raft (0–1) as a factor on the force: 0 at 0, off;
 * 1 at a half, nature; about 32 at the top. Just above the bottom it is a
 * thirtieth of nature, too slow to see.
 */
export function driftFactor(v: number | undefined): number {
  const x = dial(v);
  return x > 0 ? Math.pow(10, (x - 0.5) * DIAL_DECADES) : 0;
}

/**
 * How many times longer the film between two touching bubbles lasts at this
 * Bubble Raft. A raft is only a raft while its bubbles stay separate, and in
 * clean oil two that touch are one within seconds. Real rafts last because
 * something on the surface (soap, a trace of dirt) holds the films up, so the
 * dial brings that along with the pull. 1 at 0, today's films.
 */
export function raftFilmLife(v: number | undefined): number {
  return Math.pow(10, dial(v) * FILM_DECADES);
}

/**
 * Last step's pushes, found again by who was touching whom. The list of pairs
 * is made afresh each step and its order moves when a bubble merges or pops,
 * so a push is filed under the two ids. One table of open slots, twice the
 * room the pairs have; a new step's filing strikes out the old by its number,
 * and nothing is made or cleared while the plate runs.
 */
class KeptPushes {
  private readonly lo = new Int32Array(KEPT);
  private readonly hi = new Int32Array(KEPT);
  private readonly push = new Float64Array(KEPT);
  private readonly step = new Float64Array(KEPT);
  private now = 1;

  /** Forget them all: the next `put` starts an empty table. */
  turn(): void { this.now++; }

  put(a: number, b: number, push: number): void {
    const k = this.slot(a, b);
    this.lo[k] = Math.min(a, b); this.hi[k] = Math.max(a, b);
    this.push[k] = push; this.step[k] = this.now;
  }

  /** 0 for two that were not pushing each other. */
  get(a: number, b: number): number {
    const k = this.slot(a, b);
    return this.step[k] === this.now ? this.push[k] : 0;
  }

  /** Where this pair is, or the empty slot it would go in. */
  private slot(a: number, b: number): number {
    const lo = Math.min(a, b), hi = Math.max(a, b);
    let k = (Math.imul(lo, 73856093) ^ Math.imul(hi, 19349663)) & (KEPT - 1);
    while (this.step[k] === this.now && (this.lo[k] !== lo || this.hi[k] !== hi)) k = (k + 1) & (KEPT - 1);
    return k;
  }
}

/** What `stepBubbleDrift` reads beside the step's own scalars, and all it works in. */
export class BubbleDriftWork {
  /** `driftFactor` of each dial. Both 0 and the pass is never run. */
  drift = 0;
  raft = 0;
  /** The cover's gap and the dish's curve, in the gap field's units (`BubbleField.pack` has the law). */
  cover = 0;
  bow = 0;
  /** Kelvin above the room at a cell, or null where nothing holds a temperature (a node check). */
  warmth: ((x: number, y: number) => number) | null = null;
  /** Each bubble's own velocity, cells a second, by its place in the list. `stepBubbleMotions` adds it. */
  readonly vx = new Float64Array(ROOM);
  readonly vy = new Float64Array(ROOM);
  /** True while `vx`/`vy` hold anything but zeros, so turning the dials off clears them once. */
  live = false;
  /** The force on each, newtons, and the liquid round it. */
  readonly fx = new Float64Array(ROOM);
  readonly fy = new Float64Array(ROOM);
  readonly mu = new Float64Array(ROOM);
  readonly sigma = new Float64Array(ROOM);
  readonly rho = new Float64Array(ROOM);
  /** Half the gap where it sits, metres, and its weight in the raft law, newtons. */
  readonly half = new Float64Array(ROOM);
  readonly weight = new Float64Array(ROOM);
  /** Its drag, newtons, is `(dragA + dragB·U^{−⅓} + dragC·U)·U`; `per` is that bracket at the speed in use. */
  readonly dragA = new Float64Array(ROOM);
  readonly dragB = new Float64Array(ROOM);
  readonly dragC = new Float64Array(ROOM);
  readonly per = new Float64Array(ROOM);
  /** Pairs in reach of touching: who, which way, how much room is left (cells) and the push so far (N). */
  readonly pairA = new Int16Array(PAIRS);
  readonly pairB = new Int16Array(PAIRS);
  readonly pairX = new Float64Array(PAIRS);
  readonly pairY = new Float64Array(PAIRS);
  readonly pairRoom = new Float64Array(PAIRS);
  readonly pairStiff = new Float64Array(PAIRS);
  readonly pushWas = new Float64Array(PAIRS);
  readonly ease = new Float64Array(ROOM);
  readonly push = new Float64Array(PAIRS);
  /** The pushes the last step ended with, by the two bubbles' ids. */
  readonly kept = new KeptPushes();
  readonly ringCos = Float64Array.from({ length: 8 }, (_, k) => Math.cos((k * Math.PI) / 4));
  readonly ringSin = Float64Array.from({ length: 8 }, (_, k) => Math.sin((k * Math.PI) / 4));
  readonly here: BubbleLiquid = { mu: 0, sigma: 0, rho: 0 };

  clear(): void {
    if (!this.live) return;
    this.vx.fill(0);
    this.vy.fill(0);
    this.kept.turn();
    this.live = false;
  }
}

/**
 * Work out each bubble's own velocity from the forces above, into
 * `scratch.drift.vx`/`vy`. Runs before `stepBubbleMotions`, which adds them to
 * the speed the liquid carries each bubble at. By index is safe there: that
 * loop goes from the last bubble down, drops one at its own place and adds
 * the halves of a split at the end.
 */
export function stepBubbleDrift(bs: readonly Bubble[], scratch: BubbleStepScratch): void {
  const w = scratch.drift;
  const sp = scratch.params;
  const dt = sp[0], m = sp[3];
  const grid = scratch.grid, snap = scratch.snap, poured = scratch.poured;
  const plate = scratch.plateL;
  plate.mu = sp[9]; plate.sigma = sp[10]; plate.rho = sp[11];
  const { vx, vy, fx, fy, mu, sigma, rho, half, weight, ringCos, ringSin, here, warmth } = w;
  const n = Math.min(bs.length, ROOM);
  w.live = true;

  // The liquid round each bubble, its shape, and the two forces of its own.
  for (let i = 0; i < n; i++) {
    const b = bs[i];
    const R = b.r * m;

    // The gap here and how it tilts, from the dish's rest law. Flat where the law is clamped.
    const ux = b.x / grid - 0.5, uy = b.y / grid - 0.5;
    const r2 = (ux * ux + uy * uy) * 4;
    const units = w.cover - w.bow * (Math.min(1, r2) - 0.5);
    const free = r2 < 1 && units > DISH_GAP_RANGE[0] && units < DISH_GAP_RANGE[1];
    const h = 0.5 * DISH_GAP_FIELD_METRES * Math.min(DISH_GAP_RANGE[1], Math.max(DISH_GAP_RANGE[0], units));
    const slope = free ? (-w.bow * 8 * DISH_GAP_FIELD_METRES) / (grid * m) : 0;

    // Mean and first harmonic of the liquid on a ring just outside the rim:
    // a surface feels its whole edge, not one cell beside it.
    const ring = b.r + 1.5;
    let muS = 0, sigmaS = 0, rhoS = 0, gx = 0, gy = 0;
    if (snap || poured) {
      for (let k = 0; k < 8; k++) {
        liquidAtCell(plate, snap, b.x + ring * ringCos[k], b.y + ring * ringSin[k], grid, poured, here);
        muS += here.mu * 0.125; sigmaS += here.sigma * 0.125; rhoS += here.rho * 0.125;
        gx += here.sigma * ringCos[k]; gy += here.sigma * ringSin[k];
      }
      gx *= 0.25 / (ring * m); gy *= 0.25 / (ring * m);
    } else {
      muS = plate.mu; sigmaS = plate.sigma; rhoS = plate.rho;
    }
    if (warmth) {
      const per = SIGMA_PER_KELVIN / (2 * ring * m);
      gx += (warmth(b.x + ring, b.y) - warmth(b.x - ring, b.y)) * per;
      gy += (warmth(b.x, b.y + ring) - warmth(b.x, b.y - ring)) * per;
    }
    mu[i] = muS; sigma[i] = sigmaS; rho[i] = rhoS; half[i] = h;

    /*
      A bubble still being blown while it vents at the dish's open rim can be
      emptied to a radius of 0, and it stays in the list for as long as it has
      air to come. Empty, it has no rim to pull on, no weight and nothing to
      push against. Left in, its weight below was 0/0: every bubble within the
      raft pull's reach of it stopped dead, and one it touched got a place that
      is not a number, which then spread. Its drag comes out as 0, which is how
      `settleContacts` knows to skip it.
    */
    if (!(R > 0)) { fx[i] = 0; fy[i] = 0; weight[i] = 0; continue; }

    const flat = Math.max(0, R - h);
    const squeeze = w.drift * Math.PI * flat * flat * sigmaS * (1 / h + 1 / R) * slope;
    const swim = -w.drift * 2 * Math.PI * R * Math.min(R, h);
    fx[i] = squeeze * ux + swim * gx;
    fy[i] = squeeze * uy + swim * gy;

    /*
      What the bubble weighs in the raft law: the liquid it pushes aside, held
      up by the surface round its rim. The surface can pull no harder than
      σ along that rim, which bounds it. A bubble wider than a capillary
      length starts its dimple at its own edge and not at its middle, which
      is the last factor (1 for a small one).
    */
    const V = R <= h
      ? (4 / 3) * Math.PI * R * R * R
      : 2 * Math.PI * flat * flat * h + Math.PI * Math.PI * flat * h * h + (4 / 3) * Math.PI * h * h * h;
    const raw = rhoS * G * V;
    const x = R / Math.sqrt(sigmaS / (rhoS * G));
    // x·K₁(x), by K₁ ≈ e^{−x}·√(π/2x + 1/x²), within 2.5% everywhere.
    const edge = Math.exp(-x) * Math.sqrt(0.5 * Math.PI * x + 1);
    weight[i] = raw / (1 + raw / (2 * Math.PI * R * sigmaS)) / edge;
  }

  // The pull between each pair, equal and opposite: W·W/(2πσL)·K₁(d/L).
  if (w.raft > 0) {
    for (let i = 1; i < n; i++) {
      const a = bs[i];
      for (let j = 0; j < i; j++) {
        const c = bs[j];
        const ex = c.x - a.x, ey = c.y - a.y;
        const cells = Math.sqrt(ex * ex + ey * ey);
        if (cells < 1e-6) continue;
        const s = 0.5 * (sigma[i] + sigma[j]);
        const L = Math.sqrt(s / (0.5 * (rho[i] + rho[j]) * G));
        const touch = (a.r + c.r) * m;
        const d = Math.max(touch, cells * m);
        if (d - touch > RAFT_REACH * L) continue;
        const x = d / L;
        const k1 = Math.exp(-x) * Math.sqrt((0.5 * Math.PI) / x + 1 / (x * x));
        const pull = (w.raft * weight[i] * weight[j] * k1) / (2 * Math.PI * s * L * cells);
        fx[i] += pull * ex; fy[i] += pull * ey;
        fx[j] -= pull * ex; fy[j] -= pull * ey;
      }
    }
  }

  /*
    The speed at which drag meets that force: A·U + B·U^⅔ + C·U² = F.
    A, the liquid's own drag: a clean ball's 4πμR (its surface slips, which is
    what gives the Young–Goldstein–Block speed R|∇σ|/2μ), rising as the
    glasses close on it to a flattened disc's 12πμR²/b.
    B, the films it leaves on the glass (Bretherton), none for a ball.
    C, the liquid it must shove aside once it is going fast.
    In q = U^⅓ the left side is convex and rising, and the least of the three
    speeds each drag alone would allow is above the root, so Newton comes down
    on it without overshooting.
  */
  for (let i = 0; i < n; i++) {
    const b = bs[i];
    const F = Math.sqrt(fx[i] * fx[i] + fy[i] * fy[i]);
    const R = b.r * m, h = half[i], flat = Math.max(0, R - h), t = R / h;
    const A = flat > 0 ? 6 * Math.PI * mu[i] * R * t : 4 * Math.PI * mu[i] * R * (1 + 0.5 * t * t);
    const B = flat > 0 ? FILM_PRESSURE * FILM_ROUND * sigma[i] * flat * Math.pow(mu[i] / sigma[i], 2 / 3) : 0;
    const front = flat > 0 ? Math.PI * h * h + 4 * h * flat : Math.PI * R * R;
    const C = 0.5 * rho[i] * BLUNT_DRAG * front;
    // Kept even with no force on it: a neighbour may push it.
    w.dragA[i] = A; w.dragB[i] = B; w.dragC[i] = C;
    if (b.held || !(F > 0)) { vx[i] = 0; vy[i] = 0; continue; }
    const cellsPerNewton = speedUnder(F, A, B, C) / (m * F);
    vx[i] = fx[i] * cellsPerNewton;
    vy[i] = fy[i] * cellsPerNewton;
  }

  settleContacts(bs, w, n, dt, m);
}

/** The speed, m/s, at which this drag balances a force of `F` newtons. */
function speedUnder(F: number, A: number, B: number, C: number): number {
  let U = Math.min(F / A, Math.sqrt(F / C));
  if (B > 0) U = Math.min(U, Math.pow(F / B, 1.5));
  let q = Math.cbrt(U);
  for (let k = 0; k < 6; k++) {
    const q2 = q * q, q5 = q2 * q2 * q;
    q -= (A * q2 * q + B * q2 + C * q5 * q - F) / (3 * A * q2 + 2 * B * q + 6 * C * q5);
  }
  return q * q * q;
}

/**
 * Two bubbles that touch push back, with a force: equal, opposite, never a
 * pull, and just enough that this step does not carry them past touching.
 *
 * It has to be the force that is shared and not the speed. Taking half the
 * closing speed from each was the first version, and a finished raft then
 * swam: seven bubbles of three sizes, nothing pushing them from outside, went
 * round at up to 40 cells a second for as long as they were watched. Each has
 * its own drag, so halves of a speed are two different forces, and the
 * difference drove the raft. With one force for both, what a raft feels adds
 * up to what the liquid and the dish do to it and nothing more, however few
 * passes are taken, and with nothing outside it stands still.
 *
 * A bubble answers a force through its own drag, which depends on its speed.
 * So its drag per speed is held while the pushes are found, then read again at
 * the speed that came out, half way in the logarithm each time (the films'
 * drag alone would settle without that; the inertial one would swing for
 * ever). One on the straw takes any push without moving.
 *
 * Only the drift's own speed is limited. Bubbles the liquid crowds together
 * are `stepBubbleCrowding`'s, as before.
 */
function settleContacts(bs: readonly Bubble[], w: BubbleDriftWork, n: number, dt: number, m: number): void {
  const { vx, vy, fx, fy, per, dragA, dragB, dragC, pairA, pairB, pairX, pairY, pairRoom, pairStiff, pushWas, ease, push, kept } = w;
  let pairs = 0;
  for (let i = 1; i < n; i++) {
    const a = bs[i];
    const reach = Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i]);
    for (let j = 0; j < i; j++) {
      const c = bs[j];
      if (a.held && c.held) continue;
      if (!(dragA[i] > 0 && dragA[j] > 0)) continue; // empty: no wall to anyone
      const ex = c.x - a.x, ey = c.y - a.y;
      const cells = Math.sqrt(ex * ex + ey * ey);
      if (cells < 1e-6 || pairs === PAIRS) continue;
      const room = cells - pairReach(a, c);
      if (room > (reach + Math.sqrt(vx[j] * vx[j] + vy[j] * vy[j])) * dt) continue;
      pairA[pairs] = i; pairB[pairs] = j;
      pairX[pairs] = ex / cells; pairY[pairs] = ey / cells;
      pairRoom[pairs] = room / dt;
      const was = kept.get(a.id, c.id);
      push[pairs++] = was;
      if (was > 0) {
        const px = was * ex / cells, py = was * ey / cells;
        fx[i] -= px; fy[i] -= py; fx[j] += px; fy[j] += py;
      }
    }
  }
  kept.turn();
  if (pairs === 0) return;
  for (let i = 0; i < n; i++) {
    const F = Math.sqrt(fx[i] * fx[i] + fy[i] * fy[i]);
    if (bs[i].held || !(dragA[i] > 0) || !(F > 0)) { vx[i] = 0; vy[i] = 0; continue; }
    const per = speedUnder(F, dragA[i], dragB[i], dragC[i]) / (m * F);
    vx[i] = fx[i] * per; vy[i] = fy[i] * per;
  }

  for (let round = 0; round < CONTACT_ROUNDS; round++) {
    // Drag per speed at the speed it has now, and the speed its forces so far then give it.
    for (let i = 0; i < n; i++) {
      if (bs[i].held || !(dragA[i] > 0)) { per[i] = Infinity; vx[i] = 0; vy[i] = 0; continue; }
      const U = Math.max(STILL, Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i]) * m);
      const now = (dragA[i] + dragB[i] / Math.cbrt(U) + dragC[i] * U) * m;
      per[i] = round === 0 ? now : Math.sqrt(now * per[i]);
      ease[i] = 1 / per[i];
      vx[i] = fx[i] * ease[i]; vy[i] = fy[i] * ease[i];
    }
    for (let k = 0; k < pairs; k++) { pairStiff[k] = 1 / (ease[pairA[k]] + ease[pairB[k]]); pushWas[k] = push[k]; }
    for (let pass = 0; pass < CONTACT_PASSES; pass++) {
      let worst = 0;
      let deep = false;
      const checkDeep = pass >= BASE_CONTACT_PASSES - 1;
      for (let k = 0; k < pairs; k++) {
        const i = pairA[k], j = pairB[k];
        const nx = pairX[k], ny = pairY[k];
        const over = (vx[i] - vx[j]) * nx + (vy[i] - vy[j]) * ny - pairRoom[k];
        const had = push[k];
        if (over <= 0 && had === 0) continue;
        const next = Math.max(0, had + CONTACT_OVERSHOOT * over * pairStiff[k]);
        const more = next - had;
        push[k] = next;
        if (over > worst) worst = over; else if (next > 0 && -over > worst) worst = -over;
        if (checkDeep && over > 0 && over * dt > TIGHT_OVERLAP * Math.min(bs[i].r, bs[j].r)) deep = true;
        const di = more * ease[i], dj = more * ease[j];
        vx[i] -= di * nx; vy[i] -= di * ny;
        vx[j] += dj * nx; vy[j] += dj * ny;
      }
      if (worst < CONTACT_SLACK || (checkDeep && !deep)) break;
    }
    for (let k = 0; k < pairs; k++) {
      const more = push[k] - pushWas[k];
      if (more === 0) continue;
      const i = pairA[k], j = pairB[k], px = more * pairX[k], py = more * pairY[k];
      fx[i] -= px; fy[i] -= py; fx[j] += px; fy[j] += py;
    }
  }
  for (let k = 0; k < pairs; k++) if (push[k] > 0) kept.put(bs[pairA[k]].id, bs[pairB[k]].id, push[k]);
}
