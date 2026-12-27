#!/usr/bin/env node
// Is main owed a run of its checks? (CI; the dev audit of 2026-12-24, fix 4.)
//
// What was reported. In the week to 2026-12-24 main's deploy workflow ran 399
// times and not one run was green as a whole: 293 were cancelled and 104
// failed. The site itself was fine (the Build and deploy job did not fail once
// in the day that was sampled), so the page that is meant to say whether main
// is good said nothing at all.
//
// Why. The checks were a job of the deploy, in a group that runs one suite at a
// time and lets a started one finish (PLAN.md 50h-9d). GitHub keeps one run
// waiting in such a group and *cancels* the one that was waiting before it, and
// a run with a cancelled job is a cancelled run. A suite takes the best part of
// an hour and merges come every 8 to 30 minutes, so nearly every deploy ended
// with its checks thrown out of the queue: published, never checked, and grey.
//
// What it is now. The checks are a workflow of their own, `mainchecks.yml`, and
// a merge does not start it: it asks this script, which starts one only when
// one is owed. A suite is owed when
//
//   - no suite is running or waiting (so nothing is ever thrown out of a queue,
//     and a started suite always runs to its end);
//   - main has moved since the newest suite's commit, by something other than
//     documents (a docs-only merge ran no checks before either);
//   - and the merges have been let gather: BATCH of them, or MINUTES since the
//     newest suite started, whichever comes first.
//
// It is asked twice: by every merge, as a step of the deploy's first job (it
// costs no runner of its own), and by the last job of the suite itself, which
// is what picks up the merges that landed while it ran. Nothing here waits or
// polls: a job that slept until a batch was due would hold a runner for it, and
// runners are what this repository is short of. The price is that the last
// merges of a burst, fewer than BATCH and inside MINUTES of a suite that ended
// early, wait for the next merge. Until 2026-12-26 a nightly sweep caught them
// if none came; now nothing does before a release's full sweep (19ak-95b), so
// after the last merge of a quiet spell a suite is worth starting by hand.
//
// Which checks a suite runs is not decided here: reach.mjs runs the node parts
// in full and the lab and browser checks the merges since the last answered
// suite reach (`--diff`, on `CALL_MAIN`).
//
//   node scripts/mainchecksdue.mjs --dispatch   start a suite if one is owed
//   node scripts/mainchecksdue.mjs --selftest   the known answers (npm run mainchecksdue)

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const WORKFLOW = 'mainchecks.yml';
export const BATCH = 5;
export const MINUTES = 30;

// The same documents the plan and the guides are made of; anything else, a
// check's own script included, can change what a check says.
const DOCUMENT = /(^docs\/.*\.md$|^[^/]+\.md$|^\.claude\/.*\.md$|^\.agents\/.*\.md$)/;
// The compare API lists 300 files and stops. A list that long may be hiding the
// one that matters.
const LISTED = 300;

/*
  The rule. `runs` is mainchecks.yml's runs on main, newest first; `self` the
  suite that is asking, if one is; `since(sha)` answers { commits, files } for
  main since that commit, or null when GitHub cannot say (the commit was
  rewritten away). Returns { due, why }.
*/
export function owed(runs, since, now, self) {
  const going = runs.find((r) => !r.conclusion && String(r.id) !== String(self));
  if (going) return { due: false, why: `suite #${going.run_number} is still going; it asks again when it ends` };
  // A cancelled suite answered nothing, so what it was started for is owed.
  const last = runs.find((r) => r.conclusion !== 'cancelled');
  if (!last) return { due: true, why: 'no suite has run' };
  const moved = since(last.head_sha);
  const name = `suite #${last.run_number} (${last.head_sha.slice(0, 7)})`;
  if (!moved) return { due: true, why: `cannot compare main with ${name}` };
  if (!moved.commits) return { due: false, why: `${name} is main's head` };
  if (moved.files.length < LISTED && moved.files.every((f) => DOCUMENT.test(f))) {
    return { due: false, why: `only documents since ${name}` };
  }
  const minutes = Math.floor((now - new Date(last.created_at)) / 60000);
  const what = `${moved.commits} merge${moved.commits === 1 ? '' : 's'} and ${minutes} min since ${name}`;
  if (moved.commits >= BATCH || minutes >= MINUTES) return { due: true, why: what };
  return { due: false, why: `${what}: waiting for ${BATCH} merges or ${MINUTES} min` };
}

const ghCli = (args) => execFileSync('gh', ['api', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 });

