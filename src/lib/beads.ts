/**
 * Oil beads: the field of small oil droplets in the Fillmore stills.
 *
 * Oil shaken into water breaks into hundreds of beads that never quite
 * dissolve. Each is a small lens: a thin dark edge, paler than the dye around
 * it (oil takes none of it), with the light gathered in its middle. They
 * ride the flow a little behind it, crowd without overlapping, and
 * now and then two touch and become one. The solver has no second phase,
 * so, like the bubbles, they live here as particles; unlike the bubbles
 * they are drawn as a mask texture (hundreds of them, too many for
 * uniforms) that the shader reads for the rim and the interior.
 */
import { makeRng, showSeed, stream, type Rng } from './rng';
import { DISH_GAP_METRES, DISH_METRES, OPEN_RIM } from './turntable';
import { hypot } from './hypot.ts';
export { sampleBeadFlow } from './beadFlow';

export interface Bead {
  x: number;   // logical grid cells
  y: number;
  r: number;   // radius, cells
  age: number;
  /** A per-bead random for a little variety in the rim. */
  seed: number;
  /**
   * The colour this drop is, as it is seen lit (0..1), once drops are asked
   * for (`beadDrops`, PLAN.md batch 3). Eased toward its slot in the palette
   * on every step, so a look change recolours the drops over a second and a
   * half rather than in one frame. Absent until the field has a palette.
   */
  color?: [number, number, number];
  /**
   * A smaller drop this one swallowed and kept: the compound drop. Where it
   * sits is an offset from this drop's centre, in cells, and it keeps its own
   * colour; a drop holds one, and a later merge keeps the larger. It shrinks
   * away over `innerLife` seconds (`age` is how long it has been held).
   */
  inner?: { dx: number; dy: number; r: number; seed: number; color: [number, number, number]; age: number };
  /**
   * A droplet: one of the crowd of tiny drops that sits round the big ones
   * once drops are asked for (`populate`). Kept apart from the population
   * `count` asks for, and never swallowed whole by a neighbour.
   */
  tiny?: true;
  /**
   * How far a drop is still drawn out along the line it last merged on,
   * as that direction times the stretch (0, or absent, is round): the drop
   * is 1 + s times its radius long that way and 1 / (1 + s) across, so its
   * area is its radius's. Set by a merge, with drops on; relaxed over
   * `mergeRelax(r)`.
   */
  sx?: number;
  sy?: number;
}

/*
  How long a merged drop takes to come round: its stretch falls by e in
  this many seconds.

  Drops merged in one frame into a bigger circle (reported with the rest as
  "cartoon like"): a real merge is an event, a lozenge along the line the two
  met on that slowly rounds. Between plates the slowest shape to relax is the
  elongation, and Paterson's dispersion relation for a drop in a Hele-Shaw
  cell gives it a time of 2 mu R^3 / (b^2 gamma): the cube of the radius
  over the gap (the research on bubbles and drops, item 7). So a drop twice
  the size stays drawn out eight times as long; big merged drops linger as
  ovals and small ones snap round.

  In units of half the real gap (DISH_GAP_METRES / 2 / DISH_METRES = 0.005
  of the plate, 0.96 cells of the 192 grid at rest, matching DROP_HALF_GAP
  in wgsl/plate/view.ts; PLAN 38r-2), the physics leaves one constant: the
  time a drop of that size takes, which carries the oil's viscosity and
  tension. Real oil under glass a millimetre apart takes milliseconds at
  that size, too quick to see; a light show's oils run thicker, and the
  0.18 s tuned for a three-cell bead is kept here in the real half-gap
  unit (scaled by (0.005 / (3 / 192))^3) so the biggest drops (five and six
  cells) still linger for most of a second to a second and a half, a common
  three-cell bead loses most of its stretch in about a fifth of a second,
  and a two-cell one is round within a few frames.
*/
const HALF_GAP_UV = (0.5 * DISH_GAP_METRES) / DISH_METRES;
const MERGE_TAU_S = 0.18 * (HALF_GAP_UV / (3 / 192)) ** 3;
/** The seconds a merged drop of radius r cells, on a grid of `grid`, takes to lose all but 1/e of its stretch. */
export function mergeRelax(r: number, grid: number): number {
  const u = r / (HALF_GAP_UV * grid);
  return MERGE_TAU_S * u * u * u;
}
/*
  How drawn out a drop is just after two merge. The neck fills in at the
  waist between them, and the new drop has had no time to spread sideways,
  so it starts as wide across as the wider of the two was, and as long as
  its area then needs: R / max(Rb, Rs) - 1. For two of a size that is
  sqrt(2) - 1 = 0.41, which is also the research's (R1 + R2) / R - 1 for a
  pair meeting rim to rim; a small drop merging into a big one barely
  stretches it (a third the size: 0.05). Held to a half.
*/
export function mergeStretch(Rb: number, Rs: number, Rnew: number): number {
  return Math.min(0.5, Math.max(0, Rnew / Math.max(Rb, Rs, 1e-6) - 1));
}

/*
  The size a new drop is born at, in cells at 192 before the size slider.
  An emulsion made by shaking or stirring, which is what a plate of oil
  pushed round by a hand or a current is, breaks drop into drop over and
  over, and a size made by many breaks in a row is the product of many
  random fractions: its logarithm is a sum, so it comes out log-normal
  (the research on bubbles and drops, item 9; L'Estime et al. 2024). The
  rings drew from two made-up pools instead, eight in ten small and a big
  tail. That mix's commonest size is its smallest, 0.45 cells, thinning
  slowly from there with a bump at 1.8 where the big pool starts. A
  photograph of a shaken emulsion shows a typical drop first: a log-normal
  has one, its commonest size per doubling at the median, about 1.2
  cells, thinning to both ends. So there are about half as many of the
  smallest drops (0.45 to 0.64 cells: 21 per cent before, 12 after) and
  more in the middle.

  The spread is the wide end of the 0.4 to 0.7 the research gives for
  shaken emulsions, since the show wants its range of sizes (0.45 to 5.2,
  and 17:1 in a cluster once the droplets are counted). The median, 1.18
  cells, is not from a photograph: it is what keeps the rings' mean r
  squared (3.14 against their 3.16, and 3.12 against 3.15 as `populate`
  places them), so the plate holds as much oil as it did and the crowding
  checks see the same crowd. Sizes outside the rings'
  0.45 to 5.2 cells are drawn again rather than clamped, since a clamp
  piles one drop in sixty at exactly the biggest size, a set of identical
  big drops no emulsion has (and one in twelve at the smallest). The draws
  are Box and Muller's, on 1 - u so the logarithm never meets zero.
  `npm run drops` measures the population against this.
*/
export const DROP_MEDIAN = 1.18, DROP_SIGMA = 0.7, DROP_MIN = 0.45, DROP_MAX = 5.2;
export function dropRadius(float: () => number): number {
  for (let t = 0; t < 16; t++) {
    const z = Math.sqrt(-2 * Math.log(1 - float())) * Math.cos(2 * Math.PI * float());
    const r = DROP_MEDIAN * Math.exp(DROP_SIGMA * z);
    if (r >= DROP_MIN && r <= DROP_MAX) return r;
  }
  return DROP_MEDIAN;
}

/**
 * How long a drop holds the one it swallowed before the skin between them
 * gives and the two are one colour: fifteen to thirty-five seconds, by the
 * passenger's own seed. Held forever, they only accumulate: a plate that a
 * current keeps gathering into three points has a passenger in two drops of
 * every five by twenty seconds, which is a field of eyes where the reference
 * has a compound drop here and there. With a life, the same plate has 140 of
 * 336 at twenty seconds, when the first rush has just been swallowed, and 22
 * of 347 at two minutes; a plate that only swirls makes almost none (one, once,
 * in two minutes), because a drop is swallowed where drops are driven
 * together and not where they merely pass.
 */
export function innerLife(seed: number): number { return 15 + 20 * seed; }

/** How long a drop takes to take on a new look's colour: a look fade's order. */
const RECOLOUR_S = 1.5;
/** Relaxation time (s) for overlapping drops pushing apart (~0.25 per 1/60 s step). */
const REPEL_TAU_S = 0.058;
/** Relaxation time (s) for nearby drops drawing together (1/1.5 s). */
const ATTRACT_TAU_S = 1 / 1.5;
const G = 9.81;
/** Droplets per bead the population asks for, at full drops (see `populateTiny`). */
const TINY_SHARE = 0.8;

/**
 * Liquid and gap parameters for `BeadField.setLiquid` (PLAN 18i-2), in SI units.
 */
export interface BeadLiquid {
  /** Live gap between the glasses, metres. */
  gapMetres: number;
  /** The solver's field width, metres (PLAN 58-2b): the beads live on its grid, so a cell is this over the grid. 0.2 m when left out. */
  dishMetres?: number;
  /** Dynamic viscosity of the surrounding carrier liquid, Pa·s. */
  muOut: number;
  /** Dynamic viscosity of the drop liquid, Pa·s. */
  muIn: number;
  /** Signed density difference ρ_drop − ρ_liquid, kg/m³. */
  deltaRho: number;
  /** Interfacial tension between the two liquids, N/m. */
  sigma: number;
}

