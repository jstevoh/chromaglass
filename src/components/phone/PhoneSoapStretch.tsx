import { Slider } from '../ui';
import { PIN_RANGE } from '../../lib/deskPins';
import { readSetting } from '../../lib/readout';
import type { VisualizerSettings } from '../../types';

/**
 * How far the soap film stretches, on the phone (PLAN 53-20e): the desk's Film
 * Stretch (settings/SpecialSection.tsx) through the same setting, the same
 * range and the same words, shared rather than forked. Shown only while a soap
 * film is up, because the dial moves nothing without one and the Sound sheet
 * is long enough already. "Up" is the solver's own word for it, any Soap Film
 * over 0.001 (gpu/fluid/passes.ts), as the desk asks: asked for half or more,
 * a phone hid the dial from a faint film the plate was drawing. It is a file of its own, not a row in a larger film
 * panel, so that whichever film controls come to the phone later can take it
 * in by moving one line.
 */
export function PhoneSoapStretch({ settings, onSetting }: {
  settings: VisualizerSettings;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
}) {
  if ((settings.soapFilm ?? 0) <= 0.001) return null;
  const stretch = settings.soapFilmElastic ?? 0;
  const r = PIN_RANGE.get('soapFilmElastic');
  const min = r?.min ?? 0;
  const max = r?.max ?? 100;
  return (
    <div className="mt-3" data-testid="phone-soap-stretch">
      <Slider label="Film Stretch" value={stretch} min={min} max={max} step={1}
        display={readSetting('soapFilmElastic', stretch, min, max)} midiKey="setting:soapFilmElastic"
        onChange={(x) => onSetting({ soapFilmElastic: x })} touch testId="phone-soap-film-stretch" />
    </div>
  );
}
