#!/usr/bin/env node
/**
 * One film at a time on the owner's Mac, in a FIFO queue (PLAN.md 19ak-23).
 *
 * What was reported: the owner's Mac (a 16 GB MacBook Air) lagged and dropped
 * offline when several agent sessions drove Chrome or the ChromaGlass app
 * through Playwright at once — filming, recording, or running app harnesses.
 * Until now the only guard was a manual rule: before a film, a session checked
 * `~/cg-scratch/film.lock`, waited while it existed, and otherwise wrote its
 * thread name and start time into it and removed it when done. That depended
 * on every session remembering, had no queue order, and left stale locks
 * behind whenever a session crashed.
 *
 * Why this design:
 *
 *   - Atomic lock file (`~/cg-scratch/film.lock`, overridable with
 *     `CG_FILM_LOCK`). Acquired only with `fs.openSync(path, 'wx')` so two
 *     processes can never take it at once. Line 1 keeps the manual rule's
 *     shape (`<label>, started <local date and time>`) so `cat film.lock`
 *     still tells a person who holds the Mac, and a one-line lock written by
 *     hand is still honoured; lines 2+ carry `pid:`, `started:`, `timeout:`,
 *     `cwd:`, and `cmd:`.
 *
 *   - FIFO queue (`~/cg-scratch/film.queue/` beside the lock). Each waiter
 *     writes `<epoch ms, 15 digits>-<pid>.json` atomically via rename. Only
 *     the oldest live ticket's process may try to take the lock, so waiters
 *     enter in arrival order without a thundering herd; anyone removes tickets
 *     whose pid is gone, and a waiter removes its own ticket when it takes the
 *     lock, gives up, or exits on a signal. A session writing `film.lock` by
 *     hand skips the queue and is still honoured.
 *
 *   - A show job or a reading goes to the front (PLAN.md 50h-10, the dev
 *     audit of 2026-12-24). The line was strictly first come, first served:
 *     on 2026-12-23 the night's readings on the MacBook Pro stood behind
 *     film jobs that ended sessions had left in line, and a reading the owner
 *     was waiting for had no way past them. `--priority show|reading` (or
 *     `CG_FILM_PRIORITY` for a harness that takes the lock itself) puts a job
 *     ahead of every plain film in line, a show job ahead of a reading, and
 *     keeps arrival order inside each class. It never interrupts the job that
 *     holds the lock: one GPU job at a time is the point of the lock. The
 *     class is carried in the ticket's NAME, not only in its body: a waiter
 *     runs the maclock it started with, from its own checkout or the copy in
 *     `~/cg-scratch/bin`, and every copy since the first takes the head to be
 *     the smallest file name. So a ticket of a higher class is named with a
 *     time moved back by PRIORITY_LEAD_MS (far further than any real wait),
 *     and a waiter that has never heard of priorities still lets it by. Its
 *     true arrival time stays in `enqueuedAt`. And a deploy shard, which is
 *     not in this line, lets the show jobs and readings in it go first for
 *     longer than it lets films (`filmturn.mjs`).
 *
 *   - Short jobs take a turn between long ones (PLAN.md 50h-21). The rule, the
 *     log of every hold and wait (`film-holds.log`) and the reasons are in
 *     `macturns.mjs`. What this file keeps is the one thing that must never
 *     depend on it: a job begins only by creating the lock with 'wx', so a
 *     copy of this file from before the rule, or one with no macturns.mjs
 *     beside it, can wait and run in the same line. The rule only ever renames
 *     a waiter's OWN ticket, and every copy takes the head to be the smallest
 *     name.
 *
 *   - A long job may offer a turn (`maclock offer`, or `offerTurn()` in the
 *     process that holds the lock) at a point where it has nothing on the GPU.
 *     It puts its own ticket back in line, really lets the lock go, and
 *     returns once it has taken it again. Nothing ever takes the lock from a
 *     job that did not ask.
 *
 *   - Stale recovery without racing a fresh holder. A lock whose `pid:` is
 *     gone (`process.kill(pid, 0)` throws `ESRCH`) is stale at once; any lock
 *     older than its `timeout:` + 60 s (from `started:`, or file mtime for a
 *     manual lock; default `CG_FILM_LOCK_TIMEOUT_SEC` = 5400 s) is stale. To
 *     prevent two waiters judging the same stale lock from deleting a fresh
 *     lock a third process created in between, a waiter first renames the
 *     stale file to a unique sibling name, compares its exact bytes with what
 *     it judged, and puts it back if they differ; otherwise it deletes it and
 *     appends one line to `~/cg-scratch/film-lock.log`.
 *
 *   - Deploys come first without deadlock. Loaded lazily from `./macdeploy.mjs`
 *     (skipped if this file is copied alone to `~/cg-scratch/bin`). Before
 *     taking the lock, the head waits while `holder()` says a deploy shard
 *     holds the Mac; after taking it, it checks once more while still holding
 *     its head ticket, and if a shard began meanwhile it releases the lock and
 *     waits again at the head. A film that already holds the lock is never
 *     interrupted (the shard's `scripts/macbusy.sh` checks `status --json`
 *     and moves the deploy to GitHub's Macs if a live film holds it).
 *
 *   - Nesting. Taking the lock sets `CG_FILM_LOCK_HELD=<holder pid>` in
 *     `process.env` so children inherit it. An acquire in a process whose
 *     `CG_FILM_LOCK_HELD` names a live pid matching the lock's `pid:` is a
 *     no-op, so a harness under `maclock run` or launching several browsers
 *     never waits on itself.
 *
 *   - Off where it makes no sense. A no-op inside CI (`GITHUB_ACTIONS`) and on
 *     anything other than macOS, unless `CG_FILM_LOCK` is set explicitly.
 *
 * Usage:
 *   node scripts/maclock.mjs run [--label L] [--short] [--priority show|reading|film] [--timeout S] [--max-wait S] [--max-wait-exit CODE] -- <cmd> [args...]
 *   node scripts/maclock.mjs offer          (inside a job started by `run`: let short jobs go, then carry on)
 *   node scripts/maclock.mjs status [--json]
 *   node scripts/maclock.mjs --selftest
 */

import { execFileSync, spawn, spawnSync } from 'node:child_process';
import {
  appendFileSync, closeSync, existsSync, linkSync, mkdirSync, mkdtempSync,
  openSync, readdirSync, readFileSync, renameSync, rmSync, statSync, unlinkSync,
  utimesSync, writeFileSync, writeSync,
} from 'node:fs';
import { constants as osConstants, homedir, tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

let macdeploy = null;
try {
  macdeploy = await import('./macdeploy.mjs');
} catch {
  // Standalone copy (e.g. ~/cg-scratch/bin/maclock.mjs): skip deploy check.
}

// The free-space floor and the prune of idle scratch (PLAN.md 19ap). Every
// film, harness and `maclock run` comes through acquireFilmLock, so this is
// the one place that sees each run start and end on the owner's Mac. Loaded
// lazily for the same reason as macdeploy: a standalone copy of this file
// still locks, it just does not prune.
let diskfloor = null;
try {
  diskfloor = await import('./diskfloor.mjs');
} catch {
  // Standalone copy: no floor check.
}

// Turns for short jobs and the log of holds (PLAN.md 50h-21). Without it this
// file is the plain line it was before: every rule of the lock is still here.
let turns = null;
try { turns = await import('./macturns.mjs'); } catch { /* standalone copy */ }

let macbars = null;
try { macbars = await import('./macbars.mjs'); } catch { /* standalone copy */ }

const DEFAULT_TIMEOUT_SEC = 5400;
const STALE_GRACE_SEC = 60;
const DEFAULT_MAX_WAIT_EXIT = 75;
const POLL_MS = Math.max(20, Number(process.env.CG_FILM_LOCK_POLL_MS) || 250);
const LOG_EVERY_MS = 60_000;

export function lockPath() {
  return process.env.CG_FILM_LOCK
    ? resolve(process.env.CG_FILM_LOCK)
    : join(homedir(), 'cg-scratch', 'film.lock');
}

export function queueDir(lock = lockPath()) {
  return join(dirname(lock), 'film.queue');
}

export function logPath(lock = lockPath()) {
  return join(dirname(lock), 'film-lock.log');
}

function defaultTimeoutSec() {
  const n = Number(process.env.CG_FILM_LOCK_TIMEOUT_SEC);
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_TIMEOUT_SEC;
}

function isEnabled() {
  if (process.env.CG_FILM_LOCK) return true;
  return process.platform === 'darwin' && !process.env.GITHUB_ACTIONS;
}

export function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err?.code === 'EPERM';
  }
}

