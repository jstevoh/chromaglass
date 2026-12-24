// The films in line take a turn between two deploy shards (PLAN.md 19ak-75).
//
// What was reported: filming on the owner's MacBook Pro stood still for hours
// while Latest was updated. What was read there on 2026-12-23: the film lock
// was free, thirteen jobs (about 48 films, a minute or two each) waited, and
// from 18:53 on the deploy's Mac parts ran back to back but for one gap of
// thirteen minutes. maclock.mjs lets nothing begin while a shard's mark is up
// or for the two minutes after it (macdeploy.mjs, GRACE_S), and the next shard
// starts within seconds, so a waiting film never saw a free Mac.
//
// So a shard's first step (macbusy.sh) asks here before it takes the Mac. With
// `--ask` this says whether the line has something to let in; with `--hold` it
// watches the line while the shard's mark is down, and returns when the turn is
// over. The turn ends when the line is empty, when its time is up, when nobody
// takes the free lock for IDLE_S (a waiter that hangs must not cost the checks
// their turn), or as soon as the next in line is long. The film running then
// goes on: macbusy.sh waits for it, as it does for any film.
//
// Why a long job ends it: a soak runs for hours, the shard waits ninety
// minutes for what holds the lock and then fails without running its checks, and the
// line is strictly first come, first served, so a soak cannot be stepped over.
// It begins when the Mac is free of deploys, as it did before. A soak says how
// long it is on its own command line (`--minutes 20`), and one that fits the
// shard's wait is let in like a film.
//
//   node scripts/filmturn.mjs --ask  <seconds> [own mark's file]   exit 0: open a turn
//   node scripts/filmturn.mjs --hold <seconds> [own mark's file]   returns when it is over
//   node scripts/filmturn.mjs --selftest

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { filmLockStatus } from './maclock.mjs';
import { holder } from './macdeploy.mjs';

/** Longest job a turn lets in, minutes: well under macbusy.sh's FILM_WAIT (90). */
export const LONG_MIN = 25;
/** How long the lock may stand free with a film in line before the turn is given back. */
export const IDLE_S = 30;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Is this waiting job too long for a shard to wait out? */
export function isLong({ label = '', cmd = '' }) {
  const text = `${label} ${cmd}`;
  if (!/soak|halfhour/i.test(text)) return false;
  const m = /--minutes[= ](\d+(?:\.\d+)?)/.exec(cmd);
  return !(m && Number(m[1]) <= LONG_MIN);
}

/**
 * Why the films' turn is over (or should not begin), or null while it goes on.
 * `other` is another runner's mark holding this Mac: maclock would let no film
 * begin whatever this shard does.
 */
export function over({ lock, queue }, { elapsed, turn, idle = 0, other = null }) {
  if (elapsed >= turn) return `the turn's ${Math.round(turn / 60)} minutes are up`;
  if (other) return `another runner (${other.runner}) holds the Mac`;
  if (!queue.length) return 'nothing is in line';
  if (isLong(queue[0])) return `the next in line is long (${queue[0].label})`;
  if (!(lock && !lock.stale) && idle >= IDLE_S) return `nobody took the free film lock in ${IDLE_S}s`;
  return null;
}

async function hold(turn, own) {
  const t0 = Date.now();
  let freeSince = t0, last = null;
  for (;;) {
    const s = filmLockStatus();
    const held = s.lock && !s.lock.stale;
    if (held) freeSince = Date.now();
    if (held && s.lock.line1 !== last) { last = s.lock.line1; console.log(`the films' turn: ${last}; ${s.queue.length} more in line`); }
    const why = over(s, { elapsed: (Date.now() - t0) / 1000, turn, idle: (Date.now() - freeSince) / 1000, other: holder(undefined, undefined, own) });
    if (why) { console.log(`the films' turn is over after ${Math.round((Date.now() - t0) / 1000)}s: ${why}`); return; }
    await sleep(500);
  }
}

