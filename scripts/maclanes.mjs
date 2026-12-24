#!/usr/bin/env node
/**
 * Is one of the owner's Macs kept for a rehearsal or a show (PLAN.md 50h-10)?
 *
 * What was wrong. The plan runs have had a hold calendar since 2026-12-05
 * (the project's shared `workflow/feeder/mac-lanes.json`: each Mac's `held`
 * switch and its `holdDates`), and no plan run gives a held Mac a GPU job.
 * CI never read it. The Mac shards of every deploy went to whichever of the
 * two Macs was online and idle (scripts/macrunner.mjs), so on 2026-12-23, a
 * day the calendar holds the MacBook Pro for the candidate soak, 65 of 65
 * Mac shards ran on the owner's Macs, failed, and took 22 Mac hours between
 * them; they held the Air's film lock for 2 h 40 min of that, in front of
 * the readings the day was for. The show Mac of 2026-12-30 would have been
 * handed shards on its dress days and on the day itself.
 *
 * What this is. The calendar as CI can read it: `scripts/maclanes.json`, a
 * copy in the repository, because a workflow cannot open the project's
 * shared files and the cloud sessions cannot write a repository variable
 * (the Actions API is closed to them). One function answers for a lane and a
 * stretch of time; the nightly probe (scripts/macrunner.mjs) asks it before
 * it looks for the runner, and a held Mac is sent nothing that night.
 *
 * Why a stretch and not a day. A hold date is a Pacific calendar day: the
 * owner plans in Pacific time and so does the feeder's file. The nightly
 * sweep starts between 11 PM and about 4 AM Pacific and its five Mac shards
 * run one after another on the one runner, each bounded at 135 minutes
 * (checks.yml), so the last could still be drawing 11 h 15 min after the
 * probe looked. A run that starts at 11:30 PM the night before a dress day
 * is not on a hold date when it asks, and is by the time its second shard
 * begins. So the question is whether any moment from now to now + 12 hours
 * falls on a hold date, which for a twelve-hour stretch is the day it starts
 * on and the day it ends on.
 *
 * Why two copies and a compare, not one file. The feeder's file is read by
 * the plan runs from the shared folder, where a thread without the
 * repository checked out can still change it for a rehearsal called that
 * afternoon; CI needs the repository's. Two copies drift, so `--lanes`
 * compares them and exits 1 naming each difference, and the plan run's
 * brief runs it. The repository's copy carries only what CI asks (the
 * runner's label, the switch, the dates), not the feeder's notes.
 *
 *   node scripts/maclanes.mjs                    (each lane, now)
 *   node scripts/maclanes.mjs --lanes <path>     (against the feeder's file)
 *   node scripts/maclanes.mjs --selftest
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The stretch a nightly run may still be using the Mac, in hours: five shards at 135 minutes are 11 h 15 min. */
export const WINDOW_H = 12;

/** The repository's copy of the calendar. */
export function lanes() {
  return JSON.parse(readFileSync(new URL('./maclanes.json', import.meta.url), 'utf8')).lanes;
}

const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' });
/** The Pacific calendar day of a moment, as the calendar writes it (2026-12-30). */
export const pacificDay = (ms) => DAY.format(new Date(ms));

/**
 * Why the lane is held for the stretch from `now` to `now + hours`, or '' when
 * it is not. A lane that is missing, or whose dates are not a list, reads as
 * held: a calendar that cannot be read must not be the reason a show Mac is
 * handed work.
 */
export function heldWhy(lane, now, hours = WINDOW_H) {
  if (!lane || !Array.isArray(lane.holdDates)) return 'the calendar has no such lane, or its holdDates are not a list';
  if (lane.held === true) return 'its `held` switch is on';
  // Every day the stretch touches: stepped by twelve hours at most, so a
  // longer stretch than a day still names each day between.
  const end = now + hours * 3600e3;
  for (let t = now; ; t = Math.min(t + 12 * 3600e3, end)) {
    const day = pacificDay(t);
    if (lane.holdDates.includes(day)) return `${day} is a hold date${t === now ? '' : `, and a run that starts now can still be going then (${hours} h)`}`;
    if (t >= end) break;
  }
  return '';
}

/** Where the repository's lanes and the feeder's differ, one line each; [] when they agree. */
export function differences(ours, theirs) {
  const out = [];
  for (const name of new Set([...Object.keys(ours ?? {}), ...Object.keys(theirs ?? {})])) {
    const a = ours?.[name];
    const b = theirs?.[name];
    if (!a || !b) { out.push(`${name}: only in ${a ? 'the repository\'s' : 'the feeder\'s'} calendar`); continue; }
    if ((a.held === true) !== (b.held === true)) out.push(`${name}: held is ${a.held === true} in the repository, ${b.held === true} in the feeder`);
    const da = [...(a.holdDates ?? [])].sort();
    const db = [...(b.holdDates ?? [])].sort();
    const onlyA = da.filter((d) => !db.includes(d));
    const onlyB = db.filter((d) => !da.includes(d));
    if (onlyA.length) out.push(`${name}: ${onlyA.join(', ')} held in the repository only`);
    if (onlyB.length) out.push(`${name}: ${onlyB.join(', ')} held in the feeder only`);
  }
  return out;
}

