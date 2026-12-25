import { memo, useEffect, useRef } from 'react';
import { Button } from '../ui';

const THUMB_W = 160;
const THUMB_H = 90;
/** ~15 fps: lively enough to see what the wall holds while leaving GPU headroom for the draft plate. */
const REFRESH_MS = 67;

export interface WallPreviewStripProps {
  /** Name of the look currently on the wall, shown beside the thumbnail. */
  liveName: string | null;
  /** Sends the Preview draft to the wall across the fade (same callback as ⌘⏎). */
  onSendToWall: () => void;
}

/**
 * Preview's view of what the wall is showing, beside a labelled Send to wall
 * button (PLAN 55-10, chosen by the owner 2026-12-05, reversing 2026-10-29's
 * call to keep Send to wall off the plate bar).
 *
 * Rendered only in Preview while a wall is up (`!live && !!dots.wall`): in
 * Live the plate below is already the wall, and with no wall up there is
 * nothing separate to show or send to. Mirrors `#liquid-canvas` directly with
 * 2D `drawImage` (same pattern as `OutputPanel.tsx`) so the desk never imports
 * `src/gpu` or `LiquidVisualizer`; when the wall canvas has no frame yet (for
 * instance headless without WebGPU), the framed box and caption still show.
 */
export const WallPreviewStrip = memo(function WallPreviewStrip({ liveName, onSendToWall }: WallPreviewStripProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const draw = () => {
      if (document.visibilityState === 'hidden') return;
      const dst = canvasRef.current;
      if (!dst) return;
      const ctx = dst.getContext('2d');
      if (!ctx) return;
      const src = document.getElementById('liquid-canvas') as HTMLCanvasElement | null;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, THUMB_W, THUMB_H);
      if (!src || src.width <= 0 || src.height <= 0) return;
      const scale = Math.min(THUMB_W / src.width, THUMB_H / src.height);
      const dw = src.width * scale;
      const dh = src.height * scale;
      const dx = (THUMB_W - dw) / 2;
      const dy = (THUMB_H - dh) / 2;
      try {
        ctx.drawImage(src, dx, dy, dw, dh);
      } catch {
        // Context lost or not yet drawable; keep the black frame until the next tick.
      }
    };
    draw();
    const id = window.setInterval(draw, REFRESH_MS);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      className="mb-2 flex shrink-0 items-center gap-3 rounded-lg border border-border bg-surface px-2.5 py-1.5"
      data-testid="wall-preview-strip"
    >
      <canvas
        ref={canvasRef}
        width={THUMB_W}
        height={THUMB_H}
        aria-label="Live preview of what the wall is showing"
        data-testid="wall-preview-thumb"
        className="block h-11 w-[78px] shrink-0 rounded border border-border-strong bg-black"
      />
      <div className="flex min-w-0 flex-1 flex-col justify-center">
        <span className="text-[12px] leading-tight text-dim">On wall</span>
        <span className="truncate text-[13px] font-medium leading-tight text-text">
          {liveName ?? 'Untitled'}
        </span>
      </div>
      <span className="shrink-0">
        <Button
          height={32}
          variant="primary"
          kbd="⌘⏎"
          onClick={onSendToWall}
          testId="send-to-wall"
          title="Send this preview to the wall across the fade"
        >
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span>Send to wall</span>
            <span className="font-mono text-[12px] opacity-75" aria-hidden>⌘⏎</span>
          </span>
        </Button>
      </span>
    </div>
  );
});
