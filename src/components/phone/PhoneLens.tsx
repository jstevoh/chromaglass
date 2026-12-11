import { Slider } from '../ui';
import { PIN_RANGE } from '../../lib/deskPins';
import { readSetting } from '../../lib/readout';
import {
  LENS_TYPE_OPTIONS,
  isClassicLensType,
  isPrismLensType,
  lensTypeIndex,
} from '../../lib/lensUi';
import type { VisualizerSettings } from '../../types';

/**
 * Lens Type picker and its dials on the phone's Looks sheet (PLAN 31f-4).
 * Uses the same `LENS_TYPE_OPTIONS` and `PIN_RANGE` travel as the desks and
 * Settings sheet; Classic keeps today's projector and camera bit for bit.
 */
export function PhoneLens({ settings, onSetting }: {
  settings: VisualizerSettings;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
}) {
  const currentIdx = lensTypeIndex(settings.lensType);
  const classic = isClassicLensType(currentIdx);
  const prism = isPrismLensType(currentIdx);
  const pin = (k: keyof VisualizerSettings, v: number) => {
    const r = PIN_RANGE.get(k);
    const min = r?.min ?? 0;
    const max = r?.max ?? 1;
    return { min, max, display: readSetting(k, v, min, max), midiKey: `setting:${k}` };
  };
  return (
    <div className="mt-3" data-testid="phone-lens">
      <label className="mb-3 flex flex-col gap-1 text-[12px] text-dim">
        Lens Type
        <select
          value={currentIdx}
          onChange={(e) => onSetting({ lensType: Number(e.target.value) })}
          className="h-11 min-w-0 rounded-lg border border-border-strong bg-elevated px-2 text-[16px] text-text"
          data-testid="phone-lens-type"
        >
          {LENS_TYPE_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.index}>{opt.label}</option>
          ))}
        </select>
      </label>
      {!classic && (
        <>
          <Slider
            label="f-number"
            value={settings.lensFNumber ?? 0}
            {...pin('lensFNumber', settings.lensFNumber ?? 0)}
            step={0.1}
            onChange={(v) => onSetting({ lensFNumber: v })}
            touch
            testId="phone-lens-fnumber"
          />
          <Slider
            label="Distortion"
            value={settings.lensDistortion ?? 1}
            {...pin('lensDistortion', settings.lensDistortion ?? 1)}
            step={0.05}
            onChange={(v) => onSetting({ lensDistortion: v })}
            touch
            testId="phone-lens-distortion"
          />
          <Slider
            label="Dispersion"
            value={settings.lensDispersion ?? 1}
            {...pin('lensDispersion', settings.lensDispersion ?? 1)}
            step={0.05}
            onChange={(v) => onSetting({ lensDispersion: v })}
            touch
            testId="phone-lens-dispersion"
          />
        </>
      )}
      {prism && (
        <Slider
          label="Prism Turn"
          value={settings.prismAngle ?? 0}
          {...pin('prismAngle', settings.prismAngle ?? 0)}
          step={1}
          onChange={(v) => onSetting({ prismAngle: v })}
          touch
          testId="phone-prism-angle"
        />
      )}
      <p className="-mt-3 text-[12px] leading-snug text-dim">
        Which physical lens is mounted: Classic keeps today&apos;s look; other lenses bring their own aperture, distortion and glass dispersion.
      </p>
    </div>
  );
}