const singleLine = (s) => String(s ?? '').replace(/[\r\n]+/g, ' ').trim();

function localDateTime(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} `
    + `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function defaultLabel(cmdName = null) {
  const prog = cmdName ? basename(cmdName) : (process.argv[1] ? basename(process.argv[1]) : 'node');
  return `${prog} (${basename(process.cwd())})`;
}

function appendLockLog(lock, message) {
  try {
    mkdirSync(dirname(logPath(lock)), { recursive: true });
    appendFileSync(logPath(lock), `${new Date().toISOString()} ${singleLine(message)}\n`);
  } catch {
    // Logging should never abort lock recovery.
  }
}

function parseLockText(raw, mtimeMs, nowSec = Date.now() / 1000) {
  const lines = raw.split(/\r?\n/);
  const line1 = (lines[0] ?? '').trim();
  const meta = {};
  for (const line of lines.slice(1)) {
    const m = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (m) meta[m[1].toLowerCase()] = m[2].trim();
  }
  const pid = meta.pid !== undefined && /^\d+$/.test(meta.pid) && Number(meta.pid) > 0
    ? Number(meta.pid)
    : null;
  const started = meta.started !== undefined && meta.started !== '' && Number.isFinite(Number(meta.started))
    ? Number(meta.started)
    : null;
  const timeoutParsed = meta.timeout !== undefined && meta.timeout !== '' ? Number(meta.timeout) : NaN;
  const timeoutSec = Number.isFinite(timeoutParsed) && timeoutParsed > 0 ? timeoutParsed : defaultTimeoutSec();
  const manual = pid === null && started === null;
  const startedEpochSec = started !== null ? started : mtimeMs / 1000;
  const ageSec = Math.max(0, nowSec - startedEpochSec);
  const alive = pid !== null ? isPidAlive(pid) : null;
  let staleReason = null;
  if (pid !== null && !alive) staleReason = `dead pid ${pid}`;
  else if (ageSec > timeoutSec + STALE_GRACE_SEC) {
    staleReason = `expired (${Math.round(ageSec)}s > ${timeoutSec + STALE_GRACE_SEC}s)`;
  }
  const idx = line1.indexOf(', started ');
  const label = !manual && idx > 0 ? line1.slice(0, idx) : line1;
  return {
    raw,
    line1,
    label,
    pid,
    alive,
    startedAt: new Date(startedEpochSec * 1000).toISOString(),
    ageSec: Math.round(ageSec * 10) / 10,
    timeoutSec,
    stale: staleReason !== null,
    staleReason,
    manual,
    cwd: meta.cwd ?? null,
    cmd: meta.cmd ?? null,
    short: meta.short === '1',
    passes: meta.passes === '1',
    offers: meta.offers === '1',
    waitedSec: meta.waited !== undefined && Number.isFinite(Number(meta.waited)) ? Number(meta.waited) : null,
  };
}

function readLock(lock, nowSec = Date.now() / 1000) {
  try {
    const raw = readFileSync(lock, 'utf8');
    const st = statSync(lock);
    return { path: lock, ...parseLockText(raw, st.mtimeMs, nowSec) };
  } catch {
    return null;
  }
}

/**
 * Remove a stale lock without ever deleting a fresh lock a third process
 * created in between: rename to a unique sibling name first, compare its
 * exact bytes with what was judged, and put it back if they differ.
 */
export function clearStaleLock(lock, observedRaw, reason, line1, beforeRename = null) {
  const unique = `.${basename(lock)}.stale.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`;
  const tmp = join(dirname(lock), unique);
  try {
    if (beforeRename) beforeRename();
    renameSync(lock, tmp);
  } catch {
    return false;
  }
  let actual;
  try {
    actual = readFileSync(tmp, 'utf8');
  } catch {
    try { unlinkSync(tmp); } catch {}
    return false;
  }
  if (actual !== observedRaw) {
    // Another process replaced the lock before our rename: restore it intact.
    try {
      linkSync(tmp, lock);
      unlinkSync(tmp);
    } catch {
      if (!existsSync(lock)) {
        try { renameSync(tmp, lock); } catch {}
      } else {
        try { unlinkSync(tmp); } catch {}
      }
    }
    return false;
  }
  try { unlinkSync(tmp); } catch {}
  appendLockLog(lock, `stale (${reason}): ${line1}`);
  return true;
}

/** The classes of the line, the first served first. A ticket without one is a film. */
export const PRIORITIES = ['show', 'reading', 'film'];
/**
 * How far back a ticket's NAME is dated for its class, milliseconds. Half a
 * trillion is nearly sixteen years: no reading waits behind a show job for
 * that long, so the classes can never run into each other, and a show job's
 * name is still above zero (the clock reads about 1.8 trillion today).
 */
const PRIORITY_LEAD_MS = { show: 1e12, reading: 5e11, film: 0 };
const priorityOf = (p) => (PRIORITIES.includes(p) ? p : 'film');

function scanQueue(qDir, { pruneDead = true } = {}) {
  let names = [];
  try {
    names = readdirSync(qDir).filter((n) => /^\d{15}-\d+\.json$/.test(n)).sort();
  } catch {
    return [];
  }
  const nowMs = Date.now();
  const live = [];
  for (const name of names) {
    const filePath = join(qDir, name);
    let data;
    try {
      data = JSON.parse(readFileSync(filePath, 'utf8'));
    } catch {
      if (pruneDead) {
        try {
          if (nowMs - statSync(filePath).mtimeMs > 5000) unlinkSync(filePath);
        } catch {}
      }
      continue;
    }
    const pid = Number(data?.pid);
    if (!isPidAlive(pid)) {
      if (pruneDead) {
        try { unlinkSync(filePath); } catch {}
      }
      continue;
    }
    const parsedAt = typeof data.enqueuedAt === 'string'
      ? Date.parse(data.enqueuedAt)
      : Number(data.enqueuedAt);
    const fileMs = Number(name.slice(0, 15));
    const enqueuedMs = Number.isFinite(parsedAt) ? parsedAt : fileMs;
    live.push({
      file: name,
      filePath,
      pid,
      label: String(data.label ?? ''),
      priority: priorityOf(data.priority),
      short: data.short === true,
      resuming: data.resuming === true,
      turns: data.turns === true,
      enqueuedMs,
      cwd: String(data.cwd ?? ''),
      cmd: String(data.cmd ?? ''),
      enqueuedAt: typeof data.enqueuedAt === 'string' ? data.enqueuedAt : new Date(enqueuedMs).toISOString(),
      waitedSec: Math.max(0, Math.round(((nowMs - enqueuedMs) / 1000) * 10) / 10),
    });
  }
  return live;
}

