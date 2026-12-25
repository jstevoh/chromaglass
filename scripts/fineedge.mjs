#!/usr/bin/env node
/**
 * Fine Edges: the closeup's fine dye is born with its edges thin, and nothing else changes.
 *
 *   npm run fineedge      (the lab: any adapter that computes)
 *   npm run fineedge -- --out <dir>   also writes the frames
 *
 * What was reported (the owner on Macro Bead, 2026-12-24: "needs more defined
 * details, it's blurry"; PLAN 47a-3): a real dye's edge is far thinner than a
 * solver cell, the grid's is a cell or two of numerical blur, and the
 * closeup's fine dye is born from the grid, so a still bead or pool kept the
 * grid's soft rim however fine the window. `sharpRead` (gpu/wgsl/fineDye.ts)
 * puts the edge back when a fine field is born: the dye on either side of
 * the point, and the side the point is nearer on a smooth read of the grid.
 *
 * Asked here on a 256² plate under the camera at 2.5x, turned 0.6 rad, a
 * 768-pixel frame: a solver cell is 11 screen pixels and 5.6 window texels,
 * which is Macro Bead in the app (zoom 2 on 512², a 1920-pixel frame). Three
 * plates, each never stirred unless said, each drawn with Fine Edges at 0, at
 * a half (the near reach, and only what is plainly an edge) and at 1 (the far
 * reach, a soft rim taken as a body's edge), each from a window made afresh
 * (so both fine fields are born with that setting):
 *
 *   1. an edge is drawn thin: a hard disc of thin dye at the camera's centre,
 *      left twenty steps for the grid to blur it. Along rays from the frame's
 *      centre, the distance between a tenth and a half of the way from the
 *      ground to the disc's light, the median ray: at a half and at 1 it is
 *      at most THIN of what it is at 0. A tenth to a half and not to nine
 *      tenths, on what the first run showed: the rim itself goes from 0 to
 *      four fifths of the disc's light in a pixel, and the last fifth comes
 *      over the next cell or two, because the detail still holds the dye in
 *      any three cells to the grid's, and the grid has less just inside its
 *      soft rim than a sharp disc would (a tenth to nine tenths read 5.25 px
 *      at 0 and 8.75 px with the dial up: the shoulder, not the edge; PLAN
 *      47a-3c). The whole 10-to-90 is printed beside it
 *   2. and no teeth: the radius where each ray crosses half, less its running
 *      mean over TREND rays, has a spread at a half and at 1 of no more than
 *      at 0 plus TEETH pixels. (The first try at this, a backward heat step on the
 *      seed, drew a row of teeth on a still poured column on the owner's Mac
 *      in 2026-11 and was taken out.)
 *   3. a slope is not an edge, up to half the dial: a soft blob (the lab's
 *      `dye`, a parabola of thickness fifteen cells in radius) at the camera's
 *      centre. Inside 0.7 of its radius no pixel differs between 0 and a half
 *      by more than SLOPE of 255. (Past a half the dial is asked to draw a
 *      soft rim as an edge, so 1 is not held to this.)
 *      A remap that could not tell a slope from an edge cut this into flat
 *      steps (the toy: rows of dots within forty steps of a compression flux)
 *   4. it moves no dye further than the blur had: the grid's thickness times
 *      the detail's ratio, summed over three cells each way, is within KEEP of
 *      the grid's own in the median neighbourhood with dye and within KEEP90
 *      in nine of ten. Three cells and not one, because an edge a texel wide
 *      and an edge two cells wide hold different dye in the cell the edge
 *      crosses, on purpose; they hold the same over the three
 *   5. carried, not redrawn: the disc of line 1 born at 1 and then stirred by
 *      a vortex for STIR steps (no field is born again in that time: a life
 *      is 750 steps at the lab's dt) still has a steeper edge than the same
 *      plate born at 0 and stirred the same: the mean gradient over the
 *      steepest hundredth of the frame at 1 is at least CARRIED times that
 *      at 0 (an edge that was not carried reads 1; the first run read 1.20,
 *      the stir having thinned the edge born at 0 as well)
 *   6. left at 0 it is not there: the frame with Fine Edges left out is the
 *      same bytes as with it at 0, and the app starts at 0
 *   7. the reach is a length on the plate, not a count of cells: `edgeDial`
 *      gives the same reach in plate widths on 256², 512² and 1024² at a half
 *      and at 1, twice as far at 1 as at a half, and maps never over EDGE_MAP
 *      cells across (no lab: the numbers the kernels are told)
 *
 * Shortcuts, named: the lab lays its discs on a 192² grid, so a disc's rim
 * has the lumps of that grid in it at 0 and at 1 alike, and line 2 asks that
 * sharpening adds nothing to them, not that the rim is a circle.
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const out = (() => { const i = process.argv.indexOf('--out'); return i > 0 ? process.argv[i + 1] : null; })();
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const bundle = async (entry) => {
  const o = await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' });
  return import(`data:text/javascript;base64,${Buffer.from(o.outputFiles[0].text).toString('base64')}`);
};
const { DEFAULT_SETTINGS } = await bundle('src/types.ts');
const { edgeDial, EDGE_MAP, EDGE_NEAR, EDGE_FAR } = await bundle('src/gpu/wgsl/fineDye.ts');

const N = 256, SIZE = 768, ZOOM = 2.5, SETTLE = 20, STIR = 60, OMEGA = 5;
const CAM = { zoom: ZOOM, macroAmount: 1, cx: 0.5, cy: 0.5, rotation: 0.6 };
const DISC_R = 0.045, BLOB_R = 0.06;
// BLOB_R is fifteen cells of 256: its parabola falls a fifteenth of its height a cell at the steepest, far from an edge.
const THIN = 0.5, TEETH = 0.5, TREND = 25, SLOPE = 3, KEEP = 0.05, KEEP90 = 0.2, CARRIED = 1.1;
/** Screen pixels a length of plate covers: the plate shader's `uvToFluid`, a pixel is 1 / (1.5 · size · zoom) of fluid uv. */
const PX = 1.5 * SIZE * ZOOM;

