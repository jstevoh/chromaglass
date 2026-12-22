import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { phoneTurnNote, type ClipShape } from '../../lib/clipFrame';

/**
 * Tells a performer holding the phone sideways that Portrait 9:16 only keeps a
 * narrow strip of the screen's width (PLAN 34f-4). Disappears once the phone
 * is turned upright or the clip frame is switched to the screen as it is.
 *
 * Calls `lib/clipFrame.ts` so the percentage shown matches the slice the
 * recorder actually writes.
 */
export function TurnPhoneNote({
  shape,
  testId = 'phone-record-turn',
  className = '',
}: {
  shape: ClipShape;
  testId?: string;
  className?: string;
}) {
  const [size, setSize] = useState(() =>
    typeof window === 'undefined' ? { w: 0, h: 0 } : { w: window.innerWidth, h: window.innerHeight },
  );
  useEffect(() => {
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  const note = phoneTurnNote(shape, size.w, size.h);
  if (!note) return null;

  return (
    <p
      role="status"
      data-testid={testId}
      className={`flex items-start gap-2 rounded-lg border border-warn/40 bg-warn/10 px-2.5 py-2 text-[12px] leading-snug text-warn ${className}`}
    >
      <RotateCcw size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>{note}</span>
    </p>
  );
}
