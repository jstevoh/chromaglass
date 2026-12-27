#!/usr/bin/env node
// Which Measure parts of a full sweep run on the owner's Macs? (CI; PLAN 50h-4b.)
//
// What this is for. The repository is to go private, and a private
// repository's hosted minutes are counted. The Measure parts are most of
// those minutes, and the node parts among them (`logic`, `sound`, `sound2`)
// open no browser and no GPU: a Mac runs them as they are, with no Linux
// container. This probe is the switch that sends them there, and the proof,
// before the day the hosted runners are no longer there to fall back on.
//
// The switch is the repository variable HOME_PARTS: a JSON object, a runner
// label to the parts that label's Mac takes,
//
//   {"owner-mac-a": ["sound", "sound2", "logic"], "owner-mac-b": ["sound2"]}
//
// Unset, empty or `{}` is off: sweep.yml then never starts this probe and
// every part runs on GitHub's Linux as before. `gh variable set HOME_PARTS
// --body '{}'` flips it back; cancelling a sweep that is running drops the
// Mac jobs it had already queued.
//
// What 2026-12-23 taught (macrunner.mjs, docs/mac-runner.md): a job that
// asks for a label no online runner carries queues for a day, a label two
// Macs carry lets a red flip between machines, and a job on a Mac the
// calendar holds runs in front of a rehearsal. So a label is given parts only
// when exactly one runner carries it, that runner is online, and the calendar
// (scripts/maclanes.json, by the runner's name) has no hold in the next few
// hours. Anything else leaves that label's parts on GitHub's Linux, said in a
// line on the run. A part is never skipped: not going home means going hosted.
//
// Node parts, and since PLAN 50h-25 lab parts. A lab part draws on SwiftShader
// on GitHub's Linux and on Metal on a Mac, which is another machine's
// arithmetic, so naming one does not move it: checks.yml then draws it in both
// places, check by check, until the two have agreed (scripts/labhomes.mjs,
// which also keeps the few checks that must stay). `lab*` names them all, which
// is the way to write it, since the parts pack themselves and tonight's lab7
// is not last week's:
//
//   {"owner-mac-b": ["sound2", "lab*"]}
//
// A `browser…` part is still refused whatever the variable says. Its checks
// lean on their order and time a page on the machine they were set on, and
// none has been read on a Mac.
//
// Main only, while the repository is public. The token is the `mac-runner`
// environment's MAC_RUNNER_PROBE, which only main can use; the runner's own
// hook (scripts/macrunner-hook.sh) refuses a pull request's job; and
// checks.yml never routes a part home on `pull_request`. A fork's code does
// not reach the owner's machines by this door.
//
// It never fails the run: every way of not knowing answers `{}`.
//
//   HOME_PARTS='{"owner-mac-a":["sound"]}' GH_TOKEN=<token> node scripts/homeparts.mjs
//   HOME_PARTS=… GH_TOKEN=$(gh auth token) node scripts/homeparts.mjs --dry
//   node scripts/homeparts.mjs --selftest   (the decision, on known answers)
import { readFileSync, appendFileSync } from 'node:fs';
import { ghCurlSync } from './ghapi.mjs';
import { LAB, packLab } from './labparts.mjs';
import { lanes, runnerHeldWhy, SHARD_H } from './maclanes.mjs';

const repo = process.env.GITHUB_REPOSITORY || 'jstevoh/chromaglass';
const dry = process.argv.includes('--dry');

/** The label both Macs carry. It can never name one of them. */
const SHARED = 'owner-mac';
/** Parts that stay on GitHub's Linux whatever is asked. */
const stuck = (part) => /^browser/.test(part);
/** Every lab part, however many the packing makes tonight. */
const ALL_LABS = 'lab*';
/** checks.json's Measure parts as they run: the lab's are packed, not listed. */
const measureParts = () => packLab(JSON.parse(readFileSync(new URL('./checks.json', import.meta.url), 'utf8'))).shards.measure;

/** The variable as an object of lists, or the reason it is not one. */
export function wanted(text) {
  if (text === undefined || text === null || !String(text).trim()) return { want: {} };
  let v;
  try { v = JSON.parse(text); } catch { return { want: {}, why: 'HOME_PARTS is not JSON' }; }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return { want: {}, why: 'HOME_PARTS is not an object of label: [parts]' };
  for (const [label, parts] of Object.entries(v)) {
    if (!Array.isArray(parts) || parts.some((p) => typeof p !== 'string')) return { want: {}, why: `HOME_PARTS gives the label ${label} something other than a list of part names` };
  }
  return { want: v };
}