/**
 * One plate: `what` laid at the camera's centre and settled, then drawn at
 * each of `edges` from a window made afresh (a frame at 1x drops the window,
 * the next step holds none, and the first step under the closeup's frame is
 * born whole with the frame's own Fine Edges). `stir` kicks a vortex for
 * STIR steps after each birth.
 */
const run = (what, edges, stir) => page.evaluate(async ({ N, SIZE, CAM, SETTLE, STIR, OMEGA, DISC_R, BLOB_R, what, edges, stir }) => {
  const L = 192, R = 0.05;
  const lay = async () => {
    await lab.create(N);
    if (what === 'disc') lab.dyeDisc(0.5, 0.5, DISC_R, [0.5, 1.3, 0.3], 0.5);
    else lab.dye(0.5, 0.5, BLOB_R, [1.2, 0.4, 0.2], 0.9);
    lab.flush();
    await lab.step(SETTLE);
  };
  const kick = () => { const v = new Array(L * L * 4).fill(0);
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { const dx = (i + 0.5) / L - 0.53, dy = (j + 0.5) / L - 0.5, e = Math.exp(-(dx * dx + dy * dy) / (R * R)) * OMEGA;
      v[(j * L + i) * 4] = -dy * e; v[(j * L + i) * 4 + 1] = dx * e; } lab.addVel(v); };
  const frames = [], keeps = [];
  for (const edge of edges) {
    // A plate of its own each time: the two steps a birth takes would otherwise leave each drawing a plate two steps older than the last.
    await lay();
    const s = edge === null ? { macroMode: true, macroFine: 1 } : { macroMode: true, macroFine: 1, macroEdge: edge };
    await lab.render(SIZE, s, { zoom: 1, macroAmount: 1, cx: 0.5, cy: 0.5 });
    await lab.step(1);
    await lab.render(SIZE, s, CAM);
    await lab.step(1);
    if (stir) for (let k = 0; k < STIR / 2; k++) { kick(); lab.flush(); await lab.step(2); }
    // Line 4: the detail's thickness ratio against the grid's dye, three cells each way.
    const f = await lab.fine();
    let p50 = 1, p90 = 1, cells = 0;
    if (f) {
      const dye = await lab.field('dye'), w = f.window;
      const a = new Float64Array(L * L), b = new Float64Array(L * L);
      for (let y = 0; y < w.texY; y++) for (let x = 0; x < w.texX; x++) {
        const dx = ((x + 0.5) / w.texX - 0.5) * 2 * w.hx, dy = ((y + 0.5) / w.texY - 0.5) * 2 * w.hy;
        const px = w.cx + w.c * dx - w.s * dy, py = w.cy + w.s * dx + w.c * dy;
        if (px < 0 || px >= 1 || py < 0 || py >= 1) continue;
        const g = Math.floor(py * L) * L + Math.floor(px * L);
        const c = dye[g * 4 + 3], r = f.data[(y * w.texX + x) * 4 + 3];
        a[g] += c * r; b[g] += c;
      }
      const errs = [];
      for (let j = 1; j < L - 1; j++) for (let i = 1; i < L - 1; i++) {
        let sa = 0, sb = 0, n = 0;
        for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const g = (j + q) * L + i + p; if (b[g] > 0) n++; sa += a[g]; sb += b[g]; }
        // All nine cells under the window, and dye in the middle one.
        if (n === 9 && dye[(j * L + i) * 4 + 3] > 0.05) errs.push(Math.abs(sa / sb - 1));
      }
      errs.sort((x, y) => x - y);
      cells = errs.length;
      p50 = cells ? errs[Math.floor(cells / 2)] : 1;
      p90 = cells ? errs[Math.floor(cells * 0.9)] : 1;
    }
    keeps.push({ held: !!f, p50, p90, cells });
    frames.push(Array.from(new Uint8Array(await lab.render(SIZE, s, CAM))));
  }
  return { frames, keeps };
}, { N, SIZE, CAM, SETTLE, STIR, OMEGA, DISC_R, BLOB_R, what, edges, stir });

