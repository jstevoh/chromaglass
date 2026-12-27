/**
 * The three examples, held to the stand-in: the lines of `npm run kit` that run
 * what a stranger will copy (docs/link.md; PLAN 61a-1, built by 61a-8).
 *
 * An example is the part of a kit people actually read, and the part that rots
 * unseen, because nobody runs it again after the day it is written. Two of
 * these run on a board this repository has not got. So the half of a board's
 * code that can be wrong about the link, what it says and what it makes of what
 * it hears, is kept apart from the half that drives pins and WiFi, and that
 * half is compiled here with the computer's own compiler and sat in front of
 * the stand-in. Compiling for the board itself is 61a-8's own to do: the
 * board's tools are a download of their own.
 *
 * The shape this asks for:
 *
 *   kit/examples/web-light/index.html   one file. The lamp is the element
 *       `#light`: its background is the plate's colour times `master`, and its
 *       `data-beat` is the number of the last beat. Served by the stand-in at
 *       /examples/web-light/. It pairs once and keeps its key.
 *   kit/examples/esp32-strip/           a strip of lights.
 *   kit/examples/esp32-knobs/           a box of knobs.
 *       each with `link.h`, which holds everything about the link and nothing
 *       about a board (no Arduino.h); the `.ino` that includes it; and
 *       `host.cpp`, which includes it too and stands in for the board, a line
 *       at a time on stdin and stdout:
 *         in   open -            connected, and no key is kept
 *         in   open device-…     connected, with the key that was kept
 *         in   {…}               a message from the show
 *         in   knob 0 0.5        knob 0 is at half its travel (the knobs only)
 *         in   tick              ten milliseconds have gone by
 *         out  {…}               a message to the show
 *         out  keep device-…     the key to keep through a power cut
 *         out  light 204 51 102  the strip's colour, 0 to 255 (the strip only)
 *       Knob 0 turns `spinRpm`, over the whole of its range.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gadget, sleep } from './linkscript.mjs';
import { kitAlone, pair, standIn } from './kitstand.mjs';

export const EXAMPLES = ['web-light/index.html', 'esp32-strip/link.h', 'esp32-strip/host.cpp', 'esp32-knobs/link.h', 'esp32-knobs/host.cpp'].map((f) => `kit/examples/${f}`);

/** The lamp's colour for one report: the plate's, as bright as the plate is. */
const lampOf = (f) => ['red', 'green', 'blue'].map((k) => Math.round(255 * f.colour[k] * f.master));
/** How far a colour is from the nearest of the reports of the last half second, so a lamp a few reports behind is right and a lamp of another colour is not. */
const farFrom = (rgb, feeds) => Math.min(...feeds.map((f) => Math.max(...lampOf(f).map((v, i) => Math.abs(v - rgb[i])))));

/** One board's own code, compiled here, on the end of a gadget's connection. */
function board(bin, port, key) {
  const g = gadget(port);
  const child = spawn(bin, { stdio: ['pipe', 'pipe', 'inherit'] });
  const b = { g, sent: [], lights: [], kept: null, tell: (line) => child.stdin.write(`${line}\n`) };
  let part = '';
  child.stdout.on('data', (d) => {
    part += d;
    const lines = part.split('\n'); part = lines.pop();
    for (const line of lines) {
      if (line.startsWith('{')) { b.sent.push({ at: performance.now(), text: line }); g.send(line); }
      else if (line.startsWith('keep ')) b.kept = line.slice(5).trim();
      else if (line.startsWith('light ')) b.lights.push({ at: performance.now(), rgb: line.slice(6).trim().split(/\s+/).map(Number) });
    }
  });
  child.stdin.on('error', () => {});
  g.ws.on('message', (d) => b.tell(String(d)));
  const beat = setInterval(() => b.tell('tick'), 10);
  b.start = async () => { await g.open(); b.tell(`open ${key ?? '-'}`); };
  /** The key goes to the board's program and back by its own pipe, so it can land just after the welcome does. */
  b.keeps = async () => { for (let i = 0; i < 100 && !b.kept; i++) await sleep(10); return b.kept; };
  b.stop = () => { clearInterval(beat); g.drop(); child.kill(); };
  return b;
}

const said = (m) => (m ? JSON.stringify(m).slice(0, 140) : 'nothing');

