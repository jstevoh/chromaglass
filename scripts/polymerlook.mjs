#!/usr/bin/env node
/**
 * What the two Polymer looks show on a playing plate (PLAN 34a-22-polymer):
 * how much of the dish is in the colours of a stress, and how much it moves.
 *
 *   npm run build && npm run polymerlook                 # a real GPU, about a minute
 *   npm run polymerlook -- --looks=polymer-whip --patch='{"globalSpeed":0.03}'
 *   npm run polymerlook -- --shots=<dir>                 # and a picture of each sample
 *
 * `npm run polymerstress` proves the liquid and its optics on flows it makes.
 * It cannot see a look whose own flow never pulls the threads: the first
 * films of the rebuilt lens had Polymer Whip at the pale end of the first
 * colours and all but still after two seconds, and Velvet Whip with a flat
 * grey disc over the middle two fifths, and every line of that check green.
 *
 * So this opens the app itself on each look, on the film's seed and its 512 grid (a coarser
 * one stirs less: 17% past the colours against 23%), lets it run, and reads the
 * stretch the solver carries and the gap it is carried in, which together are
 * the lag at every cell. The colour of a lag is the lens's own table. From
 * those, over the round dish, and of the soapy water in it (ferrofluid and oil hold no
 * threads, so they are black whatever the stir, and are told apart by the solver's
 * own count of them, not by their being dark):
 *
 *   coloured   the share of it whose colour has a chroma a person calls
 *              a colour (its primaries four tenths of full light apart: the pale blue
 *              and pale straw under 350 nm are not that)
 *   washed     the share past 1800 nm, where the orders overlap toward grey, of the middle
 *              two thirds: a wall filled by the plate shows that and no more of it, and a look
 *              with a magnet is fastest there. Over the whole dish Velvet Whip read 11% where
 *              its film was two fifths grey
 *   dark       the share under 90 nm, which reads as black
 *   other      the share of the dish that is ferrofluid or oil, in none of the above
 *   moves      the mean change of a cell's light over one second
 */
import { chromium } from 'playwright';
import { installFrameReader } from './frame.mjs';
import { launchChromium, port, untilServing } from './chromium.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { retarderColour } from '../src/lib/polar.ts';
import { polymerRetardance } from '../src/lib/polymer.ts';
import { DISH_GAP_FIELD_METRES, DISH_METRES } from '../src/lib/turntable.ts';
import { POLYMER_PASSES } from '../src/gpu/wgsl/lenses/polymer.ts';

const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const looks = opt('looks', 'polymer-whip,velvet-whip').split(',');
const patches = JSON.parse(opt('patches', 'null')) ?? [JSON.parse(opt('patch', 'null'))];
const settle = Number(opt('settle', 5)), samples = Number(opt('samples', 5)), shots = opt('shots', ''), music = process.argv.includes('--music');
if (shots) mkdirSync(shots, { recursive: true });
/**
 * The least of the water in colour, the most of its middle washed to grey, and the least change a second, in each look; the
 * most of the drawn picture that is a plain grey (Velvet Whip drew 9% when it was wrong, 0 to 2% since); and the most of
 * the dish that may be ferrofluid or oil, or the rest would be said of a sliver.
 */
const BARS = { coloured: 0.45, washed: 0.15, moves: 0.03, grey: 0.06, other: 0.5 };

