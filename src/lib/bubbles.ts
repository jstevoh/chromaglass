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
import { DISH_METRES, DISH_REST_GAP, DISH_GAP_METRES, DISH_GAP_FIELD_METRES, OPEN_RIM, carrierViscosity, thicknessViscosity } from './turntable';
import { bubbleGapAt, bubbleRadius, bubbleResize, bubbleVolume, voidShare } from './bubbleVolume';
import { plateSin } from './plateRock';
import { hypot } from './hypot';
import { closes as leavesHole, MOST_CLOSES, openClose, stepCloses, type BubbleClose, type CloseLiquid } from './bubbleClose';
import type { PouredLiquid, SpeciesSnapshot } from './bubbleLiquid';
import { BubbleGas, OIL_CO2, WATER_CO2, type BubbleGasHost } from './bubbleGas';
import { AirStones, countStone, dissolveStone, type StoneHost } from './airStone';
import {
  BubbleStepScratch,
  FILM_COEF,
  filmAt as filmThickness,
  stepBubbleCrowding,
  stepBubbleMerges,
  stepBubbleMotions,
  type BubbleStepHost,
  type VelocitySampler,
} from './bubbleStep';
import { stepBubbleRings } from './bubbleRing';
import { driftFactor, raftFilmLife, stepBubbleDrift } from './bubbleDrift';

export { DISH_METRES, DISH_REST_GAP, voidShare };

export interface Bubble {
  id: number;
  x: number;    // logical grid cells
  y: number;
  r: number;    // radius, cells (of the equivalent circle)
  /** How long it has been on the plate, seconds. Times nothing; a drop's front spares a pocket that has only just arrived. */
  age: number;
  /** Air still coming in, in volume (cells³): a released pocket inflates at a breath's rate rather than appearing whole. */
  inject: number;
  /** Stretch along a direction: (sx, sy) is axis × (long semi-axis / equivalent radius − 1); 0 is round. */
  sx: number;
  sy: number;
  /** The liquid film it leaves on the glass, as a fraction of the gap (Bretherton; see `step`). */
  film: number;
  /** Open to the air at the rim and emptying (see `step`). */
  venting?: boolean;
  /** How big it was when it opened to the air: how wide the liquid heaps where it has emptied. */
  popR?: number;
  /** Area-closing speed while venting at the rim, m²/s (PLAN 38h-16bc); climbs from rest when it opens. */
  ventQ?: number;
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
  /** The stretch the flow would hold it at, as (sx, sy); `stepBubbleMotions` writes it, `stepBubbleRings` moves (sx, sy) toward it. */
  ringX: number;
  ringY: number;
  /** Its liquid's pull and drag on the outline, 1/s² and 1/s (lib/bubbleRing.ts); 0 until its first step. */
  ringPull: number;
  ringDrag: number;
  /** How fast the outline is changing, per second, in lib/bubbleRing.ts's doubled-angle pair. */
  ringVX: number;
  ringVY: number;
  /** Came out of the liquid itself (Fizz, lib/bubbleGas.ts): all gas the liquid knows, so it can go back in. */
  born?: boolean;
  /** The share of it that is carbon dioxide from an air stone (lib/airStone.ts), which goes back into the liquid in seconds; absent, none. */
  co2?: number;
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
  a show has sets the ends: the dial was tuned when the music's bubbles
  were born at two cells' radius or more, 2 mm at 192² (they are mostly
  half a millimetre since 2026-12-22, see `spawn`, and go sooner by the same
  law), the straw blows them to 8 mm, and the flow carries most of them to the rim in 5 to 30 s.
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

/** How far past nature Bubble Wobble goes, as the moving liquid's mass: 16 times, four times the ring. */
export const WOBBLE_MOST = 16;

/**
 * The Bubble Wobble dial (0–1) as the factor on the mass of the liquid a
 * merging or a popping bubble moves (lib/bubbleRing.ts, lib/bubbleClose.ts):
 * 0, the default, a liquid with none, which only creeps; 1 at the half, nature; then up
 * to WOBBLE_MOST, on a log scale. The surface's pull and the liquid's drag
 * are untouched, so past nature it is a heavier liquid of the same thickness.
 */
export function wobbleFactor(v: number | undefined): number {
  const x = Number.isFinite(v) ? Math.max(0, Math.min(1, v as number)) : 0;
  return x <= 0.5 ? 2 * x : Math.pow(WOBBLE_MOST, 2 * x - 1);
}