let cachedMac = null;
function currentMachine() {
  if (macbars?.whichMac) return macbars.whichMac();
  if (cachedMac) return cachedMac;
  let brand = '', model = '';
  if (process.platform === 'darwin') {
    const ask = (k) => { try { return execFileSync('sysctl', ['-n', k], { encoding: 'utf8' }).trim(); } catch { return ''; } };
    brand = ask('machdep.cpu.brand_string');
    model = ask('hw.model');
  }
  const env = process.env.CG_MAC;
  const labels = { air: "the owner's Air (M4, 60 Hz screen)", mbp: "the owner's MacBook Pro (M5 Max, 120 Hz screen)", github: "GitHub's Mac (a virtual machine)" };
  if (env && !labels[env]) throw new Error(`CG_MAC is one of air, mbp, github, not ${env}`);
  const id = env || (process.platform !== 'darwin' ? 'other'
    : (/^VirtualMac/.test(model) || /virtual/i.test(brand)) ? 'github'
    : /^Apple M4$/.test(brand) ? 'air'
    : /^Apple M5 Max$/.test(brand) ? 'mbp' : 'other');
  return (cachedMac = { id, label: labels[id] ?? `not a Mac the bars know (${brand || process.platform})`, brand, model });
}

function currentDeployHolder() {
  if (!macdeploy?.holder) return null;
  const m = macdeploy.holder();
  if (!m) return null;
  return { runner: m.runner ?? 'owner-mac', began: m.began };
}

export function filmLockStatus() {
  const lockFile = lockPath();
  const qDir = queueDir(lockFile);
  const cur = readLock(lockFile);
  const queue = scanQueue(qDir, { pruneDead: false }).map(
    ({ pid, label, priority, short, resuming, cwd, cmd, enqueuedAt, waitedSec }) => ({ pid, label, priority, short, resuming, cwd, cmd, enqueuedAt, waitedSec }),
  );
  return {
    mac: currentMachine(),
    lock: cur ? {
      path: cur.path,
      label: cur.label,
      line1: cur.line1,
      pid: cur.pid,
      alive: cur.alive,
      startedAt: cur.startedAt,
      ageSec: cur.ageSec,
      timeoutSec: cur.timeoutSec,
      stale: cur.stale,
      manual: cur.manual,
    } : null,
    queue,
    deploy: currentDeployHolder(),
  };
}

function writeTicket(qDir, { label, cmd, priority = 'film', short = false, resuming = false, arrivedMs = null }) {
  mkdirSync(qDir, { recursive: true });
  // The name sorts the line (see the header): the arrival time, moved back
  // for a show job or a reading. `enqueuedAt` below is the true time.
  // A job back in line after offering a turn keeps the arrival it had, and is
  // named at once for the place it comes back to, so no copy can slip by it.
  const lead = resuming && turns ? turns.LEAD_MS.resuming : PRIORITY_LEAD_MS[priorityOf(priority)];
  let ms = (arrivedMs ?? Date.now()) - lead;
  let name;
  let ticketPath;
  for (;;) {
    name = `${String(ms).padStart(15, '0')}-${process.pid}.json`;
    ticketPath = join(qDir, name);
    if (!existsSync(ticketPath)) break;
    ms += 1;
  }
  const tmp = join(qDir, `.tmp-${process.pid}-${Math.random().toString(36).slice(2, 8)}`);
  const payload = {
    pid: process.pid,
    label: singleLine(label),
    priority: priorityOf(priority),
    // Only a copy that can move its ticket says it is short, or that it knows
    // the rule: the others give way to such a ticket, and would wait for a
    // move that never comes.
    ...(turns ? { turns: true } : {}),
    ...(short && turns ? { short: true } : {}),
    ...(resuming ? { resuming: true } : {}),
    cwd: process.cwd(),
    cmd: singleLine(cmd),
    enqueuedAt: new Date(ms + lead).toISOString(),
  };
  writeFileSync(tmp, `${JSON.stringify(payload)}\n`);
  renameSync(tmp, ticketPath);
  return { name, ticketPath, arrivedMs: ms + lead };
}

function formatLockContent({ label, timeoutSec, cmd, extra = [] }) {
  const safeLabel = singleLine(label) || defaultLabel();
  const now = new Date();
  const line1 = `${safeLabel}, started ${localDateTime(now)}`;
  const body = [
    line1,
    `pid: ${process.pid}`,
    `started: ${Math.floor(now.getTime() / 1000)}`,
    `timeout: ${timeoutSec}`,
    `cwd: ${singleLine(process.cwd())}`,
    `cmd: ${singleLine(cmd)}`,
    ...extra,
    '',
  ].join('\n');
  return { line1, body };
}

