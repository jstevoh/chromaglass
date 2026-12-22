// NOT RUN since PLAN.md 19ak-70c (2026-12-21): `deploy.yml` no longer starts
// this job. Its re-runs were workflow_dispatch runs, which `reach.mjs` gives
// every part, so each one was a whole lab and browser sweep (about 108 Linux
// job-hours in the week to 2026-12-20, most of the cancelled lab shards). A
// deploy now runs only the narrow checks a merge reaches and the nightly
// `sweep.yml` measures the rest. The file and its `--selftest` (in `npm run
// macguard`) stay until a PR removes both, so the rule is on record if the
// owner's Mac ever takes main's whole suite again.
//
// The watchdog for a deploy whose Mac shards went to the owner's Mac (PLAN.md 19ah-3).
//
// `deploy.yml`'s probe (`macrunner.mjs`) sends the Mac shards to the owner's
// Mac only when the runner is online and idle, but the Mac can still go to
// sleep, lose its network or be switched off in the minute between the
// answer and the jobs. A job asking for a self-hosted label then waits in the
// queue until a runner with it comes back, for up to a day, and
// `timeout-minutes` does not count the queue. The live channel's concurrency
// group keeps one deploy at a time (`cancel-in-progress: false`), so every
// deploy behind it would wait too. The owner's Mac sleeps often.
//
// So this job, which `deploy.yml` starts beside the checks whenever the probe
// named shards, reads the run's jobs every 30 seconds. The run is stalled
// while one of the owner's Mac's jobs is queued and none is running: the one
// runner takes the shards one after another, so between two of them there
// are seconds with none running, never minutes. Stalled for STALL_MIN minutes
// on end, it starts the deploy again by hand with `hosted` set, which skips
// the probe so every shard runs on GitHub's Macs, and then cancels this run.
// In that order: the new run waits in the concurrency group behind this one,
// and takes over the moment it is cancelled. A dispatch that fails is tried
// again and nothing is cancelled, so a stall never becomes a deploy that
// never happens; the Mac waking up ends it as well.
//
// Its job is done, and it stops, once every one of the owner's Mac's jobs has
// finished (a job that has started cannot stall in the queue, but it can
// still find the Mac busy between its checks, PLAN.md 19ah-9a), or once the
// checks' summary job `WebGPU (macOS)` has finished, which waits for every
// shard, or for none when `reach` skipped them.
//
// A Mac that is awake but busy (PLAN.md 19ah-9) gets the same move: each of
// its shards first looks for other work drawing with the Mac's GPU
// (`scripts/macbusy.sh`, which says why a deploy's checks cannot share it)
// and fails that step if it does not end within two minutes (a film that
// maclock holds gets longer, PLAN.md 50h-9e); the watchdog
// reads that step's failure from the jobs API, starts the deploy again on
// GitHub's Macs and cancels this run at once, with no fifteen-minute wait.
//
// The cancelled run is attempt 1 and cancelled, which `deploygate.sh` reads
// as replaced, not as red; the dispatched run checks and deploys the same
// main in full. Recovering by hand is the same move: "Re-run all jobs" (or
// Run workflow with `hosted`), never "Re-run failed jobs", which keeps the
// probe's old answer and sends the shards to the sleeping Mac again.
//
// Replaced before it began (PLAN.md 50h-9d, found 2026-12-17). Since the
// `main-checks` group stopped cancelling a running suite, a run's checks can
// wait in that group behind an older run's, and a newer merge then replaces
// them while they wait: GitHub cancels the waiting checks, and no shard of
// ours is ever made. Nothing above counted that as finished. Run 50132118321
// shows the shape (when the group still cancelled, a shard-less cancel was
// rarer but the same): its checks' first jobs were cancelled three seconds
// after they began, no Mac shard was made, and the watchdog waited out its
// whole 150 minutes, 18:57Z to 21:27Z, holding a runner and the run open for
// nothing. So a checks job cancelled, with none of ours still to finish, is
// `done`; and as a last guard, no job of ours made within NONE_MIN minutes of
// starting to watch ends the watch too (a run that never makes the shards has
// nothing on the Mac to move).
//
//   node scripts/macwatch.mjs             (in CI: GH_TOKEN, GITHUB_RUN_ID, SHARDS)
//   node scripts/macwatch.mjs --selftest  (the stall rule against made-up runs)

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { ghCurl, redact } from './ghapi.mjs';

const LABEL = 'owner-mac';
const STALL_MIN = Number(process.env.STALL_MIN || 15);
const POLL_S = 30;
// 220: a run's checks may wait in the main-checks group for the whole of an
// older run's suite (up to about two hours with its Mac shards, and more when
// a shard waits out a film, 50h-9e) and then need their first jobs before a
// shard is made. A watch that gave up inside that wait would leave a run whose
// shards then stalled with nothing to move them (found in review of 50h-9d).
const NONE_MIN = Number(process.env.NONE_MIN || 220);

