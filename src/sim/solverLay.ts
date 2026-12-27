/*
  Clock Glass, Splodascope and Lava Pop laid at the solver's own grid
  (PLAN 38w-8, 38w-12), moved out of fluidSimulation.ts, which is at its
  size ceiling.

  What was reported: Classic was "pixelated" and "mush" beside the 1960s
  stills (the owner, 2026-11-21: "complexity and clarity"), and Clock Glass
  and Splodascope still laid their dye on the CPU's 192² arrays while their
  oil rims ran at the solver's grid (768² in the app). What was measured:
  the cells were laid into the CPU's 192² arrays and the solver carried them
  up to its own N² by a bilinear upsample, so every colour edge was about
  six solver cells wide under an oil rim sharp at 768. A real dish's rim is
  a meniscus a fraction of a millimetre wide, and the dye on either side of
  it does not mix in the minutes a show lasts (diffusion of a dye in water
  is about 1e-9 m²/s, a few tenths of a millimetre in a minute). So the rim
  belongs to the oil, at the solver's grid, and the dye's edge with it.

  buildCrowdSolverLay lays the same crowd layCrowd lays on the CPU (its oil
  through addMix, which is already at the solver's grid; the water's wash; each
  cell's colour in its oil, the oil's share kept apart as layOilShare keeps it)
  but on N², and hands both to the solver whole (FluidInputs.layDye). It
  returns the dish's mean as dishSum counts it (each solver cell a (S/N)² of a
  CPU one) and the mass laid, or null where the solver cannot take it (no GPU,
  or a grid no finer than the CPU's), and the caller lays on the CPU as before.
*/
import type { PlateSolver } from '../gpu/solverTypes';
import { layCrowd, CLOCK_GLASS_INKS } from '../lib/oilLay';
import { layTide, type Place } from '../lib/tideLay';
import { placeBlob, type Opening } from './openingPicture';
import { plainSeed } from '../presetPlate';
import { dyeAbsorbances } from '../lib/dye';
import { OPEN_RIM } from '../lib/turntable';
import { plateLook } from '../presetPlate';
import { layNightThreads } from './nightLay';

type MixSplat = { x: number; y: number; r: number; oil: number };
type SolverSeed = { n: number; dye: Float32Array; oil: Float32Array; mix: MixSplat[]; shape?: (x: number, y: number, n: number) => number };

/** Area-weighted resample of an `oldN²×4` RGBA array onto `newN²×4` (same overlap math as `carryArea`). */
export function resampleRgba(src: Float32Array, oldN: number, newN: number): Float32Array {
  if (oldN === newN) return src;
  const dst = new Float32Array(newN * newN * 4);
  const inv = 1 / (oldN * oldN);
  for (let my = 0; my < newN; my++) {
    const loY = my * oldN, hiY = loY + oldN;
    const k0y = Math.floor(loY / newN);
    const k1y = Math.min(Math.floor((hiY - 1) / newN), oldN - 1);
    for (let mx = 0; mx < newN; mx++) {
      const loX = mx * oldN, hiX = loX + oldN;
      const k0x = Math.floor(loX / newN);
      const k1x = Math.min(Math.floor((hiX - 1) / newN), oldN - 1);
      let r = 0, g = 0, b = 0, a = 0;
      for (let y = k0y; y <= k1y; y++) {
        const wy = Math.min(hiY, (y + 1) * newN) - Math.max(loY, y * newN);
        const row = y * oldN;
        for (let x = k0x; x <= k1x; x++) {
          const w = (Math.min(hiX, (x + 1) * newN) - Math.max(loX, x * newN)) * wy;
          const idx = (row + x) * 4;
          r += w * src[idx]; g += w * src[idx + 1]; b += w * src[idx + 2]; a += w * src[idx + 3];
        }
      }
      const out = (my * newN + mx) * 4;
      dst[out] = r * inv; dst[out + 1] = g * inv; dst[out + 2] = b * inv; dst[out + 3] = a * inv;
    }
  }
  return dst;
}

export type CrowdPresetId = 'clock-glass' | 'splodascope' | 'classic' | 'tide-pool' | 'tide-pool-back';

