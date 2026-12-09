#!/usr/bin/env node
/**
 * reelreader's test parts on the owner's Mac wait for a film, and then say
 * they run, so the films and timed checks wait for them (PLAN 47p-7c-2h).
 *
 * What was measured: on 2026-12-06 every timed run of Classic on the Air
 * (`npm run framecost`, eight pinned runs and an A/B set) had reelreader's
 * three Actions runners beside it (`~/actions-runner-reelreader`, -2, -3):
 * three cores of node and an ffmpeg a part, on a fanless Mac whose GPU
 * Classic at 384² already asks 93-97% of. With the runners idle the same
 * look held 384² with no missed refresh (GPU about 80%); with them at work
 * it missed 600 to 1160 refreshes a minute. Those runs read the runners,
 * not the look. The films take `maclock` (scripts/maclock.mjs, one film at a
 * time) and ChromaGlass's own deploy shards mark the Mac while they run
 * (scripts/macdeploy.mjs, PLAN 19ah-9a), but reelreader's runners did
 * neither: they took a part whenever GitHub sent one.
 *
 * reelreader's job-started hook runs the host's own hold,
 * `~/.reelreader-runner/hold.sh`, after it takes a job (reelreader R-7d,
 * its docs/mac-runner.md "Sharing the Mac"); this is what the Air puts
 * there. reelreader knows nothing of ChromaGlass; ChromaGlass's lock and
 * marks stay here.
 *
 * What a part does, at the hook:
 *
 *   1. Wait while a film holds the lock (a live, unexpired holder, as
 *      `maclock status` judges it) or waits in `maclock`'s queue (`maclock
 *      status` `queue`, live pids only). Neither a running film nor an
 *      already queued film has a part start ahead of it (PLAN 47p-7c-2h-3:
 *      on 12-07 a part started twice in the gap between queued films,
 *      making timing runs wait 41 and 43 min).
 *   2. Write a mark in ~/.chromaglass-runner/deploy-<runner>.json, the shape
 *      macbusy.sh writes for a deploy shard, with `kind: "reelreader"` and the
 *      job's Runner.Worker as its worker. `macdeploy.holder()` reads it, so
 *      `maclock`'s head waiter waits before it takes the lock and every
 *      harness waits at its browser launch (`launchChromium`), as they do for
 *      a deploy. The mark holds while that worker lives and no longer: GitHub
 *      starts a new worker for every job, and it exits when the job ends,
 *      cancelled or not. So no job-completed hook is needed, and none is
 *      installed (it would need the runners restarted to read a new .env).
 *      REELREADER_LONGEST_S (3 h, macdeploy.mjs) caps a mark with a live
 *      worker (e.g. a part paused across sleep that resumes on wake);
 *      LONGEST_S (30 min) caps one with no worker recorded; a part normally
 *      takes three to fourteen minutes on AC.
 *   3. Settle (three seconds), then look at the lock and queue again. A
 *      film's `maclock` checks for a mark once before it takes the lock and
 *      once after, and gives the lock back if a mark came in between; a film
 *      that passed its second look (holding the lock) or was already in
 *      `maclock`'s queue just before the mark was written keeps the Mac, and
 *      this sees that lock or live queue entry still there after the settle.
 *      Then the part takes its mark away and waits again (1). Without this
 *      the two would wait on each other: the film, holding the lock or
 *      waiting in the queue behind the new mark, and the part for the film.
 *
 * Why wait in the hook and not cancel the part: a cancelled Mac part reads
 * red on reelreader's pull request, and GitHub sends the next one to the same
 * Mac. Why a cap on the wait (two hours, RUNNERHOLD_MAX_WAIT): a lock past
 * its own timeout is stale and not waited for, but a film can hold the lock
 * legitimately for a long run; past the cap the part goes on, marked, and
 * says so in its log. A hold that fails is a warning in reelreader's hook
 * and the job goes on.
 *
 *   bash -c 'node scripts/runnerhold.mjs --install'   (at the Air, once; again after a change)
 *   node scripts/runnerhold.mjs --selftest
 *
 * --install copies this file, maclock.mjs and macdeploy.mjs into
 * ~/.chromaglass-runner/hold/ (outside every runner's folder and every
 * checkout, as the hooks are), writes ~/.reelreader-runner/hold.sh to run
 * it, and puts macdeploy.mjs beside ~/cg-scratch/bin/maclock.mjs, so the
 * sessions' own copy of the lock waits for a mark before it takes the lock
 * (without it, that copy skips the check, and a film waits only at its
 * browser launch, holding the lock meanwhile).
 */
