import { Slider } from '../ui';
import { PIN_RANGE } from '../../lib/deskPins';
import { readSetting } from '../../lib/readout';
import { isClassicLensType, isPrismLensType } from '../../lib/lensUi';
import { lensDialsActive, lensPrismActive } from '../../lib/lensFile';
import { settingDisabledReason } from '../../lib/settingGate';
import { LensTypeSelect } from '../LensTypeSelect';
import { LensDesigner } from '../LensDesigner';
import type { VisualizerSettings } from '../../types';

/**
 * Lens Type picker and its dials on the phone's Looks sheet (PLAN 31f-4).
 * Uses the same `LENS_TYPE_OPTIONS` and `PIN_RANGE` travel as the desks and
 * Settings sheet; Classic keeps today's projector and camera bit for bit.
 *
 * Own lenses (31f-5): the drop-down is the desk's `LensTypeSelect`, so the
 * owner's lenses are listed here too, and the Lens Designer below is the
 * Settings sheet's own component in its one-column, finger-sized form. The
 * phone edits the same numbers through the same lib/lensFile.ts functions;
 * nothing about a lens is decided in the phone's code.
 *
 * Shutter (52-9b) stands above the glass's dials and with every lens, Classic
 * too: the shutter is the camera body's, not the lens's.
 */
export function PhoneLens({ settings, onSetting }: {
  settings: VisualizerSettings;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
}) {
  const classic = !lensDialsActive(settings, isClassicLensType);
  const prism = lensPrismActive(settings, isPrismLensType);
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
        <LensTypeSelect
          lensType={settings.lensType}
          lensOwn={settings.lensOwn}
          onPatch={onSetting}
          className="h-11 min-w-0 rounded-lg border border-border-strong bg-elevated px-2 text-[16px] text-text"
          testId="phone-lens-type"
        />
      </label>
      <Slider
        label="Shutter"
        value={settings.cameraShutter ?? 0}
        {...pin('cameraShutter', settings.cameraShutter ?? 0)}
        step={0.001}
        disabled={settingDisabledReason('cameraShutter', settings)}
        onChange={(v) => onSetting({ cameraShutter: v })}
        touch
        testId="phone-camera-shutter"
      />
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
      <div className="mt-3">
        <LensDesigner settings={settings} onUpdate={onSetting} compact />
      </div>
    </div>
  );
}