function buildCrowdSolverLay(
  presetId: CrowdPresetId, gpu: PlateSolver | null, S: number, rand: () => number, dyes: number,
  col: (i: number) => { r: number; g: number; b: number }, dishArea: number, place: Place | null = null,
): { mean: number; mass: number; seed: SolverSeed } | null {
  const n = gpu?.N ?? 0;
  if (!gpu?.layDye || !gpu.layShare || !(n > S)) return null;
  const dye = new Float32Array(n * n * 4), oil = new Float32Array(n * n * 4);
  const mix: MixSplat[] = [];
  const abs: number[][] = [];
  const absOf = (i: number) => {
    if (!abs[i]) { const c = col(i); abs[i] = dyeAbsorbances(c.r, c.g, c.b); }
    return abs[i];
  };
  let mass = 0, inRim = 0;
  const put = (to: Float32Array, i: number, d: number, a: readonly number[]) => {
    to[i * 4] += d * a[0]; to[i * 4 + 1] += d * a[1]; to[i * 4 + 2] += d * a[2]; to[i * 4 + 3] += d;
  };
  const inOil = (x: number, y: number, d: number, k: number) => { const a = absOf(k); put(dye, x + y * n, d, a); put(oil, x + y * n, d, a); mass += d; };
  let shape: SolverSeed['shape'];
  if (presetId === 'tide-pool' || presetId === 'tide-pool-back') {
    // Tide Pool's bodies are no sum of discs, so its oil is laid cell for cell and the shape kept to lay it again (upload).
    shape = layTide(rand, presetId === 'tide-pool' ? 0 : 1, n, inOil, place);
    gpu.layOil?.(shape);
  } else layCrowd(presetId, n, rand, dyes, (x, y, r, amount) => { mix.push({ x, y, r, oil: amount }); gpu.addMix?.(x, y, r, { oil: amount }); },
    (x, y, d) => { put(dye, x + y * n, d, absOf(0)); mass += d; }, inOil);
  if (!gpu.layDye(dye, oil)) return null;
  // The same in-rim sum dishSum takes over the CPU's arrays, capped as it caps.
  for (let j = 0; j < n; j++) {
    const v = (j + 0.5) / n - 0.5;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n - 0.5;
      if (u * u + v * v < OPEN_RIM * OPEN_RIM) inRim += Math.min(6.0, dye[(i + j * n) * 4 + 3]);
    }
  }
  const cell = (S / n) * (S / n);
  return { mean: (inRim * cell) / Math.max(1, dishArea), mass: mass * cell, seed: { n, dye, oil, mix, shape } };
}

export function layClassicOnSolver(
  gpu: PlateSolver | null, S: number, rand: () => number, dyes: number,
  col: (i: number) => { r: number; g: number; b: number }, dishArea: number,
): { mean: number; mass: number } | null {
  const res = buildCrowdSolverLay('classic', gpu, S, rand, dyes, col, dishArea);
  return res ? { mean: res.mean, mass: res.mass } : null;
}

/**
 * Which seeds hold a lay the solver took at its own grid, and the share a lay
 * gives it at once. A look change does not lay its seed whole: captureSeed
 * takes the seed's delta and addSeedShare adds it a share at a time over the
 * glide. The four arrays carry a CPU lay's shares; a lay on the solver's grid
 * is not in them, so the laid arrays are kept here per seed (38w-13, 38w-14)
 * and re-uploaded (resampled if the grid moved) before each share. `scale` is
 * the share a lay adds at once: 1 for a plain seedPreset, the weight for
 * seedPresetScaled, none (null) while captureSeed takes a seed to add later.
 */
