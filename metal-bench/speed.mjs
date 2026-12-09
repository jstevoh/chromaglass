#!/usr/bin/env node
// The native app's web view against Chromium on the same dist/ (PLAN 13-native-speed).
// Scratch: run under maclock, never on its own.
//
//   node speed.mjs --sim=256 [--order=NCNC] [--warm=20000] [--measure=60000] [--out=file] [--shot]
//
// N: the native app (mac/, ChromaGlassNative) with check.js as its --check-eval; its own helper
//    (serve.mjs) serves dist/.
// C: Playwright's Chromium, headed, on a viewport the size of the native window in points and at
//    its device pixel ratio, loading dist/ from the same serve.mjs started the same way; check.js
//    evaluated in the page.
// CPU is sampled with ps at the page's start and end marks, per process kind.
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const root = process.env.CG_ROOT || join(here, '..');
const pkg = join(root, 'mac');
const argv = process.argv.slice(2);
const flag = (name) => argv.includes(`--${name}`);
const opt = (name, def) => (argv.find((a) => a.startsWith(`--${name}=`)) || `=${def}`).split('=')[1];
const SIM = opt('sim', '256');
const ORDER = opt('order', 'NCNC').split('');
const WARM = Number(opt('warm', 20000));
const MEASURE = Number(opt('measure', 60000));
const OUTDIR = process.env.OUT_DIR || here;
const OUT = join(OUTDIR, opt('out', `results-sim${SIM}.json`));
const QUERY = `?debug&look=classic&sim=${SIM}`;
const VIEW = opt('view', '1440x900x2').split('x').map(Number);   // points w, h, device pixel ratio
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

if (!existsSync(join(root, 'dist', 'index.html'))) { console.error('no dist/: build the site first'); process.exit(1); }
const binDir = spawnSync('swift', ['build', '--package-path', pkg, '--show-bin-path'], { encoding: 'utf8' }).stdout.trim();
const BIN = join(binDir, 'ChromaGlassNative');
if (!existsSync(BIN)) { console.error(`no app at ${BIN}`); process.exit(1); }
const SERVE = join(pkg, 'Sources', 'ChromaGlassShellCore', 'Resources', 'serve.mjs');
const { chromium } = createRequire(join(root, 'package.json'))('playwright');

// The page tells this listener when its measured window starts and ends.
let onMark = () => {};
const marks = createServer((req, res) => { res.writeHead(204, { 'access-control-allow-origin': '*' }); res.end(); onMark(req.url.slice(1)); });
await new Promise((r) => marks.listen(0, '127.0.0.1', r));
const MARK = `http://127.0.0.1:${marks.address().port}`;
const body = Object.entries({ __WARM__: WARM, __MEASURE__: MEASURE, __MARK__: MARK })
  .reduce((s, [k, v]) => s.split(k).join(String(v)), readFileSync(join(here, 'check.js'), 'utf8'));

