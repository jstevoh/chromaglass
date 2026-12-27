#!/usr/bin/env node
/**
 * What WebKit's GPU process keeps of every picture it draws, live and in a film.
 *
 *   npm run gpugrow -- [--arms live,film] [--seconds 240] [--size 2560x1440] [--fps 60]
 *                      [--look classic] [--out <dir>] [--slope] [--no-build]
 *
 * What was reported (2026-12-27): two four-minute Song films at 2560x1440 ended with "the GPU was
 * lost during the render" after 220 and 266 seconds. Both crash reports say WebKit's GPU process ran
 * out of heap at the same size, about 9 GB of Malloc regions, inside `wgpuComputePassEncoderSetBindGroup`.
 * The same process draws the page's own plate in a show, so the question is whether hours of playing
 * reach what four minutes of filming did.
 *
 * So this opens the debug build of the native app on one look with the page's plate, does one thing
 * for a minute or more (plays, or makes a Song film), and reads that app's GPU process with `footprint`
 * and `vmmap` every five seconds. The answer is a slope: MB kept per thousand pictures. A minute is
 * enough to see a slope (`--seconds 60 --slope`, which says so and judges nothing); four are what
 * passes or fails (`roomVerdict`), because the tables double and stand still for thousands of
 * pictures between.
 *
 * Two figures, because they are not the same thing. Memory in use is what the process holds. Room is
 * the stretch of addresses its heap has spread over, freed pieces included, and that is what ran out:
 * the system log said "malloc: Failed to allocate segment from range group - out of space" as each
 * process died, with about 9.2 GB of room taken and memory to spare on the Mac. A process can hold a
 * steady amount in use and still spread, so a soak that reads only memory in use cannot see it.
 *
 * What was found: WebKit writes the number of every command encoder on every texture view it used and
 * never takes it off, so a view that is kept grows for as long as it is drawn with. `src/gpu/viewRenew.ts`
 * makes the groups and views again before that tells; the two `keep` arms are the app without it.
 *
 *   live       plays, nothing filmed
 *   live-keep  the same, with every bind group and view kept for good ("?views=keep")
 *   film       makes a Song film
 *   film-keep  the same, with every bind group and view kept for good
 *   metal      plays on the Metal plate, as a show does: the process read is the plate's helper, which is
 *              Google's Dawn and not WebKit (needs CG_DAWN_NODE, the dawn.node bash mac/dawn/build.sh prints)
 */
import { execFile, spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPlateBundle } from './dawnplate-pack.mjs';
import { acquireFilmLock } from './maclock.mjs';
import { appWebKit, domainListing } from './nativesoakOwn.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const ARMS = ['live', 'live-keep', 'film', 'film-keep', 'metal'];

const UNIT = { B: 1, BYTES: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3 };
const mb = (n, unit) => (Number(n) * UNIT[unit.toUpperCase()]) / UNIT.MB;

/**
 * One process out of `footprint -p`: the ledger's figure, and each kind of memory by name as
 * { dirty, reclaimable, regions } in MB. Null where the figure is not there, never nought.
 */
export function readFootprint(text) {
  const kinds = {};
  let inUse = null;
  for (const line of String(text ?? '').split('\n')) {
    const f = /^\s*phys_footprint:\s*([\d.]+)\s*(B|bytes|KB|MB|GB)\s*$/i.exec(line);
    if (f) { inUse = mb(f[1], f[2]); continue; }
    const r = /^\s*([\d.]+)\s*(B|KB|MB|GB)\s+([\d.]+)\s*(B|KB|MB|GB)\s+([\d.]+)\s*(B|KB|MB|GB)\s+(\d+)\s+(\S.*?)\s*$/.exec(line);
    if (r) kinds[r[8]] = { dirty: mb(r[1], r[2]), reclaimable: mb(r[5], r[6]), regions: Number(r[7]) };
  }
  return inUse === null ? null : { inUse, kinds, heap: Object.entries(kinds).filter(([k]) => /malloc/i.test(k)).reduce((a, [, v]) => a + v.dirty, 0) };
}

