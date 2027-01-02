/**
 * The clocks of the things on the stage that turn on their own: the gel
 * wheel over the lamp and the moiré pack's upper sheet (PLAN 45a). Each is in
 * turns, kept in [0, 1), and advanced once a frame by the visualizer's loop on
 * the frame's real seconds, so a change of speed changes the rate from where
 * the wheel or the sheet stands, rather than jumping it to speed * time.
 *
 * Moved here from the visualizer's loop (19ai-10) when the sheet's clock
 * joined the gel's: one plain object, mutated in place, no per-frame objects.
 * The projectors' shutter vanes (PLAN 51a) and lamp filaments (PLAN 51a-5) are
 * walked here too, on the same real seconds: a vane and a filament are things
 * on the stage that move on their own once a hand has turned them
 * (lib/projectorBank.ts). So is a focus dissolve's rack
 * (PLAN 51c, lib/focusDissolve.ts), on the show clock rather than the real
 * seconds, because the look fade it hides runs on that clock.
 */

import { walkLamps, walkShutters, type BankSettings } from './projectorBank.ts';
import { rackClock, startDeckRack, startRack, walkRack, type DissolvePlan, type RackClock } from './focusDissolve.ts';
import { showNow } from './showClock.ts';
import { fireLamp, type FireLamp } from './fireLamp.ts';
import { edgeLamp, type EdgeLamp } from './edgeLamp.ts';
import { CUT_PACE, gelsOn, type CutSettings } from './cutGels.ts';

export interface StageClocks {
  /** The gel wheel's turn (gelSpeed, turns a minute). */
  gel: number;
  /** The upper moiré sheet's spin (moireSpin, turns a minute; negative turns it back). */
  moire: number;
  /**
   * How far the lumia's motor has run ahead of the show's own seconds (or behind, below 0), in
   * seconds (Lumia Speed, PLAN 59-48). Kept as a lead and not as a clock of its own so that at
   * Lumia Speed 1 it is 0 whatever the frames were, and the metal stands exactly where the
   * show's seconds put it before there was a dial.
   */
  lumia: number;
  /** Cut Gels' moves (lib/cutGels.ts): counted up and not wrapped, because which arrangement comes next is read off the whole number. */
  cut: number;
  /** The speed the hand is going at, which follows Cut Speed with some weight; below 0 while the glass is bare. */
  cutPace: number;
  /** Each projector's shutter vane, 0 open to 1 shut: A's, then B's. */
  shutters: Float32Array;
  /** Each projector's lamp filament state as effective variac voltage, [0, VARIAC_MAX]: A's, then B's. */
  lamps: Float32Array;
  /** Each projector's focus dissolve, its share in `rack.share` (lib/focusDissolve.ts). */
  rack: RackClock;
  /** The fires under the dish, walked by engine/frame/firelight.ts while Firelight is up (lib/fireLamp.ts, PLAN 62-2). */
  fire: FireLamp;
  /** The lamps round the dish and the drum's torches, walked by engine/frame/edgelight.ts while Edge Lamps is up (PLAN 62-4). */
  edge: EdgeLamp;
}

export function stageClocks(): StageClocks {
  return { gel: 0, moire: 0, lumia: 0, cut: 0, cutPace: -1, shutters: new Float32Array(2), lamps: new Float32Array([1, 1]), rack: rackClock(), fire: fireLamp(), edge: edgeLamp() };
}

/** Seconds the hand takes to come most of the way to a faster speed, and to a slower one. */
const PACE_UP = 1.5, PACE_DOWN = 3;

/**
 * The lumia's motor (PLAN 59-48): its lead on the show's seconds grows by what Lumia Speed is
 * over 1, on the frame's real seconds, so a change of speed changes the rate from where the
 * metal stands. Walked only while the show runs, as the show's seconds are.
 */
export function turnLumia(c: StageClocks, realDt: number, speed: number | undefined): void {
  c.lumia += realDt * (Math.max(0, speed ?? 1) - 1);
}

export function turnClocks(c: StageClocks, realDt: number, s: { gelSpeed?: number; moireSpin?: number } & Partial<CutSettings> & BankSettings): void {
  c.gel = (c.gel + realDt * (s.gelSpeed ?? 0.5) / 60) % 1;
  const m = (c.moire + realDt * (s.moireSpin ?? 0) / 60) % 1;
  c.moire = m < 0 ? m + 1 : m;
  if (gelsOn(s)) {
    /*
      The hand has weight: it takes about a second and a half to come up to a
      new speed and three to fall back. A cord from the song's level rises and
      falls with every bar; followed exactly, the pieces lurched on each beat,
      and this makes it a run-up through a build and a coast after it. Pieces
      just laid down start at their own speed.
    */
    const ask = s.cutSpeed ?? 1;
    if (c.cutPace < 0) c.cutPace = ask;
    c.cutPace += (ask - c.cutPace) * (1 - Math.exp(-realDt / (ask > c.cutPace ? PACE_UP : PACE_DOWN)));
    c.cut += realDt * c.cutPace * CUT_PACE;
  } else c.cutPace = -1;
  walkShutters(c.shutters, s, realDt);
  walkLamps(c.lamps, s, realDt);
  walkRack(c.rack, showNow());
}

/**
 * A focus dissolve over `seconds` (PLAN 51c) on the projectors a Go changes:
 * the front's, and the back's while its plate follows the front's look; for a
 * Go to the back plate (`back`) with two projectors on the wall (`two`), the
 * back's alone, the front holding sharp (Epic Rig's one layer held while the
 * other racks). With one projector both plates are in its one beam, so a Go
 * to the back plate racks it.
 */
export function rackStage(c: StageClocks, seconds: number, back: boolean, backFollows: boolean, two: boolean): DissolvePlan {
  return startRack(c.rack, showNow(), seconds, !back || !two, back || backFollows);
}

/** A deck dissolve over `seconds` to projector `to` (PLAN 51c-2, lib/deckDissolve.ts): the other racks out, `to` racks in. */
export function rackDeck(c: StageClocks, seconds: number, to: 0 | 1): void {
  startDeckRack(c.rack, showNow(), seconds, to);
}
