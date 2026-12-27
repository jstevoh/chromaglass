#!/usr/bin/env node
// Does the MacBook Pro take this sweep's Mac shards? The full sweep's probe
// (sweep.yml, job `mac`; PLAN.md 50h-10, after 19ah and 50h-9). It writes
// `shards=<JSON list>` and `label=<the runner's label>` to $GITHUB_OUTPUT:
// the Mac shards of checks.yml to run on the owner's MacBook Pro, all
// of them or none.
//
// What this was. Until 2026-12-24 this was the deploy's probe: every merge to
// main asked whether either of the owner's Macs was idle and sent its five
// Mac shards there, the rest to GitHub's Macs. Measured over 2026-12-23: 65
// of 65 of those shards on the owner's Macs failed, 22 Mac hours; they held
// the Air's film lock for 2 h 40 min in front of the day's readings; 229 jobs
// asked for one of GitHub's Macs and never got one; and a check that is red
// on one Mac and green on the other flipped from deploy to deploy as the
// shards swapped machines, so no red could be read as "this merge broke it".
// The deploy never waited for them anyway (19ak-21): they were a report, and
// a report that is red every time on a machine chosen by chance reports
// nothing.
//
// What it is now. The Mac shards left the deploy. They run in the full sweep,
// when it is asked for them (`mac` ticked), on one Mac, always the same one:
// the MacBook Pro, the machine the shows play on, so a red there is a red on
// the show's GPU and the same machine measured it the time before. (From
// 2026-12-24 to 12-26 that was once a night; 19ak-95b ended the nightly sweep.)
// This probe answers three questions,
// in the order of what is cheapest to know:
//
//   1. Is the MacBook Pro kept for a rehearsal or a show? The hold calendar
//      (scripts/maclanes.json, read by scripts/maclanes.mjs) says, for the
//      fourteen hours a run of five shards can last. Held: no shards.
//   2. Does a runner carry the lane's own label? Both Macs' runners carry
//      `owner-mac`, and GitHub hands a job to any runner with its labels, so
//      "the MacBook Pro only" needs a label the Air does not have. The
//      calendar names it (`githubRunner`, the runner's own name), and
//      `scripts/macrunner-setup.sh <name>` adds it. Until the Mac has it: no
//      shards, and a warning that says which command to run there.
//   3. Is that runner online? Offline (asleep, lid shut, on the way to a
//      venue): no shards. Busy is fine and is not asked: nothing else in CI
//      uses that runner but a release by hand, and the shards wait their turn
//      behind it; `macbusy.sh`, each shard's first step, is what knows whether
//      the Mac itself is busy with a film or the owner.
//
// Why none means none, and not GitHub's Macs. The old probe's fallback was
// GitHub's hosted Mac, whose GPU is a paravirtual one: the engine's timing
// checks never passed there and the picture checks differ (PLAN.md 19ah), so
// a sweep there is a second machine's reds mixed into the first's, which is
// what this change removes. A sweep without Mac shards is said in a warning
// on the run; the next one that has them measures main's head, and
// `npm run culprit` reads the last one that did.
//
// Why all or none. The old probe could send the first N shards
// (OWNER_MAC_SHARDS) and leave the rest to GitHub's Macs. With no second
// machine to leave them to, a count would only mean "skip some checks", which
// no one has asked for; the variable is no longer read.
//
// It never fails the run: every way of not knowing (no token, the API down,
// a calendar it cannot read) answers "none" with a warning. The token
// is the `mac-runner` environment's MAC_RUNNER_PROBE (Administration: read),
// which only main can use, so a sweep run by hand on a branch gets no token
// and no Mac; the runner's own hook (scripts/macrunner-hook.sh) refuses a
// branch's job in any case.
//
//   GH_TOKEN=<token> node scripts/macrunner.mjs        (in CI: the probe)
//   GH_TOKEN=$(gh auth token) node scripts/macrunner.mjs --dry
//                                (on the Mac: what a sweep would do)
//   node scripts/macrunner.mjs --selftest   (the decision, on known answers)
import { readFileSync, appendFileSync } from 'node:fs';
import { ghCurlSync } from './ghapi.mjs';
import { lanes, heldWhy, WINDOW_H } from './maclanes.mjs';

