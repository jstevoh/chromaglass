import { memo, type ComponentType, type ReactNode } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { useEscape } from '../../hooks/useEscape';
import { PIN_RANGE } from '../../lib/deskPins';
import { readSetting } from '../../lib/readout';
import type { VisualizerSettings } from '../../types';
import { LIT, LIVE } from '../ui';

const rangeOf = (k: keyof VisualizerSettings) => {
  const r = PIN_RANGE.get(k);
  return { min: r?.min ?? 0, max: r?.max ?? 1 };
};

export function pinSlider(k: keyof VisualizerSettings, val: number) {
  const { min, max } = rangeOf(k);
  return { min, max, display: readSetting(k, val, min, max), midiKey: `setting:${k}` };
}

/** A sheet from the bottom: over the lower part of the plate, gone with a tap above it. */
export function PhoneSheet({ title, onClose, onBack, children, testId }: {
  title: string;
  onClose: () => void;
  onBack?: () => void;
  children: ReactNode;
  testId: string;
}) {
  // As the desk's Sheet: listened for once, or the key can be dropped (useEscape).
  useEscape(onClose);
  return (
    // pointer-events-auto: the stage around it is click-through so the plate
    // under it takes fingers, and a sheet inherited that and took none.
    <div className="pointer-events-auto fixed inset-0 z-[55] flex flex-col justify-end" data-testid={testId}>
      <button className="min-h-0 flex-1 bg-black/30" aria-label="Close" onClick={onClose} data-testid="phone-sheet-scrim" />
      <div
        className="mx-auto flex max-h-[72dvh] w-full max-w-[560px] flex-col rounded-t-xl border border-b-0 border-border-strong bg-surface/95 backdrop-blur-xl landscape:max-h-[88dvh]"
        style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-center justify-between px-4 pt-2">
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
