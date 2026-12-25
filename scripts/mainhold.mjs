// Main held red: while the same check is red on two of main's check runs in a row, main
// is held, and `npm run mainhold` says so and names the check (PLAN.md 19am).
// The hold is advisory (19am-2): since 2026-11-22 a PR green on its own checks
// merges past it. It is a fact to read before a merge (the ship skill and
// docs/handoff.md's merge step do), and since 19ak-77 no longer a mark on every
// pull request ("The mark on pull requests", below).
//
// What was reported. The owner's rule since 2026-11-01 says that when the same
// check is red on two deploys in a row, nothing merges but the fix until a
// deploy is green. It was a rule for whoever read it. On 2026-11-08 the fifth
// Mac shard was red on deploys 699 and 701 (700 between them was cancelled),
// the open shard on 685 and 699, and 16 of that day's 34 merges landed while
// main's last deploy was red. Each merge on a red main starts another deploy
// that runs the same red check, which is the Mac time the fix's own run then
// queues behind, and each one is a commit the fix has to be bisected against.
// The owner adopted making it mechanical (2026-11-09 13:12Z).
//
// The rule, per check. "A check" is a job of the deploy: a Mac shard
// (`Checks / WebGPU (macOS) · fifth`), a Measure part, the build. Not the two
// summary jobs (`Checks / WebGPU (macOS)`, `Checks / Measure`), which are red
// whenever any shard is and would make two different shards look like one
// check, and not the runner's plumbing (the owner's-Mac probe, the watchdog),
// which checks nothing about main. For each check, walk main's deploys newest
// first and take the deploys that ran it: green or red on that check. Main is
// held when some check's newest two results are both red, and lifted the
// first time that check runs green.
//
// Why per check and not per deploy. The first draft read a deploy's own
// conclusion, and its review found the hole: three kinds of deploy finish
// green without running the red check at all. A docs-only merge publishes
// nothing and runs no check; a "disjoint" one runs Measure and no Mac shard;
// and a deploy whose own failing job stopped the shards from starting is red
// on something else. Counting those as "a deploy between the two reds" would
// let one docs merge lift a hold the fix never touched. So a deploy that did
// not run a check is not a result for that check, the same as a cancelled
// deploy (cancelled by the next push, as 31 of the last 40 were, or by the
// watchdog's hand-back to GitHub's Macs), which is left out entirely.
//
// One kind of deploy runs no check and still counts green for all of them:
// one whose `Already checked on its PR` job found that its PR's `Checks` run
// passed on exactly this tree (`scripts/deploygate.sh`), so it skipped Checks
// and built. That tree passed every check, on the PR. Without this a fix
// merged with main in its head (as the ship skill asks) would never lift the
// hold, since its deploy re-runs nothing.
//
// A deploy being re-run (by its failed jobs, or all of them) is in progress
// again and its jobs are queued; for those, the attempt before it holds the
// result, so a re-run of a red deploy keeps the hold until it finishes. A
// first attempt still running is not counted yet: it may be cancelled.
//
// The mark on pull requests, and why it came off (19ak-77). From 2026-11-09
// `hold.yml` (now the hold job in `status.yml`) posted the hold as a commit status, `Main not held red`, on every
// open PR: red on all of them while main was held, but for the one labelled
// `fixes-main`. It was posted from its own workflow and not from a step in
// `checks.yml` because main turns red after a PR's `Checks` run has passed,
// and the hold had to reach PRs that were already green. It never refused a
// merge (the owner kept it out of the required checks, 19am-2). What it did
// do, once every Mac shard was red on every full deploy (the standing Mac
// reds, from 2026-12-19), was put a red cross on every open PR for five days,
// whatever the PR changed, beside whatever the PR's own checks said. On
// 2026-12-24 the owner asked why pull request runs fail all the time; this
// was the one cause on all of them, and the owner chose to take the mark off
// pull requests.
//
// So nothing posts a red status now, and the job no longer runs on a pull
// request. A status cannot be deleted, only answered by a newer one of the
// same name, so `--post` reads every open PR (one GraphQL query: each head and
// the mark it carries) and posts a green `Main not held red` on each head that
// still carries the red one, saying where the hold is read now. Once those are
// answered a run posts nothing. It ran after each deploy on main until
// 2026-12-25; by then no open PR carried a red mark, so it runs by hand now
// (`status.yml`, the hold job). A PR whose branch still has the old `hold.yml`
// checks out main's copy of this script, which clears and never marks.
//
// Usage:
//   node scripts/mainhold.mjs               the hold now (needs GITHUB_TOKEN)
//   node scripts/mainhold.mjs --history 40  the hold after each of the last 40 deploys
//   node scripts/mainhold.mjs --runs f.json the same, from a saved list of runs
//   node scripts/mainhold.mjs --post        answer the red mark left on open PRs, then
//                                           print the hold (status.yml)
//   node scripts/mainhold.mjs --self-test   the rule against fixed histories,
//                                           11-08's among them (Measure, logic)

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const CONTEXT = 'Main not held red';
const GATE = 'Already checked on its PR';
const BUILD = 'Build and deploy';

