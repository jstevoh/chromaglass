#!/usr/bin/env node
/**
 * The Mixer's analyzer heard through the ear's own path (PLAN 34c).
 *
 *   npm run analyzer
 *
 * The analyzer (`src/components/MixerAnalyzer.tsx`) draws four views of the
 * sound on the Mixer panel: a spectrum by the ear's eight bands, a scope, a
 * spectrogram and a goniometer. Until this check nothing asked whether any of
 * them draws what was heard: `npm run lint` holds the types and the desk's
 * layout checks only find the panel. So this feeds the component readings of
 * a test tone made by the same code the show's ear runs (`songAudioTrack`:
 * the analyser emulator, `AudioFeatures`, the level hook's bytes, as a song
 * render hears its song) and reads the canvases back:
 *
 *   spectrum    a 1 kHz sine's tallest bar is the band `bandForHz(1000)`
 *               names, and it stands clear of every other bar; a 5 kHz sine,
 *               the control, moves the tallest bar to `bandForHz(5000)` (not
 *               100 Hz: the ear's two lowest bands both fill to the top on a
 *               low sine, so its tallest bar is a tie, not a reading). A bar
 *               is the analyzer's violet fill and cap (blue well above red),
 *               read below the band numbers at the top, so the white trace and
 *               the grey grid never count.
 *   goniometer  a mono tone (the ear's one channel, L = R) is a vertical
 *               line: every lit trace pixel within 2 px of the centre column,
 *               spanning a third of the height or more. The control is the
 *               same reading with its right channel inverted (L = −R), which
 *               a goniometer draws as a horizontal line, and must spread
 *               sideways; if it did not, the probe would be reading the
 *               vertical axis of the grid, not the trace.
 *   still DOM   a second of fresh readings, one per frame, redraws the
 *               canvases (the spectrum's pixels change as the feed swaps
 *               tones, both spectra seen, and `readAudio` called on most frames) with no DOM
 *               mutation under the analyzer and no React commit: the drawing
 *               is the requestAnimationFrame loop's, on the canvases, never a
 *               state update per reading (the reason the ear hands out its
 *               buffers instead of a store; see `app/earNow.ts`). The control
 *               is one tap on the phone layout's view picker in the same
 *               page, which both counters must see.
 *   picker      the phone layout (`touch`) shows one view at a time: each of
 *               the four tabs, tapped, leaves exactly its own canvas.
 *
 * The phone sheet itself (the picker's tabs a thumb's size and unclipped on
 * the real Mixer sheet, with the app's CSS) is `npm run phone`'s
 * (`scripts/phoneAnalyzer.mjs`).
 *
 * About ten seconds; no GPU (the canvases are 2D).
 */
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { chromium } from 'playwright';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`);
};

/*
  Development React, so `<Profiler onRender>` counts commits (production
  React leaves the profiler out). The entry makes its own tones in the page
  and hands them to the analyzer one reading per call of `readAudio`.
*/
const entry = `
import { createElement as h, Profiler, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { MixerAnalyzer } from './src/components/MixerAnalyzer';
import { songAudioTrack } from './src/lib/songTrack';
import { bandForHz, BAND_SOURCES } from './src/lib/audioFeatures';

const RATE = 48000, FPS = 60;
function tone(hz, seconds = 1.2) {
  const pcm = new Float32Array(Math.round(RATE * seconds));
  for (let i = 0; i < pcm.length; i++) pcm[i] = 0.5 * Math.sin(2 * Math.PI * hz * i / RATE);
  // Past the first half second: the ear's floor and calibration have settled.
  return songAudioTrack(pcm, RATE, FPS).slice(30);
}
const feeds = { k1: tone(1000), k5: tone(5000) };
// The control for the goniometer: the same reading with the right channel inverted.
feeds.anti = feeds.k1.map(a => ({ ...a, rightTimeDomainData: a.timeDomainData.map(v => 256 - v > 255 ? 255 : 256 - v) }));
const feed = { name: 'k1', i: 0, calls: 0, swap: 0 };
window.__feed = feed;
window.__band = { k1: BAND_SOURCES.indexOf(bandForHz(1000)), k5: BAND_SOURCES.indexOf(bandForHz(5000)) };
const read = () => {
  feed.calls++;
  let name = feed.name;
  // In swap mode, five frames of each tone in turn, so a redraw shows.
  if (feed.swap) name = Math.floor(feed.calls / 5) % 2 ? 'k5' : 'k1';
  const list = feeds[name];
  return list[feed.i++ % list.length];
};
window.__commits = 0;
const onRender = () => { window.__commits++; };
function App() {
  const readAudio = useCallback(read, []);
  return h('div', { style: { width: '420px' } },
    h(Profiler, { id: 'desk', onRender }, h(MixerAnalyzer, { readAudio, testId: 'desk-mixer-analyzer' })),
    h(Profiler, { id: 'phone', onRender }, h(MixerAnalyzer, { touch: true, readAudio, testId: 'phone-mixer-analyzer' })));
}
createRoot(document.getElementById('root')).render(h(App));
`;

const js = (await build({
  stdin: { contents: entry, resolveDir: process.cwd(), loader: 'tsx', sourcefile: 'entry.tsx' },
  bundle: true, format: 'esm', platform: 'browser', write: false, logLevel: 'silent', jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"development"', 'import.meta.env': '{}' },
  loader: { '.png': 'dataurl', '.svg': 'dataurl', '.css': 'empty' },
})).outputFiles[0].text;
const html = '<!doctype html><meta charset="utf-8"><body style="margin:0;background:#000"><div id="root"></div><script type="module" src="/a.js"></script></body>';
const server = createServer((req, res) => {
  if (req.url === '/a.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); res.end(js); return; }
  res.writeHead(200, { 'content-type': 'text/html' }); res.end(html);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForSelector('[data-testid="desk-mixer-analyzer-goniometer"]');
  const use = async (name, swap = 0) => {
    await page.evaluate(({ name, swap }) => { Object.assign(window.__feed, { name, swap, i: 0 }); }, { name, swap });
    await page.waitForTimeout(250);
  };

  // Each bar's height, in canvas pixels, by band: the violet fill and cap
  // (blue more than 20 above red), from the bottom up, below the band numbers.
  const bars = () => page.evaluate(() => {
    const c = document.querySelector('[data-testid="desk-mixer-analyzer-spectrum"]');
    const { width: W, height: H } = c;
    const px = c.getContext('2d').getImageData(0, 0, W, H).data;
    const bw = W / 8, out = [];
    for (let b = 0; b < 8; b++) {
      let best = 0;
      for (let x = Math.ceil(b * bw + 4); x < (b + 1) * bw - 4; x++) {
        let top = H;
        for (let y = H - 1; y >= 12; y--) {
          const i = (y * W + x) * 4;
          if (px[i + 2] > px[i] + 20 && px[i + 2] > 60) top = y; else break;
        }
        best = Math.max(best, H - top);
      }
      out.push(best);
    }
    return out;
  });
  const bandNames = await page.evaluate(() => window.__band);
  const peakOf = (b) => b.indexOf(Math.max(...b));
  const runnerUp = (b) => Math.max(...b.filter((_, i) => i !== peakOf(b)));

  await use('k1');
  const k1 = await bars();
  check('34c: a 1 kHz tone\'s tallest spectrum bar is its band, clear of every other bar',
    peakOf(k1) === bandNames.k1 && k1[bandNames.k1] >= 20 && runnerUp(k1) <= 0.8 * k1[bandNames.k1],
    `bars ${k1.join(' ')} px; band ${bandNames.k1 + 1} expected, tallest ${peakOf(k1) + 1}`);
  await use('k5');
  const k5 = await bars();
  check('34c (control): a 5 kHz tone moves the tallest bar to its own band',
    peakOf(k5) === bandNames.k5 && bandNames.k5 !== bandNames.k1,
    `bars ${k5.join(' ')} px; band ${bandNames.k5 + 1} expected, tallest ${peakOf(k5) + 1}`);

  // The goniometer's trace: its lavender (blue well above red, bright), never
  // the grey grid or the letters.
  const trace = () => page.evaluate(() => {
    const c = document.querySelector('[data-testid="desk-mixer-analyzer-goniometer"]');
    const { width: W, height: H } = c;
    const px = c.getContext('2d').getImageData(0, 0, W, H).data;
    let n = 0, dx = 0, y0 = H, y1 = -1, x0 = W, x1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (px[i + 2] > 120 && px[i + 2] > px[i] + 20) {
        n++; dx = Math.max(dx, Math.abs(x + 0.5 - W / 2));
        y0 = Math.min(y0, y); y1 = Math.max(y1, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      }
    }
    return { W, H, n, dx, ySpan: y1 - y0 + 1, xSpan: x1 - x0 + 1 };
  });
  await use('k1');
  const mono = await trace();
  check('34c: a mono tone draws the goniometer\'s vertical line, every trace pixel within 2 px of the centre',
    mono.n > 0 && mono.dx <= 2 && mono.ySpan >= mono.H / 3,
    `${mono.n} px, farthest ${mono.dx} px off centre, ${mono.ySpan} of ${mono.H} px tall`);
  await use('anti');
  const anti = await trace();
  check('34c (control): the same tone with its right channel inverted spreads sideways',
    anti.xSpan >= anti.W / 3 && anti.dx > 2, `${anti.xSpan} of ${anti.W} px wide, ${anti.ySpan} px tall`);

  // A second of fresh readings: drawn, and nothing in the DOM or React moves.
  const still = await page.evaluate(async () => {
    const roots = [...document.querySelectorAll('[data-testid="desk-mixer-analyzer"], [data-testid="phone-mixer-analyzer"]')];
    let mutations = 0;
    const mo = new MutationObserver((list) => { mutations += list.length; });
    for (const r of roots) mo.observe(r, { subtree: true, childList: true, attributes: true, characterData: true });
    const spec = document.querySelector('[data-testid="desk-mixer-analyzer-spectrum"]');
    const sum = () => { const d = spec.getContext('2d').getImageData(0, 0, spec.width, spec.height).data; let s = 0; for (let i = 0; i < d.length; i += 7) s = (s * 31 + d[i]) >>> 0; return s; };
    const feed = window.__feed;
    Object.assign(feed, { swap: 1, i: 0 });
    const calls0 = feed.calls, commits0 = window.__commits;
    // The tallest band in each picture, read as \`bars\` reads it: a decay
    // left over from the last tone changes the picture too, so the line asks
    // that both tones' own bands stood tallest in some picture of the second,
    // i.e. the fresh readings were drawn, not only faded.
    const tallest = () => {
      const { width: W, height: H } = spec;
      const px = spec.getContext('2d').getImageData(0, 0, W, H).data;
      const bw = W / 8; let at = -1, most = 0;
      for (let b = 0; b < 8; b++) {
        for (let x = Math.ceil(b * bw + 4); x < (b + 1) * bw - 4; x++) {
          let top = H;
          for (let y = H - 1; y >= 12; y--) { const i = (y * W + x) * 4; if (px[i + 2] > px[i] + 20 && px[i + 2] > 60) top = y; else break; }
          if (H - top > most) { most = H - top; at = b; }
        }
      }
      return at;
    };
    const sums = new Set(), peaks = new Set();
    const t0 = performance.now();
    while (performance.now() - t0 < 1000) { sums.add(sum()); peaks.add(tallest()); await new Promise(r => setTimeout(r, 50)); }
    await new Promise(r => setTimeout(r, 0));
    const out = { mutations, commits: window.__commits - commits0, calls: feed.calls - calls0, pictures: sums.size, bothTones: peaks.has(window.__band.k1) && peaks.has(window.__band.k5), peaks: [...peaks].map(b => b + 1).join(',') };
    // The control: one tap on the phone picker, seen by both counters.
    let tapped = 0;
    const mo2 = new MutationObserver((list) => { tapped += list.length; });
    for (const r of roots) mo2.observe(r, { subtree: true, childList: true, attributes: true, characterData: true });
    const commits1 = window.__commits;
    document.querySelector('[data-testid="phone-mixer-analyzer-view-scope"]').click();
    await new Promise(r => setTimeout(r, 100));
    out.tapMutations = tapped; out.tapCommits = window.__commits - commits1;
    mo.disconnect(); mo2.disconnect(); feed.swap = 0;
    return out;
  });
  check('34c: a second of fresh readings redraws the analyzer with no DOM mutation and no React commit',
    still.mutations === 0 && still.commits === 0 && still.calls >= 30 && still.pictures >= 2 && still.bothTones,
    `${still.calls} readings drawn, ${still.pictures} different spectra, tallest bands ${still.peaks} (want both tones' own), ${still.mutations} mutations, ${still.commits} commits`);
  check('34c (control): one tap on the phone picker is seen by both counters',
    still.tapMutations > 0 && still.tapCommits > 0, `${still.tapMutations} mutations, ${still.tapCommits} commits`);

  // The phone layout: one view at a time, the one tapped.
  const views = ['spectrum', 'scope', 'spectrogram', 'goniometer'];
  const shown = [];
  for (const v of [...views.slice(1), views[0]]) {
    await page.getByTestId(`phone-mixer-analyzer-view-${v}`).click();
    const canvases = await page.$$eval('[data-testid="phone-mixer-analyzer"] canvas', (els) => els.map((e) => e.dataset.testid));
    const selected = await page.getByTestId(`phone-mixer-analyzer-view-${v}`).getAttribute('aria-selected');
    shown.push({ v, ok: canvases.length === 1 && canvases[0] === `phone-mixer-analyzer-${v}` && selected === 'true', say: `${v} → ${canvases.join(',') || 'none'}` });
  }
  check('34c: the phone analyzer shows one view at a time, the one tapped', shown.every((s) => s.ok), shown.map((s) => s.say).join(' · '));
  check('34c: no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
