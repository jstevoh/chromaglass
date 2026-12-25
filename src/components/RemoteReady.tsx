import type { ReadyReport } from '../lib/show/showReady';
import { ReadyList } from './ReadyList';

/**
 * The Ready list on the remote controller page (PLAN 54r-6a), above the wall's
 * controls: a load-in is walked with the phone in hand, looking at the wall and
 * not at the laptop, and the Test pattern button the Wall line asks for is the
 * next thing down the page.
 *
 * Everything in it is the display's: this page holds none of the readings. So
 * with no report there is no card, rather than an empty one: that is a display
 * from before the list was sent, or the moment before its first one arrives.
 */
export function RemoteReady({ report }: { report: ReadyReport | null | undefined }) {
  if (!report) return null;
  return (
    <section
      className="mb-6 flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 text-[14px]"
      aria-label="Ready for the show"
      data-testid="remote-ready"
      data-verdict={report.verdict}
    >
      <ReadyList report={report} />
    </section>
  );
}
