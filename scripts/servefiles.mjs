#!/usr/bin/env node
/**
 * The show server hands out a file the way a media player asks for one
 * (PLAN.md 54r-1n-s6).
 *
 *   npm run servefiles   (a few seconds; no build, no GPU, no browser)
 *
 * Found 2026-12-25 in the native Mac app's three-hour soak: the shelf song's
 * clock ran from 60 s to 10,864 s, on a song 386 s long, without an error and
 * without ever ending, while the ear read exactly 0 all night. Looking for why,
 * the show server was found to answer `/music/*.mp3` as
 * `application/octet-stream`, with no length, and a Range request with the whole
 * file and a 200. Chromium shrugs at all three, so no browser check ever saw it.
 * WebKit's player asks for bytes 0-1 first, to learn a file's length and whether
 * it can be had in parts. Whether that is also what silenced the ear is the
 * Mac's to say (docs/plan/needs/54r-1n-s6-mbp.md); a server owes a player these
 * answers either way.
 *
 * So this asks the real server (`server/remote-server.js`, the one inside the
 * Mac app, with a small folder in place of `dist`) the questions a player asks,
 * over a real socket, and compares the bytes that come back with the bytes in
 * the file. A status code alone would pass a server that says 206 and then
 * sends the wrong part.
 *
 * It says nothing about whether WebKit then makes sound: that is read on a Mac,
 * by the `sound` field of `npm run nativesoak`'s page rows.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.SERVEFILES_PORT ?? 4391);
const DIR = mkdtempSync(join(tmpdir(), 'servefiles-'));
const DIST = join(DIR, 'dist');
/** Large enough that a dropped request leaves the server mid-file, with bytes that say where they came from. */
const SIZE = 3_000_017;
const SONG = Buffer.alloc(SIZE);
for (let i = 0; i < SIZE; i++) SONG[i] = (i * 31 + (i >> 8) * 17) & 255;
const PAGE = '<!doctype html><title>the show</title>';
mkdirSync(join(DIST, 'music'), { recursive: true });
writeFileSync(join(DIST, 'index.html'), PAGE);
writeFileSync(join(DIST, 'music', 'song.mp3'), SONG);
writeFileSync(join(DIST, 'empty.json'), '');

