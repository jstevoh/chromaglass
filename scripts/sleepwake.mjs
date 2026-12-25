/**
 * The projector's wall through a display sleep, in the native Mac app
 * (PLAN 54r-0e, the sleep half).
 *
 *     node scripts/sleepwake.mjs --arm page|helper [--out <folder>] [--asleep 20] [--after 60] [--settle 45] [--query <app query>] [--not-on-top] [--tap 20] [--no-sleep | --by-hand] [--name <file name>] [--no-build]
 *
 * What was reported (2026-12-24, a 4K projector at 60 Hz): after the displays
 * had slept 20 s, the wall drawn by Metal came back by itself but at 1440x810
 * where it had been 1920x1080, with 34 to 43 new frames a second where it had
 * had 59, and was still so half a minute later. That reading watched the wall
 * from outside and could not say what had made it smaller. This one asks the
 * page once a second, through the whole sleep, what it hears and what it
 * decides: every frame interval the quality governor was fed, every move it
 * made and why, the grid and the step rate, beside the wall's own numbers.
 *
 * `--arm page` is the page's plate read back onto the wall (the reported
 * case); `--arm helper` the Metal plate's own surfaces, the app's default,
 * which needs CG_DAWN_NODE as `npm run macshell`'s wall does. The Mac runs its
 * own sleep and wake (`pmset displaysleepnow`, `caffeinate -u`), so nobody
 * touches it, and nobody may: a touch ends the sleep early, which the reading
 * would see as a wall that never slept.
 *
 * A real system sleep and a closed lid belong to the owner's hands
 * (docs/plan/needs/54r-0e-sleep-lid-mbp.md), so `--by-hand` orders neither: it
 * says when to begin, then watches once a second for the two things a person can
 * do. A sleep stops this script with everything else, so it is seen as a hole in
 * the script's own seconds; a lid is read from the Mac. They are told apart
 * because a Mac on power with a second screen may close its lid and stay awake,
 * and then the wall has to go on through it. `--asleep` is how long the person
 * has for it.
 *
 * What it has read so far (2026-12-24, one run of each). The page's plate came
 * back whole from two sleeps of three, and in a run with no sleep at all it
 * shrank just the same: its frames fell from 120 a second to about 75 by
 * themselves and the governor answered. So a reading here says two things apart,
 * whether the wall was whole when the sleep began and whether it is whole after,
 * and `--no-sleep` is the same reading with the displays left alone.
 *
 * The helper's plate, the way shows play, came back whole: at 3840x2160 one
 * second after the wake of a 60 s sleep, nothing clicked, 55 of its 60 frames a
 * second to the end. Nobody was asking for frames in the sleep: both displays'
 * refreshes had stopped.
 *
 * Under the helper the surface keeps the wall's size whatever was drawn into it,
 * so the size judged there is the engine's own canvas (`drawn`), and the column
 * `given/s` is how many frames a second the wall was handed: through a sleep it
 * says who is asking for frames nobody can see, and how fast.
 *
 * The other choices are what the reported launch had and a clean one may not:
 * `--query` the address the app opens (the look, the tier), `--not-on-top` the
 * show's window left at its ordinary level, `--settle` how long the wall plays
 * before the sleep, and `--tap` so many seconds before the sleep the page starts
 * to listen to the Mac's own sound, as a show does.
 *
 * Mac only, a projector plugged in, under the Mac's lock. Exit 1 when the wall
 * did not come back as it was.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { byHandRead, judgeSleep } from './sleepjudge.mjs';

/** Asked of the page: open the wall, then once a second what the page and the wall say. */
const question = (arm, seconds, tapAt) => `
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const dbg = () => (window.chromaglassDebug ? window.chromaglassDebug() : null);
  const gov = () => (window.chromaglassGovernor ? window.chromaglassGovernor() : null);
  const m = window.__CHROMAGLASS_NATIVE__ && window.__CHROMAGLASS_NATIVE__.metalProjector;
  if (!m) return JSON.stringify({ error: 'no metalProjector on the bridge' });
  const helper = ${JSON.stringify(arm === 'helper')};
  let ready = false;
  for (let end = performance.now() + 60000; !ready && performance.now() < end; await sleep(250)) {
    ready = helper ? !!(await m.state()).byPlate : ((dbg() && dbg().webgpu && dbg().webgpu.frames) || 0) > 120;
  }
  if (!ready) return JSON.stringify({ error: helper ? 'the helper never said its plate can feed a wall' : 'the page never drew' });
  await sleep(4000);
  let s = await m.state();
  if (!s.open) {
    const key = (o) => window.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: 'k', bubbles: true }, o)));
    key({ ctrlKey: true }); await sleep(400);
    if (!document.querySelector('[data-testid="palette-input"]')) { key({ metaKey: true }); await sleep(400); }
    const input = document.querySelector('[data-testid="palette-input"]');
    if (!input) return JSON.stringify({ error: 'the palette did not open' });
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'send the show');
    input.dispatchEvent(new Event('input', { bubbles: true })); await sleep(400);
    const row = document.querySelector('[data-testid="palette-row-open-wall"]');
    if (!row) return JSON.stringify({ error: 'the palette has no Send the show row' });
    row.click();
    for (let end = performance.now() + 10000; performance.now() < end && !s.open; await sleep(200)) s = await m.state();
  }
  if (!s.open) return JSON.stringify({ error: 'the wall did not open', state: s });
  // The page draws nothing under the helper, so its own governor is silent there: the one that
  // decides is the helper's, which ?debug carries across as plain fields (no getters), an answer
  // old by one ask. Its clock is its own, so a move is dated by the second it was first seen in.
  const samples = [], fed = [], moved = [];
  const gone = (g) => (g && g.moveLog ? g.moveLog.length : 0);
  dbg(); await sleep(1000);
  let heard = gov() ? gov().fedCount : 0, last = performance.now(), told = helper ? gone((dbg() || {}).governor) : 0;
  await m.stats(true);
  const began = Date.now(), end = began + ${seconds * 1000}, native = window.__CHROMAGLASS_NATIVE__;
  let tapped = null, packets = 0;
  while (Date.now() < end) {
    if (${tapAt} >= 0 && !tapped && Date.now() - began >= ${tapAt * 1000}) { tapped = Date.now(); native.onSystemAudioPcm(() => { packets++; }); }
    await sleep(1000);
    const sound = tapped ? await native.systemAudioStats() : null;
    const app = await m.stats(true), now = performance.now(), g = gov(), d = dbg(), p = (app && app.projector) || {};
    if (g) {
      const n = Math.min(g.fedCount - heard, g.fedLog.length);
      for (const ms of n > 0 ? g.fedLog.slice(-n) : []) fed.push([Date.now(), Math.round(ms * 10) / 10]);
      heard = g.fedCount;
    }
    const theirs = helper && d ? d.governor : null, st = (d && d.status) || {}, r = p.receiver || {};
    if (theirs && theirs.moveLog) { for (const v of theirs.moveLog.slice(told)) moved.push({ ...v, wall: Date.now() }); told = gone(theirs); }
    samples.push({
      wall: Date.now(), seconds: (now - last) / 1000, presented: (p.wall && p.wall.presented) || 0, vsyncs: (p.wall && p.wall.vsyncs) || 0,
      surfaces: (p.receiver && p.receiver.surfaces) || 0, received: (p.receiver && p.receiver.received) || 0, size: p.wall && p.wall.inWidth ? p.wall.inWidth + 'x' + p.wall.inHeight : (p.receiver && p.receiver.size) || '',
      screen: p.wall ? p.wall.drawableWidth + 'x' + p.wall.drawableHeight + ' at ' + Math.round(p.wall.hz) + ' Hz' : '',
      gpuErrors: (p.wall && p.wall.gpuErrors) || 0, hidden: document.hidden, focus: document.hasFocus(), look: d && (d.look || d.preset) || null,
      tapped: !!tapped, drawn: r.drawn || '', drawnLeast: r.drawnLeast || '', dropped: (p.wall && p.wall.dropped) || 0,
      rung: g ? g.rungIndex : theirs ? theirs.index : null, stepRate: g ? g.stepRate : st.stepRate ?? null, frameMs: g ? g.frameMs : st.frameMs ?? null, lagMs: g ? g.lagMs : st.gpuLagMs ?? null, grid: st.grid ?? null,
      packets, sound,
    });
    last = now;
  }
  const g = gov();
  return JSON.stringify({ state: await m.state(), samples, fed, tapped, base: Date.now() - performance.now(), governed: !!g || told > 0 || samples.some((s) => s.rung !== null), trail: g ? g.trail : [], moves: g ? g.moveLog : moved });
`;