/** MB of address room `vmmap -summary` gives the heap's kinds of region, guard pages apart. Null when there are none. */
export function readRoom(text) {
  let room = null;
  for (const line of String(text ?? '').split('\n')) {
    if (/^\s*MALLOC ZONE/i.test(line)) break;
    const m = /^((?:Web ?Kit )?malloc\b.*?)\s{2,}([\d.]+)([KMG])\s/i.exec(line);
    if (m && !/guard/i.test(m[1])) room = (room ?? 0) + mb(m[2], `${m[3]}B`);
  }
  return room;
}

/** Least squares slope of `y` over `x`, and how much of the spread it explains. */
export function slope(points) {
  const n = points.length;
  if (n < 3) return null;
  const mx = points.reduce((a, p) => a + p.x, 0) / n, my = points.reduce((a, p) => a + p.y, 0) / n;
  const sxx = points.reduce((a, p) => a + (p.x - mx) ** 2, 0), sxy = points.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0), syy = points.reduce((a, p) => a + (p.y - my) ** 2, 0);
  return sxx > 0 ? { perX: sxy / sxx, fit: syy > 0 ? (sxy * sxy) / (sxx * syy) : 1 } : null;
}

/**
 * Whether the room a process has spread over keeps growing, from readings of { pictures, room }.
 *
 * Judged on the last two thirds of the pictures: a film makes some three thousand bind groups, and
 * each fills its own short list once before the first renewal, which is a cost paid once and not a
 * slope. The bar is the ceiling shared out: about 9.2 GB was all the room there was, 1 GB of it goes
 * to opening a look, and three hours at sixty a second is 648,000 pictures, so 12 MB per thousand
 * would just last a show; the bar is under half of that. A stretch of fewer than three thousand
 * pictures is not judged, because the tables double: they stand still for thousands of pictures and
 * then jump, and a short run can sit wholly between two jumps.
 */
export const ROOM_BAR = 5, JUDGED_FEWEST = 3000;
export function roomVerdict(readings, ticks = []) {
  // A process that died is replaced and the page's count starts again: the readings then stop short, or belong to two of them.
  if (ticks.some((t, i) => i && t.n < ticks[i - 1].n)) return { judged: false, why: 'the count of pictures went back, so the GPU was lost on the way' };
  if (ticks.length && readings.length && ticks.at(-1).t - readings.at(-1).t > 20_000) return { judged: false, why: `the process stopped answering ${Math.round((ticks.at(-1).t - readings.at(-1).t) / 1000)} s before the end` };
  const known = readings.filter((r) => Number.isFinite(r.room) && Number.isFinite(r.pictures));
  if (known.length < 3) return { judged: false, why: 'too few readings' };
  const from = known[0].pictures + (known.at(-1).pictures - known[0].pictures) / 3;
  const late = known.filter((r) => r.pictures >= from), pictures = late.at(-1).pictures - late[0].pictures;
  if (late.length < 6 || pictures < JUDGED_FEWEST) return { judged: false, why: `${Math.round(pictures)} pictures after the first third, ${JUDGED_FEWEST} are needed` };
  // The middle of three at each end, so that one odd reading neither hides a slope nor makes one.
  const middle = (rs, key) => rs.map((r) => r[key]).sort((a, b) => a - b)[1], head = late.slice(0, 3), tail = late.slice(-3);
  const per = ((middle(tail, 'room') - middle(head, 'room')) / (middle(tail, 'pictures') - middle(head, 'pictures'))) * 1000;
  return { judged: true, per, pictures, ok: per <= ROOM_BAR };
}

/** Pictures drawn by time `t`, read off the page's own count between the two readings around it. */
export function picturesAt(ticks, t) {
  for (let i = 1; i < ticks.length; i++) {
    const a = ticks[i - 1], b = ticks[i];
    if (t >= a.t && t <= b.t) return a.n + ((b.n - a.n) * (t - a.t)) / Math.max(1, b.t - a.t);
  }
  return null;
}