/**
 * One sweep's answer. Pure: the selftest gives it known answers.
 *   want     the variable, parsed: { label: [part, …] }
 *   cal      the lanes of scripts/maclanes.json
 *   runners  GitHub's list of the repository's runners
 *   parts    checks.json's Measure parts
 * Returns { map: { part: label }, notes: [{ level, why }] }.
 */
export function decide({ want, cal, runners, parts, now }) {
  const map = {};
  const notes = [];
  const say = (level, why) => notes.push({ level, why });
  for (const [label, asked] of Object.entries(want ?? {})) {
    if (!asked.length) continue;
    const stays = `${asked.join(', ')} stay${asked.length === 1 ? 's' : ''} on GitHub's Linux`;
    if (label === SHARED) { say('warning', `the label ${SHARED} is on both Macs, so its parts could land on either; give each Mac's own label (${stays})`); continue; }
    const ours = (runners ?? []).filter((r) => r.labels?.some((l) => l.name === label));
    if (!ours.length) { say('warning', `no runner carries the label ${label}; docs/mac-runner.md ("Measure parts on a Mac") has the one line that gives a runner a label (${stays})`); continue; }
    if (ours.length > 1) { say('warning', `${ours.length} runners carry the label ${label} (${ours.map((r) => r.name).join(', ')}); one Mac's runner only may carry it (${stays})`); continue; }
    const [r] = ours;
    if (r.status !== 'online') { say('warning', `the runner ${r.name} (${label}) is ${r.status} (${stays})`); continue; }
    const held = runnerHeldWhy(cal, r.name, now);
    if (held) { say('notice', `the runner ${r.name} (${label}) is held: ${held} (${stays})`); continue; }
    const took = [];
    const again = [];
    for (const part of asked.flatMap((p) => (p === ALL_LABS ? parts.filter((x) => LAB.test(x)) : [p]))) {
      if (!parts.includes(part)) say('warning', `${label}: "${part}" is not a Measure part in scripts/checks.json`);
      else if (stuck(part)) say('warning', `${label}: ${part} is a browser part, whose checks have been read only on GitHub's Linux; it stays there`);
      else if (map[part]) again.push(part);
      else { map[part] = label; took.push(part); }
    }
    // One line for them all: `lab*` under two Macs, the second standing in for
    // the first, is fifty parts already given.
    if (again.length) say('warning', `${label}: ${again.join(', ')} already given to ${[...new Set(again.map((p) => map[p]))].join(', ')}; a part runs once`);
    if (took.length) say('notice', `the runner ${r.name} (${label}) is online${r.busy ? ' (busy now; the parts wait their turn)' : ''} and no hold falls in the next ${SHARD_H} h: ${took.join(', ')} run${took.length === 1 ? 's' : ''} there`);
  }
  return { map, notes };
}

