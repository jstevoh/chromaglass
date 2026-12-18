// Is the owner's Mac free to take a deploy's Mac shards (PLAN.md 19ah)?
//
// `deploy.yml`'s `mac` job runs this on a push to main (and a run by hand),
// and only when the deploy is about to run the Mac shards. It writes
// `shards=<JSON list>` to $GITHUB_OUTPUT: the shards to run on the owner's
// Mac, a self-hosted runner labelled `owner-mac`, which `checks.yml` sends
// there instead of to GitHub's `macos-15`. Every other answer is `[]`, and the
// shards wait for GitHub's Macs as they always have.
//
// Why a probe at all, and not just `runs-on: owner-mac`: a job asking for a
// self-hosted label waits in the queue until a runner with it comes online,
// for up to a day, and `timeout-minutes` does not count the queue. A Mac that
// is asleep, closed or switched off for a show would hold the deploy, and with
// `cancel-in-progress: false` on the live channel every deploy behind it.
// So the question is asked first, of the repository's runners API, and only a
// runner that is online and idle gets the shards.
//
// The API needs a token that GITHUB_TOKEN cannot be (listing runners is an
// Administration permission): MAC_RUNNER_PROBE, a fine-grained token for this
// repository with Administration: read, kept in the `mac-runner` environment
// that only main can use. No token, a refused one (expired), an API that does
// not answer: each is `[]` with a warning that says which, never a red deploy.
//
// All five shards by default, one after another on the one runner: by the
// fortnight to 2026-10-28 they are about 17 minutes of work each on GitHub's
// Macs and waited a mean 50 for one, so in series on an M4 they finish before
// the GitHub queue would have started them. The repository variable
// OWNER_MAC_SHARDS (a count) sends only the first so many in checks.json's
// order, the rest to GitHub, for when the Mac is wanted for something else.
//
// Busy with the run this one replaces (PLAN.md 50h-9, found 2026-12-07). The
// evening of 2026-12-07 three merges came within an hour, and the last one's
// probe, at 04:04:16Z, read "owner-mac: online, busy · owner-mac-b: online,
// busy" and sent every Mac shard to GitHub's Mac VM. Both runners were busy
// with the shards of the deploy before it (run 47980637156), and that run's
// checks were about to be cancelled by this one's: `checks` sits in the
// `main-checks` concurrency group with cancel-in-progress, but it needs this
// probe, so it joins the group, and cancels the older checks, only after the
// probe has answered. The cancel landed at 04:05:15Z and 04:05:31Z, a minute
// after the probe looked. So on any two merges close together the probe saw
// the Macs busy with work it was itself about to end, and the newest tree, the
// only one whose answer is wanted, went to the slower Macs every time.
//
// So "busy" is asked one question further: busy with what? A runner whose job
// belongs to an older deploy run on main is as good as free, because this
// run's checks will cancel that job before its own shards are given out, and
// the shards queue on the label for the minute that takes.
//
// Since 50h-9d (2026-12-17) the `main-checks` group no longer cancels: the
// older run's suite finishes, and this run's checks wait in the group until it
// has. The answer stays right, for a plainer reason: this run's shards cannot
// be made before the older suite is done, so by the time they ask for the
// label the Mac has finished the older run's shards and is free again. The
// wait is in the group, not in the runner queue, so the watchdog does not
// read it as a stall. Only a job of an
// older deploy.yml run on main counts: the job-started hook refuses every
// other job on these runners, so nothing else can hold them, and if something
// ever did, it reads as busy, as before. The jobs are read with the run's own
// GITHUB_TOKEN (actions: read), since the probe's token reads runners only. If
// the queued shards still found the Mac gone, the watchdog sends them to
// GitHub after 15 minutes, as for any stale answer.
//
//   GH_TOKEN=<token> node scripts/macrunner.mjs        (in CI: the probe)
//   GH_TOKEN=$(gh auth token) node scripts/macrunner.mjs --dry
//                                    (by hand: what a deploy now would do)
//   node scripts/macrunner.mjs --selftest   (the decision, on known answers)

import { readFileSync, appendFileSync } from 'node:fs';
import { ghCurlSync } from './ghapi.mjs';

const LABEL = 'owner-mac';
const repo = process.env.GITHUB_REPOSITORY || 'jstevoh/chromaglass';
const dry = process.argv.includes('--dry');

