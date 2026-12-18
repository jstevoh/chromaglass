/**
 * Trapped air between the plates.
 *
 * After the blob itself, the most recognisable thing in a projected liquid
 * show is the bubble. Between two glasses it is not a free soap bubble but a
 * pancake: a pocket of air spanning the gap, its rim a meniscus against the
 * liquid. That decides how it lives. It has no film of its own to drain and
 * burst, so nothing ends it on a clock (PLAN 38b): it arrives as volume (a
 * breath through the straw, air the music lets into the oil, a press that
 * traps some) and it leaves only by the open rim, by merging into another,
 * by a drop landing on it, or by its gas dissolving into the liquid, which at
 * the real rate takes years.
 *
 * The solver has no second phase, so bubbles live here as a small particle
 * list riding the velocity field, each with a stretch and a film, and the
 * renderer draws them as one air field (gpu/air.ts) the plate shader reads.
 *
 * Every rate below is the liquid's own: its viscosity from the look's
 * Thickness, its surface tension and its gas solubility from whether it is
 * water or oil (`liquid`), and the gap from the dish's rest gap (38r moves
 * that constant; nothing here types a gap in millimetres).
 */
import { stream, type Rng } from './rng';
import { DISH_METRES, DISH_REST_GAP, DISH_GAP_METRES, OPEN_RIM, carrierViscosity, thicknessViscosity } from './turntable';
import { plateSin } from './plateRock';
import { hypot } from './hypot';
import { liquidAtCell, type BubbleLiquid, type PouredLiquid, type SpeciesSnapshot } from './bubbleLiquid';

export { DISH_METRES, DISH_REST_GAP };

export interface Bubble {
  id: number;
  x: number;    // logical grid cells
  y: number;
  r: number;    // radius, cells (of the equivalent circle)
  /** How long it has been on the plate, seconds. Times nothing; a drop's front spares a pocket that has only just arrived. */
  age: number;
  /** Air still coming in, in r² (cells²): a released pocket inflates at a breath's rate rather than appearing whole. */
  inject: number;
  /** Stretch along a direction: (sx, sy) is axis × (long semi-axis / equivalent radius − 1); 0 is round. */
  sx: number;
  sy: number;
  /** The liquid film it leaves on the glass, as a fraction of the gap (Bretherton; see `step`). */
  film: number;
  /** Open to the air at the rim and emptying (see `step`). */
  venting?: boolean;
  /**
   * Fingering: how far the rim has broken into fingers (0 round, 1 the
   * fingers as long as the radius), how many there are, and where they sit.
   * Air pushed into liquid faster than the liquid can get out of its way
   * does not push a round front: the front breaks into fingers (Saffman and
   * Taylor), the thing a bubble blown through a straw between two plates
   * shows. Surface tension rounds it off again once the blowing stops.
   */
  fing: number;
  lobes: number;
  fph: number;
  /** Blown by hand through the straw (kept when the look has no bubbles of its own). */
  straw?: boolean;
  /** On the end of the straw this step: held there and growing. */
  held?: boolean;
}

export const MAX_BUBBLES = 128;

/**
 * The liquid round the air, at the defaults: light mineral oil, about 17
 * mPa·s and 30 mN/m against air. `liquid()` replaces both every frame from
 * the look (PLAN 38n); a check that builds a field by hand keeps these.
 */
export const LIQUID_MU = 0.017;
export const LIQUID_SIGMA = 0.030;

/**
 * Reynolds/Chesters film drainage geometry factor (R_film / h_crit)².
 * For contact film radius R_film ~ 0.1 mm and critical rupture thickness h_crit ~ 1.2 nm,
 * (R_film / h_crit)² ≈ 7200. Scaled by Chesters drainage coefficient ~1.0,
 * this dimensionless factor bridges viscous-capillary time (μ/σ)·R_e (~1 ms) to
 * macroscopic film drainage times (~4–8 s).
 *
 * Shortcut: The factor is tuned so a 3-cell bubble pair (Re ≈ 1.5 cells ≈ 1.56 mm)
 * coalesces in ~6.4 s.
 */
export const DRAINAGE_FILM_FACTOR = 7200;

/**
 * The two carrier liquids a look names (its Viscosity word, lib/turntable.ts
 * carrierViscosity): water for 'thin', a light mineral oil for 'thick'.
 * Density kg/m³, surface tension against air N/m, and the Ostwald
 * coefficient of air in it (dissolved gas per volume of liquid over gas per
 * volume of air at the same pressure): about 0.018 for air in water, about
 * 0.09 in a light hydrocarbon oil, which dissolves five times as much.
 */
export const WATER_AIR = { rho: 1000, sigma: 0.072, ostwald: 0.018 };
export const OIL_AIR = { rho: 860, sigma: 0.030, ostwald: 0.09 };

/** Air's diffusivity in water, m²/s; in a thicker liquid by Stokes–Einstein, D ∝ 1/μ. */
const D_AIR_WATER = 2e-9;
const MU_WATER = 1e-3;
const ATMOSPHERE = 101325;
const G = 9.81;