/**
 * Which palette entry a drop takes. From the bead's own seed rather than a
 * new random draw, so a drop keeps its slot through every look and nothing
 * here moves the random stream the rest of the plate draws from. Spread by a
 * large odd multiplier because `seed` also sets the rim's alpha and the rest
 * spacing, and a drop's colour should not follow either.
 */
export function paletteSlot(seed: number, n: number): number {
  if (n <= 0) return 0;
  const t = seed * 97.13;
  return Math.min(n - 1, Math.floor((t - Math.floor(t)) * n));
}

/** Solver velocity units → cells per second (see bubbles.ts). */
const CELLS_PER_UNIT = 0.05 * 190 * 60;

export class BeadField {
  readonly beads: Bead[] = [];
  private canvas: HTMLCanvasElement | OffscreenCanvas | null = null;
  private ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null = null;
  /** True when the mask changed since it was last uploaded. */
  dirty = true;
  readonly size = 512;

  /**
   * How far the beads have gone from dark-rimmed rings to full drops
   * (`beadDrops`, 0..1). At 0 every line of arithmetic below is the one the
   * rings always ran and the mask is drawn by the same canvas calls, so a look
   * made before drops existed is the same picture; the drop path is a
   * separate branch rather than a blend inside the old one for that reason.
   */
  get drops(): number { return this.dropAmt; }
  /**
   * Crossing zero changes which mask is drawn (square rings, wide drops), so
   * it asks for a redraw: the mask is otherwise only redrawn when the beads
   * move, and a paused or draining plate does not step, which left the
   * slider doing nothing until the plate moved again. Anything not a number
   * is 0, since a NaN here would reach the crowding arithmetic and stop the
   * rings pushing apart at all.
   */
  set drops(v: number) {
    const next = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
    if ((next > 0) !== (this.dropAmt > 0)) this.dirty = true;
    this.dropAmt = next;
  }
  private dropAmt = 0;
  /** The colours drops are dyed from: the look's palette, as seen (0..1). */
  private palette: [number, number, number][] = [];

  /**
   * Viscosity ratio lambda = mu_drop / mu_carrier (PLAN 18i).
   * In a thin gap, a viscous drop lags the depth-mean flow: U_drop = 2U / (1 + lambda).
   * Starts at 1.5 (the tuned ring lag) until `setLiquid` supplies the live liquids.
   */
  viscosityRatio = 1.5;
  private gapMetres = DISH_GAP_METRES;
  private dishMetres = DISH_METRES;
  private muOut = 0.001;
  private muIn = 0.0015;
  private deltaRho = -80;
  private sigma = 0.03;
  private liquidSet = false;

  /**
   * Set the live gap and the two liquids' properties in SI units (PLAN 18i-2).
   * Updates `viscosityRatio = muIn / muOut` for both the flow lag 2U / (1 + lambda)
   * and the Hele-Shaw tilt slide Δρ g sinθ b² / (12 μ_out (1 + lambda)).
   */
  setLiquid(liquid: BeadLiquid): void {
    if (Number.isFinite(liquid.gapMetres) && liquid.gapMetres > 0) this.gapMetres = liquid.gapMetres;
    this.dishMetres = Number.isFinite(liquid.dishMetres) && liquid.dishMetres! > 0 ? liquid.dishMetres! : DISH_METRES;
    if (Number.isFinite(liquid.muOut) && liquid.muOut > 0) this.muOut = liquid.muOut;
    if (Number.isFinite(liquid.muIn) && liquid.muIn >= 0) this.muIn = liquid.muIn;
    if (Number.isFinite(liquid.deltaRho)) this.deltaRho = liquid.deltaRho;
    if (Number.isFinite(liquid.sigma) && liquid.sigma > 0) this.sigma = liquid.sigma;
    this.viscosityRatio = this.muIn / this.muOut;
    this.liquidSet = true;
  }

  /** Forget every drop cleanly; wait for repopulate/restore. */
  snapshot() {
    return {
      beads: this.beads.map((b) => ({
        ...b,
        color: b.color ? ([...b.color] as [number, number, number]) : undefined,
        inner: b.inner ? { ...b.inner, color: [...b.inner.color] as [number, number, number] } : undefined,
      })),
      dropAmt: this.dropAmt,
      viscosityRatio: this.viscosityRatio,
    };
  }

  restore(s: ReturnType<BeadField['snapshot']>): void {
    this.beads.length = 0;
    for (const b of s.beads) {
      this.beads.push({
        ...b,
        color: b.color ? ([...b.color] as [number, number, number]) : undefined,
        inner: b.inner ? { ...b.inner, color: [...b.inner.color] as [number, number, number] } : undefined,
      });
    }
    this.dropAmt = s.dropAmt;
    this.viscosityRatio = s.viscosityRatio;
    this.dirty = true;
  }

  /** Paterson's Hele-Shaw shape/coalescence relaxation time 2 μ R³ / (b² σ). */
  private patersonTau(rCells: number): number {
    const R = Math.max(0.1, rCells) * (this.dishMetres / this.grid);
    const mu = Math.max(this.muOut, this.muIn);
    return Math.max(1e-6, (2 * mu * R * R * R) / (this.gapMetres * this.gapMetres * this.sigma));
  }
  /** The drop mask's pixels and its scratch, kept between frames (see `rasterDrops`). */
  private dropPixels: Uint8ClampedArray | null = null;
  private dropOwn: Float32Array | null = null;
  private dropIds: Int32Array | null = null;

  /**
   * A per-population offset for the patch field, so every plate clusters differently.
   *
   * The first one is drawn from a generator of its own, keyed on the show's
   * seed, and not from `rng`. The visualizer built this object as
   * `useRef(new BeadField(…))`, which constructed one on every React render
   * and threw all but the first away (`makeEngineState` makes it once since
   * PLAN 50d-5a, but a host may still build one more than once); a draw here
   * from the shared stream would move the beads' sequence once per build,
   * which is nothing a replay can reproduce. `npm run seed` builds one and
   * checks the stream did not move.
   */
  private patchSeed = makeRng(showSeed(), 'plate.beads', 'opening').float() * 1000;

  /*
    The crowding step's scratch, kept from one step to the next (S13,
    docs/stability-plan.md; typed-array linked grid, PLAN 53-13-1). Using a
    Map + Bead[] per bucket allocated ~1.3 KB/step in V8 even when arrays were
    pooled; an Int32Array head/tail/next list over the coarse grid and a
    Uint8Array gone-flag buffer avoids any Map, Set, or array mutation per step.
  */
  private bucketStride = 0;
  private bucketHead = new Int32Array(0);
  private bucketTail = new Int32Array(0);
  private beadNext = new Int32Array(0);
  private activeCells = new Int32Array(64);
  private goneFlags = new Uint8Array(64);
  /** Reused (vx, vy) pair handed to the velocity sampler so each bead allocates no tuple (PLAN 53-13-1). */
  private readonly velScratch: [number, number] = [0, 0];

  /**
   * `rng` is where every bead's size, place, wander and merge comes from:
   * the show's `plate.beads` stream unless a check hands in its own, so the
   * same seed lays the same carpet (lib/rng.ts, `npm run seed`).
   */
  constructor(readonly grid: number, private readonly rng: Rng = stream('plate.beads')) {}

  clear(): void { this.beads.length = 0; this.dirty = true; this.patchSeed = this.rng.float() * 1000; }

  /**
   * The look's colours. Held, not applied: each drop eases toward its slot in
   * `step`, so a new palette arrives as the drops recolour rather than as a
   * cut, and a drop born now takes its colour at once.
   */
  setPalette(colors: readonly { r: number; g: number; b: number }[]): void {
    const p = this.palette;
    for (let i = 0; i < colors.length; i++) {
      const c = colors[i];
      if (i < p.length) { p[i][0] = c.r; p[i][1] = c.g; p[i][2] = c.b; }
      else p.push([c.r, c.g, c.b]);
    }
    p.length = colors.length;
  }

  /** Whether the field has been handed a palette yet: until it has, drops are drawn white. */
  get hasPalette(): boolean { return this.palette.length > 0; }

  private slotColour(seed: number): [number, number, number] | undefined {
    const p = this.palette;
    return p.length ? p[paletteSlot(seed, p.length)] : undefined;
  }

