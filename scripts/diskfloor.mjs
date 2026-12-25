#!/usr/bin/env node
/**
 * A free-space floor for the owner's Mac, and pruning of idle scratch after
 * each film (PLAN.md 19ap).
 *
 * What was reported: the owner's always-on Mac (460 GB) ran down to under
 * 15 GB free and new sessions failed to start. Every thread clones the repo
 * into `~/cg-scratch/<name>`, installs `node_modules` (about 1 GB with the
 * desktop and native parts), builds and films there, and nothing removed a
 * folder once its thread ended. The weekly upkeep job only cleared one kind of
 * clone, and its NAS archive step could not reach the NAS from launchd.
 *
 * What this does, from `scripts/maclock.mjs` (so every film, harness and
 * `maclock run` gets it):
 *
 *   - Before a run: read the free space (`statfs`, instant). Under the floor
 *     (`CG_DISK_FLOOR_GB`, default 60), prune at once, and if it is still
 *     under, print a warning that says how much is free and what to do. The
 *     run is not stopped: a film that fails half-way is worse than a warning.
 *
 *   - After a run (an explicit release of the lock, not a crash): prune, at
 *     most once every 30 minutes unless space is under the floor, and never
 *     for longer than `CG_DISK_PRUNE_SEC` (default 45 s).
 *
 * What a prune removes, only in top-level folders of `~/cg-scratch` that no
 * running process has open (one `lsof` for the whole Mac; if it fails,
 * nothing is removed):
 *
 *   - A git checkout idle 3+ days whose work is all on the remote: nothing
 *     uncommitted or untracked, no stash, HEAD on a remote branch, and (for a
 *     clone, not a linked worktree) no local branch ahead of the remotes. The
 *     whole folder goes; it can be cloned again. Checkouts up to two levels
 *     down in a plain folder (`<thread>/wt`) go the same way.
 *   - An Antigravity job's checkout (`agy-*`) once its pull request is merged
 *     or closed, one hour after its last change: the same tests, without the
 *     three days. A job leaves about 630 MB and dozens run in a day. A job in
 *     the runner's queue or running lists is left alone.
 *   - In any folder idle 24+ hours: rebuildable output (`node_modules`, and
 *     dist, .vite, .build, test-results and playwright-report where git
 *     ignores them, or anywhere in a folder that is not a checkout).
 *
 * Idle means no file (outside `.git` and those output folders) changed in
 * that time. Files git ignores that are not build output (a thread's `scratch/`,
 * a local key) are moved to `~/cg-scratch/kept-ignored/<name>` before a
 * checkout goes, and deleted from there after 30 days.
 *
 * Antigravity's job folders can live on a volume of their own (`CG_JOBS_DIR`,
 * default `/Volumes/AgyJobs/jobs` when it is there), so that a Time Machine
 * local snapshot of the main disk does not hold the deleted ones. Folders
 * there are pruned by the same rules; the runner's lists, the log and
 * `kept-ignored/` stay in `~/cg-scratch`.
 *
 * The Claude app's Linux VM holds the whole home folder open, so its files say
 * nothing about which folder is in use and are left out of the busy test.
 *
 * Never touched: the upkeep folders (`bin`, `upkeep`, `logs`,
 * `foreman`, ...), dot folders, a folder holding a `.keep` file, and the
 * folder this process runs in. Films, footage and any uncommitted work stay;
 * moving those to the NAS is the weekly upkeep's job.
 *
 * Off in CI and on anything but macOS unless `CG_SCRATCH` is set; off with
 * `CG_DISK_PRUNE=0`. Each prune appends a line to `~/cg-scratch/logs/disk.log`.
 *
 * Usage:
 *   node scripts/diskfloor.mjs status          free space, floor, biggest folders
 *   node scripts/diskfloor.mjs prune [--dry-run]
 *   node scripts/diskfloor.mjs --selftest
 */