function tryAtomicTake(lock, body) {
  mkdirSync(dirname(lock), { recursive: true });
  let fd;
  try {
    fd = openSync(lock, 'wx');
  } catch (err) {
    if (err?.code === 'EEXIST') return false;
    throw err;
  }
  try {
    writeSync(fd, body);
  } finally {
    closeSync(fd);
  }
  return true;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let inFlightAcquire = null;
/** The hold this process has, while it has one: what `offerTurn` lets go of. */
let myHold = null;

/**
 * Queue FIFO and acquire `~/cg-scratch/film.lock` (or `CG_FILM_LOCK`).
 * Returns an idempotent synchronous release function.
 */
export async function acquireFilmLock({
  label = defaultLabel(),
  timeoutSec = defaultTimeoutSec(),
  maxWaitSec = null,
  cmd = process.argv.join(' '),
  priority = process.env.CG_FILM_PRIORITY,
  // Only `maclock run` sets these two. `short` is a promise the run can keep
  // (it stops the command at the limit), which a harness taking the lock for
  // itself cannot; `offers` says this process's event loop is free to answer a
  // child's `maclock offer`, which one that runs its children with spawnSync
  // is not.
  short = false,
  offers = false,
} = {}) {
  if (!isEnabled()) return () => {};
  const lock = lockPath();

  // Nesting: if an ancestor already holds the live lock, never deadlock.
  const heldEnv = process.env.CG_FILM_LOCK_HELD;
  if (heldEnv) {
    const heldPid = Number(heldEnv);
    if (Number.isInteger(heldPid) && heldPid > 0 && isPidAlive(heldPid)) {
      const cur = readLock(lock);
      if (cur && cur.pid === heldPid && !cur.stale) return () => {};
    }
  }

  // Before the run (and only for the outermost lock, so a nested harness does
  // not check twice): warn under the floor, after pruning once. It never
  // throws and never stops the run; a film that fails half-way for want of a
  // warning's worth of disk is worse than the warning.
  try { diskfloor?.isEnabled() && diskfloor.checkBeforeRun({ label }); } catch { /* never block a run */ }

  // Serialize concurrent calls within the same Node process so only one queues.
  if (inFlightAcquire) {
    await inFlightAcquire;
    return acquireFilmLock({ label, timeoutSec, maxWaitSec, cmd, priority, short, offers });
  }

  const run = async () => {
    const qDir = queueDir(lock);
    let ticket = writeTicket(qDir, { label, cmd, priority, short });
    const arrivedMs = ticket.arrivedMs;
    const seen = turns?.watcher() ?? null;
    let ticketRemoved = false;
    let lockTaken = false;
    let lockBody = '';
    let gone = false;
    let waitFrom = Date.now();
    let takenMs = 0;
    let heldBeforeMs = 0;
    let turn = null;
    let resuming = false;

    const removeTicket = () => {
      if (ticketRemoved) return;
      ticketRemoved = true;
      try { unlinkSync(ticket.ticketPath); } catch {}
    };

    // One line per hold, and one per wait that never became a hold.
    const note = (ended, heldMs) => turns?.logHold(lock, {
      label, short, priority: priorityOf(priority), ended,
      waitedSec: ((lockTaken ? takenMs : Date.now()) - waitFrom) / 1000, heldSec: heldMs === null ? null : heldMs / 1000,
    });

    // Let the lock go, for good or for an offered turn. The turn's clock is
    // written BEFORE the unlink, while this process is still the only one
    // allowed to write it.
    const letGo = (ended) => {
      if (!lockTaken) return;
      const heldMs = Date.now() - takenMs;
      if (turn?.passes) turns.writeTurn(lock, turn.usedSec + heldMs / 1000, turns.holdId?.(parseLockText(lockBody, takenMs)));
      note(ended, heldMs);
      lockTaken = false;
      heldBeforeMs += heldMs;
      try {
        if (readFileSync(lock, 'utf8') === lockBody) unlinkSync(lock);
      } catch {}
    };

    const cleanupAll = (ended) => {
      if (gone) return;
      gone = true;
      if (!lockTaken) note(ended === 'released' ? 'left the line' : ended, null);
      removeTicket();
      letGo(ended);
      if (myHold === hold) myHold = null;
      if (process.env.CG_FILM_LOCK_HELD === String(process.pid)) {
        delete process.env.CG_FILM_LOCK_HELD;
      }
    };
    const onExit = () => cleanupAll('process exited');

    const sigHandlers = new Map();
    const detach = () => {
      process.off('exit', onExit);
      for (const [sig, fn] of sigHandlers) process.off(sig, fn);
      sigHandlers.clear();
    };

    process.on('exit', onExit);
    for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
      const fn = () => {
        const onlyUs = process.listenerCount(sig) <= 1;
        cleanupAll(sig);
        detach();
        if (onlyUs) {
          const num = osConstants.signals[sig] ?? 15;
          process.exit(128 + num);
        }
      };
      sigHandlers.set(sig, fn);
      process.on(sig, fn);
    }

    // Callers hand this straight to an event, so only a string is an ending.
    const release = (how) => {
      cleanupAll(typeof how === 'string' ? how : 'released');
      detach();
      // After an explicit release only, never from the exit or signal
      // handlers: a run that crashed or was killed may have left the scratch
      // folder half-written, and an exit handler cannot wait for git.
      try { diskfloor?.isEnabled() && diskfloor.pruneAfterRun(); } catch { /* never fail a release */ }
    };

    // The time this job has really had the Mac: what its limit is judged by, so
    // the minutes it gave away in an offered turn are not taken from its own.
    release.heldMs = () => heldBeforeMs + (lockTaken ? Date.now() - takenMs : 0);

    let lastLogAt = 0;
    const maybeLog = (msg) => {
      if (Date.now() - lastLogAt >= LOG_EVERY_MS) {
        process.stderr.write(`maclock: ${msg}\n`);
        lastLogAt = Date.now();
      }
    };

    const takeWhenFirst = async (limitSec) => {
      const t0 = Date.now();
      for (;;) {
        // Signalled while it waited, in a process that did not end for it. The
        // lock is not held, and a caller told otherwise would go and use the GPU.
        if (gone) {
          const err = new Error('maclock: stopped while waiting for the film lock');
          err.code = 'MACLOCK_STOPPED';
          throw err;
        }
        if (limitSec != null && (Date.now() - t0) / 1000 >= limitSec) {
          cleanupAll('gave up waiting');
          detach();
          const err = new Error(`maclock: timed out waiting ${limitSec}s for film lock`);
          err.code = 'MACLOCK_TIMEOUT';
          throw err;
        }

        const cur = readLock(lock);
        if (cur?.stale) {
          turns?.countDead(lock, cur, seen);
          if (clearStaleLock(lock, cur.raw, cur.staleReason, cur.line1)) turns?.settleDead(lock, cur, seen);
          continue;
        }
        seen?.see(cur);

        const queue = scanQueue(qDir);
        const idx = queue.findIndex((t) => t.file === ticket.name);
        if (idx === -1) {
          // Ticket disappeared unexpectedly; re-create so we never hang.
          const next = writeTicket(qDir, { label, cmd, priority, short, resuming, ...(resuming ? { arrivedMs } : {}) });
          removeTicket();
          // Restart loop with fresh ticket by throwing only if unrecoverable;
          // updating ticketPath via closure isn't needed if we keep it clean,
          // so only re-enqueue if unlink raced externally.
          try { renameSync(next.ticketPath, ticket.ticketPath); ticketRemoved = false; } catch {}
          continue;
        }

        // Where the rule puts this job now. A waiter renames only its own
        // ticket, so two can never disagree about a third.
        const name = turns?.nameNow(queue[idx], {
          queue, lock: cur, usedSec: turns.usedNow(lock, seen, cur), baseLead: PRIORITY_LEAD_MS[priorityOf(priority)],
        });
        if (name && name !== ticket.name) {
          try {
            renameSync(ticket.ticketPath, join(qDir, name));
            ticket = { ...ticket, name, ticketPath: join(qDir, name) };
            continue;
          } catch { /* keep the place it has */ }
        }

        if (idx > 0) {
          if (cur) {
            maybeLog(`waiting, held by ${cur.line1} for ${Math.floor(cur.ageSec / 60)} min, you are #${idx + 1} of ${queue.length}`);
          } else {
            const deploy = currentDeployHolder();
            if (deploy) maybeLog(`waiting for a deploy shard on ${deploy.runner}, you are #${idx + 1} of ${queue.length}`);
            else maybeLog(`waiting in queue, you are #${idx + 1} of ${queue.length}`);
          }
          await sleep(POLL_MS);
          continue;
        }

        // We are at the head of the queue. Deploys come first.
        const deployBefore = currentDeployHolder();
        if (deployBefore) {
          maybeLog(`waiting for a deploy shard on ${deployBefore.runner}`);
          await sleep(POLL_MS);
          continue;
        }

        if (cur) {
          maybeLog(`waiting, held by ${cur.line1} for ${Math.floor(cur.ageSec / 60)} min, you are #1 of ${queue.length}`);
          await sleep(POLL_MS);
          continue;
        }

        turn = turns ? { passes: turns.passes(queue[0], queue), usedSec: turns.usedNow(lock, seen, null) } : null;
        const { body } = formatLockContent({
          label, cmd,
          timeoutSec: heldBeforeMs ? Math.max(1, Math.ceil(timeoutSec - heldBeforeMs / 1000)) : timeoutSec,
          extra: turns ? [
            `waited: ${Math.round((Date.now() - waitFrom) / 1000)}`,
            ...(short ? ['short: 1'] : []), ...(turn.passes ? ['passes: 1'] : []), ...(offers ? ['offers: 1'] : []),
          ] : [],
        });
        if (!tryAtomicTake(lock, body)) {
          await sleep(POLL_MS);
          continue;
        }

        // Re-check deploys after taking: if a shard began meanwhile, release
        // immediately while still holding our head ticket, then wait again.
        const deployAfter = currentDeployHolder();
        if (deployAfter) {
          try {
            if (readFileSync(lock, 'utf8') === body) unlinkSync(lock);
          } catch {}
          maybeLog(`waiting for a deploy shard on ${deployAfter.runner}`);
          await sleep(POLL_MS);
          continue;
        }

        lockTaken = true;
        takenMs = Date.now();
        lockBody = body;
        removeTicket();
        turns?.logUnseen(lock, seen);
        if (!short) turns?.writeTurn(lock, 0);
        process.env.CG_FILM_LOCK_HELD = String(process.pid);
        return;
      }
    };

    // An offered turn: back in line first, then the lock really goes, so
    // whoever runs next takes it the one way every copy takes it.
    let giving = null;
    const hold = {
      offers,
      give: () => (giving ??= (async () => {
        // A show job goes before everyone, so it has nobody to let in.
        if (!lockTaken || gone || priorityOf(priority) === 'show') return false;
        if (!turns?.wanted(scanQueue(qDir), { heldSec: (Date.now() - takenMs) / 1000 })) return false;
        resuming = true;
        ticket = writeTicket(qDir, { label, cmd, priority, resuming, arrivedMs });
        ticketRemoved = false;
        letGo('offered a turn');
        waitFrom = Date.now();
        try { await takeWhenFirst(null); } catch (err) {
          cleanupAll('failed');
          detach();
          throw err;
        }
        resuming = false;
        return true;
      })().finally(() => { giving = null; })),
    };

    try {
      await takeWhenFirst(maxWaitSec);
      myHold = hold;
      return release;
    } catch (err) {
      cleanupAll('failed');
      detach();
      throw err;
    }
  };

  inFlightAcquire = run();
  try {
    return await inFlightAcquire;
  } finally {
    inFlightAcquire = null;
  }
}

