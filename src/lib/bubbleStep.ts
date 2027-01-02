/**
 * Per-step inner loops and scratch state for `BubbleField` (`src/lib/bubbles.ts`).
 *
 * Extracted from `BubbleField.step` so V8 optimizes each phase with enough
 * inlining budget to inline `sampleRingLiquid`, `filmAt`, `stretchOf`, the
 * lengths (written out in the motion phase, PLAN 46j-4b, `hypot` in the pair
 * loops) and the caller's velocity sampler inside the per-bubble and per-pair loops
 * (avoiding boxed doubles at un-inlined call sites), and so touching-pair film
 * drainage runs in flat typed arrays rather than a `Map<number, number>` +
 * `Set<number>` whose `.clear()`, `.set()`, `.add()`, and `.keys()` allocate
 * HeapNumbers and iterators on every step (PLAN 46j-4).
 *
 * Arithmetic order and constants match the original `BubbleField.step` verbatim
 * so bubble trajectories are unchanged.
 */
import { hypot } from './hypot';
import { liquidAtCell, type BubbleLiquid, type PouredLiquid, type SpeciesSnapshot } from './bubbleLiquid';
import type { Bubble, BubbleEvent } from './bubbles';
import { BubbleDriftWork } from './bubbleDrift';
import { gapInto, injectInto, radiusInto, resizeInto, volInto } from './bubbleVolume';

/** Air's diffusivity in water, m²/s; in a thicker liquid by Stokes–Einstein, D ∝ 1/μ. */
const D_AIR_WATER = 2e-9;
const MU_WATER = 1e-3;
const ATMOSPHERE = 101325;
const G = 9.81;

/**
 * A pancake's film (Park and Homsy 1984, Bretherton's law with the half gap
 * as the tube's radius): a pocket moving at capillary number Ca leaves a
 * film on each glass 1.337·Ca^⅔·(b/2) thick, and drags on it, so it runs
 * ahead of the liquid by 2/(1 + 2.26·Ca^⅔) rather than Taylor and Saffman's
 * film-free 2 (PLAN 38n).
 */
export const FILM_COEF = 0.6685;
const FILM_DRAG = 2.26;
/**
 * How far a pocket stretches before it tears in two: a deformation
 * (L − B)/(L + B) of one half, three to one. Taylor's critical deformation
 * for a drop much thinner than the liquid round it is about there, and a
 * pancake stretched further necks in the middle (the rest of the necking,
 * which a list of discs cannot draw, is PLAN 38g-2).
 */
const SPLIT_D = 0.5;
/** Two rims nearer than this many cells are touching: the film between them is microns, a cell is a millimetre. */
const CONTACT = 0.05;
/** Solver velocity units → cells per second: one step moves v·dt·(N−2) cells at 60 steps/s. */
const CELLS_PER_UNIT = 0.05 * 190 * 60;

/** Eight directions round a pocket, for the ring its drift reads the liquid on (step). */
const RING_COS = Float64Array.from({ length: 8 }, (_, k) => Math.cos((k * Math.PI) / 4));
const RING_SIN = Float64Array.from({ length: 8 }, (_, k) => Math.sin((k * Math.PI) / 4));
/** The strain's four taps about a pocket, in units of its reach h: right, left, down, up. */
const STRAIN_DX = new Float64Array([1, -1, 0, 0]);
const STRAIN_DY = new Float64Array([0, 0, 1, -1]);

/** The film a front moving at `cellsPerSecond` lays on the glass, as a fraction of the gap. */
export function filmAt(cellsPerSecond: number, m: number, mu: number, sigma: number): number {
  const Ca = (mu * Math.abs(cellsPerSecond) * m) / sigma;
  return FILM_COEF * Math.cbrt(Ca * Ca);
}

/** Long semi-axis over equivalent radius, minus one, for a deformation D = (L − B)/(L + B). */
export function stretchOf(D: number): number {
  const d = Math.min(0.95, Math.max(0, D));
  return Math.sqrt((1 + d) / (1 - d)) - 1;
}
/** The stretch a pocket tears at, worked out once (`stepBubbleMotions` says why it is not called there). */
const SPLIT_STRETCH = stretchOf(SPLIT_D);
/** The stretch cap after a merge, worked out once (`stepBubbleMerges` says why it is not called there). */
const MAX_STRETCH = stretchOf(0.95);

/**
 * Sum of two bubbles' radial reaches along the line between their centers,
 * matching `stretchAt` in `src/gpu/wgsl/air.ts` (PLAN 38h-16ba). Both bubbles
 * are evaluated along the same center-to-center line, whichever came first,
 * and two round bubbles return `a.r + c.r` identically so plates without
 * stretched bubbles behave bit for bit as before.
 *
 * Takes no float arguments so even if an inlining budget leaves it out, the
 * call boxes no arguments; kept compact so `stepBubbleMerges` keeps `commit`
 * inside V8's 800-byte cumulative budget (PLAN 46j-4c).
 */
