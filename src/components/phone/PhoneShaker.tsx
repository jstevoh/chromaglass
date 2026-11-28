import { Slider } from '../ui';
import { PIN_RANGE } from '../../lib/deskPins';
import { readSetting } from '../../lib/readout';
import { musicPitchOf, musicShakeOf, withMusicPitch, withMusicShake } from '../../lib/shakeCord';
import type { VisualizerSettings } from '../../types';

/**
 * The dish on a speaker on the phone's Sound sheet (PLAN 48f, 48f-4, 48f-5):
 * Shaker and Shake, the optional Second Tone and Second Shake for two-frequency
 * quasi-crystals, Rock and Wave Strength, and the two cords the phone sets
 * without a patch bay — Music Shake (bass onto Shake) and Music Pitch (the
 * ear's pitch onto Shaker, low notes big cells and high notes fine).
 */
export function PhoneShaker({ settings, onSetting }: {
  settings: VisualizerSettings;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
}) {
  const pin = (k: keyof VisualizerSettings, val: number) => {
    const r = PIN_RANGE.get(k);
    const min = r?.min ?? 0;
    const max = r?.max ?? 1;
    return { min, max, display: readSetting(k, val, min, max), midiKey: `setting:${k}` };
  };
  const hz = settings.faradayHz ?? 0;
  const hz2 = settings.faradayHz2 ?? 0;
  const maps = settings.sceneMappings;
  const mShake = musicShakeOf(maps);
  const mPitch = musicPitchOf(maps);
  return (
    <div className="mt-3">
      <Slider label="Shaker" value={hz} {...pin('faradayHz', hz)} step={1}
        onChange={(v) => onSetting({ faradayHz: v })}
        touch testId="phone-shaker" />
      {(hz > 0 || mPitch > 0) && (
        <>
          <Slider label="Shake" value={settings.faraday ?? 0} {...pin('faraday', settings.faraday ?? 0)} step={0.01}
            onChange={(v) => onSetting({ faraday: v })}
            touch testId="phone-shake" />
          <Slider label="Second Tone" value={hz2} {...pin('faradayHz2', hz2)} step={1}
            onChange={(v) => onSetting({ faradayHz2: v })}
            touch testId="phone-shaker-2" />
          {hz2 > 0 && (
            <Slider label="Second Shake" value={settings.faraday2 ?? 0} {...pin('faraday2', settings.faraday2 ?? 0)} step={0.01}
              onChange={(v) => onSetting({ faraday2: v })}
              touch testId="phone-shake-2" />
          )}
          <Slider label="Rock" value={settings.faradayRock ?? 0} {...pin('faradayRock', settings.faradayRock ?? 0)} step={0.01}
            onChange={(v) => onSetting({ faradayRock: v })}
            touch testId="phone-rock" />
          <Slider label="Wave Strength" value={settings.faradayGain ?? 1} {...pin('faradayGain', settings.faradayGain ?? 1)} step={0.05}
            onChange={(v) => onSetting({ faradayGain: v })}
            touch testId="phone-wave-strength" />
          <Slider label="Music Shake" value={mShake} min={0} max={1} step={0.01}
            onChange={(v) => onSetting({ sceneMappings: withMusicShake(maps, v) })}
            display={`${Math.round(mShake * 100)}%`} touch testId="phone-music-shake" />
          <Slider label="Music Pitch" value={mPitch} min={0} max={1} step={0.01}
            onChange={(v) => onSetting({ sceneMappings: withMusicPitch(maps, v) })}
            display={`${Math.round(mPitch * 100)}%`} touch testId="phone-music-pitch" />
        </>
      )}
    </div>
  );
}
