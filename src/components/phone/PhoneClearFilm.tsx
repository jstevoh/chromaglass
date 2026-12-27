import type { VisualizerSettings } from '../../types';
import { clearFilmGroundNote } from '../../lib/controlHelp';
import { Slider } from '../ui';
import { pinSlider } from './PhoneUi';

/** What of the settings the phone's Clear Film block draws. */
export type ClearFilmDials = Pick<VisualizerSettings, 'clearFilm' | 'clearFilmDye' | 'clearFilmDyeColor' | 'clearFilmArms' | 'clearFilmPulse' | 'clearFilmStars'>;

/**
 * The Dye sheet's Clear Film: how thick, its dye, and its galaxy (PLAN 59-60), each shown while the
 * one it needs is up. Moved out of PhoneStage.tsx, which is at the 100 KB line, when the galaxy's came.
 */
export function PhoneClearFilm({ film, lampGround, onFilm }: { film: ClearFilmDials; lampGround?: number; onFilm: (patch: Partial<VisualizerSettings>) => void }) {
  const dial = (key: 'clearFilmArms' | 'clearFilmPulse' | 'clearFilmStars', label: string, testId: string) => (
    <Slider label={label} value={film[key] ?? 0} {...pinSlider(key, film[key] ?? 0)} step={0.05} onChange={(v) => onFilm({ [key]: v })} touch testId={testId} />
  );
  return (
    <div className="mt-3">
      <Slider label="Clear Film" value={film.clearFilm ?? 0} {...pinSlider('clearFilm', film.clearFilm ?? 0)} step={0.05} onChange={(v) => onFilm({ clearFilm: v })}
        touch testId="phone-clear-film" />
      <p className="-mt-3 text-[12px] leading-snug text-dim">
        A clear film over the colour that tears into lace. Alcohol opens holes in it, oil thickens it. {clearFilmGroundNote(lampGround, film.clearFilmDye) ?? 'White on the Lamp Ground.'}
      </p>
      {(film.clearFilm ?? 0) > 0.001 && (
        <div className="mt-3 flex items-end gap-3">
          <div className="flex-1">
            <Slider label="Film Dye" value={film.clearFilmDye ?? 0} {...pinSlider('clearFilmDye', film.clearFilmDye ?? 0)} step={0.05} onChange={(v) => onFilm({ clearFilmDye: v })}
              touch testId="phone-film-dye" />
          </div>
          <input type="color" aria-label="Film dye colour" data-testid="phone-film-dye-colour" value={film.clearFilmDyeColor ?? '#ffd21a'}
            onChange={(e) => onFilm({ clearFilmDyeColor: e.target.value })} className="mb-5 h-11 w-11 cursor-pointer rounded-lg border-0 bg-transparent p-0" />
        </div>
      )}
      {(film.clearFilm ?? 0) > 0.001 && (
        <div className="mt-3">
          {dial('clearFilmArms', 'Film Arms', 'phone-film-arms')}
          {(film.clearFilmArms ?? 0) > 0.001 && dial('clearFilmPulse', 'Film Pulse', 'phone-film-pulse')}
          {(film.clearFilmArms ?? 0) > 0.001 && dial('clearFilmStars', 'Film Stars', 'phone-film-stars')}
        </div>
      )}
    </div>
  );
}
