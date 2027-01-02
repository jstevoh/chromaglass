#!/usr/bin/env node
/**
 * Does every preset actually say what is on its plate — and is any of it real?
 *
 *   npm run plate
 *
 * Three maps in `src/presetPlate.ts` decide what a preset looks like before a
 * single frame is drawn: which dyes it may use, how the automation puts them
 * on the glass, and what liquid they are. All three are keyed by preset id as
 * a plain string, which is a design that works right up until someone writes
 * `'sillicone'` — and then that preset quietly has no liquid in it, forever,
 * with no error anywhere and nothing on screen that looks broken. It just
 * never does the thing it was supposed to do.
 *
 * That is the failure this catches. The rest is an audit: every preset in the
 * app is listed with what is in its dish, and the four liquids that carry
 * behaviour each have to be used by something, because a liquid nothing pours
 * is a menu entry rather than a feature.
 *
 * Unlike the other harnesses this one is bundled by esbuild before it runs,
 * because it reaches into app modules that import each other and Node's own
 * type-stripping cannot tell a type-only import from a value one.
 */

import { PRESETS, RETIRED_PRESETS, findPreset } from '../src/presets.ts';
import { LAVA_ON_HOLD, LAVA_HELD, HELD_PRESETS } from '../src/lib/lavaHold.ts';
import { dyeAbsorbance } from '../src/lib/dye.ts';
import { PRESET_CONTRACTS, PRESET_INJECT_STYLES, PRESET_LIQUIDS, PRESET_PHASE_POUR } from '../src/presetPlate.ts';
import { PRESET_AREAS, plateAreas, areaForBand, areaDye, pointInArea, pickArea } from '../src/lib/plateAreas.ts';
import { DEFAULT_LIQUID_TYPES, DEFAULT_SETTINGS } from '../src/types.ts';
import { MAX_BOTTLE_NAME_LENGTH } from '../src/bottles.ts';
import { MIX_SOURCE_INFO } from '../src/lib/mixer.ts';
import { readsAsLamp } from './lookOrLamp.mjs';
import { PALETTE, COLOR_HARMONIES, COLOR_HARMONY_NAMES } from '../src/constants.ts';
import { BeadField } from '../src/lib/beads.ts';
import { PIN_RANGE } from '../src/lib/deskPins.ts';
import { LIGHT_LOOKS } from '../src/presetsLight.ts';
import { plateSource } from './plateSource.mjs';
import fs from 'node:fs';

const STYLES = ['drop', 'pour', 'spray', 'splatter', 'streak'];
/** Keys that are a plate but not a preset in the menu. */
const NOT_A_PRESET = new Set(['fillmore-wash']);

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

/*
  The looks on hold (lib/lavaHold.ts, PLAN 54r-1n-n) are presets that exist, out of the
  list only while they are held: their rows in the tables below are kept on purpose, so
  they count as looks here and every per-look check still holds them to the same bar.
*/
const ids = [...PRESETS, ...HELD_PRESETS].map(p => p.id);
const liquidIds = new Set(DEFAULT_LIQUID_TYPES.map(l => l.id));
const behaviourOf = new Map(DEFAULT_LIQUID_TYPES.map(l => [l.id, l.behaviour]));

// ── 1. Nothing names a preset that isn't there ───────────────────────
{
  const stray = [];
  for (const [map, name] of [[PRESET_CONTRACTS, 'contracts'], [PRESET_INJECT_STYLES, 'styles'], [PRESET_LIQUIDS, 'liquids']]) {
    for (const key of Object.keys(map)) {
      if (!ids.includes(key) && !NOT_A_PRESET.has(key)) stray.push(`${name}:${key}`);
    }
  }
  check('every key is a preset that exists', stray.length === 0, stray.join(', '));
}

// ── 1a. Bottle names stay within the 3-column shelf character limit ───
{
  const over = DEFAULT_LIQUID_TYPES.filter(l => l.name.length > MAX_BOTTLE_NAME_LENGTH).map(l => `${l.id} ("${l.name}", ${l.name.length})`);
  check(`every bottle name is at most ${MAX_BOTTLE_NAME_LENGTH} characters`, over.length === 0, over.join(', '));
}

// ── 1b. A ferrofluid pour is only named for a look that pours any ─────
{
  // PRESET_PHASE_POUR is read only when a look lays its phase (layPhase in
  // LiquidVisualizer), which a look with no Ferrofluid never does: an entry
  // for one, or a typo in an id, would sit there doing nothing, silently.
  const stray = Object.entries(PRESET_PHASE_POUR)
    .filter(([id, shape]) => !(PRESETS.find(p => p.id === id)?.settings.phaseAmount > 0.002) || !['ring', 'scatter', 'onedrop'].includes(shape))
    .map(([id, shape]) => `${id}:${shape}`);
  check('every ferrofluid pour is for a look that pours ferrofluid, in a shape that exists', stray.length === 0, stray.join(', '));
}

