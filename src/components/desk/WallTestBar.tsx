import { memo, useCallback } from 'react';
import { askProjector, useProjectorNow } from '../../app/projectorNow';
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
 */
export const WallTestBar = memo(function WallTestBar() {
  const projector = useProjectorNow();
  const pattern = !!projector.wall?.test;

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
    </>
  );
});