function selftest() {
  let bad = 0;
  let n = 0;
  const say = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${what}`); };
  const parts = ['logic', 'sound', 'sound2', 'browser', 'lab', 'lab2'];
  const cal = {
    air: { githubRunner: 'owner-mac', held: false, holdDates: ['2026-12-26'] },
    mbp: { githubRunner: 'owner-mac-b', held: false, holdDates: ['2026-12-28', '2026-12-29', '2026-12-30'] },
  };
  const runner = (name, status, busy, ...labels) => ({ name, status, busy, labels: ['self-hosted', 'macOS', 'ARM64', ...labels].map((l) => ({ name: l })) });
  const air = runner('owner-mac', 'online', false, 'owner-mac', 'owner-mac-a');
  const pro = runner('owner-mac-b', 'online', false, 'owner-mac', 'owner-mac-b');
  const free = Date.parse('2026-12-25T13:00:00Z'); // 5 AM Pacific on a day with no hold on either Mac
  const both = { 'owner-mac-a': ['sound', 'logic'], 'owner-mac-b': ['sound2'] };
  const third = runner('owner-mac-c', 'online', false, 'owner-mac-c');
  const lane3 = { githubRunner: 'owner-mac-c', held: false, holdDates: [] };
  const spare = { 'owner-mac-c': ['sound2'], 'owner-mac-a': ['sound2'] };
  const cases = [
    // [what, input, the map, a word one of the notes must hold (or none)]
    ['both Macs free and online', { want: both, runners: [air, pro], now: free }, { sound: 'owner-mac-a', logic: 'owner-mac-a', sound2: 'owner-mac-b' }, 'run there'],
    ['the switch off', { want: {}, runners: [air, pro], now: free }, {}, ''],
    ['the Air busy with a job: its parts queue behind it', { want: both, runners: [{ ...air, busy: true }, pro], now: free }, { sound: 'owner-mac-a', logic: 'owner-mac-a', sound2: 'owner-mac-b' }, 'wait their turn'],
    // The reds of 2026-12-23 flipped between two Macs behind one label.
    ['the shared label asked for', { want: { 'owner-mac': ['sound'] }, runners: [air, pro], now: free }, {}, 'both Macs'],
    ['the Air not labelled yet', { want: both, runners: [runner('owner-mac', 'online', false, 'owner-mac'), pro], now: free }, { sound2: 'owner-mac-b' }, 'no runner carries the label owner-mac-a'],
    ['a label two runners carry', { want: both, runners: [air, runner('owner-mac-b', 'online', false, 'owner-mac', 'owner-mac-b', 'owner-mac-a')], now: free }, { sound2: 'owner-mac-b' }, '2 runners'],
    // An offline label's job would queue for a day.
    ['the MacBook Pro offline', { want: both, runners: [air, { ...pro, status: 'offline' }], now: free }, { sound: 'owner-mac-a', logic: 'owner-mac-a' }, 'offline'],
    ['the Air\'s hold date', { want: both, runners: [air, pro], now: Date.parse('2026-12-26T19:00:00Z') }, { sound2: 'owner-mac-b' }, '2026-12-26'],
    ['11 PM before a dress day: a part that waited its turn would reach it', { want: both, runners: [air, pro], now: Date.parse('2026-12-28T07:00:00Z') }, { sound: 'owner-mac-a', logic: 'owner-mac-a' }, '2026-12-28'],
    ['a Mac the calendar does not know', { want: { 'owner-mac-x': ['sound'] }, runners: [runner('owner-mac-x', 'online', false, 'owner-mac-x')], now: free }, {}, '0 lanes'],
    // The third Mac (50h-19) is only there when its own rules let it be, so it
    // is named first and the Macs that are always on stand behind it: online
    // it takes the part, and any other night the next label does.
    ['the third Mac awake: it takes the part named under two Macs', { want: spare, runners: [air, third], now: free, cal: { ...cal, third: lane3 } }, { sound2: 'owner-mac-c' }, 'run'],
    ['the third Mac asleep or in use: the next Mac takes it', { want: spare, runners: [air, { ...third, status: 'offline' }], now: free, cal: { ...cal, third: lane3 } }, { sound2: 'owner-mac-a' }, 'offline'],
    ['no Mac online: GitHub\'s Linux takes it', { want: spare, runners: [{ ...air, status: 'offline' }, { ...third, status: 'offline' }], now: free, cal: { ...cal, third: lane3 } }, {}, 'stays on GitHub'],
    ['a browser part stays, a lab part goes', { want: { 'owner-mac-a': ['lab2', 'browser', 'sound'] }, runners: [air, pro], now: free }, { lab2: 'owner-mac-a', sound: 'owner-mac-a' }, 'browser part'],
    ['every lab part by one word', { want: { 'owner-mac-b': ['sound2', 'lab*'] }, runners: [air, pro], now: free }, { sound2: 'owner-mac-b', lab: 'owner-mac-b', lab2: 'owner-mac-b' }, 'run there'],
    ['and under two Macs, the first online takes them all', { want: { 'owner-mac-a': ['lab*'], 'owner-mac-b': ['lab*'] }, runners: [{ ...air, status: 'offline' }, pro], now: free }, { lab: 'owner-mac-b', lab2: 'owner-mac-b' }, 'offline'],
    ['a part that is not one', { want: { 'owner-mac-a': ['sounds'] }, runners: [air, pro], now: free }, {}, 'not a Measure part'],
    ['one part asked of both Macs', { want: { 'owner-mac-a': ['sound'], 'owner-mac-b': ['sound'] }, runners: [air, pro], now: free }, { sound: 'owner-mac-a' }, 'runs once'],
    ['GitHub answered with no list', { want: both, runners: undefined, now: free }, {}, 'no runner carries'],
  ];
  for (const [what, input, map, word] of cases) {
    const d = decide({ cal, parts, ...input });
    const ok = JSON.stringify(d.map) === JSON.stringify(map) && (word ? d.notes.some((x) => x.why.includes(word)) : !d.notes.length);
    say(ok, `${what}: ${JSON.stringify(d.map)}${ok ? '' : ` (${d.notes.map((x) => x.why).join(' | ')})`}`);
  }
  // A hold is the plan working; a label nobody carries is something to fix.
  const levels = (input) => decide({ cal, parts, ...input }).notes.map((x) => x.level).join();
  say(levels(cases[7][1]) === 'notice,notice' && levels(cases[4][1]) === 'warning,notice', 'a hold is a notice and a missing label a warning');
  // The variable, as it might be typed.
  say(JSON.stringify(wanted('').want) === '{}' && !wanted(undefined).why && JSON.stringify(wanted('{}').want) === '{}', 'unset, empty and {} are off, with nothing to say');
  say(wanted('{"owner-mac-a":["sound"]}').want['owner-mac-a'][0] === 'sound', 'an object of lists is read');
  say(/not JSON/.test(wanted('{owner-mac-a').why) && /not an object/.test(wanted('["sound"]').why) && /list of part names/.test(wanted('{"owner-mac-a":"sound"}').why) && /list of part names/.test(wanted('{"owner-mac-a":[1]}').why),
    'a variable that is not an object of lists is off, and says why');
  // The real files: every lane names a runner, and the node parts exist.
  const real = Object.values(lanes());
  say(real.length >= 2 && real.every((l) => typeof l.githubRunner === 'string' && l.githubRunner), 'scripts/maclanes.json names a runner for every lane');
  // The label both Macs share also takes the signing job (desktop.yml), so the
  // third Mac must be reachable by a name of its own and nothing else.
  say(lanes().third?.githubRunner === 'owner-mac-c' && new Set(real.map((l) => l.githubRunner)).size === real.length, 'the third Mac has a lane, and no two lanes name one runner');
  const measure = measureParts();
  say(['logic', 'sound', 'sound2'].every((p) => measure.includes(p) && !stuck(p)), 'logic, sound and sound2 are Measure parts and none of them is refused');
  // The file lists `lab` once and the packing makes the rest: read raw, every
  // part but the first would be "not a Measure part".
  const labs = measure.filter((p) => LAB.test(p));
  const all = decide({ want: { 'owner-mac-b': [ALL_LABS] }, cal, runners: [pro], parts: measure, now: free }).map;
  say(labs.length > 1 && labs.every((p) => all[p] === 'owner-mac-b') && Object.keys(all).length === labs.length, `lab* is every lab part of the real file as packed (${labs.length})`);
  // checks.yml is where the map is used: a home part never on a pull request,
  // and the hosted step left as the manifest's own line.
  const wf = readFileSync(new URL('../.github/workflows/checks.yml', import.meta.url), 'utf8');
  say(/runs-on: \$\{\{ github\.event_name != 'pull_request' && fromJSON\(inputs\.home \|\| '\{\}'\)\[matrix\.part\] && !startsWith\(matrix\.part, 'lab'\) && /.test(wf), 'checks.yml sends a part home only off a pull request, only one the map names, and never a lab part whole');
  say(/node scripts\/maclock\.mjs run --label "measure-\$PART" --priority film /.test(wf), 'and a home part runs in the Mac\'s lock, as a film does, behind readings and shows');
  const sweep = readFileSync(new URL('../.github/workflows/sweep.yml', import.meta.url), 'utf8');
  say(/github\.ref == 'refs\/heads\/main' && vars\.HOME_PARTS != '' && vars\.HOME_PARTS != '\{\}'/.test(sweep), 'sweep.yml asks this probe only on main and only with the switch on');
  console.log(bad ? `FAIL homeparts: ${bad} wrong` : `ok homeparts: ${n} of ${n}`);
  process.exit(bad ? 1 : 0);
}

if (process.argv.includes('--selftest')) selftest();

const answer = (map, notes) => {
  const json = JSON.stringify(map);
  for (const { level, why } of notes) console.log(`${process.env.GITHUB_ACTIONS ? `::${level} title=Measure parts on the owner's Macs::` : ''}${why}`);
  console.log(`parts on the owner's Macs: ${json}`);
  if (process.env.GITHUB_OUTPUT && !dry) appendFileSync(process.env.GITHUB_OUTPUT, `map=${json}\n`);
  process.exit(0);
};
const none = (why) => answer({}, [{ level: 'warning', why: `${why}. Every Measure part runs on GitHub's Linux` }]);

const { want, why } = wanted(process.env.HOME_PARTS);
if (why) none(why);
if (!Object.values(want).some((p) => p.length)) answer({}, []);

let cal;
let parts;
try {
  cal = lanes();
  parts = measureParts();
} catch (e) {
  none(`scripts/maclanes.json or scripts/checks.json could not be read (${String(e.message).split('\n')[0]})`);
}
if (!Array.isArray(parts)) none('scripts/checks.json lists no Measure parts');

if (!process.env.GH_TOKEN) none('no MAC_RUNNER_PROBE token (the mac-runner environment gives it to main only; docs/mac-runner.md says how to make one)');

let runners;
try {
  runners = JSON.parse(ghCurlSync(`https://api.github.com/repos/${repo}/actions/runners?per_page=100`)).runners;
} catch (e) {
  // ghapi.mjs has already taken any token out of the message.
  none(`the runners API did not answer (${String(e.message).split('\n')[0]}); an expired or refused MAC_RUNNER_PROBE reads this way`);
}
if (!Array.isArray(runners)) none('the runners API answered without a list of runners');
const d = decide({ want, cal, runners, parts, now: Date.now() });
answer(d.map, d.notes);
