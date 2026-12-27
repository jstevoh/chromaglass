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
 * a half (each point moved half of the way to the side it is nearer) and at 1
 * (all of it), each from a window made afresh
 * (so both fine fields are born with that setting):
 *
 *   1. an edge is drawn thin: a hard disc of thin dye at the camera's centre,
 *      left twenty steps for the grid to blur it. Along rays from the frame's
 *      centre, the distance between a tenth and a half of the way from the
 *      ground to the disc's light, the median ray: at a half and at 1 it is
 *      at most THIN of what it is at 0. A tenth to a half and not to nine
 *      tenths, on what the first run showed: the rim itself goes from 0 to
 *      four fifths of the disc's light in a pixel, and the last fifth comes
 *      over the next cell or two (a shoulder that has since gone, PLAN
 *      47a-3c). The whole 10-to-90 is printed beside it. And the edge is
 *      where the grid's was: the rays' mean half-way radius is within PLACE
 *      pixels of what it is at 0 (an edge put on a quarter of the way up the
 *      rim and not on half sat 6.7 px out and passed every other line)
 *   2. and no teeth: the radius where each ray crosses half, less its running
 *      mean over TREND rays, has a spread at a half and at 1 of no more than
 *      at 0 plus TEETH pixels (a smooth read that is not the B-spline's read
 *      0.67 px rougher than this one and 0.4 px rougher than at 0). (The first try at this, a backward heat step on the
 *      seed, drew a row of teeth on a still poured column on the owner's Mac
 *      in 2026-11 and was taken out.)
 *   3. a soft rim is outlined, by degrees, and a slope is not. A soft blob (the
 *      lab's `dye`, a parabola of thickness fifteen cells in radius) at the
 *      camera's centre: over the ring from 0.7 to 0.9 of its radius, where
 *      its slope is steepest, the mean change from 0 is at least GRADED of
 *      255 at a half and at least RIM, and more, at 1. On every side: a body
 *      whose rim is a steady ramp twelve cells across changes at 1 in its
 *      least sector of SECTORS at least ROUND of what it does in its most
 *      (0.57 with a reach of four cells, 0.69 with five). And dye that
 *      thickens steadily across the whole frame changes by at most SLOPE: it
 *      has no edge, and a remap that could not tell cut it into flat steps
 *      (the toy: rows of dots within forty steps of a compression flux).
 *      Until 2026-12-26 this line asked that the blob be left alone up to a
 *      half, which was the dial's first stage; that stage drew one soft rim
 *      thin in places and soft in others and is gone (PLAN 47a-3j)
 *   4. it moves no dye further than the blur had: the grid's thickness times
 *      the square of the detail's ratio (the plate multiplies the packed dye,
 *      a square root, by it, and squares the product: what is drawn), summed over three cells each way, is within KEEP of
 *      the grid's own in the median neighbourhood with dye and within KEEP90
 *      in nine of ten (the edge a quarter of a cell out of place read 0.082
 *      there, against 0.031). Three cells and not one, because an edge a texel wide
 *      and an edge two cells wide hold different dye in the cell the edge
 *      crosses, on purpose; they hold the same over the three
 *   5. carried, not redrawn: the disc of line 1 born at 1 and then stirred by
 *      a vortex for STIR steps (no field is born again in that time: a life
 *      is 750 steps at the lab's dt) still has a steeper edge than the same
 *      plate born at 0 and stirred the same: the mean gradient over the
 *      steepest hundredth of the frame at 1 is at least CARRIED times that
 *      at 0. Both are stirred and drawn with the dial back at 0, so the two
 *      differ only in what they were born with: stirred with the dial left
 *      up, the line read 1.20 with no sharpening at all (the wider means
 *      alone) and 1.33 with both fields redrawn every step, so it measured
 *      neither. This way those two controls and a field not carried read
 *      1.00, and the real thing 1.16
 *   6. left at 0 it is not there: the frame with Fine Edges left out is the
 *      same bytes as with it at 0, the frame at 1 is not, and the app starts
 *      at 0
 *   7. the reach is a length on the plate, not a count of cells: `edgeDial`
 *      gives EDGE_REACH in plate widths on 128², 256², 384², 512² and 1024²,
 *      at a half and at 1 alike, to within half a map cell (the reach is a
 *      whole number of map cells), the dial is the share of the way moved, and
 *      the maps are never over EDGE_MAP cells across (no lab: the numbers the
 *      kernels are told). 128² is there because on 256 and up the map is 256
 *      cells whatever the grid, and a fixed count of map cells would read the
 *      same as a length
 *   8. a camera cut is drawn sharp on its first frame: the camera sits on bare
 *      glass, jumps to the disc, and the frame of the jump is read before any
 *      step. Its rim's 10-to-50 width is within FIRST pixels of the next
 *      frame's, and that one is thin. (The window was taken by the next step,
 *      so the cut's own frame was the bare grid, 2.25 px against 0.75; PLAN
 *      47a-3h.) And again from a shot too wide to have a window, where the
 *      first fix looked for a held window to have left and found none
 *   9. dyes that touch are moved together (PLAN 47a-3i): on a plate of two
 *      soft discs and one of four, each a dye of its own, at a half and at 1,
 *      at most FRINGE of the picture is a colour that the picture at 0 does
 *      not hold within the reach, the furthest a move can fetch a colour from
 *      (further than OFF of 255 in rgb). Its mean chroma is within CHROMA of
 *      at 0, and its mean light at most BRIGHTER above and DIMMER below: a
 *      sharp rim has no lit foot, so these discs, which are mostly rim, lose
 *      up to 15% (PLAN 47a-3m), and must not lose more unseen. With each
 *      dye's edge moved by itself 12% of the picture was such a colour:
 *      yellow, violet and cyan bands where the dyes met, which no one had
 *      poured
 *  10. a poured body's rim, on the app's own film. The wide body of line 3 with
 *      the film level and gain read off a Macro Bead plate: its light's
 *      10-to-90 width at 1 is at most SOFT_THIN of what it is at 0, and at a
 *      half lies between. This is the look the dial was asked for, and the
 *      nine lines above all passed on a build whose films of it were as soft
 *      at 1 as at 0: they read a hard disc, or a change and not a width. That
 *      build reads 1.00 of the width at a half and 1.31 at 1 here, and the one
 *      before it 1.00 and 1.74
 *
 *  11. with the dial up the window keeps its size whatever the zoom: `closeupWindowOf` over
 *      two thousand zooms gives one texture size at each of four screens (no
 *      lab). At 2560 by 1440 rounding gave two, 576 and 584 texels high, and a
 *      cut from one to the other makes the textures again and is soft for a
 *      frame: five of fourteen in the films of 2026-12-26, with line 8 green
 *  12. a cut leaves nothing of the last shot behind: a stirred disc is cut to
 *      from a shot the new one overlaps, and again from one across the dish,
 *      and the two frames are the same to within SEAM of 255 at every pixel,
 *      at a half and at 1. The fine dye was carried over a cut wherever the two
 *      windows overlapped and read from the grid where they did not, and the
 *      old window's edge stood across the picture as a straight seam for a
 *      second or so
 *  13. dye that changes where it lies is drawn as it is now. A still disc
 *      under a held window is given another colour, or thinned to a trace
 *      (six hundredths), and the mean of its middle is within STALE of 255 of
 *      the same under a window made afresh after the change, at a half and at 1.
 *      The fine field knows only the flow and was held to the grid's thickness
 *      alone: 229 and 123 of 255 off for the colour, 244 and 50 for the
 *      thinning
 *  14. a body that moves with no flow under it is drawn where it is. A disc of
 *      one dye goes 24 cells through another, a cell every two steps, by its
 *      dye being put in and taken out; at most DRIFT of the frame is more than
 *      32 of 255 off the same under a window made afresh at the end. Line 13
 *      passed with thin lines left on the films where old dye had its border,
 *      because nothing in it moves. Held by thickness alone 24.70% of the
 *      frame at 0 and 19.89% at 1; with blocks of another colour not trusted
 *      2.50% and 0.07%; now 0.05% and 0.03%
 *
 * Shortcuts, named: the lab lays its discs on a 192² grid, so a disc's rim
 * has the lumps of that grid in it at 0 and at 1 alike, and line 2 asks that
 * sharpening adds nothing to them, not that the rim is a circle. Every line
 * reads thickness and light, none a colour by itself: a dial that thinned
 * the dye's thickness and left its colours soft would pass (PLAN 47a-3f).
 * And the lab's plate is 256², where a map cell is a grid cell: the blocks
 * of a finer grid are in line 7's numbers only.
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
const { closeupWindowOf } = await bundle('src/gpu/closeupWindow.ts');
const { edgeDial, EDGE_MAP, EDGE_REACH } = await bundle('src/gpu/wgsl/fineDye.ts');

