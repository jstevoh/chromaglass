import { useEffect } from 'react';
import { hypot } from '../lib/hypot.ts';

/**
 * Touch exit for clean screen: a two-finger tap brings the overlays back,
 * while single-finger drags and holds keep painting or pressing the plate
 * without exiting clean screen (PLAN 55-24).
 */
export function useCleanScreenTouch(overlaysVisible: boolean, onShow: () => void) {
  useEffect(() => {
    if (overlaysVisible) return;
    const fingers = new Map<number, { x: number; y: number }>();
    let maxCount = 0;
    let moved = false;
    let startAt = 0;
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      if (fingers.size === 0) {
        maxCount = 0;
        moved = false;
        startAt = performance.now();
      }
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      maxCount = Math.max(maxCount, fingers.size);
    };
    const move = (e: PointerEvent) => {
      const origin = fingers.get(e.pointerId);
      if (origin && hypot(e.clientX - origin.x, e.clientY - origin.y) > 14) moved = true;
    };
    const up = (e: PointerEvent) => {
      const origin = fingers.get(e.pointerId);
      if (origin && hypot(e.clientX - origin.x, e.clientY - origin.y) > 14) moved = true;
      fingers.delete(e.pointerId);
      if (fingers.size === 0 && maxCount === 2 && !moved && performance.now() - startAt <= 450) {
        onShow();
      }
    };
    const cancel = (e: PointerEvent) => {
      moved = true;
      fingers.delete(e.pointerId);
    };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', cancel, true);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', cancel, true);
    };
  }, [overlaysVisible, onShow]);
}