async function main() {
  if (process.platform !== 'darwin') { console.log('sleepwake: a Mac\'s to run (the native app, a projector and its displays\' sleep)'); process.exit(2); }
  const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
  const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : or; };
  const arm = arg('arm', 'page'), asleepS = Number(arg('asleep', process.argv.includes('--by-hand') ? 240 : 20)), afterS = Number(arg('after', 60)), name = arg('name', arm);
  const out = resolve(arg('out', join(root, 'scratch', 'sleepwake')));
  mkdirSync(out, { recursive: true });
  if (!process.argv.includes('--no-build')) {
    for (const [cmd, args] of [['npm', ['run', 'build']], ['swift', ['build', '--package-path', 'mac', '--product', 'ChromaGlassNative']]]) {
      const r = spawnSync(cmd, args, { cwd: root, encoding: 'utf8', timeout: 900_000 });
      if (r.status !== 0) { console.log(`FAIL ${cmd} ${args.join(' ')}\n${`${r.stdout}\n${r.stderr}`.split('\n').filter((l) => /error/i.test(l)).slice(0, 8).join('\n')}`); process.exit(1); }
    }
  }
  const binDir = spawnSync('swift', ['build', '--package-path', join(root, 'mac'), '--show-bin-path'], { encoding: 'utf8' }).stdout.trim();
  const extra = { CG_METAL_PLATE: '0', CG_METAL_PROJECTOR: '1' };
  if (arm === 'helper') {
    const node = process.env.CG_DAWN_NODE ? resolve(root, process.env.CG_DAWN_NODE) : '';
    if (!existsSync(node)) { console.log('sleepwake: --arm helper needs CG_DAWN_NODE (mac/dawn/build.sh)'); process.exit(2); }
    const bundle = join(root, 'node_modules/.cache/dawnplate/plate.mjs');
    await (await import('./dawnplate-pack.mjs')).buildPlateBundle(bundle);
    // The page's `?debug` never reaches the helper, which answers a report only under its own: without
    // this the first reading of this arm had no governor and no grid in it at all (2026-12-24).
    Object.assign(extra, { CG_METAL_PLATE: '1', CG_DAWN_NODE: node, CG_DAWNPLATE_BUNDLE: bundle, CG_HELPER_QUERY: '?debug' });
    delete extra.CG_METAL_PROJECTOR;
  }
  // The wall settles its quality over the first half minute, so the sleep waits for 45 s of it.
  const settleS = Number(arg('settle', 45)), total = settleS + asleepS + afterS, tapS = Number(arg('tap', -1)), noSleep = process.argv.includes('--no-sleep'), byHand = process.argv.includes('--by-hand');
  const data = mkdtempSync(join(tmpdir(), 'cg-sleepwake-')), file = join(data, 'question.js');
  writeFileSync(file, question(arm, total, tapS >= 0 ? Math.max(0, settleS - tapS) : -1));
  const env = { ...process.env, CHROMAGLASS_REPO: root, CHROMAGLASS_USER_DATA: data, CHROMAGLASS_BONJOUR: '0', CHROMAGLASS_WALL: '1',
    CHROMAGLASS_QUERY: arg('query', '?debug&gpu=strong&tier=local&seed=1'), ...extra };
  if (process.argv.includes('--not-on-top')) delete env.CHROMAGLASS_CHECK_ON_TOP; else env.CHROMAGLASS_CHECK_ON_TOP = '1';
  for (const k of ['SHOW_KEY', 'PORT', 'CHROMAGLASS_OFFLINE', 'CHROMAGLASS_ASSISTANT', 'CHROMAGLASS_ASSISTANT_FILE']) delete env[k];
  if (arm === 'helper') delete env.CG_METAL_PROJECTOR;
  const child = spawn(join(binDir, 'ChromaGlassNative'), ['--check-eval', file], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let said = '';
  child.stdout.on('data', (d) => { said += d; }); child.stderr.on('data', (d) => { said += d; });
  const gone = new Promise((r) => child.once('exit', r));
  const cap = setTimeout(() => child.kill('SIGKILL'), (total + 150) * 1000);
  const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
  // The page opens the wall some 8 to 12 s in; a slower opening only lengthens the before.
  await wait(12 + settleS);
  let sleep = Date.now(), wake = 0, hand = null;
  if (byHand) {
    console.log(`NOW: put the Mac to sleep, or close its lid; leave it half a minute, then wake or open it. ${asleepS} s to do it in.`);
    const seconds = [{ t: sleep, shut: false }];
    // By the clock, as the page's own window is: a wake that comes later than this has no samples after it to judge.
    while (!hand?.wake && Date.now() - seconds[0].t < asleepS * 1000) {
      await wait(1);
      const shut = /"AppleClamshellState" = Yes/.test(spawnSync('ioreg', ['-r', '-k', 'AppleClamshellState', '-d', '1'], { encoding: 'utf8' }).stdout ?? '');
      seconds.push({ t: Date.now(), shut });
      hand = byHandRead(seconds);
    }
    if (!hand?.wake) { console.log(`FAIL sleepwake ${name}: nobody put the Mac to sleep and woke it, or closed and opened its lid, in ${asleepS} s`); child.kill('SIGKILL'); process.exit(1); }
    ({ sleep, wake } = hand);
    console.log(`${hand.lid ? 'the lid was closed' : 'the Mac was put to sleep'}; it ${hand.slept ? `slept ${Math.round(hand.slept / 1000)} s` : 'stayed awake through it'}`);
  } else {
    if (!noSleep) spawnSync('pmset', ['displaysleepnow']); console.log(noSleep ? 'the displays are left awake' : 'displays told to sleep');
    await wait(asleepS);
    wake = Date.now(); if (!noSleep) { spawnSync('caffeinate', ['-u', '-t', '2']); console.log('displays told to wake'); }
  }
  await gone; clearTimeout(cap);
  rmSync(data, { recursive: true, force: true });
  const line = said.split('\n').find((l) => l.startsWith('RESULT '));
  let a = null;
  try { a = line ? JSON.parse(line.slice(7)) : null; } catch { a = null; }
  writeFileSync(join(out, `${name}.json`), JSON.stringify({ arm, query: env.CHROMAGLASS_QUERY, onTop: env.CHROMAGLASS_CHECK_ON_TOP === '1', settleS, tapS, noSleep, hand, sleep, wake, ...(a ?? {}), said: said.replace(line ?? '', '').slice(-20000) }, null, 1));
  if (!a || a.error) { console.log(`FAIL sleepwake ${name}: ${a?.error ?? `no answer; the app said ${said.split('\n').slice(-6).join(' | ').slice(0, 600)}`}`); process.exit(1); }

  // Everything on one clock, in seconds from the sleep.
  const at = (ms) => (ms - sleep) / 1000;
  const samples = a.samples.map((s) => ({ ...s, at: at(s.wall) }));
  const moves = a.moves.map((m) => ({ ...m, at: at(m.wall ?? a.base + m.at * 1000) }));
  console.log('   s   shown/s refresh/s given/s   drawn      grid rung steps frameMs lagMs   longest fed ms');
  if (a.tapped) console.log(`the page began to listen to the Mac's sound at ${at(a.tapped).toFixed(1)} s; heard ${samples.at(-1)?.packets} packets by the end`);
  for (const s of samples.filter((x) => x.at > -Math.max(16, tapS + 10))) {
    const f = a.fed.filter(([t]) => t <= s.wall && t > s.wall - s.seconds * 1000).map(([, ms]) => ms);
    console.log(`${s.at.toFixed(1).padStart(6)} ${(s.presented / s.seconds).toFixed(1).padStart(7)} ${(s.vsyncs / s.seconds).toFixed(1).padStart(8)} ${((s.surfaces || s.received) / s.seconds).toFixed(1).padStart(7)}   ${(s.drawn || s.size).padEnd(10)} ${String(s.grid).padStart(5)} ${String(s.rung).padStart(4)} ${String(s.stepRate).padStart(5)} ${(s.frameMs ?? 0).toFixed(1).padStart(7)} ${(s.lagMs ?? 0).toFixed(1).padStart(5)}   ${f.length ? `${Math.max(...f).toFixed(0)} of ${f.length}` : '-'}`);
  }
  console.log(`the wall's screen: ${samples.at(-1)?.screen}; the moves:\n  ${(a.trail.length ? a.trail : moves.map((m) => `${m.at.toFixed(1)} s ${m.why} → rung ${m.rung}, ${m.stepRate} steps`)).join('\n  ')}`);
  let failed = 0;
  for (const [line, ok, detail] of judgeSleep({ samples, sleep: 0, wake: at(wake), moves, governed: a.governed })) {
    if ((noSleep || (hand && !hand.slept)) && line.startsWith('the displays really slept')) continue;
    if (!ok) failed++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${line} — ${detail}`);
  }
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
