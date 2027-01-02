/**
 * The video pour: a playing video laid onto the plate as dye, and its motion
 * as flow (PLAN.md 14ab-2).
 *
 * Each frame the video is drawn at the plate's logical grid (192²) and every
 * cell does two things. Its brightness pours dye of its colour (a luma key: a
 * dark pixel pours nothing, so a cartoon's black ground stays clear glass).
 * And where it changed since the last frame, the change is read as motion,
 * the brightness constancy that optical flow starts from: a pattern that moved
 * by u satisfies dI/dt + u·∇I = 0, and the smallest u that does so lies along
 * the gradient, u = −(dI/dt) ∇I / |∇I|². That velocity is added to the liquid,
 * so the picture's own movement stirs it.
 *
 * Until 14ab-2 this was a loop in the frame: a 192² `getImageData` each frame,
 * a fresh 147 KB copy of it kept as the last frame, and `addDensity` and
 * `addVelocity` called per cell, which on the GPU solver also marked every row
 * written, so each step sent the whole 1.3 MB of deltas across as well. On
 * the WebGPU solver the same arithmetic now runs in two compute passes
 * (`videoSample` and `videoFlow` in `gpu/wgsl/splat.ts`), and its deltas join
 * the CPU's at the step's flush, where these would have. The loop stays here
 * for the solvers that have no such pass (the WebGL one, the CPU's own), and
 * as the reference `npm run videoflow` holds the passes to.
 *
 * The numbers are shared with the WGSL by interpolation, so the two cannot
 * drift apart.
 */

import { fitBox, POUR_BOX_MAX_W, POUR_BOX_MAX_H } from './pourMapBridge';

/** Luma's weights, Rec. 601, as the loop has always used. */
export const VIDEO_LUMA = [0.299, 0.587, 0.114] as const;
/** A pixel this dark (0..255) pours no dye: the luma key. */
export const VIDEO_KEY = 15;
/** Each frame's dye: brightness/255 times this. */
export const VIDEO_DYE = 0.15;
/** A change smaller than this (0..255) between frames is the video's noise, not motion. */
export const VIDEO_CHANGE = 10;
/** Below this squared gradient the motion along it is not known (a flat patch). */
export const VIDEO_GRAD2 = 1;
/** How much of the flow the liquid is given. */
export const VIDEO_FLOW = 0.8;

/** What the loop writes into: FluidSimulation, or a check's recorder. */
export interface VideoFlowTarget {
  addDensity(x: number, y: number, amount: number, r?: number, g?: number, b?: number): void;
  addVelocity(x: number, y: number, vx: number, vy: number): void;
}

const lum = (d: ArrayLike<number>, i: number) => VIDEO_LUMA[0] * d[i] + VIDEO_LUMA[1] * d[i + 1] + VIDEO_LUMA[2] * d[i + 2];

/** Bilinear luma (0..255) at pixel-index coords (rx, ry), rows down; outside the frame is black. */
function turnedLuma(d: ArrayLike<number>, rx: number, ry: number, S: number): number {
  if (rx < -0.5 || ry < -0.5 || rx >= S - 0.5 || ry >= S - 0.5) return 0;
  const x0 = Math.floor(rx), y0 = Math.floor(ry), fx = rx - x0, fy = ry - y0;
  let l = 0;
  for (let j = 0; j < 2; j++) {
    const y = y0 + j;
    if (y < 0 || y >= S) continue;
    const wy = j ? fy : 1 - fy;
    for (let k = 0; k < 2; k++) {
      const x = x0 + k;
      if (x < 0 || x >= S) continue;
      l += lum(d, (y * S + x) * 4) * (k ? fx : 1 - fx) * wy;
    }
  }
  return l;
}

/** Bilinear RGB (0..255) into out at pixel-index coords (rx, ry), rows down; outside the frame is black. */
function turnedRgb(d: ArrayLike<number>, rx: number, ry: number, S: number, out: [number, number, number]): void {
  out[0] = out[1] = out[2] = 0;
  if (rx < -0.5 || ry < -0.5 || rx >= S - 0.5 || ry >= S - 0.5) return;
  const x0 = Math.floor(rx), y0 = Math.floor(ry), fx = rx - x0, fy = ry - y0;
  for (let j = 0; j < 2; j++) {
    const y = y0 + j;
    if (y < 0 || y >= S) continue;
    const wy = j ? fy : 1 - fy;
    for (let k = 0; k < 2; k++) {
      const x = x0 + k;
      if (x < 0 || x >= S) continue;
      const w = (k ? fx : 1 - fx) * wy;
      const i = (y * S + x) * 4;
      out[0] += d[i] * w;
      out[1] += d[i + 1] * w;
      out[2] += d[i + 2] * w;
    }
  }
}

