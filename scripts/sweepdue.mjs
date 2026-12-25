#!/usr/bin/env node
// Is tonight's sweep still owed? (CI, PLAN.md 19ak-70b.)
//
// `sweep.yml` was started by its cron alone, `17 11 * * *`, meant to report
// before the 5:17 AM Pacific plan run reads main's reds. GitHub's schedules are
// best effort: the two it has fired, on 2026-12-22 and 12-23, came at 17:57 and
// 17:53 UTC, six hours and forty minutes late, and on 12-24 it had not fired by
// 14:43. Moving the minute has nothing behind it (:17 is already off the busy
// top of the hour). What does arrive on time is a push to main, and main is
// pushed all night: over the ten days of deploy runs to 2026-12-24, nine had a
// merge between 07:00 and 11:17 UTC. So the first merge after 07:00 UTC (11 PM
// Pacific) starts the sweep (`--dispatch`, in deploy.yml's first job, so it
// adds seconds to a job that runs anyway and not a job of its own), and the
// cron stays for a night with no merge.
//
// Two starters need one rule between them, or a night is swept twice over, at
// about fourteen job-hours each: a sweep is owed until a run of it has been
// created since the last 07:00 UTC. `sweep.yml` asks again (`--fresh`) when it
// starts, for the cron and for a merge's dispatch, because two merges a minute
// apart can both find nothing and the second run then waits its turn behind the
// first. A run started by hand is not asked: the release train and a session
// that dispatches one want the tree measured.
//
//   node scripts/sweepdue.mjs --dispatch   start tonight's sweep if owed
//   node scripts/sweepdue.mjs --fresh      sweep=true|false for sweep.yml
//   node scripts/sweepdue.mjs --selftest   the known answers (npm run sweepdue)

import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const OPENS_UTC_HOUR = 7;

export function openingBefore(now) {
  const open = new Date(now);
  open.setUTCHours(OPENS_UTC_HOUR, 0, 0, 0);
  if (open > now) open.setUTCDate(open.getUTCDate() - 1);
  return open;
}

const measures = (jobs, conclusions) => jobs.some((j) => j.name.startsWith('Checks / Measure') && conclusions.includes(j.conclusion));

// The run that already stands for tonight: one still going, or one that
// measured, red or not. A cancelled run measured nothing, and neither did one
// that died before its checks (the checkout, a runner that never came):
// counting that one would leave the night unswept. Nor did one that stood down,
// though it concludes `success`. It stood down behind another run, or on a tree
// already green, and if that other run then dies or is cancelled, a stood-down
// run left standing would hold every later merge off for the rest of the night.
// `self` keeps the run that is asking, and any queued after it, out of the
// answer: counting those would make both of two runs stand down.
export function tonights(runs, jobsOf, now, self = Infinity) {
  const open = openingBefore(now);
  return runs.find((r) => r.event !== 'pull_request' && r.conclusion !== 'cancelled'
    && r.run_number < self && new Date(r.created_at) >= open
    && (!r.conclusion || measures(jobsOf(r), ['success', 'failure', 'timed_out'])));
}

// A sweep that stood down also concludes `success`, on a head it never looked
// at. Only a run whose checks ran may say a tree is swept green.
export const measured = (jobs) => measures(jobs, ['success']);

const RUNS = (repo) => `repos/${repo}/actions/workflows/sweep.yml/runs?branch=main`;
const ghCli = (args) => execFileSync('gh', ['api', ...args], { encoding: 'utf8' });
const jobsVia = (repo, gh) => (r) => JSON.parse(gh([`repos/${repo}/actions/runs/${r.id}/jobs?per_page=100`])).jobs;

export function dispatch(env, gh = ghCli, now = new Date(), log = console.log) {
  const repo = env.GITHUB_REPOSITORY;
  const runs = JSON.parse(gh([`${RUNS(repo)}&per_page=30`])).workflow_runs;
  const stands = tonights(runs, jobsVia(repo, gh), now);
  if (stands) {
    log(`::notice title=sweep::tonight's sweep is run #${stands.run_number} (${stands.created_at})`);
    return false;
  }
  gh(['-X', 'POST', `repos/${repo}/actions/workflows/sweep.yml/dispatches`, '-f', 'ref=main', '-f', 'inputs[if_due]=true']);
  log(`::notice title=sweep::no sweep since ${openingBefore(now).toISOString()}; started one`);
  return true;
}

export function fresh(env, gh = ghCli, now = new Date(), log = console.log) {
  const byHand = env.GITHUB_EVENT_NAME !== 'schedule' && env.IF_DUE !== 'true';
  if (byHand) return true;
  const repo = env.GITHUB_REPOSITORY;
  // An API that cannot answer must not cost a night its sweep.
  try {
    const runs = JSON.parse(gh([`${RUNS(repo)}&per_page=30`])).workflow_runs;
    const stands = tonights(runs, jobsVia(repo, gh), now, Number(env.GITHUB_RUN_NUMBER));
    if (stands) {
      log(`::notice title=sweep::tonight's sweep is run #${stands.run_number} (${stands.created_at})`);
      return false;
    }
    const green = JSON.parse(gh([`${RUNS(repo)}&status=success&per_page=10`])).workflow_runs;
    for (const r of green) {
      if (!measured(jobsVia(repo, gh)(r))) continue;
      if (r.head_sha !== env.GITHUB_SHA) break;
      log(`::notice title=sweep::${env.GITHUB_SHA} swept green already`);
      return false;
    }
  } catch (err) {
    log(`::warning title=sweep::could not read earlier sweeps, sweeping: ${err.message.split('\n')[0]}`);
  }
  return true;
}

