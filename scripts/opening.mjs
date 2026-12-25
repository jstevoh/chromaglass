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
    (f) The same seed lays the same opening twice, another seed another.
    (g) Same Opening: under two seeds the look opens on the same plate, while
        the automation's dice still differ; and the hold lasts one look.
    (h) The wiring a device needs is in the source: the plate's lay and the
        hand-over pass the look's variety and hold its dice, the page sends
        both with the look, and every built-in look has a variety.

  What a device draws from the plate is not measured here, and neither is
  how an opening looks: pictures of every look at three seeds are made by
  `npm run opening -- --pics <dir>` for a person to look at.
*/
import './gpunames.mjs';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { FluidSimulation } from '../src/sim/fluidSimulation.ts';
import { GRID_SIZE, GRID_SCALE } from '../src/sim/constants.ts';
import { setShowSeed, restartStreams, stream, streamDraws } from '../src/lib/rng.ts';
import { PRESETS } from '../src/presets.ts';
import { plateAreas } from '../src/lib/plateAreas.ts';
import { plateLook } from '../src/presetPlate.ts';
import { holdOpening, OPENING_STREAMS, OPENING_SEED } from '../src/lib/openingSame.ts';
import { OPENING_VARIETY } from '../src/presetsOpening.ts';
import {
  splat, drawOpening, placeBlob, smallestArea, OPENING_SLIDE, OPENING_ZOOM, OPENING_BEND, AREA_BEND, AREA_SHARE, OPENING_SWELL,
} from '../src/sim/openingPicture.ts';

let failed = 0;
const check = (ok, name, detail) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`);
  if (!ok) failed++;
};
const S = GRID_SIZE;
const f = (x, d = 3) => Number(x).toFixed(d);

// A look laid as the plate lays it: its dice started from (seed, look), held when asked, then the lay.
const lay = (id, seed, variety, same = false) => {
  setShowSeed(seed);
  restartStreams(`look:${id}`, 'plate.');
  if (same) holdOpening(`look:${id}`);
  const sim = new FluidSimulation(S, 0, 0, 0.1);
  sim.seedPreset(id, () => 0, null, variety);
  return sim;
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
  new FluidSimulation(S, 0, 0, 0.1).seedPreset('fillmore-wash', () => 0);
  const after = streamDraws('plate.opening.0');
  check((before ?? 0) === 0 && (after ?? 0) === 0 && drawOpening(0, 0) === null, '(a) a lay with no variety draws nothing from the opening\'s stream',
    `draws before ${before ?? 'no stream'}, after ${after ?? 'no stream'}`);
}

// ── (b) (c) (d) every look, at the house variety and at the full dial ──
const SEEDS = [1, 2, 3];
const rows = [];
for (const p of PRESETS) {
  const areas = plateAreas(plateLook(p.id));
  const row = { id: p.id, areas: !!areas, half: 0, full: 0, night: 0, fill: [1, 1], peak: [1, 1], offArea: 0, mapOk: true };
  let base0 = null;
  for (const seed of SEEDS) {
    const still = lay(p.id, seed, 0), half = lay(p.id, seed, OPENING_VARIETY), full = lay(p.id, seed, 1);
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
        if (was && now) row.offArea = Math.max(row.offArea, Math.hypot(now[0] - was[0], now[1] - was[1]) / a.r);
      }
      // And the map the plate drew for it: no slide, no zoom, a bend sized from its smallest area.
      const o = full.opening;
      row.mapOk &&= !!o && o.slideX === 0 && o.slideY === 0 && o.zoom === 1 && o.bend <= AREA_SHARE * smallestArea(areas) + 1e-12 && o.bend > 0;
    } else row.mapOk &&= !!full.opening && full.opening.bend === OPENING_BEND;
  }
  rows.push(row);
}
const laid = rows.filter(r => !r.blank);
const moving = laid.filter(r => r.full > 0.02);
const stillLooks = laid.filter(r => r.full <= 0.02).map(r => r.id);
const blank = rows.filter(r => r.blank).map(r => r.id);
const mean = (list, k) => list.reduce((t, r) => t + r[k], 0) / Math.max(1, list.length);
check(PRESETS.length > 60, 'the looks were read', `${PRESETS.length}, ${laid.length} lay dye on the CPU's plate${blank.length ? `, ${blank.length} lay none here (${blank.join(', ')})` : ''}`);
check(moving.length >= laid.length * 0.8, '(b) the dial moves the opening of the looks laid through blobs',
  `${moving.length} of ${laid.length} move; dye landing elsewhere, mean ${f(mean(moving, 'half'))} at the house ${OPENING_VARIETY} and ${f(mean(moving, 'full'))} at 1`
  + (stillLooks.length ? `; not moved (laid by other means): ${stillLooks.join(', ')}` : ''));