export class SolverSeeds {
  private readonly owed?: OwedLay;
  constructor(owed?: OwedLay) { this.owed = owed; }
  /**
   * The look's dyes by the liquid each dissolves in, as its lay put them: the
   * water's (its first dye) and the oils' (the rest), on a look whose oil and
   * water are dyed apart (layOilCrowdPreset); null on any other. A hand's drop
   * reads it (sim/dropSplash.ts ownDye, PLAN 12-tv-loops-5s). `inks`, on a
   * look whose water is inked in strengths (Clock Glass, CLOCK_GLASS_INKS), is
   * the cycle a hand's water drops take their strength from and `turn` how far
   * round it they are (sim/dropSplash.ts waterInk).
   */
  dyedApart: { water: { r: number; g: number; b: number }; oils: { r: number; g: number; b: number }[]; inks?: readonly number[]; turn?: number } | null = null;
  private scale: number | null = 1;
  private laid = false;
  /** The dish mean the solver's lays added since `took` last asked (dishSum cannot see them). */
  private mean = 0;
  private captured: SolverSeed | null = null;
  private readonly held = new WeakMap<Float32Array[], SolverSeed>();
  private readonly oilHeld = new WeakMap<Float32Array[], Float32Array>();
  /** Which seed and grid size is currently loaded onto `gpu`'s `seedDyeTex`. */
  private uploaded: { gpu: PlateSolver; seed: SolverSeed; n: number } | null = null;
  private readonly needMixOn = new WeakSet<PlateSolver>();
  /** Plain (non-captured) solver lay kept until a readback lands, for `dropGpu(true)` recovery. */
  private plainSeed: (SolverSeed & { scale: number; afterIssued: number; replay: boolean }) | null = null;

  /** Run `f` with a lay's share at once `k` (none stays none, inside a capture). */
  scaled<T>(k: number, f: () => T): T {
    const s = this.scale;
    if (s !== null) this.scale = k;
    try { return f(); } finally { this.scale = s; }
  }

  /** True outside a capture and a scaled lay: a seed laid whole, at once. */
  plain(): boolean { return this.scale === 1; }

  /** Clear any plain solver seed when a non-captured look lay begins. */
  beginLay(): void { this.dyedApart = null; if (this.scale !== null) this.plainSeed = null; }

  /** Run a capture's lay with no share at once; true when it laid on the solver. */
  capture(lay: () => void): boolean {
    const s = this.scale;
    this.scale = null;
    this.laid = false;
    this.captured = null;
    try { lay(); } finally { this.scale = s; }
    const laid = this.laid;
    this.laid = false;
    return laid;
  }

  /** Keep a captured seed's solver arrays (if laid on the solver) and any captured `oilAdd` delta. */
  keep(seed: Float32Array[], onSolver: boolean, oilDelta?: Float32Array | null): void {
    if (onSolver && this.captured) this.held.set(seed, this.captured);
    this.captured = null;
    if (oilDelta) this.oilHeld.set(seed, oilDelta);
  }

  private upload(gpu: PlateSolver, entry: SolverSeed): boolean {
    if (this.needMixOn.has(gpu)) {
      this.needMixOn.delete(gpu);
      if (entry.shape) gpu.layOil?.(entry.shape);
      for (const m of entry.mix) gpu.addMix?.(m.x, m.y, m.r, { oil: m.oil });
    }
    if (!this.uploaded || this.uploaded.gpu !== gpu || this.uploaded.seed !== entry || this.uploaded.n !== gpu.N) {
      const dye = resampleRgba(entry.dye, entry.n, gpu.N);
      const oil = resampleRgba(entry.oil, entry.n, gpu.N);
      if (!gpu.layDye?.(dye, oil)) return false;
      this.uploaded = { gpu, seed: entry, n: gpu.N };
    }
    return true;
  }

  /** A share of a captured seed: the solver's part of it, and any oil-colour share. */
  share(seed: Float32Array[], gpu: PlateSolver | null, k: number): Float32Array | null {
    const entry = this.held.get(seed);
    if (entry && gpu && k > 0 && this.upload(gpu, entry)) gpu.layShare?.(k);
    return this.oilHeld.get(seed) ?? null;
  }

  /**
   * Crowd look's lay on the solver's grid (buildCrowdSolverLay), with its share
   * at once: the mass laid, 0 where the solver could not take it. The dish mean
   * waits for `took`, so seedPreset's sum of the CPU arrays can add it.
   */
  lay(presetId: CrowdPresetId, gpu: PlateSolver | null, S: number, rand: () => number, dyes: number,
    col: (i: number) => { r: number; g: number; b: number }, dishArea: number, place: Place | null = null): number {
    return this.settle(buildCrowdSolverLay(presetId, gpu, S, rand, dyes, col, dishArea, place), gpu);
  }