export function pairReach(a: Bubble, c: Bubble): number {
  const as2 = a.sx * a.sx + a.sy * a.sy;
  const cs2 = c.sx * c.sx + c.sy * c.sy;
  if (as2 < 1e-12 && cs2 < 1e-12) return a.r + c.r;
  const dx = c.x - a.x, dy = c.y - a.y;
  const d2 = dx * dx + dy * dy;
  let r = 0;
  for (let k = 0; k < 2; k++) {
    const b = k ? c : a;
    const s2 = k ? cs2 : as2;
    if (s2 < 1e-12) { r += b.r; continue; }
    const s = Math.sqrt(s2);
    const dot = d2 > 1e-12 ? dx * b.sx + dy * b.sy : b.sx;
    let c2 = (dot * dot) / (d2 > 1e-12 ? d2 * s2 : s2);
    if (c2 > 1) c2 = 1;
    const l = (1 + s) * (1 + s);
    r += b.r / Math.sqrt(c2 / l + (1 - c2) * l);
  }
  return r;
}

/**
 * Ping-pong flat typed-array table for touching-pair film drainage times.
 *
 * Replaces `Map<number, number>` + `Set<number>` without boxing floating-point
 * contact durations into HeapNumbers on `Map.set`, boxing pair keys >= 2^30 on
 * `Set.add`, or allocating fresh backing tables on `Set.clear()` and iterator
 * objects on `Map.keys()`.
 */
export class ContactDrain {
  private cap = 64;
  private prevIdA = new Int32Array(64);
  private prevIdB = new Int32Array(64);
  private prevTime = new Float64Array(64);
  private prevCount = 0;

  private nextIdA = new Int32Array(64);
  private nextIdB = new Int32Array(64);
  private nextTime = new Float64Array(64);
  private nextCount = 0;

  private bucketMask = 127;
  private buckets = new Int32Array(128);
  private bucketGen = new Uint32Array(128);
  private gen = 1;

  clear(): void {
    this.prevCount = 0;
    this.nextCount = 0;
  }

  /** The films draining now, as [lower id, higher id, seconds in touch] in a row, for a saved plate. */
  save(): number[] {
    const out: number[] = [];
    for (let i = 0; i < this.prevCount; i++) out.push(this.prevIdA[i], this.prevIdB[i], this.prevTime[i]);
    return out;
  }

  /** Put saved films back, so a pair that was halfway to merging still is. */
  load(films: readonly number[]): void {
    this.clear();
    for (let i = 0; i + 2 < films.length; i += 3) this.keepNext(films[i], films[i + 1], films[i + 2]);
    this.commit();
  }

  private grow(): void {
    const newCap = this.cap * 2;
    const growI = (a: Int32Array) => { const n = new Int32Array(newCap); n.set(a); return n; };
    const growF = (a: Float64Array) => { const n = new Float64Array(newCap); n.set(a); return n; };
    this.prevIdA = growI(this.prevIdA);
    this.prevIdB = growI(this.prevIdB);
    this.prevTime = growF(this.prevTime);
    this.nextIdA = growI(this.nextIdA);
    this.nextIdB = growI(this.nextIdB);
    this.nextTime = growF(this.nextTime);
    this.cap = newCap;
    const bCap = newCap * 2;
    this.buckets = new Int32Array(bCap);
    this.bucketGen = new Uint32Array(bCap);
    this.bucketMask = bCap - 1;
  }

  getPrev(lo: number, hi: number): number {
    if (this.prevCount === 0) return 0;
    const mask = this.bucketMask;
    const gen = this.gen;
    let slot = ((lo * 73856093) ^ (hi * 19349663)) & mask;
    while (this.bucketGen[slot] === gen) {
      const idx = this.buckets[slot];
      if (this.prevIdA[idx] === lo && this.prevIdB[idx] === hi) return this.prevTime[idx];
      slot = (slot + 1) & mask;
    }
    return 0;
  }

  keepNext(lo: number, hi: number, t: number): void {
    const n = this.nextCount;
    if (n >= this.cap) this.grow();
    this.nextIdA[n] = lo;
    this.nextIdB[n] = hi;
    this.nextTime[n] = t;
    this.nextCount = n + 1;
  }

  commit(): void {
    const n = this.nextCount;
    let tmpI = this.prevIdA; this.prevIdA = this.nextIdA; this.nextIdA = tmpI;
    tmpI = this.prevIdB; this.prevIdB = this.nextIdB; this.nextIdB = tmpI;
    const tmpF = this.prevTime; this.prevTime = this.nextTime; this.nextTime = tmpF;
    this.prevCount = n;
    this.nextCount = 0;
    if (n === 0) return;
    if (n * 2 >= this.buckets.length) this.grow();
    let gen = (this.gen + 1) >>> 0;
    if (gen === 0) {
      this.bucketGen.fill(0);
      gen = 1;
    }
    this.gen = gen;
    const mask = this.bucketMask;
    const idA = this.prevIdA;
    const idB = this.prevIdB;
    const buckets = this.buckets;
    const bGen = this.bucketGen;
    for (let i = 0; i < n; i++) {
      let slot = ((idA[i] * 73856093) ^ (idB[i] * 19349663)) & mask;
      while (bGen[slot] === gen) slot = (slot + 1) & mask;
      bGen[slot] = gen;
      buckets[slot] = i;
    }
  }
}

/**
 * Reusable scratch buffers for `BubbleField.step` so scalar parameters cross
 * helper boundaries in a typed array (never boxed as arguments) and per-step
 * collections avoid `Set.clear()`.
 */