  /**
   * Where the beads gather: a smooth 0..1 field over the plate with a few
   * dense patches and near-empty stretches, the way an emulsion is uneven.
   * Two octaves of value noise on a coarse lattice (about six cells across
   * the plate), hashed from the population's seed.
   */
  private patchField(x: number, y: number): number {
    const N = this.grid;
    const h = (ix: number, iy: number) => { const t = Math.sin(ix * 127.1 + iy * 311.7 + this.patchSeed) * 43758.5453; return t - Math.floor(t); };
    const noise = (px: number, py: number) => {
      const ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      return (h(ix, iy) * (1 - sx) + h(ix + 1, iy) * sx) * (1 - sy) + (h(ix, iy + 1) * (1 - sx) + h(ix + 1, iy + 1) * sx) * sy;
    };
    const u = x / N * 4, v = y / N * 4;
    const n = noise(u, v) * 0.7 + noise(u * 2.3 + 7.1, v * 2.3 + 3.7) * 0.3;
    // Stretch the contrast: value noise sits near 0.5 most of the time, and
    // a probability that only leans on it fills the plate evenly once the
    // dense patches are packed. Below the floor is bare glass.
    return Math.max(0, Math.min(1, (n - 0.4) / 0.32));
  }

  /**
   * Keep the population at `count`: spawn into gaps, retire the oldest
   * extras. Sizes follow a long tail (many small, a few big), and with a
   * density sampler the beads gather where the dye is thick, the way oil
   * beads collect in the oil rather than spreading evenly over the glass.
   *
   * The patch field is a hard mask, not a lean: where it is zero no bead is
   * ever placed, so the clear stretches stay clear even when the dense
   * patches are packed full and `count` cannot be reached (on the Mac the
   * old probability filled the plate evenly, since every bead the packed
   * patches refused landed in the gaps between them).
   */
  populate(count: number, sizeScale = 1, density?: (x: number, y: number) => number, byOil = false): void {
    const N = this.grid;
    // With no droplets (always, at drops 0) the population is the beads, as it
    // always was, and so is every line and every draw below.
    const tinies = this.beads.reduce((n, b) => n + (b.tiny ? 1 : 0), 0);
    /*
      By oil (the plate's own call, `byOil`): the dial sets how much oil is on
      the glass, and the field keeps that, not a head count. A bead is a
      pancake the gap's height tall, so its oil is its area, r squared; two
      that merge keep the sum of their areas (the merge below sets
      r = sqrt(r1² + r2²)), and so does this: the target is `count` beads of
      the mean area the draw below makes, and the field is topped up only
      when it holds less oil than that, which is when beads have run off the
      open rim. Held to a count, every merge was answered by a new bead
      within half a second, and a plate that should coarsen, the way oil on
      water does (small drops run together into fewer, bigger ones over
      minutes), stayed a carpet of the same 125 beads forever: the owner's
      "too many bubbles". The harnesses that pin a count call without it, and
      see the count they asked for, to the draw.
    */
    const unit = (this.drops > 0 ? DROP_MEAN_R2 : RING_MEAN_R2) * (sizeScale * N / 192) ** 2;
    let oil = 0;
    if (byOil) for (const b of this.beads) if (!b.tiny) oil += b.r * b.r;
    const target = count * unit;
    const want = tinies ? count + tinies : count;
    while (byOil ? oil > target * 1.1 + unit : this.beads.length > want) {
      const i = this.beads.findIndex((b) => !b.tiny);
      if (i < 0) break;
      oil -= this.beads[i].r * this.beads[i].r;
      this.beads.splice(i, 1); this.dirty = true;
    }
    let tries = 0;
    while ((byOil ? oil < target : this.beads.length - tinies < count) && tries++ < count * 6) {
      // Two populations: mostly small beads of clearly different sizes, and
      // a tail of big lenses; the small ones spread over a wider range than
      // before so the carpet is not one size.
      // Small beads span four to one in diameter within a patch, as in the
      // reference; the big lenses are a tail on top.
      // With drops on, a drop is born at a log-normal size (`dropRadius`).
      // The rings keep their two pools and their draws, so at drops 0 the
      // seeded stream, and every bead after this one, is as it always was.
      const u = this.rng.float();
      const r = (this.drops > 0
        ? dropRadius(() => this.rng.float())
        : this.rng.float() < 0.8 ? 0.45 + this.rng.float() * this.rng.float() * 2.6 : 1.8 + u * u * 3.4) * sizeScale * (N / 192);
      let x = 4 + this.rng.float() * (N - 8), y = 4 + this.rng.float() * (N - 8);
      if (density) {
        let best = density(x, y);
        for (let t = 0; t < 3; t++) {
          const px = 4 + this.rng.float() * (N - 8), py = 4 + this.rng.float() * (N - 8);
          const d = density(px, py);
          if (d > best) { best = d; x = px; y = py; }
        }
      }
      // Patches: none where the field is zero, dense where it is high, and
      // packed tighter there (the crowding step keeps them from overlapping).
      const p = this.patchField(x, y);
      if (p <= 0 || this.rng.float() > p) continue;
      const gap = 1.3 - 0.3 * p;
      let ok = true;
      for (const b of this.beads) { const dx = b.x - x, dy = b.y - y; if (dx * dx + dy * dy < (b.r + r) * (b.r + r) * gap) { ok = false; break; } }
      if (ok) {
        const seed = this.rng.float();
        const c = this.drops > 0 ? this.slotColour(seed) : undefined;
        this.beads.push(c ? { x, y, r, age: 0, seed, color: [c[0], c[1], c[2]] } : { x, y, r, age: 0, seed });
        oil += r * r;
        this.dirty = true;
      }
    }
    if (this.drops > 0 || tinies > 0) this.populateTiny(Math.round(count * TINY_SHARE * this.drops), sizeScale);
  }

  /*
    The droplets. The owner, on a macro photograph of oil on water: "there
    are also a great diversity of bubble sizes". There, a big drop is ringed
    by droplets a twentieth its size and less, packed into every gap round
    it, where this field's smallest bead was a tenth of its biggest and
    stood about in the open like the rest. Oil breaking up leaves them: a
    thread pinching off between two drops sheds a satellite (Rayleigh and
    Plateau), and they stay because a small drop against a big one drains
    the film between them slowly.

    So, with drops on, a second population of `count` times TINY_SHARE
    (scaled by the slider), each a third of a cell to most of one (one to
    two and a half pixels of the mask: a quarter of a cell, tried first,
    is under a pixel, and the mask drew those as smudges and spikes where
    they met a big drop), born against the rim of a drop that is already there
    and left to the crowding to settle. Retired oldest first like the rest,
    and none at all at drops 0, so the rings' field is the rings' to the
    draw.
  */
  private populateTiny(target: number, sizeScale: number): void {
    const N = this.grid;
    let have = 0;
    for (const b of this.beads) if (b.tiny) have++;
    while (have > target) {
      const i = this.beads.findIndex((b) => b.tiny);
      this.beads.splice(i, 1); have--; this.dirty = true;
    }
    const hosts = this.beads.filter((b) => !b.tiny && b.r >= 1.2 * (N / 192));
    if (!hosts.length) return;
    // Round the big drops most: a host is taken in proportion to its area,
    // as the photographs have the droplets thickest round the biggest drops.
    const rMax = hosts.reduce((m, b) => Math.max(m, b.r), 0);
    let tries = 0;
    while (have < target && tries++ < target * 8) {
      const host = hosts[Math.floor(this.rng.float() * hosts.length)];
      if (this.rng.float() > (host.r / rMax) ** 3) continue;
      const u = this.rng.float();
      const r = (0.35 + u * u * 0.55) * sizeScale * (N / 192);
      const a = this.rng.float() * Math.PI * 2;
      const d = host.r + r + 0.05;
      const x = host.x + Math.cos(a) * d, y = host.y + Math.sin(a) * d;
      if (x < 2 || y < 2 || x > N - 2 || y > N - 2) continue;
      let ok = true;
      for (const b of this.beads) {
        if (b === host) continue;
        const dx = b.x - x, dy = b.y - y;
        if (dx * dx + dy * dy < (b.r + r) * (b.r + r)) { ok = false; break; }
      }
      if (!ok) continue;
      const seed = this.rng.float();
      const c = this.slotColour(seed);
      this.beads.push(c ? { x, y, r, age: 0, seed, color: [c[0], c[1], c[2]], tiny: true } : { x, y, r, age: 0, seed, tiny: true });
      have++; this.dirty = true;
    }
  }

  private easeColour(c: [number, number, number], seed: number, k: number): void {
    const t = this.slotColour(seed)!;
    c[0] += (t[0] - c[0]) * k; c[1] += (t[1] - c[1]) * k; c[2] += (t[2] - c[2]) * k;
  }

