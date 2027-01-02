// What a pull request's diff can reach (PLAN.md 19h). Run by `checks.yml`'s
// first job as `node scripts/reach.mjs --diff`, and by itself as
// `npm run reach`, which holds the list below to the paths it was written for.
//
// Every push to a PR used to queue the four Mac shards, about forty-five
// runner-minutes behind a queue that averaged twenty to thirty minutes on
// 2026-10-03, whatever the push changed. #237 changed closed.yml (now in status.yml), the
// Measure script that checks it (closedruns.mjs) and PLAN.md; it waited for
// the Mac like a solver change, and went red there on "a drop lands only where
// it is dropped", a line it could not have moved. A change that only touches
// files no Mac shard reads proves nothing new on a Mac, and its run there is a
// shard some solver PR waited behind. (#209 and #234, other CI PRs that day,
// changed the solver and checks.yml, and still run the Mac.)
//
// So the list here is of what cannot reach a Mac shard, and everything else
// can: a new directory, a new kind of file, a file that is read at run time
// by a harness, all run the Mac. Markdown is read by people (the harnesses
// that mention a `.md` write one or name one in a comment); `.claude/` is the
// sessions' own; the seven workflows named never run a Mac shard's steps (the
// gallery, controls and film workflows run on a label or by hand, the iPhone
// and Mac apps have their own, `status.yml` only labels a PR, stops a
// closed one's runs and answers an old status, PLAN.md 19al, 19am, 19ak-77;
// `labels.yml` only calls the labelled ones); `ios/` and `desktop/` are the native
// apps, which `npm run build` does not read and which `ios.yml` and
// `desktop.yml` build. Four scripts about the workflows themselves
// (`closedruns.mjs`, `macqueue.mjs`, `deploygate.sh`, `mainhold.mjs`) are run by Measure, the
// deploy or by hand (as is `sweepdue.mjs`, by the deploy and the sweep), and imported by no Mac step; so is the guard that reads
// a PR's diff for moved bars (`checkguard.mjs`), which reads code as text,
// and `quick.mjs`, which a session runs by hand (PLAN.md 19k). `checks.yml`
// itself, `deploy.yml`, `scripts/`, `docs/`' JSON (the set list and liquids
// files are read by checks) all reach; which of the shards a change to
// `scripts/` reaches is `checks.mjs`'s to say.
//
// Since PLAN.md 19ak-20 (the owner's call, 2026-11-22) a pull request runs no
// Mac shard at all, whatever it changes, and of Measure only the parts the
// manifest names under `shards.pr`: the node checks, the typecheck and the
// build. The list below now says only how many of a PR's files would reach
// the Mac (the reach job's log line) and, with `--reaching --site`, which
// files the live site is built from (the deploy gate's rule 5). Main's deploy
// runs every Measure part and every Mac shard, and a run that skipped any of
// them is never the run a deploy trusts (`scripts/deploygate.sh`).
//
// `--diff` compares the checked-out commit with its first parent, with rename
// detection off: a `git mv` of a Mac-only script to `docs/x.md` lists both
// names, so the old one still reaches (with renames on, git lists only the
// new name, and such a PR skipped the Mac; the check-skeptic built that case).
// It also refuses to read anything but GitHub's merge commit: its second
// parent must be the PR's head (PR_HEAD). Were the checkout ever moved to the
// head itself, HEAD^1..HEAD would be the last push alone, and a PLAN.md push
// on top of a solver change would skip; this way that is a red job. For a
// pull_request run that commit is GitHub's merge of the head into the base, so
// the first parent is the base and the diff is exactly what merging would
// change, however many commits the PR has. Any other event (a deploy calling
// the workflow, a push) reaches the Mac unless its caller passed
// `mac: false` (CALL_MAC here): every deploy does since the Mac shards moved
// to the full sweep, and the sweep does on a night the MacBook Pro is held.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { selectMeasure, selectMain, SWEPT, checkReads, loadEsbuild, parseManifest, loadManifest } from './checks.mjs';
import { prSplit, waitsForMain } from './prchecks.mjs';
import { ghCurl } from './ghapi.mjs';

// Markdown only at the top, in docs/ and in .claude/: a `.md` under src/ or
// public/ could be imported (`?raw`) or served, and would reach.
const NOT_MAC = [
  /^[^/]+\.md$/,
  /^docs\/.*\.md$/,
  /^\.claude\//,
  /^\.github\/workflows\/(status|mainchecks|labels|gallery|controls|film|ios|desktop)\.yml$/,
  /^ios\//,
  /^desktop\//,
  /^LICENSE[^/]*$/,
  /^scripts\/(closedruns\.mjs|homeruns\.mjs|macqueue\.mjs|deploygate\.sh|checkguard\.mjs|quick\.mjs|mainhold\.mjs|mainhold-deploys\.json|sweepdue\.mjs|mainchecksdue\.mjs|latestorder\.mjs)$/,
];

export const reachesMac = (path) => !NOT_MAC.some((re) => re.test(path));