const N = 256, SIZE = 768, ZOOM = 2.5, SETTLE = 20, STIR = 60, OMEGA = 5;
const CAM = { zoom: ZOOM, macroAmount: 1, cx: 0.5, cy: 0.5, rotation: 0.6 };
const DISC_R = 0.045, BLOB_R = 0.06, WIDE_R = 0.07, WIDE_RIM = 12 / 256;
// BLOB_R is fifteen cells of 256: its parabola falls a fifteenth of its height a cell at the steepest, far from an edge.
const THIN = 0.5, PLACE = 1.5, TEETH = 0.1, TREND = 25, SLOPE = 8, RIM = 45, GRADED = 20, SECTORS = 24, ROUND = 0.6, KEEP = 0.05, KEEP90 = 0.06, CARRIED = 1.1, FIRST = 0.25, FRINGE = 0.01, OFF = 12, BRIGHTER = 0.02, DIMMER = 0.16, CHROMA = 0.06, SOFT_THIN = 0.6, SEAM = 4, STALE = 6, DRIFT = 0.002;
/** Screen pixels a length of plate covers: the plate shader's `uvToFluid`, a pixel is 1 / (1.5 · size · zoom) of fluid uv. */
const PX = 1.5 * SIZE * ZOOM;
/** The app's film over a Macro Bead plate, read off one: thin dye is lifted five times, so the foot of a soft rim is lit. */
const FILM = { filmLevel: 0.36, filmGain: 5.35 };

/**
 * One plate: `what` laid at the camera's centre and settled, then drawn at
 * each of `edges` from a window made afresh (a frame at 1x drops the window,
 * the next step holds none, and the first step under the closeup's frame is
 * born whole with the frame's own Fine Edges). `stir` kicks a vortex for
 * STIR steps after each birth.
 */
