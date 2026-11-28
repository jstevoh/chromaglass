#!/usr/bin/env node
/**
 * Satellite bubbles: the foam's tiny air bubbles, held in its borders and
 * drawn as lenses (PLAN 47b-8).   npm run satellites   (the lab: scripts/lab.mjs)
 *
 * The owner's macro soap-foam films (2026-11-28) hold hundreds of small
 * bubbles a frame in the borders and at the junctions, each a small lens;
 * ours held none. The laws are in lib/satellites.ts (whose header says where
 * each comes from), the shaders compute them per speck and per pixel
 * (gpu/wgsl/satellites.ts), and this holds the feature:
 *
 *   A. The laws, in numbers (node). A speck rises to the top glass within a
 *      quarter of a second; resting there it rolls at a quarter of
 *      the flow for the smallest and with it for the largest (Goldman, Cox
 *      and Brenner); surface energy pushes it out of oil faster than a frame
 *      lets a cell move; pressed on a cell the smallest dissolve within five
 *      to thirty minutes and the largest last ten times longer, while free in
 *      the water they last days (slow coarsening); the ray through its
 *      middle goes straight on and bends more toward the rim, and past 1/n
 *      the face turns it back whole.
 *   B. Off is off (the real shaders): Satellites under its threshold
 *      (lib/glint glintWanted's) is the plate to the byte; just above it, not.
 *   C. The population on Foam Light at the app's 384 grid, its frames run with
 *      the plate's clock: every speck the dial asks for is alive; they keep
 *      out of the cells (at least 97% with under a fifth of oil at their
 *      centre, where points laid at random over the dish would be in the oil
 *      over half the time) and press on them (at least half touch a cell: in
 *      the borders, not the open water); over three seconds the cells take
 *      few of them (at most a tenth born again); and it is the push that
 *      keeps them out, against a control with the push taken out (PUSHLESS)
 *      in which at least a tenth sit in the oil, five times the share with
 *      it. (The first control counted rebirths without the push, but the
 *      lab's cells, sheared for a second, never sweep deep enough over a
 *      speck to take it in three seconds: 0 with and 0 without, a control
 *      measuring nothing; where the specks sit is what the push decides.)
 *   D. They ride the flow: on a plate with no oil pushed to +x, each
 *      speck's travel over its roll share (lib/satellites rollShare) is the
 *      dye's own within 30%, and the big ones go further than the small.
 *   E. Each is a lens, read on the screen at the specks the GPU reports,
 *      zoomed in until a speck is many pixels across: under Dark Field an
 *      annulus near half its radius is lit well above its middle, a band at
 *      three quarters of its radius is dark (the bend carried past the ring,
 *      short of the critical angle), and its rim, turned back whole, is lit
 *      again; in bright field the centre keeps the plate's light and the rim
 *      is dark. (The dark middle the ring's model gives is a twenty-fifth of
 *      the radius, under a pixel: the first bar asked for a dark centre,
 *      which was a wrong reading of the model, and 34 specks read their
 *      middle at 109 of 255 against 254 at the annulus.)
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';

const N = 384, SECONDS = 3;
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? ' ok ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };

// ── A. The laws ────────────────────────────────────────────────────
const lawsOut = 'node_modules/.cache/satellites-laws.mjs';
await build({
  stdin: { contents: "export * from './src/lib/satellites.ts'; export { FOAM_LIGHT } from './src/presetsFoam.ts';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: lawsOut, logLevel: 'warning',
});
const L = await import(pathToFileURL(`${process.cwd()}/${lawsOut}`).href);
{
  const [a0, a1] = L.SAT_RADIUS;
  const rise = L.GAP_METRES / L.riseSpeed(a0);
  check('A. the smallest speck rises through the gap to the top glass within a quarter of a second', rise < 0.25, `${rise.toFixed(3)} s`);
  const r0 = L.rollShare(a0), r1 = L.rollShare(a1);
  check('   resting there it rolls at a quarter of the flow for the smallest, with it for the largest (filling most of the gap)', r0 > 0.2 && r0 < 0.35 && r1 > 0.9 && r0 < r1, `${r0.toFixed(3)} to ${r1.toFixed(3)}`);
  // An interface a cell and a half wide at the app's 384 grid on a 0.2 m plate; a frame at 60 fps moves a cell at most half a cell.
  const cellM = L.PLATE_METRES / 384, push = L.pushSpeed(a0, 1 / (1.5 * cellM));
  check('   surface energy pushes even the smallest out of oil faster than a cell moves (half a cell a frame)', push > 30 * cellM, `${(push * 1000).toFixed(0)} mm/s against ${(30 * cellM * 1000).toFixed(0)}`);
  const pressed0 = L.lifetime(a0, 1), pressed1 = L.lifetime(a1, 1), free0 = L.lifetime(a0, 0);
  check('   pressed on a cell the smallest dissolve in five to thirty minutes, the largest ten times slower; free, a day or more',
    pressed0 > 300 && pressed0 < 1800 && pressed1 > 10 * pressed0 && free0 > 86400, `${pressed0.toFixed(0)} s, ${pressed1.toFixed(0)} s, free ${free0.toFixed(0)} s`);
  let mono = true;
  for (let s = 0.01, last = 0; s < 0.749; s += 0.01) { const r = L.speckRay(s); if (!r.crossed || r.bend <= last) mono = false; last = r.bend; }
  const mid = L.speckRay(0), tir = L.speckRay(0.8);
  check('   the ray through the middle goes straight on, bends more toward the rim, and past 1/n is turned back whole',
    mid.bend === 0 && mid.share > 0.9 && mono && !tir.crossed && tir.share === 1, `bend at 0.5 ${L.speckRay(0.5).bend.toFixed(2)} aperture radii`);
  check('   Foam Light holds satellites', (L.FOAM_LIGHT.settings.satellites ?? 0) > 0.05, `${L.FOAM_LIGHT.settings.satellites}`);
}

// ── B-E. The real solver and plate ─────────────────────────────────
/*
  The control for C: the step with the push out of the oil taken out, so a
  speck is carried and dissolves and is taken by a cell, but nothing keeps
  it out of the cells. If C's counts held without the push, they would be
  the births' choice of water and not the law.
*/
const PUSHLESS = {
  name: 'pushless',
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]satellites\.ts$/ }, async (a) => {
      const { readFileSync } = await import('node:fs');
      const src = readFileSync(a.path, 'utf8');
      const from = 'for (var j = 0; j < 3; j++) {';
      if (src.split(from).length !== 2) throw new Error('satellites: the control found no push loop');
      return { contents: src.replace(from, 'for (var j = 0; j < 0; j++) {'), loader: 'ts' };
    });
  },
};