// What the live site is built from: `vite build` over src/, public/ and
// index.html, with the packages the lockfile pins and the hosting config.
// Nothing under src/ imports from docs/, scripts/, server/, desktop/ or ios/
// (grepped 2026-10-04). Tailwind's `@import "tailwindcss"` (src/index.css)
// scans the whole repository for class names, so a PLAN.md edit can add an
// unused utility to the stylesheet; nothing outside src/ and index.html puts
// a class on the page, so it changes no picture. The deploy gate's rule 5
// asks only about these: two
// PRs that both added a step to checks.yml, a script to package.json or a
// line to the same harness cannot have broken the site between them, and
// they did on every merge of 2026-10-03.
const SITE = [/^src\//, /^public\//, /^index\.html$/, /^vite\.config\.[cm]?[jt]s$/, /^tsconfig[^/]*\.json$/, /^package(-lock)?\.json$/, /^firebase\.json$/];
export const shipsToSite = (path) => SITE.some((re) => re.test(path));

// The Mac shards, from the manifest (scripts/checks.json, PLAN.md 19k).
export const MAC_SHARDS = loadManifest().shards.mac;

// The manifest and package.json as a commit has them, parsed, or null where
// the commit has no such file. A manifest that does not parse throws: that is
// a red job, which Measure's `npm run checks` then names.
function atCommit(rev, git) {
  const read = (f) => { try { return git('show', `${rev}:${f}`); } catch { return null; } };
  const m = read('scripts/checks.json');
  const p = read('package.json');
  return { manifest: m == null ? null : parseManifest(m, `${rev}:scripts/checks.json`), pkg: p == null ? null : JSON.parse(p) };
}

/*
  Main's base (PLAN.md 19ak-70a): the commit main's checks last answered for,
  so a suite measures what changed since then and not only since its parent.
  Main's checks run once per batch of merges (mainchecks.yml), so every suite
  covers several: the base is the last run whose reach job finished green and
  none of whose lab or browser parts was cancelled (a cancelled part answered
  nothing, and its merges are in the next suite's diff). A run that deferred
  lab and browser to
  the full sweep ran none of them and so counts as a base: the batch after
  a wide one measures its own diff, and the wide one's checks are the sweep's.
  So are those of the merges that shared its batch, however narrow: the price
  of a batch, paid in hours and not in cover, since the sweep runs every one.
  Runs newest first, the API's order; this
  run itself is left out. Null when none of the runs read qualifies, and
  the suite then runs its node parts and leaves lab and browser to the full
  sweep, as it does for any base it cannot read.
*/
export function pickBase(runs, jobsOf, self) {
  for (const r of runs) {
    if (String(r.id) === String(self)) continue;
    const jobs = jobsOf(r.id);
    if (!jobs) continue;
    const reach = jobs.find((j) => j.name === 'Checks / What the change reaches');
    if (!reach || reach.conclusion !== 'success') continue;
    const swept = jobs.filter((j) => /^Checks \/ Measure · (lab|browser)\d*$/.test(j.name));
    if (swept.some((j) => j.conclusion === 'cancelled' || j.conclusion === 'skipped')) continue;
    return r.head_sha;
  }
  return null;
}

async function mainBase() {
  if (process.env.MAIN_BASE != null) return { base: process.env.MAIN_BASE || null, why: 'MAIN_BASE' };
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo || !process.env.GH_TOKEN) return { base: null, why: 'no repository or token to read main\'s runs' };
  const api = `https://api.github.com/repos/${repo}/actions`;
  // Until 2026-12-25 main's checks were jobs of its deploys, so the runs before
  // the first batched one are read there. The two never overlap (a deploy has
  // had no checks since), and a deploy after that day fails pickBase for want
  // of a reach job, so once mainchecks.yml has an answered run this reads that
  // list alone. A hundred deploys are read for that first time, since most were
  // cancelled: on 2026-12-25 the newest that answered was the 26th back.
  const list = async (wf) => JSON.parse(await ghCurl(`${api}/workflows/${wf}/runs?branch=main&per_page=${wf === 'deploy.yml' ? 100 : 30}`)).workflow_runs ?? [];
  const jobs = new Map();
  for (const wf of ['mainchecks.yml', 'deploy.yml']) for (const r of await list(wf)) {
    if (String(r.id) === String(process.env.GITHUB_RUN_ID)) continue;
    jobs.set(r.id, JSON.parse(await ghCurl(`${api}/runs/${r.id}/jobs?per_page=100&filter=latest`)).jobs ?? []);
    const base = pickBase([r], (id) => jobs.get(id), process.env.GITHUB_RUN_ID);
    if (base) return { base, why: `run ${r.id}` };
  }
  return { base: null, why: 'no run of main\'s that was read finished its lab and browser parts' };
}

