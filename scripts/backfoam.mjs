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
 *      projectors with B racked soft (each a picture, not black); and Foam
 *      Light as it ships differs, so the control is the plate without it.
 *   D. The back foam shows through the black cells: of the pixels near black
 *      on one plate, at least THROUGH of them lit with the back plate laid,
 *      under 5% in the control (two filters on one beam keep them black).
 *   E. The depth is the lens's law, not a blur: at Foam Light's depth the
 *      picture is the sharp front plus the back's light boxed by the lamp's
 *      bar at that depth (backBoxPx), within LAW of the error of either
 *      shortcut (the back drawn sharp, or the whole wall blurred), and the
 *      back's edges soften as it goes deeper; and the box that fits best is
 *      backBoxPx's within KFIT where the back is seen alone (inside the
 *      front's black cells), so a size out by a quarter fails.
 *   F. Focus A racked Down by the depth swaps them: the front boxed, the back
 *      sharp, within LAW of the error of the unracked picture and of both
 *      layers boxed.
 *      E and F are read from pictures taken under the picture's white
 *      (UNDER, below), and ask first that none of them reaches it.
 *
 * The back plate here is the lab's one plate drawn again turned (the lab's
 * `backPlate`, as `npm run focus` draws its second projector), which is a
 * foam of other cells in the same place; the app's own back lay (LAYS_BACK,
 * each plate on its own dice) is the Mac film's to show (docs/judging.md).
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';

