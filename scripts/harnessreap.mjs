// A harness's server that outlived its check, found and stopped (PLAN.md 19ak-50).
//
//   import { treeOf, signalAll, leftovers, reap } from './harnessreap.mjs';
//   node scripts/harnessreap.mjs --reap [--dry]   stop CI's own leftovers in this checkout
//   node scripts/harnessreap.mjs --selftest       the rules below, held, live
//
// What was reported. On 2026-12-10 every shard the Air's runner (owner-mac,
// HARNESS_PORT_SHIFT 10000) took went red for sixteen hours on "after 600s
// something on the owner's Mac still listens on a harness's port": a
// `vite preview --port 14178 --strictPort`, which is qa.mjs's 4178 in that
// runner's block, its parent gone (ppid 1), its working folder the runner's
// own checkout, ~/actions-runner/_work/chromaglass/chromaglass. An earlier
// job on that runner had started it and nothing ever stopped it. A session's
// hand `kill` was refused by the Air's own permission check, which wants the
// owner's typed words for that, so the fix had to be in the workflow.
//
// Why it outlived its job. Every harness starts its server `detached`, its
// own process group, so that the harness can end the server and whatever it
// started with one `kill(-pid)` (qa.mjs says why: through `npx` a plain kill
// left the server holding the port). checks.mjs, in turn, runs each check in
// a group of its own and ends a check that runs past its timeout, or a shard
// that is cancelled, by signalling that group. The two groups never meet: the
// signal reaches the shell and the harness, not the server one level down in
// a group of its own, and a harness killed that way never reaches its own
// `finally` that would have stopped it. The harness dies, the server is
// handed to launchd (ppid 1), and it holds the runner's port until someone
// kills it. GitHub's runner sweeps a job's leftovers on its own Linux
// machines; on the Mac it plainly did not, and a fresh GitHub Mac never
// meets any of this, which is why only the owner's Mac was red.
//
// What this does, in two halves.
// 1. The tree, not the group. When checks.mjs ends a check (its timeout, a
//    cancel), it first reads the whole process tree under the check's shell
//    from `ps` (pid and parent, which a separate group does not change) and
//    signals every process in it as well as the group. That is caught
//    while the harness is still alive and still the server's parent; once it
//    has died the link is gone, so the tree is read before the first signal.
// 2. What is left anyway. A harness can also crash or be killed in ways no
//    tree read sees in time (the runner itself restarted, a SIGKILL from
//    outside), so the shard's first step on the Mac (scripts/macports.sh),
//    and checks.mjs after any red check in a shard, look at who listens on a
//    harness port in this runner's block and stop each one whose working
//    folder is this very checkout. That is CI's own leftover and nothing
//    else's: each runner has a checkout of its own, a session or the owner
//    by hand serves from another folder (and in the unshifted block), and a
//    runner takes one job at a time, so nothing of this job's is up yet when
//    the first step runs. A listener anywhere else is still only waited for
//    and named, as before, never killed. The working folder is read from
//    `lsof -d cwd`, the same tool macports.sh already reads ports with.
//
// Why not a free port from the OS instead, so a stale server simply does not
// matter: ports.mjs says why one fixed number per harness is kept, and a
// leftover would still hold a core's worth of memory and a GPU context.

import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Every process under `pid` (not itself), from `ps`'s pid and parent table. */
export function treeOf(pid, table = psTable()) {
  const kids = new Map();
  for (const [p, pp] of table) kids.set(pp, [...(kids.get(pp) ?? []), p]);
  const out = [];
  const todo = [...(kids.get(pid) ?? [])];
  while (todo.length) {
    const p = todo.pop();
    if (out.includes(p)) continue;
    out.push(p);
    todo.push(...(kids.get(p) ?? []));
  }
  return out;
}

export function psTable() {
  const r = spawnSync('ps', ['-A', '-o', 'pid=,ppid='], { encoding: 'utf8' });
  if (r.status !== 0) return [];
  return r.stdout.split('\n').map((l) => l.trim().split(/\s+/).map(Number)).filter((a) => a.length === 2 && a.every(Number.isFinite));
}

/** Signal each pid and, where it leads one, its group; gone is fine. */
export function signalAll(pids, sig) {
  for (const p of pids) {
    try { process.kill(-p, sig); } catch { /* not a group leader, or gone */ }
    try { process.kill(p, sig); } catch { /* gone */ }
  }
}