/**
 * Where the Mac shards go, from what the APIs said. Pure, so the selftest can
 * ask it the night of 2026-12-07 again. `older` is the names of the runners
 * running a job of an older deploy run on main (this run's checks start
 * only after those finish, 50h-9d); null when they could not be read.
 */
function decide({ runners, older, all, raw }) {
  const ours = runners.filter((r) => r.labels.some((l) => l.name === LABEL));
  const lines = ours.map((r) => `runner ${r.name}: ${r.status}${r.busy ? ', busy' : ''}${r.busy && older?.includes(r.name) ? ' (with an older deploy that finishes before this run\'s checks begin)' : ''}`);
  const out = (shards, why) => ({ shards, why, lines });
  if (!ours.length) return out([], `no runner labelled ${LABEL} is registered; shards go to GitHub's Macs`);
  const online = ours.filter((r) => r.status === 'online');
  const idle = online.filter((r) => !r.busy);
  const freeing = online.filter((r) => r.busy && older?.includes(r.name));
  const free = [...idle, ...freeing];
  if (!free.length) return out([], `the owner's Mac is ${online.length ? 'busy' : 'offline or asleep'}; shards go to GitHub's Macs`);
  const count = raw ? Number(raw) : all.length;
  if (!Number.isInteger(count) || count < 0) return out([], `OWNER_MAC_SHARDS is "${raw}", not a count; shards go to GitHub's Macs`);
  const how = idle.length ? 'online and idle' : 'online, finishing an older deploy before this run\'s checks begin';
  return out(all.slice(0, count), `the owner's Mac is ${how} (${free.map((r) => r.name).join(', ')}): ${Math.min(count, all.length)} of ${all.length} shards run there`);
}

/**
 * The runners running a job of a deploy.yml run on main older than this one,
 * read with the run's own token. null when there is no run or no token (by
 * hand, or a read refused), so a busy runner stays busy.
 */
/**
 * Which older deploy runs to read the jobs of: every run on main older than
 * this one that has not completed. Not the API's `status=in_progress` filter,
 * which is what the first version asked (50h-9c, 2026-12-08): a run with one
 * job queued reads `queued` as a whole even while its other jobs run, and a
 * deploy whose five Mac shards share two runners always has one queued. So
 * at 07:06:20Z the probe of run 48007055085 found no older run in progress,
 * while run 48004139261 held owner-mac and owner-mac-b (cancelled at 07:06:41Z)
 * with three of its shards queued, and the run's own status read `queued`.
 */
function olderUnfinished(runs, run) {
  return runs.filter((r) => r.id < run && r.status !== 'completed').map((r) => r.id);
}

function olderDeployRunners() {
  const run = Number(process.env.GITHUB_RUN_ID);
  const token = process.env.RUN_TOKEN;
  if (!run || !token) return null;
  const probe = process.env.GH_TOKEN;
  process.env.GH_TOKEN = token;
  try {
    const api = `https://api.github.com/repos/${repo}/actions`;
    const runs = JSON.parse(ghCurlSync(`${api}/workflows/deploy.yml/runs?branch=main&per_page=20`)).workflow_runs;
    const names = [];
    for (const id of olderUnfinished(runs, run)) {
      const jobs = JSON.parse(ghCurlSync(`${api}/runs/${id}/jobs?filter=latest&per_page=100`)).jobs;
      for (const j of jobs) if (j.status === 'in_progress' && j.runner_name) names.push(j.runner_name);
    }
    return names;
  } catch (e) {
    console.log(`the older deploys' jobs could not be read (${String(e.message).split('\n')[0]}); a busy runner counts as busy`);
    return null;
  } finally {
    process.env.GH_TOKEN = probe;
  }
}

