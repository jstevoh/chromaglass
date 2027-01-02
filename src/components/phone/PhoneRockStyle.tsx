/**
 * How the hand rocks the dish with the song (lib/rockStyles.ts, PLAN 57-30)
 * and how far the pool deepens under it (Rock Depth, lib/coverLean.ts, PLAN
 * 57-30f), on the phone's Motion sheet under Slosh. How far the hand
 * tips is Plate Rock, in the settings sheet and in the look. Beside PhoneStage.tsx
 * and not in it, because that file is at its size.
 */
import type { VisualizerSettings } from '../../types';
import { ROCK_STYLE_OPTIONS } from '../../lib/rockStyles';
import { DROP_MOVES, DROP_MOVE_IDS, type DropMoveId } from '../../lib/dropMoves';
import { Segmented, Slider } from '../ui';
import { pinSlider } from './PhoneUi';

export function PhoneRockStyle({ settings, onSetting }: { settings: VisualizerSettings; onSetting: (patch: Partial<VisualizerSettings>) => void }) {
  const dropMove: DropMoveId = settings.dropMove && settings.dropMove in DROP_MOVES ? settings.dropMove : 'none';
  return (
    <div className="mt-3">
      <Segmented
        label="Rock Style"
        value={settings.rockStyle ?? 'rock'}
        options={ROCK_STYLE_OPTIONS}
        onChange={(v) => onSetting({ rockStyle: v })}
        height={48}
        fill
        testId="phone-rock-style"
      />
      <p className="text-[12px] leading-snug text-dim">Rock tips the dish on the beat, Sway is one slow lean a bar, Swirl runs round once a bar. All three follow the song: small in the quiet, winding up in a build, one throw on the drop.</p>
      <div className="mt-3">
        <Slider label="Rock Depth" value={settings.rockDepth ?? 0} {...pinSlider('rockDepth', settings.rockDepth ?? 0)} step={0.01}
          onChange={(v) => onSetting({ rockDepth: v })} touch testId="phone-rock-depth" />
      </div>
      <p className="text-[12px] leading-snug text-dim">Up, the top glass sits loose and the liquid gathers on the low side as the dish rocks: colour deepens there and pales on the other.</p>
      {/* Menu (<select>) matching PhoneCutGels/PhoneMoire so a dozen drop moves still fit on a phone. */}
      <div className="mt-3">
        <label className="mb-1.5 flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-text-2">At the Drop</span>
          <select
            value={dropMove}
            onChange={(e) => onSetting({ dropMove: e.target.value as DropMoveId })}
            className="h-12 min-w-0 rounded-lg border border-border-strong bg-elevated px-3 text-[16px] text-text"
            data-testid="phone-drop-move"
          >
            {DROP_MOVE_IDS.map((id) => (
              <option key={id} value={id}>{DROP_MOVES[id].label}</option>
            ))}
          </select>
        </label>
        <p className="text-[12px] leading-snug text-dim" data-testid="phone-drop-move-hint">{DROP_MOVES[dropMove].hint}</p>
        <div className="mt-3">
          <Slider
            label="Drop Amount"
            value={settings.dropAmount ?? 1}
            {...pinSlider('dropAmount', settings.dropAmount ?? 1)}
            step={0.05}
            onChange={(v) => onSetting({ dropAmount: v })}
            disabled={dropMove === 'none' && 'pick a move in At the Drop'}
            touch
            testId="phone-drop-amount"
          />
        </div>
      </div>
    </div>
  );
}