/**
 * What the run's jobs say: `stalled` (one of ours queued, none running),
 * `done` (every one of ours started, or nothing else left to finish), or
 * `wait`. "Finished" is the one job that waits for every shard, the checks'
 * `WebGPU (macOS)`, and not "every job made so far": in the seconds after
 * `reach` finishes and before the shards' jobs exist, everything made so far
 * has finished (the first review, 19ah-3a).
 */
export const SUMMARY = 'Checks / WebGPU (macOS)';
/*
  `busy` (PLAN.md 19ah-9): one of ours failed its first step, the owner's Mac
  found other work drawing with its GPU (`scripts/macbusy.sh`, which says why
  a deploy cannot share it). Read before `done`: the shard that finds the Mac
  busy can be the last to start, or the one the summary was waiting for, and
  the run is still alive to be cancelled because this job is part of it. And
  so `done` now waits until each of ours has got past that step, not only
  started: a shard that has started can no longer stall, but it can still
  find the Mac busy.
*/
export const FREE_STEP = "The owner's Mac is free of other work";
/*
  And its last step (PLAN.md 19ah-9a): a shard on the owner's Mac looks for
  other work again before each check, and when work begun mid-shard stays
  (or is there right after a red check) it stops and this step fails. Busy
  the same. So `done` waits for each of ours to finish, not only to pass its
  first step: deploy 18:16Z of 2026-11-08 had passed every first step it
  began when sessions started filming beside it, and a watchdog already gone
  could not have moved it.
*/
export const STAYED_STEP = "The owner's Mac stayed free of other work";
const step = (j, name) => (j.steps || []).find((s) => s.name === name);
const freeStep = (j) => step(j, FREE_STEP);
export function verdict(jobs, shards) {
  const ours = jobs.filter((j) => (j.labels || []).includes(LABEL));
  if (ours.some((j) => freeStep(j)?.conclusion === 'failure' || step(j, STAYED_STEP)?.conclusion === 'failure')) return 'busy';
  if (jobs.some((j) => j.name === SUMMARY && j.status === 'completed')) return 'done';
  // 50h-9d: this run's checks were cancelled (replaced in the main-checks
  // group by a newer run, or by hand) with nothing of ours left to finish.
  const isChecks = (j) => j.name === 'Checks' || j.name.startsWith('Checks / ');
  // Every checks job finished, too: a sub-job such as "Check changes named"
  // can time out (cancelled, by its own bound) while the compile that makes
  // the shards still runs, and that is no reason to stop watching.
  const checks = jobs.filter(isChecks);
  if (checks.some((j) => j.conclusion === 'cancelled') && checks.every((j) => j.status === 'completed') && ours.every((j) => j.status === 'completed')) return 'done';
  const waiting = ours.filter((j) => j.status === 'queued' || j.status === 'waiting' || j.status === 'pending');
  if (ours.length >= shards.length && !waiting.length && ours.every((j) => j.status === 'completed')) return 'done';
  if (waiting.length && !ours.some((j) => j.status === 'in_progress')) return 'stalled';
  return 'wait';
}

/** POST through curl, the token only on stdin (as ghapi.mjs's GETs). The HTTP code. */
function post(url, body) {
  const token = process.env.GH_TOKEN || '';
  const r = spawnSync('curl', ['-sS', '-o', '/dev/null', '-w', '%{http_code}', '-X', 'POST',
    '-H', 'Accept: application/vnd.github+json', '-K', '-', '--data', JSON.stringify(body), url],
  { input: `header = "Authorization: Bearer ${token.replace(/["\\]/g, '')}"\n` });
  if (r.status !== 0) console.log(`::warning::POST ${url}: ${redact(String(r.stderr).trim())}`);
  return Number(String(r.stdout).trim()) || 0;
}

async function jobs(api, run) {
  const out = [];
  for (let page = 1; page < 10; page++) {
    const b = JSON.parse(await ghCurl(`${api}/actions/runs/${run}/jobs?per_page=100&page=${page}`));
    out.push(...b.jobs);
    if (out.length >= b.total_count || !b.jobs.length) break;
  }
  return out;
}