export class BubbleStepScratch {
  /** Reused (vx, vy) pair handed to the velocity sampler so each tap allocates no tuple. */
  readonly vel: [number, number] = [0, 0];
  /** The strain's four taps, (ux, uy) each: (+h, 0), (−h, 0), (0, +h), (0, −h). */
  readonly strain = new Float64Array(8);
  /**
   * Scalar step parameters: dt, sinX, sinY, m, gap, rimR, cx0, cy0, breath, mu, sigma, rho,
   * ostwald, dissolve, dish, wobble, gapCurve. Dish is the solver's dish in metres (PLAN 58-2b): the far
   * radius of a dissolving bubble's diffusion field is half the dish, and a dish other than
   * the 0.2 m default (Macro's ~25 mm, 58-3) must bound it at its own rim. It rides here as
   * its own slot rather than as m * grid because that product need not round back to 0.2
   * exactly, and the default look is kept to the bit. Wobble scales the liquid's inertia on
   * rim venting (PLAN 38h-16bc), 0 at rest so the creeping law runs bit for bit.
   */
  readonly params = new Float64Array(17);
  /** Scratch slots for `bubbleVolume.ts`'s void helpers so no float crosses an out-of-line boundary (PLAN 46j-4b, 46j-4c). */
  readonly vol = new Float64Array(4);
  /**
   * The four floats `stepBubbleMerges` hands `mergePair`: the pair's offset (x, y), its distance
   * and its reach. `mergePair` is compiled out of line on purpose (its comment, PLAN 46j-4g), and
   * a float passed to an out-of-line function as an argument is boxed, 16 B apiece a merge.
   */
  readonly pair = new Float64Array(4);
  readonly plateL: BubbleLiquid = { mu: 0, sigma: 0, rho: 0 };
  readonly sampleL: BubbleLiquid = { mu: 0, sigma: 0, rho: 0 };
  readonly hereA: BubbleLiquid = { mu: 0, sigma: 0, rho: 0 };
  readonly hereC: BubbleLiquid = { mu: 0, sigma: 0, rho: 0 };
  /** Bubbles held on the straw this step (array cleared with `.length = 0`, no `Set.clear()` alloc). */
  readonly held: Bubble[] = [];
  /**
   * Reused `'merge'` event objects handed to `host.events` each step so merging
   * allocates no fresh event object (PLAN 46j-4d). Callers drain `events` before
   * the next `step()`, which resets `mergeEventsUsed = 0` alongside draining `events`.
   */
  readonly mergeEvents: BubbleEvent[] = [];
  mergeEventsUsed = 0;
  readonly drain = new ContactDrain();
  /** Each bubble's own velocity on a level plate, and what works it out (`bubbleDrift.ts`, PLAN 38h-20). */
  readonly drift = new BubbleDriftWork();
  grid = 0;
  snap: SpeciesSnapshot | null = null;
  poured: PouredLiquid | null = null;
  gapField: Float32Array | null = null;
  gapFieldSize = 0;
}

export interface BubbleStepHost {
  readonly bubbles: Bubble[];
  readonly events: BubbleEvent[];
  splitAt(index: number, b: Bubble, sMag: number): void;
  /** A bubble open to the air has emptied, its liquid still coming in at `rate` (m² of plate a second). */
  vented(b: Bubble, rate: number): void;
  adoptStraw(into: Bubble, from: Bubble): void;
}

export type VelocitySampler = (x: number, y: number, out: [number, number]) => readonly [number, number] | void;

/**
 * Sample the liquid around pocket `b` on the eight-point ring (`b.r + 1.5`)
 * into `out`. Mutates `out` in place; zero allocations.
 */
function sampleRingLiquid(
  b: Bubble,
  scratch: BubbleStepScratch,
  snap: SpeciesSnapshot | null,
  poured: PouredLiquid | null,
  grid: number,
  pMu: number,
  pSigma: number,
  pRho: number,
  out: BubbleLiquid,
): BubbleLiquid {
  out.mu = pMu; out.sigma = pSigma; out.rho = pRho;
  if (!snap || !poured) return out;
  const plate = scratch.plateL;
  const sample = scratch.sampleL;
  plate.mu = pMu; plate.sigma = pSigma; plate.rho = pRho;
  const ring = b.r + 1.5;
  let mu = 0, sigma = 0, rho = 0, any = false;
  for (let k = 0; k < 8; k++) {
    liquidAtCell(plate, snap, b.x + ring * RING_COS[k], b.y + ring * RING_SIN[k], grid, poured, sample);
    if (sample.mu !== pMu || sample.sigma !== pSigma || sample.rho !== pRho) any = true;
    mu += sample.mu;
    sigma += sample.sigma;
    rho += sample.rho;
  }
  if (!any) return out;
  out.mu = mu * 0.125;
  out.sigma = sigma * 0.125;
  out.rho = rho * 0.125;
  return out;
}

function isHeld(held: readonly Bubble[], b: Bubble): boolean {
  for (let i = 0; i < held.length; i++) if (held[i] === b) return true;
  return false;
}