/** `lsof -F pn` listening sockets: [{ pid, port }]. */
export function parseListeners(text) {
  const out = [];
  let pid = null;
  for (const l of text.split('\n')) {
    if (l.startsWith('p')) pid = Number(l.slice(1));
    else if (l.startsWith('n') && pid != null) {
      const m = /:(\d+)$/.exec(l);
      if (m) out.push({ pid, port: Number(m[1]) });
    }
  }
  return out;
}

/** `lsof -a -d cwd -F pn`: Map pid → working folder. */
export function parseCwds(text) {
  const out = new Map();
  let pid = null;
  for (const l of text.split('\n')) {
    if (l.startsWith('p')) pid = Number(l.slice(1));
    else if (l.startsWith('n') && pid != null) out.set(pid, l.slice(1));
  }
  return out;
}

const real = (p) => { try { return realpathSync(p); } catch { return p; } };
const inside = (dir, root) => dir === root || dir.startsWith(root.endsWith('/') ? root : `${root}/`);

/** The listeners whose working folder is `root` or inside it, one per pid. */
export function pick(listeners, cwds, root) {
  const r = real(root);
  const seen = new Map();
  for (const { pid, port } of listeners) {
    const cwd = cwds.get(pid);
    if (cwd == null || !inside(real(cwd), r)) continue;
    if (!seen.has(pid)) seen.set(pid, { pid, ports: [], cwd });
    if (!seen.get(pid).ports.includes(port)) seen.get(pid).ports.push(port);
  }
  return [...seen.values()];
}

/** This runner's harness ports, as macports.sh waits on them. */
// Through its `--list`, as macports.sh reads it, not by import: ports.mjs runs
// its own selftest when this process was started with `--selftest`.
export async function blockPorts(env = process.env) {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/ports.mjs'), '--list'], { env, encoding: 'utf8' });
  return (r.stdout ?? '').trim().split(',').filter(Boolean).map(Number);
}

/*
  Who listens on `ports` from inside `root`. Throws when it cannot tell
  (no ports to look at, lsof missing, a listener whose folder lsof would not
  give), so a caller never reads "could not look" as "nothing there". lsof
  exits 1 both for "no such socket" and for some errors, so its status alone
  says nothing; an empty answer with nothing on stderr is "none".
*/
export function leftovers({ root = ROOT, ports }) {
  if (!ports?.length) throw new Error('no harness ports to look at (scripts/ports.mjs --list printed none)');
  // Every TCP listener, then this block's: `-iTCP:<list>` takes 100 ports and no
  // more ("network address limit (100) exceeded"), and the harnesses asked for a
  // 101st on 2026-12-24, so nothing was looked for and no leftover was stopped.
  const l = spawnSync('lsof', ['-nP', '-iTCP', '-sTCP:LISTEN', '-Fpn'], { encoding: 'utf8' });
  if (l.error) throw new Error(`lsof: ${l.error.message}`);
  const listeners = parseListeners(l.stdout ?? '');
  if (!listeners.length) {
    if (l.status !== 0 && (l.stderr ?? '').trim()) throw new Error(`lsof: ${l.stderr.trim().slice(0, 200)}`);
    return [];
  }
  const wanted = new Set(ports.map(Number));
  const ours = listeners.filter((x) => wanted.has(x.port));
  if (!ours.length) return [];
  const pids = [...new Set(ours.map((x) => x.pid))];
  const c = spawnSync('lsof', ['-a', '-p', pids.join(','), '-d', 'cwd', '-Fpn'], { encoding: 'utf8' });
  const cwds = parseCwds(c.stdout ?? '');
  const blind = pids.filter((p) => !cwds.has(p) && alive(p));
  if (blind.length) throw new Error(`lsof gave no working folder for pid ${blind.join(', ')}`);
  return pick(ours, cwds, root);
}

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** SIGTERM, up to `graceMs` to go, then SIGKILL. Returns the pids still alive after. */
export async function reap(list, { graceMs = 5000 } = {}) {
  const pids = list.map((x) => x.pid);
  signalAll(pids, 'SIGTERM');
  for (let t = 0; t < graceMs && pids.some(alive); t += 100) await sleep(100);
  signalAll(pids.filter(alive), 'SIGKILL');
  for (let t = 0; t < 2000 && pids.some(alive); t += 100) await sleep(100);
  return pids.filter(alive);
}