const THROUGH = 0.25, LAW = 0.75, KFIT = [0.8, 1.25], FIT_RMS = 0.06, ERODE = 6, N = 384, SIZE = 480, UNDER = 0.35;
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
    /*
      A swap whose file the build never loads changes nothing, and the
      control is then the shipped build, so a dial-0 hash held against it
      passes on anything. The plate pass split (#1206) moved plate.ts's
      shader into plate/*.ts and left exactly that: so every swap's file
      must be loaded, and the build fails naming the one that was not.
    */
    const wanted = [], loaded = new Set();
    b.onEnd(() => { const missed = wanted.filter((f) => !loaded.has(f)); if (missed.length) throw new Error(`backfoam: the control's swap matched no file the build loads: ${missed.join(', ')}`); });
    const swap = (filter, swaps) => { wanted.push(filter); b.onLoad({ filter }, async (a) => {
      loaded.add(filter);
      const { readFileSync } = await import('node:fs');
      let src = readFileSync(a.path, 'utf8');
      for (const [from, to] of swaps) {
        const n = src.split(from).length - 1;
        if (n < 1) throw new Error(`backfoam: the control found none of "${from.trim()}"`);
        src = src.split(from).join(to);
      }
      return { contents: src, loader: 'ts' };
    }); };
    swap(/src[\\/]gpu[\\/]wgsl[\\/]plate[\\/]layer1\.ts$/, [['} else if (U.backRing > 0.5 && sharp1 && U.derivedOn > 0.5) {\n          wallB = backRingLight(near1, dyeNormal1) * filt1;\n          lit1 = wallAdd(lit1, wallB);\n        }', '}']]);
    swap(/src[\\/]gpu[\\/]wgsl[\\/]projectors\.ts$/, [['U.projA.w < 0.5 && U.backRing < 0.5', 'U.projA.w < 0.5']]);
    swap(/src[\\/]gpu[\\/]wgsl[\\/]focus\.ts$/, [['return U.projA.w > 0.5 || U.backRing > 0.5;', 'return U.projA.w > 0.5;']]);
    swap(/src[\\/]gpu[\\/]plate\.ts$/, [[" || this.pack.scalar('backRing') > 0.5", '']]);
    swap(/src[\\/]gpu[\\/]plateUniforms\.ts$/, [['const backRing = backRingOn(', 'const backRing = false && backRingOn(']]);
  },
};
/*
  E and F under the picture's white. The lens's law is a statement about
  light: the back's light boxed and added to the front's. A picture holds
  light only up to its white, and Foam Light as it ships is a bright azure
  ground: on the lab's plate half of the two-plate picture had a channel at
  the 8-bit top (49% of pixels, mostly blue), and every bit of E's and F's
  residual lay within five pixels of a clipped one (2026-12-17). A clipped
  pixel adds nothing more however much light the back brings, so a sum of
  layers cannot match it, and the law read 0.117 against 0.152 (E) on a lens
  that was right. Nothing in the plate can lift that: Classic's grade clamps
  at the lamp's white before the focus pass (gradeOut), and with that clamp
  lifted the picture's own 8 bits clip the blurred light instead (law 0.192,
  worse). So the law is read the way a photographer meters a lens, with the
  exposure stopped down until nothing in the frame is white: the composed
  picture's light scaled by UNDER before the grade, the same scale on every
  pixel of every picture the law reads, which leaves a sum of layers a sum.
  At 0.5 five per cent of the flat picture still clipped; at 0.35 none did,
  and E read 0.027 against 0.211, F 0.027 against 0.235 (0.25 the same), so
  the residual was the white and not the lens. A to D still read Foam Light
  as it ships, and the black cells E's fit uses are the shipped picture's.
  The owner chose to photograph E and F below white (2026-12-17).
*/
const UNDER_LAMP = {
  name: 'under-white',
  setup(b) {
    const file = /src[\\/]gpu[\\/]wgsl[\\/]plate[\\/]display\.ts$/;
    const from = '  outColor = gradeOut(outColor, U.saturation);';
    let loaded = false;
    b.onEnd(() => { if (!loaded) throw new Error('backfoam: the under-white swap matched no file the build loads'); });
    b.onLoad({ filter: file }, async (a) => {
      loaded = true;
      const { readFileSync } = await import('node:fs');
      const src = readFileSync(a.path, 'utf8');
      if (src.split(from).length !== 2) throw new Error(`backfoam: the under-white swap wants "${from.trim()}" once`);
      return { contents: src.replace(from, `  outColor = gradeOut(outColor * ${UNDER.toFixed(3)}, U.saturation);`), loader: 'ts' };
    });
  },
};
const scene = async ({ N, SIZE, RACK_KNOB, full }) => {
  await lab.create(N, N);
  /*
    Foam Light ships with Satellites up (47b-8), a population stepped on
    every draw: two pictures of the same plate then hold the specks in two
    places, and the law below, worked from one picture per layer, would read
    them as error. They sit on the front's top glass, measured by npm run
    satellites, and how they blur when the front is racked out is 47b-8d's.
    The back foam's depth is measured here as it was before them. And the
    back foam glows through the dark-field picture's black cells; Foam Optics
    (47b-12) draws over that picture, so it is off here (`npm run foamoptics`
    checks the optics), with Foam Cells' bloom and fringe, the finish this
    check's black-cell bars were set on.
  */
  const look = lab.look('foam-light');
  const { dyes } = look;
  const cells = lab.look('foam-cells').settings;
  const s = { ...look.settings, satellites: 0, foamOptics: 0, bloom: cells.bloom, chromaticAberration: cells.chromaticAberration };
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
  const luma = (p) => { const l = new Float32Array(SIZE * SIZE); for (let i = 0; i < l.length; i++) l[i] = 0.299 * p[4 * i] + 0.587 * p[4 * i + 1] + 0.114 * p[4 * i + 2]; return l; };
  const spread = (l) => { let m = 0; for (const v of l) m += v; m /= l.length; let d = 0; for (const v of l) d += (v - m) ** 2; return Math.sqrt(d / l.length); };
  const readLight = async (lm) => {
    const sl = { ...s, lightModel: lm };
    // The three that must not move, then Foam Light as it ships (the new path), which must.
    const held = [await px({ ...sl, layerCount: 1 }, plain), await px({ ...sl, darkField: 0 }, back), await px({ ...sl, darkField: 0, twoProjectors: 1, projFocusB: 0.4 }, back)];
    const shipped = await px({ ...sl, backDepth: 0 }, back);
    const hashes = held.map(hash), spreads = held.map((p) => spread(luma(p)));
    // Through the black cells, counted here so the control can be asked the same.
    const oneL = luma(held[0]), flatL = luma(shipped);
    let black = 0, lit = 0;
    for (let i = 0; i < oneL.length; i++) if (oneL[i] < 16) { black++; if (flatL[i] > 40) lit++; }
    // flatClip: the share of the flat picture's channels at 250 or over, the white E and F must stay under (the control for that line below).
    let clip = 0; for (let i = 0; i < shipped.length; i++) if ((i & 3) !== 3 && shipped[i] >= 250) clip++;
    const base = { hashes, spreads, shippedHash: hash(shipped), black: black / oneL.length, through: lit / Math.max(1, black), oneLum: Array.from(oneL), flatClip: clip / (SIZE * SIZE * 3) };
    if (!full) return base;
    const lin = (p) => { const l = new Float32Array(SIZE * SIZE * 3); for (let i = 0, j = 0; i < p.length; i += 4) for (let c = 0; c < 3; c++) l[j++] = Math.pow(p[i + c] / 255, 2.2); return l; };
    const one = await px({ ...sl, layerCount: 1 }, plain);
    const shots = {
      one, flat: await px({ ...sl, backDepth: 0 }, back), deep: await px({ ...sl }, back),
      deeper: await px({ ...sl, backDepth: Math.min(1, sl.backDepth * 1.6) }, back), racked: await px({ ...sl, projFocusA: RACK_KNOB }, back),
    };
    const out = { ...base, lum: {}, lin: {} };
    for (const [k, p] of Object.entries(shots)) {
      const l = new Float32Array(SIZE * SIZE); for (let i = 0; i < l.length; i++) l[i] = 0.299 * p[4 * i] + 0.587 * p[4 * i + 1] + 0.114 * p[4 * i + 2];
      out.lum[k] = Array.from(l); out.lin[k] = Array.from(lin(p));
    }
    return out;
  };
  return { light0: await readLight(0), light1: await readLight(1) };
};

