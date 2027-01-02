/**
 * Go on the music, as the desk and the phone draw it (PLAN 10-go).
 *
 * Three small pieces, shared so the two screens cannot drift apart:
 *
 * `GoOnPicker` is the room's choice of when a Go lands: now, on the next bar,
 * in four, eight or sixteen bars, or at the next section. It sits under Fade
 * because it is the same kind of thing, a property of the Go and not of any
 * look.
 *
 * `GoStatus` is what the operator needs while a look waits, and for a few
 * seconds after it lands. Waiting: a ring that fills toward the landing and
 * the words for it ("Sunrise lands in 3 bars"). A Go that does nothing for
 * two bars with no sign of why reads as a missed press, and the second press
 * that follows would send the look at once, so the wait has to be visible
 * where the thumb is. Landed: what the clock gave ("Landed on the one", or
 * on a strong beat, or on the beat), which is the plan's "mark on the desk
 * when the clock helped" (54-gig). A Go that went with no tempo to land on
 * leaves no mark: nothing helped.
 *
 * `useGoLabel` is the Go button's words. While a look waits the button says
 * "Go now", because that is what a second press does, and while one is part way
 * in by hand it says "Finish" (PLAN 10-go-t).
 *
 * All three read the waiting Go from its own store (lib/goWait.ts), not from
 * props: the ring moves thirty times a second and the cue panel is memoised
 * on its props, so a prop would either redraw the whole panel at that pace or
 * not move at all.
 */
import { useEffect, useRef, type PointerEvent } from 'react';
import { Segmented } from './ui';
import { GO_ON_OPTIONS, goHowLine } from '../lib/goOnMusic';
import { goWaitLine, useGoLanded, useGoWait } from '../lib/goWait';
import { useHandFadeName } from '../lib/handFadeStore';
import type { GoOn } from '../types';

export function GoOnPicker({ value, onChange, height, testId }: { value: GoOn; onChange: (v: GoOn) => void; height: number; testId: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="shrink-0 text-[12px] text-muted" title="When a Go lands: at once, on the bar the ear hears, or at the song's next section">Go on</span>
      <Segmented value={value} options={GO_ON_OPTIONS} onChange={onChange} height={height} fill testId={testId} />
    </div>
  );
}

/** The ring: a circle that fills clockwise from the top; with no landing time known (a section), a quarter arc that turns. */
function Ring({ progress }: { progress: number | null }) {
  const r = 6, c = 2 * Math.PI * r;
  const known = progress !== null;
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" className={`shrink-0 ${known ? '' : 'animate-spin'}`} aria-hidden="true">
      <circle cx="8" cy="8" r={r} fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
      <circle
        cx="8" cy="8" r={r} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - (known ? Math.min(1, Math.max(0, progress)) : 0.25))}
        transform="rotate(-90 8 8)"
      />
    </svg>
  );
}

export function GoStatus({ testId }: { testId: string }) {
  const wait = useGoWait();
  const landed = useGoLanded();
  if (wait) {
    return (
      <div className="flex min-w-0 items-center gap-1.5 text-[12px] text-text-2" role="status" data-testid={testId} data-go="waiting" data-go-left={wait.left}>
        <Ring progress={wait.progress} />
        <span className="min-w-0 truncate">{wait.name} lands {goWaitLine(wait)}</span>
      </div>
    );
  }
  const line = landed ? goHowLine(landed.how) : '';
  if (!line) return null;
  return (
    <div className="flex min-w-0 items-center gap-1.5 text-[12px] text-muted" role="status" data-testid={testId} data-go="landed" data-go-how={landed!.how}>
      <span className="min-w-0 truncate">{line}</span>
    </div>
  );
}

/** The Go button's words: the look it sends, or, while one waits for the music, that a press sends it now. */
export function useGoLabel(next: { name: string } | null | undefined): string {
  const wait = useGoWait();
  const hand = useHandFadeName();
  if (wait) return `Go now: ${wait.name}`;
  if (hand) return `Finish ${hand}`;
  return next ? `Go to ${next.name}` : 'Nothing cued';
}

/** How long Go is held on a phone before it reads as "on the bar", ms: LookChip's long press, so the two feel alike. */
export const GO_HOLD_MS = 450;

/**
 * A button that does one thing on a tap and another when held (the phone's
 * Go: a tap is Go, a hold is Go on the bar, PLAN 10-go). The click a hold
 * ends in is swallowed, and a finger that slides off or is lifted early
 * cancels the hold, so a scroll that starts on the button is not a Go.
 */
export function useHold(onTap: () => void, onHold: () => void, ms = GO_HOLD_MS) {
  const timer = useRef<number | null>(null);
  const held = useRef(false);
  const stop = () => { if (timer.current !== null) { window.clearTimeout(timer.current); timer.current = null; } };
  // A button taken down mid-hold (the panel closed under the thumb) must not fire its hold afterwards.
  useEffect(() => stop, []);
  return {
    onPointerDown: (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      held.current = false;
      stop();
      /*
        A touch captures its pointer to the element it went down on, so a
        finger that slides off the button sends no `pointerleave` and the
        hold fired anyway, 450 ms into what was a scroll. Letting the capture
        go gives the leave back.
      */
      try { (e.currentTarget as Element).releasePointerCapture(e.pointerId); } catch { /* not captured: a mouse */ }
      timer.current = window.setTimeout(() => { timer.current = null; held.current = true; onHold(); }, ms);
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onContextMenu: (e: { preventDefault: () => void }) => { if (held.current || timer.current !== null) e.preventDefault(); },
    onClick: () => { if (held.current) { held.current = false; return; } onTap(); },
  };
}