async function stripRows(bin, port) {
  const rows = [];
  let b = board(bin, port);
  await b.start();
  const w = await b.g.next('welcome', 4000, 0);
  await b.keeps();
  rows.push(['strip: it pairs, and keeps its key', w?.mode === 'listen' && /^device-[0-9a-f]{32}$/.test(b.kept ?? ''), `${said(w)}, ${b.kept ? 'kept' : 'nothing kept'}`]);
  await sleep(3000);
  // Each colour it lit against the reports it had in the half second before.
  const feeds = b.g.of('feed');
  const far = b.lights.slice(5).map((l) => farFrom(l.rgb, feeds.filter((f) => f.at <= l.at && f.at > l.at - 500).map((f) => f.m)));
  rows.push(['strip: it shows the plate’s colour, as bright as the plate is', far.length > 20 && Math.max(...far) <= 2, `${b.lights.length} colours shown, the furthest off ${far.length ? Math.max(...far) : '-'} of 255`]);
  const kept = b.kept;
  b.stop();
  b = board(bin, port, kept);
  await b.start();
  const again = await b.g.next((m) => m.type === 'welcome' || m.type === 'device-code' || m.type === 'denied', 4000, 0);
  rows.push(['strip: after a power cut its key is enough', again?.type === 'welcome', said(again)]);
  // A field this gadget has never heard of, with a name longer than anything it knows: the link may add one any day.
  b.g.drop(); await sleep(300);
  const lit = b.lights.length;
  b.tell(JSON.stringify({ type: 'feed', ['a name nobody has thought of yet '.repeat(3)]: 1, colour: { red: 1, green: 0.5, blue: 0, ['another long name '.repeat(3)]: 2 }, master: 1 }));
  await sleep(300);
  rows.push(['strip: a field it does not know costs it nothing', b.lights.length === lit + 1 && String(b.lights.at(-1).rgb) === '255,128,0', `lit ${b.lights.length - lit} times, the last ${b.lights.at(-1)?.rgb}`]);
  // And then nobody speaks: a show closed in a dark room must not leave its lights on.
  await sleep(4000);
  const end = b.lights.at(-1), wait = (end?.at ?? 0) - (b.lights.at(-2)?.at ?? 0);
  rows.push(['strip: when the show goes quiet the light goes out', String(end?.rgb) === '0,0,0' && wait > 1000, `${end?.rgb}, ${(wait / 1000).toFixed(1)} s after the last colour`]);
  b.stop();
  return rows;
}

async function knobRows(bin, port) {
  const rows = [];
  const b = board(bin, port);
  await b.start();
  const w = await b.g.next('welcome', 4000, 0);
  await b.keeps();
  rows.push(['knobs: they pair, to play', w?.mode === 'play' && !!b.kept, said(w)]);
  // A knob turned all the way over two seconds, read a hundred times a second as a board would.
  for (let i = 0; i <= 200; i++) { b.tell(`knob 0 ${(i / 200).toFixed(3)}`); await sleep(10); }
  await sleep(2500);
  const answers = b.g.of('answer').map((r) => r.m), dials = b.sent.filter((s) => /"dial"/.test(s.text));
  const no = answers.filter((a) => a.ok !== true);
  rows.push(['knobs: a knob swept from end to end is sent at a pace the show takes', dials.length >= 3 && !no.length, `${dials.length} messages, ${no.length} refused${no[0] ? `: ${no[0].words}` : ''}`]);
  const from = b.g.got.length;
  b.g.send({ type: 'read', id: 9001, dials: ['spinRpm'] });
  const read = await b.g.next((m) => m.type === 'answer' && m.id === 9001, 2000, from);
  rows.push(['knobs: and where it stopped is where the dial ends', Math.abs((read?.dials?.spinRpm ?? NaN) - 45) < 0.2, `the end of its travel is 45, the dial says ${read?.dials?.spinRpm}`]);
  const before = b.sent.length;
  await sleep(2000);
  rows.push(['knobs: a knob nobody touches sends nothing', b.sent.length === before, `${b.sent.length - before} messages in two seconds`]);
  // A still knob on a real board reads a few counts of 4095 up and down, at its stop and away from it.
  const noise = b.sent.length;
  for (let i = 0; i < 100; i++) { b.tell(`knob 0 ${(1 - (i % 5) / 1000).toFixed(3)}`); await sleep(10); }
  rows.push(['knobs: the noise of a knob at its stop sends nothing', b.sent.length === noise, `${b.sent.length - noise} messages from a reading 0.004 unsteady`]);
  // A turn the show refused for its pace, by a knob that then rests: only the gadget knows it was lost.
  await sleep(1200);
  const turn = b.sent.length;
  b.tell('knob 0 0.25'); await sleep(200);
  const lost = JSON.parse(b.sent[turn]?.text ?? '{}');
  b.tell(JSON.stringify({ type: 'answer', id: lost.id, ok: false, reason: 'pace', words: 'too fast: at most 4 setting changes a second' }));
  await sleep(2000);
  const after = b.sent.slice(turn + 1).map((x) => JSON.parse(x.text));
  rows.push(['knobs: a turn refused for its pace is sent once more', !!lost.id && after.length === 1 && after[0].dials?.spinRpm === lost.dials.spinRpm, `${after.length} more, ${said(after[0])}`]);
  b.stop();
  return rows;
}

