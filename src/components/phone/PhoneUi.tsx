import { memo, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { useEscape } from '../../hooks/useEscape';
import { PIN_RANGE } from '../../lib/deskPins';
import { readSetting } from '../../lib/readout';
import type { VisualizerSettings } from '../../types';
import { LIT, LIVE } from '../ui';

export type PhoneSheetStop = 'half' | 'tall';

const rangeOf = (k: keyof VisualizerSettings) => {
  const r = PIN_RANGE.get(k);
  return { min: r?.min ?? 0, max: r?.max ?? 1 };
};

export function pinSlider(k: keyof VisualizerSettings, val: number) {
  const { min, max } = rangeOf(k);
  return { min, max, display: readSetting(k, val, min, max), midiKey: `setting:${k}` };
}

/**
 * A sheet from the bottom: stops at half height (~50dvh) or tall (72dvh,
 * 88dvh landscape) so sheets with sliders can open at half height and leave
 * the plate in view while tuning (PLAN 55-12). Tapping the handle toggles
 * between stops; dragging up expands, dragging down collapses or closes.
 * Marked `data-phone-sheet` so the corner report dot steps aside while one is
 * up (index.css, PLAN 55-47).
 */
export function PhoneSheet({ title, onClose, onBack, children, testId, initialStop = 'tall' }: {
  title: string;
  onClose: () => void;
  onBack?: () => void;
  children: ReactNode;
  testId: string;
  initialStop?: PhoneSheetStop;
}) {
  // As the desk's Sheet: listened for once, or the key can be dropped (useEscape).
  useEscape(onClose);
  const [stop, setStop] = useState<PhoneSheetStop>(initialStop);
  useEffect(() => { setStop(initialStop); }, [testId, initialStop]);
  const swipeY = useRef<number | null>(null);
  const swiped = useRef(false);
  return (
    // pointer-events-auto: the stage around it is click-through so the plate
    // under it takes fingers, and a sheet inherited that and took none.
    <div className="pointer-events-auto fixed inset-0 z-[55] flex flex-col justify-end" data-testid={testId} data-phone-sheet>
      <button className="min-h-0 flex-1 bg-black/30" aria-label="Close" onClick={onClose} data-testid="phone-sheet-scrim" />
      <div
        data-stop={stop}
        className={`mx-auto flex w-full max-w-[560px] flex-col rounded-t-xl border border-b-0 border-border-strong bg-surface/95 backdrop-blur-xl ${
          stop === 'half' ? 'max-h-[50dvh]' : 'max-h-[72dvh] landscape:max-h-[88dvh]'
        }`}
        style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
      >
        <button
          type="button"
          aria-label={stop === 'tall' ? `Half height for ${title}` : `Full height for ${title}`}
          data-testid="phone-sheet-handle"
          onPointerDown={(e) => { swipeY.current = e.clientY; swiped.current = false; }}
          onPointerUp={(e) => {
            const from = swipeY.current;
            swipeY.current = null;
            if (from == null) return;
            const dy = e.clientY - from;
            if (Math.abs(dy) < 24) return;
            // The click that follows the lift is the same thumb: not a second toggle.
            swiped.current = true;
            if (dy < 0) setStop('tall');
            else if (stop === 'tall') setStop('half');
            else onClose();
          }}
          onClick={() => {
            if (swiped.current) { swiped.current = false; return; }
            setStop(s => (s === 'half' ? 'tall' : 'half'));
          }}
          className="mx-auto flex h-11 w-28 shrink-0 touch-none items-center justify-center"
        >
          <span className="h-1 w-9 rounded-full bg-white/30" />
        </button>
        <div className="flex items-center justify-between px-4">
          <div className="flex min-w-0 items-center gap-1">
            {onBack && (
              <button onClick={onBack} className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted active:bg-active" aria-label="Back to More" data-testid="phone-sheet-back">
                <ArrowLeft size={18} />
              </button>
            )}
            <span className="truncate text-[15px] font-medium text-text">{title}</span>
          </div>
          <button onClick={onClose} className="-mr-2 flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-muted active:bg-active" aria-label={`Close ${title}`}>
            <X size={20} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-2">{children}</div>
      </div>
    </div>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <div className="mb-2 mt-4 text-[12px] font-medium uppercase tracking-[0.12em] text-dim first:mt-1">{children}</div>;
}

/** A square button for a sheet's grid: icon over a word, 64 tall. */
export const Tile = memo(function Tile({ icon: Icon, label, on = false, onPress, testId, tone, glyph, disabled, title, note }: {
  icon: ComponentType<{ size?: number }>;
  label: string;
  on?: boolean;
  onPress: () => void;
  testId?: string;
  tone?: 'live';
  /** A picture in place of the icon (Record's tape reels). */
  glyph?: ReactNode;
  disabled?: boolean;
  title?: string;
  note?: string;
}) {
  return (
    <button
      onClick={onPress}
      aria-pressed={on}
      disabled={disabled}
      title={title}
      data-testid={testId}
      className={`flex min-h-[64px] flex-col items-center justify-center gap-1.5 rounded-lg border px-1.5 text-[13px] transition-colors active:scale-[0.97] disabled:opacity-45 ${
        tone === 'live' && on ? LIVE
          : on ? LIT
          : 'border-border bg-elevated text-text-2 active:bg-active'
      }`}
    >
      {glyph ?? <Icon size={20} />}
      <span className="tabular-nums leading-tight">{label}</span>
      {note && <span className="text-[12px] text-amber-200/80">{note}</span>}
    </button>
  );
});
