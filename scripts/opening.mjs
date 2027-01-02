#!/usr/bin/env node
/*
  A look's opening picture varies, by a dial, and can be kept the same (PLAN 59-55).

  What was asked. The owner, 2026-12-24: "can we add some randomness and range
  into each of the intro images for each look on the presets. You should be
  able to always use the same image but also have it vary at startup so it
  stays fresh."

  What was there. A look's opening is blobs of dye at places typed into the
  lay (sim/fluidSimulation.ts layLook). The night's seed moved what the lay
  draws by dice (the dish's angle, the scatter of small drops), never those
  places, so the composition was the same every night.

  What this checks, on the CPU's lay with no device, for every built-in look:

    (a) With no variety the lay is what it was. The blob moved out of the
        solver's file (sim/openingPicture.ts `splat`) is the old one to the
        cell, against the old loop kept here, and a lay with no variety draws
        nothing from the opening's stream.
    (b) With variety the picture moves, and by a dial: the dye that lands
        somewhere else rises with the dial on the looks laid through blobs.
        The looks it does not move are counted and named, not passed over.
    (c) It stays the same look: the dish holds about the dye it held, and the
        brightest point is about as bright.
    (d) A look with areas keeps its pools on its areas, where the music acts.
    (e) The map is smooth and never folds, so a line of drops stays a line.
    (f) The same seed lays the same opening twice, and the map itself is
        another on another night: its slide, zoom, bend and swell each move.
    (g) Same Opening, through the plate's own lay and hand-over (the engine's
        functions, run here on a plate with no device): on a cut and on a
        fade two nights open on the same plate, with the control that they do
        not when the switch is off; the look after a kept one is the night's
        again, by a cut and by a fade; a palette chosen keeps the picture's map.
    (h) What reaches the plate: the page's `lookPhase` carries both, every
        built-in look has a variety above nothing, Evolve does not wander it.

  Bars are written here as numbers, not read from the code they judge.

  What a device draws from the plate is not measured here, and neither is
  how an opening looks: pictures of every look at three seeds are made by
  `npm run opening -- --pics <dir>` for a person to look at.
*/
import './gpunames.mjs';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { FluidSimulation } from '../src/sim/fluidSimulation.ts';
import { GRID_SIZE, GRID_SCALE } from '../src/sim/constants.ts';
import { setShowSeed, restartStreams, stream, streamDraws } from '../src/lib/rng.ts';
import { PRESETS as SHELF } from '../src/presets.ts';
import { HELD_PRESETS } from '../src/lib/lavaHold.ts';
import { REMADE_LOOKS } from '../src/lib/remadeLooks.ts';
import { plateAreas } from '../src/lib/plateAreas.ts';
import { plateLook } from '../src/presetPlate.ts';
import { openLook, OPENING_STREAMS, OPENING_SEED } from '../src/lib/openingSame.ts';
import { makeLay } from '../src/engine/lay.ts';
import { makeBuild } from '../src/engine/build.ts';
import { makeStepHandover } from '../src/engine/frame/stepHandover.ts';
import { recolourHandoff } from '../src/engine/paletteRecolour.ts';
import { lookPhase } from '../src/lib/lookBuild.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { DRIFTABLE } from '../src/lib/drift.ts';
import { OPENING_VARIETY } from '../src/presetsOpening.ts';
import { splat, drawOpening, placeBlob } from '../src/sim/openingPicture.ts';

// The old Galaxy too, kept aside because Howlround and Scan Relief are made from it: its lay is theirs.
const PRESETS = [...SHELF, ...HELD_PRESETS.filter(p => REMADE_LOOKS[p.id])];

