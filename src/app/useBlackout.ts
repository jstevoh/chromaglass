import { useState, useRef, useCallback, useEffect } from 'react';
import { type ShowIntervalHandle, clearShowInterval, showNow, showInterval } from '../lib/showClock';

/**
 * Blackout as its own state beside the Dimmer (PLAN 55-25).
 *
 * Blackout used to write `settings.dimmer` to 0, so the Rides panel read
 * "Dimmer 0%" and moving the fader or lifting Blackout could confuse or
 * overwrite the operator's dimmer level. Now `settings.dimmer` stays at its
 * own level and Blackout carries an independent 1 -> 0 -> 1 multiplier that
 * fades the output over 1.1 s on the show clock.
 */
export function useBlackout() {
  const [blackout, setBlackout] = useState(false);
  /** For the lighting feed and look-back guard, which are armed once and must not close over a stale value. */
  const blackoutRef = useRef(blackout);
  blackoutRef.current = blackout;
  const [blackoutGain, setBlackoutGain] = useState(1);
  const blackoutGainRef = useRef(1);
  const fadeRef = useRef<ShowIntervalHandle | null>(null);
  // On a timer, not requestAnimationFrame: the laptop's window is often
  // behind the projector's, and a hidden tab stops animating while the
  // desk expects the wall to go dark anyway.
  const fadeBlackout = useCallback((to: number, ms = 1100) => {
    if (fadeRef.current) clearShowInterval(fadeRef.current);
    const from = blackoutGainRef.current;
    if (Math.abs(to - from) < 1e-4) {
      fadeRef.current = null;
      blackoutGainRef.current = to;
      setBlackoutGain(to);
      return;
    }
    const began = showNow();
    fadeRef.current = showInterval(() => {
      const k = Math.min(1, (showNow() - began) / ms);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const next = from + (to - from) * e;
      blackoutGainRef.current = next;
      setBlackoutGain(next);
      if (k >= 1 && fadeRef.current) { clearShowInterval(fadeRef.current); fadeRef.current = null; }
    }, 16, 'dimmer-fade');
  }, []);
  const toggleBlackout = useCallback(() => {
    const next = !blackoutRef.current;
    blackoutRef.current = next;
    setBlackout(next);
    fadeBlackout(next ? 0 : 1);
  }, [fadeBlackout]);
  useEffect(() => () => { if (fadeRef.current) clearShowInterval(fadeRef.current); }, []);

  return {
    blackout, blackoutRef, blackoutGain, blackoutGainRef, fadeRef, toggleBlackout,
  };
}
