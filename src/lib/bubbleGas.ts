/**
 * Bubbles born from the liquid: the gas dissolved in it, coming out.
 *
 * Until this, every bubble on the plate was put there: by a kick, by the
 * straw, by a tap. None was ever born and none ever grew except by swallowing
 * another, so a bubble had no life, only a size (the owner, 2026-12-25:
 * bubbles "have the most distance to go"). A real dish does this by itself.
 * The old light shows dropped effervescent tablets or poured soda water into
 * the glass; the lamp under the dish warmed the liquid; and the gas that no
 * longer fitted came out as beads on the glass, which swelled, broke loose
 * and rode away while the next one started where it had been.
 *
 * So this is that, with the laws it runs on:
 *
 *   How much fits. Henry's law: a liquid holds gas in proportion to the
 *   pressure over it, and less of it the warmer it is (van 't Hoff). The gas
 *   is carbon dioxide, the one the tablets make, and it dissolves about its
 *   own volume over in both water and oil, fifty times what air does in
 *   water, which is why a fizzing dish is worth looking at and an ordinary
 *   one is not. What does not fit is the supersaturation, and it drives
 *   everything below.
 *
 *   Where one is born. Not in the middle of the liquid: a bubble a molecule
 *   across would need a thousand atmospheres. It grows out of gas already
 *   caught in a scratch or a speck on the glass, and leaves the scratch only
 *   if the supersaturation beats the surface tension across its mouth,
 *   ς·p₀ > 2σ/r (Jones, Evans and Galvin 1999, their type IV). So the same
 *   places give a stream of beads, the big scratches wake first, and the
 *   fine ones only where the lamp has warmed the liquid or the dish is
 *   strongly charged.
 *
 *   How it grows. By diffusion from the liquid round it (Epstein and Plesset
 *   1950): d(R²)/dt = 2Dβ(ς − Δp/p₀), so the radius goes as the root of
 *   time, quick while it is small. What it takes is gone from the liquid it
 *   took it from, so a crowd of bubbles starves itself and a bubble that
 *   moves on into fresh liquid grows again.
 *
 *   When it lets go. When its lift beats the surface tension round its foot
 *   (Fritz), so a fine scratch lets go a fine bead and a coarse one a bigger
 *   one (`beadLeaves`).
 *
 * What the Fizz dial scales is the charge and the speed of diffusion, both
 * real quantities, one past what a dish has (`fizzSpeed`), and no law under
 * them. At zero this module is not made and not run.
 *
 * What it is aimed at changed on 2026-12-25. The first top of the dial was
 * matched to a filmed 1969 dish, 110 bubbles over a third of the plate, and
 * it was there within a second. The owner's verdict on it was "too
 * distracting", then "fewer and quieter". What pulled the eye was not the
 * number: it was the discs. A bubble narrower than the gap between the
 * glasses is a ball with the liquid still over and under it; one wider is a
 * pancake from glass to glass with no dye in it at all, a white hole. At the
 * old speed nine in ten were pancakes. So the dial now runs from a few fine
 * beads to a scatter of them, which stay about as narrow as the gap while
 * they cross the plate, and which come one after another.
 *
 * The shortcuts, each a line in the plan's log for this piece: the tablet's
 * gas is fed evenly over the dish rather than from a tablet; the gas field is
 * 32 cells across, so the depleted skin on one bubble is a formula, not
 * resolved; how unlike each other the scratches are in rate is a chosen
 * spread (`SITE_SHUT`); and past the air of as many small bubbles as the dial
 * has room for (`FULL_WIDTH`) the feed is let go flat, so that they stay small
 * and the liquid shows between them. A real dish keeps fizzing until it froths
 * over.
 */
import { stream, type Rng } from './rng';
import { OPEN_RIM } from './turntable';
import type { Bubble } from './bubbles';
import type { VelocitySampler } from './bubbleStep';

