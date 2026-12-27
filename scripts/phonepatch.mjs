#!/usr/bin/env node
/**
 * When a phone's change reaches the plate, by which of the display's doors (PLAN 54i-2d-mixed, 54i-2d-batch, 54i-2d-order).
 *
 *   npm run phonepatch
 *   npm run phonepatch -- --owed=order     (while it is not built)
 *
 * A phone sends every control as one message, a `patch`: a fader's number, a toggle, or a tile
 * that sets a number and a toggle at once. The display (`src/app/useRemote.ts`) has two doors for
 * it. A ride's door hands a number to the plate at the time the finger moved plus Input Delay, so
 * the wobble of the Wi-Fi is not in the lag. The other gathers patches for a twentieth of a second
 * and gives them to React, so the desks are not drawn again for each step of a thumb. Which door
 * decides when the wall changes, and two kinds of patch take the wrong one.
 *
 *   `mixed`  With an Input Delay, a patch that is not only numbers lands a twentieth of a second
 *            after it ARRIVED, whenever it was sent: early on a quick hop, late on a slow one,
 *            while a fader moved by the same finger lands when it should. It has to land when the
 *            finger moved plus the delay too, and in one piece. The number may not go ahead of the
 *            toggle: a tile is one press, and half of it on the wall is a picture nobody asked for
 *            (the reason `rideOfPatch` in src/lib/ride.ts gives for not splitting it). So the whole
 *            patch waits, rather than its numbers going one way and the rest another.
 *   `batch`  With no Input Delay a fader still waits out the twentieth of a second, which is the
 *            whole of the lag the display adds. A patch of numbers has to be on the plate the next
 *            time it draws. The gathering stays where it was for: React is told no oftener.
 *
 * The real `useRemote` runs in Chromium with a stand-in for the socket (its messages are handed
 * straight in, on a relay clock 5 s ahead of the page's), the real ride (`SettingRide`), and the
 * two doors as src/App.tsx writes them. The plate is read as the plate reads itself: `ride.lay`
 * over React's settings, every few milliseconds, and each part of a patch is timed by when that
 * reading first holds it. Every case is sent after two hops, a quick one and a slow one, since a
 * change that lands by its arrival and one that lands by its stamp agree at one hop and not at both.
 * The middle one of several goes is judged, because a shared machine stalls now and then; whether a
 * tile was ever seen half laid is judged on every go, since one torn tile is one too many.
 *
 * The shapes a quick fix would miss are asked too. Under `mixed`: a toggle by itself, and two tiles
 * sent 30 ms apart, each of which has its own moment, so one timer for both is wrong for one of them.
 * Under `batch`: a pad's two numbers together, and every step of a drag, since applying the first
 * move at once and gathering the rest looks right from a standing start and lags all the way after.
 *
 *   `order`  A tile and a fader on the same number, one just after the other: the last one touched
 *            has to be the one left standing. With no Input Delay the tile waits in the gathering
 *            while the fader goes straight to the plate, so the tile's older number lands on top of
 *            it. With one, both wait for their own moment, and when the tile lands React's news of it
 *            reads to the ride as somebody else's edit (`observe` in src/lib/ride.ts), which throws
 *            away the fader's write still on its way: that number is never seen at all. The other way
 *            round, a tile pressed after the fader, is right today and has to stay so.
 *
 * Round them, true today: a fader with an Input Delay lands by its stamp at both hops; a tile
 * with no delay goes to React in one piece; each part changes once, never back and forth; the
 * last of a run of moves is the one left standing; and a fader moved thirty times a second tells
 * React no more than twenty-odd times.
 *
 * The two doors (`updateSettings`, `rideSetting`) are copies here of App.tsx's, so a fix goes through
 * those two. One that hands the patch to a third is told so by name, and brings that door here too.
 *
 * These readings stand in for three lines `npm run remotestamp` used to hold on the text of the
 * `patch` case, which any fix here would have had to break.
 *
 * `--owed=…` prints a line that is still red without failing the run, and fails it once that line
 * passes, so it comes out with the fix. It is owed only for today's miss (landing about 50 ms
 * after the patch arrived; for `order`, the tile's number left standing); any other miss fails.
 */
