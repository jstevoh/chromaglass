#!/usr/bin/env node
/**
 * Why Chemical Clock's fresh pools go near black on its wash (PLAN
 * 12-tv-loops-5n-e), measured on the lab: the real solver and plate shader,
 * Chemical Clock's own settings, one pool laid on a plate, no Mac.
 *
 *   npm run gelpool
 *
 * What was reported. Left alone, the dish's turn stirs Chemical Clock's six
 * pools into one purple wash by minute 4 to 6. Three ways of feeding it a
 * fresh pool of the seed's own stock were filmed on the owner's MacBook Pro
 * (2026-12-15, 768, 20 minutes each: laid whole, soaked in, soaked in only
 * while the dish had lost dye), and every one went near black as it met the
 * wash: 11 to 15 % of the frame near black over minutes 7 to 20 against the
 * untended dish's 0 %, and laid whole, a near-black patch a sixth to a third
 * of the frame in a single frame about once a minute. The feed was taken back
 * (#1620) and the question left was whether the pool is too strong, or its
 * colour over the wash's takes out the light (a teal over a purple: between
 * them, every band).
 *
 * What the lab found. Neither, first. Under Beer and Lambert alone (the
 * look's Exposure at 0, the plain path) the wash dims a pool and its
 * surround alike, as two filters in a stack do: transmissions multiply, so a
 * pool keeps on the wash about the contrast it has on a clear dish, whatever
 * its colour (even the most transparent dye on this lamp, a yellow, and the
 * mixed wash's own colour). Under the look's own Exposure (0.58: dye under the
 * plate's film level reads as bare ground, and what is above it is stretched
 * by the film gain, sim/filmExposure.ts and `exposed` in
 * gpu/wgsl/plate/shared.ts) it does not: on a flat wash the level sits at the
 * wash and the gain at its ceiling, 9.1, so the wash is shown brighter than
 * Beer and Lambert allow and every unit a fresh pool adds is read as about
 * nine. That is a contrast stretch on the dye's concentration, which no
 * optics does: a camera's or an eye's exposure scales the light, and keeps
 * the ratio of a pool to its surround that the dye made. So on the wash a
 * pool reads deeper than its dye is, in the band it shows its colour by: the
 * red 21 times, the blue 10, a yellow 9, against what Beer and Lambert give
 * on the same plate; and laid whole it is read with the wash's ceiling gain for the frames the gain takes to slew down (time
 * constant 0.4 s): the one-frame flashes.
 *
 * The pool's strength is a second, smaller cause, the physics' own: at the
 * stock's peak (1.55) the look's teal, jade and blue let through so little
 * of the ferroin's light (the catalyst is in the whole dish, and at rest
 * it is a red filter over it, gpu/wgsl/plate/phaseChem.ts) that their cores
 * are near black even on a clear dish, which is the seed's own first minute
 * 17 to 20 % near black. That is printed below as a reading, not a line:
 * what the look's dyes should be is 5n-h.
 *
 * The lines. A pool's optical depth is −ln of the light at its core (within
 * one sigma) over the light of its surround (the plate between 0.3 and 0.4
 * of its width from the middle), in linear light (the frame's sRGB bytes
 * decoded), in one band (below: the deepest one still lit). Kept is that
 * depth on the wash over the same pool's on the clear dish. (Luminance would
 * not do: a purple wash takes the green a teal shows by, so the teal's
 * luminance contrast moves under Beer and Lambert alone; its depth in a band
 * does not.)
 *
 *   0. the pools are laid: each is at least DEPTH_LEAST deep on the clear
 *      dish, the solver holds what was laid, the bare dish reads the lamp
 *   1. under Beer and Lambert (Exposure 0) every pool keeps its depth on the
 *      wash within PLATE_KEEP (the control: the lab's plate is near physics)
 *   2. owed (exposure): under the look's Exposure, level and gain read off
 *      the plate as the app reads them, every pool's keep within KEEP of
 *      line 1's
 *   3. owed (exposure): laid whole, read with the gain the wash alone had
 *      (the frames before the slew), the same
 *
 * Owed lines print as owed while they miss and fail once they pass. Lines 2
 * and 3 were owed (exposure) until 5n-g made the Exposure the iris, a gain on
 * the plate's light (irisGain, gpu/wgsl/plate/shared.ts): settled 1.05 to
 * 1.08 of what Beer and Lambert keep (the red 21 before), laid whole 1.03 to
 * 1.07 (14.6). A first try that only dropped the gain, the iris written
 * as a depth taken off the dye, still read the red 17 times deeper: the
 * plate lays dye as opacity over the lamp, so a depth off the wash moves the
 * wash and the pool by different amounts of light.
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const IDS = ['exposure'];
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  console.log(` owed  ${name} — ${detail}`);
};

/*
  The plate. The wash is the seed's six pools (the look's five dyes, the
  first twice: seedDyes cycles them) mixed evenly, so a unit of it absorbs
  their mean; WASH is how much of it lies on every cell, the level that
  gives the untended films' light (the app's wash reads 47 of 255 at 0.3,
  the films' minutes 7 to 20 averaged 55). The pool is the seed's own
  Gaussian (lib/gelPool.ts: sigma 12 of the 128-grid) at PEAK, a quarter of
  the stock's 1.55, in each of the look's dyes, the wash's own colour, and
  a yellow, the dye this lamp shows through best: if even that collapses,
  the pool's colour is not the cause.
*/
const WASH = 0.3;
const PEAK = 0.4;
const STOCK = 1.55;
/*
  The bar. Under Beer and Lambert a pool's optical depth in a band is its
  dye's alone (the wash's share cancels between core and surround), so on
  the wash it should be what it was on the clear dish. Through this plate it
  is not quite: 0.72 to 0.83 of it under Exposure 0 (2026-12-15, software
  WebGPU), the same for every dye, so a property of the plate's compositing
  over the lamp, not of a colour; line 1 holds it within PLATE_KEEP of the
  physics. Lines 2 and 3 then ask the look's Exposure for what Beer and
  Lambert give on the same plate: its keep over line 1's, for the same pool,
  within KEEP of 1. Measured under the Exposure, settled: 1.14 to 1.43 for
  the teal, magenta and jade, and 8.6, 9.6 and 21 for the yellow, blue and
  red; laid whole 1.04 to 1.24 and 6.1 to 14.6. A pool that keeps its depth
  within a quarter is a colour on the wash; one ten times deeper in the very
  band it shows its colour by is a dark hole in it.

  Saturation Boost is held at 1 (none) on every draw: it pushes each pixel's
  colour away from its own grey, which is a grade on the picture, not light
  through dye, and on a purple wash it turns a band's ratio by itself (the
  blue pool's 2.65 on the clear dish at the look's 1.5). With it neutral the
  lines see the optics and the exposure, and nothing else differs between
  them.
*/
const KEEP = 0.75;
/*
  The least optical depth a pool must have on the clear dish, in its band,
  for its keeping to mean anything. The look's blue, red and yellow are near
  perfect filters through this plate (its amount is 2.8 times the dye's), so
  they have no band that is both lit and deep: where light comes through
  they take 8 to 17 % of it. That is still ten times what 8-bit light can
  tell at their brightness (an sRGB step there is about 0.5 %, an optical
  depth of 0.005), so the bar is 0.05, and the two-sided keep below catches
  a pool that vanishes (its depth to nothing) as well as one that goes black.
*/
const DEPTH_LEAST = 0.05;
/** How far the plate's own optics may move a pool's depth on the wash (the control, line 1): measured 0.72 to 0.83, the same for every dye. */
const PLATE_KEEP = 0.6;
const SIZE = 160;