/** Coarse gas cells across the plate: 6 bubble cells, about 6 mm, each at 192. */
export const GAS_SIDE = 32;
/** The most of a cell that may cross one wall in a step: all four at once still leave it something of its own. No plate comes near it. */
const WALL_MOST = 0.225;
const CELLS = GAS_SIDE * GAS_SIDE;
/** Scratches and specks on the glass that hold gas. */
export const GAS_SITES = 160;
/** The mouths of the scratches, metres of radius, spread evenly in log between the two. */
const SITE_LO = 5e-6;
const SITE_HI = 60e-6;
/**
 * How much slower than an open scratch the most shut-in one feeds its bead.
 *
 * Scratches on real glass do not bubble in step. How fast one goes depends on
 * how deep the gas in it sits and how narrow the way out is, and in a glass
 * of soda neighbours differ by ten times and more: some stream, some let one
 * go now and then. With every scratch the same, all those that woke together
 * filled together and let go in the same second, and the plate went from
 * empty to full at once. Each takes a share of the open rate between this and
 * 1, spread evenly in log as the mouths are. That they differ is measured;
 * that the spread is this wide on a light-show dish is my own figure, chosen
 * because it is what makes the bubbles come one after another.
 */
const SITE_SHUT = 0.03;
/**
 * The smallest a bead may be when it leaves, cells: 0.33 mm. Under this a
 * bubble is about a pixel of the plate and reads as noise in the liquid.
 */
export const BEAD_FLOOR = 0.32;
/** What a litre of the liquid weighs over the gas in it, newtons a cubic metre: buoyancy on a bead, for an oil of 900 kg/m³. */
const LIFT = 900 * 9.81;
/**
 * The radius a bead breaks loose at, cells of `m` metres. A bead on the glass
 * lets go when its lift beats the surface tension round its foot (Fritz):
 * R = (3rσ/2Δρg)^⅓, r the scratch's mouth. Over these scratches that is 0.30
 * to 0.69 mm in the oil and up to 0.87 in water. One middle size, 0.42 mm,
 * stood for all of them at first, and a plate of new beads looked stamped out.
 */
export const beadLeaves = (mouth: number, sigma: number, m: number): number =>
  Math.max(BEAD_FLOOR, Math.cbrt((3 * mouth * sigma) / (2 * LIFT)) / m);
/** The pressure on the dish, pascals: a room's. */
const P0 = 101325;
/**
 * Most bubbles on the plate while beads are still let go: the rest of the
 * field's 128 stays free for the music and the straw. It was 110, for a filmed
 * 1969 dish with 119 bodies on it; the owner asked for fewer, and at 60 there
 * is a bubble's worth of clear liquid several times over between any two.
 */
export const FIZZ_BUBBLES = 60;
/**
 * How much air a full plate may hold before the feed is let go flat, told as a
 * width: `fizzRoom` bubbles each this share of the gap between the glasses
 * across. Under one, because a bubble wider than the gap touches both glasses
 * and is no longer a ball with colour behind it but a clear disc, and the
 * discs are what the owner found too much.
 *
 * It was a share of the plate instead: 0.42, for the 38% a filmed 1969 dish has
 * under its bodies, then 0.02. The smaller one still let them all through. It
 * looked right for a minute, and then the plate stood full with the feed open,
 * and three in four grew past the gap by the fifth minute (to 3.5 times it):
 * a share of the plate knows neither how many share it nor how deep the liquid
 * is. At 0.8 of the gap, five minutes on, 6% are discs at a half and 17% at the
 * top, the widest 1.25 and 1.64 times the gap. At 0.7 the bubbles went back
 * into the flat liquid and the plate thinned to 39; at 1, up to 41% were discs.
 * `npm run bubblefizz` holds it over those five minutes.
 */
export const FULL_WIDTH = 0.8;
/** How far out from its rim a bubble reads the liquid it draws on, cells. */
const REACH = 2;

/**
 * Carbon dioxide in the two carrier liquids: the volume a litre holds at a
 * room's temperature and pressure, and how steeply that falls with warmth,
 * as B in exp(B(1/T − 1/T₀)).
 *
 * Water: 0.88 l/l at 20 °C and 0.53 at 40 °C (Bunsen), a ratio of 0.60; B
 * = 2400 K gives 0.59. Oil: about 1.0 by volume in light hydrocarbon oils
 * (Stachowiak and Batchelor's table 2.9). Its fall with warmth is my own
 * figure, not a measured one for mineral oil: the heat of solution in
 * hydrocarbons is about half of water's, some 10 kJ/mol, which is B = 1300 K
 * and leaves three quarters of the gas at 40 °C.
 */