  /**
   * A look laid as brush strokes (paintLay.ts), at the solver's own grid: the
   * dye laid, 0 where there is no solver to take it. `paint` draws the look on
   * a canvas `n` cells on a side. It has no oil, and no bodies to hand over.
   */
  layPainted(paint: (n: number) => { px: Float32Array }, gpu: PlateSolver | null, S: number, dishArea: number): number {
    const n = gpu?.N ?? S;
    if (!gpu?.layDye || !gpu.layShare || !(n > S)) return 0;
    const dye = paint(n).px, oil = new Float32Array(n * n * 4);
    if (!gpu.layDye(dye, oil)) return 0;
    let mass = 0, inRim = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const d = dye[(i + j * n) * 4 + 3], u = (i + 0.5) / n - 0.5, v = (j + 0.5) / n - 0.5;
      mass += d;
      if (u * u + v * v < OPEN_RIM * OPEN_RIM) inRim += Math.min(6.0, d);
    }
    const cell = (S / n) * (S / n);
    return this.settle({ mean: (inRim * cell) / Math.max(1, dishArea), mass: mass * cell, seed: { n, dye, oil, mix: [] } }, gpu);
  }

  /** Give a lay just made its share at once, or hold it for the look change it belongs to. */
  private settle(res: ReturnType<typeof buildCrowdSolverLay>, gpu: PlateSolver | null): number {
    if (!res) return 0;
    this.laid = true;
    this.mean += res.mean;
    if (gpu) {
      this.needMixOn.delete(gpu);
      this.uploaded = { gpu, seed: res.seed, n: res.seed.n };
    }
    if (this.scale !== null) {
      gpu?.layShare?.(this.scale);
      this.plainSeed = { ...res.seed, scale: this.scale, afterIssued: gpu?.rbDyeIssued ?? 0, replay: false };
    } else {
      this.captured = res.seed;
    }
    return res.mass;
  }

  /** Wire a newly attached solver: take any owed lay, and replay a plain solver lay after device loss. */
  onAttach(gpu: PlateSolver, carried: boolean, takeOwed: () => void): void {
    this.uploaded = null;
    if (!carried) this.needMixOn.add(gpu);
    takeOwed();
    if (this.plainSeed) {
      if (!carried && this.plainSeed.replay && this.upload(gpu, this.plainSeed)) {
        gpu.layShare?.(this.plainSeed.scale);
      }
      this.plainSeed.replay = false;
      this.plainSeed.afterIssued = gpu.rbDyeIssued ?? 0;
    }
  }

  /** Drop the kept plain solver lay once a readback issued after it has landed. */
  landed(gpu: PlateSolver): void {
    this.owed?.landed();
    if (this.plainSeed && !this.plainSeed.replay && (gpu.rbDyeLanded ?? -1) > this.plainSeed.afterIssued) {
      this.plainSeed = null;
    }
  }

  /** Clear or restore any owed lay when dropping a solver without readback. */
  dropOwed(keep: boolean, landed: boolean): void {
    if (!keep) this.owed?.clear();
    else if (!landed) this.owed?.keepOnDrop();
  }

  /** Mark an unsynced plain solver lay to replay on the next attach after a device loss or OOM. */
  keepOnDrop(gpu: PlateSolver): boolean {
    if (!this.plainSeed || (gpu.rbDyeLanded ?? -1) > this.plainSeed.afterIssued) return false;
    this.plainSeed.replay = true;
    return true;
  }

  clearPlain(): void { this.plainSeed = null; }

  /** The dish mean laid on the solver since the last ask, and zero after. */
  took(): number {
    const m = this.mean;
    this.mean = 0;
    return m;
  }
}

/*
  The CPU side of a captured seed, moved here beside the solver's side
  (SolverSeeds) so fluidSimulation.ts does not grow past its size budget: the
  three loops a look change runs over the four dye arrays. Each is a plain
  pass over typed arrays, run once per look change, never per frame.
*/