// ── 1c. A look's areas of the dish are separate places, each with something in it ──
//
// lib/plateAreas.ts: the few places a look's liquids, its automation's drops
// and its music's hands land, so a plate has several areas of interest and
// not one wash with a busy middle. Like the other maps it is keyed by a plain
// string and read silently, so a typo'd liquid pours nothing and two areas
// laid on top of each other are one area that looks like a feature.
//
// Each claim below was tried against a helper or a table that gets it wrong
// (check-skeptic): areas that overlap or copy each other, a position that is
// not a number, water (which pours nothing: its every property is zero), a
// lookup that returns no areas, a pick that ignores size or the kick count, a
// point that is always the middle, and the colours read through a hue
// journey's narrower window (two of three areas came out one colour).
{
  // What `deposit` (lib/liquidPhase.ts) does anything with: a liquid whose
  // every one of these is zero returns from it having poured nothing. The BZ
  // activator (PLAN 25i) goes where the acid does, to the GPU through
  // onDeposit (gpu/fluid/inputs.ts addLiquidDrop: the gel fires).
  const pours = (l) => !!l.behaviour && !l.behaviour.magnetic
    && ['soap', 'body', 'repel', 'weight', 'polarity', 'acid', 'bz'].some(k => (l.behaviour[k] ?? 0) !== 0);
  const pourable = new Set(DEFAULT_LIQUID_TYPES.filter(pours).map(l => l.id));
  const finite = (...v) => v.every(Number.isFinite);
  const bad = [];
  for (const [id, areas] of Object.entries(PRESET_AREAS)) {
    if (!ids.includes(id)) { bad.push(`${id}: not a look`); continue; }
    if (areas.length < 2 || areas.length > 4) bad.push(`${id}: ${areas.length} areas, where an area look has two to four`);
    const contract = PRESET_CONTRACTS[id] ?? [];
    const liquids = PRESET_LIQUIDS[id] ?? [];
    areas.forEach((a, i) => {
      const at = `${id}[${i}]`;
      if (!pourable.has(a.liquid)) bad.push(`${at}: liquid '${a.liquid}' pours nothing (or is not a liquid)`);
      // The dish's bottles as the desks list them must include what the areas pour.
      if (!liquids.includes(a.liquid)) bad.push(`${at}: pours '${a.liquid}', which the look's liquids do not list`);
      if (!Number.isInteger(a.dye) || a.dye < 0 || a.dye >= contract.length) bad.push(`${at}: dye ${a.dye} is outside its ${contract.length} dyes`);
      if (!['bass', 'mid', 'treble', 'any'].includes(a.band)) bad.push(`${at}: band '${a.band}'`);
      if (a.fill !== undefined && !(Number.isFinite(a.fill) && a.fill > 0 && a.fill <= 1)) bad.push(`${at}: fill ${a.fill}`);
      if (!finite(a.x, a.y, a.r)) bad.push(`${at}: (${a.x}, ${a.y}) r ${a.r} is not a place`);
      else if (!(a.r > 0.04) || a.x - a.r < 0.04 || a.x + a.r > 0.96 || a.y - a.r < 0.04 || a.y + a.r > 0.96)
        bad.push(`${at}: (${a.x}, ${a.y}) r ${a.r} is not inside the plate`);
    });
    for (let i = 0; i < areas.length; i++) for (let j = i + 1; j < areas.length; j++) {
      const a = areas[i], b = areas[j];
      // Apart, with room: the pool a look lays reaches about 1.1 r (its rim of
      // drops out to 0.85 r, each up to 0.24 r wide), so two areas only just
      // clear of each other are laid touching.
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (!(d >= 1.2 * (a.r + b.r))) bad.push(`${id}: areas ${i} and ${j} are ${d.toFixed(2)} apart, under 1.2 × (${a.r} + ${b.r})`);
      if (a.dye === b.dye) bad.push(`${id}: areas ${i} and ${j} share dye ${a.dye}`);
    }
  }
  check('every look\'s areas are separate places in the plate, each with a liquid that pours and a dye of its own',
    bad.length === 0 && Object.keys(PRESET_AREAS).length > 0, bad.join('; ') || `${Object.keys(PRESET_AREAS).join(', ')}`);

  // The colour each area is drawn in, as the app reads it (areaDye over the
  // look's dyes, turned by the journey's or the sequencer's steps): different
  // from every other area's at every step.
  const same = [];
  for (const [id, areas] of Object.entries(PRESET_AREAS)) {
    const contract = PRESET_CONTRACTS[id] ?? [];
    for (let lead = 0; lead < Math.max(1, contract.length); lead++) {
      const cols = areas.map(a => areaDye(a, contract, lead));
      if (new Set(cols).size !== areas.length) same.push(`${id} step ${lead}: ${cols.join('/')}`);
    }
  }
  check('and each is drawn in a colour of its own, at every step of a hue journey', same.length === 0, same.join('; '));

  // What the app asks of them, on the looks and on a table of its own whose
  // answers are written out, so the rotation and the fallbacks are tested
  // whatever the looks are tuned to.
  const off = [];
  for (const nothing of ['classic', null, undefined, '']) if (plateAreas(nothing) !== null) off.push(`${String(nothing)} has areas`);
  for (const id of Object.keys(PRESET_AREAS)) if (plateAreas(id) !== PRESET_AREAS[id]) off.push(`plateAreas('${id}') is not its table`);
  const T = [
    { x: 0.2, y: 0.2, r: 0.1, band: 'bass', dye: 0 }, { x: 0.8, y: 0.2, r: 0.1, band: 'bass', dye: 1 },
    { x: 0.5, y: 0.8, r: 0.2, band: 'any', dye: 2 }, { x: 0.2, y: 0.7, r: 0.1, band: 'mid', dye: 3 },
  ];
  const want = [
    ['bass', 0, T[0]], ['bass', 1, T[1]], ['bass', 2, T[0]], ['bass', 3, T[1]],
    ['mid', 0, T[3]], ['mid', 5, T[3]], ['treble', 0, T[2]], ['treble', 4, T[2]],
  ];
  for (const [band, n, w] of want) if (areaForBand(T, band, n) !== w) off.push(`table: ${band} kick ${n} went to the wrong area`);
  const U = [T[3], { ...T[0], band: 'mid' }];
  if (areaForBand(U, 'treble', 0) !== U[0] || areaForBand(U, 'treble', 1) !== U[1])
    off.push('table: a band no area claims, with no `any` area, did not take the areas in turn');
  if (areaDye(T[1], [5, 6, 7], 2) !== 5 || areaDye(T[0], [5, 6, 7], -1) !== 7) off.push('table: areaDye does not turn the dyes round');
  let s = 12345;
  const rng = { float: () => (s = s * 16807 % 2147483647) / 2147483647 };
  // The automation's pick is by area (r²): the big area 4 of every 7 drops.
  const counts = new Map(T.map(a => [a, 0]));
  for (let n = 0; n < 7000; n++) { const a = pickArea(T, rng); counts.set(a, counts.get(a) + 1); }
  const total = T.reduce((t, a) => t + a.r * a.r, 0);
  for (const a of T) {
    const share = counts.get(a) / 7000, expect = a.r * a.r / total;
    if (Math.abs(share - expect) > 0.2 * expect) off.push(`table: an area of r ${a.r} took ${(share * 100).toFixed(1)}% of drops, not ${(expect * 100).toFixed(1)}%`);
  }
  // A point in an area is in it, and spread over it: uniform over a disc puts
  // the mean distance at 2/3 of the radius and some points near the rim.
  for (const a of [...T, ...Object.values(PRESET_AREAS).flat()]) {
    let far = 0, sum = 0, outside = 0, nan = 0;
    for (let n = 0; n < 400; n++) {
      const p = pointInArea(a, 192, rng);
      if (!finite(p.x, p.y)) { nan++; continue; }
      const d = Math.hypot(p.x / 192 - a.x, p.y / 192 - a.y) / a.r;
      if (d > 1 + 1e-9) outside++;
      far = Math.max(far, d); sum += d;
    }
    const mean = sum / Math.max(1, 400 - nan);
    if (nan || outside || far < 0.8 || Math.abs(mean - 2 / 3) > 0.08)
      off.push(`a point in (${a.x}, ${a.y}) r ${a.r}: ${nan} not a number, ${outside} outside, furthest ${far.toFixed(2)} r, mean ${mean.toFixed(2)} r`);
  }
  // And on the looks: every band lands in one of the look's areas (its own
  // if it has one), and the automation reaches all of them.
  for (const [id, areas] of Object.entries(PRESET_AREAS)) {
    for (const band of ['bass', 'mid', 'treble']) {
      const got = areaForBand(areas, band, 0);
      if (!areas.includes(got)) off.push(`${id}: ${band} lands outside the look's areas`);
      else if (areas.some(a => a.band === band) && got.band !== band) off.push(`${id}: ${band} lands in a ${got.band} area`);
    }
    const tended = new Set();
    for (let n = 0; n < 400; n++) tended.add(pickArea(areas, rng));
    if (tended.size !== areas.length) off.push(`${id}: 400 drops reached ${tended.size} of ${areas.length} areas`);
  }
  check('and the music and the automation land in them, spread over each', off.length === 0, off.join('; '));
}

