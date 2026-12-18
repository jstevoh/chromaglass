#!/usr/bin/env node
/**
 * Foam Optics: the foam drawn from its own surface by the optics.
 *
 *   npm run foamoptics      (any adapter that computes: scripts/lab.mjs)
 *
 * PLAN 47b-12. The owner judged both foam looks against a macro film of soap
 * foam (2026-11-28): "a cartoon vs. a photograph". Both shaded a profile
 * across each border by its distance to the outline. Foam Optics builds the
 * foam's surface instead (gpu/foamSurface.ts: the outline, the bubbles'
 * sizes and each cap relaxed to Laplace's law) and lights it
 * (wgsl/plateFoam.ts: light bent through the borders' liquid, the ring light
 * mirrored in the caps, the films' interference). Asked, each against an
 * answer known without the GPU:
 *
 *   A. The surface on one round bubble, laid as a disc of radius RHO: each
 *      cell's signed distance within a cell of the disc's exact distance;
 *      the bubble's size (its inradius) within 1.5 cells of the disc's
 *      radius everywhere inside; the cap is Laplace's paraboloid, its fall
 *      from the top h(0) - h(r) = CAP_RISE r^2 / R, fitted over the middle
 *      four fifths, within 8% of that law; flat (0) outside.
 *   B. The ring light's reflection on that bubble sits where the law puts it
 *      (ringAt(), the CPU twin: tan(RING_POLAR / 2) / (2 CAP_RISE) of the
 *      radius), within 15%, read off the picture: the brightest radius
 *      inside the cap over the outline, where the cap's light falls into the
 *      dark wall (past the critical angle, which sends no light up); the
 *      outline within 8% of the middle of the wall the plate itself draws
 *      there, the cap's ground the flat liquid's within a quarter, and the
 *      wall under 0.3 of that ground.
 *   C. Foam Optics 0 is the plate to the byte against a control with the
 *      optics cut out of the build (the call in coversOver and the surface's
 *      build, both removed), on Foam Light's laid foam; and the control is
 *      real: Foam Optics 1 differs in our build and not in the control's; the
      dial back at 0 after a frame at 1 is still the plate to the byte; and
      the same plate at 1 drawn three more times is the same to the byte
      (the surface is rebuilt each frame; an in-place radius pass once made
      one frame in four differ).
 *   D. Foam Light as it ships, the foam laid and stepped two seconds at the
 *      app's 384: its cells are clear azure glass, as the owner's film's
 *      structure read finds them (interiors hue 210), at least AZURE of the
 *      frame lit azure where the same plate with the optics off has under a
 *      fifth (that control drawn with the outer gel at PROBE_HUE, so the
 *      borders it lights never count as cells now the gel is blue); the near-black share under BLACK (it was over half: the cells
 *      were black); and the borders drawn azure (PLAN 47b-18: the owner chose
 *      azure walls on the card of 2026-11-29). The borders are the pixels the
 *      ring's outer gel lights, found by turning that gel to PROBE_HUE
 *      (yellow-green, far from every blue and rose) and seeing which pixels
 *      change: BORDER_LO to BORDER_HI of the frame, at least BLUE of them
 *      azure or blue (hue 180 to 270) and under ROSE of them rose (290 to
 *      350). And the read is real: the same foam with the outer gel back at
 *      rose 330, as it shipped until 47b-18, fails it.
 *
 * What this cannot show: how it moves at sixty frames a second, and whether
 * it reads as a photograph. That is the Mac film's, judged by the owner
 * (docs/judging.md).
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';

// The test bubble off the middle, so a surface read flipped or transposed against the oil lands on its mirror, not on itself.
const N = 384, NDISC = 256, SIZE = 512, RHO = 0.16, CX = 0.6, CY = 0.45;
const AZURE = 0.4, BLACK = 0.2, BORDER_LO = 0.015, BORDER_HI = 0.25, BLUE = 0.8, ROSE = 0.05;
// The outer gel's test hue (D) and the rose it shipped at until 47b-18, the read's control.
const PROBE_HUE = 90, ROSE_HUE = 330;
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? ' ok ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };

const lawsOut = 'node_modules/.cache/foamoptics-laws.mjs';
await build({
  stdin: { contents: "export { ringAt, RING_POLAR } from './src/gpu/wgsl/plateFoam.ts'; export { CAP_RISE, FOAM_MAGIC } from './src/gpu/wgsl/foamSurface.ts';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: lawsOut, logLevel: 'warning',
});
const L = await import(pathToFileURL(`${process.cwd()}/${lawsOut}`).href);

// The control: the build with the optics cut out, so dial 0 can be held to the byte against the plate without them.
const BEFORE = {
  name: 'before-foamoptics',
  setup(b) {
    /*
      A swap whose file the build never loads changes nothing, and the
      control is then the shipped build, so a dial-0 hash held against it
      passes on anything. The plate pass split (#1206) moved plate.ts's
      shader into plate/*.ts and left exactly that: so every swap's file
      must be loaded, and the build fails naming the one that was not.
    */
    const wanted = [], loaded = new Set();
    b.onEnd(() => { const missed = wanted.filter((f) => !loaded.has(f)); if (missed.length) throw new Error(`foamoptics: the control's swap matched no file the build loads: ${missed.join(', ')}`); });
    const swap = (filter, swaps) => { wanted.push(filter); b.onLoad({ filter }, async (a) => {
      loaded.add(filter);
      const { readFileSync } = await import('node:fs');
      let src = readFileSync(a.path, 'utf8');
      for (const [from, to] of swaps) {
        const n = src.split(from).length - 1;
        if (n < 1) throw new Error(`foamoptics: the control found none of "${from.trim()}"`);
        src = src.split(from).join(to);
      }
      return { contents: src, loader: 'ts' };
    }); };
    swap(/src[\\/]gpu[\\/]wgsl[\\/]plateThinFilm\.ts$/, [['if (U.foamOptics > 0.001) { o = foamOver(o, fuv, pxUv); }', '']]);
    swap(/src[\\/]gpu[\\/]plate\.ts$/, [["this.pack.scalar('foamOptics') > 0.001 ? fields[0].mix : null", 'null']]);
  },
};