export const WATER_CO2 = { beta: 0.9, B: 2400 };
export const OIL_CO2 = { beta: 1.0, B: 1300 };
const ROOM_K = 293.15;
/** Carbon dioxide's diffusivity in water, m²/s; through another liquid by Stokes–Einstein, as the melt does. */
const CO2_D = 1.9e-9;
const WATER_MU = 1e-3;
/** The solver's velocity unit in cells a second, as `bubbleStep` and `beads` move things by it. */
const CELLS_PER_UNIT = 0.05 * 190 * 60;

const unit = (v: number | undefined): number => (Number.isFinite(v) ? Math.max(0, Math.min(1, v as number)) : 0);

/**
 * The charge the feed holds the dish at: how much more gas is in it than a
 * room's temperature lets it keep. 0.4 at the top, where soda just poured is
 * 3 or more, and on purpose: the lower the charge, the more the lamp's own
 * 0.33 (oil, 20 K warmer) decides where the bubbles come, which is the thing
 * to see. It starts at 0.14, enough that the bottom of the dial bubbles in
 * about twenty seconds where the lamp has warmed the liquid. A cold dish at
 * the very bottom does not bubble at all, as a cold flat soda does not.
 */
export const fizzCharge = (v: number | undefined): number => {
  const x = unit(v);
  return x > 0 ? 0.14 + 0.26 * x : 0;
};

/**
 * How many times faster than nature the gas crosses the liquid. Real carbon
 * dioxide would take hours to grow a millimetre bead in the default oil, and
 * the flow carries a bubble to the rim in 5 to 30 seconds, so some hurry is
 * needed: 160 times at the bottom of the dial and 200 at the top.
 *
 * It was 3,000 to 200,000. That is what made the white discs: at the top a
 * bubble was wider than the gap before it had moved, and every scratch that
 * could wake had let go within the first second. At this speed a bead takes
 * ten seconds or so to fill, and the bubble it becomes gains a few tenths of
 * a millimetre on its way out. The dial barely moves it, on purpose: how many
 * bubbles there are goes with the charge, which is the dish's own way of
 * having more, and turning the speed up only makes them bigger.
 */
export const fizzSpeed = (v: number | undefined): number => {
  const x = unit(v);
  return x > 0 ? Math.pow(10, 2.2 + 0.1 * x) : 0;
};

/**
 * The most bubbles on the plate at this Fizz while beads are still let go.
 * With one ceiling for the whole dial the plate filled to it at every
 * setting, and a low dial was as crowded as a high one. In a real dish that number is
 * how many scratches are awake; holding it by a count is a shortcut.
 */
export const fizzRoom = (v: number | undefined): number => Math.round(12 + (FIZZ_BUBBLES - 12) * unit(v));

/** The feed's time to bring the liquid back to its charge, seconds: three minutes at the bottom of the dial, three seconds at the top. */
const feedSeconds = (x: number): number => 4 / ((0.1 + x) * (0.1 + x));

/** What the gas phase needs of the field it lives in. */
export interface BubbleGasHost {
  readonly bubbles: Bubble[];
  /** Let a bead go at (x, y): false if the plate has no room for it. */
  release: (x: number, y: number, r: number) => boolean;
}

export interface BubbleGasLiquid {
  mu: number;
  sigma: number;
  beta: number;
  B: number;
}

/** The volume of a pocket over the gap, cells²: the plate area its air would fill glass to glass (`voidShare` times its disc). */
function airColumn(r: number, rho: number): number {
  if (r <= rho) return (2 * Math.PI * r * r * r) / (3 * rho);
  const f = r - rho;
  return Math.PI * f * f + 0.5 * Math.PI * Math.PI * rho * f + (2 / 3) * Math.PI * rho * rho;
}

