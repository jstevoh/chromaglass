// Run a pull request's Mac app or iPhone app job again when GitHub never gave
// it a Mac (`macretry.yml`, PLAN.md 19ak-72, and 19ak-77 for the iPhone app).
//
//   node scripts/macretry.mjs --run <id>   decide for one `Mac app` or `iPhone app` run, and
//                                         re-run what GitHub never started (GH_TOKEN, GITHUB_REPOSITORY)
//   node scripts/macretry.mjs --run <id> --dry   the same decision, asking for nothing
//   node scripts/macretry.mjs --selftest   the rule against made-up runs (in `npm run macguard`)
//
// What was reported (2026-12-22): a pull request's "Native Mac app (packed,
// checked)" job was cancelled eleven times after about twenty minutes in the
// queue, with no step run, while the Electron job beside it passed. What was
// measured: of the 68 desktop.yml jobs cancelled with no step that day, 64
// carry GitHub's own annotation "The job was not acquired by Runner of type
// hosted even after multiple attempts", beside its notice "Due to capacity
// constraints, jobs targeting macOS arm64 runners may experience longer queue
// times"; the other four were a newer push replacing an older one. 37 of 90
// native jobs (macos-26) and 29 of 92 Electron jobs (macos-15) went that way.
// At the moment of each of those 64 cancels the repository had 0, 1 or 2 Mac
// jobs running (peak that day 5, for 8 minutes), so it was not our own
// concurrent-job limit, our runner labels, the concurrency group (it is per
// pull request) or the owner's runner hook (no pull request job ever asks for
// it): GitHub's macOS arm64 pool had no machine to give, gave up after a
// median 15 minutes (3 to 34), and left a red check on a change that was
// never tested.
//
// Why a re-run and not a cut in what runs: the shortage is GitHub's, not a
// queue of ours, so running fewer Mac jobs for the shortage's sake would lose the
// check that the apps pack and open and win nothing back. (Since 19ak-95 only
// a pull request that changes an app's own code builds one, to save the hours,
// not for this; those are the ones that must not lose their answer.)
// A job that never got a runner tested nothing and cost nothing, so asking for
// it again loses no information and hides no failure. That is the whole rule,
// held narrow on purpose:
//
//   - only a pull request's run (main's runs by hand are releases, which the
//     release train watches itself, and a re-run there can publish);
//   - only a job cancelled before its first step, and only when GitHub's own
//     annotation says it was never acquired: a job that ran and failed, a job
//     replaced by a newer push, or one cancelled by hand is left as it is, so
//     a real red is never turned green by asking again;
//   - only while the pull request is open, the run is for its head commit and
//     it is the branch's newest Mac app run (a newer push, or a reopening at the
//     same commit, has its own run, which desktop.yml's per-pull-request
//     concurrency group would cancel if this one were asked for again; a merged
//     pull request has nothing left to decide);
//   - and only up to MAX_ATTEMPTS attempts of the run, counting any re-run
//     made by hand or by the Air's foreman, so a long outage costs two more
//     waits in the queue per push, not a loop.
//
// When every job that did not pass was never acquired, "Re-run failed jobs"
// asks for all of them in one go. When one ran and failed beside one never
// acquired, only the never-acquired job is asked for again (by its id), so the
// failure stays the failure; a second never-acquired job in that same run waits
// for the next attempt's completion, which does start this again (19ak-72a,
// answered 2026-12-24: runs 51544220025, 51534034657 and 51461049491 each
// reached a third or fourth attempt by this workflow's own asking, so a re-run
// made with the job's token does chain, and the cap below is what ends it).
//
// The iPhone app (19ak-77). What was reported (2026-12-24): the owner asked why
// pull requests' runs fail so often. What was measured, over the 600 newest
// runs: five `iPhone app` runs (51604899652, 51557528981, 51531462683,
// 51494696310, 51448047755) ended red with their one job, `iPhone app
// (simulator build)`, cancelled before any step and GitHub's same annotation on it;
// ios.yml asks for the same macos-15 pool and had nobody to ask again, so each
// stayed a red mark on a change never built. The rule above knows nothing of
// which workflow a run belongs to, so it holds for ios.yml as it stands; what
// had to change is the one place that named desktop.yml (`newestRunPath`), and
// macretry.yml's list of the workflows it listens to.
//
// The Electron job (19ak-77). "Why a re-run and not a cut" above was written
// while both apps were the product. Since 2026-12-23 the owner's shows run on
// the native app and the Electron app is a spare kept at its last release, so
// its job (`Mac app (packed, checked, built)`, 29 of whose 92 runs that day
// GitHub never started) left pull requests: it now runs only on a run started
// by hand, which is how a release is made and checked. A pull request's run
// lists it skipped, which the rule already counts as neither red nor never
// acquired. The native job is still on every pull request, and still retried.