const scene = async ({ N, NDISC, SIZE, RHO, CX, CY, full, PROBE_HUE, ROSE_HUE }) => {
  const over = (s) => ({ thinGap: 1, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag, platePressure: s.platePressure,
    oilTension: s.oilTension, oilBodies: s.oilBodies, diff: s.diffusionRate, filmHold: s.filmHold, meniscus: s.meniscus });
  const plain = { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0 };
  const px = async (set, cam = plain) => new Uint8ClampedArray(await lab.render(SIZE, set, cam));
  const hash = (p) => { let h = 2166136261; for (let i = 0; i < p.length; i++) h = Math.imul(h ^ p[i], 16777619) >>> 0; return h; };
  // C, D: Foam Light's own laid foam, two seconds on.
  await lab.create(N, N);
  const { settings: look, dyes } = lab.look('foam-light');
  // Satellites (47b-8) are a population stepped on every draw, so two draws of one plate hold them in two places; the optics are held to the byte without them (`npm run satellites` measures them).
  const s = { ...look, satellites: 0 };
  const seeds = lab.foamSeeds(7, dyes.length, N);
  lab.solver().layOil((x, y, m) => lab.foamCell(x, y, m, seeds).oil);
  lab.flush();
  await lab.step(1, over(s), true); await lab.step(119, over(s));
  const shares = (p) => {
    let azure = 0, rose = 0, black = 0;
    const n = p.length / 4;
    for (let i = 0; i < p.length; i += 4) {
      const r = p[i] / 255, g = p[i + 1] / 255, b = p[i + 2] / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), luma = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
      if (luma < 16) { black++; continue; }
      if (luma < 40 || mx - mn < 0.12 * mx) continue;
      let h = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4;
      h = (h * 60 + 360) % 360;
      if (h >= 180 && h < 240) azure++;
      else if (h >= 290 && h < 350) rose++;
    }
    return { azure: azure / n, rose: rose / n, black: black / n };
  };
  // The borders: the pixels the outer gel lights (they change when it turns to the probe), lit and coloured; then the share of them each hue holds.
  const walls = (p, q) => {
    let lit = 0, blue = 0, rosy = 0;
    for (let i = 0; i < p.length; i += 4) {
      if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) <= 24) continue;
      const r = p[i] / 255, g = p[i + 1] / 255, b = p[i + 2] / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), luma = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
      if (luma < 30 || mx - mn < 0.08 * mx) continue;
      lit++;
      let h = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4;
      h = (h * 60 + 360) % 360;
      if (h >= 180 && h < 270) blue++;
      else if (h >= 290 && h < 350) rosy++;
    }
    return { share: lit / (p.length / 4), blue: blue / Math.max(1, lit), rose: rosy / Math.max(1, lit) };
  };
  const foamAtLight = async (s) => {
    const off = await px({ ...s, foamOptics: 0 }), on = await px({ ...s });
    // The dial turned back down after a frame with it up, as a show turns it live.
    const back = await px({ ...s, foamOptics: 0 });
    // The same plate drawn again three times: the surface is built afresh each frame, and a build that hung on the GPU's order (the radius's jumps once did) twitches with nothing moving.
    const again = [];
    for (let k = 0; k < 3; k++) again.push(hash(await px({ ...s })));
    const base = { offHash: hash(off), onHash: hash(on), backHash: hash(back), again };
    if (!full) return base;
    // D: the outer gel turned to a hue no part of the plate holds, so the pixels that change are the ones that gel lights; and the foam with the gel at its old rose, the read's control.
    const probe = await px({ ...s, rheinbergOuter: PROBE_HUE }), rose = await px({ ...s, rheinbergOuter: ROSE_HUE });
    /*
      The cells' control, the plate with the optics off, drawn with the outer gel at the probe: the
      question there is whether the cells are lit azure without the optics, and with the outer gel
      blue the borders it lights (the back layer's broad ones above all, judged by the projector's
      lens with the optics off) would count as azure cells. At rose 330 they never counted; at the
      probe's yellow-green they do not either, so this is the same read it was before 47b-18.
    */
    const offCells = await px({ ...s, foamOptics: 0, rheinbergOuter: PROBE_HUE });
    return { ...base, on: shares(on), off: shares(offCells), borders: walls(on, probe), roseBorders: walls(rose, probe) };
  };
  const foam0 = await foamAtLight({ ...s, lightModel: 0 }), foam1 = await foamAtLight({ ...s, lightModel: 1 });
  if (!full) return { light0: foam0, light1: foam1 };
  // A, B: one round bubble.
  await lab.create(NDISC, NDISC);
  lab.solver().layOil((x, y, n) => Math.max(0, Math.min(1, (RHO - Math.hypot(x - CX, y - CY)) * n + 0.5)));
  lab.flush();
  await lab.step(1, over(s), true);
  let foam = null;
  const discAtLight = async (lm) => {
    const sl = { ...s, lightModel: lm };
    const disc = await px({ ...sl, foamOptics: 1, bloom: 0, chromaticAberration: 0, layerCount: 1 }, { ...plain, readFoam: true });
    if (foam === null) foam = lab.foam();
    // The bubble's centre in the picture: the middle of the dark ring its wall draws, the only near-black inside the frame's circle (its corners show past the dish).
    let mx = 0, my = 0, m = 0;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const i = 4 * (y * SIZE + x);
      if (Math.hypot(x + 0.5 - SIZE / 2, y + 0.5 - SIZE / 2) > SIZE / 2) continue;
      if (0.299 * disc[i] + 0.587 * disc[i + 1] + 0.114 * disc[i + 2] < 30) { mx += x + 0.5; my += y + 0.5; m++; }
    }
    mx /= Math.max(1, m); my /= Math.max(1, m);
    // The same bubble as the plate draws it without the optics (Dark Field: the wall's lit ring, all else black), so the optics are held to the plate's own picture, its y as the plate's.
    const plateOnly = await px({ ...sl, foamOptics: 0, bloom: 0, chromaticAberration: 0, layerCount: 1 });
    let px0 = 0, py0 = 0, m0 = 0;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const i = 4 * (y * SIZE + x);
      if (Math.hypot(x + 0.5 - SIZE / 2, y + 0.5 - SIZE / 2) > SIZE / 2) continue;
      if (0.299 * plateOnly[i] + 0.587 * plateOnly[i + 1] + 0.114 * plateOnly[i + 2] > 40) { px0 += x + 0.5; py0 += y + 0.5; m0++; }
    }
    px0 /= Math.max(1, m0); py0 /= Math.max(1, m0);
    const prof = new Float64Array(SIZE / 2), cnt = new Float64Array(SIZE / 2);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const d = Math.round(Math.hypot(x + 0.5 - mx, y + 0.5 - my));
      if (d >= SIZE / 2) continue;
      const i = 4 * (y * SIZE + x);
      prof[d] += 0.299 * disc[i] + 0.587 * disc[i + 1] + 0.114 * disc[i + 2]; cnt[d]++;
    }
    // The plate's own picture of the bubble round its own centre: where its lit wall begins, the outline the optics' dark wall must match.
    const pprof = new Float64Array(SIZE / 2), pcnt = new Float64Array(SIZE / 2);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const d = Math.round(Math.hypot(x + 0.5 - px0, y + 0.5 - py0));
      if (d >= SIZE / 2) continue;
      const i = 4 * (y * SIZE + x);
      pprof[d] += 0.299 * plateOnly[i] + 0.587 * plateOnly[i + 1] + 0.114 * plateOnly[i + 2]; pcnt[d]++;
    }
    const dark = m;
    return { centre: [mx, my], dark, plateCentre: [px0, py0], plateLit: m0, plateProf: Array.from(pprof, (v, i) => (pcnt[i] >= 5.5 * Math.max(i, 1) ? v / pcnt[i] : null)), prof: Array.from(prof, (v, i) => (cnt[i] >= 5.5 * Math.max(i, 1) ? v / cnt[i] : null)) };
  };
  const disc0 = await discAtLight(0), disc1 = await discAtLight(1);
  return { foam, light0: { ...foam0, ...disc0 }, light1: { ...foam1, ...disc1 } };
};