const { page, close } = await openLab();
let out;
try { out = await page.evaluate(scene, { N, SIZE, RACK_KNOB, full: false }); } finally { await close(); }
const und = await openLab({ plugins: [UNDER_LAMP], tag: 'under-backfoam' });
let under;
try { under = await und.page.evaluate(scene, { N, SIZE, RACK_KNOB, full: true }); } finally { await und.close(); }
const ctl = await openLab({ plugins: [BEFORE], tag: 'before-backfoam' });
let before;
try { before = await ctl.page.evaluate(scene, { N, SIZE, RACK_KNOB, full: false }); } finally { await ctl.close(); }

const backPairs = [['Light 0', out.light0, before.light0], ['Light 1', out.light1, before.light1]];
for (const [tag, out, before] of backPairs) {
  check(`[${tag}] nothing else moves, to the byte: Foam Light on one plate, two plates under the bulb, two projectors with B soft (each a picture, luma spread over 10)`,
    out.hashes.every((h, i) => h === before.hashes[i]) && out.spreads.every((d) => d > 10) && before.spreads.every((d) => d > 10),
    `${out.hashes.join(', ')} against ${before.hashes.join(', ')}; spreads ${out.spreads.map((d) => d.toFixed(0)).join(', ')}`);
  check(`[${tag}] and the control is the plate without the change: Foam Light as it ships differs between them`, out.shippedHash !== before.shippedHash,
    `${out.shippedHash} against ${before.shippedHash}`);

  // D: through the black cells, and not in the control, where two clear plates under the ring are two filters on one beam and the cells stay black.
  check(`[${tag}] the back foam glows through the black cells: at least ${THROUGH * 100}% of one plate's near-black lit, under 5% in the control`,
    out.black > 0.2 && out.through >= THROUGH && before.through < 0.05,
    `${(100 * out.black).toFixed(1)}% of the frame near black on one plate, ${(100 * out.through).toFixed(1)}% of it lit with the back laid (control ${(100 * before.through).toFixed(1)}%)`);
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
for (const [tag, o, shippedBase] of [['Light 0', under.light0, out.light0], ['Light 1', under.light1, out.light1]]) {
  const shippedOneLum = shippedBase.oneLum;
  // The premise first: no picture the law reads holds a channel at white (250 of 255 or over), or the sums below are read against a clipped wall again.
  // Its control is the same flat picture as it ships, drawn in the first lab, which must clip (a hundredth of its channels or more: 16.6% at Light 0 and 2.4% at Light 1 on 2026-12-17): without it this line
  // could not tell "stopped down and nothing white" from "the swap did nothing and this scene never clipped". The final pixels are read after the
  // focus pass has boxed the back, so light that clipped before the box could average under 250 in deep, deeper and racked; flat (Back Depth 0,
  // nothing boxed) carries the same light before the box and shows Classic's clamp as 255, so flat is what proves the pre-blur light is under
  // white: keep it in the set.
  const top = Math.pow(250 / 255, 2.2);
  const clipped = Object.entries(o.lin).map(([k, l]) => [k, l.reduce((t, v) => t + (v >= top ? 1 : 0), 0) / l.length]);
  check(`[${tag}] the law's pictures are under white: the light at ${UNDER} of the shipped, no channel at 250 or over, where the flat picture as it ships clips a hundredth or more`,
    shippedBase.flatClip >= 0.01 && o.flatClip === 0 && clipped.every(([, f]) => f === 0),
    `as it ships flat ${(100 * shippedBase.flatClip).toFixed(1)}%; under: ${clipped.map(([k, f]) => `${k} ${(100 * f).toFixed(2)}%`).join(', ')}`);
  // E's fit takes its black cells from the shipped picture and lays them on the under lab's: the two labs must draw the same plate, pixel for
  // pixel, and the under picture must be the shipped one stopped down, not a dim speck. Asked here: the under lab's own first render of the
  // front equals its later one to the byte, and where the shipped front is mid-grey (40 to 200, nothing clipped, nothing in the noise) the under
  // one follows it, correlation 0.98 or more, at a ratio well under one and well over nothing.
  const uo = o.oneLum, ul = o.lum.one;
  const same = uo.every((v, i) => v === ul[i]);
  let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0; const ratios = [];
  for (let i = 0; i < uo.length; i++) { const x = shippedOneLum[i], y = uo[i]; if (x < 40 || x > 200) continue; n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; ratios.push(y / x); }
  const corr = (n * sxy - sx * sy) / Math.sqrt((n * sxx - sx * sx) * (n * syy - sy * sy));
  ratios.sort((a, b) => a - b); const mid = ratios[ratios.length >> 1];
  check(`[${tag}] the under pictures are the shipped plate stopped down: the same front to the byte twice, and mid-grey following the shipped at a ratio between 0.2 and 0.9`,
    same && n > 0.05 * uo.length && corr >= 0.98 && mid > 0.2 && mid < 0.9,
    `repeat ${same ? 'equal' : 'differs'}; ${(100 * n / uo.length).toFixed(1)}% mid-grey, correlation ${corr.toFixed(4)}, median ratio ${mid?.toFixed(3)}`);
  const one = Float32Array.from(o.lin.one), flat = Float32Array.from(o.lin.flat), deep = Float32Array.from(o.lin.deep);
  const deeper = Float32Array.from(o.lin.deeper), racked = Float32Array.from(o.lin.racked);
  const backLight = add(flat, one, -1);
  const b = new Float32Array(4); L.backBoxPx(b, 0, DEPTH, SIZE, 1);
  const lawAt = (k) => rel(add(one, box(backLight, k * b[2], k * b[3])), deep);
  const law = lawAt(1), sharp = rel(flat, deep), all = rel(box(flat, b[2], b[3]), deep);
  const g0 = grad(backLight), g1 = grad(add(deep, one, -1)), g2 = grad(add(deeper, one, -1));
  check(`[${tag}] the depth is the lens's law: the sharp front plus the back boxed by the lamp's bar, within ${LAW} of either shortcut's error, softer deeper`,
    law <= LAW * Math.min(sharp, all) && g0 > g1 && g1 > g2,
    `box ${b[2].toFixed(2)} × ${b[3].toFixed(2)} px: law ${law.toFixed(3)}, back sharp ${sharp.toFixed(3)}, wall blurred ${all.toFixed(3)}; the back's edges ${g0.toFixed(4)} → ${g1.toFixed(4)} → ${g2.toFixed(4)}`);
  /*
    And the box is the law's size, not just a blur: the box that fits best,
    swept over k times backBoxPx's, lies within KFIT of 1, so a pupil or a
    scale out by a quarter (both the shader and this model read backBoxPx)
    moves it out. Fitted where the back is seen alone: inside the front's
    black cells, ERODE pixels in from any front border. Over the whole frame
    the best fit leaned to 0.7, because there the front's light on the
    two-plate wall is the front times the back's filter, not the one-plate
    picture, and that sharp residual favours a smaller box; inside the black
    cells the front adds nothing and the fit lands on the law (k 1.0, 3%
    rms, in the first runs at 30 and 60 mm).
  */
  // The black cells of Foam Light as it ships, not of the dimmed picture, where a faint border would read as black.
  const oneL = shippedOneLum;
  let cellMask = oneL.map((v) => (v < 16 ? 1 : 0));
  for (let e = 0; e < ERODE; e++) {
    const m = cellMask;
    cellMask = m.map((v, q) => { const x = q % W, y = (q / W) | 0; return v && x > 0 && y > 0 && x < W - 1 && y < W - 1 && m[q - 1] && m[q + 1] && m[q - W] && m[q + W] ? 1 : 0; });
  }
  const inCells = (a, b2) => { let e = 0, n = 0; for (let q = 0; q < W * W; q++) { const x = q % W, y = (q / W) | 0; if (!cellMask[q] || x < 20 || y < 20 || x >= W - 20 || y >= W - 20) continue; for (let c = 0; c < 3; c++) { e += (a[q * 3 + c] - b2[q * 3 + c]) ** 2; n += b2[q * 3 + c] ** 2; } } return Math.sqrt(e / n); };
  const cellShare = cellMask.reduce((t, v) => t + v, 0) / (W * W);
  const cellLawAt = (k) => inCells(add(one, box(backLight, k * b[2], k * b[3])), deep);
  const ks = [0.5, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 2], es = ks.map(cellLawAt);
  let i = es.indexOf(Math.min(...es)), kBest = ks[i];
  if (i > 0 && i < ks.length - 1) {
    // A parabola through the least and its neighbours, in log k.
    const [x0, x1, x2] = [ks[i - 1], ks[i], ks[i + 1]].map(Math.log), [y0, y1, y2] = [es[i - 1], es[i], es[i + 1]];
    const d = (x0 - x1) * (x0 - x2) * (x1 - x2), A = (x2 * (y1 - y0) + x1 * (y0 - y2) + x0 * (y2 - y1)) / d, B = (x2 * x2 * (y0 - y1) + x1 * x1 * (y2 - y0) + x0 * x0 * (y1 - y2)) / d;
    if (A > 0) kBest = Math.exp(-B / (2 * A));
  }
  check(`[${tag}] the box is the law's size: inside the front's black cells the best fit within ${KFIT[0]} to ${KFIT[1]} of backBoxPx's, at most ${FIT_RMS} rms`,
    cellShare > 0.1 && kBest >= KFIT[0] && kBest <= KFIT[1] && Math.min(...es) <= FIT_RMS,
    `${(100 * cellShare).toFixed(1)}% of the frame inside the cells; best k ${kBest.toFixed(2)}; error at k ${ks.map((k, j) => `${k} ${es[j].toFixed(3)}`).join(', ')}`);
  const a = new Float32Array(4); L.focusBoxPx(a, { projFocusA: RACK_KNOB }, false, SIZE, 1);
  const swapLaw = rel(add(box(one, a[0], a[1]), backLight), racked), unracked = rel(deep, racked), bothSoft = rel(add(box(one, a[0], a[1]), box(backLight, b[2], b[3])), racked);
  check(`[${tag}] Focus A racked Down by the depth swaps them: the front boxed and the back sharp, within ${LAW} of the unracked picture's error and of both layers soft`,
    swapLaw <= LAW * Math.min(unracked, bothSoft), `Focus A ${RACK_KNOB.toFixed(2)}: law ${swapLaw.toFixed(3)}, unracked ${unracked.toFixed(3)}, both soft ${bothSoft.toFixed(3)}`);
}

const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