// ── 2. Every preset is fully described ───────────────────────────────
{
  const missing = { contract: [], styles: [], liquids: [] };
  for (const id of ids) {
    if (!PRESET_CONTRACTS[id]) missing.contract.push(id);
    if (!PRESET_INJECT_STYLES[id]) missing.styles.push(id);
    if (!PRESET_LIQUIDS[id]) missing.liquids.push(id);
  }
  check('every preset names its dyes', missing.contract.length === 0, missing.contract.join(', '));
  check('every preset names its injection styles', missing.styles.length === 0, missing.styles.join(', '));
  check('every preset names what is in the dish', missing.liquids.length === 0, missing.liquids.join(', '));
}

// ── 3. And names things that exist ───────────────────────────────────
{
  const badDye = [], badStyle = [], badLiquid = [];
  for (const [id, c] of Object.entries(PRESET_CONTRACTS))
    for (const i of c) if (!Number.isInteger(i) || i < 0 || i >= PALETTE.length) badDye.push(`${id}:${i}`);
  for (const [id, ss] of Object.entries(PRESET_INJECT_STYLES))
    for (const st of ss) if (!STYLES.includes(st)) badStyle.push(`${id}:${st}`);
  for (const [id, ls] of Object.entries(PRESET_LIQUIDS))
    for (const l of ls) if (!liquidIds.has(l)) badLiquid.push(`${id}:${l}`);
  check('every dye index is in the palette', badDye.length === 0, badDye.join(', '));
  check('every injection style is one the solver knows', badStyle.length === 0, badStyle.join(', '));
  // The one that matters: a typo here is silent at runtime.
  check('every liquid named is a liquid that exists', badLiquid.length === 0, badLiquid.join(', '));
}

// ── 4. Each liquid that does something is actually poured ────────────
{
  // A magnetic bottle is the second phase in a bottle, and a look that lays
  // the phase (phaseAmount) is what uses it: the dish's liquids are dosed by
  // the automation, and dosing ferrofluid for an hour would fill the plate.
  const laysPhase = PRESETS.some(p => (p.settings.phaseAmount ?? 0) > 0.002);
  const behavioural = DEFAULT_LIQUID_TYPES.filter(l => l.behaviour && !(l.behaviour.magnetic && laysPhase)).map(l => l.id);
  const used = new Set(Object.values(PRESET_LIQUIDS).flat());
  const unused = behavioural.filter(id => !used.has(id));
  check('every liquid with physics in it is used by some preset', unused.length === 0, unused.join(', '));
}

// ── 5. Every bottle lays enough dye to show the colour you picked ────
//
// Each liquid carries a colour swatch and a colour picker, so choosing a dye
// is a statement of intent and the drop has to show it. Soap and silicone
// were set at 0.12 and 0.05 — physically right for a surfactant, and a trap:
// on a live plate (density around 2) a drop that small is overwhelmed by
// what is already there, so picking Cherry Red with Silicone selected painted
// the plate's own colour back at you. It read as "red is broken".
{
  // The app's own conversion (lib/dye.ts), not a copy of it.
  const ab = dyeAbsorbance;
  const YELLOW = [1, 0.92, 0], RED = [1, 0, 0];
  /** Cherry Red dropped into a plate of yellow at this density: does it read red? */
  const showsUp = (amount, plate = 2.0) => {
    const d = plate + amount;
    const c = [0, 1, 2].map(i => Math.exp(-(plate * ab(YELLOW[i]) + amount * ab(RED[i])) / d));
    return c[0] > c[1] * 1.5 && c[0] > c[2] * 1.5;
  };
  // Except the ferrofluid, whose colour is the plate's dark liquid, not dye.
  const invisible = DEFAULT_LIQUID_TYPES.filter(l => !l.behaviour?.magnetic && !showsUp(l.injectAmount ?? 0));
  check('every bottle lays enough dye to show the colour you picked',
    invisible.length === 0,
    invisible.map(l => `${l.id} at ${l.injectAmount}`).join(', '));
}

