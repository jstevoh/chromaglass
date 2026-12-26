/*
  What the input hands the show, said on the Sound panel (PLAN 14g-1c): its
  sample rate, how many channels it gave and whether it is at full scale. On a
  show day the interface is plugged in minutes before, and until this the panel
  named the source and drew a level, so a Mac left at the wrong rate, an input
  opened as one channel or a gain turned into the ceiling could only be found
  by ear.

  The rate and channels are the track's own settings, what the browser says the
  device gave. Not the audio context's rate: that is the output's clock, which
  the input is resampled into, so it would read 48 kHz whatever was plugged in.
  A browser that leaves either out of the settings is told as not reported
  rather than guessed at.

  A store, like `useEarView`: the ear publishes ten a second and a component
  renders only when what it shows has changed, without the App rendering.
*/
import { useSyncExternalStore } from 'react';

export interface InputFacts {
  /** Hz, or null where the browser does not say. */
  rate: number | null;
  channels: number | null;
  /** Either channel at full scale in the last few seconds (lib/earSides.ts, `ClipWatch`). */
  clipping: boolean;
  /** Steady 50 or 60 Hz hum family on either channel (lib/earHum.ts, `HumWatch`; PLAN 14g-1f). */
  humHz?: 50 | 60 | null;
}

/** The facts of the track the ear is listening to, or null with no audio track. */
export function inputFacts(
  stream: Pick<MediaStream, 'getAudioTracks'>,
  clipping: boolean,
  humHz: 50 | 60 | null = null,
): InputFacts | null {
  const track = stream.getAudioTracks()[0];
  if (!track) return null;
  const s = track.getSettings?.() ?? {};
  const said = (n: number | undefined) => (typeof n === 'number' && n > 0 ? n : null);
  return { rate: said(s.sampleRate), channels: said(s.channelCount), clipping, humHz };
}

/** "Input: 48 kHz, 2 channels", for the desk and the phone alike. */
export function inputFactsWords({ rate, channels }: InputFacts): string {
  if (rate === null && channels === null) return 'Input: rate and channels not reported';
  const r = rate === null ? 'rate not reported' : `${Number((rate / 1000).toFixed(2))} kHz`;
  const c = channels === null ? 'channels not reported' : channels === 1 ? '1 channel (mono)' : `${channels} channels`;
  return `Input: ${r}, ${c}`;
}

export const INPUT_CLIPPING_WORDS = 'Clipping: the input is hitting full scale. Turn down the player or the input gain.';

export function inputHumWords(hz: 50 | 60): string {
  return `Hum: steady ${hz} Hz hum on the input. Check the ground or cable; the ear is notching it out.`;
}

let now: InputFacts | null = null;
const listeners = new Set<() => void>();

export function publishInputFacts(next: InputFacts | null): void {
  if (
    next === now
    || (next && now && next.rate === now.rate && next.channels === now.channels && next.clipping === now.clipping && (next.humHz ?? null) === (now.humHz ?? null))
  ) return;
  now = next;
  for (const fn of listeners) fn();
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

const read = () => now;

/** The input's facts while the ear is on, else null. */
export function useInputFacts(): InputFacts | null {
  return useSyncExternalStore(subscribe, read, () => null);
}
