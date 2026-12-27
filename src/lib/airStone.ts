/*
  The air stone (PLAN 57-25): small bubbles from one place in the dish, a few
  on each hat, that go back into the liquid by themselves.

  Why it is here. The owner, 2026-12-26: the looks should answer the music in
  "a wide variety of types of reactivity to the music. Not just plate
  presses". The kick already lets a bubble go (38x-1), rarely and wherever its
  drop fell. This is the other thing a dish has bubbles from: a stone, a bit
  of sintered glass on the end of a hose, that streams while its valve is
  open. A cord on `areaStone` is the hand on that valve.

  What it has to keep to. The owner on bubbles, 2026-12-25: "too distracting",
  then, asked which way, "fewer and quieter". What shouts is not a bubble but
  a disc: one wider than the gap between the glasses touches both, has no dye
  over or under it, and shows as a white hole (sim/lookAir.ts). And a hand
  that adds something on every hat, four a second in a chorus, fills the dish
  unless something takes it out again. So three things here are the design:

    How big. A stone's bubble is let go when its lift beats the surface
    tension round the mouth of its pore (Fritz, `beadLeaves` in bubbleGas.ts),
    so the pore says how wide it is and the player does not. Pores of 10 to
    40 microns, a fine stone, give balls 0.37 to 0.59 mm in radius in the oil,
    in a gap 2 mm deep: colour over them and under them. A harder hat gives
    more bubbles, never a bigger one, as opening a valve does.

    Where they go. The gas is carbon dioxide and not air, from a cartridge,
    because of what each does in a liquid with none of it dissolved. A bubble
    loses gas as d(R²)/dt = −D·β·Sh (Epstein and Plesset 1950 for Sh = 2, a
    still liquid): D how fast the gas diffuses, β the volume a litre of the
    liquid holds. Air's β in oil is about 0.09 and the room's air has already
    filled the oil with it, so an air bubble stays for hours, which is why the
    look's own bubbles do. Carbon dioxide's β is 1 and the oil has none: a
    half millimetre ball is gone in under a minute in still oil and in ten
    seconds in oil that is moving, because the liquid sliding past it carries
    the gas away (`stoneSh`). So a stream that stops leaves a clean dish, and
    no bubble is ever removed by the program.

    How many. At most `STONE_MOST` of its bubbles at once. Past that the valve
    is shut and the gas that would have come is not kept for later, or a loud
    minute would be paid back in the quiet after it.

  Where it is. In one place, half way out from the hand's middle on a bearing
  of the cord's own, and it stays there: a stone is a thing in the dish. The
  liquid takes its bubbles away in a line, which is the look of it. They leave
  one after another from random pores of its face, `STONE_GAP_S` apart, not
  all at once.

  What is left out. The gas it gives the liquid is not added up, so the oil
  never fills with it: a litre holds a litre, a dish of 60 ml would take a
  hundred thousand of these. Nor does air already in the oil come out into the
  bubble while the carbon dioxide goes in, which would leave a last speck of
  air some tenth of the volume; it is under the size the field lets go of a
  bubble at. With Fizz up the liquid does have the gas in it, and there these
  bubbles are fizz's own to feed or empty (bubbleGas.ts).
*/
import { beadLeaves, OIL_CO2, WATER_CO2 } from './bubbleGas';
import type { Bubble } from './bubbles';
import type { VelocitySampler } from './bubbleStep';
import { hypot } from './hypot';
import type { Rng } from './rng';

