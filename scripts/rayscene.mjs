#!/usr/bin/env node
/**
 * A solver's plate written out as a scene for the Mac's ray tracer, with the plate
 * shader's own picture of it beside it (PLAN 52-13c).
 *
 *   node scripts/rayscene.mjs <out folder> [--seed n] [--bubbles n]
 *
 * The ray tracer in the native Mac app is judged on the solver's own state, not on
 * a scene built to flatter it. Until the live step (52-13d) hands the page's fields
 * to the app every frame, this is that hand-over done once, in the lab: dye stirred
 * by the real solver, a raft of bubbles laid through the solver's own bubble list
 * (so the plate shader draws them where the rays will), then
 *
 *   scene.json   the ray tracer's scene (cgray-probe's format), lengths in metres:
 *                the dish 0.2 m across (lib/turntable.ts's DISH_METRES), the liquid
 *                2 mm deep (DISH_GAP_METRES), a lamp under the dish and a ring over it
 *   dye.f32      the dye as absorbance a metre: the solver's dye is absorbance
 *                through the whole depth, so it is divided by that depth and
 *                Beer's law through 2 mm of it gives the plate's own colour back
 *   before.png   the plate shader's close-up of the same square of the dish
 *
 * How a bubble sits is physics the solver's list does not carry (it is a list of
 * discs), so it is put here: a bubble much smaller than the capillary length
 * (2.7 mm for water) is a sphere hanging under the surface with a small cap
 * showing, and a big one is a dome; the share above the waterline goes from a
 * tenth to a half as the radius passes that length. One wider than the liquid is
 * deep rests on the glass. The liquid's surface is level here: the meniscus each
 * bubble lifts round itself is finer than the solver's grid, and is 52-13f.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

const out = process.argv[2];
if (!out) { console.error('usage: node scripts/rayscene.mjs <out folder> [--seed n] [--bubbles n]'); process.exit(1); }
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? Number(process.argv[i + 1]) : d; };
const SEED = arg('--seed', 7), COUNT = arg('--bubbles', 70);
const N = 256, DISH = 0.2, DEPTH = 0.002, CAPILLARY = 0.0027, VIEW = 0.03, SIZE = 800;
mkdirSync(out, { recursive: true });

// A raft: discs dropped at random and kept where they touch no other, big ones first, as a blown raft packs.
let seed = SEED >>> 0;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const raft = [];
const radii = Array.from({ length: COUNT }, () => 0.0006 + 0.0026 * rnd() ** 2.2).sort((a, b) => b - a);
for (const r of radii) for (let t = 0; t < 400; t++) {
  const x = (rnd() - 0.5) * (VIEW - 2 * r), y = (rnd() - 0.5) * (VIEW - 2 * r);
  if (raft.every((b) => Math.hypot(b.x - x, b.y - y) > b.r + r + 0.00012)) { raft.push({ x, y, r }); break; }
}

const { page, close } = await openLab();
try {
  const got = await page.evaluate(async ({ N, raft, DISH, VIEW, SIZE }) => {
    await lab.create(N);
    lab.dyeDisc(0.47, 0.5, 0.06, [0.95, 0.25, 0.55], 1.4);
    lab.dyeDisc(0.54, 0.52, 0.05, [0.15, 0.55, 0.95], 1.2);
    lab.dyeDisc(0.5, 0.45, 0.035, [0.98, 0.8, 0.2], 1.0);
    lab.flush(); await lab.step(40);
    const list = raft.flatMap((b) => [0.5 + b.x / DISH, 0.5 + b.y / DISH, b.r / DISH, 1]);
    const fing = raft.flatMap((_, i) => [0, 0, ((i + 0.5) / raft.length) * Math.PI * 2 * 0.999, 0]);
    lab.solver().setBubbles(new Float32Array(list), raft.length, 0.25, new Float32Array(fing));
    await lab.step(2, { bubbleClear: 1 });
    const dye = await lab.field('dye');
    const px = new Uint8ClampedArray(await lab.render(SIZE, {}, { zoom: DISH / VIEW, macroAmount: 1, view: true, cx: 0.5, cy: 0.5, bubbles: 0.8 }));
    const c = new OffscreenCanvas(SIZE, SIZE); c.getContext('2d').putImageData(new ImageData(px, SIZE, SIZE), 0, 0);
    const buf = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer());
    let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return { dye, side: Math.round(Math.sqrt(dye.length / 4)), png: btoa(s) };
  }, { N, raft, DISH, VIEW, SIZE });

  const sigma = new Float32Array(got.dye.length);
  for (let i = 0; i < got.dye.length; i++) sigma[i] = i % 4 === 3 ? 0 : Math.max(0, got.dye[i]) / DEPTH;
  writeFileSync(`${out}/dye.f32`, Buffer.from(sigma.buffer));
  writeFileSync(`${out}/before.png`, Buffer.from(got.png, 'base64'));
  const spheres = raft.map((b) => {
    const above = 0.1 + 0.4 * Math.min(1, b.r / CAPILLARY);          // the share of the diameter above the waterline
    const z = Math.max(DEPTH + b.r * (2 * above - 1), Math.min(b.r, DEPTH));   // and never under the glass by more than a dome's cut
    return [b.x, b.y, z, b.r, 120, 650, 1.33, 0];
  });
  const scene = {
    plate: [DISH, DISH], media: [[1, 0, 0], [1.324, 3046, 1]],
    layers: [{ flat: DEPTH, above: 0, below: 1 }], dye: { file: 'dye.f32', side: got.side }, spheres,
    // The lamp under the dish, a disc wide enough to fill the lens (bright field), and a ring over it for the domes to mirror.
    lights: [[0, 0, -0.12, 0, 0, 0, 1, 0, 1, 1, 1, 0.03], [0, 0, 0.12, 1, 0, 0, 1, 0.035, 5, 5, 5, 0.05]],
    eye: [0, 0, 0.25], target: [0, 0, DEPTH], up: [0, 1, 0], fovY: 2 * Math.atan(VIEW / 2 / 0.25), aperture: 0.006, focus: 0.25 - DEPTH - 0.0005, lightBlur: 0.004,
  };
  writeFileSync(`${out}/scene.json`, JSON.stringify(scene));
  console.log(`wrote ${out}/scene.json (${spheres.length} bubbles, dye ${got.side}²), dye.f32, before.png`);
} finally { await close(); }
