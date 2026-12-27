import { Slider, LIT } from '../ui';
import { KALEIDO_FOLD_OPTIONS, KALEIDO_MIN_FOLDS } from '../../lib/kaleido';
import { pinSlider } from './PhoneUi';
import type { VisualizerSettings } from '../../types';

/**
 * Kaleidoscope controls on the phone's Looks sheet and the remote (PLAN 59-34).
 *
 * Shares `KALEIDO_FOLD_OPTIONS` (Off, 2×..12×) and `PIN_RANGE` via `pinSlider`
 * with Settings, the desks and MIDI, so no range is forked. Folds uses a
 * four-column grid so every button stays at least 44 px wide and tall on a
 * 375 px phone; Kaleido Spin and Kaleido Zoom appear once the mirror is on.
 */
export function PhoneKaleidoscope({ settings, onSetting, disabled = false }: {
  settings: VisualizerSettings;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
  /** Grey and switch off every control when the remote has no live show. */
  disabled?: boolean;
}) {
  const folds = Math.round(settings.kaleidoscope ?? 0);
  const spin = settings.kaleidoSpin ?? 0;
  const zoom = settings.kaleidoZoom ?? 0.72;
  return (
    <div className="mt-3" data-testid="phone-kaleidoscope">
      <div className="mb-2 text-[13px] font-medium text-text">Kaleidoscope</div>
      <div className="mb-3 grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Folds" data-testid="phone-kaleido-folds">
        {KALEIDO_FOLD_OPTIONS.map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={folds === k}
            disabled={disabled}
            onClick={() => onSetting({ kaleidoscope: k })}
            data-testid={`phone-kaleido-folds-${k}`}
            className={`h-11 rounded-lg border text-[14px] font-medium transition-colors disabled:opacity-65 ${
              folds === k ? LIT : 'border-border bg-elevated text-text-2 active:bg-active'
            }`}
          >
            {k === 0 ? 'Off' : `${k}×`}
          </button>
        ))}
      </div>
      {folds >= KALEIDO_MIN_FOLDS && (
        <>
          <Slider
            label="Kaleido Spin"
            value={spin}
            {...pinSlider('kaleidoSpin', spin)}
            step={0.005}
            onChange={(v) => onSetting({ kaleidoSpin: v })}
            touch
            disabled={disabled}
            testId="phone-kaleido-spin"
          />
          <Slider
            label="Kaleido Zoom"
            value={zoom}
            {...pinSlider('kaleidoZoom', zoom)}
            step={0.01}
            onChange={(v) => onSetting({ kaleidoZoom: v })}
            touch
            disabled={disabled}
            testId="phone-kaleido-zoom"
          />
        </>
      )}
      <p className="-mt-1 text-[12px] leading-snug text-dim">
        Mirrors the plate into folded wedges; higher counts make finer rose patterns.
      </p>
    </div>
  );
}