  /**
   * Advance by `dt` seconds. `velocity` samples the solver field in its own
   * units into `out` (or returns a pair, for older callers); `tiltX/Y` is the
   * plate's hold tilt.
   */
  step(dt: number, velocity: (x: number, y: number, out: [number, number]) => readonly [number, number] | void, tiltX: number, tiltY: number): void {
    const N = this.grid;
    const bs = this.beads;
    if (bs.length === 0) return;
    const m = this.dishMetres / N;
    const dropSpeed = 2 / (1 + this.viscosityRatio);
    /*
      Signed Hele-Shaw pancake buoyancy/gravity slide (PLAN 18i-2):
      U_slide = Δρ g sinθ b² / (12 μ_out (1 + λ)), where Δρ = ρ_drop − ρ_liquid
      and `tiltX`/`tiltY` are sinθ along +x/+y (down the slope for positive tilt).
      A drop heavier than the surrounding liquid slides down the slope (+), a
      lighter one (oil in water) rises up it (−).
    */
    const slide = (this.deltaRho * G * this.gapMetres * this.gapMetres) / (12 * this.muOut * (1 + this.viscosityRatio)) / m;
    const sx = Number.isFinite(tiltX) ? tiltX : 0;
    const sy = Number.isFinite(tiltY) ? tiltY : 0;
    const dropsMode = this.drops > 0 || this.liquidSet;
    const v = this.velScratch;
    for (let i = 0; i < bs.length; i++) {
      const b = bs[i];
      const res = velocity(b.x, b.y, v);
      const vx = res ? res[0] : v[0];
      const vy = res ? res[1] : v[1];
      /*
        In a Hele-Shaw cell, a viscous drop lags the depth-mean flow: 2U / (1 + lambda).

        And nothing else moves it. Each step used to add a random walk of
        ±0.075 cells on each axis ("drift little on their own"), which on the
        plate at 1x is half a pixel and invisible, and in the closeup at 6x on
        a 1440 px frame is 4 px rms sixty times a second on every drop: the
        drops shivered (the owner, 2026-10-11, "twitchier than before";
        `npm run steadycam` measures it). A millimetre drop of oil in water
        has no Brownian motion to see: the thermal walk of a 1 mm sphere in
        water is a couple of microns in an hour (D = kT / 6πηR ≈ 4 × 10⁻¹⁶ m²/s),
        and the bubbles already keep still on still paint for the same
        reason (PLAN 18i, `npm run bubblephysics`). So a drop on still paint
        stays exactly where it is, as the bubbles do.
      */
      b.x += (vx * CELLS_PER_UNIT * dropSpeed + sx * slide) * dt;
      b.y += (vy * CELLS_PER_UNIT * dropSpeed + sy * slide) * dt;
      b.age += dt;
      if (b.inner && (b.inner.age += dt) >= innerLife(b.inner.seed)) delete b.inner;
      if (b.sx !== undefined) {
        const f = Math.exp(-dt / (this.liquidSet ? this.patersonTau(b.r) : mergeRelax(b.r, N)));
        b.sx *= f; b.sy = (b.sy ?? 0) * f;
        if (hypot(b.sx, b.sy) < 0.005) { delete b.sx; delete b.sy; }
      }
    }
    if (this.drops > 0 && this.palette.length) {
      const k = 1 - Math.exp(-dt / RECOLOUR_S);
      for (let i = 0; i < bs.length; i++) {
        const b = bs[i];
        if (b.color) this.easeColour(b.color, b.seed, k);
        else { const t = this.slotColour(b.seed)!; b.color = [t[0], t[1], t[2]]; }
        if (b.inner) this.easeColour(b.inner.color, b.inner.seed, k);
      }
    }
    /*
      A bead that has gone to NaN is dropped, here, before anything draws it.

      Nothing in this class can bring one back. `b.x += …` keeps NaN forever,
      and the sampler the caller passes clamps with
      `Math.max(0, Math.min(N - 1, Math.round(x)))` — which looks like it
      would catch this and does not: `Math.round(NaN)` is NaN, `Math.min` and
      `Math.max` pass NaN straight through, an array indexed by NaN is
      `undefined`, and `undefined * k` is NaN again. So one bad bead is bad
      for the rest of the show.

      And it took the show with it. `render` asks for a radial gradient at the
      bead's centre, `createRadialGradient` throws on a non-finite argument,
      and that throw is inside the frame loop: the canvas stops and React
      carries on, so the desk still works and the plate is frozen. That is the
      failure this guard exists to prevent — the picture should lose a bead,
      not stop.
    */
    let bad = 0;
    for (let i = bs.length - 1; i >= 0; i--) {
      const b = bs[i];
      if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !Number.isFinite(b.r)) { bs.splice(i, 1); bad++; }
      // A stretch gone bad is only a shape: the drop goes round rather than undrawn.
      else if (b.sx !== undefined && !(Number.isFinite(b.sx) && Number.isFinite(b.sy ?? 0))) { delete b.sx; delete b.sy; }
    }
    if (bad > 0) {
      this.dirty = true;
      console.warn(`ChromaGlass: dropped ${bad} bead(s) that went non-finite.`);
    }
    // Crowding: beads touching push apart; two pressed hard together merge.
    // A bucket at least as wide as the furthest two beads can reach each
    // other (1.3 × two of the biggest), so the 3 × 3 search never misses one.
    const bsLen = bs.length;
    if (this.beadNext.length < bsLen) this.beadNext = new Int32Array(Math.max(64, bsLen * 2));
    if (this.goneFlags.length < bsLen) this.goneFlags = new Uint8Array(Math.max(64, bsLen * 2));
    this.goneFlags.fill(0, 0, bsLen);
    let maxR = 0;
    for (let i = 0; i < bsLen; i++) if (bs[i].r > maxR) maxR = bs[i].r;
    const cell = Math.max(8, Math.ceil(maxR * 2.6));
    const stride = Math.ceil(N / cell) + 2;
    const totalCells = stride * stride;
    if (this.bucketHead.length < totalCells) {
      this.bucketHead = new Int32Array(totalCells).fill(-1);
      this.bucketTail = new Int32Array(totalCells);
      this.bucketStride = stride;
    } else if (this.bucketStride !== stride) {
      this.bucketHead.fill(-1, 0, totalCells);
      this.bucketStride = stride;
    }
    if (this.activeCells.length < bsLen) this.activeCells = new Int32Array(Math.max(64, bsLen * 2));