/** Bubbles owed by a full hit. */
export const STONE_HIT = 2;
/** And a second, by a cord with no gate whose reading is full: a valve held open. */
export const STONE_FLOW = 4;
/** The least its valve is opened further that lets more out: under it, a reading's tremble. */
export const STONE_STEP = 0.1;
/** The most one stone owes: two hard hits, so a roll does not go on after it has ended. */
export const STONE_OWES = 4;
/** Seconds between one bubble and the next from one stone. */
export const STONE_GAP_S = 0.06;
/** Most of its bubbles in the dish at once, all stones together. */
export const STONE_MOST = 12;
/** How far out from the hand's middle it lies, as a share of the hand's reach. */
export const STONE_ORBIT = 0.5;
/** The radius of its face, metres. */
export const STONE_FACE = 3e-3;
/** The mouths of its pores, metres in radius: the finest and the coarsest. */
export const STONE_PORES: readonly [number, number] = [10e-6, 40e-6];
/** Stones in a dish: a cord each, and past this the one idle longest makes room. */
export const STONES = 4;
/** Two feeds nearer than this many cells are one stone. */
const SAME = 0.5;
/** Solver velocity units to cells a second, as `bubbleStep` moves things by it. */
const CELLS_PER_UNIT = 0.05 * 190 * 60;

/** Where the stone of a hand at (cx, cy) reaching `R` cells lies, `phase` the cord's own bearing: written into `out`. */
export function stoneAt(out: { x: number; y: number }, cx: number, cy: number, R: number, phase: number): void {
  out.x = cx + Math.cos(phase) * STONE_ORBIT * R;
  out.y = cy + Math.sin(phase) * STONE_ORBIT * R;
}

/**
 * Carbon dioxide's diffusivity in a carrier of viscosity `mu`, m²/s.
 *
 * In water, 1.9e-9 at a room's temperature, falling as the viscosity rises
 * (Stokes and Einstein). In an oil that law is wrong by about ten: it is for
 * a body much bigger than the molecules round it, and this one is smaller and
 * slips between chains of twenty carbons whose length is what makes the oil
 * thick. Hayduk and Minhas's fit for gases in paraffins (1982) has it:
 * D = 13.3e-8·T^1.47·μ^(10.2/V − 0.791)/V^0.71, in cm²/s with μ in
 * centipoise and V the gas's own molar volume, 34 for this one. At the
 * default oil's 19 cP that is 1.1e-9, against 1.0e-10 by Stokes and Einstein.
 */
export function co2Diffusivity(mu: number, water: boolean): number {
  const cP = Math.max(0.1, mu * 1e3);
  if (water) return 1.9e-9 / cP;
  return 1e-4 * 13.3e-8 * 295 ** 1.47 * cP ** (10.2 / 34 - 0.791) / 34 ** 0.71;
}

/**
 * How much faster than by diffusion alone (Sh, 2 in a still liquid) a ball of
 * radius `R` metres loses gas in a gap half `h` deep whose liquid moves at `U`
 * m/s through the depth's average, `D` the gas's diffusivity.
 *
 * The liquid between two glasses is fastest in the middle and still at the
 * glass, 1.5·U·(1 − z²/h²), so a ball carried along by it still has liquid
 * sliding over it: between its middle and its top the liquid slows by
 * 1.5·U·(R/h)². That is the speed the gas is carried off at, by Levich's law
 * for a bubble in slow flow, 0.65·√Pe with Pe = 2R·u/D, once that is more than
 * the still liquid's 2.
 */
export function stoneSh(R: number, U: number, h: number, D: number): number {
  const s = Math.min(1, R / h);
  const Pe = (2 * R * 1.5 * U * s * s) / D;
  return Math.max(2, 0.65 * Math.sqrt(Pe));
}

/** One stone: where (cells), the bubbles it owes, and the seconds until its next may leave. */
interface Stone { x: number; y: number; owed: number; wait: number; idle: number }

export interface StoneHost {
  readonly bubbles: Bubble[];
  /** A bubble of the stone's gas at (x, y), `r` cells; false when the field is full. */
  release(x: number, y: number, r: number): boolean;
}

/** The dish's stones: fed by the hands, stepped with the bubbles. */
export class AirStones {
  private list: Stone[] = [];

  /** `gas` hits' worth into the stone at (x, y), cells. */
  feed(x: number, y: number, gas: number): void {
    if (!(gas > 0) || !Number.isFinite(x + y + gas)) return;
    let s: Stone | null = null, idlest: Stone | null = null;
    for (const q of this.list) {
      if (Math.abs(q.x - x) < SAME && Math.abs(q.y - y) < SAME) { s = q; break; }
      if (!idlest || q.idle > idlest.idle) idlest = q;
    }
    if (!s) {
      if (this.list.length < STONES) this.list.push(s = { x, y, owed: 0, wait: 0, idle: 0 });
      else { s = idlest!; s.x = x; s.y = y; s.owed = 0; s.wait = 0; }
    }
    s.idle = 0;
    s.owed = Math.min(STONE_OWES, s.owed + STONE_HIT * gas);
  }