/**
 * Advance every bubble's position, film, shape, dissolution, rim venting, and
 * breakup for one step. Called once per step so its callees inline into the loop.
 *
 * Why its lengths are `Math.sqrt(x * x + y * y)` written out and not
 * `hypot` (PLAN 46j-4b). TurboFan inlines a function's callees until their
 * bytecode adds up to a budget (920 bytes in node 22's V8), and a callee it
 * leaves out returns its double boxed, a heap number a call. This loop's
 * callees were the plate's velocity sampler at two call sites (162 bytes
 * each in eargc's), `sampleRingLiquid` (265), `filmAt` (57), `stretchOf`
 * (76, and 76 again at the split test once any pocket came near tearing)
 * and six `hypot` calls (30 each): 902 bytes on a field that never splits,
 * 978 on one that does. Measured 2026-12-19 on eargc's busy field run on
 * its own: at V8's own budget it read 1.0 B a bubble a step, at a budget
 * 20 bytes smaller 40.1 B, so which call was left out, and whether one was,
 * hung on the trajectory (the 40 B reading of 2026-12-18 was that). Written
 * out, the lengths cost no budget (`Math.sqrt` is an intrinsic, not a
 * call), and `stretchOf(SPLIT_D)` is a constant worked out once: 722 bytes,
 * and the same field reads 1.0 B with the budget cut to 800 (`npm run
 * eargc` holds that). The sums are the ones `hypot` does, operand for
 * operand, so every position and shape is the same to the bit.
 */
