/**
 * What a look does at the drop (PLAN 57-70, the scaffold; 57-70a Flood and
 * 57-70b Stir, its first two rows; 57-71 for the menu the other rows come
 * from).
 *
 * What was asked for (the owner, 2026-12-27): "On the lava pop, it would be
 * cool if the overall flow/liquid movement sped up at the drop", and then, of
 * every look, "there should be different things that can happen at the drop
 * that matches what other things are going on in the various presets". Until
 * now a drop reached the dish one way, through the hand that rocks it
 * (rockStyles.ts): one throw, the same on every look that rocks. Here a look
 * names one **move**, a thing a projectionist does to the dish when the beat
 * lands, and the frame rides it for as long as the passage lasts.
 *
 * Three parts, each pure:
 *
 *   - `DROP_MOVES`, the table: a row's label and hint for the picker, and
 *     whether it is a **throw** (it lands on the beat and is gone in about a
 *     bar, as a drop of soap let fall is) or a **hold** (it comes up over
 *     about a beat and stays for the passage, as liquid run in under the
 *     glass does, until the band breaks down or goes quiet).
 *   - the tracker (`dropLevel`): the song's shape in, one level 0..1 out, the
 *     same for every row of a kind, scaled by how big the drop was.
 *   - the ride (`dropMoveStep`): the level times the look's amount, turned
 *     into what that one move does to the dish, as numbers to **add** to the
 *     frame's own settings, plus a hand on the cover glass.
 *
 * Why never the solver's clock. The plainest way to make everything move
 * faster is a larger time step. 38u-6 took the music off the clock for good
 * reason: it speeds the film of the liquid, not the liquid, and every look
 * answers it alike. Each row here changes a real quantity instead.
 *
 * **Flood** (a hold). Between two plates the liquid's speed for a given push
 * is the push times the gap squared over the viscosity, so a deeper pool
 * runs faster everywhere at once. The gap under the cover glass is the
 * liquid's volume over the glass's area (lib/cover.ts), so the move runs
 * `FLOOD_ML` more liquid in at the rim and takes it off again when the
 * passage ends. Measured on Lava Pop's liquid in the solver (`npm run
 * dropmoves`, a made plate rocked to and fro): the gap goes from 2.00 mm to
 * 2.41, the pool runs 1.37 times faster while it is held (1.81 times at
 * amount 2, a gap of 2.83 mm), and the picture draws in by 8.5% as the new
 * liquid arrives, at 4.8% a second at its fastest, because that liquid
 * enters at the rim and has to go somewhere. It opens out again as the
 * liquid leaves. Three rules came out of the measuring and are held here,
 * not in the frame:
 *
 *   - It arrives and leaves at `FLOOD_ML_S` at most. Put in over half a
 *     second the same liquid crossed the plate 17 times faster than the pool
 *     moves and took three substeps a step; over a bar it costs one.
 *   - The glass's weight is taken as the liquid arrives (`hand` below zero),
 *     because 13 mL is exactly what the glass's own weight holds on Lava
 *     Pop's carrier: a drop more with the weight left on runs into the bead
 *     and off the dish.
 *   - It is never pressed out. A hand pressing the glass down to hurry the
 *     liquid away put 3.8 to 28 mL off the dish; taken off at the rim the
 *     pool comes back to 2.00 mm with nothing lost.
 *
 *   Lifting the glass alone, with no liquid added, was measured too: the
 *   rim's bead feeds 6% and then air comes in under the glass.
 *
 * **Stir** (a hold). The stir dial raised by `STIR_DIAL` from the drop until
 * the passage ends. It began as a throw, one stroke gone in a bar, and the
 * solver read that at 1.13 times over its bar (1.25 at its peak): a liquid
 * this thick has hardly started to move before a stroke that short is over.
 * Held, the pool runs 1.84 times faster at 1.92 times the cost of a step
 * (3.18 times at amount 2, at 3.29 times the cost), the picture's centre
 * and radius hold, and under 3% of the motion it adds is the pool turning
 * as one piece. It is the row to name where "clearly faster" matters most.
 * Said plainly: the stir it raises is the solver's
 * curl of noise at many sizes, a stand-in for a rod drawn through the
 * liquid, not the rod (57-70d would replace it with a real stroke), and
 * Lava Pop's own preset keeps that dial at 0 because a steady 0.5 tore its
 * cells (38w-1). What this one does to the cells is for the film to say;
 * the check prints how crisp the dye is left.
 *
 * The frame's whole part (57-70's wiring): each frame call `dropMoveStep`
 * with the look's `dropMove` and `dropAmount`, add `out.liquidMl` and
 * `out.turbulenceScale` to the values it was about to give the solver
 * (after the cords, clamped to each dial's range), and add `out.hand` to the
 * hand on the cover glass. With the move 'none', or the amount 0, and
 * nothing left to take back off the dish, all three are exactly 0: the
 * frame's numbers are today's, value for value.
 *
 * Nothing here moves the picture as a whole, and no row may: the owner is
 * made sick by it. A row changes what the liquid does inside the dish.
 *
 * Pure, and nothing is allocated in it: the frame loop calls it every frame.
 */
