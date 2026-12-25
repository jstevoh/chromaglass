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
 *      (lib/glint glintWanted's, and satelliteCount's SAT_DIAL_MIN) is the
 *      plate to the byte; just above it, not; and the same with Glitter up,
 *      where the lens pass runs anyway and a speck stepped under the
 *      threshold would join the flakes. On Foam Light, whose back foam only
 *      the focus pass blurs (47b-11), the specks alone ride the focus pass
 *      (the display drawn is its, with B's share) and Glitter up hands the
 *      frame back to the lens pass.
 *   C. The population on Foam Light at the app's 384 grid, its frames run with
 *      the plate's clock: every speck the dial asks for is alive; they keep
 *      out of the cells (at least 97% with under a fifth of oil at their
 *      centre, where points laid at random over the dish would be in the oil
 *      over half the time) and press on them (at least half touch a cell, no
 *      fewer than the random points in the water do, less a tenth); over
 *      three seconds few vanish (at most a tenth born again); and it is the push that
 *      keeps them out, against a control with the push taken out (PUSHLESS)
 *      in which at least a tenth sit in the oil, five times the share with
 *      it. (The first control counted rebirths without the push, but the
 *      lab's cells, sheared for a second, never sweep deep enough over a
 *      speck to take it in three seconds: 0 with and 0 without, a control
 *      measuring nothing; where the specks sit is what the push decides.)
 *      Coalescence has its own known answer: specks born on a plate with no
 *      oil, then its left half laid with oil all through; nine in ten on the
 *      left are taken (born again in the water), one in twenty at most on
 *      the right. A pocket of air takes them the same way (PLAN 38h-19: the
 *      owner's film had specks drawn inside a straw bubble's window): a
 *      pocket of radius POCKET_R laid off the middle over specks born on a
 *      clear plate, nine in ten inside it born again, one in twenty at most
 *      outside it or inside its mirror in y (a field read upside down), none
 *      alive inside after; and the control, the same pocket with no air
 *      handed to the step, one in twenty at most inside it. The lab's reads throw on an empty answer, which the counts
 *      would otherwise take for every speck alive and in the oil.
 *   D. They ride the flow: on a plate with no oil pushed to +x, each
 *      speck's travel over its roll share (lib/satellites rollShare) is the
 *      dye's own within 30%, and the big ones go further than the small.
 *   E. Each is a lens, read on the screen at the specks the GPU reports,
 *      zoomed in until the smallest speck read is 11 px in radius: under Dark Field an
 *      annulus near half its radius is lit well above its middle, a band at
 *      three quarters of its radius is dark (the bend carried past the ring,
 *      short of the critical angle), and its rim, turned back whole, is lit
 *      again; in bright field the centre keeps the plate's light and the rim
 *      is dark. (The dark middle the ring's model gives is a twenty-fifth of
 *      the radius, under a pixel: the first bar asked for a dark centre,
 *      which was a wrong reading of the model, and 34 specks read their
 *      middle at 109 of 255 against 254 at the annulus.) A control with the
 *      turned-back ray sent outside the pupil (NO_TIR) must fail the rim bar,
 *      so the rim read is the rim and not a smear of the annulus. In bright
 *      field the band at six tenths of the radius, which the bulb's image
 *      misses, carries the condenser's stray glow at the level the law gives
 *      (PLAN 38h-16m), the band at three quarters still dark; a control
 *      reading the bulb alone (BULB_ALONE) must leave it as dark as that one,
 *      so the light read there is the glow's.
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';

const N = 384, SECONDS = 3;
/*
  The check in two parts (PLAN 19ak-57). Whole, it ran 21.6 to 24.8 minutes
  on main's runners from 12-09 to 12-14, alone in its part, and was cut at
  the job's 25 on three of six deploys. Nine of those minutes are C's
  population at 384² and nine more its control without the push (measured
  in the cloud 2026-12-14: 9.1 and 9.2 of 21), each 180 solver steps on
  SwiftShader. `--part=population` is those two and the lines that read
  them (C's first four); `--part=rest` is everything else: A's laws, B, the
  cell and the pocket taking specks, D and E. No line reads the other
  part's runs, so the lines and bars are the same; a run with no `--part`
  runs every line, as before.
*/
const PARTS = ['population', 'rest'];
const partArg = process.argv.find((a) => a.startsWith('--part='));
const only = partArg ? partArg.slice('--part='.length).split(',').filter(Boolean) : PARTS;
const unknownPart = only.filter((p) => !PARTS.includes(p));
if (unknownPart.length || !only.length) { console.log(`FAIL --part names ${unknownPart.join(', ') || 'nothing'}: one or more of ${PARTS.join(', ')}`); process.exit(1); }
const asked = (part) => only.includes(part);
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? ' ok ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };

// ── A. The laws ────────────────────────────────────────────────────
const lawsOut = 'node_modules/.cache/satellites-laws.mjs';
await build({
  stdin: { contents: "export * from './src/lib/satellites.ts'; export { FOAM_LIGHT } from './src/presetsFoam.ts'; export { lampPass } from './src/lib/bubbleOptics.ts';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: lawsOut, logLevel: 'warning',
});
const L = await import(pathToFileURL(`${process.cwd()}/${lawsOut}`).href);
if (asked('rest')) {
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

/*
  The rim's control: the splat's turned-back ray sent far outside every pupil
  (bend 1e3), so the thin rim total internal reflection lights goes dark. The
  lens line's rim bar must fail on it, or the bar is reading a smear of the
  annulus and not the rim.
*/
const NO_TIR = {
  name: 'notir',
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]satellites\.ts$/ }, async (a) => {
      const { readFileSync } = await import('node:fs');
      const src = readFileSync(a.path, 'utf8');
      const from = 'bend = (PI - 2.0 * phi) / ${f(DROP_NA)};';
      if (src.split(from).length !== 2) throw new Error('satellites: the control found no turned-back ray');
      return { contents: src.replace(from, 'bend = 1e3;'), loader: 'ts' };
    });
  },
};

