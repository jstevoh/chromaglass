#!/usr/bin/env node
/**
 * Every look drawn along the Light dial, Classic and then Physical at each
 * setting asked for, side by side, with what moved (PLAN 52-2). A tool for judging, not a check: it prints
 * numbers and writes pictures, and fails only if it cannot draw.
 *
 *   npm run lightlooks                          every shipped look, into scratch/lightlooks/
 *   npm run lightlooks -- --looks classic,roy   some
 *   npm run lightlooks -- --size 720 --out <folder>
 *   npm run lightlooks -- --lights 0.25,0.5,1   which settings of the dial (0.5 and 1 if not said)
 *
 * Why it exists. `npm run hdr` proves the Physical path on one plate made to
 * have light past the lamp. Which shipped looks have such light, and what
 * the curve's shoulder does to each look's whites, is a question of forty-odd
 * pictures, and the owner decides Light's default from pictures (52-2's
 * judging page is built from this folder). Light is a dial because of what
 * the first of these pictures showed: a look that is mostly bare lamp, with
 * nothing brighter, only went grey at full. So each look is drawn at more
 * than one setting, and the owner picks where the dial should rest. For
 * each look, at each setting, it prints:
 *
 *   cut    the share of Classic's picture at the canvas's top on some channel
 *          (254 or 255): what the clamp flattened, or the lamp's bare white
 *   past   the share of Physical's picture brighter than the lamp's white is
 *          shown (level 224): light no dye made, which Classic cut
 *   body   the share of the pixels under the knee on Classic that Physical
 *          draws within a level: 100% is "the look did not move"
 *   mean   the picture's mean level, Classic then Physical
 *
 * `past` is counted against the level that setting shows the lamp's white
 * at, and `body` under the knee of the fullest setting drawn, so the
 * columns of one look are read against the same pixels.
 *
 * The lay is `npm run samelook`'s (scripts/samelook-scenes.mjs): each look's
 * own dyes in seeded drops, its liquid poured in its own shape, a seeded
 * stir, the solver parts the look switches on, its own settings drawn by the
 * real plate shader. It is the lab's lay, not the app's opening: enough to
 * set two pictures of one plate side by side, and the films are the app's.
 * On a software adapter a look takes minutes; this is a Mac's job.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { openLab } from './lab.mjs';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && i + 1 < process.argv.length ? process.argv[i + 1] : fallback;
};
const LOOKS = arg('looks', '').split(',').filter(Boolean);
const SIZE = Number(arg('size', 540));
const GRID = Number(arg('grid', 256));
const STEPS = Number(arg('steps', 60));
const LIGHTS = arg('lights', '0.5,1').split(',').map(Number).filter((v) => v > 0 && v <= 1);
if (!LIGHTS.length) { console.error('--lights wants settings of the dial above 0 and up to 1, such as 0.5,1'); process.exit(1); }
const OUT = resolve(arg('out', 'scratch/lightlooks'));
mkdirSync(OUT, { recursive: true });

const { page, close } = await openLab({ entry: 'scripts/hdr-entry.ts', tag: 'lightlooks' });
const rows = [];
try {
  const ids = LOOKS.length ? LOOKS : await page.evaluate(() => lab.lookIds());
  const lampLevels = await page.evaluate((ls) => ls.map((l) => Math.round(255 * window.toneFns.shoulder([1], l)[0] ** (1 / 2.2))), LIGHTS);
  const kneeLevel = await page.evaluate((l) => Math.floor(255 * window.toneFns.knee(l) ** (1 / 2.2)) - 2, Math.max(...LIGHTS));
  for (const id of ids) {
    const t0 = Date.now();
    const r = await page.evaluate(async ({ id, N, SIZE, STEPS, LIGHTS, lampLevels, kneeLevel }) => {
      const base = { thinGap: 1, gapThickness: 0.45, dt: 0.003, advection: 0.45, gapSpring: 0.00048, turbDetail: 3, meanDensity: 0, maxCurrent: 0.75 / (0.003 * 0.45 * (N - 2)), currentDamp: 0.99 };
      const PHYSICS = ['buoyancy', 'phaseSharp', 'magnetX', 'magnetY', 'magnetHeight', 'magnetStrength', 'oilTension', 'oilBodies',
        'ferroLabyrinth', 'mazeDetail', 'phaseDisplace', 'clearFilm', 'surfactantFlow', 'soapBreakdown', 'alcoholBurst', 'solutalBuoyancy',
        'doubleDiffusion', 'bzReaction', 'liesegang'];
      const { settings, pour, dyes } = lab.look(id);
      const own = Object.fromEntries(PHYSICS.filter((k) => typeof settings[k] === 'number').map((k) => [k, settings[k]]));
      const app = { ...base, ...own };
      await lab.create(N, N);
      let seed = 9001;
      for (const ch of id) seed = (seed * 31 + ch.charCodeAt(0)) % 2147483647;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const inks = (dyes.length ? dyes : [{ r: 255, g: 60, b: 40 }, { r: 40, g: 120, b: 255 }]).map((c) => lab.dyeOf([c.r, c.g, c.b]));
      for (let k = 0; k < 9; k++) lab.dye(0.2 + 0.6 * rnd(), 0.2 + 0.6 * rnd(), 0.05 + 0.08 * rnd(), inks[k % inks.length], 0.8 + 0.8 * rnd());
      if (pour) lab.pour(pour, settings.phaseScale ?? 1);
      const eddies = Array.from({ length: 4 }, () => {
        const a = rnd() * 2 * Math.PI, s = 2.5 * (N / 128) * (0.6 + 0.8 * rnd());
        return [0.25 + 0.5 * rnd(), 0.25 + 0.5 * rnd(), 0.1 + 0.08 * rnd(), [Math.cos(a) * s, Math.sin(a) * s, 0, 0]];
      });
      lab.flush(app.dt);
      for (let done = 0; done < STEPS; done += 10) {
        const [x, y, rad, v] = eddies[(done / 10) % 4];
        lab.vel(x, y, rad, v);
        lab.flush(app.dt);
        await lab.step(Math.min(10, STEPS - done), app);
      }
      const time = STEPS * app.dt;
      const a = await lab.render(SIZE, { ...settings, lightModel: 0 }, { time });
      const n = a.length / 4;
      let cut = 0, under = 0, ma = 0;
      for (let i = 0; i < a.length; i += 4) {
        const ta = Math.max(a[i], a[i + 1], a[i + 2]);
        if (ta >= 254) cut++;
        if (ta < kneeLevel) under++;
        ma += (a[i] + a[i + 1] + a[i + 2]) / 3;
      }
      // Classic on the left, then Physical at each setting, one picture a look.
      const canvas = new OffscreenCanvas(SIZE * (LIGHTS.length + 1) + 8 * LIGHTS.length, SIZE);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.putImageData(new ImageData(new Uint8ClampedArray(a), SIZE, SIZE), 0, 0);
      const at = [];
      for (let k = 0; k < LIGHTS.length; k++) {
        const b = await lab.render(SIZE, { ...settings, lightModel: LIGHTS[k] }, { time });
        let past = 0, same = 0, mb = 0;
        for (let i = 0; i < a.length; i += 4) {
          if (Math.max(b[i], b[i + 1], b[i + 2]) > lampLevels[k] + 2) past++;
          mb += (b[i] + b[i + 1] + b[i + 2]) / 3;
          if (Math.max(a[i], a[i + 1], a[i + 2]) < kneeLevel && Math.abs(a[i] - b[i]) <= 1 && Math.abs(a[i + 1] - b[i + 1]) <= 1 && Math.abs(a[i + 2] - b[i + 2]) <= 1) same++;
        }
        ctx.putImageData(new ImageData(new Uint8ClampedArray(b), SIZE, SIZE), (SIZE + 8) * (k + 1), 0);
        at.push({ light: LIGHTS[k], lampLevel: lampLevels[k], past: 100 * past / n, body: under ? 100 * same / under : null, mean: mb / n });
      }
      const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      return { jpeg: btoa(s), cut: 100 * cut / n, meanClassic: ma / n, at };
    }, { id, N: GRID, SIZE, STEPS, LIGHTS, lampLevels, kneeLevel });
    writeFileSync(join(OUT, `${id}.jpg`), Buffer.from(r.jpeg, 'base64'));
    const row = {
      id, cut: +r.cut.toFixed(2), meanClassic: +r.meanClassic.toFixed(1),
      at: r.at.map((x) => ({ light: x.light, lampLevel: x.lampLevel, past: +x.past.toFixed(2), body: x.body === null ? null : +x.body.toFixed(2), mean: +x.mean.toFixed(1) })),
      seconds: +((Date.now() - t0) / 1000).toFixed(1),
    };
    rows.push(row);
    console.log(` ${id.padEnd(24)} cut ${row.cut.toFixed(1).padStart(5)}%  mean ${row.meanClassic.toFixed(0).padStart(3)}  (${row.seconds} s)`);
    for (const x of row.at) console.log(`   Light ${String(x.light).padEnd(5)} past ${x.past.toFixed(2).padStart(6)}%  body ${x.body === null ? '  n/a' : `${x.body.toFixed(1).padStart(5)}%`}  mean ${x.mean.toFixed(0).padStart(3)}  (the lamp's white at ${x.lampLevel})`);
  }
  writeFileSync(join(OUT, 'lightlooks.json'), JSON.stringify({ size: SIZE, grid: GRID, steps: STEPS, lights: LIGHTS, lampLevels, kneeLevel, rows }, null, 1));
} finally {
  await close();
}
console.log(`\n${rows.length} looks, Classic on the left and then Light at ${LIGHTS.join(', ')}, in ${OUT}`);