// Jobs whose red is not a check of main's code of its own (see above).
const NOT_A_CHECK = new Set(['Checks / WebGPU (macOS)', 'Checks / Measure', "Is the owner's Mac free", 'Watchdog', GATE]);
const PASS = new Set(['success']);
const FAIL = new Set(['failure', 'timed_out']);

// A run: { number, conclusion, jobs: { name: conclusion } }, newest first.
// `verified`: the deploy gate skipped Checks because the PR passed this tree.
export const verified = (run) => run.jobs[GATE] === 'success' && run.jobs[BUILD] === 'success'
  && !Object.entries(run.jobs).some(([n, c]) => n.startsWith('Checks / ') && (PASS.has(c) || FAIL.has(c)));

export function holdFrom(runs) {
  const counted = runs.filter((r) => r.conclusion !== 'cancelled' && r.conclusion !== null && r.conclusion !== undefined);
  const names = new Set();
  for (const r of counted) for (const n of Object.keys(r.jobs)) if (!NOT_A_CHECK.has(n)) names.add(n);
  const same = [];
  let last, before;
  for (const name of names) {
    const results = [];
    for (const r of counted) {
      const c = verified(r) ? 'success' : r.jobs[name];
      if (PASS.has(c) || FAIL.has(c)) results.push({ r, red: FAIL.has(c) });
      if (results.length === 2) break;
    }
    if (results.length === 2 && results[0].red && results[1].red) {
      same.push(name);
      if (!last || results[0].r.number > last.number) [last, before] = [results[0].r, results[1].r];
    }
  }
  return { held: same.length > 0, same: same.sort(), last, before, newest: counted[0] };
}

const short = (n) => n.replace(/^Checks \/ /, '');

// What answers a red mark left on a PR's head ("The mark on pull requests",
// above). GitHub cuts a description at 140 characters. It is the same on every
// PR and names no deploy, so a head answered once is never posted on again.
export const CLEARED = { state: 'success', description: 'The main hold no longer marks pull requests; `npm run mainhold` says whether main is held' };

// The open PRs whose head still carries the red mark. `error` is taken with
// `failure`: this script never posted one, but either is a red cross on the
// PR. A head with no mark at all is left alone: it was pushed after the last
// red post, or will be green by its own checks, and a status nobody needs is
// one more line on every PR.
export const stillMarked = (prs) => prs.filter((p) => p.state === 'failure' || p.state === 'error');

// `send` is `api` except in the self-test. Returns the PRs it answered.
export async function clearMarks(prs, send) {
  const marked = stillMarked(prs);
  for (const p of marked) {
    await send(`statuses/${p.sha}`, { method: 'POST', body: JSON.stringify({ ...CLEARED, context: CONTEXT, target_url: `https://github.com/${REPO}/blob/main/scripts/mainhold.mjs` }) });
  }
  return marked;
}

// --- GitHub ---------------------------------------------------------------

const REPO = process.env.GITHUB_REPOSITORY || 'jstevoh/chromaglass';

// GitHub's API answers a 502 or 503 now and then and the next try is fine; 11-12
// it did on `actions/runs/<id>/jobs` twice running, `call()` threw on the first,
// and the run posted no status on any PR, so every PR sat with no "Main not held
// red" at all (a missing status is not a pass, see above). Retry what is the
// server's or the network's fault and nothing else: a 5xx, or a fetch that threw
// before it got an answer. A 4xx is ours (a bad token, a missing run) and a
// second try would say the same, and a rate limit (403/429) needs a wait longer
// than this script should hold the one queued run for. Every call here is safe to
// repeat: the GETs and the GraphQL read change nothing, and a status posted twice
// with the same state is one more line in the PR's history and no more.
export const RETRY_WAITS = [2000, 6000, 18000]; // ms before the 2nd, 3rd and 4th try
const sleeper = (ms) => new Promise((r) => setTimeout(r, ms));
export async function fetchRetrying(doFetch, url, init, sleep = sleeper) {
  for (let i = 0; ; i++) {
    let res;
    try {
      res = await doFetch(url, init);
    } catch (e) {
      if (i >= RETRY_WAITS.length) throw new Error(`${init.method ?? 'GET'} ${url}: ${e.message} (after ${i + 1} tries)`);
      console.error(`mainhold: ${init.method ?? 'GET'} ${url}: ${e.message}; trying again in ${RETRY_WAITS[i] / 1000}s`);
      await sleep(RETRY_WAITS[i]);
      continue;
    }
    if (res.status >= 500 && i < RETRY_WAITS.length) {
      console.error(`mainhold: ${init.method ?? 'GET'} ${url}: HTTP ${res.status}; trying again in ${RETRY_WAITS[i] / 1000}s`);
      await sleep(RETRY_WAITS[i]);
      continue;
    }
    return res;
  }
}