function selftest() {
  let bad = 0;
  const say = (ok, what) => { console.log(`${ok ? '  ✓' : '  FAIL'} ${what}`); if (!ok) bad++; };
  const at = (s) => new Date(`2026-12-${s}:00Z`);
  const run = (run_number, created, more = {}) => ({ id: run_number, run_number, created_at: at(created).toISOString(), event: 'workflow_dispatch', conclusion: 'failure', head_sha: 'aaa', ...more });
  const full = [{ name: 'Is this tree swept already', conclusion: 'success' }, { name: 'Checks / Measure · lab', conclusion: 'success' }];
  const red = [{ name: 'Checks / Measure · lab', conclusion: 'failure' }];
  const died = [{ name: 'Is this tree swept already', conclusion: 'failure' }, { name: 'Checks', conclusion: 'skipped' }];
  const stood = [{ name: 'Is this tree swept already', conclusion: 'success' }, { name: 'Checks', conclusion: 'skipped' }];

  // A fake `gh api`: the runs, the jobs of each, and what was asked of it.
  const fake = (runs, jobs = {}) => {
    const posts = [];
    const gh = (args) => {
      if (args[0] === '-X') { posts.push(args.join(' ')); return ''; }
      const job = /runs\/(\d+)\/jobs/.exec(args[0]);
      if (job) return JSON.stringify({ jobs: jobs[job[1]] ?? full });
      const ok = args[0].includes('status=success');
      return JSON.stringify({ workflow_runs: ok ? runs.filter((r) => r.conclusion === 'success') : runs });
    };
    return { gh, posts };
  };
  const env = (more) => ({ GITHUB_REPOSITORY: 'o/r', GITHUB_SHA: 'bbb', GITHUB_RUN_NUMBER: '9', GITHUB_EVENT_NAME: 'workflow_dispatch', IF_DUE: 'true', ...more });
  const quiet = () => {};

  say(openingBefore(at('24T07:00')).toISOString() === '2026-12-24T07:00:00.000Z', 'the slot opens at 07:00 UTC');
  say(openingBefore(at('24T06:59')).toISOString() === '2026-12-23T07:00:00.000Z', 'before it, the slot is still yesterday\'s');

  const merge = (runs, when, jobs) => { const f = fake(runs, jobs); const started = dispatch(env(), f.gh, at(when), quiet); return { started, posts: f.posts }; };
  const first = merge([run(6, '23T21:13')], '24T07:05');
  say(first.started && first.posts.length === 1, 'the first merge after 07:00 starts the sweep');
  say(first.posts[0] === '-X POST repos/o/r/actions/workflows/sweep.yml/dispatches -f ref=main -f inputs[if_due]=true', 'on main, marked as asking again');
  say(!merge([run(7, '24T07:05', { conclusion: null })], '24T07:30').started, 'the next merge starts none while it runs');
  say(!merge([run(6, '23T21:13')], '24T06:50').started, 'a merge before 07:00 starts none after yesterday\'s hand run');
  say(merge([run(7, '24T07:05', { conclusion: 'cancelled' })], '24T08:00').started, 'a cancelled run does not stand for the night');
  say(merge([run(1, '24T08:00', { event: 'pull_request' })], '24T09:00').started, 'nor does a pull request\'s');
  say(!merge([run(7, '24T07:05')], '24T09:00', { 7: red }).started, 'a red sweep is still tonight\'s');
  say(merge([run(7, '24T07:05')], '24T09:00', { 7: died }).started, 'one that died before its checks is not');
  say(!merge([run(7, '24T07:05', { conclusion: 'success' })], '24T09:00').started, 'so is a green one');
  say(merge([run(9, '24T07:06', { conclusion: 'success' }), run(8, '24T07:05')], '24T09:00', { 9: stood, 8: died }).started,
    'the run that stood down behind one that then died does not stand for the night');

  const ask = (runs, when, more, jobs) => fresh(env(more), fake(runs, jobs).gh, at(when), quiet);
  const cron = { GITHUB_EVENT_NAME: 'schedule', IF_DUE: '' };
  say(!ask([run(3, '23T11:40')], '23T17:53', cron), '12-23: the cron, six hours late, stands down behind the 11:40 run');
  say(ask([run(1, '21T11:00')], '22T17:57', cron), '12-22: with no run since 07:00 the late cron sweeps');
  say(!ask([run(9, '24T07:06', { conclusion: null }), run(8, '24T07:05', { conclusion: null })], '24T09:00'), 'two merges a minute apart: the second run stands down');
  say(ask([run(10, '24T07:06', { conclusion: null })], '24T07:07'), 'and the first does not stand down for the second');
  say(ask([run(8, '24T07:05')], '24T12:00', { IF_DUE: 'false' }), 'a run started by hand always sweeps');
  say(!ask([run(5, '23T11:00', { conclusion: 'success', head_sha: 'bbb' })], '24T07:05'), 'a head swept green last night is not swept again');
  say(ask([run(5, '23T11:00', { conclusion: 'success', head_sha: 'bbb' })], '24T07:05', {}, { 5: stood }), 'but a run that stood down on that head is no sweep of it');
  say(!ask([run(5, '23T11:00', { conclusion: 'success', head_sha: 'ccc' }), run(4, '22T11:00', { conclusion: 'success', head_sha: 'bbb' })], '24T07:05', {}, { 5: stood, 4: full }),
    'and the real one behind it still counts');
  say(ask([run(5, '23T11:00', { conclusion: 'success', head_sha: 'ccc' }), run(4, '22T11:00', { conclusion: 'success', head_sha: 'bbb' })], '24T07:05'),
    'a head green two sweeps ago, with another measured since, is swept');
  say(fresh(env(), () => { throw new Error('502'); }, at('24T07:05'), quiet), 'an API that cannot answer does not cost the night its sweep');

  // What sweep.yml reads: the CLI's own line in $GITHUB_OUTPUT. A hand run asks
  // the API nothing, so this runs for real here.
  const dir = mkdtempSync(join(tmpdir(), 'sweepdue-'));
  const out = join(dir, 'out');
  execFileSync(process.execPath, [fileURLToPath(import.meta.url), '--fresh'], { env: { ...process.env, GITHUB_OUTPUT: out, ...env({ IF_DUE: 'false' }) }, stdio: 'ignore' });
  say(readFileSync(out, 'utf8') === 'sweep=true\n', 'the command writes sweep=true for sweep.yml');
  rmSync(dir, { recursive: true, force: true });

  // The two workflows that call this: without them every line above is moot.
  // Comments are stripped first, and whole blocks asked for, so a step that is
  // commented out, switched off or unhooked from its token turns this red.
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const yml = (f) => readFileSync(join(root, '.github/workflows', f), 'utf8').split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
  const has = (file, ...lines) => yml(file).includes(lines.join('\n'));
  const verified = /\n  verified:\n([\s\S]*?)\n  [a-z]+:\n/.exec(yml('deploy.yml'))?.[1] ?? '';
  say(verified.includes('\n      actions: write\n') && verified.includes([
    "      - name: Start tonight's sweep if none has started",
    "        if: ${{ github.event_name == 'push' }}",
    '        continue-on-error: true',
    '        env:',
    '          GH_TOKEN: ${{ github.token }}',
    '        run: node scripts/sweepdue.mjs --dispatch',
  ].join('\n')), 'deploy.yml\'s first job may start a sweep and asks to, on every push');
  say(has('sweep.yml', "    - cron: '17 11 * * *'"), 'the cron is still there for a night with no merge');
  say(has('sweep.yml', '  workflow_dispatch:', '    inputs:', '      if_due:')
    && has('sweep.yml', '      sweep: ${{ steps.last.outputs.sweep }}')
    && has('sweep.yml', '      - id: last', '        env:', '          GH_TOKEN: ${{ github.token }}', '          IF_DUE: ${{ inputs.if_due }}', '        run: node scripts/sweepdue.mjs --fresh')
    // `checks` also waits for the Mac probe since the Mac shards moved to the
    // sweep, and a need that was skipped (a hand run that left the Mac alone)
    // would skip it too, hence `!cancelled()`; what is pinned is still that
    // it obeys `fresh`. It waits for the `home` probe too (PLAN 50h-4b, which
    // Measure parts the owner's Macs take), skipped the same way when the
    // switch is off.
    && has('sweep.yml', '    needs: [fresh, mac, home]', "    if: ${{ !cancelled() && needs.fresh.outputs.sweep == 'true' }}", '    uses: ./.github/workflows/checks.yml'), 'sweep.yml takes the mark, asks again and obeys the answer');
  say(has('sweep.yml', "  group: sweep-${{ github.ref }}-${{ (github.event_name == 'schedule' || inputs.if_due) && 'due' || 'hand' }}", '  cancel-in-progress: false'),
    'the cron or a merge cannot push a waiting hand run out of the queue');

  console.log(bad ? `FAIL ${bad} of the sweep's known answers` : 'the sweep\'s known answers hold');
  return bad ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2];
  if (mode === '--selftest') process.exit(selftest());
  else if (mode === '--dispatch') dispatch(process.env);
  else if (mode === '--fresh') {
    const line = `sweep=${fresh(process.env)}`;
    console.log(line);
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${line}\n`);
  } else {
    console.error('usage: sweepdue.mjs --dispatch | --fresh | --selftest');
    process.exit(2);
  }
}