/*
  What a child asks its holder through: empty while it asks, and the holder puts
  its answer in it: `yes` (a turn was taken, the lock is held again), `no`
  (nobody to let in) or `lost`. Said in so many words, because the first version
  read "the file is gone" as yes, and a holder that failed on its way back into
  the line also left no file.
*/
const offerPath = (lock, pid) => join(dirname(lock), `film.offer.${pid}`);
const readOffer = (path) => { try { return readFileSync(path, 'utf8').trim(); } catch { return null; } };
function answerOffer(path, answer) {
  try {
    writeFileSync(`${path}.tmp`, `${answer}\n`);
    renameSync(`${path}.tmp`, path);
  } catch { /* the child sees the holder end instead */ }
}

/**
 * Offer short jobs a turn, from inside a long job and only at a point where it
 * has nothing on the GPU. Resolves to true when a turn was taken and the lock
 * is held again, to false at once when nobody is waiting for one, or when the
 * holder is a copy that does not know how. A child of `maclock run` asks its
 * holder through a small file beside the lock, because only the holder may let
 * go of what it took.
 */
export async function offerTurn() {
  if (!turns || !isEnabled()) return false;
  if (myHold) return myHold.give();
  const holder = Number(process.env.CG_FILM_LOCK_HELD);
  const lock = lockPath();
  const cur = readLock(lock);
  if (!holder || !cur || cur.pid !== holder || cur.stale || !cur.offers) return false;
  if (!turns.wanted(scanQueue(queueDir(lock), { pruneDead: false }), { heldSec: cur.ageSec })) return false;
  const ask = offerPath(lock, holder);
  writeFileSync(ask, '');
  let answer = '';
  while (answer === '' && isPidAlive(holder)) {
    await sleep(POLL_MS);
    answer = readOffer(ask);
  }
  try { unlinkSync(ask); } catch {}
  if (answer !== 'yes' && answer !== 'no') throw new Error('maclock: the lock did not come back from an offered turn');
  return answer === 'yes';
}

export async function withFilmLock(opts, fn) {
  if (typeof opts === 'function') {
    fn = opts;
    opts = {};
  }
  const release = await acquireFilmLock(opts);
  try {
    return await fn();
  } finally {
    release();
  }
}

// ─── CLI ───────────────────────────────────────────────────────────────────

function parseRunArgs(argv) {
  let label = null;
  let timeoutSec = defaultTimeoutSec();
  let maxWaitSec = null;
  let maxWaitExit = DEFAULT_MAX_WAIT_EXIT;
  let priority = process.env.CG_FILM_PRIORITY || 'film';
  let short = false;
  let timeoutGiven = false;
  let i = 0;
  for (; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') { i++; break; }
    if (a === '--label') label = argv[++i] ?? '';
    else if (a === '--short') short = true;
    else if (a === '--timeout') { timeoutSec = Number(argv[++i]); timeoutGiven = true; }
    else if (a === '--max-wait') maxWaitSec = Number(argv[++i]);
    else if (a === '--max-wait-exit') maxWaitExit = Number(argv[++i]);
    else if (a === '--priority') priority = argv[++i] ?? '';
    else if (a.startsWith('-')) {
      console.error(`maclock run: unknown option ${a}`);
      process.exit(2);
    } else break;
  }
  const cmdArgs = argv.slice(i);
  if (!cmdArgs.length) {
    console.error('usage: maclock run [--label L] [--short] [--priority show|reading|film] [--timeout S] [--max-wait S] [--max-wait-exit CODE] -- <command> [args...]');
    process.exit(2);
  }
  // A class nobody knows is refused, not read as a film: a reading sent with
  // a misspelt class would wait at the back and say nothing about it.
  if (!PRIORITIES.includes(priority)) {
    console.error(`maclock run: invalid --priority "${priority}" (one of ${PRIORITIES.join(', ')})`);
    process.exit(2);
  }
  if (!(Number.isFinite(timeoutSec) && timeoutSec > 0)) {
    console.error(`maclock run: invalid --timeout "${timeoutSec}"`);
    process.exit(2);
  }
  // Short is a promise to everyone passed: the command is stopped at the limit.
  if (short) {
    const most = turns?.SHORT_MAX_SEC ?? 300;
    if (timeoutGiven && timeoutSec > most) {
      console.error(`maclock run: --short is at most ${most}s, and --timeout asks for ${timeoutSec}`);
      process.exit(2);
    }
    if (!timeoutGiven) timeoutSec = most;
    if (!turns) console.error('maclock run: no macturns.mjs beside this copy, so this short job waits its place in line');
  }
  if (maxWaitSec !== null && !(Number.isFinite(maxWaitSec) && maxWaitSec >= 0)) {
    console.error(`maclock run: invalid --max-wait "${maxWaitSec}"`);
    process.exit(2);
  }
  if (!Number.isInteger(maxWaitExit)) {
    console.error(`maclock run: invalid --max-wait-exit "${maxWaitExit}"`);
    process.exit(2);
  }
  return {
    label: label || defaultLabel(cmdArgs[0]),
    timeoutSec,
    maxWaitSec,
    maxWaitExit,
    priority,
    short,
    cmd: cmdArgs[0],
    args: cmdArgs.slice(1),
  };
}

async function runCli(argv) {
  const opts = parseRunArgs(argv);
  let release;
  try {
    release = await acquireFilmLock({
      label: opts.label,
      timeoutSec: opts.timeoutSec,
      maxWaitSec: opts.maxWaitSec,
      priority: opts.priority,
      short: opts.short,
      offers: true,
      cmd: [opts.cmd, ...opts.args].join(' '),
    });
  } catch (err) {
    if (err?.code === 'MACLOCK_TIMEOUT') process.exit(opts.maxWaitExit);
    throw err;
  }

  const lock = lockPath();
  // A child's `maclock offer`: answered here, by the process that holds the
  // lock, and the file goes when the lock is held again.
  const asked = offerPath(lock, process.pid);
  try { unlinkSync(asked); } catch {}
  let answering = false;
  let lost = false;
  const offerTimer = setInterval(async () => {
    if (answering || !myHold || readOffer(asked) !== '') return;
    answering = true;
    try { answerOffer(asked, await myHold.give() ? 'yes' : 'no'); } catch (err) {
      // The lock is somebody else's now. The command is stopped as well as
      // told, since a shell script may not look at what `offer` answered.
      lost = true;
      process.stderr.write(`maclock: the lock did not come back from an offered turn (${err?.message}), stopping ${opts.cmd}\n`);
      answerOffer(asked, 'lost');
      stopChild();
    }
    answering = false;
  }, POLL_MS);
  offerTimer.unref();

  const child = spawn(opts.cmd, opts.args, {
    stdio: 'inherit',
    detached: true,
    env: process.env,
  });

  /*
    The timeout on the wall clock (PLAN 57-13, 2026-12-10). One setTimeout of
    the whole timeout ran on the process's monotonic clock, which stops while
    a Mac sleeps; the lock's staleness (parseLockText) is judged on
    Date.now(), which does not. With the lid shut, a film on the MacBook Pro
    ran past its 7200 s lock, another thread rightly took the lock as stale,
    and the two ran on the GPU together for eight minutes while this timer
    still had time left. So the timer looks at the wall clock every few
    seconds and stops the run when the lock's own age says it is due.
  */
  let timedOut = false;
  let killTimer = null;
  function stopChild() {
    try { process.kill(-child.pid, 'SIGTERM'); } catch {}
    killTimer = setTimeout(() => {
      try { process.kill(-child.pid, 'SIGKILL'); } catch {}
    }, 10_000);
    killTimer.unref();
  }
  const startedMs = Date.now();
  const timeoutTimer = setInterval(() => {
    if (timedOut || (release.heldMs?.() ?? Date.now() - startedMs) < opts.timeoutSec * 1000) return;
    timedOut = true;
    process.stderr.write(`maclock: timed out after ${opts.timeoutSec}s, stopping ${opts.cmd}\n`);
    appendLockLog(lock, `timeout (${opts.timeoutSec}s): ${opts.label}`);
    stopChild();
  }, Math.min(5000, Math.max(50, opts.timeoutSec * 1000 / 4)));
  timeoutTimer.unref();

  const forward = (sig) => {
    try { process.kill(-child.pid, sig); } catch {}
  };
  const sigs = ['SIGINT', 'SIGTERM', 'SIGHUP'];
  for (const s of sigs) process.on(s, forward);

  const code = await new Promise((resolveExit) => {
    child.on('error', (err) => {
      process.stderr.write(`maclock: failed to start ${opts.cmd}: ${err.message}\n`);
      resolveExit(127);
    });
    child.on('exit', (exitCode, signal) => {
      if (timedOut) resolveExit(124);
      else if (lost) resolveExit(1);
      else if (exitCode !== null) resolveExit(exitCode);
      else resolveExit(128 + (osConstants.signals[signal] ?? 15));
    });
  });

  clearInterval(timeoutTimer);
  clearInterval(offerTimer);
  if (killTimer) clearTimeout(killTimer);
  for (const s of sigs) process.off(s, forward);
  release(timedOut ? `stopped at ${opts.timeoutSec}s` : code === 0 ? 'ok' : `exit ${code}`);
  try { unlinkSync(asked); } catch {}
  process.exit(code);
}

