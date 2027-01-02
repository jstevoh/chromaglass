import { reach } from './reach.ts';

/*
  The hand that rolls the clock glass (PLAN 38w-36).

  What was wrong. Lava Pop's kick pressed the whole clock glass straight down
  and let it straight back up (lib/glassPress.ts), and its own motion, what is
  left once the whole picture's movement is taken out, read 0.66 % of the
  picture's width a second against 1.96 and up at the real shows, with two
  thirds of what moved the whole picture at once. Six other hands on the
  look changed that share by a twentieth at most (38h-16al), because none of
  them was what moved it. A glass pressed straight down over the whole dish
  sends the liquid out from the middle at a speed that grows with the distance
  from it: the picture zooms, and zooms back when the glass comes up.

  Why so little is left over. Across a film this thin the liquid has no
  inertia (Reynolds well under one), and a flow without inertia knows only the
  path the glass takes, not how fast. A glass that goes down and comes back up
  the way it went puts every drop back where it was: Purcell's scallop
  theorem ("Life at low Reynolds number", 1977). To move the liquid for good
  the hand has to go through a loop of shapes and not back and forth along
  one, and what the liquid is moved by is the area of that loop.

  The phenomenon. A clock glass is curved, so a hand on it does not only push
  it down: it rolls it. The weight goes from the heel of the hand to the
  fingers and round, and the place where the two glasses are nearest rolls
  across the dish under it. Ahead of that place the gap closes and pushes the
  liquid on; behind it the gap opens and draws the liquid in; and the liquid
  goes round the sides from one to the other, past the drops there. The nearest
  place never goes back along its own path, so nothing is undone. It is how a
  roller or a gut moves a liquid (peristalsis), and it is the 1960s hand:
  the projectionist kept a palm on the top glass and rolled it with the music.

  So here the hand stays on the glass while the band plays. It bears down on
  each kick as it did, eases to HOLD of that between kicks, and with each
  kick rolls its weight to a new place round the dish's middle, along the path a
  hand's reach takes (lib/reach.ts, minimum jerk). When the kicks
  stop it comes up, slowly.

  And every ROLL_TURN kicks it turns and rolls back the way it came. A hand that
  went round one way for good carried the drops round with it: a quarter of the
  picture's width in 36 s, in the flow model of `npm run glassroll`, and the oil
  a point too far out of the middle in twenty (`npm run classichand`). The film
  that undoes a straight press undoes this too, over two bars instead of
  within one kick, so a drop goes round its neighbours and home again: 5% of
  the width in the same 36 s, at the same speed on the way.

  The dial, Glass Roll. At 0 the hand is the old one, bit for bit. Turning it
  up carries the weight further each kick, keeps more of it on the glass
  between them, and narrows the place it bears on, from the whole glass to
  ROLL_FOOT of it. That last is the glass's curve: a glass whose curve is
  tighter than the one under it by a radius R_c, borne down by d, is near over a
  patch √(2 R_c d) across from its middle. For the 0.9 mm a full kick closes
  and a glass two metres rounder than the dish, 6 cm of the 20 cm dish.
*/

/** The share of a kick's depth the hand keeps on the glass between kicks, the dial at 1. */
export const ROLL_HOLD = 0.9;
/** How far from the dish's middle the hand rolls the weight, in plate widths, the dial at 1. */
export const ROLL_REACH = 0.17;
/** How far round the dish each kick takes it (radians): 69°, so five kicks go once round and the next round falls between the last one's places. */
export const ROLL_STEP = 1.2;
/** The kicks it rolls one way before it turns back: two bars, with a kick on each beat. */
export const ROLL_TURN = 8;
/** The place the glass bears on, as a share of the whole glass's (KICK_RADII), the dial at 1. */
export const ROLL_FOOT = 0.6;
/** The share of the time between kicks the roll takes; the rest the hand holds where it is. */
export const ROLL_TAKE = 0.8;
/** With no kick for this long (s) the hand comes up off the glass, over ROLL_UP. */
export const ROLL_LIFT_AFTER = 1.2;
export const ROLL_UP = 1.5;
/** How long the hand takes to settle its weight on the glass when it first comes down (s). */
export const ROLL_ON = 0.3;
/** Where round the dish a new hand starts, in radians: off both axes, so its first roll is along neither. */
export const ROLL_FROM = 0.7;
/** The beat the hand counts in before it has heard two kicks (s), and the shortest and longest it will take between them. */
const BEAT_GUESS = 0.5, BEAT_LEAST = 0.25, BEAT_MOST = 1;

/** The dial, 0 to 1, a NaN read as off. */
export function glassRollOf(v: number | undefined): number {
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v as number)) : 0;
}

/** The radii the glass bears on for the dial, from the whole glass's `radii` (any unit). */
export function rollFoot(radii: readonly number[], roll: number): number[] {
  const k = 1 - (1 - ROLL_FOOT) * glassRollOf(roll);
  return radii.map((r) => r * k);
}

