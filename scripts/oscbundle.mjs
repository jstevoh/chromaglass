/**
 * A bundle from another program is one cue, however full the line is
 * (PLAN 54i-2e-straddle).
 *
 * A sequencer sends "turn the colour green, then drop" as one OSC bundle, with
 * one time tag, and the OSC spec says its messages happen together. When the
 * tag is ahead of now the show server holds each message on a line until that
 * time (54i-2e), and the line has 256 places so a flood cannot pile up on it
 * (54i-2e-cap). The cap is asked message by message, so a bundle that arrives
 * with fewer places left than it has messages is cut in two: its first messages
 * wait for their time and its last ones, for which there was no place, go at
 * once. With one place left the colour waits and the drop does not, so the drop
 * lands in the colour before it, most of a second early, and the colour changes
 * later on its own. Read on the shipped server: 64 messages sent with 32 places
 * left, 32 of them out within a few ms and 32 of them 700 ms later, the second
 * half first.
 *
 * What is asked: a bundle goes as one. Either all of it waits for its time or
 * all of it goes at arrival, in the order it was written, each stamped with
 * whichever it was. Which of the two is the builder's choice, so the check takes
 * either; what a full line may not do is choose for each message apart.
 *
 * What must stay, and what the cheap ways round would break:
 *   - The cap. Taking it off keeps every bundle whole. So a flood is sent, ten
 *     bundles of 64 for one moment, and no more than the cap and one bundle may
 *     wait; the rest must have gone at arrival. And 256 cues of two, which a cap for
 *     big bundles alone would let through.
 *   - The holding. Passing everything at arrival keeps every bundle whole too.
 *     So a bundle with room waits, and the flood fills the line to within one
 *     bundle of the cap at least.
 *   - Nothing lost, nothing twice, and each held message out at its own time.
 *   - A bundle inside a bundle has its own time, and keeps it.
 *
 * This is the real server (server/remote-server.js) with a display joined over
 * its socket and bundles sent over UDP, not a call into the line: the cut is in
 * the loop that reads a datagram, as much as in the line itself. `npm run
 * remotestamp` section 3 asks the cap of one message at a time and stays as it
 * is. Its rule for one loose message past a full line (it goes at arrival) is a
 * bundle of one here.
 *
 *   npm run oscbundle -- --owed=straddle   the state of main
 *   npm run oscbundle                      once it is built
 *
 * `--owed=<id>` names a line that is known to fail and is waiting to be built. It
 * is printed as `owed` and does not fail the run, a named line that passes fails
 * it until the name is taken out, and a miss other than today's fails it too.
 */
import { spawn } from 'node:child_process';
import { createSocket } from 'node:dgram';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import WebSocket from 'ws';
import { encodeOsc, OSC_HELD_MAX, NTP_UNIX_OFFSET_S } from '../server/osc.js';
import { port } from './ports.mjs';

