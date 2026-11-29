#!/usr/bin/env node
/**
 * The owner's YouTube connector (PLAN 44i): `npm run youtube`.
 *
 * What changed, 2026-11-29 (44i-2i). The uploader was released as the `sendreel` package and
 * its repository became the source of truth, so the long harness that lived here (a stand-in
 * Google on loopback, every rule with a mutant, 353 lines with its five modules) moved there
 * with it and runs in sendreel's CI on Node 20 and 22 for every change, the way reelreader's
 * tests moved with reelreader (47p-7). Running that harness here as well would test the same
 * bytes twice and break the day the two repositories' stand-ins differ.
 *
 * What this check holds is the part only ChromaGlass can get wrong: the seam. The owner's Mac
 * reaches the uploader through `mcp/youtube-mcp.js` (the assistant's server entry, the hourly
 * drain's LaunchAgent, the setup notes), and that file is now one import of the package. So:
 *
 *  (a) the pin: package.json names sendreel at one exact version, at least 0.1.1 (the first
 *      made by sendreel's own release workflow, with provenance), and node_modules holds that
 *      version, so `npm install` on the Mac gets what CI tested.
 *  (b) the old path answers as the server: initialize through `mcp/youtube-mcp.js` names
 *      sendreel at the pinned version, and tools/list carries every tool the owner's
 *      assistant uses (the uploads, the queue, the release plan, playlists, analytics,
 *      comments, Vimeo).
 *  (c) a call goes through to the package and stops where it should: `channel` with no sign-in
 *      is refused in setup words that name `npx sendreel login`, and reaches no network.
 *  (d) a command goes through: `node mcp/youtube-mcp.js whoami` (the shape the setup notes and
 *      the drain's plist use, the command in argv[2]) exits 1 with the same words.
 *  (e) the owner's folder: with no `SENDREEL_DIR`, and `~/.chromaglass/youtube/` present in
 *      the home, the server keeps its keys there (its ready line names that folder), and reads
 *      that folder's settings.json: the owner's keys (timeZone, categoryId, credits) start it,
 *      and an unknown key stops it, so the folder is truly read and not just named.
 *  (f) a checkout with no sendreel installed (pulled, no `npm install` yet): the shim exits 1
 *      and says to run `npm install`, rather than a module trace in the drain's log.
 *
 * No Google, no GPU, no build; a few seconds.
 */
import { spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';

const ROOT = resolve(import.meta.dirname, '..');
const SERVER = join(ROOT, 'mcp/youtube-mcp.js');
const FLOOR = [0, 1, 1];
// The tools the owner's assistant calls (mcp/README.md, the owner's setup notes).
const USED = ['channel', 'list_videos', 'upload_video', 'queue_upload', 'queue_folder', 'replace_video',
  'upload_status', 'update_video', 'add_captions', 'list_captions', 'release_plan', 'set_thumbnail',
  'list_playlists', 'create_playlist', 'add_to_playlist', 'analytics', 'comments', 'vimeo_upload'];

let failed = 0;
const line = (ok, what, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? ` (${detail})` : ''}`); };

const scratch = mkdtempSync(join(tmpdir(), 'cg-youtube-'));
// Nothing here may reach a scheduler, a notifier or Google: a closed loopback port for Google.
const quiet = { SENDREEL_NO_SCHEDULER: '1', SENDREEL_NO_NOTIFY: '1', SENDREEL_GOOGLE: 'http://127.0.0.1:9' };
const envFor = (home, extra = {}) => {
  const e = { ...process.env, HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: join(home, '.config'), ...quiet, ...extra };
  // Every variable the server reads is SENDREEL_<KEY> or CHROMAGLASS_YOUTUBE_<KEY>: none from the runner's own environment.
  for (const k of Object.keys(e)) if (/^(SENDREEL|CHROMAGLASS_YOUTUBE)_/.test(k) && !(k in quiet) && !(k in extra)) delete e[k];
  return e;
};

// One server over stdio: send requests, collect replies by id, and the log.
function serve(env) {
  const child = spawn(process.execPath, [SERVER], { env, stdio: ['pipe', 'pipe', 'pipe'] });
  let log = '';
  child.stderr.on('data', (d) => { log += d; });
  const waiting = new Map();
  createInterface({ input: child.stdout }).on('line', (l) => {
    let m; try { m = JSON.parse(l); } catch { return; }
    waiting.get(m.id)?.(m); waiting.delete(m.id);
  });
  const exited = new Promise((r) => child.on('exit', (code) => r(code)));
  let n = 0;
  const ask = (method, params = {}) => new Promise((res, rej) => {
    const id = ++n;
    const t = setTimeout(() => rej(new Error(`no answer to ${method} in 15 s; log: ${log.trim()}`)), 15000);
    waiting.set(id, (m) => { clearTimeout(t); res(m); });
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
  });
  // A server that ignores the end of its input is killed after 5 s and the check says so, not hangs.
  const close = async () => {
    child.stdin.end();
    const code = await Promise.race([exited, new Promise((r) => setTimeout(() => r('hung'), 5000))]);
    if (code === 'hung') { child.kill('SIGKILL'); line(false, 'the server stops when its input ends', 'still running after 5 s'); }
    return code;
  };
  return { ask, exited, log: () => log, close };
}

function run(args, env) {
  return new Promise((res) => {
    const child = spawn(process.execPath, [SERVER, ...args], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    const t = setTimeout(() => child.kill(), 15000);
    child.on('exit', (code) => { clearTimeout(t); res({ code, out }); });
  });
}

// Wait for the server's ready line or its exit, whichever comes first.
async function start(env) {
  const s = serve(env);
  const until = Date.now() + 15000;
  let code = null;
  s.exited.then((c) => { code = c; });
  while (Date.now() < until && code === null && !/ready; keys in/.test(s.log())) await new Promise((r) => setTimeout(r, 50));
  return { s, code, ready: /ready; keys in/.test(s.log()) };
}

try {
  // (a) the pin
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  const pin = pkg.devDependencies?.sendreel ?? pkg.dependencies?.sendreel;
  const exact = typeof pin === 'string' && /^\d+\.\d+\.\d+$/.test(pin);
  const atLeast = exact && (() => { const v = pin.split('.').map(Number); for (let i = 0; i < 3; i++) if (v[i] !== FLOOR[i]) return v[i] > FLOOR[i]; return true; })();
  line(exact && atLeast, '(a) package.json pins sendreel at one exact version, at least 0.1.1', `pin ${pin}`);
  let installed = null;
  try { installed = JSON.parse(readFileSync(join(ROOT, 'node_modules/sendreel/package.json'), 'utf8')).version; } catch {}
  line(installed === pin, '(a) node_modules holds the pinned sendreel', `installed ${installed}`);

  // (b) and (c): the old path, in a home with no folder of keys yet
  const bare = join(scratch, 'bare');
  mkdirSync(bare, { recursive: true });
  const { s, code, ready } = await start(envFor(bare));
  line(code === null && ready, '(b) mcp/youtube-mcp.js starts as the server', ready ? '' : code === null ? 'no ready line in 15 s' : `exited ${code}: ${s.log().trim()}`);
  if (code === null && ready) {
    const init = await s.ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'check', version: '0' } });
    const info = init.result?.serverInfo ?? {};
    line(info.name === 'sendreel' && info.version === pin, '(b) initialize names sendreel at the pinned version', `${info.name} ${info.version}`);
    const list = await s.ask('tools/list');
    const names = new Set((list.result?.tools ?? []).map((t) => t.name));
    const missing = USED.filter((t) => !names.has(t));
    line(missing.length === 0, `(b) tools/list carries the ${USED.length} tools the owner's assistant uses`, missing.length ? `missing ${missing.join(', ')}` : `${names.size} tools`);
    const call = await s.ask('tools/call', { name: 'channel', arguments: {} });
    const text = JSON.stringify(call.result ?? call.error ?? {});
    line((call.result?.isError === true || !!call.error) && /npx sendreel login/.test(text), '(c) channel with no sign-in is refused in setup words naming `npx sendreel login`', text.slice(0, 160));
    await s.close();
  } else {
    // Not started: the lines that needed it are red, not missing.
    for (const what of ['(b) initialize names sendreel at the pinned version', `(b) tools/list carries the ${USED.length} tools the owner's assistant uses`, '(c) channel with no sign-in is refused in setup words naming `npx sendreel login`']) line(false, what, 'the server did not start');
    if (code === null) s.close();
  }

  // (d) a command through the old path
  const who = await run(['whoami'], envFor(bare));
  line(who.code === 1 && /npx sendreel login/.test(who.out), '(d) `node mcp/youtube-mcp.js whoami` runs the package\'s command', `exit ${who.code}: ${who.out.trim().slice(0, 160)}`);

  // (e) the owner's folder and its settings
  const owner = join(scratch, 'owner');
  const old = join(owner, '.chromaglass', 'youtube');
  mkdirSync(old, { recursive: true, mode: 0o700 });
  writeFileSync(join(old, 'settings.json'), JSON.stringify({ timeZone: 'America/Los_Angeles', categoryId: '10', credits: '{music} by a composer, CC BY 4.0.' }));
  const kept = await start(envFor(owner));
  const keptLog = kept.s.log();
  line(kept.code === null && kept.ready && keptLog.includes(`keys in ${old}`), '(e) with ~/.chromaglass/youtube present, the server keeps its keys there and starts on the owner\'s settings', keptLog.trim().split('\n').pop());
  if (kept.code === null) await kept.s.close();
  writeFileSync(join(old, 'settings.json'), JSON.stringify({ timeZone: 'America/Los_Angeles', notAKey: true }));
  const refused = await start(envFor(owner));
  line(refused.code !== null && refused.code !== 0 && /notAKey/.test(refused.s.log()), '(e) an unknown key in that folder\'s settings.json stops it at start', `exit ${refused.code}: ${refused.s.log().trim().slice(0, 160)}`);
  if (refused.code === null) await refused.s.close();

  // (f) a checkout that pulled the switch and has not run npm install: the shim says what to run.
  // A copy of it in a folder with no node_modules above it (the temporary folder) finds no package.
  const lone = join(scratch, 'lone');
  mkdirSync(lone, { recursive: true });
  copyFileSync(SERVER, join(lone, 'youtube-mcp.js'));
  const noPkg = await new Promise((res) => {
    const child = spawn(process.execPath, [join(lone, 'youtube-mcp.js'), 'whoami'], { env: envFor(bare), cwd: lone, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    const t = setTimeout(() => child.kill(), 15000);
    child.on('exit', (c) => { clearTimeout(t); res({ code: c, out }); });
  });
  line(noPkg.code === 1 && /npm install/.test(noPkg.out) && !/ERR_MODULE_NOT_FOUND/.test(noPkg.out), '(f) with no sendreel installed, the shim exits 1 and says to run npm install', `exit ${noPkg.code}: ${noPkg.out.trim().slice(0, 160)}`);
} catch (e) {
  line(false, 'the check ran to the end', e.message);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

console.log(failed ? `\n${failed} FAIL` : '\nall ok');
process.exit(failed ? 1 : 0);