    const head = this.bucketHead, tail = this.bucketTail, next = this.beadNext;
    const active = this.activeCells, gone = this.goneFlags;
    const maxCoord = stride - 1;
    let activeCount = 0;
    for (let i = 0; i < bsLen; i++) {
      const b = bs[i];
      let gx = Math.floor(b.x / cell) + 1;
      let gy = Math.floor(b.y / cell) + 1;
      if (gx < 0) gx = 0; else if (gx > maxCoord) gx = maxCoord;
      if (gy < 0) gy = 0; else if (gy > maxCoord) gy = maxCoord;
      const cIdx = gy * stride + gx;
      if (head[cIdx] === -1) {
        head[cIdx] = i;
        active[activeCount++] = cIdx;
      } else {
        next[tail[cIdx]] = i;
      }
      tail[cIdx] = i;
      next[i] = -1;
    }
    let anyGone = false;
    for (let bi = 0; bi < bsLen; bi++) {
      if (gone[bi]) continue;
      const b = bs[bi];
      let gx = Math.floor(b.x / cell) + 1;
      let gy = Math.floor(b.y / cell) + 1;
      if (gx < 0) gx = 0; else if (gx > maxCoord) gx = maxCoord;
      if (gy < 0) gy = 0; else if (gy > maxCoord) gy = maxCoord;
      const yMin = gy > 0 ? gy - 1 : 0;
      const yMax = gy < maxCoord ? gy + 1 : maxCoord;
      const xMin = gx > 0 ? gx - 1 : 0;
      const xMax = gx < maxCoord ? gx + 1 : maxCoord;
      for (let ny = yMin; ny <= yMax; ny++) {
        const rowOff = ny * stride;
        for (let nx = xMin; nx <= xMax; nx++) {
          for (let oi = head[rowOff + nx]; oi !== -1; oi = next[oi]) {
            if (oi === bi || gone[oi]) continue;
            const o = bs[oi];
          const dx = o.x - b.x, dy = o.y - b.y;
          const d = hypot(dx, dy) || 1e-3;
          /*
            Oil beads meet rim to rim and stay there: two beads share a border,
            they do not slide over each other. This used to rest them at 55-90%
            of the touching distance, which read on the plate as rings drawn
            through one another. Now they rest just touching (the per-bead
            spread is a few percent, so the crowd is still not a honeycomb:
            the sizes already see to that) and a bead a little way off is drawn
            in to meet its neighbour, which is what makes them bunch.
          */
          const touch = b.r + o.r;
          /*
            Drops press into each other and flatten where they meet, the way
            foam packs, and the mask (`rasterDrops`) cuts the overlap along one
            straight wall rather than drawing two circles through each other.

            How far in is set by the *smaller* of the two, not by the pair: two
            equal drops rest a fifth of their reach into each other, and a
            small drop against a big one presses in by as much as it would
            against its own size. Scaled by the pair instead, a bead a sixth
            the size of its neighbour was pushed past the big one's rim, the
            wall landed beyond its middle, and the mask drew most of it as its
            neighbour: small drops vanished into big ones wherever they
            touched, which `npm run drops` caught as a drop the wrong colour.

            The merge is moved by the same amount, so a pair must still be
            pressed as far past its rest as the rings had to be before two
            become one. Without that, drops merged half as often again as rings
            on the same plate (598 against 391 over twenty crowded seconds),
            only because they sit closer. At 0 both are the rings' numbers
            exactly: the press is a subtraction of zero.
          */
          const press = 0.4 * this.drops * Math.min(b.r, o.r);
          const want = touch * (0.96 + 0.06 * b.seed) - press;
          if (d >= touch * 1.3) continue;
          /*
            With drops on, a small drop (under half the other's radius) whose
            middle has been pushed inside a bigger one is taken in, at once. A current that gathers drops can
            squeeze a small one into the gap between big ones faster than the
            pushing apart can clear it, and the one left inside a neighbour's
            rim is not two drops touching: it is a drop that went in. That is
            also where most compound drops come from. Asked first and without
            a draw, so at 0 the random stream is the rings' to the draw.

            Only into a drop no bigger than the population's own big lenses
            (the tail `populate` draws tops out near five cells at 192²).
            Without that cap a slow current into one point is a snowball: the
            drop at the point eats everything the current brings it, and in
            twenty crowded seconds one reached thirty-nine cells, a sixth of
            the plate, where the rings' biggest was under eight.
          */
          const big = Math.max(b.r, o.r);
          // How deep counts as inside scales with the slider, so the first
          // notch swallows almost nothing and the rule grows in with the rest.
          const inside = this.drops > 0 && d < big * this.drops && Math.min(b.r, o.r) < 0.5 * big && big < 6 * (this.grid / 192);
          // A droplet is never taken in by a drop: it is what the crowd is
          // ringed with, and one swallowed is a passenger too small to see
          // (npm run drops counted two in a hundred drawn as nothing). Two
          // droplets pressed together do run into one, as droplets do, or a
          // current packs them on top of each other, and one in six lost its
          // own middle to a neighbour.
          const smaller = b.r < o.r ? b : o, larger = smaller === b ? o : b;
          // Droplets merge only with droplets: a bead can be smaller than a
          // droplet, and a droplet that took one in carried it as a passenger
          // (eighteen did on the drops check's crowd).
          const takes = !!smaller.tiny === !!larger.tiny;
          let shouldMerge = false;
          if (takes) {
            if (inside) {
              shouldMerge = true;
            } else {
              if (d < touch * 0.7 - press && touch < 7) {
                const mergeProb = dropsMode
                  ? 1 - Math.exp(-dt / (this.liquidSet ? this.patersonTau(hypot(b.r, o.r)) : mergeRelax(hypot(b.r, o.r), N)))
                  : 0.02;
                shouldMerge = this.rng.float() < mergeProb;
              }
              if (!shouldMerge && smaller.tiny && d < touch * 0.6) shouldMerge = true;
            }
          }
          if (shouldMerge) {
            // Merge: pressed hard together, the larger takes the smaller's area.
            const big = b.r >= o.r ? b : o, small = big === b ? o : b;
            const smallIdx = big === b ? oi : bi;
            const bigR = big.r;
            big.r = Math.sqrt(big.r * big.r + small.r * small.r);
            /*
              With drops on, the merged drop starts drawn out along the line
              the two met on and rounds over mergeRelax (above). A stretch it
              still had from an earlier merge is kept if it is the longer.
              Not for a drop that went in whole (inside): there was no waist
              to fill. No draw from the random stream, so the rings are the
              rings.
            */
            if (this.drops > 0 && !inside) {
              /*
                And where the pair was: the merged drop sits on their
                area-weighted middle, not on the bigger one's. Round, a
                merge kept the bigger's centre and the new circle grew
                over its partner; drawn out along the line, that put the
                oval three cells past the far rim of the one that stayed
                (two 3-cell drops) and short of the other's.
              */
              const wb = bigR * bigR / (big.r * big.r), ws = 1 - wb;
              big.x = wb * big.x + ws * small.x; big.y = wb * big.y + ws * small.y;
              const st = mergeStretch(bigR, small.r, big.r);
              const had = hypot(big.sx ?? 0, big.sy ?? 0);
              if (st > had) {
                const sign = big === b ? 1 : -1;
                big.sx = sign * dx / d * st; big.sy = sign * dy / d * st;
              }
            }
            // Droplets that have run together into a drop of a cell are a
            // drop: without this one kept taking in every droplet it touched
            // and reached thirty-five cells (npm run drops).
            if (big.tiny && big.r > this.grid / 192) delete big.tiny;
            /*
              A compound drop: with drops on, the one swallowed stays visible
              inside the one that swallowed it, where it went in, the way a
              drop of one oil caught in another keeps its own skin for a
              while. Only a clearly smaller one (a near-equal pair is two
              halves of one drop, not one inside another), and a drop holds
              one: a second merge keeps whichever is larger.
            */
            if (this.drops > 0 && !small.tiny && !big.tiny && small.r < bigR * 0.7 && (!big.inner || big.inner.r < small.r)) {
              let dx = small.x - big.x, dy = small.y - big.y;
              const room = Math.max(0, (big.r - small.r) * 0.8);
              const dl = hypot(dx, dy);
              if (dl > room) { dx *= room / dl; dy *= room / dl; }
              const c = small.color ?? this.slotColour(small.seed) ?? [1, 1, 1];
              big.inner = { dx, dy, r: small.r, seed: small.seed, color: [c[0], c[1], c[2]], age: 0 };
            } else if (big.inner) {
              // The drop grew round what it holds; keep it inside the new rim.
              const room = Math.max(0, (big.r - big.inner.r) * 0.8), dl = hypot(big.inner.dx, big.inner.dy);
              if (dl > room) { big.inner.dx *= room / dl; big.inner.dy *= room / dl; }
            }
            gone[smallIdx] = 1;
            anyGone = true;
            continue;
          }
          // Apart when overlapping, firmly; together when near, gently. Each
          // pair is visited from both ends, so each move is half of it.
          const repelK = dropsMode ? 1 - Math.exp(-dt / REPEL_TAU_S) : 0.25;
          const attractK = dropsMode ? 1 - Math.exp(-dt / ATTRACT_TAU_S) : Math.min(1, dt * 1.5);
          const move = d < want ? (want - d) * repelK : -Math.min(d - want, touch * 0.3) * attractK * 0.5;
          b.x -= dx / d * move; b.y -= dy / d * move;
          o.x += dx / d * move; o.y += dy / d * move;
          }
        }
      }
    }
    for (let i = 0; i < activeCount; i++) head[active[i]] = -1;
    if (anyGone) {
      for (let i = bsLen - 1; i >= 0; i--) if (gone[i]) bs.splice(i, 1);
    }
    /*
      Last, a droplet the crowd has pushed inside a drop's rim is put back
      on it. Left there, the wall the mask draws between the two is a
      straight line through the big drop rather than round the droplet, and
      everything past it the droplet does not cover belongs to nobody: a
      hole in the drop (npm run drops found passengers in two). Done after
      the pushing, since a push from a third drop could put it back inside
      within the same step. Nothing to do without droplets, so the rings
      never come here.
    */
    let hasTiny = false;
    for (let i = 0; i < bs.length; i++) if (bs[i].tiny) { hasTiny = true; break; }
    if (hasTiny) {
      for (let ti = 0; ti < bs.length; ti++) {
        const t = bs[ti];
        if (!t.tiny) continue;
        for (let oi = 0; oi < bs.length; oi++) {
          const o = bs[oi];
          if (o.tiny || o === t) continue;
          const dx = t.x - o.x, dy = t.y - o.y;
          if (Math.abs(dx) > o.r || Math.abs(dy) > o.r) continue;
          const d = hypot(dx, dy);
          if (d >= o.r) continue;
          // Out along the line from the drop's centre (any way at all from the
          // centre itself), to sit a little into its rim.
          const ux = d > 1e-3 ? dx / d : 1, uy = d > 1e-3 ? dy / d : 0, to = o.r + t.r * 0.6;
          t.x = o.x + ux * to; t.y = o.y + uy * to;
        }
      }
    }
    if (dropsMode) {
      // Beads reaching the open circular rim leave the dish rather than piling at a square clamp.
      const cx0 = N / 2, cy0 = N / 2, rimR = OPEN_RIM * N;
      for (let i = bs.length - 1; i >= 0; i--) {
        if (hypot(bs[i].x - cx0, bs[i].y - cy0) >= rimR) bs.splice(i, 1);
      }
    } else {
      for (let i = 0; i < bs.length; i++) {
        const b = bs[i];
        b.x = Math.max(2, Math.min(N - 3, b.x)); b.y = Math.max(2, Math.min(N - 3, b.y));
      }
    }
    this.dirty = true;
  }

  /**
   * The field, on a frame its mask needs drawing again (the beads moved, or
   * Drops crossed zero), for the plate to draw on the GPU from its list
   * (`WebGPUPlate.setBeads`, PLAN 14ab-6); null while the last one stands.
   * `render` below is the same mask drawn on the CPU, which is what
   * `npm run beadmask` holds the GPU's to.
   */
  moved(): this | null {
    if (!this.dirty) return null;
    this.dirty = false;
    return this;
  }

  /**
   * Draw the mask: red = interior, green = rim (the dark meniscus ring),
   * blue = a dome ramp (1 at the centre, 0 at the rim) for the lamp to catch,
   * in fluid uv (x right, y up: row 0 of the texture is y = 0). Returns the
   * canvas to upload, or null when nothing changed.
   */
  render(): HTMLCanvasElement | OffscreenCanvas | null {
    if (!this.dirty) return null;
    if (this.drops > 0) return this.renderDrops();
    if (!this.canvas || this.canvas.width !== this.size) {
      this.canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(this.size, this.size) : Object.assign(document.createElement('canvas'), { width: this.size, height: this.size });
      this.ctx = this.canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
    }
    const ctx = this.ctx!;
    const S = this.size, k = S / this.grid;
    /*
      Opaque black under everything, as the drops' mask has (rasterDrops).
      The canvas keeps its pixels premultiplied and the upload hands the
      texture straight alpha, so on a clear canvas every texel a bead's
      antialiased edge touched came back fully red however little of it
      the bead covered, its dome divided back up to noise, and a bead's age
      fade never reached the red at all. At 3x the lens and the edge line
      read those texels as a staircase of dark squares round every bead.
      Drawn over black, the red is coverage times fade, which is what the
      shader was always told it was.
    */
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, S, S);
    ctx.lineJoin = 'round';
    /*
      Belt as well as braces: `step` drops a non-finite bead, and this is
      what happens if one arrives another way.

      `createRadialGradient` throws on a non-finite argument, and this runs
      inside the frame loop, so that throw does not lose a bead — it stops the
      canvas. React keeps going, so the desk stays live and the picture
      freezes, which is a very confusing thing to be looking at.
    */
    const drawable = (b: Bead): boolean =>
      Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.r) && Number.isFinite(k);
    // Interiors first, then rims over them; the texture's y is flipped on upload.
    for (const b of this.beads) {
      if (!drawable(b)) continue;
      const fade = Math.min(1, b.age / 0.6);
      const rr = Math.max(1, b.r * k);
      ctx.globalAlpha = fade;
      const grad = ctx.createRadialGradient(b.x * k, b.y * k, 0, b.x * k, b.y * k, rr);
      grad.addColorStop(0, 'rgb(255,0,255)');
      grad.addColorStop(1, 'rgb(255,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(b.x * k, b.y * k, rr, 0, Math.PI * 2); ctx.fill();
    }
    /*
      The rims go into green alone, added, as the drops' mask keeps them
      (rasterDrops). Laid over the interiors in the ordinary way, a rim at
      nine tenths alpha took nine tenths of the red and the blue under it, so
      the outer tenth of every bead read to the shader as barely a bead and
      its dome as a tenth of itself: the lens found a centre ten radii away
      and showed a piece of plate from there, a pale fleck on the rim, and
      the contact line was drawn at a tenth of its strength (npm run droplens).
    */
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgb(0,255,0)';
    for (const b of this.beads) {
      if (!drawable(b)) continue;
      const fade = Math.min(1, b.age / 0.6);
      const rr = Math.max(1, b.r * k);
      ctx.globalAlpha = fade * (0.8 + 0.2 * b.seed);
      // Thin: an oil bead's edge is a fine line, not a bubble's heavy ring.
      ctx.lineWidth = Math.max(1, rr * 0.12);
      ctx.beginPath(); ctx.arc(b.x * k, b.y * k, rr - ctx.lineWidth * 0.5, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    this.dirty = false;
    return this.canvas;
  }

  /**
   * The drops' mask, twice as wide as the rings': the left half is the same
   * three channels the rings draw (interior, rim, dome), the right half each
   * drop's colour. One picture rather than a second texture because the
   * plate's pass already binds sixteen sampled textures, which is WebGPU's
   * default ceiling per stage; the shader tells the two layouts apart by the
   * texture's shape, so the rings' square mask still reads as it always did.
   */
  private renderDrops(): HTMLCanvasElement | OffscreenCanvas | null {
    const S = this.size;
    if (!this.canvas || this.canvas.width !== S * 2) {
      this.canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(S * 2, S) : Object.assign(document.createElement('canvas'), { width: S * 2, height: S });
      this.ctx = this.canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
    }
    if (!this.dropPixels) { this.dropPixels = new Uint8ClampedArray(S * 2 * S * 4); this.dropOwn = new Float32Array(S * S); this.dropIds = new Int32Array(S * S); }
    rasterDrops(this.beads, this.grid, S, this.dropPixels, this.dropOwn!, this.dropIds!, this.drops);
    // A fresh ImageData over the kept buffer: putImageData copies, so the
    // buffer is free to be drawn into again next frame.
    this.ctx!.putImageData(new ImageData(this.dropPixels as Uint8ClampedArray<ArrayBuffer>, S * 2, S), 0, 0);
    this.dirty = false;
    return this.canvas;
  }
}

/**
 * The drops' mask, drawn a pixel at a time into `out` (RGBA, `2S` wide and
 * `S` high). `own` and `ids` are S x S scratch: how covered each pixel is,
 * and which drop has it (its index plus one, 0 for none), which is what keeps
 * a compound drop's passenger inside its own drop and not its neighbour's.
 * Pure: no canvas and no DOM, so `npm run drops` measures exactly what the
 * app uploads. `amount` is `beadDrops`: a passenger is drawn in by it, so the
 * slider's first notch does not put a second ring inside a third of the
 * lenses while the shading is still almost all rings.
 *
 * Left half, per pixel of a drop: red is the interior times the drop's
 * fade-in, green the rim, blue the dome times red, which is what the rings'
 * canvas draws and what `dropLens` in the plate shader reads. Right half: the
 * drop's colour.
 *
 * Why per pixel and not the canvas the rings use: a drop that is pressed
 * against a neighbour is cut flat along the line where the two are equally
 * deep (the power line of the two circles, which for equal drops is the
 * perpendicular bisector and for unequal ones sits nearer the smaller), and
 * its dome has to fall to zero along that cut, not only at its round edge.
 * A radial gradient clipped by a half-plane would leave the dome standing at
 * full height against the wall, and the lens, which finds a drop's middle
 * from the dome's slope, would see a cliff. Here "distance to the edge" is
 * the least of the distance to the circle and to every cut, which is the
 * dome of a flattened drop, and the rim follows the wall as well.
 *
 * Every drop's colour is also written a pixel past its edge, where no other
 * drop owns the pixel, which is as far as a bilinear read reaches: the
 * plate's read at a rim never mixes a drop with the black around it.
 */
/** Pixels inside a drop's circle but past one of its walls (see the holes in `rasterDrops`), and their list, kept between calls. */
let holes = new Uint8Array(0);
let holeList = new Int32Array(0);
/** Each hole pass's fills, a pixel and the neighbour it takes, found before any is written. */
let fills = new Int32Array(0);
/*
  The wall between two pressed drops, as the drop of radius R sees it, its
  neighbour of radius Rj a distance D away along a unit direction e.

  Not a straight line. A drop's pressure is its tension over its radius, so
  a small drop pushes harder than a big one, and the film between them bows
  into the big one: an arc of radius Rs Rb / (Rb - Rs), the difference of the
  two pressures over the film's tension (the research in the project's
  shared files, drops/research/bubbles-and-drops.md, item 6). It passes
  through the two points where the circles cross, the same ends the straight
  power line had, so the walls still meet the round edges where they did;
  only the middle moves, by the arc's sagitta. In packed foams and emulsions
  small cells are round-sided and bulge into big ones; straight walls read
  as a Voronoi diagram. Between drops of a size (the arc flatter than fifty
  times their reach) it is the straight line it was.

  The wall's apex, where it crosses the line of centres, is held at least a
  third of a radius (and a pixel) from either centre, as the straight wall
  was, so a drop pressed hard into a bigger one keeps its middle; the arc
  moves with it. Seen from the other drop the same arc comes out, so the two
  still share every pixel of their overlap exactly.

  Returns the apex's distance along e, and the arc: its radius (0 for a
  straight wall) and which side of it is this drop's (+1 inside the arc's
  circle, when this is the smaller drop; -1 outside).
*/
export function dropWall(R: number, Rj: number, D: number, out?: { apex: number; rho: number; side: number }): { apex: number; rho: number; side: number } {
  const lo = Math.max(1, 0.35 * R), hi = D - Math.max(1, 0.35 * Rj);
  const t = (D * D + R * R - Rj * Rj) / (2 * D);
  const small = Math.min(R, Rj), big = Math.max(R, Rj);
  const rho = big - small > 1e-9 ? small * big / (big - small) : Infinity;
  let apex = t, side = 0;
  if (rho < 50 * (R + Rj)) {
    const h2 = Math.max(0, R * R - t * t);
    const sag = rho - Math.sqrt(Math.max(0, rho * rho - h2));
    side = R < Rj ? 1 : -1;
    apex = t + side * sag;
  }
  apex = lo <= hi ? Math.min(hi, Math.max(lo, apex)) : (lo + hi) / 2;
  const wallRho = side === 0 ? 0 : rho;
  if (out) { out.apex = apex; out.rho = wallRho; out.side = side; return out; }
  return { apex, rho: wallRho, side };
}

export function rasterDrops(beads: readonly Bead[], grid: number, S: number, out: Uint8ClampedArray, own: Float32Array, ids: Int32Array, amount = 1): void {
  const W = S * 2;
  // Opaque black everywhere: alpha stays 255 so the upload never divides a
  // premultiplied edge back out.
  new Uint32Array(out.buffer, out.byteOffset, W * S).fill(0xff000000);
  own.fill(0);
  ids.fill(0);
  if (holes.length !== S * S) { holes = new Uint8Array(S * S); holeList = new Int32Array(S * S); fills = new Int32Array(2 * S * S); }
  holes.fill(0);
  let nHoles = 0;
  const k = S / grid;
  const n = beads.length;
  const cx = new Float32Array(n), cy = new Float32Array(n), cr = new Float32Array(n), cA = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const b = beads[i];
    cx[i] = b.x * k; cy[i] = b.y * k; cr[i] = Math.max(1, b.r * k);
    // How far past its radius a merge's oval reaches (below), drawn in by the slider.
    cA[i] = 1 + (b.sx !== undefined ? amount * hypot(b.sx, b.sy ?? 0) : 0);
  }
  // The walls of the drop being drawn, grown when a drop has more than 32:
  // each a direction, its apex along it, and its arc (dropWall).
  let cutE = new Float64Array(64), cutT = new Float64Array(32), cutR = new Float64Array(32), cutS = new Float64Array(32);
  for (let i = 0; i < n; i++) {
    const b = beads[i];
    if (!Number.isFinite(cx[i]) || !Number.isFinite(cy[i]) || !Number.isFinite(cr[i])) continue;
    const R = cr[i], x0 = cx[i], y0 = cy[i];
    /*
      The cuts: every drop this one overlaps, as a unit direction and the
      distance along it from this centre to the wall. The wall is the power
      line of the two circles, the chord through the two points where they
      cross, which gives every pixel of the overlap to exactly one of them
      with no gap and no double. It is held at least a third of a radius (and
      a pixel) from either centre, so a drop the crowd has pressed hard into a
      bigger one keeps its middle and dents its neighbour instead of being
      drawn as its neighbour; the same clamp seen from the other drop is the
      same wall, so the two still meet exactly.
    */
    let nCut = 0;
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const dx = cx[j] - x0, dy = cy[j] - y0, Rj = cr[j];
      // Reached by an oval's long end too, or it paints into a neighbour
      // whose circle it does not touch, with no wall between them.
      const D2 = dx * dx + dy * dy, reach = R * cA[i] + Rj * cA[j];
      if (D2 >= reach * reach || !(D2 > 1e-6)) continue;
      const D = Math.sqrt(D2);
      const w = dropWall(R, Rj, D);
      if (nCut === cutT.length) {
        const e2 = new Float64Array(cutE.length * 2); e2.set(cutE); cutE = e2;
        const grow = (a: Float64Array) => { const b2 = new Float64Array(a.length * 2); b2.set(a); return b2; };
        cutT = grow(cutT); cutR = grow(cutR); cutS = grow(cutS);
      }
      cutE[2 * nCut] = dx / D; cutE[2 * nCut + 1] = dy / D;
      cutR[nCut] = w.rho; cutS[nCut] = w.side;
      cutT[nCut++] = w.apex;
    }
    const fade = Math.min(1, b.age / 0.6);
    const lw = Math.max(1, R * 0.12);
    const ringA = fade * (0.8 + 0.2 * b.seed);
    const c = b.color ?? [1, 1, 1];
    const c0 = c[0] * 255, c1 = c[1] * 255, c2 = c[2] * 255;
    /*
      A drop still drawn out by a merge is an ellipse, 1 + st its radius
      long along (ux, uy) and 1 / (1 + st) across, its area its radius's.
      Each pixel is taken into the drop's own frame and squeezed back onto
      the circle, and everything below (walls aside, which stay the pair's
      circles) is the round drop's arithmetic on that distance. The edge is
      measured in that squeezed distance, so the one-pixel antialiasing and
      the rim's line are 1 + st times wider at the oval's ends and narrower
      at its sides (1.41 and 0.71 for two of a size, fading as it rounds).
      Drawn in by the slider, as a passenger is: at a twentieth of Drops a
      merge is a twentieth of an oval, and moving the slider reshapes the
      ovals already there.
    */
    const st0 = b.sx !== undefined ? hypot(b.sx, b.sy ?? 0) : 0, st = amount * st0;
    const A = 1 + st, ux = st > 0 ? b.sx! / st0 : 1, uy = st > 0 ? (b.sy ?? 0) / st0 : 0;
    const ext = R * A + 1;
    const xa = Math.max(0, Math.floor(x0 - ext)), xb = Math.min(S - 1, Math.ceil(x0 + ext));
    const ya = Math.max(0, Math.floor(y0 - ext)), yb = Math.min(S - 1, Math.ceil(y0 + ext));
    const kS = 0.2 * R, invK = 1 / kS;
    for (let py = ya; py <= yb; py++) {
      const vy = py + 0.5 - y0;
      // Only the row's span of the disc, not the corners of its box.
      const span = Math.sqrt(Math.max(0, ext * ext - vy * vy));
      const pa = Math.max(xa, Math.floor(x0 - span)), pb = Math.min(xb, Math.ceil(x0 + span));
      for (let px = pa; px <= pb; px++) {
        const vx = px + 0.5 - x0;
        let d: number;
        if (st > 0) {
          const along = (vx * ux + vy * uy) / A, across = (vy * ux - vx * uy) * A;
          d = Math.sqrt(along * along + across * across);
        } else d = Math.sqrt(vx * vx + vy * vy);
        if (d > ext) continue;
        /*
          Two distances to the edge. `edge`, the hard least of the circle and
          every wall, decides who has the pixel, so the walls stay exact. The
          dome is built on `soft`, a smooth least (the polynomial smooth
          minimum, blended over a fifth of the radius): with the hard one the
          dome of a drop with walls was a cut gem, a ridge wherever two walls
          or a wall and the round edge met, and the lamp found every facet. A
          drop pressed into its neighbours is a pillow. The smooth least is
          never more than the hard one, so the dome is still nothing at a wall.
          It blends only the nearest two, which is where a crease is; blending
          every wall in turn cost twice the rings' whole canvas on this loop.
        */
        let edge = R - d, second = 1e9, wall = 1e9;
        for (let q = 0; q < nCut; q++) {
          const ex = cutE[2 * q], ey = cutE[2 * q + 1];
          let s: number;
          if (cutS[q] === 0) s = cutT[q] - (vx * ex + vy * ey);
          else {
            // The arc's centre lies on the line of centres, its radius back
            // from the apex toward the smaller drop.
            const along = cutT[q] - cutS[q] * cutR[q];
            const ax = vx - ex * along, ay = vy - ey * along;
            s = cutS[q] * (cutR[q] - Math.sqrt(ax * ax + ay * ay));
          }
          if (s < wall) wall = s;
          if (s < edge) { second = edge; edge = s; } else if (s < second) second = s;
        }
        const gap = second - edge;
        const hS = gap < kS ? (kS - gap) * invK : 0;
        const soft = edge - hS * hS * kS * 0.25;
        /*
          Coverage is antialiased against the round edge only, where a drop
          meets bare liquid. A wall is shared: the pixel on it is wholly one
          drop's or the other's, by which side its middle is on. Antialiased
          there too, each wall pixel was a little of both drops and neither,
          and the plate showed through as a thin line of whatever was under
          them, the wrong colour, down every contact.
        */
        const cov = wall > 0 ? Math.min(1, R - d + 0.5) : 0;
        const p = py * S + px;
        const o = (py * W + px) * 4, oc = o + S * 4;
        if (cov <= 0) {
          // Inside this drop's circle but past one of its walls: see below.
          if (wall <= 0 && d < R && !holes[p]) { holes[p] = 1; holeList[nHoles++] = p; }
          // The colour's halo, where nothing owns the pixel.
          if (own[p] === 0 && edge > -1) { out[oc] = c0; out[oc + 1] = c1; out[oc + 2] = c2; }
          continue;
        }
        const a = cov * fade;
        if (a <= own[p]) continue;
        own[p] = a;
        ids[p] = i + 1;
        const h = Math.max(0, Math.min(1, soft / R));
        const ring = Math.max(0, Math.min(1, lw - edge + 0.5)) * cov * ringA;
        out[o] = a * 255; out[o + 1] = ring * 255; out[o + 2] = a * h * 255;
        out[oc] = c0; out[oc + 1] = c1; out[oc + 2] = c2;
      }
    }
  }
  /*
    Holes. Each pair of drops meets along one wall, clamped to stay a third
    of a radius from either centre, and with the clamp on, the walls of three
    or four drops pressed together no longer meet in one point: a small drop
    squeezed between four big ones left a triangle past every wall that no
    drop claimed, the plate showing through the middle of the crowd, and
    `npm run drops` found a passenger drawn in one. A pixel inside some drop's
    circle that nobody owns takes its neighbour's, twice over, which closes
    the triangles (a pixel or two across) without moving any wall.

    Each pass reads its neighbours as they stood before it, as the GPU's
    (gpu/wgsl/beadMask.ts HOLES) must, all its pixels at once. This loop used
    to take a neighbour it had filled a moment before in the same pass, so a
    hole a pixel below another hole took its colour from the left on the CPU
    and from above on the GPU: on `npm run beadmask`'s drops field that was 13
    bytes of the 1024 × 512 mask more than 8 levels apart (up to 142), and
    once the real 2 mm gap (PLAN 38r-2) made the drops pancakes, whose rim
    bends the light over a pixel or two, those bytes moved 26 values of the
    plate drawn from it more than 4 levels (up to 72), past the line's 20.
    Read the pass before, the two masks are the same pixels (0 bytes past 8
    levels, and 1 plate value past 4, most 5, against 111123 with no beads). The fills are
    found first and written after, which needs no copy: a pixel a fill reads
    is owned, so no fill of this pass writes it.
  */
  for (let pass = 0; pass < 2; pass++) {
    let nFills = 0;
    for (let h = 0; h < nHoles; h++) {
      const p = holeList[h];
      if (ids[p] !== 0) continue;
      const x = p % S, y = (p - x) / S;
      const q = x + 1 < S && ids[p + 1] ? p + 1 : x > 0 && ids[p - 1] ? p - 1
        : y + 1 < S && ids[p + S] ? p + S : y > 0 && ids[p - S] ? p - S : -1;
      if (q < 0) continue;
      fills[2 * nFills] = p; fills[2 * nFills + 1] = q; nFills++;
    }
    for (let f = 0; f < nFills; f++) {
      const p = fills[2 * f], q = fills[2 * f + 1];
      const x = p % S, y = (p - x) / S;
      const o = (y * W + x) * 4, oq = ((q - (q % S)) / S * W + (q % S)) * 4;
      for (let c = 0; c < 3; c++) { out[o + c] = out[oq + c]; out[o + S * 4 + c] = out[oq + S * 4 + c]; }
      own[p] = own[q]; ids[p] = ids[q];
    }
  }
  // The drops they hold, each its own dome and rim standing inside its host,
  // drawn once every pixel has its owner.
  for (let i = 0; i < n; i++) {
    const b = beads[i];
    if (!Number.isFinite(cx[i]) || !Number.isFinite(cy[i]) || !Number.isFinite(cr[i])) continue;
    const x0 = cx[i], y0 = cy[i];
    const ringA = Math.min(1, b.age / 0.6) * (0.8 + 0.2 * b.seed);
    const inn = b.inner;
    if (inn && Number.isFinite(inn.dx) && Number.isFinite(inn.dy)) {
      // Dissolving: the passenger narrows to nothing over its life. Never
      // under a pixel and a quarter while it is held: at one pixel, a
      // passenger whose middle fell on a pixel's corner covered four
      // pixels by four-fifths each and was drawn as its host's colour
      // with a tint of its own (npm run drops found one, sixteen seconds in).
      const ix = x0 + inn.dx * k, iy = y0 + inn.dy * k;
      const iR = Math.max(1.25, inn.r * k * Math.sqrt(Math.max(0, 1 - inn.age / innerLife(inn.seed))));
      const ilw = Math.max(1, iR * 0.12);
      const ic = inn.color, i0 = ic[0] * 255, i1 = ic[1] * 255, i2 = ic[2] * 255;
      const iya = Math.max(0, Math.floor(iy - iR - 1)), iyb = Math.min(S - 1, Math.ceil(iy + iR + 1));
      const ixa = Math.max(0, Math.floor(ix - iR - 1)), ixb = Math.min(S - 1, Math.ceil(ix + iR + 1));
      for (let py = iya; py <= iyb; py++) for (let px = ixa; px <= ixb; px++) {
        const vx = px + 0.5 - ix, vy = py + 0.5 - iy;
        const edge = iR - Math.sqrt(vx * vx + vy * vy);
        const cov = Math.min(1, edge + 0.5);
        if (cov <= 0) continue;
        const p = py * S + px;
        const o = (py * W + px) * 4, oc = o + S * 4;
        // Only where the outer drop is: the inner never pokes through a wall.
        if (ids[p] !== i + 1 || out[o] === 0) continue;
        const h = Math.min(1, edge / iR);
        const w = cov * amount;
        const ring = Math.max(0, Math.min(1, ilw - edge + 0.5)) * w * ringA;
        out[o + 1] = Math.max(out[o + 1], ring * 255);
        const under = out[o + 2] / out[o];
        out[o + 2] = out[o] * (under + (h - under) * w);
        out[oc] = out[oc] + (i0 - out[oc]) * w; out[oc + 1] = out[oc + 1] + (i1 - out[oc + 1]) * w; out[oc + 2] = out[oc + 2] + (i2 - out[oc + 2]) * w;
      }
    }
  }
}

