// Which pull request turned a check red on main (PLAN.md 50j-3).
//
//   npm run culprit -- --check "<name, or text in its name or command>"
//   npm run culprit -- --check splitcarry --line "whole dye same both ways"
//   npm run culprit -- --check "<name>" --run <deploy run id> --back 60 --json
//   npm run culprit -- --reds <run id>     (every check a run printed red; the sweep's)
//   npm run culprit -- --standing [--run <id>] [--back 40]   (which reds are new, which stand; scripts/standingreds.mjs)
//   node scripts/culprit.mjs --selftest
//
// What was asked (the owner, 2026-12-16, from a paper on scaling teams of
// agents): a thread sent to fix a red on main should not spend its first hour
// finding out which merge made it. The paper's teams lost most of their time
// where work overlapped and nobody knew whose change broke what; ours do the
// same thing by hand. On 12-16 the plan run's brief for 19ak-64 named reds as
// "new at c13a98e" from a list of failing jobs, and the thread that took it
// found nearly all of them predated that day's merges: the list had missed Mac
// shards that finished after it was written, and two of the "new" lines were
// only new because the shard had moved from the Air to the MacBook Pro, whose
// bars differ (scripts/macbars.mjs). Every red-fix thread since 19ak-40 has
// begun with the same walk through deploy logs. This is that walk.
//
// How it reads. A check is one entry of scripts/checks.json, and every shard
// runs its checks through `checks.mjs --ci`, which prints one line per check:
// "✓ <name>, 12 s", "✗ <name>, red after 12 s (exit 1)" with its FAIL lines
// indented under it, or "⚠ <name> …" when it was red only on quarantined
// lines. So the check's state on a deploy is read from its own line in its
// own shard's job log, not from the job's conclusion: a shard is red when any
// of its checks is, and one red neighbour would otherwise make every check in
// the shard look red on that deploy. A deploy where the line is missing did
// not run the check (the deploy gate ran only what the merge reached, or the
// job died before it), and is skipped, neither red nor green.
//
// From the newest deploy where the check is red (or the one named with
// --run), it walks older deploys of main until the check last printed ✓.
// Main's checks are their own workflow since 2026-12-25 (mainchecks.yml, one
// run per batch of merges; they were jobs of the deploy before). A run does only the lab and browser checks its merges
// reach, when they are few, and the nightly sweep (sweep.yml) runs them all
// (19ak-70). All three workflows are walked as one list, newest first, and
// each run is named as checks, a sweep or a deploy in the report; a deploy
// from after the move holds no check, so it is stepped over as "did not run".
// "Deploy" below means whichever of the three ran the check.
// The oldest red of that unbroken run is where it went red; the green below
// it is the last good tree. The pull requests merged between the two are the
// suspects, and each is set against what the check reads: its own scripts and
// manifest entry, the source files its harnesses import (checks.mjs
// `checkReads`, the same tracing `npm run quick` selects checks by), and for a
// check that serves the app, every file the site is built from. A suspect
// that changed none of those can still be the cause (a shared constant read
// through a path the trace does not follow, a package bump), so it is listed,
// last, and never dropped.
//
// What it will not do is say a PR broke a check when the evidence points
// elsewhere, so it says so instead:
//   - the same commit printed ✓ and ✗ (a re-run, or the last green and the
//     first red are one tree): a flake, no PR to blame;
//   - a Mac shard whose first red ran on a different Mac from the last green:
//     the bars are per Mac, so the change may be the runner, not the code;
//   - the check was red on earlier deploys too (before its last green): it
//     flips, and the PR below is a guess until `npm run flakes` says
//     otherwise.
//
// A tool, not a gate: it never fails CI and changes no bar. Its --selftest is
// a check (logic shard): the log reading, the walk and the ranking on made-up
// inputs whose answers are known, each with a control that would read
// otherwise.

import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { ghCurl, redact } from './ghapi.mjs';
import { LAB, laneBody, laneKey } from './labparts.mjs';

const execFileAsync = promisify(execFile);
const REPO = process.env.GITHUB_REPOSITORY || 'jstevoh/chromaglass';
const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const CACHE = join(tmpdir(), 'chromaglass-culprit-cache');

// ─── Reading one check's state from a job log ────────────────────────────────

const STAMP = /^\d{4}-\d\d-\d\dT[\d:.]+Z ?/;

// 'green' | 'red' | 'quarantined' | 'absent'. With `line`, the check counts as
// red only when one of its indented FAIL lines holds that text, and green when
// it was red on other lines only, but only when the list is whole: checks.mjs
// keeps at most MAX_FAILS (20) of a run's FAIL lines, and a check stopped at its
// timeout or ended by a signal or a crash may print none, so then the line asked
// about was never read and the deploy reads red, as the check did.
//
// The name is matched up to what checks.mjs prints after it (", 12 s", ", 4 min
// 14 s", ", red after"): 83 of the manifest's names hold ", " themselves, and
// ten are another's name plus ", …" ("The live stream" and "The live stream,
// with AAC"), so "<name>, " alone would read a neighbour's line.
const MAX_FAILS = 20;
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function checkState(log, name, line = null) {
  const rows = String(log ?? '').split('\n').map((l) => l.replace(STAMP, ''));
  const head = new RegExp(`^([✓✗⚠]) ${esc(name)}, (?:red after |\\d+ s\\s*$|\\d+ min \\d+ s\\s*$)`);
  let state = 'absent';
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const mark = r.match(head)?.[1];
    if (!mark) continue;
    if (mark === '✓') { state = 'green'; continue; }
    const fails = [];
    for (let j = i + 1; j < rows.length && /^\s+[✗⚠] /.test(rows[j]); j++) fails.push(rows[j].trim().slice(2));
    const whole = fails.length > 0 && fails.length < MAX_FAILS && /\(exit 1\)\s*$|quarantined lines only/.test(r);
    const hit = line == null || fails.some((f) => f.includes(line)) || !whole;
    if (mark === '✗') state = hit ? 'red' : 'green';
    else state = line != null && fails.some((f) => f.includes(line)) ? 'red' : 'quarantined';
  }
  return state;
}

