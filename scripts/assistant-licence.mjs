#!/usr/bin/env node
/**
 * The assistant link needs a Home or Pro key (PLAN 44l-1): `npm run assistantlicence`.
 *
 * Why this exists. On 2026-11-28 the owner asked for the assistant link, the
 * MCP server in `mcp/`, to be published as an open package (chromaglass-mcp)
 * that anyone can install, with joining a show of ChromaGlass kept for a Home
 * or Pro licence. An open package can be edited by whoever installs it, so the
 * rule is the show server's (`server/assistantLicence.js`), and this check
 * holds the server to it from outside, as an edited copy of the package would
 * meet it: a raw hello as `assistant` from this Mac, no MCP code in the way,
 * against the real `server/remote-server.js` launched as the packed Mac app
 * launches it (`CHROMAGLASS_ENFORCE_TIERS`), with keys signed by a key pair
 * made here (`LICENSE_PUBLIC_KEY`, the checks' stand-in for the shop's).
 *
 *  1. No key, switch on: refused with `assistant-needs-licence`, and the real
 *     MCP server, asked for a tool, says the words a person can act on.
 *  2. A Home key, switch on: admitted in the switch's mode. A Pro key too.
 *  3. A Home key, switch off: refused with `assistant-off` (the licence is not
 *     the only door).
 *  4. A Home key removed while the assistant is linked (the app's Remove,
 *     `/license-deactivate`): the show says off, with the licence as the
 *     reason, and cuts the socket within the switch's second; a new hello is
 *     refused for the licence.
 *  5. A developer's `npm run show` with no key and nothing enforced is Pro,
 *     as for OSC: admitted, so the other assistant checks need no key.
 *  6. The switch writer the Show menu calls (`writeAssistantSwitch`; the menu's
 *     own wiring in desktop/main.js is the Mac's to see): below Home only `off`
 *     is written, an unknown word never is, and Home writes the word the
 *     server reads.
 *
 * Not measured here: the OSC in put back and the glides stopped when the tier
 * drops; that road is the switch's, measured by `npm run assistant` for the switch.
 *
 * Then the mutants: each rule taken out of a copy of `server/` in `scratch/`
 * (a find-and-replace that must find its text), the scenario run against the
 * copy, and the check fails unless that rule's own line fails there.
 *
 * No GPU, no build, no browser: the server is handed an empty dist/. About
 * twenty seconds.
 */
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createInterface } from 'node:readline';
import WebSocket from 'ws';
import { port } from './ports.mjs';
import { signLicenseKey } from '../server/license-key.js';

const ROOT = resolve(import.meta.dirname, '..');
const MUTANTS_ON = !process.argv.includes('--no-mutants');
const BASE_PORT = port(5391, 'ASSISTANT_LICENCE_PORT');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
const publicJwk = JSON.stringify(await crypto.subtle.exportKey('jwk', pair.publicKey));
const privateJwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
const keyOf = (tier) => signLicenseKey({ tier, email: `${tier}@example.com`, id: `lic-assistant-${tier}` }, privateJwk);
const KEYS = { home: await keyOf('home'), pro: await keyOf('pro') };