async function selftest() {
  const cases = [
    ['PLAN.md', false],
    ['CLAUDE.md', false],
    ['docs/judging.md', false],
    ['.claude/skills/steward/SKILL.md', false],
    ['.claude/agents/check-skeptic.md', false],
    ['.github/workflows/status.yml', false],
    ['.github/workflows/gallery.yml', false],
    ['.github/workflows/labels.yml', false],
    ['.github/workflows/status.yml.orig', true],
    ['ios/App/App/AppDelegate.swift', false],
    ['desktop/main.js', false],
    ['LICENSE', false],
    ['scripts/closedruns.mjs', false],
    ['scripts/homeruns.mjs', false],
    ['scripts/macqueue.mjs', false],
    ['scripts/deploygate.sh', false],
    ['scripts/checkguard.mjs', false],
    ['scripts/mainhold.mjs', false],
    ['scripts/sweepdue.mjs', false],
    ['scripts/mainchecksdue.mjs', false],
    ['scripts/latestorder.mjs', false],
    ['.github/workflows/mainchecks.yml', false],
    ['scripts/closedruns.mjs.bak', true],
    ['scripts/lab/closedruns.mjs', true],
    ['src/gpu/wgsl/plate.ts', true],
    ['src/components/phone/Dock.tsx', true],
    ['scripts/mirror.mjs', true],
    ['scripts/reach.mjs', true],
    ['.github/workflows/checks.yml', true],
    ['.github/workflows/deploy.yml', true],
    ['docs/sets/example.chromaglass-setlist.json', true],
    ['docs/liquids/examples.liquids.json', true],
    ['package.json', true],
    ['package-lock.json', true],
    ['index.html', true],
    ['vite.config.ts', true],
    ['public/presets.json', true],
    ['server/remote-server.js', true],
    ['capacitor.config.json', true],
    ['src/README.md.ts', true],
    ['src/components/help.md', true],
    ['public/notes.md', true],
    ['docs/sets/notes.md', false],
    ['iosx/thing.ts', true],
    ['a/desktop/b.ts', true],
  ];
  let bad = 0;
  const site = [
    ['src/gpu/fluid.ts', true],
    ['public/presets/a.json', true],
    ['index.html', true],
    ['vite.config.ts', true],
    ['package.json', true],
    ['package-lock.json', true],
    ['tsconfig.json', true],
    ['firebase.json', true],
    ['.github/workflows/checks.yml', false],
    ['scripts/phone.mjs', false],
    ['scripts/lab-entry.ts', false],
    ['server/remote-server.js', false],
    ['PLAN.md', false],
    ['docs/sets/example.chromaglass-setlist.json', false],
  ];
  for (const [path, want] of site) {
    const got = shipsToSite(path);
    if (got !== want) bad++;
    console.log(`${got === want ? ' ok  ' : ' FAIL'} ${path} ${want ? 'is' : 'is not'} built into the live site`);
  }
  for (const [path, want] of cases) {
    const got = reachesMac(path);
    if (got !== want) bad++;
    console.log(`${got === want ? ' ok  ' : ' FAIL'} ${path} ${want ? 'reaches' : 'does not reach'} a Mac shard${got === want ? '' : ` — read as ${got ? 'reaching' : 'not reaching'}`}`);
  }
  // A PR of only files that reach nothing has to be told so, and one file
  // that does reach has to bring the whole Mac back.
  // #237's own files, 2026-10-03.
  const docsOnly = ['PLAN.md', '.github/workflows/status.yml', 'scripts/closedruns.mjs'];
  const one = [...docsOnly, 'src/App.tsx'];
  const verdicts = [
    [docsOnly.some(reachesMac), false, '#237 (PLAN.md, the closed-PR workflow and closedruns.mjs) skips the Mac'],
    [one.some(reachesMac), true, 'the same PR with one source file runs it'],
    [[].some(reachesMac), false, 'an empty diff skips it (nothing changed to prove)'],
  ];
  for (const [got, want, what] of verdicts) {
    if (got !== want) bad++;
    console.log(`${got === want ? ' ok  ' : ' FAIL'} ${what}`);
  }
  // The environment every child `--diff` below runs in. It is this job's, so
  // the child finds node, git and the token, but never this run's attempt:
  // on a re-run (GITHUB_RUN_ATTEMPT 2) a child that inherited it read the real
  // run's jobs, found the Mac shards that passed in attempt 1, and dropped them
  // from its answer, so the cases that want every shard got `mac=false` and the
  // logic shard went red on every re-run (#656's, PLAN.md 19ak-5). The child's
  // answer is about its scratch tree, never about this run, so it is always a
  // first attempt of no run.
  // Nor this run's repository: a push's child would read main's real runs for
  // its base (19ak-70a); its base is given as MAIN_BASE or there is none.
  // Nor how this run was called: `logic` runs this selftest inside main's own
  // batched run, whose CALL_MAIN would make every case below a main one.
  const { MAIN_BASE: _mb, CALL_MAIN: _cm, ...parentEnv } = process.env;
  const childEnv = (extra) => ({ ...parentEnv, GITHUB_RUN_ATTEMPT: '1', GITHUB_RUN_ID: '', GITHUB_REPOSITORY: '', ...extra });
  // And `--diff` itself, on a scratch repository with GitHub's shape: a base,
  // a PR branch, and a merge commit whose second parent is the PR's head.
  const runDiff = (changes, prHead, base = () => {}) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reach-'));
    const git = (...a) => execFileSync('git', a, { cwd: dir }).toString().trim();
    git('init', '-q', '-b', 'main');
    git('config', 'user.email', 'reach@example.invalid');
    git('config', 'user.name', 'reach');
    fs.mkdirSync(path.join(dir, 'scripts'));
    fs.mkdirSync(path.join(dir, 'docs'));
    fs.writeFileSync(path.join(dir, 'scripts/maconly.mjs'), 'export const x = 1;\n');
    fs.writeFileSync(path.join(dir, 'PLAN.md'), '# plan\n');
    base(dir);
    git('add', '-A');
    git('commit', '-qm', 'base');
    git('checkout', '-qb', 'pr');
    changes(git, dir);
    git('add', '-A');
    git('commit', '-qm', 'pr');
    const head = git('rev-parse', 'HEAD');
    git('checkout', '-q', 'main');
    git('merge', '-q', '--no-ff', '-m', 'merge', 'pr');
    const out = path.join(dir, 'out');
    fs.writeFileSync(out, '');
    try {
      execFileSync(process.execPath, [fileURLToPath(import.meta.url), '--diff'], {
        cwd: dir,
        stdio: 'pipe',
        env: childEnv({ GITHUB_EVENT_NAME: 'pull_request', GITHUB_BASE_REF: '', PR_HEAD: prHead ?? head, GITHUB_OUTPUT: out }),
      });
      return fs.readFileSync(out, 'utf8').trim().replace(/\n/g, ' ');
    } catch {
      return 'refused';
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  };
  // A tree with a manifest of two Mac shards and a Measure part (PLAN.md 19k):
  // a check script selects its own shard, a Measure check's none, and a
  // source file beside it every shard.
  const ALL = `shards=${JSON.stringify(MAC_SHARDS)}`;
  const withManifest = (dir) => {
    const w = (f, t) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), t); };
    w('package.json', JSON.stringify({ name: 'x', scripts: { b: 'node scripts/b.mjs' } }));
    w('scripts/a.mjs', 'export const a = 1;\n');
    w('scripts/b.mjs', "import './helper.mjs';\n");
    w('scripts/helper.mjs', 'export const h = 1;\n');
    w('scripts/c.mjs', 'export const c = 1;\n');
    w('scripts/d.mjs', 'export const d = 1;\n');
    w('src/x.ts', 'export const x = 1;\n');
    w('scripts/checks.json', JSON.stringify({
      shards: { measure: ['m'], mac: ['x', 'y'] },
      checks: [
        { name: 'A', shard: 'x', run: 'node scripts/a.mjs' },
        // Spelt in parts: the panel check reads every `npm run` in the source
        // as a command to run, and `b` is a script only in this scratch tree.
        { name: 'B', shard: 'y', run: ['npm', 'run', 'b'].join(' ') },
        { name: 'C', shard: 'm', run: 'node scripts/c.mjs' },
        { name: 'D', shard: 'm', run: 'node scripts/d.mjs', always: true },
      ],
    }));
  };
  const touch = (...fs_) => (git, dir) => { for (const f of fs_) fs.appendFileSync(path.join(dir, f), '// more\n'); };
  const diffs = [
    // A pull request never runs the Mac (PLAN.md 19ak-20), whatever it changes:
    // a document, a Mac check's own script, a source file.
    [runDiff((git, dir) => fs.appendFileSync(path.join(dir, 'PLAN.md'), 'shipped\n')), `mac=false ${ALL}`, '--diff: a PLAN.md-only PR skips the Mac'],
    [runDiff((git, dir) => fs.appendFileSync(path.join(dir, 'scripts/maconly.mjs'), '// more\n')), `mac=false ${ALL}`, '--diff: a PR changing a Mac script skips the Mac'],
    [runDiff(touch('scripts/a.mjs'), undefined, withManifest), `mac=false ${ALL}`, '--diff: a PR changing a Mac check\'s own script skips the Mac'],
    [runDiff(touch('scripts/a.mjs', 'src/x.ts'), undefined, withManifest), `mac=false ${ALL}`, '--diff: a PR changing a source file skips the Mac'],
    [runDiff((git, dir) => fs.appendFileSync(path.join(dir, 'PLAN.md'), 'x\n'), 'f'.repeat(40)), 'refused', '--diff: a HEAD that is not the merge of PR_HEAD is refused'],
  ];
  // Measure's selection rides the same output (PLAN.md 19k-4): a check
  // script's own check and the `always` ones, the always ones alone for a
  // document or another shard's script, every check for anything else.
  const MEASURE = [
    [touch('scripts/c.mjs'), 'parts=["m"] only=["C","D"]', 'a Measure check\'s script selects that check and the always ones'],
    [touch('scripts/a.mjs'), 'parts=["m"] only=["D"]', 'a Mac check\'s script selects only the always ones in Measure'],
    [(git, dir) => fs.appendFileSync(path.join(dir, 'PLAN.md'), 'shipped\n'), 'parts=["m"] only=["D"]', 'a document no check reads selects only the always ones'],
    [touch('src/x.ts'), 'parts=["m"] only=', 'a source file runs Measure in full'],
    [touch('scripts/c.mjs', 'src/x.ts'), 'parts=["m"] only=', 'a check script with a source file runs Measure in full'],
    [touch('scripts/never-traced.mjs'), 'parts=["m"] only=', 'a script no check traces runs Measure in full'],
  ];
  // The parts a pull request runs (PLAN.md 19ak-20): a tree whose manifest
  // names `shards.pr` runs only those parts, and a selection that falls wholly
  // outside them runs them in full. Every such run says "partial" to the gate.
  const withPr = (pr) => (dir) => {
    withManifest(dir);
    const p = path.join(dir, 'scripts/checks.json');
    const m = JSON.parse(fs.readFileSync(p, 'utf8'));
    m.shards = { measure: ['m', 'n'], mac: ['x', 'y'], pr };
    m.checks.push({ name: 'E', shard: 'n', run: 'node scripts/e.mjs' });
    fs.writeFileSync(path.join(dir, 'scripts/e.mjs'), 'export const e = 1;\n');
    fs.writeFileSync(p, JSON.stringify(m));
  };
  for (const [mut, pr, want, what] of [
    [touch('src/x.ts'), ['m'], 'parts=["m"] only=', 'a source file runs only the PR\'s parts, in full'],
    [touch('scripts/e.mjs'), ['m'], 'parts=["m"] only=["D","E"]', 'a check outside the PR\'s parts is not run on the PR'],
    [touch('scripts/c.mjs'), ['n'], 'parts=["n"] only=', 'a selection wholly outside the PR\'s parts runs them in full'],
  ]) {
    const raw = runDiff(mut, undefined, withPr(pr));
    const got = raw.replace(/^.* (parts=)/, '$1');
    if (got !== want) bad++;
    console.log(`${got === want ? ' ok  ' : ' FAIL'} --diff: ${what}${got === want ? '' : ` — got ${got}`}`);
  }
  // The slow checks and the sound parts wait for main unless the diff is
  // theirs (PLAN.md 19ak-20b); the rules' own cases are in prchecks.mjs, and
  // these are the output the workflow reads.
  const withSlow = (dir) => {
    withManifest(dir);
    const p = path.join(dir, 'scripts/checks.json');
    const m = JSON.parse(fs.readFileSync(p, 'utf8'));
    m.shards = { measure: ['m', 'sound', 'lab'], mac: ['x', 'y'], pr: ['m', 'sound'] };
    m.checks.push({ name: 'E', shard: 'm', pr: 'own', run: 'node scripts/e.mjs' }, { name: 'S', shard: 'sound', run: 'node scripts/s.mjs' }, { name: 'L', shard: 'lab', minutes: 1, run: 'node scripts/l.mjs' });
    for (const f of ['e', 's', 'l']) fs.writeFileSync(path.join(dir, `scripts/${f}.mjs`), `export const ${f} = 1;\n`);
    fs.writeFileSync(p, JSON.stringify(m));
  };
  for (const [mut, want, what] of [
    [touch('src/x.ts'), 'parts=["m"] only=["C","D"]', 'a source file runs the quick checks, and the slow and sound ones wait'],
    [touch('src/x.ts', 'scripts/e.mjs'), 'parts=["m"] only=["C","D","E"]', 'with a slow check\'s own script beside it, that one runs too'],
    [touch('src/x.ts', 'scripts/s.mjs'), 'parts=["m","sound"] only=["C","D","S"]', 'and a sound check\'s own script brings its part back'],
    [touch('scripts/s.mjs'), 'parts=["m","sound"] only=["D","S"]', 'a narrowed run keeps the check it was narrowed to'],
  ]) {
    const got = runDiff(mut, undefined, withSlow).replace(/^.* (parts=)/, '$1');
    if (got !== want) bad++;
    console.log(`${got === want ? ' ok  ' : ' FAIL'} --diff: ${what}${got === want ? '' : ` — got ${got}`}`);
  }
  for (const [mut, want, what] of MEASURE) {
    const got = runDiff(mut, undefined, withManifest).replace(/^.* (parts=)/, '$1');
    if (got !== want) bad++;
    console.log(`${got === want ? ' ok  ' : ' FAIL'} --diff: ${what}${got === want ? '' : ` — got ${got}`}`);
  }
  // Main's batched run (PLAN.md 19ak-70a), on a scratch main of two commits, the
  // second a squash merge: a manifest with a node part, lab parts whose checks
  // open the lab and import one source file each (or none), a browser part
  // whose two checks open the app, and one `always` lab check: twelve lab and
  // browser checks, so a quarter is three. The node part always runs whole; a
  // diff reaching three or fewer runs those, a wider one runs none of them.
  const withMain = (dir) => {
    const w = (f, t) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), t); };
    w('package.json', JSON.stringify({ name: 'x', scripts: {} }));
    // Each module does something on import: esbuild leaves a module with no
    // side effects and no used export out of its metafile's inputs.
    w('scripts/lab.mjs', 'globalThis.lab = 1;\n');
    w('scripts/l.mjs', 'export const l = 1;\n');
    w('scripts/a.mjs', "import './lab.mjs';\nimport '../src/a.ts';\n");
    w('scripts/b.mjs', "import './lab.mjs';\nimport '../src/b.ts';\n");
    w('scripts/w.mjs', 'export const w = 1;\n');
    w('scripts/c.mjs', "import './lab.mjs';\n");
    w('src/a.ts', 'globalThis.a = 1;\n');
    w('src/b.ts', 'globalThis.b = 1;\n');
    w('mac/App.swift', '// app\n');
    w('scripts/checks.json', JSON.stringify({
      shards: { measure: ['logic', 'lab', 'lab2', 'lab3', 'browser'], mac: ['x'], pr: ['logic'] },
      checks: [
        { name: 'L', shard: 'logic', run: 'node scripts/l.mjs' },
        { name: 'A', shard: 'lab', run: 'node scripts/a.mjs' },
        { name: 'B', shard: 'lab2', run: 'node scripts/b.mjs' },
        { name: 'W', shard: 'browser', run: 'node scripts/w.mjs' },
        { name: 'V', shard: 'browser', run: 'node scripts/w.mjs' },
        { name: 'C1', shard: 'lab3', run: 'node scripts/c.mjs', always: true },
        ...[2, 3, 4, 5, 6, 7, 8].map((i) => ({ name: `C${i}`, shard: 'lab3', run: 'node scripts/c.mjs' })),
        { name: 'X', shard: 'x', run: 'node scripts/l.mjs' },
      ],
    }));
  };
  const runPush = (changes, env = {}) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reach-main-'));
    const git = (...a) => execFileSync('git', a, { cwd: dir }).toString().trim();
    git('init', '-q', '-b', 'main');
    git('config', 'user.email', 'reach@example.invalid');
    git('config', 'user.name', 'reach');
    withMain(dir);
    fs.writeFileSync(path.join(dir, 'PLAN.md'), '# plan\n');
    git('add', '-A');
    git('commit', '-qm', 'base');
    const base = git('rev-parse', 'HEAD');
    changes(git, dir);
    git('add', '-A');
    git('commit', '-qm', 'squash');
    const out = path.join(dir, 'out');
    fs.writeFileSync(out, '');
    try {
      execFileSync(process.execPath, [fileURLToPath(import.meta.url), '--diff'], {
        cwd: dir,
        stdio: 'pipe',
        env: childEnv({ GITHUB_EVENT_NAME: 'workflow_dispatch', CALL_MAIN: 'true', CALL_MAC: 'false', MAIN_BASE: base, GITHUB_OUTPUT: out, ...env }),
      });
      return fs.readFileSync(out, 'utf8').trim().replace(/\n/g, ' ').replace(/^.* (parts=)/, '$1');
    } catch (e) {
      return `error ${String(e.stderr ?? e.message).split('\n')[0]}`;
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  };
  // Two of the lines below need esbuild: `--diff` on main reads what each check
  // imports with it, and without it the script rightly widens to every lab and
  // browser check and leaves them to the full sweep. In a clone with no
  // `npm install` those two then read as a fault in the selection, which is how
  // they were reported (19ak-81: both failed in a fresh cloud session, and both
  // passed after the install, with nothing else changed). So say what is missing
  // on a line of its own. The two stay red: what they hold was not measured.
  if (!(await loadEsbuild())) {
    bad++;
    console.log(' FAIL esbuild loads, to read what each check imports (npm ci): the two `--diff on main` lines that pick some lab checks cannot hold without it');
  }
  const SWEEP = 'parts=["logic","lab3"] only=["L","C1"]';
  for (const [mut, env, want, what] of [
    [touch('src/a.ts'), {}, 'parts=["logic","lab","lab3","browser"] only=["L","A","W","V","C1"]', 'a source file runs the lab check importing it and the app\'s checks (three of twelve), not the other lab checks'],
    [touch('scripts/b.mjs'), {}, 'parts=["logic","lab2","lab3"] only=["L","B","C1"]', 'a lab check\'s own script runs that check alone of the lab and browser, with the `always` one'],
    [(git, dir) => fs.appendFileSync(path.join(dir, 'PLAN.md'), 'shipped\n'), {}, SWEEP, 'a document runs no lab or browser check but the `always` one'],
    [touch('mac/App.swift'), {}, SWEEP, 'the native app\'s source runs no lab or browser check but the `always` one'],
    [touch('src/a.ts', 'src/b.ts'), {}, SWEEP, 'a diff reaching four of twelve leaves them to the full sweep'],
    [(git, dir) => fs.writeFileSync(path.join(dir, 'package-lock.json'), '{}\n'), {}, SWEEP, 'a file no rule places (the lockfile) leaves them to the sweep'],
    [touch('scripts/lab.mjs'), {}, SWEEP, 'the lab itself leaves them to the sweep'],
    [touch('src/a.ts'), { MAIN_BASE: '' }, SWEEP, 'no base (no run of main answered) leaves them to the sweep'],
    [touch('src/a.ts'), { MAIN_BASE: 'f'.repeat(40) }, SWEEP, 'a base git cannot find leaves them to the sweep'],
    // A run by hand never reads a diff: every part of this script's own tree.
    // Main's batched run is started by a dispatch too (mainchecks.yml), so it is
    // the caller's word that tells them apart, and never the event.
    [touch('src/a.ts'), { CALL_MAIN: 'false' }, `parts=${JSON.stringify(loadManifest().shards.measure)} only=`, 'a run by hand runs every part'],
    [touch('src/a.ts'), { GITHUB_EVENT_NAME: 'schedule', CALL_MAIN: 'false' }, `parts=${JSON.stringify(loadManifest().shards.measure)} only=`, 'the full sweep (sweep.yml) runs every part'],
  ]) {
    const got = runPush(mut, env);
    if (got !== want) bad++;
    console.log(`${got === want ? ' ok  ' : ' FAIL'} --diff on main: ${what}${got === want ? '' : ` — got ${got}`}`);
  }
  // Which run of main is the base: the newest, other than this one, whose
  // reach job is green and whose lab and browser parts all ran.
  const J = (reach, ...lab) => [{ name: 'Checks / What the change reaches', conclusion: reach }, ...lab.map((c, i) => ({ name: `Checks / Measure · lab${i || ''}`, conclusion: c })), { name: 'Checks / Measure · logic', conclusion: 'cancelled' }];
  const runsOf = { 9: J('success', 'success'), 8: J('success', 'failure', 'cancelled'), 7: J('cancelled'), 6: J('success', 'failure', 'success'), 5: J('success', 'success') };
  const RUNS = [9, 8, 7, 6, 5].map((id) => ({ id, head_sha: `sha${id}` }));
  for (const [got, want, what] of [
    [pickBase(RUNS, (id) => runsOf[id], 9), 'sha6', 'base: skips this run, a run with a cancelled lab part and a run whose suite never started'],
    [pickBase(RUNS.slice(4), (id) => runsOf[id], 9), 'sha5', 'base: a red but whole run counts'],
    [pickBase(RUNS.slice(1, 3), (id) => runsOf[id], 9), null, 'base: none when no run qualifies'],
  ]) {
    if (got !== want) bad++;
    console.log(`${got === want ? ' ok  ' : ' FAIL'} ${what}${got === want ? '' : ` — got ${got}`}`);
  }
  // The caller's switch: only a call that is not a PR's run, with mac false.
  const call = (env) => {
    const out = path.join(os.tmpdir(), `reach-call-${process.pid}`);
    fs.writeFileSync(out, '');
    execFileSync(process.execPath, [fileURLToPath(import.meta.url), '--diff'], { stdio: 'pipe', env: childEnv({ ...env, GITHUB_OUTPUT: out }) });
    const r = fs.readFileSync(out, 'utf8').trim().replace(/\n/g, ' ');
    fs.rmSync(out);
    return r;
  };
  diffs.push(
    [call({ GITHUB_EVENT_NAME: 'workflow_dispatch', CALL_MAIN: 'true', CALL_MAC: 'false' }), `mac=false ${ALL}`, 'main\'s batched run, which always leaves the Mac out, runs no Mac shard'],
    [call({ GITHUB_EVENT_NAME: 'push', CALL_MAC: 'true' }), `mac=true ${ALL}`, 'a caller that asked for the Mac on a push would still get every shard'],
    [call({ GITHUB_EVENT_NAME: 'workflow_dispatch', CALL_MAC: '' }), `mac=true ${ALL}`, 'a run by hand runs every shard'],
    [call({ GITHUB_EVENT_NAME: 'schedule', CALL_MAC: 'false' }), `mac=false ${ALL}`, 'the full sweep runs no Mac shard on a night its probe named none'],
    [call({ GITHUB_EVENT_NAME: 'schedule', CALL_MAC: 'true' }), `mac=true ${ALL}`, 'and every Mac shard on a night the MacBook Pro is free'],
    [(() => { try { return call({ GITHUB_EVENT_NAME: 'pull_request', CALL_MAC: 'false', PR_HEAD: '' }); } catch { return 'refused'; } })(), 'refused', 'a PR run ignores the caller\'s switch (and, outside a merge commit, is refused)'],
  );
  for (const [raw, want, what] of diffs) {
    const got = raw.replace(/ parts=.*$/, '');
    if (got !== want) bad++;
    console.log(`${got === want ? ' ok  ' : ' FAIL'} ${what}${got === want ? '' : ` — got ${got}`}`);
  }
  if (bad) process.exit(1);
}

