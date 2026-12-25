import type { ReadyReport, ReadyState } from '../lib/show/showReady';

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
 * A Ready report as it is read (PLAN 54r-6): the headline with its dot, then a
 * line for each reading and what to do about the ones that are wrong.
 *
 * Drawn from a report handed to it and nothing else, because the report has
 * two ways in: `ReadyPanel` works it out on the page that runs the show (the
 * desk's panel and the phone layout's card), and `RemoteReady` is sent it by
 * that page (54r-6a). One drawing for the three, so a phone at the back of the
 * room and the desk can never word or colour the same reading differently.
 */
export function ReadyList({ report }: { report: ReadyReport }) {
  const headDot = report.verdict === 'ready' ? (report.unknowns > 0 ? DOT.unknown : DOT.ok) : report.verdict === 'look' ? DOT.warn : DOT.fail;
  return (
    <>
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
    </>
  );
}