/*
  The Bubble Melt dial (PLAN 38b-2): how many times faster than nature air
  diffuses out of a pocket into the liquid. The owner asked for bubbles that
  melt away (2026-10-31), and the rule is that a dial scales a physical
  quantity past real without the law under it changing, so the dial is a
  factor on D in the Henry's-law shrink `step` already runs and nothing else:
  the small pockets still go first, each faster as its Laplace pressure
  climbs at the end, a thick oil still slower than water by Stokes–Einstein.

  Why a jump off zero and then decades. At 0 the rate is the real one, and
  the real one is nil on a show's clock: a 1 mm pocket in the default oil
  takes years. Even a fully degassed liquid, the most a real plate could do
  (the drive Δp/p₀ going from the Laplace pressure's 3e-4 to 1), is only
  about 3,000 times that, still days. So the dial's first step jumps to a
  million and its travel is five decades on a log scale, from very gentle
  to very extreme, as the owner asked every dial to run (2026-10-31). What
  a show has sets the ends: the music's and the straw's bubbles are born
  at two cells' radius or more (`spawn`), 2 mm at 192², the straw blows
  them to 8 mm, and the flow carries most of them to the rim in 5 to 30 s.
  At the first step (0.05, 1.8e6) a 2 mm pocket takes about 25 minutes, a
  slow thinning over a set; at 0.25 (1.8e7) about 2.5 minutes, the small
  ones going while they are still on the plate; at the middle (3e8) 9 s,
  4 mm in 45 s; at 0.75 (5.6e9) 2 mm in half a second and the straw's 8 mm
  in 11 s; at the top (1e11) even that one is gone in a fraction of a
  second and no bubble lives to be seen. Filmed on the owner's Mac
  (2026-10-31): the first mapping, 10^(6 + 3v), melted nothing visible
  below 0.9; the second, 10^(8 + 3v), went from a gradual melt at 0.25 to
  an empty plate at 0.9, all of it strong, with nothing gentle.
  Those times are at today's 6 mm gap; at 38r's 2 mm the Laplace pressure
  2σ/b triples and a millimetre pocket goes about a quarter sooner, by the
  same law. `npm run bubblephysics` holds the dial to these times.
*/
export const MELT_FLOOR = 1e6;
export const MELT_DECADES = 5;

/** The Bubble Melt dial (0–1) as the factor on air's diffusivity: 1 at 0, then 10^(6 + 5v). */
export function meltFactor(v: number | undefined): number {
  const x = Number.isFinite(v) ? Math.max(0, Math.min(1, v as number)) : 0;
  return x > 0 ? MELT_FLOOR * Math.pow(10, MELT_DECADES * x) : 1;
}

/**
 * A pancake's film (Park and Homsy 1984, Bretherton's law with the half gap
 * as the tube's radius): a pocket moving at capillary number Ca leaves a
 * film on each glass 1.337·Ca^⅔·(b/2) thick, and drags on it, so it runs
 * ahead of the liquid by 2/(1 + 2.26·Ca^⅔) rather than Taylor and Saffman's
 * film-free 2 (PLAN 38n).
 */
const FILM_COEF = 0.6685;
const FILM_DRAG = 2.26;

/**
 * The film's range in the packed byte, as a fraction of the gap: from Ca
 * 1e-6 (a pocket all but still) to Ca 1e-2 (one carried by a hard push), a
 * log scale over the two and two-thirds decades between.
 */
const FILM_LO = FILM_COEF * 1e-4;
const FILM_DECADES = Math.log10(Math.pow(1e-2, 2 / 3) / 1e-4);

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

/** Eight directions round a pocket, for the ring its drift reads the liquid on (step). */
const RING_COS = Array.from({ length: 8 }, (_, k) => Math.cos((k * Math.PI) / 4));
const RING_SIN = Array.from({ length: 8 }, (_, k) => Math.sin((k * Math.PI) / 4));
/** The strain's four taps about a pocket, in units of its reach h: right, left, down, up. */
const STRAIN_DX = [1, -1, 0, 0];
const STRAIN_DY = [0, 0, 1, -1];

/** Solver velocity units → cells per second: one step moves v·dt·(N−2) cells at 60 steps/s. */
const CELLS_PER_UNIT = 0.05 * 190 * 60;

/**
 * How many fingers the front of a bubble blown from a point between two
 * plates breaks into: Paterson's fastest-growing mode, √((1 + 12 Ca R²/b²)/3),
 * for the front's capillary number `Ca` and its radius over the gap
 * (`blow` has the story). Under two the bubble stays round.
 */
export const strawFingers = (Ca: number, radiusOverGap: number): number =>
  Math.sqrt((1 + 12 * Math.max(0, Ca) * radiusOverGap * radiusOverGap) / 3);

export interface BubbleEvent {
  kind: 'pop' | 'merge' | 'split';
  x: number;
  y: number;
  r: number;
}

/** Long semi-axis over equivalent radius, minus one, for a deformation D = (L − B)/(L + B). */
function stretchOf(D: number): number {
  const d = Math.min(0.95, Math.max(0, D));
  return Math.sqrt((1 + d) / (1 - d)) - 1;
}

export class BubbleField {
  readonly bubbles: Bubble[] = [];
  /** x/N, y/N, r/N, opacity — the shader's position block. */
  readonly packed = new Float32Array(MAX_BUBBLES * 4);
  /** sx, sy, and two zeros where a wobble was (a pocket in oil is overdamped) — the shape block. */
  readonly packedShape = new Float32Array(MAX_BUBBLES * 4);
  /** fingering, finger count, finger phase, film (0-1, log of its thickness) — the air splat's shape block. */
  readonly packedFinger = new Float32Array(MAX_BUBBLES * 4);
  /** The bubble on the end of the straw, while there is one. */
  private strawBubble: Bubble | null = null;
  /** Things that happened this step, for the show to react to (the liquid closing into a pocket that left). */
  readonly events: BubbleEvent[] = [];
  private nextId = 1;

  /** The liquid's dynamic viscosity μ, Pa·s. */
  liquidMu = LIQUID_MU;
  /** Its surface tension σ against air, N/m. */
  liquidSigma = LIQUID_SIGMA;
  /** Its density, kg/m³ (the buoyant drift). */
  liquidRho = OIL_AIR.rho;
  /** Air's Ostwald coefficient in it (how fast a pocket dissolves). */
  liquidOstwald = OIL_AIR.ostwald;
  /** The gap between the glasses, metres: the dish's rest gap. */
  gapMetres = DISH_GAP_METRES;
  /** The gap at which current bubble radii were computed, so changing `gapMetres` conserves V = πr²b. */
  private areaGap = DISH_GAP_METRES;
  /**
   * How many times the real rate air dissolves into the liquid. 1 is real,
   * and real is effectively never on a show's clock (see `step`); a dial
   * may scale it past nature, as the owner's rule allows, without the law
   * underneath changing: the Bubble Melt dial, by `meltFactor` (PLAN 38b-2).
   */
  dissolve = 1;