/** What was laid since `before`, taken back out of `arrays` and returned. */
export function takeBack(arrays: Float32Array[], before: Float32Array[]): Float32Array[] {
  return arrays.map((a, c) => {
    const d = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) d[i] = a[i] - before[c][i];
    a.set(before[c]);
    return d;
  });
}

/** Add `k` of a taken-back seed to `arrays`. */
export function addShare(arrays: Float32Array[], seed: Float32Array[], k: number): void {
  for (let c = 0; c < arrays.length; c++) {
    const a = arrays[c], d = seed[c];
    for (let i = 0; i < a.length; i++) a[i] += d[i] * k;
  }
}

/** Keep `k` of what was laid on `arrays` since `before`. */
export function scaleSince(arrays: Float32Array[], before: Float32Array[], k: number): void {
  for (let c = 0; c < arrays.length; c++) {
    const a = arrays[c], b = before[c];
    for (let i = 0; i < a.length; i++) a[i] = b[i] + (a[i] - b[i]) * k;
  }
}

/*
  A look laid before any solver is attached, owed its oil (PLAN 38w-21).

  What was reported: Classic's red and orange cells kept soft rims in the app,
  and Crisp Edges, which draws the oil's edge one pixel wide, did not change
  them. What was measured (2026-11-22, the app on Metal, ?look=classic&seed=1,
  14 s in): the solver held no oil at all. Its mix field had never been made
  (mix null, mixLive false, oilPoured 0), on main and on the branch alike, and
  the same look applied again a few seconds later laid 280 bodies of oil
  (mixLive true, oilPoured 0.29). The app lays its opening look into the CPU
  arrays before the GPU device is up (LiquidVisualizer seeds the first layer
  as it makes it), and these looks lay their oil only on the solver (addMix,
  layOil, layDye): with none attached it went nowhere, and the colours landed
  as dye in water with no second liquid to hold an edge. A dye edge with no
  interface under it diffuses, and there is no interface for the plate to
  draw sharp, which is the soft rim. The lab check (classicdish) lays on a
  solver it already has, so it never saw this.

  So a plain lay of one of these looks with no solver is remembered with what
  it put in the four dye arrays (and `oilAdd`), and the first solver attached
  that carries no plate across has that taken back out and the look laid again
  on it, oil and all. Lava Lamp keeps its oil splats directly in `mixWait`
  (`src/sim/mixWait.ts`, PLAN 27f-9m); this holds the looks that lay onto the
  solver's own grid (`layDye`, `layOil`: Classic, Clock Glass, Splodascope,
  Foam Cells). Windblown has no oil, but its strokes are laid on the solver's
  own grid too, so opened on it the app showed clear glass until this held it.
*/
export const SOLVER_OIL_LOOKS: ReadonlySet<string> = new Set(['classic', 'clock-glass', 'splodascope', 'foam-cells', 'foam-light', 'tide-pool', 'windblown']);

type Noise = (x: number, y: number) => number;
type OwedEntry = { look: string; noise: Noise; dyes: readonly number[] | null; delta: Float32Array[]; oilDelta: Float32Array | null; draws: number[] };

export class OwedLay {
  private owed: OwedEntry | null = null;
  private reattach: OwedEntry | null = null;
  private activeRand: (() => number) | null = null;
  get pending(): boolean { return this.owed !== null; }
  /** Float draw for crowd/foam lays: records during a free lay and replays at attach so re-lay draws the same bodies. */
  get rand(): () => number { return this.activeRand ?? this.baseRand; }

  /** `arrays` hands over the four dye arrays as they are now; `getOil`/`setOil` track `oilAdd`. */
  constructor(
    private readonly arrays: () => Float32Array[],
    private readonly getOil: () => Float32Array | null = () => null,
    private readonly setOil: (v: Float32Array | null) => void = () => {},
    private readonly baseRand: () => number = () => 0,
  ) {}

