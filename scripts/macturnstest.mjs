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
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { AGED_SEC, cleanLabel, countDead, holdId, LEAD_MS, nameNow, passes, SHORT_MAX_SEC, TURN_SEC, usedNow, wanted, watcher, writeTurn } from './macturns.mjs';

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
      // What a real job does when the hold it was promised back is gone: stop.
      if (r.status !== 0) { say('stopped'); process.exit(3); }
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
    const child = spawn(process.execPath, [copy, 'run', '--label', label, ...flags, '--', process.execPath, JOB, dir, label, ...steps.map(String)], { env, stdio: 'ignore', detached: true });
    const job = { label, child, done: new Promise((r) => child.on('exit', (code, sig) => r(sig ?? code))) };
    jobs.push(job);
    return job;
  };
  const text = (f) => (existsSync(join(dir, f)) ? readFileSync(join(dir, f), 'utf8') : '');
  const events = () => text('ran.txt').split('\n').filter(Boolean).map((l) => { const [what, who, ms] = l.split(' '); return { what, who, ms: Number(ms) }; });
  return {
    dir, env, start, tickets, events, text, jobs,
    /** Start a job and wait until it holds the lock. */
    async holder(...a) { const j = start(...a); await until(() => events().some((e) => e.what === 'on' && e.who === a[0])); return j; },
    /** Start a job and wait until its ticket stands in the line. */
    async waiter(...a) { const j = start(...a); await until(() => tickets().some((t) => t.endsWith(`-${j.child.pid}.json`))); await sleep(5); return j; },
    all: () => Promise.all(jobs.map((j) => j.done)),
    order: () => events().filter((e) => e.what === 'on').map((e) => e.who).join(' '),
    clashes: () => events().filter((e) => e.what === 'CLASH').length,
    log: () => text('film-holds.log').split('\n').filter(Boolean),
    left: () => [...tickets(), ...readdirSync(dir).filter((f) => /^(film\.lock|film\.offer|gpu)/.test(f))],
  };
}
const short = { flags: ['--short'] };

/** A job killed outright, with the command it runs in a group of its own. */
function killed(l, job) {
  const kids = spawnSync('pgrep', ['-P', String(job.child.pid)], { encoding: 'utf8' }).stdout.trim().split('\n').map(Number).filter(Boolean);
  job.child.kill('SIGKILL');
  for (const k of kids) process.kill(k, 'SIGKILL');
  rmSync(join(l.dir, 'gpu'), { recursive: true, force: true });
  return kids.length;
}