// ── 5.5. The reconstruction filter is interpolating ─────────────
//
// Every sample the renderer takes of the dye goes through `textureBicubic`,
// and for a long time that function was the cubic B-spline basis under a
// comment that said Catmull-Rom. B-spline does not pass through its samples:
// at a texel centre its weights are (1, 4, 1)/6, so each fetch returned a
// blurred neighbourhood instead of the value that was there. Nothing failed,
// no frame was wrong, the whole plate was simply soft — which is the kind of
// bug that survives for months because it looks like a choice.
//
// This reads the four weight expressions out of the shipped shader and runs
// them, so it tests the app rather than a copy of the maths. Two properties
// tell the two families apart with no tuning in them at all: the weights at a
// texel centre, and how steeply the kernel can reconstruct a step edge.
{
  // The plate's shader is WGSL since the cutover (docs/webgpu-plan.md, P7),
  // split into pass and include modules under src/gpu/wgsl/plate/ (PLAN 50e-1).
  const src = plateSource();
  // The weights live in bicubicSigned, which the derive pass's signed fields are
  // read through; textureBicubic is the same reconstruction clamped at zero.
  check('the dye is still read through the one reconstruction',
    /fn textureBicubic\(t: texture_2d<f32>, uv: vec2f\) -> vec4f \{\s*return max\(bicubicSigned\(t, uv\), vec4f\(0\.0\)\);/.test(src));
  const body = src.slice(src.indexOf('fn bicubicSigned'));
  const weights = [...body.slice(0, body.indexOf('let w12')).matchAll(/let w[0-3] = ([^;]+);/g)].map(m => m[1]);
  check('the shader still has four reconstruction weights to read', weights.length === 4,
    `found ${weights.length}`);
  if (weights.length === 4) {
    const at = (f) => weights.map(w => Function('f', `return ${w};`)(f));
    const sum = (a) => a.reduce((x, y) => x + y, 0);
    const centre = at(0);
    check('a sample at a texel centre returns that texel, not its neighbourhood',
      Math.abs(centre[1] - 1) < 1e-6 && Math.abs(centre[0]) + Math.abs(centre[2]) + Math.abs(centre[3]) < 1e-6,
      centre.map(v => v.toFixed(3)).join(' '));
    const off = [0.25, 0.5, 0.75].map(f => sum(at(f)));
    check('the weights still sum to one everywhere between centres',
      off.every(v => Math.abs(v - 1) < 1e-6), off.map(v => v.toFixed(4)).join(' '));
    // A unit step through the kernel, sampled finely: how hard is the hardest
    // edge it can draw? The B-spline this replaced managed 0.75 per texel.
    const step = (i) => (i >= 0 ? 1 : 0);
    let steepest = 0, prev = null;
    for (let x = -3; x <= 3; x += 1 / 32) {
      const i = Math.floor(x), k = at(x - i);
      const v = k[0] * step(i - 1) + k[1] * step(i) + k[2] * step(i + 1) + k[3] * step(i + 2);
      if (prev !== null) steepest = Math.max(steepest, Math.abs(v - prev) * 32);
      prev = v;
    }
    check('a boundary comes back at least as hard as the texels that hold it',
      steepest > 1.0, `${steepest.toFixed(2)} per cell across a step (B-spline managed 0.75)`);
  }
}

// ── 5.6. A colour boundary is a boundary the sharpen pass can hold ────
//
// Both solvers run an anti-diffusion pass to walk back the smearing the rest
// of the step applies, and the gate that stops it carving holes used to be
// read per channel. Where red meets blue at the same thickness that gate is
// zero on both channels — full on one side, empty on the other — so the pass
// cancelled itself at exactly the boundary it exists for. On a plate with dye
// everywhere that is nearly every boundary, which is why it measured as doing
// nothing and shipped switched off for months.
//
// This runs the kernel here, on a red field meeting a blue one at equal
// thickness, and asks for the two things that tell a fixed pass from the
// broken one: a boundary a couple of cells wide has to narrow, and a smooth
// wash has to be left alone, because growing a wash is what terraces a dish.
{
  const N = 48, FLOOR = 0.08, K = 0.135;          // K is the curve's value at sharpness 1
  const at = (x, y) => x + y * N;
  const smeared = (sm) => {
    const f = { a: new Float32Array(N * N), r: new Float32Array(N * N), b: new Float32Array(N * N) };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const t = 1 / (1 + Math.exp(-(x - N / 2) / sm));
      f.a[at(x, y)] = 1; f.r[at(x, y)] = 1 - t; f.b[at(x, y)] = t;
    }
    return f;
  };
  const g = (p, q) => (p < q ? p / (q + 1e-4) : q / (p + 1e-4));
  const sweep = (f) => {
    const src = [f.a, f.r, f.b].map(c => Float32Array.from(c));
    const ga = src[0];                             // the gate is the thickness, for every channel
    [f.a, f.r, f.b].forEach((out, ci) => {
      const o = src[ci];
      for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
        const i = at(x, y);
        const nb = [i - 1, i + 1, i - N, i + N, i - N - 1, i - N + 1, i + N - 1, i + N + 1];
        const w = [0.2, 0.2, 0.2, 0.2, 0.05, 0.05, 0.05, 0.05];
        let flux = 0, lo = o[i], hi = o[i];
        for (let n = 0; n < 8; n++) {
          flux += w[n] * g(ga[i], ga[nb[n]]) * (o[i] - o[nb[n]]);
          lo = Math.min(lo, o[nb[n]]); hi = Math.max(hi, o[nb[n]]);
        }
        const q = Math.sign(flux) * Math.max(Math.abs(flux) - FLOOR * (hi - lo), 0);
        out[i] = Math.max(0, Math.min(hi, Math.max(lo, o[i] + K * q)));
      }
    });
  };
  /** The 10-90% width of the red channel across the middle row, in cells. */
  const width = (f) => {
    const row = [];
    for (let x = 0; x < N; x++) row.push(f.r[at(x, N >> 1)]);
    const lo = Math.min(...row), hi = Math.max(...row);
    const cross = (p) => {
      const tgt = lo + (hi - lo) * p;
      for (let x = 1; x < N; x++) if ((row[x - 1] - tgt) * (row[x] - tgt) <= 0)
        return x - 1 + (row[x - 1] - tgt) / (row[x - 1] - row[x] + 1e-9);
      return NaN;
    };
    return Math.abs(cross(0.1) - cross(0.9));
  };
  const run = (sm) => { const f = smeared(sm); const before = width(f);
    for (let i = 0; i < 200; i++) sweep(f); return [before, width(f)]; };

  const [edge0, edge1] = run(0.5);
  check('a smeared colour boundary narrows instead of sitting there',
    edge1 < edge0 * 0.85, `${edge0.toFixed(1)} → ${edge1.toFixed(1)} cells over 200 steps`);

  const [wash0, wash1] = run(3);
  check('a smooth wash is still left alone rather than grown into terraces',
    Math.abs(wash1 - wash0) < 0.2, `${wash0.toFixed(1)} → ${wash1.toFixed(1)} cells over 200 steps`);

  // The model above is a model. These two read the shipped solvers, so a gate
  // quietly put back the way it was fails here rather than in a show.
  const shader = fs.readFileSync(process.cwd() + '/src/gpu/wgsl/fluid/dye.ts', 'utf8');
  const gpuGate = /fn gate\(a: vec4f, b: vec4f\) -> f32 \{ return min\(a\.a, b\.a\)/.test(shader);
  check('the GPU solver reads its gate from the thickness, not from the channel',
    gpuGate, gpuGate ? '' : 'gate() in fluid/dye.ts is back to per-channel');
  const cpu = fs.readFileSync(process.cwd() + '/src/sim/fluidSimulation.ts', 'utf8');
  const cpuBody = cpu.slice(cpu.indexOf('private sharpenDye'), cpu.indexOf('private advectMacCormack'));
  const cpuGate = cpuBody.includes('this.shpA.set(this.density)') && /gate\(a, ga\[/.test(cpuBody);
  check('the CPU solver reads its gate from the thickness too',
    cpuGate, cpuGate ? '' : 'sharpenDye in src/sim/ is back to per-channel');
}

// ── 5.7. The closeup is a travel, not a switch ─────────────────
//
// The macro zoom used to reach the renderer only through a boolean, so the
// closeup arrived in one frame: a different exposure, a different depth of
// field, a different silhouette, all at once. It ramps now, and how far along
// the ramp a given zoom sits is a pure function of two constants (in
// sim/constants.ts) — so this reads them out and runs it.
//
// It is here rather than in `npm run qa` because qa tried to check this from
// the pixels, by asking whether a frame at 1.4x sits nearer the plate-wide
// frame than one at 9x does. Image distance is not monotonic in zoom, and on a
// slower machine the magnified bead landed *closer* to the plate frame than
// the mid-zoom did, failing a check on a plate that was behaving correctly.
{
  const src = fs.readFileSync(process.cwd() + '/src/sim/constants.ts', 'utf8');
  const full = Number(/const MACRO_FULL_ZOOM = ([\d.]+)/.exec(src)?.[1]);
  const ramp = (zoom) => Math.max(0, Math.min(1, (zoom - 1) / (full - 1)));
  check('the closeup has a ramp to travel along at all',
    Number.isFinite(full) && full > 1, `fully in at ${full}x`);
  if (Number.isFinite(full) && full > 1) {
    check('the whole plate is none of the closeup', ramp(1) === 0);
    const middle = ramp(1 + (full - 1) * 0.5);
    check('half way in is half of it, not all and not none',
      middle > 0.4 && middle < 0.6, `${middle.toFixed(2)} at ${(1 + (full - 1) * 0.5).toFixed(2)}x`);
    check('and it is in all the way before the zoom runs out',
      ramp(full) === 1 && ramp(16) === 1);
    // No step along the way may carry most of the change: that is a cut with
    // a ramp drawn around it.
    let biggest = 0, prev = ramp(1);
    for (let z = 1; z <= full; z += (full - 1) / 40) {
      const now = ramp(z);
      biggest = Math.max(biggest, now - prev);
      prev = now;
    }
    check('and no one step along it is a cut', biggest < 0.1,
      `the largest fortieth of the travel moves it ${biggest.toFixed(3)}`);
  }
}

// ── 5.8. Every look says how much it breathes ──────────────────
//
// `surge` decides whether a plate drifts at one rate or surges and rests, and
// it is the difference between Lumia and Acid Trip far more than any single
// colour is. A preset that does not name it inherits whatever the default
// happens to be, which means the two of them breathe identically — and the
// whole point of a library of looks is that they do not.
{
  const missing = PRESETS.filter(p => typeof p.settings.surge !== 'number');
  check('every look chooses how much it breathes',
    missing.length === 0, missing.map(p => p.id).join(', ') || `all ${PRESETS.length}`);

  const surges = PRESETS.map(p => p.settings.surge ?? 0);
  const lo = Math.min(...surges), hi = Math.max(...surges);
  check('and the library uses the range rather than clustering on one value',
    lo < 0.25 && hi > 0.8, `${lo} to ${hi}`);

  // The looks whose whole character is stillness must not be the loud ones.
  const still = ['velvet-underground', 'aurora-borealis'];
  const loud = ['acid-trip', 'microscopic-chaos', 'bass-drop'];
  const surgeOf = (id) => PRESETS.find(p => p.id === id)?.settings.surge ?? -1;
  check('the quiet looks are quieter than the loud ones',
    Math.max(...still.map(surgeOf)) < Math.min(...loud.map(surgeOf)),
    `${still.map(surgeOf).join('/')} against ${loud.map(surgeOf).join('/')}`);
}

// ── 5a. A look on hold is offered nowhere and still plays, as its stand-in ──
{
  // While held (lib/lavaHold.ts) no list may offer a held look, and a saved
  // reference to one (a set list, a pad, `?look=`) has to lead to a look that
  // ships; once the switch is off, every held look is back in the list.
  const held = Object.keys(LAVA_HELD);
  const listed = held.filter(id => PRESETS.some(p => p.id === id));
  const kept = held.filter(id => !HELD_PRESETS.some(p => p.id === id));
  const lost = held.filter(id => !PRESETS.some(p => p.id === LAVA_HELD[id]) || findPreset(id)?.id !== LAVA_HELD[id]);
  check(LAVA_ON_HOLD ? 'the looks on hold are out of the list, kept aside, and play their stand-ins' : 'the looks taken off hold are back in the list',
    LAVA_ON_HOLD ? listed.length === 0 && kept.length === 0 && lost.length === 0 : listed.length === held.length && HELD_PRESETS.length === 0,
    LAVA_ON_HOLD ? `listed ${listed.join(', ') || 'none'}; not kept ${kept.join(', ') || 'none'}; no stand-in ${lost.join(', ') || 'none'} (${held.map(id => `${id}→${findPreset(id)?.id}`).join(', ')})`
      : `${listed.length}/${held.length} back`);
}

// ── 5b. A retired look still plays, as its replacement (PLAN.md 28a) ───
{
  // A set list, a MIDI pad, a sequence's stage, a song show's cue and the
  // `?look=` link all keep a built-in look by its id and do nothing when it
  // is missing, so a retired id has to lead somewhere that exists, and no
  // live look may be in the table (it would be skipped over for another).
  const dead = Object.entries(RETIRED_PRESETS).filter(([, to]) => !findPreset(to)).map(([from, to]) => `${from}→${to}`);
  check('every retired look leads to one that exists', dead.length === 0, dead.join(', ') || `${Object.keys(RETIRED_PRESETS).length} retired`);
  const shadowed = Object.keys(RETIRED_PRESETS).filter(id => ids.includes(id));
  check('no look that ships is also in the retired table', shadowed.length === 0, shadowed.join(', '));
  // And nothing in the app or its checks still asks for one by its old id:
  // the resolver keeps a person's saved show playing, it is not a licence to
  // leave the app's own built-in sequences and mood lists on the old names.
  /*
    A retired id can be a word with a second meaning: Lumia (PLAN 28i-5) was
    a look and is still the lamp's Lumia, a setting and a Mixer row quoted on
    some twenty lines that are right. For an id that is also a DEFAULT_SETTINGS
    key or a MIX_SOURCE_INFO row, a quoted line counts unless it has the
    lamp's shape (`readsAsLamp`, scripts/lookOrLamp.mjs, where the rule and its
    control are written out). Every id with one meaning keeps the old test, any
    quoted occurrence, so the reach over the twelve looks retired before it is
    what it was. Run against main's tree with only the table entry added, this
    lists the eight look sites the retirement then rewrote and none of the lamp's.
  */
  const twoMeanings = new Set([...Object.keys(DEFAULT_SETTINGS), ...Object.keys(MIX_SOURCE_INFO)]);
  const stale = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const at = `${dir}/${e.name}`;
      if (e.isDirectory()) walk(at);
      // The CPU solver (src/sim/) still has the retired looks' cases in seedPreset,
      // dead since nothing can apply a retired id: they go when that file is
      // next free to change (PLAN.md 28c; another PR held it in 28a).
      else if (/\.(ts|tsx|mjs)$/.test(e.name) && !/src\/(presets\.ts|components\/LiquidVisualizer\.tsx|sim\/fluidSimulation\.ts)$/.test(at)) {
        const text = fs.readFileSync(at, 'utf8');
        for (const id of Object.keys(RETIRED_PRESETS)) {
          const q = new RegExp(`['"\`]${id}['"\`]`);
          if (!twoMeanings.has(id)) { if (q.test(text)) stale.push(`${at}:${id}`); continue; }
          const lines = text.split('\n');
          lines.forEach((line, n) => { if (q.test(line) && !readsAsLamp(lines, n, id, twoMeanings, ids)) stale.push(`${at}:${n + 1}:${id}`); });
        }
      }
    }
  };
  walk('src'); walk('scripts');
  check('nothing in src/ or scripts/ still names a retired look', stale.length === 0, stale.join(', '));
  /*
    "Finds its replacement" is the look at the end of the id's chain. It was
    one id's table entry (the first one) compared with what `findPreset`
    returns, which is the same thing only while every entry names a live
    look. PLAN 28i-1 retires Colorful Cosmos into Classic, and Sunny Side Up
    still names Colorful Cosmos, so that id now takes two hops and the
    resolver follows them (the brief for 28i-1: "the chain is followed").
    The walk below is written out here, not taken from `livePresetId`, so a
    resolver that stops after one hop reads red on every retired id that
    names another retired one.
  */
  const endOf = (id) => { let at = id; for (let i = 0; i < 8 && RETIRED_PRESETS[at] !== undefined; i++) at = RETIRED_PRESETS[at]; return at; };
  const lost = Object.keys(RETIRED_PRESETS).filter(id => findPreset(id)?.id !== endOf(id) || !ids.includes(endOf(id)));
  check('every retired id finds the look at the end of its chain', lost.length === 0,
    lost.map(id => `${id} → ${findPreset(id)?.id ?? 'nothing'} (wanted ${endOf(id)})`).join(', ') || `${Object.keys(RETIRED_PRESETS).length} ids`);
  const chained = Object.keys(RETIRED_PRESETS).filter(id => RETIRED_PRESETS[RETIRED_PRESETS[id]] !== undefined);
  check('and a retired id whose replacement is retired too is followed the whole way, not one hop',
    chained.every(id => findPreset(id)?.id === endOf(id) && findPreset(id)?.id !== RETIRED_PRESETS[id]),
    chained.map(id => `${id} → ${RETIRED_PRESETS[id]} → ${findPreset(id)?.id}`).join(', ') || 'no chain in the table');
}

