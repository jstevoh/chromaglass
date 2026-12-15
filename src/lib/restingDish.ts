/**
 * Evolve's hand on a dish left resting: what a light-show artist does to the
 * liquid when nothing is playing (PLAN 12-tv-loops-5g).
 *
 * What was reported. The TV's calm loops are the app's own renders with Evolve
 * on and nothing heard, half an hour each, and remade on the MacBook Pro on
 * 2026-12-14 three of the launch looks ran down: Chemical Clock faded to a dim
 * blue haze after about a minute (mean grey 31 to 55 against ~75, the same at
 * 512 and in the site's Permafrost film), Jellyfish Bloom's bells went flat
 * (its pattern at 0.48 of its median minute), and Lava Lamp nearly froze into
 * one flat bright patch (its quietest minute moved 2.3 keyframe steps against
 * a bar of 3). The owner: "lets get all of these fixed ASAP".
 *
 * Why. A real dish left alone does exactly what those films show: the dyes
 * mix toward one muddy colour or evaporate, a reaction runs down, the wax
 * settles into one body. Nothing on the plate is wrong; nobody is minding it.
 * Evolve with no music did two things: the dials' slow glides and palette turns
 * (lib/slowEvolve.ts), which repaint what is there and add nothing to it, and
 * its small drops (engine/frame/stepEvolve.ts), which stop as soon as the dish
 * reads full, however muddy what fills it, and on Chemical Clock carry no
 * colour at all, because the look's places are reagent places (a drop there
 * is activator, never dye: lib/areaCords.ts `musicDyeIn`). So the coloured
 * pools under its waves evaporated and nothing ever put colour back.
 *
 * What an artist does. Someone keeping a dish alive on the projector through a
 * quiet stretch does a few physical things, one at a time, and watches each
 * play out for half a minute before the next:
 *
 *   - **Feed** a drop of fresh dye, from a bottle of the look's own colours,
 *     where the dish has gone tired. Into a full dish they first lift a patch
 *     with a tissue (a blot), so the fresh colour has somewhere to go and is
 *     seen as itself rather than sinking into the mud. A real drop, with its
 *     volume (sim/dropSplash.ts `dropBottle`), two or three of them a second
 *     and a half apart, as a dropper is squeezed.
 *   - **Reagent** on a reaction dish: a drop of fresh activator in one of the
 *     look's places, which fires a new ring where the gel has recovered (the
 *     Oregonator's own rule; a drop into gel still refractory fires nothing).
 *   - **Heat** under a standing plate: a heat gun held under the floor for ten
 *     seconds, where the heavy liquid pools. Warmed, it swells lighter than the
 *     liquid over it and rises (the lamp's own cycle, gpu/fluid/constants.ts
 *     LAMP_GLASS), so a lava lamp whose wax has settled into one body sends up
 *     a plume, and a bottle's bells lift again.
 *   - **Tilt** a flat dish: a hand on the glass tips it a little one way for a
 *     quarter of a minute and lets it back. On the thin gap that is the
 *     colour's weight down the tipped plate (Darcy's g·sinθ·Δρ·h²/12μ, the same
 *     tip as the phone's and the Tilt knobs', lib/handTilt.ts), so heavy dye
 *     slides and light oil rises the other way, and the dish's layout changes
 *     the way a real one does. The plate itself stays put: Frame Sway is what
 *     would let the cover slide, and it is the look's (0 by default).
 *
 * Nothing here moves a dial or repaints: every move goes in through the same
 * physical tools a hand or the music uses (`dropBottle`, `thinPatch`, the area
 * heat `discHeat`, `pourLiquid`, the hand's tip), and the solver does the rest.
 * Nothing here moves the whole frame either, and nothing is driven by sound:
 * the hand only works while nothing is heard.
 *
 * When. Only with Evolve on, and only while the song over the last half minute
 * (`evolveLoud`, the same slow loudness Evolve's hands read) is under
 * REST_QUIET; a song ending hands the dish over to this hand as that loudness
 * falls, about a minute later, and the first sound heard takes it back. A first
 * move REST_FIRST_S after the rest begins, then one every REST_EVERY_S at the
 * look's own Evolve Speed of 0.25 (shorter for a livelier look, longer for a
 * calmer one, by the square root), jittered by half either way so it never
 * ticks. A held move (heat, tilt) is let go before the next is chosen.
 *
 * This file is the hand's plan: pure, its own clock in seconds, its own dice
 * (`DICE.rest`), so `npm run restingdish` can hold its pace and its picks with
 * no plate. `engine/frame/stepRest.ts` carries the moves out on the plate.
 */