try {
  // ── The rule by itself ────────────────────────────────────────────────────
  {
    const T = 1.8e12;
    const base = { show: 1e12, reading: 5e11, film: 0 };
    const t = (pid, cameSec, more = {}) => {
      const q = { pid, enqueuedMs: T + cameSec * 1000, waitedSec: 0, priority: 'film', short: false, resuming: false, turns: true, ...more };
      return { ...q, file: `${String(q.enqueuedMs - base[q.priority]).padStart(15, '0')}-${pid}.json` };
    };
    const order = (queue, usedSec) => queue.map((q) => [q.turns ? nameNow(q, { queue, usedSec, baseLead: base[q.priority] }) : q.file, q.pid]).sort().map((x) => x[1]).join(' ');
    const q = [t(1, 0), t(2, 10, { priority: 'reading' }), t(3, 20, { short: true }), t(4, 30, { short: true }), t(5, 40, { priority: 'show' })];
    ok(order(q, 0) === '5 3 2 1 4', 'the line reads: the show job, one short job, the reading, the film', order(q, 0));
    ok(order(q, TURN_SEC) === '5 2 1 3 4', 'control: with the turn used up, short jobs stand where they came', order(q, TURN_SEC));
    const aged = [t(1, 0, { waitedSec: AGED_SEC }), t(2, 10, { priority: 'reading' }), t(3, 20, { short: true }), t(5, 40, { priority: 'show' })];
    ok(order(aged, 0) === '5 3 1 2' && order(aged, TURN_SEC) === '5 1 2 3', 'a film that has waited its limit goes before a reading, after a turn and a show job', `${order(aged, 0)} | ${order(aged, TURN_SEC)}`);
    const past = { waitedSec: AGED_SEC };
    const both = [t(1, 0, { ...past, priority: 'reading' }), t(2, 10, past), t(3, 20, { ...past, short: true }), t(4, 30, { priority: 'reading' })];
    ok(order(both, TURN_SEC) === '1 2 3 4', 'a reading and a short job past the limit have the same place, in the order they came', order(both, TURN_SEC));
    const mixed = [t(1, 0, { priority: 'reading', turns: false }), t(2, 10, { ...past, priority: 'reading' }), t(3, 20, past)];
    ok(order(mixed, 0) === '1 2 3' && order([t(1, 0, { turns: false }), t(2, 10, { ...past, priority: 'reading' }), t(3, 20, past)], 0) === '2 1 3',
      'nobody past the limit goes by an older copy\'s ticket that stood in front of it', order(mixed, 0));
    ok(passes(q[2], q) && !passes(q[0], q) && !passes(t(9, -5, { short: true }), q) && !passes(q[2], [q[2], q[4]]), 'only a short job a long one was there before counts against the turn');
    ok(!wanted([t(3, 0, { short: true })], { heldSec: TURN_SEC - 1 }) && wanted([t(3, 0, { short: true })], { heldSec: TURN_SEC }) && wanted([q[4]], { heldSec: 0 }) && !wanted([q[0], q[1]], { heldSec: 1e6 }),
      'an offer is taken up for a show job at once, for a short one after a turn\'s length of work, never for a long one');
    const lock = join(root, 'dead', 'film.lock');
    mkdirSync(dirname(lock));
    writeTurn(lock, 100);
    const dead = { pid: 7, startedAt: new Date().toISOString(), passes: true, ageSec: 90, timeoutSec: 300 };
    for (let i = 0; i < 3; i++) countDead(lock, dead, watcher());
    const once = usedNow(lock, watcher(), null);
    countDead(lock, { ...dead, pid: 8, ageSec: 4000 }, watcher());
    ok(once === 190 && usedNow(lock, watcher(), null) === 490, 'a short job that died counts against the turn once, whoever finds it, and for no more than its limit', `100 s, then ${once}, then ${usedNow(lock, watcher(), null)}`);
    // Its lock still stands for a moment after a short job has written its time.
    const ending = { pid: 9, startedAt: new Date().toISOString(), passes: true, short: true, raw: 'pid: 9', ageSec: 200, timeoutSec: 300 };
    writeTurn(lock, 100);
    const running = usedNow(lock, watcher(), ending);
    writeTurn(lock, 300, holdId(ending));
    const between = usedNow(lock, watcher(), ending);
    countDead(lock, ending, watcher());
    ok(running === 300 && between === 300 && usedNow(lock, watcher(), null) === 300, 'a short job that ends is counted once while its lock still stands, and not again if it dies there', `${running} s running, ${between} s with its time written, ${usedNow(lock, watcher(), null)} s after`);
    ok(LEAD_MS.turn < 1e12 && LEAD_MS.aged > 5e11 && SHORT_MAX_SEC === 300 && TURN_SEC === 600 && AGED_SEC === 14400, 'the places lie between a show job\'s and a reading\'s; five minutes, ten minutes, four hours');
  }

  // ── Nothing waits for ever ────────────────────────────────────────────────
  {
    /*
      Five made-up days, eight times over, played from one event to the next.
      Readings come faster than the Mac can take them, which is what kept films
      waiting for days, with a film every six hours and short checks all through
      it. "Not for ever" is held to a number for every job: the four hours after
      which it goes before readings, plus the work that stood in line when it
      came, plus a turn for each long job among it. Without the last two terms
      no rule could keep it, since somebody has to wait for a Mac that is busy.
    */
    const T0 = 1.8e12, base = { reading: 5e11, film: 0 };
    const play = (rule, seed) => {
      let r = seed;
      const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647;
      const arrivals = [];
      const every = (gap, sec, more) => {
        for (let at = rnd() * gap; at < 5 * 86400; at += gap * (0.5 + rnd())) arrivals.push({ at: Math.round(at), sec: Math.round(sec * (0.5 + rnd())), priority: 'film', short: false, resuming: false, turns: true, ...more });
      };
      every(1500, 1500, { priority: 'reading' });
      every(6 * 3600, 2400, {});
      every(1200, 150, { short: true });
      arrivals.sort((x, y) => x.at - y.at).forEach((j, i) => { j.pid = i + 1; j.enqueuedMs = T0 + j.at * 1000; });
      const out = { late: 0, jobs: arrivals.length, film: 0, turn: 0 };
      let now = 0, used = 0, next = 0, waiting = [], running = 0;
      while (next < arrivals.length || waiting.length) {
        if (!waiting.length) now = Math.max(now, arrivals[next].at);
        for (; next < arrivals.length && arrivals[next].at <= now; next++) {
          const j = arrivals[next];
          const ahead = waiting.reduce((sum, w) => sum + w.sec + (w.short ? 0 : TURN_SEC + SHORT_MAX_SEC), Math.max(0, running - j.at));
          j.limit = AGED_SEC + ahead + 2250 + 2 * (TURN_SEC + SHORT_MAX_SEC);
          waiting.push(j);
        }
        for (const w of waiting) w.waitedSec = now - w.at;
        const name = (w) => (rule ? nameNow(w, { queue: waiting, usedSec: used, baseLead: base[w.priority] }) : String(w.enqueuedMs - base[w.priority]).padStart(15, '0'));
        let first = null, firstName = '~';
        for (const w of waiting) { const n = name(w); if (n < firstName) { first = w; firstName = n; } }
        if (first.waitedSec > first.limit) out.late++;
        if (!first.short) { used = 0; out.film = Math.max(out.film, first.priority === 'film' ? first.waitedSec / 3600 : 0); }
        else if (passes(first, waiting)) { used += first.sec; out.turn = Math.max(out.turn, used / 60); }
        waiting = waiting.filter((w) => w !== first);
        running = now + first.sec;
        now = running;
      }
      return out;
    };
    const sum = (rule) => [1, 2, 3, 4, 5, 6, 7, 8].map((s) => play(rule, s * 7919)).reduce((a, b) => ({ late: a.late + b.late, jobs: a.jobs + b.jobs, film: Math.max(a.film, b.film), turn: Math.max(a.turn, b.turn) }));
    const now = sum(true), was = sum(false);
    ok(now.late === 0, 'a Mac asked for more than it can do: every job starts within its limit', `${now.late} of ${now.jobs} late, longest film wait ${now.film.toFixed(1)} h`);
    ok(was.late > 0, 'control: by the old rule some do not', `${was.late} of ${was.jobs} late, longest film wait ${was.film.toFixed(1)} h`);
    ok(now.turn > TURN_SEC / 60 && now.turn <= (TURN_SEC + SHORT_MAX_SEC) / 60, 'and no turn is longer than its limit and one short job', `longest ${now.turn.toFixed(1)} min`);
  }

  // ── Real jobs. Each case has a line of its own, so they run side by side. ──
  const cases = [
    async () => {
      const l = line('turns');
      await l.holder('L1', [1200]);
      await l.waiter('L2', [50]);
      await l.waiter('L3', [50], { copy: OLD });
      const asked = Date.now();
      await l.waiter('S1', [50], short);
      await l.waiter('S2', [50], short);
      const codes = await l.all();
      const e = l.events();
      ok(l.order() === 'L1 S1 S2 L2 L3', 'short jobs go between two long ones, in the order they came, past an old copy\'s waiter too', l.order());
      ok(e[0].who === 'L1' && e[1].who === 'L1' && e[1].what === 'off' && l.clashes() === 0 && codes.every((c) => c === 0), 'and the job that was running ran to its end first');
      const log = l.log();
      const shape = /^\d{4}-\d\d-\d\dT[\d:.]+Z \| waited [\d.]+s \| held [\d.]+s \| (film|short) \| ok \| (L1|L2|S1|S2)$/;
      const old = /^\S+ \| waited - \| held [\d.]+s \| film \| ended \(an older copy or a lock made by hand\) \| L3$/;
      ok(log.filter((x) => shape.test(x)).length === 4 && log.every((x) => shape.test(x) || old.test(x)), 'the log has one plain line for each hold', log.map((x) => x.split(' | ').slice(1).join(', ')).join(' / '));
      const s1 = log.find((x) => x.endsWith('| S1')) ?? '', w = Number(/waited ([\d.]+)s/.exec(s1)?.[1]), l1 = log.find((x) => x.endsWith('| L1')) ?? '', h1 = Number(/held ([\d.]+)s/.exec(l1)?.[1]);
      const really = (e.find((x) => x.who === 'S1').ms - asked) / 1000;
      ok(h1 >= 1.2 && h1 < 2.5 && w > 0.4 && w <= really && w > really - 0.5, 'with the seconds each waited and held', `S1 waited ${w} s by the log, ${really.toFixed(2)} s by the clock`);
      ok(l.left().length === 0, 'nothing is left behind', l.left().join(' '));
    },
    async () => {
      // A lock's start is written in whole seconds, so a running job may read as
      // a second older than it is: nothing beside ten minutes, but the made-up
      // turn has to be longer than one short job and that second.
      const l = line('limit', { CG_TURN_SEC: '3.4' });
      await l.holder('L1', [1500]);
      await l.waiter('L2', [50]);
      for (const s of ['S1', 'S2', 'S3', 'S4']) await l.waiter(s, [s < 'S3' ? 1800 : 50], short);
      await l.all();
      ok(l.order() === 'L1 S1 S2 L2 S3 S4' && l.clashes() === 0, 'a turn ends at its limit: the long job goes, then the short ones left', l.order());
    },
    async () => {
      const l = line('classes');
      await l.holder('L1', [1500]);
      await l.waiter('F', [50]);
      await l.waiter('R', [50], { copy: OLD, flags: ['--priority', 'reading'] });
      await l.waiter('S', [50], short);
      await l.waiter('SHOW', [50], { flags: ['--priority', 'show'] });
      await l.all();
      ok(l.order() === 'L1 SHOW S R F' && l.clashes() === 0, 'the show goes before a short job, a short job before a reading, a reading before a film', l.order());
    },
    async () => {
      for (const [aged, want, what] of [['1', 'L1 F R1 R2', 'a film that has waited its limit goes before readings'], ['3600', 'L1 R1 R2 F', 'control: before its limit it does not']]) {
        const l = line(`aged${aged}`, { CG_AGED_SEC: aged });
        await l.holder('L1', [3000]);
        await l.waiter('F', [50]);
        await l.waiter('R1', [50], { flags: ['--priority', 'reading'] });
        await l.waiter('R2', [50], { flags: ['--priority', 'reading'] });
        await l.all();
        ok(l.order() === want && l.clashes() === 0, what, l.order());
      }
    },
    async () => {
      // The turn given away is longer than the time limit the job has left.
      const l = line('offer', { CG_TURN_SEC: '0.5' });
      const h = await l.holder('L1', [1200, 'offer', 600], { flags: ['--timeout', '4'] });
      await l.waiter('L2', [50]);
      await l.waiter('R', [50], { flags: ['--priority', 'reading'] });
      await l.waiter('S1', [3500], short);
      await until(() => l.events().filter((x) => x.who === 'L1' && x.what === 'on').length === 2);
      const left = Number(/^timeout: (\d+)$/m.exec(l.text('film.lock'))?.[1]);
      const code = await h.done;
      await l.all();
      const e = l.events(), wall = (e.filter((x) => x.who === 'L1').at(-1).ms - e[0].ms) / 1000;
      ok(l.order() === 'L1 S1 L1 R L2' && l.clashes() === 0, 'a long job that offers a turn gets the Mac back before a reading and the next film', l.order());
      ok(left >= 1 && left < 4, 'the lock it takes again runs out when its own limit does', `timeout: ${left} of 4`);
      ok(code === 0 && wall > 4, 'and the time it gave away is not taken from its own limit', `exit ${code}, ${wall.toFixed(1)} s from start to end on a limit of 4`);
      ok(l.log().some((x) => /\| offered a turn \| L1$/.test(x)) && l.log().filter((x) => x.endsWith('| L1')).length === 2, 'and both its holds are in the log');
    },
    async () => {
      const l = line('alone', { CG_TURN_SEC: '0.1' });
      await l.holder('L1', [400, 'offer', 100]);
      await l.waiter('L2', [50]);
      await l.all();
      ok(l.order() === 'L1 L1 L2' && l.log().filter((x) => x.endsWith('| L1')).length === 1, 'an offer with only long jobs waiting keeps the Mac', l.order());
      const n = line('early', { CG_TURN_SEC: '3600' });
      await n.holder('L1', [900, 'offer', 100]);
      await n.waiter('S1', [50], short);
      await n.all();
      ok(n.order() === 'L1 L1 S1', 'and so does one made before a turn\'s length of work', n.order());
      const s = line('showoffer', { CG_TURN_SEC: '0.1' });
      await s.holder('SHOW', [900, 'offer', 100], { flags: ['--priority', 'show'] });
      await s.waiter('S1', [50], short);
      await s.all();
      ok(s.order() === 'SHOW SHOW S1', 'and one made by a show job, which goes before everybody', s.order());
    },
    async () => {
      // The way back into the line fails: the folder is not a folder any more.
      const l = line('lost', { CG_TURN_SEC: '0.2' });
      const h = await l.holder('L1', [900, 'offer', 5000]);
      const s = await l.waiter('S1', [1200], short);
      await until(() => l.events().some((e) => e.who === 'S1'));
      renameSync(join(l.dir, 'film.queue'), join(l.dir, 'film.queue-away'));
      writeFileSync(join(l.dir, 'film.queue'), '');
      const code = await h.done;
      await s.done;
      ok(code === 1 && l.order() === 'L1 S1' && l.clashes() === 0, 'a job that cannot get the Mac back is stopped, and never told it has it', `exit ${code}, ${l.order()}`);
    },
    async () => {
      // A harness that takes the lock itself, and does not end when signalled.
      const l = line('signalled');
      await l.holder('L1', [1500]);
      const w = spawn(process.execPath, ['--input-type=module', '-e', `
        import { acquireFilmLock } from ${JSON.stringify(NEW)};
        process.on('SIGHUP', () => {});
        const alive = setInterval(() => {}, 1000);
        await acquireFilmLock({ label: 'W' }).then(() => console.log('has the lock'), (e) => console.log('refused', e.code));
        clearInterval(alive);
      `], { env: l.env, stdio: ['ignore', 'pipe', 'inherit'] });
      let out = '';
      w.stdout.on('data', (d) => { out += d; });
      const done = new Promise((r) => w.on('close', r));
      await until(() => l.tickets().some((t) => t.endsWith(`-${w.pid}.json`)));
      w.kill('SIGHUP');
      await done;
      await l.all();
      ok(out.trim() === 'refused MACLOCK_STOPPED', 'a waiter that is signalled is not told it has the lock', out.trim());
    },
    async () => {
      const l = line('oldlong', { CG_TURN_SEC: '1.2' });
      await l.holder('L1', [1200]);
      await l.waiter('O2', [1300], { copy: OLD });
      await l.waiter('L3', [50]);
      await l.waiter('S1', [1500], short);
      await l.waiter('S2', [50], short);
      await l.all();
      ok(l.order() === 'L1 S1 O2 S2 L3' && l.clashes() === 0, 'an older copy\'s long job ends one turn and begins the next', l.order());
      const o = l.log().filter((x) => x.endsWith('| O2'));
      const held = Number(/^\S+ \| waited - \| held ([\d.]+)s \| film \| ended \(an older copy or a lock made by hand\) \| O2$/.exec(o[0])?.[1]);
      ok(o.length === 1 && held > 0.8 && held < 3.5, 'and its hold is written down by the next to take the lock', o[0]?.split(' | ').slice(1).join(', '));
    },
    async () => {
      const l = line('deadshort', { CG_TURN_SEC: '1.2' });
      await l.holder('L1', [1200]);
      await l.waiter('L2', [50]);
      const s = await l.waiter('S1', [60000], short);
      await l.waiter('S2', [50], short);
      await until(() => l.events().some((e) => e.who === 'S1'));
      await sleep(1500);
      killed(l, s);
      await l.all();
      ok(l.order() === 'L1 S1 L2 S2', 'the time of a short job that died counts against the turn', l.order());
      const n = line('loneshort');
      await n.holder('L1', [1200]);
      await n.waiter('L2', [50]);
      await n.waiter('S1', [50], { ...short, copy: LONE });
      await n.waiter('S2', [50], short);
      await n.all();
      ok(n.order() === 'L1 S2 L2 S1', 'a short job from a copy that cannot move its ticket keeps nobody else from the turn', n.order());
    },
    async () => {
      const l = line('killed', { CG_TURN_SEC: '0.2' });
      const h = await l.holder('L1', [1000, 'offer', 5000]);
      await l.waiter('S1', [1200], short);
      await l.waiter('L2', [50]);
      await until(() => l.events().some((e) => e.who === 'S1'));
      h.child.kill('SIGKILL');
      await l.all();
      await until(() => l.events().some((e) => e.what === 'stopped'));
      ok(l.order() === 'L1 S1 L2' && l.clashes() === 0 && l.events().some((e) => e.what === 'stopped' && e.who === 'L1'), 'a job killed while its turn is given away does not come back, and the line goes on', l.order());
      const d = line('died');
      const g = await d.holder('L1', [60000]);
      await d.waiter('L2', [50]);
      const kids = killed(d, g);
      await d.all();
      ok(kids === 1 && d.order() === 'L1 L2' && d.log().some((x) => /\| died \(held until it was noticed\) \| L1$/.test(x)), 'a job killed with the lock is written down as having died', d.log().map((x) => x.split(' | ').slice(4).join(', ')).join(' / '));
    },
    async () => {
      const l = line('stop', { CG_SHORT_MAX_SEC: '1.5' });
      const s = await l.holder('S1', [20000], short);
      const code = await s.done;
      const t = (Date.now() - l.events()[0].ms) / 1000;
      ok(code === 124 && t < 8 && l.log().some((x) => /\| short \| stopped at 1\.5s \| S1$/.test(x)), 'a short job is stopped at the limit it promised', `exit ${code} after ${t.toFixed(1)} s`);
      const run = (copy, ...flags) => spawnSync(process.execPath, [copy, 'run', '--label', 'x', ...flags, '--', process.execPath, '-e', 'console.log("ran")'], { env: line(`one${flags.length}${copy === LONE}`).env, encoding: 'utf8' });
      const long = run(NEW, '--short', '--timeout', '301');
      ok(long.status === 2 && !long.stdout.includes('ran'), 'one that asks for longer is refused before it starts', long.stderr.trim());
      const lone = run(LONE, '--short');
      ok(lone.status === 0 && lone.stdout.includes('ran') && /no macturns\.mjs/.test(lone.stderr), 'a copy without its neighbour still runs the job, and says it waits its place');
    },
    async () => {
      const l = line('private');
      const user = basename(homedir());
      const label = `${user} film (${homedir()}/films) /Users/someone/x some.one@example.com`;
      const h = l.start(label.replace(/\s/g, '_'), [10]);
      await h.done;
      const line1 = l.log()[0] ?? '';
      ok(line1.includes('film') && !line1.includes(homedir()) && !line1.includes('someone') && !line1.includes('@') && (user.length <= 2 || !line1.includes(user)) && !line1.includes('job.mjs'), 'no home folder, account name, email address or command reaches the log', line1.split(' | ').at(-1));
      ok(cleanLabel('film sixty') === 'film sixty', 'and a plain label is written as it is');
      const w = line('left');
      await w.holder('L1', [1200]);
      const q = w.start('L2', [50], { flags: ['--max-wait', '0.3'] });
      const code = await q.done;
      await w.all();
      ok(code !== 0 && w.order() === 'L1' && w.log().filter((x) => /\| waited 0\.\d+s \| held - \| film \| .+ \| L2$/.test(x)).length === 1, 'a wait that was given up has its line too', w.log().find((x) => x.endsWith('L2'))?.split(' | ').slice(1).join(', '));
    },
  ];
  // Three at a time, not all at once: a time that is too tight on a busy machine
  // would be this check's own fault, and most of a case is waiting.
  const todo = [...cases];
  await Promise.all([0, 1, 2].map(async () => { while (todo.length) await todo.shift()(); }));

  // ── Old and new copies in one line, all at once ───────────────────────────
  {
    // First that the detector sees an overlap at all: two jobs and no lock.
    const c = line('control');
    const bare = ['A', 'B'].map((n) => new Promise((r) => spawn(process.execPath, [JOB, c.dir, n, '900'], { stdio: 'ignore' }).on('exit', r)));
    await Promise.all(bare);
    ok(c.clashes() === 1, 'control: two jobs without the lock are seen to overlap');

    const l = line('storm', { CG_TURN_SEC: '0.4', CG_AGED_SEC: '3' });
    let r = 20261226;
    const rnd = (n) => (r = (r * 48271) % 2147483647) % n;
    for (let i = 0; i < 28; i++) {
      const kind = i % 4;
      const cls = ['film', 'reading', 'film', 'show'][rnd(4)];
      if (kind === 0) l.start(`new${i}`, [60 + rnd(120), 'offer', 60, 'offer', 40], { flags: ['--priority', cls] });
      else if (kind === 1) l.start(`short${i}`, [40 + rnd(120)], short);
      else l.start(`old${i}`, [40 + rnd(160)], { copy: OLD, flags: ['--priority', cls] });
      await sleep(rnd(120));
    }
    const codes = await l.all();
    const ran = new Set(l.events().map((e) => e.who));
    ok(l.clashes() === 0, 'twenty-eight jobs from old and new copies: never two on the GPU at once', `${l.events().filter((e) => e.what === 'on').length} pieces of work, ${l.clashes()} overlaps`);
    ok(ran.size === 28 && codes.every((c) => c === 0) && l.left().length === 0, 'every one of them ran, and nothing is left behind', `${ran.size} ran, exits ${[...new Set(codes)].join(' ')}`);
    const log = l.log();
    const given = log.filter((x) => x.includes('offered a turn')).length;
    ok(given > 0, 'with turns given away among them', `${given} given`);
    ok(l.jobs.filter((j) => !j.label.startsWith('old')).every((j) => log.filter((x) => x.endsWith(`| ${j.label}`) && !x.includes('offered a turn')).length === 1), 'and each new copy\'s job has its one ending in the log', `${log.length} lines, ${log.filter((x) => x.includes('older copy')).length} of 14 old holds seen`);
  }
} finally {
  rmSync(root, { recursive: true, force: true });
}
console.log(`\n${pass}/${pass + fail} checks passed`);
process.exit(fail ? 1 : 0);