/**
 * One frame, on the CPU. `data` is the frame drawn at S×S, RGBA, its rows
 * counting down as a canvas's do; `prev` the last frame's, or null for a first
 * frame, which pours dye and no flow. The edge cells are left alone: the
 * gradient there would reach off the frame.
 *
 * The grid's rows count up the plate and a frame's count down it, so the
 * grid's row y is the frame's row S−1−y, and the cell above a cell on the
 * plate is the row before it in the frame. Until 14ab-13 the loop laid the
 * frame's first row on the grid's first, as the solver's pass did, and a
 * poured video landed upside down (photographed on the owner's Mac: a
 * cartoon's sky poured at the bottom of the plate and its pumpkins at the
 * top). The rows are turned here, where they are read, and not by drawing
 * the frame again turned over on a canvas of its own: that is one more
 * full-size draw a frame on the path 14ab exists to make lighter. The
 * solver's pass turns its frame in the copy that takes it (`flipY` in
 * `pourVideo`, gpu/fluid/inputs.ts), which costs nothing either.
 *
 * `angle` is how far the dish has turned (`plateAngle`, radians; PLAN
 * 37x-12e-j). Because the plate shader draws the grid turned by that angle
 * (`uvToFluid` in wgsl/plate/lighting.ts), a frame laid square on the grid
 * landed tipped and pushed the liquid along the film's own axes. When `angle`
 * is non-zero, both `data` and the raw `prev` are sampled bilinearly at the
 * dish's present turn (black outside the frame, never edge-clamped). Turning
 * each frame as it arrives and keeping `prev` at its old turn would make a
 * still picture on a turning dish sweep across the grid and stir the liquid.
 * Because the gradient is taken between turned grid neighbours, the flow
 * vector lands in the grid's axes automatically. At `angle === 0` the original
 * loop runs untouched so every number matches today's.
 */
export function pourVideoFrameCpu(target: VideoFlowTarget, data: ArrayLike<number>, prev: ArrayLike<number> | null, S: number, dt = 1 / 60, angle = 0): void {
  const row = S * 4;
  const scale = Math.max(0, dt) * 60;
  const dyeGain = VIDEO_DYE * scale;
  const flowGain = VIDEO_FLOW * scale;
  if (angle === 0) {
    for (let y = 1; y < S - 1; y++) {
      const r = (S - 1 - y) * row;
      for (let x = 1; x < S - 1; x++) {
        const i = r + x * 4;
        const l = lum(data, i);
        if (l > VIDEO_KEY) target.addDensity(x, y, (l / 255) * dyeGain, data[i] / 255, data[i + 1] / 255, data[i + 2] / 255);
        if (!prev) continue;
        const diff = l - lum(prev, i);
        if (Math.abs(diff) <= VIDEO_CHANGE) continue;
        const gx = lum(data, i + 4) - lum(data, i - 4);
        const gy = lum(data, i - row) - lum(data, i + row);
        const g2 = gx * gx + gy * gy;
        if (g2 > VIDEO_GRAD2) target.addVelocity(x, y, -diff * gx / g2 * flowGain, -diff * gy / g2 * flowGain);
      }
    }
    return;
  }
  const ca = Math.cos(angle), sa = Math.sin(angle), mid = S / 2 - 0.5;
  const rgb: [number, number, number] = [0, 0, 0];
  for (let y = 1; y < S - 1; y++) {
    const fy = y - mid;
    for (let x = 1; x < S - 1; x++) {
      const fx = x - mid;
      const sx = ca * fx - sa * fy + mid;
      const sy = sa * fx + ca * fy + mid;
      const rx = sx;
      const ry = S - 1 - sy;
      turnedRgb(data, rx, ry, S, rgb);
      const l = VIDEO_LUMA[0] * rgb[0] + VIDEO_LUMA[1] * rgb[1] + VIDEO_LUMA[2] * rgb[2];
      if (l > VIDEO_KEY) target.addDensity(x, y, (l / 255) * dyeGain, rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);
      if (!prev) continue;
      const diff = l - turnedLuma(prev, rx, ry, S);
      if (Math.abs(diff) <= VIDEO_CHANGE) continue;
      const gx = turnedLuma(data, rx + ca, ry - sa, S) - turnedLuma(data, rx - ca, ry + sa, S);
      const gy = turnedLuma(data, rx - sa, ry - ca, S) - turnedLuma(data, rx + sa, ry + ca, S);
      const g2 = gx * gx + gy * gy;
      if (g2 > VIDEO_GRAD2) target.addVelocity(x, y, -diff * gx / g2 * flowGain, -diff * gy / g2 * flowGain);
    }
  }
}