import type { SongEvent, SongSection } from './songShape';
import { HAND_PA, weightPressure } from './cover';

export type DropMoveId = 'none' | 'flood' | 'stir';
export type DropMoveKind = 'throw' | 'hold';

export interface DropMoveRow {
  /** The picker's word for it. */
  label: string;
  /** One line under the picker: what happens in the dish. */
  hint: string;
  kind: DropMoveKind;
}

export const DROP_MOVES: Record<DropMoveId, DropMoveRow> = {
  none: { label: 'None', hint: 'Nothing extra happens at the drop.', kind: 'throw' },
  flood: {
    label: 'Flood',
    hint: 'More liquid runs in under the glass at the drop. The pool deepens and everything in it runs faster until the song breaks down.',
    kind: 'hold',
  },
  stir: {
    label: 'Stir',
    hint: 'Stirring starts on the drop: the liquid swirls about twice as fast until the song breaks down, then settles.',
    kind: 'hold',
  },
};

/** The rows in the picker's order. */
export const DROP_MOVE_IDS: readonly DropMoveId[] = ['none', 'flood', 'stir'];

/** The look's amount dial: 0 is no move, 1 the measured one, 2 twice it. */
export const DROP_AMOUNT_RANGE = [0, 2] as const;

/**
 * The longest a hold stays without the song breaking down, in bars. Eight is
 * the usual length of a drop's passage in four-bar music; a song that never
 * breaks down (a long steady groove) would otherwise keep the dish flooded
 * for good, which is no longer a thing that happened at the drop.
 */
export const HOLD_BARS = 8;
/** A throw's rise, as a share of a bar: on the beat to the ear, never a step for the solver. */
export const THROW_ATTACK = 1 / 16;
/** The faintest drop still makes this much of the move (the contract of 57-71: 0.3..1). */
export const DROP_FAINTEST = 0.3;

/** Flood's liquid at amount 1, mL: what lifts Lava Pop's glass from 2.00 mm to the gap its own weight holds (2.41). */
export const FLOOD_ML = 13;
/** The fastest Flood's liquid arrives or leaves, mL a second: 13 mL over a bar at 120 beats a minute. */
export const FLOOD_ML_S = 6.5;
/**
 * Stir at amount 1, on the stir dial. Held at 0.25 the pool ran 2.85 times
 * faster and a step's Courant number was 2.97 times the untouched plate's,
 * over the menu's "no more than twice"; this is the stir that stays inside
 * it. The amount dial at 2 goes past, knowingly, as Flood's does, and stops
 * at 0.28: at 0.5 the pool ran 6.8 times faster at 6.4 times the cost, and
 * 38w-1 filmed a steady 0.5 tearing Lava Pop's cells into smears within a
 * second.
 */
export const STIR_DIAL = 0.14;
/**
 * The fastest Stir's applied dial rises or falls, dial units a second:
 * `STIR_DIAL` over a beat at 120 beats a minute. A normal drop at amount 1
 * already ramps `st.hold` at that pace, so it adds no lag there, while a move
 * change, a look fade landing on or leaving Stir, and switching away mid-drop
 * ramp over a beat instead of jumping in one frame.
 */
export const STIR_DIAL_S = 0.28;

/** How big the move is for the drop heard at `lastDrop`: that drop's own strength, 0.3 at the faintest. A drop the list no longer holds counts as a full one. */
export function dropStrength(events: readonly SongEvent[] | null | undefined, lastDrop: number | null): number {
  if (lastDrop === null || !events) return 1;
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.kind === 'drop' && e.at === lastDrop) return Math.max(DROP_FAINTEST, Math.min(1, e.strength));
  }
  return 1;
}

/** A throw's level `u` bars after its drop: up over `THROW_ATTACK`, then falling away as a struck thing does, gone a bar later. */
export function throwShape(u: number): number {
  if (!(u >= 0)) return 0;
  if (u < THROW_ATTACK) return u / THROW_ATTACK;
  const d = 1 - (u - THROW_ATTACK);
  return d > 0 ? d * d : 0;
}

/** What the ride remembers between frames. One per plate; `dropMoveNew` makes it. */
export interface DropMoveState {
  /** The drop being ridden (its `at`), or null. */
  at: number | null;
  /** That drop's strength, 0.3..1. */
  peak: number;
  /** A hold has let go of this drop. */
  released: boolean;
  /** The hold's level now, 0..1. */
  hold: number;
  /** Flood's liquid on the dish now, mL over the look's own. */
  floodMl: number;
  /** Stir's applied dial now, over the look's own. */
  stir: number;
  /** The last frame's clock, to see a new song start it again. */
  time: number;
  /** What the frame adds this frame: written in place, never a new object. */
  out: DropMoveOut;
}

export interface DropMoveOut {
  /** The tracker's level, 0..1, before the amount: for a status line and the checks. */
  level: number;
  /** mL to add to the look's `liquidMl`. */
  liquidMl: number;
  /** To add to the stir dial (`turbulenceScale`). */
  turbulenceScale: number;
  /** To add to the hand on the cover glass, -1 lifting to 1 pressing. Never above 0: no row presses. */
  hand: number;
}