function selftest() {
  let bad = 0;
  const say = (ok, what) => { if (!ok) bad++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${what}`); };
  // Pacific standard time is UTC-8 in December: 07:00Z is 11 PM the day before.
  const at = (iso) => Date.parse(iso);
  const mbp = { held: false, holdDates: ['2026-12-23', '2026-12-28', '2026-12-29', '2026-12-30'] };
  say(pacificDay(at('2026-12-28T07:59:00Z')) === '2026-12-27' && pacificDay(at('2026-12-28T08:00:00Z')) === '2026-12-28', 'a day is the Pacific one: 07:59Z on the 28th is still the 27th there');
  say(pacificDay(at('2026-07-04T06:59:00Z')) === '2026-07-03' && pacificDay(at('2026-07-04T07:00:00Z')) === '2026-07-04', 'and in summer the day turns at 07:00Z');
  // The day the audit counted: 65 shards on a day the calendar held.
  say(/2026-12-23 is a hold date$/.test(heldWhy(mbp, at('2026-12-23T19:00:00Z'))), 'mid-morning on 2026-12-23, the soak day: held');
  // The cron's hour, 3:17 AM Pacific, on a free night between holds.
  say(heldWhy(mbp, at('2026-12-26T11:17:00Z')) === '', 'the cron at 3:17 AM on the 26th, the day ending 3:17 PM the 26th: free');
  say(heldWhy(mbp, at('2026-12-27T11:17:00Z')) === '', 'the cron at 3:17 AM on the 27th ends at 3:17 PM that day: free');
  // A merge starts the sweep from 11 PM (sweepdue.mjs): the night before a
  // dress day is not a hold date when it asks and is before it ends.
  say(/2026-12-28 is a hold date, and a run that starts now/.test(heldWhy(mbp, at('2026-12-28T07:30:00Z'))), '11:30 PM on the 27th reaches into the 28th: held');
  // The control for that case: a question about the one moment says free.
  say(heldWhy(mbp, at('2026-12-28T07:30:00Z'), 0) === '', 'control: asked of that moment alone, 11:30 PM on the 27th is free');
  say(/2026-12-30/.test(heldWhy(mbp, at('2026-12-31T07:30:00Z'))), '11:30 PM on the show day itself: held');
  say(heldWhy(mbp, at('2026-12-31T11:17:00Z')) === '', 'the cron the morning after the show: free');
  say(/switch/.test(heldWhy({ held: true, holdDates: [] }, at('2026-12-26T11:17:00Z'))), 'the switch holds a lane with no dates');
  say(heldWhy(undefined, 0) !== '' && heldWhy({ held: false }, 0) !== '', 'a missing lane, or one without a list of dates, reads as held');
  say(/2026-12-28/.test(heldWhy(mbp, at('2026-12-27T07:30:00Z'), 30)), 'a stretch longer than a day names a day in its middle');
  // The compare.
  const feeder = { air: { held: false, holdDates: ['2026-12-26'], role: 'x' }, mbp: { ...mbp, ready: true } };
  const repo = { air: { githubRunner: 'owner-mac', held: false, holdDates: ['2026-12-26'] }, mbp: { githubRunner: 'owner-mac-b', ...mbp } };
  say(differences(repo, feeder).length === 0, 'the same switch and dates agree, whatever else each file holds');
  const moved = { ...feeder, mbp: { ...mbp, holdDates: ['2026-12-28', '2026-12-29', '2026-12-30', '2027-01-11'] } };
  const d = differences(repo, moved);
  say(d.length === 2 && /2026-12-23 held in the repository only/.test(d[0]) && /2027-01-11 held in the feeder only/.test(d[1]), `a date dropped and a date added are both named: ${JSON.stringify(d)}`);
  say(differences(repo, { ...feeder, air: { held: true, holdDates: ['2026-12-26'] } }).length === 1, 'a switch thrown in the feeder alone is a difference');
  say(differences(repo, { mbp: feeder.mbp }).length === 1, 'a lane in one file only is a difference');
  // The file CI reads: both lanes, a label each, dates in the calendar's form.
  const real = lanes();
  say(['air', 'mbp'].every((n) => typeof real[n]?.githubRunner === 'string' && typeof real[n].held === 'boolean'
    && Array.isArray(real[n].holdDates) && real[n].holdDates.every((x) => /^\d{4}-\d{2}-\d{2}$/.test(x))), 'scripts/maclanes.json holds both lanes, a runner each, dates as yyyy-mm-dd');
  console.log(bad ? `FAIL maclanes: ${bad} wrong` : 'ok maclanes: 17 of 17');
  return bad ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.includes('--selftest')) process.exit(selftest());
  const ours = lanes();
  const i = args.indexOf('--lanes');
  if (i >= 0) {
    const path = args[i + 1];
    if (!path) { console.error('--lanes takes the path of the feeder\'s mac-lanes.json'); process.exit(2); }
    const diff = differences(ours, JSON.parse(readFileSync(path, 'utf8')).lanes);
    for (const l of diff) console.log(`differs  ${l}`);
    console.log(diff.length ? `FAIL the two calendars differ in ${diff.length} place${diff.length === 1 ? '' : 's'}: CI reads scripts/maclanes.json, the plan runs ${path}` : 'ok the repository\'s calendar and the feeder\'s agree');
    process.exit(diff.length ? 1 : 0);
  }
  const now = Date.now();
  for (const [name, lane] of Object.entries(ours)) {
    const why = heldWhy(lane, now);
    console.log(`${name} (${lane.githubRunner}): ${why ? `held, ${why}` : `free for the next ${WINDOW_H} h`}`);
  }
}
