import { memo, useCallback } from 'react';
import { askProjector, useProjectorNow } from '../app/projectorNow';
import { useShowReady } from '../app/readyNow';
import { ReadyList } from './ReadyList';
import { Button, Segmented } from './ui';

const WALL_TEST_OPTIONS = [['live', 'Live'], ['test', 'Test pattern']] as const;

/**
 * "Ready for the show" (PLAN 54r-6): one list to read at load-in, before the
 * doors. Sound moving, the projector found and full screen, the wall on Live
 * and not on its test card, the screen kept awake, the offline copy whole,
 * the controller present, the plate at its rate. Each was already measured
 * somewhere (the header's alerts, the Wall panel, Settings, the status
 * strip); what was missing was one place that says all of them at once and
 * says what to do about the ones that are wrong, so the walk round the desk
 * before a show is one look.
 *
 * It is 14k's pre-show panel with R4-card, the load-in card, folded in:
 * under the list sit the two controls a load-in uses on the wall, the Live |
 * Test pattern switch and Identify. They are the same state as the plate
 * bar's (`WallTestBar`) and the Wall panel's, through the same door
 * (`askProjector`), so all three stay in step; they are here because the
 * list's Wall line is the one that says "the test card is still up", and the
 * switch that takes it down should be under the sentence that asks for it.
 *
 * It takes no props and decides nothing: `useShowReady()` gathers the
 * readings and lib/show/showReady.ts holds every rule and every sentence
 * (`npm run showready` proves those against known answers). One component
 * for the desk's panel and the phone's card (`phone` only makes the two
 * controls a thumb's height), because the phone shares and never forks.
 */
export const ReadyPanel = memo(function ReadyPanel({ phone = false }: { phone?: boolean }) {
  const report = useShowReady();
  const projector = useProjectorNow();
  const pattern = !!projector.wall?.test;

  const onMode = useCallback((m: 'live' | 'test') => {
    void askProjector({ do: 'test', on: m === 'test' });
  }, []);
  const onIdentify = useCallback(() => {
    void askProjector({ do: 'identify' });
  }, []);

  const height = phone ? 44 : 32;

  return (
    <div
      className="flex flex-col gap-2 text-[13px]"
      data-testid="ready"
      data-verdict={report.verdict}
      data-fails={report.fails}
      data-warns={report.warns}
      data-unknowns={report.unknowns}
    >
      <ReadyList report={report} />

      {projector.wall && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-2" data-testid="ready-card">
          <Segmented
            value={pattern ? 'test' : 'live'}
            options={WALL_TEST_OPTIONS}
            onChange={onMode}
            height={height}
            testId="ready-wall-test"
          />
          <Button
            height={height}
            onClick={onIdentify}
            testId="ready-identify"
            title="Flash each projector's and each shape's number on the wall"
          >
            Identify
          </Button>
        </div>
      )}
    </div>
  );
});