const { page, close } = await openLab();
const gpuErrors = [];
page.on('console', (m) => { if (/gpu error|device lost/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });

const res = await page.evaluate(async ({ WASH, PEAK, STOCK, SIZE }) => {
  await lab.create(256);
  const look = lab.look('chemical-clock');
  const S = look.settings;
  const L = 192, SIG = 12 / 128;
  const abs = look.dyes.map((c) => lab.dyeOf([c.r, c.g, c.b]));
  const seedIdx = [0, 1, 2, 3, 4, 0];
  const washA = [0, 1, 2].map((k) => seedIdx.reduce((s, i) => s + abs[i][k], 0) / seedIdx.length);
  const names = ['teal', 'magenta', 'jade', 'blue', 'red'];
  const pools = [...names.map((n, i) => ({ n, a: abs[i] })), { n: 'wash colour', a: washA }, { n: 'yellow', a: lab.dyeOf([1, 0.92, 0]) }];
  const lay = (w, p, a) => {
    const d = new Array(L * L * 4).fill(0), amt = new Float32Array(L * L);
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
      const x = (i + 0.5) / L - 0.5, y = (j + 0.5) / L - 0.5;
      const g = a ? p * Math.exp(-(x * x + y * y) / (2 * SIG * SIG)) : 0;
      const k = (i + j * L) * 4;
      for (let c = 0; c < 3; c++) d[k + c] = w * washA[c] + (a ? g * a[c] : 0);
      d[k + 3] = amt[i + j * L] = w + g;
    }
    return { d, amt };
  };
  const lin = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  // Each band's light at the pool's core and in its surround (linear), and the core's luminance and near-black share.
  const read = (px) => {
    const st = (pred) => { let n = 0, Y = 0, blk = 0; const c = [0, 0, 0];
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        if (!pred(Math.hypot((x + 0.5) / SIZE - 0.5, (y + 0.5) / SIZE - 0.5))) continue;
        const k = (y * SIZE + x) * 4, r = lin(px[k]), g = lin(px[k + 1]), b = lin(px[k + 2]);
        const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        n++; Y += l; c[0] += r; c[1] += g; c[2] += b; blk += l < 0.015 ? 1 : 0;   // near black: under 1.5 % of full light, about 32 of 255 in sRGB
      }
      return { Y: Y / n, c: c.map((v) => v / n), black: blk / n }; };
    const core = st((d) => d < SIG), ring = st((d) => d > 0.3 && d < 0.4);
    return { core: core.Y, black: core.black, coreBand: core.c, ringBand: ring.c };
  };
  // Lay, step once, and read the film level and gain off the plate as the app does, from the solver's own dye (its 192² readback).
  const put = async (laid) => {
    lab.solver().clear(); lab.addDye(laid.d); lab.flush(); await lab.step(1);
    const dye = await lab.field('dye'), dens = new Float32Array(L * L);
    let held = 0; for (let k = 0; k < L * L; k++) { dens[k] = dye[k * 4 + 3]; held += dens[k]; }
    let laidSum = 0; for (let k = 0; k < L * L; k++) laidSum += laid.amt[k];
    return { film: lab.filmExposure(dens, L), held: laidSum > 0 ? held / laidSum : 1 };
  };
  const draw = async (laid, mode, film = null) => {
    const on = await put(laid);
    const fl = film ?? on.film;
    const px = await lab.render(SIZE, { ...S, saturationBoost: 1, exposure: mode === 'beer' ? 0 : S.exposure },
      { zoom: 1, cx: 0.5, cy: 0.5, macroAmount: 0, bubbles: 0, filmLevel: fl.level, filmGain: fl.gain });
    return { ...read(px), film: fl, held: on.held };
  };
  const washOnly = lay(WASH, 0, null), clearOnly = lay(0, 0, null);
  const washFilm = (await put(washOnly)).film;
  const out = { washFilm, bare: await draw(clearOnly, 'beer'), pools: [] };
  for (const pool of pools) {
    const onClear = lay(0, PEAK, pool.a), onWash = lay(WASH, PEAK, pool.a), stock = lay(0, STOCK, pool.a);
    out.pools.push({
      n: pool.n, line: pool.n !== 'wash colour',
      beer: { clear: await draw(onClear, 'beer'), wash: await draw(onWash, 'beer') },
      app: { clear: await draw(onClear, 'app'), wash: await draw(onWash, 'app') },
      whole: { wash: await draw(onWash, 'app', washFilm) },
      stock: await draw(stock, 'beer'),
    });
  }
  return out;
}, { WASH, PEAK, STOCK, SIZE });
await close();