function selftest() {
  const all = ['open', 'tools', 'show', 'plate', 'fifth'];
  const mac = (name, status, busy) => ({ name, status, busy, labels: [{ name: 'self-hosted' }, { name: LABEL }] });
  const night = [mac('owner-mac', 'online', true), mac('owner-mac-2', 'offline', false), mac('owner-mac-b', 'online', true)];
  const cases = [
    // The probe of run 47982992034 at 04:04:16Z, 2026-12-07 (Pacific evening):
    // both Macs running run 47980637156's open and fifth, which then this run
    // cancelled, and since 50h-9d lets finish before its own checks begin.
    ['busy with the deploy this run replaces', { runners: night, older: ['owner-mac', 'owner-mac-b', 'GitHub Actions 1000060575'] }, all],
    // The control: the same runners with nothing known about their jobs (the
    // probe before this change), and with the jobs of something else.
    ['busy, jobs unknown', { runners: night, older: null }, []],
    ['busy with jobs of no older deploy', { runners: night, older: ['GitHub Actions 1000060575'] }, []],
    ['one idle, one busy with something else', { runners: [mac('owner-mac', 'online', false), mac('owner-mac-b', 'online', true)], older: [] }, all],
    ['offline, even if an older run names it', { runners: [mac('owner-mac', 'offline', false)], older: ['owner-mac'] }, []],
    ['no runner with the label', { runners: [{ name: 'x', status: 'online', busy: false, labels: [{ name: 'other' }] }], older: [] }, []],
    ['OWNER_MAC_SHARDS 2', { runners: night, older: ['owner-mac'], raw: '2' }, ['open', 'tools']],
    ['OWNER_MAC_SHARDS not a count', { runners: night, older: ['owner-mac'], raw: 'all' }, []],
  ];
  // Which runs are read (50h-9c): the deploys on main at 07:06:20Z on
  // 2026-12-08, as the API listed them, from the probe of run 48007055085.
  const listed = [
    { id: 48007055085, status: 'queued' }, // this run
    { id: 48004139261, status: 'queued' }, // two shards running on the Macs, three queued
    { id: 48002579507, status: 'completed' },
    { id: 47982992034, status: 'completed' },
  ];
  const wantRuns = [48004139261];
  const gotRuns = olderUnfinished(listed, 48007055085);
  const okRuns = JSON.stringify(gotRuns) === JSON.stringify(wantRuns);
  console.log(`${okRuns ? 'ok  ' : 'FAIL'} the older deploy reads queued while its shards run: reads ${JSON.stringify(gotRuns)}`);
  // The control: the first version's filter finds nothing in progress there.
  const firstVersion = listed.filter((r) => r.id < 48007055085 && r.status === 'in_progress').map((r) => r.id);
  console.log(`${firstVersion.length === 0 ? 'ok  ' : 'FAIL'} control: status=in_progress finds ${JSON.stringify(firstVersion)} at that moment`);
  let bad = (okRuns ? 0 : 1) + (firstVersion.length === 0 ? 0 : 1);
  for (const [name, input, want] of cases) {
    const got = decide({ all, raw: '', ...input });
    const ok = JSON.stringify(got.shards) === JSON.stringify(want);
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${JSON.stringify(got.shards)} (${got.why})`);
  }
  const n = cases.length + 2;
  console.log(bad ? `FAIL macrunner: ${bad} of ${n} wrong` : `ok macrunner: ${n} of ${n}`);
  process.exit(bad ? 1 : 0);
}

if (process.argv.includes('--selftest')) selftest();

const answer = (shards, why, level = 'notice') => {
  const json = JSON.stringify(shards);
  console.log(`${process.env.GITHUB_ACTIONS ? `::${level} title=The owner's Mac::` : ''}${why}`);
  console.log(`shards on the owner's Mac: ${json}`);
  if (process.env.GITHUB_OUTPUT && !dry) appendFileSync(process.env.GITHUB_OUTPUT, `shards=${json}\n`);
  process.exit(0);
};

const all = JSON.parse(readFileSync(new URL('./checks.json', import.meta.url), 'utf8')).shards?.mac;
if (!Array.isArray(all) || !all.length) answer([], 'checks.json lists no Mac shards', 'warning');

if (!process.env.GH_TOKEN) answer([], 'no MAC_RUNNER_PROBE token in the mac-runner environment, so the shards go to GitHub\'s Macs (docs/mac-runner.md says how to make one)', 'warning');

let runners;
try {
  runners = JSON.parse(ghCurlSync(`https://api.github.com/repos/${repo}/actions/runners?per_page=100`)).runners;
} catch (e) {
  // ghapi.mjs has already taken any token out of the message.
  answer([], `the runners API did not answer (${String(e.message).split('\n')[0]}); an expired or refused MAC_RUNNER_PROBE reads this way. Shards go to GitHub's Macs`, 'warning');
}
// Only worth the two reads when every runner of ours is busy.
const ours = runners.filter((r) => r.labels.some((l) => l.name === LABEL));
const older = ours.some((r) => r.status === 'online' && !r.busy) ? [] : olderDeployRunners();
const d = decide({ runners, older, all, raw: process.env.MAC_SHARDS?.trim() });
for (const l of d.lines) console.log(l);
answer(d.shards, d.why, /not a count/.test(d.why) ? 'warning' : 'notice');
