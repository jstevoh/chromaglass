/**
 * Whether the audio input cable (a microphone or USB interface) ended while
 * the show was listening to it, held where the desk header, the Sound panel
 * and the phone layout can all read it (PLAN.md 14g, 14ad-1, 24.2).
 *
 * Why a holder here rather than a prop, as app/systemHeardNow.ts: the one who
 * knows is `useSoundSource` (it owns `track.onended` and listens for
 * `devicechange` to reopen the input), the ones who say it are `SoundPanel`,
 * `DeskHeader` and `PhoneStage`, and between them is App(), which is over its
 * size ceiling and may not grow (`npm run sizes`).
 */
import { useSyncExternalStore } from 'react';

export interface InputLostInfo {
  /** The device id to watch for on `devicechange`, or '' when only any input can be matched. */
  deviceId: string;
  /** The track's label when it dropped, for the warning text. */
  label: string;
}

let now: InputLostInfo | null = null;
const listeners = new Set<() => void>();

export function publishInputLost(next: InputLostInfo | null): void {
  const same = next === now
    || (!!next && !!now && next.deviceId === now.deviceId && next.label === now.label);
  if (same) return;
  now = next;
  for (const fn of listeners) fn();
}

export function readInputLost(): InputLostInfo | null {
  return now;
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** The dropped input to warn about, or null when no cable has dropped. */
export function useInputLost(): InputLostInfo | null {
  return useSyncExternalStore(subscribe, () => now, () => null);
}

/** The warning text shown on the desk and the phone when an input drops. */
export function inputLostWords(info: InputLostInfo): string {
  const name = info.label.trim() || 'Audio input';
  return `Input lost: ${name} disconnected. Plug it back in to resume, or pick another source.`;
}
