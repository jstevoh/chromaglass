#!/usr/bin/env node
// Where each lab check is drawn: GitHub's Linux, one of the owner's Macs, or
// both side by side until the two agree. (CI; PLAN.md 50h-22.)
//
// What this is for. The lab parts are most of the hosted minutes a full sweep
// spends (868 of them on 2026-12-26), because GitHub's Linux has no GPU and
// draws WebGPU in software. The same checks on a Mac draw on Metal: eight of
// them, timed on 2026-12-26, took 81 s where Linux took 2,466 s. A private
// repository's hosted minutes are counted, so the lab has to be able to go
// home before the repository closes. Until now scripts/homeparts.mjs refused
// it outright, for a good reason: Metal is another machine's arithmetic, and
// the bars were set on SwiftShader.
//
// So a check is not moved on trust. Three things decide where it runs:
//
//   1. `home` on its entry in checks.json keeps it on Linux for good:
//      "software" for one that asks for the software renderer by name (it
//      compares two labs bit for bit, or reads a difference smaller than Metal
//      repeats), "speed" for one that judges how fast something runs, whose
//      bar belongs to the machine it was measured on, "pull request" for one
//      that measures only on a pull request and passes unasked in a sweep, so
//      two sweeps would say it agrees having drawn nothing. The first kind is
//      held to the harness's own text by `npm run checks`; the other two
//      cannot be read from the code and are a person's word.
//   2. Every other lab check, on a night HOME_PARTS gives its part to a Mac,
//      is drawn there AND on Linux. On the Mac it is on trial: its line begins
//      with △, which none of the readers of a run's reds count (culprit.mjs,
//      standingreds.mjs, flakes.mjs), and a red is a warning, not main's red.
//   3. Once it has been green in both places in AGREE sweeps running, its name
//      goes in labagreed.json, with the sweeps that say so. From then on the
//      Mac's answer is the check's answer, red and all, and Linux leaves it
//      out on a night the Mac has it.
//
// Per check and never per part: the lab's parts pack themselves from the
// checks' minutes (labparts.mjs), so "lab7" is a different set after any merge
// that adds a check, and a part that had agreed would carry in one that never
// had.
//
// A check is never skipped. The leaving out is worked out from the same map
// that starts the Mac's job, so with no Mac online, held by the calendar, or
// the probe broken, the map is empty and Linux runs every check as before.
// What it does not cover is a Mac that goes away after the probe asked: its
// job then waits in GitHub's queue, and the run is not green without it.
//
// Two sweeps and not a week: Linux has already been green on these every night
// for weeks, so what is unproved is the Mac alone, and while the repository is
// private each night spent proving costs a full Linux lab. A red in either
// place starts the count again, whatever the other said or did not say.
//
//   node scripts/labhomes.mjs --plan            (checks.yml; HOME_MAP and PARTS in the environment)
//   npm run labhomes -- --agree [--back 14]     what the last sweeps say, check by check
//   npm run labhomes -- --agree --write         and add those that agree to labagreed.json
import { spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LAB } from './labparts.mjs';

const AGREED = fileURLToPath(new URL('./labagreed.json', import.meta.url));
export const AGREE = 2;
export const HOMES = ['software', 'speed', 'pull request'];
export const readAgreed = () => JSON.parse(readFileSync(AGREED, 'utf8')).checks;

/** A lab check a Mac may draw. */
export const movable = (c) => LAB.test(c.shard) && !c.home;

/**
 * A trial's own limit in minutes. One that hangs must not hold the part until
 * the lock's 45 minutes end it, which is red and takes the agreed checks behind
 * it along. So one with no timeout gets half as long again as Linux takes,
 * which draws it some thirty times slower.
 */
export const trialLimit = (c) => c.timeout ?? Math.max(5, Math.ceil((c.minutes ?? 0) * 1.5));