import { spawn, spawnSync } from 'node:child_process';
import {
  chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync,
  unlinkSync, writeFileSync,
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const { filmLockStatus } = await import(join(HERE, 'maclock.mjs'));
const macdeploy = await import(join(HERE, 'macdeploy.mjs'));

export const SETTLE_S = Number(process.env.RUNNERHOLD_SETTLE ?? 3);
export const MAX_WAIT_S = Number(process.env.RUNNERHOLD_MAX_WAIT ?? 7200);
const POLL_MS = Number(process.env.RUNNERHOLD_POLL_MS ?? 5000);

const marksDir = () => process.env.MAC_DEPLOY_MARKS || join(homedir(), '.chromaglass-runner');
const safe = (s) => String(s).replace(/[^A-Za-z0-9_-]/g, '_');
export const markPath = (runner) => join(marksDir(), `deploy-${safe(runner)}.json`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function activeLock(s) {
  const l = s?.lock;
  return l && !l.stale && l.alive !== false ? l : null;
}

/** Does a film hold the lock now: a lock that is not stale and whose holder is not known dead. */
export function filmHolds() {
  return activeLock(filmLockStatus());
}

/** Does a film hold the lock or wait in maclock's queue now? */
function filmBusy() {
  const s = filmLockStatus();
  const lock = activeLock(s);
  const queue = Array.isArray(s?.queue) ? s.queue : [];
  return lock || queue.length ? { lock, queue } : null;
}

/** The job's Runner.Worker among this process's ancestors (as macbusy.sh's workerpid finds it), or null. */
export function workerPid(pid = process.pid) {
  let p = pid;
  for (let i = 0; i < 64 && p > 1; i++) {
    const r = spawnSync('ps', ['-o', 'ppid=,command=', '-p', String(p)], { encoding: 'utf8' });
    const line = (r.stdout || '').trim();
    if (!line) return null;
    const m = line.match(/^(\d+)\s+(.*)$/);
    if (!m) return null;
    if (/Runner\.Worker/.test(m[2])) return p;
    p = Number(m[1]);
  }
  return null;
}

function writeMark(runner, worker) {
  mkdirSync(marksDir(), { recursive: true });
  const f = markPath(runner);
  const m = {
    runner, kind: 'reelreader', shard: process.env.GITHUB_JOB || 'test', run: process.env.GITHUB_RUN_ID || '',
    worker, began: Math.floor(Date.now() / 1000), ended: null, gaveUp: false,
  };
  writeFileSync(`${f}.tmp`, `${JSON.stringify(m)}\n`);
  renameSync(`${f}.tmp`, f);
  return m;
}

/**
 * Steps 1-3 above. `say` takes the log lines (the job's "Set up runner"
 * step shows them). Returns what happened, for the self-test.
 */
export async function hold({ runner, worker, say = console.log, maxWait = MAX_WAIT_S, settle = SETTLE_S, poll = POLL_MS } = {}) {
  const t0 = Date.now();
  let waited = false, withdrawn = 0, said = 0;
  for (;;) {
    const over = (Date.now() - t0) / 1000 >= maxWait;
    const busy = over ? null : filmBusy();
    if (busy) {
      waited = true;
      if (Date.now() - said >= 60e3) {
        if (busy.lock) {
          say(`a film holds the owner's Mac (${busy.lock.label || busy.lock.line1 || 'film.lock'}, ${Math.round(busy.lock.ageSec ?? 0)}s); this part waits for it, so neither times the other (ChromaGlass PLAN 47p-7c-2h)`);
        } else {
          const [q] = busy.queue;
          say(`a film is queued in maclock (${q.label || `pid ${q.pid}`}, ${Math.round(q.waitedSec ?? 0)}s; ${busy.queue.length} queued); this part waits for it, so neither starts ahead of it (ChromaGlass PLAN 47p-7c-2h-3)`);
        }
        said = Date.now();
      }
      await sleep(poll);
      continue;
    }
    if (over) say(`waited ${Math.round((Date.now() - t0) / 1000)}s, the cap; the part goes on beside the film`);
    const mark = writeMark(runner, worker);
    if (over) return { waited, withdrawn, over, mark };
    await sleep(settle * 1000);
    if (filmBusy()) {
      // A film took the lock (or entered maclock's queue) past its last look for a mark: it keeps the Mac.
      try { unlinkSync(markPath(runner)); } catch { /* already gone */ }
      withdrawn++;
      continue;
    }
    say(`the owner's Mac is marked busy for this part (${markPath(runner)}, worker ${worker ?? 'unknown'}); films and timed checks wait for it`);
    return { waited, withdrawn, over: false, mark };
  }
}

async function begin() {
  const runner = process.env.RUNNER_NAME;
  if (process.env.GITHUB_ACTIONS !== 'true' || !runner) {
    console.log('runnerhold: not inside a runner job; nothing to hold');
    return;
  }
  await hold({ runner, worker: workerPid() });
}

/**
 * The node hold.sh runs. Homebrew's stable link, not this process's own
 * binary: `process.execPath` is the versioned Cellar path
 * (/opt/homebrew/Cellar/node/25.8.2/bin/node on the Air, 2026-12-07), which
 * the next `brew upgrade` deletes, and every part's hold would then fail
 * (a warning in reelreader's hook, and no part waiting for a film again).
 */
export function nodeFor(execPath = process.execPath, exists = existsSync) {
  return ['/opt/homebrew/bin/node', '/usr/local/bin/node'].find((p) => exists(p)) ?? execPath;
}

function install() {
  if (process.platform !== 'darwin') { console.error('runnerhold --install is for the owner\'s Mac'); process.exit(2); }
  const home = homedir();
  const dir = join(marksDir(), 'hold');
  mkdirSync(dir, { recursive: true });
  for (const f of ['runnerhold.mjs', 'maclock.mjs', 'macdeploy.mjs']) copyFileSync(join(HERE, f), join(dir, f));
  const rr = join(home, '.reelreader-runner');
  mkdirSync(rr, { recursive: true });
  const sh = join(rr, 'hold.sh');
  const node = nodeFor();
  writeFileSync(`${sh}.tmp`, `#!/usr/bin/env bash\n# ChromaGlass's hold for reelreader's Mac parts (chromaglass scripts/runnerhold.mjs, PLAN 47p-7c-2h).\nexec "${node}" "${join(dir, 'runnerhold.mjs')}" begin\n`);
  chmodSync(`${sh}.tmp`, 0o755);
  renameSync(`${sh}.tmp`, sh);
  const bin = join(home, 'cg-scratch', 'bin');
  if (existsSync(join(bin, 'maclock.mjs'))) copyFileSync(join(HERE, 'macdeploy.mjs'), join(bin, 'macdeploy.mjs'));
  console.log(`installed: ${sh} -> ${join(dir, 'runnerhold.mjs')}${existsSync(join(bin, 'macdeploy.mjs')) ? `; ${join(bin, 'macdeploy.mjs')}` : ''}`);
}

async function selftest() {
  let pass = 0, fail = 0;
  const ok = (cond, what) => { if (cond) pass++; else fail++; console.log(`${cond ? ' ok  ' : ' FAIL'} ${what}`); };
  const tmp = mkdtempSync(join(tmpdir(), 'runnerhold-'));
  process.env.MAC_DEPLOY_MARKS = join(tmp, 'marks');
  process.env.CG_FILM_LOCK = join(tmp, 'film.lock');
  const lock = process.env.CG_FILM_LOCK;
  const lines = [];
  const say = (s) => lines.push(s);
  const now = () => Date.now() / 1000;
  // A live process to stand for a film's holder and for a job's worker.
  const live = () => spawn(process.execPath, ['-e', 'setTimeout(()=>{}, 60000)'], { stdio: 'ignore' });
  const filmLock = (pid) => writeFileSync(lock, `framecost, started now\npid: ${pid}\nstarted: ${new Date().toISOString()}\ntimeout: 600\n`);
  const quick = { say, settle: 0.3, poll: 100 };
  const worker = live();
  try {
    // 1. Nothing holds the Mac: the mark at once, read as a holder while its worker lives.
    let t = Date.now();
    let r = await hold({ runner: 'air reelreader 1', worker: worker.pid, ...quick });
    let m = macdeploy.holder(now(), process.env.MAC_DEPLOY_MARKS);
    ok(!r.waited && Date.now() - t < 2000 && m?.kind === 'reelreader' && m?.worker === worker.pid && m?.runner === 'air reelreader 1',
      `a free Mac: marked at once, and macdeploy.holder() reads the mark (${m ? JSON.stringify(m) : 'none'})`);
    ok(existsSync(join(process.env.MAC_DEPLOY_MARKS, 'deploy-air_reelreader_1.json')), 'the mark is named for the runner, as macbusy.sh names a shard\'s');
    rmSync(process.env.MAC_DEPLOY_MARKS, { recursive: true, force: true });

    // 2. A live film holds the lock: no mark while it does; the mark once it lets go.
    const film = live();
    filmLock(film.pid);
    t = Date.now();
    let during = 'unread';
    setTimeout(() => { during = macdeploy.holder(now(), process.env.MAC_DEPLOY_MARKS); }, 600);
    setTimeout(() => { try { unlinkSync(lock); } catch {} }, 1200);
    r = await hold({ runner: 'r2', worker: worker.pid, ...quick });
    ok(r.waited && Date.now() - t >= 1200 && during === null, `a held lock: the part waited ${Date.now() - t} ms and left no mark meanwhile (${during === null ? 'none' : JSON.stringify(during)})`);
    ok(lines.some((l) => /a film holds the owner's Mac \(framecost/.test(l)), 'and said whose film it waited for');
    film.kill();

    // 3. A lock whose holder is dead is stale: not waited for.
    const gone = live(); const gonePid = gone.pid; gone.kill(); await sleep(200);
    filmLock(gonePid);
    t = Date.now();
    r = await hold({ runner: 'r3', worker: worker.pid, ...quick });
    ok(!r.waited && Date.now() - t < 2000, 'a lock whose holder is dead is not waited for');
    unlinkSync(lock);

    // 4. A film that took the lock just past its last look for a mark keeps it: the part withdraws and waits.
    rmSync(process.env.MAC_DEPLOY_MARKS, { recursive: true, force: true });
    const late = live();
    let markedThen = null;
    const watch = setInterval(() => {
      if (!existsSync(lock) && macdeploy.holder(now(), process.env.MAC_DEPLOY_MARKS) && markedThen === null) {
        markedThen = true; filmLock(late.pid); // the film's lock lands right after the mark
        setTimeout(() => { try { unlinkSync(lock); } catch {} }, 900);
      }
    }, 20);
    r = await hold({ runner: 'r4', worker: worker.pid, ...quick });
    clearInterval(watch);
    ok(r.withdrawn === 1 && macdeploy.holder(now(), process.env.MAC_DEPLOY_MARKS)?.runner === 'r4', `a film's lock that lands in the settle: the mark is taken away and written again once it goes (withdrawn ${r.withdrawn})`);
    late.kill();

    // 5. The job ends: its worker exits and the mark holds nothing (no job-completed hook needed).
    rmSync(process.env.MAC_DEPLOY_MARKS, { recursive: true, force: true });
    const w5 = live();
    await hold({ runner: 'r5', worker: w5.pid, ...quick });
    const before = macdeploy.holder(now(), process.env.MAC_DEPLOY_MARKS);
    w5.kill(); await sleep(300);
    ok(before?.runner === 'r5' && macdeploy.holder(now(), process.env.MAC_DEPLOY_MARKS) === null, 'the mark holds while the job\'s worker lives and not after it exits');

    // 6. The cap: a film past it, and the part goes on, marked, and says so.
    const long = live();
    filmLock(long.pid);
    t = Date.now();
    r = await hold({ runner: 'r6', worker: worker.pid, ...quick, maxWait: 0.5 });
    ok(r.over && Date.now() - t < 3000 && macdeploy.holder(now(), process.env.MAC_DEPLOY_MARKS) !== null && lines.some((l) => /the cap/.test(l)), 'past the cap the part goes on, marked, and says so');
    long.kill(); unlinkSync(lock);

    // 7. Outside a job: nothing is written.
    rmSync(process.env.MAC_DEPLOY_MARKS, { recursive: true, force: true });
    const out = spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'begin'], {
      encoding: 'utf8', env: { ...process.env, GITHUB_ACTIONS: '', RUNNER_NAME: '' },
    });
    ok(out.status === 0 && !existsSync(process.env.MAC_DEPLOY_MARKS), `outside a runner job it holds nothing (exit ${out.status})`);

    // 8. Inside a job, run as reelreader's hook runs it: exits 0 and marks.
    const job = spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'begin'], {
      encoding: 'utf8', env: { ...process.env, GITHUB_ACTIONS: 'true', RUNNER_NAME: 'air-reelreader-2', GITHUB_RUN_ID: '9', RUNNERHOLD_SETTLE: '0.2' },
    });
    const jm = JSON.parse(readFileSync(markPath('air-reelreader-2'), 'utf8'));
    ok(job.status === 0 && jm.kind === 'reelreader' && jm.run === '9' && typeof jm.began === 'number', `as the hook runs it: exit ${job.status}, a mark for run ${jm.run}`);
    // 9. hold.sh names Homebrew's stable node, not the versioned Cellar binary a brew upgrade removes.
    const cellar = '/opt/homebrew/Cellar/node/25.8.2/bin/node';
    ok(nodeFor(cellar, (p) => p === '/opt/homebrew/bin/node') === '/opt/homebrew/bin/node'
      && nodeFor(cellar, (p) => p === '/usr/local/bin/node') === '/usr/local/bin/node'
      && nodeFor(cellar, () => false) === cellar, 'hold.sh names the stable node link where there is one, this node where there is none');

    // 10-12. maclock's queue (PLAN 47p-7c-2h-3): a film already waiting in the
    // queue keeps its turn ahead of a part, as a film holding the lock does.
    // A ticket is the file maclock's enqueue writes (`<15 digits>-<pid>.json`).
    const qDir = join(dirname(lock), 'film.queue');
    const ticket = (pid, label) => {
      mkdirSync(qDir, { recursive: true });
      const f = join(qDir, `${String(Date.now()).padStart(15, '0')}-${pid}.json`);
      writeFileSync(f, `${JSON.stringify({ pid, label, cwd: tmp, cmd: label, enqueuedAt: new Date().toISOString() })}\n`);
      return f;
    };
    rmSync(process.env.MAC_DEPLOY_MARKS, { recursive: true, force: true });
    const queued = live();
    const tq = ticket(queued.pid, 'jitter queued');
    t = Date.now();
    during = 'unread';
    setTimeout(() => { during = macdeploy.holder(now(), process.env.MAC_DEPLOY_MARKS); }, 600);
    setTimeout(() => { try { unlinkSync(tq); } catch {} }, 1200);
    r = await hold({ runner: 'r10', worker: worker.pid, ...quick });
    ok(r.waited && Date.now() - t >= 1200 && during === null && macdeploy.holder(now(), process.env.MAC_DEPLOY_MARKS)?.runner === 'r10',
      `a live film queued in maclock (no lock): the part waited ${Date.now() - t} ms with no mark, then marked once the queue emptied`);
    ok(lines.some((l) => /a film is queued in maclock \(jitter queued/.test(l)), 'and said whose queued film it waited for');
    queued.kill();

    rmSync(process.env.MAC_DEPLOY_MARKS, { recursive: true, force: true });
    const ghost = live(); const ghostPid = ghost.pid; ghost.kill(); await sleep(200);
    const tg = ticket(ghostPid, 'gone');
    t = Date.now();
    r = await hold({ runner: 'r11', worker: worker.pid, ...quick });
    ok(!r.waited && Date.now() - t < 2000, 'a queue ticket whose film is dead is not waited for');
    try { unlinkSync(tg); } catch {}

    rmSync(process.env.MAC_DEPLOY_MARKS, { recursive: true, force: true });
    const lateQ = live();
    let tl = null;
    const watchQ = setInterval(() => {
      if (tl === null && macdeploy.holder(now(), process.env.MAC_DEPLOY_MARKS)) {
        tl = ticket(lateQ.pid, 'late queue'); // the film queues right after the mark
        setTimeout(() => { try { unlinkSync(tl); } catch {} }, 900);
      }
    }, 20);
    r = await hold({ runner: 'r12', worker: worker.pid, ...quick });
    clearInterval(watchQ);
    ok(r.withdrawn === 1 && macdeploy.holder(now(), process.env.MAC_DEPLOY_MARKS)?.runner === 'r12',
      `a film that queues in the settle: the mark is taken away and written again once the queue empties (withdrawn ${r.withdrawn})`);
    lateQ.kill();
  } finally {
    worker.kill();
    rmSync(tmp, { recursive: true, force: true });
  }
  console.log(`\n${pass}/${pass + fail} checks passed`);
  process.exit(fail ? 1 : 0);
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const a = process.argv[2];
  if (a === '--selftest') await selftest();
  else if (a === '--install') install();
  else if (a === 'begin') await begin();
  else { console.error('usage: node scripts/runnerhold.mjs <begin|--install|--selftest>'); process.exit(2); }
}