let failed = 0;
let total = 0;
const check = (name, ok, detail = '') => {
  total++;
  if (!ok) failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const env = {
  ...process.env, PORT: String(PORT), REMOTE_DIST: DIST, OSC_PORT: '0', DAW_BRIDGE_PORT: '0',
  SHOW_KEY_FILE: join(DIR, 'show-key'), TLS_DIR: join(DIR, 'tls'), CHROMAGLASS_BONJOUR: '0',
};
for (const k of ['SHOW_KEY', 'ARTNET_HOST', 'HTTPS_PORT', 'ARTNET_IN', 'OSC_IN', 'OSC_OUT']) delete env[k];
const server = spawn(process.execPath, [join(ROOT, 'server/remote-server.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
let said = '';
server.stdout.on('data', (d) => { said += d; });
server.stderr.on('data', (d) => { said += d; });

/** One request, whole answer. */
const ask = (path, { method = 'GET', range } = {}) => new Promise((done, fail) => {
  const req = request({ host: '127.0.0.1', port: PORT, path, method, headers: range ? { Range: range } : {} }, (res) => {
    const parts = [];
    res.on('data', (d) => parts.push(d));
    res.on('end', () => done({ code: res.statusCode, h: res.headers, body: Buffer.concat(parts) }));
    res.on('error', fail);
  });
  req.on('error', fail);
  req.setTimeout(10_000, () => req.destroy(new Error(`${method} ${path} did not answer in 10 s`)));
  req.end();
});
const say = (r) => `${r.code}, type ${r.h['content-type'] ?? 'none'}, length ${r.h['content-length'] ?? 'none'}, range ${r.h['content-range'] ?? 'none'}, ${r.body.length} bytes`;
const same = (r, from, to) => r.body.equals(SONG.subarray(from, to + 1));

try {
  let up = false;
  for (let i = 0; i < 100 && !up; i++) {
    up = await ask('/').then((r) => r.code === 200, () => false);
    if (!up) await wait(100);
  }
  if (!up) throw new Error(`the show server never answered:\n${said.slice(-800)}`);

  const S = '/music/song.mp3';
  const whole = await ask(S);
  check('a song is served as a sound file, not as unnamed bytes', whole.h['content-type'] === 'audio/mpeg', say(whole));
  check('a whole file says how long it is and that it can be asked for in parts',
    whole.code === 200 && whole.h['content-length'] === String(SIZE) && whole.h['accept-ranges'] === 'bytes' && same(whole, 0, SIZE - 1), say(whole));

  const probe = await ask(S, { range: 'bytes=0-1' });
  check("a player's first question, bytes 0-1, gets two bytes and the file's whole length",
    probe.code === 206 && probe.h['content-range'] === `bytes 0-1/${SIZE}` && probe.h['content-length'] === '2' && same(probe, 0, 1), say(probe));
  const mid = await ask(S, { range: 'bytes=1500000-1565535' });
  check('a part from the middle is that part, byte for byte',
    mid.code === 206 && mid.h['content-range'] === `bytes 1500000-1565535/${SIZE}` && same(mid, 1500000, 1565535), say(mid));
  const rest = await ask(S, { range: 'bytes=2900000-' });
  check('an open-ended part runs to the end', rest.code === 206 && same(rest, 2900000, SIZE - 1), say(rest));
  const tail = await ask(S, { range: 'bytes=-128' });
  check('the last 128 bytes are the last 128 bytes', tail.code === 206 && same(tail, SIZE - 128, SIZE - 1), say(tail));
  const past = await ask(S, { range: `bytes=${SIZE}-` });
  check('a part past the end is refused with the length', past.code === 416 && past.h['content-range'] === `bytes */${SIZE}` && past.body.length === 0, say(past));
  const head = await ask(S, { method: 'HEAD' });
  check('HEAD gives the length and no body', head.code === 200 && head.h['content-length'] === String(SIZE) && head.body.length === 0, say(head));

  // What was already right stays right.
  const page = await ask('/');
  check('the page itself is still served, as html, never cached', page.code === 200 && page.body.toString() === PAGE
    && page.h['content-type'] === 'text/html; charset=utf-8' && page.h['cache-control'] === 'no-cache', say(page));
  const deep = await ask('/some/route');
  check('an address with no file is still the page', deep.code === 200 && deep.body.toString() === PAGE, say(deep));
  const empty = await ask('/empty.json');
  check('an empty file is an empty answer', empty.code === 200 && empty.h['content-length'] === '0' && empty.body.length === 0, say(empty));

  // A player drops its request on every seek and every change of song. A read
  // stream that is only piped is then never closed; the night of a show has
  // hundreds of them. /proc is Linux's, so a Mac says so and does not count.
  const fds = () => { try { return readdirSync(`/proc/${server.pid}/fd`).length; } catch { return null; } };
  const before = fds();
  if (before === null) console.log('      (open files not counted: no /proc on this machine)');
  else {
    for (let i = 0; i < 30; i++) {
      await new Promise((done) => {
        const req = request({ host: '127.0.0.1', port: PORT, path: S }, (res) => { res.once('data', () => { req.destroy(); }); res.on('error', () => {}); res.on('close', done); });
        req.on('error', () => {});
        req.end();
      });
    }
    await wait(500);
    const after = fds();
    check('thirty dropped requests leave no file open', after - before <= 2, `${before} open before, ${after} after`);
  }
} catch (e) {
  check('the run finished', false, e.message);
} finally {
  server.kill();
  rmSync(DIR, { recursive: true, force: true });
}
console.log(`\n${total - failed} of ${total} ok`);
process.exit(failed ? 1 : 0);