/*
  The glow's control (PLAN 38h-16m): the splat's bright field reading the bulb
  alone, as it did before the lamp was the bulb and the condenser's stray glow
  round it (lampPass). The band's line below must find that band as dark as
  the rim on it, or the light it reads there is not the glow's.
*/
const BULB_ALONE = {
  name: 'bulbalone',
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]satellites\.ts$/ }, async (a) => {
      const { readFileSync } = await import('node:fs');
      const src = readFileSync(a.path, 'utf8');
      const from = 'let keep = lampPass(vec3f(bend)).x;';
      if (src.split(from).length !== 2) throw new Error('satellites: the control found no lamp in the bright field');
      return { contents: src.replace(from, 'let keep = pupilPass(vec3f(bend), vec3f(0.9)).x;'), loader: 'ts' };
    });
  },
};

/*
  E's pictures: zoomed until the smallest speck is about 12 px in radius
  (ZOOM 15 at 512: 200 um is 11.5 px), so the rim, the outer 7% of the
  radius, is about a pixel even on the smallest the profile admits.
*/
const LENS_SIZE = 512, LENS_ZOOM = 15;
const lensRead = async ({ SIZE, ZOOM }) => {
  await lab.create(128, 128);
  lab.flush(); await lab.step(1);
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
  if (first.length !== count * 8 || last.length !== count * 8) throw new Error(`satellites: read ${first.length}/${last.length} floats, wanted ${count * 8}`);
  const m = (await lab.chemistry('mix')).data;
  const oil = (x, y) => { const i = Math.min(N - 1, Math.max(0, Math.floor(x * N))), j = Math.min(N - 1, Math.max(0, Math.floor(y * N))); return m[(i + j * N) * 4]; };
  let alive = 0, clear = 0, touch = 0, reborn = 0, randomOil = 0, randomWater = 0, randomTouch = 0;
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
    const rx = 0.5 + rad * Math.cos(ang), ry = 0.5 + rad * Math.sin(ang);
    if (oil(rx, ry) >= 0.2) randomOil++;
    // The touch test at the random points in the water, at the same reach: how near a cell the water itself lies.
    else { randomWater++; if (Math.max(oil(rx + r, ry), oil(rx - r, ry), oil(rx, ry + r), oil(rx, ry - r)) > 0.5) randomTouch++; }
  }
  return { count, alive, clear, touch, reborn, randomOil, randomWater, randomTouch };
};