let failed = 0;
const check = (ok, name, detail) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`);
  if (!ok) failed++;
};
const S = GRID_SIZE;
/** The looks laid on the solver and not on the CPU's plate. */
const PAINTED = new Set();
const f = (x, d = 3) => Number(x).toFixed(d);

// A look laid as the plate lays it: its dice started from (seed, look), held when asked, then the lay.
const lay = (id, seed, variety, same = false) => {
  setShowSeed(seed);
  restartStreams(`look:${id}`, 'plate.');
  openLook(`look:${id}`, same);
  const sim = new FluidSimulation(S, 0, 0, 0.1);
  sim.seedPreset(id, () => 0, null, variety);
  if (total(sim.density) > 0) return sim;
  /*
    A look painted with a brush lays nothing on the CPU's plate: it is laid on the solver, at the solver's grid
    (SolverSeeds.layPainted). So a look that came out blank is laid again with a solver that keeps what it is handed,
    and that is brought down to the CPU's cells, by which every bar here is measured. A look with no dye stays blank.
  */
  const n = 2 * S; let dye = null;
  const own = { N: n, layDye: (d) => { dye = d; return true; }, layShare: () => true };
  setShowSeed(seed);
  restartStreams(`look:${id}`, 'plate.');
  openLook(`look:${id}`, same);
  const drawn = new FluidSimulation(S, 0, 0, 0.1);
  drawn.attachGpu(new Proxy(own, { get: (o, k) => (k in o ? o[k] : () => undefined), has: () => true }));
  drawn.seedPreset(id, () => 0, null, variety);
  if (dye) PAINTED.add(id);
  if (dye) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (x >> 1) + (y >> 1) * S, j = (x + y * n) * 4;
    drawn.density[i] += dye[j + 3] / 4; drawn.densityR[i] += dye[j] / 4; drawn.densityG[i] += dye[j + 1] / 4; drawn.densityB[i] += dye[j + 2] / 4;
  }
  return drawn;
};
const FIELDS = ['density', 'densityR', 'densityG', 'densityB', 'vx', 'vy', 'temp'];
const sameCells = (a, b) => FIELDS.every((k) => { const x = a[k], y = b[k]; for (let i = 0; i < x.length; i++) if (!Object.is(x[i], y[i])) return false; return true; });
const total = (d) => { let t = 0; for (let i = 0; i < d.length; i++) t += d[i]; return t; };
const peak = (d) => { let m = 0; for (let i = 0; i < d.length; i++) if (d[i] > m) m = d[i]; return m; };
/** The share of the dye that lies somewhere else: half the summed difference over the mean total, 0 the same plate, 1 no cell shared. */
const moved = (a, b) => {
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff += Math.abs(a[i] - b[i]);
  const t = (total(a) + total(b)) / 2;
  return t > 0 ? diff / (2 * t) : 0;
};

// ── (a) no variety: the old blob, and nothing drawn ──
{
  // The loop as it stood in FluidSimulation.splatBlob before it moved.
  const old = (sim, cx, cy, radius, amount) => {
    radius *= GRID_SCALE;
    const rCeil = Math.ceil(radius * 2.6), rLimit2 = rCeil * rCeil;
    for (let dy = -rCeil; dy <= rCeil; dy++) for (let dx = -rCeil; dx <= rCeil; dx++) {
      const dist2 = dx * dx + dy * dy;
      if (dist2 > rLimit2) continue;
      const nx = Math.floor(cx) + dx, ny = Math.floor(cy) + dy;
      if (nx < 1 || nx >= sim.size - 1 || ny < 1 || ny >= sim.size - 1) continue;
      const w = Math.exp(-dist2 / (2 * radius * radius));
      if (w < 0.01) continue;
      sim.addDensity(nx, ny, amount * w, 1, 0.5, 0.2);
    }
  };
  const plate = () => ({ size: S, opening: null, d: new Float64Array(S * S), addDensity(x, y, a) { this.d[x + y * S] += a; } });
  const a = plate(), b = plate();
  const dice = stream('check.opening.blobs');
  let blobs = 0;
  for (let i = 0; i < 400; i++) {
    const cx = dice.range(-10, S + 10), cy = dice.range(-10, S + 10), r = dice.range(0.4, 30), amt = dice.range(0.05, 6);
    splat(a, cx, cy, r, amt, 1, 0.5, 0.2); old(b, cx, cy, r, amt); blobs++;
  }
  let off = 0;
  for (let i = 0; i < a.d.length; i++) if (!Object.is(a.d[i], b.d[i])) off++;
  check(off === 0 && total(a.d) > 0, '(a) with no map the blob is the old one, cell for cell', `${blobs} blobs, ${off} cells differ`);

  setShowSeed(7);
  restartStreams('look:classic', 'plate.');
  const before = streamDraws('plate.opening.0');
  const fluidBefore = streamDraws('plate.fluid.0');
  const none = drawOpening(0, 0);
  const fluidKept = streamDraws('plate.fluid.0') === fluidBefore;
  new FluidSimulation(S, 0, 0, 0.1).seedPreset('galaxy', () => 0);
  const after = streamDraws('plate.opening.0');
  const drawn = (drawOpening(1, 0), streamDraws('plate.opening.0'));
  check((before ?? 0) === 0 && (after ?? 0) === 0 && none === null && fluidKept && drawn > 0, '(a) a lay with no variety draws nothing from the opening\'s stream, nor from the lay\'s',
    `draws before ${before ?? 'no stream'}, after ${after ?? 'no stream'}; the control, a map at the full dial, draws ${drawn}`);
}

// ── (b) (c) (d) every look, at the house variety and at the full dial ──
const SEEDS = [1, 2, 3];
const rows = [];
for (const p of PRESETS) {
  const areas = plateAreas(plateLook(p.id));
  const row = { id: p.id, areas: !!areas, half: 0, full: 0, night: 0, fill: [1, 1], peak: [1, 1], offArea: 0, mapOk: true };
  let base0 = null;
  for (const seed of SEEDS) {
    const still = lay(p.id, seed, 0), half = lay(p.id, seed, p.settings.openingVariety ?? 0), full = lay(p.id, seed, 1);
    const t0 = total(still.density);
    if (!(t0 > 0)) { row.blank = true; break; }
    row.half += moved(still.density, half.density) / SEEDS.length;
    row.full += moved(still.density, full.density) / SEEDS.length;
    if (base0) row.night = Math.max(row.night, moved(base0.density, still.density));
    base0 ??= still;
    for (const v of [half, full]) {
      const fill = total(v.density) / t0, pk = peak(v.density) / peak(still.density);
      row.fill = [Math.min(row.fill[0], fill), Math.max(row.fill[1], fill)];
      row.peak = [Math.min(row.peak[0], pk), Math.max(row.peak[1], pk)];
    }
    if (areas) {
      /*
        How far the dye round each area moved, as a share of the area's radius:
        the centre of the dye within one and a half radii of the area's centre,
        with no variety against the full dial. Not "how much dye stands on the
        area's disc": Jellyfish Bloom's bells are laid beside their areas' centres
        with their rims across the disc's edge, so a 1% move swung that number
        from 0.22 to 1.64 of itself while the bell's centre moved 0.02 of the plate.
      */
      const centre = (sim, a) => {
        let t = 0, cx = 0, cy = 0;
        const r = a.r * S * 1.5, x0 = a.x * S, y0 = a.y * S;
        for (let y = Math.max(0, Math.floor(y0 - r)); y <= Math.min(S - 1, Math.ceil(y0 + r)); y++) {
          for (let x = Math.max(0, Math.floor(x0 - r)); x <= Math.min(S - 1, Math.ceil(x0 + r)); x++) {
            if ((x - x0) ** 2 + (y - y0) ** 2 > r * r) continue;
            const d = sim.density[x + y * S]; t += d; cx += d * x; cy += d * y;
          }
        }
        return t > 0 ? [cx / t / S, cy / t / S] : null;
      };
      for (const a of areas) {
        const was = centre(still, a), now = centre(full, a);
        if (was && !now) row.offArea = Infinity; // the pool is gone from its area
        if (was && now) row.offArea = Math.max(row.offArea, Math.hypot(now[0] - was[0], now[1] - was[1]) / a.r);
      }
      // And the map the plate drew for it: no slide, no zoom, a bend sized from its smallest area.
      const o = full.opening;
      const least = Math.min(...areas.map(a => a.r)); // worked out here, not by the code's own helper
      row.mapOk &&= !!o && o.slideX === 0 && o.slideY === 0 && o.zoom === 1 && o.bend <= 0.25 * least + 1e-12 && o.bend >= Math.min(0.03, 0.25 * least) - 1e-12;
    } else row.mapOk &&= !!full.opening && full.opening.bend === 0.05;
  }
  rows.push(row);
}
const laid = rows.filter(r => !r.blank);
const moving = laid.filter(r => r.full > 0.02);
const stillLooks = laid.filter(r => r.full <= 0.02).map(r => r.id);
const blank = rows.filter(r => r.blank).map(r => r.id);
const mean = (list, k) => list.reduce((t, r) => t + r[k], 0) / Math.max(1, list.length);
/*
  The looks the dial does not move yet, by name (PLAN 59-55a): their dye is laid by other means than
  blobs (the plain and oil-crowd lays, a reaction's field, a pattern with no dye). A look that
  joins either list is a look whose opening stopped varying, and fails here rather than being counted.
*/
const KNOWN_STILL = ['classic', 'pop-mandala', 'chemical-clock', 'clock-glass', 'splodascope', 'bead-mandala', 'foam-cells', 'moire-star', 'moire-waves', 'moire-ripple', 'cut-gels', 'broken-signal'];
const KNOWN_BLANK = ['drifting-light', 'spark-field', 'foam-light'];
const newStill = stillLooks.filter(id => !KNOWN_STILL.includes(id)), newBlank = blank.filter(id => !KNOWN_BLANK.includes(id));
check(PRESETS.length > 60 && newBlank.length === 0, 'the looks were read', `${PRESETS.length}, ${laid.length} lay dye (${laid.length - PAINTED.size} on the CPU's plate, ${[...PAINTED].join(', ')} on the solver's), ${blank.length} lay none here (${blank.join(', ')})${newBlank.length ? `; NEW: ${newBlank.join(', ')}` : ''}`);
check(moving.length >= 50 && newStill.length === 0, '(b) the dial moves the opening of every look laid through blobs',
  `${moving.length} of ${laid.length} move at the full dial (more than 0.02 of their dye lands elsewhere)`
  + (newStill.length ? `; STOPPED MOVING: ${newStill.join(', ')}` : `; the ${stillLooks.length} known not to (59-55a): ${stillLooks.join(', ')}`));
const houseMean = mean(moving, 'half'), fullMean = mean(moving, 'full');
const faint = moving.filter(r => r.half < 0.01).map(r => `${r.id} ${f(r.half)}`);
check(houseMean >= 0.10 && faint.length === 0, '(b) at the looks\' own setting the opening visibly moves',
  faint.length ? `under 0.01: ${faint.join(', ')}` : `dye landing elsewhere, mean ${f(houseMean)} (bar 0.10) with each look laid at its own Opening Variety, least ${f(Math.min(...moving.map(r => r.half)))}; ${f(fullMean)} at 1`);
const backwards = moving.filter(r => r.full <= r.half).map(r => r.id);
check(backwards.length === 0, '(b) more dial, more moved, on every look it moves', backwards.length ? backwards.join(', ') : `${moving.length} of ${moving.length}`);
const nightMean = mean(moving.filter(r => !r.areas), 'night'), nightAreas = mean(moving.filter(r => r.areas), 'night');
console.log(`     for scale: with no variety, two nights' plates of one look differ by ${f(nightMean)} without areas (the scatter's dice; the dish's turn is the frame's and not in this number) and ${f(nightAreas)} with`);
const fillLo = Math.min(...laid.map(r => r.fill[0])), fillHi = Math.max(...laid.map(r => r.fill[1]));
const peakLo = Math.min(...laid.map(r => r.peak[0])), peakHi = Math.max(...laid.map(r => r.peak[1]));
check(fillLo > 0.70 && fillHi < 1.40, '(c) the dish keeps about its dye at any dial',
  `the fill is ${f(fillLo, 2)} to ${f(fillHi, 2)} of the unvaried lay's over ${laid.length} looks and ${SEEDS.length} seeds (bar 0.70 to 1.40)`);