const IDS = ['straddle'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed ${name} — ${detail}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A bundle by hand, against the spec: one time tag, then each element behind its length. */
const bundle = (unixMs, elements) => {
  const head = Buffer.alloc(16), s = Math.floor(unixMs / 1000);
  head.write('#bundle\0', 0, 'ascii');
  head.writeUInt32BE(s + NTP_UNIX_OFFSET_S, 8);
  head.writeUInt32BE(Math.round(((unixMs - s * 1000) / 1000) * 2 ** 32) >>> 0, 12);
  return Buffer.concat([head, ...elements.flatMap((e) => { const n = Buffer.alloc(4); n.writeInt32BE(e.length); return [n, e]; })]);
};
// Each drop is told apart by its x. 2048 places over the plate's width, more
// than any scene here sends.
const drop = (i) => encodeOsc('/chromaglass/drop', [i / 2048, 0.5]);
const nOf = (m) => Math.round(m.x * 2048);
const run = (from, n) => Array.from({ length: n }, (_, k) => from + k);
const PER = 64;
/** How far ahead a bundle is tagged. Under the server's one-second bar for a clock it does not believe, and long beside a datagram's trip. */
const LEAD = 700;
/** A message out in the first half of the wait went at arrival. */
const atOnce = (m, sent) => m._rx - sent < LEAD / 2;

const SHOW_KEY = '24681357';
const showPort = port(4680, 'OSCBUNDLE_PORT'), oscPort = port(4681, 'OSCBUNDLE_OSC_PORT');
const dir = mkdtempSync(join(tmpdir(), 'oscbundle-'));
mkdirSync(join(dir, 'dist'), { recursive: true });
writeFileSync(join(dir, 'assistant'), 'play\n');
const env = { ...process.env, REMOTE_DIST: join(dir, 'dist'), PORT: String(showPort), SHOW_KEY, SHOW_KEY_FILE: join(dir, 'key'), OSC_PORT: String(oscPort), OSC_BIND: '127.0.0.1', CHROMAGLASS_ASSISTANT_FILE: join(dir, 'assistant') };
delete env.CHROMAGLASS_ASSISTANT;
const proc = spawn(process.execPath, [resolve('server/remote-server.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
let log = '';
proc.stdout.on('data', (d) => { log += d; });
proc.stderr.on('data', (d) => { log += d; });
const udp = createSocket('udp4');
let ws;
try {
  let info = null;
  for (let i = 0; i < 100 && !info?.displayKey; i++) {
    await sleep(100);
    try { info = await (await fetch(`http://127.0.0.1:${showPort}/remote-info.json`)).json(); } catch { /* not yet */ }
  }
  if (!info?.displayKey) throw new Error(`the show server did not start on ${showPort}:\n${log.slice(-600)}`);
  const got = [];
  let pongs = [];
  ws = new WebSocket(`ws://127.0.0.1:${showPort}/remote-ws`, { headers: { Host: `127.0.0.1:${showPort}` } });
  ws.on('message', (d) => {
    const _rx = performance.now();
    let m; try { m = JSON.parse(String(d)); } catch { return; }
    if (m.type === 'clock-pong') pongs.push({ rtt: _rx - m.t0, off: m.t1 - (m.t0 + _rx) / 2 });
    else if (m.type === 'drop' || m.type === 'dye' || m.type === 'patch') got.push({ ...m, _rx });
  });
  await new Promise((ok, no) => { ws.on('error', no); ws.on('open', ok); });
  ws.send(JSON.stringify({ type: 'hello', role: 'display', key: info.displayKey }));
  await sleep(200);
  // The server's clock against this one, from the quickest of eight round trips.
  for (let i = 0; i < 8; i++) { ws.send(JSON.stringify({ type: 'clock-ping', t0: performance.now() })); await sleep(15); }
  const { rtt, off } = pongs.sort((a, b) => a.rtt - b.rtt)[0] ?? {};
  check('the server answers, and its clock is known', Number.isFinite(off) && rtt < 20, `round trip ${rtt?.toFixed(1)} ms`);
  const stampOf = (m) => m.at - off;

  const send = (buf) => new Promise((r) => udp.send(buf, oscPort, '127.0.0.1', r));
  const all = async (n, ms = LEAD * 3) => { for (let t = 0; t < ms && got.length < n; t += 10) await sleep(10); await sleep(60); };
  /** Leave the line with `left` places, all of its messages for one moment, in datagrams of 64 so a burst cannot overrun the socket. */
  const fill = async (tag, left) => {
    const n = OSC_HELD_MAX - left;
    for (let i = 0; i < n; i += PER) await send(bundle(tag, run(i, Math.min(PER, n - i)).map(drop)));
    return n;
  };
  /** A bundle's messages as the display got them, and which way each went. */
  const read = (mine, sent) => {
    const now = mine.filter((m) => atOnce(m, sent)).length;
    const times = mine.map((m) => m._rx - sent);
    return { now, held: mine.length - now, first: Math.min(...times), last: Math.max(...times) };
  };
  const inOrder = (ns, want) => ns.length === want.length && ns.every((n, i) => n === want[i]);
  /** Each stamped with the moment it went: the hand laid with a stamp ahead of it is one the display does not believe. */
  const stamped = (list) => list.every((m) => Math.abs(m._rx - stampOf(m)) <= 150 && stampOf(m) <= m._rx + 3);

  console.log('\nWith room');
  {
    got.length = 0;
    const tag = Date.now() + LEAD, sent = performance.now(), want = run(1000, PER);
    await send(bundle(tag, want.map(drop)));
    await all(PER);
    const r = read(got, sent);
    check('a bundle with room waits for its time, whole and in order', r.held === PER && inOrder(got.map(nOf), want) && r.first >= LEAD - 10 && stamped(got), `${r.held} of ${PER} held, out ${r.first.toFixed(0)} to ${r.last.toFixed(0)} ms after it was sent, for a tag ${LEAD} ahead`);

    got.length = 0;
    const t2 = Date.now(), s2 = performance.now();
    await send(bundle(t2 + 500, [drop(1), bundle(t2 + 250, [drop(2)]), drop(3)]));
    await all(3);
    const at = Object.fromEntries(got.map((m) => [nOf(m), m._rx - s2]));
    check('a bundle inside it keeps its own, sooner time', got.length === 3 && nOf(got[0]) === 2 && at[2] >= 240 && at[2] < 400 && at[1] >= 490 && at[3] >= at[1], `inner tagged 250 ms ahead out at ${at[2]?.toFixed(0)}, outer tagged 500 out at ${at[1]?.toFixed(0)} and ${at[3]?.toFixed(0)}`);
  }

  console.log('\nWith the line nearly full');
  {
    // One place, and a cue of two: a colour, then the drop that is to land in it.
    got.length = 0;
    const tag = Date.now() + LEAD;
    const n = await fill(tag, 1);
    const sent = performance.now();
    await send(bundle(tag, [encodeOsc('/chromaglass/dye', ['#00ff00']), drop(1500)]));
    await all(n + 2);
    const cue = got.filter((m) => m.type !== 'drop' || nOf(m) === 1500), r = read(cue, sent);
    const colourFirst = cue.length === 2 && cue[0].type !== 'drop';
    const lost = n + 2 - got.length;
    const two = { ok: colourFirst && (r.now === 2 || r.held === 2) && lost === 0, asBefore: cue.length === 2 && !colourFirst && r.now === 1 && r.held === 1 && lost === 0, say: `one place left, a colour then a drop: ${cue.map((m) => `${m.type === 'drop' ? 'the drop' : 'the colour'} at ${(m._rx - sent).toFixed(0)} ms`).join(', ')}` };

    // Half a bundle's places, and a full one. The fill is for the same moment.
    got.length = 0;
    const tag2 = Date.now() + LEAD, places = PER / 2;
    const n2 = await fill(tag2, places);
    const sent2 = performance.now(), want = run(1000, PER);
    await send(bundle(tag2, want.map(drop)));
    await all(n2 + PER);
    const mine = got.filter((m) => nOf(m) >= 1000), r2 = read(mine, sent2), lost2 = n2 + PER - got.length;
    const ns = mine.map(nOf);
    const half = { ok: (r2.now === PER || r2.held === PER) && inOrder(ns, want) && stamped(mine) && lost2 === 0, asBefore: r2.held === places && r2.now === PER - places && inOrder(ns, [...want.slice(places), ...want.slice(0, places)]) && lost2 === 0, say: `${places} places left, ${PER} messages: ${r2.now} went at arrival and ${r2.held} waited, out ${r2.first.toFixed(0)} to ${r2.last.toFixed(0)} ms after it was sent` };
    owing('straddle', 'a bundle the line has only part of the room for goes as one, in its own order (54i-2e-straddle)', two.ok && half.ok, `${two.say}; ${half.say}`, two.asBefore && half.asBefore);
    const others = got.filter((m) => nOf(m) < 1000);
    check('and the ones already waiting still go at their time, none lost, in order', inOrder(others.map(nOf), run(0, n2)) && others.every((m) => m._rx - sent2 >= LEAD - 60) && stamped(others), `${others.length} of ${n2}`);
  }

  console.log('\nA flood');
  {
    got.length = 0;
    const tag = Date.now() + LEAD, sent = performance.now(), total = 10 * PER;
    for (let i = 0; i < total; i += PER) await send(bundle(tag, run(i, PER).map(drop)));
    await all(total);
    const r = read(got, sent);
    check('the line still has its cap, and still fills', r.held <= OSC_HELD_MAX + PER && r.held >= OSC_HELD_MAX - PER && r.now === total - r.held, `${total} messages for one moment: ${r.held} waited, ${r.now} went at arrival, for a cap of ${OSC_HELD_MAX}`);
    const seen = new Set(got.map(nOf));
    check('none of the flood is lost or sent twice', got.length === total && seen.size === total, `${got.length} sent on, ${seen.size} different`);
    // The same in cues of two, a colour and a drop's worth, which is what a
    // sequencer sends: a cap that only big bundles meet is no cap.
    got.length = 0;
    const tag3 = Date.now() + LEAD, s3 = performance.now(), many = 2 * OSC_HELD_MAX;
    for (let i = 0; i < many; i += 2) { await send(bundle(tag3, run(i, 2).map(drop))); if (i % 32 === 30) await sleep(2); }
    await all(many);
    const small = read(got, s3), pairs = new Map();
    for (const m of got) { const k = nOf(m) >> 1; pairs.set(k, (pairs.get(k) ?? 0) + (atOnce(m, s3) ? 1 : 0)); }
    check('and so for a flood of cues of two', small.held <= OSC_HELD_MAX + 2 && small.held >= OSC_HELD_MAX - 2 && got.length === many && [...pairs.values()].every((n) => n !== 1), `${many} messages in twos: ${small.held} waited, ${small.now} went at arrival, ${[...pairs.values()].filter((n) => n === 1).length} cues cut`);
    // With the line full to the last place or past it, a whole bundle goes at
    // arrival and the ones let go give their places back.
    got.length = 0;
    const s2 = performance.now();
    await send(bundle(Date.now() + 300, [drop(1), drop(2)]));
    await all(2);
    check('and once it has gone the line holds again', got.length === 2 && got.every((m) => m._rx - s2 >= 290), `out ${got.map((m) => (m._rx - s2).toFixed(0)).join(' and ')} ms after it was sent, tagged 300 ahead`);
  }
} catch (e) {
  check('the show server ran', false, String(e?.message ?? e).slice(0, 400));
} finally {
  try { ws?.close(); } catch { /* gone */ }
  try { udp.close(); } catch { /* gone */ }
  proc.kill();
  rmSync(dir, { recursive: true, force: true });
}
console.log(`\n${failed ? `${failed} FAILED` : `all passed${waiting ? `, ${waiting} owed` : ''}`}`);
process.exit(failed ? 1 : 0);