// ── 5c. Every colour palette reads on the lamp and on black (PLAN.md 28b) ──
{
  // A palette picked on the desk or the phone (the lock) is laid on whatever
  // look is up, and since 18b eleven looks and every new one draw on the
  // lamp, where a dye shows by its distance from white, not from black. So
  // each palette is asked to keep at least three of its four colours 40 or
  // more (CIELAB ΔE76) from black and from white. White is 0 from the lamp
  // and Icy Blue 26: Pastel Glow and Galaxy carried both, half their dyes
  // invisible on a lamp look, until 28b.
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lab = ({ r, g, b }) => {
    const [R, G, B] = [r, g, b].map(lin);
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const X = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047), Y = f(0.2126 * R + 0.7152 * G + 0.0722 * B), Z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
    return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
  };
  const dE = (a, b) => { const A = lab(a), B = lab(b); return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]); };
  const black = { r: 0, g: 0, b: 0 }, white = { r: 1, g: 1, b: 1 };
  check('a colour palette has a name for each set of colours', COLOR_HARMONY_NAMES.length === COLOR_HARMONIES.length,
    `${COLOR_HARMONY_NAMES.length} names, ${COLOR_HARMONIES.length} palettes`);
  const faint = [];
  COLOR_HARMONIES.forEach((h, i) => {
    const cs = h.map(k => PALETTE[k]);
    const onBlack = cs.filter(c => dE(c, black) >= 40).length, onLamp = cs.filter(c => dE(c, white) >= 40).length;
    if (onBlack < 3 || onLamp < 3 || new Set(h).size !== h.length) faint.push(`${COLOR_HARMONY_NAMES[i]} ${onBlack}/${onLamp}`);
  });
  check('every colour palette keeps three of its four colours visible on black and on the lamp', faint.length === 0,
    faint.join(', ') || `${COLOR_HARMONIES.length} palettes`);
}