function statusCli(argv) {
  const st = filmLockStatus();
  if (argv.includes('--json')) {
    console.log(JSON.stringify(st, null, 2));
    return;
  }
  console.log(`mac: ${st.mac.label} [${st.mac.id}]`);
  if (!st.lock) {
    console.log(`lock: free (${lockPath()})`);
  } else {
    const flags = [
      st.lock.manual ? 'manual' : `pid ${st.lock.pid} (${st.lock.alive ? 'alive' : 'dead'})`,
      `age ${Math.round(st.lock.ageSec)}s / ${st.lock.timeoutSec}s`,
      st.lock.stale ? 'STALE' : 'active',
    ].join(', ');
    console.log(`lock: ${st.lock.line1} [${flags}]`);
  }
  if (st.deploy) {
    console.log(`deploy: held by ${st.deploy.runner} (began ${Math.round(Date.now() / 1000 - st.deploy.began)}s ago)`);
  } else {
    console.log('deploy: none');
  }
  if (!st.queue.length) {
    console.log('queue: empty');
  } else {
    console.log(`queue: ${st.queue.length} waiting`);
    st.queue.forEach((q, idx) => {
      console.log(`  #${idx + 1} pid ${q.pid} (${q.waitedSec}s)${q.priority === 'film' ? '' : ` [${q.priority}]`}${q.short ? ' [short]' : ''}${q.resuming ? ' [gave a turn]' : ''}: ${q.label}`);
    });
  }
}

// ─── Selftest ──────────────────────────────────────────────────────────────

