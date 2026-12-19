/**
 * Spray, splatter, streak and jug stream momentum (PLAN 18c-3b, 18k, 18c-5,
 * 18c-11, 18a-20): every pouring tool adds real liquid volume on a thin gap
 * rather than painting dye or firing curl-free radial velocity kicks.
 */

import type { FluidSimulation } from './fluidSimulation';
import { GRID_SCALE } from './constants';
import { DROP_HEIGHT_METRES } from '../lib/dropImpact';
import { dropRadius } from '../lib/beads';
import { blowStep, blowGoing, type BlowDir } from '../lib/blowAim';
import { pourShare, speciesOf, toolPourFactor } from '../lib/liquidProps';
import type { LiquidDeposit } from '../lib/liquidPhase';
import { dropColumnDye, layStream } from './dropSplash';
import { hypot } from '../lib/hypot';

function pouring(sim: FluidSimulation): boolean {
  return sim.thinGap && !!sim.gpu?.pour && (sim.gpu.pourReady?.() ?? true);
}

/** Add dye (and optional heat) over a dome `(1 − d²/R²)` inside `1..N−2`, or 0 dye when `dyeScale <= 0`. */
function layDomeDye(
  sim: FluidSimulation,
  x: number, y: number, R: number,
  perCellPeak: number, r: number, g: number, b: number,
  heat = 0, heatR = R,
): void {
  const N = sim.size;
  const E = Math.ceil(Math.max(R, heatR));
  const doDye = perCellPeak > 0;
  const doHeat = heat > 0 && heatR > 0;
  if (!doDye && !doHeat) return;
  for (let dy = -E; dy <= E; dy++) {
    for (let dx = -E; dx <= E; dx++) {
      const nx = Math.round(x) + dx, ny = Math.round(y) + dy;
      if (nx < 1 || nx >= N - 1 || ny < 1 || ny >= N - 1) continue;
      const d2 = dx * dx + dy * dy;
      if (doDye && d2 < R * R) {
        const a = perCellPeak * (1 - d2 / (R * R));
        if (a > 0) sim.addDensity(nx, ny, a, r, g, b);
      }
      if (doHeat && d2 <= heatR * heatR) {
        const hw = Math.pow(1 - Math.sqrt(d2) / heatR, 2);
        if (hw > 0) sim.addTemp(nx, ny, heat * hw);
      }
    }
  }
}

/**
 * Pour a disc of real volume `share` (fraction of column) with matching dye
 * (`dyeStrength`), used by `autoInject('pour')` and `pourLiquid` (18c-3b, 18d-12a).
 */
export function layVolumeDisc(
  sim: FluidSimulation,
  x: number, y: number, R: number,
  share: number, stampAmount: number, dyeStrength: number,
  r: number, g: number, b: number,
  volume = true, what?: LiquidDeposit, heat = 0,
): boolean {
  const N = sim.size;
  const rc = Math.max(1.5, R);
  const pours = volume && share > 0 && pouring(sim);
  if (pours) {
    const sp = what ? speciesOf(what) : null;
    sim.gpu!.pour!((x + 0.5) / N, (y + 0.5) / N, rc / N, Math.min(1, share), sp, true, what);
    const per = dyeStrength > 0 ? dropColumnDye(N) * dyeStrength * Math.min(1, share) : 0;
    layDomeDye(sim, x, y, rc, per, r, g, b, heat, R);
    return true;
  }
  const E = Math.ceil(rc);
  for (let dy = -E; dy <= E; dy++) {
    for (let dx = -E; dx <= E; dx++) {
      const dd = Math.sqrt(dx * dx + dy * dy);
      if (dd > rc) continue;
      const nx = Math.max(1, Math.min(N - 2, Math.round(x) + dx));
      const ny = Math.max(1, Math.min(N - 2, Math.round(y) + dy));
      const w = Math.pow(1 - dd / rc, 1.5);
      if (dyeStrength > 0 && stampAmount > 0) sim.addDensity(nx, ny, stampAmount * dyeStrength * w, r, g, b);
      if (heat > 0) sim.addTemp(nx, ny, heat * w);
    }
  }
  return false;
}