// ── 6. The audit ─────────────────────────────────────────────────────
console.log('');
console.log('     what is on each plate:');
let withPhysics = 0;
for (const p of PRESETS) {
  const ls = PRESET_LIQUIDS[p.id] ?? [];
  const does = ls.filter(l => behaviourOf.get(l));
  if (does.length) withPhysics++;
  const chance = ls.length ? `${Math.round(does.length / ls.length * 100)}%` : '—';
  console.log(`       ${p.id.padEnd(20)} ${ls.join(', ').padEnd(28)} ${chance.padStart(4)} of doses do something`);
}
console.log('');
console.log(`     ${withPhysics}/${PRESETS.length} presets carry a liquid that changes the plate`);
check('most of the app takes advantage of them', withPhysics >= PRESETS.length - 2,
  `${PRESETS.length - withPhysics} plate${PRESETS.length - withPhysics === 1 ? '' : 's'} of plain dye`);

// ── No look carries a value its own control cannot reach ────────────
//
// A preset is a set of numbers and a control is a range, and nothing held
// them together. `lace-run` carried Speed 0.45 where the control stops at
// 0.3: the desk could not show that look's own speed, and touching the
// slider at all snapped it to a different show. Diffusion had nine presets
// above its ceiling for the same reason.
//
// A look outside its control's range is a look you cannot play, which is a
// strange thing for a light show to ship.
{
  const outside = [];
  for (const preset of PRESETS) {
    for (const [key, value] of Object.entries(preset.settings ?? {})) {
      if (typeof value !== 'number') continue;
      const spec = PIN_RANGE.get(key);
      if (!spec) continue;
      if (value < spec.min || value > spec.max) {
        outside.push(`${preset.id}.${key} = ${value} (the control is ${spec.min}..${spec.max})`);
      }
    }
  }
  check('no look sets a value its own control cannot reach', outside.length === 0,
    outside.slice(0, 4).join('; ') || `${PRESETS.length} looks checked`);
}