async function webRows(browser, port) {
  const rows = [];
  const page = await browser.newPage();
  // The page's own connection, within reach, so that it can be cut from under it.
  await page.addInitScript(() => { const Real = WebSocket; window.WebSocket = class extends Real { constructor(...a) { super(...a); window.itsSocket = this; } }; });
  const hellos = [], away = [], wrong = [];
  page.on('websocket', (ws) => ws.on('framesent', ({ payload }) => { try { const m = JSON.parse(payload); if (m.type === 'hello') hellos.push(m); } catch { /* not ours */ } }));
  page.on('request', (r) => { const u = r.url(); if (!/^(data|blob):/.test(u) && new URL(u).host !== `127.0.0.1:${port}`) away.push(u); });
  page.on('pageerror', (e) => wrong.push(e.message));
  // A second gadget hears the same show at the same time, and is what the lamp is compared with.
  const ear = await pair(port, { wants: 'listen', name: 'Ear' });
  try {
    await page.goto(`http://127.0.0.1:${port}/examples/web-light/`, { timeout: 8000 });
    await page.waitForSelector('#light', { state: 'attached', timeout: 4000 });
    await sleep(2500);
    const far = [], shades = new Set(), beats = [];
    for (let i = 0; i < 30; i++) {
      const lamp = await page.evaluate(() => { const e = document.querySelector('#light'); return { rgb: getComputedStyle(e).backgroundColor, beat: Number(e.dataset.beat) }; });
      const rgb = (lamp.rgb.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number), now = performance.now();
      shades.add(lamp.rgb);
      far.push(farFrom(rgb, ear.g.of('feed').filter((r) => r.at > now - 500).map((r) => r.m)));
      beats.push(lamp.beat - (ear.g.of('beat').at(-1)?.m.n ?? NaN));
      await sleep(100);
    }
    rows.push(['web page: the lamp is the plate’s colour, as bright as the plate is', shades.size > 3 && Math.max(...far) <= 3, `${shades.size} colours, the furthest off ${Math.max(...far)} of 255`]);
    rows.push(['web page: it has the beat', beats.filter((d) => d === 0).length >= 27, `the same beat ${beats.filter((d) => d === 0).length} times of 30`]);
    await page.reload(); await sleep(1500);
    rows.push(['web page: it pairs once, and comes back with its key', hellos.length === 2 && hellos[0].pair === true && /^device-/.test(hellos[1].key ?? ''), hellos.map((h) => (h.key ? 'a key' : h.pair ? 'pairing' : 'neither')).join(', then ') || 'no hello']);
    // Reconnect, while connected: one new connection, and then peace. The first retry would come five seconds on.
    await page.click('#reconnect'); await sleep(6500);
    rows.push(['web page: Reconnect connects once, and stays', hellos.length === 3 && !page.isClosed(), `${hellos.length - 2} more ${hellos.length === 3 ? 'hello' : 'hellos'} in six seconds`]);
    // Beats seven times a second, as a fast roll makes them: a light that answers each one flashes at a rate that can
    // bring on a seizure. Three in any second is the most the show itself allows, so it is the most a copy of this does.
    const pulses = await page.evaluate(async () => {
      const ring = document.querySelector('#ring'), at = []; let on = false;
      new MutationObserver(() => { const now = ring.classList.contains('beat'); if (now && !on) at.push(performance.now()); on = now; }).observe(ring, { attributes: true });
      for (let n = 1; n <= 25; n++) { window.itsSocket.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ type: 'beat', n }) })); await new Promise((r) => setTimeout(r, 135)); }
      return at;
    });
    const most = Math.max(0, ...pulses.map((t) => pulses.filter((u) => u >= t && u < t + 1000).length));
    rows.push(['web page: however fast the beats, it flashes at most three times in a second', most >= 2 && most <= 3, `${most} in the busiest second, ${pulses.length} in all`]);
    // The line goes dead: dark within the four seconds, which is before it has come back.
    const lamp = () => page.evaluate(() => getComputedStyle(document.querySelector('#light')).backgroundColor);
    const lit = await lamp();
    await page.evaluate(() => window.itsSocket.close()); await sleep(4000);
    const out = await lamp();
    rows.push(['web page: when the show goes quiet the lamp goes out', lit !== 'rgb(0, 0, 0)' && out === 'rgb(0, 0, 0)', `${lit}, then ${out}`]);
    rows.push(['web page: it asks nobody else for anything, and has no error', !away.length && !wrong.length, away[0] ?? wrong[0] ?? 'all from the stand-in']);
  } catch (e) { rows.push(['web page: it opens', false, e.message.split('\n')[0]]); }
  ear.g.drop();
  await page.close();
  return rows;
}