import { createServer } from 'node:http';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { launchChromium } from './chromium.mjs';

const IDS = ['mixed', 'batch', 'order'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed ${name} — ${detail}`);
};

const AHEAD = 5000;
/** The socket's stand-in: whoever mounts the hook is handed its ear, and the relay's clock is known exactly. */
const noSocket = {
  name: 'no-socket',
  setup(b) {
    b.onResolve({ filter: /hooks\/useRemoteLink$/ }, () => ({ path: 'link', namespace: 'stand-in' }));
    b.onLoad({ filter: /.*/, namespace: 'stand-in' }, () => ({
      loader: 'js',
      contents: `
        const nothing = () => {};
        const clock = { toLocal: (at) => at - ${AHEAD} };
        export function useRemoteLink(o) { window.hear = (m) => { window.hearing = true; try { o.onMessage(m); } finally { window.hearing = false; } }; return { clock, status: 'idle', send: nothing, notifyStateChanged: nothing }; }`,
    }));
  },
};
const js = (await build({
  stdin: {
    resolveDir: process.cwd(), loader: 'tsx', sourcefile: 'entry.tsx',
    contents: `
      import { useCallback, useRef, useState } from 'react';
      import { createRoot } from 'react-dom/client';
      import { DEFAULT_SETTINGS } from './src/types';
      import { sanitizePatch } from './src/lib/sanitizeSettings';
      import { SettingRide, rideSlot } from './src/lib/ride';
      import { useRemote } from './src/app/useRemote';
      const w = window as any;
      const ride = new SettingRide(), slot = rideSlot();
      const RIDE_VIEW_MS = 100;
      w.told = 0;
      // Whatever else the hook is handed is never asked for by a patch: a list, a ref or a call that does nothing.
      const spare: Record<string, any> = {
        allPresets: [], liquidTypes: [], rowFading: {}, musicIntel: { state: { track: null } }, recorder: { recording: false },
        sequencer: { status: null, sequences: [], selectedId: null }, castState: {}, selectedLiquid: { id: 'a', color: '#fff' },
        isActive: true, isAutomated: false, overlaysVisible: true, blackout: false, phone: false, markLoaded: false,
        filmSource: 'none', fadeSeconds: 0, activePresetId: null, pinnedPresetId: null, cued: null, pinnedLookName: null, selectedLiquidId: 'a',
      };
      function Show() {
        const [settings, setSettings] = useState<any>({ ...DEFAULT_SETTINGS, ...w.first });
        // React's side, and the two doors, as App.tsx has them: a write to React first hands it what the ride owes it.
        const tell = (p: any) => { w.told++; setSettings((s: any) => ({ ...s, ...p })); };
        ride.observe(settings);
        w.settings = settings;
        w.lay = () => ride.lay(w.settings, () => true, slot);
        const mark = useRef(-1e9), timer = useRef<any>(null);
        const flush = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } const p = ride.drain(); if (p) { mark.current = performance.now(); tell(p); } };
        const updateSettings = useCallback((patch: any) => { const clean = sanitizePatch(patch); if (!Object.keys(clean).length) return; flush(); tell(clean); }, []);
        const rideSetting = useCallback((key: any, value: number, at?: number) => {
          if (!Number.isFinite(value)) return;
          const clean: any = sanitizePatch({ [key]: value });
          if (!(key in clean)) return;
          ride.write(String(key), clean[key], at);
          if (!timer.current) timer.current = setTimeout(() => { timer.current = null; flush(); }, Math.max(0, mark.current + RIDE_VIEW_MS - performance.now()));
        }, []);
        const kept = useRef<any>({}).current;
        // A door this page does not have, knocked on while a patch is being handed in: named, not swallowed.
        const strange = (k: string) => () => { if (w.hearing) (w.strangers ??= new Set()).add(k); };
        useRemote(new Proxy({ ...spare, settings, updateSettings, rideSetting }, {
          get: (t: any, k: string) => k in t ? t[k] : (kept[k] ??= /Ref$/.test(k) ? { current: null } : strange(k)),
        }) as any);
        return null;
      }
      createRoot(document.getElementById('root')!).render(<Show />);
      w.ready = true;`,
  },
  bundle: true, write: false, format: 'esm', jsx: 'automatic', logLevel: 'error', outdir: 'out', plugins: [noSocket],
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
  loader: { '.png': 'dataurl', '.svg': 'dataurl', '.css': 'empty', '.wgsl': 'text', '.wasm': 'empty' },
})).outputFiles.find((f) => f.path.endsWith('.js')).text;
const server = createServer((req, res) => {
  if (req.url === '/page.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); res.end(js); return; }
  res.writeHead(200, { 'content-type': 'text/html' });
  res.end('<!doctype html><meta charset="utf-8"><div id="root"></div><script type="module" src="/page.js"></script>');
}).listen(0);

/** The parts a tile sets: two numbers and a toggle, and a toggle for the second of a pair. Each go flips between these two. */
const A = { bubbleGlow: 0.31, saturationBoost: 1.1, keepFull: false, logoMelt: false }, B = { bubbleGlow: 0.74, saturationBoost: 1.4, keepFull: true, logoMelt: true };
/**
 * In the page: hand in `patch`, stamped `hop` ms ago, and watch the plate until `watch` ms have gone.
 * For each part: when the plate first held it (ms after it was sent), how many times it changed, and
 * whether a reading ever held some of the parts and not the others.
 */
const send = async ({ patch, hop, watch, ahead }) => {
  const keys = Object.keys(patch), was = Object.fromEntries(keys.map((k) => [k, window.lay()[k]]));
  const seen = Object.fromEntries(keys.map((k) => [k, NaN])), turns = Object.fromEntries(keys.map((k) => [k, 0]));
  let halves = 0;
  const told = window.told, arrived = performance.now(), sent = arrived - hop;
  window.hear({ type: 'patch', settings: patch, at: sent + ahead });
  for (;;) {
    const now = performance.now();
    if (now - arrived > watch) break;
    const plate = window.lay();
    for (const k of keys) if (plate[k] !== was[k]) { turns[k]++; was[k] = plate[k]; if (plate[k] === patch[k] && Number.isNaN(seen[k])) seen[k] = now - sent; }
    const held = keys.filter((k) => plate[k] === patch[k]).length;
    if (held > 0 && held < keys.length) halves++;
    await new Promise((r) => setTimeout(r, 2));
  }
  const times = Object.values(seen);
  return { seen, turns, halves, apart: Math.max(...times) - Math.min(...times), told: window.told - told };
};
/** Two tiles `gap` ms apart, nothing in common: when the plate first held each whole, ms after its own sending. */
const pair = async ({ patches, gap, hop, watch, ahead }) => {
  const sent = [], seen = [NaN, NaN], start = performance.now();
  for (;;) {
    const now = performance.now();
    if (now - start > watch) break;
    if (sent.length < 2 && now - start >= sent.length * gap) { sent.push(now - hop); window.hear({ type: 'patch', settings: patches[sent.length - 1], at: now - hop + ahead }); }
    const plate = window.lay();
    sent.forEach((t, i) => { if (Number.isNaN(seen[i]) && Object.entries(patches[i]).every(([k, v]) => plate[k] === v)) seen[i] = performance.now() - t; });
    await new Promise((r) => setTimeout(r, 2));
  }
  return seen;
};
/**
 * A fader pushed `n` steps, one every `every` ms: what React was told, what is left standing, and how
 * long after each step the plate had got that far (the values only rise, so a step passed over counts
 * from when a later one is seen). The middle step is reported.
 */
const drag = async ({ key, n, every, ahead }) => {
  const start = performance.now();
  let v = 0;
  const steps = [], look = () => { const p = window.lay()[key], now = performance.now(); for (const s of steps) if (Number.isNaN(s.lag) && p >= s.v) s.lag = now - s.at; };
  window.hear({ type: 'patch', settings: { [key]: 0.05 }, at: start + ahead });
  await new Promise((r) => setTimeout(r, 300));
  const told = window.told, from = performance.now();
  for (let i = 1; i <= n; i++) {
    v = Math.round((0.05 + 0.9 * (i / n)) * 1000) / 1000;
    steps.push({ v, at: performance.now(), lag: NaN });
    window.hear({ type: 'patch', settings: { [key]: v }, at: performance.now() + ahead });
    while (performance.now() < from + i * every) { look(); await new Promise((r) => setTimeout(r, 2)); }
  }
  const seconds = (performance.now() - from) / 1000;
  for (let i = 0; i < 100; i++) { look(); await new Promise((r) => setTimeout(r, 3)); }
  return { perSecond: (window.told - told) / seconds, asked: n / seconds, last: v, lag: steps.map((s) => (Number.isNaN(s.lag) ? Infinity : s.lag)).sort((a, b) => a - b)[n >> 1], plate: window.lay()[key], react: window.settings[key] };
};

/**
 * A tile and a fader on one setting, the second sent `gap` ms after the first: what the plate and React
 * hold once everything has landed, and how long after the fader moved the plate first had its number. `tileFirst` says
 * which was touched last, and the last one touched is the one that has to be left standing.
 */
const clash = async ({ key, tile, fader, tileFirst, gap, hop, watch, ahead }) => {
  const patches = tileFirst ? [tile, fader] : [fader, tile], start = performance.now();
  let sent = 0, moved = NaN, when = Infinity, shown = false, back = 0;
  const last = patches[1][key];
  for (;;) {
    const now = performance.now();
    if (now - start > watch) break;
    if (sent < 2 && now - start >= sent * gap) {
      const p = patches[sent++], at = performance.now() - hop;
      if (p === fader) moved = at;
      window.hear({ type: 'patch', settings: p, at: at + ahead });
    }
    const v = window.lay()[key];
    if (when === Infinity && v === fader[key]) when = performance.now() - moved;
    // Once the last one touched has been on the plate, any reading of anything else is a jump back.
    if (sent === 2 && v === last) shown = true; else if (shown) back++;
    await new Promise((r) => setTimeout(r, 2));
  }
  return { plate: window.lay()[key], react: window.settings[key], rest: Object.entries(tile).every(([k, v]) => k === key || window.lay()[k] === v), when, back };
};

const DELAY = 80, HOPS = [5, 65], GOES = 7, GAP = 30, CLOSE = 15, FADER = 0.6, TILE = 0.2;
const browser = await launchChromium(chromium);
const wrong = [], got = {}, strangers = new Set();
try {
  for (const delay of [0, DELAY]) {
    const page = await browser.newPage();
    page.on('pageerror', (e) => wrong.push(e.message));
    await page.addInitScript((first) => { window.first = first; }, { ...A, inputDelay: delay });
    await page.goto(`http://localhost:${server.address().port}/`);
    await page.waitForFunction(() => window.ready && window.hear && window.lay, null, { timeout: 15000 });
    await page.waitForTimeout(300);
    const run = async (keys) => {
      const out = [];
      for (const hop of HOPS) {
        const goes = [];
        for (let g = 0; g < GOES; g++) {
          const to = (await page.evaluate((k) => window.lay()[k], keys[0])) === A[keys[0]] ? B : A;
          goes.push(await page.evaluate(send, { patch: Object.fromEntries(keys.map((k) => [k, to[k]])), hop, watch: 200, ahead: AHEAD }));
          // The ride hands React what it owes within a tenth of a second; the next go starts from rest.
          await page.waitForTimeout(120);
        }
        const middle = (f) => goes.map(f).map((v) => (Number.isNaN(v) ? Infinity : v)).sort((a, b) => a - b)[GOES >> 1];
        out.push({
          hop, keys: keys.map((k) => middle((r) => r.seen[k])), halves: Math.max(...goes.map((r) => r.halves)), apart: Math.max(...goes.map((r) => (Number.isNaN(r.apart) ? Infinity : r.apart))), told: Math.max(...goes.map((r) => r.told)),
          once: goes.every((r) => Object.values(r.turns).every((n) => n === 1)),
        });
      }
      return out;
    };
    got[delay] = { fader: await run(['bubbleGlow']), pad: await run(['bubbleGlow', 'saturationBoost']), pick: await run(['keepFull']), tile: await run(['bubbleGlow', 'saturationBoost', 'keepFull']) };
    if (delay) {
      const goes = [];
      for (let g = 0; g < GOES; g++) {
        const to = g % 2 ? A : B;
        goes.push(await page.evaluate(pair, { patches: [{ bubbleGlow: to.bubbleGlow, keepFull: to.keepFull }, { saturationBoost: to.saturationBoost, logoMelt: to.logoMelt }], gap: GAP, hop: HOPS[0], watch: 260, ahead: AHEAD }));
        await page.waitForTimeout(120);
      }
      got[delay].pair = [0, 1].map((i) => goes.map((s) => (Number.isNaN(s[i]) ? Infinity : s[i])).sort((a, b) => a - b)[GOES >> 1]);
    }
    for (const [name, tileFirst] of [['faderLast', true], ['tileLast', false]]) {
      const goes = [];
      for (let g = 0; g < GOES; g++) {
        // Three numbers no other case leaves standing, so what is read at the end says who won.
        const tile = { bubbleGlow: TILE, keepFull: g % 2 === 0 }, fader = { bubbleGlow: FADER };
        await page.evaluate(([v, ahead]) => window.hear({ type: 'patch', settings: { bubbleGlow: v }, at: performance.now() + ahead }), [0.9, AHEAD]);
        await page.waitForTimeout(260);
        goes.push(await page.evaluate(clash, { key: 'bubbleGlow', tile, fader, tileFirst, gap: CLOSE, hop: HOPS[0], watch: 420, ahead: AHEAD }));
      }
      got[delay][name] = goes;
    }
    got[delay].drag = await page.evaluate(drag, { key: 'bubbleGlow', n: 60, every: 33, ahead: AHEAD });
    for (const k of await page.evaluate(() => [...(window.strangers ?? [])])) strangers.add(k);
    await page.close();
  }
} finally { await browser.close(); server.close(); }