async function selftest() {
  let pass = 0, fail = 0;
  const ok = (cond, what) => { if (cond) pass++; else fail++; console.log(`${cond ? ' ok  ' : ' FAIL'} ${what}`); };
  const film = { label: 'appfilm.mjs (looks filmed in the native app)', cmd: 'node scripts/appfilm.mjs --only roy--1' };
  const soak = { label: 'nativesoak.mjs (the native app, 3 h with the stream)', cmd: 'node scripts/nativesoak.mjs' };
  const now = { elapsed: 0, turn: 900 };
  ok(!isLong(film) && isLong(soak) && !isLong({ ...soak, cmd: `${soak.cmd} --minutes 20` }) && isLong({ ...soak, cmd: `${soak.cmd} --minutes 180` }), 'a film is short, a soak is long, and one of 20 minutes by its own command line is not');
  ok(over({ lock: null, queue: [film] }, now) === null, 'a film in line opens a turn');
  ok(/nothing/.test(over({ lock: null, queue: [] }, now)), 'an empty line does not: the shard goes on at once');
  ok(/long/.test(over({ lock: { stale: false }, queue: [soak] }, now)), 'a soak next in line ends it while the film before it still runs');
  ok(/up/.test(over({ lock: { stale: false }, queue: [film] }, { ...now, elapsed: 900 })), 'it ends when its time is up, however many wait');
  ok(/another/.test(over({ lock: null, queue: [film] }, { ...now, other: { runner: 'b' } })), 'another runner holding the Mac: no turn');
  ok(/nobody/.test(over({ lock: null, queue: [film] }, { ...now, idle: IDLE_S })) && over({ lock: { stale: false }, queue: [film] }, { ...now, idle: IDLE_S }) === null, 'a free lock nobody takes gives the turn back; a held one does not');

  // The waits have to fit the bounds the runner puts on them, or it cancels a
  // shard that was only waiting its turn. Read from the files themselves.
  const sh = readFileSync(join(import.meta.dirname, 'macbusy.sh'), 'utf8');
  const yml = readFileSync(join(import.meta.dirname, '..', '.github', 'workflows', 'checks.yml'), 'utf8');
  const secs = (name) => Number(new RegExp(`${name}:-(\\d+)`).exec(sh)?.[1]);
  const need = (secs('CG_MACBUSY_FILM_TURN') + secs('CG_MACBUSY_FILM_WAIT') + 120) / 60;
  const step = Number(/The owner's Mac is free of other work\n[^\n]*\n\s*timeout-minutes: (\d+)/.exec(yml)?.[1]);
  const job = Number(/matrix\.shard\)\) && (\d+) \|\| 25 \}\}/.exec(yml)?.[1]);
  ok(need <= step && step + 25 <= job && LONG_MIN * 60 < secs('CG_MACBUSY_FILM_WAIT'), `a turn, the longest wait and the last look (${need} min) fit the step (${step}), and the checks after it the job (${job})`);

  // End to end: a shard's first step as the runner runs it, seconds after the
  // shard before it ended, with two films and then a soak in line.
  const here = import.meta.dirname;
  const run = async (turn) => {
    const root = mkdtempSync(join(tmpdir(), 'filmturn-'));
    const marks = join(root, 'marks'), log = join(root, 'ran.txt'), lock = join(root, 'film.lock');
    mkdirSync(marks);
    const markFile = join(marks, 'deploy-selftest.json');
    const t = Math.floor(Date.now() / 1000);
    writeFileSync(markFile, JSON.stringify({ runner: 'selftest', shard: 'open', run: '1', worker: null, began: t - 60, ended: t, gaveUp: false }));
    const env = { ...process.env, CG_FILM_LOCK: lock, MAC_DEPLOY_MARKS: marks, CG_DISK_PRUNE: '0', CG_FILM_LOCK_POLL_MS: '50', RUNNER_TEMP: root };
    for (const k of ['GITHUB_ACTIONS', 'RUNNER_NAME', 'CG_FILM_LOCK_HELD']) delete env[k];
    const kids = [];
    try {
      for (const [i, label] of ['film A', 'film B', 'a soak'].entries()) {
        kids.push(spawn(process.execPath, [join(here, 'maclock.mjs'), 'run', '--label', label, '--', process.execPath, '-e', `require('fs').appendFileSync(${JSON.stringify(log)}, ${JSON.stringify(label)} + '\\n'); setTimeout(() => {}, 1500)`], { env, stdio: 'ignore' }));
        for (let n = 0; n < 200 && (existsSync(join(root, 'film.queue')) ? readdirSync(join(root, 'film.queue')).filter((f) => /^\d/.test(f)).length : 0) <= i; n++) await sleep(50);
      }
      const early = existsSync(log);
      const step = spawn('bash', [join(here, 'macbusy.sh'), '20'], { env: { ...env, GITHUB_ACTIONS: 'true', RUNNER_NAME: 'selftest', SHARD: 'show', CG_MACBUSY_POLL: '1', CG_MACBUSY_FILM_TURN: String(turn) } });
      let out = '';
      step.stdout.on('data', (d) => { out += d; }); step.stderr.on('data', (d) => { out += d; });
      const code = await new Promise((r) => step.on('exit', r));
      await sleep(400);
      return { early, code, out, ran: existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : [], mark: JSON.parse(readFileSync(markFile, 'utf8')), locked: existsSync(lock) };
    } finally {
      for (const k of kids) k.kill('SIGTERM');
      await sleep(200);
      rmSync(root, { recursive: true, force: true });
    }
  };
  const a = await run(60);
  ok(!a.early && a.ran.join() === 'film A,film B', `between two shards both films run, in order, and the soak after them does not (ran: ${a.ran.join(', ') || 'none'})`);
  ok(a.code === 0 && !a.locked && a.mark.shard === 'show' && a.mark.ended === null && !a.mark.gaveUp, `then the shard has the Mac, marked its own, with no film running (exit ${a.code})`);
  if (a.code !== 0) console.log(a.out);
  const c = await run(0);
  ok(c.code === 0 && c.ran.length === 0, `control: with no turn, as before, neither film begins (ran: ${c.ran.join(', ') || 'none'}, exit ${c.code})`);
  console.log(`${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [mode, secs, own = null] = process.argv.slice(2);
  const turn = Number(secs) || 0;
  if (mode === '--selftest') await selftest();
  else if (mode === '--ask') {
    const why = over(filmLockStatus(), { elapsed: 0, turn, other: holder(undefined, undefined, own) });
    console.log(why ? `no turn for films now: ${why}` : 'films are in line: they go first');
    process.exit(why ? 1 : 0);
  } else if (mode === '--hold') await hold(turn, own);
  else { console.error('usage: filmturn.mjs --ask|--hold <seconds> [own mark] | --selftest'); process.exit(2); }
}
