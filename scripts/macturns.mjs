/**
 * Turns for short jobs in the Mac's line, and the log of every hold and wait
 * (PLAN.md 50h-21). `maclock.mjs` loads this file when it is beside it.
 *
 * What was wrong: the line was first come, first served inside each class. One
 * job at a time is right (two on one GPU make each other's timings false), but
 * a check of one minute that arrives behind a night of films waits the whole
 * night, and a dozen of them wait it a dozen times over. The checks that draw
 * are about to move to the Macs' own GPUs, so there will be many of them. And
 * nobody could say where a Mac's day went: the lock wrote a line only when it
 * found a dead one.
 *
 * The rule, all of it:
 *
 *   1. A job started with `maclock run --short` is stopped at SHORT_MAX_SEC.
 *      That is what makes it safe to let one by: a job that only SAYS it is
 *      short could hold the Mac for an hour.
 *   2. Between two long jobs the short ones waiting go first, in the order
 *      they came, until together they have used TURN_SEC ahead of a long job
 *      that was there before them. Then the next long job goes, and the turn
 *      starts again. So a long job loses at most TURN_SEC and the one short
 *      job already running, each time it could have begun.
 *   3. Whoever has waited AGED_SEC goes ahead of the readings and films that
 *      have not. Readings go before films (50h-10), so before this a film
 *      behind a steady run of readings could wait for ever.
 *   4. A show job goes before all of these, always, and is the one exception
 *      to "nothing waits for ever": it is what the owner is standing there for.
 *   5. Nothing running is ever stopped or paused by any of this. A long job may
 *      OFFER a turn itself (`maclock offer`) where it has nothing on the GPU,
 *      and is taken up on it only when a show job is waiting, or a short one is
 *      and the long job has had TURN_SEC of its own since it last gave one. So
 *      a job that offers between every pair of steps still gets half the Mac.
 *
 * Why the rule is made of file names. Every copy of maclock.mjs since the first
 * reads the line as the ticket names in order, smallest first, and a waiter
 * runs the copy it was started with: a checkout from last week keeps last
 * week's rules for as long as it waits. So a place in line is given by dating
 * the ticket's name back, as 50h-10 does for its classes, and an old copy sees
 * a job with a turn simply as one that came first. Only a waiter renames its
 * own ticket. None of this decides who RUNS: a job still begins only by
 * creating the lock file, which one process can do, so the worst a mixed pair
 * of copies can do is serve somebody out of order.
 *
 * What an old copy cannot do: age, ask to be short, or say how long it held.
 * Its holds are written down by the next new copy that watched them.
 */

import { appendFileSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';

const env = (name, fallback) => (Number(process.env[name]) > 0 ? Number(process.env[name]) : fallback);
/** The longest a `--short` job may run. The checks this is for take one to three minutes. */
export const SHORT_MAX_SEC = env('CG_SHORT_MAX_SEC', 300);
/** How long short jobs may keep a long one waiting, each time it could begin. */
export const TURN_SEC = env('CG_TURN_SEC', 600);
/** Longer than the longest soak (3 h), so an ordinary busy evening ages nobody. */
export const AGED_SEC = env('CG_AGED_SEC', 4 * 3600);

/**
 * How far back a name is dated, beside maclock's own show (1e12), reading (5e11)
 * and film (0). The gaps are years wide, so places never run into each other.
 */
export const LEAD_MS = { turn: 8e11, resuming: 7.5e11, aged: 7e11 };

const isShow = (t) => t.priority === 'show';
const cameBefore = (a, b) => a.enqueuedMs - b.enqueuedMs || a.pid - b.pid;

/** Does this short job go ahead of a long one that was there first? */
export function passes(me, queue) {
  return me.short && !isShow(me) && queue.some((t) => !t.short && !isShow(t) && cameBefore(t, me) < 0);
}

const named = (t, lead) => `${String(t.enqueuedMs - lead).padStart(15, '0')}-${t.pid}.json`;

/**
 * The name a waiter's ticket should have now. One short job at a time has the
 * turn, the one that came first: the next is given it while that one runs, so
 * the turn ends within one short job of its limit whatever the jobs said.
 *
 * A ticket an older copy wrote (no `turns` in it) never moves. So a job that has
 * waited its limit does not go past one that stands in front of it by the older
 * order: on a Mac hours behind there is always somebody that old, and the older
 * copy's job would have waited behind each of them in turn, for ever.
 */
export function nameNow(me, { queue, usedSec, baseLead }) {
  let lead = baseLead;
  if (me.resuming) lead = LEAD_MS.resuming;
  else if (!isShow(me)) {
    const first = queue.filter((t) => t.short && !isShow(t)).sort(cameBefore)[0];
    if (me.short && first?.pid === me.pid && usedSec < TURN_SEC) lead = LEAD_MS.turn;
    else if (me.waitedSec >= AGED_SEC && !queue.some((t) => !t.turns && t.file < named(me, baseLead))) lead = LEAD_MS.aged;
  }
  return named(me, lead);
}

/** Is there anyone a long job, `heldSec` into its hold, should give a turn to? */
export function wanted(queue, { heldSec }) {
  return queue.some((t) => isShow(t) || (t.short && heldSec >= TURN_SEC));
}

// ─── How much of the turn is used ──────────────────────────────────────────
// One small file beside the lock, written only by the process that holds the
// lock (or has just cleared a dead one), so two writers never meet.

const turnPath = (lock) => join(dirname(lock), 'film.turn');

function readTurn(lock) {
  try {
    const { usedSec, atMs, dead } = JSON.parse(readFileSync(turnPath(lock), 'utf8'));
    if (Number.isFinite(usedSec) && Number.isFinite(atMs)) return { usedSec, atMs, dead };
  } catch { /* none yet */ }
  return { usedSec: 0, atMs: 0 };
}

/** Which hold a lock is: what the turn's file names as `dead`, the last hold whose time is already in it. */
export const holdId = (cur) => `${cur.pid} ${cur.startedAt}`;

export function writeTurn(lock, usedSec, dead) {
  try {
    const tmp = `${turnPath(lock)}.${process.pid}`;
    writeFileSync(tmp, `${JSON.stringify({ usedSec: Math.round(usedSec * 10) / 10, atMs: Date.now(), dead })}\n`);
    renameSync(tmp, turnPath(lock));
  } catch { /* a turn miscounted is an order, never two jobs at once */ }
}

/**
 * What one waiter remembers of the holds it watched. An old copy's hold writes
 * neither the turn's file nor the log, so a waiter that saw one start knows the
 * turn began again, and the next to take the lock writes the hold down.
 */
export function watcher() {
  const seen = { oldLongMs: 0, unseen: [] };
  seen.see = (cur) => {
    // A lock caught between its creation and its first byte says nothing yet.
    if (!cur || !cur.raw.trim()) return;
    if (cur.waitedSec !== null) { seen.unseen = []; return; }
    const startedMs = Date.parse(cur.startedAt);
    // `started:` is whole seconds: read it as the end of its second.
    seen.oldLongMs = Math.max(seen.oldLongMs, startedMs + 999);
    const last = seen.unseen.at(-1);
    if (last?.raw === cur.raw) last.lastMs = Date.now();
    else seen.unseen.push({ raw: cur.raw, label: cur.label, startedMs, lastMs: Date.now() });
  };
  return seen;
}

/**
 * Seconds of the turn used up, with `cur` holding the lock (null: it is free).
 *
 * A short job writes its time and then lets its lock go, so for a moment both
 * say it. A waiter that looked just then added the two, found the turn used up
 * at half its length and gave its place back, and the long job went after one
 * short job and not two (about one run in six of `npm run macturns`). So a hold
 * the file already names is not added again.
 */
export function usedNow(lock, seen, cur) {
  if (cur && !cur.raw.trim()) cur = null;
  if (cur && !cur.short) return 0;
  const { usedSec, atMs, dead } = readTurn(lock);
  return (seen.oldLongMs >= atMs ? 0 : usedSec) + (cur?.passes && dead !== holdId(cur) ? cur.ageSec : 0);
}

// ─── The log ───────────────────────────────────────────────────────────────

/**
 * A label as it may be written down. Labels are typed by whoever queues a job
 * and the default one names the folder it ran in, so a home folder, the
 * account's name and an email address are taken out. The command and the
 * folder, which the lock file carries while it is held, are never logged.
 */
export function cleanLabel(label) {
  const user = basename(homedir());
  let s = String(label ?? '').replace(/\s+/g, ' ').trim()
    .replaceAll(homedir(), '~')
    .replace(/\/(Users|home)\/[^/\s)]+/g, '~')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '<email>');
  if (user.length > 2) s = s.replaceAll(user, '~');
  return s || '(no label)';
}

export const holdsPath = (lock) => join(dirname(lock), 'film-holds.log');

const secs = (s) => (s === null || !Number.isFinite(s) ? '-' : `${s < 10 ? Math.round(s * 10) / 10 : Math.round(s)}s`);

/** One line: when it ended, how long it waited and held, its class, how it ended, its label. */
export function logHold(lock, { label, short = false, priority = 'film', waitedSec = null, heldSec = null, ended }) {
  try {
    mkdirSync(dirname(lock), { recursive: true });
    const kind = short ? (priority === 'film' ? 'short' : `${priority}, short`) : priority;
    appendFileSync(holdsPath(lock), `${new Date().toISOString()} | waited ${secs(waitedSec)} | held ${secs(heldSec)} | ${kind} | ${ended} | ${cleanLabel(label)}\n`);
  } catch { /* the log never stops a job */ }
}

/** Write down the holds of older copies this waiter watched, now that it has the lock. */
export function logUnseen(lock, seen) {
  for (const h of seen.unseen) {
    logHold(lock, { label: h.label, heldSec: (h.lastMs - h.startedMs) / 1000, ended: 'ended (an older copy or a lock made by hand)' });
  }
  seen.unseen = [];
}

/**
 * A lock whose job died or ran past its limit is about to be cleared: its time
 * counts against the turn. Before the clearing and not after, or a short job
 * that looks between the two finds the turn unused and takes the Mac. Several
 * waiters may see the same dead lock, so the file names the one it counted.
 */
export function countDead(lock, cur, seen) {
  const id = holdId(cur);
  if (cur.passes && readTurn(lock).dead !== id) writeTurn(lock, usedNow(lock, seen, null) + Math.min(cur.ageSec, cur.timeoutSec), id);
}

/** And once it is cleared, by the one that cleared it, it is logged. */
export function settleDead(lock, cur, seen) {
  seen.unseen = seen.unseen.filter((h) => h.raw !== cur.raw);
  logHold(lock, {
    label: cur.label, short: cur.short, waitedSec: cur.waitedSec, heldSec: cur.ageSec,
    ended: cur.alive === false ? 'died (held until it was noticed)' : 'its lock ran out',
  });
}