export function stepBubbleMotions(
  host: BubbleStepHost,
  scratch: BubbleStepScratch,
  velocity: VelocitySampler,
  maxBubbles: number,
): void {
  const bs = host.bubbles;
  const events = host.events;
  const grid = scratch.grid;
  const snap = scratch.snap;
  const poured = scratch.poured;
  const sp = scratch.params;
  const dt = sp[0];
  const sinX = sp[1], sinY = sp[2];
  const m = sp[3], gap = sp[4];
  const rimR = sp[5], cx0 = sp[6], cy0 = sp[7];
  const breath = sp[8];
  const pMu = sp[9], pSigma = sp[10], pRho = sp[11];
  const ostwald = sp[12], dissolve = sp[13], dish = sp[14], wobble = sp[15], gapCurve = sp[16];
  const gapField = scratch.gapField;
  const gapSide = scratch.gapFieldSize;
  const hasLocalGap = (gapField !== null && gapSide > 0 && gapField.length === gapSide * gapSide) || gapCurve !== 0;
  const vol = scratch.vol;
  const v = scratch.vel;
  const u = scratch.strain;
  const hereA = scratch.hereA;
  // Zeros unless a dial is up, and x + 0 is x to the bit.
  const ownX = scratch.drift.vx, ownY = scratch.drift.vy;
  const fingDecay = Math.exp(-dt / 1.2);

  for (let i = bs.length - 1; i >= 0; i--) {
    const b = bs[i];
    if (!b.held) b.fing *= fingDecay;
    b.age += dt;
    let gap0 = gap;
    if (hasLocalGap) {
      vol[0] = b.x; vol[1] = b.y; vol[2] = gap; vol[3] = gapCurve;
      gapInto(vol, grid, gapField, gapSide);
      gap0 = vol[0];
    }
    const rho0 = (0.5 * gap0) / m;
    if (b.inject > 0) {
      const add = Math.min(b.inject, breath * dt);
      vol[0] = b.r; vol[1] = add; vol[2] = rho0;
      injectInto(vol);
      b.r = vol[0];
      b.inject -= add;
    }
    if (b.held) { b.held = false; continue; }

    const lq = sampleRingLiquid(b, scratch, snap, poured, grid, pMu, pSigma, pRho, hereA);
    const mu = lq.mu, sigma = lq.sigma;
    // Buoyancy on a tilted plate: Δρ·g·sinθ·b²/(12μ) using the gap under the bubble (PLAN 38n, 38h-20c).
    const climb = (lq.rho * G * gap0 * gap0) / (12 * mu) / m;
    // Air's diffusivity in this liquid, and how far a pocket's depleted shell reaches (the plate).
    const D = D_AIR_WATER * (MU_WATER / mu);

    /*
      The liquid's own speed where the pocket is, read on a ring just outside
      its rim (PLAN 15g-8d): the dipole disturbance averages to zero on a
      circle around the disc, leaving U, which Taylor and Saffman's 2U/(1 +
      2.26·Ca^⅔) doubles with film drag (PLAN 38n). Nothing shakes a pocket
      (PLAN 38u-13). Carried in steps of at most a cell (PLAN 19ak-38d),
      capped at 32 pieces a step.
    */
    let dx = 0, dy = 0, left = dt;
    for (let piece = 0; piece < 32 && left > 1e-9; piece++) {
      let vx = 0, vy = 0;
      const ring = b.r + 1.5;
      for (let k = 0; k < 8; k++) {
        const res = velocity(b.x + ring * RING_COS[k], b.y + ring * RING_SIN[k], v);
        vx += (res ? res[0] : v[0]) * 0.125;
        vy += (res ? res[1] : v[1]) * 0.125;
      }
      const vMag = Math.sqrt(vx * vx + vy * vy) * CELLS_PER_UNIT;
      const Ca = (mu * vMag * m) / sigma;
      const speedRatio = 2 / (1 + FILM_DRAG * Math.cbrt(Ca * Ca));
      dx = vx * CELLS_PER_UNIT * speedRatio - sinX * climb + ownX[i];
      dy = vy * CELLS_PER_UNIT * speedRatio - sinY * climb + ownY[i];
      const fast = Math.sqrt(dx * dx + dy * dy);
      const h = piece === 31 || fast * left <= 1 ? left : 1 / fast;
      b.x += dx * h;
      b.y += dy * h;
      left -= h;
    }
    let gapHere = gap;
    if (hasLocalGap) {
      vol[0] = b.x; vol[1] = b.y; vol[2] = gap; vol[3] = gapCurve;
      gapInto(vol, grid, gapField, gapSide);
      gapHere = vol[0];
      if (gapHere !== gap0) {
        vol[0] = b.r; vol[1] = rho0; vol[2] = (0.5 * gapHere) / m;
        resizeInto(vol);
        b.r = vol[0];
      }
    }
    const speed = Math.sqrt(dx * dx + dy * dy);
    const R = b.r * m;

    // Its film: Bretherton's thickness for its own speed, turning over as fast as it sweeps its width (PLAN 38n).
    const filmT = filmAt(speed, m, mu, sigma);
    b.film += (filmT - b.film) * (1 - Math.exp(-dt * speed / Math.max(1, 2 * b.r)));

    /*
      Its shape: strain ε stretches it and its rim pulls it back with
      τ₂ = 2μR³/(b²σ) (Paterson 1981). Under a millisecond it stays round, so
      the four velocity taps (2h out, one call site in a loop so V8 inlines
      the sampler, PLAN 46j) run only when τ₂ > 1e-3.
    */
    const tau2 = (2 * mu * R * R * R) / (gapHere * gapHere * sigma);
    let eps = 0, half = 0, exy = 0;
    if (tau2 > 1e-3) {
      const h = Math.max(1, 2 * b.r);
      for (let k = 0; k < 4; k++) {
        const res = velocity(b.x + h * STRAIN_DX[k], b.y + h * STRAIN_DY[k], v);
        u[2 * k] = res ? res[0] : v[0];
        u[2 * k + 1] = res ? res[1] : v[1];
      }
      const ux1 = u[0], uy1 = u[1], ux0 = u[2], uy0 = u[3], ux3 = u[4], uy3 = u[5], ux2 = u[6], uy2 = u[7];
      const k2h = CELLS_PER_UNIT / (2 * h);
      half = 0.5 * ((ux1 - ux0) - (uy3 - uy2)) * k2h;
      exy = 0.5 * ((ux3 - ux2) + (uy1 - uy0)) * k2h;
      eps = Math.sqrt(half * half + exy * exy);
    }
    const D0 = 2 * eps * tau2;
    let tx = 0, ty = 0;
    if (eps > 1e-9) {
      const th = 0.5 * Math.atan2(exy, half);
      const s = stretchOf(D0);
      tx = Math.cos(th) * s; ty = Math.sin(th) * s;
    }
    // What the flow asks of the outline, and its liquid's pull and drag: `stepBubbleRings` moves it (lib/bubbleRing.ts).
    b.ringX = tx; b.ringY = ty;
    // W and B of bubbleRing.ts, written out here: as calls they took this loop
    // past V8's inlining budget and boxed 31 B a bubble a step.
    b.ringPull = (6 * sigma) / (lq.rho * R * R * R);
    b.ringDrag = (12 * mu) / (lq.rho * gapHere * gapHere) + (24 * mu) / (lq.rho * R * R);

    // Dissolving at Henry's law rate scaled by `dissolve` (a ball's Laplace pressure is 2σ/R, 38h-16d), and venting at OPEN_RIM (PLAN 18g-1).
    const rClamped = Math.max(R, 1e-5);
    const dp = sigma * (R <= 0.5 * gapHere ? 2 / rClamped : 2 / gapHere + 1 / rClamped) / ATMOSPHERE;
    const dA = (2 * Math.PI * D * ostwald * dp * dissolve) / Math.max(1, Math.log((dish / 2) / rClamped));
    b.r = Math.sqrt(Math.max(0, b.r * b.r - (dA / (Math.PI * m * m)) * dt));

    const rx = b.x - cx0, ry = b.y - cy0;
    if (!b.venting && Math.sqrt(rx * rx + ry * ry) + b.r >= rimR) {
      b.venting = true;
      b.popR = b.r;
      b.ventQ = 0;
      events.push({ kind: 'pop', x: b.x, y: b.y, r: b.r });
    }
    if (b.venting) {
      const qS = (Math.PI * gapHere * sigma) / (3 * mu);
      let q = qS;
      if (wobble < 1e-6) {
        b.r = Math.sqrt(Math.max(0, b.r * b.r - ((gapHere * sigma) / (3 * mu)) / (m * m) * dt));
      } else {
        // The liquid running in starts from rest and has weight, so its speed climbs
        // toward qS as 1 − exp(−t/τ) with τ = k·ρ·b²/(12μ) (PLAN 38h-16bc). Solved
        // exactly over dt so a frame longer than τ never overshoots or grows the pocket.
        const tau = (wobble * lq.rho * gapHere * gapHere) / (12 * mu);
        const q0 = b.ventQ ?? 0;
        const x = dt / tau;
        let e1: number, rem: number;
        if (x < 1e-3) {
          const x2 = x * x;
          rem = x2 * (0.5 - x * (1 / 6 - x / 24));
          e1 = x - rem;
        } else {
          e1 = 1 - Math.exp(-x);
          rem = x - e1;
        }
        const dA = tau * (q0 * e1 + qS * rem);
        q = q0 + (qS - q0) * e1;
        b.r = Math.sqrt(Math.max(0, b.r * b.r - dA / (Math.PI * m * m)));
      }
      b.ventQ = q;
      if (b.r < 0.3 && b.inject <= 0) {
        // Emptied by the pop, not melted: what was drawing in goes on arriving (lib/bubbleClose.ts).
        host.vented(b, q);
        bs.splice(i, 1);
        continue;
      }
    } else if (b.r < 0.3 && b.inject <= 0) {
      bs.splice(i, 1);
      continue;
    }

    const sMag = Math.sqrt(b.sx * b.sx + b.sy * b.sy);
    if (D0 >= SPLIT_D && sMag >= 0.9 * SPLIT_STRETCH && bs.length < maxBubbles) {
      host.splitAt(i, b, sMag);
    }
  }
}