  /**
   * Let go what is owed. `sigma` the liquid's surface tension, `m` metres a
   * cell. A part of a bubble stays in the stone, its pores half full, and the
   * next hat finishes it, so two soft hats are one bubble and not none.
   */
  step(host: StoneHost, dt: number, sigma: number, m: number, rng: Rng): void {
    let n = countStone(host.bubbles);
    for (const s of this.list) {
      s.idle += dt;
      s.wait = Math.max(0, s.wait - dt);
      if (n >= STONE_MOST) { s.owed = 0; continue; }
      if (s.owed < 1 || s.wait > 0) continue;
      const a = rng.angle(), d = Math.sqrt(rng.float()) * (STONE_FACE / m);
      const pore = STONE_PORES[0] + (STONE_PORES[1] - STONE_PORES[0]) * rng.float();
      const x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d, r = beadLeaves(pore, sigma, m);
      // A pore with a bubble over it waits: let go into it, the two would be one, and a still dish would grow a disc on the stone.
      if (covered(host.bubbles, x, y, r)) continue;
      if (!host.release(x, y, r)) { s.owed = 0; continue; }
      s.owed -= 1;
      s.wait = STONE_GAP_S;
      n++;
    }
  }

  /** Whether any stone has a bubble still to let go. */
  get owes(): boolean {
    for (const s of this.list) if (s.owed >= 1) return true;
    return false;
  }

  snapshot(): Stone[] { return this.list.map((s) => ({ ...s })); }
  restore(list: readonly Stone[]): void { this.list = list.map((s) => ({ ...s })); }
}

/** Whether a bubble of `r` cells let go at (x, y) would touch one that is there. */
function covered(bubbles: readonly Bubble[], x: number, y: number, r: number): boolean {
  for (let i = 0; i < bubbles.length; i++) if (hypot(bubbles[i].x - x, bubbles[i].y - y) < bubbles[i].r + r + 0.1) return true;
  return false;
}

/** How many of `bubbles` are a stone's: those with carbon dioxide in them. */
export function countStone(bubbles: readonly Bubble[]): number {
  let n = 0;
  for (let i = 0; i < bubbles.length; i++) if (bubbles[i].co2) n++;
  return n;
}

const vel: [number, number] = [0, 0];

/**
 * A step of the stones' bubbles going back into the liquid. Its own pass over
 * the list, and only when there is such a bubble, because the loop that moves
 * every bubble is held to a budget its compiler can inline (bubbleStep.ts).
 * A bubble that has run into one of air loses its carbon dioxide and keeps
 * the air: `co2` is the share of it that can go. `h` is half the gap, metres.
 */
export function dissolveStone(bubbles: readonly Bubble[], dt: number, mu: number, water: boolean, m: number, h: number, velocity: VelocitySampler): void {
  const D = co2Diffusivity(mu, water), beta = (water ? WATER_CO2 : OIL_CO2).beta;
  for (let i = 0; i < bubbles.length; i++) {
    const b = bubbles[i], share = b.co2;
    if (!share) continue;
    const res = velocity(b.x, b.y, vel);
    const U = hypot(res ? res[0] : vel[0], res ? res[1] : vel[1]) * CELLS_PER_UNIT * m;
    const r2 = b.r * b.r, gas = share * r2;
    const gone = Math.min(gas, (D * beta * stoneSh(b.r * m, U, h, D) * dt) / (m * m));
    b.r = Math.sqrt(r2 - gone);
    // All of it carbon dioxide stays all of it; a mixed one is left with more of the other.
    b.co2 = share >= 1 ? 1 : (gas - gone) / Math.max(1e-9, r2 - gone);
  }
}