async function selftest() {
  let pass = 0;
  let fail = 0;
  const ok = (cond, what, detail = '') => {
    if (cond) pass++; else fail++;
    console.log(`${cond ? ' ok  ' : ' FAIL'} ${what}${detail ? ` — ${detail}` : ''}`);
  };

  const selfFile = fileURLToPath(import.meta.url);
  const root = mkdtempSync(join(tmpdir(), 'maclock-test-'));
  const lock = join(root, 'film.lock');
  const marks = join(root, 'marks');
  mkdirSync(marks, { recursive: true });
  const baseEnv = {
    ...process.env,
    CG_FILM_LOCK: lock,
    MAC_DEPLOY_MARKS: marks,
    CG_FILM_LOCK_POLL_MS: '40',
    // The selftest's many short locks must not prune the real ~/cg-scratch
    // (diskfloor has its own selftest on a temporary root).
    CG_DISK_PRUNE: '0',
  };
  delete baseEnv.CG_FILM_LOCK_HELD;
  process.env.CG_DISK_PRUNE = '0';

  const spawnMaclock = (args, env = baseEnv) => {
    const child = spawn(process.execPath, [selfFile, ...args], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    const done = new Promise((resolveDone) => child.on('exit', (code, signal) => resolveDone({ code, signal, stdout, stderr })));
    return { child, done };
  };

  const waitFor = async (fn, ms = 10_000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      const v = await fn();
      if (v) return v;
      await sleep(30);
    }
    return null;
  };

  try {
    // 1. Exclusive: two `run`s never overlap.
    {
      const spanLog = join(root, 'spans.log');
      const sleeper = `
        import fs from 'node:fs';
        const t0 = Date.now();
        await new Promise(r => setTimeout(r, 250));
        const t1 = Date.now();
        fs.appendFileSync(${JSON.stringify(spanLog)}, process.argv[1] + ':' + t0 + '-' + t1 + '\\n');
      `;
      const a = spawnMaclock(['run', '--label', 'ex-a', '--', process.execPath, '--input-type=module', '-e', sleeper, 'A']);
      const b = spawnMaclock(['run', '--label', 'ex-b', '--', process.execPath, '--input-type=module', '-e', sleeper, 'B']);
      const [ra, rb] = await Promise.all([a.done, b.done]);
      const lines = existsSync(spanLog) ? readFileSync(spanLog, 'utf8').trim().split('\n').filter(Boolean) : [];
      const spans = lines.map((l) => {
        const [, se] = l.split(':');
        const [s, e] = se.split('-').map(Number);
        return { s, e };
      });
      const noOverlap = spans.length === 2 && (spans[0].e <= spans[1].s || spans[1].e <= spans[0].s);
      ok(ra.code === 0 && rb.code === 0 && noOverlap && !existsSync(lock),
        'exclusive: two runs never overlap and leave no lock',
        spans.map((x) => `${x.s}..${x.e}`).join(' vs ') || `codes ${ra.code}, ${rb.code}`);
    }

    // 2. FIFO: three waiters queued in order a, b, c take the lock in that order.
    {
      const holderReady = join(root, 'holder.ready');
      const holderStop = join(root, 'holder.stop');
      const orderLog = join(root, 'fifo.log');
      const holderScript = `
        import fs from 'node:fs';
        fs.writeFileSync(${JSON.stringify(holderReady)}, '1');
        while (!fs.existsSync(${JSON.stringify(holderStop)})) await new Promise(r => setTimeout(r, 30));
      `;
      const holder = spawnMaclock(['run', '--label', 'fifo-holder', '--', process.execPath, '--input-type=module', '-e', holderScript]);
      await waitFor(() => existsSync(holderReady));

      const workerScript = `
        import fs from 'node:fs';
        fs.appendFileSync(${JSON.stringify(orderLog)}, process.argv[1] + '\\n');
      `;
      const qDir = queueDir(lock);
      const waiters = [];
      for (const id of ['a', 'b', 'c']) {
        const w = spawnMaclock(['run', '--label', `fifo-${id}`, '--', process.execPath, '--input-type=module', '-e', workerScript, id]);
        waiters.push(w);
        const seen = await waitFor(() => {
          try {
            return readdirSync(qDir).some((n) => n.endsWith(`-${w.child.pid}.json`));
          } catch { return false; }
        });
        if (!seen) break;
        await sleep(15); // ensure distinct millisecond timestamps
      }
      writeFileSync(holderStop, '1');
      const results = await Promise.all([holder.done, ...waiters.map((w) => w.done)]);
      const gotOrder = existsSync(orderLog) ? readFileSync(orderLog, 'utf8').trim().split('\n').join(',') : '';
      ok(results.every((r) => r.code === 0) && gotOrder === 'a,b,c',
        'FIFO: three queued waiters acquire the lock in exact enqueue order',
        `order="${gotOrder}"`);
    }

    // 3. Dead holder's lock is freed.
    {
      const deadChild = spawnSync(process.execPath, ['-e', 'process.exit(0)']);
      const deadPid = deadChild.pid;
      const logBefore = existsSync(logPath(lock)) ? readFileSync(logPath(lock), 'utf8').split('\n').filter(Boolean).length : 0;
      writeFileSync(lock, `dead-job, started 2026-11-22 10:00:00\npid: ${deadPid}\nstarted: ${Math.floor(Date.now() / 1000)}\ntimeout: 5400\n`);
      const r = await spawnMaclock(['run', '--label', 'after-dead', '--', process.execPath, '-e', 'console.log("ran")']).done;
      const logLines = existsSync(logPath(lock)) ? readFileSync(logPath(lock), 'utf8').split('\n').filter(Boolean) : [];
      ok(r.code === 0 && r.stdout.trim() === 'ran' && logLines.length === logBefore + 1 && /dead pid/.test(logLines.at(-1) ?? ''),
        'dead holder: stale lock is freed and logged',
        `exit ${r.code}, logged "${logLines.at(-1) ?? ''}"`);
    }

    // 4. Over-timeout lock (live pid, old `started:`) is freed.
    {
      const liveSleeper = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 30000)'], { stdio: 'ignore' });
      try {
        const oldStarted = Math.floor(Date.now() / 1000) - 200;
        writeFileSync(lock, `old-live, started 2026-11-22 09:00:00\npid: ${liveSleeper.pid}\nstarted: ${oldStarted}\ntimeout: 60\n`);
        const r = await spawnMaclock(['run', '--label', 'after-old', '--', process.execPath, '-e', 'console.log("took")']).done;
        const logLines = existsSync(logPath(lock)) ? readFileSync(logPath(lock), 'utf8').split('\n').filter(Boolean) : [];
        ok(r.code === 0 && r.stdout.trim() === 'took' && /expired/.test(logLines.at(-1) ?? ''),
          'over-timeout lock: expired lock with live pid is freed and logged',
          `exit ${r.code}, logged "${logLines.at(-1) ?? ''}"`);
      } finally {
        try { liveSleeper.kill('SIGKILL'); } catch {}
      }
    }

    // 5. Hand-written one-line lock is honoured while fresh, then freed by age.
    {
      writeFileSync(lock, 'manual-session, started just now\n');
      const held = await spawnMaclock(['run', '--max-wait', '0.25', '--max-wait-exit', '75', '--', process.execPath, '-e', 'console.log("oops")']).done;
      const oldMs = Date.now() - 150_000;
      utimesSync(lock, oldMs / 1000, oldMs / 1000);
      const freed = await spawnMaclock(
        ['run', '--label', 'after-manual', '--', process.execPath, '-e', 'console.log("freed")'],
        { ...baseEnv, CG_FILM_LOCK_TIMEOUT_SEC: '30' },
      ).done;
      ok(held.code === 75 && held.stdout === '' && freed.code === 0 && freed.stdout.trim() === 'freed',
        'manual lock: fresh one-line lock is honoured, aged one-line lock is freed',
        `fresh exit ${held.code}, aged exit ${freed.code}`);
    }

    // 6. `run --timeout` kills a sleeping child and releases.
    {
      const childPidFile = join(root, 'timeout-child.pid');
      const r = await spawnMaclock([
        'run', '--label', 'will-timeout', '--timeout', '0.4', '--',
        process.execPath, '-e', `require('fs').writeFileSync(${JSON.stringify(childPidFile)}, String(process.pid)); setTimeout(() => {}, 30000);`,
      ]).done;
      const childPid = Number(readFileSync(childPidFile, 'utf8'));
      await sleep(100);
      const childAlive = isPidAlive(childPid);
      ok(r.code !== 0 && !childAlive && !existsSync(lock),
        'run --timeout: kills sleeping child group and releases lock',
        `exit ${r.code}, childAlive=${childAlive}, lockExists=${existsSync(lock)}`);
    }

    // 7. Nesting does not self-deadlock.
    {
      const nestedScript = `
        import { acquireFilmLock } from ${JSON.stringify(selfFile)};
        const rel = await acquireFilmLock({ label: 'nested-child', maxWaitSec: 0.3 });
        console.log('nested-ok');
        rel();
      `;
      const r = await spawnMaclock(['run', '--label', 'parent-nest', '--', process.execPath, '--input-type=module', '-e', nestedScript]).done;
      ok(r.code === 0 && r.stdout.trim() === 'nested-ok' && !existsSync(lock),
        'nesting: child acquireFilmLock under CG_FILM_LOCK_HELD is a no-op without deadlock',
        `exit ${r.code}, out="${r.stdout.trim()}"`);
    }

    // 8. Stale-rename race: never deletes a fresh lock created between judge and rename.
    {
      const staleText = `stale-A, started 2026-11-22 08:00:00\npid: 999999\nstarted: 1000\ntimeout: 60\n`;
      const freshText = `fresh-C, started 2026-11-22 17:00:00\npid: ${process.pid}\nstarted: ${Math.floor(Date.now() / 1000)}\ntimeout: 5400\n`;
      writeFileSync(lock, staleText);
      const cleared = clearStaleLock(lock, staleText, 'dead pid 999999', 'stale-A', () => {
        unlinkSync(lock);
        writeFileSync(lock, freshText);
      });
      const surviving = existsSync(lock) ? readFileSync(lock, 'utf8') : '';
      const leftovers = readdirSync(root).filter((n) => n.startsWith('.film.lock.stale.'));
      unlinkSync(lock);
      ok(cleared === false && surviving === freshText && leftovers.length === 0,
        'stale-rename race: fresh lock created before rename is put back untouched',
        `cleared=${cleared}, matchedFresh=${surviving === freshText}, leftovers=${leftovers.length}`);
    }

    // 9. `--max-wait` exits 75 and leaves no ticket.
    {
      writeFileSync(lock, `busy-live, started now\npid: ${process.pid}\nstarted: ${Math.floor(Date.now() / 1000)}\ntimeout: 5400\n`);
      const r = await spawnMaclock(['run', '--max-wait', '0.25', '--', process.execPath, '-e', 'console.log("nope")']).done;
      const tickets = readdirSync(queueDir(lock)).filter((n) => /^\d{15}-\d+\.json$/.test(n));
      unlinkSync(lock);
      ok(r.code === 75 && r.stdout === '' && tickets.length === 0,
        '--max-wait: exits 75 when lock stays held and leaves no ticket',
        `exit ${r.code}, tickets=${tickets.length}`);
    }

    // 10. A deploy mark makes the head wait, then proceed once deploy clears.
    {
      const markFile = join(marks, 'deploy-test.json');
      writeFileSync(markFile, JSON.stringify({
        runner: 'owner-mac-test', shard: 'open', run: '99', worker: process.pid,
        began: Math.floor(Date.now() / 1000), ended: null, gaveUp: false,
      }));
      const blocked = await spawnMaclock(['run', '--max-wait', '0.25', '--', process.execPath, '-e', 'console.log("ran")']).done;
      const ranFile = join(root, 'after-deploy.txt');
      const waiter = spawnMaclock(['run', '--label', 'after-deploy', '--', process.execPath, '-e', `require('fs').writeFileSync(${JSON.stringify(ranFile)}, 'ok')`]);
      await sleep(250);
      const ranWhileDeploy = existsSync(ranFile);
      writeFileSync(markFile, JSON.stringify({
        runner: 'owner-mac-test', shard: 'open', run: '99', worker: process.pid,
        began: Math.floor(Date.now() / 1000) - 300, ended: Math.floor(Date.now() / 1000) - 200, gaveUp: true,
      }));
      const after = await waiter.done;
      ok(blocked.code === 75 && !ranWhileDeploy && after.code === 0 && existsSync(ranFile),
        'deploy mark: head waits while deploy holds the Mac, then runs once cleared',
        `blocked=${blocked.code}, ranWhileDeploy=${ranWhileDeploy}, after=${after.code}`);
    }

    // 11. macbusy.sh treats a live film.lock as busy (prints line 1) and ignores a stale one.
    {
      const busySh = join(dirname(selfFile), 'macbusy.sh');
      const liveLine1 = 'selftest-film (agy-c66), started 2026-11-22 17:30:00';
      writeFileSync(lock, `${liveLine1}\npid: ${process.pid}\nstarted: ${Math.floor(Date.now() / 1000)}\ntimeout: 5400\n`);
      const busyRun = spawnSync('bash', [busySh, '--again', '0'], {
        env: { ...baseEnv, RUNNER_TEMP: root },
        encoding: 'utf8',
      });
      unlinkSync(lock);
      writeFileSync(lock, `dead-film, started 2026-11-22 12:00:00\npid: 999999\nstarted: 1000\ntimeout: 60\n`);
      const staleRun = spawnSync('bash', [busySh, '--again', '0'], {
        env: { ...baseEnv, RUNNER_TEMP: root },
        encoding: 'utf8',
      });
      unlinkSync(lock);
      ok(busyRun.status === 1 && busyRun.stdout.includes(liveLine1) && staleRun.status === 0,
        'macbusy.sh: live film.lock refuses with holder line 1, stale film.lock does not',
        `live exit ${busyRun.status} (has line1=${busyRun.stdout.includes(liveLine1)}), stale exit ${staleRun.status}`);
    }

    // 12. A show job or a reading goes ahead of the films in line (50h-10).
    // Five jobs arrive behind a holder in the order a to e. With no class
    // named they run a to e (the control: the same arrivals, and proof that
    // the order below comes from the classes and nothing else). With classes,
    // the show job runs first though it came fourth, then the two readings in
    // the order they came, then the films in theirs. One reading names its
    // class by CG_FILM_PRIORITY, as a harness that takes the lock itself does.
    {
      const lineOrder = async (tag, jobs) => {
        const ready = join(root, `${tag}.ready`), stop = join(root, `${tag}.stop`), log = join(root, `${tag}.log`);
        const holderScript = `
          import fs from 'node:fs';
          fs.writeFileSync(${JSON.stringify(ready)}, '1');
          while (!fs.existsSync(${JSON.stringify(stop)})) await new Promise(r => setTimeout(r, 30));
        `;
        const holder = spawnMaclock(['run', '--label', `${tag}-holder`, '--', process.execPath, '--input-type=module', '-e', holderScript]);
        await waitFor(() => existsSync(ready));
        const workerScript = `
          import fs from 'node:fs';
          fs.appendFileSync(${JSON.stringify(log)}, process.argv[1] + '\\n');
        `;
        const qDir = queueDir(lock);
        const waiters = [];
        for (const { id, flag, env } of jobs) {
          const w = spawnMaclock(['run', '--label', `${tag}-${id}`, ...(flag ? ['--priority', flag] : []), '--', process.execPath, '--input-type=module', '-e', workerScript, id],
            env ? { ...baseEnv, CG_FILM_PRIORITY: env } : baseEnv);
          waiters.push(w);
          const seen = await waitFor(() => {
            try { return readdirSync(qDir).some((n) => n.endsWith(`-${w.child.pid}.json`)); } catch { return false; }
          });
          if (!seen) break;
          await sleep(15);
        }
        // What `status` and a waiter of any age read: the line as it stands,
        // and the ticket names in the order every copy of maclock sorts them.
        const st = spawnSync(process.execPath, [selfFile, 'status', '--json'], { env: baseEnv, encoding: 'utf8' });
        let queue = [];
        try { queue = JSON.parse(st.stdout).queue; } catch { /* the case fails below */ }
        const names = readdirSync(qDir).filter((n) => /^\d{15}-\d+\.json$/.test(n)).sort();
        const byName = names.map((n) => waiters.findIndex((w) => n.endsWith(`-${w.child.pid}.json`))).map((i) => jobs[i]?.id).join(',');
        writeFileSync(stop, '1');
        const results = await Promise.all([holder.done, ...waiters.map((w) => w.done)]);
        return {
          clean: results.every((r) => r.code === 0),
          ran: existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').join(',') : '',
          line: queue.map((q) => `${q.label.slice(tag.length + 1)}:${q.priority}`).join(','),
          // The true arrival time is kept: no waiter reads as having waited years.
          honest: queue.length === jobs.length && queue.every((q) => q.waitedSec < 60),
          byName,
        };
      };
      const arrivals = ['a', 'b', 'c', 'd', 'e'];
      const plain = await lineOrder('plain', arrivals.map((id) => ({ id })));
      ok(plain.clean && plain.ran === 'a,b,c,d,e' && plain.line === 'a:film,b:film,c:film,d:film,e:film',
        'control: with no class named, five waiters run in the order they came, each a film',
        `ran="${plain.ran}" line="${plain.line}"`);
      const classed = await lineOrder('classed', [{ id: 'a' }, { id: 'b' }, { id: 'c', flag: 'reading' }, { id: 'd', flag: 'show' }, { id: 'e', env: 'reading' }]);
      ok(classed.clean && classed.ran === 'd,c,e,a,b',
        'priority: the show job runs first, then the readings in the order they came, then the films in theirs',
        `ran="${classed.ran}"`);
      ok(classed.line === 'd:show,c:reading,e:reading,a:film,b:film' && classed.honest,
        'priority: `status --json` lists the line in that order with each class, and each true wait',
        `line="${classed.line}" honest=${classed.honest}`);
      ok(classed.byName === 'd,c,e,a,b',
        'priority: the ticket names alone sort that way, so a waiter running an older maclock lets them by',
        `by name="${classed.byName}"`);
      const bad = await spawnMaclock(['run', '--priority', 'urgent', '--', process.execPath, '-e', `require('fs').writeFileSync(${JSON.stringify(join(root, 'bad.ran'))}, '1')`]).done;
      ok(bad.code === 2 && /invalid --priority/.test(bad.stderr) && !existsSync(join(root, 'bad.ran')) && !existsSync(lock),
        'priority: a class nobody knows is refused with exit 2 and nothing runs',
        `exit ${bad.code}`);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }

  console.log(`\n${pass}/${pass + fail} checks passed`);
  process.exit(fail ? 1 : 0);
}

// ─── Entrypoint ────────────────────────────────────────────────────────────

const isMain = process.argv[1]
  && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
  && basename(fileURLToPath(import.meta.url)) === 'maclock.mjs';
if (isMain) {
  const args = process.argv.slice(2);
  if (args.includes('--selftest')) {
    await selftest();
  } else if (args[0] === 'run') {
    await runCli(args.slice(1));
  } else if (args[0] === 'offer') {
    console.log(await offerTurn() ? 'maclock: a turn was taken, and the Mac is yours again' : 'maclock: nobody to give a turn to');
  } else if (args[0] === 'status') {
    statusCli(args.slice(1));
  } else {
    console.error('usage: node scripts/maclock.mjs <run|offer|status|--selftest>');
    process.exit(2);
  }
}
