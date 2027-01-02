#!/usr/bin/env node
/**
 * Whether a still poured as dye lays each cell the picture's share of it (PLAN 37x-12l, 37x-12m, 37x-12n).
 *
 *   npm run pouredge
 *   npm run pouredge -- --owed=edge,fine,own      (while they are not built)
 *
 * What was reported. A logo poured on the show's dish (Logo Reveal, a picture dropped on the plate)
 * has saw-toothed edges once the dish has turned, and a picture with more detail than the grid has
 * cells comes out speckled or flat. The dish turns in nearly every look, so nearly every logo is
 * poured on a turned one.
 *
 * Why. `pourPictureCpu` (src/lib/videoFlow.ts) asks each cell where it stands on the screen and takes
 * the ONE picture pixel under that point. A cell is not a point. It is a small square of the dish, and
 * the dye a dropper leaves in it is the picture's ink over that whole square: half of it under a
 * straight edge that crosses its middle, the mean of whatever finer pattern falls inside it. One
 * pixel per cell makes every cell all ink or none, which on a turned grid is a staircase along
 * every edge, and makes a fine pattern whichever of its pixels the corner happens to land on.
 *
 * What is held, on the app's own function with a solver that only writes down what it is handed:
 *
 *   `edge`  A picture whose left half is white and right half clear, four pixels to a cell, poured
 *           on a dish turned 20, 34 and 57 degrees. Each cell near the edge should carry the share
 *           of its square that lies on the white side. That share is worked out here from the
 *           geometry alone (a unit square at the dish's turn, cut by a straight line), not borrowed
 *           from the app. The square stands about the cell's middle, where the app has always put
 *           the picture: a cell belongs to the box when its middle does. Bar: rms miss of at most
 *           0.03 of a full cell over the cells within a cell and a half of the edge. One pixel per
 *           cell reads 0.33; two by two points of the square 0.046 to 0.049; four by four 0.015.
 *
 *   `fine`  A picture of one-pixel stripes in two inks, four pixels to a cell and sixteen (a phone's
 *           photograph of a logo is that fine), each on a dish at rest and on one turned 34 degrees.
 *           Every cell holds as many stripes of one ink as of the other whichever way it lies, so
 *           every cell should carry the mean of the two pours, in the colour the two make mixed:
 *           each ink's colour weighed by how much of it was poured. (The mean of the pours, not the
 *           pour of the mean colour: dye adds, and the pour is not a straight line in brightness.)
 *           Bar: rms miss of at most 0.08 of the mean pour, and every channel of the colour within
 *           0.06. One pixel per cell reads 0.365: at rest every cell lands on the same ink and the
 *           whole picture pours that one. Sixteen pixels to a cell is there so that a fixed handful
 *           of points will not do: four by four of them read 0.333 on it at rest.
 *
 *   `own`   A picture with exactly one pixel to a cell, on a dish at rest: each cell should pour its
 *           own pixel, number for number, in all three channels. It does not quite. The cell's pixel
 *           is found by dividing and multiplying back, `floor(((x - gx0) / gw) * w)`, and
 *           (k / 158) * 158 comes out a hair under k for 8 of the 158 columns and 10 of the 98 rows,
 *           so those columns and rows pour their neighbour's pixel: a doubled line of the picture,
 *           and the next one dropped. A pour that reads a cell's whole square does not have the
 *           fault. No bar: every cell.
 *
 *   `box`   (37x-12e-l) A poured still is laid twice: as dye here, and as the sharp picture drawn
 *           over the dye, whose box `seedPourImage` (src/lib/pourMapBridge.ts) works out. They are
 *           one picture, so one box. Today the dye goes into the same 0.62 by 0.38 of the grid
 *           whatever the picture's shape, and the sharp picture keeps its shape inside 0.62 by 0.56:
 *           a square logo's dye is 1.6 times as wide as it is high under a square picture. Held for
 *           pictures of four shapes: every edge of the dye's box within a cell of the sharp one's.
 *
 *   `logobox` (37x-12e-l) The same for Logo Reveal: the pad and inks `logoRevealInks` lays against
 *           the box `seedPourLogo` gives the sharp mark. They agree for a wide wordmark and part for
 *           a square or a tall logo.
 *
 * The other lines here pour pictures shaped as today's box (158 by 98), so a pour that follows the
 * picture's shape lays them where they lie today and they do not move.
 *
 * Round them, true today and to stay true: a flat picture on a dish at rest fills the box and only
 * the box with one pixel's pour in its colour; a clear picture pours nothing; and a turned pour
 * lays the same dye in all as a level one, within two percent.
 *
 * The controls are this file's own pours through the same lines. The old rule written out here
 * (one pixel per cell) must fail all three, or the lines read nothing. A pour that takes the
 * picture's mean over each cell's turned square (sixteen by sixteen points of it) must pass them,
 * or the bars cannot be met. And three nearly-right pours must each be stopped: two by two points
 * (by `edge`), four by four (by `fine` at sixteen pixels to a cell), and a square about the cell's
 * corner in place of its middle (by `edge` and `own`).
 *
 * What the lines cannot tell: a square that turns with the dish from one that stays level with the
 * screen. The two differ by about 0.02 of a cell at the edge, which is what four by four points
 * cost as well, and under what an eye sees. The cell does turn, so the pour should; it is asked
 * for in words, not held by a bar that would have to be drawn inside the harness's own error.
 *
 * `--owed=…` prints a line that is still red without failing the run, and fails it once that line
 * passes, so it comes out with the fix. A line is owed only for today's miss: every cell all of one
 * pixel's pour (`edge`, `fine`), every wrong cell its left or upper neighbour's pixel (`own`).
 */