check(peakLo > 0.5 && peakHi < 2, '(c) the brightest point stays within a stop', `${f(peakLo, 2)} to ${f(peakHi, 2)} of the unvaried lay's`);
const areaRows = laid.filter(r => r.areas);
const offArea = areaRows.filter(r => r.offArea > 0.4).map(r => `${r.id} ${f(r.offArea, 2)}`);
const wrongMap = laid.filter(r => !r.mapOk).map(r => r.id);
check(areaRows.length >= 10 && offArea.length === 0 && wrongMap.length === 0, '(d) at the full dial a look with areas keeps its pools on its areas',
  offArea.length || wrongMap.length ? `moved too far: ${offArea.join(', ') || 'none'}; wrong map: ${wrongMap.join(', ') || 'none'}`
    : `${areaRows.length} looks: the dye round an area moves at most ${f(Math.max(...areaRows.map(r => r.offArea)), 2)} of that area's radius (bar 0.40), and each is laid unslid, unzoomed, bent by a quarter of its smallest area or 0.03 of the plate, whichever is less`);
const areaMoving = areaRows.filter(r => moving.includes(r));
check(areaMoving.length >= 10 && Math.min(...areaMoving.map(r => r.full)) > 0.02, '(d) and still opens differently', `${areaMoving.length} looks with areas move, the least by ${f(Math.min(...areaMoving.map(r => r.full)))} of its dye at the full dial (bar 0.02)`);