import type { VisualizerSettings } from '../types';

/** Under this slow loudness (0..1, over half a minute) the dish is resting. */
export const REST_QUIET = 0.03;
/** Seconds of rest before the hand's first move. */
export const REST_FIRST_S = 6;
/** Seconds between moves at an Evolve Speed of 0.25, before the jitter. */
export const REST_EVERY_S = 24;
/** How far each gap is jittered either way, as a share of it. */
export const REST_JITTER = 0.4;
/** The gap's range, whatever the Evolve Speed. */
export const REST_EVERY_MIN_S = 12;
export const REST_EVERY_MAX_S = 75;

/** Drops in one feed, and the seconds between them. */
export const FEED_DROPS = 3;
export const FEED_DROP_GAP_S = 1.5;
/** A feed's drop: Keep Full's hand's drop at full (sim/keepFull.ts KEEP_FULL_DROP is 10) times this. */
export const FEED_DROP_SHARE = 0.8;
/** The blot before a feed into a full dish: its radius (share of the grid) and what it leaves at its middle. */
export const BLOT_R = 0.07;
export const BLOT_KEEP = 0.3;
/** Fuller than this share of the look's own amount, a feed blots first. */
export const BLOT_FROM = 0.85;

/** A drop of reagent: `pourLiquid` strength (the music's snare pours AREA_DROP 2 at a full hit). */
export const REAGENT_DOSE = 1.5;

/** The heat gun: seconds held, its reach (share of the grid) and its rate (the area heat's, lib/areaCords.ts AREA_HEAT_RATE, times this). */
export const HEAT_HOLD_S = 10;
export const HEAT_R = 0.09;
export const HEAT_AMOUNT = 1;
/** How far toward the floor the gun is held, as a share of the plate's reach that way. */
export const HEAT_FLOOR = 0.8;

/**
 * A wax lamp's feed: a piece of fresh wax this far across (a share of the
 * plate, the size of the lamp's own small bodies, lib/oilLay.ts LAVA_BODIES
 * 0.05 to 0.06), and while the lamp's colour reads under WAX_LOW of its own
 * amount, one at most every WAX_EVERY_S as it is minded.
 *
 * Sparing, and the reason is a shortcut under it. Where the lamp's colour is
 * going is not yet known: if the wax itself leaves the plate, fresh wax is
 * what a person would add; if only its colour fades (the dye's uniform fade,
 * PLAN 18g, reaching the oil's share), fresh wax tops up the colour but adds
 * oil that stays, and a lamp minded hard for an hour would fill with wax. So
 * a piece a minute at most and only once the lamp has lost two fifths of its
 * colour: about one lamp's worth of small bodies over half an hour at the
 * fade the TV loop showed. PLAN 12-tv-loops-5l keeps the wax's colour in
 * the wax, after which this rarely fires.
 */
export const WAX_R = 0.055;
export const WAX_EVERY_S = 60;
export const WAX_LOW = 0.6;

/** The tilt: how far (the phone's units, 1 its full tip), and its easing in, holding and easing out, seconds. */
export const TILT_TIP = 0.6;
export const TILT_IN_S = 4;
export const TILT_HOLD_S = 8;
export const TILT_OUT_S = 4;

export type RestMove = 'feed' | 'reagent' | 'heat' | 'tilt';

/** Which moves a dish takes, from the look on it. */
export interface RestDish {
  /** It holds dye a dropper can feed (not a clear-phase look). */
  feed: boolean;
  /** It runs a reaction a drop of activator restarts (Chemical Clock's gel). */
  reagent: boolean;
  /** It stands up, with a floor a heat gun can be held under (Lava Lamp, a bottle). */
  heat: boolean;
  /** It lies flat, so a hand can tip it. */
  tilt: boolean;
}