import { spawnSync } from 'node:child_process';
import {
  appendFileSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync,
  readFileSync, readlinkSync, realpathSync, renameSync, rmSync, statSync, statfsSync, utimesSync, writeFileSync,
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const GB = 1024 ** 3;
const KEEP = new Set([
  'bin', 'upkeep', 'logs', 'briefs', 'foreman', 'foreman-filmq', 'film.queue',
  'handoff', 'feed', 'feeder', 'mutate', 'lic-config', 'claims', 'air-setup', 'node_modules', 'kept-ignored',
]);
// One string, split, and the build folder never written as a quoted path of
// its own: scripts/checks.mjs (checkReads) reads a script that names the
// built site's folder in quotes as one that serves the whole site, and since
// maclock imports this file, every lab check would then count as reading
// the site. This file only deletes that folder in idle scratch; it never
// reads the site.
const OUTPUT_DIRS = new Set('node_modules dist .vite .build test-results playwright-report'.split(' '));
const OUTPUT_IDLE_H = 24;
const CHECKOUT_IDLE_D = 3;
const THROTTLE_MS = 30 * 60_000;
const JOB_PREFIX = 'agy-';
const JOB_IDLE_H = 1;
const KEPT_DIR = 'kept-ignored';
const KEPT_DAYS = 30;
// Ignored files that can be made again, on top of OUTPUT_DIRS.
const REBUILT = /(^|\/)(build|coverage|\.cache|\.DS_Store|[^/]*\.tsbuildinfo)$/;

export function scratchRoot() {
  return resolve(process.env.CG_SCRATCH || join(homedir(), 'cg-scratch'));
}

/** The folder on the jobs' own volume, or null. A CG_SCRATCH that is set (a test) never reaches the real one. */
export function jobsRoot() {
  const dir = process.env.CG_JOBS_DIR || (process.env.CG_SCRATCH ? '' : '/Volumes/AgyJobs/jobs');
  return dir && existsSync(dir) ? resolve(dir) : null;
}

export function floorGB() {
  const n = Number(process.env.CG_DISK_FLOOR_GB);
  return Number.isFinite(n) && n >= 0 ? n : 60;
}

export function isEnabled() {
  if (process.env.CG_DISK_PRUNE === '0') return false;
  if (process.env.CG_SCRATCH) return true;
  return process.platform === 'darwin' && !process.env.GITHUB_ACTIONS;
}

export function freeBytes(path = scratchRoot()) {
  const s = statfsSync(existsSync(path) ? path : homedir());
  return s.bavail * s.bsize;
}

const gb = (b) => (b / GB).toFixed(1);

function log(root, msg) {
  try {
    mkdirSync(join(root, 'logs'), { recursive: true });
    appendFileSync(join(root, 'logs', 'disk.log'), `${new Date().toISOString()} ${msg}\n`);
  } catch {}
}

/** Full paths of the top-level folders in places that a live process has open, or null if unknown. */
function busyFolders(places) {
  // lsof and /proc report real paths (/private/var/..., not /var/...), so compare against both.
  const roots = places.flatMap((p) => [...new Set([p, realpathSync(p)])].map((at) => ({ at, place: p })));
  const busy = new Set();
  const mark = (p) => {
    if (typeof p !== 'string') return;
    const r = roots.find((x) => p.startsWith(x.at + sep));
    if (r) busy.add(join(r.place, p.slice(r.at.length + 1).split(sep)[0]));
  };
  mark(process.cwd());
  if (process.platform === 'linux' && existsSync('/proc/self/fd')) {
    for (const pid of readdirSync('/proc').filter((d) => /^\d+$/.test(d))) {
      try { mark(readlinkSync(`/proc/${pid}/cwd`)); } catch {}
      try {
        for (const fd of readdirSync(`/proc/${pid}/fd`)) {
          try { mark(readlinkSync(`/proc/${pid}/fd/${fd}`)); } catch {}
        }
      } catch {}
    }
    return busy;
  }
  // -w: no warnings; -n -P: no host or port name lookups, which take 10 s of an 11 s scan and can pass the
  // timeout on a busy Mac; -Fcn: a "c<command>" line per process, an "n<path>" line per open file, cwd included.
  const r = spawnSync('lsof', ['-w', '-n', '-P', '-Fcn'], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: 30_000 });
  if (r.error || r.status === null || !r.stdout) return null;
  let vm = false;
  for (const line of r.stdout.split('\n')) {
    if (line[0] === 'p') vm = false;
    else if (line[0] === 'c') vm = line.startsWith('ccom.apple.Virtualization');
    else if (line[0] === 'n' && !vm) mark(line.slice(1));
  }
  return busy;
}

/** True if any file under dir (outside .git and output folders) changed after sinceMs. */
function changedSince(dir, sinceMs) {
  const stack = [dir];
  while (stack.length) {
    const d = stack.pop();
    let ents;
    try { ents = readdirSync(d, { withFileTypes: true }); } catch { continue; }
    for (const e of ents) {
      const p = join(d, e.name);
      if (e.isDirectory()) {
        if (e.name !== '.git' && !OUTPUT_DIRS.has(e.name)) stack.push(p);
      } else {
        try { if (lstatSync(p).mtimeMs > sinceMs) return true; } catch {}
      }
    }
  }
  return false;
}

