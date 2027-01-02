import { useEffect, useRef, type RefObject } from 'react';
import { ShuffleClock, shuffleFadeSeconds, shuffleHeld, shufflePick } from '../lib/shuffle';
import { favorites } from '../lib/favorites';
import { showInterval, clearShowInterval, showNow } from '../lib/showClock';
import { isPackLocked } from '../lib/tierGates';
import { stream } from '../lib/rng';
import { PRESETS } from '../presets';
import { asPreset, type useUserPresets } from '../hooks/useUserPresets';
import type { useShowSequencer } from '../hooks/useShowSequencer';
import type { LiquidVisualizerHandle } from '../components/LiquidVisualizer';
import type { VisualizerSettings } from '../types';

interface ShuffleDeps {
  settings: VisualizerSettings;
  isActive: boolean;
  renderHold: boolean;
  designing: boolean;
  fadeSeconds: number;
  sequencer: ReturnType<typeof useShowSequencer>;
  userPresets: ReturnType<typeof useUserPresets>;
  activePresetId: string | null;
  wallRef: RefObject<LiquidVisualizerHandle | null>;
  goLookNow: (presetId: string, seconds?: number) => void;
}

/**
 * Shuffle, on the page (PLAN 14z-8; the rules and the reasons are lib/shuffle.ts).
 *
 * Four times a second, on the show's clock so it keeps time behind the
 * projector's window and through a covered tab (lib/showClock.ts), it asks the
 * clock whether the look on the plate has had its stay, or a drop has just
 * been heard, and if so sends the next look through the door a hand's Go uses
 * (`goLookNow`): a starred look arrives whole, as it does when it is tapped.
 * With Shuffle off no timer is armed at all.
 *
 * It keeps out of the way of everything that already owns the look, the way
 * On a New Song does (useSongChangeFades.ts): a running sequence, the Design
 * desk (a look being built is not taken away), a song being rendered to a
 * file, and a show that is not playing. While it is held the look's stay does
 * not run down, so stopping a sequence is not followed at once by a change.
 * And any change of look, by a hand, a new song or the shuffle, starts the
 * stay again, so a look someone has just chosen is not replaced a second later.
 */
export function useShuffle(deps: ShuffleDeps): void {
  const live = useRef(deps);
  live.current = deps;
  const clock = useRef<ShuffleClock | null>(null);
  clock.current ??= new ShuffleClock();
  const mode = deps.settings.lookShuffle ?? 'off';

  useEffect(() => { clock.current?.restart(showNow() / 1000); }, [deps.activePresetId, mode]);

  useEffect(() => {
    if (mode === 'off') return;
    const timer = showInterval(() => {
      const d = live.current;
      const now = showNow() / 1000;
      if (shuffleHeld({ isActive: d.isActive, renderHold: d.renderHold, designing: d.designing, sequencerRunning: d.sequencer.status.running })) { clock.current?.restart(now); return; }
      const song = d.wallRef.current?.songShape().now;
      const why = clock.current?.tick(now, mode, d.settings.lookShuffleEvery, song?.lastDrop ?? null, song?.time ?? 0);
      if (!why) return;
      const all = [...PRESETS, ...d.userPresets.presets.map(asPreset)];
      const next = shufflePick(all, favorites(), stream('show.shuffle').float, { currentId: d.activePresetId, locked: isPackLocked });
      if (next) d.goLookNow(next.id, shuffleFadeSeconds(why, d.fadeSeconds));
    }, 250, 'show.shuffle');
    return () => clearShowInterval(timer);
  }, [mode]);
}
