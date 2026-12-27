/**
 * The pretend ChromaGlass, held to the contract: the lines of `npm run kit`
 * that start `kit/pretend.mjs` and are a gadget at it (docs/link.md, "The
 * pretend ChromaGlass"; PLAN 61a-1, built by 61a-7).
 *
 * The stand-in is what a stranger has in place of us. They have a board, an
 * evening and no licence; if the stand-in is kinder than the show, or answers
 * in other words, they find out at the show. So it is played the same script
 * the real server is played (`linkscript.mjs`), and nothing in here is about
 * how it is made.
 *
 * It is copied out of this repository first and run from an empty folder, for
 * the reason it exists: it has to work where our `node_modules` is not. A
 * stand-in that imported `ws` from here would pass in place and fail on the
 * first person's machine.
 *
 * Not asked here: the refusals a stand-in has no way to be in (`off`,
 * `licence`, `refused`, `expired`, `locked`, `busy`), since nobody is at its
 * desk to refuse; `npm run devicelink` asks the real server for those it can
 * be brought to.
 */
import { spawn } from 'node:child_process';
import { subscribe, unsubscribe } from 'node:diagnostics_channel';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { connect } from 'node:net';
import { DENIED, feedFaults, gadget, hello, listenPart, playPart, roomKeys, sleep } from './linkscript.mjs';

const KEY = /^device-[0-9a-f]{32}$/;
/** The hosts tried below: 127.0.0.2 is this machine too, but only a server that listens on every address answers there, so it stands for a board on the network. Linux only; elsewhere the two lines that use it say they were not asked. */
const ELSEWHERE = process.platform === 'linux' ? '127.0.0.2' : null;

const answers = (host, port) => new Promise((r) => { const s = connect({ host, port }); const end = (v) => { s.destroy(); r(v); }; s.once('connect', () => end(true)); s.once('error', () => end(false)); setTimeout(() => end(false), 1500); });
const getJson = async (url) => { try { const r = await fetch(url, { signal: AbortSignal.timeout(1500) }); return await r.json(); } catch { return null; } };

/** Say `text` to a port as bare TCP and hear the first line back; `slam` resets the line at once instead of waiting. */
const bare = (port, text, slam = false) => new Promise((r) => {
  const s = connect({ host: '127.0.0.1', port });
  let got = '';
  const end = () => { s.destroy(); r(got.split('\r\n')[0]); };
  s.once('connect', () => { s.write(text); if (slam) { s.resetAndDestroy(); r(''); } });
  s.on('data', (d) => { got += d; if (got.includes('\r\n')) end(); });
  s.on('error', end); s.on('close', end);
  setTimeout(end, 1500).unref();
});

/**
 * A gadget that has not taken the last report. Loopback swallows megabytes
 * before the show would notice a real one, so the show's own end of the line is
 * corked instead: what it writes stays with it, as it does behind a full
 * network, and is let go a second later. One report held is the one it had not
 * taken; twenty are a queue.
 */
async function slowRow(port) {
  let end = null;
  const caught = ({ socket }) => { end = socket; };
  subscribe('net.server.socket', caught);
  const slow = await pair(port, { wants: 'listen', name: 'Slow' }).finally(() => unsubscribe('net.server.socket', caught));
  await sleep(200);
  const before = slow.g.of('feed').length;
  end?.cork();
  await sleep(1000);
  const during = slow.g.of('feed').length - before;
  end?.uncork();
  await sleep(20);
  const late = slow.g.of('feed').length - before - during;
  await sleep(400);
  const after = slow.g.of('feed').length - before - during - late;
  slow.g.drop();
  return ['a gadget that has not taken the last report is not sent the next', !!end && before > 0 && during <= 1 && late >= 1 && late <= 2 && after >= 4, `${before} before; held for a second: ${during} came, then ${late} at once, then ${after} in 0.4 s`];
}

/** `kit/` on its own in a new folder; `gone()` takes it away. */
export function kitAlone() {
  const dir = mkdtempSync(join(tmpdir(), 'kit-'));
  cpSync('kit', dir, { recursive: true });
  return { dir, gone: () => rmSync(dir, { recursive: true, force: true }) };
}