/** How much more often each move is picked than the others, where the dish takes it. */
export const REST_WEIGHTS: Readonly<Record<RestMove, number>> = { feed: 1, reagent: 0.7, heat: 0.9, tilt: 0.6 };

/**
 * The moves a look's dish takes. `clear` is a clear-phase layer (no dye laid
 * and a phase on it, as Evolve's `clearPhase` reads it), whose dye is meant to
 * stay clear, so it is not fed.
 */
export function restDish(s: Pick<VisualizerSettings, 'bzReaction' | 'plateUpright'>, clear: boolean,
  out: RestDish = { feed: false, reagent: false, heat: false, tilt: false }): RestDish {
  const upright = (s.plateUpright ?? 0) > 0.001;
  out.feed = !clear;
  out.reagent = (s.bzReaction ?? 0) > 0.05;
  out.heat = upright;
  out.tilt = !upright;
  return out;
}

/** The gap before the next move, seconds, at an Evolve Speed of `rate`, with `u` a draw in 0..1 for the jitter. */
export function restGap(rate: number, u: number): number {
  // At 0 (Lava Lamp's own Evolve Speed) the calmest gap, not none and not the default's: Evolve at 0 still moves, slowest.
  const r = Number.isFinite(rate) ? Math.max(0.01, rate) : 0.12;
  const base = Math.max(REST_EVERY_MIN_S, Math.min(REST_EVERY_MAX_S, REST_EVERY_S * Math.sqrt(0.25 / r)));
  return base * (1 - REST_JITTER + 2 * REST_JITTER * Math.max(0, Math.min(1, u)));
}

/** The tip of a tilt `t` seconds in: eased up, held, eased back (a raised cosine each way), 0..1. */
export function tiltShape(t: number): number {
  if (!(t > 0)) return 0;
  if (t < TILT_IN_S) return 0.5 - 0.5 * Math.cos(Math.PI * t / TILT_IN_S);
  if (t < TILT_IN_S + TILT_HOLD_S) return 1;
  const o = t - TILT_IN_S - TILT_HOLD_S;
  if (o < TILT_OUT_S) return 0.5 + 0.5 * Math.cos(Math.PI * o / TILT_OUT_S);
  return 0;
}
const TILT_S = TILT_IN_S + TILT_HOLD_S + TILT_OUT_S;

/** What the hand is doing this step, for the plate to carry out. */
export interface RestNow {
  /** A move begun this step (its first drop, the gun's first second, the tip's start), or null. */
  begun: RestMove | null;
  /** A feed's drop falling this step (the first of them and each after FEED_DROP_GAP_S). */
  drop: boolean;
  /** Seconds of heat to give this step (0 when the gun is not held). */
  heatS: number;
  /** The tip, in the phone's units, on the screen's axes. */
  tiltX: number;
  tiltY: number;
}

/** The dice the hand draws from: `DICE.rest` on the plate, a seeded stand-in in the check. */
export interface RestDice { float(): number }

/**
 * The hand: its clock, its held move and its count of each move. One per
 * visualizer, stepped once a solver step by `stepRest`.
 */
export class RestingHand {
  /** Seconds the dish has rested (0 while something is heard). */
  restS = 0;
  /** Seconds left until the next move is chosen. */
  private nextS = REST_FIRST_S;
  private held: RestMove | null = null;
  private heldS = 0;
  private dropsLeft = 0;
  private dropInS = 0;
  private angle = 0;
  private last: RestMove | null = null;
  /** The moves begun since the show opened, for the harness (`chromaglassDebug().autoEvents.rested`). */
  readonly count: Record<RestMove, number> = { feed: 0, reagent: 0, heat: 0, tilt: 0 };
  readonly now: RestNow = { begun: null, drop: false, heatS: 0, tiltX: 0, tiltY: 0 };