export class BubbleGas {
  /**
   * The gas dissolved in each coarse cell, as its excess over what a room's
   * temperature lets the liquid hold: 0 just full, −1 none at all. In double
   * precision, because each step moves so little: in single, the rounding of
   * 3600 steps left up to 0.28% of what the bubbles had taken unaccounted for
   * in a minute, and in double it is a few parts in a hundred thousand million.
   */
  private gas = new Float64Array(CELLS);
  private next = new Float64Array(CELLS);
  /** 1 where the coarse cell's middle is on the dish. */
  private readonly wet = new Uint8Array(CELLS);
  /** What each cell holds at its own warmth, over what it holds at a room's. */
  private readonly holds = new Float64Array(CELLS);
  private readonly siteX = new Float32Array(GAS_SITES);
  private readonly siteY = new Float32Array(GAS_SITES);
  /** Each scratch's mouth, metres. */
  private readonly siteR = new Float32Array(GAS_SITES);
  /** The bead growing on each, cells of radius; 0 a scratch with nothing out of it yet. */
  private readonly bead = new Float32Array(GAS_SITES);
  /** How freely each feeds its bead, as a share of an open one (`SITE_SHUT`). */
  private readonly siteOpen = new Float32Array(GAS_SITES);
  private readonly vel: [number, number] = [0.5, 0.5];
  /** What crosses each cell's upper wall in a step, as a share of a cell, for the row being carried. */
  private readonly wallY = new Float32Array(GAS_SIDE);
  private readonly ringX = new Float64Array(8);
  private readonly ringY = new Float64Array(8);
  private readonly ringCell = new Int32Array(8);

  /** Gas put in by the feed since the start, and gas gone into bubbles and beads, in cells² of gap-high gas at a room's pressure. */
  supplied = 0;
  given = 0;
  /** What went up or down out of the plate's slice of the flow, or against the rim (see `carry`): gas the flow added, less what it took. */
  carried = 0;
  /** Beads let go so far. */
  born = 0;

  constructor(private readonly grid: number, rng: Rng = stream('plate.fizz')) {
    const cs = grid / GAS_SIDE;
    const rim = OPEN_RIM * grid;
    for (let j = 0; j < GAS_SIDE; j++) for (let i = 0; i < GAS_SIDE; i++) {
      const dx = (i + 0.5) * cs - grid / 2, dy = (j + 0.5) * cs - grid / 2;
      this.wet[i + j * GAS_SIDE] = dx * dx + dy * dy < rim * rim ? 1 : 0;
    }
    for (let k = 0; k < GAS_SITES; k++) {
      // Even over the disc: the root of a flat number.
      const d = Math.sqrt(rng.float()) * 0.97 * rim;
      const a = rng.angle();
      this.siteX[k] = grid / 2 + Math.cos(a) * d;
      this.siteY[k] = grid / 2 + Math.sin(a) * d;
      this.siteR[k] = SITE_LO * Math.pow(SITE_HI / SITE_LO, rng.float());
    }
    // In a loop of its own, after the places and the mouths, so those are where they were for the same seed.
    for (let k = 0; k < GAS_SITES; k++) this.siteOpen[k] = Math.pow(SITE_SHUT, rng.float());
    for (let k = 0; k < 8; k++) {
      this.ringX[k] = Math.cos((k * Math.PI) / 4);
      this.ringY[k] = Math.sin((k * Math.PI) / 4);
    }
    this.holds.fill(1);
  }

  /** The coarse cell at a plate position, or −1 off the dish. */
  private cellAt(x: number, y: number): number {
    const cs = this.grid / GAS_SIDE;
    const i = Math.floor(x / cs), j = Math.floor(y / cs);
    if (i < 0 || j < 0 || i >= GAS_SIDE || j >= GAS_SIDE) return -1;
    const c = i + j * GAS_SIDE;
    return this.wet[c] ? c : -1;
  }

  /** All the gas in the liquid over a just-full dish, in the counters' units. */
  dissolved(beta: number): number {
    const cs = this.grid / GAS_SIDE;
    let sum = 0;
    for (let c = 0; c < CELLS; c++) if (this.wet[c]) sum += this.gas[c];
    return sum * beta * cs * cs;
  }

  /** How far past full the liquid is at (x, y), at its own warmth. */
  excessAt(x: number, y: number): number {
    const c = this.cellAt(x, y);
    return c < 0 ? 0 : (1 + this.gas[c]) / this.holds[c] - 1;
  }

