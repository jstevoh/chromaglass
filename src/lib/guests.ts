import { useSyncExternalStore } from 'react';
import type { GuestsStatus, RemoteMessage } from './remoteProtocol';

/**
 * Who is playing as a guest, as the relay last said (PLAN 14m-guest).
 *
 * The relay holds this, not the app: the key, the level and the plate are
 * asked of every hand before it reaches the plate, and a kill has to work with
 * the display's page busy or gone. So the desk and the phone each only show
 * the relay's copy and ask it for changes, and neither keeps one of its own
 * that could say "closed" while a guest still plays.
 *
 * A store of its own, not a prop. The link lives at the top of the app, the
 * Guests rows at the bottom of the desk's Phone panel and of the phone's
 * remote, and the panel between them redraws only when the number of linked
 * phones changes. `null` is no relay, or no word from it yet (an older server
 * never sends one), and the rows are not drawn at all.
 */

type Send = (message: RemoteMessage) => void;

let status: GuestsStatus | null = null;
let door: Send | null = null;
const listeners = new Set<() => void>();

const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
const read = () => status;

/** The link's word: the relay's status with the way back to it, or null when the socket closed. */
export function putGuests(next: GuestsStatus | null, send?: Send) {
  if (!next && !status) return;
  status = next;
  door = next ? send ?? door : null;
  for (const fn of listeners) fn();
}

export function useGuests(): GuestsStatus | null {
  return useSyncExternalStore(subscribe, read, read);
}

/** Let guests in, put them all out, set the level or the plate for the next to join. */
export function setGuests(change: { open?: boolean; level?: number; plate?: number }) {
  door?.({ type: 'guests-set', ...change });
}

/** One guest to a plate of their own (PLAN 36f). */
export function setGuestPlate(id: number, plate: number) {
  door?.({ type: 'guest-plate', id, plate });
}

/** The address on a guest's card. Their key, never the show's. */
export function guestHref(origin: string, key: string): string {
  return `${origin}/?guest=1&key=${encodeURIComponent(key)}`;
}
