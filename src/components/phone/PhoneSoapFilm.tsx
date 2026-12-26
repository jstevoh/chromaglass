import { Slider } from '../ui';
import { pinSlider } from './PhoneUi';
import type { VisualizerSettings } from '../../types';

/**
 * The soap film's own dials on the phone (PLAN 59-50b), the settings panel's
 * (settings/SpecialSection.tsx) shared, not forked: Film Lamp, Thinner Film,
 * Film Stir and Film Colour, shown while a soap film is up: over 0.001, the
 * solver's own word for it, as PhoneSoapStretch beside it asks.
 *
 * Why here and now: the guide said of Film Lamp and Thinner Film that the
 * phone's Sound sheet had them, and it did not; only the remote did. A show
 * played from the phone could not turn the music's push on the film down,
 * which is the one dial that decides whether a soap film look keeps its bands
 * through a song or winds to one colour in six seconds. The ranges are the
 * desks' pins' (lib/deskPins.ts), so a slider here and a pin there agree.
 */
export function PhoneSoapFilm({ settings, onSetting }: {
  settings: VisualizerSettings;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
}) {
  if ((settings.soapFilm ?? 0) <= 0.001) return null;
  const lamp = settings.soapFilmLamp ?? 1, thin = settings.soapFilmThin ?? 0;
  const stir = settings.soapFilmStir ?? 1, colour = settings.soapFilmColour ?? 0;
  return (
    <div className="mt-3" data-testid="phone-soap-film">
      <Slider label="Film Lamp" value={lamp} {...pinSlider('soapFilmLamp', lamp)} step={1}
        onChange={(x) => onSetting({ soapFilmLamp: x })} touch testId="phone-soap-film-lamp" />
      <Slider label="Thinner Film" value={thin} {...pinSlider('soapFilmThin', thin)} step={10}
        onChange={(x) => onSetting({ soapFilmThin: x })} touch testId="phone-soap-film-thin" />
      <Slider label="Film Stir" value={stir} {...pinSlider('soapFilmStir', stir)} step={0.05}
        onChange={(x) => onSetting({ soapFilmStir: x })} touch testId="phone-soap-film-stir" />
      <Slider label="Film Colour" value={colour} {...pinSlider('soapFilmColour', colour)} step={0.05}
        onChange={(x) => onSetting({ soapFilmColour: x })} touch testId="phone-soap-film-colour" />
    </div>
  );
}
