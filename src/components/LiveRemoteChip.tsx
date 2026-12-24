import { useEffect, useRef, useState } from 'react';
import type { RemoteAction, RemoteState } from '../lib/remoteProtocol';
import { LIT } from './ui';

/**
 * The live stream on the phone (PLAN 37x-4d): whether the Mac app is on air,
 * for how long and to where, and a Stop. The plan's phone version of the
 * Live Show panel, on both of the remote's screens (Draw and Controls), since
 * the one who must end a stream that has gone wrong may be holding either.
 *
 * Stop takes two taps: the first turns the chip into "Stop the stream?" for
 * four seconds. A phone is pressed by a pocket, a sleeve, a palm resting on a
 * drawing; ending a broadcast by accident is the one thing here a viewer
 * would see. Starting is not offered at all (remoteProtocol's `live-stop`).
 *
 * Beside it, Stand by (PLAN 54r-0c): the stand-by card on the stream in
 * place of the plate and the show's sound, and the show back on the next
 * press. One tap, since the next tap undoes it and what a viewer meets is a
 * card saying the show is coming. Shown only by a display that reports
 * `standby` (one build older cannot play the card, so offers no button).
 */
export function LiveRemoteChip({ live, action, className = '' }: {
  live: RemoteState['live'];
  action: (a: RemoteAction) => void;
  className?: string;
}) {
  const [armed, setArmed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useEffect(() => { if (!live) setArmed(false); }, [live]);
  if (!live) return null;
  const clock = `${Math.floor(live.seconds / 60)}:${String(live.seconds % 60).padStart(2, '0')}`;
  const press = () => {
    if (timer.current) clearTimeout(timer.current);
    if (armed) { setArmed(false); action('live-stop'); return; }
    setArmed(true);
    timer.current = setTimeout(() => setArmed(false), 4000);
  };
  const standby = live.standby;
  return (
    <div className={`flex items-center gap-2 ${className}`}>
    <button
      onClick={press}
      className={`flex min-h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full border px-4 text-[12px] font-bold uppercase tracking-widest active:scale-95 ${armed ? LIT : 'border-live bg-live text-bg'}`}
      data-testid="remote-live"
      aria-pressed={armed}
      data-armed={armed ? 'true' : 'false'}
      aria-label={armed ? 'Tap again to stop the stream' : `${live.test ? 'Testing' : 'Live'} for ${clock} to ${live.names.join(', ')}${live.silent ? `, its sound silent (${live.silent})` : ''}: tap to stop`}
      title={live.silent ? `The stream's sound is silent: ${live.silent}` : undefined}
    >
      {armed ? 'Stop the stream?' : (
        <>
          <span className="h-2 w-2 shrink-0 rounded-full bg-current" />
          {live.test ? 'Test' : 'Live'} <span className="font-mono">{clock}</span>
          {live.trouble && <span aria-hidden>!</span>}
        </>
      )}
    </button>
    {standby !== undefined && (
      <button
        onClick={() => action(standby ? 'standby-off' : 'standby-on')}
        className={`flex min-h-12 items-center justify-center whitespace-nowrap rounded-full border px-4 text-[12px] font-bold uppercase tracking-widest active:scale-95 ${standby ? LIT : 'border-border bg-surface text-text'}`}
        data-testid="remote-standby"
        aria-pressed={standby}
        aria-label={standby ? 'The stand-by card is on the stream: tap to go back to the show' : 'Put the stand-by card on the stream'}
      >
        {standby ? 'Back to show' : 'Stand by'}
      </button>
    )}
    </div>
  );
}