// ─── The walk ────────────────────────────────────────────────────────────────

// `runs` newest first: { id, sha, state, runner, ... }. Finds the red the walk
// starts from (the newest red, or the run `at`), the oldest red of the unbroken
// run below it (deploys that did not run the check are skipped), the last green,
// and how often the check was red in the `look` runs below that green.
export function redStreak(runs, { at = null, look = 15 } = {}) {
  // A deploy that did not run the check says nothing; one red only on
  // quarantined lines never printed ✓, so it cannot be the last green either;
  // and one whose log could not be read is unknown. All three are stepped over.
  const ran = runs.filter((r) => r.state === 'red' || r.state === 'green');
  let i = at == null ? ran.findIndex((r) => r.state === 'red') : ran.findIndex((r) => r.id === at);
  if (i < 0) return { start: null, ran: ran.length, unread: runs.filter((r) => r.state === 'unread').length };
  if (ran[i].state !== 'red') return { start: ran[i], notRed: true };
  const start = ran[i];
  let first = start;
  let j = i + 1;
  for (; j < ran.length && ran[j].state === 'red'; j++) first = ran[j];
  const green = j < ran.length ? ran[j] : null;
  const below = green ? ran.slice(j + 1, j + 1 + look) : [];
  return {
    start,
    first,
    green,
    streak: j - i,
    flake: green && green.sha === first.sha,
    runnerMoved: Boolean(green && first.runner && green.runner && first.runner !== green.runner),
    before: { red: below.filter((r) => r.state === 'red').length, of: below.length },
  };
}

// GitHub's own Macs take a Mac shard when the owner's are busy, under a new
// name every job ("GitHub Actions 1000076789"): one kind of machine, one bar.
export const macOf = (name) => (name == null ? null : /^GitHub Actions\b/.test(name) ? 'github-macos' : name);

// ─── Ranking the suspects ────────────────────────────────────────────────────

export const prOf = (subject) => Number(String(subject).match(/\(#(\d+)\)\s*$/)?.[1] ?? 0) || null;

// `commits`: [{ sha, subject, files }]. `reads(file)` true when the check reads
// the file; `own(file)` true for the check's own scripts and the manifest. The
// order: changed the check itself, then most files read, then the rest.
export function rankSuspects(commits, { reads, own, ownEntry = () => false }) {
  const ranked = commits.map((c) => {
    const mine = c.files.filter((f) => own(f) || (f === 'scripts/checks.json' && ownEntry(c)));
    const read = c.files.filter((f) => !mine.includes(f) && reads(f));
    return { ...c, pr: prOf(c.subject), mine, read, score: (mine.length ? 1000 : 0) + read.length };
  });
  ranked.sort((a, b) => b.score - a.score);
  return ranked;
}

export function verdict(walk, ranked) {
  if (!walk.start && !walk.ran) return `the check printed no line on any deploy read${walk.unread ? ` (${walk.unread} logs could not be read)` : ''}: a renamed check, another shard, or widen with --back`;
  if (!walk.start) return `no red: it ran on ${walk.ran} of the deploys read and printed no ✗ (widen with --back)`;
  if (walk.notRed) return 'that run did not have it red';
  if (!walk.green) return `red on every deploy read (${walk.streak}): go further back with --back`;
  if (walk.flake) return `flake: the same tree ${walk.first.sha.slice(0, 7)} printed ✓ and ✗; no PR to blame (npm run flakes -- --check '…')`;
  const hit = ranked.filter((r) => r.score > 0);
  const name = (r) => (r.pr ? `#${r.pr}` : r.sha.slice(0, 7)) + (r.side ? ` (${r.side})` : '');
  const caveats = [
    walk.runnerMoved ? `the runner changed ${walk.green.runner} → ${walk.first.runner}: per-Mac bars, read the line on both Macs before blaming a PR` : null,
    walk.before.red ? `it was also red on ${walk.before.red} of the ${walk.before.of} deploys before its last green: it flips` : null,
  ].filter(Boolean);
  const tail = caveats.length ? `; but ${caveats.join('; and ')}` : '';
  if (ranked.length === 1) return `culprit: ${name(ranked[0])}, the only merge between the last green and the first red${tail}`;
  if (hit.length === 1) return `culprit: ${name(hit[0])}, the only one of ${ranked.length} merges that changed what the check reads${tail}`;
  if (hit.length > 1) return `suspects: ${hit.map(name).join(', ')} (${hit.length} of ${ranked.length} merges change what it reads; bisect them, first listed first)${tail}`;
  return `no merge of the ${ranked.length} changed what the check reads: suspect the runner, a dependency or a flake${tail}`;
}

// ─── GitHub (REST only, token never on a command line) ───────────────────────

export async function api(path, raw = false) {
  const endpoint = path.startsWith('repos/') ? path : `repos/${REPO}/${path}`;
  try {
    const { stdout } = await execFileAsync('gh', ['api', endpoint], { maxBuffer: 1 << 28 });
    return raw ? stdout : JSON.parse(stdout);
  } catch (e) {
    try {
      const text = await ghCurl(`https://api.github.com/${endpoint}`);
      return raw ? text : JSON.parse(text);
    } catch (ce) {
      throw new Error(redact(`GitHub API failed for ${endpoint}: ${ce.message || e.message}`));
    }
  }
}

// Every job of a run, page by page. A night with the lab's parts on Linux and
// on a Mac (PLAN.md 50h-25) has about 120, and the API gives 100 at a time: a
// red on the second page would have been a check that did not run.
// `filter` 'all' is every attempt's jobs, and not each job's latest.
export async function jobsOf(id, get = api, filter = 'latest') {
  const out = [];
  for (let page = 1; ; page++) {
    const { jobs = [], total_count: total = 0 } = await get(`actions/runs/${id}/jobs?filter=${filter}&per_page=100&page=${page}`);
    out.push(...jobs);
    if (jobs.length < 100 || out.length >= total) return out;
  }
}

// The names a shard's job goes by. A lab part's may be two: Linux's, then the
// owner's Mac's, which holds a check's own answer once Linux has left it out
// (50h-25; what is on trial there is printed with a mark nothing here reads).
export const jobNames = (shard, mac) => (mac ? [`Checks / WebGPU (macOS) · ${shard}`] : [`Checks / Measure · ${shard}`, `Checks / Measure · ${shard} on a Mac`]);

export async function jobLog(id) {
  mkdirSync(CACHE, { recursive: true });
  const f = join(CACHE, `job-${id}.txt`);
  if (existsSync(f)) return readFileSync(f, 'utf8');
  const text = await api(`actions/jobs/${id}/logs`, true);
  writeFileSync(f, text);
  return text;
}

export async function pool(items, n, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i]); } }));
  return out;
}

