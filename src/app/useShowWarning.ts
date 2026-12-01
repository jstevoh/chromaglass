import { useEffect, useRef } from 'react';
import type { LogoMeltEdge } from '../lib/logoMelt';
import { showShowWarning, showWarningCue } from '../lib/showWarning';

/**
 * The photosensitivity warning at the start of a show (PLAN 14r-7,
 * lib/showWarning.ts): when the Live Show goes on air or the Record button
 * starts a take, with the Show warning switch on, the card goes up on the
 * screen and in the stream for its nine seconds.
 *
 * Beside `useLogoMelt` in the remote's hook, which already holds both of the
 * show's edges (the Live Show's state and the recorder), and fed the same
 * two, so a film that opens on the melted logo opens on the warning too.
 */
export function useShowWarning(now: LogoMeltEdge, on: boolean): void {
  const was = useRef<LogoMeltEdge>({ live: false, recording: false });
  const { live, recording } = now;
  useEffect(() => {
    const cue = showWarningCue(was.current, { live, recording }, on);
    was.current = { live, recording };
    if (cue) showShowWarning();
  }, [live, recording, on]);
}