/** Start one stand-in and wait until it says which show it is. */
export async function standIn(dir, port, args = []) {
  const child = spawn(process.execPath, ['pretend.mjs', '--port', String(port), ...args], { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'], env: { PATH: process.env.PATH, HOME: dir } });
  let said = '';
  child.stdout.on('data', (d) => { said += d; }); child.stderr.on('data', (d) => { said += d; });
  let info = null;
  for (let i = 0; i < 50 && !info && child.exitCode === null; i++) { info = await getJson(`http://127.0.0.1:${port}/remote-info.json`); if (!info) await sleep(100); }
  return { port, info, said: () => said.trim().slice(-300), stop: () => new Promise((r) => { if (child.exitCode !== null || child.signalCode !== null) return r(); child.once('exit', r); child.kill(); setTimeout(() => child.kill('SIGKILL'), 2000).unref(); }) };
}

/** Pair with a stand-in: the code, the key and the welcome, whichever came. */
export async function pair(port, extra = {}) {
  const { g, came } = await hello(port, { pair: true, ...extra });
  const key = (await g.next('device-key', 3000, 0))?.key ?? null;
  const welcome = await g.next('welcome', 3000, 0);
  return { g, came, key, welcome };
}

const said = (m) => (m ? JSON.stringify(m).slice(0, 170) : 'nothing came');
/** Two values with the same fields, in any order. */
const alike = (a, b) => { const flat = (v) => (Array.isArray(v) ? v.map(flat) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, flat(v[k])])) : v); return JSON.stringify(flat(a)) === JSON.stringify(flat(b)); };

/** The song as a program: the same moment is the same however it is asked for, and four minutes of it hold what a gadget has to cope with. */
function songRows(songAt) {
  const rows = [];
  const all = [];
  for (let t = 0; t < 240_000; t += 50) all.push(songAt(7, t));
  const faults = [...new Set(all.flatMap((f) => feedFaults(f)))];
  rows.push(['four minutes of the song are all feeds the contract allows', !faults.length, faults.length ? `${faults.length} kinds of fault, the first: ${faults[0]}` : `${all.length} moments, no fault`]);
  const back = [200_000, 50, 119_950, 0].every((t) => alike(songAt(7, t), all[t / 50]));
  rows.push(['asked out of order it says the same thing: nothing but the seed and the clock moves it', back, back ? 'four moments asked again, backwards' : 'a moment asked again was different']);
  const other = all.filter((f, i) => !alike(f, songAt(8, i * 50))).length;
  rows.push(['another seed is another song', other > all.length / 2, `${other} of ${all.length} moments differ`]);
  const level = all.map((f) => f.sound?.level ?? 0);
  // A loud part and a quiet part, each held: a second of the running mean, so one loud beat is not a loud part.
  const mean = level.map((_, i) => level.slice(Math.max(0, i - 19), i + 1).reduce((a, b) => a + b, 0) / Math.min(20, i + 1)).slice(19);
  const loud = Math.max(...mean), quiet = Math.min(...mean);
  rows.push(['it has a loud part and a quiet part', loud > 0.4 && quiet < 0.15, `the loudest second ${loud.toFixed(2)}, the quietest ${quiet.toFixed(2)}`]);
  const turn = all.map((f) => f.motion?.turning ?? 0), speed = all.map((f) => f.motion?.speed ?? 0);
  rows.push(['the liquid turns both ways, and moves', Math.max(...turn) > 0.5 && Math.min(...turn) < -0.5 && Math.max(...speed) > 0.005, `turning ${Math.min(...turn).toFixed(1)} to ${Math.max(...turn).toFixed(1)} a minute, speed to ${Math.max(...speed).toFixed(3)}`]);
  const step = Math.max(...turn.slice(1).map((v, i) => Math.abs(v - turn[i])));
  rows.push(['and it turns the way liquid does, with no jump between two reports', step < 1, `the largest step ${step.toFixed(2)} turns a minute`]);
  const third = [0, 0, 0]; for (const f of all) third[Math.min(2, Math.floor((f.colour?.hue ?? 0) * 3))]++;
  rows.push(['the colour goes round the wheel', third.every((n) => n > all.length * 0.05), `${third.map((n) => `${Math.round(100 * n / all.length)}%`).join(', ')} of the time in each third`]);
  return rows;
}