  /** The bead out on each scratch, cells of radius (0 none), for the check. */
  get beads(): Readonly<Float32Array> { return this.bead; }
  /** Where the scratches are and how wide their mouths, for the check. */
  get sites(): { x: Readonly<Float32Array>; y: Readonly<Float32Array>; r: Readonly<Float32Array> } {
    return { x: this.siteX, y: this.siteY, r: this.siteR };
  }

  snapshot() {
    return {
      gas: this.gas.slice(), bead: this.bead.slice(),
      siteX: this.siteX.slice(), siteY: this.siteY.slice(), siteR: this.siteR.slice(), siteOpen: this.siteOpen.slice(),
      supplied: this.supplied, given: this.given, carried: this.carried, born: this.born,
    };
  }

  restore(s: ReturnType<BubbleGas['snapshot']>): void {
    this.gas.set(s.gas);
    this.bead.set(s.bead);
    this.siteX.set(s.siteX);
    this.siteY.set(s.siteY);
    this.siteR.set(s.siteR);
    this.siteOpen.set(s.siteOpen);
    this.supplied = s.supplied;
    this.given = s.given;
    this.carried = s.carried;
    this.born = s.born;
  }

  /**
   * One step of `dt` seconds: feed and spread the gas, then grow the bubbles
   * on the plate, then the beads on the glass. `m` is metres a cell, `gap`
   * the metres between the glasses, `warmth` the liquid's kelvin over a
   * room's.
   */
  step(
    host: BubbleGasHost, dt: number, fizz: number, liquid: BubbleGasLiquid, m: number, gap: number,
    velocity: VelocitySampler, warmth: ((x: number, y: number) => number) | null,
  ): void {
    const x = unit(fizz);
    if (!(x > 0) || !(dt > 0)) return;
    const d = CO2_D * (WATER_MU / Math.max(1e-6, liquid.mu)) * fizzSpeed(x);
    this.warm(liquid.B, warmth);
    this.carry(dt, x, d, liquid.beta, m, gap, velocity, host.bubbles);
    this.growBubbles(host.bubbles, dt, d, liquid, m, gap);
    this.growBeads(host, fizzRoom(x), dt, d, liquid, m, gap);
  }

  /** How much each cell can hold at its own warmth. */
  private warm(B: number, warmth: ((x: number, y: number) => number) | null): void {
    const holds = this.holds;
    if (!warmth) { holds.fill(1); return; }
    const cs = this.grid / GAS_SIDE;
    for (let j = 0; j < GAS_SIDE; j++) for (let i = 0; i < GAS_SIDE; i++) {
      const c = i + j * GAS_SIDE;
      if (!this.wet[c]) continue;
      const k = warmth((i + 0.5) * cs, (j + 0.5) * cs);
      // A lost read is a room's warmth; a dish neither freezes nor boils.
      const t = k > -20 && k < 80 ? k : 0;
      holds[c] = Math.exp(B * (1 / (ROOM_K + t) - 1 / ROOM_K));
    }
  }