// ── A bead that goes non-finite loses a bead, not the show ───────────
//
// Reported as "the UI works, just the visuals are frozen", with one line in
// the console saying why:
//
//   Uncaught TypeError: Failed to execute 'createRadialGradient' on
//   'OffscreenCanvasRenderingContext2D': The provided double value is
//   non-finite.
//
// `BeadField.render` asks for a radial gradient at a bead's centre, and that
// throws on NaN. It runs inside the frame loop, so the throw did not lose a
// bead — it stopped the canvas while React carried on, leaving a fully
// working desk over a frozen picture.
//
// Nothing could bring the bead back either. The sampler clamped with
// `Math.max(0, Math.min(N - 1, Math.round(x)))`, which looks defensive and is
// NaN-transparent: `Math.round(NaN)` is NaN, min and max pass it through, an
// array indexed by NaN is `undefined`, and `undefined * k` is NaN again.
{
  /*
    A bead field with beads in it, whatever the dice say.

    `populate` is rejection sampling: a candidate is thrown away where the
    patch field is zero and kept only with probability `p` where it is not,
    and it gives up after `count * 6` tries. So `populate(2)` can legitimately
    place **nothing**, and three checks below were written as though it
    always places something — one indexed `beads[0]` and crashed, one failed,
    and one compared a count to itself and passed while proving nothing.

    It came due on `main` rather than on a branch: the Measure job died with
    "Cannot set properties of undefined (setting 'x')", the deploy that
    depended on it was skipped, and the same commit passed three times in a
    row locally. A gate that fails for reasons nobody can name teaches people
    to press the button again.

    Asking repeatedly is the fix and not a fudge — the thing under test is
    what `render` and `step` do to a bead that has gone non-finite, and
    getting a bead to test them with is setup, not the measurement.
  */
  /*
    A setting that is not a number must not poison the plate for good.

    Reported from a plate twice: "a big giant box spins onto the screen", once
    with a freeze and once without. The freeze was a non-finite bead reaching
    `createRadialGradient`, and it was fixed. The box outlived it.

    Three places turned a missing setting into a broken picture, and two of
    them could not recover:

      globalSpeed        undefined / 0.05 is NaN, and it multiplies through
                         into the timestep
      the timestep       `Math.min(Math.max(NaN, lo), hi)` is NaN — a clamp
                         carries a NaN rather than catching one, which is the
                         same trap as the bead sampler's
      the plate's angle  `angle += NaN` is NaN *for the rest of the session*:
                         the angle turns the dish, so every frame after is
                         sampled through a broken transform, and putting the
                         setting back does not undo it

    The third is the one that matches "and it stays". This checks the
    arithmetic of all three, which is where the fault was — the plate itself
    is out of reach of a harness with no GPU.
  */
  {
    const clampNaN = (v) => Math.min(Math.max(v, 0.0000001), 0.05);
    check('a clamp carries a NaN rather than catching one',
      Number.isNaN(clampNaN(NaN)),
      'which is why every one of these needs Number.isFinite first');

    const speedOf = (g) => (Number.isFinite(g) ? g : 0.05) / 0.05;
    // Near six, not six: 0.3 / 0.05 is 5.999999999999999 and an exact
    // comparison here fails on the arithmetic rather than on the guard.
    check('a missing speed does not become a NaN multiplier',
      Number.isFinite(speedOf(undefined)) && Number.isFinite(speedOf(NaN)) && Math.abs(speedOf(0.3) - 6) < 1e-9,
      `undefined gives ${speedOf(undefined)}, 0.3 still gives ${speedOf(0.3).toFixed(3)}`);

    const dtOf = (want) => (Number.isFinite(want) ? clampNaN(want) : 0.0000001);
    check('and a non-finite timestep never reaches the solver',
      Number.isFinite(dtOf(NaN)) && Number.isFinite(dtOf(undefined)) && dtOf(0.01) === 0.01,
      `NaN gives ${dtOf(NaN)}, 0.01 still gives ${dtOf(0.01)}`);

    // The one that cannot recover: an angle is a running total.
    let angle = 0;
    const turn = (t) => { if (Number.isFinite(t)) angle += t; };
    turn(0.5); turn(NaN); turn(undefined); turn(0.25);
    check('a bad frame cannot poison the plate angle for the session',
      angle === 0.75, `${angle} after a good turn, a NaN, an undefined and another good one`);
  }

  const beaded = (count = 2) => {
    const f = new BeadField(192);
    for (let t = 0; t < 40 && f.beads.length === 0; t++) f.populate(count);
    return f;
  };

  const field = beaded();
  check('a plate with beads on it has beads', field.beads.length > 0, `${field.beads.length}`);

  // A solver that has gone unstable hands back NaN. That is the way in.
  const had = field.beads.length;
  field.step(1 / 60, () => [NaN, NaN], 0, 0);
  check('a bead fed NaN is dropped rather than kept for ever',
    field.beads.length === 0, `${field.beads.length} left of ${had}`);

  /*
    And one that arrives another way must never reach the gradient.

    Node has no canvas, so this stands one up — with a
    `createRadialGradient` that refuses a non-finite argument exactly as
    Chrome's does, because that refusal *is* the bug. A stub that quietly
    accepted NaN would make this check pass over the very thing it is here
    to catch.
  */
  const ctxStub = () => ({
    createRadialGradient: (...args) => {
      if (args.some((v) => !Number.isFinite(v))) {
        throw new TypeError("Failed to execute 'createRadialGradient': The provided double value is non-finite.");
      }
      return { addColorStop() {} };
    },
    arc: (...args) => {
      if (args.some((v) => !Number.isFinite(v))) throw new TypeError('arc: non-finite');
    },
    clearRect() {}, beginPath() {}, fill() {}, stroke() {},
    // The rings' mask is laid on opaque black before the beads (fillRect)
    // and takes its rims additively (globalCompositeOperation): lib/beads.ts.
    fillRect: (...args) => {
      if (args.some((v) => !Number.isFinite(v))) throw new TypeError('fillRect: non-finite');
    },
    globalCompositeOperation: 'source-over',
    // Stored as well as checked. Written as setters alone they read back
    // `undefined`, and `rr - undefined * 0.5` is NaN — the stub would then
    // fail the very code it is testing, which it did.
    _alpha: 1,
    set globalAlpha(v) { if (!Number.isFinite(v)) throw new TypeError('globalAlpha: non-finite'); this._alpha = v; },
    get globalAlpha() { return this._alpha; },
    _lw: 1,
    set lineWidth(v) { if (!Number.isFinite(v)) throw new TypeError('lineWidth: non-finite'); this._lw = v; },
    get lineWidth() { return this._lw; },
    lineJoin: '', strokeStyle: '', fillStyle: null,
  });
  globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return ctxStub(); } };

  const sneaky = beaded();
  check('and one to push over', sneaky.beads.length > 0, `${sneaky.beads.length} beads to work with`);
  sneaky.beads[0].x = NaN;
  let threw = null;
  try { sneaky.render(); } catch (e) { threw = String(e).slice(0, 140); }
  check('and drawing one never throws', threw === null, threw ?? '');

  // The stub has to be able to fail, or the check above proves nothing.
  let stubBites = null;
  try { ctxStub().createRadialGradient(NaN, 0, 0, 0, 0, 1); } catch (e) { stubBites = String(e).slice(0, 60); }
  check('and the stub would have caught it', stubBites !== null, stubBites ?? 'the stub accepts NaN — this check is measuring nothing');

  // A good bead is untouched by any of this.
  const fine = beaded();
  const kept = fine.beads.length;
  fine.step(1 / 60, () => [0.01, 0.01], 0, 0);
  // `kept > 0` as well as the equality: with no beads at all this reads
  // 0 === 0 and passes without having looked at anything.
  check('a bead in a healthy field survives', kept > 0 && fine.beads.length === kept, `${fine.beads.length} of ${kept}`);

  // The clamp that did not work, kept so the reason stays visible.
  check('the obvious clamp really is NaN-transparent',
    Number.isNaN(Math.max(0, Math.min(191, Math.round(NaN)))),
    'which is why the sampler tests Number.isFinite first');
}

/*
  Where Light rests (PLAN 52-2a). The default is Classic so every look that
  was not measured stays the picture it was made with; only the looks that
  clipped in the app (presetsLight.ts, `LOOKS_AB=lightModel npm run looks`)
  rest at 1. A renamed look would drop out of that list without a word, so
  each name must still be a look, and must still carry its Light.
*/
{
  const lit = PRESETS.filter(p => (p.settings.lightModel ?? 0) > 0).map(p => p.id);
  const missing = LIGHT_LOOKS.filter(id => !ids.includes(id));
  check('Light rests at Classic by default', DEFAULT_SETTINGS.lightModel === 0, `default ${DEFAULT_SETTINGS.lightModel}`);
  check('the looks that clipped in the app rest at Light 1, and only they',
    missing.length === 0 && LIGHT_LOOKS.every(id => findPreset(id)?.settings.lightModel === 1)
      && lit.every(id => LIGHT_LOOKS.includes(id)),
    missing.length ? `no look named ${missing.join(', ')}` : `at Light 1: ${lit.join(', ') || 'none'}`);
}

console.log('');
const failed = checks.filter(c => !c.ok);
console.log(`${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length === 0 ? 0 : 1);