  /**
   * Film drainage contact time (seconds) between touching bubble pairs (PLAN 18i).
   * Key: min(id1, id2) * 2^26 + max(id1, id2) to avoid string allocation.
   */
  private readonly contactDrain = new Map<number, number>();
  private readonly touchingNow = new Set<number>();
  /** The bubbles on the end of the straw this step (kept, not made each step). */
  private readonly heldNow = new Set<Bubble>();
  private snap: SpeciesSnapshot | null = null;
  private poured: PouredLiquid | null = null;
  private readonly plateL: BubbleLiquid = { mu: 0, sigma: 0, rho: 0 };
  private readonly sampleL: BubbleLiquid = { mu: 0, sigma: 0, rho: 0 };
  private readonly hereA: BubbleLiquid = { mu: 0, sigma: 0, rho: 0 };
  private readonly hereC: BubbleLiquid = { mu: 0, sigma: 0, rho: 0 };
  /** Reused (vx, vy) pair handed to the velocity sampler so each tap allocates no tuple. */
  private readonly velScratch: [number, number] = [0, 0];
  /** The strain's four taps, (ux, uy) each, in `step`: (+h, 0), (−h, 0), (0, +h), (0, −h). */
  private readonly strainScratch = new Float64Array(8);

  /**
   * Hand the field a downsampled species snapshot and the last-poured
   * bottle's `{sigma, rho}` in SI (`null` drops it, PLAN 33f).
   */
  species(snap: SpeciesSnapshot | null, poured: PouredLiquid | null = null): void {
    this.snap = snap;
    this.poured = snap ? poured : null;
  }

  /**
   * Sample the liquid around pocket `b` on the same eight-point ring
   * (`b.r + 1.5`) that `step()` samples the flow velocity on, into `out`.
   * When no snapshot is set or none of the ring taps hits poured liquid,
   * `out` holds the plate's own `{mu, sigma, rho}` to the bit.
   */
  private ringAt(b: Bubble, out: BubbleLiquid): BubbleLiquid {
    const pMu = this.liquidMu, pSigma = this.liquidSigma, pRho = this.liquidRho;
    out.mu = pMu; out.sigma = pSigma; out.rho = pRho;
    if (!this.snap || !this.poured) return out;
    const plate = this.plateL, sample = this.sampleL;
    plate.mu = pMu; plate.sigma = pSigma; plate.rho = pRho;
    const ring = b.r + 1.5;
    let mu = 0, sigma = 0, rho = 0, any = false;
    for (let k = 0; k < 8; k++) {
      liquidAtCell(plate, this.snap, b.x + ring * RING_COS[k], b.y + ring * RING_SIN[k], this.grid, this.poured, sample);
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

  /**
   * `rng` decides every size, scatter and finger: the show's
   * `plate.bubbles` stream unless a check hands in its own. A stream of its
   * own rather than a share of one, so a bubble that learns to draw one more
   * number cannot move where the beads land (lib/rng.ts, `npm run seed`).
   */
  constructor(private readonly grid: number, private readonly rng: Rng = stream('plate.bubbles')) {}

  /**
   * The look's liquid. With Thin Gap on (every look) its viscosity is the
   * Thickness dial's, on the same log scale from water to glycerine the
   * thin-gap solver drags with; off, the Viscosity word's. The word also
   * says whether the carrier is water ('thin') or oil, which sets the
   * surface tension and how much air it dissolves. Bubble Melt scales how
   * fast that air leaves it.
   */
  liquid(s: { thinGap?: number; gapThickness?: number; viscosity?: string; bubbleMelt?: number }): void {
    this.dissolve = meltFactor(s.bubbleMelt);
    const c = s.viscosity === 'thin' ? WATER_AIR : OIL_AIR;
    this.liquidRho = c.rho;
    this.liquidSigma = c.sigma;
    this.liquidOstwald = c.ostwald;
    // 0.45 is the default Thickness (types.ts), a light mineral oil.
    const nu = (s.thinGap ?? 1) > 0 ? thicknessViscosity(Number.isFinite(s.gapThickness) ? s.gapThickness! : 0.45) : carrierViscosity(s.viscosity);
    this.liquidMu = c.rho * nu;
  }

  clear(): void {
    this.bubbles.length = 0;
    this.events.length = 0;
    this.strawBubble = null;
    this.contactDrain.clear();
    this.touchingNow.clear();
    this.snap = null;
    this.poured = null;
    this.areaGap = Math.max(1e-6, this.gapMetres);
    this.nextId = 1;
  }

  snapshot() {
    return {
      bubbles: this.bubbles.map((b) => ({ ...b })),
      nextId: this.nextId,
      areaGap: this.areaGap,
      gapMetres: this.gapMetres,
      liquidMu: this.liquidMu,
      liquidSigma: this.liquidSigma,
      liquidRho: this.liquidRho,
      liquidOstwald: this.liquidOstwald,
      dissolve: this.dissolve,
    };
  }

  restore(s: ReturnType<BubbleField['snapshot']>): void {
    this.bubbles.length = 0;
    for (const b of s.bubbles) this.bubbles.push({ ...b });
    this.events.length = 0;
    this.strawBubble = null;
    this.contactDrain.clear();
    this.touchingNow.clear();
    this.nextId = s.nextId;
    this.areaGap = s.areaGap;
    this.gapMetres = s.gapMetres;
    this.liquidMu = s.liquidMu;
    this.liquidSigma = s.liquidSigma;
    this.liquidRho = s.liquidRho;
    this.liquidOstwald = s.liquidOstwald;
    this.dissolve = s.dissolve;
  }

  /**
   * Let the look's own bubbles go and keep the ones blown by hand: a look
   * with no bubbles of its own still keeps what the straw put there.
   */
  clearLooks(): void {
    for (let i = this.bubbles.length - 1; i >= 0; i--) if (!this.bubbles[i].straw) this.bubbles.splice(i, 1);
    this.contactDrain.clear();
    this.touchingNow.clear();
  }

  /** Whether any bubble on the plate was blown by hand. */
  get anyBlown(): boolean { return this.bubbles.some((b) => b.straw); }

  /** The film a front moving at `cellsPerSecond` lays on the glass, as a fraction of the gap. */
  private filmAt(cellsPerSecond: number, mu = this.liquidMu, sigma = this.liquidSigma): number {
    const Ca = (mu * Math.abs(cellsPerSecond) * (DISH_METRES / this.grid)) / sigma;
    return FILM_COEF * Math.cbrt(Ca * Ca);
  }

  /**
   * Keep every pocket's volume V = π r² b when the live gap `this.gapMetres`
   * changes (A = V / b, PLAN 15g-19).
   */
  private syncGap(): void {
    const gap = Math.max(1e-6, this.gapMetres);
    if (gap === this.areaGap) return;
    const scale = this.areaGap / gap;
    const rScale = Math.sqrt(scale);
    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i];
      b.r *= rScale;
      b.inject *= scale;
    }
    this.areaGap = gap;
  }