async function watch() {
  const repo = process.env.GITHUB_REPOSITORY;
  const run = process.env.GITHUB_RUN_ID;
  const shards = JSON.parse(process.env.SHARDS || '[]');
  if (!repo || !run || !shards.length) { console.log('no run or no shards on the owner\'s Mac: nothing to watch'); return; }
  const api = `https://api.github.com/repos/${repo}`;
  console.log(`watching run ${run}: ${shards.join(', ')} on the owner's Mac; a stall of ${STALL_MIN} minutes moves the deploy to GitHub's Macs`);
  let since = null, last = '', busyNext = 0, made = false;
  const began = Date.now();
  for (;;) {
    let v = 'wait';
    try {
      const js = await jobs(api, run);
      made ||= js.some((j) => (j.labels || []).includes(LABEL));
      v = verdict(js, shards);
    } catch (e) { console.log(`::warning::the jobs API did not answer (${String(e.message).split('\n')[0]}); trying again`); }
    if (v !== last) { console.log(`${new Date().toISOString()} ${v}`); last = v; }
    if (v === 'done') return;
    if (!made && Date.now() - began >= NONE_MIN * 60e3) {
      console.log(`no shard of the owner's Mac was made in ${NONE_MIN} minutes (the checks replaced or never begun): nothing to watch`);
      return;
    }
    since = v === 'stalled' ? (since ?? Date.now()) : null;
    if ((v === 'busy' && Date.now() >= busyNext) || (since && Date.now() - since >= STALL_MIN * 60e3)) {
      const code = post(`${api}/actions/workflows/deploy.yml/dispatches`, { ref: 'main', inputs: { hosted: 'true' } });
      if (code === 204 || code === 200) {
        console.log(`::warning title=The owner's Mac::${v === 'busy' ? 'a shard found other work drawing with the owner\'s Mac\'s GPU (its first step lists it)' : `a shard waited ${STALL_MIN} minutes for the owner's Mac with none running (asleep or offline?)`}; deploy.yml started again on GitHub's Macs, and this run is cancelled`);
        for (let i = 0; i < 5; i++) {
          const c = post(`${api}/actions/runs/${run}/cancel`, {});
          if (c === 202) return;
          await new Promise((r) => setTimeout(r, 10e3));
        }
        console.log('::error::the replacement deploy is waiting, but this run would not cancel: cancel it by hand (Actions → this run → Cancel workflow)');
        process.exitCode = 1;
        return;
      }
      console.log(`::error::starting deploy.yml again on GitHub's Macs was refused (HTTP ${code}); still waiting, and trying again`);
      since = Date.now() - (STALL_MIN - 2) * 60e3;
      busyNext = Date.now() + 2 * 60e3;
    }
    await new Promise((r) => setTimeout(r, POLL_S * 1e3));
  }
}

function selftest() {
  const S = ['lab', 'app1', 'app2'];
  // A job's steps as the jobs API lists them: the free step's conclusion
  // (null while it runs, undefined for a job too new to list steps) and a
  // later step's, for a check that fails after the Mac was found free.
  const mac = (name, status, free, later, stayed) => ({
    name: `Checks / WebGPU (macOS) · ${name}`, status, labels: ['self-hosted', LABEL],
    steps: [{ name: 'Set up job', conclusion: 'success' }, ...(free === undefined ? [] : [{ name: FREE_STEP, conclusion: free }]), ...(later ? [{ name: 'The checks', conclusion: later }] : []), ...(stayed ? [{ name: STAYED_STEP, conclusion: stayed }] : [])],
  });
  const job = (name, status) => ({ name, status, labels: ['ubuntu-latest'] });
  const cases = [
    ['the checks not begun', [job('Is the owner\'s Mac free', 'completed'), job('Verified', 'completed'), job('Watchdog', 'in_progress')], 'wait'],
    ['nothing made yet', [job('Watchdog', 'in_progress'), job('Checks / reach', 'in_progress')], 'wait'],
    ['the Mac on its first shard', [job('Checks / reach', 'completed'), mac('lab', 'in_progress'), mac('app1', 'queued'), mac('app2', 'queued')], 'wait'],
    ['between two shards', [mac('lab', 'completed'), mac('app1', 'queued'), mac('app2', 'queued'), job('Checks / Measure', 'in_progress')], 'stalled'],
    ['asleep from the first', [mac('lab', 'queued'), mac('app1', 'queued'), mac('app2', 'queued')], 'stalled'],
    ['every shard started and past its free step, one still running (19ah-9a: it can still find the Mac busy)', [mac('lab', 'completed'), mac('app1', 'completed'), mac('app2', 'in_progress', 'success'), job('Checks / Measure', 'in_progress')], 'wait'],
    ['every shard finished', [mac('lab', 'completed'), mac('app1', 'completed'), mac('app2', 'completed', 'success'), job('Checks / Measure', 'in_progress')], 'done'],
    ['only some made yet, all started', [mac('lab', 'in_progress'), job('Checks / Measure', 'in_progress')], 'wait'],
    ['after reach, before the shards exist', [job('Watchdog', 'in_progress'), job('Checks / reach', 'completed'), job('Checks / Measure', 'completed')], 'wait'],
    ['the summary waiting on the shards', [job('Checks / reach', 'completed'), job(SUMMARY, 'queued'), mac('lab', 'queued')], 'stalled'],
    ['the summary finished', [job('Watchdog', 'in_progress'), job('Checks / reach', 'completed'), job(SUMMARY, 'completed'), job('Build and deploy', 'queued')], 'done'],
    ['a GitHub Mac queued is not ours', [job('Checks / WebGPU (macOS) · lab', 'queued'), mac('app1', 'in_progress')], 'wait'],
    // 19ah-9: the Mac busy with other work.
    ['the first shard finds the Mac busy', [mac('lab', 'completed', 'failure'), mac('app1', 'queued'), mac('app2', 'queued')], 'busy'],
    ['the last shard finds it busy, all started', [mac('lab', 'completed', 'success'), mac('app1', 'completed', 'success'), mac('app2', 'in_progress', 'failure')], 'busy'],
    ['busy, though the summary has finished', [mac('lab', 'completed', 'success'), mac('app1', 'completed', 'success'), mac('app2', 'completed', 'failure'), job(SUMMARY, 'completed')], 'busy'],
    ['all started, the last not yet past its free step', [mac('lab', 'completed', 'success'), mac('app1', 'completed', 'success'), mac('app2', 'in_progress', null)], 'wait'],
    ['all started and past it, two still running', [mac('lab', 'completed', 'success'), mac('app1', 'in_progress', 'success'), mac('app2', 'in_progress', 'success')], 'wait'],
    // 50h-9d: run 50132118321's jobs as the API listed them, the checks
    // replaced before any shard was made (child jobs carry no labels).
    ['the checks replaced before any shard (run 50132118321)', [job('Already checked on its PR', 'completed'), job('Is the owner\'s Mac free', 'completed'), job('Build and deploy', 'completed'), job('Watchdog', 'in_progress'),
      { ...job('Checks / What the change reaches', 'completed'), conclusion: 'cancelled', labels: [] }, { ...job('Checks / Compiles, before the Mac', 'completed'), conclusion: 'cancelled', labels: [] }], 'done'],
    ['the checks job itself cancelled while waiting in its group', [job('Watchdog', 'in_progress'), { ...job('Checks', 'completed'), conclusion: 'cancelled' }], 'done'],
    // The controls: waiting in the group is not done, and a cancelled
    // checks job with a shard of ours still queued is a stall, not done.
    ['the checks waiting in their group behind an older run', [job('Watchdog', 'in_progress'), job('Build and deploy', 'completed')], 'wait'],
    ['a checks sub-job timed out while the compile that makes the shards still runs', [job('Watchdog', 'in_progress'), { ...job('Checks / Check changes named', 'completed'), conclusion: 'cancelled', labels: [] }, { ...job('Checks / Compiles, before the Mac', 'in_progress'), labels: [] }], 'wait'],
    ['a checks job cancelled, a shard of ours still queued', [{ ...job('Checks / Measure (one)', 'completed'), conclusion: 'cancelled' }, mac('lab', 'completed', 'success'), mac('app1', 'queued'), mac('app2', 'queued')], 'stalled'],
    ['a red check later in a shard is not busy', [mac('lab', 'completed', 'success', 'failure', 'success'), mac('app1', 'in_progress', 'success'), mac('app2', 'queued')], 'wait'],
    // 19ah-9a: busy found between the checks, read from the last step.
    ['a shard stopped mid-way, the Mac busy', [mac('lab', 'completed', 'success', 'failure', 'failure'), mac('app1', 'queued'), mac('app2', 'queued')], 'busy'],
    ['the last shard stopped mid-way, the summary finished', [mac('lab', 'completed', 'success', 'success', 'success'), mac('app1', 'completed', 'success', 'success', 'success'), mac('app2', 'completed', 'success', 'failure', 'failure'), job(SUMMARY, 'completed')], 'busy'],
  ];
  let fail = 0;
  // The step the rule reads is named in checks.yml, not here: reworded there
  // alone, the busy rule would never fire and every case above stay green.
  const wf = readFileSync(new URL('../.github/workflows/checks.yml', import.meta.url), 'utf8');
  for (const name of [FREE_STEP, STAYED_STEP]) {
    const named = wf.includes(`- name: ${name}\n`);
    if (!named) fail++;
    console.log(`${named ? ' ok  ' : ' FAIL'} checks.yml names the step "${name}"`);
  }
  for (const [what, js, want] of cases) {
    const got = verdict(js, S);
    if (got !== want) fail++;
    console.log(`${got === want ? ' ok  ' : ' FAIL'} ${what}: ${got}${got === want ? '' : ` (wanted ${want})`}`);
  }
  console.log(`${cases.length + 2 - fail} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}

if (process.argv.includes('--selftest')) selftest();
else await watch();