const W = SIZE, P = W * W;
const lum = (p) => { const L = new Float32Array(P); for (let i = 0; i < P; i++) L[i] = (0.2126 * p[4 * i] + 0.7152 * p[4 * i + 1] + 0.0722 * p[4 * i + 2]) / 255; return L; };
const at = (L, x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  return (L[j * W + i] * (1 - fx) + L[j * W + i + 1] * fx) * (1 - fy) + (L[(j + 1) * W + i] * (1 - fx) + L[(j + 1) * W + i + 1] * fx) * fy; };
/** Along rays from the frame's centre across the disc's rim: the median 10-to-50 width (and the 10-to-90, to print), and the half-way radius's spread about its running mean. */
const rim = (L) => {
  const r0 = DISC_R * PX, RAYS = 360, widths = [], wholes = [], halves = [];
  for (let k = 0; k < RAYS; k++) {
    const th = 2 * Math.PI * k / RAYS, c = Math.cos(th), s = Math.sin(th);
    const v = []; for (let r = r0 - 40; r <= r0 + 40; r += 0.25) v.push(at(L, W / 2 + r * c, W / 2 + r * s));
    const top = v.slice(0, 20).reduce((a, b) => a + b, 0) / 20, bot = v.slice(-20).reduce((a, b) => a + b, 0) / 20;
    const cross = (lv) => { const t = bot + (top - bot) * lv; const i = v.findIndex((x) => x < t); return i < 0 ? 80 : i * 0.25; };
    widths.push(cross(0.1) - cross(0.5)); wholes.push(cross(0.1) - cross(0.9)); halves.push(cross(0.5));
  }
  const sorted = [...widths].sort((a, b) => a - b), whole = [...wholes].sort((a, b) => a - b)[RAYS >> 1];
  let sq = 0;
  for (let k = 0; k < RAYS; k++) { let m = 0; for (let q = -(TREND >> 1); q <= TREND >> 1; q++) m += halves[(k + q + RAYS) % RAYS]; sq += (halves[k] - m / TREND) ** 2; }
  return { width: sorted[RAYS >> 1], whole, rough: Math.sqrt(sq / RAYS) };
};
/** The mean gradient over the steepest hundredth of the frame. */
const steep = (L) => { const g = [];
  for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; g.push(Math.hypot(L[i + 1] - L[i - 1], L[i + W] - L[i - W]) / 2); }
  g.sort((a, b) => b - a); const n = Math.floor(g.length / 100); let s = 0; for (let i = 0; i < n; i++) s += g[i]; return s / n; };