import { pourPictureCpu } from '../src/lib/videoFlow.ts';
import { seedPourImage, seedPourLogo, readPourMapState, clearPourMap } from '../src/lib/pourMapBridge.ts';
import { logoRevealInks } from '../src/lib/logoReveal.ts';

const IDS = ['edge', 'fine', 'own', 'box', 'logobox'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for (every cell one pixel's pour, or its neighbour's)`);
  waiting++; console.log(` owed ${name} — ${detail}`);
};

// ── The grid, the box a picture is poured into, and a solver that writes down what it gets ──

const S = 256;
/* The box, as the app's comment gives it: x 0.19 to 0.81 of the grid, y 0.31 to 0.69. */
const GX0 = Math.round(S * 0.19), GX1 = Math.round(S * 0.81), GY0 = Math.round(S * 0.31), GY1 = Math.round(S * 0.69);
const GW = GX1 - GX0, GH = GY1 - GY0, MID = S / 2 - 0.5;
const PER = 4; // picture pixels to a cell, each way

/** A plate that keeps what was poured: the amount, and the amount times each colour. */
const plate = () => {
  const amt = new Float32Array(S * S), col = new Float32Array(S * S * 3);
  return {
    amt, col,
    addDensity(x, y, a, r = 1, g = 1, b = 1) { const i = y * S + x; amt[i] += a; col[i * 3] += a * r; col[i * 3 + 1] += a * g; col[i * 3 + 2] += a * b; },
    addVelocity() {},
  };
};
const picture = (w, h, rgba) => {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(rgba(x, y), (y * w + x) * 4);
  return { width: w, height: h, data };
};
/** The amount one pixel pours, as the app has always had it. */
const pixelPour = (r, g, b, a) => (0.5 + (r * 0.3 + g * 0.59 + b * 0.11) * 1.5) * a;

/** Where a cell stands on the screen, in cells: the turn the plate is drawn with. */
const onScreen = (gx, gy, angle) => {
  const ca = Math.cos(angle), sa = Math.sin(angle), fx = gx - MID, fy = gy - MID;
  return [ca * fx - sa * fy + MID, sa * fx + ca * fy + MID];
};

// ── This file's two pours, for the controls ──

/** The old rule: the one pixel under the cell's corner. */
function pourOnePixel(target, img, angle) {
  const { width: w, height: h, data: d } = img;
  for (let gy = 0; gy < S; gy++) for (let gx = 0; gx < S; gx++) {
    const [x, y] = onScreen(gx, gy, angle);
    if (x < GX0 - 0.5 || x >= GX1 - 0.5 || y < GY0 - 0.5 || y >= GY1 - 0.5) continue;
    const px = Math.max(0, Math.floor(((x - GX0) / GW) * w)), py = Math.max(0, Math.floor(((y - GY0) / GH) * h));
    const i = (py * w + px) * 4, a = d[i + 3] / 255;
    if (a < 0.05) continue;
    target.addDensity(gx, gy, pixelPour(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, a), d[i] / 255, d[i + 1] / 255, d[i + 2] / 255);
  }
}
/**
 * The picture's mean over each cell's square, read at N by N points of it. `turned`: the square turns
 * with the dish, as a cell does. `middle`: the square stands about the cell's middle (half a cell on
 * from the point the old rule reads), so one pixel to a cell is each cell's own pixel.
 */
const pourSquare = (N, turned = true, middle = true) => (target, img, angle) => {
  const { width: w, height: h, data: d } = img;
  const ca = turned ? Math.cos(angle) : 1, sa = turned ? Math.sin(angle) : 0, c = middle ? 0.5 : 0;
  for (let gy = 0; gy < S; gy++) for (let gx = 0; gx < S; gx++) {
    const [x, y] = onScreen(gx, gy, angle);
    if (x < GX0 - 2 || x >= GX1 + 2 || y < GY0 - 2 || y >= GY1 + 2) continue;
    let A = 0, R = 0, G = 0, B = 0;
    for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) {
      const u = (k + 0.5) / N - 0.5, v = (j + 0.5) / N - 0.5;
      const sx = x + c + ca * u - sa * v, sy = y + c + sa * u + ca * v;
      const px = Math.floor(((sx - GX0) / GW) * w), py = Math.floor(((sy - GY0) / GH) * h);
      if (px < 0 || py < 0 || px >= w || py >= h) continue;
      const i = (py * w + px) * 4, a = d[i + 3] / 255;
      const p = pixelPour(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, a);
      A += p; R += p * d[i] / 255; G += p * d[i + 1] / 255; B += p * d[i + 2] / 255;
    }
    if (A / (N * N) < 0.02) continue;
    target.addDensity(gx, gy, A / (N * N), R / A, G / A, B / A);
  }
};
const pourMean = pourSquare(16);
const APP = (target, img, angle) => pourPictureCpu(target, img, S, angle);

// ── `edge`: the share of a turned square on one side of a straight line ──

/**
 * A unit square turned by `angle`, its middle a distance `t` inside the line (cells; negative is
 * outside): the share of it inside. From the geometry: a fine raster of the square, counted.
 */
const shareTable = (angle) => {
  const ca = Math.cos(angle), sa = Math.sin(angle), N = 200, offs = new Float32Array(N * N);
  let n = 0;
  for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) offs[n++] = ca * ((k + 0.5) / N - 0.5) - sa * ((j + 0.5) / N - 0.5);
  offs.sort();
  // share(t) = the part of the square whose offset along the line's normal is under t.
  return (t) => { let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; if (offs[m] < t) lo = m + 1; else hi = m; } return lo / n; };
};

const EDGE_X = GX0 + GW / 2; // where the picture's middle column stands on the screen
const halfWhite = picture(GW * PER, GH * PER, (x) => (x < (GW * PER) / 2 ? [255, 255, 255, 255] : [0, 0, 0, 0]));
const FULL = pixelPour(1, 1, 1, 1);

function readEdge(pour, angle) {
  const p = plate();
  pour(p, halfWhite, angle);
  const share = shareTable(angle);
  // The cells near the edge and well inside the box's top and bottom. A cell's middle stands half a
  // cell on from the point `onScreen` gives: that is where the app has always put the picture (a
  // cell belongs to the box when its middle does, and `own` below holds it to the pixel).
  let e = 0, n = 0, partial = 0;
  for (let gy = 0; gy < S; gy++) for (let gx = 0; gx < S; gx++) {
    const [x, y] = onScreen(gx, gy, angle);
    const t = EDGE_X - (x + 0.5);
    if (Math.abs(t) > 1.5 || y < GY0 + 4 || y > GY1 - 5) continue;
    const got = p.amt[gy * S + gx] / FULL, miss = got - share(t);
    e += miss * miss; n++;
    if (got > 0.02 && got < 0.98) partial++;
  }
  return { rms: Math.sqrt(e / Math.max(1, n)), n, partial };
}

const TURNS = [0.35, 0.6, 1.0];
const EDGE_BAR = 0.03;
const edgeOf = (pour) => TURNS.map((a) => readEdge(pour, a));
const sayEdge = (rs) => rs.map((r, i) => `${Math.round(TURNS[i] * 180 / Math.PI)}°: rms ${r.rms.toFixed(3)} over ${r.n} cells, ${r.partial} part-filled`).join('; ');
const edgeOk = (rs) => rs.every((r) => r.n > 100 && r.rms <= EDGE_BAR);

// ── `fine`: stripes finer than the grid ──

const INK_A = [255, 200, 40], INK_B = [20, 40, 160];
const stripesAt = (per) => picture(GW * per, GH * per, (x) => (x % 2 === 0 ? [...INK_A, 255] : [...INK_B, 255]));
const POUR_A = pixelPour(INK_A[0] / 255, INK_A[1] / 255, INK_A[2] / 255, 1), POUR_B = pixelPour(INK_B[0] / 255, INK_B[1] / 255, INK_B[2] / 255, 1);
const MEAN = (POUR_A + POUR_B) / 2;
/** The colour two dyes make mixed: each ink's colour weighed by how much of it was poured. */
const MIXED = [0, 1, 2].map((c) => (POUR_A * INK_A[c] + POUR_B * INK_B[c]) / 255 / (POUR_A + POUR_B));
const FINE_BAR = 0.08, MIX_BAR = 0.06;

function readFine(pour, img, angle) {
  const p = plate();
  pour(p, img, angle);
  let e = 0, n = 0, g = 0, onePixel = 0;
  for (let gy = 0; gy < S; gy++) for (let gx = 0; gx < S; gx++) {
    const [x, y] = onScreen(gx, gy, angle);
    if (x < GX0 + 3 || x > GX1 - 4 || y < GY0 + 3 || y > GY1 - 4) continue; // well inside the box
    const a = p.amt[gy * S + gx], i = (gy * S + gx) * 3;
    e += (a / MEAN - 1) ** 2; n++;
    g += a > 0 ? Math.max(...[0, 1, 2].map((c) => Math.abs(p.col[i + c] / a - MIXED[c]))) : 1;
    if (Math.abs(a - POUR_A) < 1e-6 || Math.abs(a - POUR_B) < 1e-6) onePixel++;
  }
  return { rms: Math.sqrt(e / n), mix: g / n, n, onePixel };
}
/** Four pixels to a cell and sixteen (a phone's photograph of a logo), each at rest and turned 34 degrees. */
const FINE = [[4, 0], [4, 0.6], [16, 0], [16, 0.6]];
const FINE_PICTURES = new Map([[4, stripesAt(4)], [16, stripesAt(16)]]);
const fineOf = (pour) => FINE.map(([per, a]) => readFine(pour, FINE_PICTURES.get(per), a));
const sayFine = (rs) => rs.map((r, i) => `${FINE[i][0]} px a cell at ${Math.round(FINE[i][1] * 180 / Math.PI)}°: rms ${r.rms.toFixed(3)}, colour off ${r.mix.toFixed(3)}, ${r.onePixel} of ${r.n} cells one pixel's pour`).join('; ');
const fineOk = (rs) => rs.every((r) => r.n > 1000 && r.rms <= FINE_BAR && r.mix <= MIX_BAR);

// ── `own`: one pixel to a cell, each cell its own pixel ──

/** A picture of noise with clear holes, as many pixels as the box has cells. The same one every run. */
const noise = (() => {
  let seed = 12345;
  const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  return picture(GW, GH, () => [rnd() * 256 | 0, rnd() * 256 | 0, rnd() * 256 | 0, rnd() < 0.2 ? 0 : 64 + (rnd() * 192 | 0)]);
})();
function readOwn(pour) {
  const p = plate();
  pour(p, noise, 0);
  const d = noise.data;
  const wantAt = (cx, cy) => {
    const i = (cy * GW + cx) * 4, a = d[i + 3] / 255;
    return a < 0.05 ? 0 : pixelPour(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, a);
  };
  let off = 0, neighbour = 0, outside = 0, colour = 0;
  for (let gy = 0; gy < S; gy++) for (let gx = 0; gx < S; gx++) {
    const got = p.amt[gy * S + gx];
    if (!(gx >= GX0 && gx < GX1 && gy >= GY0 && gy < GY1)) { if (got !== 0) outside++; continue; }
    const cx = gx - GX0, cy = gy - GY0, want = wantAt(cx, cy);
    if (Math.abs(got - Math.fround(want)) <= 1e-6) {
      if (want > 0 && [0, 1, 2].some((c) => Math.abs(p.col[(gy * S + gx) * 3 + c] / got - d[(cy * GW + cx) * 4 + c] / 255) > 1e-4)) colour++;
      continue;
    }
    off++;
    // Today's miss: the pixel one to the left, one up, or both.
    const near = [[1, 0], [0, 1], [1, 1]].some(([dx, dy]) => cx - dx >= 0 && cy - dy >= 0 && Math.abs(got - Math.fround(wantAt(cx - dx, cy - dy))) <= 1e-6);
    if (near) neighbour++;
  }
  return { off, neighbour, outside, colour };
}
const sayOwn = (r) => `${r.off} of ${GW * GH} cells pour another pixel's number (${r.neighbour} of them the pixel to the left or above), ${r.colour} the wrong colour, ${r.outside} outside the box`;
const ownOk = (r) => r.off === 0 && r.colour === 0 && r.outside === 0;

// ── Held today ──

{
  // A flat picture: every cell of the box one pixel's pour in its colour, and nothing outside the box.
  const flat = picture(GW, GH, () => [200, 120, 40, 255]);
  const want = Math.fround(pixelPour(200 / 255, 120 / 255, 40 / 255, 1));
  const p = plate();
  APP(p, flat, 0);
  let off = 0, laid = 0;
  for (let gy = 0; gy < S; gy++) for (let gx = 0; gx < S; gx++) {
    const got = p.amt[gy * S + gx], inBox = gx >= GX0 && gx < GX1 && gy >= GY0 && gy < GY1;
    if (got > 0) laid++;
    if (Math.abs(got - (inBox ? want : 0)) > 1e-6) off++;
    else if (inBox && [200, 120, 40].some((v, c) => Math.abs(p.col[(gy * S + gx) * 3 + c] / got - v / 255) > 1e-5)) off++;
  }
  check('a flat picture on a dish at rest fills the box, and only the box, with one pixel\'s pour in its colour', off === 0 && laid === GW * GH, `${off} cells differ, ${laid} laid of ${GW * GH}`);
  const none = plate();
  APP(none, picture(GW, GH, () => [255, 255, 255, 0]), 0.6);
  const poured = none.amt.reduce((n, v) => n + (v !== 0 ? 1 : 0), 0);
  check('a clear picture pours nothing', poured === 0, `${poured} cells poured`);
}
{
  const sum = (angle) => { const p = plate(); APP(p, halfWhite, angle); return p.amt.reduce((s, v) => s + v, 0); };
  const level = sum(0), turned = TURNS.map(sum);
  const worst = Math.max(...turned.map((t) => Math.abs(t / level - 1)));
  check('a turned pour lays the same dye in all as a level one, within two percent', level > 0 && worst <= 0.02, `level ${level.toFixed(0)}, turned ${turned.map((t) => t.toFixed(0)).join(', ')} (worst ${(worst * 100).toFixed(2)} %)`);
}

// ── The controls, then the app ──

{
  const e = edgeOf(pourOnePixel), f = fineOf(pourOnePixel);
  check('control: one pixel per cell fails the edge line', !edgeOk(e) && e.every((r) => r.rms > EDGE_BAR * 2), sayEdge(e));
  check('control: one pixel per cell fails the fine line', !fineOk(f) && f.every((r) => r.rms > FINE_BAR * 2), sayFine(f));
  const o = readOwn(pourOnePixel);
  check('control: one pixel per cell, placed by a division, fails the own-pixel line', !ownOk(o) && o.off > 100, sayOwn(o));
}
{
  const e = edgeOf(pourMean), f = fineOf(pourMean);
  check('control: the mean over each cell\'s square passes the edge line', edgeOk(e), sayEdge(e));
  check('control: the mean over each cell\'s square passes the fine line', fineOk(f), sayFine(f));
  const o = readOwn(pourMean);
  check('control: the mean over each cell\'s square passes the own-pixel line', ownOk(o), sayOwn(o));
}
{
  // Three nearly-right pours, each stopped by the line that is there to stop it.
  const two = edgeOf(pourSquare(2));
  check('control: two by two points of the square fail the edge line', !edgeOk(two) && two.every((r) => r.rms > EDGE_BAR * 1.3), sayEdge(two));
  const few = fineOf(pourSquare(4));
  check('control: four by four points of the square fail the fine line at sixteen pixels to a cell', !fineOk(few) && fineOk(few.slice(0, 2)), sayFine(few));
  const corner = pourSquare(16, true, false), ce = edgeOf(corner), co = readOwn(corner);
  check('control: a square about the cell\'s corner, not its middle, fails the edge and own-pixel lines', !edgeOk(ce) && !ownOk(co), `${sayEdge(ce)}; ${sayOwn(co)}`);
}
{
  const e = edgeOf(APP);
  owing('edge', `a straight edge on a turned dish: each cell near it carries its square's share (rms ≤ ${EDGE_BAR})`, edgeOk(e), sayEdge(e),
    e.every((r) => r.partial === 0));
  const f = fineOf(APP);
  owing('fine', `stripes finer than the grid pour their mean, in the colour the two inks make mixed (rms ≤ ${FINE_BAR} of the mean pour, colour ≤ ${MIX_BAR})`, fineOk(f), sayFine(f),
    f.every((r) => r.onePixel === r.n));
  const o = readOwn(APP);
  owing('own', 'one pixel to a cell on a dish at rest: every cell pours its own pixel', ownOk(o), sayOwn(o),
    o.off > 0 && o.neighbour === o.off && o.outside === 0);
}

// ── The dye's box and the sharp picture's (37x-12e-l) ─────────────────────────
// A poured still is laid twice: as dye, by `pourPictureCpu`, and as the sharp picture drawn over the
// dye until the liquid carries it off, whose box `seedPourImage` works out. They are one picture, so
// the two boxes are one box. Read here as the cells the dye lands in against the box the sharp pass
// is handed, for pictures of four shapes, edge by edge, in cells of this grid.
const BOX_BAR = 1; // cells: the dye's box is whole cells and the sharp one is not, so half a cell is owed to rounding alone
const SHAPES = [['1:1', 400, 400], ['2:1', 400, 200], ['1:2', 200, 400], ['1.63:1', 326, 200]];
const flat = (w, h) => picture(w, h, () => [255, 255, 255, 255]);
/** The box of the cells a field is laid in, as fractions of the plate: [x0, y0, x1, y1]. */
const laidBox = (field, over = 0) => {
  let x0 = S, y0 = S, x1 = -1, y1 = -1;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (field[y * S + x] > over) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return x1 < 0 ? null : [x0 / S, y0 / S, (x1 + 1) / S, (y1 + 1) / S];
};
const sharpBox = () => { const seed = readPourMapState().seed; return seed ? [seed.boxMin[0], seed.boxMin[1], seed.boxMin[0] + seed.boxSize[0], seed.boxMin[1] + seed.boxSize[1]] : null; };
/** How far apart two boxes' edges stand at the worst, in cells. */
const apart = (a, b) => (a && b ? Math.max(...a.map((v, i) => Math.abs(v - b[i]))) * S : Infinity);
const size = (b) => (b ? `${(b[2] - b[0]).toFixed(2)} by ${(b[3] - b[1]).toFixed(2)}` : 'nothing');
function readBoxes(pour) {
  return SHAPES.map(([name, w, h]) => {
    const img = flat(w, h), t = plate();
    pour(t, img, 0);
    clearPourMap(); seedPourImage(img, 0);
    const dye = laidBox(t.amt), sharp = sharpBox();
    clearPourMap();
    return { name, dye, sharp, off: apart(dye, sharp) };
  });
}
const sayBoxes = (rs) => rs.map((r) => `${r.name}: dye ${size(r.dye)} of the plate, sharp ${size(r.sharp)}, ${r.off.toFixed(1)} cells apart`).join('; ');
const boxesOk = (rs) => rs.every((r) => r.off <= BOX_BAR);
/** This file's own pour for the control: every cell whose middle is in the picture's fitted box, the shape kept inside 0.62 by 0.56. */
function pourFitted(target, img) {
  const a = img.width / img.height;
  let w = 0.62, h = w / a;
  if (h > 0.56) { h = 0.56; w = h * a; }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = (x + 0.5) / S, v = (y + 0.5) / S;
    if (Math.abs(u - 0.5) <= w / 2 && Math.abs(v - 0.5) <= h / 2) target.addDensity(x, y, FULL);
  }
}
// The same for a logo: `logoRevealInks` lays the pad and the inks, `seedPourLogo` boxes the sharp mark.
const LOGOS = [['2:1', 400, 200], ['1:1', 400, 400], ['1:2', 200, 400]];
const LOGO_WIDTH = 0.56; // the reveal's own width
function readLogoBoxes() {
  return LOGOS.map(([name, w, h]) => {
    const art = { source: null, aspect: w / h, pixels: flat(w, h) };
    const { union } = logoRevealInks(art, LOGO_WIDTH, S, 0);
    clearPourMap(); seedPourLogo(art, LOGO_WIDTH, 0);
    const dye = laidBox(union, 0.5), sharp = sharpBox();
    clearPourMap();
    return { name, dye, sharp, off: apart(dye, sharp) };
  });
}
{
  check('control: the old pour, one box for every shape, fails the box line', !boxesOk(readBoxes(pourOnePixel)), sayBoxes(readBoxes(pourOnePixel)));
  check('control: a pour into the picture\'s own fitted box passes the box line', boxesOk(readBoxes(pourFitted)), sayBoxes(readBoxes(pourFitted)));
  const b = readBoxes(APP);
  const today = [GX0 / S, GY0 / S, GX1 / S, GY1 / S];
  owing('box', `a poured still's dye lies in the box its sharp picture is drawn in, whatever its shape (within ${BOX_BAR} cell)`, boxesOk(b), sayBoxes(b),
    b.every((r) => apart(r.dye, today) === 0) && b[3].off <= BOX_BAR);
  const l = readLogoBoxes();
  owing('logobox', `a revealed logo's inks lie in the box its sharp mark is drawn in, whatever its shape (within ${BOX_BAR} cell)`, boxesOk(l), sayBoxes(l),
    l[0].off <= BOX_BAR && l[1].off > BOX_BAR && l[2].off > BOX_BAR);
}

console.log(`\n${passed} passed, ${failed} failed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