const { page, close } = await openLab();
let out;
try { out = await page.evaluate(scene, { N, NDISC, SIZE, RHO, CX, CY, full: true, PROBE_HUE, ROSE_HUE }); } finally { await close(); }
const ctl = await openLab({ plugins: [BEFORE], tag: 'before-foamoptics' });
let before;
try { before = await ctl.page.evaluate(scene, { N, NDISC, SIZE, RHO, CX, CY, full: false, PROBE_HUE, ROSE_HUE }); } finally { await ctl.close(); }

// ── A. The surface on one round bubble ─────────────────────────────
{
  const f = out.foam;
  const ok = Array.isArray(f) && f[0] === L.FOAM_MAGIC;
  const n = ok ? f[1] : 0, r0 = RHO * n, cx = CX * n - 0.5, cy = CY * n - 0.5;
  let sdErr = 0, rErr = 0, outside = 0, outCells = 0, inside = 0, peak = -1, pi = 0, pj = 0;
  const fall = [];
  for (let j = 0; ok && j < n; j++) for (let i = 0; i < n; i++) {
    const k = 4 + 3 * (j * n + i), d = Math.hypot(i - cx, j - cy), exact = r0 - d;
    if (exact > 1) { inside++; sdErr = Math.max(sdErr, Math.abs(f[k] - exact)); rErr = Math.max(rErr, Math.abs(f[k + 1] - r0)); }
    if (exact < -3) { outCells++; if (f[k + 2] !== 0) outside++; }
    if (f[k + 2] > peak) { peak = f[k + 2]; pi = i; pj = j; }
  }
  // The cap's fall from its top along the four axes from the centre, against CAP_RISE r^2 / R: a least-squares slope through the origin.
  // The cap's top is the disc's middle, not one of its mirrors (a buffer read across or upside down puts it 2 (CX - 0.5) n cells away).
  const topOff = Math.hypot(pi - cx, pj - cy);
  const ci = pi, cj = pj, top = ok ? peak : 0, R = ok ? f[4 + 3 * (cj * n + ci) + 1] : 1;
  let sxy = 0, sxx = 0;
  for (let t = 2; ok && t <= 0.8 * r0; t++) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const k = 4 + 3 * ((cj + dj * t) * n + ci + di * t), r = Math.hypot(ci + di * t - cx, cj + dj * t - cy);
    const r0c = Math.hypot(ci - cx, cj - cy), x = r * r - r0c * r0c, y = top - f[k + 2];
    sxy += x * y; sxx += x * x; fall.push(y);
  }
  const k = sxx ? sxy / sxx : 0, law = L.CAP_RISE / R;
  check('the surface reads back, its header the foam\'s', ok, ok ? `n ${n}, Plateau radius ${f[2].toFixed(2)} cells` : `${f ? f.slice(0, 4) : f}`);
  check('the signed distance is the disc\'s exact distance within a cell, inside', ok && inside > 1000 && sdErr <= 1, `worst ${sdErr.toFixed(2)} cells over ${inside} cells`);
  check('the cap\'s top is the disc\'s middle, within 1.5 cells', ok && topOff <= 1.5, `top at (${pi}, ${pj}), the disc's middle (${cx.toFixed(1)}, ${cy.toFixed(1)})`);
  check('each cell\'s bubble size is the disc\'s radius within 1.5 cells', ok && inside > 1000 && rErr <= 1.5, `worst ${rErr.toFixed(2)} cells off ${r0.toFixed(1)}`);
  check('the cap is Laplace\'s paraboloid: its fall from the top CAP_RISE r² / R within 8%', ok && fall.length > 40 && Math.abs(k / law - 1) <= 0.08,
    `${k.toFixed(5)} per cell² against ${law.toFixed(5)} (${(100 * (k / law - 1)).toFixed(1)}%), top ${top.toFixed(1)} cells`);
  check('and flat outside it', ok && outCells > 10000 && outside === 0, `${outside} of ${outCells} cells raised beyond 3 cells out`);
}