const run = (what, edges, stir, film = {}) => page.evaluate(async ({ N, SIZE, CAM, SETTLE, STIR, OMEGA, DISC_R, BLOB_R, WIDE_R, WIDE_RIM, what, edges, stir }) => {
  const L = 192, R = 0.05;
  const lay = async () => {
    await lab.create(N);
    if (what === 'disc') lab.dyeDisc(0.5, 0.5, DISC_R, [0.5, 1.3, 0.3], 0.5);
    else if (what === 'blob') lab.dye(0.5, 0.5, BLOB_R, [1.2, 0.4, 0.2], 0.9);
    else if (what === 'slope') { // Dye that thickens steadily across the whole frame: there is no edge in it anywhere.
      const d = new Array(L * L * 4).fill(0);
      for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { const f = Math.max(0, Math.min(1, ((i + 0.5) / L - 0.5) / 0.4 + 0.5)) * 0.9, k = (j * L + i) * 4; d[k] = 1.2 * f; d[k + 1] = 0.4 * f; d[k + 2] = 0.2 * f; d[k + 3] = f; }
      lab.addDye(d);
    } else { // A body whose rim is a steady ramp WIDE_RIM across, wider than the far reach's nine cells: a pour's soft rim.
      const d = new Array(L * L * 4).fill(0);
      for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
        const f = Math.max(0, Math.min(1, (WIDE_R + WIDE_RIM / 2 - Math.hypot((i + 0.5) / L - 0.5, (j + 0.5) / L - 0.5)) / WIDE_RIM)) * 0.9;
        const k = (j * L + i) * 4; d[k] = 1.2 * f; d[k + 1] = 0.4 * f; d[k + 2] = 0.2 * f; d[k + 3] = f; }
      lab.addDye(d);
    }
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
    // Line 5: born with the dial, then stirred and drawn with it back at 0 (a frame hands the next steps its setting).
    const after = stir ? { ...s, macroEdge: 0 } : s;
    if (stir) { await lab.render(SIZE, after, CAM); for (let k = 0; k < STIR / 2; k++) { kick(); lab.flush(); await lab.step(2); } }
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
        a[g] += c * r * r; b[g] += c;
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
    frames.push(Array.from(new Uint8Array(await lab.render(SIZE, after, CAM))));
  }
  return { frames, keeps };
}, { N, SIZE, CAM: { ...CAM, ...film }, SETTLE, STIR, OMEGA, DISC_R, BLOB_R, WIDE_R, WIDE_RIM, what, edges, stir });

/** Line 8: the frame a camera jumps on to the disc, and the frame a step later, at each of `edges`. */
const cuts = (edges) => page.evaluate(async ({ N, SIZE, CAM, SETTLE, DISC_R, edges }) => {
  const shots = [];
  for (const edge of edges) {
    await lab.create(N);
    lab.dyeDisc(0.5, 0.5, DISC_R, [0.5, 1.3, 0.3], 0.5);
    lab.flush();
    await lab.step(SETTLE);
    const s = { macroMode: true, macroFine: 1, macroEdge: edge }, away = { ...CAM, cx: 0.15, cy: 0.2 };
    await lab.render(SIZE, s, away);
    await lab.step(1);
    await lab.render(SIZE, s, away);
    const first = Array.from(new Uint8Array(await lab.render(SIZE, s, CAM)));
    await lab.step(3); // three of the lab's short steps: the fine dye steps once in FINE_TICK, which is one of the app's
    const next = Array.from(new Uint8Array(await lab.render(SIZE, s, CAM)));
    // And from a shot too wide to have a window at all, which lets go of the one that was held.
    await lab.render(SIZE, s, { ...CAM, zoom: 1, macroAmount: 0 });
    await lab.step(3);
    await lab.render(SIZE, s, { ...CAM, zoom: 1, macroAmount: 0 });
    const loose = !(await lab.fine());
    const wide = Array.from(new Uint8Array(await lab.render(SIZE, s, CAM)));
    shots.push({ first, next, wide, loose });
  }
  return shots;
}, { N, SIZE, CAM, SETTLE, DISC_R, edges });

/**
 * Line 12: a stirred disc watched from one shot, then a cut to a shot that overlaps it; and the same plate watched
 * from across the dish before the same cut, so nothing of the last shot can be in it. The two frames, at each of `edges`.
 */
const overlaps = (edges) => page.evaluate(async ({ N, SIZE, CAM, SETTLE, STIR, OMEGA, DISC_R, edges }) => {
  const L = 192, R = 0.05, shots = [];
  const v = new Array(L * L * 4).fill(0);
  for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { const dx = (i + 0.5) / L - 0.53, dy = (j + 0.5) / L - 0.5, e = Math.exp(-(dx * dx + dy * dy) / (R * R)) * OMEGA; v[(j * L + i) * 4] = -dy * e; v[(j * L + i) * 4 + 1] = dx * e; }
  for (const edge of edges) {
    const s = { macroMode: true, macroFine: 1, macroEdge: edge }, frames = [];
    for (const from of [CAM, { ...CAM, cx: 0.15, cy: 0.2 }]) {
      await lab.create(N);
      lab.dyeDisc(0.5, 0.5, DISC_R, [0.5, 1.3, 0.3], 0.5);
      lab.flush();
      await lab.step(SETTLE);
      await lab.render(SIZE, s, from);
      for (let k = 0; k < STIR / 2; k++) { lab.addVel(v); lab.flush(); await lab.step(2); }
      await lab.render(SIZE, s, from);
      const to = { ...CAM, cx: 0.52, cy: 0.56 };
      await lab.render(SIZE, s, to);
      await lab.step(3);
      frames.push(Array.from(new Uint8Array(await lab.render(SIZE, s, to))));
    }
    shots.push(frames);
  }
  return shots;
}, { N, SIZE, CAM, SETTLE, STIR, OMEGA, DISC_R, edges });