/** How far a landing may be from its time: a reading every few ms, and a timer's own slack. */
const NEAR = 12;
/** The gathering's twentieth of a second, and how much later than that a busy machine may still read it: only an owed line is let off by this. */
const GATHER = 50, LATE = 24;
const waited = (v) => v >= GATHER - 4 && v <= GATHER + LATE;
const ms = (v) => `${v.toFixed(0)} ms`;
const said = (rows) => rows.map((r) => `sent ${r.hop} ms before it arrived: on the plate at ${r.keys.map(ms).join(', ')}`).join('; ');
const at = (rows, when) => rows.every((r) => r.keys.every((k) => Math.abs(k - when(r.hop)) <= NEAR));
const gathered = (rows) => rows.every((r) => r.keys.every((k) => waited(k - r.hop)));
const { fader, pad, pick, tile, pair: two } = got[DELAY], still = got[0];
const all = [fader, pad, pick, tile, still.fader, still.pad, still.pick, still.tile];
/** Never seen half laid, in any go: the parts of one patch first show in one and the same reading. */
const whole = (rows) => rows.every((r) => r.halves === 0 && r.apart === 0);

check('control: the hook runs, and every patch reached the plate', !wrong.length && all.every((rows) => rows.every((r) => r.keys.every(Number.isFinite))), wrong[0] ?? '');
check('control: a patch goes through the two doors this page has', !strangers.size, strangers.size ? `useRemote called ${[...strangers].join(', ')}, which this page only pretends to have: copy it from App.tsx into the entry above` : '');
check(`with ${DELAY} ms of Input Delay a fader, and a pad's two numbers, land ${DELAY} ms after the finger moved, whatever the hop`, at(fader, () => DELAY) && at(pad, () => DELAY), `${said(fader)}; the pad's, ${said(pad)}`);
owing('mixed', `and so does a tile that sets two numbers and a toggle, all of it at once (54i-2d-mixed)`,
  at(tile, () => DELAY) && whole(tile), `${said(tile)}${whole(tile) ? '' : '; seen half laid'}`, gathered(tile) && whole(tile));