export async function exampleRows(browser, port) {
  const rows = EXAMPLES.filter((f) => !existsSync(f)).map((f) => [`${f} is there`, false, 'missing']);
  if (rows.length) return rows;
  const kit = kitAlone(), out = mkdtempSync(join(tmpdir(), 'kit-bin-'));
  const show = await standIn(kit.dir, port, ['--seed', '7']);
  try {
    if (!show.info) return [['the stand-in starts', false, show.said()]];
    rows.push(...await webRows(browser, port));
    for (const [name, run] of [['esp32-strip', stripRows], ['esp32-knobs', knobRows]]) {
      const dir = `kit/examples/${name}`;
      const ino = readdirSync(dir).find((f) => f.endsWith('.ino'));
      rows.push([`${name}: the board's own sketch and the program run here share link.h, which knows no board`,
        !!ino && [ino, 'host.cpp'].every((f) => /#include\s+"link\.h"/.test(readFileSync(join(dir, f), 'utf8'))) && !/#include\s*[<"]Arduino\.h/.test(readFileSync(join(dir, 'link.h'), 'utf8')), ino ?? 'no .ino']);
      // Two things about the socket library no compiler sees, both found by running it on a computer (61a-8): its
      // interval holds back the first connection as well as the next, and by itself it says `Origin: file://`,
      // which the show answers with a 403. Reading the sketch for them is thin, but the library is not here to run.
      const sketch = ino ? readFileSync(join(dir, ino), 'utf8') : '';
      rows.push([`${name}: its sketch lets the first connection through, and does not claim to be a web page`,
        /setReconnectInterval\(0\);\s*webSocket\.loop\(\);/.test(sketch) && /setExtraHeaders\(""\);/.test(sketch), /setExtraHeaders/.test(sketch) ? 'both said' : 'left to the library']);
      const bin = join(out, name);
      const made = spawnSync('c++', ['-std=c++17', '-Wall', '-Wextra', '-Werror', '-O1', '-o', bin, join(dir, 'host.cpp')], { encoding: 'utf8' });
      rows.push([`${name}: it compiles with every warning on`, made.status === 0, made.status === 0 ? 'c++ -Wall -Wextra' : (made.error?.message ?? made.stderr.split('\n').find((l) => /error/.test(l)) ?? made.stderr.slice(0, 200))]);
      if (made.status === 0) rows.push(...await run(bin, port));
    }
  } catch (e) { rows.push(['the examples ran to their end', false, e.stack?.split('\n').slice(0, 2).join(' ') ?? String(e)]); } finally {
    await show.stop(); kit.gone(); rmSync(out, { recursive: true, force: true });
  }
  return rows;
}
