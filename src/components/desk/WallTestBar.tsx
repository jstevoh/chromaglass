import { memo, useCallback } from 'react';
import { askProjector, useProjectorNow } from '../../app/projectorNow';
import { setLiveStandby } from '../../lib/liveShow';
import { useStandby } from '../../hooks/useStandby';
import { Button, Segmented } from '../ui';

const WALL_TEST_OPTIONS = [['live', 'Live'], ['test', 'Test pattern']] as const;

/**
 * Load-in's plate bar controls (PLAN 8e-2): "Live | Test pattern" with
 * Identify beside it, in place of Wall | Preview on the Setup / Load-in tab.
 *
 * Reads and changes `useOutput`'s one `WallTest` state through
 * `app/projectorNow.ts` (the same door the phone remote and assistant use),
 * keeping `App.tsx` under its size ceiling and leaving `Desk` itself from
 * re-rendering when the test card or Identify changes. Both controls stay in
 * sync with the Wall panel (`OutputPanel.tsx`) because both drive the same
 * state.
 *
 * And Stand by (PLAN 54r-0c-2): the "please stand by" card on the wall in
 * place of the show, for the minutes between the projector being lined up and
 * the set. The same switch as the Live Show panel's, which a show with no
 * stream never opens, so it has to be reachable where the wall is set up.
 */
export const WallTestBar = memo(function WallTestBar() {
  const projector = useProjectorNow();
  const pattern = !!projector.wall?.test;
  const standby = useStandby();

  const onMode = useCallback((m: 'live' | 'test') => {
    void askProjector({ do: 'test', on: m === 'test' });
  }, []);

  const onIdentify = useCallback(() => {
    void askProjector({ do: 'identify' });
  }, []);

  return (
    <>
      <Segmented
        value={pattern ? 'test' : 'live'}
        options={WALL_TEST_OPTIONS}
        onChange={onMode}
        height={32}
        testId="plate-wall-test-segmented"
      />
      <Button
        height={32}
        onClick={onIdentify}
        testId="plate-identify"
        title="Flash each projector's and each shape's number on the wall"
      >
        Identify
      </Button>
      <Button
        height={32}
        pressed={standby.on}
        onClick={() => { void setLiveStandby(!standby.on); }}
        testId="plate-standby"
        title={standby.on ? 'Take the stand-by card down and show the plate again' : standby.error ?? 'Put the stand-by card on the wall, and on the stream if there is one, in place of the show'}
      >
        {standby.on ? 'Back to show' : 'Stand by'}
      </Button>
    </>
  );
});