// `doFetch` is `fetch` except in the self-test.
export async function call(url, init = {}, doFetch = fetch) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error('needs GITHUB_TOKEN (or --runs <file> to read a saved list)');
  const res = await fetchRetrying(doFetch, url, {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'chromaglass-mainhold',
      ...(init.body ? { 'content-type': 'application/json' } : {}),
    },
  });
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${url}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res.json();
}
const api = (path, init) => call(`https://api.github.com/repos/${REPO}/${path}`, init);

const jobMap = (jobs) => Object.fromEntries(jobs.map((j) => [j.name, j.conclusion]));

// Main's runs of its checks, newest first, with their jobs. They were jobs of
// the deploy until 2026-12-25 and are mainchecks.yml's now, one run per batch
// of merges, so that is the workflow read; "deploy" in this file means such a
// run. deploy.yml must not be read as well: it still has the gate and the
// build and no check, which is what `verified` takes for "its PR passed this
// tree", so every merge would count green for every check and lift the hold.
// `enough(runs)` says when to
// stop reading: for the hold now, when every check red at its newest result
// has a second result or ten finished deploys have been read.
//
// A deploy whose jobs still cannot be read after `call()`'s retries is left out
// with a line saying which, as a cancelled one is: the verdict is then read from
// the deploys that could be, and the run posts. The other way, throwing, left
// every PR without a status for as long as GitHub stayed down on that one URL,
// and a missing status is the worse of the two. What is left out is never
// counted green: no deploy is invented, so the rule in `holdFrom` is untouched,
// and a hold keeps standing unless the unread deploy was the red one (the next
// run of this script, on the next event, reads it again).
// `get` is `api` except in the self-test.
async function deploys(enough, most = 400, get = api) {
  const out = [];
  for (let page = 1; out.length < most; page++) {
    const { workflow_runs: runs } = await get(`actions/workflows/mainchecks.yml/runs?branch=main&per_page=100&page=${page}`);
    for (const r of runs) {
      const run = { number: r.run_number, conclusion: r.status === 'completed' ? r.conclusion : null, url: r.html_url, jobs: {} };
      if (run.conclusion !== 'cancelled' && (run.conclusion !== null || r.run_attempt > 1)) {
        try {
          run.jobs = jobMap((await get(`actions/runs/${r.id}/jobs?filter=latest&per_page=100`)).jobs);
          if (run.conclusion === null) {
            // A re-run in progress: its queued jobs keep the attempt before's result.
            const prior = await get(`actions/runs/${r.id}/attempts/${r.run_attempt - 1}`);
            const was = jobMap((await get(`actions/runs/${r.id}/attempts/${r.run_attempt - 1}/jobs?per_page=100`)).jobs);
            for (const [n, c] of Object.entries(was)) if (!PASS.has(run.jobs[n]) && !FAIL.has(run.jobs[n])) run.jobs[n] = c;
            run.conclusion = prior.conclusion === 'cancelled' ? 'cancelled' : 'rerunning';
          }
        } catch (e) {
          console.error(`mainhold: leaving deploy ${run.number} out, its jobs could not be read: ${e.message}`);
          continue;
        }
      }
      out.push(run);
      if (enough(out)) return out;
    }
    if (runs.length < 100) return out;
  }
  return out;
}
// A deploy that gave every check a result: it ran the Mac shards (and so
// Measure before them), or its PR passed this exact tree.
const ranAll = (r) => verified(r) || Object.entries(r.jobs).some(([n, c]) => n.startsWith('Checks / WebGPU (macOS) · ') && (PASS.has(c) || FAIL.has(c)));
// Reading stops when the verdict cannot change with older deploys: main is
// held (the newest two results of a check are already read), or a deploy
// that ran every check has been read and each check red at its newest result
// has its second result. Twenty-five finished deploys at most.
export const enoughNow = (runs) => {
  const done = runs.filter((r) => r.conclusion && r.conclusion !== 'cancelled');
  if (done.length >= 25 || holdFrom(runs).held) return true;
  if (!done.some(ranAll)) return false;
  for (const r of done) {
    if (verified(r)) continue;
    for (const [n, c] of Object.entries(r.jobs)) {
      if (NOT_A_CHECK.has(n) || !FAIL.has(c)) continue;
      const newest = done.find((x) => verified(x) || PASS.has(x.jobs[n]) || FAIL.has(x.jobs[n]));
      if (newest === r) return false;
    }
  }
  return true;
};

