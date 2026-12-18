import { memo, useEffect, useLayoutEffect, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';

/** Whether this machine has already seen the desk's first-visit plate hint. */
export const DESK_HINT_KEY = 'chromaglass-desk-intro';

/*
  Checked once per page load so switching tabs or toggling clean screen during
  the first visit does not consume the hint before the first stroke, while a
  subsequent visit stays clear (matching PhonePlay's visit cache).
*/
let firstVisitThisLoad: boolean | null = null;
let strokedThisLoad = false;

function isFirstVisit(): boolean {
  if (firstVisitThisLoad !== null) return firstVisitThisLoad;
  try {
    const seen = localStorage.getItem(DESK_HINT_KEY) !== null;
    if (!seen) localStorage.setItem(DESK_HINT_KEY, '1');
    firstVisitThisLoad = !seen;
  } catch {
    // Private / restricted storage: treat the current load as the first visit.
    firstVisitThisLoad = true;
  }
  return firstVisitThisLoad;
}

/**
 * Three-line first-visit hint over the desk's plate (PLAN 55-4).
 *
 * Portalled into `document.body` above the framed plate canvas (`z-20`) and
 * below floating panels (`z-30`) with `pointer-events-none`, so every pointer
 * stroke reaches the plate directly and dismisses the hint on the first press.
 */
export const DeskPlateHint = memo(function DeskPlateHint({
  plateRef,
}: {
  plateRef: RefObject<HTMLDivElement | null>;
}) {
  const [firstVisit] = useState(isFirstVisit);
  const [dismissed, setDismissed] = useState(() => strokedThisLoad);
  const show = firstVisit && !dismissed;
  const [rect, setRect] = useState<{ top: number; left: number; width: number; height: number } | null>(null);

  useEffect(() => {
    if (!show) return;
    const onStroke = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const t = e.target as HTMLElement | null;
      if (!t) return;
      if (t.id === 'liquid-canvas' || t.id === 'liquid-canvas-draft') {
        strokedThisLoad = true;
        setDismissed(true);
      }
    };
    window.addEventListener('pointerdown', onStroke, { capture: true, passive: true });
    return () => window.removeEventListener('pointerdown', onStroke, { capture: true });
  }, [show]);

  useLayoutEffect(() => {
    if (!show) return;
    const measure = () => {
      const el = plateRef.current;
      if (!el) { setRect(null); return; }
      const r = el.getBoundingClientRect();
      if (r.width < 120 || r.height < 80) { setRect(null); return; }
      setRect(prev => (prev
        && Math.abs(prev.top - r.top) < 0.5
        && Math.abs(prev.left - r.left) < 0.5
        && Math.abs(prev.width - r.width) < 0.5
        && Math.abs(prev.height - r.height) < 0.5)
        ? prev
        : { top: r.top, left: r.left, width: r.width, height: r.height });
    };
    measure();
    const el = plateRef.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [show, plateRef]);

  if (!show || !rect) return null;

  return createPortal(
    <div
      className="pointer-events-none fixed z-[25] flex items-end justify-center px-4 pb-4"
      style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }}
      data-testid="desk-plate-hint"
    >
      <div className="rounded-xl border border-white/15 bg-[rgba(17,17,19,0.84)] px-4 py-2.5 text-center text-[13px] leading-snug text-text-2 backdrop-blur-md">
        <div>Drag on the plate to pour</div>
        <div>Pick a look</div>
        <div>Space sends it</div>
      </div>
    </div>,
    document.body,
  );
});
