/**
 * The bar that fades the armed look in by hand (PLAN 10-go-t), on the desk
 * under Go On and on the phone in the same place: one component, so the two
 * cannot drift apart.
 *
 * A vision mixer calls it a T-bar. The left end is the look playing, the right
 * end is the look armed, and the plate is wherever the handle is. Pulling it
 * all the way makes the look live, pushing it back leaves the old one as it
 * was, and a Go or a Back finishes it from where it stands.
 *
 * The drag is relative: the handle moves by as much as the finger does, from
 * where it was, and never to where the finger went down. A bar that jumped to
 * the touch would throw half a look at the wall the first time a thumb missed
 * the handle, and on a phone in the dark it will miss.
 *
 * It reads its place from its own store (lib/handFadeStore.ts) and not from
 * props, for the reason `GoOnMusic.tsx` gives: it moves thirty times a second
 * and the panels around it are memoised on theirs.
 */
import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { handFadeNow, moveHand, useHandArmed, useHandFade, useHandShut } from '../lib/handFadeStore';
import { useMidiTouch } from '../hooks/useMidiTouch';

/** Where the bar is for a hand about to move it: under the finger that left it, or where a Go has got to. */
const placeNow = (): number => { const s = handFadeNow(); return s ? (s.auto ? s.at : s.target) : 0; };

interface Drag { id: number; x: number; from: number; width: number; last: number; over: boolean }

export function HandFade({ height, testId }: { height: number; testId: string }) {
  const s = useHandFade();
  const armed = useHandArmed();
  const hit = useMidiTouch('rig:fade');
  const drag = useRef<Drag | null>(null);
  const shut = useHandShut();
  const name = s?.name ?? (shut ? null : armed);
  const at = s?.at ?? 0;
  const pct = Math.round(at * 100);
  const handle = Math.round(height * 0.62);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // One finger has the bar. A second laid on it used to take the drag over from its own place, and the look was thrown by the distance between them.
    if (drag.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const from = placeNow();
    drag.current = { id: e.pointerId, x: e.clientX, from, width: Math.max(1, e.currentTarget.getBoundingClientRect().width - handle - 4), last: from, over: false };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || d.over) return;
    // The look has landed under this finger. The bar is back at the left for the next one, which the same pull must not begin.
    if (d.last >= 1 && !handFadeNow()) { d.over = true; return; }
    const to = Math.min(1, Math.max(0, d.from + (e.clientX - d.x) / d.width));
    if (to === d.last) return;
    d.last = to;
    moveHand(to);
  };
  const up = (e: PointerEvent<HTMLDivElement>) => { if (drag.current?.id === e.pointerId) drag.current = null; };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const by: Record<string, number> = { ArrowRight: 0.02, ArrowUp: 0.02, ArrowLeft: -0.02, ArrowDown: -0.02, PageUp: 0.1, PageDown: -0.1, Home: -1, End: 1 };
    const d = by[e.key];
    if (d === undefined) return;
    // The desk has its own use for these keys, and it is not this bar's.
    e.preventDefault();
    e.stopPropagation();
    moveHand(placeNow() + d);
  };

  return (
    <div className="flex items-center gap-2">
      <span className="shrink-0 text-[12px] text-muted">By hand</span>
      <div
        role="slider"
        tabIndex={name ? 0 : -1}
        aria-label="Fade the armed look in by hand"
        aria-disabled={!name}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-valuetext={name ? `${name}, ${pct}% in` : shut ?? 'Nothing cued'}
        title={name
          ? `Drag right to fade ${name} in by hand, and back left to take it out again. Go finishes it from where it is.`
          : shut ? 'Decks is on and the front plate is the dark one. This bar fades the front plate, so nobody would see it. Go changes it and then brings its projector up.'
          : 'Cue a look, then drag here to fade it in by hand'}
        data-testid={testId}
        data-at={at.toFixed(3)}
        data-hand={s ? (s.auto ? 'finishing' : 'held') : name ? 'ready' : 'off'}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onLostPointerCapture={up}
        onKeyDown={key}
        className={`relative min-w-0 flex-1 touch-none select-none overflow-hidden rounded-md border outline-none focus-visible:ring-2 focus-visible:ring-accent ${name ? 'cursor-ew-resize' : 'opacity-45'} ${hit ? 'border-accent' : 'border-border-strong'}`}
        style={{ height }}
      >
        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 bg-accent/35" style={{ width: `calc(${handle / 2 + 2}px + (100% - ${handle + 4}px) * ${at})` }} />
        <span
          aria-hidden
          className={`pointer-events-none absolute inset-y-[2px] rounded-[4px] ${name ? 'bg-accent' : 'bg-border-strong'}`}
          style={{ width: handle, left: `calc(2px + (100% - ${handle + 4}px) * ${at})` }}
        />
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center px-7 text-[12px] text-text">
          <span className="min-w-0 truncate">{s ? `${s.name} ${pct}%` : name ? `Drag in ${name}` : shut ?? 'Nothing cued'}</span>
        </span>
      </div>
    </div>
  );
}
