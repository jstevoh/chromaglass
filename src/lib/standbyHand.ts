/**
 * The live stream's stand-by card as the engine may reach it (PLAN 54r-4).
 *
 * When the liquid ring's tries run out after lost GPUs, the engine puts the
 * stand-by card (liveStandby, PLAN 54r-0c) on the stream while the plate is
 * laid again, and takes it off once the plate holds. The engine bundles with
 * nothing from React (`npm run enginestate`), and liveShow, whose switch moves
 * the stream's sound with the card, keeps a React store, so the engine cannot
 * import it, not even lazily: a dynamic import still puts React in the
 * engine's bundle. (liveStandby itself has none since 54r-0c-2, but its own
 * switch would leave the sound behind.) So the stream
 * hands its switch in here when it loads, and the engine asks this slot. A
 * page that never loaded the stream has no stream to put a card on, and the
 * slot stays empty: that is the right answer, not a gap.
 */
export interface StandbyHand {
  /** Whether the card is on now, by anyone's hand. */
  on(): boolean;
  /** Put the card on, or take it off, with the stream's sound moved with it. */
  set(on: boolean): Promise<unknown>;
}

let hand: StandbyHand | null = null;

/** The stream gives its switch (lib/liveShow.ts, on load). */
export function handStandby(h: StandbyHand): void {
  hand = h;
}

/** The switch, or null where no stream has loaded. */
export const standbyHand = (): StandbyHand | null => hand;