/**
 * Join bubble `j` into bubble `i`: the pair's air, centre, film, stretch and its event. Called
 * by `stepBubbleMerges` once the film between the two has drained, with the pair's offset,
 * distance and reach in `scratch.pair`.
 *
 * Why the merge is a function of its own and not the tail of that loop (PLAN 46j-4g).
 * `npm run eargc`'s line 46j-4c went red and green on the same code: of 20 runs of the check,
 * 15 read 162.2 B a merge at the 800-byte inlining budget (the floor at 3000) and 5 read 684.2
 * (4.2x; the bar is 1.10x). Written inside the loop, the merge asked the compiler to inline
 * three more helpers into `stepBubbleMerges` (`volInto` twice, 161 bytes each, and `radiusInto`,
 * 179) on top of the three every touching pair needs (`pairReach` 351, `getPrev` 152,
 * `keepNext` 67): 1,071 bytes, over the 800 the check holds and over V8's own 920. The traces
 * (`--trace-turbo-inlining`) show the compiler takes the three hot ones and then has room for
 * exactly one of the merge's three call sites; which one it takes turns on the call counts at
 * the moment it compiles, and that moment moves from run to run. A helper left out of line
 * boxes its floats until it has been called often enough to be compiled by itself. `volInto`
 * runs twice a merge and got there inside the check's warm-up of 1,600 merges; `radiusInto` runs
 * once a merge and needed between 1,600 and 3,200, so a run that left it out was still boxing
 * 522 B a merge when the check measured (with the warm-up doubled, main read 162.2 in 8 runs of
 * 8, and with three quarters of it, 639 or 684.2 in 8 of 8).
 *
 * Here the merge is compiled by itself. It is 1,532 bytes of bytecode, past the size V8 will
 * inline at all (460), so it never bids for the loop's budget, and its own compile has only
 * the three helpers to take in (501 bytes), which the traces show it does every time. One
 * outcome instead of two: the check passes in 20 runs of 20, its field alone reads the floor
 * in 40 runs of 40 at 800 and in 48 of 48 with up to twelve runs sharing four cores, and it
 * gets there after 33 to 35 warm-up fields of the check's 40.
 *
 * What it costs, and why not the obvious things. Until this function has run about 1,350
 * times it is baseline code, and a merge allocates about 1.8 to 2.2 KB where the loop's own
 * merge allocated 0.6 to 0.9 KB for its first 1,450 to 3,200: about 2.7 MB before it settles
 * against 1.3 to 2.4 MB, paid once when bubbles first merge and again whenever V8 throws the
 * compiled step away. Writing the helpers' arithmetic out here would fit the budget but fork
 * `bubbleVolume.ts`'s physics, which the motion, crowding and drop steps share. Warming the
 * check for longer would leave the coin toss in the code, and the check's input is the owner's
 * to change.
 *
 * Two things keep this true: the function stays over 460 bytes, and no float is an argument.
 */
