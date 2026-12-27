/**
 * How the hand rocks the dish with the song (lib/rockStyles.ts, PLAN 57-30),
 * on the phone's Motion sheet under Slosh. The phone chooses the way; how far
 * is Plate Rock, in the settings sheet and in the look. Beside PhoneStage.tsx
 * and not in it, because that file is at its size.
 */
import type { VisualizerSettings } from '../../types';
import { ROCK_STYLE_OPTIONS } from '../../lib/rockStyles';
import { Segmented } from '../ui';

export function PhoneRockStyle({ settings, onSetting }: { settings: VisualizerSettings; onSetting: (patch: Partial<VisualizerSettings>) => void }) {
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
    </div>
  );
}