  /**
   * Run a lay `f` of `look`. When `free` (no solver attached, a plain seed)
   * and the look lays its oil on the solver, keep what `f` put in the dye
   * arrays, `oilAdd`, and its RNG draws, to take back and lay again at the attach.
   */
  lay<T>(free: boolean, look: string, noise: Noise, f: () => T, dyes: readonly number[] | null = null): T {
    /*
      Any later lay supersedes what was owed, whether or not it is owed in
      turn. A Go before the device is up lays the next look through a capture
      (not free), and an owed Classic kept past it had its oil laid into the
      middle of the new look's glide at the attach (found in review). What the
      plate shows from here is the new lay, so nothing older is owed.
    */
    this.owed = null;
    this.reattach = null;
    const arrays = this.arrays();
    const track = free && SOLVER_OIL_LOOKS.has(plateLook(look));
    const before = track ? arrays.map(a => a.slice()) : null;
    const beforeOil = track ? (this.getOil()?.slice() ?? null) : null;
    const draws: number[] = [];
    if (track) this.activeRand = () => { const v = this.baseRand(); draws.push(v); return v; };
    let out: T;
    try { out = f(); } finally { this.activeRand = null; }
    if (before) {
      const delta = arrays.map((a, c) => {
        const d = new Float32Array(a.length), b = before[c];
        for (let i = 0; i < a.length; i++) d[i] = a[i] - b[i];
        return d;
      });
      const curOil = this.getOil();
      let oilDelta: Float32Array | null = null;
      if (curOil) {
        oilDelta = new Float32Array(curOil.length);
        for (let i = 0; i < curOil.length; i++) oilDelta[i] = curOil[i] - (beforeOil ? beforeOil[i] : 0);
      }
      this.owed = { look, noise, dyes: dyes?.length ? [...dyes] : null, delta, oilDelta, draws };
    }
    return out;
  }

  clear(): void { this.owed = null; this.reattach = null; }
  landed(): void { this.reattach = null; }
  keepOnDrop(): void { if (this.reattach) { this.owed = this.reattach; this.reattach = null; } }

  /**
   * At an attach: nothing is owed after it. With `relay` (no plate carried
   * across), the owed lay's dye (and `oilAdd`) is taken back out and `lay` is
   * handed its look, noise and pinned dyes to lay them on the solver.
   */
  take(relay: boolean, lay: (look: string, noise: Noise, dyes: readonly number[] | null) => void): void {
    const o = this.owed;
    this.owed = null;
    this.reattach = null;
    if (!o || !relay) return;
    const arrays = this.arrays();
    if (arrays.some((a, c) => a.length !== o.delta[c].length)) return; // resized since: the delta no longer lines up
    for (let c = 0; c < arrays.length; c++) {
      const a = arrays[c], d = o.delta[c];
      for (let i = 0; i < a.length; i++) a[i] = Math.max(0, a[i] - d[i]);
    }
    if (o.oilDelta) {
      const curOil = this.getOil();
      if (curOil && curOil.length === o.oilDelta.length) {
        let any = false;
        for (let i = 0; i < curOil.length; i++) {
          const v = Math.max(0, curOil[i] - o.oilDelta[i]);
          curOil[i] = v;
          if (v > 0) any = true;
        }
        if (!any) this.setOil(null);
      }
    }
    let idx = 0;
    if (o.draws.length) this.activeRand = () => (idx < o.draws.length ? o.draws[idx++] : this.baseRand());
    try { lay(o.look, o.noise, o.dyes); } finally { this.activeRand = null; }
    this.reattach = o;
  }
}

/** Sum `k` of a captured oil-dye delta into `oilAdd`, allocating on first pour. */
export function addOilShare(oilAdd: Float32Array | null, delta: Float32Array | null, k: number): Float32Array | null {
  if (!delta || !(k > 0)) return oilAdd;
  const out = oilAdd ?? new Float32Array(delta.length);
  for (let i = 0; i < delta.length; i++) out[i] += delta[i] * k;
  return out;
}

/** Take back any oil-dye added since `before`, leaving `oilAdd` as `before` and returning the delta. */
export function takeBackOil(oilAdd: Float32Array | null, before: Float32Array | null): { next: Float32Array | null; delta: Float32Array | null } {
  if (!oilAdd) return { next: before, delta: null };
  if (!before) return { next: null, delta: oilAdd };
  const d = new Float32Array(oilAdd.length);
  for (let i = 0; i < oilAdd.length; i++) { d[i] = oilAdd[i] - before[i]; oilAdd[i] = before[i]; }
  return { next: oilAdd, delta: d };
}