const { page, close } = await openLab();
try {
  const disc = await run('disc', [0, 0.5, 1, null], false);
  const blob = await run('blob', [0, 0.5], false);
  const stirred = await run('disc', [0, 1], true);
  if (out) {
    fs.mkdirSync(out, { recursive: true });
    for (const [tag, r] of [['disc', disc], ['blob', blob], ['stirred', stirred]]) {
      for (const [k, f] of r.frames.entries()) {
        const b64 = await page.evaluate(async ({ f, W }) => {
          const c = new OffscreenCanvas(W, W); c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(f), W, W), 0, 0);
          const a = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); let s = ''; for (const x of a) s += String.fromCharCode(x); return btoa(s);
        }, { f, W });
        fs.writeFileSync(path.join(out, `fineedge-${tag}-${(tag === 'disc' ? ['edge0', 'half', 'edge1', 'leftout'] : tag === 'blob' ? ['edge0', 'half'] : ['edge0', 'edge1'])[k]}.png`), Buffer.from(b64, 'base64'));
      }
    }
  }
  const held = disc.keeps.every((k) => k.held) && blob.keeps.every((k) => k.held) && stirred.keeps.every((k) => k.held);
  const r0 = rim(lum(disc.frames[0])), rh = rim(lum(disc.frames[1])), r1 = rim(lum(disc.frames[2]));
  check(`1. an edge is drawn thin: the rim's 10-to-50 width at a half and at 1 is at most ${THIN} of at 0`, held && rh.width <= THIN * r0.width && r1.width <= THIN * r0.width && r0.width > 1,
    `${r0.width.toFixed(2)} px at 0, ${rh.width.toFixed(2)} px at a half (${(rh.width / r0.width).toFixed(2)} of it), ${r1.width.toFixed(2)} px at 1 (${(r1.width / r0.width).toFixed(2)}); 10-to-90: ${r0.whole.toFixed(2)}, ${rh.whole.toFixed(2)}, ${r1.whole.toFixed(2)} px${held ? '' : '; the solver held no fine detail'}`);
  check(`2. and no teeth: the half-way radius's spread at a half and at 1 is no more than at 0 plus ${TEETH} px`, held && rh.rough <= r0.rough + TEETH && r1.rough <= r0.rough + TEETH,
    `${r0.rough.toFixed(2)} px at 0, ${rh.rough.toFixed(2)} px at a half, ${r1.rough.toFixed(2)} px at 1`);

  let worst = 0, n = 0; const rr = (0.7 * BLOB_R * PX) ** 2, b0 = blob.frames[0], b1 = blob.frames[1];
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    if ((x - W / 2) ** 2 + (y - W / 2) ** 2 > rr) continue;
    n++; for (let c = 0; c < 3; c++) worst = Math.max(worst, Math.abs(b0[(y * W + x) * 4 + c] - b1[(y * W + x) * 4 + c]));
  }
  const lit = lum(b0)[(W / 2) * W + W / 2];
  check(`3. a slope is not an edge, up to half the dial: inside a soft blob no pixel differs between 0 and a half by more than ${SLOPE} of 255`, held && worst <= SLOPE && lit > 0.1,
    `${worst} of 255 at the worst of ${n} pixels (the blob's middle is lit ${lit.toFixed(2)})`);

  const kh = disc.keeps[1], k1 = disc.keeps[2];
  check(`4. it moves no dye further than the blur had: over three cells each way, the median within ${KEEP * 100}% of the grid's thickness and nine in ten within ${KEEP90 * 100}%`,
    kh.held && k1.held && k1.cells > 50 && kh.p50 <= KEEP && kh.p90 <= KEEP90 && k1.p50 <= KEEP && k1.p90 <= KEEP90,
    `at a half: median ${kh.p50.toFixed(3)}, nine in ten under ${kh.p90.toFixed(3)}; at 1: ${k1.p50.toFixed(3)} and ${k1.p90.toFixed(3)}, of ${k1.cells} neighbourhoods (at 0: ${disc.keeps[0].p50.toFixed(3)} and ${disc.keeps[0].p90.toFixed(3)})`);

  const s0 = steep(lum(stirred.frames[0])), s1 = steep(lum(stirred.frames[1]));
  check(`5. carried, not redrawn: after ${STIR} stirred steps the steepest hundredth of the frame is at least ${CARRIED} times as steep born at 1 as born at 0`, held && s1 >= CARRIED * s0,
    `${s0.toFixed(4)} at 0, ${s1.toFixed(4)} at 1 (${(s1 / s0).toFixed(2)} times)`);

  let differ = 0; for (let i = 0; i < disc.frames[0].length; i++) if (disc.frames[0][i] !== disc.frames[3][i]) differ++;
  check('6. left at 0 it is not there: the frame with Fine Edges left out is the same bytes as at 0, and the app starts at 0', differ === 0 && DEFAULT_SETTINGS.macroEdge === 0,
    `${differ} bytes differ; the default setting is ${DEFAULT_SETTINGS.macroEdge}`);
  const reach = (dial, grid) => { const d = edgeDial(dial, grid); return d.reach * d.block / grid; };
  const grids = [256, 512, 1024];
  const near = grids.map((g) => reach(0.5, g)), far = grids.map((g) => reach(1, g)), maps = grids.map((g) => edgeDial(1, g).map);
  check('7. the reach is a length on the plate: the same on 256, 512 and 1024 cells, twice as far at 1 as at a half, the maps never over EDGE_MAP across',
    near.every((x) => Math.abs(x - EDGE_NEAR) < 1e-9) && far.every((x) => Math.abs(x - EDGE_FAR) < 1e-9) && Math.abs(EDGE_FAR - 2 * EDGE_NEAR) < 1e-9 && maps.every((m) => m <= EDGE_MAP) && edgeDial(0, 512).edge === 0,
    `at a half ${near.map((x) => x.toFixed(5)).join(', ')} of the plate (bar ${EDGE_NEAR.toFixed(5)}); at 1 ${far.map((x) => x.toFixed(5)).join(', ')} (bar ${EDGE_FAR.toFixed(5)}); maps ${maps.join(', ')} cells (bar ${EDGE_MAP})`);
} finally {
  await close();
}
const failed = checks.filter((c) => !c.ok).length;
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