  /** A steady breath's volume, as r² a second (cells²) in the live gap: fills a seventh-of-the-plate disc at the rest gap in 3.5 s. */
  private get breath(): number {
    const rRef = this.grid * 0.07;
    return ((rRef * rRef) / 3.5) * (DISH_GAP_METRES / Math.max(1e-6, this.gapMetres));
  }

  private make(x: number, y: number, r: number): Bubble {
    return {
      id: this.nextId++,
      x, y, r, age: 0, inject: 0,
      sx: 0, sy: 0, film: 0,
      fing: 0, lobes: 8 + this.rng.int(7), fph: this.rng.angle(),
    };
  }

  /**
   * Onto the list, if the air field has room. Only the straw's own pocket
   * is put on a full plate, by retiring the oldest: the field holds 128
   * discs, a GPU buffer's size and not a property of air, and a breath
   * should always show.
   */
  private push(b: Bubble, force = false): boolean {
    if (this.bubbles.length >= MAX_BUBBLES) {
      if (!force) return false;
      let oldest = 0;
      for (let k = 1; k < this.bubbles.length; k++) if (this.bubbles[k].age > this.bubbles[oldest].age) oldest = k;
      this.bubbles.splice(oldest, 1);
    }
    this.bubbles.push(b);
    return true;
  }

  /** One half of `b` torn along its axis, centred (dx, dy) from it: half its air, all else its own. */
  private half(b: Bubble, dx: number, dy: number): Bubble {
    const nb = this.make(b.x + dx, b.y + dy, b.r / Math.SQRT2);
    nb.film = b.film;
    nb.age = b.age;
    nb.inject = b.inject / 2;
    nb.venting = b.venting;
    nb.straw = b.straw;
    return nb;
  }

  /** Let `count` pockets of air in at (x, y), scattered within `spread` cells. Each inflates at a breath's rate. */
  spawn(x: number, y: number, r: number, count = 1, spread = 0): void {
    this.syncGap();
    const N = this.grid;
    for (let i = 0; i < count; i++) {
      /*
        Air on a plate does not arrive at one size. Every bubble came out
        within ±35% of the size asked for, which read as a sheet of identical
        rings (reported: "all basically the same size and take over the
        visualization"). Sizes in a real froth run heavy-tailed: many small,
        a few large. u³ puts two in three under 0.6 of the asked size and one
        in twenty past 1.7.
      */
      const u = this.rng.float();
      // Not under two cells: the air field is a grid, and a bubble smaller
      // than a cell cut a square hole in the dye rather than a round one.
      const size = Math.max(2, r * (0.3 + 2.1 * u * u * u));
      /*
        And they leave the liquid showing. Past a sixth of the plate under
        air the look is the bubbles rather than the liquid they sit in, so a
        spawn that would take it further is skipped (a blow through the
        straw is not a spawn and is not held to it). The air still to come
        counts: it is on its way.
      */
      let under = 0;
      for (const b of this.bubbles) under += b.r * b.r + b.inject;
      if (Math.PI * (under + size * size) > N * N * 0.16) return;
      const a = this.rng.angle();
      const d = this.rng.float() * spread;
      const b = this.make(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.5);
      /*
        It comes in as volume, at the rate a steady breath does, so a pocket
        swells from a point in a fifth of a second rather than appearing whole
        or fading in like a sprite (it faded in over 0.35 s). Its film is the
        one its own front lays down as it grows (`filmAt`).
      */
      b.inject = size * size - b.r * b.r;
      b.film = this.filmAt(this.breath / (2 * size));
      if (!this.push(b)) return;
    }
  }