/** The lane of the calendar the Mac shards run on. */
const LANE = 'mbp';
const repo = process.env.GITHUB_REPOSITORY || 'jstevoh/chromaglass';
const dry = process.argv.includes('--dry');

/**
 * The answer, from the lane of the calendar, GitHub's list of runners,
 * the Mac shards and the time. Pure: the selftest gives it known answers.
 * `level` is `notice` for an answer that is the plan working (the shards
 * go, or a hold keeps them away) and `warning` for one somebody should fix.
 */
function decide({ lane, runners, all, now }) {
  const none = (why, level = 'warning') => ({ shards: [], label: lane?.githubRunner ?? '', why: `${why}. No Mac shards in this sweep`, level });
  if (!Array.isArray(all) || !all.length) return none('checks.json lists no Mac shards');
  const held = heldWhy(lane, now);
  if (held) return none(`the MacBook Pro is held: ${held}`, lane && Array.isArray(lane.holdDates) ? 'notice' : 'warning');
  const label = lane.githubRunner;
  if (typeof label !== 'string' || !label) return none('the calendar names no runner label for the MacBook Pro (lanes.mbp.githubRunner in scripts/maclanes.json)');
  // The label has to be one only that Mac's runner carries. `owner-mac` is on
  // both Macs, and a calendar edited to say so would hand the shards to
  // either, which is the flipping this probe exists to stop.
  const ours = runners.filter((r) => r.labels?.some((l) => l.name === label));
  if (!ours.length) return none(`no runner carries the label ${label}; on the MacBook Pro, \`bash scripts/macrunner-setup.sh ${label}\` adds it (docs/mac-runner.md)`);
  if (ours.length > 1) return none(`${ours.length} runners carry the label ${label} (${ours.map((r) => r.name).join(', ')}), so the shards could land on either or run two at a time; one Mac's runner only may carry it`);
  const [r] = ours;
  if (r.status !== 'online') return none(`the MacBook Pro's runner ${r.name} is ${r.status}`);
  return { shards: all, label, why: `the MacBook Pro's runner ${r.name} is online${r.busy ? ' (busy now; the shards wait their turn)' : ''} and no hold date falls in the next ${WINDOW_H} h: all ${all.length} Mac shards run there, one after another`, level: 'notice' };
}