  /** Lets go of everything at once (a sound heard, a look laid, the show stopped): the tip back to level. */
  letGo(): void {
    this.restS = 0; this.nextS = REST_FIRST_S;
    this.held = null; this.heldS = 0; this.dropsLeft = 0; this.dropInS = 0;
    const n = this.now;
    n.begun = null; n.drop = false; n.heatS = 0; n.tiltX = 0; n.tiltY = 0;
  }

  /**
   * One step of `dt` seconds. `heard` the slow loudness (`evolveLoud`), `rate`
   * the look's Evolve Speed, `dish` the moves it takes. Fills and returns
   * `now`. A loud enough sound lets go at once.
   */
  step(dt: number, heard: number, rate: number, dish: RestDish, dice: RestDice): RestNow {
    const n = this.now;
    n.begun = null; n.drop = false; n.heatS = 0;
    const t = Number.isFinite(dt) ? Math.max(0, Math.min(0.25, dt)) : 0;
    const quiet = heard < REST_QUIET;
    /*
      A sound takes the dish back at once, except a tip, which is eased back
      from where it is: a hand lets go of a tipped dish by setting it down,
      and a tip dropped to level in one step would jolt every liquid on it.
    */
    if (!quiet) {
      if (this.held !== 'tilt') { this.letGo(); return n; }
      if (this.heldS < TILT_IN_S + TILT_HOLD_S) {
        const s = tiltShape(this.heldS);
        this.heldS = TILT_IN_S + TILT_HOLD_S + Math.acos(Math.max(-1, Math.min(1, 2 * s - 1))) * TILT_OUT_S / Math.PI;
      }
      this.restS = 0;
    } else {
      this.restS += t;
    }

    // A held move runs on.
    if (this.held === 'feed') {
      this.dropInS -= t;
      if (this.dropsLeft > 0 && this.dropInS <= 0) { n.drop = true; this.dropsLeft--; this.dropInS = FEED_DROP_GAP_S; }
      if (this.dropsLeft === 0) this.held = null;
    } else if (this.held === 'heat') {
      this.heldS += t;
      n.heatS = Math.min(t, Math.max(0, HEAT_HOLD_S - (this.heldS - t)));
      if (this.heldS >= HEAT_HOLD_S) this.held = null;
    } else if (this.held === 'tilt') {
      this.heldS += t;
      const k = TILT_TIP * tiltShape(this.heldS);
      n.tiltX = Math.cos(this.angle) * k; n.tiltY = Math.sin(this.angle) * k;
      if (this.heldS >= TILT_S) { this.held = null; n.tiltX = 0; n.tiltY = 0; }
    }
    if (this.held) return n;
    if (!quiet) { this.letGo(); return n; }

    this.nextS -= t;
    if (this.nextS > 0) return n;
    this.nextS = restGap(rate, dice.float());
    const move = pickMove(dish, this.last, dice.float());
    if (!move) return n;
    this.last = move;
    this.count[move]++;
    n.begun = move;
    if (move === 'feed') {
      this.held = 'feed'; this.dropsLeft = FEED_DROPS - 1; this.dropInS = FEED_DROP_GAP_S; n.drop = true;
      if (this.dropsLeft === 0) this.held = null;
    } else if (move === 'heat') {
      this.held = 'heat'; this.heldS = t; n.heatS = t;
    } else if (move === 'tilt') {
      this.held = 'tilt'; this.heldS = 0; this.angle = dice.float() * Math.PI * 2;
    }
    return n;
  }
}

/**
 * Which move, by REST_WEIGHTS over the moves the dish takes, the last one at
 * half its weight so the hand varies what it does. `u` a draw in 0..1. Null
 * when the dish takes none.
 */
export function pickMove(dish: RestDish, last: RestMove | null, u: number): RestMove | null {
  const moves: RestMove[] = ['feed', 'reagent', 'heat', 'tilt'];
  let total = 0;
  for (const m of moves) if (dish[m]) total += REST_WEIGHTS[m] * (m === last ? 0.5 : 1);
  if (!(total > 0)) return null;
  let x = Math.max(0, Math.min(0.999999, u)) * total;
  for (const m of moves) {
    if (!dish[m]) continue;
    x -= REST_WEIGHTS[m] * (m === last ? 0.5 : 1);
    if (x < 0) return m;
  }
  return null;
}