  /**
   * Air blown through a straw held still at (x, y): one bubble on the end of
   * it, growing while the blowing goes on.
   *
   * Its volume grows at a steady rate, so its area A = V / b in the live gap
   * b grows at a steady rate without an artificial radius clip: it swells
   * fast at first and slows as it gets big, and vents only if it reaches the
   * open rim. Let go, it stays where it is; blow again beside it and there is
   * a second.
   *
   * It is round, and it sheds nothing (PLAN.md 15g-12). It used to break
   * into six to eighteen fingers while it grew and throw a ring of small
   * bubbles off its rim, five a second, which the owner reported as
   * "flower like things around the floating bubbles" (2026-11-13, Foam
   * Cells; filmed on a Mac, a held Blow left a big bubble ringed by small
   * ones with pale patches beside them). Neither was this plate's physics.
   * The fingers are Saffman and Taylor's: air driven into a liquid between
   * two plates breaks its front into the number of fingers Paterson found
   * for a bubble blown from a point, n = √((1 + 12 Ca R²/b²)/3), with Ca =
   * μU/σ the front's capillary number and b the gap (Paterson, J. Fluid
   * Mech. 113, 1981). The count that was drawn put a gap of 0.095 mm into
   * that, a twenty-first of the plate's 2 mm, chosen so six to eighteen
   * lobes would show, and its own comment said so: at the real gap the
   * count is under one. A bubble 3 mm across growing at 9 mm/s in the
   * default oil (μ 0.017 Pa·s, σ 0.03 N/m) has Ca 0.005 and n = 0.6; at
   * 13 mm and 2 mm/s, n = 0.7. Under two there is no finger to draw: mode
   * one is the bubble moving over, not a lobe. So the count is Paterson's at
   * the plate's own gap and this liquid's own viscosity, and the rim
   * fingers only where that reaches two, which takes a liquid some sixty
   * times as thick as the default or a breath as much faster. And the ring
   * of small bubbles was drawn, not shed by anything: a front that does not
   * finger pinches nothing off.
   *
   * `strength` is the breath's volume a second against a steady breath's
   * (lib/breath.ts, strawFlow: the Amount, which is the breath's speed). It
   * had a floor of 0.05, which held every Amount under about a fifth (the
   * hands passed the Amount squared) at the same breath (PLAN.md QA-20).
   */
  blow(x: number, y: number, dt: number, strength = 1): void {
    const N = this.grid;
    this.syncGap();
    const gap = this.areaGap;
    let b = this.strawBubble;
    if (b && (!this.bubbles.includes(b) || hypot(b.x - x, b.y - y) > b.r + 3)) {
      // Gone, or the straw has moved off it: the next breath is a new bubble.
      b = this.strawBubble = null;
    }
    if (!b) {
      b = this.make(x, y, Math.max(1, N * 0.008));
      b.straw = true;
      this.push(b, true);
      this.strawBubble = b;
    }
    const rRef = N * 0.07;
    // Steady breath volume rate (at rest gap DISH_GAP_METRES, fills rRef in 3.5 s), divided by live gap b (PLAN 15g-19).
    const rate = Math.max(0, strength || 0) * ((Math.PI * rRef * rRef) / 3.5) * (DISH_GAP_METRES / gap);   // cells² a second
    const r0 = b.r;
    if (rate > 0 && dt > 0) b.r = Math.sqrt(b.r * b.r + (rate * dt) / Math.PI);
    const speed = (b.r - r0) / Math.max(dt, 1e-4);                       // cells a second
    // The film under it is the one its growing rim lays down.
    if (speed > 0) b.film = this.filmAt(speed);
    // Paterson's count at the plate's own gap (above): fingers only from two up, as long as the growth is fast.
    const uMps = Math.max(0, speed) * (DISH_METRES / N);
    const Ca = (this.liquidMu * uMps) / this.liquidSigma;
    const rOverB = (b.r * (DISH_METRES / N)) / this.gapMetres;
    const fingers = strawFingers(Ca, rOverB);
    const want = fingers >= 2 ? Math.min(1, speed / (N * 0.03)) * 0.55 : 0;
    b.fing += (want - b.fing) * (1 - Math.exp(-dt / 0.25));
    if (fingers >= 2) b.lobes = Math.min(18, Math.round(fingers));
    // Held at the straw.
    const k = Math.min(1, dt * 8);
    b.x += (x - b.x) * k; b.y += (y - b.y) * k;
    b.held = true;
  }

  /**
   * Liquid landed on the plate at (x, y), reaching `r` cells: a pocket it
   * lands on is taken by it, the liquid closing where the air was (the
   * engulfing PLAN 38b keeps). Nothing else.
   *
   * This was `disturb`, which also kicked every bubble within three times
   * the reach outward along "the spreading front" (40 cells/s for air, 22
   * for dye), a velocity of the bubble's own that decayed over a fifth of a
   * second, and a blow or a press shoved them the same way. But a pocket
   * between two glasses has nothing to push it but the liquid round it: a
   * drop's spreading front moves the bubbles because it moves the liquid,
   * and the solver already carries that (a drop brings volume on a thin gap,
   * a blow is wind on the surface, a press closes the gap). The kick moved
   * a bubble that the liquid round it left where it was, which is the hand
   * reaching through the glass (PLAN 15g-17). Now a pocket moves only in
   * `step`, with the flow, the tilt and a press.
   */
  engulf(x: number, y: number, r: number): void {
    const bs = this.bubbles;
    for (let i = bs.length - 1; i >= 0; i--) {
      const b = bs[i];
      if (b.age <= 0.3 || hypot(b.x - x, b.y - y) >= r + b.r * 0.6) continue;
      // No spray of daughters: that was a free soap film's rim retracting
      // (Culick), and a pocket between glasses has no film to retract.
      this.events.push({ kind: 'pop', x: b.x, y: b.y, r: b.r });
      bs.splice(i, 1);
    }
  }