const population = async ({ N, SECONDS, dial, count, L_DISH }) => {
  await lab.create(N, N);
  const { settings: s, dyes } = lab.look('foam-light');
  const seeds = lab.foamSeeds(7, dyes.length, N);
  lab.solver().layOil((x, y, m) => lab.foamCell(x, y, m, seeds).oil);
  lab.flush();
  const over = { thinGap: 1, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag,
    platePressure: s.platePressure, oilTension: s.oilTension, oilBodies: s.oilBodies, diff: s.diffusionRate, filmHold: s.filmHold, meniscus: s.meniscus };
  await lab.step(1, over, true); await lab.step(29, over);
  const set = { ...s, satellites: dial };
  const cam = (t) => ({ zoom: 1, keepPlate: true, time: t });
  await lab.render(32, set, cam(0));
  await lab.render(32, set, cam(1 / 60));
  const first = await lab.glintSpecks(count, 'sats');
  /*
    Frames as the app's: one solver step and one draw each, on the plate's
    clock. The lab drives no music, so the foam would stand still and no
    cell would ever reach a speck: for the first second the plate is sheared,
    the upper half pushed one way and the lower the other, so the cells
    slide past each other and over the films' specks. Every frame is drawn
    (the push acts per draw, at most a cell and a half each).
  */
  for (let f = 2; f < SECONDS * 60; f++) {
    if (f < 60) { lab.vel(0.5, 0.35, 0.18, [0.6, 0, 0, 0]); lab.vel(0.5, 0.65, 0.18, [-0.6, 0, 0, 0]); lab.flush(); }
    await lab.step(1, over);
    await lab.render(32, set, cam(f / 60));
  }
  const last = await lab.glintSpecks(count, 'sats');
  const m = (await lab.chemistry('mix')).data;
  const oil = (x, y) => { const i = Math.min(N - 1, Math.max(0, Math.floor(x * N))), j = Math.min(N - 1, Math.max(0, Math.floor(y * N))); return m[(i + j * N) * 4]; };
  let alive = 0, clear = 0, touch = 0, reborn = 0, randomOil = 0;
  const cell = 1 / N;
  for (let i = 0; i < count; i++) {
    const o = i * 8;
    if (last[o + 5] < 0.5) continue;
    alive++;
    const x = last[o], y = last[o + 1], r = last[o + 2] / 0.2 + 1.5 * cell;
    if (oil(x, y) < 0.2) clear++;
    if (Math.max(oil(x + r, y), oil(x - r, y), oil(x, y + r), oil(x, y - r)) > 0.5) touch++;
    if (first[o + 5] >= 0.5 && last[o + 4] !== first[o + 4]) reborn++;
    // The same count of points at random over the dish (where specks are born: past its rim there is no oil at all).
    const ang = 2 * Math.PI * ((i * 0.6180339887) % 1), rad = L_DISH * Math.sqrt(((i + 0.5) / count));
    if (oil(0.5 + rad * Math.cos(ang), 0.5 + rad * Math.sin(ang)) >= 0.2) randomOil++;
  }
  return { count, alive, clear, touch, reborn, randomOil };
};