owing('mixed', 'and a toggle by itself', at(pick, () => DELAY), said(pick), gathered(pick));
owing('mixed', `and two tiles sent ${GAP} ms apart, each at its own moment`, two.every((t) => Math.abs(t - DELAY) <= NEAR), `on the plate ${two.map(ms).join(' and ')} after each was sent`,
  waited(two[0] - HOPS[0]) && waited(two[1] - HOPS[0] + GAP));
owing('batch', `with no Input Delay a fader is on the plate the next time it draws, within ${NEAR} ms of arriving (54i-2d-batch)`,
  at(still.fader, (hop) => hop), said(still.fader), gathered(still.fader));
owing('batch', "and a pad's two numbers", at(still.pad, (hop) => hop), said(still.pad), gathered(still.pad));
owing('batch', 'and every step of a drag, not only its first', still.drag.lag <= NEAR, `the middle one of sixty steps ${ms(still.drag.lag)} after it was made`, still.drag.lag > NEAR && still.drag.lag <= GATHER + LATE);
check('with no Input Delay a tile goes to React in one piece, once', still.tile.every((r) => r.told === 1) && whole(still.tile) && still.tile.every((r) => r.keys.every((k) => k - r.hop <= GATHER + NEAR + 4)), said(still.tile));
check('each part of a patch changes once, never there and back', all.every((rows) => rows.every((r) => r.once)));
/** The last one touched is left standing on the plate and in React, with the rest of the tile, in every go. */
const last = (goes, v) => goes.every((r) => r.plate === v && r.react === v && r.rest && r.back === 0);
const left = (goes) => `left at ${[...new Set(goes.map((r) => `${r.plate}${r.react === r.plate ? '' : ` (React ${r.react})`}`))].join(', ')}${goes.every((r) => r.rest) ? '' : '; the tile did not all land'}${goes.some((r) => r.back) ? '; after it had shown, the plate went back to something else' : ''}`;
for (const delay of [0, DELAY]) {
  const { faderLast, tileLast } = got[delay], when = faderLast.map((r) => r.when).sort((a, b) => a - b)[GOES >> 1];
  owing('order', `a fader moved ${CLOSE} ms after a tile that sets the same number is the one left standing, and is on the plate on time (Input Delay ${delay}, 54i-2d-order)`,
    last(faderLast, FADER) && Math.abs(when - Math.max(delay, HOPS[0])) <= NEAR, `${left(faderLast)} of ${FADER}, first there ${Number.isFinite(when) ? ms(when) : 'never'} after it was moved`, faderLast.every((r) => r.plate === TILE && r.react === TILE && r.rest));
  check(`and a tile pressed ${CLOSE} ms after the fader is (Input Delay ${delay})`, last(tileLast, TILE), `${left(tileLast)} of ${TILE}`);
}
for (const [delay, { drag: d }] of Object.entries(got)) {
  check(`a fader moved thirty times a second tells React no more than twenty-odd times, and its last move stands (Input Delay ${delay})`,
    d.asked > 25 && d.perSecond <= 22 && d.plate === d.last && d.react === d.last, `${d.asked.toFixed(0)} moves a second, React told ${d.perSecond.toFixed(1)}; left at ${d.plate} and ${d.react} of ${d.last}`);
}

console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