/** Scale any oil-dye added since `before` by `k`. */
export function scaleOilSince(oilAdd: Float32Array | null, before: Float32Array | null, k: number): void {
  if (!oilAdd) return;
  for (let i = 0; i < oilAdd.length; i++) {
    const b = before ? before[i] : 0;
    oilAdd[i] = b + (oilAdd[i] - b) * k;
  }
}

/** Capture `lay` into a delta across dye arrays and `oilAdd`, leaving the plate untouched until `shareWithOil`. */
export function captureWithOil(
  seeds: SolverSeeds, dye: Float32Array[], getOil: () => Float32Array | null, lay: () => void,
): { seed: Float32Array[]; oilNext: Float32Array | null } {
  const before = dye.map(a => a.slice()), prevOil = getOil(), beforeOil = prevOil ? prevOil.slice() : null;
  const onSolver = seeds.capture(lay), delta = takeBack(dye, before);
  const oil = takeBackOil(getOil(), beforeOil);
  seeds.keep(delta, onSolver, oil.delta);
  return { seed: delta, oilNext: oil.next };
}

/** Add `k` of a captured seed (dye, solver lay, and `oilAdd`). */
export function shareWithOil(
  seeds: SolverSeeds, seed: Float32Array[], gpu: PlateSolver | null, dye: Float32Array[], oilAdd: Float32Array | null, k: number,
): Float32Array | null {
  const next = addOilShare(oilAdd, seeds.share(seed, gpu, k), k);
  addShare(dye, seed, k);
  return next;
}

/** Scale any dye and `oilAdd` laid during `lay` by `k`. */
export function scaledWithOil<T>(
  seeds: SolverSeeds, dye: Float32Array[], getOil: () => Float32Array | null, k: number, lay: () => T,
): T {
  const before = dye.map(a => a.slice()), prevOil = getOil(), beforeOil = prevOil ? prevOil.slice() : null;
  const out = seeds.scaled(k, lay);
  scaleSince(dye, before, k);
  scaleOilSince(getOil(), beforeOil, k);
  return out;
}

/** Release a GPU solver on device loss or OOM while keeping any unsynced plain solver seed. */
export function dropFromGpu(
  seeds: SolverSeeds, gpu: PlateSolver | null, keepPlate: boolean, landed: boolean,
  restoreReadback: () => boolean, restoreSeed: () => boolean, clearCpu: () => void,
): boolean {
  let kept = false;
  if (gpu && keepPlate) {
    if (seeds.keepOnDrop(gpu)) {
      if (!restoreSeed()) clearCpu();
      kept = true;
    } else {
      kept = landed ? restoreReadback() : restoreSeed();
      if (kept) seeds.dropOwed(true, landed);
    }
  } else if (!keepPlate) {
    seeds.clearPlain();
    seeds.dropOwed(false, landed);
  }
  gpu?.dispose();
  return kept;
}

/** Zero CPU dye and flow arrays when a fresh GPU solver took them at its own resolution (`9z`). */
export function clearCarriedArrays(dye: Float32Array[], flow: Float32Array[]): void {
  for (const a of dye) a.fill(0);
  for (const a of flow) a.fill(0);
}

/** The dish's mean dye inside the open rim, each cell capped at 6 (seedPreset's measure of what a look laid). */
export function dishMean(density: Float32Array, S: number, dishArea: number): number {
  let s = 0;
  for (let j = 0; j < S; j++) {
    const v = (j + 0.5) / S - 0.5;
    for (let i = 0; i < S; i++) {
      const u = (i + 0.5) / S - 0.5;
      if (u * u + v * v < OPEN_RIM * OPEN_RIM) s += Math.min(6.0, density[i + j * S]);
    }
  }
  return s / Math.max(1, dishArea);
}

/**
 * Initial drifting plankton patches for Night Sea (PLAN 48c-1): a low open
 * background across the plate with five bloom patches, so strokes light
 * patchy blooms from the first second rather than a uniform sheet.
 */