/** The home map (part → label) as an object; anything else is no Mac at all. */
export function mapOf(text) {
  try {
    const v = JSON.parse(text || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}

/**
 * What one place runs of a part's checks.
 *   list    the part's checks
 *   home    the map of parts the Macs have tonight
 *   onMac   is this the Mac's job (or Linux's)?
 *   agreed  labagreed.json's checks
 * Returns { run, left, trial }: the checks to run, those left to the other
 * place, and the names whose red is a warning here.
 */
export function placeOf(shard, list, { home, onMac, agreed }) {
  const all = { run: list, left: [], trial: new Set() };
  if (!LAB.test(shard)) return all;
  if (onMac) {
    const run = list.filter(movable);
    return { run, left: list.filter((c) => !run.includes(c)), trial: new Set(run.filter((c) => !agreed[c.name]).map((c) => c.name)) };
  }
  if (!home[shard]) return all;
  const left = list.filter((c) => movable(c) && agreed[c.name]);
  return { ...all, run: list.filter((c) => !left.includes(c)), left };
}

/**
 * The run's lab jobs. `parts` are the parts the run has (reach.mjs); the
 * answer is the Macs' jobs, the parts Linux still has something to do in, and
 * the lab half of the map, which is what tells Linux's jobs to leave a check
 * out. All three come from here or none does: were Linux handed the sweep's
 * own map, a failure in this step would leave checks out that no Mac was
 * asked to run.
 */
export function plan({ home, parts, checks, agreed }) {
  const macs = [];
  const lab = {};
  const linux = [];
  for (const part of parts) {
    const list = checks.filter((c) => c.shard === part);
    if (LAB.test(part) && home[part] && list.some(movable)) {
      lab[part] = home[part];
      // A job with nothing agreed in it cannot turn main red, whatever stops
      // it: the Mac busy, the lid shut, a check that kills the browser.
      macs.push({ part, label: home[part], trial: !list.some((c) => movable(c) && agreed[c.name]) });
      if (!placeOf(part, list, { home, onMac: false, agreed }).run.length) continue;
    }
    linux.push(part);
  }
  return { macs, linux, lab };
}

// ─── The two places' answers, read back from the sweeps' logs ────────────────

export const LINUX_JOB = /^Checks \/ Measure · lab\d*$/;
export const MAC_JOB = /^Checks \/ Measure · lab\d* on a Mac$/;
const STAMP = /^\d{4}-\d\d-\d\dT[\d:.]+Z ?/;
const TOOK = '(?:\\d+ s|\\d+ min \\d+ s)';
const LINE = new RegExp(`^([✓✗⚠△]) (.+?), (?:(red) after ${TOOK} .*|(?:green in )?${TOOK}\\s*)$`);

/** A lab job's log as name → 'green' | 'red' (red on quarantined lines is red here). */
export function answers(log) {
  const out = new Map();
  for (const raw of String(log ?? '').split('\n')) {
    const m = raw.replace(STAMP, '').match(LINE);
    if (m) out.set(m[2], m[3] || m[1] === '✗' || m[1] === '⚠' ? 'red' : 'green');
  }
  return out;
}

/**
 * Which checks have agreed. `nights` newest first: { id, linux, mac }, each a
 * name → state map. For each movable check: the sweeps running in which both
 * places were green, back to the first that was not, and whether that is
 * enough. A night one place has no answer from is passed over only if the
 * other was not red: once a check has moved Linux leaves it out, so the red
 * that sends it back is the Mac's alone, and passing over it would have read
 * the two greens behind it as an agreement and put it straight back.
 */
export function agreement(checks, nights) {
  return checks.filter(movable).map((c) => {
    const green = [];
    let differs = null;
    let bothRed = null;
    for (const n of nights) {
      const l = n.linux.get(c.name), m = n.mac.get(c.name);
      if (l === 'red' && m === 'red') { bothRed = n.id; break; }
      if (l === 'red' || m === 'red') { differs = { id: n.id, linux: l ?? 'not run', mac: m ?? 'not run' }; break; }
      if (l && m) green.push(n.id);
    }
    return { name: c.name, shard: c.shard, green, differs, bothRed, agrees: green.length >= AGREE };
  });
}

/** What is wrong with labagreed.json against the manifest, one line each. */
export function agreedFaults(agreed, checks) {
  const bad = [];
  for (const [name, runs] of Object.entries(agreed)) {
    const c = checks.find((x) => LAB.test(x.shard) && x.name === name);
    if (!c) bad.push(`"${name}" is not a lab check (renamed or moved? take the line out, and it is drawn in both places until it agrees again)`);
    else if (!movable(c)) bad.push(`"${name}" stays on Linux ("home": "${c.home}"), so it cannot have moved`);
    if (!Array.isArray(runs) || new Set(runs).size < AGREE || runs.some((r) => !/^\d+$/.test(String(r)))) bad.push(`"${name}" does not name ${AGREE} different sweeps it agreed in`);
  }
  return bad;
}

async function agree() {
  const at = process.argv.indexOf('--back');
  const back = at > 0 ? Number(process.argv[at + 1]) : 14;
  const { api, jobsOf, jobLog, pool } = await import('./culprit.mjs');
  const { loadManifest } = await import('./checks.mjs');
  const runs = (await api(`actions/workflows/sweep.yml/runs?branch=main&status=completed&per_page=${back}`)).workflow_runs ?? [];
  const nights = [];
  for (const r of runs) {
    // Every attempt: a red run again until it is green is not an agreement, so
    // a job's red outlives its re-run's green below.
    const jobs = await jobsOf(r.id, api, 'all');
    if (!jobs.some((j) => MAC_JOB.test(j.name))) continue;
    const n = { id: String(r.id), linux: new Map(), mac: new Map() };
    await pool(jobs.filter((j) => (LINUX_JOB.test(j.name) || MAC_JOB.test(j.name)) && j.started_at && j.conclusion !== 'skipped'), 6, async (j) => {
      let log = '';
      try { log = await jobLog(j.id); } catch { console.log(`${j.name} of sweep ${r.id}: its log could not be read, so its checks have no answer that night`); return; }
      const into = MAC_JOB.test(j.name) ? n.mac : n.linux;
      for (const [k, v] of answers(log)) if (into.get(k) !== 'red') into.set(k, v);
    });
    nights.push(n);
  }
  const { checks } = loadManifest();
  const agreed = readAgreed();
  const rows = agreement(checks, nights);
  const open = rows.filter((r) => !agreed[r.name]);
  const fresh = open.filter((r) => r.agrees);
  console.log(`${nights.length} of the last ${runs.length} sweeps drew lab checks on a Mac. ${rows.length} checks may move: ${rows.length - open.length} have, ${fresh.length} agree now, ${open.length - fresh.length} not yet.`);
  for (const r of open.filter((x) => x.differs)) console.log(`  differs  ${r.name}: ${r.differs.linux} on Linux, ${r.differs.mac} on the Mac (sweep ${r.differs.id})${r.green.length ? `, ${r.green.length} green in both since` : ''}`);
  for (const r of open.filter((x) => x.bothRed)) console.log(`  red in both  ${r.name} (sweep ${r.bothRed})`);
  for (const r of fresh) console.log(`  agrees  ${r.name} (sweeps ${r.green.join(', ')})`);
  if (!process.argv.includes('--write') || !fresh.length) return;
  const file = JSON.parse(readFileSync(AGREED, 'utf8'));
  for (const r of fresh) file.checks[r.name] = r.green.slice(0, AGREE);
  file.checks = Object.fromEntries(Object.entries(file.checks).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(AGREED, `${JSON.stringify(file, null, 2)}\n`);
  console.log(`wrote ${fresh.length} to scripts/labagreed.json`);
}

async function main() {
  if (process.argv.includes('--agree')) return agree();
  if (!process.argv.includes('--plan')) { console.log('usage: npm run labhomes -- --agree [--back 14] [--write]'); return; }
  const { loadManifest } = await import('./checks.mjs');
  const { macs, linux, lab } = plan({ home: mapOf(process.env.HOME_MAP), parts: JSON.parse(process.env.PARTS), checks: loadManifest().checks, agreed: readAgreed() });
  const trial = macs.filter((m) => m.trial).length;
  console.log(macs.length ? `${macs.length} lab part${macs.length > 1 ? 's' : ''} drawn on the owner's Macs, ${trial} of them on trial beside Linux throughout; Linux runs ${linux.length} parts` : 'no lab part is drawn on the owner\'s Macs in this run');
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `macs=${JSON.stringify(macs)}\nparts=${JSON.stringify(linux)}\nlab=${JSON.stringify(lab)}\n`);
}

/*
  Held by `npm run checks` (checks.mjs passes its reporter and the manifest).
  `softwareIn(check)` says whether the check's harness opens a lab on the
  software renderer by name; it is a parameter so the rule can be shown to
  fail on a made one.
*/
export function labhomesSelftest(say, { man, softwareIn, workflow }) {
  const names = (l) => l.map((c) => c.name).join();
  const c = (name, shard = 'lab2', home) => ({ name, shard, run: `npm run ${name}`, ...(home ? { home } : {}) });
  const part = [c('a'), c('b'), c('zero', 'lab2', 'software')];
  const A = { a: ['1', '2'] };
  const home = { lab2: 'owner-mac-b', sound: 'owner-mac-b' };

  const linux = placeOf('lab2', part, { home, onMac: false, agreed: A });
  const mac = placeOf('lab2', part, { home, onMac: true, agreed: A });
  say(names(linux.run) === 'b,zero' && names(mac.run) === 'a,b' && [...mac.trial].join() === 'b' && !linux.trial.size,
    `labs at home: with a agreed, b not and zero software, Linux runs ${names(linux.run)} and the Mac ${names(mac.run)}, ${[...mac.trial]} on trial`);
  const both = new Set([...linux.run, ...mac.run]);
  say(part.every((x) => both.has(x)), 'and between them every check of the part runs');
  const alone = placeOf('lab2', part, { home: {}, onMac: false, agreed: A });
  say(alone.run === part && !alone.left.length, 'with no Mac tonight, Linux runs the whole part, the agreed check too');
  say([true, false].every((onMac) => placeOf('sound', [c('s', 'sound')], { home, onMac, agreed: { s: ['1', '2'] } }).run.length === 1), 'and a node part is untouched in both places');

  say(trialLimit({ minutes: 12 }) === 18 && trialLimit({ minutes: 0.1 }) === 5 && trialLimit({ minutes: 12, timeout: 9 }) === 9 && man.checks.filter(movable).every((x) => trialLimit(x) < 45), 'a trial that hangs is ended before the lock\'s 45 minutes are up, by its own timeout or half as long again as Linux takes');

  const checks = [...part, c('d', 'lab3'), c('z', 'lab4', 'speed'), c('s', 'sound')];
  const p = plan({ home: { lab2: 'm', lab3: 'm', lab4: 'm', sound: 'm' }, parts: ['sound', 'lab2', 'lab3', 'lab4'], checks, agreed: { a: ['1', '2'], d: ['1', '2'] } });
  say(p.macs.map((m) => `${m.part}:${m.trial}`).join() === 'lab2:false,lab3:false' && p.linux.join() === 'sound,lab2,lab4' && Object.keys(p.lab).join() === 'lab2,lab3',
    `the run's jobs: the Mac draws ${p.macs.map((m) => m.part)}, Linux keeps ${p.linux} (lab3 has moved whole; lab4 judges speed and never does)`);
  const first = plan({ home: { lab2: 'm' }, parts: ['lab2', 'lab3'], checks, agreed: {} });
  say(first.macs[0].trial && first.linux.join() === 'lab2,lab3', 'and before anything has agreed, Linux runs every part and the Mac\'s job is all trial');
  say(plan({ home: mapOf('not json'), parts: ['lab2'], checks, agreed: A }).macs.length === 0 && plan({ home: mapOf(''), parts: ['lab2'], checks, agreed: A }).linux.join() === 'lab2', 'a map that cannot be read is no Mac');

  // The log, read back as checks.mjs writes it: a trial's △ lines, a name that
  // holds a comma, and a check's own output, which is nobody's answer.
  const log = answers(['2026-12-27T07:00:00.1Z △ a, with a comma, green in 3 s', '△ b, red after 1 min 4 s on a Mac, on trial beside Linux (exit 1)', '✓ d, 12 s', '✗ e, red after 9 s (exit 1)', ' ok   ✓ f, 3 s'].join('\n'));
  say(JSON.stringify([...log]) === '[["a, with a comma","green"],["b","red"],["d","green"],["e","red"]]', `a job's log reads back as ${JSON.stringify([...log])}`);
  const N = (id, l, m) => ({ id, linux: new Map(l ? [['a', l]] : []), mac: new Map(m ? [['a', m]] : []) });
  const g = 'green', r = 'red';
  const verdicts = [
    ['green in both, two sweeps', [N(3, g, g), N(2, g, g)], true],
    ['one sweep', [N(3, g, g)], false],
    ['a difference between them', [N(3, g, g), N(2, g, r), N(1, g, g)], false],
    ['the newest differs, agreed before', [N(3, g, r), N(2, g, g), N(1, g, g)], false],
    ['two since a difference', [N(4, g, g), N(3, g, g), N(2, r, g)], true],
    ['red in both, twice', [N(3, r, r), N(2, r, r)], false],
    ['red in both between two greens', [N(3, g, g), N(2, r, r), N(1, g, g)], false],
    ['moved, then red on the Mac with Linux leaving it out', [N(9, '', r), N(2, g, g), N(1, g, g)], false],
    ['red on Linux on a night with no Mac, between two greens', [N(3, g, g), N(2, r), N(1, g, g)], false],
    ['a night the Mac did not run it between two that agree', [N(3, g, g), N(2, g), N(1, g, g)], true],
  ];
  const wrong = verdicts.filter(([, nights, want]) => agreement([c('a')], nights)[0].agrees !== want);
  say(!wrong.length && agreement([c('a', 'lab2', 'speed')], verdicts[0][1]).length === 0, `agreement on ${verdicts.length} made histories${wrong.length ? `; wrong on ${wrong.map(([w]) => w).join('; ')}` : ''}, and one that stays is never asked`);

  const faults = agreedFaults(readAgreed(), man.checks);
  say(!faults.length, `every check in labagreed.json is a lab check that may move, with its sweeps (${Object.keys(readAgreed()).length})${faults.length ? `: ${faults.join('; ')}` : ''}`);
  say(agreedFaults({ gone: ['1', '2'] }, part).length === 1 && agreedFaults({ zero: ['1', '2'] }, part).length === 1 && agreedFaults({ a: ['1', '1'] }, part).length === 1 && !agreedFaults(A, part).length, 'control: a renamed check, one that stays and one with a sweep named twice are each refused');

  // The software renderer asked for by name is what "software" means, both
  // ways: a check that asks and is not marked would be sent to a Mac to draw
  // in software there, slower than Linux does it, and a mark on one that does
  // not ask keeps a check hosted for nothing.
  const labs = man.checks.filter((x) => LAB.test(x.shard));
  const off = (list, asks) => list.filter((x) => asks(x) !== (x.home === 'software')).map((x) => x.name);
  say(!off(labs, softwareIn).length, `the lab checks that open the software renderer by name are the ones marked "software" (${labs.filter(softwareIn).length} of ${labs.length})${off(labs, softwareIn).length ? `; not: ${off(labs, softwareIn).join('; ')}` : ''}`);
  say(off(part, (x) => x.name !== 'b').join() === 'a', 'control: one that asks and is not marked is named');

  // The CLI itself, as the workflow runs it: a plan nothing printed would leave
  // Linux every part and the Macs none, and look like a night with no Mac.
  const cli = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--plan'], { encoding: 'utf8', env: { ...process.env, GITHUB_OUTPUT: '', HOME_MAP: '{"lab2":"owner-mac-b"}', PARTS: '["logic","lab","lab2"]' } });
  say(cli.status === 0 && /^1 lab parts? /.test(cli.stdout), `npm run labhomes -- --plan answers from the command line: "${(cli.stdout || cli.stderr).trim().split('\n')[0]}"`);

  say(/\n    name: Measure · \$\{\{ matrix\.part \}\} on a Mac\n/.test(workflow) && MAC_JOB.test('Checks / Measure · lab7 on a Mac') && !LINUX_JOB.test('Checks / Measure · lab7 on a Mac') && LINUX_JOB.test('Checks / Measure · lab7'), 'the names the agreement is read back by are the ones checks.yml gives its jobs');
  // checks.yml. Linux is told to leave a check out by the plan's own answer.
  const job = workflow.slice(workflow.indexOf('\n  lab-mac:'), workflow.indexOf('\n  measure-part:'));
  say(/HOME_MAP: \$\{\{ needs\.reach\.outputs\.lab \}\}\n +run: node scripts\/checks\.mjs --ci \$\{\{ matrix\.part \}\}/.test(workflow), 'checks.yml tells Linux what the Macs have from the plan, never from the sweep\'s own map');
  say(workflow.includes("\n      parts: ${{ steps.labs.outputs.parts || steps.reach.outputs.parts }}\n      macs: ${{ steps.labs.outputs.macs || '[]' }}\n      lab: ${{ steps.labs.outputs.lab || '{}' }}\n"), 'and where the plan failed there is no Mac: Linux has every part and leaves nothing out');
  say(/if: \$\{\{ github\.event_name != 'pull_request' && /.test(job) && /node scripts\/maclock\.mjs run --label "measure-\$PART" --priority film /.test(job) && /continue-on-error: \$\{\{ matrix\.trial \}\}/.test(job) && /\n          LAB_ON_MAC: '1'\n/.test(job),
    'and the Macs\' lab job is never a pull request\'s, runs in the Mac\'s lock behind readings and shows, and cannot turn a run red while all of it is on trial');
}

// Not awaited here: checks.mjs imports this file, so a top-level await on a
// main that imports checks.mjs waits for itself, and Node leaves with nothing
// said and exit 13.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main().catch((e) => { console.error(`FAIL  ${e.stack}`); process.exitCode = 1; });
