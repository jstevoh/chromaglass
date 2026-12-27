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
 * stretch of time; the sweep's probe (scripts/macrunner.mjs) asks it before
 * it looks for the runner, and a held Mac is sent nothing.
 *
 * Why a stretch and not a day. A hold date is a Pacific calendar day: the
 * owner plans in Pacific time and so does the feeder's file. A full
 * sweep starts when somebody asks for one (until 2026-12-26 it started itself
 * between 11 PM and about 4 AM Pacific) and its five Mac shards run one after another on the one runner, each bounded at 165 minutes
 * (checks.yml), so the last could still be drawing 13 h 45 min after the
 * probe looked. A run that starts at 11:30 PM the night before a dress day
 * is not on a hold date when it asks, and is by the time its second shard
 * begins. So the question is whether any moment from now to now + 14 hours
 * falls on a hold date. The first cut of this asked for twelve, sized on the
 * shard's bound before the same change raised it from 135; a review caught
 * it with the cron's late mornings (sweep.yml: it has come six and seven
 * hours late): at 10:30 AM on the day before a hold, twelve hours said free
 * and the fifth shard would have ended past midnight. The selftest now
 * reads the bound and the shards' count from where they are set, and fails
 * when five shards outgrow the stretch.
 *
 * Why the shard asks again. The probe looks once, and GitHub keeps a job for
 * a self-hosted runner in line for up to a day: a Mac whose lid shut after
 * the probe said free takes that sweep's shards when it opens, which can be
 * a dress day. A re-run of the sweep's jobs reads the calendar of the commit
 * it ran on, not a hold merged since. So each shard's first step on the
 * owner's Mac (checks.yml, "The calendar still gives this Mac to the
 * shards") asks `--runner` with main's copy of the calendar, for the three
 * hours one shard can last, and a held Mac ends the shard there, red and
 * saying why, before it marks the Mac or draws a frame.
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
 *   node scripts/maclanes.mjs --runner <name> [--calendar <path>]
 *                                                (a shard's question: exit 1 when held)
 *   node scripts/maclanes.mjs --selftest
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The stretch a sweep may still be using the Mac, in hours: five shards at 165 minutes are 13 h 45 min. */
export const WINDOW_H = 14;
/** The stretch one shard may use the Mac, in hours: its job's bound is 165 minutes. */
export const SHARD_H = 3;

/** The repository's copy of the calendar. */
export function lanes() {
  return JSON.parse(readFileSync(new URL('./maclanes.json', import.meta.url), 'utf8')).lanes;
}

const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' });
/** The Pacific calendar day of a moment, as the calendar writes it (2026-12-30). */
export const pacificDay = (ms) => DAY.format(new Date(ms));

/**
 * Why the lane is held for the stretch from `now` to `now + hours`, or '' when
 * it is not. A lane that is missing, whose dates are not a list, or whose
 * switch is anything but a plain `false` (left out, or the word "true" in
 * quotes) reads as held: a calendar that cannot be read must not be the
 * reason a show Mac is handed work.
 */
export function heldWhy(lane, now, hours = WINDOW_H) {
  if (!lane || !Array.isArray(lane.holdDates)) return 'the calendar has no such lane, or its holdDates are not a list';
  if (lane.held !== false) return lane.held === true ? 'its `held` switch is on' : 'its `held` switch is not a plain true or false';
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

/**
 * Why the Mac a shard has landed on is held for the next `hours`, or ''. The
 * shard knows its runner's name (RUNNER_NAME), which is the lane's
 * `githubRunner`; a name the calendar gives to no lane, or to two, reads as
 * held for the reason heldWhy gives.
 */
export function runnerHeldWhy(cal, runner, now, hours = SHARD_H) {
  const found = Object.values(cal ?? {}).filter((l) => l?.githubRunner === runner);
  if (found.length !== 1) return `the calendar gives the runner "${runner ?? ''}" to ${found.length} lanes, not one`;
  return heldWhy(found[0], now, hours);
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
  let n = 0;
  const say = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${what}`); };
  // Pacific standard time is UTC-8 in December: 07:00Z is 11 PM the day before.
  const at = (iso) => Date.parse(iso);
  const mbp = { held: false, holdDates: ['2026-12-23', '2026-12-28', '2026-12-29', '2026-12-30'] };
  say(pacificDay(at('2026-12-28T07:59:00Z')) === '2026-12-27' && pacificDay(at('2026-12-28T08:00:00Z')) === '2026-12-28', 'a day is the Pacific one: 07:59Z on the 28th is still the 27th there');
  say(pacificDay(at('2026-07-04T06:59:00Z')) === '2026-07-03' && pacificDay(at('2026-07-04T07:00:00Z')) === '2026-07-04', 'and in summer the day turns at 07:00Z');
  // The day the audit counted: 65 shards on a day the calendar held.
  say(/2026-12-23 is a hold date$/.test(heldWhy(mbp, at('2026-12-23T19:00:00Z'))), 'mid-morning on 2026-12-23, the soak day: held');
  // The old cron's hour, 3:17 AM Pacific, on a free night between holds.
  say(heldWhy(mbp, at('2026-12-26T11:17:00Z')) === '', 'a sweep at 3:17 AM on the 26th, the stretch ending 5:17 PM the 26th: free');
  say(heldWhy(mbp, at('2026-12-27T11:17:00Z')) === '', 'a sweep at 3:17 AM on the 27th ends at 5:17 PM that day: free');
  // A sweep asked for at 11:30 PM: the night before a
  // dress day is not a hold date when it asks and is before it ends.
  say(/2026-12-28 is a hold date, and a run that starts now/.test(heldWhy(mbp, at('2026-12-28T07:30:00Z'))), '11:30 PM on the 27th reaches into the 28th: held');
  // The control for that case: a question about the one moment says free.
  say(heldWhy(mbp, at('2026-12-28T07:30:00Z'), 0) === '', 'control: asked of that moment alone, 11:30 PM on the 27th is free');
  say(/2026-12-30/.test(heldWhy(mbp, at('2026-12-31T07:30:00Z'))), '11:30 PM on the show day itself: held');
  say(heldWhy(mbp, at('2026-12-31T11:17:00Z')) === '', 'the cron the morning after the show: free');
  // The cron's late mornings: 10:30 AM the day before a hold. Five shards at
  // 165 minutes end past midnight; the twelve hours of the first cut did not.
  say(/2026-12-28 is a hold date, and a run/.test(heldWhy(mbp, at('2026-12-27T18:30:00Z'))), 'a cron seven hours late, 10:30 AM on the 27th, reaches into the 28th: held');
  say(heldWhy(mbp, at('2026-12-27T18:30:00Z'), 12) === '', 'control: asked for twelve hours, 10:30 AM on the 27th read as free');
  say(/switch/.test(heldWhy({ held: true, holdDates: [] }, at('2026-12-26T11:17:00Z'))), 'the switch holds a lane with no dates');
  say(/plain/.test(heldWhy({ held: 'true', holdDates: [] }, at('2026-12-26T11:17:00Z'))) && /plain/.test(heldWhy({ holdDates: [] }, at('2026-12-26T11:17:00Z')))
    && heldWhy({ held: false, holdDates: [] }, at('2026-12-26T11:17:00Z')) === '', 'a switch left out, or the word in quotes, reads as held; a plain false with no dates is free');
  say(heldWhy(undefined, 0) !== '' && heldWhy({ held: false }, 0) !== '', 'a missing lane, or one without a list of dates, reads as held');
  say(/2026-12-28/.test(heldWhy(mbp, at('2026-12-27T07:30:00Z'), 30)), 'a stretch longer than a day names a day in its middle');
  // The shard's own question, for the three hours it can last.
  const cal = { air: { githubRunner: 'owner-mac', held: false, holdDates: ['2026-12-26'] }, mbp: { githubRunner: 'owner-mac-b', ...mbp } };
  say(/2026-12-28 is a hold date$/.test(runnerHeldWhy(cal, 'owner-mac-b', at('2026-12-28T09:00:00Z'))), 'a shard a sleeping Mac takes at 1 AM on the 28th, a day after its probe: held');
  say(runnerHeldWhy(cal, 'owner-mac-b', at('2026-12-27T09:00:00Z')) === '' && runnerHeldWhy(cal, 'owner-mac', at('2026-12-28T09:00:00Z')) === '', 'control: the same Mac a day earlier, and the Air at that hour, are free');
  say(/2026-12-28/.test(runnerHeldWhy(cal, 'owner-mac-b', at('2026-12-28T06:00:00Z'))) && runnerHeldWhy(cal, 'owner-mac-b', at('2026-12-28T04:00:00Z')) === '', 'a shard begun at 10 PM on the 27th would end on the 28th: held; one begun at 8 PM ends at 11: free');
  say(/to 0 lanes/.test(runnerHeldWhy(cal, 'owner-mac-2', 0)) && /to 0 lanes/.test(runnerHeldWhy(cal, undefined, 0)) && /to 0 lanes/.test(runnerHeldWhy(undefined, 'owner-mac-b', 0))
    && /to 2 lanes/.test(runnerHeldWhy({ a: cal.mbp, b: cal.mbp }, 'owner-mac-b', 0)), 'a runner the calendar does not name, no calendar, or a name on two lanes: held');
  // The two stretches against what they stand for, read where it is set: the
  // shard job's bound on the owner's Mac (checks.yml) and the shards' count.
  const bound = Number(/timeout-minutes: \$\{\{[^\n]*&& (\d+) \|\| 25 \}\}/.exec(readFileSync(new URL('../.github/workflows/checks.yml', import.meta.url), 'utf8'))?.[1]);
  const count = JSON.parse(readFileSync(new URL('./checks.json', import.meta.url), 'utf8')).shards?.mac?.length;
  say(bound > 0 && count > 0 && bound <= SHARD_H * 60 && count * bound <= WINDOW_H * 60, `one shard's ${bound} minutes fit ${SHARD_H} h, and ${count} of them (${count * bound} min) fit the ${WINDOW_H} h the probe looks ahead`);
  say(!(count * bound <= 12 * 60), 'control: they did not fit the twelve hours of the first cut');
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
  console.log(bad ? `FAIL maclanes: ${bad} wrong of ${n}` : `ok maclanes: ${n} of ${n}`);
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
  const r = args.indexOf('--runner');
  if (r >= 0) {
    // The calendar is main's when the step could fetch it, so a hold merged
    // after this run's commit still counts; one that cannot be parsed reads
    // as no calendar, which is held.
    const c = args.indexOf('--calendar');
    let cal = ours;
    if (c >= 0) { try { cal = JSON.parse(readFileSync(args[c + 1], 'utf8')).lanes; } catch { cal = undefined; } }
    const why = runnerHeldWhy(cal, args[r + 1], now);
    const from = c >= 0 ? 'main\'s scripts/maclanes.json' : 'this commit\'s scripts/maclanes.json';
    if (why) {
      console.log(`${process.env.GITHUB_ACTIONS ? '::error title=This Mac is held::' : ''}${why} (${from}). The shard stops here: nothing was drawn or measured, and the next free night's sweep runs it`);
      process.exit(1);
    }
    console.log(`ok ${args[r + 1]} is free for the next ${SHARD_H} h (${from})`);
    process.exit(0);
  }
  for (const [name, lane] of Object.entries(ours)) {
    const why = heldWhy(lane, now);
    console.log(`${name} (${lane.githubRunner}): ${why ? `held, ${why}` : `free for the next ${WINDOW_H} h`}`);
  }
}