const git = (...a) => execFileSync('git', a, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 }).toString();
const have = (sha) => { try { git('cat-file', '-e', `${sha}^{commit}`); return true; } catch { return false; } };

// The merges on main after `from` up to and including `to`, with their files:
// from git when both trees are here, else from the compare API (a cloud
// session's clone is shallow).
async function mergesBetween(from, to) {
  if (have(from) && have(to)) {
    const shas = git('rev-list', '--first-parent', '--reverse', `${from}..${to}`).split('\n').filter(Boolean);
    return shas.map((sha) => ({
      sha,
      subject: git('show', '-s', '--format=%s', sha).trim(),
      files: git('show', '--name-only', '--no-renames', '--format=', sha).split('\n').filter(Boolean),
    }));
  }
  const cmp = await api(`compare/${from}...${to}`);
  return pool(cmp.commits ?? [], 4, async (c) => {
    const full = await api(`commits/${c.sha}`);
    return { sha: c.sha, subject: c.commit.message.split('\n')[0], files: (full.files ?? []).flatMap((f) => [f.filename, f.previous_filename].filter(Boolean)) };
  });
}

// ─── The check's reads ───────────────────────────────────────────────────────

async function readsOf(check) {
  const { loadManifest, checkReads, loadEsbuild, reads, entryFiles, trace } = await import('./checks.mjs');
  const { shipsToSite } = await import('./reach.mjs');
  const man = loadManifest();
  const scripts = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts ?? {};
  const esbuild = await loadEsbuild();
  let info = null;
  if (esbuild) info = (await checkReads({ ...man, checks: [check] }, scripts, esbuild)).get(check);
  // Without esbuild (no node_modules) the trace of its scripts alone, and
  // every src/ file counts as read: wider, never narrower.
  const set = info?.reads ?? new Set([...trace(entryFiles(check.run, scripts)), 'src']);
  // The manifest is every check's file; a change to it is this check's own
  // only when its entry changed (ownEntry), never by being in the trace.
  const ownSet = new Set((info?.files ?? [...set].filter((f) => f.startsWith('scripts/'))).filter((f) => f !== 'scripts/checks.json'));
  return {
    // Prose is read by no harness, though a folder the trace names holds its
    // README; a change to the lock file is a dependency every check runs on.
    reads: (f) => !/\.md$/.test(f) && (reads(set, f) || (Boolean(info?.app) && shipsToSite(f)) || f === 'package-lock.json'),
    own: (f) => ownSet.has(f),
    // A commit changed the check's own entry when the manifest's text for it
    // differs across that commit.
    ownEntry: (c) => {
      try {
        // Less the number of its lab part, which is nobody's edit (labparts.mjs).
        const body = (t) => { const x = JSON.parse(t).checks.find((y) => laneKey(y) === laneKey(check)); return x ? laneBody(x) : ''; };
        return body(git('show', `${c.sha}^:scripts/checks.json`)) !== body(git('show', `${c.sha}:scripts/checks.json`));
      } catch { return false; } // the tree isn't here (a shallow clone): not known, so not claimed
    },
  };
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function pickChecks(text) {
  const man = (await import('./checks.mjs')).loadManifest();
  const t = text.toLowerCase();
  const exact = man.checks.filter((c) => c.name.toLowerCase() === t);
  if (exact.length) return { man, list: exact };
  const list = man.checks.filter((c) => c.name.toLowerCase().includes(t) || c.run.toLowerCase().includes(t));
  return { man, list };
}

// The workflows whose runs on main carry `Checks / …` jobs: main's own batched
// run, the nightly sweep of every lab and browser check (19ak-70b), and the
// deploys, which carried main's checks until 2026-12-25. A deploy since then has
// none and is left out (withoutBareDeploys); once forty newer runs of the other
// two cover the window that matters, the deploys can go.
export const WORKFLOWS = ['mainchecks.yml', 'sweep.yml', 'deploy.yml'];

// One list of main's runs from several workflows, newest first, each marked
// with the kind it is ("checks", "sweep" or "deploy") so the report says which ran it.
export function newestFirst(lists) {
  return lists.flat()
    .map((r) => ({ ...r, kind: { sweep: 'sweep', mainchecks: 'checks' }[/\/(sweep|mainchecks)\.yml(@|$)/.exec(r.path ?? '')?.[1]] ?? 'deploy' }))
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}

// Without the deploys that could not have run a check: every one made after the
// first of main's own check runs. Merges outnumber suites several to one, so
// left in they fill the runs a walk reads (forty, for --standing) and a red
// that has stood for days shows only its newest few runs.
export function withoutBareDeploys(list) {
  const first = Math.min(...list.filter((r) => r.kind === 'checks').map((r) => Date.parse(r.created_at)));
  return list.filter((r) => r.kind !== 'deploy' || Date.parse(r.created_at) < first);
}

// The runs read: the newest `back`, and past them the next `sweeps` sweeps.
// Since 12-24 (50h-10) the Mac shards run in the nightly sweep only, and
// forty runs of main are a day or so of batches, so the standing report
// (19ak-77b) asks for the sweeps before them as well: those are where a Mac's
// earlier readings are. The walk of one check asks for none, as before.
export const windowOf = (list, back, sweeps = 0) => [...list.slice(0, back), ...list.slice(back).filter((r) => r.kind === 'sweep').slice(0, sweeps)];

// How many of a workflow's listed runs the window can use: all of them when
// the report starts at the newest run, only those at or before the run asked
// for when it starts further back (run ids rise with time, across workflows).
// The listing used to stop at the first page that held `back` runs, counted
// from the newest. Measured 2026-12-25 on `--standing --run` of deploy 2143,
// a day old: it read 37 runs, then 33 a few hours later, as newer deploys
// pushed that run down the one page of 100, and four checks' earlier readings
// fell off the end with them; another day and the run would not have been
// found at all. So the pages are read until the run asked for has a whole
// window behind it.
export const inHand = (mine, at) => (at ? mine.filter((r) => Number(r.id) <= Number(at)).length : mine.length);

// Main's completed check runs, sweeps and (older) deploys, newest first, from the run `at` (an
// id) back, `back` of them. Shared by walkOne and --standing.
export async function mainRuns(back, at = null, { sweeps = 0 } = {}) {
  const runs = [];
  for (const wf of WORKFLOWS) {
    const mine = [];
    for (let page = 1; inHand(mine, at) < back + sweeps && page <= 10; page++) {
      let res;
      try { res = await api(`actions/workflows/${wf}/runs?branch=main&status=completed&per_page=100&page=${page}`); } catch (e) {
        // Main's checks run in mainchecks.yml, so a walk without it would name
        // a culprit from the sweeps alone: say so instead. A 404 is the one
        // exception, a history from before that workflow was on main.
        if (wf === 'mainchecks.yml' && !/\b404\b/.test(e.message)) throw e;
        break;
      }
      const list = res.workflow_runs ?? [];
      mine.push(...list);
      if (list.length < 100) break;
    }
    runs.push(mine);
  }
  let list = withoutBareDeploys(newestFirst(runs));
  // A sweep's own culprit job runs while its run is still in progress, so the
  // run named with --run may not be among the completed ones: read it alone.
  if (at && !list.some((r) => String(r.id) === String(at))) {
    try { list = newestFirst([list, [await api(`actions/runs/${at}`)]]); } catch { /* said below */ }
  }
  if (at) { const i = list.findIndex((r) => String(r.id) === String(at)); if (i < 0) throw new Error(`run ${at} is not among the last ${list.length} check runs, sweeps and deploys of main`); list = list.slice(i); }
  return windowOf(list, back, sweeps);
}

/*
  The parts a lab check may have run in on a commit, the likeliest first. Since
  PLAN.md 19ak-57d a lab check's part is worked out from every lab check's
  minutes, so it can differ from one deploy to the next with no edit to the
  check, and this tree's answer is not an older run's: read there alone, a red
  that moved parts would look like a check that did not run, and the walk would
  stop at the wrong merge. So the run's own manifest is asked, both ways (packed,
  and as written, which is where a run from before the packing had it), then
  this tree's, for a commit that is not here. `textAt` is git, or a made one.
*/
export function partsAt(check, textAt, parse) {
  if (!LAB.test(check.shard)) return [check.shard];
  const out = [];
  let text = '';
  try { text = textAt(); } catch { /* not in this clone */ }
  for (const read of [parse, JSON.parse]) {
    try { out.push(read(text).checks.find((c) => laneKey(c) === laneKey(check))?.shard); } catch { /* a manifest from before a rule it now breaks */ }
  }
  return [...new Set([...out, check.shard].filter(Boolean))];
}

// `src` is GitHub, or a made one: the self-test walks a made check through here
// and `print`, because it once tested every part and not the walk that joins
// them, and a name left behind by a rename (jobName, which is jobNames now, a
// list) stopped every real walk while the self-test stayed green.
async function walkOne(check, man, { at, back, line }, src = { mainRuns, jobsOf, jobLog }) {
  const mac = man.shards.mac.includes(check.shard);
  const { parseManifest } = await import('./checks.mjs');
  // Since PLAN.md 19ak-70 main's own run does only the lab and browser checks
  // its merges reach, and only when they are few; the rest run in the nightly
  // sweep (sweep.yml), which calls the same checks.yml, so its jobs carry the
  // same names. All are read, newest first, so a red first seen by the sweep
  // walks back through the runs that ran the check and the sweeps before.
  const list = await src.mainRuns(back, at);
  const read = await pool(list, 6, async (run) => {
    const jobs = await src.jobsOf(run.id);
    const tried = partsAt(check, () => git('show', `${run.head_sha}:scripts/checks.json`), parseManifest)
      .flatMap((s) => jobNames(s, mac)).map((n) => jobs.find((j) => j.name === n)).filter((j) => j && j.conclusion !== 'skipped' && j.started_at);
    const job = tried[0];
    const base = { id: run.id, number: run.run_number, kind: run.kind, sha: run.head_sha, when: run.created_at, runner: mac ? macOf(job?.runner_name) : null };
    let state = 'absent';
    for (const j of tried) {
      let log = '';
      try { log = await src.jobLog(j.id); } catch { state = 'unread'; continue; }
      const s = checkState(log, check.name, line);
      if (s !== 'absent') return { ...base, state: s };
    }
    return { ...base, state };
  });
  const walk = redStreak(read, { at: at ? Number(at) : null });
  let r = null;
  const suspects = async (w) => {
    if (!w.green || w.flake) return [];
    r ??= await readsOf(check);
    const ranked = rankSuspects(await mergesBetween(w.green.sha, w.first.sha), r);
    await pool(ranked.filter((x) => x.pr), 4, async (x) => {
      try { const p = await api(`pulls/${x.pr}`); x.side = /^antigravity\//.test(p.head.ref) ? 'antigravity' : /^claude\//.test(p.head.ref) ? 'claude' : 'other'; } catch { /* side unknown */ }
    });
    return ranked;
  };
  const ranked = await suspects(walk);
  // The Mac shards alternate between the owner's two Macs, and each has its own
  // bars, so a check deterministic on one and green on the other reads as
  // "flipping" on main, and its first red is wherever the shard first landed on
  // the Mac that fails it. On 12-16 that put the blame for splitcarry's red on
  // #1639, the merge under the first MacBook Pro run; the thread that read it
  // found #1619, merged earlier, whose runs had all gone to the Air. So when
  // the runner moved, the same walk again over that one Mac's runs.
  let same = null;
  if (walk.runnerMoved) {
    const mine = read.filter((x) => x.runner === walk.first.runner);
    const w = redStreak(mine);
    if (w.start && !w.notRed) { const rk = await suspects(w); same = { runner: walk.first.runner, walk: w, ranked: rk, verdict: verdict({ ...w, runnerMoved: false }, rk) }; }
  }
  return { check, jobs: jobNames(check.shard, mac), read, walk, ranked, same, verdict: verdict(walk, ranked) };
}

function print({ check, jobs, read, walk, ranked, same, verdict: v }, pad = '') {
  const at = (r) => `${r.kind ?? 'deploy'} ${r.number} ${r.sha.slice(0, 7)} ${r.when.slice(0, 16).replace('T', ' ')}Z${r.runner ? ` on ${r.runner}` : ''}`;
  const console = { log: (t) => globalThis.console.log(`${pad}${t}`) };
  if (check) console.log(`check   ${check.name} (${jobs.join(' or ')})`);
  if (read) console.log(`read    ${read.length} runs of main (its checks, sweeps and older deploys), ${read.filter((r) => r.state === 'absent').length} did not run it`);
  if (walk.start && !walk.notRed) {
    console.log(`red     ${at(walk.start)}${walk.streak > 1 ? `, red on ${walk.streak} runs in a row` : ''}`);
    console.log(`first   ${at(walk.first)}`);
    if (walk.green) console.log(`green   ${at(walk.green)} (last ✓)`);
  }
  if (ranked.length) {
    console.log(`merges  ${ranked.length} between the last green and the first red:`);
    for (const r of ranked) {
      const why = r.mine.length ? `changed the check: ${r.mine.join(', ')}` : r.read.length ? `changed ${r.read.length} file${r.read.length > 1 ? 's' : ''} it reads: ${r.read.slice(0, 4).join(', ')}${r.read.length > 4 ? ', …' : ''}` : 'touches nothing it reads';
      console.log(`  ${r.pr ? `#${r.pr}` : r.sha.slice(0, 7)} ${(r.side ?? '').padEnd(11)} ${why}`);
    }
  }
  console.log(v);
  if (same) {
    console.log(`on ${same.runner} alone:`);
    print({ walk: same.walk, ranked: same.ranked, verdict: same.verdict }, `${pad}  `);
  }
}

// The checks a run printed red, read from its log: "✗ <name>, red after …".
// A ⚠ line (red only on quarantined lines) is not red. Names are taken whole,
// up to ", red after", so a name that holds ", " itself is kept intact.
export function redNames(log) {
  const out = [];
  for (const raw of String(log ?? '').split('\n')) {
    const m = raw.replace(STAMP, '').match(/^✗ (.+?), red after /);
    if (m && !out.includes(m[1])) out.push(m[1]);
  }
  return out;
}

// `--reds <run id>`: every check a sweep (or deploy) run printed red, each
// walked from that run (the nightly sweep runs this when it is red, 19ak-70b).
// Capped at MAX_REDS: a sweep with more reds than that has a common cause
// (a runner, a package) that one walk will name as well as eight.
const MAX_REDS = 8;
async function reds(run, back) {
  const man = (await import('./checks.mjs')).loadManifest();
  const jobs = await jobsOf(run);
  const names = [];
  for (const j of jobs.filter((x) => x.conclusion === 'failure' && /^Checks \/ (Measure|WebGPU \(macOS\)) · /.test(x.name))) {
    let log = '';
    try { log = await jobLog(j.id); } catch { console.log(`${j.name}: log could not be read`); continue; }
    for (const n of redNames(log)) if (!names.includes(n)) names.push(n);
  }
  if (!names.length) { console.log(`run ${run}: no ✗ line in its failed checks jobs (a job died before its checks, or none failed)`); return; }
  console.log(`run ${run}: ${names.length} check${names.length > 1 ? 's' : ''} red${names.length > MAX_REDS ? `, walking the first ${MAX_REDS}` : ''}: ${names.join('; ')}`);
  for (const name of names.slice(0, MAX_REDS)) {
    const check = man.checks.find((c) => c.name === name);
    console.log('');
    if (!check) { console.log(`${name}: not in scripts/checks.json at this tree`); continue; }
    try { print(await walkOne(check, man, { at: run, back, line: null })); } catch (e) { console.log(`${name}: ${e.message}`); }
  }
}

async function main() {
  const args = process.argv.slice(2);
  const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
  if (args.includes('--selftest')) return selftest();
  if (opt('--reds')) return reds(opt('--reds'), Number(opt('--back') ?? 40));
  if (args.includes('--standing')) {
    const { standingReport } = await import('./standingreds.mjs');
    await standingReport({ at: opt('--run'), back: Number(opt('--back') ?? 40), json: args.includes('--json') }, { mainRuns, jobsOf, jobLog, pool, macOf });
    return;
  }
  const text = opt('--check');
  if (!text) { console.log('usage: npm run culprit -- --check "<name or text>" [--line "<FAIL text>"] [--run <id>] [--back 40] [--json]\n       npm run culprit -- --reds <run id>   (every check that run printed red)\n       npm run culprit -- --standing [--run <id>] [--back 40]   (which of a run\'s reds are new, which stand)'); return; }
  const { man, list } = await pickChecks(text);
  if (!list.length) { console.log(`no check in scripts/checks.json matches "${text}"`); return; }
  if (list.length > 4) { console.log(`"${text}" matches ${list.length} checks; narrow it:`); for (const c of list) console.log(`  ${c.name} (${c.shard})`); return; }
  const out = [];
  for (const c of list) out.push(await walkOne(c, man, { at: opt('--run'), back: Number(opt('--back') ?? 40), line: opt('--line') }));
  if (args.includes('--json')) {
    console.log(JSON.stringify(out.map((o) => ({ check: o.check.name, shard: o.check.shard, verdict: o.verdict, start: o.walk.start, first: o.walk.first, green: o.walk.green, runnerMoved: o.walk.runnerMoved, before: o.walk.before, suspects: o.ranked.map(({ sha, pr, side, mine, read }) => ({ sha, pr, side, mine, read })), sameRunner: o.same && { runner: o.same.runner, verdict: o.same.verdict, first: o.same.walk.first, green: o.same.walk.green, suspects: o.same.ranked.map(({ sha, pr, side, mine, read }) => ({ sha, pr, side, mine, read })) } })), null, 2));
  } else out.forEach((o, i) => { if (i) console.log(''); print(o); });
}

// ─── Self-test ───────────────────────────────────────────────────────────────

async function selftest() {
  let bad = 0;
  const say = (ok, what) => { console.log(`${ok ? ' ok  ' : ' FAIL'} ${what}`); if (!ok) bad++; };
  const T = '2026-12-16T22:08:24.8607740Z ';
  const log = [
    `${T}✓ The physics, 3 s`,
    `${T}✗ Every layer's one real surface, red after 16 s (exit 1)`,
    `${T}    ✗ FAIL 2. oil top sits on water — 0.4 against 0.2`,
    `${T}✓ The flower, 3 s`,
    `${T}⚠ The rim, red after 4 s on quarantined lines only (2 of 2)`,
    `${T}    ⚠ FAIL 1. dark band whole [quarantined for 19ak-1 until 2026-12-20]`,
  ].join('\n');
  say(checkState(log, 'The physics') === 'green', 'a ✓ line reads green');
  say(checkState(log, "Every layer's one real surface") === 'red', 'a ✗ line reads red');
  say(checkState(log, 'The flow') === 'absent', 'control: a check with no line of its own did not run (a prefix of "The flower" is not it)');
  say(checkState(log, "Every layer's one real surface", 'oil top') === 'red', 'with --line, red when one of its FAIL lines holds the text');
  say(checkState(log, "Every layer's one real surface", 'bubble') === 'green', 'control: red on another line only reads green for the line asked about');
  say(checkState(log, 'The rim') === 'quarantined', 'red on quarantined lines only is not red');
  say(checkState(log, 'The rim', 'dark band') === 'red', 'unless --line asks for the quarantined line');
  const stopped = `${T}✗ Every layer's one real surface, red after 25 min 00 s (stopped at its 25-minute timeout)`;
  say(checkState(stopped, "Every layer's one real surface", 'oil top') === 'red', 'with --line, a check stopped at its timeout (no FAIL lines) is red: the line was never read');
  const twenty = [`${T}✗ Every layer's one real surface, red after 9 s (exit 1)`, ...Array.from({ length: 20 }, (_, k) => `${T}    ✗ FAIL ${k}. other`)].join('\n');
  say(checkState(twenty, "Every layer's one real surface", 'oil top') === 'red', 'with --line, a list cut at twenty FAIL lines is red: the line may be past the cut');
  const live = [`${T}✓ The live stream, with AAC, 41 s`, `${T}✗ The live stream, red after 3 s (exit 1)`, `${T}    ✗ FAIL x`].join('\n');
  say(checkState(live, 'The live stream, with AAC') === 'green' && checkState(live, 'The live stream') === 'red', 'a name that is another\'s plus ", …" reads only its own line');
  say(checkState(`${T}✓ The live stream, with AAC, 41 s`, 'The live stream') === 'absent', 'control: the longer name\'s ✓ is not the shorter one\'s');

  // A night with the lab on a Mac as well (50h-25): over a hundred jobs, and a
  // check whose only answer is the Mac's.
  {
    const made = Array.from({ length: 121 }, (_, k) => ({ name: k === 118 ? 'Checks / Measure · lab7 on a Mac' : `job ${k}` }));
    const asked = [];
    const get = async (p) => { const n = Number(p.match(/&page=(\d+)/)[1]); asked.push(n); return { total_count: made.length, jobs: made.slice((n - 1) * 100, n * 100) }; };
    const all = await jobsOf(5, get);
    say(all.length === 121 && asked.join() === '1,2', `a run of 121 jobs is read whole, over ${asked.length} pages`);
    say(all.filter((j) => jobNames('lab7', false).includes(j.name)).length === 1 && !made.slice(0, 100).some((j) => jobNames('lab7', false).includes(j.name)), 'and a lab check only a Mac ran is found, on the second');
    say(checkState(`${T}△ The flower, red after 3 s on a Mac, on trial beside Linux (exit 1)`, 'The flower') === 'absent', 'a red on trial on a Mac is nobody\'s red');
  }

  // A whole walk, made runs in and printed lines out: every line above and below
  // tests a part, and only this one goes through walkOne and print. The tree is
  // the same green and red (a flake), so no merge is looked for in git.
  {
    const man = { shards: { measure: ['made'], mac: ['madeMac'] } };
    const walked = async (shard, job) => {
      const src = {
        mainRuns: async () => [2, 1].map((id) => ({ id, run_number: id, kind: 'checks', head_sha: 'abcdef0123', created_at: `2026-12-26T0${id}:00:00Z` })),
        jobsOf: async (id) => [{ id, name: job, conclusion: id === 2 ? 'failure' : 'success', started_at: 'then', runner_name: 'owner-mac-b' }],
        jobLog: async (id) => (id === 2 ? `${T}✗ Made, red after 1 s (exit 1)` : `${T}✓ Made, 1 s`),
      };
      const lines = [];
      const real = console.log;
      let threw = '';
      console.log = (t) => lines.push(String(t));
      try { print(await walkOne({ name: 'Made', shard }, man, { at: null, back: 2, line: null }, src)); } catch (e) { threw = String(e); } finally { console.log = real; }
      return threw || lines.join('\n');
    };
    const lin = await walked('made', 'Checks / Measure · made');
    say(lin.startsWith('check   Made (Checks / Measure · made or Checks / Measure · made on a Mac)\n') && /\nred     checks 2 abcdef0 /.test(lin) && /\ngreen   checks 1 abcdef0 /.test(lin), `a whole walk of a made check runs and prints its job names, its red and its last green (got ${lin.split('\n')[0]})`);
    const macs = await walked('madeMac', 'Checks / WebGPU (macOS) · madeMac');
    say(macs.startsWith('check   Made (Checks / WebGPU (macOS) · madeMac)\n') && /\nred     checks 2 abcdef0 .* on owner-mac-b/.test(macs), `and a Mac check's walk prints its one job and the Mac it ran on (got ${macs.split('\n')[0]})`);
  }

  // Newest first. 9 and 8 red, 7 skipped it, 6 red, 5 green, 4 red, 3..1 green.
  const R = (id, state, sha = `s${id}`, runner = null) => ({ id, state, sha, runner });
  const runs = [R(9, 'red'), R(8, 'red'), R(7, 'absent'), R(6, 'red', 's6', 'mac-b'), R(5, 'green', 's5', 'mac-a'), R(4, 'red'), R(3, 'green'), R(2, 'green'), R(1, 'green')];
  const w = redStreak(runs);
  say(w.start.id === 9 && w.first.id === 6 && w.green.id === 5, `the walk skips a deploy that did not run it: red from 6 to 9, last green 5 (got ${w.first?.id}→${w.start?.id}, green ${w.green?.id})`);
  say(w.runnerMoved === true, 'a first red on another Mac than the last green is said');
  say(w.before.red === 1 && w.before.of === 4, `reds below the last green are counted (1 of 4, got ${w.before.red} of ${w.before.of})`);
  const w2 = redStreak(runs, { at: 4 });
  say(w2.first.id === 4 && w2.green.id === 3 && w2.before.red === 0, 'from an older red named with --run, the walk starts there');
  say(redStreak([R(2, 'red', 'x'), R(1, 'green', 'x')]).flake === true, 'the same tree green and red is a flake');
  say(redStreak([R(2, 'red', 'y'), R(1, 'green', 'x')]).flake === false, 'control: two trees are not');
  say(redStreak([R(2, 'green'), R(1, 'green')]).start === null, 'control: no red, no walk');
  const q = redStreak([R(4, 'red'), R(3, 'quarantined'), R(2, 'red'), R(1, 'green')]);
  say(q.first?.id === 2 && q.green?.id === 1, `a deploy red only on quarantined lines is no last green (first ${q.first?.id}, green ${q.green?.id})`);
  const u = redStreak([R(3, 'red'), R(2, 'unread'), R(1, 'green')]);
  say(u.green?.id === 1 && u.first?.id === 3, 'a log that could not be read is stepped over, not read as green');
  say(/printed no line on any deploy read \(2 logs could not be read\)/.test(verdict(redStreak([R(2, 'unread'), R(1, 'unread')]), [])), 'every log unread is said, not read as "no red"');
  say(macOf('GitHub Actions 1000076789') === macOf('GitHub Actions 1000078234') && macOf('owner-mac-b') === 'owner-mac-b', "GitHub's own Macs are one machine, the owner's two are two");
  say(redStreak([R(2, 'red', 'b', macOf('GitHub Actions 1')), R(1, 'green', 'a', macOf('GitHub Actions 2'))]).runnerMoved === false, 'control: two jobs on GitHub\'s Macs are not a runner change');
  const redLog = [`${T}✓ The physics, 3 s`, `${T}✗ The live stream, with AAC, red after 16 s (exit 1)`, `${T}    FAIL x`, `${T}⚠ Quarantined one, 4 s`, `${T}✗ The live stream, with AAC, red after 2 s (exit 1)`].join('\n');
  say(redNames(redLog).join('|') === 'The live stream, with AAC', `a run's reds are read whole, once each, without ✓ or ⚠ lines (got ${redNames(redLog).join('|')})`);
  say(redNames(`${T}✓ The physics, 3 s`).length === 0, 'control: an all-green log has no reds');
  const mixed = newestFirst([
    [{ id: 30, path: '.github/workflows/deploy.yml', created_at: '2026-12-22T15:00:00Z' }, { id: 10, path: '.github/workflows/deploy.yml', created_at: '2026-12-21T09:00:00Z' }],
    [{ id: 20, path: '.github/workflows/sweep.yml', created_at: '2026-12-22T11:17:00Z' }],
  ]);
  say(mixed.map((r) => r.id).join() === '30,20,10' && mixed[1].kind === 'sweep' && mixed[0].kind === 'deploy', `the nightly sweep is walked between the deploys around it, marked as a sweep (got ${mixed.map((r) => `${r.id}:${r.kind}`).join(' ')})`);
  const cut = withoutBareDeploys(newestFirst([
    Array.from({ length: 50 }, (_, i) => ({ id: 100 + i, path: '.github/workflows/deploy.yml', created_at: `2026-12-26T00:${String(i + 1).padStart(2, '0')}:00Z` })),
    [{ id: 2, path: '.github/workflows/mainchecks.yml', created_at: '2026-12-26T00:00:00Z' }, { id: 1, path: '.github/workflows/deploy.yml', created_at: '2026-12-22T00:00:00Z' }],
  ]));
  say(cut.map((r) => r.id).join() === '2,1', `fifty deploys that ran no check do not crowd out the runs that did; one from before main's own runs stays (got ${cut.map((r) => r.id).join()})`);
  say(withoutBareDeploys(mixed).length === 3, 'control: with no run of main\'s own, every deploy is walked');
  say(newestFirst([[{ id: 2, path: '.github/workflows/mainchecks.yml', created_at: '2026-12-25T00:00:00Z' }]])[0].kind === 'checks', "a run of main's own checks is named so");
  say(WORKFLOWS[0] === 'mainchecks.yml' && existsSync(join(ROOT, '.github/workflows/mainchecks.yml')), "main's checks are walked, and their workflow exists");
  say(newestFirst([[{ id: 1, path: '.github/workflows/deploy.yml', created_at: '2026-12-22T00:00:00Z' }]])[0].kind === 'deploy', 'control: a deploy alone is a deploy');
  // 19ak-77b: the standing report's window. Six runs newest first, sweeps at
  // the third, fifth and sixth places.
  const six = ['deploy', 'deploy', 'sweep', 'deploy', 'sweep', 'sweep'].map((kind, i) => ({ id: 6 - i, kind }));
  say(windowOf(six, 2, 2).map((r) => r.id).join() === '6,5,4,2', `the standing report's window is the newest runs and, past them, the sweeps before (19ak-77b): 2 runs and 2 sweeps of six read ${windowOf(six, 2, 2).map((r) => r.id).join()} (bar 6,5,4,2)`);
  say(windowOf(six, 2).map((r) => r.id).join() === '6,5' && windowOf(six, 4, 1).map((r) => r.id).join() === '6,5,4,3,2', 'control: asked for no sweeps the window is the newest runs alone, and a sweep inside it is not read twice');
  say(inHand([{ id: 9 }, { id: 7 }, { id: 5 }], '7') === 2 && inHand([{ id: 9 }, { id: 7 }, { id: 5 }], null) === 3 && inHand([{ id: 9 }], 7) === 0, 'the listing counts, towards a window that starts at an older run, only the runs at or before it (so it reads on past the first page): 2 of 3 at run 7, all 3 at the newest, none of a page that is all newer');
  say(WORKFLOWS.includes('sweep.yml') && existsSync(join(ROOT, '.github/workflows/sweep.yml')), 'the sweep workflow walked here exists');

  const commits = [
    { sha: 'a1', subject: 'Docs only (#10)', files: ['PLAN.md'] },
    { sha: 'b2', subject: 'Oil gate (#11)', files: ['src/gpu/oil.ts', 'src/gpu/x.ts', 'PLAN.md'] },
    { sha: 'c3', subject: 'Desk tidy (#12)', files: ['src/components/desk/A.tsx'] },
  ];
  const reads = (f) => f.startsWith('src/gpu/');
  const own = (f) => f === 'scripts/splitcarry.mjs';
  let ranked = rankSuspects(commits, { reads, own });
  say(ranked[0].pr === 11 && ranked[0].read.length === 2, 'the merge that changed the files the check reads ranks first');
  const walk = { start: R(3, 'red', 'c3'), first: R(3, 'red', 'c3'), green: R(1, 'green', 'a0'), streak: 1, runnerMoved: false, before: { red: 0, of: 0 } };
  say(/^culprit: #11,/.test(verdict(walk, ranked)), `one reader among three is named the culprit (${verdict(walk, ranked)})`);
  ranked = rankSuspects([...commits, { sha: 'd4', subject: 'Check bar (#13)', files: ['scripts/splitcarry.mjs'] }], { reads, own });
  say(ranked[0].pr === 13 && /^suspects: #13, #11/.test(verdict(walk, ranked)), 'a merge that changed the check itself ranks above one that changed what it reads');
  ranked = rankSuspects([commits[0], commits[2]], { reads, own });
  say(/^no merge of the 2/.test(verdict(walk, ranked)), 'control: when no merge changed what it reads, none is named');
  say(/the runner changed mac-a → mac-b/.test(verdict({ ...walk, runnerMoved: true, green: R(1, 'green', 'a0', 'mac-a'), first: R(3, 'red', 'c3', 'mac-b') }, rankSuspects(commits, { reads, own }))), 'a runner change is carried into the verdict');
  const fpCheck = JSON.parse(readFileSync(join(ROOT, 'scripts/checks.json'), 'utf8')).checks.find((c) => c.run === 'npm run fingerprints -- --selftest');
  const real = await readsOf(fpCheck);
  say(real.own('scripts/fingerprints.mjs') && !real.own('scripts/checks.json'), "a real entry's own script is its own, the shared manifest is not");
  say(real.reads('scripts/ghapi.mjs') && !real.reads('src/gpu/fluid.ts') && !real.reads('scripts/README.md') && real.reads('package-lock.json'), 'a real entry reads what it imports, not an unrelated source file or prose, and the lock file');
  say(real.ownEntry({ sha: '0000000000000000000000000000000000000000' }) === false, 'a commit whose tree is not here is not claimed to have changed the entry');
  // A lab check's part on an older commit (19ak-57d): its own manifest's word.
  {
    const mf = (...cs) => JSON.stringify({ shards: { measure: ['lab'], mac: ['x'] }, checks: [...cs.map(([name, shard, minutes]) => ({ name, shard, minutes, run: 'true' })), { name: 'm', shard: 'x', run: 'true' }] });
    const { parseManifest } = await import('./checks.mjs');
    const c = { name: 'c', shard: 'lab9' };
    const at = (t) => partsAt(c, () => t, parseManifest).join();
    say(at(mf(['a', 'lab4', 12], ['c', 'lab4', 9])) === 'lab,lab4,lab9', 'a lab check is looked for where its run packed it, then where it was written, then where it is now');
    say(partsAt(c, () => { throw new Error('no tree'); }, parseManifest).join() === 'lab9' && partsAt({ name: 'm', shard: 'x' }, () => mf(['a', 'lab', 1]), parseManifest).join() === 'x', 'control: with no tree only its part now, and a Mac check only its shard');
  }
  say(prOf('Fix the thing (#1642)') === 1642 && prOf('Merge branch main') === null, 'the PR number is read from a squash subject, and only from one');
  const { standingSelftest } = await import('./standingreds.mjs');
  await standingSelftest(say, { macOf, pool, jobsOf });
  console.log(bad ? `${bad} FAIL` : 'culprit: all ok');
  process.exitCode = bad ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