// One GraphQL query a page: every open PR on main, its head, and the mark on
// that head as it stands (null when the head has none, or when the PR's last
// commit is not its head). The self-test runs it against a stand-in that
// answers only what the query asks for. `doCall` is `call` except there.
export const OPEN_PRS_QUERY = `query($owner:String!,$name:String!,$after:String){repository(owner:$owner,name:$name){pullRequests(states:OPEN,baseRefName:"main",first:100,after:$after){pageInfo{hasNextPage endCursor}nodes{number headRefOid commits(last:1){nodes{commit{oid status{context(name:${JSON.stringify(CONTEXT)}){state description}}}}}}}}}`;
export async function openPRs(doCall = call) {
  const [owner, name] = REPO.split('/');
  const out = [];
  let after = null;
  for (;;) {
    const res = await doCall('https://api.github.com/graphql', { method: 'POST', body: JSON.stringify({ query: OPEN_PRS_QUERY, variables: { owner, name, after } }) });
    if (res.errors) throw new Error(`graphql: ${JSON.stringify(res.errors).slice(0, 200)}`);
    const prs = res.data.repository.pullRequests;
    for (const p of prs.nodes) {
      const now = p.commits.nodes[0]?.commit;
      const s = now?.oid === p.headRefOid ? now.status?.context : null;
      out.push({ number: p.number, sha: p.headRefOid, state: s?.state?.toLowerCase() ?? null, description: s?.description ?? null });
    }
    if (!prs.pageInfo.hasNextPage) return out;
    after = prs.pageInfo.endCursor;
  }
}

// The marks first, the hold after: if main's deploys cannot be read (GitHub
// down on that URL past the retries), the PRs are answered all the same.
async function post() {
  const prs = await openPRs();
  const cleared = await clearMarks(prs, api);
  for (const p of cleared) console.log(`#${p.number} ${p.sha.slice(0, 7)} was ${p.state} (${p.description}); answered green`);
  console.log(`${cleared.length} of ${prs.length} open PRs still carried the red mark${cleared.length ? ' and were answered' : ''}`);
  console.log(describe(holdFrom(await deploys(enoughNow))));
}

// A saved list: { number, conclusion, jobs }, or a lookup's own shape with
// only the failed jobs (`failed_jobs`), whose other jobs are then unknown.
const fromFile = (f) => JSON.parse(fs.readFileSync(f, 'utf8')).map((r) => ({
  number: r.number ?? r.run_number, conclusion: r.conclusion, url: r.url ?? r.html_url,
  jobs: r.jobs ?? Object.fromEntries((r.failed_jobs ?? []).map((n) => [n, 'failure'])),
}));

function describe(hold) {
  if (!hold.held) return `not held${hold.newest ? ` (newest counted deploy ${hold.newest.number}: ${hold.newest.conclusion})` : ''}`;
  return `HELD: ${hold.same.map(short).join(', ')} red on deploys ${hold.before.number} and ${hold.last.number}; the fix for it goes first`;
}

function history(runs) {
  // The hold as it stood when each run finished: the rule over that run and
  // everything older. Cancelled runs change nothing and print as such.
  let held = 0;
  for (let i = 0; i < runs.length; i++) {
    const r = runs[i];
    const h = holdFrom(runs.slice(i));
    if (h.held && r.conclusion !== 'cancelled') held++;
    const red = Object.entries(r.jobs).filter(([n, c]) => FAIL.has(c) && !NOT_A_CHECK.has(n)).map(([n]) => short(n)).join(', ');
    const kind = verified(r) ? 'checked on its PR' : red;
    console.log(`${String(r.number).padStart(5)}  ${(r.conclusion ?? '?').padEnd(9)}  ${kind.padEnd(40)}  ${r.conclusion === 'cancelled' ? '(left out)' : describe(h)}`);
  }
  console.log(`\nheld after ${held} of the ${runs.filter((r) => r.conclusion !== 'cancelled').length} deploys that finished`);
}

// --- self-test ------------------------------------------------------------

