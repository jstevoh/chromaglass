import { useEffect, useRef } from 'react';
import type { RemoteAction, RemoteState } from '../lib/remoteProtocol';
import { LIT } from './ui';

/**
 * Whether the phone offers Stand by now (PLAN 54r-0c, 54r-0c-2), and whether
 * the card is up.
 *
 * It is offered where the card has somebody to be seen by: a stream on air, or
 * the show's window open on a wall. With neither, the press would do nothing
 * anyone could see, and the space over the plate is the drawing's. While the
 * card is up it is offered whatever else is true, since a wall closed with the
 * card on would otherwise take the way back with it.
 *
 * `standby` at the top of the state is the newer word, sent on air or not. A
 * display one build older says it inside `live` only, and one older still says
 * nothing: that one cannot play the card, so it offers no button.
 */
export function standbyOffer(state: Pick<RemoteState, 'live' | 'standby' | 'projector'> | null | undefined): { on: boolean } | null {
  const on = state?.standby ?? state?.live?.standby;
  if (on === undefined) return null;
  // An older display puts the card on its stream alone, so a wall is no reason to offer it there.
  const wall = state?.standby !== undefined && !!state.projector?.cast?.casting;
  return on || state?.live || wall ? { on } : null;
}

/**
 * The phone's Stand by: the card in place of the show, on the stream and on
 * the wall together, and the show back on the next press. One tap, unlike
 * Stop beside it, since the next tap undoes it and what people see meanwhile
 * is a card saying the show is coming.
 */
export function StandbyPill({ on, action, className = '' }: { on: boolean; action: (a: RemoteAction) => void; className?: string }) {
  // Remember what this phone last tapped while waiting for the laptop to answer, so a second tap
  // inside the round trip or clip startup sends the opposite action instead of repeating the first
  // (PLAN 54r-0c-2e). The actions stay idempotent by name so a dropped-link repeat of `standby-on`
  // never takes the card down, and the pill's visible state stays tied to the confirmed `on` prop.
  // A 2 s timeout clears a tap whose message was dropped or whose clip failed to load without
  // changing `on`, so the next tap retries.
  const askedRef = useRef<boolean | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    askedRef.current = null;
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
  }, [on]);
  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);
  const press = () => {
    const next = !(askedRef.current ?? on);
    askedRef.current = next;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => { askedRef.current = null; timerRef.current = null; }, 2000);
    action(next ? 'standby-on' : 'standby-off');
  };
  return (
    <button
      onClick={press}
      className={`flex min-h-12 items-center justify-center whitespace-nowrap rounded-full border px-4 text-[12px] font-bold uppercase tracking-widest active:scale-95 ${on ? LIT : 'border-border bg-surface text-text'} ${className}`}
      data-testid="remote-standby"
      aria-pressed={on}
      aria-label={on ? 'The stand-by card is up: tap to go back to the show' : 'Put up the stand-by card in place of the show'}
    >
      {on ? 'Back to show' : 'Stand by'}
    </button>
  );
}