const { page, close } = await openLab();
let pop, offs, ride, lens;
try {
  const dial = L.FOAM_LIGHT.settings.satellites;
  // B. Off is off.
  offs = await page.evaluate(async () => {
    await lab.create(256, 256);
    const { settings: s, dyes } = lab.look('foam-light');
    const seeds = lab.foamSeeds(7, dyes.length, 256);
    lab.solver().layOil((x, y, m) => lab.foamCell(x, y, m, seeds).oil);
    lab.flush(); await lab.step(4);
    const hash = (p) => { let h = 2166136261; for (let i = 0; i < p.length; i++) h = Math.imul(h ^ p[i], 16777619) >>> 0; return h; };
    const plain = { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0 };
    const zero = hash(await lab.render(256, { ...s, satellites: 0 }, plain));
    const under = hash(await lab.render(256, { ...s, satellites: 0.0009 }, plain));
    const up = hash(await lab.render(256, { ...s, satellites: 0.3 }, plain));
    return { zero, under, up };
  });
  pop = await page.evaluate(population, { N, SECONDS, dial, count: L.satelliteCount(dial), L_DISH: L.DISH_RIM });
  // D. Riding the flow, on a plate with no oil.
  ride = await page.evaluate(async () => {
    await lab.create(256, 256);
    lab.dye(0.5, 0.5, 0.05, [1.4, 0.5, 0.08], 1.3);
    lab.flush(); await lab.step(1);
    const set = { satellites: 1 }, count = 8192; // satelliteCount(1)
    const cam = (t) => ({ zoom: 1, keepPlate: true, time: t });
    await lab.render(32, set, cam(0)); await lab.render(32, set, cam(1 / 60));
    const born = await lab.glintSpecks(count, 'sats');
    const centroid = async () => {
      const d = await lab.field('dye'); const n = Math.round(Math.sqrt(d.length / 4));
      let t = 0, mx = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = d[(i + j * n) * 4 + 3]; t += v; mx += v * (i + 0.5) / n; }
      return mx / t;
    };
    const c0 = await centroid();
    for (let k = 0; k < 8; k++) { lab.vel(0.5, 0.5, 0.3, [1.5, 0, 0, 0]); lab.flush(); await lab.step(1); await lab.render(32, set, cam((k + 2) / 60)); }
    const moved = await lab.glintSpecks(count, 'sats');
    const dye = (await centroid()) - c0;
    const per = [];
    for (let i = 0; i < count; i++) {
      const o = i * 8;
      if (born[o + 5] < 0.5 || moved[o + 4] !== born[o + 4]) continue;
      if (Math.hypot(born[o] - 0.5, born[o + 1] - 0.5) > 0.12) continue;
      per.push({ a: born[o + 2], dx: moved[o] - born[o] });
    }
    return { dye, per };
  });
  // E. The lens up close, under dark field and bright field.
  lens = await page.evaluate(async () => {
    await lab.create(128, 128);
    lab.flush(); await lab.step(1);
    const SIZE = 512, ZOOM = 6;
    const read = async (dark) => {
      // On the lamp (its ground), so bright field has a light for the speck's middle to keep.
      const set = { satellites: 1, darkField: dark, rheinberg: 0, meniscus: 0, lampGround: 1 };
      const cam = (t) => ({ zoom: ZOOM, cx: 0.5, cy: 0.5, macroAmount: 0, keepPlate: true, time: t });
      await lab.render(SIZE, set, cam(0));
      const px = await lab.render(SIZE, set, cam(1 / 60));
      const sp = await lab.glintSpecks(8192, 'sats');
      return { px: Array.from(px), sp };
    };
    return { dark: await read(1), bright: await read(0) };
  });
} finally { await close(); }

const ctl = await openLab({ plugins: [PUSHLESS], tag: 'satellites-pushless' });
let pushless;
try { pushless = await ctl.page.evaluate(population, { N, SECONDS, dial: L.FOAM_LIGHT.settings.satellites, count: L.satelliteCount(L.FOAM_LIGHT.settings.satellites), L_DISH: L.DISH_RIM }); } finally { await ctl.close(); }

check('B. Satellites under its threshold is the plate to the byte; up, it is not', offs.zero === offs.under && offs.up !== offs.zero, `${offs.zero}, ${offs.under}, ${offs.up}`);
check(`C. every speck the dial asks for is alive on Foam Light (${N}²)`, pop.alive === pop.count, `${pop.alive} of ${pop.count}`);
check('   they keep out of the cells: at least 97% with under a fifth of oil at their centre, where random points are in the oil over half the time',
  pop.clear >= 0.97 * pop.alive && pop.randomOil > 0.5 * pop.count, `${(100 * pop.clear / pop.alive).toFixed(1)}% clear; random points ${(100 * pop.randomOil / pop.count).toFixed(0)}% in oil`);