export function layNightSeaPlankton(gpu: PlateSolver | null, rand: () => number): void {
  if (!gpu?.pour) return;
  gpu.pour(0.5, 0.5, 1.5, 1.0, null, false, { plankton: 0.15 });
  for (let i = 0; i < 6; i++) {
    const x = 0.2 + rand() * 0.6;
    const y = 0.2 + rand() * 0.6;
    const r = 0.12 + rand() * 0.10;
    gpu.pour(x, y, r, 1.0, null, false, { plankton: 0.75 + rand() * 0.5 });
  }
}

/** Seed Clock Glass, Splodascope or Classic: on the solver's grid when available, else on CPU arrays. */
export function layOilCrowdPreset(
  presetId: CrowdPresetId,
  seeds: SolverSeeds, gpu: PlateSolver | null, S: number, rand: () => number, dyes: number,
  col: (i: number) => { r: number; g: number; b: number }, dishArea: number,
  waitLay: (x: number, y: number, r: number, what: { oil: number }) => void,
  addWater: (x: number, y: number, d: number, r: number, g: number, b: number) => void,
  addOil: (x: number, y: number, d: number, r: number, g: number, b: number) => void,
  plate: { layerIndex: number; opening: Opening | null } = { layerIndex: 0, opening: null },
): number {
  // Tide Pool's second pool is a lay of its own: other shapes, larger and paler, seen through the first (lib/tideLay.ts).
  if (presetId === 'tide-pool' && plate.layerIndex > 0) presetId = 'tide-pool-back';
  // Opening Variety: its bodies are placed through the map every blob is (openingPicture.ts), on a plate one unit wide.
  const { opening } = plate, place: Place | null = opening ? (x, y, out) => placeBlob(opening, 1, x, y, out) : null;
  seeds.dyedApart = {
    water: col(0), oils: Array.from({ length: Math.max(1, dyes - 1) }, (_, k) => col(1 + k)),
    ...(presetId === 'clock-glass' ? { inks: CLOCK_GLASS_INKS, turn: 0 } : {}),
  };
  const g = seeds.lay(presetId, gpu, S, rand, dyes, col, dishArea, place);
  if (g) return g;
  const water = col(0);
  // Plain lays with no solver yet are re-laid by OwedLay at attach; captureSeed or attached fallback uses waitLay.
  const put = !gpu && seeds.plain()
    ? () => {}
    : (x: number, y: number, r: number, oil: number) => waitLay(x, y, r, { oil });
  if (presetId === 'tide-pool' || presetId === 'tide-pool-back') {
    layTide(rand, presetId === 'tide-pool' ? 0 : 1, S, (x, y, d, k) => { const c = col(k); addOil(x, y, d, c.r, c.g, c.b); }, place);
    return 0;
  }
  layCrowd(presetId, S, rand, dyes, put,
    (x, y, d) => addWater(x, y, d, water.r, water.g, water.b),
    (x, y, d, dye) => { const c = col(dye); addOil(x, y, d, c.r, c.g, c.b); });
  return 0;
}

/** Seed a plain preset's dye blobs plus Night Sea's initial plankton patches; Glow Ink's threads, cell by cell through `dye` (sim/nightLay.ts). */
export function layPlainPreset(
  presetId: string, S: number, rand: () => number,
  col: (i: number) => { r: number; g: number; b: number },
  gpu: PlateSolver | null, plain: boolean,
  splat: (x: number, y: number, r: number, a: number, cr: number, cg: number, cb: number) => void,
  dye: (x: number, y: number, amount: number, c: { r: number; g: number; b: number }) => void,
  opening: Opening | null = null,
): void {
  if (presetId === 'glow-ink') { layNightThreads(S, rand, col, dye, opening); return; }
  const [n, rad, amt] = plainSeed(presetId);
  for (let i = 0; i < n; i++) {
    const c = col(i);
    splat(10 + rand() * (S - 20), 10 + rand() * (S - 20), rad, amt, c.r, c.g, c.b);
  }
  if (presetId === 'night-sea' && plain) layNightSeaPlankton(gpu, rand);
}