/**
 * Fine mist spray (`18k`, `18c-3b`, `18c-5`): vertical droplets with log-normal
 * sizes (`dropRadius`), pouring real volume on a thin gap with no velocity fling.
 * `seconds` is how long the throw stands for, the step's by default; the hand
 * throws once a sixtieth and passes a sixtieth at 120 steps a second (PLAN 46e-7).
 */
export function laySpray(
  sim: FluidSimulation,
  x: number, y: number, sprayR: number,
  amount: number, dyeStrength: number, r: number, g: number, b: number,
  count: number, rand: () => number,
  volume = true, what?: LiquidDeposit, reachR = 2 * GRID_SCALE, depositRate = 1, kRate = 1, heat = 0,
  seconds = sim.dtSeconds,
): void {
  const N = sim.size;
  const pours = volume && pouring(sim) && kRate > 0;
  const drops: { px: number; py: number; rCell: number; distFrac: number }[] = [];
  let sumR2 = 0;
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = rand() * sprayR;
    const px = Math.floor(x + Math.cos(angle) * dist);
    const py = Math.floor(y + Math.sin(angle) * dist);
    if (px < 1 || px >= N - 1 || py < 1 || py >= N - 1) continue;
    const rCell = Math.max(0.6, dropRadius(rand) * 0.45 * GRID_SCALE);
    drops.push({ px, py, rCell, distFrac: sprayR > 0 ? dist / sprayR : 0 });
    sumR2 += rCell * rCell;
  }
  if (drops.length === 0) return;

  const sp = what ? speciesOf(what) : null;
  const colDye = dyeStrength > 0 ? dropColumnDye(N) * dyeStrength : 0;
  const rate = Math.max(0, kRate) * toolPourFactor('spray');
  const gCover = sim.gpu?.coverMetres;

  for (const d of drops) {
    if (pours) {
      const share = pourShare(d.rCell / N, rate * (d.rCell * d.rCell / Math.max(1e-6, sumR2)), seconds, gCover);
      if (share > 0) {
        sim.gpu!.pour!((d.px + 0.5) / N, (d.py + 0.5) / N, d.rCell / N, share, sp, true, what);
        if (colDye > 0) layDomeDye(sim, d.px, d.py, d.rCell, colDye * share, r, g, b);
      }
      if (heat > 0) sim.addTemp(d.px, d.py, heat * (1 - d.distFrac) * 0.3);
    } else {
      const w = (1 - d.distFrac) * 0.35;
      const E = Math.ceil(d.rCell);
      for (let dy = -E; dy <= E; dy++) {
        for (let dx = -E; dx <= E; dx++) {
          const dd = Math.sqrt(dx * dx + dy * dy);
          if (dd > d.rCell) continue;
          const nx = d.px + dx, ny = d.py + dy;
          if (nx < 1 || nx >= N - 1 || ny < 1 || ny >= N - 1) continue;
          const dw = 1 - dd / d.rCell;
          if (dyeStrength > 0 && amount > 0) sim.addDensity(nx, ny, amount * dyeStrength * w * dw / (E + 1), r, g, b);
        }
      }
      if (heat > 0) sim.addTemp(d.px, d.py, heat * w * 0.3);
    }
  }
  if (what) {
    const first = drops[0];
    sim.liquid.deposit(first.px, first.py, reachR, what, depositRate * (1 - first.distFrac), seconds, !pours);
  }
}

/**
 * Splatter droplets (`18k`, `18c-3b`): scattered droplets of log-normal size
 * (`dropRadius`) landing vertically as small volume sources with no velocity fling.
 * `seconds` as the spray's.
 */