function mergePair(host: BubbleStepHost, scratch: BubbleStepScratch, i: number, j: number): void {
  const bs = host.bubbles;
  const events = host.events;
  const a = bs[i], c = bs[j];
  const grid = scratch.grid;
  const sp = scratch.params;
  const m = sp[3], gap = sp[4], gapCurve = sp[16];
  const flatRho = (0.5 * gap) / m;
  const gapField = scratch.gapField;
  const gapSide = scratch.gapFieldSize;
  const hasLocalGap = (gapField !== null && gapSide > 0 && gapField.length === gapSide * gapSide) || gapCurve !== 0;
  const vol = scratch.vol;
  const pair = scratch.pair;
  const ddx = pair[0], ddy = pair[1], dist = pair[2], reach = pair[3];
  const held = scratch.held;
  const mergePool = scratch.mergeEvents;
  const used = scratch.mergeEventsUsed;
  const wa = a.r * a.r, wc = c.r * c.r;
  let rhoA = flatRho, rhoC = flatRho;
  if (hasLocalGap) {
    vol[0] = a.x; vol[1] = a.y; vol[2] = gap; vol[3] = gapCurve;
    gapInto(vol, grid, gapField, gapSide);
    rhoA = (0.5 * vol[0]) / m;
    vol[0] = c.x; vol[1] = c.y; vol[2] = gap; vol[3] = gapCurve;
    gapInto(vol, grid, gapField, gapSide);
    rhoC = (0.5 * vol[0]) / m;
  }
  vol[0] = a.r; vol[1] = rhoA;
  volInto(vol);
  const va = vol[0];
  vol[0] = c.r; vol[1] = rhoC;
  volInto(vol);
  const vcVol = vol[0];
  const vw = va + vcVol;
  if (a.venting || c.venting) {
    // The liquid outside has weight, so what runs in toward the pair is what ran in
    // toward each, and the pile it leaves stands over both (PLAN 38h-16bc).
    const pa = a.venting ? a.popR ?? a.r : a.r, pc = c.venting ? c.popR ?? c.r : c.r;
    a.ventQ = (a.venting ? a.ventQ ?? 0 : 0) + (c.venting ? c.ventQ ?? 0 : 0);
    a.popR = Math.sqrt(pa * pa + pc * pc);
  }
  // Merged into the one on the straw, it stays on the straw.
  let pin: Bubble | null = null;
  for (let k = 0; k < held.length; k++) {
    const hb = held[k];
    if (hb === a) { pin = a; break; }
    if (hb === c && !pin) pin = c;
  }
  const ex = dist > 1e-6 ? ddx / dist : 1, ey = dist > 1e-6 ? ddy / dist : 0;
  const mx = pin ? pin.x : vw > 0 ? (a.x * va + c.x * vcVol) / vw : 0.5 * (a.x + c.x);
  const my = pin ? pin.y : vw > 0 ? (a.y * va + c.y * vcVol) / vw : 0.5 * (a.y + c.y);
  let rhoM = flatRho;
  if (hasLocalGap) {
    vol[0] = mx; vol[1] = my; vol[2] = gap; vol[3] = gapCurve;
    gapInto(vol, grid, gapField, gapSide);
    rhoM = (0.5 * vol[0]) / m;
  }
  vol[0] = vw; vol[1] = rhoM;
  radiusInto(vol);
  const Rm = vol[0];
  // End to end the pair was dist + reach long (using the reach the contact test just worked out):
  // an ellipse that long of the pair's air, keeping area unchanged so longer means narrower.
  const s = Rm > 0 ? Math.min(MAX_STRETCH, Math.max(0, (dist + reach) / (2 * Rm) - 1)) : 0;
  a.x = mx;
  a.y = my;
  // Every bit of both: air leaves only by the rim, a drop or dissolving.
  a.r = Rm;
  a.film = wa + wc > 0 ? (a.film * wa + c.film * wc) / (wa + wc) : 0;
  a.venting = a.venting || c.venting;
  if (c.straw) host.adoptStraw(a, c);
  if (a.co2 || c.co2) a.co2 = vw > 0 ? ((a.co2 ?? 0) * va + (c.co2 ?? 0) * vcVol) / vw : 0;
  a.age = Math.min(a.age, c.age);
  a.sx = ex * s;
  a.sy = ey * s;
  // It starts from rest: the neck has just opened, and the liquid at the two ends has yet to move.
  a.ringVX = 0;
  a.ringVY = 0;
  // Reuse a pooled event object and shift in place (PLAN 46j-4d): avoids the
  // fresh event object and the 1-element array `splice(j, 1)` throws away,
  // while keeping `bs` in the exact same order for later loop passes and readers.
  let ev: BubbleEvent;
  if (used < mergePool.length) {
    ev = mergePool[used];
    ev.x = a.x;
    ev.y = a.y;
    ev.r = a.r;
  } else {
    ev = { kind: 'merge', x: a.x, y: a.y, r: a.r };
    mergePool.push(ev);
  }
  scratch.mergeEventsUsed = used + 1;
  events.push(ev);
  const last = bs.length - 1;
  for (let k = j; k < last; k++) bs[k] = bs[k + 1];
  bs.length = last;
}

/**
 * Track thin-film drainage on touching pairs and merge pairs whose film has
 * drained. Called once per step.
 *
 * Why the distance is `Math.sqrt` written out, `stretchOf(0.95)` is hoisted
 * to `MAX_STRETCH`, `isHeld` is scanned inline, and `sampleRingLiquid` has one
 * call site behind the `!snap || !poured` fast path (PLAN 46j-4c). TurboFan
 * inlines callees until their bytecode hits its 920-byte cumulative budget.
 * This phase asked for 1,209 bytes before considering `liquidAtCell`: two
 * `sampleRingLiquid` calls (265 each), `commit` (280), `getPrev` (152),
 * `stretchOf` (76), two `isHeld` calls (37 each), `keepNext` (67), and `hypot`
 * (30). Even without `commit` that was 929 bytes, so `commit` was never
 * inlined at 920, and cutting the budget to 800 dropped the second
 * `sampleRingLiquid` as well (boxing its three float arguments on every
 * touching pair: 776.0 → 412.0 B a merge on eargc's merge-every-step field).
 * With these cuts the callees are 764 bytes (499 when `!snap || !poured`),
 * so `commit` inlines at both 920 and 800. When a species snapshot is live,
 * `sampleRingLiquid` already carries an inlined `liquidAtCell` (426 bytes,
 * 691 in all), so `commit` still sits outside at 800; it takes no float
 * arguments and returns void, so that single call per step does not allocate.
 *
 * Since then `pairReach` (351 bytes, PLAN 38h-16ba) joined the loop. With `getPrev` and
 * `keepNext` that is 570 bytes, 850 with `commit`, so at 800 `commit` now sits outside on the
 * fast path too (traced 2027-01-02: considered at every compile, never taken), and the same
 * reason keeps it free.
 *
 * The merge itself is `mergePair`, above, and not the end of this loop: its three volume
 * helpers took the callees to 1,071 bytes, and which of them the compiler left out of line
 * decided whether a merge boxed its floats (PLAN 46j-4g; that function's comment has the
 * numbers).
 */