/**
 * How many oil beads the plate holds and how big each is, from the Beads
 * dial, and how much bigger the closeup makes them (PLAN 33g-2a).
 *
 * The count and the size scale are the ones the visualizer has always passed
 * to `BeadField.populate`: 60 + 360 beads and a scale of 0.8 + 0.4 at the
 * dial's two ends. What is new is the closeup's share. In the macro view
 * (`macroMode`) the camera frames a few beads at 3x to 6x, and each bead is
 * the lens that makes the picture read as glass and liquid with depth
 * (`dropCam`, the upside-down plate seen through a drop), but at the plate's
 * size most are a few pixels across, so the frame shows them as grain. The
 * owner asked for "a couple really cool macro 3d looking views": the beads
 * are the strongest cue the closeup has, so in the closeup they are laid
 * larger. The factor is a taste choice, named, and measured: a bead's drawn size is the
 * scale times a long-tailed draw, but the crowding step in `populate` turns
 * away the big ones where the patches are dense, so the mean radius of a
 * populated field grows by less than the scale does (a scale of 1.6 gave the
 * mean 1.35 times larger, on three seeds; 2.0 gives 1.5, about 2.3 times the
 * area, and still all of the count, where 3.0 starts to leave the plate
 * short of beads).
 *
 * The oil is the dial's, closeup or not (beadPopulation, below): laid larger,
 * the closeup's beads are fewer, a quarter of the count for the same oil.
 */