export function dispatch(env, gh = ghCli, now = new Date(), log = console.log) {
  const repo = env.GITHUB_REPOSITORY;
  const at = `repos/${repo}/actions/workflows/${WORKFLOW}`;
  const runs = JSON.parse(gh([`${at}/runs?branch=main&per_page=30`])).workflow_runs;
  const since = (sha) => {
    let raw;
    try {
      raw = gh([`repos/${repo}/compare/${sha}...main`]);
    } catch (err) {
      // Only "no such commit" is an answer. A 502 is not, and starting a suite
      // on every merge while the API is unwell is the queue this replaced.
      if (/HTTP 404/.test(`${err.message}${err.stderr ?? ''}`)) return null;
      throw err;
    }
    const c = JSON.parse(raw);
    return { commits: c.total_commits, files: (c.files ?? []).map((f) => f.filename) };
  };
  const { due, why } = owed(runs, since, now, env.GITHUB_RUN_ID);
  if (due) gh(['-X', 'POST', `${at}/dispatches`, '-f', 'ref=main']);
  log(`::notice title=main checks::${due ? 'started a suite' : 'none started'}: ${why}`);
  return due;
}

function selftest() {
  let bad = 0;
  const say = (ok, what) => { console.log(`${ok ? '  ✓' : '  FAIL'} ${what}`); if (!ok) bad++; };
  const at = (hm) => new Date(`2026-12-24T${hm}:00Z`);
  const run = (n, hm, more = {}) => ({ id: 1000 + n, run_number: n, created_at: at(hm).toISOString(), conclusion: 'failure', head_sha: `head${n}`.padEnd(40, '0'), ...more });

  // A fake `gh api`: the runs, what main holds since a commit, what was posted.
  const fake = (runs, commits, files = ['src/a.ts'], fail) => {
    const posts = [], compared = [];
    return { posts, compared, gh: (args) => {
      if (args[0] === '-X') { posts.push(args.join(' ')); return ''; }
      if (args[0].includes('/compare/')) {
        compared.push(args[0]);
        if (fail) throw new Error(fail);
        return JSON.stringify({ total_commits: commits, files: files.map((filename) => ({ filename })) });
      }
      return JSON.stringify({ workflow_runs: runs });
    } };
  };
  const ask = (hm, runs, commits, { files, fail, self = '7' } = {}) => {
    const f = fake(runs, commits, files, fail);
    let started;
    try { started = dispatch({ GITHUB_REPOSITORY: 'o/r', GITHUB_RUN_ID: self }, f.gh, at(hm), () => {}); } catch { started = 'threw'; }
    // Started and posted must agree, or a rule that says yes and does nothing
    // would read as right.
    return started === true ? (f.posts.length === 1 ? 'started' : 'said so, did not') : (f.posts.length ? 'posted anyway' : started);
  };

  const first = fake([], 0);
  dispatch({ GITHUB_REPOSITORY: 'o/r', GITHUB_RUN_ID: '7' }, first.gh, at('08:00'), () => {});
  say(first.posts.join() === '-X POST repos/o/r/actions/workflows/mainchecks.yml/dispatches -f ref=main', 'the first merge ever starts a suite, on main');
  say(ask('08:05', [run(3, '08:00')], 1) === false, 'one merge, five minutes after a suite started: gathers');
  say(ask('08:29', [run(3, '08:00')], 4) === false, 'four merges at 29 minutes: still gathers');
  say(ask('08:30', [run(3, '08:00')], 1) === 'started', 'one merge at 30 minutes: started');
  say(ask('08:05', [run(3, '08:00')], 5) === 'started', 'five merges at five minutes: started');
  say(ask('09:30', [run(3, '08:00', { conclusion: null })], 9) === false, 'nine merges and 90 minutes behind a suite still going: it is left to finish');
  say(ask('09:30', [run(4, '09:29', { conclusion: null }), run(3, '08:00')], 9) === false, 'nor is one queued behind it a reason for another');
  say(ask('09:30', [run(3, '08:00', { conclusion: null })], 2, { self: '1003' }) === 'started', 'the suite\'s own last job starts the next for the merges that came while it ran');
  say(ask('08:10', [run(3, '08:00', { conclusion: null })], 2, { self: '1003' }) === false, 'but a suite that ended in ten minutes lets two merges gather');
  say(ask('09:30', [run(4, '09:00', { conclusion: null }), run(3, '08:00', { conclusion: null })], 9, { self: '1003' }) === false, 'and none when another is already going');
  say(ask('12:00', [run(3, '08:00')], 0) === false, 'main has not moved: nothing, however long ago');
  say(ask('12:00', [run(3, '08:00')], 7, { files: ['PLAN.md', 'docs/plan/log/2026-12/25-a.md', '.claude/rules/ci.md'] }) === false, 'seven merges of documents: nothing');
  say(ask('12:00', [run(3, '08:00')], 7, { files: ['PLAN.md', 'scripts/phone.mjs'] }) === 'started', 'a check\'s own script among them: started');
  say(ask('12:00', [run(3, '08:00')], 7, { files: ['docs/sets/example.chromaglass-setlist.json'] }) === 'started', 'a set list the checks read is not a document');
  say(ask('12:00', [run(3, '08:00')], 90, { files: Array(LISTED).fill('PLAN.md') }) === 'started', 'a file list GitHub cut short is not taken for documents only');
  const held = fake([run(4, '08:20', { conclusion: 'cancelled' }), run(3, '08:00')], 2);
  say(dispatch({ GITHUB_REPOSITORY: 'o/r' }, held.gh, at('08:31'), () => {}) && held.compared[0].includes('/compare/head3'), 'a cancelled suite answered nothing: the batch counts from the one before it');
  say(ask('08:05', [run(3, '08:00')], 0, { fail: 'gh: Not Found (HTTP 404)' }) === 'started', 'the last suite\'s commit is gone from main: started');
  say(ask('08:05', [run(3, '08:00')], 0, { fail: 'gh: Bad Gateway (HTTP 502)' }) === 'threw', 'an API that cannot answer starts nothing and says so');

  // 2026-12-23's shape in small: a merge every 12 minutes for ten hours, a
  // suite of 55. Under the old group 40 of 51 suites were thrown out of the
  // queue; the rule has to finish every suite it starts and leave no merge
  // unmeasured for longer than one suite and the next.
  const T0 = +at('00:00');
  const merges = Array.from({ length: 51 }, (_, i) => i * 12);
  const suites = [];
  const visible = (t) => [...suites].reverse().map((s) => ({ ...s, conclusion: s.end <= t ? 'success' : null }));
  const consult = (t, self) => {
    const { due } = owed(visible(t), (sha) => ({ commits: merges.filter((m) => m <= t && m > Number(sha)).length, files: ['src/a.ts'] }), T0 + t * 60000, self);
    if (due) suites.push({ id: suites.length, run_number: suites.length, created_at: new Date(T0 + t * 60000).toISOString(), head_sha: String(merges.filter((m) => m <= t).at(-1)), start: t, end: t + 55 });
  };
  for (let t = 0; t <= 720; t++) {
    if (merges.includes(t)) consult(t);
    // The suite's last job asks while its own run still reads as going.
    const ending = suites.find((s) => s.end === t + 1);
    if (ending) consult(t, ending.id);
  }
  const doubled = suites.some((s, i) => i && s.start < suites[i - 1].end - 1);
  const waited = Math.max(...merges.map((m) => Math.min(...suites.filter((s) => Number(s.head_sha) >= m).map((s) => s.end)) - m));
  say(!doubled && suites.length === 13 && waited <= 110, `51 merges twelve minutes apart: ${suites.length} suites, ${doubled ? 'some' : 'none'} on top of another, every merge answered within ${waited} min`);

  // The workflows that make the lines above true. Comments are stripped, and
  // whole blocks asked for, so a step commented out, switched off or unhooked
  // from its token turns this red.
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const yml = (f) => readFileSync(join(root, '.github/workflows', f), 'utf8').split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
  const job = (f, name) => new RegExp(`\\n  ${name}:\\n([\\s\\S]*?)(?=\\n  [a-z]+:\\n|$)`).exec(yml(f))?.[1] ?? '';
  const deploy = yml('deploy.yml'), checks = yml(WORKFLOW);
  const verified = job('deploy.yml', 'verified'), tail = job(WORKFLOW, 'standing'), suite = job(WORKFLOW, 'checks');
  const step = (first) => [...first, '        env:', '          GH_TOKEN: ${{ github.token }}', '        run: node scripts/mainchecksdue.mjs --dispatch'].join('\n');
  say(verified.includes('\n      actions: write\n') && verified.includes(step([
    '      - name: Start main\'s checks if a batch is due',
    "        if: ${{ github.event_name == 'push' }}",
    '        continue-on-error: true'])), 'deploy.yml asks on every push, and a failure to ask holds no deploy');
  say(!deploy.includes('checks.yml') && !deploy.includes('main-checks'), 'deploy.yml runs no checks itself, so a merge that shipped is a green run');
  say(/\non:\n  workflow_dispatch:\n\n/.test(checks), 'mainchecks.yml starts only when asked: no push of its own to queue');
  say(checks.includes('\nconcurrency:\n  group: main-checks\n  cancel-in-progress: false\n'), 'and a started suite is never cancelled for a newer one');
  say(suite.includes('    name: Checks\n') && suite.includes('    uses: ./.github/workflows/checks.yml\n    with:\n      main: true\n      mac: false\n'), 'it calls checks.yml as main\'s, under the name culprit reads, with no Mac shard');
  say(tail.includes('    needs: [checks]\n    if: ${{ !cancelled() }}\n') && tail.includes('\n      actions: write\n') && tail.includes(step([
    '      - name: Start the next suite if a batch is due',
    '        if: ${{ !cancelled() }}'])), 'its last job asks again, whatever colour the suite was');

  console.log(bad ? `FAIL ${bad} of main's checks' known answers` : 'main\'s checks\' known answers hold');
  return bad ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2];
  if (mode === '--selftest') process.exit(selftest());
  else if (mode === '--dispatch') dispatch(process.env);
  else {
    console.error('usage: mainchecksdue.mjs --dispatch | --selftest');
    process.exit(2);
  }
}