/** What a plate offers a video's frame: its solver's passes (FluidSimulation.pourVideoFrame) and the loop's writes. */
export interface VideoPourPlate extends VideoFlowTarget {
  readonly size: number;
  readonly plateAngle?: number;
  pourVideoFrame(src: HTMLVideoElement | HTMLCanvasElement | ImageBitmap, fresh: boolean, dt?: number): boolean;
}

/** Which video the last frame poured was of, and (for the loop) that frame. */
export interface VideoPourState { source: unknown; prev: Uint8ClampedArray | null }

/** A video is its address while it plays one; another source is itself. */
const sourceOf = (src: object) => ('currentSrc' in src && src.currentSrc) || src;

/**
 * One frame of the pour, as the app's frame loop does it: to the solver's
 * passes when it has them, otherwise drawn and read back (`read`, the app's
 * canvas; null when the frame cannot be read) and through the loop.
 *
 * A frame is fresh, with no last one to be differenced against, when the
 * source is not the one the last frame came from. The pour plays every video
 * on one element, so the element alone does not say that a new one began:
 * the first frame of the next cartoon was differenced against the last of
 * the one before, and the cut between them read as a burst of motion. Its
 * address does say. The app forgets the source (`source = null`) when it is
 * handed a video, for a source whose address is the same. A frame sent from
 * the page as a bitmap (an engine in a worker, PLAN 50d-5e-2) is a new object
 * each time and has no address: its sender names the video it came from
 * (`source`), or every frame would be the first of a new video and none
 * would be differenced into motion.
 */
export function pourVideoFrame(
  plate: VideoPourPlate,
  src: HTMLVideoElement | HTMLCanvasElement | ImageBitmap,
  state: VideoPourState,
  read: (src: HTMLVideoElement | HTMLCanvasElement | ImageBitmap, S: number) => Uint8ClampedArray | null,
  dt = 1 / 60,
  source: unknown = sourceOf(src),
): 'gpu' | 'cpu' | 'none' {
  const fresh = state.source !== source;
  if (plate.pourVideoFrame(src, fresh, dt)) {
    state.source = source;
    return 'gpu';
  }
  const data = read(src, plate.size);
  if (!data) return 'none';
  pourVideoFrameCpu(plate, data, fresh ? null : state.prev, plate.size, dt, plate.plateAngle ?? 0);
  state.source = source;
  state.prev = data;
  return 'cpu';
}

const INV255 = 1 / 255;
/** Byte alpha matching `a < 0.05` (`12 / 255 = 0.0471`, `13 / 255 = 0.0510`). */
const POUR_MIN_ALPHA_BYTE = 13;
/** Skip a cell whose mean pour over its square is below this (nearly all clear). */
const POUR_MIN_CELL = 0.02;
/** Most subpixels per grid cell retained before sampling a turned square. */
const POUR_SUB = 4;
/** Quadrature points per side across a cell's turned unit square (8×8 = 64). */
const POUR_SAMPLES = 8;