export const describe = (x) => `pid ${x.pid} on ${x.ports.join(', ')} from ${x.cwd}`;

async function cli() {
  let found;
  try { found = leftovers({ root: ROOT, ports: await blockPorts() }); } catch (e) { console.log(`could not look for CI's leftover servers: ${e.message}`); return 1; }
  if (!found.length) { console.log(`no harness server left in this checkout (${ROOT})`); return 0; }
  for (const x of found) console.log(`${process.argv.includes('--dry') ? 'would stop' : 'stopping'} a harness server CI left in this checkout: ${describe(x)}`);
  if (process.argv.includes('--dry')) return 0;
  const still = await reap(found);
  if (still.length) { console.log(`::warning title=Harness server left::could not stop pid ${still.join(', ')}`); return 1; }
  console.log(`stopped ${found.length}`);
  return 0;
}

/*
  The selftest. Parsing against lsof's own output as the Air printed it, the
  folder rule against the three listeners seen on the Air that day (CI's, and
  two sessions' by hand that must be left alone), and then live: an orphaned
  server in a made-up checkout is found and stopped while one in another
  folder is not, and a check run by checks.mjs past its timeout leaves no
  server behind, with the old way (the group alone) as the control, which
  does leave it.
*/
async function selftest() {
  let fails = 0;
  const check = (n, ok, d = '') => { if (!ok) fails++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${n}${d ? ' — ' + d : ''}`); };
  const { spawn } = await import('node:child_process');
  const fs = await import('node:fs');
  const os = await import('node:os');
  const net = await import('node:net');

  const air = 'p51391\nf23\nn[::1]:14178\np70110\nf21\nn*:4335\np70222\nf20\nn127.0.0.1:4199\n';
  const ls = parseListeners(air);
  check('lsof listeners read, IPv6, any-address and IPv4', ls.length === 3 && ls[0].port === 14178 && ls[1].port === 4335 && ls[2].port === 4199, JSON.stringify(ls));
  const work = '/Users/o/actions-runner/_work/chromaglass/chromaglass';
  const cwds = parseCwds(`p51391\nfcwd\nn${work}\np70110\nfcwd\nn/Users/o/cg-scratch/diskfloor-pr\np70222\nfcwd\nn/Users/o/cg-scratch/agy-qa33b-6\n`);
  check('lsof working folders read', cwds.get(51391) === work && cwds.size === 3);
  const picked = pick(ls, cwds, work);
  check('only the server from this checkout is CI\'s; the two sessions\' are left', picked.length === 1 && picked[0].pid === 51391, JSON.stringify(picked));
  check('a folder inside the checkout counts (a harness serving dist/)', pick([{ pid: 1, port: 1 }], new Map([[1, `${work}/dist`]]), work).length === 1);
  check('a sibling folder whose name starts the same does not', pick([{ pid: 1, port: 1 }], new Map([[1, `${work}-2`]]), work).length === 0);
  check('the tree reads through a process in a group of its own', JSON.stringify(treeOf(10, [[10, 1], [11, 10], [12, 11], [13, 12], [20, 1]]).sort()) === '[11,12,13]');
  const shifted = await blockPorts({ ...process.env, HARNESS_PORT_SHIFT: '10000' });
  check('the block is macports.sh\'s: qa\'s 4178 is 14178 on owner-mac', shifted.includes(14178));

  if (spawnSync('lsof', ['-v']).error) { check('lsof is on this machine', false); return fails; }
  let threw = null;
  try { leftovers({ root: '/', ports: [] }); } catch (e) { threw = e.message; }
  check('no ports to look at is an error, not "nothing left"', !!threw, threw ?? 'returned');

  const freePort = () => new Promise((res) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
  // Its real path: macOS's own temporary folder is behind a link, and a script
  // run by the link's name does not know itself as the one being run.
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'reap-')));
  const ckout = path.join(tmp, 'checkout');
  const other = path.join(tmp, 'checkout-2');
  fs.mkdirSync(ckout); fs.mkdirSync(other);
  // A server started the way the harnesses start theirs: detached, from a
  // parent that then dies, so it is an orphan in a group of its own.
  // On port 0 it takes one from the system and keeps it, and says which: a port
  // asked for here and let go could be another copy's by the time it listened.
  // The pid file is moved into place, so whoever sees it can read it whole.
  const serverJs = (port, pidFile) => `const f=require('fs'),n=${JSON.stringify(pidFile)},s=require('http').createServer((q,r)=>r.end('x')).listen(${port},'127.0.0.1',()=>{f.writeFileSync(n+'.port',String(s.address().port));f.writeFileSync(n+'.new',String(process.pid));f.renameSync(n+'.new',n)});setInterval(()=>{},1e6)`;
  const portOf = (tag) => Number(fs.readFileSync(path.join(tmp, `${tag}.pid.port`), 'utf8'));
  // Up to half a minute for a server to start: at a load of 11 on four cores
  // five seconds was not always enough, and read as "nothing found".
  const START_MS = 30_000;
  const orphan = async (cwd, port, tag) => {
    const pidFile = path.join(tmp, `${tag}.pid`);
    const parent = `require('child_process').spawn(process.execPath,['-e',${JSON.stringify(serverJs(port, pidFile))}],{detached:true,stdio:'ignore'}).unref()`;
    spawnSync(process.execPath, ['-e', parent], { cwd });
    for (let t = 0; t < START_MS && !fs.existsSync(pidFile); t += 50) await sleep(50);
    return fs.existsSync(pidFile) ? Number(fs.readFileSync(pidFile, 'utf8')) : null;
  };
  const ours = await orphan(ckout, 0, 'ours');
  const theirs = await orphan(other, 0, 'theirs');
  check('two orphaned servers up (the setup)', ours && theirs && alive(ours) && alive(theirs));
  if (!ours || !theirs) { signalAll([ours, theirs].filter(Boolean), 'SIGKILL'); return fails; }
  const p1 = portOf('ours'); const p2 = portOf('theirs');
  const found = leftovers({ root: ckout, ports: [p1, p2] });
  check('the one from this checkout is found, the other folder\'s is not', found.length === 1 && found[0].pid === ours, JSON.stringify(found));
  const still = await reap(found, { graceMs: 2000 });
  check('stopped, and its port free', still.length === 0 && !alive(ours) && leftovers({ root: ckout, ports: [p1] }).length === 0);
  check('the other folder\'s server is untouched', alive(theirs));
  signalAll([theirs], 'SIGKILL');

  // More ports than lsof takes on one `-i` (100): the harnesses' own list is past it.
  const many = await orphan(ckout, 0, 'many');
  const p6 = many ? portOf('many') : 0;
  let seen = [];
  try { seen = leftovers({ root: ckout, ports: [...Array.from({ length: 150 }, (_, i) => 20000 + i), p6] }); } catch (e) { seen = e.message; }
  check('a list of 151 ports still finds the server', Array.isArray(seen) && seen.length === 1 && seen[0].pid === many, JSON.stringify(seen).slice(0, 200));
  signalAll([many].filter(Boolean), 'SIGKILL');

  // checks.mjs's own timeout, with a harness that serves detached and then
  // waits, as qa.mjs does, and has no SIGTERM handler, as qa.mjs has none.
  // In a process of its own: checks.mjs imports this file, which is still
  // running its top-level await here, so importing it back would wait forever.
  const runOne = async (c) => {
    const js = `import { runOne } from ${JSON.stringify(new URL('./checks.mjs', import.meta.url).href)};
      const r = await runOne(${JSON.stringify(c)}, { onOut() {}, onErr() {} }); console.log(JSON.stringify(r)); process.exit(0);`;
    const out = spawnSync(process.execPath, ['--input-type=module', '-e', js], { encoding: 'utf8', timeout: 60_000 });
    try { return JSON.parse(out.stdout.trim().split('\n').at(-1)); } catch { return { timedOut: false, err: out.stderr }; }
  };
  const harness = (port, pidFile) => `node -e ${JSON.stringify(`require('child_process').spawn(process.execPath,['-e',${JSON.stringify(serverJs(port, pidFile))}],{detached:true,stdio:'ignore'});setInterval(()=>{},1e6)`).replace(/\$/g, '\\$')}`;
  const pf3 = path.join(tmp, 'timeout.pid');
  const r = await runOne({ run: harness(0, pf3), timeout: 0.1 });
  const srv = fs.existsSync(pf3) ? Number(fs.readFileSync(pf3, 'utf8')) : null;
  for (let t = 0; t < 3000 && srv && alive(srv); t += 100) await sleep(100);
  check('a check past its timeout leaves no server (checks.mjs signals the tree)', r.timedOut && srv && !alive(srv), `timedOut ${r.timedOut}, server ${srv} ${srv && alive(srv) ? 'still up' : 'gone'}`);

  // A cancel: the runner signals checks.mjs, whose handler ends the check.
  const pf5 = path.join(tmp, 'cancel.pid');
  const js5 = `import { runOne } from ${JSON.stringify(new URL('./checks.mjs', import.meta.url).href)};
    await runOne(${JSON.stringify({ run: harness(0, pf5), timeout: 5 })}, { onOut() {}, onErr() {} });`;
  const runner = spawn(process.execPath, ['--input-type=module', '-e', js5], { stdio: 'ignore' });
  for (let t = 0; t < START_MS && !fs.existsSync(pf5); t += 50) await sleep(50);
  const srv5 = fs.existsSync(pf5) ? Number(fs.readFileSync(pf5, 'utf8')) : null;
  runner.kill('SIGTERM');
  for (let t = 0; t < 3000 && srv5 && alive(srv5); t += 100) await sleep(100);
  check('a cancelled shard leaves no server (the handler signals the tree)', srv5 && !alive(srv5), `server ${srv5} ${srv5 && alive(srv5) ? 'still up' : 'gone'}`);
  signalAll([srv5].filter(Boolean), 'SIGKILL');

  // A red check in a shard that crashed past its own cleanup: runShard with
  // reap (as `--ci` runs it) stops the server it left, without it (as the
  // selftest and quick run it) leaves it.
  //
  // In a made-up checkout: copies of the scripts it runs, and one harness that
  // asks for 150 ports nobody else on this machine is using (spareports.mjs).
  // This used qa's port in the third runner's block, "which no Mac uses". Two
  // copies of this selftest met on it, and that block has been a real runner's
  // since 19ak-98 (50h-28). 150 because lsof takes 100 on one `-i`, and the
  // server is on the last, so a list cut at a hundred still fails here.
  const { claim } = await import('./spareports.mjs');
  const WIDE = 150;
  // From the bottom of the second runner's block, below every harness (the
  // lowest is 4178), and any set a harness does ask for is passed over. Under
  // 32768, where Linux starts handing out ports of its own (macOS at 49152): in
  // that range another copy's `freePort` above landed inside a set, one red in
  // eight runs with four copies going.
  const asked = new Set(await blockPorts({ ...process.env, HARNESS_PORT_SHIFT: '20000' }));
  const spare = await claim(Array.from({ length: 26 }, (_, i) => 20100 + i * (WIDE + 1))
    .map((lock) => ({ lock, ports: Array.from({ length: WIDE }, (_, k) => lock + 1 + k) }))
    .filter((c) => !c.ports.some((p) => asked.has(p))));
  const made = path.join(tmp, 'made-up');
  fs.mkdirSync(path.join(made, 'scripts'), { recursive: true });
  // checks.mjs and what it imports, followed; ports.mjs and macports.sh are run
  // by name, and labagreed.json is read as a shard starts. A file it comes to
  // need later is named on the red line (`err` below).
  const copied = new Set();
  const copy = (f) => {
    if (copied.has(f)) return;
    copied.add(f);
    const text = fs.readFileSync(path.join(ROOT, 'scripts', f), 'utf8');
    fs.writeFileSync(path.join(made, 'scripts', f), text);
    if (f.endsWith('.mjs')) for (const m of text.matchAll(/^import [^;]*? from '\.\/([\w-]+\.mjs)';/gm)) copy(m[1]);
  };
  for (const f of ['checks.mjs', 'ports.mjs', 'macports.sh', 'labagreed.json']) copy(f);
  fs.writeFileSync(path.join(made, 'scripts/harness.mjs'), spare.ports.map((p) => `port(${p});\n`).join(''));
  const own = { ...process.env, HARNESS_PORT_SHIFT: '0' };
  const listed = spawnSync(process.execPath, [path.join(made, 'scripts/ports.mjs'), '--list'], { encoding: 'utf8', env: own }).stdout.trim();
  check(`the made-up checkout's ports are its own ${WIDE} and no harness's`, listed === spare.ports.join(','), `${listed.split(',').length} ports, ${listed.split(',')[0]}…${listed.split(',').at(-1)}`);
  const last = spare.ports.at(-1);
  const red = async (reapIt) => {
    const pf = path.join(tmp, `red-${reapIt}.pid`);
    const crash = `node -e ${JSON.stringify(`require('child_process').spawn(process.execPath,['-e',${JSON.stringify(serverJs(last, pf))}],{detached:true,stdio:'ignore'});const f=require('fs');const t=setInterval(()=>{if(f.existsSync(${JSON.stringify(pf)})){clearInterval(t);process.exit(1)}},50)`).replace(/\$/g, '\\$')}`;
    const js = `import { runShard, parseManifest } from ${JSON.stringify(pathToFileURL(path.join(made, 'scripts/checks.mjs')).href)};
      const m = parseManifest(${JSON.stringify(JSON.stringify({ shards: { measure: ['r'], mac: ['x'] }, checks: [{ name: 'crashes', shard: 'r', run: crash }, { name: 'other', shard: 'x', run: 'true' }] }))});
      process.exitCode = await runShard('r', m, null, { reap: ${reapIt} });`;
    const out = spawnSync(process.execPath, ['--input-type=module', '-e', js], { encoding: 'utf8', timeout: 60_000, env: own });
    const pid = fs.existsSync(pf) ? Number(fs.readFileSync(pf, 'utf8')) : null;
    const up = pid != null && alive(pid);
    signalAll([pid].filter(Boolean), 'SIGKILL');
    return { pid, up, said: new RegExp(`stopping a server crashes left: pid \\d+ on ${last}\\b`).test(out.stdout ?? ''), ...(pid ? {} : { err: (out.stderr ?? '').trim().slice(0, 300) }) };
  };
  const withReap = await red(true);
  check('--ci: a red check\'s leftover in this checkout is stopped, and named', withReap.pid && !withReap.up && withReap.said, JSON.stringify(withReap));
  const without = await red(false);
  check('control, without reap (selftest, quick): the same leftover stays up', without.pid && without.up && !without.said, JSON.stringify(without));

  // macports.sh's own wait reads the same list: with lsof refusing it, and its
  // errors thrown away, it read "free" over a held port. A server from another
  // folder (so it is waited for, never stopped) on the last of the 150.
  const held = await orphan(other, last, 'held');
  const wait = () => spawnSync('bash', [path.join(made, 'scripts/macports.sh'), '0'], { encoding: 'utf8', timeout: 60_000, env: own });
  const w1 = wait();
  check('macports.sh sees a held port among all the harnesses\' and says so', !!held && w1.status === 1 && w1.stdout.includes(`:${last} (LISTEN)`), `exit ${w1.status}`);
  signalAll([held].filter(Boolean), 'SIGKILL');
  for (let t = 0; t < 3000 && held && alive(held); t += 100) await sleep(100);
  const w2 = wait();
  check('and reads free once it has gone', w2.status === 0 && /harness ports free/.test(w2.stdout), `exit ${w2.status}`);

  await spare.release();

  // The claim itself: refused while it is held, given once it is let go, on a
  // lock of its own so that no other copy takes it in between.
  const lock = await freePort();
  const ask = () => claim([{ lock, ports: [] }]).then((c) => c, () => null);
  const first = await ask();
  const second = await ask();
  await first?.release();
  const third = await ask();
  check('a second copy is refused a set that is held, and given it once it is let go', first && !second && third);
  await third?.release();

  // The control: the group alone, as checks.mjs did before.
  const pf4 = path.join(tmp, 'control.pid');
  const sh = spawn('bash', ['-e', '-c', harness(0, pf4)], { detached: true, stdio: 'ignore' });
  for (let t = 0; t < START_MS && !fs.existsSync(pf4); t += 50) await sleep(50);
  const srv4 = fs.existsSync(pf4) ? Number(fs.readFileSync(pf4, 'utf8')) : null;
  try { process.kill(-sh.pid, 'SIGTERM'); } catch { /* gone */ }
  await sleep(1500);
  check('control: signalling the group alone leaves the server up, as on the Air', srv4 && alive(srv4));
  signalAll([srv4].filter(Boolean), 'SIGKILL');
  fs.rmSync(tmp, { recursive: true, force: true });
  return fails;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--selftest')) {
    const fails = await selftest();
    console.log(fails ? `\n${fails} FAIL` : '\nall ok');
    process.exit(fails ? 1 : 0);
  } else if (process.argv.includes('--reap')) {
    process.exit(await cli());
  } else {
    console.log('usage: node scripts/harnessreap.mjs --reap [--dry] | --selftest');
    process.exit(2);
  }
}