export const MACRO_BEAD_SCALE = 2.0;

/*
  The mean area, as r² in cells of a 192 grid at size scale 1, of a bead
  populate() draws: what one bead's worth of oil is, so a count can be turned
  into oil and back. The rings draw 80% at 0.45 + 2.6uv (u, v uniform: the
  mean of (uv)² is 1/9) and 20% at 1.8 + 3.4u² (the mean of u⁴ is 1/5); the
  drops draw a log-normal (median DROP_MEDIAN, σ DROP_SIGMA) kept between
  DROP_MIN and DROP_MAX, so its mean is summed here once over the kept range.
*/
const RING_MEAN_R2 = 0.8 * (0.45 ** 2 + 2 * 0.45 * 2.6 / 4 + 2.6 ** 2 / 9)
  + 0.2 * (1.8 ** 2 + 2 * 1.8 * 3.4 / 3 + 3.4 ** 2 / 5);
const DROP_MEAN_R2 = (() => {
  let w = 0, m = 0;
  for (let z = -6; z <= 6; z += 0.001) {
    const r = DROP_MEDIAN * Math.exp(DROP_SIGMA * z);
    if (r < DROP_MIN || r > DROP_MAX) continue;
    const p = Math.exp(-z * z / 2); w += p; m += p * r * r;
  }
  return m / w;
})();