// CPU: cumulative user+system time per process, read twice.
const cpuSecs = (t) => t.split(':').reverse().reduce((s, part, i) => s + Number(part) * 60 ** i, 0);
const ps = () => execFileSync('ps', ['-axo', 'pid=,ppid=,time=,comm='], { encoding: 'utf8' }).split('\n').filter(Boolean).map((l) => {
  const m = l.trim().match(/^(\d+)\s+(\d+)\s+(\S+)\s+(.*)$/);
  return m && { pid: +m[1], ppid: +m[2], cpu: cpuSecs(m[3]), comm: m[4] };
}).filter(Boolean);
const webkitKind = (comm) => (comm.match(/com\.apple\.WebKit\.(WebContent|Networking|GPU)/) || [])[1] || null;
const chromeKind = (comm) => {
  if (/Helper \(Renderer\)/.test(comm)) return 'renderer';
  if (/Helper \(GPU\)/.test(comm)) return 'GPU';
  if (/Helper/.test(comm)) return 'chrome-helper';
  if (/\/node$/.test(comm)) return 'node';
  if (/Chrom/.test(comm)) return 'browser';
  return null;
};
const descendants = (rows, top) => {
  const kids = new Set([top]);
  for (let grew = true; grew;) { grew = false; for (const r of rows) if (kids.has(r.ppid) && !kids.has(r.pid)) { kids.add(r.pid); grew = true; } }
  return kids;
};
const share = (cpu) => {
  if (!cpu.start || !cpu.end) return null;
  const secs = (cpu.end.at - cpu.start.at) / 1000;
  const out = {};
  for (const [pid, p] of cpu.end.pick) {
    const s = cpu.start.pick.get(pid);
    if (!s || /^\(/.test(p.comm) || p.cpu < s.cpu) continue;   // a zombie at the end mark reads 0
    out[p.kind] = +(((out[p.kind] || 0) + ((p.cpu - s.cpu) / secs) * 100)).toFixed(1);
  }
  return out;
};
const shot = (tag) => { if (flag('shot')) spawnSync('screencapture', ['-x', join(OUTDIR, `shot-sim${SIM}-${tag}.png`)]); };

async function native(rep) {
  const data = mkdtempSync(join(tmpdir(), 'cg-speed-'));
  const file = join(data, 'check.js');
  writeFileSync(file, body);
  const before = new Set(ps().filter((r) => webkitKind(r.comm)).map((r) => r.pid));
  const env = { ...process.env, CHROMAGLASS_REPO: root, CHROMAGLASS_USER_DATA: data, CHROMAGLASS_QUERY: QUERY, CHROMAGLASS_BONJOUR: '0' };
  delete env.SHOW_KEY; delete env.PORT; delete env.CHROMAGLASS_OFFLINE;
  const child = spawn(BIN, ['--check-eval', file], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '', errors = '';
  child.stdout.on('data', (d) => { output += d; });
  child.stderr.on('data', (d) => { errors += d; });
  const cpu = {};
  let family = new Set();
  onMark = (what) => {
    log(`N mark ${what}${cpu[what] ? ' (again, ignored)' : ''}`);
    if (cpu[what]) return;
    const rows = ps();
    const kids = descendants(rows, child.pid);
    const pick = new Map();
    for (const r of rows) {
      const kind = webkitKind(r.comm);
      if (r.pid === child.pid) pick.set(r.pid, { kind: 'app', ...r });
      else if (kids.has(r.pid)) pick.set(r.pid, { kind: r.comm.split('/').pop(), ...r });
      else if (kind && !before.has(r.pid)) pick.set(r.pid, { kind, ...r });
    }
    cpu[what] = { at: Date.now(), pick };
    if (flag('debugcpu')) log(what, JSON.stringify([...pick.values()].map((p) => [p.pid, p.kind, p.cpu])));
    if (what === 'start') setTimeout(() => onMark('end'), MEASURE - 1000);
    if (what === 'start') { family = new Set([...pick.values()].filter((p) => p.kind !== 'app' && !webkitKind(p.comm)).map((p) => p.pid)); setTimeout(() => shot(`N-${rep}`), MEASURE / 2); }
  };
  const exit = new Promise((done) => child.once('exit', done));
  const code = await Promise.race([exit, sleep(WARM + MEASURE + 150_000).then(() => 'timeout')]);
  if (code === 'timeout') { child.kill('SIGKILL'); await exit; }
  onMark = () => {};
  await sleep(1500);
  const left = [...family].filter((pid) => { try { process.kill(pid, 0); return true; } catch { return false; } });
  for (const pid of left) { try { process.kill(pid, 'SIGKILL'); } catch { /* gone */ } }
  rmSync(data, { recursive: true, force: true });
  const line = output.split('\n').find((l) => l.startsWith('RESULT '));
  let result;
  try { result = line ? JSON.parse(line.slice(7)) : { error: `no result (exit ${code})`, tail: (output + errors).slice(-1500) }; } catch { result = { error: 'unreadable result', line }; }
  if (typeof result === 'string') { try { result = JSON.parse(result); } catch { result = { error: 'unreadable result', line }; } }
  result.cpu = share(cpu);
  result.leftBehind = left.length;
  result.exit = code;
  return result;
}

async function chromiumRun(rep) {
  const data = mkdtempSync(join(tmpdir(), 'cg-speed-'));
  // The same helper, started the way ShowServer.swift starts it.
  const env = {
    ...process.env, CHROMAGLASS_SERVER_ROOT: join(root, 'server'), REMOTE_DIST: join(root, 'dist'), SHOW_KEY: randomBytes(16).toString('hex'),
    CHROMAGLASS_PORT_FIRST: '3000', CHROMAGLASS_PORT_EXACT: '0',
    CHROMAGLASS_LICENSE_FILE: join(data, 'license.json'), CHROMAGLASS_ASSISTANT_FILE: join(data, 'assistant'),
    CHROMAGLASS_TV_FILE: join(data, 'tvs.json'), TLS_DIR: join(data, 'tls'), OSC_PORT: '0', OSC_BIND: '127.0.0.1', CHROMAGLASS_BONJOUR: '0',
  };
  delete env.PORT;
  const server = spawn(process.execPath, [SERVE], { env, stdio: ['pipe', 'pipe', 'pipe'] });
  let port = 0, sout = '';
  await new Promise((ok, fail) => {
    const t = setTimeout(() => fail(new Error(`helper not ready: ${sout.slice(-800)}`)), 30000);
    server.stdout.on('data', (d) => {
      sout += d;
      const m = sout.match(/cgshell (\{.*"event":"ready".*\})/);
      if (m && !port) { port = JSON.parse(m[1]).port; clearTimeout(t); ok(); }
    });
    server.stderr.on('data', (d) => { sout += d; });
    server.once('exit', (c) => { clearTimeout(t); fail(new Error(`helper exited ${c}: ${sout.slice(-800)}`)); });
  });
  const browser = await chromium.launch({ headless: false, args: ['--window-position=0,0'] });
  const context = await browser.newContext({ viewport: { width: VIEW[0], height: VIEW[1] }, deviceScaleFactor: VIEW[2] });
  const page = await context.newPage();
  await page.bringToFront();
  const cpu = {};
  onMark = (what) => {
    const rows = ps();
    const kids = descendants(rows, process.pid);
    const pick = new Map();
    for (const r of rows) {
      if (!kids.has(r.pid) || r.pid === process.pid) continue;
      const kind = r.pid === server.pid ? 'node' : chromeKind(r.comm);
      if (kind) pick.set(r.pid, { kind, ...r });
    }
    if (cpu[what]) return;
    cpu[what] = { at: Date.now(), pick };
    if (what === 'start') setTimeout(() => onMark('end'), MEASURE - 1000);
    if (what === 'start') setTimeout(() => shot(`C-${rep}`), MEASURE / 2);
  };
  let result;
  try {
    await page.goto(`http://localhost:${port}/${QUERY}`, { waitUntil: 'load', timeout: 60000 });
    const text = await page.evaluate(`(async () => {\n${body}\n})()`);
    result = JSON.parse(text);
  } catch (e) {
    result = { error: String(e && e.message || e).slice(0, 1500) };
  }
  onMark = () => {};
  result.cpu = share(cpu);
  result.port = port;
  result.browserVersion = browser.version();
  await browser.close().catch(() => {});
  server.stdin.end();
  server.kill('SIGTERM');
  rmSync(data, { recursive: true, force: true });
  return result;
}

const results = existsSync(OUT) && flag('append') ? JSON.parse(readFileSync(OUT, 'utf8')) : [];
const seen = { N: 0, C: 0 };
for (const engine of ORDER) {
  const rep = ++seen[engine];
  log(`${engine} sim=${SIM} rep ${rep}`);
  const r = engine === 'N' ? await native(rep) : await chromiumRun(rep);
  r.engine = engine; r.sim = SIM; r.rep = rep; r.query = QUERY;
  results.push(r);
  log(JSON.stringify(r).slice(0, 700));
  writeFileSync(OUT, JSON.stringify(results, null, 1));
  await sleep(3000);
}
marks.close();
log('done');