export function stepBubbleMerges(
  host: BubbleStepHost,
  scratch: BubbleStepScratch,
  drainageFilmFactor: number,
): void {
  const bs = host.bubbles;
  const grid = scratch.grid;
  const snap = scratch.snap;
  const poured = scratch.poured;
  const sp = scratch.params;
  const dt = sp[0];
  const m = sp[3];
  const pMu = sp[9], pSigma = sp[10], pRho = sp[11];
  const pair = scratch.pair;
  const hereA = scratch.hereA;
  const hereC = scratch.hereC;
  const drain = scratch.drain;

  for (let i = 0; i < bs.length; i++) {
    for (let j = bs.length - 1; j > i; j--) {
      const a = bs[i], c = bs[j];
      const ddx = a.x - c.x, ddy = a.y - c.y;
      const dist = Math.sqrt(ddx * ddx + ddy * ddy);
      if (a.inject > 0 || c.inject > 0) continue;
      const reach = pairReach(a, c);
      if (dist >= reach + CONTACT) continue;
      const lo = a.id < c.id ? a.id : c.id;
      const hi = a.id < c.id ? c.id : a.id;
      const Re = (a.r * c.r) / (a.r + c.r);
      const la = hereA;
      const lc = hereC;
      if (!snap || !poured) {
        la.mu = pMu; la.sigma = pSigma; la.rho = pRho;
        lc.mu = pMu; lc.sigma = pSigma; lc.rho = pRho;
      } else {
        for (let side = 0; side < 2; side++) {
          sampleRingLiquid(
            side === 0 ? a : c,
            scratch,
            snap,
            poured,
            grid,
            pMu,
            pSigma,
            pRho,
            side === 0 ? la : lc,
          );
        }
      }
      const vc = la.mu === lc.mu && la.sigma === lc.sigma ? la.mu / la.sigma : 0.5 * (la.mu / la.sigma + lc.mu / lc.sigma);
      // Stefan-Reynolds thin-film drainage: t_drain = DRAINAGE_FILM_FACTOR * (μ / σ) * Re_metres.
      const tDrain = drainageFilmFactor * vc * Re * m;
      const contact = drain.getPrev(lo, hi) + dt;
      if (contact < tDrain) {
        drain.keepNext(lo, hi, contact);
        continue;
      }
      // The merge itself is `mergePair`'s, outside this loop's compile (its comment says why).
      // Its four floats cross in `scratch.pair`: as arguments they would each be boxed.
      pair[0] = ddx; pair[1] = ddy; pair[2] = dist; pair[3] = reach;
      mergePair(host, scratch, i, j);
    }
  }
  drain.commit();
}

/**
 * Relax overlapping bubble pairs against each other's viscous drag (Durian's
 * bubble model). Called once per step.
 */
export function stepBubbleCrowding(host: BubbleStepHost, scratch: BubbleStepScratch): void {
  const bs = host.bubbles;
  const grid = scratch.grid;
  const snap = scratch.snap;
  const poured = scratch.poured;
  const sp = scratch.params;
  const dt = sp[0];
  const m = sp[3], gap = sp[4];
  const pMu = sp[9], pSigma = sp[10], pRho = sp[11];
  const hereA = scratch.hereA;
  const hereC = scratch.hereC;
  const held = scratch.held;

  for (let i = 0; i < bs.length; i++) {
    for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i], c = bs[j];
      const ddx = c.x - a.x, ddy = c.y - a.y;
      const dist = hypot(ddx, ddy) || 1e-3;
      const over = pairReach(a, c) - dist;
      if (over <= 0) continue;
      const Ra = Math.max(a.r, 0.3) * m, Rc = Math.max(c.r, 0.3) * m;
      const la = hereA;
      const lc = hereC;
      for (let side = 0; side < 2; side++) {
        sampleRingLiquid(side === 0 ? a : c, scratch, snap, poured, grid, pMu, pSigma, pRho, side === 0 ? la : lc);
      }
      const sigmaPair = la.sigma === lc.sigma ? la.sigma : 0.5 * (la.sigma + lc.sigma);
      const k = (sigmaPair * gap * (Ra + Rc)) / (Ra * Rc);
      // A held bubble does not give: the other takes the whole of the move.
      const ma = isHeld(held, a) ? 0 : gap / (6 * Math.PI * la.mu * Ra * Ra);
      const mc = isHeld(held, c) ? 0 : gap / (6 * Math.PI * lc.mu * Rc * Rc);
      if (ma + mc <= 0) continue;
      const close = over * (1 - Math.exp(-dt * k * (ma + mc)));
      const pa = close * ma / (ma + mc), pc = close * mc / (ma + mc);
      a.x -= (ddx / dist) * pa; a.y -= (ddy / dist) * pa;
      c.x += (ddx / dist) * pc; c.y += (ddy / dist) * pc;
    }
  }
}