async function selfTest() {
  let failed = 0;
  const check = (ok, what, detail = '') => {
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`);
    if (!ok) failed++;
  };
  const SHARDS = ['open', 'show', 'plate', 'tools', 'fifth'];
  const W = (s) => `Checks / WebGPU (macOS) · ${s}`;
  // A deploy that ran every shard and built when they were all green.
  const full = (number, ...redShards) => {
    const jobs = { [GATE]: 'success', 'Checks / Compiles, before the Mac': 'success', 'Checks / Measure · logic': 'success', 'Checks / Measure': 'success', Watchdog: 'skipped' };
    for (const s of SHARDS) jobs[W(s)] = redShards.includes(s) ? 'failure' : 'success';
    jobs['Checks / WebGPU (macOS)'] = redShards.length ? 'failure' : 'success';
    jobs[BUILD] = redShards.length ? 'skipped' : 'success';
    return { number, conclusion: redShards.length ? 'failure' : 'success', jobs };
  };
  const red = full;
  const green = (n) => full(n);
  const off = (number) => ({ number, conclusion: 'cancelled', jobs: {} });
  // The gate found the PR's run on this tree: Checks skipped, built.
  const onItsPR = (number) => ({ number, conclusion: 'success', jobs: { [GATE]: 'success', 'Checks / WebGPU (macOS) · ${{ matrix.shard }}': 'skipped', [BUILD]: 'success' } });
  // A docs-only merge: the gate said `nothing`, no check and no build ran.
  const docs = (number) => ({ number, conclusion: 'success', jobs: { [GATE]: 'success', 'Checks / WebGPU (macOS) · ${{ matrix.shard }}': 'skipped', [BUILD]: 'skipped' } });
  // Measure ran, the Mac shards did not (`disjoint`).
  const disjoint = (number) => ({ number, conclusion: 'success', jobs: { [GATE]: 'success', 'Checks / Measure · logic': 'success', 'Checks / WebGPU (macOS) · ${{ matrix.shard }}': 'skipped', [BUILD]: 'success' } });
  // Red on the typecheck, so the Mac shards never started.
  const noMac = (number) => ({ number, conclusion: 'failure', jobs: { [GATE]: 'success', 'Checks / Compiles, before the Mac': 'failure', [W('fifth')]: 'skipped', [BUILD]: 'skipped' } });

  // 2026-11-08 to 11-09, main's deploys 699 to 738 with their jobs as the API
  // listed them (scripts/mainhold-deploys.json; newest first). 699 had logic,
  // fifth and open red; 701 fifth alone; 700, 702 and 703 were cancelled.
  const real = fromFile(new URL('./mainhold-deploys.json', import.meta.url));
  const after = (n) => holdFrom(real.slice(real.findIndex((r) => r.number === n)));
  check(real.length === 40 && real[0].number === 738 && real.at(-1).number === 699, 'the saved deploys are 738 down to 699', `${real.length} runs`);
  check(!after(699).held, 'one red deploy alone holds nothing', describe(after(699)));
  const h701 = after(701);
  check(h701.held && h701.same.join() === W('fifth'), '11-08: fifth red on 699 and 701, 700 cancelled between, holds main on fifth alone', describe(h701));
  check(after(703).held, 'cancelled deploys after it (702, 703) keep the hold', describe(after(703)));
  const lifted = real.filter((r, i) => r.conclusion !== 'cancelled' && holdFrom(real.slice(i)).held).map((r) => r.number);
  check(lifted.join() === '701', 'of the 40, held after 701 alone, lifted by the next deploy that finished', lifted.join() || 'none');
  check(!holdFrom(real).held, 'main today is not held');

  check(!holdFrom([red(2, 'open'), red(1, 'fifth')]).held, 'two different shards red are not the same check, though both turn the WebGPU summary red');
  check(!holdFrom([{ number: 2, conclusion: 'failure', jobs: { Watchdog: 'failure' } }, { number: 1, conclusion: 'failure', jobs: { Watchdog: 'failure' } }]).held, "the runner's plumbing red twice is not a check");
  check(!holdFrom([red(3, 'open'), green(2), red(1, 'open')]).held, 'a deploy that ran the check green between two reds breaks the run');
  check(holdFrom([red(3, 'open'), off(2), red(1, 'open', 'show')]).held, 'a cancelled deploy between two reds does not');
  check(holdFrom([red(3, 'fifth'), docs(2), red(1, 'fifth')]).held, 'nor does a docs-only deploy that ran no check');
  check(holdFrom([red(3, 'fifth'), disjoint(2), red(1, 'fifth')]).held, 'nor one that ran Measure and no Mac shard');
  check(holdFrom([red(3, 'fifth'), noMac(2), red(1, 'fifth')]).held, 'nor a red deploy whose shards never started');
  check(holdFrom([docs(4), red(3, 'fifth'), red(2, 'fifth')]).held, 'a docs-only deploy after two reds does not lift the hold');
  check(!holdFrom([onItsPR(4), red(3, 'fifth'), red(2, 'fifth')]).held, 'a deploy whose PR passed this exact tree lifts it');
  check(holdFrom([red(4, 'plate'), onItsPR(3), red(2, 'plate')]).held === false, 'and breaks a run like any green');
  check(holdFrom([{ ...red(2, 'plate'), conclusion: 'timed_out', jobs: { ...red(2).jobs, [W('plate')]: 'timed_out' } }, red(1, 'plate')]).held, 'a job that timed out counts as red');
  check(holdFrom([{ number: 3, conclusion: 'startup_failure', jobs: {} }, red(2, 'open'), red(1, 'open')]).held, 'a run that never started neither breaks nor makes a run');
  check(holdFrom([{ number: 3, conclusion: null, jobs: {} }, red(2, 'open'), red(1, 'open')]).held, 'a first attempt still running changes nothing yet');
  const rerun = { number: 3, conclusion: 'rerunning', jobs: { ...red(3, 'open').jobs } };
  check(holdFrom([rerun, red(2, 'open')]).held, "a re-run in progress keeps its attempt's red until it finishes");
  check(!holdFrom([]).held && !holdFrom([red(1, 'open')]).held, 'no history, or one deploy, holds nothing');
  const build = (n) => ({ number: n, conclusion: 'failure', jobs: { ...green(n).jobs, [BUILD]: 'failure' } });
  check(holdFrom([build(2), build(1)]).held, 'the build failing twice holds main like any check');

  // Reading the API stops early (enoughNow); the verdict on the prefix it
  // stops at must be the verdict on everything.
  const stopAt = (runs) => { for (let k = 1; k <= runs.length; k++) if (enoughNow(runs.slice(0, k))) return k; return runs.length; };
  const wrong = real.map((r, i) => real.slice(i)).filter((runs) => holdFrom(runs.slice(0, stopAt(runs))).held !== holdFrom(runs).held).map((runs) => runs[0].number);
  check(wrong.length === 0, 'reading stops early without changing the verdict, from each of the 40', wrong.join() || `stopped after ${stopAt(real)} runs from 738`);
  const late = [docs(6), docs(5), docs(4), red(3, 'fifth'), red(2, 'fifth'), green(1)];
  check(holdFrom(late.slice(0, stopAt(late))).held, 'and does not stop on docs-only deploys before the reds behind them', `stopped after ${stopAt(late)}`);
  check(!enoughNow([docs(2), docs(1)]), 'two docs-only deploys are not enough to say main is clear');

  // The mark on pull requests (19ak-77): nothing posts a red one, and the red
  // ones left on open PRs are answered green. First the workflow: a
  // `pull_request` run of the job was what marked a PR as it was pushed, and
  // the job now shares status.yml with jobs that do run on one, so its own
  // `if:` is what keeps it off them.
  const statusYml = fs.readFileSync(new URL('../.github/workflows/status.yml', import.meta.url), 'utf8');
  const holdJob = statusYml.split(/^  hold:\n/m)[1]?.split(/^  \S/m)[0] ?? '';
  const when = holdJob.match(/^ {4}if: (.*)$/m)?.[1] ?? 'none';
  check(when === "github.event_name == 'workflow_dispatch'", "status.yml's hold job runs by hand only, never on a pull request", when);

  // Then the read. A cloud session cannot send GraphQL to GitHub (its proxy
  // refuses it), so the query is proved here against a stand-in that answers
  // as GraphQL does: only the fields the query asks for, from a full record of
  // seven open PRs over two pages. A query that stops asking for the status,
  // misnames a field the reading uses or never asks for the second page leaves
  // a red PR unanswered, which is what the lines below would then say. What it
  // cannot prove is that GitHub's schema has these names: they are the ones
  // this script has read on every run since 2026-11-09, less the labels.
  const selection = (q) => {
    const toks = q.replace(/\([^()]*\)/g, '').match(/[{}]|[A-Za-z_]\w*/g);
    let i = 0;
    const set = () => {
      const out = {};
      for (let last = null; i < toks.length; i++) {
        if (toks[i] === '{') { i++; out[last] = set(); } else if (toks[i] === '}') return out; else out[(last = toks[i])] = true;
      }
      return out;
    };
    return set();
  };
  const pick = (v, sel) => {
    if (Array.isArray(v)) return v.map((x) => pick(x, sel));
    if (v === null || v === undefined) return null;
    if (sel === true) { if (typeof v === 'object') throw new Error('a field with fields of its own was asked for bare'); return v; }
    if (typeof v !== 'object') throw new Error('fields were asked of a plain value');
    return Object.fromEntries(Object.keys(sel).map((k) => { if (!(k in v)) throw new Error(`no field ${k}`); return [k, pick(v[k], sel[k])]; }));
  };
  const pr = (number, state, o = {}) => ({
    number, headRefOid: `head${number}`, title: 'not asked for', labels: { nodes: [] },
    commits: { nodes: [{ commit: { oid: o.oid ?? `head${number}`, status: o.noStatus ? null : { state: 'FAILURE', context: state ? { state, description: `was ${state}`, targetUrl: 'x' } : null } } }] },
  });
  const pages = {
    null: { pageInfo: { hasNextPage: true, endCursor: 'c1' }, nodes: [pr(1, 'FAILURE'), pr(2, 'SUCCESS'), pr(3, null, { noStatus: true }), pr(4, null)] },
    c1: { pageInfo: { hasNextPage: false, endCursor: 'c2' }, nodes: [pr(5, 'ERROR'), pr(6, 'FAILURE'), pr(7, 'FAILURE', { oid: 'older' })] },
  };
  const asked = [];
  const github = async (url, init) => {
    const { query, variables } = JSON.parse(init.body);
    asked.push(`${url} ${init.method} ${variables.owner}/${variables.name} ${variables.after}`);
    try {
      return { data: pick({ repository: { pullRequests: pages[variables.after] } }, selection(query).query) };
    } catch (e) {
      return { errors: [{ message: e.message }] };
    }
  };
  const depth = [...OPEN_PRS_QUERY].reduce((d, c) => (d < 0 ? d : c === '{' ? d + 1 : c === '}' ? d - 1 : d), 0);
  check(depth === 0, 'the open-PR query closes every brace it opens', `${depth} left open`);
  check(OPEN_PRS_QUERY.includes('context(name:"Main not held red")'), 'and asks each head for the status by its name');
  const read = await openPRs(github).catch((e) => e.message);
  const seen = Array.isArray(read) ? read.map((p) => `${p.number}:${p.sha}:${p.state}`).join(' ') : read;
  check(seen === '1:head1:failure 2:head2:success 3:head3:null 4:head4:null 5:head5:error 6:head6:failure 7:head7:null', 'it reads every open PR over both pages, each head with the mark it carries now', seen);
  check(asked.join(' | ') === `https://api.github.com/graphql POST ${REPO} null | https://api.github.com/graphql POST ${REPO} c1`, 'asking once per page, the second from where the first ended', asked.join(' | '));
  const refused = await openPRs(async () => ({ errors: [{ message: 'Field x does not exist' }] })).catch((e) => e.message);
  check(typeof refused === 'string' && refused.includes('does not exist'), 'a query GitHub refuses stops the run with what it said, not with nothing to clear', String(refused).slice(0, 80));

  // Then the answer: green on the heads that carry the red mark and on no other.
  const marked = Array.isArray(read) ? stillMarked(read) : [];
  check(marked.map((p) => p.number).join() === '1,5,6', 'the PRs still marked are the ones red on their head: not a green one, one with no mark, or a mark on an older commit', marked.map((p) => p.number).join());
  const sent = [];
  const cleared = Array.isArray(read) ? await clearMarks(read, async (path, init) => { sent.push({ path, method: init.method, ...JSON.parse(init.body) }); }) : [];
  check(sent.map((x) => `${x.method} ${x.path}`).join() === 'POST statuses/head1,POST statuses/head5,POST statuses/head6' && cleared.length === 3, 'each of those heads gets one post, and no other head any', sent.map((x) => `${x.method} ${x.path}`).join());
  check(sent.length > 0 && sent.every((x) => x.state === 'success' && x.context === CONTEXT && x.description === CLEARED.description && x.target_url?.startsWith('https://github.com/')), 'the post is green, under the same name, so it answers the red one', JSON.stringify(sent[0] ?? null));
  check(CLEARED.description.length <= 140 && CLEARED.description.includes('npm run mainhold'), 'and says in 140 characters where the hold is read now', `${CLEARED.description.length} chars`);
  check(!/state: 'failure'/.test(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('// --- self-test')[0]), 'nothing in this script posts a red status any more');
  const again = await clearMarks(read.map?.((p) => ({ ...p, state: stillMarked([p]).length ? 'success' : p.state })) ?? [], async () => { throw new Error('posted'); }).catch((e) => e.message);
  check(Array.isArray(again) && again.length === 0, 'a second run, with those answered, posts nothing', String(again));

  // GitHub answering 5xx (11-12: 502 on a run's jobs, twice on one PR's run).
  const answer = (status, body = '{}') => ({ status, ok: status < 400, text: async () => body, json: async () => JSON.parse(body) });
  const quiet = console.error;
  console.error = () => {};
  try {
  const tries = async (...results) => {
    const log = { calls: 0, waited: [] };
    const doFetch = async () => { const x = results[Math.min(log.calls++, results.length - 1)]; if (x instanceof Error) throw x; return x; };
    try { log.res = await fetchRetrying(doFetch, 'https://x/y', {}, async (ms) => { log.waited.push(ms); }); } catch (e) { log.err = e.message; }
    return log;
  };
  const t1 = await tries(answer(502), answer(502), answer(200));
  check(t1.res?.ok && t1.calls === 3 && t1.waited.join() === '2000,6000', 'two 502s then 200: read on the third try', `${t1.calls} calls, waited ${t1.waited}`);
  const t2 = await tries(answer(502));
  check(t2.res?.status === 502 && t2.calls === 4 && t2.waited.join() === RETRY_WAITS.join(), 'a 502 that stays gives up after four tries and hands the 502 back', `${t2.calls} calls`);
  const t3 = await tries(answer(404));
  check(t3.res?.status === 404 && t3.calls === 1, 'a 404 is not retried', `${t3.calls} calls`);
  const t4 = await tries(answer(403), answer(200));
  check(t4.res?.status === 403 && t4.calls === 1, 'nor a 403 or 429 (a rate limit wants a longer wait than this script holds the queue for)', `${t4.calls} calls`);
  const t5 = await tries(new TypeError('fetch failed'), answer(200));
  check(t5.res?.ok && t5.calls === 2, 'a fetch that threw before any answer is tried again', `${t5.calls} calls`);
  const t6 = await tries(new TypeError('fetch failed'));
  check(t6.err?.includes('fetch failed') && t6.calls === 4, 'and gives up with its own message after four', t6.err);

  // The deploy whose jobs cannot be read is left out, the others still hold.
  const wire = (r) => ({ id: 1000 + r.number, run_number: r.number, status: 'completed', conclusion: r.conclusion, html_url: `u${r.number}`, run_attempt: 1 });
  const listing = [red(4, 'open'), red(3, 'open'), red(2, 'open'), green(1)];
  const fake = (broken) => async (path) => {
    if (path.startsWith('actions/workflows/')) return { workflow_runs: listing.map(wire) };
    const id = Number(path.match(/runs\/(\d+)\/jobs/)[1]) - 1000;
    if (id === broken) throw new Error(`GET ${path}: HTTP 502`);
    const r = listing.find((x) => x.number === id);
    return { jobs: Object.entries(r.jobs).map(([name, conclusion]) => ({ name, conclusion })) };
  };
  const readAll = async (broken) => deploys(() => false, 400, fake(broken));
  const allRead = await readAll(0);
  check(allRead.length === 4 && holdFrom(allRead).held, 'with every deploy readable, the three reds hold main', `${allRead.length} read`);
  const lost = await readAll(3);
  check(lost.length === 3 && !lost.some((r) => r.number === 3) && holdFrom(lost).held && holdFrom(lost).before.number === 2,
    'a deploy whose jobs 502 is left out, not thrown on, and the hold is read from the rest', `${lost.map((r) => r.number)} read`);
  const lostOne = await deploys(() => false, 400, async (path) => {
    if (path.startsWith('actions/workflows/')) return { workflow_runs: [wire(red(2, 'open'))] };
    throw new Error('HTTP 502');
  });
  check(lostOne.length === 0 && !holdFrom(lostOne).held, 'with none readable nothing is held and nothing is invented', `${lostOne.length} read`);
  // The wiring itself: call() must go through the retry, not a bare fetch.
  const had = process.env.GITHUB_TOKEN;
  process.env.GITHUB_TOKEN = 'test';
  let wired = 0;
  const flaky = async () => (++wired === 1 ? answer(502) : answer(200, '{"jobs":[]}'));
  const viaCall = await Promise.race([call('https://x/y', {}, flaky), sleeper(RETRY_WAITS[0] + 2000).then(() => 'slow')]).catch((e) => e.message);
  if (had === undefined) delete process.env.GITHUB_TOKEN; else process.env.GITHUB_TOKEN = had;
  check(viaCall?.jobs && wired === 2, 'call() itself reads the 200 that follows a 502', `${wired} calls, ${JSON.stringify(viaCall)}`);
  } finally {
    console.error = quiet;
  }

  console.log(failed ? `\n${failed} failed` : '\nall ok');
  process.exit(failed ? 1 : 0);
}

// --- main -----------------------------------------------------------------

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const val = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
  try {
    if (args.includes('--self-test')) await selfTest();
    else if (args.includes('--post')) await post();
    else if (val('--runs')) history(fromFile(val('--runs')));
    else if (args.includes('--history')) { const n = Number(val('--history')) || 20; history(await deploys((r) => r.length >= n, n)); }
    else console.log(describe(holdFrom(await deploys(enoughNow))));
  } catch (e) {
    console.error(`mainhold: ${e.message}`);
    process.exit(1);
  }
}