const f2 = (v) => v.toFixed(2);
const pc = (v) => `${(100 * v).toFixed(0)}%`;
/*
  The band a pool is read in, and what is read there. Under Beer and Lambert
  a pool's optical depth in a band, −ln(core / surround), is its dye's alone,
  the wash's share cancelling between the two, so it is the same on the clear
  dish and on the wash in every band; what decides the band is only that it
  is measured, not guessed from 8-bit black. So the band is the one where the
  pool is deepest on the clear dish while its core keeps light there on both
  plates under Beer and Lambert (BAND_LIGHT of full, about 14 of 255 in sRGB),
  and kept is the depth on the wash over the depth on the clear dish: 1 is the
  physics, under 1 the pool fades into the wash, over 1 it goes darker in it.
*/
const BAND_LIGHT = 0.004;
const depth = (r, b) => -Math.log(Math.max(r.coreBand[b], 1e-6) / Math.max(r.ringBand[b], 1e-6));
for (const p of res.pools) {
  const lit = [0, 1, 2].filter((b) => p.beer.clear.coreBand[b] >= BAND_LIGHT && p.beer.wash.coreBand[b] >= BAND_LIGHT);
  p.band = lit.length ? lit.reduce((a, b) => (depth(p.beer.clear, b) > depth(p.beer.clear, a) ? b : a)) : -1;
}
console.log(`  wash ${WASH} alone: film level ${f2(res.washFilm.level)}, gain ${f2(res.washFilm.gain)} (the ceiling is 3.2 / 0.35 = 9.14)`);
console.log(`  bare dish (Exposure 0): light ${f2(res.bare.core)} of the lamp's full`);
console.log(`  pool at ${PEAK}, optical depth in its band (clear → wash, kept):  Beer–Lambert  |  look's Exposure (settled)  |  laid whole`);
const kept = { beer: [], app: [], whole: [] };
const ok = (v) => v >= KEEP && v <= 1 / KEEP;
for (const p of res.pools) {
  if (p.band < 0) { console.log(`    ${p.n.padEnd(12)} no band with light at its core on a clear dish (a reading only)`); continue; }
  const b = p.band, d = (r) => depth(r, b);
  const kb = d(p.beer.wash) / d(p.beer.clear), ka = d(p.app.wash) / d(p.app.clear), kw = d(p.whole.wash) / d(p.app.clear);
  if (p.line) { kept.beer.push([p.n, kb]); kept.app.push([p.n, ka]); kept.whole.push([p.n, kw]); }
  console.log(`    ${p.n.padEnd(12)} ${'RGB'[b]} ${f2(d(p.beer.clear))} → ${f2(d(p.beer.wash))}, ${f2(kb)}  |  ${f2(d(p.app.clear))} → ${f2(d(p.app.wash))}, ${f2(ka)} (level ${f2(p.app.wash.film.level)}, gain ${f2(p.app.wash.film.gain)})  |  ${f2(d(p.whole.wash))}, ${f2(kw)}${p.line ? '' : '  (a reading: its core near black)'}`);
}
console.log(`  reading (5n-h): the stock (${STOCK}) on a clear dish under Beer–Lambert, core light and near black: ${res.pools.map((p) => `${p.n} ${f2(p.stock.core)} ${pc(p.stock.black)}`).join(', ')}`);