/** What a gadget reads off the wire in `ms`, against the song it is meant to be. */
async function wireRows(g, songAt, seed, ms) {
  const from = g.got.length;
  await sleep(ms);
  const got = g.got.slice(from);
  const feeds = got.filter((r) => r.m.type === 'feed'), beats = got.filter((r) => r.m.type === 'beat');
  const rows = [];
  const hz = feeds.length > 1 ? (feeds.length - 1) / ((feeds.at(-1).at - feeds[0].at) / 1000) : 0;
  rows.push(['the feed comes twenty times a second', hz > 18 && hz < 22, `${hz.toFixed(1)} a second over ${ms / 1000} s`]);
  const faults = [...new Set(feeds.flatMap((r) => feedFaults(r.m)))];
  rows.push(['every report is one the contract allows', feeds.length > 0 && !faults.length, faults[0] ?? `${feeds.length} reports`]);
  const off = feeds.filter(({ m: { type: _type, ...f } }) => !alike(f, { ...songAt(seed, f.t), t: f.t }));
  rows.push([`what is sent is the song at that moment (seed ${seed})`, feeds.length > 0 && !off.length, `${feeds.length - off.length} of ${feeds.length} reports`]);
  // The gadget's clock and the show's differ by a constant and the wire; the least of it is the constant.
  const zero = Math.min(...feeds.map((r) => r.at - r.m.t));
  const late = beats.map((r) => r.at - r.m.t - zero).sort((a, b) => a - b);
  // One may be late for this machine's own reasons; two are the show's.
  rows.push(['a beat is sent the moment it lands', beats.length >= 5 && late[late.length >> 1] < 20 && late.at(-2) < 50, `${beats.length} beats, the latest ${late.length ? late.at(-1).toFixed(0) : '-'} ms after its own time`]);
  const gaps = beats.slice(1).map((r, i) => ({ gap: r.m.t - beats[i].m.t, want: 60_000 / (songAt(seed, r.m.t).bpm || 1), n: r.m.n - beats[i].m.n }));
  rows.push(['the beats are the tempo it says, and are counted', gaps.length >= 4 && gaps.every((x) => Math.abs(x.gap - x.want) <= 50 && x.n === 1), gaps.length ? `gaps ${gaps.map((x) => Math.round(x.gap)).join(', ')} ms, the tempo says ${Math.round(gaps[0].want)}` : 'fewer than two beats']);
  return rows;
}

/** The page at `/`: it draws the show, it shows a dial being turned, and it asks nobody else for anything. */
async function pageRows(browser, port, g) {
  const rows = [];
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  const asked = [], wrong = [];
  page.on('request', (r) => asked.push(r.url()));
  page.on('websocket', (w) => asked.push(w.url()));
  page.on('pageerror', (e) => wrong.push(e.message));
  try {
    await page.goto(`http://127.0.0.1:${port}/`, { timeout: 8000 });
    await sleep(1000);
    const one = (await page.screenshot()).toString('base64');
    await sleep(1500);
    const two = (await page.screenshot()).toString('base64');
    // Counted on the pixels, in the browser: the share of the page that changed by more than eye-noise.
    const moved = await page.evaluate(async ([a, b]) => {
      const read = async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
      const [p, q] = [await read(a), await read(b)];
      let n = 0; for (let i = 0; i < p.length; i += 4) if (Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > 8) n++;
      return n / (p.length / 4);
    }, [one, two]);
    rows.push(['its page draws the show: the picture changes', moved > 0.02, `${(moved * 100).toFixed(1)}% of it in a second and a half`]);
    const a = await g.ask({ type: 'dial', dials: { oilTension: 0.375 }, glide: 0.5 });
    await sleep(2000);
    const text = await page.evaluate(() => document.body.innerText);
    rows.push(['its page lists a dial it was sent, by its key and its value', a.ok === true && /\boilTension\b/.test(text) && /\b0\.37[45]/.test(text), a.ok === true ? `${/\boilTension\b/.test(text) ? 'the key is there' : 'no key'}, ${/\b0\.37[45]/.test(text) ? 'so is 0.375' : 'no 0.375'}` : said(a)]);
    const away = asked.filter((u) => !/^(data|blob|about):/.test(u) && new URL(u).host !== `127.0.0.1:${port}`);
    rows.push(['its page asks nobody else for anything, and has no error', !away.length && !wrong.length, away[0] ?? wrong[0] ?? `${asked.length} requests, all its own`]);
    // The board on the bench is read from a phone as often as from a laptop.
    await page.setViewportSize({ width: 390, height: 780 });
    const wide = await page.evaluate(() => document.documentElement.scrollWidth);
    rows.push(['its page fits a phone held upright', wide <= 390, `${wide} px of page on a 390 px screen`]);
  } catch (e) { rows.push(['its page opens', false, e.message.split('\n')[0]]); }
  await page.close();
  return rows;
}

