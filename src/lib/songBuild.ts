/*
  How far up a build the song has climbed, 0 to 1, for every hand that winds up
  with one (PLAN 57-32). The rock (57-30) and the air (57-31) each came with
  this reading, the same sum written twice, and two hands that wind up together
  must not be able to drift apart when one of them is tuned.

  By the square of the beats since the build was heard, all the way in
  `WIND_BEATS` (three bars), or by how far its loudness has climbed, whichever
  is further on. Loudness alone reaches the top on one real record in four, and
  real builds are heard two to seven seconds before their drop; the six records
  that says were read are described in rockStyles.ts. The loudness counts from
  what it was when the build was heard, so one recognised already loud starts
  where every other does. It keeps the most it has reached: the tension wavers
  by a tenth from bar to bar, and a hand winding up does not wind down.
*/
import type { SongShapeState } from './songShape';

const WIND_BEATS = 12;
const TENSION_FROM = 0.5;

/** What a hand keeps of the build it is in: how far up it is, when it was heard and how tense it was then. */
export interface Winding { wound?: number; buildAt?: number; buildFrom?: number }

const clamp01 = (x: number): number => (x > 0 ? (x < 1 ? x : 1) : 0);

/** One reading: brings `w` up to now, at `beat` seconds a beat. Whether the song is in a build; out of one the hand is unwound. */
export function windUp(w: Winding, shape: Readonly<SongShapeState>, beat: number): boolean {
  if (shape.section !== 'build') { w.wound = 0; w.buildAt = undefined; return false; }
  if (w.buildAt === undefined) { w.buildAt = shape.time; w.buildFrom = shape.tension; }
  const by = clamp01((shape.time - w.buildAt) / beat / WIND_BEATS), from = Math.max(TENSION_FROM, w.buildFrom ?? 0);
  w.wound = Math.max(w.wound ?? 0, by * by, from < 1 ? clamp01((shape.tension - from) / (1 - from)) : 0);
  return true;
}