function selftest() {
  let bad = 0;
  const say = (ok, what) => { if (!ok) bad++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${what}`); };
  const all = ['open', 'tools', 'engine', 'looks', 'film'];
  const lane = { githubRunner: 'owner-mac-b', held: false, holdDates: ['2026-12-23', '2026-12-28', '2026-12-29', '2026-12-30'] };
  const runner = (name, status, busy, ...labels) => ({ name, status, busy, labels: ['self-hosted', 'macOS', 'ARM64', ...labels].map((n) => ({ name: n })) });
  const air = runner('owner-mac', 'online', false, 'owner-mac');
  const pro = runner('owner-mac-b', 'online', false, 'owner-mac', 'owner-mac-b');
  const free = Date.parse('2026-12-26T11:17:00Z'); // 3:17 AM Pacific, the old cron's hour, on a night with no hold
  const cases = [
    // [what, input, the shards, the level, a word the reason must hold]
    ['a free night, the runner online and idle', { lane, runners: [air, pro], all, now: free }, all, 'notice', 'online'],
    ['busy with a job of its own: the shards queue behind it', { lane, runners: [air, { ...pro, busy: true }], all, now: free }, all, 'notice', 'wait their turn'],
    // The day the audit counted: both runners idle, the calendar holding the Mac.
    ['2026-12-23, a hold date, both runners idle', { lane, runners: [air, pro], all, now: Date.parse('2026-12-23T19:00:00Z') }, [], 'notice', '2026-12-23'],
    ['11:30 PM the night before a dress day: the run would reach it', { lane, runners: [air, pro], all, now: Date.parse('2026-12-28T07:30:00Z') }, [], 'notice', '2026-12-28'],
    ['the switch thrown, no date', { lane: { ...lane, held: true, holdDates: [] }, runners: [air, pro], all, now: free }, [], 'notice', 'switch'],
    ['the lane missing from the calendar', { lane: undefined, runners: [air, pro], all, now: free }, [], 'warning', 'no such lane'],
    // Before the Mac step: the MacBook Pro's runner has only the shared label.
    ['the runner not labelled yet', { lane, runners: [air, runner('owner-mac-b', 'online', false, 'owner-mac')], all, now: free }, [], 'warning', 'macrunner-setup.sh owner-mac-b'],
    ['the runner offline', { lane, runners: [air, { ...pro, status: 'offline' }], all, now: free }, [], 'warning', 'offline'],
    // The Air idle and online must never stand in for the MacBook Pro.
    ['only the Air online', { lane, runners: [air], all, now: free }, [], 'warning', 'no runner carries'],
    ['two runners carrying the label', { lane, runners: [pro, runner('owner-mac', 'online', false, 'owner-mac', 'owner-mac-b')], all, now: free }, [], 'warning', '2 runners'],
    ['no label in the calendar', { lane: { ...lane, githubRunner: '' }, runners: [air, pro], all, now: free }, [], 'warning', 'names no runner label'],
    ['no Mac shards in checks.json', { lane, runners: [air, pro], all: [], now: free }, [], 'warning', 'lists no Mac shards'],
  ];
  for (const [what, input, want, level, word] of cases) {
    const d = decide(input);
    const ok = JSON.stringify(d.shards) === JSON.stringify(want) && d.level === level && d.why.includes(word);
    say(ok, `${what}: ${JSON.stringify(d.shards)}${ok ? '' : ` (${d.level}: ${d.why})`}`);
  }
  // The label the workflow is told is the calendar's, also when no shard goes.
  say(decide(cases[0][1]).label === 'owner-mac-b' && decide(cases[2][1]).label === 'owner-mac-b', 'the label handed to the workflow is the lane\'s own, shards or none');
  // The real calendar's lane names a label that is not the shared one.
  const real = lanes()[LANE];
  say(real?.githubRunner && real.githubRunner !== 'owner-mac', `scripts/maclanes.json gives the MacBook Pro a label of its own: ${real?.githubRunner}`);
  console.log(bad ? `FAIL macrunner: ${bad} wrong` : 'ok macrunner: 14 of 14');
  process.exit(bad ? 1 : 0);
}

if (process.argv.includes('--selftest')) selftest();

const answer = ({ shards, label, why, level }) => {
  const json = JSON.stringify(shards);
  console.log(`${process.env.GITHUB_ACTIONS ? `::${level} title=The MacBook Pro and the Mac shards::` : ''}${why}`);
  console.log(`shards on the MacBook Pro: ${json}`);
  if (process.env.GITHUB_OUTPUT && !dry) appendFileSync(process.env.GITHUB_OUTPUT, `shards=${json}\nlabel=${label}\n`);
  process.exit(0);
};
const none = (why, label = '') => answer({ shards: [], label, why: `${why}. No Mac shards in this sweep`, level: 'warning' });

let lane;
try {
  lane = lanes()[LANE];
} catch (e) {
  none(`scripts/maclanes.json could not be read (${String(e.message).split('\n')[0]})`);
}
const all = JSON.parse(readFileSync(new URL('./checks.json', import.meta.url), 'utf8')).shards?.mac;
// The calendar is asked before the token: a hold needs no API to be known.
const now = Date.now();
if (heldWhy(lane, now) || !Array.isArray(all) || !all.length) answer(decide({ lane, runners: [], all, now }));

if (!process.env.GH_TOKEN) none('no MAC_RUNNER_PROBE token (the mac-runner environment gives it to main only; docs/mac-runner.md says how to make one)', lane.githubRunner);

let runners;
try {
  runners = JSON.parse(ghCurlSync(`https://api.github.com/repos/${repo}/actions/runners?per_page=100`)).runners;
} catch (e) {
  // ghapi.mjs has already taken any token out of the message.
  none(`the runners API did not answer (${String(e.message).split('\n')[0]}); an expired or refused MAC_RUNNER_PROBE reads this way`, lane.githubRunner);
}
// A reply that parsed and holds no list (an error body with a 200, a changed
// API) is not an empty list of runners: say so rather than throw past the
// warning this probe promises.
if (!Array.isArray(runners)) none('the runners API answered without a list of runners', lane.githubRunner);
answer(decide({ lane, runners, all, now }));