import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { ghCurl, redact } from './ghapi.mjs';

export const MAX_ATTEMPTS = 3;
export const NOT_ACQUIRED = /not acquired by Runner/i;

/**
 * What to do for one completed run. `run` as the runs API gives it, `jobs` its
 * latest attempt's jobs, `notes[jobId]` the messages of that job's annotations,
 * `pr` the pull request as the pulls API gives it (or null), `newest` the id of
 * the newest pull_request run of the run's own workflow on the run's branch.
 * Returns { act: 'none' | 'rerun-failed' | 'rerun-job', job?, why }.
 */
export function decide({ run, jobs, notes = {}, pr, newest }) {
  const none = (why) => ({ act: 'none', why });
  if (run.event !== 'pull_request') return none(`a ${run.event} run, not a pull request's`);
  if (run.status !== 'completed') return none(`the run is ${run.status}`);
  if (run.conclusion === 'success') return none('the run passed');
  if ((run.run_attempt || 1) >= MAX_ATTEMPTS) return none(`attempt ${run.run_attempt} of at most ${MAX_ATTEMPTS}`);
  if (!pr) return none('no open pull request for this run');
  if (pr.state !== 'open') return none(`pull request #${pr.number} is ${pr.state}`);
  if (pr.head?.sha !== run.head_sha) return none(`pull request #${pr.number} has moved on to ${String(pr.head?.sha).slice(0, 7)}`);
  if (newest !== run.id) return none(`run ${newest} is the branch's newest`);
  const bad = jobs.filter((j) => j.status === 'completed' && !['success', 'skipped', 'neutral'].includes(j.conclusion));
  const never = bad.filter((j) => j.conclusion === 'cancelled' && !(j.steps || []).length
    && (notes[j.id] || []).some((m) => NOT_ACQUIRED.test(m)));
  if (!never.length) return none(bad.length ? `${bad.map((j) => `${j.name} ${j.conclusion}`).join(', ')}: each ran or was replaced, so its result stands` : 'nothing failed');
  const names = never.map((j) => j.name).join(', ');
  if (never.length === bad.length) return { act: 'rerun-failed', why: `GitHub gave no Mac to ${names}` };
  return { act: 'rerun-job', job: never[0], why: `GitHub gave no Mac to ${never[0].name}; ${bad.filter((j) => !never.includes(j)).map((j) => j.name).join(', ')} ran and its result stands` };
}

/**
 * Where to ask for the newest pull_request run of the finished run's own
 * workflow on its branch (under the repository's API root). The run's own
 * workflow and not desktop.yml by name: asked of desktop.yml, an iPhone app
 * run was never the newest and nothing was asked for again (19ak-77).
 */
export function newestRunPath(run) {
  return `/actions/workflows/${run.workflow_id}/runs?event=pull_request&branch=${encodeURIComponent(run.head_branch)}&per_page=1`;
}