/*
  The page's half, the body of an async function the app runs (`--check-eval`). It counts its pictures
  against the wall clock once a quarter second, so the script can lay them beside `footprint`'s readings.
  The film's sound is made here, a click twice a second over a low tone, so no song file is needed.
*/
const question = ({ arm, seconds, width, height, fps }) => `
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const dbg = () => window.chromaglassDebug && window.chromaglassDebug();
  const arm = ${JSON.stringify(arm)}, filming = arm.startsWith('film');
  // Under the Metal plate the page draws nothing and its own count stays at 0: the app counts the
  // helper's pictures (PlateMinuteReport.swift).
  let helper = null;
  const metal = async () => { try { const m = await window.webkit.messageHandlers.chromaglass.postMessage({ name: 'plate-minute', body: { reset: false } }); helper = m.helper ?? helper; return m.plate?.frames ?? 0; } catch { return 0; } };
  const drawn = async () => (arm === 'metal' ? await metal() : dbg()?.webgpu?.frames ?? 0);
  let up = false;
  for (let i = 0; i < 480 && !up; i++) { up = !!window.chromaglassRender && (await drawn()) > 60; if (!up) await sleep(250); }
  if (!up) return JSON.stringify({ error: 'the plate never drew, or the render hook is missing' });
  // A look's first seconds build its pipelines and lay its liquid: that memory is kept once, not per picture.
  await sleep(10000);
  const Real = window.VideoFrame;
  let made = 0;
  if (filming) window.VideoFrame = class extends Real {
    constructor(source, init) {
      if (source instanceof HTMLCanvasElement) {
        made++;
      }
      super(source, init);
    }
  };
  const ticks = [], views = [];
  const tick = async () => { const n = filming ? made : await drawn(); ticks.push({ t: performance.timeOrigin + performance.now(), n }); if (ticks.length % 40 === 1) views.push({ n, ...dbg()?.webgpu?.views }); };
  const timer = setInterval(tick, 250);
  const t0 = performance.now();
  let said = {};
  if (filming) {
    const rate = 48000, n = Math.round(rate * ${seconds}), wav = new DataView(new ArrayBuffer(44 + n * 2));
    const word = (at, s) => { for (let i = 0; i < 4; i++) wav.setUint8(at + i, s.charCodeAt(i)); };
    word(0, 'RIFF'); wav.setUint32(4, 36 + n * 2, true); word(8, 'WAVE'); word(12, 'fmt '); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true);
    wav.setUint32(24, rate, true); wav.setUint32(28, rate * 2, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true); word(36, 'data'); wav.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) { const t = i / rate, k = t % 0.5; wav.setInt16(44 + i * 2, 32767 * (0.15 * Math.sin(2 * Math.PI * 110 * t) + 0.7 * Math.exp(-k * 18) * Math.sin(2 * Math.PI * 60 * k)), true); }
    const r = await window.chromaglassRender({ song: wav.buffer, width: ${width}, height: ${height}, fps: ${fps}, seed: 7, hashFrames: false, raw: true });
    said = { phase: r.phase, message: r.message, length: r.length, width: r.renderedWidth, height: r.renderedHeight };
  } else {
    const until = performance.now() + ${seconds} * 1000;
    const plate = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0];
    said = { width: plate.width, height: plate.height };
    while (performance.now() < until) {
      await new Promise((r) => requestAnimationFrame(() => r()));
    }
  }
  clearInterval(timer);
  await tick();
  const st = (dbg() || {}).status || {};
  return JSON.stringify({ ...said, seconds: (performance.now() - t0) / 1000, engine: (dbg() || {}).engine, grid: st.grid, helper, views, ticks });
`;

const psRows = () => (spawnSync('ps', ['-axo', 'pid=,ppid=,args='], { encoding: 'utf8' }).stdout || '').split('\n').map((l) => /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(l)).filter(Boolean).map((m) => ({ pid: +m[1], ppid: +m[2], comm: m[3] }));
// The process whose memory is the plate's: WebKit's GPU process, or under Metal the helper the app started.
const platePid = (arm, appPid) => arm === 'metal' ? appWebKit(psRows(), appPid, () => '').app.find((p) => /dawnplate/.test(p.comm))?.pid ?? null : appWebKit(psRows(), appPid, (pid) => domainListing((p) => spawnSync('launchctl', ['print', `pid/${p}`], { encoding: 'utf8', timeout: 5000 }), pid).text).webkit.find((p) => /WebKit\.GPU/.test(p.comm))?.pid ?? null;
const ask = (cmd, args) => new Promise((done) => execFile(cmd, args, { encoding: 'utf8', timeout: 15_000, maxBuffer: 16 * 1024 * 1024 }, (_e, stdout) => done(stdout ?? '')));