export function laySplatter(
  sim: FluidSimulation,
  x: number, y: number, flings: number, minDist: number, spanDist: number,
  amount: number, dyeStrength: number, r: number, g: number, b: number,
  rand: () => number,
  volume = true, what?: LiquidDeposit, reachR = 3 * GRID_SCALE, depositRate = 1, kRate = 1,
  seconds = sim.dtSeconds,
): void {
  const N = sim.size;
  const pours = volume && pouring(sim) && kRate > 0;
  const drops: { px: number; py: number; dropR: number }[] = [];
  let sumR2 = 0;
  for (let p = 0; p < flings; p++) {
    const angle = rand() * Math.PI * 2;
    const flingDist = (minDist + rand() * spanDist) * GRID_SCALE;
    const px = Math.floor(x + Math.cos(angle) * flingDist);
    const py = Math.floor(y + Math.sin(angle) * flingDist);
    if (px < 2 || px >= N - 2 || py < 2 || py >= N - 2) continue;
    const dropR = Math.max(0.8, dropRadius(rand) * 1.15 * GRID_SCALE);
    drops.push({ px, py, dropR });
    sumR2 += dropR * dropR;
  }
  if (drops.length === 0) return;

  const sp = what ? speciesOf(what) : null;
  const colDye = dyeStrength > 0 ? dropColumnDye(N) * dyeStrength : 0;
  const rate = Math.max(0, kRate) * toolPourFactor('splatter');
  const gCover = sim.gpu?.coverMetres;

  for (const d of drops) {
    if (pours) {
      const share = pourShare(d.dropR / N, rate * (d.dropR * d.dropR / Math.max(1e-6, sumR2)), seconds, gCover);
      if (share > 0) {
        sim.gpu!.pour!((d.px + 0.5) / N, (d.py + 0.5) / N, d.dropR / N, share, sp, true, what);
        if (colDye > 0) layDomeDye(sim, d.px, d.py, d.dropR, colDye * share, r, g, b);
      }
    } else {
      const E = Math.ceil(d.dropR);
      for (let dy = -E; dy <= E; dy++) {
        for (let dx = -E; dx <= E; dx++) {
          const dd = Math.sqrt(dx * dx + dy * dy);
          if (dd > d.dropR) continue;
          const nx = d.px + dx, ny = d.py + dy;
          if (nx < 1 || nx >= N - 1 || ny < 1 || ny >= N - 1) continue;
          const w = 1 - dd / d.dropR;
          if (dyeStrength > 0 && amount > 0) sim.addDensity(nx, ny, amount * dyeStrength * w, r, g, b);
        }
      }
    }
  }
  if (what) {
    const first = drops[0];
    sim.liquid.deposit(first.px, first.py, reachR, what, depositRate, seconds, !pours);
  }
}

/**
 * Streak (`18c-3b`): volume poured along a drawn stroke with tangential brush
 * momentum along the stroke axis (no radial velocity kick). `seconds` as the
 * spray's: the hand's streak is a sixtieth's, once a sixtieth (PLAN 46e-7).
 */
export function layStreak(
  sim: FluidSimulation,
  x: number, y: number, dx: number, dy: number, len: number,
  amount: number, dyeStrength: number, r: number, g: number, b: number,
  volume = true, what?: LiquidDeposit, reachR = 2 * GRID_SCALE, depositRate = 1, kRate = 1, vScale = 1,
  seconds = sim.dtSeconds,
): void {
  const N = sim.size;
  const mvLen = hypot(dx, dy) || 1;
  const nxDir = dx / mvLen, nyDir = dy / mvLen;
  const pours = volume && pouring(sim) && kRate > 0;
  const sp = what ? speciesOf(what) : null;

  if (pours) {
    const segs = Math.max(3, Math.min(7, Math.round(len / (2 * GRID_SCALE))));
    const segR = Math.max(1.5, 1.8 * GRID_SCALE);
    const colDye = dyeStrength > 0 ? dropColumnDye(N) * dyeStrength : 0;
    const rate = Math.max(0, kRate) * toolPourFactor('streak');
    const gCover = sim.gpu?.coverMetres;
    for (let s = 0; s < segs; s++) {
      const u = segs > 1 ? (2 * s / (segs - 1) - 1) : 0;
      const sx = Math.round(x + nxDir * u * len * 0.75);
      const sy = Math.round(y + nyDir * u * len * 0.75);
      if (sx < 1 || sx >= N - 1 || sy < 1 || sy >= N - 1) continue;
      const wt = Math.max(0.25, 1 - Math.abs(u) * 0.7);
      const share = pourShare(segR / N, (rate / segs) * wt, seconds, gCover);
      if (share > 0) {
        sim.gpu!.pour!((sx + 0.5) / N, (sy + 0.5) / N, segR / N, share, sp, true, what);
        if (colDye > 0) layDomeDye(sim, sx, sy, segR, colDye * share, r, g, b);
      }
      sim.addVelocity(sx, sy, nxDir * 0.3 * wt * vScale, nyDir * 0.3 * wt * vScale);
    }
  } else {
    for (let t = -len; t <= len; t += 0.8) {
      const sx = Math.floor(x + nxDir * t);
      const sy = Math.floor(y + nyDir * t);
      if (sx < 1 || sx >= N - 1 || sy < 1 || sy >= N - 1) continue;
      const w = 1.0 - Math.abs(t) / len;
      if (dyeStrength > 0 && amount > 0) sim.addDensity(sx, sy, amount * dyeStrength * w, r, g, b);
      sim.addVelocity(sx, sy, nxDir * 0.3 * w * vScale, nyDir * 0.3 * w * vScale);
    }
  }
  if (what) sim.liquid.deposit(x, y, reachR, what, depositRate, seconds, !pours);
}

