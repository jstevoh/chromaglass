#!/usr/bin/env node
/**
 * The back foam: the back plate as the next layer down under Dark Field.
 *
 *   npm run backfoam      (any adapter that computes: scripts/lab.mjs)
 *
 * PLAN 47b-11. The owner's macro foam films (2026-11-28) show, through every
 * black cell of the sharp foam, the next foam down as a softer net of
 * glowing borders. lib/backDepth.ts says why the two layers' lights add
 * under the ring and why the depth's softness is the projector lens's own
 * law (lib/projectorFocus.ts). Asked:
 *
 *   A. The law on the CPU: the dial's depth (0 level, 1 the rack's 75 mm),
 *      the back's distance from the plane in focus (its depth with the head
 *      sharp; 0 with Focus A racked Down by it), and its box is the box a
 *      projector's knob gives at the same distance.
 *   B. The looks: Foam Light has two plates, a depth, and lays its own back
 *      plate; Foam Cells is as it was (one plate, no depth).
 *   C. Nothing else moves, to the byte, against a control with the ring's
 *      branch, the focus pass's split and the wall's add put back: Foam
 *      Light on one plate, a two-plate plate under the bulb, and two
 *      projectors with B racked soft.
 *   D. The back foam shows through the black cells: of the pixels near black
 *      on one plate, at least THROUGH of them lit with the back plate laid.
 *   E. The depth is the lens's law, not a blur: at Foam Light's depth the
 *      picture is the sharp front plus the back's light boxed by the lamp's
 *      bar at that depth (backBoxPx), within LAW of the error of either
 *      shortcut (the back drawn sharp, or the whole wall blurred), and the
 *      back's edges soften as it goes deeper.
 *   F. Focus A racked Down by the depth swaps them: the front boxed, the back
 *      sharp, within LAW of the error of the unracked picture.
 *
 * The back plate here is the lab's one plate drawn again turned (the lab's
 * `backPlate`, as `npm run focus` draws its second projector), which is a
 * foam of other cells in the same place; the app's own back lay (LAYS_BACK,
 * each plate on its own dice) is the Mac film's to show (docs/judging.md).
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';

const THROUGH = 0.25, LAW = 0.75, N = 384, SIZE = 480;
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? ' ok ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };

// ── A, B. The law and the looks ────────────────────────────────────
const lawsOut = 'node_modules/.cache/backfoam-laws.mjs';
await build({
  stdin: { contents: "export * from './src/lib/backDepth.ts'; export { focusBoxPx, RACK_M } from './src/lib/projectorFocus.ts'; export { FOAM_CELLS, FOAM_LIGHT } from './src/presetsFoam.ts'; export { LAYS_BACK } from './src/presetPlate.ts';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: lawsOut, logLevel: 'warning',
});
const L = await import(pathToFileURL(`${process.cwd()}/${lawsOut}`).href);
const DEPTH = L.FOAM_LIGHT.settings.backDepth;
const dz = L.backDz(DEPTH);
// Focus A's knob that racks the head down by the depth: its first half is the rack's real travel, 2k × RACK_M.
const RACK_KNOB = -dz / (2 * L.RACK_M);
{
  const knobB = dz / (2 * L.RACK_M);
  const a = new Float32Array(4), b = new Float32Array(4);
  L.backBoxPx(a, 0, DEPTH, 1000, 1);
  L.focusBoxPx(b, { projFocusB: knobB }, true, 1000, 1);
  const near = (x, y) => Math.abs(x - y) < 1e-9;
  check('the law: the dial 0 to 75 mm; the back its depth off the plane in focus, 0 with Focus A Down by it; its box a knob\'s at that distance',
    L.backDz(0) === 0 && near(L.backDz(1), L.RACK_M) && near(L.backFocusDz(0, dz), dz) && L.backFocusDz(RACK_KNOB, dz) < 1e-9
      && near(L.backFocusDz(-RACK_KNOB, dz), 2 * dz) && near(a[2], b[2]) && near(a[3], b[3]),
    `${(dz * 1000).toFixed(0)} mm: box ${a[2].toFixed(2)} × ${a[3].toFixed(2)} px a side on a 1000 px frame`);
  const s = L.FOAM_LIGHT.settings, c = L.FOAM_CELLS.settings;
  check('Foam Light lays its own back foam a layer down; Foam Cells is one plate as it was',
    s.layerCount === 2 && DEPTH > 0 && s.darkField > 0 && L.LAYS_BACK.has('foam-light') && c.layerCount === 1 && c.backDepth === undefined && !L.LAYS_BACK.has('foam-cells'),
    `Foam Light: two plates, Back Depth ${DEPTH} (${(dz * 1000).toFixed(0)} mm)`);
}

// ── C-F. The real solver and plate ─────────────────────────────────
const BEFORE = {
  name: 'before-backfoam',
  setup(b) {
    const swap = (filter, swaps) => b.onLoad({ filter }, async (a) => {
      const { readFileSync } = await import('node:fs');
      let src = readFileSync(a.path, 'utf8');
      for (const [from, to] of swaps) {
        const n = src.split(from).length - 1;
        if (n < 1) throw new Error(`backfoam: the control found none of "${from.trim()}"`);
        src = src.split(from).join(to);
      }
      return { contents: src, loader: 'ts' };
    });
    swap(/src[\\/]gpu[\\/]wgsl[\\/]plate\.ts$/, [['} else if (U.backRing > 0.5 && sharp1 && U.derivedOn > 0.5) {\n          wallB = backRingLight(near1, normal1) * filt1;\n          lit1 = wallAdd(lit1, wallB);\n        }', '}']]);
    swap(/src[\\/]gpu[\\/]wgsl[\\/]projectors\.ts$/, [['U.projA.w < 0.5 && U.backRing < 0.5', 'U.projA.w < 0.5']]);
    swap(/src[\\/]gpu[\\/]wgsl[\\/]focus\.ts$/, [['return U.projA.w > 0.5 || U.backRing > 0.5;', 'return U.projA.w > 0.5;']]);
    swap(/src[\\/]gpu[\\/]plate\.ts$/, [[" || this.pack.get('backRing')[0] > 0.5", '']]);
    swap(/src[\\/]gpu[\\/]plateUniforms\.ts$/, [['const backRing = backRingOn(', 'const backRing = false && backRingOn(']]);
  },
};
const scene = async ({ N, SIZE, RACK_KNOB, full }) => {
  await lab.create(N, N);
  const { settings: s, dyes } = lab.look('foam-light');
  const seeds = lab.foamSeeds(7, dyes.length, N);
  lab.solver().layOil((x, y, m) => lab.foamCell(x, y, m, seeds).oil);
  lab.flush();
  const over = { thinGap: 1, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag, platePressure: s.platePressure,
    oilTension: s.oilTension, oilBodies: s.oilBodies, diff: s.diffusionRate, filmHold: s.filmHold, meniscus: s.meniscus };
  await lab.step(1, over, true); await lab.step(119, over);
  const plain = { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0 };
  const back = { ...plain, backPlate: true, backRotation: 2.0 };
  const px = async (set, cam) => new Uint8ClampedArray(await lab.render(SIZE, set, cam));
  const hash = (p) => { let h = 2166136261; for (let i = 0; i < p.length; i++) h = Math.imul(h ^ p[i], 16777619) >>> 0; return h; };
  const hashes = [
    hash(await px({ ...s, layerCount: 1 }, plain)),
    hash(await px({ ...s, darkField: 0 }, back)),
    hash(await px({ ...s, darkField: 0, twoProjectors: 1, projFocusB: 0.4 }, back)),
  ];
  if (!full) return { hashes };
  const lin = (p) => { const l = new Float32Array(SIZE * SIZE * 3); for (let i = 0, j = 0; i < p.length; i += 4) for (let c = 0; c < 3; c++) l[j++] = Math.pow(p[i + c] / 255, 2.2); return l; };
  const one = await px({ ...s, layerCount: 1 }, plain);
  const shots = {
    one, flat: await px({ ...s, backDepth: 0 }, back), deep: await px({ ...s }, back),
    deeper: await px({ ...s, backDepth: Math.min(1, s.backDepth * 1.6) }, back), racked: await px({ ...s, projFocusA: RACK_KNOB }, back),
  };
  const out = { hashes, lum: {}, lin: {} };
  for (const [k, p] of Object.entries(shots)) {
    const l = new Float32Array(SIZE * SIZE); for (let i = 0; i < l.length; i++) l[i] = 0.299 * p[4 * i] + 0.587 * p[4 * i + 1] + 0.114 * p[4 * i + 2];
    out.lum[k] = Array.from(l); out.lin[k] = Array.from(lin(p));
  }
  return out;
};

const { page, close } = await openLab();
let out;
try { out = await page.evaluate(scene, { N, SIZE, RACK_KNOB, full: true }); } finally { await close(); }
const ctl = await openLab({ plugins: [BEFORE], tag: 'before-backfoam' });
let before;
try { before = await ctl.page.evaluate(scene, { N, SIZE, RACK_KNOB, full: false }); } finally { await ctl.close(); }

check('nothing else moves, to the byte: Foam Light on one plate, two plates under the bulb, two projectors with B soft',
  out.hashes.every((h, i) => h === before.hashes[i]), `${out.hashes.join(', ')} against ${before.hashes.join(', ')}`);

// D: through the black cells.
{
  const one = out.lum.one, two = out.lum.flat;
  let black = 0, lit = 0;
  for (let i = 0; i < one.length; i++) if (one[i] < 16) { black++; if (two[i] > 40) lit++; }
  check(`the back foam glows through the black cells: at least ${THROUGH * 100}% of one plate's near-black lit`, black > 0.2 * one.length && lit / black >= THROUGH,
    `${(100 * black / one.length).toFixed(1)}% of the frame near black on one plate, ${(100 * lit / black).toFixed(1)}% of it lit with the back laid`);
}

// E, F: the lens's law, worked on the CPU from the pictures the plate drew.
const W = SIZE;
const boxAlong = (src, h, axis) => {
  // A uniform box of half-width h pixels (the lamp's bar), sampled finely with linear taps, wrapping at the frame's edge (the edges are left out below).
  const n = Math.max(2, Math.ceil(h) + 1) * 4, dst = new Float32Array(src.length);
  for (let t = 0; t < n; t++) {
    const o = -h + (2 * h * t) / (n - 1), i0 = Math.floor(o), f = o - i0;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const at = (d) => { const xx = axis ? x : (x + d + W) % W, yy = axis ? (y + d + W) % W : y; return (yy * W + xx) * 3; };
      const a = at(i0), b = at(i0 + 1), q = (y * W + x) * 3;
      for (let c = 0; c < 3; c++) dst[q + c] += src[a + c] * (1 - f) + src[b + c] * f;
    }
  }
  for (let i = 0; i < dst.length; i++) dst[i] /= n;
  return dst;
};
const box = (src, hx, hy) => boxAlong(boxAlong(src, hx, 0), hy, 1);
const add = (a, b, k = 1) => a.map((v, i) => v + k * b[i]);
const rel = (a, b) => { let e = 0, n = 0; const m = 20; for (let y = m; y < W - m; y++) for (let x = m; x < W - m; x++) for (let c = 0; c < 3; c++) { const q = (y * W + x) * 3 + c; e += (a[q] - b[q]) ** 2; n += b[q] ** 2; } return Math.sqrt(e / n); };
const grad = (a) => { let g = 0; for (let y = 0; y < W; y++) for (let x = 0; x + 1 < W; x++) for (let c = 0; c < 3; c++) g += Math.abs(a[(y * W + x + 1) * 3 + c] - a[(y * W + x) * 3 + c]); return g / (W * W * 3); };
{
  const one = Float32Array.from(out.lin.one), flat = Float32Array.from(out.lin.flat), deep = Float32Array.from(out.lin.deep);
  const deeper = Float32Array.from(out.lin.deeper), racked = Float32Array.from(out.lin.racked);
  const backLight = add(flat, one, -1);
  const b = new Float32Array(4); L.backBoxPx(b, 0, DEPTH, SIZE, 1);
  const law = rel(add(one, box(backLight, b[2], b[3])), deep), sharp = rel(flat, deep), all = rel(box(flat, b[2], b[3]), deep);
  const g0 = grad(backLight), g1 = grad(add(deep, one, -1)), g2 = grad(add(deeper, one, -1));
  check(`the depth is the lens's law: the sharp front plus the back boxed by the lamp's bar, within ${LAW} of either shortcut's error, softer deeper`,
    law <= LAW * Math.min(sharp, all) && g0 > g1 && g1 > g2,
    `box ${b[2].toFixed(2)} × ${b[3].toFixed(2)} px: law ${law.toFixed(3)}, back sharp ${sharp.toFixed(3)}, wall blurred ${all.toFixed(3)}; the back's edges ${g0.toFixed(4)} → ${g1.toFixed(4)} → ${g2.toFixed(4)}`);
  const a = new Float32Array(4); L.focusBoxPx(a, { projFocusA: RACK_KNOB }, false, SIZE, 1);
  const swapLaw = rel(add(box(one, a[0], a[1]), backLight), racked), unracked = rel(deep, racked);
  check(`Focus A racked Down by the depth swaps them: the front boxed and the back sharp, within ${LAW} of the unracked picture's error`,
    swapLaw <= LAW * unracked, `Focus A ${RACK_KNOB.toFixed(2)}: law ${swapLaw.toFixed(3)}, unracked ${unracked.toFixed(3)}`);
}

const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