/** Accumulate one source row's `(p, p*r, p*g, p*b)` weighted by horizontal and vertical overlap. */
function addScaledRow(
  d: Uint8ClampedArray, rOff: number, w: number, dw: number, sx: number,
  dst: Float32Array | Float64Array, dstBase: number, wy: number,
): void {
  let ix = 0, x0 = 0;
  for (let px = 0; px < w; px++) {
    const pi = rOff + (px << 2);
    const x1 = (px + 1) * sx;
    const aByte = d[pi + 3];
    if (aByte >= POUR_MIN_ALPHA_BYTE) {
      const a = aByte * INV255;
      const r = d[pi] * INV255, g = d[pi + 1] * INV255, b = d[pi + 2] * INV255;
      const p = (0.5 + (r * 0.3 + g * 0.59 + b * 0.11) * 1.5) * a;
      if (x1 <= ix + 1) {
        const pw = p * (x1 - x0) * wy;
        const o = dstBase + (ix << 2);
        dst[o] += pw;
        dst[o + 1] += pw * r;
        dst[o + 2] += pw * g;
        dst[o + 3] += pw * b;
        if (x1 === ix + 1 && ix + 1 < dw) ix++;
      } else {
        let cur = x0;
        while (cur < x1 && ix < dw) {
          const next = ix + 1 < x1 ? ix + 1 : x1;
          const pw = p * (next - cur) * wy;
          const o = dstBase + (ix << 2);
          dst[o] += pw;
          dst[o + 1] += pw * r;
          dst[o + 2] += pw * g;
          dst[o + 3] += pw * b;
          cur = next;
          if (next === ix + 1) ix++;
        }
      }
    } else {
      while (ix + 1 <= x1 && ix < dw) ix++;
    }
    x0 = x1;
  }
}

/** Exact separable box average of `(p, p*r, p*g, p*b)` from `w×h` down to `dw×dh`. */
function boxDownsamplePour(d: Uint8ClampedArray, w: number, h: number, dw: number, dh: number): Float32Array {
  const out = new Float32Array(dw * dh * 4);
  const row = new Float32Array(dw * 4);
  const rowLen = dw * 4;
  const sx = dw / w, sy = dh / h;
  let iy = 0, y0 = 0;
  for (let py = 0; py < h; py++) {
    const y1 = (py + 1) * sy;
    if (y1 <= iy + 1) {
      addScaledRow(d, py * w * 4, w, dw, sx, out, iy * rowLen, y1 - y0);
      if (y1 === iy + 1 && iy + 1 < dh) iy++;
    } else {
      row.fill(0);
      addScaledRow(d, py * w * 4, w, dw, sx, row, 0, 1);
      let cy = y0;
      while (cy < y1 && iy < dh) {
        const next = iy + 1 < y1 ? iy + 1 : y1;
        const wt = next - cy;
        const oOff = iy * rowLen;
        for (let i = 0; i < rowLen; i++) out[oOff + i] += row[i] * wt;
        cy = next;
        if (next === iy + 1) iy++;
      }
    }
    y0 = y1;
  }
  return out;
}

function emitPourRow(target: VideoFlowTarget, row: Float64Array, gx0: number, gy: number, gw: number): void {
  for (let dx = 0; dx < gw; dx++) {
    const o = dx << 2;
    const A = row[o];
    if (A < POUR_MIN_CELL) continue;
    target.addDensity(gx0 + dx, gy, A, row[o + 1] / A, row[o + 2] / A, row[o + 3] / A);
  }
}

/**
 * A still picture poured as dye on the CPU (`injectImage`), centered on the
 * grid in the same aspect-preserving box `seedPourImage` draws the sharp pass
 * over (`fitBox` in `pourMapBridge.ts`, inside 0.62×0.56 of the plate, PLAN
 * 37x-12e-l), rounded to whole cells so a 158×98 picture on a 256 grid covers
 * cells 49..206 by 79..176. Moved here from FluidSimulation with 14ab-2 beside
 * the video's loop: the two pictures the CPU pours. `img`'s first row lands on
 * the grid's first, the plate's bottom, so a picture read off a canvas comes
 * turned over (`uprightPicture` for an upload, and `pourText`'s own turn).
 *
 * Each cell carries the mean of the pixels' pours over its unit square about
 * its middle (PLAN 37x-12l, 37x-12m), coloured by their pour-weighted mean as
 * mixed dye is — not the pour of the mean colour, because the pour is not
 * linear in brightness. Clear pixels (`alpha < 0.05`) pour and weigh nothing,
 * and cells whose mean pour falls below 0.02 are skipped.
 *
 * At an angle of nought, a one-to-one picture (`w === gw && h === gh`) reads
 * each cell's own pixel directly without dividing and multiplying back (PLAN
 * 37x-12n), which intentionally shifts the 2,206 cells of a 158×98 picture
 * that `floor(((x - gx0) / gw) * w)` used to leave on their left or upper
 * neighbour; any other size runs exact separable area averaging one row at a
 * time. When the dish has turned (`plateAngle`, radians; undone by the same
 * turn `uvToFluid` in wgsl/plate/layer0.ts uses), pictures finer than four
 * pixels per cell are first exact-area averaged in `(p, p*r, p*g, p*b)` down
 * to four subpixels per cell so cost stays bounded on large uploads (e.g. a
 * 12 MP photo), then every cell whose turned unit square overlaps the box
 * averages 8×8 points across its turned square about its middle.
 */