/**
 * Line 13: a still disc under a held window, then its dye changed where it lies (`change`: what is added to each of its
 * four channels, a share of the thickness), and the same with the window made afresh after the change. The mean of the
 * disc's middle in each frame, and before the change, at each of `edges`.
 */
const stale = (change, edges) => page.evaluate(async ({ N, SIZE, CAM, SETTLE, WIDE_R, change, edges }) => {
  const L = 192, rgb = [0.5, 1.3, 0.3], A = 0.9, rows = [];
  const disc = (v) => { const d = new Array(L * L * 4).fill(0);
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { const f = Math.max(0, Math.min(1, (WIDE_R - Math.hypot((i + 0.5) / L - 0.5, (j + 0.5) / L - 0.5)) * L / 3)) * A; for (let c = 0; c < 4; c++) d[(j * L + i) * 4 + c] = f * v[c]; }
    return d; };
  const middle = (p) => { const m = [0, 0, 0]; let n = 0; for (let y = SIZE / 2 - 40; y < SIZE / 2 + 40; y++) for (let x = SIZE / 2 - 40; x < SIZE / 2 + 40; x++) { for (let c = 0; c < 3; c++) m[c] += p[(y * SIZE + x) * 4 + c]; n++; } return m.map((v) => v / n); };
  for (const edge of edges) {
    const s = { macroMode: true, macroFine: 1, macroEdge: edge }, away = { ...CAM, cx: 0.15, cy: 0.2 }, row = [];
    for (const from of [CAM, away]) {
      await lab.create(N);
      lab.addDye(disc([...rgb, 1])); lab.flush(); await lab.step(SETTLE);
      await lab.render(SIZE, s, from); await lab.step(6);
      if (from === CAM) row.push(middle(new Uint8Array(await lab.render(SIZE, s, CAM))));
      lab.addDye(disc(change)); lab.flush(); await lab.step(6);
      await lab.render(SIZE, s, CAM); await lab.step(3);
      row.push(middle(new Uint8Array(await lab.render(SIZE, s, CAM))));
    }
    rows.push(row);
  }
  return rows;
}, { N, SIZE, CAM, SETTLE, WIDE_R, change, edges });

/**
 * Line 14: a body of one dye moved through another with no flow under it: `hops` hops of a grid cell each, two steps
 * between, the first disc's dye put back to the ground's and the next one's put in. The frame under the held window
 * beside the same plate under one made at the end, at each of `edges`: the share of the frame more than 32 of 255 off.
 */
const drift = (hops, edges) => page.evaluate(async ({ N, SIZE, CAM, SETTLE, hops, edges }) => {
  const L = 192, ground = [0.9, 0.25, 0.1], body = [0.15, 0.5, 1.2], A = 0.7, R = 0.055, rows = [];
  const cover = (x) => { const d = new Float32Array(L * L); for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) d[j * L + i] = Math.max(0, Math.min(1, (R - Math.hypot((i + 0.5) / L - x, (j + 0.5) / L - 0.5)) * L / 3)); return d; };
  const dye = (f) => { const d = new Array(L * L * 4).fill(0); for (let k = 0; k < L * L; k++) for (let c = 0; c < 3; c++) d[k * 4 + c] = f(k) * (body[c] - ground[c]) * A; return d; };
  for (const edge of edges) {
    const s = { macroMode: true, macroFine: 1, macroEdge: edge }, away = { ...CAM, cx: 0.15, cy: 0.2 }, shots = [];
    for (const from of [CAM, away]) {
      const x = (h) => 0.5 + (h - hops / 2) / N;
      await lab.create(N);
      lab.addDye(new Array(L * L * 4).fill(0).map((_, k) => (k % 4 === 3 ? 1 : ground[k % 4]) * A));
      let now = cover(x(0));
      lab.addDye(dye((k) => now[k])); lab.flush(); await lab.step(SETTLE);
      await lab.render(SIZE, s, from); await lab.step(6);
      for (let h = 1; h <= hops; h++) { const next = cover(x(h)), was = now; lab.addDye(dye((k) => next[k] - was[k])); lab.flush(); now = next; await lab.step(2); }
      await lab.render(SIZE, s, CAM); await lab.step(1);
      shots.push(new Uint8Array(await lab.render(SIZE, s, CAM)));
    }
    let off = 0, most = 0;
    for (let k = 0; k < SIZE * SIZE; k++) { let d = 0; for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(shots[0][k * 4 + c] - shots[1][k * 4 + c])); if (d > 32) off++; if (d > most) most = d; }
    rows.push({ off: off / (SIZE * SIZE), most });
  }
  return rows;
}, { N, SIZE, CAM, SETTLE, hops, edges });