/** One hand rolling the glass: where its weight is (plate units), and how much of a kick's depth it bears now. */
export class GlassRoll {
  x = 0.5; y = 0.5;
  /** Gap units the glass is down at the hand, now. */
  depth = 0;
  private vx = 0; private vy = 0;
  private fromX = 0.5; private fromY = 0.5; private fromVX = 0; private fromVY = 0;
  private toX = 0.5; private toY = 0.5;
  private t = 1; private take = 1;
  private angle = ROLL_FROM;
  /** Which way round it is rolling, and the kicks it has gone that way. */
  private way = 1; private gone = 0;
  private since = Infinity;
  private kick = 0; private hold = 0; private on = 0;
  /** The kick's own stroke, down and back up: its share of the depth, seconds after it landed (lib/glassPress.ts glassDepthShare). */
  private readonly stroke: (age: number) => number;
  // Not a parameter property: checks import this file through node's type stripping, which takes types out and writes no code.
  constructor(stroke: (age: number) => number) { this.stroke = stroke; }

  /** Whether the hand is on the glass, or coming down on it. */
  get live(): boolean { return this.on > 0 || this.since <= ROLL_LIFT_AFTER; }

  /** A kick: bear down to `depth` (gap units) and roll the weight to the next place, about (cx, cy) in plate units. */
  press(depth: number, roll: number, cx: number, cy: number): void {
    const r = glassRollOf(roll);
    if (!(depth > 0) || !(r > 0)) return;
    const beat = Math.max(BEAT_LEAST, Math.min(BEAT_MOST, Number.isFinite(this.since) && this.since < 2 * BEAT_MOST ? this.since : BEAT_GUESS));
    if (this.gone >= ROLL_TURN) { this.way = -this.way; this.gone = 0; }
    this.gone++;
    this.angle += ROLL_STEP * this.way;
    this.toX = cx + ROLL_REACH * r * Math.cos(this.angle);
    this.toY = cy + ROLL_REACH * r * Math.sin(this.angle);
    if (!this.live) {
      // A hand not on the glass comes down where the last place would have been, and rolls from there.
      this.x = cx + ROLL_REACH * r * Math.cos(this.angle - ROLL_STEP * this.way);
      this.y = cy + ROLL_REACH * r * Math.sin(this.angle - ROLL_STEP * this.way);
      this.vx = this.vy = 0;
    }
    this.fromX = this.x; this.fromY = this.y; this.fromVX = this.vx; this.fromVY = this.vy;
    this.t = 0; this.take = ROLL_TAKE * beat;
    this.kick = depth; this.hold = ROLL_HOLD * r; this.since = 0;
  }

  /** One step of `dt` seconds: the weight along its roll, and the depth it bears. */
  step(dt: number): void {
    if (!(dt > 0) || !Number.isFinite(dt) || !(this.since < Infinity)) return;
    this.since += dt;
    this.t = Math.min(this.take, this.t + dt);
    const D = this.take, tau = this.t / D;
    const [x, dx] = reach(this.fromX, this.fromVX * D, this.toX, tau);
    const [y, dy] = reach(this.fromY, this.fromVY * D, this.toY, tau);
    this.x = x; this.y = y;
    this.vx = tau < 1 ? dx / D : 0; this.vy = tau < 1 ? dy / D : 0;
    // On over ROLL_ON; off, once the kicks have stopped, over ROLL_UP.
    this.on = this.since > ROLL_LIFT_AFTER ? Math.max(0, this.on - dt / ROLL_UP) : Math.min(1, this.on + dt / ROLL_ON);
    const ease = 0.5 * (1 - Math.cos(Math.PI * this.on));
    this.depth = this.kick * ease * (this.hold + (1 - this.hold) * this.stroke(this.since));
  }

  /**
   * A forgotten hand is a new hand: every field back where the class starts it.
   *
   * What was reported: the same song rendered twice from the same seed drew 232
   * of 240 frames differently on the Mac, the pixels parting at the frame of the
   * song's first kick (frame 8) and the plate's readings one frame after. What
   * was measured: with both renders' GPU calls written down side by side, the
   * only call that differed in that frame was the upload of the glass, and the
   * hand under it stood at angle 3.1 with 2 kicks gone in one render and at 4.3
   * with 3 gone in the next, starting from the very place the render before had
   * been rolling to. A render forgets the glass when it begins, and this let the
   * glass up and kept where the hand was on its way round the dish, which way it
   * was going and how far it was from its turn. So a render's first kick came
   * down wherever the last render (or the show before it) had left the hand. It
   * is the same for a plate put back from a snapshot and for a cleared one: what
   * is forgotten has to be all of it, or the same show is two different films.
   */
  forget(): void {
    this.x = this.y = this.fromX = this.fromY = this.toX = this.toY = 0.5;
    this.vx = this.vy = this.fromVX = this.fromVY = 0;
    this.t = this.take = 1;
    this.angle = ROLL_FROM; this.way = 1; this.gone = 0;
    this.depth = this.kick = this.hold = this.on = 0; this.since = Infinity;
  }
}