// ── (e) the map: bounded, smooth, never folded ──
{
  setShowSeed(11);
  const out = new Float64Array(3), dx = new Float64Array(3), dy = new Float64Array(3);
  // The smallest area any look has: the look the bend has least room on.
  const SMALLEST = Math.min(...PRESETS.flatMap(p => (plateAreas(plateLook(p.id)) ?? []).map(a => a.r)));
  let worstShift = 0, worstArea = 0, minDet = Infinity, maxStretch = 0, swLo = Infinity, swHi = 0;
  const h = 0.01 * S;
  for (let n = 0; n < 300; n++) {
    restartStreams(`look:map-${n}`, 'plate.');
    for (const areas of [false, true]) {
      const o = drawOpening(1, areas ? SMALLEST : 0);
      for (let gy = 0.05; gy < 1; gy += 0.05) for (let gx = 0.05; gx < 1; gx += 0.05) {
        const x = gx * S, y = gy * S;
        placeBlob(o, S, x, y, out); placeBlob(o, S, x + h, y, dx); placeBlob(o, S, x, y + h, dy);
        const shift = Math.hypot(out[0] - x, out[1] - y) / S;
        if (areas) worstArea = Math.max(worstArea, shift); else worstShift = Math.max(worstShift, shift);
        const a = (dx[0] - out[0]) / h, b = (dy[0] - out[0]) / h, c = (dx[1] - out[1]) / h, d = (dy[1] - out[1]) / h;
        minDet = Math.min(minDet, a * d - b * c);
        maxStretch = Math.max(maxStretch, Math.hypot(a, c), Math.hypot(b, d));
        swLo = Math.min(swLo, out[2]); swHi = Math.max(swHi, out[2]);
      }
    }
  }
  const reach = 0.29; // a corner blob: the slide, half the zoom and the bend, on both axes, at the full dial
  check(worstArea <= 0.4 * SMALLEST && worstArea > 0.2 * SMALLEST && worstShift <= reach && worstShift > 0.15,
    '(e) a pool moves no further than the dial allows',
    `at 1 the look with the smallest area (radius ${f(SMALLEST)} of the plate) moves a blob at most ${f(worstArea)} (bar 0.2 to 0.4 of that radius); a look without areas ${f(worstShift)} (bar 0.15 to ${f(reach, 2)})`);
  check(minDet > 0.2 && maxStretch < 2 && swLo < 0.8 && swLo > 0.6 && swHi > 1.2 && swHi < 1.45, '(e) the map never folds, neighbours move together, and pools swell and shrink',
    `over 300 maps the smallest area a patch keeps is ${f(minDet, 2)} of its own (0 would be a fold), the longest stretch ${f(maxStretch, 2)}x; a pool is laid ${f(swLo, 2)} to ${f(swHi, 2)} as wide`);
}

