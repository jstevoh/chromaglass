import type { ReadyReport } from '../lib/show/showReady';

/**
 * The Ready list as a phone holding the remote reads it (PLAN 54r-6a).
 *
 * The list was on the desk and on the show's own page; the remote controller
 * page, the one in hand at the back of the room during a load-in, had none.
 * That page is another page on another machine, so it cannot work the list out
 * for itself: the display does, and sends the finished report over the link
 * as `ready` on `RemoteState`. This is where the report waits between the
 * two: `components/ReadyForRemote.tsx` works it out and puts it here, and
 * `remoteSnapshot.ts` reads it into the snapshot and listens for it to change.
 *
 * It is a file of its own, and not a few more lines of `readyNow.ts`, because
 * the snapshot is bundled for node by `npm run remotedelta` and the readings
 * behind the list (the sound, the kept files) are a browser's.
 *
 * Working the list out is not free: the sound's level is sampled four times a
 * second and the kept files are counted every few seconds. So it is done only
 * while someone is there to read it. `useRemote` says so with `wantReady`,
 * from the same count that decides whether the laptop sends whole states at
 * all, and a show with no phone pays nothing.
 */

let wanted = false;
let report: ReadyReport | null = null;
/** `report` as text: what tells a list worked out again from a list that says something new. */
let said = '';
const wantListeners = new Set<() => void>();
const reportListeners = new Set<() => void>();

const listen = (set: Set<() => void>) => (listener: () => void) => {
  set.add(listener);
  return () => { set.delete(listener); };
};

/** Whether a remote is listening, so whether the list is worth working out. */
export const readReadyWanted = (): boolean => wanted;
export const subscribeReadyWanted = listen(wantListeners);

/**
 * A remote is listening, or the last one has gone. Going takes the report with
 * it: the next phone may join an hour later, and a list from an hour ago read
 * as now is worse than none.
 */
export function wantReady(on: boolean): void {
  if (on === wanted) return;
  wanted = on;
  for (const l of [...wantListeners]) l();
  if (!on) keep(null, '');
}

/** The report as last worked out; null when nobody is listening or it is not worked out yet. */
export const readReadyReport = (): ReadyReport | null => report;
export const subscribeReadyReport = listen(reportListeners);

/**
 * The list as just worked out. It is worked out again whenever any store
 * behind it moves, and most of those change none of its sentences, so a
 * report that reads the same keeps the object already held: the snapshot
 * compares by identity first, and a new object each time would send the seven
 * lines again for nothing.
 *
 * One nobody asked for is dropped. An unmounting list can still have a publish
 * in hand when the last phone goes, and it would sit here for the next one.
 */
export function publishReadyReport(next: ReadyReport): void {
  if (!wanted) return;
  const text = JSON.stringify(next);
  if (text !== said) keep(next, text);
}

function keep(next: ReadyReport | null, text: string): void {
  if (next === report) return;
  report = next;
  said = text;
  for (const l of [...reportListeners]) l();
}