/**
 * How much of the glass the oil covers with the Beads dial at full: a
 * twentieth. The dial is the amount of oil on the plate, and the field holds
 * the beads that much oil makes at the dial's size, so the count is the
 * cover over one bead's area: dial · BEAD_COVER · (plate area) / (π · mean r²
 * · scale²). Through zero, so a look with a touch of oil has a few beads,
 * where the old law, 60 + 360·dial, put 60 on the glass at the faintest
 * touch and 125 at the default 0.18 (2.6% of the glass under oil, laid as
 * many small rings), and in the closeup, where each bead is laid
 * MACRO_BEAD_SCALE times wider, the same 125: four times the oil. Now the
 * default holds 44, a look at 0.7 holds 112 where it held 312, and the
 * closeup the same oil in its larger beads, a quarter of the count.
 */
export const BEAD_COVER = 0.05;
const BEAD_FULL_COUNT = BEAD_COVER * 192 * 192 / (Math.PI * RING_MEAN_R2);

export function beadPopulation(beadAmt: number, macro?: boolean, out?: [number, number]): [number, number] {
  const s = (0.8 + 0.4 * beadAmt) * (macro ? MACRO_BEAD_SCALE : 1);
  const count = Math.round(BEAD_FULL_COUNT * Math.max(0, beadAmt) / (s * s));
  if (out) { out[0] = count; out[1] = s; return out; }
  return [count, s];
}