check('   and sit in the borders, pressed on a cell: at least half touch one', pop.touch >= 0.5 * pop.alive, `${(100 * pop.touch / pop.alive).toFixed(1)}%`);
const inOil = (p) => (p.alive - p.clear) / Math.max(1, p.alive);
check(`   over ${SECONDS} s the cells take few (a tenth at most born again), and it is the push that keeps them out: without it at least a tenth sit in the oil, five times the share with it`,
  pop.reborn <= 0.1 * pop.alive && inOil(pushless) >= 0.1 && inOil(pushless) >= 5 * inOil(pop),
  `${pop.reborn} of ${pop.alive} born again; in the oil ${(100 * inOil(pop)).toFixed(1)}% with the push, ${(100 * inOil(pushless)).toFixed(1)}% without (${pushless.reborn} born again)`);

{
  const per = ride.per.map((p) => ({ ...p, k: L.rollShare(p.a) }));
  const ratio = per.reduce((t, p) => t + p.dx / p.k, 0) / Math.max(1, per.length);
  check('D. pushed to +x, their travel over the roll share is the dye\'s own within 30%', per.length > 30 && ride.dye > 0.005 && Math.abs(ratio / ride.dye - 1) < 0.3,
    `${ratio.toFixed(4)} against ${ride.dye.toFixed(4)} (${per.length} specks)`);
  const sorted = [...per].sort((a, b) => a.a - b.a), q = Math.floor(sorted.length / 3);
  const mean = (xs) => xs.reduce((t, p) => t + p.dx, 0) / Math.max(1, xs.length);
  const small = mean(sorted.slice(0, q)), big = mean(sorted.slice(-q));
  check('   the big ones go further than the small (they reach higher into the flow)', big > 1.5 * small, `${small.toFixed(4)} against ${big.toFixed(4)}`);
}

{
  /*
    Each speck the GPU reports, found on the screen: plate uv to screen as the
    splat maps it (uvToFluid backwards, the lab's rotation 0), the picture's
    rows from the top. The radial profile, averaged over every speck wholly on
    the screen and at least 10 px across, at shares of its radius.
  */
  const SIZE = 512, ZOOM = 6;
  const profile = ({ px, sp }) => {
    const bins = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1.0];
    const sum = new Float64Array(bins.length), cnt = new Float64Array(bins.length);
    let n = 0;
    for (let i = 0; i < sp.length / 8; i++) {
      const o = i * 8;
      if (sp[o + 5] < 0.5) continue;
      const pxPerUv = SIZE * 1.5 * ZOOM;
      const cx = (sp[o] - 0.5) * pxPerUv + SIZE / 2, cy = SIZE / 2 - (sp[o + 1] - 0.5) * pxPerUv;
      const r = sp[o + 2] / 0.2 * pxPerUv;
      if (r < 5 || cx < r + 2 || cy < r + 2 || cx > SIZE - r - 2 || cy > SIZE - r - 2) continue;
      n++;
      for (let k = 0; k < bins.length; k++) {
        const rr = Math.min(0.97, bins[k]) * r;
        for (let t = 0; t < 16; t++) {
          const a = (t / 16) * 2 * Math.PI, x = Math.round(cx + rr * Math.cos(a)), y = Math.round(cy + rr * Math.sin(a));
          const p = (x + y * SIZE) * 4;
          sum[k] += 0.299 * px[p] + 0.587 * px[p + 1] + 0.114 * px[p + 2]; cnt[k]++;
        }
      }
    }
    return { n, at: Object.fromEntries(bins.map((b, k) => [b, sum[k] / Math.max(1, cnt[k])])) };
  };
  const d = profile(lens.dark), b = profile(lens.bright);
  const fmt = (p) => Object.entries(p.at).map(([k, v]) => `${k}:${v.toFixed(0)}`).join(' ');
  const annulus = Math.max(d.at[0.45], d.at[0.6]);
  const rim = Math.max(d.at[0.9], d.at[1.0]);
  check('E. under Dark Field each is a lens: a lit annulus near half its radius above its middle, a dark band at three quarters, the turned-back rim lit again',
    d.n >= 3 && annulus > 1.5 * d.at[0] + 10 && annulus > 3 * d.at[0.75] + 10 && rim > 2 * d.at[0.75] + 10, `${d.n} specks; ${fmt(d)}`);
  check('   in bright field the centre keeps the plate\'s light and the rim is dark', b.n >= 3 && b.at[0] > 2 * b.at[0.9] + 10, `${b.n} specks; ${fmt(b)}`);
}

const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