const { page, close } = await openLab();
let pop, offs, ride, lens, take, pocket, pocketBlind;
// The straw's pocket laid over the specks (C's pocket line), plate uv: off the middle, so a field read flipped would miss it.
const POCKET_R = 0.12, POCKET_X = 0.36, POCKET_Y = 0.62;
try {
  const dial = L.FOAM_LIGHT.settings.satellites;
  if (asked('rest')) {
    // B. Off is off.
    offs = await page.evaluate(async () => {
      await lab.create(256, 256);
      const { settings: s, dyes } = lab.look('foam-light');
      const seeds = lab.foamSeeds(7, dyes.length, 256);
      lab.solver().layOil((x, y, m) => lab.foamCell(x, y, m, seeds).oil);
      lab.flush(); await lab.step(4);
      const hash = (p) => { let h = 2166136261; for (let i = 0; i < p.length; i++) h = Math.imul(h ^ p[i], 16777619) >>> 0; return h; };
      const plain = { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0 };
      const runOffs = async (lm) => {
        const sl = { ...s, lightModel: lm };
        const zero = hash(await lab.render(256, { ...sl, satellites: 0 }, plain));
        const under = hash(await lab.render(256, { ...sl, satellites: 0.0009 }, plain));
        const up = hash(await lab.render(256, { ...sl, satellites: 0.3 }, plain));
        /*
          Foam Light's back foam (drawn in the lab with backPlate, as npm run
          backfoam draws it) is blurred by the focus pass: with only the specks
          up, that pass must still draw the frame, and draw them.
        */
        const back = { ...plain, backPlate: true, backRotation: 2.0 };
        const bZero = hash(await lab.render(256, { ...sl, satellites: 0 }, back));
        const zeroDisplay = lab.lastDisplay();
        const bUp = hash(await lab.render(256, { ...sl, satellites: 0.3 }, back));
        const upDisplay = lab.lastDisplay();
        await lab.render(256, { ...sl, glitter: 0.5, satellites: 0.3 }, back);
        const gDisplay = lab.lastDisplay();
        // With Glitter up the lens pass runs anyway: under the threshold no speck may join the flakes.
        const gZero = hash(await lab.render(256, { ...sl, glitter: 0.5, satellites: 0 }, plain));
        const gUnder = hash(await lab.render(256, { ...sl, glitter: 0.5, satellites: 0.0009 }, plain));
        const gUp = hash(await lab.render(256, { ...sl, glitter: 0.5, satellites: 0.3 }, plain));
        return { zero, under, up, gZero, gUnder, gUp, bZero, bUp, zeroDisplay, upDisplay, gDisplay };
      };
      return { light0: await runOffs(0), light1: await runOffs(1) };
    });
  }
  if (asked('population')) pop = await page.evaluate(population, { N, SECONDS, dial, count: L.satelliteCount(dial), L_DISH: L.DISH_RIM });
  if (asked('rest')) {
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
    /*
      C, the known answer for coalescence: specks born on a plate with no oil,
      then the left half laid with oil all through (a cell over them). The film
      between a speck and the cell breaks past COALESCE at its centre, so those
      are the cell's and are born again in the water on the right; a margin of
      two hundredths each side of the edge, where the push can still shove a
      speck out first, is left out.
    */
    take = await page.evaluate(async () => {
      await lab.create(256, 256);
      lab.flush(); await lab.step(1);
      const set = { satellites: 1 }, count = 8192;
      const cam = (t) => ({ zoom: 1, keepPlate: true, time: t });
      await lab.render(32, set, cam(0)); await lab.render(32, set, cam(1 / 60));
      const born = await lab.glintSpecks(count, 'sats');
      lab.solver().layOil((x) => (x < 0.5 ? 1 : 0));
      lab.flush(); await lab.step(1);
      for (let k = 0; k < 3; k++) await lab.render(32, set, cam((k + 2) / 60));
      const after = await lab.glintSpecks(count, 'sats');
      let left = 0, right = 0, leftTaken = 0, rightTaken = 0;
      for (let i = 0; i < count; i++) {
        const o = i * 8;
        if (born[o + 5] < 0.5) continue;
        const x = born[o], gone = after[o + 4] !== born[o + 4];
        if (x < 0.48) { left++; if (gone) leftTaken++; } else if (x > 0.52) { right++; if (gone) rightTaken++; }
      }
      return { left, right, leftTaken, rightTaken };
    });
    /*
      C, the known answer for a pocket of air (PLAN 38h-19): specks born on a
      plate with no oil, then a straw's pocket laid over the middle, radius
      POCKET_R. A speck inside it is gas inside gas, one body: its gas is the
      pocket's and it is born again outside, and none is born inside. A margin
      of two hundredths each side of the rim, where the field's ramp is, is
      left out. The air reaches the specks only with the bubbles drawn (the
      lab hands the plate the field when the camera's bubbles is up).
    */
    const pocketRun = (air) => page.evaluate(async ({ R, X, Y, air }) => {
      await lab.create(256, 256);
      lab.flush(); await lab.step(1);
      const set = { satellites: 1 }, count = 8192;
      const cam = (t, b) => ({ zoom: 1, keepPlate: true, time: t, bubbles: b });
      await lab.render(32, set, cam(0, 0.51)); await lab.render(32, set, cam(1 / 60, 0.51));
      const born = await lab.glintSpecks(count, 'sats');
      lab.solver().setBubbles(new Float32Array([X, Y, R, 1]), 1, 0.25, new Float32Array(4));
      lab.flush(); await lab.step(1);
      for (let k = 0; k < 3; k++) await lab.render(32, set, cam((k + 2) / 60, air ? 0.51 : 0));
      const after = await lab.glintSpecks(count, 'sats');
      // Inside the pocket, outside it, and inside its mirror in y (no air there: a field read upside down would take those).
      let inside = 0, outside = 0, mirror = 0, insideTaken = 0, outsideTaken = 0, mirrorTaken = 0, bornInside = 0;
      for (let i = 0; i < count; i++) {
        const o = i * 8;
        if (after[o + 5] > 0.5 && Math.hypot(after[o] - X, after[o + 1] - Y) < R - 0.02) bornInside++;
        if (born[o + 5] < 0.5) continue;
        const r = Math.hypot(born[o] - X, born[o + 1] - Y), gone = after[o + 4] !== born[o + 4];
        if (r < R - 0.02) { inside++; if (gone) insideTaken++; } else if (r > R + 0.02) { outside++; if (gone) outsideTaken++; }
        if (Math.hypot(born[o] - X, born[o + 1] - (1 - Y)) < R - 0.02) { mirror++; if (gone) mirrorTaken++; }
      }
      return { inside, outside, mirror, insideTaken, outsideTaken, mirrorTaken, bornInside };
    }, { R: POCKET_R, X: POCKET_X, Y: POCKET_Y, air });
    pocket = await pocketRun(true);
    // The control: the same pocket with the bubbles not drawn, so the step reads no air (a blank field).
    pocketBlind = await pocketRun(false);
    // E. The lens up close, under dark field and bright field.
    lens = await page.evaluate(lensRead, { SIZE: LENS_SIZE, ZOOM: LENS_ZOOM });
  }
} finally { await close(); }