  /**
   * The feed, the flow and the diffusion, over the coarse cells. The flow is
   * read on the walls between cells, and each cell takes from a neighbour what
   * crosses their wall inward: liquid of the neighbour's gas in, as much of its
   * own out. Where the flow neither gathers nor spreads, what one cell gains
   * is what the next one loses, to the last digit. (Read at the cells' middles
   * instead, the two sides of a wall disagreed about what crossed it, and a
   * stirred plate made up to 4.4% of its gas from nothing.) Where it does
   * gather, under a pour or a press, the plate's velocity is a slice of a flow
   * that goes up or down there, and the liquid leaving that way takes its gas
   * with it: that part, and a flow run into the rim, is kept in `carried`.
   */
  private carry(dt: number, x: number, d: number, beta: number, m: number, gap: number, velocity: VelocitySampler, bs: Bubble[]): void {
    const cs = this.grid / GAS_SIDE;
    const g = this.gas, out = this.next, wet = this.wet, vel = this.vel;
    // One small bubble's worth of plate, cells². A bubble the music or the straw
    // blew counts for one of these at most. At its whole size a single big one is
    // more than the lot, and would hold the feed shut for as long as it stayed;
    // left out, forty of them on the plate kept it open, and drinking from it they
    // grew to 4.5 cells in two minutes where with no fizz they come to 3.9.
    const small = (FULL_WIDTH * gap) / (2 * m);
    let air = 0;
    for (let i = 0; i < bs.length; i++) {
      const a = bs[i].r * bs[i].r;
      air += bs[i].born ? a : Math.min(a, small * small);
    }
    const full = fizzRoom(x) * small * small;
    const open = Math.max(0, Math.min(1, (full - air) / (0.4 * full)));
    // Fed, the liquid comes back to its charge; with the plate full of air,
    // to nothing at all, as an open dish goes flat.
    const target = (1 + fizzCharge(x)) * open - 1;
    const feed = 1 - Math.exp(-dt / feedSeconds(x));
    const spread = Math.min(0.2, (d * dt) / (cs * m * cs * m));
    const perCell = beta * cs * cs;
    let fed = 0, moved = 0;
    const wallY = this.wallY;
    let wallX = 0;
    for (let j = 0; j < GAS_SIDE; j++) for (let i = 0; i < GAS_SIDE; i++) {
      const c = i + j * GAS_SIDE;
      // Off the dish a wall's flow is not read: nothing crosses into the first wet cell from there anyway.
      if (!wet[c]) continue;
      const here = g[c];
      // Nothing crosses the rim: a neighbour off the dish reads as this cell.
      const l = i > 0 && wet[c - 1] ? g[c - 1] : here;
      const r = i < GAS_SIDE - 1 && wet[c + 1] ? g[c + 1] : here;
      const u = j > 0 && wet[c - GAS_SIDE] ? g[c - GAS_SIDE] : here;
      const b = j < GAS_SIDE - 1 && wet[c + GAS_SIDE] ? g[c + GAS_SIDE] : here;
      // This cell's right and lower walls; its left and upper ones are its neighbours', read before it.
      let ret = velocity((i + 1) * cs, (j + 0.5) * cs, vel);
      const right = Math.max(-WALL_MOST, Math.min(WALL_MOST, ((ret ? ret[0] : vel[0]) * CELLS_PER_UNIT * dt) / cs));
      ret = velocity((i + 0.5) * cs, (j + 1) * cs, vel);
      const below = Math.max(-WALL_MOST, Math.min(WALL_MOST, ((ret ? ret[1] : vel[1]) * CELLS_PER_UNIT * dt) / cs));
      const flow = Math.max(0, wallX) * (l - here) + Math.max(0, -right) * (r - here)
        + Math.max(0, wallY[i]) * (u - here) + Math.max(0, -below) * (b - here);
      wallX = right;
      wallY[i] = below;
      const add = feed * (target - here);
      out[c] = here + flow + add + spread * (l + r + u + b - 4 * here);
      fed += add;
      moved += flow;
    }
    this.supplied += fed * perCell;
    this.carried += moved * perCell;
    this.gas = out;
    this.next = g;
  }