async function one(arm, o) {
  const data = mkdtempSync(join(tmpdir(), 'cg-gpugrow-')), file = join(data, 'question.js');
  writeFileSync(file, question({ arm, ...o }));
  const env = { ...process.env, CHROMAGLASS_REPO: root, CHROMAGLASS_USER_DATA: data, CHROMAGLASS_BONJOUR: '0', CHROMAGLASS_CHECK_ON_TOP: '1', CG_METAL_PLATE: arm === 'metal' ? '1' : '0',
    CHROMAGLASS_QUERY: `?debug&gpu=strong&tier=local&look=${encodeURIComponent(o.look)}&seed=7${arm.endsWith('-keep') ? '&views=keep' : ''}` };
  if (arm === 'metal') env.CG_DAWNPLATE_BUNDLE = o.bundle;
  for (const k of ['SHOW_KEY', 'PORT', 'CHROMAGLASS_OFFLINE', 'CHROMAGLASS_ASSISTANT', 'CHROMAGLASS_ASSISTANT_FILE']) delete env[k];
  let said = '', over = false;
  const child = spawn(o.bin, ['--check-eval', file], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.on('data', (d) => { said += d; }); child.stderr.on('data', (d) => { said += d; });
  const cap = setTimeout(() => child.kill('SIGKILL'), (o.seconds * 6 + 180) * 1000);
  const gone = new Promise((done) => child.once('exit', () => { over = true; done(); }));
  const readings = [];
  let pid = null;
  while (!over) {
    const began = Date.now();
    pid ??= platePid(arm, child.pid);
    if (pid) {
      const text = await ask('footprint', ['-f', 'bytes', '-p', String(pid)]), summary = await ask('vmmap', ['-summary', String(pid)]), read = readFootprint(text);
      if (read) readings.push({ t: (began + Date.now()) / 2, ...read, room: readRoom(summary) });
      if (read || !readings.length) writeFileSync(join(o.out, `${arm}-last.txt`), `${text}\n\n${summary}`);
    }
    await Promise.race([gone, new Promise((r) => setTimeout(r, Math.max(500, 5000 - (Date.now() - began))))]);
  }
  clearTimeout(cap);
  rmSync(data, { recursive: true, force: true });
  const line = said.split('\n').find((l) => l.startsWith('RESULT '));
  let page = null;
  try { page = line ? JSON.parse(line.slice(7)) : null; } catch { page = null; }
  if (!page?.ticks) return { arm, error: page?.error ?? `no answer; the app said: ${said.split('\n').slice(-6).join(' | ').slice(0, 600)}`, readings };
  const placed = readings.map((r) => ({ ...r, pictures: picturesAt(page.ticks, r.t) })).filter((r) => r.pictures !== null);
  const per = (key) => slope(placed.map((r) => ({ x: r.pictures / 1000, y: r[key] })).filter((p) => p.y !== null));
  // The helper read from outside has to be the one the app says is drawing.
  if (arm === 'metal' && page.helper?.pid !== pid) return { arm, error: `the process read was ${pid}, and the app's helper is ${page.helper?.pid}`, readings };
  const { ticks, ...rest } = page;
  return { arm, ...rest, ticks, pictures: ticks.at(-1).n - ticks[0].n, inUse: per('inUse'), heap: per('heap'), room: per('room'), readings: placed, all: readings };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const opt = (name, d) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : d; };
  if (process.platform !== 'darwin') { console.log('gpugrow: the native app is a Mac app; run this on the MacBook Pro'); process.exit(1); }
  const [width, height] = opt('size', '2560x1440').split('x').map(Number);
  const o = { seconds: Number(opt('seconds', 240)), slope: args.includes('--slope'), fps: Number(opt('fps', 60)), width, height, look: opt('look', 'classic'), out: resolve(opt('out', join(root, 'scratch', 'gpugrow'))) };
  const arms = opt('arms', 'live,film').split(',');
  for (const a of arms) if (!ARMS.includes(a)) throw new Error(`gpugrow: no arm called ${a} (${ARMS.join(', ')})`);
  if (arms.includes('metal') && !process.env.CG_DAWN_NODE) throw new Error('gpugrow: the metal arm needs CG_DAWN_NODE, the dawn.node that bash mac/dawn/build.sh prints');
  mkdirSync(o.out, { recursive: true });
  const run = (cmd, a) => { const r = spawnSync(cmd, a, { stdio: 'inherit', cwd: root }); if (r.status !== 0) throw new Error(`${cmd} ${a.join(' ')} failed (${r.status})`); };
  if (!args.includes('--no-build')) { run('npm', ['run', 'build']); run('swift', ['build', '--package-path', join(root, 'mac'), '--product', 'ChromaGlassNative']); }
  o.bin = join(spawnSync('swift', ['build', '--package-path', join(root, 'mac'), '--show-bin-path'], { encoding: 'utf8' }).stdout.trim(), 'ChromaGlassNative');
  if (arms.includes('metal')) {
    // The helper loads the page's own drawing code as one file, which no build of the app makes (scripts/helperlives.mjs).
    o.bundle = join(root, 'node_modules', '.cache', 'dawnplate', 'plate.mjs');
    mkdirSync(dirname(o.bundle), { recursive: true });
    await buildPlateBundle(o.bundle);
  }
  const release = await acquireFilmLock({ label: 'gpugrow.mjs (what the GPU process keeps per picture)' });
  let failed = 0;
  try {
    for (const arm of arms) {
      const r = await one(arm, o);
      writeFileSync(join(o.out, `${arm}.json`), JSON.stringify(r, null, 1));
      if (r.error || !r.inUse) { failed++; console.log(`FAIL ${arm}: ${r.error ?? 'too few readings'}`); continue; }
      const kinds = new Set(r.readings.flatMap((x) => Object.keys(x.kinds))), first = r.readings[0], last = r.readings.at(-1);
      const grew = [...kinds].map((k) => [k, (last.kinds[k]?.dirty ?? 0) - (first.kinds[k]?.dirty ?? 0), (last.kinds[k]?.reclaimable ?? 0) - (first.kinds[k]?.reclaimable ?? 0)]).filter(([, a, b]) => Math.abs(a) > 5 || Math.abs(b) > 5).sort((a, b) => b[1] - a[1]);
      console.log(`${arm}: ${r.pictures} pictures in ${r.seconds.toFixed(0)} s at ${r.width}x${r.height}, grid ${r.grid}, ${r.phase ?? 'played'}; in use ${first.inUse.toFixed(0)} to ${last.inUse.toFixed(0)} MB, ${r.inUse.perX.toFixed(1)} MB per 1000 pictures (fit ${r.inUse.fit.toFixed(2)}); room ${first.room?.toFixed(0) ?? '--'} to ${last.room?.toFixed(0) ?? '--'} MB, ${r.room ? r.room.perX.toFixed(1) : '--'} per 1000`);
      const v = r.views?.at(-1);
      if (v?.on) console.log(`    views: ${v.groups} groups and ${v.views} views made by the page, ${v.renewed} renewals, ${v.uses} uses; the most any one had was ${v.most}`);
      // A film that stopped says so in its phase, with the process's own readings intact: it is a failure, not a short run.
      if (arm.startsWith('film') && r.phase !== 'done') { failed++; console.log(` FAIL ${arm}: the film stopped after ${r.pictures} pictures: ${r.message}`); }
      // The `keep` arms are the control: they have to grow, or the reading cannot see what it is for.
      const v2 = roomVerdict(r.readings, r.ticks), control = arm.endsWith('-keep');
      if (!v2.judged) { if (!o.slope) failed++; console.log(` ${o.slope ? '    ' : 'FAIL'} ${arm}: room not judged: ${v2.why}`); }
      else {
        const ok = control ? !v2.ok : v2.ok;
        if (!ok) failed++;
        console.log(` ${ok ? 'ok  ' : 'FAIL'} ${control ? 'control: ' : ''}${arm}: room ${control ? 'grows' : 'has stopped growing'}: ${v2.per.toFixed(1)} MB per 1000 over the last ${Math.round(v2.pictures)} pictures (the bar is ${ROOM_BAR})`);
      }
      for (const [k, a, b] of grew) console.log(`    ${k}: in use ${a >= 0 ? '+' : ''}${a.toFixed(0)} MB, freed and not taken back ${b >= 0 ? '+' : ''}${b.toFixed(0)} MB`);
    }
  } finally { release(); }
  process.exit(failed ? 1 : 0);
}