// ── (f) the dice: one seed one opening, and the map itself another each night ──
const IDS = ['galaxy', 'red-cabbage', 'roy', 'poster-1969', 'macro-bead'];
{
  const missing = IDS.filter(id => !PRESETS.some(p => p.id === id));
  const again = IDS.filter(id => !sameCells(lay(id, 5, 0.5), lay(id, 5, 0.5)));
  check(missing.length === 0 && again.length === 0, '(f) one seed lays one opening', missing.length ? `not a look: ${missing.join(', ')}` : `${IDS.length} looks laid twice on seed 5, ${again.length} differ`);

  // The map's own parts over forty nights of one look, so the scatter's dice cannot stand in for it.
  const out = new Float64Array(3);
  const span = (list) => Math.max(...list) - Math.min(...list);
  const nights = (areaR) => {
    const maps = [], at = [];
    for (let seed = 1; seed <= 40; seed++) {
      setShowSeed(seed); restartStreams('look:galaxy', 'plate.');
      const o = drawOpening(1, areaR); maps.push(o);
      placeBlob(o, S, 0.3 * S, 0.6 * S, out); at.push([out[0] / S, out[1] / S, out[2]]);
    }
    return { maps, x: span(at.map(p => p[0])), y: span(at.map(p => p[1])), w: span(at.map(p => p[2])) };
  };
  const free = nights(0), held = nights(0.05);
  const sx = free.maps.map(o => o.slideX), sy = free.maps.map(o => o.slideY), z = free.maps.map(o => o.zoom);
  const phases = new Set(free.maps.flatMap(o => [o.wx.at, o.wy.at, o.ws.at]).map(v => v.toFixed(6))).size;
  check(Math.min(...sx) < -0.06 && Math.max(...sx) > 0.06 && Math.min(...sy) < -0.06 && Math.max(...sy) > 0.06
    && Math.min(...z) < 0.90 && Math.max(...z) > 1.10 && phases === 120 && free.x > 0.15 && free.y > 0.15 && free.w > 0.3,
  '(f) on another night the map is another: slide, zoom, bend and swell each move',
  `over 40 seeds at the full dial the slide runs ${f(Math.min(...sx), 2)} to ${f(Math.max(...sx), 2)} and ${f(Math.min(...sy), 2)} to ${f(Math.max(...sy), 2)} (bar past 0.06 each way), the zoom ${f(Math.min(...z), 2)} to ${f(Math.max(...z), 2)} (bar past 0.90 and 1.10), ${phases} of 120 wave phases differ; one blob lands across ${f(free.x, 2)} by ${f(free.y, 2)} of the plate (bar 0.15) and is laid over a range of ${f(free.w, 2)} in width (bar 0.3)`);
  check(held.maps.every(o => o.slideX === 0 && o.zoom === 1) && held.x > 0.012 && held.y > 0.012 && held.x < 0.03 && held.w > 0.3,
    '(f) and on a look with areas, within its areas', `with a smallest area of 0.05 the same blob lands across ${f(held.x, 3)} by ${f(held.y, 3)} of the plate (bar 0.012 to 0.03)`);
}

