/**
 * The check of the Mac's turns (PLAN.md 50h-21): `npm run macturns`.
 *
 * Real `maclock run` processes on a lock in a temporary folder, never the
 * Mac's own. Every job here does the same thing: it makes a folder called
 * `gpu` and removes it when it is done. Making a folder that is already there
 * fails, so two jobs at once are caught by the second of them at the moment it
 * happens, and not worked out afterwards from times.
 *
 * The older copy is the real one, as it stood on main before this rule
 * (`fixtures/maclock-old/maclock.mjs.gz`), and not today's file with something
 * switched off: what has to be true is that a waiter started last week and one
 * started now can stand in one line.
 */

import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { AGED_SEC, cleanLabel, LEAD_MS, nameNow, passes, SHORT_MAX_SEC, TURN_SEC, wanted } from './macturns.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const NEW = join(here, 'maclock.mjs');
const root = mkdtempSync(join(tmpdir(), 'macturns-'));
const OLD = join(root, 'old', 'maclock.mjs');
mkdirSync(dirname(OLD));
writeFileSync(OLD, gunzipSync(readFileSync(join(here, 'fixtures', 'maclock-old', 'maclock.mjs.gz'))));
// The new file alone, as a hand copy to a Mac that forgot its neighbour.
const LONE = join(root, 'lone', 'maclock.mjs');
mkdirSync(dirname(LONE));
copyFileSync(NEW, LONE);