const rawCheck = check;
const lightPairs = [['Light 0', out.light0, before.light0], ['Light 1', out.light1, before.light1]];
for (const [tag, out, before] of lightPairs) {
  const check = (name, ok, detail = '') => rawCheck(`[${tag}] ${name}`, ok, detail);
  // ── B. The ring's reflection ───────────────────────────────────────
  {
    const p = out.prof, half = p.length;
    /*
      The outline: where the wall turns the light back, the first radius out
      from the middle where the cap's light falls under half its ground (the
      profile's median: the cap and the flat liquid round it are most of it).
      It was the darkest radius, which sat at the outline while the wall's dark
      band was a few pixels wide. The macro lens's cone at 1:1 (PLAN 47b-16)
      widens that band outward, past the wall's foot into the meniscus bent
      beyond the ring, and its darkest pixel slid to the band's far side, 16 px
      past where the cap ends (luma 85 to 46 between 123 and 126 px, the
      minimum at 141): the ring's place was read against a radius the bubble
      does not have. Only radii whose whole circle is in the frame count (the
      others come back null).
    */
    let last = 8;
    while (last < half - 4 && p[last] !== null) last++;
    const lit = p.slice(8, last).sort((a, b) => a - b), median = lit.length ? lit[lit.length >> 1] : 0;
    let edge = 1;
    for (let d = 8; d < last; d++) if (p[d] < 0.5 * median) { edge = d; break; }
    let ring = 2;
    for (let d = 2; d < 0.6 * edge; d++) if (p[d] > p[ring]) ring = d;
    const want = L.ringAt(), got = ring / edge, ground = p[Math.round(0.4 * edge)];
    // Where the plate itself draws the bubble (the lit wall's middle with the optics off), and off the frame's middle as it was laid (the plate's y runs up the picture).
    const [mx, my] = out.centre, [qx, qy] = out.plateCentre, off = Math.hypot(mx - qx, my - qy);
    const mirror = Math.min(Math.hypot(mx - qx, my - (SIZE - qy)), Math.hypot(mx - (SIZE - qx), my - qy), Math.hypot(mx - qy, my - qx));
    check('the optics draw the bubble where the plate does, within 3 px, and off the frame\'s middle (not on a mirror)', out.dark > 200 && out.plateLit > 200 && edge > 40 && off <= 3 && mirror > 30,
      `centre (${mx.toFixed(1)}, ${my.toFixed(1)}) against the plate's (${qx.toFixed(1)}, ${qy.toFixed(1)}); the nearest mirror ${mirror.toFixed(0)} px off`);
    /*
      And the two things that outline stands on, so a picture that only looks
      like a bubble to it cannot pass (the check-skeptic's mutations on the new
      reading: a dimmed cap, a shallow wall). The cap is clear film, so its
      ground is the flat liquid's beside it, the lamp's azure straight through,
      within a quarter; and the wall is a wall, the light turned back: under
      0.3 of that ground within 25 px past the outline.
    */
    const flat = p.slice(Math.min(last, edge + 45), last).sort((a, b) => a - b), flatMid = flat.length ? flat[flat.length >> 1] : 0;
    const wall = Math.min(...p.slice(edge, Math.min(last, edge + 25)));
    check('the cap is clear: its ground the flat liquid\'s within a quarter, and the wall turns the light back, under 0.3 of it',
      edge > 40 && flat.length > 10 && Math.abs(ground / flatMid - 1) <= 0.25 && wall < 0.3 * ground,
      `ground ${ground.toFixed(0)} against the liquid's ${flatMid.toFixed(0)}; the wall's darkest ${wall.toFixed(0)}`);
    // And the outline is where the plate itself draws the bubble's wall (its lit band under Dark Field, optics off), within 8% of that band's middle: a dark ring anywhere else is not this bubble's wall.
    const pp = out.plateProf;
    let pIn = -1, pOut = -1;
    for (let d = 8; d < pp.length && pp[d] !== null; d++) if (pp[d] > 40) { if (pIn < 0) pIn = d; pOut = d; }
    const pMid = (pIn + pOut) / 2;
    check('the outline is the plate\'s own wall, within 8% of its lit band\'s middle', pIn > 0 && Math.abs(edge / pMid - 1) <= 0.08,
      `outline ${edge} px; the plate's wall lit from ${pIn} to ${pOut} px, its middle ${pMid.toFixed(1)}`);
    check(`the ring light's reflection sits at ${want.toFixed(3)} of the radius (the law), within 15%`, edge > 40 && p[ring] > ground + 20 && Math.abs(got / want - 1) <= 0.15,
      `${ring} px over an outline at ${edge} px: ${got.toFixed(3)}; luma ${p[ring].toFixed(0)} on a ground of ${ground.toFixed(0)}, ${p[edge].toFixed(0)} at the wall`);
  }

  // ── C. Dial 0 to the byte ──────────────────────────────────────────
  check('Foam Optics 0 is the plate to the byte against the build without the optics', out.offHash === before.offHash, `${out.offHash} against ${before.offHash}`);
  check('and turned back down after a frame at 1, still to the byte', out.backHash === before.offHash, `${out.backHash}`);
  check('the same plate draws the same foam frame after frame: three more draws at 1, each to the byte', out.again.every((h) => h === out.onHash), `${out.onHash}; again ${out.again.join(', ')}`);
  check('and the control is real: Foam Optics 1 changes our plate and not the control\'s', out.onHash !== out.offHash && before.onHash === before.offHash,
    `ours ${out.offHash} → ${out.onHash}; control ${before.offHash} → ${before.onHash}`);

  // ── D. Foam Light as it ships ──────────────────────────────────────
  {
    const a = out.on, b = out.off, pc = (v) => `${(100 * v).toFixed(1)}%`;
    check(`the cells are clear azure glass: at least ${pc(AZURE)} of the frame lit azure, under a fifth with the optics off`, a.azure >= AZURE && b.azure < 0.2, `${pc(b.azure)} → ${pc(a.azure)}`);
    check(`the near-black share under ${pc(BLACK)}`, a.black < BLACK, `${pc(b.black)} → ${pc(a.black)}`);
    const w = out.borders, old = out.roseBorders;
    const azureWalls = (v) => v.share >= BORDER_LO && v.share <= BORDER_HI && v.blue >= BLUE && v.rose < ROSE;
    check(`azure borders drawn: ${pc(BORDER_LO)} to ${pc(BORDER_HI)} of the frame lit by the outer gel, at least ${pc(BLUE)} of it azure or blue and under ${pc(ROSE)} rose`, azureWalls(w),
      `${pc(w.share)} of the frame; ${pc(w.blue)} blue, ${pc(w.rose)} rose`);
    check(`and the read is real: the same foam with the outer gel at its old rose ${ROSE_HUE} fails it`, !azureWalls(old), `${pc(old.share)}; ${pc(old.blue)} blue, ${pc(old.rose)} rose`);
  }
}

const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