/** Everything asked of the stand-in, in rows of `[what, right, what was read]`. `ports` is three free ones. */
export async function standRows(browser, ports) {
  const rows = [];
  const kit = kitAlone();
  const running = [], open = [];
  try {
    const brought = readdirSync(kit.dir).filter((f) => f.endsWith('.mjs')).flatMap((f) => [...readFileSync(join(kit.dir, f), 'utf8').matchAll(/(?:^\s*import\s[^'"]*|^\s*export\s[^'"]*from\s*|import\(\s*)['"]([^'"]+)['"]/gm)].map((m) => m[1]));
    rows.push(['the stand-in uses Node and the kit, and no package', brought.every((b) => b.startsWith('node:') || b.startsWith('./')), brought.filter((b) => !/^(node:|\.\/)/.test(b)).join(', ') || [...new Set(brought)].join(', ')]);
    const [a, b, c] = await Promise.all([standIn(kit.dir, ports[0], ['--seed', '7']), standIn(kit.dir, ports[1], ['--seed', '8', '--mode', 'listen']), standIn(kit.dir, ports[2], ['--seed', '7', '--host', '0.0.0.0'])]);
    running.push(a, b, c);
    const up = running.every((s) => s.info?.pretend === true);
    rows.push(['it starts from an empty folder and says it is the pretend one', up, up ? said(a.info) : a.said() || 'remote-info.json never answered']);
    if (!up) return rows;
    const { songAt, startPretend } = await import(pathToFileURL(join(kit.dir, 'pretend.mjs')).href);
    if (typeof songAt !== 'function' || typeof startPretend !== 'function') { rows.push(['it exports songAt and startPretend', false, `${typeof songAt}, ${typeof startPretend}`]); return rows; }

    if (ELSEWHERE) {
      const [shut, wide] = [await answers(ELSEWHERE, ports[0]), await answers(ELSEWHERE, ports[2])];
      rows.push(['it answers this machine alone unless it is told otherwise', !shut && wide, `at another address: ${shut ? 'answers' : 'nobody'}; with --host 0.0.0.0: ${wide ? 'answers' : 'nobody'}`]);
    }
    const evil = gadget(ports[0], { origin: 'https://somebody.example' }), home = gadget(ports[0], { origin: 'http://localhost:5173' });
    open.push(evil, home);
    const [e, h] = [await evil.open(), await home.open()];
    rows.push(["another site's page is turned away at the door, a page from localhost is not", !e && evil.status === 403 && h === true, `${evil.status ?? 'let in'} and ${h ? 'let in' : home.closed}`]);
    // The most used Arduino WebSocket library sends this by itself, and the board
    // sees only a link that never opens (61a-9's cold build). So the page warns of
    // it, the stand-in must refuse it as the show does, or a sketch would pass here
    // and fail there, and it says so where the maker is looking.
    const board = gadget(ports[0], { origin: 'file://' });
    open.push(board);
    const boardIn = await board.open();
    const tells = () => /Origin: "file:\/\/".*setExtraHeaders/.test(a.said());
    for (let i = 0; i < 40 && !tells(); i++) await sleep(50);
    const told = tells();
    rows.push(["a board whose library sends Origin: file:// is turned away, and the stand-in says why", !boardIn && board.status === 403 && told, `${board.status ?? 'let in'}, and ${told ? 'it says what to do' : `it says only: ${a.said().split('\n').at(-1)}`}`]);

    /*
      A stand-in is shared by a table of people and their first sketches, so one
      of them must not end it for the rest. Two did, in 61a-7's first build: an
      address that is not one, and a board that reset while it was being turned
      away (forty of those, since only some land before the answer is written).
    */
    const odd = await bare(ports[0], 'GET // HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n');
    for (let i = 0; i < 40; i++) {
      await bare(ports[0], 'GET /remote-ws HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nOrigin: https://somebody.example\r\nSec-WebSocket-Key: AAAAAAAAAAAAAAAAAAAAAA==\r\nSec-WebSocket-Version: 13\r\n\r\n', true);
      await sleep(3);
    }
    await sleep(100);
    const still = (await getJson(`http://127.0.0.1:${ports[0]}/remote-info.json`))?.pretend === true;
    rows.push(['an address that is not one, and a board that hangs up at the door, do not end it', /^HTTP\/1\.1 400/.test(odd) && still, `${odd || 'no answer'}, and then ${still ? 'it still answers' : a.said() || 'nobody'}`]);
    if (!still) return rows;

    // Hellos that are not.
    for (const [what, extra, reason] of [
      ['version 2', { v: 2, pair: true }, 'version'], ['no version', { v: undefined, pair: true }, 'hello'], ['no name', { name: '', pair: true }, 'hello'], ['a name of 41 letters', { name: 'x'.repeat(41), pair: true }, 'hello'],
      ['a want that is neither', { wants: 'both', pair: true }, 'hello'], ['no key and no pairing', {}, 'key'], ['a key it never gave', { key: `device-${'0'.repeat(32)}` }, 'key'],
    ]) {
      const { g, came } = await hello(ports[0], extra);
      open.push(g);
      const shut = await g.ended(1500);
      rows.push([`a hello with ${what} is denied, in words, and closed`, came?.type === 'denied' && came.reason === reason && came.words === DENIED[reason] && (reason !== 'version' || alike(came.versions, [1])) && !!shut, `${said(came)}${shut ? '' : ', still open'}`]);
    }

    const first = await pair(ports[0], { name: 'Stairs LED strip', made: { by: 'A. Maker' } });
    open.push(first.g);
    const w = first.welcome;
    rows.push(['the first time it shows a code, gives a key and lets it in', /^\d{4}$/.test(first.came?.code ?? '') && KEY.test(first.key ?? '') && !!w, `${said(first.came)} ${first.key ? 'a key' : 'no key'} ${said(w)}`]);
    rows.push(['the welcome says all it should', !!w && alike(w, { type: 'welcome', v: 1, device: w.device, name: 'Stairs LED strip', mode: 'play', feedHz: 20, dialsPerSecond: 4, gesturesPerSecond: 10, lookEverySeconds: 4 }) && typeof w.device === 'string' && w.device.length > 0, said(w)]);
    if (!w) return rows;
    first.g.close(); await first.g.ended();
    const again = await hello(ports[0], { name: 'Stairs LED strip', key: first.key });
    open.push(again.g);
    rows.push(['the next time the key is enough, and it is the same gadget', again.came?.type === 'welcome' && again.came.device === w.device, said(again.came)]);
    const elsewhere = await hello(ports[2], { key: first.key });
    open.push(elsewhere.g);
    rows.push(["one show's key does not open another", elsewhere.came?.type === 'denied' && elsewhere.came.reason === 'key', said(elsewhere.came)]);

    // The two scripts and the wire, side by side: none of them waits for another.
    const ear = await pair(ports[0], { wants: 'listen', name: 'Ear' });
    const twin = await pair(ports[2], { wants: 'listen', name: 'Twin' });
    const listener = await pair(ports[1], { wants: 'play', name: 'Hopeful' });
    open.push(ear.g, twin.g, listener.g);
    rows.push(['a gadget that asks to play is let in to listen, when that is the most allowed', listener.welcome?.mode === 'listen', said(listener.welcome)]);
    const [played, listened, wired, twinned] = await Promise.all([playPart(again.g, { room: roomKeys()[0] }), listenPart(listener.g), wireRows(ear.g, songAt, 7, 8000), wireRows(twin.g, songAt, 7, 8000)]);
    const as = (who, part) => part.map(([what, ok, detail]) => [`${who}: ${what}`, ok, detail]);
    rows.push(...as('may play', played), ...as('may listen', listened), ...as('on the wire', wired));
    rows.push(['a second one with the same seed plays the same song', twinned.every((r) => r[1]), twinned.filter((r) => !r[1]).map((r) => `${r[0]}: ${r[2]}`)[0] ?? 'the same five lines']);
    rows.push(...songRows(songAt).map(([what, ok, detail]) => [`the song: ${what}`, ok, detail]));
    rows.push(...await pageRows(browser, ports[0], again.g));

    // From a program, on a clock of its own.
    let now = 5000;
    const mine = await startPretend({ port: 0, seed: 7, now: () => now });
    const p = mine?.port ? await pair(mine.port, { wants: 'listen' }) : null;
    if (p) { open.push(p.g); now += 60_000; await sleep(200); }
    const t = p?.g.of('feed').at(-1)?.m.t;
    rows.push(['a program can start one, on a free port and its own clock', t === 60_000 && mine.url === `http://127.0.0.1:${mine.port}/`, `${mine?.url}, a minute on its feed says ${t}`]);
    if (mine?.port) rows.push(await slowRow(mine.port));
    await mine?.close?.();
    rows.push(['and stop it', !!mine?.port && !(await answers('127.0.0.1', mine.port)), 'its port is free again']);
  } catch (e) {
    rows.push(['the check ran to its end', false, e.stack?.split('\n').slice(0, 2).join(' ') ?? String(e)]);
  } finally {
    for (const g of open) g.drop();
    await Promise.all(running.map((s) => s.stop()));
    kit.gone();
  }
  return rows;
}