/**
 * Jug/stream horizontal impact momentum (`18a-20`): when pouring while dragging
 * the hand (`dx, dy`), the stream lands with horizontal momentum scaled by
 * stream rate and fall speed (height × tilt aimed by drag), throwing liquid along the drag.
 * A push a step, so `share` of it (the step's share of a sixtieth: PLAN 46e-7 above sixty, 46e-7b at thirty).
 */
export function streamMomentum(
  sim: FluidSimulation,
  x: number, y: number, radius: number, rate: number, dropHeight: number,
  dx: number, dy: number, share = 1,
): void {
  const drag = hypot(dx, dy);
  if (!(drag > 1e-4) || !(rate > 0)) return;
  const N = sim.size;
  const nx = dx / drag, ny = dy / drag;
  const H = Math.max(0, Math.min(2, dropHeight)) * DROP_HEIGHT_METRES;
  const vFall = Math.sqrt(2 * 9.81 * H);
  // Tilted impact factor from drag aim plus carry speed from hand motion.
  const mag = (0.08 + 0.05 * vFall) * Math.min(2.5, Math.max(0.4, rate)) * share;
  const E = Math.max(1, Math.round(radius));
  for (let ddy = -E; ddy <= E; ddy++) {
    for (let ddx = -E; ddx <= E; ddx++) {
      const dd = Math.sqrt(ddx * ddx + ddy * ddy);
      if (dd > E) continue;
      const px = Math.round(x) + ddx, py = Math.round(y) + ddy;
      if (px < 1 || px >= N - 1 || py < 1 || py >= N - 1) continue;
      const w = Math.pow(1 - dd / E, 1.5);
      sim.addVelocity(px, py, nx * mag * w, ny * mag * w);
    }
  }
}

/**
 * Shared held/replayed bottle pour (`18c-5`, `18c-11`, `18a-20`): volume stream
 * via `layStream` plus horizontal impact momentum from hand drag & height.
 * `share` is the step's share of a sixtieth, for the push a step (the stream
 * holds its own per second): a held pour passes `stepShare` (PLAN 46e-7b), a
 * replayed gesture, laid once an event, 1.
 */
export function layPour(
  sim: FluidSimulation,
  x: number, y: number, injectRadius: number | undefined, injectAmount: number | undefined,
  dyeConc: number, r: number, g: number, b: number, heat: number,
  what: LiquidDeposit | undefined, kAmount: number, dropHeight: number,
  dx: number, dy: number, handDir?: { blowDir?: BlowDir }, isFirstStep = false, stationaryRing = false,
  share = 1,
): void {
  const pourR = Math.max(4 * GRID_SCALE, Math.round((injectRadius ?? 4) * GRID_SCALE));
  const rate = kAmount * toolPourFactor('pour');
  const amt = (injectAmount ?? 0.8) * rate;
  layStream(sim, x, y, pourR, amt, dyeConc, r, g, b, heat, what, rate);
  let aimDx = dx, aimDy = dy;
  if (handDir) {
    const now = performance.now();
    const dir = handDir.blowDir = blowStep(handDir.blowDir, x, y, dx, dy, now, isFirstStep, 0.25, share);
    const aim = blowGoing(dir, now);
    if (aim) { aimDx = dir.x; aimDy = dir.y; }
  }
  if (aimDx || aimDy) {
    streamMomentum(sim, x, y, pourR, rate, dropHeight, aimDx, aimDy, share);
  } else if (stationaryRing) {
    const S = sim.size;
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const px = x + ox, py = y + oy;
      if (px >= 1 && px < S - 1 && py >= 1 && py < S - 1) sim.addVelocity(px, py, ox * 0.05 * share, oy * 0.05 * share);
    }
  }
}
