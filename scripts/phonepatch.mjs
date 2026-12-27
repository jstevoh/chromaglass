#!/usr/bin/env node
/**
 * When a phone's change reaches the plate, by which of the display's doors (PLAN 54i-2d-mixed, 54i-2d-batch).
 *
 *   npm run phonepatch
 *   npm run phonepatch -- --owed=mixed,batch     (while they are not built)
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
 * The middle one of several goes is judged, because a shared machine stalls now and then.
 *
 * Round them, true today: a fader with an Input Delay lands by its stamp at both hops; a tile
 * with no delay goes to React in one piece; each part changes once, never back and forth; the
 * last of a run of moves is the one left standing; and a fader moved thirty times a second tells
 * React no more than twenty-odd times.
 *
 * These readings stand in for three lines `npm run remotestamp` used to hold on the text of the
 * `patch` case, which any fix here would have had to break.
 *
 * `--owed=…` prints a line that is still red without failing the run, and fails it once that line
 * passes, so it comes out with the fix. It is owed only for today's miss, landing about 50 ms
 * after the patch arrived; any other miss fails.
 */
import { createServer } from 'node:http';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { launchChromium } from './chromium.mjs';

const IDS = ['mixed', 'batch'];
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
        export function useRemoteLink(o) { window.hear = o.onMessage; return { clock, status: 'idle', send: nothing, notifyStateChanged: nothing }; }`,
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
        useRemote(new Proxy({ ...spare, settings, updateSettings, rideSetting }, {
          get: (t: any, k: string) => k in t ? t[k] : (kept[k] ??= /Ref$/.test(k) ? { current: null } : () => {}),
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

/** The parts a tile sets: two numbers and a toggle. Each go flips between these two. */
const A = { bubbleGlow: 0.31, saturationBoost: 1.1, keepFull: false }, B = { bubbleGlow: 0.74, saturationBoost: 1.4, keepFull: true };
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
  return { seen, turns, halves, told: window.told - told };
};
/** A fader pushed `n` steps, one every `every` ms: what React was told, and what is left standing. */
const drag = async ({ key, n, every, ahead }) => {
  const told = window.told, start = performance.now();
  let v = 0;
  for (let i = 1; i <= n; i++) {
    v = Math.round((0.05 + 0.9 * (i / n)) * 1000) / 1000;
    window.hear({ type: 'patch', settings: { [key]: v }, at: performance.now() + ahead });
    await new Promise((r) => setTimeout(r, Math.max(0, start + i * every - performance.now())));
  }
  const seconds = (performance.now() - start) / 1000;
  await new Promise((r) => setTimeout(r, 300));
  return { perSecond: (window.told - told) / seconds, asked: n / seconds, last: v, plate: window.lay()[key], react: window.settings[key] };
};

const DELAY = 80, HOPS = [5, 65], GOES = 7;
const browser = await launchChromium(chromium);
const wrong = [], got = {};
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
          const to = (await page.evaluate(() => window.lay().bubbleGlow)) === A.bubbleGlow ? B : A;
          goes.push(await page.evaluate(send, { patch: Object.fromEntries(keys.map((k) => [k, to[k]])), hop, watch: 200, ahead: AHEAD }));
          // The ride hands React what it owes within a tenth of a second; the next go starts from rest.
          await page.waitForTimeout(120);
        }
        const middle = (f) => goes.map(f).map((v) => (Number.isNaN(v) ? Infinity : v)).sort((a, b) => a - b)[GOES >> 1];
        out.push({
          hop, keys: keys.map((k) => middle((r) => r.seen[k])), halves: middle((r) => r.halves), told: Math.max(...goes.map((r) => r.told)),
          once: goes.every((r) => Object.values(r.turns).every((n) => n === 1)),
        });
      }
      return out;
    };
    got[delay] = { fader: await run(['bubbleGlow']), tile: await run(['bubbleGlow', 'saturationBoost', 'keepFull']) };
    got[delay].drag = await page.evaluate(drag, { key: 'bubbleGlow', n: 60, every: 33, ahead: AHEAD });
    await page.close();
  }
} finally { await browser.close(); server.close(); }

/** How far a landing may be from its time: a reading every few ms, and a timer's own slack. */
const NEAR = 12;
/** The gathering's twentieth of a second, as it reads here. */
const GATHER = 50;
const ms = (v) => `${v.toFixed(0)} ms`;
const said = (rows) => rows.map((r) => `sent ${r.hop} ms before it arrived: on the plate at ${r.keys.map(ms).join(', ')}`).join('; ');
const at = (rows, when) => rows.every((r) => r.keys.every((k) => Math.abs(k - when(r.hop)) <= NEAR));
const gathered = (rows) => at(rows, (hop) => hop + GATHER + 4);
const { fader, tile } = got[DELAY], still = got[0];

check('control: the hook runs, and every patch reached the plate', !wrong.length && [fader, tile, still.fader, still.tile].every((rows) => rows.every((r) => r.keys.every(Number.isFinite))), wrong[0] ?? '');
check(`with ${DELAY} ms of Input Delay a fader lands ${DELAY} ms after the finger moved, whatever the hop`, at(fader, () => DELAY), said(fader));
owing('mixed', `and so does a tile that sets two numbers and a toggle, all of it at once (54i-2d-mixed)`,
  at(tile, () => DELAY) && tile.every((r) => r.halves === 0), `${said(tile)}${tile.some((r) => r.halves) ? '; seen half laid' : ''}`, gathered(tile) && tile.every((r) => r.halves === 0));
owing('batch', `with no Input Delay a fader is on the plate the next time it draws, within ${NEAR} ms of arriving (54i-2d-batch)`,
  at(still.fader, (hop) => hop), said(still.fader), gathered(still.fader));
check('with no Input Delay a tile goes to React in one piece, once', still.tile.every((r) => r.halves === 0 && r.told === 1) && still.tile.every((r) => r.keys.every((k) => k - r.hop <= GATHER + NEAR + 4)), said(still.tile));
check('each part of a patch changes once, never there and back', [fader, tile, still.fader, still.tile].every((rows) => rows.every((r) => r.once)));
for (const [delay, { drag: d }] of Object.entries(got)) {
  check(`a fader moved thirty times a second tells React no more than twenty-odd times, and its last move stands (Input Delay ${delay})`,
    d.asked > 25 && d.perSecond <= 22 && d.plate === d.last && d.react === d.last, `${d.asked.toFixed(0)} moves a second, React told ${d.perSecond.toFixed(1)}; left at ${d.plate} and ${d.react} of ${d.last}`);
}

console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