export function pourPictureCpu(target: VideoFlowTarget, img: ImageData, S: number, angle = 0): void {
  const w = img.width, h = img.height, d = img.data;
  if (!(w > 0 && h > 0)) return;
  const { boxMin, boxSize } = fitBox(w / h, POUR_BOX_MAX_W, POUR_BOX_MAX_H);
  const gx0 = Math.round(S * boxMin[0]), gx1 = Math.round(S * (boxMin[0] + boxSize[0]));
  const gy0 = Math.round(S * boxMin[1]), gy1 = Math.round(S * (boxMin[1] + boxSize[1]));
  const gw = gx1 - gx0, gh = gy1 - gy0;
  if (gw <= 0 || gh <= 0) return;

  if (angle === 0) {
    if (w === gw && h === gh) {
      for (let dy = 0; dy < gh; dy++) {
        const gy = gy0 + dy;
        const rOff = dy * w * 4;
        for (let dx = 0; dx < gw; dx++) {
          const pi = rOff + (dx << 2);
          const a = d[pi + 3] / 255;
          if (a < 0.05) continue;
          const r = d[pi] / 255, g = d[pi + 1] / 255, b = d[pi + 2] / 255;
          target.addDensity(gx0 + dx, gy, (0.5 + (r * 0.3 + g * 0.59 + b * 0.11) * 1.5) * a, r, g, b);
        }
      }
      return;
    }
    const rowLen = gw * 4;
    const curRow = new Float64Array(rowLen);
    const tmpRow = new Float64Array(rowLen);
    const sx = gw / w, sy = gh / h;
    let iy = 0, y0 = 0;
    for (let py = 0; py < h; py++) {
      const y1 = (py + 1) * sy;
      if (y1 <= iy + 1) {
        addScaledRow(d, py * w * 4, w, gw, sx, curRow, 0, y1 - y0);
        if (y1 === iy + 1 && iy < gh) {
          emitPourRow(target, curRow, gx0, gy0 + iy, gw);
          curRow.fill(0);
          iy++;
        }
      } else {
        tmpRow.fill(0);
        addScaledRow(d, py * w * 4, w, gw, sx, tmpRow, 0, 1);
        let cy = y0;
        while (cy < y1 && iy < gh) {
          const next = iy + 1 < y1 ? iy + 1 : y1;
          const wt = next - cy;
          for (let i = 0; i < rowLen; i++) curRow[i] += tmpRow[i] * wt;
          cy = next;
          if (next === iy + 1) {
            emitPourRow(target, curRow, gx0, gy0 + iy, gw);
            curRow.fill(0);
            iy++;
          }
        }
      }
      y0 = y1;
    }
    if (iy < gh) emitPourRow(target, curRow, gx0, gy0 + iy, gw);
    return;
  }

  const dw = w > gw * POUR_SUB ? gw * POUR_SUB : w;
  const dh = h > gh * POUR_SUB ? gh * POUR_SUB : h;
  const buf = dw < w || dh < h ? boxDownsamplePour(d, w, h, dw, dh) : null;
  const sx = dw / gw, sy = dh / gh;
  const ca = Math.cos(angle), sa = Math.sin(angle), mid = S / 2 - 0.5;
  const he = (Math.abs(ca) + Math.abs(sa)) * 0.5;
  const nPts = POUR_SAMPLES * POUR_SAMPLES, invPts = 1 / nPts;
  const ox = new Float64Array(nPts), oy = new Float64Array(nPts);
  let idx = 0;
  for (let j = 0; j < POUR_SAMPLES; j++) {
    const v = (j + 0.5) / POUR_SAMPLES - 0.5;
    for (let k = 0; k < POUR_SAMPLES; k++) {
      const u = (k + 0.5) / POUR_SAMPLES - 0.5;
      ox[idx] = (ca * u - sa * v) * sx;
      oy[idx] = (sa * u + ca * v) * sy;
      idx++;
    }
  }
  const margin = 1e-9;
  const reach = Math.ceil(Math.hypot(gw, gh) / 2) + 2; // hypot: once
  const lo = Math.max(0, Math.floor(mid - reach)), hi = Math.min(S - 1, Math.ceil(mid + reach));
  for (let gy = lo; gy <= hi; gy++) {
    const fy = gy - mid;
    for (let gx = lo; gx <= hi; gx++) {
      const fx = gx - mid;
      const mx = ca * fx - sa * fy + mid + 0.5;
      const my = sa * fx + ca * fy + mid + 0.5;
      if (mx + he <= gx0 || mx - he >= gx1 || my + he <= gy0 || my - he >= gy1) continue;
      const cx = (mx - gx0) * sx, cy = (my - gy0) * sy;
      const inside = mx - he > gx0 + margin && mx + he < gx1 - margin && my - he > gy0 + margin && my + he < gy1 - margin;
      let A = 0, R = 0, G = 0, B = 0;
      if (buf) {
        if (inside) {
          for (let s = 0; s < nPts; s++) {
            const i = (((cy + oy[s]) | 0) * dw + ((cx + ox[s]) | 0)) << 2;
            A += buf[i]; R += buf[i + 1]; G += buf[i + 2]; B += buf[i + 3];
          }
        } else {
          for (let s = 0; s < nPts; s++) {
            const vx = cx + ox[s], vy = cy + oy[s];
            if (vx < 0 || vy < 0 || vx >= dw || vy >= dh) continue;
            const i = ((vy | 0) * dw + (vx | 0)) << 2;
            A += buf[i]; R += buf[i + 1]; G += buf[i + 2]; B += buf[i + 3];
          }
        }
      } else if (inside) {
        for (let s = 0; s < nPts; s++) {
          const i = (((cy + oy[s]) | 0) * w + ((cx + ox[s]) | 0)) << 2;
          const aByte = d[i + 3];
          if (aByte < POUR_MIN_ALPHA_BYTE) continue;
          const a = aByte * INV255;
          const r = d[i] * INV255, g = d[i + 1] * INV255, b = d[i + 2] * INV255;
          const p = (0.5 + (r * 0.3 + g * 0.59 + b * 0.11) * 1.5) * a;
          A += p; R += p * r; G += p * g; B += p * b;
        }
      } else {
        for (let s = 0; s < nPts; s++) {
          const vx = cx + ox[s], vy = cy + oy[s];
          if (vx < 0 || vy < 0 || vx >= w || vy >= h) continue;
          const i = ((vy | 0) * w + (vx | 0)) << 2;
          const aByte = d[i + 3];
          if (aByte < POUR_MIN_ALPHA_BYTE) continue;
          const a = aByte * INV255;
          const r = d[i] * INV255, g = d[i + 1] * INV255, b = d[i + 2] * INV255;
          const p = (0.5 + (r * 0.3 + g * 0.59 + b * 0.11) * 1.5) * a;
          A += p; R += p * r; G += p * g; B += p * b;
        }
      }
      const amt = A * invPts;
      if (amt < POUR_MIN_CELL) continue;
      target.addDensity(gx, gy, amt, R / A, G / A, B / A);
    }
  }
}

/**
 * A picture's pixels for `pourPictureCpu`, the right way up: drawn turned over
 * onto a canvas of its size, as `pourText` turns its words, so its top row is
 * the last and lands at the top of the plate. An uploaded picture was drawn
 * as it came and landed upside down (PLAN 14ab-13: on the owner's Mac, a
 * picture of pink words over blue ones poured with the blue on top and every
 * letter upside down). Once a pour, so the canvas costs nothing a frame.
 * Null when there is no 2D context to draw with.
 */
export function uprightPicture(img: CanvasImageSource, w: number, h: number): ImageData | null {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) return null;
  g.setTransform(1, 0, 0, -1, 0, h);
  g.drawImage(img, 0, 0, w, h);
  return g.getImageData(0, 0, w, h);
}