const ctl = asked('population') ? await openLab({ plugins: [PUSHLESS], tag: 'satellites-pushless' }) : null;
let pushless;
if (asked('population')) try { pushless = await ctl.page.evaluate(population, { N, SECONDS, dial: L.FOAM_LIGHT.settings.satellites, count: L.satelliteCount(L.FOAM_LIGHT.settings.satellites), L_DISH: L.DISH_RIM }); } finally { await ctl.close(); }
const dim = asked('rest') ? await openLab({ plugins: [NO_TIR], tag: 'satellites-notir' }) : null;
let lensDim;
if (asked('rest')) try { lensDim = await dim.page.evaluate(lensRead, { SIZE: LENS_SIZE, ZOOM: LENS_ZOOM }); } finally { await dim.close(); }
const bulb = asked('rest') ? await openLab({ plugins: [BULB_ALONE], tag: 'satellites-bulbalone' }) : null;
let lensBulb;
if (asked('rest')) try { lensBulb = await bulb.page.evaluate(lensRead, { SIZE: LENS_SIZE, ZOOM: LENS_ZOOM }); } finally { await bulb.close(); }

if (asked('rest')) {
  for (const [tag, o] of [['Light 0', offs.light0], ['Light 1', offs.light1]]) {
    check(`B. [${tag}] Satellites under its threshold is the plate to the byte; up, it is not`, o.zero === o.under && o.up !== o.zero, `${o.zero}, ${o.under}, ${o.up}`);
  /*
    The focus pass's display is the one with B's share as a third target
    (gpu/plate.ts focusName, ' share' in its name); the lens pass's scene is
    not. Foam Light carries a back foam (47b-11) only the focus pass blurs, so
    the specks alone must ride that pass, and Glitter up must still hand the
    frame to the lens pass (whose flakes the focus pass has no place for).
  */
    check(`   [${tag}] on Foam Light with its back foam the specks alone are drawn in the focus pass, so the back keeps its blur; with Glitter up the lens pass takes the frame`,
      / share/.test(o.zeroDisplay) && / share/.test(o.upDisplay) && !/ share/.test(o.gDisplay) && o.bUp !== o.bZero,
      `${o.zeroDisplay} -> ${o.upDisplay} (${o.bZero}, ${o.bUp}); Glitter up ${o.gDisplay}`);
    check(`   [${tag}] and with Glitter up (the lens pass running anyway), under the threshold no speck joins the flakes; up, they do`, o.gZero === o.gUnder && o.gUp !== o.gZero, `${o.gZero}, ${o.gUnder}, ${o.gUp}`);
  }
}
if (asked('population')) {
  check(`C. every speck the dial asks for is alive on Foam Light (${N}²)`, pop.alive === pop.count, `${pop.alive} of ${pop.count}`);
  check('   they keep out of the cells: at least 97% with under a fifth of oil at their centre, where random points are in the oil over half the time',
    pop.clear >= 0.97 * pop.alive && pop.randomOil > 0.5 * pop.count, `${(100 * pop.clear / pop.alive).toFixed(1)}% clear; random points ${(100 * pop.randomOil / pop.count).toFixed(0)}% in oil`);
  const waterTouch = pop.randomTouch / Math.max(1, pop.randomWater);
  check('   and sit in the borders, pressed on a cell: at least half touch one, and no fewer than the water\'s own points do (less a tenth)',
    pop.touch >= 0.5 * pop.alive && pop.touch / pop.alive >= waterTouch - 0.1 && pop.randomWater >= 100, `${(100 * pop.touch / pop.alive).toFixed(1)}%; random points in the water ${(100 * waterTouch).toFixed(1)}% (${pop.randomWater})`);
  const inOil = (p) => (p.alive - p.clear) / Math.max(1, p.alive);
  check(`   it is the push that keeps them out: without it at least a tenth sit in the oil, five times the share with it; and over ${SECONDS} s few vanish (a tenth at most born again)`,
    pop.reborn <= 0.1 * pop.alive && inOil(pushless) >= 0.1 && inOil(pushless) >= 5 * inOil(pop),
    `in the oil ${(100 * inOil(pop)).toFixed(1)}% with the push, ${(100 * inOil(pushless)).toFixed(1)}% without; ${pop.reborn} of ${pop.alive} born again (${pushless.reborn} without the push)`);
}
if (asked('rest')) {
  check('   a cell laid over them takes them (born again in the water), and leaves the rest: the left half oiled, at least nine in ten taken there, at most one in twenty on the right',
    take.left >= 100 && take.right >= 100 && take.leftTaken >= 0.9 * take.left && take.rightTaken <= 0.05 * take.right,
    `left ${take.leftTaken} of ${take.left}, right ${take.rightTaken} of ${take.right}`);
  check('   a pocket of air laid over them takes them too, gas into gas (PLAN 38h-19): at least nine in ten inside it born again, at most one in twenty outside or in its mirror in y, and none born inside',
    pocket.inside >= 100 && pocket.outside >= 100 && pocket.mirror >= 100 && pocket.insideTaken >= 0.9 * pocket.inside && pocket.outsideTaken <= 0.05 * pocket.outside
      && pocket.mirrorTaken <= 0.05 * pocket.mirror && pocket.bornInside === 0,
    `inside ${pocket.insideTaken} of ${pocket.inside}, outside ${pocket.outsideTaken} of ${pocket.outside}, mirror ${pocket.mirrorTaken} of ${pocket.mirror}, ${pocket.bornInside} alive inside after`);
  check('   and it is the air that takes them: the same pocket with no air handed to the step takes at most one in twenty inside it',
    pocketBlind.inside >= 100 && pocketBlind.insideTaken <= 0.05 * pocketBlind.inside,
    `inside ${pocketBlind.insideTaken} of ${pocketBlind.inside}`);
}