// ── (g) Same Opening, through the engine's own lay and hand-over ──
{
  globalThis.window ??= {}; // doseLiquid reads a test hook off it
  const P = (v, same) => ({ phaseAmount: 0, phaseScale: 0.4, openingVariety: v, openingSame: same });
  // A plate as the engine holds one: the refs the lay and the hand-over read, anything else an empty ref.
  const plate = () => {
    const sim = new FluidSimulation(S, 0, 0, 0.1);
    const refs = {
      fluidsRef: { current: [sim] }, backDyesRef: { current: null }, inkTitleRef: { current: { reveal: {} } }, bubblesRef: { current: { clear() {} } },
      rotationAnglesRef: { current: [0] }, spinVelRef: { current: [0] }, dishSpinRef: { current: [0] }, liquidSpinRef: { current: [0] }, autoSpinRef: { current: [null] },
      paletteWindowRef: { current: { size: null, lead: 0 } }, harmonyLockRef: { current: null }, macroCamRef: { current: { reset() {} } }, dropMoveRef: { current: [] },
    };
    const inbox = { settingsRef: { current: DEFAULT_SETTINGS } };
    const state = new Proxy(refs, { get: (t, k) => (t[k] ??= { current: null }) });
    const harmonyFromContract = () => [0, 1, 2];
    const { layPlate } = makeLay(state, inbox, { noise2D: () => 0, layAreaLiquids() {}, harmonyFromContract }, makeBuild(state, inbox, harmonyFromContract));
    const step = makeStepHandover(new Proxy(refs, {
      get: (t, k) => (k === 'noise2D' ? () => 0 : k === 'settingsRef' ? inbox.settingsRef : k === 'isActiveRef' ? { current: true }
        : k === 'layAreaLiquids' || k === 'pourIntoArea' ? () => {} : (t[k] ??= { current: null })),
    }));
    return { sim, refs, layPlate, step };
  };
  const cut = (id, seed, phase) => { setShowSeed(seed); const p = plate(); p.layPlate(id, false, phase); return { d: p.sim.density.slice(), angle: p.refs.rotationAnglesRef.current[0], p }; };
  // Fades after a cut to Classic: each look comes in by the hand-over, whose seed (the incoming picture) is what is compared.
  const fades = (seed, list, first = ['classic', P(0.5, false)]) => {
    setShowSeed(seed);
    const p = plate();
    p.layPlate(first[0], false, first[1]);
    p.refs.drainFrameRef.current = 0;
    let last = null;
    const capture = p.sim.captureSeed.bind(p.sim);
    p.sim.captureSeed = (fn) => (last = capture(fn));
    for (const [id, phase] of list) {
      p.refs.livePresetRef.current = id;
      const now = performance.now();
      p.refs.handoffRef.current = { start: now, dur: 1000, last: now, poured: 0, dosed: 0, seeds: null, phase };
      try { p.step(); } catch { /* the step goes on to parts of the frame this plate does not have; the seed is taken first */ }
    }
    return { seed: last?.[0] ?? new Float32Array(1), p };
  };
  const two = (run) => moved(run(5), run(6));

  const cutOn = [cut('galaxy', 5, P(0.5, true)), cut('galaxy', 6, P(0.5, true))], cutOff = [cut('galaxy', 5, P(0.5, false)), cut('galaxy', 6, P(0.5, false))];
  check(moved(cutOn[0].d, cutOn[1].d) === 0 && cutOn[0].angle === cutOn[1].angle && total(cutOn[0].d) > 0
    && moved(cutOff[0].d, cutOff[1].d) > 0.05 && cutOff[0].angle !== cutOff[1].angle,
  '(g) a cut to a look with Same Opening: two nights, one plate, one dish angle',
  `Galaxy on seeds 5 and 6 through layPlate: ${f(moved(cutOn[0].d, cutOn[1].d), 4)} of the dye elsewhere with the switch on, ${f(moved(cutOff[0].d, cutOff[1].d), 4)} with it off (the control, bar 0.05), laid from ${OPENING_SEED}`);
  const vary = moved(cut('galaxy', 5, P(0, false)).d, cut('galaxy', 5, P(0.5, false)).d), bySettings = (() => {
    setShowSeed(5); const p = plate(); p.layPlate('galaxy'); return p.sim.opening;
  })();
  check(vary > 0.05 && bySettings === null, '(g) the plate\'s lay takes the variety that came with the look', `seed 5, Galaxy at 0 against 0.5: ${f(vary, 4)} elsewhere (bar 0.05); with no look's words it reads the plate's settings (0, no map)`);

  const fadeOn = two(seed => fades(seed, [['galaxy', P(0.5, true)]]).seed), fadeOff = two(seed => fades(seed, [['galaxy', P(0.5, false)]]).seed);
  // Not exactly nothing: the incoming picture is laid over the night's own old plate and taken back out (captureSeed), in 32-bit sums.
  check(fadeOn < 1e-5 && fadeOff > 0.05, '(g) a fade to a look with Same Opening: two nights, one picture',
    `through the hand-over: ${fadeOn.toExponential(1)} of the dye elsewhere with the switch on (bar 1e-5, the rounding of a picture laid over another night's plate), ${f(fadeOff, 4)} with it off (bar 0.05)`);
  const afterFade = two(seed => fades(seed, [['roy', P(0.5, true)], ['galaxy', P(0.5, false)]]).seed);
  const afterCut = two(seed => fades(seed, [['galaxy', P(0.5, false)]], ['roy', P(0.5, true)]).seed);
  const afterNone = two(seed => fades(seed, [['roy', P(0.5, false)], ['galaxy', P(0.5, false)]]).seed);
  const thenCut = moved(...[5, 6].map((seed) => { setShowSeed(seed); const p = plate(); p.layPlate('roy', false, P(0.5, true)); p.layPlate('galaxy', false, P(0.5, false)); return p.sim.density; }));
  check(afterFade > 0.05 && afterCut > 0.05 && thenCut > 0.05 && afterNone > 0.05, '(g) the hold lasts one look: the look after a kept one is the night\'s again',
    `Galaxy with the switch off, seeds 5 and 6: ${f(afterFade, 4)} elsewhere faded in after Roy kept by a fade, ${f(afterCut, 4)} after Roy kept by a cut, ${f(thenCut, 4)} cut to after it; ${f(afterNone, 4)} with nothing kept before it (bar 0.05 each)`);

  // What the hold leaves alone.
  const draw = (seed, same, name) => { setShowSeed(seed); restartStreams('look:classic', 'plate.'); openLook('look:classic', same); return stream(name).float(); };
  const names = ['plate.evolve', 'plate.music', 'plate.hands', 'plate.chemistry'];
  const tonight = names.filter(n => draw(5, true, n) !== draw(6, true, n));
  const kept = ['plate.fluid.0', 'plate.opening.0', 'plate.lay', 'plate.palette', 'plate.liquids', 'plate.fluid.1'];
  const fixed = kept.filter(n => draw(5, true, n) === draw(6, true, n)), loose = kept.filter(n => draw(5, false, n) !== draw(6, false, n));
  check(tonight.length === names.length && fixed.length === kept.length && loose.length === kept.length, '(g) only the opening\'s dice are held; the show after it is tonight\'s',
    `${fixed.length} of ${kept.length} opening streams the same on two seeds with the switch on and ${loose.length} differ with it off (${OPENING_STREAMS.join(' ')}); ${tonight.length} of ${names.length} others differ either way`);

  // A palette chosen: the new colours rise through the map the picture was laid with.
  const recolour = (during) => {
    const { p } = fades(5, [['galaxy', P(0.5, false)]]);
    const map = p.sim.opening, drawsBefore = streamDraws('plate.opening.0');
    const now = performance.now();
    const running = during ? p.refs.handoffRef.current : null;
    p.refs.handoffRef.current = recolourHandoff(running, now, 2);
    try { p.step(); } catch { /* as above */ }
    return !!map && p.sim.opening === map && streamDraws('plate.opening.0') === drawsBefore;
  };
  check(recolour(false) && recolour(true), '(g) a palette chosen keeps the picture where it is', 'the plate\'s map is the same object and nothing more is drawn for it, after the fade and during it');
}