function post(url) {
  const token = process.env.GH_TOKEN || '';
  const r = spawnSync('curl', ['-sS', '-o', '/dev/null', '-w', '%{http_code}', '-X', 'POST',
    '-H', 'Accept: application/vnd.github+json', '-K', '-', url],
  { input: `header = "Authorization: Bearer ${token.replace(/["\\]/g, '')}"\n` });
  if (r.status !== 0) console.log(`::warning::POST ${url}: ${redact(String(r.stderr).trim())}`);
  return Number(String(r.stdout).trim()) || 0;
}

async function live(id, dry) {
  const api = `https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}`;
  const get = async (u) => JSON.parse(await ghCurl(`${api}${u}`));
  const run = await get(`/actions/runs/${id}`);
  const jobs = (await get(`/actions/runs/${id}/attempts/${run.run_attempt || 1}/jobs?per_page=100`)).jobs;
  const notes = {};
  for (const j of jobs) {
    if (j.conclusion !== 'cancelled' || (j.steps || []).length) continue;
    notes[j.id] = (await get(`/check-runs/${j.id}/annotations`)).map((a) => a.message);
  }
  const n = run.pull_requests?.[0]?.number;
  const pr = n ? await get(`/pulls/${n}`) : null;
  // Read last, so a push in the seconds above shows here as a newer run.
  const newest = (await get(newestRunPath(run))).workflow_runs?.[0]?.id;
  const d = decide({ run, jobs, notes, pr, newest });
  console.log(`${run.name} run ${id} attempt ${run.run_attempt} (${run.head_branch}): ${d.act}: ${d.why}`);
  if (d.act === 'none' || dry) return;
  const url = d.act === 'rerun-failed' ? `${api}/actions/runs/${id}/rerun-failed-jobs` : `${api}/actions/jobs/${d.job.id}/rerun`;
  const code = post(url);
  if (code === 201) console.log(`::notice title=${run.name}::${d.why}; asked again (attempt ${run.run_attempt + 1} of at most ${MAX_ATTEMPTS})`);
  else { console.log(`::error::asking GitHub to run it again was refused (HTTP ${code})`); process.exitCode = 1; }
}

