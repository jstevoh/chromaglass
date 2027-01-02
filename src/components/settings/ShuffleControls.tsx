import type { ReactNode } from 'react';
import { Info } from '../Info';
import { LIT } from '../ui';
import { useFavorites } from '../../hooks/useFavorites';
import { SHUFFLE_EVERY_MAX, SHUFFLE_EVERY_MIN, SHUFFLE_MIN_STARS } from '../../lib/shuffle';
import { readSetting } from '../../lib/readout';
import type { LookShuffle, VisualizerSettings } from '../../types';

/*
  Shuffle, in the Sound sheet's set-up fold, under On a New Song (PLAN 14z-8).

  It sits with On a New Song because it is the same question asked of the same
  person at the same time: when does the show change its look without being
  told? There the answer is "when the song does"; here it is "after this long"
  or "on a drop". The rules are lib/shuffle.ts; this is only the three buttons,
  the one dial and a line that says which looks it will move through, since
  that depends on the stars and the stars are put on somewhere else (the Looks
  grid on the desk, the Looks sheet on the phone).

  A file of its own so the desk's Sound panel and the phone's Sound sheet, which
  both draw SoundSection, get it from one place, and SoundSection does not grow.
*/
const MODES: readonly (readonly [LookShuffle, string, string])[] = [
  ['off', 'Off', 'The look changes only when you change it'],
  ['timer', 'On a timer', 'Move to another look every so often'],
  ['drop', 'On a drop', 'Move to another look when the music drops'],
];

/** For the fold's one-line summary: nothing while Shuffle is off, so the line is as it was. */
export const shuffleSummary = (settings: Pick<VisualizerSettings, 'lookShuffle' | 'lookShuffleEvery'>): string => {
  const mode = settings.lookShuffle ?? 'off';
  if (mode === 'off') return '';
  return ` \u00b7 Shuffle ${readSetting('lookShuffleEvery', settings.lookShuffleEvery ?? 60, SHUFFLE_EVERY_MIN, SHUFFLE_EVERY_MAX)}${mode === 'drop' ? ', on a drop' : ''}`;
};

/**
 * The Shuffle block but for its dial: the sheet that draws it passes the
 * `Shuffle Every` slider as the child. The dial is written in the sheet's own
 * markup, with its range as plain numbers, because `npm run panel` holds the
 * registry's range (lib/deskPins.ts, lib/midi.ts) to the one the sheet draws
 * and reads that from the section's source: a slider in this file, ranged by
 * a constant, is one it cannot see ("lookShuffleEvery filed, drawn elsewhere").
 */
export function ShuffleControls({ settings, onUpdate, children }: {
  settings: VisualizerSettings;
  onUpdate: (patch: Partial<VisualizerSettings>) => void;
  children: ReactNode;
}) {
  const stars = useFavorites().length;
  const mode = settings.lookShuffle ?? 'off';
  return (
    <div className="mb-2 mt-1 flex flex-col gap-2">
      <div className="text-[13px] font-medium text-text">Shuffle</div>
      <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Shuffle">
        {MODES.map(([m, label, title]) => (
          <button
            role="radio"
            aria-checked={mode === m}
            key={m}
            onClick={() => onUpdate({ lookShuffle: m })}
            className={`py-1.5 rounded-lg text-[13px] font-medium border transition-all ${
              mode === m ? LIT : 'bg-white/5 border-white/10 hover:bg-white/10'
            }`}
            title={title}
            data-testid={`shuffle-${m}`}
          >
            {label}
          </button>
        ))}
      </div>
      {children}
      <Info>
        Moves the show on to another look by itself. On a timer, each look stays this long. On a drop, the look changes on the first drop heard after this long, so music with no drops keeps its look. <span data-testid="shuffle-pool">{stars >= SHUFFLE_MIN_STARS
          ? `It moves through your ${stars} starred looks.`
          : 'It moves through every look until you star two or more: tap the star on a look.'}</span> Changing the look yourself starts the wait again. A running sequence and a plate in Preview hold it.
      </Info>
    </div>
  );
}
