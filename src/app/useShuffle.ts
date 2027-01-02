import { useEffect, useRef, type RefObject } from 'react';
import { ShuffleClock } from '../lib/shuffle';
import { activePlateRide } from '../lib/ride';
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
  pinnedPresetId: string | null;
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
 * file, a show that is not playing, and a look that is still fading in. Those
 * rules, and the one that any change of look starts the stay again, are the
 * clock's `step` (lib/shuffle.ts), which `npm run shuffle` asks one by one;
 * this hook only reads the moment and sends the answer.
 *
 * Two of the things it reads are not the obvious ones, and both were wrong
 * first (the check review, 2027-01-02). The look is the pinned one before the
 * one the settings match: the pinned look is set the moment a Go begins, and
 * the matching one is nothing at all once a dial has been moved. And "still
 * fading" is the plate's own fade overlay (lib/ride.ts), up from a Go's first
 * frame to its last, because React hears of the new look only when the fade
 * ends: without it a hand's slow Go late in a stay was replaced mid-fade.
 */
export function useShuffle(deps: ShuffleDeps): void {
  const live = useRef(deps);
  live.current = deps;
  const mode = deps.settings.lookShuffle ?? 'off';

  useEffect(() => {
    if (mode === 'off') return;
    // A clock per arming: Shuffle turned on starts a whole stay, whatever a clock from an hour ago remembers.
    const clock = new ShuffleClock();
    const timer = showInterval(() => {
      const d = live.current;
      const song = d.wallRef.current?.songShape().now;
      const go = clock.step({
        ...d, now: showNow() / 1000, mode, every: d.settings.lookShuffleEvery, deskFade: d.fadeSeconds,
        sequencerRunning: d.sequencer.status.running, fading: activePlateRide()?.fadeOverlay != null,
        lookId: d.pinnedPresetId ?? d.activePresetId, lastDrop: song?.lastDrop ?? null, songTime: song?.time ?? 0,
      }, () => ({ all: [...PRESETS, ...d.userPresets.presets.map(asPreset)], starred: favorites(), rand: stream('show.shuffle').float, locked: isPackLocked }));
      if (go) d.goLookNow(go.id, go.seconds);
    }, 250, 'show.shuffle');
    return () => clearShowInterval(timer);
  }, [mode]);
}