  /**
   * Every bubble on the plate grows on the gas round it.
   *
   * It reads the liquid at eight points two cells off its rim and draws what
   * it takes from the same eight. Between that ring and the rim the steady
   * profile is a logarithm (the gap is thin and the bubble is a disc in it),
   * so the rate is Epstein and Plesset's over ln(1 + 2/R); under about a cell
   * it is a ball with liquid all round and the plain law, which is where the
   * logarithm passes 1, so the two meet.
   *
   * One let go by this phase is all carbon dioxide and can go back into a
   * liquid that has gone flat; one of the music's or the straw's is air,
   * whose own dissolving is `stepBubbleMotions`'s, and here only takes gas.
   */
  private growBubbles(bs: Bubble[], dt: number, d: number, liquid: BubbleGasLiquid, m: number, gap: number): void {
    const cs = this.grid / GAS_SIDE;
    const g = this.gas, holds = this.holds, ringX = this.ringX, ringY = this.ringY, ringCell = this.ringCell;
    const rho = gap / (2 * m);
    const perCell = liquid.beta * cs * cs;
    let given = 0;
    for (let n = 0; n < bs.length; n++) {
      const b = bs[n];
      if (b.held || b.inject > 0 || b.venting) continue;
      // Gone back into the liquid whole. The plate's own step takes it away, and
      // until it does its skin's 1/r is a division by nothing that would spread
      // from its ring to the whole field.
      if (b.r <= 0) continue;
      const own = this.cellAt(b.x, b.y);
      if (own < 0) continue;
      let past = 0, hold = 0;
      for (let k = 0; k < 8; k++) {
        const at = this.cellAt(b.x + ringX[k] * (b.r + REACH), b.y + ringY[k] * (b.r + REACH));
        const c = at < 0 ? own : at;
        ringCell[k] = c;
        past += (1 + g[c]) / holds[c] - 1;
        hold += holds[c];
      }
      past /= 8;
      hold /= 8;
      const over = (liquid.sigma * (2 / gap + 1 / (b.r * m))) / P0;
      const drive = past - over;
      if (drive <= 0 && !b.born) continue;
      const near = Math.min(1, Math.log(1 + REACH / b.r));
      const was = airColumn(b.r, rho);
      const r = Math.sqrt(Math.max(0, b.r * b.r + (2 * d * liquid.beta * hold * drive * dt) / (near * m * m)));
      let took = airColumn(r, rho) - was;
      // Never more than a quarter of what the ring has to give in one step.
      const most = 0.25 * Math.abs(drive) * hold * perCell;
      if (Math.abs(took) > most) {
        const scale = most / Math.abs(took);
        b.r = Math.sqrt(b.r * b.r + (r * r - b.r * b.r) * scale);
        took = airColumn(b.r, rho) - was;
      } else b.r = r;
      took *= 1 + over;
      given += took;
      const each = took / (8 * perCell);
      for (let k = 0; k < 8; k++) g[ringCell[k]] -= each;
    }
    this.given += given;
  }

  /**
   * The beads on the glass: each scratch wakes when the liquid over it is
   * far enough past full, swells its bead by the same law, and lets it go
   * once it is big enough and there is room. A scratch with a bubble sitting
   * over it waits: that bubble has the gas.
   */
  private growBeads(host: BubbleGasHost, room: number, dt: number, d: number, liquid: BubbleGasLiquid, m: number, gap: number): void {
    const bs = host.bubbles;
    const cs = this.grid / GAS_SIDE;
    const g = this.gas, holds = this.holds, bead = this.bead;
    const rho = gap / (2 * m);
    const perCell = liquid.beta * cs * cs;
    let given = 0;
    for (let n = 0; n < GAS_SITES; n++) {
      const c = this.cellAt(this.siteX[n], this.siteY[n]);
      if (c < 0) continue;
      const mouth = this.siteR[n];
      const past = (1 + g[c]) / holds[c] - 1;
      const seed = mouth / m;
      const leaves = beadLeaves(mouth, liquid.sigma, m);
      let r = bead[n];
      if (r <= seed) {
        if (past * P0 <= (2 * liquid.sigma) / mouth) continue;
        // The gas already in the scratch: far too little to count.
        r = seed;
      }
      if (r < leaves) {
        const over = (2 * liquid.sigma) / (r * m * P0);
        const drive = past - over;
        const was = bead[n] > 0 ? airColumn(bead[n], rho) : 0;
        r = Math.sqrt(Math.max(seed * seed, r * r + (2 * d * this.siteOpen[n] * liquid.beta * holds[c] * drive * dt) / (m * m)));
        if (r > leaves) r = leaves;
        let took = airColumn(r, rho) - was;
        // Held to a quarter of what its cell has to give, as the bubbles are.
        const most = 0.25 * Math.max(0, drive) * holds[c] * perCell;
        if (took > most) {
          const from = bead[n];
          r = Math.max(seed, Math.sqrt(from * from + (r * r - from * from) * (most / took)));
          took = airColumn(r, rho) - was;
        }
        took *= 1 + over;
        bead[n] = r;
        g[c] -= took / perCell;
        given += took;
      }
      if (r < leaves || bs.length >= room) continue;
      const sx = this.siteX[n], sy = this.siteY[n];
      let covered = false;
      for (let k = 0; k < bs.length; k++) {
        const dx = bs[k].x - sx, dy = bs[k].y - sy, reach = bs[k].r + 2 * leaves;
        if (dx * dx + dy * dy < reach * reach) { covered = true; break; }
      }
      if (covered || !host.release(sx, sy, leaves)) continue;
      bead[n] = 0;
      this.born++;
    }
    this.given += given;
  }
}
