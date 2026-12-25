import { memo, useCallback } from 'react';
import { askProjector, useProjectorNow } from '../app/projectorNow';
import { useShowReady } from '../app/readyNow';
import type { ReadyState } from '../lib/show/showReady';
import { Button, Segmented } from './ui';

const WALL_TEST_OPTIONS = [['live', 'Live'], ['test', 'Test pattern']] as const;

/**
 * The dot's colour for each state. Green, amber and red are the three the
 * rest of the desk already uses for fine, look and wrong (the Live Show's
 * status dot, the header's alerts); a reading that has not arrived is the
 * faint grey of a thing that is off, so "not known yet" is never mistaken
 * for either answer.
 */
const DOT: Record<ReadyState, string> = {
  ok: 'var(--color-ok)',
  warn: 'var(--color-warn)',
  fail: 'var(--color-live)',
  unknown: 'var(--color-faint)',
};

/** The state in a word, for a screen reader: the dot alone is colour, which says nothing aloud. */
const WORD: Record<ReadyState, string> = { ok: 'fine', warn: 'look', fail: 'fix', unknown: 'not read yet' };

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

  const headDot = report.verdict === 'ready' ? (report.unknowns > 0 ? DOT.unknown : DOT.ok) : report.verdict === 'look' ? DOT.warn : DOT.fail;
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
      <p className="flex items-center gap-2 font-semibold text-text" role="status" data-testid="ready-headline">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: headDot }} aria-hidden="true" />
        <span>{report.headline}</span>
      </p>

      <ul className="flex flex-col gap-1.5">
        {report.lines.map((line) => (
          <li key={line.id} className="flex items-start gap-2" data-testid={`ready-line-${line.id}`} data-state={line.state}>
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: DOT[line.state] }} aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="text-text-2">
                <span className="font-medium text-text">{line.label}</span>
                <span className="sr-only"> ({WORD[line.state]})</span>
                {': '}
                {line.says}
              </span>
              {line.fix && (
                <span className={`block text-[12px] ${line.state === 'fail' ? 'text-live' : 'text-warn'}`} data-testid={`ready-fix-${line.id}`}>
                  {line.fix}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>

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