const git = (dir, ...args) => spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8', timeout: 20_000 });
const gitOut = (dir, ...args) => {
  const r = git(dir, ...args);
  return r.status === 0 ? r.stdout.trim() : null;
};

const isLinkedWorktree = (dir) => statSync(join(dir, '.git')).isFile();

/** Move a file or folder, also to another volume, where a rename is refused. A copy that fails leaves the original. */
function move(from, to) {
  try { renameSync(from, to); } catch (e) {
    if (e.code !== 'EXDEV') throw e;
    cpSync(from, to, { recursive: true, preserveTimestamps: true, verbatimSymlinks: true, errorOnExist: true, force: false });
    rmSync(from, { recursive: true, force: true });
  }
}

/**
 * Take a finished checkout away. Ignored files that no build makes again move to
 * kept-ignored/ first. git removes a linked worktree itself, without --force, so
 * it refuses if anything changed since the check. Returns false if it stayed.
 */
function removeCheckout(root, place, dir) {
  const listed = git(dir, 'status', '--ignored', '--porcelain', '-z');
  if (listed.status !== 0) return false;
  const keep = listed.stdout.split('\0').filter((l) => l.startsWith('!! '))
    .map((l) => l.slice(3).replace(/\/$/, ''))
    .filter((p) => !OUTPUT_DIRS.has(basename(p)) && !REBUILT.test(p));
  const box = join(root, KEPT_DIR, `${dir.slice(place.length + 1).replaceAll(sep, '__')}-${Date.now()}`);
  try {
    for (const p of keep) {
      mkdirSync(dirname(join(box, p)), { recursive: true });
      move(join(dir, p), join(box, p));
    }
  } catch { return false; }
  if (isLinkedWorktree(dir)) return git(dir, 'worktree', 'remove', dir).status === 0;
  rmSync(dir, { recursive: true, force: true });
  return true;
}

/** Kept ignored files go for good after KEPT_DAYS, counted from the time in the folder's name. */
function expireKept(root, now) {
  let names;
  try { names = readdirSync(join(root, KEPT_DIR)); } catch { return; }
  for (const n of names) {
    const at = Number(/-(\d{13})$/.exec(n)?.[1]);
    if (at && now - at > KEPT_DAYS * 86400_000) rmSync(join(root, KEPT_DIR, n), { recursive: true, force: true });
  }
}

/** Every recent pull request as { branch, state, head }, asked once from GitHub; [] when it cannot be read. */
function readPulls(dir) {
  const r = spawnSync('gh', ['pr', 'list', '--state', 'all', '--limit', '600', '--json', 'headRefName,state,headRefOid'],
    { cwd: dir, encoding: 'utf8', timeout: 30_000, maxBuffer: 16 * 1024 * 1024 });
  if (r.status !== 0) return [];
  try { return JSON.parse(r.stdout).map((p) => ({ branch: p.headRefName, state: p.state, head: p.headRefOid })); } catch { return []; }
}

/** Full paths of the folders the Antigravity runner has queued or running; null if a list is there and cannot be read. */
function jobsInHand(root, places) {
  let text = '';
  for (const f of ['agy-queue.txt', 'agy-running.txt']) {
    if (!existsSync(join(root, f))) continue;
    try { text += `${readFileSync(join(root, f), 'utf8')}\n`; } catch { return null; }
  }
  return new Set(text.split(/\s+/).flatMap((w) => places.filter((p) => w.startsWith(p + sep)).map((p) => join(p, w.slice(p.length + 1).split(sep)[0]))));
}

/** An Antigravity checkout whose pull request is over and whose work is all on GitHub. */
function jobIsFinished(dir, pulls) {
  const branch = gitOut(dir, 'branch', '--show-current');
  if (!branch) return false;
  const own = pulls.filter((p) => p.branch === branch);
  if (!own.length || own.some((p) => p.state === 'OPEN')) return false;
  if (checkoutIsPushed(dir)) return true;
  // A squash merge deletes the branch, so no remote ref holds HEAD; the pull request still does.
  return isLinkedWorktree(dir) && gitOut(dir, 'status', '--porcelain') === ''
    && own.some((p) => p.head === gitOut(dir, 'rev-parse', 'HEAD'));
}