/** Line 9: a plate of soft discs, each its own dye ([x, y, radius, rim, rgb, thickness]), drawn at each of `edges`. */
const POOLS = {
  two: [[0.46, 0.5, 0.05, 0.03, [1.3, 0.2, 0.3], 0.6], [0.54, 0.5, 0.05, 0.03, [0.2, 0.5, 1.4], 0.6]],
  four: [[0.44, 0.46, 0.04, 0.04, [1.3, 0.2, 0.3], 0.7], [0.52, 0.45, 0.045, 0.03, [0.15, 0.5, 1.4], 0.6], [0.56, 0.54, 0.05, 0.05, [0.3, 1.2, 0.3], 0.8], [0.47, 0.56, 0.03, 0.02, [1.0, 0.9, 0.1], 0.5]],
};
const POOL_SIZE = 512;
const pools = (discs, edges) => page.evaluate(async ({ N, S, CAM, discs, edges }) => {
  const L = 192, frames = [];
  for (const edge of edges) {
    await lab.create(N);
    const d = new Array(L * L * 4).fill(0);
    for (const [x, y, r, rim, rgb, a] of discs) for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
      const f = Math.max(0, Math.min(1, (r + rim / 2 - Math.hypot((i + 0.5) / L - x, (j + 0.5) / L - y)) / rim)) * a, k = (j * L + i) * 4;
      for (let c = 0; c < 3; c++) d[k + c] += rgb[c] * f;
      d[k + 3] += f;
    }
    lab.addDye(d);
    lab.flush();
    await lab.step(10);
    const s = { macroMode: true, macroFine: 1, macroEdge: edge };
    await lab.render(S, s, { zoom: 1, macroAmount: 1, cx: 0.5, cy: 0.5 });
    await lab.step(1);
    await lab.render(S, s, CAM);
    await lab.step(1);
    frames.push(Array.from(new Uint8Array(await lab.render(S, s, CAM))));
  }
  return frames;
}, { N, S: POOL_SIZE, CAM, discs, edges });
/** A frame's mean light and chroma, and the share of it whose colour `base` does not hold within NEAR pixels. */
const colours = (p, base) => {
  const S = POOL_SIZE;
  let light = 0, chroma = 0, off = 0, n = 0;
  for (let i = 0; i < p.length; i += 4) { light += 0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2]; chroma += Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]); }
  const NEAR = Math.ceil(EDGE_REACH * 1.5 * S * ZOOM);
  for (let y = NEAR; y < S - NEAR; y += 4) for (let x = NEAR; x < S - NEAR; x += 4) {
    const i = (y * S + x) * 4;
    let best = Infinity;
    for (let v = -NEAR; v <= NEAR; v += 2) for (let u = -NEAR; u <= NEAR; u += 2) { const k = ((y + v) * S + x + u) * 4; best = Math.min(best, (p[i] - base[k]) ** 2 + (p[i + 1] - base[k + 1]) ** 2 + (p[i + 2] - base[k + 2]) ** 2); }
    if (best > OFF * OFF) off++;
    n++;
  }
  return { light: light / (S * S), chroma: chroma / (S * S), off: off / n };
};

const W = SIZE, P = W * W;
const lum = (p) => { const L = new Float32Array(P); for (let i = 0; i < P; i++) L[i] = (0.2126 * p[4 * i] + 0.7152 * p[4 * i + 1] + 0.0722 * p[4 * i + 2]) / 255; return L; };
const at = (L, x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  return (L[j * W + i] * (1 - fx) + L[j * W + i + 1] * fx) * (1 - fy) + (L[(j + 1) * W + i] * (1 - fx) + L[(j + 1) * W + i + 1] * fx) * fy; };
/**
 * Along rays from the frame's centre across a rim near `r0` pixels out: the
 * median 10-to-50 width (and the 10-to-90, to print), the half-way radius's
 * mean and its spread about its running mean. A ray with no rim to cross is not a width of
 * 0: it throws, so a blank frame cannot pass as a thin smooth edge.
 */
const rim = (L, r0 = DISC_R * PX, span = 40) => {
  const RAYS = 360, widths = [], wholes = [], halves = [], C = (W - 1) / 2;
  for (let k = 0; k < RAYS; k++) {
    const th = 2 * Math.PI * k / RAYS, c = Math.cos(th), s = Math.sin(th);
    const v = []; for (let r = r0 - span; r <= r0 + span; r += 0.25) v.push(at(L, C + r * c, C + r * s));
    const top = v.slice(0, 20).reduce((a, b) => a + b, 0) / 20, bot = v.slice(-20).reduce((a, b) => a + b, 0) / 20;
    if (!(top - bot > 0.05)) throw new Error(`fineedge: ray ${k} finds no rim (${top.toFixed(3)} inside, ${bot.toFixed(3)} outside)`);
    const cross = (lv) => { const t = bot + (top - bot) * lv; const i = v.findIndex((x) => x < t); if (i < 0) throw new Error(`fineedge: ray ${k} never falls to ${lv} of the rim`); return i * 0.25; };
    widths.push(cross(0.1) - cross(0.5)); wholes.push(cross(0.1) - cross(0.9)); halves.push(cross(0.5));
  }
  const sorted = [...widths].sort((a, b) => a - b), whole = [...wholes].sort((a, b) => a - b)[RAYS >> 1];
  let sq = 0;
  for (let k = 0; k < RAYS; k++) { let m = 0; for (let q = -(TREND >> 1); q <= TREND >> 1; q++) m += halves[(k + q + RAYS) % RAYS]; sq += (halves[k] - m / TREND) ** 2; }
  return { width: sorted[RAYS >> 1], whole, rough: Math.sqrt(sq / RAYS), radius: r0 - span + halves.reduce((a, b) => a + b, 0) / RAYS };
};
/** The mean gradient over the steepest hundredth of the frame. */
const steep = (L) => { const g = [];
  for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; g.push(Math.hypot(L[i + 1] - L[i - 1], L[i + W] - L[i - W]) / 2); }
  g.sort((a, b) => b - a); const n = Math.floor(g.length / 100); let s = 0; for (let i = 0; i < n; i++) s += g[i]; return s / n; };