/**
 * The film's range in the packed byte, as a fraction of the gap: from Ca
 * 1e-6 (a pocket all but still) to Ca 1e-2 (one carried by a hard push), a
 * log scale over the two and two-thirds decades between.
 */
const FILM_LO = FILM_COEF * 1e-4;
const FILM_DECADES = Math.log10(Math.pow(1e-2, 2 / 3) / 1e-4);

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
  /** Pockets whose air has gone and whose liquid is still coming in, and the heaps it leaves (lib/bubbleClose.ts). */
  readonly closing: BubbleClose[] = [];
  private readonly closeLiquid: CloseLiquid = { mu: 0, sigma: 0, rho: 0, gap: 0, dish: 0, cell: 0 };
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
  /**
   * The solver's field width, metres (PLAN 58-2): the bubbles live on its
   * grid, so a cell is this over the grid. Set each step from the lead
   * solver beside gapMetres (sim/speciesPoll.ts); the 0.2 m dish until then,
   * and the fixed 0.2 m everywhere until 58-2b.
   */
  dishMetres = DISH_METRES;
  /**
   * How far the dish's rest gap is curved (the solver's `restCurve`, the
   * plateCurve its gap was last laid with): 0 a flat gap, the same everywhere.
   * Set each step beside gapMetres (sim/speciesPoll.ts). `pack` reads it
   * (PLAN 38h-16e) and so does a bubble's own drift (bubbleDrift.ts, 38h-20);
   * the rest of the step still reads the one rest gap.
   */
  gapCurve = 0;
  /**
   * The solver's latest async gap readback (`rbGapView`, `gapFieldSize`² floats
   * in gap units, matching `viewAt(uv).gap` in `gpu/wgsl/bubbleOptics.ts`), or
   * `null` before a read lands or off a thin gap (PLAN 38h-16w). Only `pack()`
   * reads it, falling back to `gapMetres` and `gapCurve` when absent or <= 0.001.
   */
  gapField: Float32Array | null = null;
  gapFieldSize = 0;
  /** The gap state at which current bubble radii were computed, so changing the live gap conserves each pocket's air volume. */
  private areaGap = DISH_GAP_METRES;
  private areaCurve = 0;
  private prevGapField: Float32Array | null = null;
  private prevGapSide = 0;
  private prevGapValid = false;
  /**
   * How many times the real rate air dissolves into the liquid. 1 is real,
   * and real is effectively never on a show's clock (see `step`); a dial
   * may scale it past nature, as the owner's rule allows, without the law
   * underneath changing: the Bubble Melt dial, by `meltFactor` (PLAN 38b-2).
   */
  dissolve = 1;
  /**
   * How much of its own weight the liquid round a bubble is felt to have
   * when the outline moves: 1 is nature, 0 the weightless creeping law, and
   * the Bubble Wobble dial goes past 1 (`wobbleFactor`, lib/bubbleRing.ts).
   * A bare field is nature's; the plate's is the dial's, which rests at 0.
   */
  wobble = 1;
  /**
   * The Bubble Drift and Bubble Raft dials as factors on their forces (0 off,
   * 1 nature) and the raft's factor on how long a film between two lasts
   * (bubbleDrift.ts, PLAN 38h-20). 0, 0 and 1 are the field as it always was.
   */
  driftForce = 0;
  raftForce = 0;
  filmLife = 1;
  /**
   * Kelvin above the 20 °C room at a logical cell, off the solver's readback;
   * null where nothing holds a temperature (a node check), read as no warmth.
   */
  warmth: ((x: number, y: number) => number) | null = null;

  /**
   * The Fizz dial, 0 to 1: how much gas the liquid gives up of itself, and
   * how fast (lib/bubbleGas.ts). At 0 there is no gas phase at all: it is
   * neither made nor stepped, and the plate is the one it always was.
   */
  fizz = 0;
  /** Whether the carrier is water and not oil. */
  private water = false;
  private gasBeta = OIL_CO2.beta;
  private gasB = OIL_CO2.B;
  /** The gas dissolved in the liquid and the beads it is making, while Fizz is up. */
  gas: BubbleGas | null = null;
  private readonly gasLiquid = { mu: LIQUID_MU, sigma: LIQUID_SIGMA, beta: OIL_CO2.beta, B: OIL_CO2.B };
  private readonly gasHost: BubbleGasHost = {
    bubbles: this.bubbles,
    release: (x, y, r) => this.letGo(x, y, r),
  };
  /** The air stones the music's hands feed (PLAN 57-25), once one has been. */
  private stones: AirStones | null = null;
  private readonly stoneHost: StoneHost = {
    bubbles: this.bubbles,
    release: (x, y, r) => this.letGo(x, y, r, 1),
  };

  private snap: SpeciesSnapshot | null = null;
  private poured: PouredLiquid | null = null;
  private readonly scratch = new BubbleStepScratch();
  private readonly stepHost: BubbleStepHost = {
    bubbles: this.bubbles,
    events: this.events,
    splitAt: (index, b, sMag) => {
      const ux = b.sx / sMag, uy = b.sy / sMag;
      const rho = this.halfGapAt(b.x, b.y);
      const r2 = bubbleRadius(0.5 * bubbleVolume(b.r, rho), rho);
      this.events.push({ kind: 'split', x: b.x, y: b.y, r: b.r });
      this.bubbles.splice(index, 1, this.half(b, ux * r2, uy * r2, rho), this.half(b, -ux * r2, -uy * r2, rho));
    },
    vented: (b, rate) => {
      const r = b.popR ?? 0;
      if (leavesHole(r)) this.shut({ b, area: 0, q: 0, r0: r * this.cellMetres, vol: 0, dvol: rate * this.gapAt(b.x, b.y) });
    },
    adoptStraw: (into, from) => {
      into.straw = true;
      into.held = from.held;
      if (this.strawBubble === from) this.strawBubble = into;
    },
  };

  /**
   * Hand the field a downsampled species snapshot and the last-poured
   * bottle's `{sigma, rho}` in SI (`null` drops it, PLAN 33f).
   */
  species(snap: SpeciesSnapshot | null, poured: PouredLiquid | null = null): void {
    this.snap = snap;
    this.poured = snap ? poured : null;
  }

  /**
   * `rng` decides every size, scatter and finger: the show's
   * `plate.bubbles` stream unless a check hands in its own. A stream of its
   * own rather than a share of one, so a bubble that learns to draw one more
   * number cannot move where the beads land (lib/rng.ts, `npm run seed`).
   */
  constructor(readonly grid: number, private readonly rng: Rng = stream('plate.bubbles')) {}

  /**
   * The look's liquid. With Thin Gap on (every look) its viscosity is the
   * Thickness dial's, on the same log scale from water to glycerine the
   * thin-gap solver drags with; off, the Viscosity word's. The word also
   * says whether the carrier is water ('thin') or oil, which sets the
   * surface tension and how much air it dissolves. Bubble Melt scales how
   * fast that air leaves it.
   */
  liquid(s: { thinGap?: number; gapThickness?: number; viscosity?: string; bubbleMelt?: number; bubbleWobble?: number; bubbleDrift?: number; bubbleRaft?: number; bubbleFizz?: number }): void {
    this.dissolve = meltFactor(s.bubbleMelt);
    this.driftForce = driftFactor(s.bubbleDrift);
    this.raftForce = driftFactor(s.bubbleRaft);
    this.filmLife = raftFilmLife(s.bubbleRaft);
    this.wobble = wobbleFactor(s.bubbleWobble);
    this.fizz = Number.isFinite(s.bubbleFizz) ? Math.max(0, Math.min(1, s.bubbleFizz!)) : 0;
    const co2 = s.viscosity === 'thin' ? WATER_CO2 : OIL_CO2;
    this.gasBeta = co2.beta;
    this.gasB = co2.B;
    this.water = s.viscosity === 'thin';
    const c = this.water ? WATER_AIR : OIL_AIR;
    this.liquidRho = c.rho;
    this.liquidSigma = c.sigma;
    this.liquidOstwald = c.ostwald;
    // 0.45 is the default Thickness (types.ts), a light mineral oil.
    const nu = (s.thinGap ?? 1) > 0 ? thicknessViscosity(Number.isFinite(s.gapThickness) ? s.gapThickness! : 0.45) : carrierViscosity(s.viscosity);
    this.liquidMu = c.rho * nu;
  }

  clear(): void {
    this.bubbles.length = 0;
    this.closing.length = 0;
    this.events.length = 0;
    this.strawBubble = null;
    this.scratch.mergeEventsUsed = 0;
    this.scratch.drain.clear();
    this.snap = null;
    this.poured = null;
    this.gas = null;
    this.stones = null;
    this.areaGap = Math.max(1e-6, this.gapMetres);
    this.areaCurve = this.gapCurve;
    this.prevGapValid = false;
    this.prevGapSide = 0;
    this.nextId = 1;
  }

  snapshot() {
    return {
      bubbles: this.bubbles.map((b) => ({ ...b })),
      nextId: this.nextId,
      areaGap: this.areaGap,
      areaCurve: this.areaCurve,
      gapMetres: this.gapMetres,
      liquidMu: this.liquidMu,
      liquidSigma: this.liquidSigma,
      liquidRho: this.liquidRho,
      liquidOstwald: this.liquidOstwald,
      dissolve: this.dissolve,
      wobble: this.wobble,
      closing: this.closing.map((c) => ({ ...c, b: { ...c.b } })),
      // How far the film between each touching pair has drained. Left out, a
      // plate put back started every film again and its pairs merged late:
      // from the first one on it was a different plate.
      films: this.scratch.drain.save(),
      gas: this.gas ? this.gas.snapshot() : null,
      stones: this.stones ? this.stones.snapshot() : null,
    };
  }

  restore(s: ReturnType<BubbleField['snapshot']>): void {
    this.bubbles.length = 0;
    for (const b of s.bubbles) this.bubbles.push({ ...b });
    this.events.length = 0;
    this.strawBubble = null;
    this.scratch.mergeEventsUsed = 0;
    this.scratch.drain.load(s.films ?? []);
    this.nextId = s.nextId;
    this.areaGap = s.areaGap;
    this.areaCurve = s.areaCurve ?? this.gapCurve;
    this.prevGapValid = false;
    this.prevGapSide = 0;
    this.gapMetres = s.gapMetres;
    this.liquidMu = s.liquidMu;
    this.liquidSigma = s.liquidSigma;
    this.liquidRho = s.liquidRho;
    this.liquidOstwald = s.liquidOstwald;
    this.dissolve = s.dissolve;
    this.wobble = s.wobble;
    this.closing.length = 0;
    for (const c of s.closing) this.closing.push({ ...c, b: { ...c.b } });
    // A state saved with no fizz (or before there was any) goes back to none.
    if (s.gas) (this.gas ??= new BubbleGas(this.grid)).restore(s.gas);
    else this.gas = null;
    if (s.stones) (this.stones ??= new AirStones()).restore(s.stones);
    else this.stones = null;
  }

  /**
   * Let the look's own bubbles go and keep the ones blown by hand: a look
   * with no bubbles of its own still keeps what the straw put there, and what
   * an air stone is giving it, which goes by itself (lib/airStone.ts).
   *
   * The films draining between touching bubbles are forgotten only when one
   * went. The frame loop asks this every frame of such a look, and forgetting
   * them each time meant that two bubbles there lay side by side and never
   * joined (`npm run airstone`: none in Foam Cells' minute of hats).
   */
  clearLooks(): void {
    const had = this.bubbles.length;
    for (let i = had - 1; i >= 0; i--) if (!this.bubbles[i].straw && !this.bubbles[i].co2) this.bubbles.splice(i, 1);
    if (this.bubbles.length !== had) this.scratch.drain.clear();
  }

  /** Whether any bubble on the plate was blown by hand. */
  get anyBlown(): boolean { return this.bubbles.some((b) => b.straw); }

  /**
   * Whether there is any bubble a plate keeps and draws whatever its look's
   * own dials say: one blown by hand, or an air stone's, there or on its way.
   * Foam Cells has Bubbles and Fizz at nothing and a stone on its hats, so
   * the frame loop asks this and not only for the straw's.
   */
  get anyKept(): boolean {
    if (this.stones?.owes) return true;
    for (let i = 0; i < this.bubbles.length; i++) if (this.bubbles[i].straw || this.bubbles[i].co2) return true;
    return false;
  }

  /** `gas` hits' worth of gas into the air stone at (x, y), cells (PLAN 57-25). */
  feedStone(x: number, y: number, gas: number): void {
    (this.stones ??= new AirStones()).feed(x, y, gas);
  }

  /** Whether the dish has an air stone in it. */
  get hasStone(): boolean { return this.stones !== null; }

  /** How many bubbles on the plate an air stone let go. */
  get stoneCount(): number { return countStone(this.bubbles); }

  /** How many bubbles on the plate came out of the liquid. */
  get bornCount(): number {
    let n = 0;
    for (let i = 0; i < this.bubbles.length; i++) if (this.bubbles[i].born) n++;
    return n;
  }

  /** The film a front moving at `cellsPerSecond` lays on the glass, as a fraction of the gap. */
  private filmAt(cellsPerSecond: number, mu = this.liquidMu, sigma = this.liquidSigma): number {
    return filmThickness(cellsPerSecond, this.dishMetres / this.grid, mu, sigma);
  }

  /** Live gap in metres under `(x, y)`, and the half-gap in cells. */
  private gapAt(x: number, y: number): number {
    return bubbleGapAt(x, y, this.grid, this.gapMetres, this.gapCurve, this.gapField, this.gapFieldSize);
  }
  private halfGapAt(x: number, y: number): number {
    return (0.5 * this.gapAt(x, y)) / (this.dishMetres / this.grid);
  }

  /**
   * Keep every pocket's real air volume (`bubbleVolume`) when the live gap
   * under it changes — whether the cover moved, the dish curve changed, or a
   * fresh solver gap readback landed (PLAN 15g-19, 38h-16d, 38h-20c).
   */
  private syncGap(): void {
    const gap = Math.max(1e-6, this.gapMetres);
    const curve = this.gapCurve;
    const field = this.gapField;
    const side = this.gapFieldSize;
    const hasField = field !== null && side > 0 && field.length === side * side;
    let sameField = hasField
      ? this.prevGapValid && this.prevGapSide === side && this.prevGapField !== null && this.prevGapField.length === field.length
      : !this.prevGapValid;
    if (hasField && sameField) {
      const prev = this.prevGapField!;
      for (let i = 0; i < field.length; i++) {
        if (prev[i] !== field[i]) { sameField = false; break; }
      }
    }
    if (gap === this.areaGap && curve === this.areaCurve && sameField) return;
    const m = this.dishMetres / this.grid;
    const oldField = this.prevGapValid ? this.prevGapField : null;
    const oldSide = this.prevGapValid ? this.prevGapSide : 0;
    const newField = hasField ? field : null;
    const newSide = hasField ? side : 0;
    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i];
      const g0 = bubbleGapAt(b.x, b.y, this.grid, this.areaGap, this.areaCurve, oldField, oldSide);
      const g1 = bubbleGapAt(b.x, b.y, this.grid, gap, curve, newField, newSide);
      b.r = bubbleResize(b.r, (0.5 * g0) / m, (0.5 * g1) / m);
      // b.inject is already in volume (cells³), unchanged when the gap moves.
    }
    for (let i = 0; i < this.closing.length; i++) {
      const c = this.closing[i];
      const g0 = bubbleGapAt(c.b.x, c.b.y, this.grid, this.areaGap, this.areaCurve, oldField, oldSide);
      const g1 = bubbleGapAt(c.b.x, c.b.y, this.grid, gap, curve, newField, newSide);
      if (g0 !== g1 && g1 > 0) c.area *= g0 / g1;
    }
    this.areaGap = gap;
    this.areaCurve = curve;
    if (hasField) {
      if (!this.prevGapField || this.prevGapField.length !== field.length) this.prevGapField = new Float32Array(field.length);
      this.prevGapField.set(field);
      this.prevGapSide = side;
      this.prevGapValid = true;
    } else {
      this.prevGapValid = false;
      this.prevGapSide = 0;
    }
  }

  /** A steady breath's volume rate, cells³ a second: π·rRef²·b₀ / 3.5 in the dish's cell units (fills a seventh-of-the-plate disc at the rest gap in 3.5 s). */
  private get breath(): number {
    const rRef = this.grid * 0.07;
    return (Math.PI * rRef * rRef * (DISH_GAP_METRES / (this.dishMetres / this.grid))) / 3.5;
  }

  private make(x: number, y: number, r: number): Bubble {
    return {
      id: this.nextId++,
      x, y, r, age: 0, inject: 0,
      sx: 0, sy: 0, film: 0,
      fing: 0, lobes: 8 + this.rng.int(7), fph: this.rng.angle(),
      ringX: 0, ringY: 0, ringPull: 0, ringDrag: 0, ringVX: 0, ringVY: 0,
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

  /** One half of `b` torn along its axis, centred (dx, dy) from it: half its air volume in its own local gap, all else its own. */
  private half(b: Bubble, dx: number, dy: number, rho: number): Bubble {
    const nx = b.x + dx, ny = b.y + dy;
    const nb = this.make(nx, ny, bubbleRadius(0.5 * bubbleVolume(b.r, rho), this.halfGapAt(nx, ny)));
    nb.film = b.film;
    nb.age = b.age;
    nb.inject = b.inject / 2;
    nb.venting = b.venting;
    // The liquid outside keeps the speed it had, so each half starts on half of it, and
    // each leaves a pile over half the ground (PLAN 38h-16bc).
    if (b.ventQ !== undefined) nb.ventQ = b.ventQ / 2;
    if (b.popR !== undefined) nb.popR = b.popR / Math.SQRT2;
    nb.straw = b.straw;
    nb.born = b.born;
    if (b.co2) nb.co2 = b.co2;
    return nb;
  }

  /**
   * A bead that has grown on the glass lets go (lib/bubbleGas.ts): the same
   * pocket at the same size, now the plate's to move. It is not inflated as
   * a `spawn` is, because it has already grown to this. It is not held to
   * `spawn`'s sixth of the plate either: how much air fizz may make is the
   * dial's to say (`FULL_WIDTH`), and the gas that made this bead has already
   * been let into the dish. Refused here at a sixth, the few large bubbles at
   * the top of the dial took all the gas and no small ones were left between
   * them (17 on the plate at thirty seconds where there was room for 96).
   */
  private letGo(x: number, y: number, r: number, co2 = 0): boolean {
    const b = this.make(x, y, r);
    b.born = true;
    if (co2 > 0) b.co2 = co2;
    return this.push(b);
  }

  /**
   * Let `count` pockets of air in at (x, y), scattered within `spread` cells. Each inflates at a breath's rate.
   * `largest` holds the tail of their sizes, in cells: the air a look lays by itself stays under the gap (sim/lookAir.ts).
   */
  spawn(x: number, y: number, r: number, count = 1, spread = 0, largest = Infinity): void {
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
      /*
        Not under 0.4 of a cell, which is above the 0.3 a pocket is let go at
        (bubbleStep) so a newborn is not freed on its first step. The floor was
        two cells, because the air field is a grid and a pocket under a cell
        once cut a square hole in the dye; the plate has drawn each pocket from
        its own disc (bubbleShape's airHere, a three-texel search) since, and
        the solver takes from a cell only the share of its column the air
        fills (pack's void fraction), so a small pocket is a small round one.
        Two cells was 2 mm of radius against a 1 mm half-gap: every bubble
        was a pancake, a white window with a dark ring, and the owner asked
        (2026-12-21) why bubbles blot out what is under them rather than
        bending it. Real air in a 2 mm layer is mostly balls under a
        millimetre, and a ball bends light; the callers ask for that size now.
      */
      const size = Math.max(0.4, Math.min(largest, r * (0.3 + 2.1 * u * u * u)));
      /*
        And they leave the liquid showing. Past a sixth of the plate under
        air the look is the bubbles rather than the liquid they sit in, so a
        spawn that would take it further is skipped (a blow through the
        straw is not a spawn and is not held to it). The air still to come
        counts: it is on its way. The air that came out of the liquid does
        not: that is asked for on its own dial, and counted here a dish turned
        well up would leave the music no bubbles at all.
      */
      let under = 0;
      for (const b of this.bubbles) if (!b.born) {
        const rb = this.halfGapAt(b.x, b.y);
        const rf = b.inject > 0 ? bubbleRadius(bubbleVolume(b.r, rb) + b.inject, rb) : b.r;
        under += rf * rf;
      }
      if (Math.PI * (under + size * size) > N * N * 0.16) return;
      const a = this.rng.angle();
      const d = this.rng.float() * spread;
      const bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d;
      const rho = this.halfGapAt(bx, by);
      // A seed of half a cell, or less for a pocket smaller than that, so it
      // still swells into its size rather than shrinking to it.
      const b = this.make(bx, by, Math.min(0.5, size * 0.7));
      /*
        It comes in as volume, at the rate a steady breath does, so a pocket
        swells from a point in a fifth of a second rather than appearing whole
        or fading in like a sprite (it faded in over 0.35 s). Its film is the
        one its own front lays down as it grows (`filmAt`).
      */
      b.inject = bubbleVolume(size, rho) - bubbleVolume(b.r, rho);
      const dVdr = size <= rho ? 4 * Math.PI * size * size : 2 * Math.PI * rho * (2 * (size - rho) + Math.PI * rho);
      b.film = this.filmAt(this.breath / dVdr);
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
    const rho = this.halfGapAt(b.x, b.y);
    // Steady breath volume rate (fills rRef at the rest gap in 3.5 s), converted through the live local gap (PLAN 15g-19, 38h-16d, 38h-20c).
    const rate = Math.max(0, strength || 0) * this.breath;   // cells³ a second
    const r0 = b.r;
    if (rate > 0 && dt > 0) b.r = bubbleRadius(bubbleVolume(b.r, rho) + rate * dt, rho);
    const speed = (b.r - r0) / Math.max(dt, 1e-4);                       // cells a second
    // The film under it is the one its growing rim lays down.
    if (speed > 0) b.film = this.filmAt(speed);
    // Paterson's count at the plate's own gap (above): fingers only from two up, as long as the growth is fast.
    const uMps = Math.max(0, speed) * (this.dishMetres / N);
    const Ca = (this.liquidMu * uMps) / this.liquidSigma;
    const rOverB = b.r / (2 * rho);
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
      if (leavesHole(b.r)) this.shut(openClose(b, this.cellMetres, Math.PI * (b.r * this.cellMetres) ** 2, 0, b.r));
    }
  }

  /** Cells across the dish, and the metres in one. */
  get cells(): number { return this.grid; }
  get cellMetres(): number { return this.dishMetres / this.grid; }

  /** A pocket onto the closing list, the oldest let go when it is full. */
  private shut(c: BubbleClose): void {
    if (this.closing.length >= MOST_CLOSES) this.closing.shift();
    this.closing.push(c);
  }

  /**
   * Advance by `dt` seconds. `velocity` samples the solver field in its own
   * units into `out` (or returns a pair, for older callers); `tiltX/Y` is the
   * plate's hold tilt (air climbs against it).
   */
  step(dt: number, velocity: VelocitySampler, tiltX: number, tiltY: number): void {
    this.syncGap();
    const N = this.grid;
    const bs = this.bubbles;
    const m = this.dishMetres / N;            // metres a cell
    const gap = this.areaGap;
    // Pop instead of `length = 0`: V8 discards an array's backing store on
    // `length = 0`, which forced a fresh backing-store allocation on the next
    // step's first `events.push` (measured ~69 B/merge saved in steady state,
    // PLAN 46j-4d).
    while (this.events.length > 0) this.events.pop();

    const scratch = this.scratch;
    scratch.mergeEventsUsed = 0;
    const sp = scratch.params;
    sp[0] = dt;
    sp[1] = plateSin(tiltX, 0);
    sp[2] = plateSin(tiltY, 0);
    sp[3] = m;
    sp[4] = gap;
    sp[5] = OPEN_RIM * N;
    sp[6] = N / 2;
    sp[7] = N / 2;
    sp[8] = this.breath;
    sp[9] = this.liquidMu;
    sp[10] = this.liquidSigma;
    sp[11] = this.liquidRho;
    sp[12] = this.liquidOstwald;
    sp[13] = this.dissolve;
    sp[14] = this.dishMetres;
    sp[15] = this.wobble;
    sp[16] = this.gapCurve;
    scratch.grid = N;
    scratch.snap = this.snap;
    scratch.poured = this.poured;
    scratch.gapField = this.gapField;
    scratch.gapFieldSize = this.gapFieldSize;

    // The bubbles on the end of the straw this step: held where it is, so
    // nothing below moves them (a satellite pressed against one, a merge).
    const held = scratch.held;
    held.length = 0;
    for (let i = 0; i < bs.length; i++) if (bs[i].held) held.push(bs[i]);

    // The gas the liquid gives up, before anything moves: what it lets go
    // this step moves with the rest.
    if (this.fizz > 0) {
      const l = this.gasLiquid;
      l.mu = this.liquidMu;
      l.sigma = this.liquidSigma;
      l.beta = this.gasBeta;
      l.B = this.gasB;
      (this.gas ??= new BubbleGas(N)).step(this.gasHost, dt, this.fizz, l, m, gap, velocity, this.warmth);
    } else if (this.gas) this.gas = null;
    if (this.stones) {
      this.stones.step(this.stoneHost, dt, this.liquidSigma, m, this.rng);
      // With Fizz up the liquid is charged, and its own law feeds or empties these with the rest.
      if (!(this.fizz > 0)) dissolveStone(bs, dt, this.liquidMu, this.water, m, gap / 2, velocity);
    }
    // What moves a bubble by itself (bubbleDrift.ts). Skipped with both dials down.
    const drift = scratch.drift;
    if ((this.driftForce > 0 || this.raftForce > 0) && dt > 0) {
      drift.drift = this.driftForce;
      drift.raft = this.raftForce;
      drift.cover = this.gapMetres / DISH_GAP_FIELD_METRES;
      drift.bow = DISH_REST_GAP * this.gapCurve * 2;
      drift.warmth = this.warmth;
      stepBubbleDrift(bs, scratch);
    } else drift.clear();

    stepBubbleMotions(this.stepHost, scratch, velocity, MAX_BUBBLES);
    if (this.closing.length > 0) {
      const lq = this.closeLiquid;
      lq.mu = this.liquidMu; lq.sigma = this.liquidSigma; lq.rho = this.liquidRho;
      lq.gap = gap; lq.dish = this.dishMetres; lq.cell = m;
      stepCloses(this.closing, dt, this.wobble, lq);
    }
    stepBubbleRings(bs, dt, this.wobble);
    stepBubbleMerges(this.stepHost, scratch, DRAINAGE_FILM_FACTOR * this.filmLife);
    stepBubbleCrowding(this.stepHost, scratch);
    held.length = 0;
  }

  /** Fill `packed`, `packedShape` and `packedFinger`; returns how many entries are live. */
  pack(): number {
    const N = this.grid;
    /*
      The half-gap in cells, the radius past which a pocket flattens against
      both glasses, where the pocket sits (PLAN 38h-16e). It was the dish's
      one rest gap for every pocket, while the plate draws each pocket by the
      gap under it (airHalfGap, gpu/wgsl/bubbleOptics.ts). On a flat dish
      those are the same number. On the curved one, and the default dish is
      curved (plateCurve 0.5: 3 mm in the middle, 1 mm at the rim), they are
      not: a pocket one cell (1.04 mm) in radius in the middle was packed as
      a pancake filling 0.68 of its column and drawn as the ball it is, which
      fills 0.46; the same pocket near the rim, squeezed to a pancake filling
      0.78, was packed at 0.68 too. So the solver took liquid and dye for one
      shape and the plate drew another (`npm run bubblephysics`, 15).

      The gap comes from the solver's latest async readback (`gapField`,
      PLAN 38h-16w) when one has landed, sampled bilinearly at the pocket's
      position with the same `> 0.001` guard as `airHalfGap`, so grooves and a
      live press agree between the solver and the shader. Before a read lands
      (or off a thin gap), it falls back to the closed-form rest law
      (fluid/gap.ts): the cover's gap less the curve's rise, clamped to the
      dish's range.
    */
    const cellM = this.dishMetres / N;
    const gapField = this.gapField;
    const gapSide = this.gapFieldSize;
    let n = 0;
    // The live pockets, then the holes the popped ones are still leaving (lib/bubbleClose.ts).
    const whole = this.bubbles.length, all = whole + this.closing.length;
    for (let i = 0; i < all && n < MAX_BUBBLES; i++) {
      if (i >= whole && !(this.closing[i - whole].area > 0)) continue;
      const b = i < whole ? this.bubbles[i] : this.closing[i - whole].b;
      const o = n * 4;
      this.packed[o] = b.x / N;
      this.packed[o + 1] = b.y / N;
      this.packed[o + 2] = b.r / N;
      /*
        The share of its column the air fills, which is what the solver takes
        the liquid and dye from (airCarry's room, the air field's .r) and the
        plate reads as "there is air here" (bubbleShape, any share above 0).
        It was 1 for every pocket, as though each filled the gap from glass to
        glass, and with every pocket born 2 mm across that was nearly true.
        A ball under the half-gap fills only 2R/3ρ of its column, the liquid
        above and below it still there and still coloured; `voidShare` has the
        pancake too. Still never a fade: a pocket arrives by growing and
        leaves by shrinking (above), and this is its geometry.
      */
      const rhoCells = (0.5 * bubbleGapAt(b.x, b.y, N, this.gapMetres, this.gapCurve, gapField, gapSide)) / cellM;
      this.packed[o + 3] = voidShare(b.r, rhoCells);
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