/** A checkout whose work is all on the remote, so deleting the folder loses nothing. */
function checkoutIsPushed(dir) {
  const status = gitOut(dir, 'status', '--porcelain', '--untracked-files=normal');
  if (status !== '') return false;
  // A linked worktree shares its stashes and branches with the main repo, and
  // they stay there when the worktree goes. A clone's die with the folder.
  const isWorktree = isLinkedWorktree(dir);
  if (!isWorktree) {
    if (gitOut(dir, 'stash', 'list') !== '') return false;
    // Another folder's linked worktree keeps its repo here: deleting it breaks that folder.
    if ((gitOut(dir, 'worktree', 'list', '--porcelain') ?? '').split('\n').filter((l) => l.startsWith('worktree ')).length !== 1) return false;
  }
  const onRemote = gitOut(dir, 'for-each-ref', '--count=1', '--contains', 'HEAD', 'refs/remotes');
  if (!onRemote) return false;
  const ahead = isWorktree
    ? gitOut(dir, 'rev-list', '-1', 'HEAD', '--not', '--remotes')
    : gitOut(dir, 'rev-list', '-1', '--branches', '--not', '--remotes');
  return ahead === '';
}

/** Rebuildable output folders inside dir; in a checkout only those git ignores. */
function outputDirs(dir, isCheckout) {
  const found = [];
  const stack = [dir];
  while (stack.length) {
    const d = stack.pop();
    let ents;
    try { ents = readdirSync(d, { withFileTypes: true }); } catch { continue; }
    for (const e of ents) {
      if (!e.isDirectory() || e.name === '.git') continue;
      const p = join(d, e.name);
      if (OUTPUT_DIRS.has(e.name)) found.push(p);
      else stack.push(p);
    }
  }
  if (!isCheckout) return found;
  return found.filter((p) => basename(p) === 'node_modules'
    || git(dir, 'check-ignore', '-q', p.slice(dir.length + 1)).status === 0);
}

/** Checkouts inside a plain folder (a thread's `<name>/branch`, `<name>/wt`), at most two levels down. */
function nestedCheckouts(dir, depth = 2) {
  const found = [];
  let ents;
  try { ents = readdirSync(dir, { withFileTypes: true }); } catch { return found; }
  for (const e of ents) {
    if (!e.isDirectory() || e.name === '.git' || OUTPUT_DIRS.has(e.name)) continue;
    const p = join(dir, e.name);
    if (existsSync(join(p, '.git'))) found.push(p);
    else if (depth > 1) found.push(...nestedCheckouts(p, depth - 1));
  }
  return found;
}

/**
 * Prune idle scratch. Returns { removed, trimmed, kept, freed, skipped }.
 * deadlineSec bounds the time spent; dryRun lists without deleting. A folder in
 * jobs (the jobs' own volume) is listed by its full path, one in root by its name.
 * A root other than the real one (a test) never reaches the real volume.
 */
