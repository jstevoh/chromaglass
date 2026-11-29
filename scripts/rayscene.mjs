#!/usr/bin/env node
/**
 * A solver's plate written out as a scene for the Mac's ray tracer, with the plate
 * shader's own picture of it beside it (PLAN 52-13c).
 *
 *   node scripts/rayscene.mjs <out folder> [--seed n] [--bubbles n] [--dye x]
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
 *   scene-dark.json   the same dish lit for dark field: the lamp under it is a ring
 *                wholly outside the cone the lens sees, so level liquid is black and
 *                only light a bubble bends reaches the camera. Nothing but the
 *                lamp's place differs between the two scenes; the rays do the rest
 *   scene-dark-gels.json   dark field with gels on the lamps, azure under the dish
 *                and rose over it: the two colours of the owner's foam film, whose
 *                borders glow blue where light is bent up through them and pink
 *                where a film mirrors the lamp above
 *   before-foamlight.png   the same close-up under the plate's Foam Light look
 *                (src/presetsFoam.ts), the best the plate shader draws foam today
 *                and so the fairer thing to set the rays against
 *   dye.f32      the dye as absorbance a metre: the solver's dye is absorbance
 *                through the whole depth, so it is divided by that depth and
 *                Beer's law through 2 mm of it gives the plate's own colour back
 *   before.png   the plate shader's close-up of the same square of the dish
 *
 * `--dye x` makes the dye x times as strong in both scenes (the scene's liquid
 * carries x of it). At 1 the rays pass exactly the solver's absorbance, which
 * through 2 mm is a pale wash (0.48, 0.29, 0.43 on average over this square, so
 * two thirds of the lamp comes through), and the plate shader's picture of the
 * same numbers is far deeper. The reason is 52-2's: the plate's Classic light
 * works in display values, so its exp(-absorbance) goes to the screen as it is,
 * where the ray tracer's is linear light that the screen's curve then lifts. A
 * display value T is linear light T to the power 2.2, which is Beer's law with
 * 2.2 times the dye: so `--dye 2.2` is the plate's Classic depth of colour seen
 * in linear light, and 1 is what the plate's Physical light (52-2) should
 * agree with. Which the live step shows is 52-13d's to settle with that dial.
 *
 * The dark-field ring's size is the camera's: a ray from the edge of the lens
 * (3 mm out) to the corner of the square (21 mm out) leans 5.5 degrees, and a
 * level dish does not turn it, so 0.12 m below the dish it is 33 mm from the
 * axis, 37 with the lamp's soft edge. The ring starts at 50 mm, clear of that.
 *
 * How a bubble sits is physics the solver's list does not carry (it is a list of
 * discs), so it is put here: a bubble much smaller than the capillary length
 * (2.7 mm for water) is a sphere hanging under the surface with a small cap
 * showing, and a big one is a dome; the share above the waterline goes from a
 * tenth to a half as the radius passes that length. One wider than the liquid is
 * deep rests on the glass (src/lib/rays.ts, `bubbleCentreZ`, which the app's live
 * fields use too). The liquid's surface is level here: the meniscus each
 * bubble lifts round itself is finer than the solver's grid, and is 52-13f.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { openLab } from './lab.mjs';

// How a bubble sits (below) is the page's rule, src/lib/rays.ts, which the live fields use too (52-13d): one copy.
const raysLib = 'node_modules/.cache/rayscene-rays.mjs';
await build({ stdin: { contents: "export * from './src/lib/rays.ts';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: raysLib, logLevel: 'warning' });
const { bubbleCentreZ, FILM_TOP_NM, FILM_WATERLINE_NM, FILM_IOR } = await import(`../${raysLib}`);

const out = process.argv[2];
if (!out) { console.error('usage: node scripts/rayscene.mjs <out folder> [--seed n] [--bubbles n] [--dye x]'); process.exit(1); }
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? Number(process.argv[i + 1]) : d; };
const SEED = arg('--seed', 7), COUNT = arg('--bubbles', 70), DYE = arg('--dye', 1);
const N = 256, DISH = 0.2, DEPTH = 0.002, VIEW = 0.03, SIZE = 800;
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
    // The plate's close-up has its own framing (the macro camera's), so asking it for a zoom of dish over
    // view does not show the view's square. It is found, not assumed: each bubble draws a dark pupil at its
    // centre, so for each framing and each way up, the picture is read where the biggest bubbles would be
    // and the darkest reading wins. The picture is then taken again at the zoom that frames the square.
    const shot = async (zoom, over = {}) => new Uint8ClampedArray(await lab.render(SIZE, over, { zoom, macroAmount: 1, view: true, cx: 0.5, cy: 0.5, bubbles: 0.8 }));
    const big = raft.slice(0, 14), zoom0 = DISH / VIEW, probe = await shot(zoom0);
    let best = { score: 1e9, s: 1, flip: 1 };
    for (let s = 0.4; s <= 2.5; s *= 1.03) for (const flip of [1, -1]) {
      let sum = 0, n = 0;
      for (const b of big) {
        const x = Math.round(SIZE / 2 + s * b.x / VIEW * SIZE), y = Math.round(SIZE / 2 - flip * s * b.y / VIEW * SIZE);
        if (x < 4 || y < 4 || x >= SIZE - 4 || y >= SIZE - 4) continue;
        const k = (y * SIZE + x) * 4; sum += probe[k] + probe[k + 1] + probe[k + 2]; n++;
      }
      if (n >= 5 && sum / n < best.score) best = { score: sum / n, s, flip, n };
    }
    const png = async (px) => {
      const c = new OffscreenCanvas(SIZE, SIZE); c.getContext('2d').putImageData(new ImageData(px, SIZE, SIZE), 0, 0);
      const buf = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer());
      let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return btoa(s);
    };
    return { dye, side: Math.round(Math.sqrt(dye.length / 4)), png: await png(await shot(zoom0 / best.s)), pngFoam: await png(await shot(zoom0 / best.s, { ...lab.look('foam-light').settings })), framing: best };
  }, { N, raft, DISH, VIEW, SIZE });

  const sigma = new Float32Array(got.dye.length);
  for (let i = 0; i < got.dye.length; i++) sigma[i] = i % 4 === 3 ? 0 : Math.max(0, got.dye[i]) / DEPTH;
  writeFileSync(`${out}/dye.f32`, Buffer.from(sigma.buffer));
  writeFileSync(`${out}/before.png`, Buffer.from(got.png, 'base64'));
  writeFileSync(`${out}/before-foamlight.png`, Buffer.from(got.pngFoam, 'base64'));
  const spheres = raft.map((b) => [b.x, b.y, bubbleCentreZ(b.r, DEPTH), b.r, FILM_TOP_NM, FILM_WATERLINE_NM, FILM_IOR, 0]);
  const scene = {
    plate: [DISH, DISH], media: [[1, 0, 0], [1.324, 3046, DYE]],
    layers: [{ flat: DEPTH, above: 0, below: 1 }], dye: { file: 'dye.f32', side: got.side }, spheres,
    // The lamp under the dish, a disc wide enough to fill the lens (bright field), and a ring over it for the domes to mirror.
    lights: [[0, 0, -0.12, 0, 0, 0, 1, 0, 1, 1, 1, 0.03], [0, 0, 0.12, 1, 0, 0, 1, 0.035, 5, 5, 5, 0.05]],
    eye: [0, 0, 0.25], target: [0, 0, DEPTH], up: [0, got.framing.flip, 0], fovY: 2 * Math.atan(VIEW / 2 / 0.25), aperture: 0.006, focus: 0.25 - DEPTH - 0.0005, lightBlur: 0.004,
  };
  writeFileSync(`${out}/scene.json`, JSON.stringify(scene));
  // Dark field: the same ring over the dish, and under it a ring where the disc was, from 50 mm out (see the head of this file).
  writeFileSync(`${out}/scene-dark.json`, JSON.stringify({ ...scene, lights: [[0, 0, -0.12, 1, 0, 0, 1, 0.05, 6, 6, 6, 0.11], scene.lights[1]] }));
  writeFileSync(`${out}/scene-dark-gels.json`, JSON.stringify({ ...scene, lights: [[0, 0, -0.12, 1, 0, 0, 1, 0.05, 1.5, 3.6, 6, 0.11], [0, 0, 0.12, 1, 0, 0, 1, 0.035, 6, 2.1, 3.3, 0.05]] }));
  console.log(`wrote ${out}/scene.json, scene-dark.json and scene-dark-gels.json (${spheres.length} bubbles, dye ${got.side}²), dye.f32, before.png, before-foamlight.png; the plate's close-up framed the square ${got.framing.s.toFixed(2)} times too tight (pupils read ${got.framing.score.toFixed(0)} of 765 at ${got.framing.n} centres, ${got.framing.flip > 0 ? 'y up' : 'y down'}), retaken to match`);
} finally { await close(); }
