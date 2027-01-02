/**
 * What the sound in the room says about the song that was named (PLAN.md 54r-6k).
 *
 * A song ends when the room has been silent for a while. That was asked as "how long since anything was
 * heard", and naming a song did not enter into it: a song named by hand in a quiet room, before the band
 * had started, was already five seconds silent when it was named, and was dropped at the next half-second
 * tick, its score and its lanes with it. Starting the count again at the name would only have given the band
 * five seconds to begin. A silence ends a song that has been heard, so one that has not been heard yet waits
 * for its sound, however long that takes.
 *
 * And a song named into a silence has not begun. Its clock runs from the name all the same (a show played
 * with a dead microphone still wants its score to move), so when the first sound comes the song starts
 * there, from its beginning: otherwise its map, learned from that first listen, would open with the wait.
 */

/** Silence this long ends a song that was playing. */
export const SILENCE_END_MS = 5_000;

export type Hearing =
  /** Named, and nothing heard since. */
  | 'waiting'
  /** The first sound after a wait: the song begins now. */
  | 'starts'
  | 'playing'
  /** It was heard, and the room has been silent for `SILENCE_END_MS`. */
  | 'over';

/** `lastLoudMs` is the last moment before now that the room was over the silence floor; all three on one clock. */
export function songHearing(loud: boolean, nowMs: number, namedMs: number, lastLoudMs: number): Hearing {
  const heard = lastLoudMs >= namedMs, silentFor = nowMs - lastLoudMs;
  // Between two songs of a set the gap is shorter than an ending: one named in it is playing as soon as it sounds.
  if (loud) return !heard && silentFor > SILENCE_END_MS ? 'starts' : 'playing';
  if (!heard) return 'waiting';
  return silentFor > SILENCE_END_MS ? 'over' : 'playing';
}
