import { useCallback, useEffect, useRef, useState } from 'react';
import { tiltReading } from '../lib/phone';

/**
 * The phone's tilt, as the plate's Gravity and Tilt Direction (lib/phone.ts).
 *
 * `start` must be called from a tap: Safari on iOS gives no orientation events
 * until `DeviceOrientationEvent.requestPermission()` has been asked inside a
 * user gesture, and refuses silently if it is asked anywhere else. Android
 * Chrome needs no permission and has no such function.
 *
 * The reading goes out at most ten times a second and only when it has moved
 * (two hundredths of Gravity or three degrees): each one is a settings write,
 * and the orientation sensor fires at sixty.
 */
type Permissioned = { requestPermission?: () => Promise<'granted' | 'denied'> };

export function useDeviceTilt(onTilt: (t: { upright: number; direction: number }) => void) {
  const supported = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
  const [on, setOn] = useState(false);
  const [refused, setRefused] = useState(false);
  /*
    A browser can have DeviceOrientationEvent and no sensor behind it: a
    laptop's Chrome does. Tilt there read "Tilting" and did nothing, so if
    no reading arrives within a second and a half of starting, it turns
    itself off and says the device has none.
  */
  const [silent, setSilent] = useState(false);
  const onTiltRef = useRef(onTilt);
  onTiltRef.current = onTilt;
  const blockedRef = useRef(false);
  blockedRef.current = !on && (refused || silent);
  const askGenRef = useRef(0);

  useEffect(() => () => { askGenRef.current++; }, []);

  const start = useCallback(async () => {
    if (!supported) return false;
    const gen = ++askGenRef.current;
    // Clear refused and silent before asking, not after, so a second tap while
    // the tile already reads "No sensor" flips back to "Tilt" before the answer
    // lands. Nothing is awaited before requestPermission: Safari only keeps the
    // tap's user gesture if requestPermission is called synchronously inside it.
    const wasBlocked = blockedRef.current;
    setRefused(false);
    setSilent(false);
    const ask = (window.DeviceOrientationEvent as unknown as Permissioned).requestPermission;
    if (typeof ask === 'function') {
      let denied = false;
      try {
        denied = (await ask()) !== 'granted';
      } catch {
        denied = true;
      }
      if (askGenRef.current !== gen) return false;
      if (denied) {
        // Headless Chromium (and iOS Safari once motion access is off in
        // Settings) answers refusal in ~2 ms, within the same animation frame
        // as the tap. Setting refused back to true straight away hides the
        // cleared "Tilt" state completely, making a retry look like a dead
        // button. On a retry, wait two animation frames so one frame paints
        // "Tilt" before the tile settles back on "No sensor".
        if (wasBlocked && typeof requestAnimationFrame === 'function') {
          await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
          if (askGenRef.current !== gen) return false;
        }
        setRefused(true);
        return false;
      }
    }
    if (askGenRef.current !== gen) return false;
    setOn(true);
    return true;
  }, [supported]);
  const stop = useCallback(() => {
    askGenRef.current++;
    setOn(false);
  }, []);

  useEffect(() => {
    if (!on) return;
    let level: { beta: number; gamma: number } | null = null;
    let levelAngle: number | null = null;
    let sent = { upright: -1, direction: -1, at: 0 };
    let heard = false;
    const deaf = setTimeout(() => { if (!heard) { setSilent(true); setOn(false); } }, 1500);
    const angleNow = () => (screen.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0);
    const read = (e: DeviceOrientationEvent) => {
      if (e.beta == null || e.gamma == null) return;
      heard = true;
      const angle = angleNow();
      const here = { beta: e.beta, gamma: e.gamma };
      // Level is where the hand is when Tilt comes on, and again whenever
      // the phone is turned between portrait and landscape: the screen's
      // axes have moved, so the old rest means nothing in the new ones.
      if (!level || levelAngle !== angle) { level = here; levelAngle = angle; }
      const t = tiltReading(here, level, angle);
      const now = performance.now();
      const turned = Math.abs((((t.direction - sent.direction) % 360) + 540) % 360 - 180);
      if (now - sent.at < 100) return;
      if (Math.abs(t.upright - sent.upright) < 0.02 && (t.upright === 0 || turned < 3)) return;
      sent = { ...t, at: now };
      onTiltRef.current(t);
    };
    window.addEventListener('deviceorientation', read);
    return () => { clearTimeout(deaf); window.removeEventListener('deviceorientation', read); };
  }, [on]);

  return { supported, on, refused, silent, start, stop };
}