async function startShow(serverDir, at, dir, { key = null, word = 'play', enforced = true } = {}) {
  mkdirSync(join(dir, 'dist'), { recursive: true });
  const licenceFile = join(dir, `license-${at}.json`);
  if (key) writeFileSync(licenceFile, JSON.stringify({ active: { key, machineId: 'assistant-licence-check' }, activations: {}, seats: {} }));
  const switchFile = join(dir, `assistant-${at}`);
  writeFileSync(switchFile, `${word}\n`);
  const env = { ...process.env, REMOTE_DIST: join(dir, 'dist'), PORT: String(at), SHOW_KEY_FILE: join(dir, `key-${at}`), OSC_PORT: '0', OSC_OUT: '',
    CHROMAGLASS_LICENSE_FILE: licenceFile, LICENSE_PUBLIC_KEY: publicJwk, CHROMAGLASS_ASSISTANT_FILE: switchFile, CHROMAGLASS_MACHINE_ID: 'assistant-licence-check' };
  // The file is the switch here; a caller's own switch or enforcement would win over it.
  delete env.CHROMAGLASS_ASSISTANT;
  delete env.CHROMAGLASS_ENFORCE_TIERS;
  delete env.CHROMAGLASS_REQUIRE_SIGNIN;
  if (enforced) env.CHROMAGLASS_ENFORCE_TIERS = '1';
  const proc = spawn(process.execPath, [join(serverDir, 'remote-server.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  proc.stdout.on('data', (d) => { log += d; });
  proc.stderr.on('data', (d) => { log += d; });
  let info = null;
  for (let i = 0; i < 100 && !info; i++) {
    await sleep(100);
    try { info = await (await fetch(`http://127.0.0.1:${at}/remote-info.json`)).json(); } catch { /* not yet */ }
  }
  if (!info?.key) { proc.kill(); throw new Error(`the show server did not start on ${at}:\n${log.slice(-800)}`); }
  // The tier is read once at start and then every two seconds; the switch every second.
  await sleep(1500);
  return { proc, info, at, stop: () => proc.kill('SIGTERM') };
}

/** A hello as the assistant, from this Mac: what the show answers first, and whether it then closes. */
function hello(show) {
  return new Promise((done) => {
    const ws = new WebSocket(`ws://127.0.0.1:${show.at}/remote-ws`);
    const seen = [];
    let first = null;
    const answer = { first: null, seen, closed: false, ws };
    ws.on('open', () => ws.send(JSON.stringify({ type: 'hello', role: 'assistant', key: show.info.key })));
    ws.on('message', (d) => {
      let m; try { m = JSON.parse(String(d)); } catch { return; }
      seen.push(m);
      if (!first && (m.type === 'denied' || m.type === 'assistant-mode')) { first = m; answer.first = m; done(answer); }
    });
    ws.on('close', () => { answer.closed = true; if (!first) done(answer); });
    ws.on('error', () => {});
    setTimeout(() => done(answer), 3000).unref();
  });
}

/** The real MCP server over stdio, asked for one tool: the text it answers with. */
async function mcpSays(show) {
  const p = spawn(process.execPath, [join(ROOT, 'mcp/chromaglass-mcp.js')], { env: { ...process.env, CHROMAGLASS_PORT: String(show.at), CHROMAGLASS_ASSISTANT_NOTES: join(tmpdir(), 'assistant-licence-notes.md') }, stdio: ['pipe', 'pipe', 'ignore'] });
  const lines = createInterface({ input: p.stdout });
  const replies = new Map();
  lines.on('line', (l) => { try { const m = JSON.parse(l); if (m.id) replies.set(m.id, m); } catch { /* not ours */ } });
  const ask = async (id, method, params) => {
    p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    for (let i = 0; i < 100 && !replies.has(id); i++) await sleep(50);
    return replies.get(id);
  };
  await ask(1, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'assistant-licence', version: '1' } });
  const r = await ask(2, 'tools/call', { name: 'show_state', arguments: {} });
  p.kill();
  return JSON.stringify(r ?? null);
}

async function scenario(serverDir, base, dir, out) {
  const say = (ok, line) => out.push({ ok: Boolean(ok), line });
  const shows = [];
  const start = async (n, opts) => { const s = await startShow(serverDir, base + n, dir, opts); shows.push(s); return s; };
  try {
    // 1. No key.
    const free = await start(0, { key: null, word: 'play' });
    const a = await hello(free);
    say(a.first?.type === 'denied' && a.first.reason === 'assistant-needs-licence', `1. no key, switch on: refused for the licence (${JSON.stringify(a.first)})`);
    const words = await mcpSays(free);
    say(/Home or Pro licence/.test(words), `1. the MCP server says the licence's words (${words.slice(0, 160)})`);

    // 2. Home and Pro.
    const home = await start(1, { key: KEYS.home, word: 'play' });
    const b = await hello(home);
    say(b.first?.type === 'assistant-mode' && b.first.mode === 'play', `2. a Home key, switch on: admitted in Play (${JSON.stringify(b.first)})`);
    b.ws.close();
    const pro = await start(2, { key: KEYS.pro, word: 'full' });
    const c = await hello(pro);
    say(c.first?.type === 'assistant-mode' && c.first.mode === 'full', `2. a Pro key, switch on: admitted in Full (${JSON.stringify(c.first)})`);
    c.ws.close();

    // 3. Home, switch off.
    const homeOff = await start(3, { key: KEYS.home, word: 'off' });
    const d = await hello(homeOff);
    say(d.first?.type === 'denied' && d.first.reason === 'assistant-off', `3. a Home key, switch off: refused as off (${JSON.stringify(d.first)})`);

    // 4. The key removed under a linked assistant.
    const e = await hello(home);
    const linked = e.first?.type === 'assistant-mode' && e.first.mode === 'play';
    const res = await fetch(`http://127.0.0.1:${home.at}/license-deactivate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    for (let i = 0; i < 40 && !e.closed; i++) await sleep(100);
    const offSaid = e.seen.find((m) => m.type === 'assistant-mode' && m.mode === 'off');
    say(linked && res.ok && e.closed && offSaid?.reason === 'assistant-needs-licence', `4. the key removed: the show said off for the licence and closed the link within 4 s (linked ${linked}, remove ${res.status}, closed ${e.closed}, said ${JSON.stringify(offSaid ?? null)})`);
    const f = await hello(home);
    say(f.first?.type === 'denied' && f.first.reason === 'assistant-needs-licence', `4. after it, a new hello is refused for the licence (${JSON.stringify(f.first)})`);

    // 5. A developer's show.
    const dev = await start(4, { key: null, word: 'suggest', enforced: false });
    const g = await hello(dev);
    say(g.first?.type === 'assistant-mode' && g.first.mode === 'suggest', `5. a developer's show with no key is Pro: admitted (${JSON.stringify(g.first)})`);
    g.ws.close();

    // 6. The Show menu's writer.
    const { writeAssistantSwitch } = await import(`${pathToFileURL(join(serverDir, 'assistantLicence.js')).href}?${base}`);
    const { readAssistantMode } = await import(pathToFileURL(join(serverDir, 'assistant.js')).href);
    const file = join(dir, `menu-${base}`);
    const freeFull = writeAssistantSwitch(file, 'full', 'free');
    const nullPlay = writeAssistantSwitch(file, 'play', null);
    const freeOff = writeAssistantSwitch(file, 'off', 'free');
    const offRead = readAssistantMode({}, file);
    const bad = writeAssistantSwitch(file, 'everything', 'pro');
    const homeFull = writeAssistantSwitch(file, 'full', 'home');
    say(!freeFull.ok && !nullPlay.ok && freeOff.ok && offRead === 'off', `6. below Home the menu writes only off (free full ${freeFull.ok}, unread play ${nullPlay.ok}, free off ${freeOff.ok}, read ${offRead})`);
    say(!bad.ok && homeFull.ok && readAssistantMode({}, file) === 'full', `6. an unknown word is never written; Home writes the word the server reads (${bad.ok}, ${homeFull.ok}, ${readAssistantMode({}, file)})`);
  } finally {
    for (const s of shows) s.stop();
  }
}

// ── Mutants ────────────────────────────────────────────────────────────

const MUTANTS = [
  { name: 'the hello asks no licence', file: 'assistantLicence.js', find: '  if (!assistantLicensed(tier)) return ASSISTANT_DENIED.licence;\n', put: '', line: '1. no key, switch on' },
  { name: 'Free counts as licensed', file: 'assistantLicence.js', find: "new Set(['home', 'pro'])", put: "new Set(['free', 'home', 'pro'])", line: '1. no key, switch on' },
  { name: 'a key removed leaves the mode on', file: 'remote-server.js', find: 'const mode = effectiveAssistantMode(word, showTier);', put: 'const mode = word;', line: '4. the key removed' },
  { name: 'the reason is not said', file: 'remote-server.js', find: "...(licence ? { reason: 'assistant-needs-licence' } : {})", put: '', line: '4. the key removed' },
  { name: 'a key removed leaves the socket open', file: 'remote-server.js', find: "if (mode === 'off') for (const c of wss.clients) if (roles.get(c) === 'assistant') c.terminate();", put: '', line: '4. the key removed' },
  { name: 'the menu writes on below Home', file: 'assistantLicence.js', find: "  if (mode !== 'off' && !assistantLicensed(tier)) return { ok: false, why: ASSISTANT_DENIED.licence };\n", put: '', line: '6. below Home' },
  { name: 'the menu writes any word', file: 'assistantLicence.js', find: '  if (!ASSISTANT_MODES.includes(mode)) return { ok: false, why: `unknown mode: ${mode}` };\n', put: '', line: '6. an unknown word' },
];

const results = [];
const work = mkdtempSync(join(tmpdir(), 'assistant-licence-'));
try {
  await scenario(join(ROOT, 'server'), BASE_PORT, work, results);
  for (const r of results) console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.line}`);
  if (MUTANTS_ON) {
    console.log('\nmutants');
    let n = 1;
    for (const m of MUTANTS) {
      const copy = join(ROOT, 'scratch', `assistant-licence-mutant-${n}`);
      rmSync(copy, { recursive: true, force: true });
      cpSync(join(ROOT, 'server'), copy, { recursive: true });
      const path = join(copy, m.file);
      const text = readFileSync(path, 'utf8');
      if (!text.includes(m.find)) { results.push({ ok: false, line: `mutant "${m.name}": its text is not in ${m.file} any more` }); console.log(`FAIL mutant "${m.name}": text not found`); n++; continue; }
      writeFileSync(path, text.replace(m.find, m.put));
      const out = [];
      try { await scenario(copy, BASE_PORT + 10 * n, work, out); } catch (error) { out.push({ ok: false, line: `the scenario threw: ${error.message}` }); }
      const killed = out.some((r) => !r.ok && r.line.startsWith(m.line));
      results.push({ ok: killed, line: `mutant "${m.name}" fails "${m.line}"` });
      console.log(`${killed ? 'ok  ' : 'FAIL'} mutant "${m.name}" fails "${m.line}"`);
      rmSync(copy, { recursive: true, force: true });
      n++;
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