function selftest() {
  let fails = 0;
  const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}${detail ? ` (${detail})` : ''}`); if (!ok) fails++; };
  const SHA = 'a'.repeat(40);
  const run = (o = {}) => ({ id: 51087046406, event: 'pull_request', status: 'completed', conclusion: 'cancelled', run_attempt: 1, head_sha: SHA, ...o });
  const pr = (o = {}) => ({ number: 1887, state: 'open', head: { sha: SHA }, ...o });
  const job = (id, name, conclusion, ran) => ({ id, name, status: 'completed', conclusion, steps: ran ? [{ name: 'Set up job' }] : [] });
  const E = (c, ran = true) => job(1, 'Mac app (packed, checked, built)', c, ran);
  const N = (c, ran = true) => job(2, 'Native Mac app (packed, checked)', c, ran);
  // GitHub's words on run 51087046406's native job, 2026-12-22, and a newer push's.
  const NEVER = ['The job was not acquired by Runner of type hosted even after multiple attempts'];
  const REPLACED = ['Canceling since a higher priority waiting request for desktop-refs/pull/1887/merge exists'];
  // Every real run lists its three release jobs too, skipped on a pull request
  // (51087046406 and 51082705728 each list five): left out, a rule that took
  // `skipped` for a failure would pass here and re-run the wrong job there.
  // The iPhone app's run (19ak-77): another workflow, with one job and no release
  // jobs. Run 51604899652 as GitHub gives it: the run itself `failure`, its one
  // job `cancelled` with no step and the never-acquired annotation.
  const PHONE = (o = {}) => run({ id: 51604899652, name: 'iPhone app', workflow_id: 368420944, conclusion: 'failure', head_branch: 'claude/some-branch', ...o });
  const I = (c, ran = true) => job(6, 'iPhone app (simulator build)', c, ran);
  const REPLACED_PHONE = ['Canceling since a higher priority waiting request for ios-refs/pull/1887/merge exists'];
  const SKIPPED = [job(3, 'Mac app (release)', 'skipped'), job(4, 'Native Mac app (release)', 'skipped'), job(5, 'Mac apps (make a held release live)', 'skipped')];
  const is = (d, act, jobId) => d.act === act && (jobId === undefined || d.job?.id === jobId);
  const cases = [
    // The report: Electron passed, native never got a Mac.
    ['native never acquired beside a passing Electron job: re-run', { run: run(), jobs: [E('success'), N('cancelled', false)], notes: { 2: NEVER }, pr: pr() }, 'rerun-failed'],
    ['both never acquired (run 51087046406): re-run both', { run: run(), jobs: [E('cancelled', false), N('cancelled', false)], notes: { 1: NEVER, 2: NEVER }, pr: pr() }, 'rerun-failed'],
    ['Electron failed, native never acquired: re-run native alone', { run: run({ conclusion: 'failure' }), jobs: [E('failure'), N('cancelled', false)], notes: { 2: NEVER }, pr: pr() }, 'rerun-job', 2],
    ['second attempt still never acquired: one more', { run: run({ run_attempt: 2 }), jobs: [E('success'), N('cancelled', false)], notes: { 2: NEVER }, pr: pr() }, 'rerun-failed'],
    ['third attempt never acquired: stop (MAX_ATTEMPTS)', { run: run({ run_attempt: 3 }), jobs: [E('success'), N('cancelled', false)], notes: { 2: NEVER }, pr: pr() }, 'none'],
    ['a real failure alone: its result stands', { run: run({ conclusion: 'failure' }), jobs: [E('success'), N('failure')], pr: pr() }, 'none'],
    ['replaced by a newer push: not ours to re-run', { run: run(), jobs: [E('success'), N('cancelled', false)], notes: { 2: REPLACED }, pr: pr() }, 'none'],
    ['cancelled with no annotation (by hand): left alone', { run: run(), jobs: [E('success'), N('cancelled', false)], notes: {}, pr: pr() }, 'none'],
    ['cancelled after it began: left alone, even with the words', { run: run(), jobs: [E('success'), N('cancelled', true)], notes: { 2: NEVER }, pr: pr() }, 'none'],
    ['pull request merged since: nothing left to decide', { run: run(), jobs: [N('cancelled', false)], notes: { 2: NEVER }, pr: pr({ state: 'closed' }) }, 'none'],
    ['pull request pushed again since: its new run decides', { run: run(), jobs: [N('cancelled', false)], notes: { 2: NEVER }, pr: pr({ head: { sha: 'b'.repeat(40) } }) }, 'none'],
    ['no pull request (a fork\'s run lists none): left alone', { run: run(), jobs: [N('cancelled', false)], notes: { 2: NEVER }, pr: null }, 'none'],
    ['main\'s run by hand (a release): never re-run here', { run: run({ event: 'workflow_dispatch' }), jobs: [N('cancelled', false)], notes: { 2: NEVER }, pr: pr() }, 'none'],
    ['a passing run: nothing to do', { run: run({ conclusion: 'success' }), jobs: [E('success'), N('success')], pr: pr() }, 'none'],
    ['re-run by hand since (going again): left to finish', { run: run({ status: 'in_progress' }), jobs: [N('cancelled', false)], notes: { 2: NEVER }, pr: pr() }, 'none'],
    ['a newer run on the branch at the same commit (reopened): left alone', { run: run(), jobs: [N('cancelled', false)], notes: { 2: NEVER }, pr: pr(), newest: 51099999999 }, 'none'],
    // 19ak-77: since the Electron job left pull requests, a pull request's run lists it skipped.
    ['native never acquired, the Electron job skipped on a pull request: re-run', { run: run(), jobs: [E('skipped', false), N('cancelled', false)], notes: { 2: NEVER }, pr: pr() }, 'rerun-failed'],
    // 19ak-77, the iPhone app (ios.yml): run 51604899652's one job, 2026-12-24, and a newer push's words there.
    ['the iPhone app never acquired (run 51604899652): re-run', { run: PHONE(), jobs: [I('cancelled', false)], notes: { 6: NEVER }, pr: pr() }, 'rerun-failed'],
    ['the iPhone app replaced by a newer push: not ours to re-run', { run: PHONE(), jobs: [I('cancelled', false)], notes: { 6: REPLACED_PHONE }, pr: pr() }, 'none'],
    ['the iPhone app failed its build: its result stands', { run: PHONE(), jobs: [I('failure')], pr: pr() }, 'none'],
    ['the iPhone app\'s third attempt never acquired: stop (MAX_ATTEMPTS)', { run: PHONE({ run_attempt: 3 }), jobs: [I('cancelled', false)], notes: { 6: NEVER }, pr: pr() }, 'none'],
  ];
  for (const [name, input, act, jobId] of cases) {
    const d = decide({ newest: input.run.id, ...input, jobs: input.run.name === 'iPhone app' ? input.jobs : [...input.jobs, ...SKIPPED] });
    check(name, is(d, act, jobId), `${d.act}: ${d.why}`);
  }
  check('the annotation pattern matches GitHub\'s words and not a replaced run\'s', NOT_ACQUIRED.test(NEVER[0]) && !NOT_ACQUIRED.test(REPLACED[0]));
  // The workflow's own cap, so a run that cannot be re-run costs no job, must be this one.
  const yml = readFileSync(new URL('../.github/workflows/macretry.yml', import.meta.url), 'utf8');
  check(`macretry.yml stops where MAX_ATTEMPTS does (run_attempt < ${MAX_ATTEMPTS})`, yml.includes(`run_attempt < ${MAX_ATTEMPTS} }}`));
  // 19ak-77. The first build asked desktop.yml for the branch's newest run whatever
  // workflow the finished run belonged to, so an iPhone app run would have been
  // compared with a Mac app run's id, never equal, and never asked for again: the
  // rule above would pass every case and the workflow would retry nothing.
  const path = newestRunPath(PHONE());
  check('the branch\'s newest run is asked of the finished run\'s own workflow, not desktop.yml',
    path === '/actions/workflows/368420944/runs?event=pull_request&branch=claude%2Fsome-branch&per_page=1', path);
  // Each workflow macretry.yml listens to must be a workflow's `name:` as it is
  // written today: a renamed workflow would be listened for and never heard.
  const listens = [...(yml.match(/^\s+workflows: \[(.*)\]$/m)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const nameOf = (f) => readFileSync(new URL(`../.github/workflows/${f}`, import.meta.url), 'utf8').match(/^name: (.+)$/m)?.[1];
  const want = [nameOf('desktop.yml'), nameOf('ios.yml')];
  check('macretry.yml listens to the Mac app and the iPhone app by their workflows\' names', want.every((n) => n && listens.includes(n)) && listens.length === want.length, `listens to ${listens.join(', ')}; the workflows are ${want.join(', ')}`);
  // 19ak-77: the Electron job leaves pull requests (the owner, 2026-12-23: off
  // Electron), so its `if:` must name a run by hand and nothing else.
  const desktop = readFileSync(new URL('../.github/workflows/desktop.yml', import.meta.url), 'utf8');
  const electronIf = desktop.split(/^  build:\n/m)[1]?.split(/^  \S/m)[0].match(/^    if: (.+)$/m)?.[1] ?? '';
  check('desktop.yml\'s Electron job runs only on a run by hand, never on a pull request', /^\$\{\{ github\.event_name == 'workflow_dispatch' && /.test(electronIf), electronIf.slice(0, 90));
  // 13-electron-off (the owner, 2027-01-01: stop new Electron builds now). What went
  // wrong without it: a release run with both boxes ticked built and published the
  // Electron app beside the native one (desktop-v1.3.4038, the night the owner asked
  // whether Electron could go), and a run with no box built it too. So both Electron
  // jobs ask for the owner's switch, a run that would have built it says that it did
  // not, and the switch is nowhere near the native app's jobs or the promote: a line
  // that shut those with it would stop the show's own app from being released.
  // Each line compares a whole line of the workflow, not a piece of it. A first
  // version asked only that the Electron conditions end with the switch and that the
  // native jobs' conditions do not name it, and a review found six edits it let through:
  // the switch left only in a comment after the condition, an `||` earlier in the
  // condition that lets the job run with the switch off, `needs: build` put on a native
  // job (which shuts it whenever the Electron build is skipped, with no word of the
  // switch in its condition), and a condition folded over several lines, of which
  // only the `>-` was read. So: the two Electron conditions and the notice's are
  // held whole, the notice waits on no job, and the four jobs that must not feel the
  // switch are read in full, comment lines aside, with what each waits on held too.
  const bodyOf = (job) => desktop.split(new RegExp(`^  ${job}:\\n`, 'm'))[1]?.split(/^  \S/m)[0] ?? '';
  const keyOf = (job, key) => bodyOf(job).match(new RegExp(`^    ${key}: (.+)$`, 'm'))?.[1] ?? '';
  const SWITCH_ON = "vars.ELECTRON_BUILDS == 'on'";
  const WOULD_BUILD = "github.event_name == 'workflow_dispatch' && inputs.promote == '' && (inputs.release || !inputs.native_release)";
  const ELECTRON = {
    build: `\${{ ${WOULD_BUILD} && ${SWITCH_ON} }}`,
    release: `\${{ inputs.release && github.ref == 'refs/heads/main' && ${SWITCH_ON} }}`,
  };
  const shut = Object.keys(ELECTRON).filter((j) => keyOf(j, 'if') !== ELECTRON[j]);
  check('desktop.yml\'s Electron jobs (build, release) run only while the owner\'s switch is on: each condition whole, the switch its last clause', shut.length === 0, shut.length ? `not the line expected: ${shut.join(', ')}` : SWITCH_ON);
  const said = keyOf('electron-stopped', 'if');
  check('a run by hand that would have built the Electron app says it did not: the build\'s condition with the switch turned round, waiting on no job',
    said === `\${{ ${WOULD_BUILD} && vars.ELECTRON_BUILDS != 'on' }}` && keyOf('electron-stopped', 'needs') === '', `${said.slice(-60)}${keyOf('electron-stopped', 'needs') ? `, needs ${keyOf('electron-stopped', 'needs')}` : ''}`);
  const WAITS = { native: '', 'native-release': 'native', promote: '', downloads: '[release, native-release, promote]' };
  const touched = Object.keys(WAITS).flatMap((j) => {
    const said = bodyOf(j).split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
    const why = [];
    if (/ELECTRON_BUILDS/.test(said)) why.push('names the switch');
    if (!/^\$\{\{ .+ \}\}$/.test(keyOf(j, 'if'))) why.push('its condition is not one whole line');
    if (keyOf(j, 'needs') !== WAITS[j]) why.push(`waits on ${keyOf(j, 'needs') || 'nothing'}, not ${WAITS[j] || 'nothing'}`);
    return why.length ? [`${j}: ${why.join(', ')}`] : [];
  });
  check('the switch cannot reach the native app\'s jobs, the promote or the downloads: none names it, and each waits on what it did', touched.length === 0, touched.length ? touched.join('; ') : 'four jobs, none names it');
  console.log(fails ? `macretry: ${fails} FAIL` : `macretry: all ${cases.length + 8} ok`);
  process.exitCode = fails ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--selftest')) selftest();
  else {
    const i = process.argv.indexOf('--run');
    const id = i > 0 ? process.argv[i + 1] : '';
    if (!/^\d+$/.test(id || '')) { console.error('usage: node scripts/macretry.mjs --run <run id> | --selftest'); process.exit(2); }
    await live(id, process.argv.includes('--dry'));
  }
}