let failed = 0;
const check = (name, ok, detail) => { if (!ok) failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name} — ${detail}`); };
const PORT = port(4730, 'POLYMERLOOK_PORT');
const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { detached: true, stdio: 'ignore' });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
process.on('exit', stop);
for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => process.exit(130));
await untilServing(PORT, { child: server });

/** In the page: the stretch and the gap on the stress field's own cells, and the speed there in metres a second. */
const read = async () => {
  const fluid = window.chromaglassDebug().fluids?.[0], g = fluid?.gpu, P = g?.polymerPlate;
  if (!P) return null;
  const d = g.device, t = P.field, n = t.width, buf = d.createBuffer({ size: n * n * 16, usage: 9 });
  const enc = d.createCommandEncoder();
  enc.copyTextureToBuffer({ texture: t }, { buffer: buf, bytesPerRow: n * 16 }, [n, n]);
  d.queue.submit([enc.finish()]);
  const [sq, vel] = await Promise.all([g.readSqueeze(), g.readField('vel'), buf.mapAsync(1)]);
  const c = new Float32Array(buf.getMappedRange().slice(0)); buf.destroy();
  const [travel, , seconds, dish] = P.nums, L = g.L;
  const out = [];
  for (let j = 0; j < n; j += 2) for (let i = 0; i < n; i += 2) {
    const x = (i + 0.5) / n, y = (j + 0.5) / n, k = (j * n + i) * 4, r = Math.hypot(x - 0.5, y - 0.5);
    if (r > 0.46) { out.push(null); continue; }
    const q = (m) => Math.min(m - 1, Math.floor(y * m)) * m + Math.min(m - 1, Math.floor(x * m));
    const v = q(L) * 4;
    out.push([r, Math.hypot(c[k] - c[k + 2], 2 * c[k + 1]), sq.gap[q(sq.n)], Math.hypot(vel[v], vel[v + 1]) * travel * dish / Math.max(seconds, 1e-6), c[k + 3]]);
  }
  return { cells: out, detail: window.chromaglassSettings().physicsLensDetail, adapter: window.chromaglassDebug().status?.renderer, steps: window.chromaglassDebug().status?.stepsPerSec, grid: g.N };
};
/**
 * In the page: the plate's own picture (the app's reader, since a shown WebGPU canvas copies out black), the round dish
 * of it, and the share of that which is a plain middle grey: no one lag gives it, for Newton's own greys are lighter or
 * darker. It is what a lag past the colours draws, and what many orders inside one pixel do.
 */
const draw = async (keep) => {
  const shot = await window.__cgShot('still');
  if (!shot) return null;
  const w = shot.w, h = shot.h, cv = new OffscreenCanvas(w, h), x = cv.getContext('2d', { willReadFrequently: true });
  x.putImageData(window.__shots.still, 0, 0);
  const s = Math.floor(Math.min(w, h) * 0.66), d = x.getImageData(Math.floor((w - s) / 2), Math.floor((h - s) / 2), s, s).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) { const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]); if (hi - lo < 26 && hi > 110 && hi < 200) n++; }
  let png = null;
  if (keep) { const b = new Uint8Array(await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer()); let t = ''; for (let i = 0; i < b.length; i += 32768) t += String.fromCharCode(...b.subarray(i, i + 32768)); png = btoa(t); }
  return { grey: n / (d.length / 4), size: [w, h], png };
};
const at = (a, q) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(q * (a.length - 1))] : NaN);
const mean = (a) => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length);

const browser = await launchChromium(chromium);
try {
  for (const look of looks) for (const [pi, patch] of patches.entries()) {
    const page = await browser.newPage({ viewport: { width: 960, height: 720 } });
    page.on('pageerror', (e) => console.log('  page:', e.message.slice(0, 160)));
    await installFrameReader(page);
    await page.goto(`http://localhost:${PORT}/?debug&tier=local&look=${look}${opt('query', '&seed=5&sim=512')}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.chromaglassDebug?.().fluids?.[0]?.gpu?.polymerPlate, null, { timeout: 90000 }).catch(async () => {
      const seen = await page.evaluate(() => { const d = window.chromaglassDebug?.(), s = window.chromaglassSettings?.(); return { debug: !!d, renderer: d?.status?.renderer, steps: d?.status?.stepsPerSec, fluids: d?.fluids?.length, gpu: !!d?.fluids?.[0]?.gpu, lens: [s?.physicsLens, s?.physicsLensType] }; });
      throw new Error(`${look}: no stress field on the plate after 90 s: ${JSON.stringify(seen)}`);
    });
    if (patch) await page.evaluate((p) => window.chromaglassSettings(p), patch);
    if (music) { await page.mouse.click(480, 360); await page.evaluate(() => window.chromaglassMusic?.()); }
    await page.waitForTimeout(settle * 1000);
    const all = [], changes = [], greys = [];
    let size = null;
    let last = null, told = null;
    for (let k = 0; k < samples; k++) {
      const r = await page.evaluate(read);
      const seen = await page.evaluate(draw, !!shots);
      if (seen) { greys.push(seen.grey); size = seen.size; }
      if (seen?.png) writeFileSync(join(shots, `${look}-${pi}-${k}.png`), Buffer.from(seen.png, 'base64'));
      if (!r) { await page.waitForTimeout(1000); continue; }
      told = r;
      const scale = POLYMER_PASSES * (0.45 + 1.1 * (r.detail ?? 0.5));
      const cells = r.cells.map((c) => c && { r: c[0], lag: scale * polymerRetardance(c[1], c[2] * DISH_GAP_FIELD_METRES), speed: c[3] * 1000, gap: c[2] * DISH_GAP_FIELD_METRES * 1000, other: c[4] > 0.5 });
      for (const c of cells) if (c) { c.rgb = retarderColour(Math.min(c.lag, 3000)); c.chroma = Math.max(...c.rgb) - Math.min(...c.rgb); }
      all.push(...cells.filter(Boolean));
      if (last) changes.push(mean(cells.flatMap((c, i) => (c && !c.other ? c.rgb.map((v, q) => Math.abs(v - last[i].rgb[q])) : []))));
      last = cells;
      await page.waitForTimeout(1000);
    }
    await page.close();
    const rows = all.filter((c) => !c.other), other = 1 - rows.length / Math.max(1, all.length);
    if (!rows.length) { check(`${look}: the stress was read`, false, 'the plate was gone each time it was asked'); continue; }
    const share = (rs, f) => rs.filter(f).length / Math.max(1, rs.length);
    const tell = (rs) => `lag ${[0.1, 0.5, 0.9].map((q) => at(rs.map((c) => c.lag), q).toFixed(0)).join('/')} nm, speed ${[0.1, 0.5, 0.9].map((q) => at(rs.map((c) => c.speed), q).toFixed(2)).join('/')} mm/s, gap ${at(rs.map((c) => c.gap), 0.5).toFixed(2)} mm`;
    const coloured = share(rows, (c) => c.chroma > 0.4 && c.lag < 1800), washed = share(rows.filter((c) => c.r < 0.33), (c) => c.lag > 1800), dark = share(rows, (c) => c.lag < 90), moves = mean(changes);
    console.log(`\n${look}${patch ? ` ${JSON.stringify(patch)}` : ''}${music ? ' (music)' : ''}   ${told?.adapter ?? 'no plate'}, ${Number(told?.steps).toFixed(0)} steps/s, plate grid ${told?.grid}, ${(other * 100).toFixed(0)}% of the dish ferrofluid or oil`);
    console.log(`  drawn   ${(mean(greys) * 100).toFixed(0)}% of the drawn plate plain grey, ${size?.join(' by ')} (${greys.map((v) => (v * 100).toFixed(0)).join(' ')})`);
    console.log(`  whole   ${tell(rows)} (the tenth, the middle, the ninetieth)`);
    console.log(`  middle  ${tell(rows.filter((c) => c.r < 0.18))}`);
    console.log(`  outer   ${tell(rows.filter((c) => c.r > 0.32))}`);
    check(`${look}: its water is in the colours of its stress`, coloured > BARS.coloured, `${(coloured * 100).toFixed(0)}% coloured (bar: over ${BARS.coloured * 100}%), ${(dark * 100).toFixed(0)}% dark, moves by second ${changes.map((v) => v.toFixed(3)).join(' ')}`);
    check(`${look}: and not past them, into grey`, washed < BARS.washed, `${(washed * 100).toFixed(0)}% of its middle past 1800 nm (bar: under ${BARS.washed * 100}%)`);
    check(`${look}: and what is drawn is not grey either`, greys.length > 0 && mean(greys) < BARS.grey, greys.length ? `${(mean(greys) * 100).toFixed(0)}% of the picture a plain grey (bar: under ${BARS.grey * 100}%)` : 'no picture came back');
    check(`${look}: and there is water to see it in`, other < BARS.other, `${(other * 100).toFixed(0)}% of the dish ferrofluid or oil (bar: under ${BARS.other * 100}%)`);
    check(`${look}: and the picture keeps moving`, moves > BARS.moves, `a cell's light changes ${moves.toFixed(3)} of full in a second (bar: over ${BARS.moves})`);
  }
} finally { await browser.close(); stop(); }
console.log(failed ? `\n${failed} failed` : '\nall ok');
process.exit(failed ? 1 : 0);