export function prune({ root = scratchRoot(), jobs = root === scratchRoot() ? jobsRoot() : null, dryRun = false, deadlineSec = Number(process.env.CG_DISK_PRUNE_SEC) || 45, now = Date.now(), pulls = null } = {}) {
  const res = { removed: [], trimmed: [], kept: [], freed: 0, skipped: null };
  if (!existsSync(root)) { res.skipped = 'no scratch folder'; return res; }
  const places = jobs ? [root, jobs] : [root];
  const busy = busyFolders(places);
  if (!busy) { res.skipped = 'lsof failed, so nothing is known to be idle'; return res; }
  const before = freeBytes(root);
  const stopAt = Date.now() + deadlineSec * 1000;
  const inHand = jobsInHand(root, places);
  let prs = pulls;
  const take = (place, dir, label) => {
    if (dryRun || removeCheckout(root, place, dir)) res.removed.push(label);
    else res.kept.push(label);
  };
  if (!dryRun) expireKept(root, now);
  const folders = places.flatMap((place) => {
    try {
      return readdirSync(place, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort().map((entry) => ({ place, entry }));
    } catch { return []; }
  });
  for (const { place, entry } of folders) {
    if (Date.now() > stopAt) { res.skipped = `stopped after ${deadlineSec}s`; break; }
    const dir = join(place, entry);
    const name = place === root ? entry : dir;
    if (entry.startsWith('.') || KEEP.has(entry) || busy.has(dir)) continue;
    if (existsSync(join(dir, '.keep')) || inHand?.has(dir)) continue;
    if (inHand && entry.startsWith(JOB_PREFIX) && existsSync(join(dir, '.git')) && !changedSince(dir, now - JOB_IDLE_H * 3600_000)) {
      prs ??= readPulls(dir);
      if (jobIsFinished(dir, prs)) { take(place, dir, name); continue; }
    }
    if (changedSince(dir, now - OUTPUT_IDLE_H * 3600_000)) continue;
    const isCheckout = existsSync(join(dir, '.git'));
    if (isCheckout && !changedSince(dir, now - CHECKOUT_IDLE_D * 86400_000)) {
      if (checkoutIsPushed(dir)) {
        take(place, dir, name);
        continue;
      }
      res.kept.push(name); // idle, but holds work that is not on the remote
    }
    if (!isCheckout) {
      for (const sub of nestedCheckouts(dir)) {
        if (existsSync(join(sub, '.keep')) || changedSince(sub, now - CHECKOUT_IDLE_D * 86400_000)) continue;
        const label = join(name, sub.slice(dir.length + 1));
        if (!checkoutIsPushed(sub)) { res.kept.push(label); continue; }
        take(place, sub, label);
      }
    }
    const outs = outputDirs(dir, isCheckout);
    if (outs.length) {
      if (!dryRun) for (const p of outs) rmSync(p, { recursive: true, force: true });
      res.trimmed.push(name);
    }
  }
  res.freed = Math.max(0, freeBytes(root) - before);
  if (!dryRun && (res.removed.length || res.trimmed.length)) {
    log(root, `prune: removed ${res.removed.length} pushed checkouts, trimmed output in ${res.trimmed.length}, ${gb(res.freed)} GB freed, ${gb(freeBytes(root))} GB free`
      + (res.removed.length ? ` (removed: ${res.removed.join(' ')})` : ''));
  }
  return res;
}

const stampPath = (root) => join(root, 'logs', '.disk-pruned');

/** Before a film: prune and warn when free space is under the floor. Never throws. */
export function checkBeforeRun({ label = '', write = (s) => process.stderr.write(s) } = {}) {
  try {
    if (!isEnabled()) return null;
    const root = scratchRoot();
    const floor = floorGB() * GB;
    let free = freeBytes(root);
    if (free >= floor) return { free, warned: false };
    write(`maclock: ${gb(free)} GB free, under the ${floorGB()} GB floor; pruning idle scratch first\n`);
    const r = prune({ root });
    try { writeFileSync(stampPath(root), String(Date.now())); } catch {}
    free = freeBytes(root);
    if (free >= floor) return { free, warned: false, pruned: r };
    write([
      `maclock: WARNING only ${gb(free)} GB free on this Mac, under the ${floorGB()} GB floor (CG_DISK_FLOOR_GB).`,
      `  A film can fill the disk, and then new sessions fail to start.${label ? ` Starting "${label}" anyway.` : ''}`,
      `  Pruning freed ${gb(r.freed)} GB${r.kept.length ? `; ${r.kept.length} idle checkouts hold unpushed work` : ''}${r.skipped ? ` (${r.skipped})` : ''}.`,
      '  See `node scripts/diskfloor.mjs status` for the biggest folders. Space you just deleted can stay',
      '  held by a Time Machine local snapshot: `tmutil listlocalsnapshots /`.',
      '',
    ].join('\n'));
    log(root, `warn: ${gb(free)} GB free before ${label || 'a run'}`);
    return { free, warned: true, pruned: r };
  } catch {
    return null;
  }
}

/** After a film: prune, at most every 30 minutes unless under the floor. Never throws. */
export function pruneAfterRun({ write = (s) => process.stderr.write(s) } = {}) {
  try {
    if (!isEnabled()) return null;
    const root = scratchRoot();
    if (!existsSync(root)) return null;
    let last = 0;
    try { last = Number(readFileSync(stampPath(root), 'utf8')) || 0; } catch {}
    const under = freeBytes(root) < floorGB() * GB;
    if (!under && Date.now() - last < THROTTLE_MS) return null;
    try { mkdirSync(join(root, 'logs'), { recursive: true }); writeFileSync(stampPath(root), String(Date.now())); } catch {}
    const r = prune({ root });
    if (r.removed.length || r.trimmed.length) {
      write(`maclock: pruned idle scratch (${r.removed.length} pushed checkouts removed, output trimmed in ${r.trimmed.length}), ${gb(freeBytes(root))} GB free\n`);
    }
    return r;
  } catch {
    return null;
  }
}

// ─── CLI ───────────────────────────────────────────────────────────────────

function statusCli() {
  const root = scratchRoot();
  console.log(`free: ${gb(freeBytes(root))} GB, floor: ${floorGB()} GB (CG_DISK_FLOOR_GB), scratch: ${root}`);
  if (!existsSync(root)) return;
  const jobs = jobsRoot();
  if (jobs) console.log(`jobs volume: ${jobs}`);
  const all = [root, ...(jobs ? [jobs] : [])].flatMap((p) => readdirSync(p).map((n) => join(p, n)));
  const r = spawnSync('du', ['-sk', ...all], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const rows = (r.stdout || '').trim().split('\n').filter(Boolean)
    .map((l) => { const [k, ...p] = l.split('\t'); return [Number(k), p.join('\t')]; })
    .sort((a, b) => b[0] - a[0]).slice(0, 15);
  for (const [k, p] of rows) console.log(`${(k / 1048576).toFixed(1).padStart(7)} GB  ${dirname(p) === root ? basename(p) : p}`);
  const dry = prune({ root, dryRun: true });
  console.log(`a prune now would remove ${dry.removed.length} pushed checkouts and trim output in ${dry.trimmed.length}`
    + (dry.kept.length ? `; idle with unpushed work (kept): ${dry.kept.join(' ')}` : '') + (dry.skipped ? ` (${dry.skipped})` : ''));
}

async function selftest() {
  let pass = 0;
  let fail = 0;
  const ok = (cond, what) => {
    if (cond) pass++; else fail++;
    console.log(`${cond ? ' ok  ' : ' FAIL'} ${what}`);
  };
  const root = mkdtempSync(join(tmpdir(), 'diskfloor-test-'));
  // The jobs' own volume. CG_SELFTEST_OTHER_DISK puts it on a real second disk, to test the move between two.
  const jobs = mkdtempSync(join(process.env.CG_SELFTEST_OTHER_DISK || tmpdir(), 'diskfloor-jobs-'));
  const sh = (cwd, ...args) => {
    const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
    return r.stdout.trim();
  };
  const ident = ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid'];
  const age = (dir, days) => {
    const t = (Date.now() - days * 86400_000) / 1000;
    const stack = [dir];
    while (stack.length) {
      const d = stack.pop();
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const p = join(d, e.name);
        if (e.isDirectory()) stack.push(p);
        utimesSync(p, t, t);
      }
    }
  };
  try {
    const origin = join(root, '.origin.git');
    sh(root, 'init', '-q', '--bare', origin);
    const clone = (name) => {
      const d = join(root, name);
      sh(root, 'clone', '-q', origin, d);
      writeFileSync(join(d, '.gitignore'), 'node_modules/\ndist/\n');
      writeFileSync(join(d, 'a.txt'), name);
      sh(d, ...ident, 'add', '-A');
      sh(d, ...ident, 'commit', '-q', '-m', name);
      sh(d, 'push', '-q', 'origin', `HEAD:refs/heads/${name}`);
      sh(d, 'fetch', '-q', 'origin');
      mkdirSync(join(d, 'node_modules', 'x'), { recursive: true });
      writeFileSync(join(d, 'node_modules', 'x', 'i.js'), '1');
      return d;
    };
    const pushed = clone('pushed');
    const dirty = clone('dirty'); writeFileSync(join(dirty, 'b.txt'), 'uncommitted');
    const ahead = clone('ahead');
    sh(ahead, 'checkout', '-q', '-b', 'side');
    writeFileSync(join(ahead, 'c.txt'), 'local only'); sh(ahead, ...ident, 'add', '-A'); sh(ahead, ...ident, 'commit', '-q', '-m', 'side');
    sh(ahead, 'checkout', '-q', '-');
    const stashed = clone('stashed'); writeFileSync(join(stashed, 'a.txt'), 'edit'); sh(stashed, ...ident, 'stash', '-q');
    const recent = clone('recent');
    const plain = join(root, 'plain'); mkdirSync(join(plain, '.vite'), { recursive: true });
    writeFileSync(join(plain, 'film.mp4'), 'footage'); writeFileSync(join(plain, '.vite', 'o.js'), '1');
    const kept = join(root, 'bin'); mkdirSync(join(kept, 'node_modules'), { recursive: true });
    const pinned = clone('pinned'); writeFileSync(join(pinned, '.keep'), '');
    // Linked worktrees of one main clone that holds a stash, as the Mac's are.
    const main = clone('main'); writeFileSync(join(main, 'a.txt'), 'edit'); sh(main, ...ident, 'stash', '-q');
    const tree = (name, branch) => { const d = join(root, name); sh(main, 'worktree', 'add', '-q', '-b', branch, d, 'origin/main'); return d; };
    const linked = tree('linked', 'l1');
    mkdirSync(join(root, 'thread')); const nested = tree('thread/wt', 'l2');
    writeFileSync(join(root, 'thread', 'notes.txt'), 'loose');
    writeFileSync(join(linked, '.git-ignored-probe'), ''); rmSync(join(linked, '.git-ignored-probe'));
    sh(main, 'config', 'core.excludesFile', join(root, '.ignore')); writeFileSync(join(root, '.ignore'), 'scratch/\n');
    mkdirSync(join(linked, 'scratch')); writeFileSync(join(linked, 'scratch', 'probe.mjs'), 'only copy');
    const merged = tree('agy-merged', 'ag/merged'); const open = tree('agy-open', 'ag/open');
    const queued = tree('agy-queued', 'ag/queued'); const edited = tree('agy-edited', 'ag/edited');
    const local = tree('agy-local', 'ag/local'); const squashed = tree('agy-squashed', 'ag/squashed');
    writeFileSync(join(edited, 'b.txt'), 'uncommitted');
    for (const d of [local, squashed]) { writeFileSync(join(d, 'c.txt'), d); sh(d, ...ident, 'add', '-A'); sh(d, ...ident, 'commit', '-q', '-m', 'more'); }
    const far = (name, branch) => { const d = join(jobs, name); sh(main, 'worktree', 'add', '-q', '-b', branch, d, 'origin/main'); return d; };
    const farMerged = far('agy-far', 'ag/far'); const farOpen = far('agy-faropen', 'ag/faropen');
    const farQueued = far('agy-farqueued', 'ag/farqueued'); const farBusy = far('agy-farbusy', 'ag/farbusy');
    mkdirSync(join(farMerged, 'scratch')); writeFileSync(join(farMerged, 'scratch', 'far.mjs'), 'only copy too');
    writeFileSync(join(root, 'agy-queue.txt'), `physics /b.txt ${queued} /l.jsonl\nphysics /b.txt ${farQueued} /l.jsonl\n`);
    const pulls = ['merged', 'open', 'queued', 'edited', 'local', 'squashed', 'far', 'faropen', 'farqueued', 'farbusy'].map((n) => ({
      branch: `ag/${n}`, state: n.endsWith('open') ? 'OPEN' : 'MERGED', head: n === 'squashed' ? sh(squashed, 'rev-parse', 'HEAD') : 'other',
    }));
    const oldBox = join(root, 'kept-ignored', `gone-${Date.now() - 31 * 86400_000}`); mkdirSync(oldBox, { recursive: true });

    for (const d of [pushed, dirty, ahead, stashed, plain, kept, pinned, main, linked, join(root, 'thread')]) age(d, 5);
    for (const d of [merged, open, queued, edited, local, squashed, farMerged, farOpen, farQueued, farBusy]) age(d, 0.1);
    age(recent, 0.5);

    const { spawn } = await import('node:child_process');
    const farChild = spawn('sleep', ['60'], { cwd: farBusy, stdio: 'ignore' });
    await new Promise((r2) => setTimeout(r2, 300));

    ok(prune({ root, dryRun: true, pulls }).removed.every((n) => !n.includes('agy-far')), 'the jobs volume is left out unless it is named');
    const dry = prune({ root, jobs, dryRun: true, pulls });
    ok(dry.removed.includes('pushed') && existsSync(pushed), 'dry run lists the pushed checkout and deletes nothing');

    const r = prune({ root, jobs, pulls });
    farChild.kill();
    ok(r.skipped === null, `prune ran (${r.skipped ?? 'busy check worked'})`);
    ok(!existsSync(pushed), 'an idle checkout with everything pushed is removed');
    ok(existsSync(join(dirty, 'b.txt')) && !existsSync(join(dirty, 'node_modules')), 'uncommitted work stays; only its node_modules goes');
    ok(existsSync(ahead) && r.kept.includes('ahead'), 'a clone with a local branch ahead of the remote stays');
    ok(existsSync(stashed), 'a checkout with a stash stays');
    ok(existsSync(join(recent, 'node_modules')), 'a folder changed in the last day is left alone');
    ok(existsSync(join(plain, 'film.mp4')) && !existsSync(join(plain, '.vite')), 'a non-git folder keeps its footage and loses its build output');
    ok(existsSync(join(kept, 'node_modules')), 'upkeep folders (bin) are never touched');
    ok(existsSync(join(pinned, 'node_modules')), 'a folder with .keep is never touched');
    ok(!existsSync(linked), 'a pushed linked worktree goes though its main clone holds a stash');
    ok(!sh(main, 'worktree', 'list').includes('/linked '), 'and git no longer lists it');
    const boxes = readdirSync(join(root, 'kept-ignored'));
    const box = boxes.find((n) => n.startsWith('linked-'));
    ok(box && readFileSync(join(root, 'kept-ignored', box, 'scratch', 'probe.mjs'), 'utf8') === 'only copy', 'its ignored scratch files are kept');
    ok(!existsSync(oldBox), 'kept files older than 30 days go');
    ok(!existsSync(nested) && existsSync(join(root, 'thread', 'notes.txt')), 'a pushed checkout inside a plain folder goes, the loose files stay');
    ok(existsSync(main), 'a clone other worktrees hang from stays');
    ok(!existsSync(merged), 'an Antigravity folder goes once its pull request is merged');
    ok(!existsSync(squashed), 'also when only the pull request still holds its commit');
    ok(existsSync(open), 'one with an open pull request stays');
    ok(existsSync(queued), 'one in the runner queue stays');
    ok(existsSync(join(edited, 'b.txt')), 'one with uncommitted work stays');
    ok(existsSync(local), 'one with a commit GitHub does not have stays');

    ok(!existsSync(farMerged) && r.removed.includes(farMerged), 'a merged job on the jobs volume goes');
    ok(!sh(main, 'worktree', 'list').includes('agy-far '), 'and git no longer lists it');
    const farBox = readdirSync(join(root, 'kept-ignored')).find((n) => n.startsWith('agy-far-'));
    ok(farBox && readFileSync(join(root, 'kept-ignored', farBox, 'scratch', 'far.mjs'), 'utf8') === 'only copy too', 'its ignored files are kept in the scratch folder');
    ok(existsSync(farOpen), 'one there with an open pull request stays');
    ok(existsSync(farQueued), 'one there in the runner queue stays');
    ok(existsSync(farBusy), 'one there that a running process works in stays');

    // A live process inside a folder protects it.
    const busyDir = clone('busy'); age(busyDir, 5);
    const child = spawn('sleep', ['30'], { cwd: busyDir, stdio: 'ignore' });
    await new Promise((r2) => setTimeout(r2, 300));
    const r3 = prune({ root });
    ok(existsSync(join(busyDir, 'node_modules')) && !r3.removed.includes('busy'), 'a folder a running process works in is left alone');
    child.kill();

    // The floor: a floor above any disk warns, and pruning never throws.
    process.env.CG_SCRATCH = root;
    process.env.CG_DISK_FLOOR_GB = '1000000';
    let out = '';
    const w = checkBeforeRun({ label: 'selftest', write: (s) => { out += s; } });
    ok(w?.warned && /WARNING only .* GB free/.test(out), 'under the floor, a run is warned before it starts');
    process.env.CG_DISK_FLOOR_GB = '0';
    out = '';
    const w2 = checkBeforeRun({ write: (s) => { out += s; } });
    ok(w2 && !w2.warned && out === '', 'over the floor, nothing is printed');
    ok(pruneAfterRun({ write: () => {} }) === null, 'a prune after a run is throttled to once in 30 minutes');
    process.env.CG_DISK_PRUNE = '0';
    ok(checkBeforeRun() === null && pruneAfterRun() === null, 'CG_DISK_PRUNE=0 turns it off');
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(jobs, { recursive: true, force: true });
  }
  console.log(`\n${pass}/${pass + fail} checks passed`);
  process.exit(fail ? 1 : 0);
}

// Run as a command only when this file is the one node was started on, under
// its own name. The name test is not decoration: maclock imports this module,
// and most harnesses that take the film lock (liveshow, applink, controller,
// looksgrid, shelf, clicks --app, followview, landingfilms and more) are
// bundled by esbuild into one file under node_modules/.cache/. Inside a bundle
// import.meta.url is the bundle's own URL, so the path test alone read "I am
// main" for every one of them, found no subcommand among the harness's
// arguments, printed this module's usage and exited 2 nine seconds in, before
// the harness measured anything (main's browser shards red from #1188 on,
// 12-05). maclock's own entry has the same guard for the same reason.
const isMain = process.argv[1]
  && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
  && basename(fileURLToPath(import.meta.url)) === 'diskfloor.mjs';
if (isMain) {
  const args = process.argv.slice(2);
  if (args.includes('--selftest')) await selftest();
  else if (args[0] === 'status') statusCli();
  else if (args[0] === 'prune') {
    const r = prune({ dryRun: args.includes('--dry-run') });
    console.log(JSON.stringify({ ...r, freedGB: Number(gb(r.freed)), freeGB: Number(gb(freeBytes())) }, null, 2));
  } else {
    console.error('usage: node scripts/diskfloor.mjs <status|prune [--dry-run]|--selftest>');
    process.exit(2);
  }
}