// Run, not imported (quick.mjs imports `shipsToSite`).
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (!isMain) {
  // imported
} else if (process.argv.includes('--reaching')) {
  // Paths on stdin, one a line; prints those that can reach a Mac shard, or
  // with `--site` those the live site is built from (the deploy gate's rule 5).
  const lines = fs.readFileSync(0, 'utf8').split('\n').filter(Boolean);
  for (const l of lines) if (process.argv.includes('--site') ? shipsToSite(l) : reachesMac(l)) console.log(l);
} else if (process.argv.includes('--diff')) {
  const event = process.env.GITHUB_EVENT_NAME;
  let mac = true;
  let shards = MAC_SHARDS;
  let why = `a ${event || 'local'} run reaches the Mac without asking`;
  // Measure's selection (PLAN.md 19k-4): every part in full, unless this is a
  // pull request whose diff is only check scripts, manifest entries, npm
  // scripts and documents. `only` empty is every check.
  let parts = loadManifest().shards.measure;
  let only = '';
  if (event !== 'pull_request' && process.env.CALL_MAC === 'false') {
    // The caller left the Mac out. Main's batched run always does (the Mac
    // shards moved to the full sweep in fix 2 of the dev audit of
    // 2026-12-24, PLAN.md 50h-10), and the sweep does on a night its
    // probe did not find the MacBook Pro free (scripts/macrunner.mjs).
    mac = false;
    why = 'the caller left the Mac out (main\'s batched run does; the sweep does on a night the MacBook Pro is not free); Measure runs, the Mac does not';
  }
  if (event !== 'pull_request' && process.env.CALL_MAIN === 'true') {
    // Main's batched run (mainchecks.yml, PLAN.md 19ak-70a): every Measure part that is not lab or
    // browser in full, and of the lab and browser checks only those the diff
    // since main's last answered run reaches, when that is a quarter of them or
    // fewer (`selectMain`). A wider reach, or anything this cannot read (no
    // base, a base git cannot fetch), leaves them to the full sweep
    // (sweep.yml), which runs every part on main's head.
    const git = (...a) => execFileSync('git', a, { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
    const take = (m) => {
      parts = m.parts;
      only = m.all ? '' : JSON.stringify(m.names);
      const lab = m.parts.filter((s) => SWEPT.test(s));
      console.log(`::notice title=measure::${m.deferred ? 'lab and browser deferred to the full sweep' : `partial: ${m.names.length} checks`} in ${parts.join(', ')}${lab.length ? '' : ' (no lab or browser part)'}`);
    };
    try {
      const { base, why: from } = await mainBase();
      if (!base) throw new Error(from);
      try { git('cat-file', '-e', `${base}^{commit}`); } catch { git('fetch', '--no-tags', '--depth=1', 'origin', base); }
      const files = git('diff', '--name-only', '--no-renames', base, 'HEAD').split('\n').filter(Boolean);
      const before = atCommit(base, git), after = atCommit('HEAD', git);
      const esbuild = await loadEsbuild();
      const readsOf = esbuild ? await checkReads(after.manifest, after.pkg?.scripts ?? {}, esbuild, process.cwd()) : null;
      const m = selectMain(files, { before, after, root: process.cwd(), readsOf });
      console.log(`Measure on main, ${files.length} files since ${base.slice(0, 7)} (${from}): ${m.why}`);
      take(m);
    } catch (e) {
      // The tree being measured, which in CI is this script's own tree
      // (loadManifest) and in the selftest a scratch one. Unreadable is wide:
      // the sweep runs what this could not place.
      let manifest = loadManifest();
      try { manifest = atCommit('HEAD', git).manifest ?? manifest; } catch { /* keep this tree's */ }
      const m = selectMain([], { after: { manifest }, readsOf: null });
      console.log(`Measure on main: ${String(e.message).split('\n')[0]}; lab and browser checks wait for the full sweep`);
      take(m);
    }
  } else if (event === 'pull_request') {
    const git = (...a) => execFileSync('git', a).toString();
    const second = git('rev-parse', 'HEAD^2').trim();
    if (!process.env.PR_HEAD || second !== process.env.PR_HEAD) {
      throw new Error(`HEAD is not GitHub's merge of the PR's head ${process.env.PR_HEAD} (its second parent is ${second})`);
    }
    const files = git('diff', '--name-only', '--no-renames', 'HEAD^1', 'HEAD').split('\n').filter(Boolean);
    const reaching = files.filter(reachesMac);
    const before = atCommit('HEAD^1', git), after = atCommit('HEAD', git);
    if (after.manifest) {
      parts = after.manifest.shards.measure;
      const m = selectMeasure(files, { before, after, root: process.cwd() });
      console.log(`Measure: ${m.all ? `every check (${m.why})` : m.why}`);
      if (!m.all && m.parts.length) {
        parts = m.parts;
        only = JSON.stringify(m.names);
      }
      // A pull request runs only the Measure parts the manifest names for it
      // (PLAN.md 19ak-20): the node checks, the typecheck and the build. The
      // rest of Measure, Chromium and the lab on SwiftShader, goes to main's
      // batched run and the full sweep. Of 93 PR runs from 2026-11-14 to 11-21, 52 went
      // red, and every line behind them was a browser, lab or Mac check timing
      // a page or a plate on a slow or busy runner (the intro's loading line,
      // the startup's "moving for good", the ear behind the wall, a film's one
      // pixel, AAC); the owner's call, 2026-11-22: off the PRs. A selection none of whose checks is in them (never yet: the `always`
      // checks are in `logic`) runs them in full rather than nothing.
      const pr = after.manifest.shards.pr;
      if (pr) {
        const kept = parts.filter((p) => pr.includes(p));
        if (kept.length) parts = kept;
        else { parts = pr; only = ''; }
      }
      // And in those parts the slow checks, and all of sound, wait for main
      // unless the diff is theirs (PLAN.md 19ak-20b, prchecks.mjs). What the
      // scripts import into src/ takes esbuild, which the pull request's one
      // job has by now: this runs after its `npm ci`.
      const names = only ? new Set(JSON.parse(only)) : null;
      const picked = after.manifest.checks.filter((c) => parts.includes(c.shard) && (!names || names.has(c.name)));
      if (picked.some(waitsForMain)) {
        const esbuild = await loadEsbuild();
        const readsOf = esbuild ? await checkReads(after.manifest, after.pkg?.scripts ?? {}, esbuild, process.cwd()) : null;
        const s = prSplit(picked, files, { before, after, root: process.cwd(), readsOf });
        console.log(`Slow checks that are this change's own: ${s.own.map((c) => c.name).join('; ') || 'none'}. Waiting for main: ${s.wait.length}${esbuild ? '' : ' (esbuild did not load, so only what the scripts name is known)'}`);
        if (s.wait.length && s.run.length) {
          only = JSON.stringify([...new Set(s.run.map((c) => c.name))]);
          parts = parts.filter((p) => s.run.some((c) => c.shard === p));
        }
      }
      // For the deploy gate (deploygate.sh): such a run is not evidence for a
      // tree's whole Measure, so a deploy never trusts it and runs Measure.
      if (parts.length < after.manifest.shards.measure.length || only) {
        console.log(`::notice title=measure::partial: ${only ? `${JSON.parse(only).length} checks in ` : ''}${parts.join(', ')}`);
      }
    }
    // No Mac on a pull request (PLAN.md 19ak-20). The Mac shards, every one,
    // run once a night on main's head (sweep.yml, 50h-10), and nothing waits
    // for them: a blank or broken plate that only a Mac sees is live until the
    // night finds it, which is the owner's choice of 19ak-21. What this
    // took out: the per-shard selection (19k, 19ak-2), carrying an earlier
    // run's Mac result (19i) and a re-run skipping the shards that passed
    // (19ak-3a), all of which existed to make a PR's Mac run cheaper.
    mac = false;
    why = `a pull request runs no Mac shard (19ak-20); ${reaching.length} of ${files.length} changed files reach one, and the full sweep runs them all`;
  }
  console.log(why);
  // The matrix needs a list even when the shards are skipped (`mac=false`),
  // so then it is every shard, which nothing runs.
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `mac=${mac}\nshards=${JSON.stringify(mac ? shards : MAC_SHARDS)}\nparts=${JSON.stringify(parts)}\nonly=${only}\n`);
} else {
  await selftest();
}