const lined = res.pools.filter((p) => p.line);
const draws = lined.flatMap((p) => [p.beer.clear, p.beer.wash, p.app.clear, p.app.wash, p.whole.wash]);
const rel = (rows) => rows.map(([n, v], i) => [n, v / kept.beer[i][1]]);
const within = (v, k) => Number.isFinite(v) && v >= k && v <= 1 / k;
const worst = (rows) => rows.reduce((a, b) => (!Number.isFinite(b[1]) || Math.abs(Math.log(b[1])) > Math.abs(Math.log(a[1])) ? b : a));
const show = (rows, k) => { const [n, v] = worst(rows); return `${rows.map(([m, x]) => `${m} ${f2(x)}`).join(', ')}; furthest ${f2(v)} (${n}), between ${f2(k)} and ${f2(1 / k)}`; };
check(`0. the pools are laid: each has a lit band where it is at least ${DEPTH_LEAST} deep on the clear dish under both exposures; the plate holds what was laid; the bare dish reads the lamp through the ferroin`,
  lined.every((p) => p.band >= 0 && depth(p.beer.clear, p.band) >= DEPTH_LEAST && depth(p.app.clear, p.band) >= DEPTH_LEAST)
    && draws.every((r) => Math.abs(r.held - 1) < 0.03) && res.bare.core > 0.15,
  `least depth ${f2(Math.min(...lined.map((p) => p.band < 0 ? 0 : Math.min(depth(p.beer.clear, p.band), depth(p.app.clear, p.band)))))}, held ${f2(Math.min(...draws.map((r) => r.held)))} to ${f2(Math.max(...draws.map((r) => r.held)))} of what was laid, bare dish ${f2(res.bare.core)}`);
check('1. under Beer and Lambert (Exposure 0) every pool keeps its clear-dish depth on the wash, within the plate\'s own', kept.beer.every(([, v]) => within(v, PLATE_KEEP)), show(kept.beer, PLATE_KEEP));
owedCheck('exposure', '2. under the look\'s Exposure, its level and gain read off the plate, every pool keeps on the wash what Beer and Lambert keep', rel(kept.app).every(([, v]) => within(v, KEEP)), show(rel(kept.app), KEEP));
owedCheck('exposure', `3. laid whole, read with the gain the wash alone had (${f2(res.washFilm.gain)}), every pool keeps on the wash what Beer and Lambert keep`, rel(kept.whole).every(([, v]) => within(v, KEEP)), show(rel(kept.whole), KEEP));
check('no GPU validation errors', gpuErrors.length === 0, gpuErrors.slice(0, 2).join(' | '));
const failed = checks.filter((c) => !c.ok);
console.log(failed.length ? `gelpool: ${failed.length} FAIL` : 'gelpool: all ok');
process.exit(failed.length ? 1 : 0);