export function dropMoveNew(): DropMoveState {
  return { at: null, peak: 1, released: true, hold: 0, floodMl: 0, stir: 0, time: 0, out: { level: 0, liquidMl: 0, turbulenceScale: 0, hand: 0 } };
}

/**
 * Clear a plate's active flood and stir after Clear, Drain or a fresh lay.
 * Keeps `at` and `time` so a plate wiped mid-passage waits for the next drop
 * rather than re-pouring straight onto clean glass; a restarted song (`time <
 * st.time`) still clears `at` inside `dropLevel`.
 */
export function dropMoveReset(st: DropMoveState): void {
  st.released = true;
  st.hold = 0;
  st.floodMl = 0;
  st.stir = 0;
  st.out.level = 0;
  st.out.liquidMl = 0;
  st.out.turbulenceScale = 0;
  st.out.hand = 0;
}

/** Copy a plate's drop move state and its reused output record for Undo snapshots. */
export function dropMoveClone(st: DropMoveState): DropMoveState {
  return { ...st, out: { ...st.out } };
}

export interface DropMoveInput {
  move: DropMoveId;
  /** The look's amount, 0..2. */
  amount: number;
  /** The song shape's clock, seconds (`SongShapeState.time`), and the frame's length on it. */
  time: number;
  dt: number;
  /** One bar of the song, seconds; 2 when the tempo is not known. */
  barSeconds: number;
  section: SongSection;
  /** `SongShapeState.lastDrop`. */
  lastDrop: number | null;
  /** The song's events, newest last, to read the drop's strength from. */
  events: readonly SongEvent[] | null | undefined;
  /** The look's cover glass, grams: Flood takes its weight as the liquid arrives. */
  coverWeight: number;
}

/**
 * The tracker: one frame of the level for a move of `kind`. A throw is read
 * straight off the time since its drop, so a look switched to after the
 * stroke was made does not make it late. A hold follows: up at a whole
 * level a beat, down at a whole level a bar, so a look switched to in the
 * middle of a drop's passage comes up to it and does not jump.
 */
export function dropLevel(st: DropMoveState, kind: DropMoveKind, i: DropMoveInput): number {
  const bar = i.barSeconds > 0.5 && i.barSeconds < 8 ? i.barSeconds : 2;
  if (i.time < st.time) { st.at = null; st.released = true; }
  st.time = i.time;
  if (i.lastDrop !== null && i.lastDrop !== st.at && i.time >= i.lastDrop) {
    st.at = i.lastDrop;
    st.peak = dropStrength(i.events, i.lastDrop);
    st.released = false;
  }
  const since = st.at === null ? Infinity : i.time - st.at;
  if (!st.released && (i.section === 'breakdown' || i.section === 'quiet' || since > HOLD_BARS * bar)) st.released = true;
  const want = st.released ? 0 : st.peak;
  const dt = i.dt > 0 ? Math.min(i.dt, 0.25) : 0;
  if (st.hold < want) st.hold = Math.min(want, st.hold + dt / (bar / 4));
  else if (st.hold > want) st.hold = Math.max(want, st.hold - dt / bar);
  return kind === 'hold' ? st.hold : st.peak * throwShape(since / bar);
}

/**
 * One frame of the ride. Returns `st.out`, written in place.
 *
 * Flood's liquid is followed here whatever the move is now: a look changed,
 * or the picker set to None, in the middle of a flood still has that liquid
 * on its dish, and it leaves at the same `FLOOD_ML_S` it would have, never
 * in one frame.
 */
export function dropMoveStep(st: DropMoveState, i: DropMoveInput): DropMoveOut {
  const row = DROP_MOVES[i.move] ?? DROP_MOVES.none;
  const level = dropLevel(st, row.kind, i);
  const amount = Math.max(DROP_AMOUNT_RANGE[0], Math.min(DROP_AMOUNT_RANGE[1], i.amount > 0 ? i.amount : 0));
  const drive = i.move === 'none' ? 0 : level * amount;
  const dt = i.dt > 0 ? Math.min(i.dt, 0.25) : 0;

  const wantMl = i.move === 'flood' ? FLOOD_ML * drive : 0;
  const most = FLOOD_ML_S * dt;
  st.floodMl += Math.max(-most, Math.min(most, wantMl - st.floodMl));
  if (st.floodMl < 1e-9) st.floodMl = 0;

  const wantStir = i.move === 'stir' ? STIR_DIAL * drive : 0;
  const mostStir = STIR_DIAL_S * dt;
  st.stir += Math.max(-mostStir, Math.min(mostStir, wantStir - st.stir));
  if (st.stir < 1e-9) st.stir = 0;

  const out = st.out;
  out.level = level;
  out.liquidMl = st.floodMl;
  // The glass's weight comes off in step with the liquid: all of it by the time the pool holds what that weight could.
  out.hand = st.floodMl > 0 ? -Math.min(1, st.floodMl / FLOOD_ML) * weightPressure(i.coverWeight) / HAND_PA : 0;
  out.turbulenceScale = st.stir;
  return out;
}