  /**
   * Advance by `dt` seconds. `velocity` samples the solver field in its own
   * units into `out` (or returns a pair, for older callers); `tiltX/Y` is the
   * plate's hold tilt (air climbs against it).
   */
  step(dt: number, velocity: (x: number, y: number, out: [number, number]) => readonly [number, number] | void, tiltX: number, tiltY: number): void {
    this.syncGap();
    const N = this.grid;
    const bs = this.bubbles;
    const m = DISH_METRES / N;            // metres a cell
    const gap = this.areaGap;
    this.events.length = 0;

    /*
      Buoyancy on a tilted plate: the air is pushed up the slope by Δρ·g·sinθ
      and the liquid lets it through at Darcy's b²/12μ, so a pocket climbs at
      Δρ·g·sinθ·b²/(12μ) (PLAN 38n), in the liquid's own viscosity and the
      real gap. It was −tilt·900 cells a second for every liquid and size.
    */
    const sinX = plateSin(tiltX, 0), sinY = plateSin(tiltY, 0);
    const rimR = OPEN_RIM * N, cx0 = N / 2, cy0 = N / 2;
    const breath = this.breath;
    const v = this.velScratch;

    // The bubbles on the end of the straw this step: held where it is, so
    // nothing below moves them (a satellite pressed against one, a merge).
    const heldNow = this.heldNow;
    heldNow.clear();
    for (let i = 0; i < bs.length; i++) if (bs[i].held) heldNow.add(bs[i]);
    for (let i = bs.length - 1; i >= 0; i--) {
      const b = bs[i];
      // A bubble on the end of the straw is held there; one let go rounds off.
      if (!b.held) b.fing *= Math.exp(-dt / 1.2);
      b.age += dt;
      if (b.inject > 0) {
        const add = Math.min(b.inject, breath * dt);
        b.r = Math.sqrt(b.r * b.r + add);
        b.inject -= add;
      }
      if (b.held) { b.held = false; continue; }
      const lq = this.ringAt(b, this.hereA);
      const mu = lq.mu, sigma = lq.sigma;
      const climb = (lq.rho * G * gap * gap) / (12 * mu) / m;
      // Air's diffusivity in this liquid, and how far a pocket's depleted shell reaches (the plate).
      const D = D_AIR_WATER * (MU_WATER / mu);
      /*
        The liquid's own speed where the pocket is, read on a ring just
        outside its rim, not at its middle (PLAN 15g-8d). The thin solve
        now gives the air no mobility, so the liquid goes round a pocket
        and the solver's velocity inside one is nothing; at its middle it
        would read a still pocket in any flow. Outside it the flow is the
        far flow U plus the pocket's own disturbance, which round a disc in
        Hele-Shaw flow is a dipole, cos 2θ/r² in each component: its mean on
        any circle round the pocket is zero, so the ring's mean is U, the
        speed Taylor and Saffman's 2U is twice. Eight points, a cell and a
        half past the rim, so none lands in the rim's soft edge.
      */
      /*
        Taylor and Saffman: a pocket of inviscid air spanning the gap runs at
        twice the depth-mean liquid speed, slowed by the drag of the film it
        leaves on each glass (FILM_DRAG). It was 1.5 for 2, tuned so the
        bubbles kept the show's pace; the real 2 is the law here (PLAN 38n).
      */
      /*
        Nothing shakes a pocket (PLAN 38u-13). Until 2026-11-13 the treble
        did: two random draws a step, up to 1.2 cells a second at full
        treble, called "acoustic agitation". A pocket of air a few
        millimetres across, pressed between two glasses, has no thermal
        wander to speak of (Pe over 1e6), and the sound in a room moves the
        liquid round it by nanometres. Measured before it went: a pocket in
        still liquid at full treble jumped up to 0.02 cells a step (half a
        pixel a frame in a 6x closeup, a shimmer) and ended 0.083 cells
        from where it began after two seconds, the dice's way; 0 now. It
        moves with the flow, up the tilt and off a press, and with nothing
        else.
      */
      /*
        Carried in steps of at most a cell (PLAN 19ak-38d). The pocket's speed
        was read once where it stood and held for the whole step, and a step
        is 1/30 s: a pocket released on a kick sits on the drop the music
        has just laid, whose liquid spreads out from it fast and slows as
        it goes (a source's flow falls as 1/r), and held at the speed it had
        at the drop it jumped 15 to 60 cells in one step, a third of the
        dish, from 30 cells out straight past the rim, where it vented. On
        the Air (`npm run kickbubbles`, two runs, 12-06) the young music
        bubbles moved at a median 190 to 420 cells a second, and half of
        those that went were vents from a single step's jump: none were left
        on the plate at the end of the minute. A pocket follows the liquid
        round it, so it is read again every cell it travels, which is an
        honest integration of its path and changes nothing for a pocket
        that moves under a cell a step (all of them, at the speeds a calm
        plate has). Capped at 32 pieces a step, the rest at the last speed.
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
        const vMag = hypot(vx, vy) * CELLS_PER_UNIT;
        const Ca = (mu * vMag * m) / sigma;
        const speedRatio = 2 / (1 + FILM_DRAG * Math.cbrt(Ca * Ca));
        dx = vx * CELLS_PER_UNIT * speedRatio - sinX * climb;
        dy = vy * CELLS_PER_UNIT * speedRatio - sinY * climb;
        const fast = hypot(dx, dy);
        const h = piece === 31 || fast * left <= 1 ? left : 1 / fast;
        b.x += dx * h;
        b.y += dy * h;
        left -= h;
      }
      const speed = hypot(dx, dy);
      const R = b.r * m;

      /*
        Its film: a moving pocket lays a fresh one, Bretherton's thickness for
        its own speed, over the glass it crosses, so the film under it turns
        over as fast as it sweeps its own width; a still one keeps the film it
        was last laid on. The plate draws the pocket's colour from this rather
        than from a random number and a clock (PLAN 38n).
      */
      const filmT = this.filmAt(speed, mu, sigma);
      b.film += (filmT - b.film) * (1 - Math.exp(-dt * speed / Math.max(1, 2 * b.r)));

      /*
        Its shape: strain in the flow stretches it and its rim pulls it back.
        A pancake's n = 2 mode relaxes at τ₂ = 2μR³/(b²σ) (Paterson 1981):
        in the default oil, 0.04 ms at 1 mm, 4.5 ms at 5 mm and a tenth of a
        second for a pocket the straw blew at today's 6 mm gap (nine times
        those at 2 mm), so small ones are round whatever the flow does and
        big ones stay long. Held in a strain rate ε it settles at a
        deformation 2ε·τ₂ along the stretching axis: round an inviscid
        pancake the outer potential is (ε/2)(r² − R⁴/r²)cos 2θ, so its rim
        is pushed out at 2εR·cos 2θ, the same 2 as in its 2U drift. It was a
        stretch of 0.2 per cell/s of drift relaxing at 1.4 s for every size;
        drift alone does not deform a pocket (a circle translates as a
        circle in Hele-Shaw flow), strain does.
      */
      const tau2 = (2 * mu * R * R * R) / (gap * gap * sigma);
      // Under a millisecond it is round at any strain the plate makes (a few
      // a second): the four samples of the strain are spent only on big ones.
      let eps = 0, half = 0, exy = 0;
      if (tau2 > 1e-3) {
        // Twice the radius out, where the pocket's own disturbance of a
        // strain (R⁴/r³) is an eighth of what it is at the rim (PLAN 15g-8d).
        const h = Math.max(1, 2 * b.r);
        /*
          One call site for the four taps, in a loop, not four calls (PLAN
          46j). The step is long enough that V8 spends its inlining budget
          before the fourth or fifth site of the same callback: measured
          2026-12-17 with --trace-turbo-inlining, the sampler was inlined at
          the ring's site and not at these four, and a call that is not
          inlined boxes each double it is handed: 183 B a bubble a step once
          Math.hypot was gone, 145 with the taps at one site (a field of twelve
          on a swirl, warm, least of three windows). The taps land in a scratch
          and the strain below reads them in the same order as before, so the
          numbers are the same bit for bit.
        */
        const u = this.strainScratch;
        for (let k = 0; k < 4; k++) {
          const res = velocity(b.x + h * STRAIN_DX[k], b.y + h * STRAIN_DY[k], v);
          u[2 * k] = res ? res[0] : v[0];
          u[2 * k + 1] = res ? res[1] : v[1];
        }
        const ux1 = u[0], uy1 = u[1], ux0 = u[2], uy0 = u[3], ux3 = u[4], uy3 = u[5], ux2 = u[6], uy2 = u[7];
        const k2h = CELLS_PER_UNIT / (2 * h);
        half = 0.5 * ((ux1 - ux0) - (uy3 - uy2)) * k2h;
        exy = 0.5 * ((ux3 - ux2) + (uy1 - uy0)) * k2h;
        eps = hypot(half, exy);                         // principal strain rate, 1/s
      }
      const D0 = 2 * eps * tau2;
      let tx = 0, ty = 0;
      if (eps > 1e-9) {
        const th = 0.5 * Math.atan2(exy, half);
        const s = stretchOf(D0);
        tx = Math.cos(th) * s; ty = Math.sin(th) * s;
        // An ellipse is the same either way along its axis: relax toward the nearer.
        if (tx * b.sx + ty * b.sy < 0) { tx = -tx; ty = -ty; }
      }
      const kRelax = 1 - Math.exp(-dt / Math.max(1e-6, tau2));
      b.sx += (tx - b.sx) * kRelax;
      b.sy += (ty - b.sy) * kRelax;

      /*
        Dissolving. The air in a pocket is above atmospheric by its Laplace
        pressure σ(2/b + 1/R), so it dissolves into liquid that is saturated
        at the atmosphere (it is open to it at the rim) at Henry's law's
        rate, through a shell that reaches across the plate: a pancake loses
        area at 2π·D·L·(Δp/p₀)/ln(R_plate/R). With air's D in the oil
        (Stokes–Einstein from water's 2e-9 m²/s) and L its Ostwald
        coefficient, a 3 mm pocket in the default oil takes centuries. That is
        the real answer: between glasses a pocket does not melt away on a
        show's clock. It was ripened away by its neighbours at about a
        million times that rate. `dissolve` scales D past nature.
      */
      const dp = sigma * (2 / gap + 1 / Math.max(R, 1e-5)) / ATMOSPHERE;
      const dA = (2 * Math.PI * D * this.liquidOstwald * dp * this.dissolve) / Math.max(1, Math.log((DISH_METRES / 2) / Math.max(R, 1e-5)));
      b.r = Math.sqrt(Math.max(0, b.r * b.r - (dA / (Math.PI * m * m)) * dt));

      /*
        Leaving at the rim. The dish's rim is open (OPEN_RIM, 18g-1): a pocket
        whose edge reaches it opens to the air, and the liquid pressed in
        by the meniscus's 2σ/b closes it from behind, through the gap's
        b²/12μ, its edge moving at bσ/(6μR). So its area falls at a steady
        π·bσ/(3μ): a millimetre pocket is gone inside a frame, the biggest
        the straw blows in under a tenth of a second at a 6 mm gap and a
        fifth at 2 mm. It used to pop where its disc
        touched the square around the dish.
      */
      if (!b.venting && hypot(b.x - cx0, b.y - cy0) + b.r >= rimR) {
        b.venting = true;
        this.events.push({ kind: 'pop', x: b.x, y: b.y, r: b.r });
      }
      if (b.venting) b.r = Math.sqrt(Math.max(0, b.r * b.r - ((gap * sigma) / (3 * mu)) / (m * m) * dt));
      if (b.r < 0.3 && b.inject <= 0) { bs.splice(i, 1); continue; }

      /*
        Breaking up: held at a strain that would stretch it past SPLIT_D, and
        stretched there, it tears in two equal halves of its area, side by
        side along the axis. It was a 0.3-a-second dice roll on any bubble
        over five cells stretched past 0.36, the halves flung apart.
      */
      const sMag = hypot(b.sx, b.sy);
      if (D0 >= SPLIT_D && sMag >= 0.9 * stretchOf(SPLIT_D) && bs.length < MAX_BUBBLES) {
        const ux = b.sx / sMag, uy = b.sy / sMag;
        const r2 = b.r / Math.SQRT2;
        this.events.push({ kind: 'split', x: b.x, y: b.y, r: b.r });
        bs.splice(i, 1, this.half(b, ux * r2, uy * r2), this.half(b, -ux * r2, -uy * r2));
      }
    }

    /*
      Merging. Two pockets pressed together drain the liquid film between
      them (Reynolds), in a time that grows with their reduced radius and
      μ/σ; once it ruptures, the neck between them grows at σ/μ (Yokota and
      Okumura), a couple of metres a second, so inside the step. What is
      left to see is the one pocket the two made, as long as the pair was
      end to end, rounding off at its own τ₂ (above): a big one stays long a
      while, a small one is round by the next frame. It was one disc at once
      with a fixed 0.18 stretch.
    */
    this.touchingNow.clear();
    for (let i = 0; i < bs.length; i++) {
      for (let j = bs.length - 1; j > i; j--) {
        const a = bs[i], c = bs[j];
        const ddx = a.x - c.x, ddy = a.y - c.y;
        const dist = hypot(ddx, ddy);
        if (dist >= a.r + c.r + CONTACT || a.inject > 0 || c.inject > 0) continue;
        const key = Math.min(a.id, c.id) * (2 ** 26) + Math.max(a.id, c.id);
        this.touchingNow.add(key);
        const Re = (a.r * c.r) / (a.r + c.r);
        const la = this.ringAt(a, this.hereA), lc = this.ringAt(c, this.hereC);
        const vc = la.mu === lc.mu && la.sigma === lc.sigma ? la.mu / la.sigma : 0.5 * (la.mu / la.sigma + lc.mu / lc.sigma);
        // Stefan-Reynolds thin-film drainage: t_drain = DRAINAGE_FILM_FACTOR * (μ / σ) * Re_metres.
        const tDrain = DRAINAGE_FILM_FACTOR * vc * Re * m;
        const contact = (this.contactDrain.get(key) ?? 0) + dt;
        this.contactDrain.set(key, contact);
        if (contact < tDrain) continue;
        this.contactDrain.delete(key);
        const wa = a.r * a.r, wc = c.r * c.r;
        // Merged into the one on the straw, it stays on the straw.
        const pin = heldNow.has(a) ? a : heldNow.has(c) ? c : null;
        const ex = dist > 1e-6 ? ddx / dist : 1, ey = dist > 1e-6 ? ddy / dist : 0;
        const Rm = Math.sqrt(wa + wc);
        // End to end the pair was dist + a.r + c.r long: an ellipse that long of the pair's area.
        const s = Math.min(stretchOf(0.95), Math.max(0, (dist + a.r + c.r) / (2 * Rm) - 1));
        a.x = pin ? pin.x : (a.x * wa + c.x * wc) / (wa + wc);
        a.y = pin ? pin.y : (a.y * wa + c.y * wc) / (wa + wc);
        // Every bit of both: air leaves only by the rim, a drop or dissolving.
        a.r = Rm;
        a.film = (a.film * wa + c.film * wc) / (wa + wc);
        a.venting = a.venting || c.venting;
        if (c.straw) { a.straw = true; a.held = c.held; if (this.strawBubble === c) this.strawBubble = a; }
        a.age = Math.min(a.age, c.age);
        a.sx = ex * s;
        a.sy = ey * s;
        this.events.push({ kind: 'merge', x: a.x, y: a.y, r: a.r });
        bs.splice(j, 1);
      }
    }
    if (this.contactDrain.size > 0) {
      for (const key of this.contactDrain.keys()) {
        if (!this.touchingNow.has(key)) this.contactDrain.delete(key);
      }
    }

    /*
      Crowding (Durian's bubble model, PLAN 38g). Two pockets pressed into
      each other push back with a stiffness of their Laplace pressure over
      the contact, k = σ·b/R̃ for their reduced radius R̃, and each gives
      way against its own drag in the gap, ξ = 6πμR²/b, so the overlap
      relaxes at τ = 1/(k(1/ξa + 1/ξc)) and the small one moves the more.
      For two of a size that is 3π/8 of their τ₂ (above): a fraction of a
      millisecond for millimetre pockets, which stay round and edge to edge,
      and a tenth of a second or more for big ones, which a push squeezes
      flat against each other. It was a push to 0.98 of
      their radii every step, half each, whatever their sizes.
    */
    for (let i = 0; i < bs.length; i++) {
      for (let j = i + 1; j < bs.length; j++) {
        const a = bs[i], c = bs[j];
        const ddx = c.x - a.x, ddy = c.y - a.y;
        const dist = hypot(ddx, ddy) || 1e-3;
        const over = a.r + c.r - dist;
        if (over <= 0) continue;
        const Ra = Math.max(a.r, 0.3) * m, Rc = Math.max(c.r, 0.3) * m;
        const la = this.ringAt(a, this.hereA), lc = this.ringAt(c, this.hereC);
        const sigmaPair = la.sigma === lc.sigma ? la.sigma : 0.5 * (la.sigma + lc.sigma);
        const k = (sigmaPair * gap * (Ra + Rc)) / (Ra * Rc);
        // A held bubble does not give: the other takes the whole of the move.
        const ma = heldNow.has(a) ? 0 : gap / (6 * Math.PI * la.mu * Ra * Ra);
        const mc = heldNow.has(c) ? 0 : gap / (6 * Math.PI * lc.mu * Rc * Rc);
        if (ma + mc <= 0) continue;
        const close = over * (1 - Math.exp(-dt * k * (ma + mc)));
        const pa = close * ma / (ma + mc), pc = close * mc / (ma + mc);
        a.x -= (ddx / dist) * pa; a.y -= (ddy / dist) * pa;
        c.x += (ddx / dist) * pc; c.y += (ddy / dist) * pc;
      }
    }
  }

  /** Fill `packed`, `packedShape` and `packedFinger`; returns how many entries are live. */
  pack(): number {
    const N = this.grid;
    let n = 0;
    for (const b of this.bubbles) {
      if (n >= MAX_BUBBLES) break;
      const o = n * 4;
      this.packed[o] = b.x / N;
      this.packed[o + 1] = b.y / N;
      this.packed[o + 2] = b.r / N;
      // Air is there or it is not: a pocket arrives by growing and leaves by
      // shrinking (above), never by fading.
      this.packed[o + 3] = 1;
      this.packedShape[o] = b.sx;
      this.packedShape[o + 1] = b.sy;
      this.packedShape[o + 2] = 0;
      this.packedShape[o + 3] = 0;
      this.packedFinger[o] = b.fing;
      this.packedFinger[o + 1] = b.lobes;
      this.packedFinger[o + 2] = b.fph;
      // Its film, on a log scale from a still pocket's to a hard-pushed one's (FILM_LO).
      this.packedFinger[o + 3] = Math.max(0, Math.min(1, Math.log10(Math.max(b.film, 1e-12) / FILM_LO) / FILM_DECADES));
      n++;
    }
    return n;
  }
}