let pass = 0, fail = 0;
const ok = (cond, what, detail = '') => {
  if (cond) pass++; else fail++;
  console.log(`${cond ? ' ok  ' : ' FAIL'} ${what}${detail ? ` — ${detail}` : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 20_000) => {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(15)) if (fn()) return true;
  return false;
};

/**
 * What a job does. argv: its name, then its steps: a number is that many ms on
 * the GPU, `offer` is a turn offered between two of them.
 */
const JOB = join(root, 'job.mjs');
writeFileSync(JOB, `
  import { appendFileSync, mkdirSync, rmdirSync } from 'node:fs';
  import { spawnSync } from 'node:child_process';
  const [dir, name, ...steps] = process.argv.slice(2);
  const say = (what) => appendFileSync(dir + '/ran.txt', what + ' ' + name + ' ' + Date.now() + '\\n');
  for (const step of steps) {
    if (step === 'offer') {
      const r = spawnSync(process.execPath, [${JSON.stringify(NEW)}, 'offer'], { encoding: 'utf8' });
      if (r.status !== 0) say('OFFERFAILED');
      continue;
    }
    try { mkdirSync(dir + '/gpu'); } catch { say('CLASH'); continue; }
    say('on');
    await new Promise((r) => setTimeout(r, Number(step)));
    rmdirSync(dir + '/gpu');
    say('off');
  }
`);

/** One line of jobs in a folder of its own. */
function line(name, vars = {}) {
  const dir = join(root, name);
  mkdirSync(join(dir, 'marks'), { recursive: true });
  const env = {
    ...process.env, CG_FILM_LOCK: join(dir, 'film.lock'), MAC_DEPLOY_MARKS: join(dir, 'marks'),
    CG_FILM_LOCK_POLL_MS: '25', CG_DISK_PRUNE: '0', ...vars,
  };
  delete env.CG_FILM_LOCK_HELD;
  delete env.CG_FILM_PRIORITY;
  const tickets = () => (existsSync(join(dir, 'film.queue')) ? readdirSync(join(dir, 'film.queue')).filter((f) => /^\d/.test(f)) : []);
  const jobs = [];
  const start = (label, steps, { copy = NEW, flags = [] } = {}) => {
    const child = spawn(process.execPath, [copy, 'run', '--label', label, ...flags, '--', process.execPath, JOB, dir, label, ...steps.map(String)], { env, stdio: 'ignore' });
    const job = { label, child, done: new Promise((r) => child.on('exit', (code, sig) => r(sig ?? code))) };
    jobs.push(job);
    return job;
  };
  const text = (f) => (existsSync(join(dir, f)) ? readFileSync(join(dir, f), 'utf8') : '');
  const events = () => text('ran.txt').split('\n').filter(Boolean).map((l) => { const [what, who, ms] = l.split(' '); return { what, who, ms: Number(ms) }; });
  return {
    dir, env, start, tickets, events, text,
    /** Start a job and wait until it holds the lock. */
    async holder(...a) { const j = start(...a); await until(() => events().some((e) => e.what === 'on' && e.who === a[0])); return j; },
    /** Start a job and wait until its ticket stands in the line. */
    async waiter(...a) { const j = start(...a); await until(() => tickets().some((t) => t.endsWith(`-${j.child.pid}.json`))); await sleep(5); return j; },
    all: () => Promise.all(jobs.map((j) => j.done)),
    order: () => events().filter((e) => e.what === 'on').map((e) => e.who).join(' '),
    clashes: () => events().filter((e) => e.what !== 'on' && e.what !== 'off').length,
    left: () => [...tickets(), ...readdirSync(dir).filter((f) => /^(film\.lock|film\.offer|gpu)/.test(f))],
  };
}
const short = { flags: ['--short'] };

try {
  // ── The rule by itself ────────────────────────────────────────────────────
  {
    const T = 1.8e12;
    const t = (pid, cameSec, more = {}) => ({ pid, enqueuedMs: T + cameSec * 1000, waitedSec: 0, priority: 'film', short: false, resuming: false, ...more });
    const base = { show: 1e12, reading: 5e11, film: 0 };
    const order = (queue, usedSec) => queue.map((q) => [nameNow(q, { queue, usedSec, baseLead: base[q.priority] }), q.pid]).sort().map((x) => x[1]).join(' ');
    const q = [t(1, 0), t(2, 10, { priority: 'reading' }), t(3, 20, { short: true }), t(4, 30, { short: true }), t(5, 40, { priority: 'show' })];
    ok(order(q, 0) === '5 3 2 1 4', 'the line reads: the show job, one short job, the reading, the film', order(q, 0));
    ok(order(q, TURN_SEC) === '5 2 1 3 4', 'control: with the turn used up, short jobs stand where they came', order(q, TURN_SEC));
    const aged = [t(1, 0, { waitedSec: AGED_SEC }), t(2, 10, { priority: 'reading' }), t(3, 20, { short: true }), t(5, 40, { priority: 'show' })];
    ok(order(aged, 0) === '5 3 1 2' && order(aged, TURN_SEC) === '5 1 2 3', 'a film that has waited its limit goes before a reading, after a turn and a show job', `${order(aged, 0)} | ${order(aged, TURN_SEC)}`);
    ok(passes(q[2], q) && !passes(q[0], q) && !passes(t(9, -5, { short: true }), q) && !passes(q[2], [q[2], q[4]]), 'only a short job a long one was there before counts against the turn');
    ok(!wanted([t(3, 0, { short: true })], { heldSec: TURN_SEC - 1 }) && wanted([t(3, 0, { short: true })], { heldSec: TURN_SEC }) && wanted([q[4]], { heldSec: 0 }) && !wanted([q[0], q[1]], { heldSec: 1e6 }),
      'an offer is taken up for a show job at once, for a short one after a turn\'s length of work, never for a long one');
    ok(LEAD_MS.turn < 1e12 && LEAD_MS.aged > 5e11 && SHORT_MAX_SEC === 300 && TURN_SEC === 600 && AGED_SEC === 14400, 'the places lie between a show job\'s and a reading\'s; five minutes, ten minutes, four hours');
  }

  // ── Nothing waits for ever: two made-up weeks of the rule, a second at a time ─
  {
    // A Mac with more asked of it than it can do: a film an hour, a reading
    // every half hour that takes 25 minutes, and a two-minute check every
    // three minutes. The longest wait a film may have is what is asked.
    const week = (rule) => {
      let now = 0, pid = 1, used = 0, run = null, worst = { film: 0, short: 0 }, waiting = [], worstTurn = 0;
      const base = { reading: 5e11, film: 0 };
      const T0 = 1.8e12;
      const add = (priority, isShort, sec) => waiting.push({ pid: pid++, enqueuedMs: T0 + now * 1000, waitedSec: 0, priority, short: isShort, resuming: false, sec });
      for (; now < 14 * 86400; now += 5) {
        if (now % 7200 === 0) add('film', false, 2400);
        if (now % 1800 === 0) add('reading', false, 1500);
        if (now % 180 === 0 && now % 86400 < 43200) add('film', true, 120);
        if (run && now >= run.ends) {
          if (run.passes) { used += run.sec; worstTurn = Math.max(worstTurn, used); }
          run = null;
        }
        for (const w of waiting) { w.waitedSec = now - (w.enqueuedMs - T0) / 1000; const k = w.short ? 'short' : w.priority; if (k in worst) worst[k] = Math.max(worst[k], w.waitedSec); }
        if (!run && waiting.length) {
          const name = (w) => (rule ? nameNow(w, { queue: waiting, usedSec: used, baseLead: base[w.priority] }) : String(w.enqueuedMs - base[w.priority]).padStart(15, '0'));
          const next = waiting.reduce((a, b) => (name(a) < name(b) ? a : b));
          const p = passes(next, waiting);
          waiting = waiting.filter((w) => w !== next);
          if (!next.short) used = 0;
          run = { ...next, passes: p, ends: now + next.sec };
        }
        if (waiting.length > 3000) break;
      }
      return { film: worst.film / 3600, short: worst.short / 3600, turn: worstTurn / 60, left: waiting.length };
    };
    const before = week(false), after = week(true);
    const h = (x) => `${x.toFixed(1)} h`;
    ok(after.turn <= (TURN_SEC + SHORT_MAX_SEC) / 60, 'two weeks of too much work: no turn is longer than its limit and one short job', `longest ${after.turn} min`);
    ok(before.film > 100, 'control: by the old rule a film behind the readings is never reached', `longest film wait ${h(before.film)}`);
    console.log(`      the longest waits by the new rule: a film ${h(after.film)}, a short job ${h(after.short)}, ${after.left} left in line (old: ${h(before.film)}, ${h(before.short)}, ${before.left})`);
  }
} finally {
  rmSync(root, { recursive: true, force: true });
}
console.log(`\n${pass}/${pass + fail} checks passed`);
process.exit(fail ? 1 : 0);