const backwards = moving.filter(r => r.full <= r.half).map(r => r.id);
check(backwards.length === 0, '(b) more dial, more moved, on every look it moves', backwards.length ? backwards.join(', ') : `${moving.length} of ${moving.length}`);
const nightMean = mean(moving.filter(r => !r.areas), 'night'), nightAreas = mean(moving.filter(r => r.areas), 'night');
console.log(`     for scale: with no variety, two nights' plates of one look differ by ${f(nightMean)} without areas (the scatter's dice; the dish's turn is the frame's and not in this number) and ${f(nightAreas)} with`);
const fillLo = Math.min(...laid.map(r => r.fill[0])), fillHi = Math.max(...laid.map(r => r.fill[1]));
const peakLo = Math.min(...laid.map(r => r.peak[0])), peakHi = Math.max(...laid.map(r => r.peak[1]));
const BOUND = (1 + OPENING_ZOOM) * (1 + OPENING_SWELL);
check(fillLo > 1 / BOUND && fillHi < BOUND, '(c) the dish keeps about its dye at any dial',
  `the fill is ${f(fillLo, 2)} to ${f(fillHi, 2)} of the unvaried lay's over ${laid.length} looks and ${SEEDS.length} seeds (bar ${f(1 / BOUND, 2)} to ${f(BOUND, 2)}, the zoom times the swell)`);
check(peakLo > 0.5 && peakHi < 2, '(c) the brightest point stays within a stop', `${f(peakLo, 2)} to ${f(peakHi, 2)} of the unvaried lay's`);
const areaRows = laid.filter(r => r.areas);
const offArea = areaRows.filter(r => r.offArea > 0.5).map(r => `${r.id} ${f(r.offArea, 2)}`);
const wrongMap = laid.filter(r => !r.mapOk).map(r => r.id);
check(areaRows.length >= 10 && offArea.length === 0 && wrongMap.length === 0, '(d) at the full dial a look with areas keeps its pools on its areas',
  offArea.length || wrongMap.length ? `moved too far: ${offArea.join(', ') || 'none'}; wrong map: ${wrongMap.join(', ') || 'none'}`
    : `${areaRows.length} looks: the dye round an area moves at most ${f(Math.max(...areaRows.map(r => r.offArea)), 2)} of that area's radius (bar 0.50), and each is laid unslid, unzoomed, bent by no more than ${AREA_SHARE} of its smallest area`);

// ── (e) the map: bounded, smooth, never folded ──
{
  setShowSeed(11);
  const out = new Float64Array(3), dx = new Float64Array(3), dy = new Float64Array(3);
  // The smallest area any look has: the look the bend has least room on.
  const SMALLEST = Math.min(...PRESETS.map(p => smallestArea(plateAreas(plateLook(p.id)))).filter(r => r > 0));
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
  const reach = Math.hypot(OPENING_SLIDE + OPENING_ZOOM * 0.5 + OPENING_BEND, OPENING_SLIDE + OPENING_ZOOM * 0.5 + OPENING_BEND);
  check(worstArea <= AREA_SHARE * SMALLEST * Math.SQRT2 + 1e-9 && AREA_SHARE * Math.SQRT2 < 0.5 && AREA_BEND < OPENING_BEND && worstShift <= reach + 1e-9,
    '(e) a pool moves no further than the dial allows',
    `at 1 the look with the smallest area (radius ${f(SMALLEST)} of the plate) moves a blob at most ${f(worstArea)}, under half that radius; a look without areas ${f(worstShift)} (bar ${f(reach)})`);
  check(minDet > 0.2 && maxStretch < 2, '(e) the map never folds and neighbours move together',
    `over 300 maps the smallest area a patch keeps is ${f(minDet, 2)} of its own (0 would be a fold), the longest stretch ${f(maxStretch, 2)}x; a pool is laid ${f(swLo, 2)} to ${f(swHi, 2)} as wide`);
}