const { page, close } = await openLab();
try {
  const disc = await run('disc', [0, 0.5, 1, null], false);
  const blob = await run('blob', [0, 0.5, 1], false);
  const wide = await run('wide', [0, 1], false);
  const slope = await run('slope', [0, 0.5, 1], false);
  const soft = await run('wide', [0, 0.5, 1], false, FILM);
  const stirred = await run('disc', [0, 1], true);
  if (out) {
    fs.mkdirSync(out, { recursive: true });
    for (const [tag, r] of [['disc', disc], ['blob', blob], ['wide', wide], ['stirred', stirred]]) {
      for (const [k, f] of r.frames.entries()) {
        const b64 = await page.evaluate(async ({ f, W }) => {
          const c = new OffscreenCanvas(W, W); c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(f), W, W), 0, 0);
          const a = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); let s = ''; for (const x of a) s += String.fromCharCode(x); return btoa(s);
        }, { f, W });
        fs.writeFileSync(path.join(out, `fineedge-${tag}-${(tag === 'disc' ? ['edge0', 'half', 'edge1', 'leftout'] : tag === 'blob' ? ['edge0', 'half', 'edge1'] : ['edge0', 'edge1'])[k]}.png`), Buffer.from(b64, 'base64'));
      }
    }
  }
  const held = disc.keeps.every((k) => k.held) && blob.keeps.every((k) => k.held) && wide.keeps.every((k) => k.held) && stirred.keeps.every((k) => k.held);
  const r0 = rim(lum(disc.frames[0])), rh = rim(lum(disc.frames[1])), r1 = rim(lum(disc.frames[2]));
  check(`1. an edge is drawn thin: the rim's 10-to-50 width at a half and at 1 is at most ${THIN} of at 0`, held && rh.width <= THIN * r0.width && r1.width <= THIN * r0.width && r0.width > 1
    && Math.abs(rh.radius - r0.radius) <= PLACE && Math.abs(r1.radius - r0.radius) <= PLACE,
    `${r0.width.toFixed(2)} px at 0, ${rh.width.toFixed(2)} px at a half (${(rh.width / r0.width).toFixed(2)} of it), ${r1.width.toFixed(2)} px at 1 (${(r1.width / r0.width).toFixed(2)}); 10-to-90: ${r0.whole.toFixed(2)}, ${rh.whole.toFixed(2)}, ${r1.whole.toFixed(2)} px; the half-way radius ${r0.radius.toFixed(2)}, ${rh.radius.toFixed(2)}, ${r1.radius.toFixed(2)} px (bar: within ${PLACE})${held ? '' : '; the solver held no fine detail'}`);
  check(`2. and no teeth: the half-way radius's spread at a half and at 1 is no more than at 0 plus ${TEETH} px`, held && rh.rough <= r0.rough + TEETH && r1.rough <= r0.rough + TEETH,
    `${r0.rough.toFixed(2)} px at 0, ${rh.rough.toFixed(2)} px at a half, ${r1.rough.toFixed(2)} px at 1`);

  const b0 = blob.frames[0], C = (W - 1) / 2;
  /** The mean change between two frames over a ring of a blob, whole and in each of SECTORS sectors round it. */
  const ring = (a, b, from, to) => { const sum = new Float64Array(SECTORS), n = new Float64Array(SECTORS), rin = (from * PX) ** 2, rout = (to * PX) ** 2;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = (x - C) ** 2 + (y - C) ** 2; if (d < rin || d > rout) continue;
      let w = 0; for (let c = 0; c < 3; c++) w = Math.max(w, Math.abs(a[(y * W + x) * 4 + c] - b[(y * W + x) * 4 + c]));
      const q = Math.min(SECTORS - 1, Math.floor((Math.atan2(y - C, x - C) / (2 * Math.PI) + 0.5) * SECTORS));
      sum[q] += w; n[q]++; }
    const per = Array.from(sum, (v, q) => v / n[q]);
    return { mean: sum.reduce((p, v) => p + v, 0) / n.reduce((p, v) => p + v, 0), least: Math.min(...per), most: Math.max(...per) }; };
  const ringH = ring(b0, blob.frames[1], 0.7 * BLOB_R, 0.9 * BLOB_R).mean, ring1 = ring(b0, blob.frames[2], 0.7 * BLOB_R, 0.9 * BLOB_R).mean;
  const lit = lum(b0)[(W / 2) * W + W / 2];
  const round = ring(wide.frames[0], wide.frames[1], WIDE_R - WIDE_RIM * 0.75, WIDE_R + WIDE_RIM * 0.75);
  const flat = [1, 2].map((k) => ring(slope.frames[0], slope.frames[k], 0, 0.05).mean), slopeLit = lum(slope.frames[0]), climbs = at(slopeLit, C + 150 * Math.cos(CAM.rotation), C - 150 * Math.sin(CAM.rotation)) - at(slopeLit, C - 150 * Math.cos(CAM.rotation), C + 150 * Math.sin(CAM.rotation));
  check(`3. a soft rim is outlined and by degrees, and a slope is not: a soft blob's rim changes by at least ${GRADED} of 255 at a half, at least ${RIM} at 1 and more than at a half, on its least side a wide rim changes at least ${ROUND} of what it does on its most, and dye that thickens steadily changes by at most ${SLOPE}`,
    held && lit > 0.1 && ringH >= GRADED && ring1 >= RIM && ring1 > ringH && round.most > 5 && round.least >= ROUND * round.most && Math.abs(climbs) > 0.02 && flat.every((v) => v <= SLOPE),
    `mean change ${ringH.toFixed(1)} of 255 at a half, ${ring1.toFixed(1)} at 1 (the blob's middle is lit ${lit.toFixed(2)}); the wide rim at 1 changes by ${round.least.toFixed(1)} to ${round.most.toFixed(1)} of 255 by sector (${(round.least / round.most).toFixed(2)}); the slope by ${flat.map((v) => v.toFixed(1)).join(' and ')} (its light climbs ${climbs.toFixed(2)} over 300 px)`);

  const kh = disc.keeps[1], k1 = disc.keeps[2];
  check(`4. it moves no dye further than the blur had: over three cells each way, the median within ${KEEP * 100}% of the grid's thickness and nine in ten within ${KEEP90 * 100}%`,
    kh.held && k1.held && k1.cells > 50 && kh.p50 <= KEEP && kh.p90 <= KEEP90 && k1.p50 <= KEEP && k1.p90 <= KEEP90,
    `at a half: median ${kh.p50.toFixed(3)}, nine in ten under ${kh.p90.toFixed(3)}; at 1: ${k1.p50.toFixed(3)} and ${k1.p90.toFixed(3)}, of ${k1.cells} neighbourhoods (at 0: ${disc.keeps[0].p50.toFixed(3)} and ${disc.keeps[0].p90.toFixed(3)})`);

  const s0 = steep(lum(stirred.frames[0])), s1 = steep(lum(stirred.frames[1]));
  check(`5. carried, not redrawn: after ${STIR} stirred steps the steepest hundredth of the frame is at least ${CARRIED} times as steep born at 1 as born at 0`, held && s1 >= CARRIED * s0,
    `${s0.toFixed(4)} at 0, ${s1.toFixed(4)} at 1 (${(s1 / s0).toFixed(2)} times)`);

  let differ = 0, moved = 0;
  for (let i = 0; i < disc.frames[0].length; i++) { if (disc.frames[0][i] !== disc.frames[3][i]) differ++; if (disc.frames[0][i] !== disc.frames[2][i]) moved++; }
  check('6. left at 0 it is not there: the frame with Fine Edges left out is the same bytes as at 0, the frame at 1 is not, and the app starts at 0', held && differ === 0 && moved > 1000 && DEFAULT_SETTINGS.macroEdge === 0,
    `${differ} bytes differ left out, ${moved} at 1; the default setting is ${DEFAULT_SETTINGS.macroEdge}`);
  const reach = (dial, grid) => { const d = edgeDial(dial, grid); return d.reach * d.block / grid; };
  const grids = [128, 256, 384, 512, 1024], half = grids.map((g) => reach(0.5, g)), whole = grids.map((g) => reach(1, g)), maps = grids.map((g) => edgeDial(1, g).map);
  const near1 = (x, k) => Math.abs(x - EDGE_REACH) <= 0.5 / maps[k] + 1e-9, share = [0, 0.25, 0.5, 1].map((d) => edgeDial(d, 512).edge);
  check('7. the reach is a length on the plate: the same on 128, 256, 384, 512 and 1024 cells to half a map cell and the same all along the dial, which sets how much of the way the dye is moved, the maps never over EDGE_MAP across',
    half.every(near1) && whole.every(near1) && share.join() === '0,0.25,0.5,1' && maps.every((m) => m <= EDGE_MAP),
    `at a half ${half.map((x) => x.toFixed(5)).join(', ')} of the plate, at 1 ${whole.map((x) => x.toFixed(5)).join(', ')} (bar ${EDGE_REACH.toFixed(5)}); the share at 0, a quarter, a half and 1: ${share.join(', ')}; maps ${maps.join(', ')} cells (bar ${EDGE_MAP})`);

  const [cut0, cutH, cut1] = (await cuts([0, 0.5, 1])).map((c) => ({ first: rim(lum(c.first)).width, next: rim(lum(c.next)).width, wide: rim(lum(c.wide)).width, loose: c.loose }));
  check(`8. a camera cut is drawn sharp on its first frame: at a half and at 1 the rim's 10-to-50 width there is within ${FIRST} px of the next frame's, from a shot elsewhere and from one too wide for a window`,
    [cutH, cut1].every((c) => c.next <= THIN * cut0.next && c.loose && Math.abs(c.first - c.next) <= FIRST && Math.abs(c.wide - c.next) <= FIRST),
    `${[['0', cut0], ['a half', cutH], ['1', cut1]].map(([n, c]) => `at ${n} ${c.first.toFixed(2)} then ${c.next.toFixed(2)} px, ${c.wide.toFixed(2)} from the wide shot`).join(', ')}`);

  const said = [];
  let together = true;
  for (const [name, discs] of Object.entries(POOLS)) {
    const f = await pools(discs, [0, 0.5, 1]);
    const [at0, half, one] = f.map((p) => colours(p, f[0]));
    for (const c of [half, one]) together &&= at0.light > 10 && at0.chroma > 10 && c.off <= FRINGE && c.light <= at0.light * (1 + BRIGHTER) && c.light >= at0.light * (1 - DIMMER) && Math.abs(c.chroma / at0.chroma - 1) <= CHROMA;
    let moved = 0;
    for (let i = 0; i < f[0].length; i++) if (Math.abs(f[0][i] - f[2][i]) > 24) moved++;
    together &&= moved > 5000; // the dial did something here, or "no new colour" is true of a picture left alone
    said.push(`${name} dyes: light ${[at0, half, one].map((c) => c.light.toFixed(1)).join(', ')}, chroma ${[at0, half, one].map((c) => c.chroma.toFixed(1)).join(', ')}, a colour not there at 0 over ${(half.off * 100).toFixed(2)}% and ${(one.off * 100).toFixed(2)}%, ${moved} bytes moved by over 24`);
  }
  check(`9. dyes that touch are moved together: at a half and at 1 at most ${FRINGE * 100}% of the picture is a colour the picture at 0 does not hold within the reach, its light is at most ${BRIGHTER * 100}% up and ${DIMMER * 100}% down, and its chroma within ${CHROMA * 100}%`, together, said.join('; '));
  const sizes = [[2560, 1440], [1920, 1080], [3024, 1964], [1280, 720]].map(([w, h]) => { const seen = new Set(); let none = 0;
    for (let k = 0; k < 2000; k++) { const win = closeupWindowOf({ cx: 0.5, cy: 0.5, zoom: 2 + k * 0.00311 }, 1, 0.3, w, h, 512, { macroEdge: 1 }); if (win) seen.add(`${win.texX}x${win.texY}`); else none++; }
    return { screen: `${w}x${h}`, seen: [...seen], none }; });
  check('11. with the dial up the window keeps its size whatever the zoom: one texture size at each of four screens, over two thousand zooms', sizes.every((q) => q.seen.length === 1 && q.none === 0), sizes.map((q) => `${q.screen}: ${q.seen.join(' and ')}`).join('; '));

  const seams = (await overlaps([0.5, 1])).map(([near, far]) => { let most = 0, lit = 0; for (let i = 0; i < near.length; i++) { if (i % 4 === 3) continue; most = Math.max(most, Math.abs(near[i] - far[i])); lit = Math.max(lit, far[i]); } return { most, lit }; });
  check(`12. a cut leaves nothing of the last shot behind: cut to from a shot it overlaps and from one across the dish, a stirred plate's frame differs by at most ${SEAM} of 255 anywhere, with the dial at a half and at 1`, seams.every((q) => q.lit > 60 && q.most <= SEAM), `at most ${seams.map((q) => q.most).join(' and ')} (the brightest is ${seams.map((q) => q.lit).join(' and ')})`);

  const told = [];
  let fresh = true;
  for (const [name, change] of [['another colour', [0.8, -1.1, 0.5, 0]], ['nearly gone', [-0.47, -1.22, -0.28, -0.94]]]) {
    const rows = await stale(change, [0.5, 1]), gap = (a, b) => Math.max(...a.map((v, c) => Math.abs(v - b[c])));
    for (const [before, held, anew] of rows) fresh &&= gap(before, anew) > 40 && gap(held, anew) <= STALE;
    told.push(`${name}: ${rows.map(([before, held, anew]) => `${gap(held, anew).toFixed(1)} (the change itself ${gap(before, anew).toFixed(0)})`).join(' and ')}`);
  }
  check(`13. dye that changes where it lies is drawn as it is now: a still disc turned another colour, and one thinned to a trace, under a held window, is within ${STALE} of 255 of the same under a new one, at a half and at 1`, fresh, told.join('; '));

  const drifted = await drift(24, [0.5, 1]);
  check(`14. a body that moves with no flow under it is drawn where it is: carried 24 cells through another dye under a held window, at most ${DRIFT * 100}% of the frame is over 32 of 255 off the same under a new one, at a half and at 1`, drifted.every((r) => r.off <= DRIFT), drifted.map((r) => `${(100 * r.off).toFixed(2)}% (most ${r.most})`).join(' and '));

  const [w0, wh, w1] = soft.frames.map((f) => rim(lum(f), WIDE_R * PX, 110));
  check(`10. a poured body's soft rim is drawn thin on the app's film: its 10-to-90 width at 1 is at most ${SOFT_THIN} of at 0, and a half lies between`,
    soft.keeps.every((k) => k.held) && w0.whole > 5 && w1.whole <= SOFT_THIN * w0.whole && wh.whole < w0.whole && wh.whole >= w1.whole,
    `${w0.whole.toFixed(1)} px at 0, ${wh.whole.toFixed(1)} at a half (${(wh.whole / w0.whole).toFixed(2)} of it), ${w1.whole.toFixed(1)} at 1 (${(w1.whole / w0.whole).toFixed(2)})`);
} finally {
  await close();
}
const failed = checks.filter((c) => !c.ok).length;
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
