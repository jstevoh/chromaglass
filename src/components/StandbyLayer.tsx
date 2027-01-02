import { useEffect, useRef, useState } from 'react';
import { STANDBY_URL } from '../lib/liveStandby';

/**
 * The stand-by card over the projector window's picture (PLAN 54r-0c-2).
 *
 * What was missing: Stand by put the card on the live stream only (54r-0c),
 * and an in-person show has no stream. The room watched the plate being put
 * right, or a black wall that looks like a fault.
 *
 * The window plays its own copy of the clip rather than being sent the
 * picture. The clip is part of the site this window came from, so it plays at
 * the wall's full size with nothing crossing between the windows, and a
 * receiver on another device (a TV, a cast tab) works the same way as the
 * projector's window beside the desk. The plate underneath is not touched and
 * goes on running, so taking the card down shows it at once.
 *
 * Whole, never cropped, on black: the card is 4:3 and its words run to its
 * edges (`drawStandby` does the same on the stream).
 *
 * Silent, always. The card's organ goes to the stream (lib/liveStandby.ts
 * says why it stays out of the room), and a muted clip is also the only kind
 * a window nobody has clicked is allowed to start.
 *
 * It appears on the clip's first running frame and not on the message: until
 * then there is nothing to show but black, and a clip that cannot play must
 * leave the plate on the wall. The element is made on the first press, so a
 * show that never stands by never loads 3.8 MB; it is kept after that, and
 * the next press is immediate.
 */
export function StandbyLayer({ on }: { on: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [wanted, setWanted] = useState(on);
  const [running, setRunning] = useState(false);
  useEffect(() => { if (on) setWanted(true); }, [on]);
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (!on) { v.pause(); setRunning(false); return; }
    // A kept clip that failed to load once refuses every play until it is told to load again (PLAN 54r-0c-2g): without this
    // the desk's own clip came back on the next press and said the card was up, and the wall went on showing the plate.
    if (v.error) v.load();
    // From its first frame, which is the one that says "please stand by".
    else try { v.currentTime = 0; } catch { /* not loaded yet: it starts there anyway */ }
    v.muted = true;
    v.play().catch(() => { /* refused or missing: the plate stays up */ });
  }, [on, wanted]);
  if (!wanted) return null;
  const up = on && running;
  return (
    <div
      aria-hidden="true"
      data-testid="wall-standby"
      data-up={up ? 'yes' : 'no'}
      className="fixed inset-0 w-full h-full bg-black pointer-events-none z-40"
      style={{ visibility: up ? 'visible' : 'hidden' }}
    >
      <video
        ref={videoRef}
        src={STANDBY_URL}
        muted
        loop
        playsInline
        preload="auto"
        onPlaying={() => setRunning(true)}
        className="w-full h-full object-contain"
      />
    </div>
  );
}