// ── (f) (g) the dice ──
{
  const ids = ['fillmore-wash', 'galaxy', 'red-cabbage', 'roy', 'classic'].filter(id => PRESETS.some(p => p.id === id));
  const again = ids.filter(id => !sameCells(lay(id, 5, OPENING_VARIETY), lay(id, 5, OPENING_VARIETY)));
  const other = ids.filter(id => sameCells(lay(id, 5, OPENING_VARIETY), lay(id, 6, OPENING_VARIETY)));
  check(ids.length >= 4 && again.length === 0 && other.length === 0, '(f) one seed lays one opening, another seed another',
    `${ids.length} looks: ${again.length} differ on the same seed, ${other.length} are the same on two`);

  const held = ids.filter(id => !sameCells(lay(id, 5, OPENING_VARIETY, true), lay(id, 6, OPENING_VARIETY, true)));
  const heldStill = ids.filter(id => !sameCells(lay(id, 5, 0, true), lay(id, 6, 0, true)));
  check(held.length === 0 && heldStill.length === 0, '(g) Same Opening: two nights open on the same plate, with variety or without',
    held.length + heldStill.length ? [...held, ...heldStill].join(', ') : `${ids.length} of ${ids.length} looks, seeds 5 and 6, laid from ${OPENING_SEED}`);

  // What the hold leaves alone, and how long it lasts.
  const draw = (seed, same, name) => { setShowSeed(seed); restartStreams('look:classic', 'plate.'); if (same) holdOpening('look:classic'); return stream(name).float(); };
  const names = ['plate.evolve', 'plate.music', 'plate.hands', 'plate.chemistry'];
  const tonight = names.filter(n => draw(5, true, n) !== draw(6, true, n));
  const kept = ['plate.fluid.0', 'plate.opening.0', 'plate.lay', 'plate.palette', 'plate.liquids', 'plate.fluid.1'];
  const fixed = kept.filter(n => draw(5, true, n) === draw(6, true, n));
  check(tonight.length === names.length && fixed.length === kept.length, '(g) only the opening\'s dice are held; the show after it is tonight\'s',
    `${fixed.length} of ${kept.length} opening streams the same on two seeds (${OPENING_STREAMS.join(' ')}), ${tonight.length} of ${names.length} others still differ`);
  const next = (seed) => { setShowSeed(seed); restartStreams('look:classic', 'plate.'); holdOpening('look:classic'); restartStreams('look:galaxy', 'plate.'); return [stream('plate.fluid.0').float(), stream('plate.fluid.2').float()]; };
  const [a, b] = [next(5), next(6)];
  check(a[0] !== b[0] && a[1] !== b[1], '(g) the hold lasts one look: the next look laid is tonight\'s again', 'a stream that existed and one first asked for after');
}

// ── (h) the wiring, read ──
{
  const src = (p) => readFileSync(p, 'utf8'); // run from the repository's root, as `npm run` does
  const layTs = src('src/engine/lay.ts'), hand = src('src/engine/frame/stepHandover.ts'), phase = src('src/app/lookPhase.ts'), app = src('src/App.tsx');
  check(/const variety = phase\?\.openingVariety \?\? settingsRef\.current\.openingVariety \?\? 0;/.test(layTs)
    && /if \(phase\?\.openingSame \?\? settingsRef\.current\.openingSame\) holdOpening\(`look:\$\{origin\}`\);/.test(layTs)
    && /fluid\.seedPreset\(presetId, noise2D, harmonyLockRef\.current, variety\)/.test(layTs)
    && layTs.indexOf('holdOpening(`look:') > layTs.indexOf("restartStreams(`look:${origin}`, 'plate.')"),
    '(h) the plate\'s lay holds the dice after its own restart and lays with the look\'s variety', 'src/engine/lay.ts');
  check(/if \(h\.phase\?\.openingSame\) holdOpening\(`look:\$\{lookOrigin\(id\)\}`\);/.test(hand)
    && /fluid\.seedPreset\(id, noise2D, harmonyLockRef\.current, h\.phase\?\.openingVariety \?\? 0\)/.test(hand),
    '(h) a look that fades in is laid the same way', 'src/engine/frame/stepHandover.ts');
  check(/openingVariety: s\.openingVariety \?\? 0/.test(phase) && /openingSame: !!s\.openingSame/.test(phase) && /import \{ lookPhase \} from '\.\/app\/lookPhase'/.test(app),
    '(h) the page sends both with the look, before its settings arrive', 'src/app/lookPhase.ts');
  const none = PRESETS.filter(p => typeof p.settings.openingVariety !== 'number').map(p => p.id);
  const at = PRESETS.filter(p => p.settings.openingVariety === OPENING_VARIETY).length;
  check(none.length === 0, '(h) every built-in look has a variety', none.length ? none.join(', ') : `${at} of ${PRESETS.length} at the house ${OPENING_VARIETY}`);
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