// ── (h) what reaches the plate ──
{
  const sent = lookPhase({ openingVariety: 0.35, openingSame: true }), bare = lookPhase({});
  const app = readFileSync('src/App.tsx', 'utf8');
  const calls = (app.match(/applyPreset\([^;]*lookPhase\(/g) ?? []).length;
  check(sent.openingVariety === 0.35 && sent.openingSame === true && bare.openingVariety === 0 && bare.openingSame === false && calls >= 2,
    '(h) the page sends both with the look, before its settings arrive', `lookPhase (lib/lookBuild.ts) carries them; ${calls} of App's applyPreset calls pass it`);
  const none = PRESETS.filter(p => !(p.settings.openingVariety > 0) && !p.settings.openingSame).map(p => p.id);
  const at = PRESETS.filter(p => p.settings.openingVariety === 0.5).length;
  check(none.length === 0 && at >= 60 && OPENING_VARIETY === 0.5, '(h) every built-in look has a variety above nothing', none.length ? none.join(', ') : `${at} of ${PRESETS.length} at 0.5`);
  const old = lookPhase({ ...DEFAULT_SETTINGS });
  check(old.openingVariety === 0 && old.openingSame === false && DEFAULT_SETTINGS.openingVariety === 0, '(h) a look saved before the dial existed opens as it did', 'a missing key is filled from the defaults: 0, off');
  check(!DRIFTABLE.includes('openingVariety'), '(h) Evolve does not wander the dial', 'read once at the lay: a wander would change nothing on the glass and move the person\'s dial');
}

// ── pictures, for a person: every look at three seeds, unvaried over varied ──
const picsAt = process.argv.indexOf('--pics');
if (picsAt > 0) {
  const dir = process.argv[picsAt + 1];
  mkdirSync(dir, { recursive: true });
  const only = process.argv.indexOf('--looks') > 0 ? process.argv[process.argv.indexOf('--looks') + 1].split(',') : null;
  const C = 128, step = S / C;
  for (const p of PRESETS) {
    if (only ? !only.includes(p.id) : rows.find(r => r.id === p.id)?.blank) continue;
    // Two rows of three: no variety on top, the house variety under it, seeds 1 to 3 across. Dye over white, as light through it.
    const W = C * 3, H = C * 2, px = Buffer.alloc(W * H * 3, 255);
    [0, OPENING_VARIETY].forEach((v, row) => SEEDS.forEach((seed, col) => {
      const sim = lay(p.id, seed, v);
      for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
        const i = Math.floor(x * step) + Math.floor(y * step) * S, d = sim.density[i], o = ((row * C + y) * W + col * C + x) * 3;
        const k = Math.min(1, d * 0.6);
        const ch = (a) => (d > 1e-6 ? Math.exp(-(a / d) * Math.min(3, d)) : 1);
        px[o] = 255 * (1 - k + k * ch(sim.densityR[i])); px[o + 1] = 255 * (1 - k + k * ch(sim.densityG[i])); px[o + 2] = 255 * (1 - k + k * ch(sim.densityB[i]));
      }
    }));
    writeFileSync(`${dir}/${p.id}.ppm`, Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), px]));
  }
  console.log(`     pictures in ${dir}: a .ppm per look, no variety over ${OPENING_VARIETY}, seeds ${SEEDS.join(', ')} across`);
}

console.log(failed ? `\n${failed} FAILED` : '\nok: openings vary by the dial and hold when asked');
process.exit(failed ? 1 : 0);