if (asked('rest')) {
  const per = ride.per.map((p) => ({ ...p, k: L.rollShare(p.a) }));
  const ratio = per.reduce((t, p) => t + p.dx / p.k, 0) / Math.max(1, per.length);
  check('D. pushed to +x, their travel over the roll share is the dye\'s own within 30%', per.length > 30 && ride.dye > 0.005 && Math.abs(ratio / ride.dye - 1) < 0.3,
    `${ratio.toFixed(4)} against ${ride.dye.toFixed(4)} (${per.length} specks)`);
  const sorted = [...per].sort((a, b) => a.a - b.a), q = Math.floor(sorted.length / 3);
  const mean = (xs) => xs.reduce((t, p) => t + p.dx, 0) / Math.max(1, xs.length);
  const small = mean(sorted.slice(0, q)), big = mean(sorted.slice(-q));
  check('   the big ones go further than the small (they reach higher into the flow)', big > 1.5 * small, `${small.toFixed(4)} against ${big.toFixed(4)}`);
}

if (asked('rest')) {
  /*
    Each speck the GPU reports, found on the screen: plate uv to screen as the
    splat maps it (uvToFluid backwards, the lab's rotation 0), the picture's
    rows from the top. The radial profile, averaged over every speck wholly on
    the screen and at least 10 px across, at shares of its radius.
  */
  const SIZE = LENS_SIZE, ZOOM = LENS_ZOOM;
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
      if (r < 11 || cx < r + 2 || cy < r + 2 || cx > SIZE - r - 2 || cy > SIZE - r - 2) continue;
      n++;
      for (let k = 0; k < bins.length; k++) {
        const rr = Math.min(0.97, bins[k]) * r;
        for (let t = 0; t < 16; t++) {
          const a = (t / 16) * 2 * Math.PI, x = Math.floor(cx + rr * Math.cos(a)), y = Math.floor(cy + rr * Math.sin(a));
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
  const c = profile(lensDim.dark), rimC = Math.max(c.at[0.9], c.at[1.0]);
  check('E. under Dark Field each is a lens: a lit annulus near half its radius above its middle, a dark band at three quarters, the turned-back rim lit again',
    d.n >= 3 && annulus > 1.5 * d.at[0] + 10 && annulus > 3 * d.at[0.75] + 10 && rim > 2 * d.at[0.75] + 10, `${d.n} specks; ${fmt(d)}`);
  check('   and the rim is the turned-back light: with that ray sent outside the pupil (NO_TIR) the rim bar fails',
    c.n >= 3 && !(rimC > 2 * c.at[0.75] + 10), `${c.n} specks; rim ${rimC.toFixed(0)} against band ${c.at[0.75].toFixed(0)}`);
  check('   in bright field the centre keeps the plate\'s light and the rim is dark', b.n >= 3 && b.at[0] > 2 * b.at[0.9] + 10, `${b.n} specks; ${fmt(b)}`);
  /*
    The band the bulb misses (PLAN 38h-16m). A ray through a speck at six
    tenths of its radius is bent 2.27 aperture radii off the axis: past the
    bulb's image (which the aperture loses at 1.9) and inside the condenser's
    stray glow (which reaches 3.36). With the bulb alone that band was as dark
    as the band at three quarters, where the ray is bent past the glow too
    (6 of 255 beside 7 on the day this line was written); with the lamp the
    bubbles see it keeps the glow's share, which the CPU's law gives here as a
    level on the screen: 27 of 255, and the lab read 32, the 5 over being the
    floor every dark bin of this picture carries (the 6 above: a speck's band
    is a ring a few pixels wide beside a lit annulus). The bar asks for the
    law's level within a third, and for the band to stand clear of the dark
    one at three quarters as the centre must of the rim above. It is not
    measured against the rim's own bin: the turned-back rays that graze the
    wall past 0.913 of the radius come back inside the glow, so that bin rose
    with the band (7 to 12). The control, the same lab reading the bulb
    alone, must leave the band no brighter than the dark one beside it.
  */
  const g = profile(lensBulb.bright);
  const at6 = L.speckRay(0.6), want = b.at[0] * (at6.share * L.lampPass(at6.bend)) ** (1 / 2.2);
  check('   and the band the bulb misses carries the lamp\'s stray glow, at the level the law gives, the band past it still dark; with the bulb alone (control) it is as dark as that one',
    b.n >= 3 && Math.abs(b.at[0.6] - want) <= want / 3 && b.at[0.6] > 2 * b.at[0.75] + 10 && g.n >= 3 && g.at[0.6] <= g.at[0.75] + 2,
    `band ${b.at[0.6].toFixed(1)} for the law's ${want.toFixed(1)} (bent ${at6.bend.toFixed(2)} aperture radii), the band past it ${b.at[0.75].toFixed(1)}, centre ${b.at[0].toFixed(0)}; bulb alone: band ${g.at[0.6].toFixed(1)}, past it ${g.at[0.75].toFixed(1)}`);
}

const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
