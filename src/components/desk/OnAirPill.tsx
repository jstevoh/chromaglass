import { memo } from 'react';
import { onAir, useLiveShow } from '../../lib/liveShow';
import type { LiveDestinationHealth } from '../../lib/liveStream';
import { LIVE } from '../ui';

const SENDING_PILL = 'border-live-border bg-live-bg text-live hover:bg-live-bg';

/** A destination retrying, refused or lost: the light turns solid red. The strip's On air slot reads it too. */
export function destinationInTrouble(d: LiveDestinationHealth): boolean {
  return (
    d.phase === 'waiting'
    || d.phase === 'lost'
    || d.phase === 'refused'
    || d.phase === 'gave up'
    || d.retryInMs != null
    || (!!d.error && d.phase !== 'live')
  );
}

/**
 * The stream is in trouble: a destination retrying, refused or lost, or the
 * sound fallen to silence though every destination sends (13-native-9c-sound).
 * One rule for the header's pill and the status strips' On air slots, desk and
 * phone, so the two lights can never disagree about the same stream: they
 * came apart once already, when the silent-sound rule landed in the pill alone
 * while the strip's slot (55-2) was being built beside it.
 */
export function showInTrouble(live: { destinations: LiveDestinationHealth[]; soundError?: unknown }): boolean {
  return live.destinations.some(destinationInTrouble) || !!live.soundError;
}

/** Seconds on air as m:ss. */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = String(s % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export interface OnAirPillProps {
  onOpen?: () => void;
}

/**
 * Top-bar "On air m:ss" pill shown whenever the Live Show stream is active.
 * Holds the translucent live tone while every destination is sending cleanly
 * and flips to solid red (`LIVE`) when any destination is retrying or refused.
 */
export const OnAirPill = memo(function OnAirPill({ onOpen }: OnAirPillProps) {
  const live = useLiveShow();
  if (!onAir(live)) return null;

  const trouble = showInTrouble(live);
  const pillStyle = trouble ? LIVE : SENDING_PILL;
  const clock = formatDuration(live.seconds);
  const names = live.names.length > 0 ? live.names.join(', ') : 'Live Show';
  const title = trouble
    ? `On air ${clock} · ${live.soundError ? 'the sound is silent' : `${names} retrying or refused`} · click to open Live Show`
    : `On air ${clock} · sending to ${names} · click to open Live Show`;

  return (
    <button
      type="button"
      onClick={onOpen}
      data-testid="live-on-air"
      data-live-state={trouble ? 'trouble' : 'live'}
      title={title}
      aria-label={`On air ${clock} — open Live Show panel`}
      className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 font-mono text-[12px] font-medium tabular-nums transition ${pillStyle}`}
    >
      <span
        className={`h-2 w-2 shrink-0 rounded-full ${trouble ? 'bg-bg' : 'bg-live animate-pulse'}`}
        aria-hidden="true"
      />
      <span>On air {clock}</span>
    </button>
  );
});
