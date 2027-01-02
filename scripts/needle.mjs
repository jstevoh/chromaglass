#!/usr/bin/env node
/**
 * The needle hand and Dye Fade (PLAN 62-1): `npm run needle`.
 *
 * Glow Ink's drums draw a loaded needle through the dish, and its dyes bleach
 * under the black light. Both are easy to have wrong in a way a still cannot
 * show: a thread twice as rich on a 120 Hz screen, one drum drawing two
 * strokes, a needle that also moves on the other drum or in silence, strokes
 * that all shove the liquid one way, ends cut square like a hose, or a fade
 * that runs at the frame rate. So the look's own cords are played here on the
 * real hands (`AreaHands`, src/lib/areaCords.ts), with the real gates and the
 * real thread, into a sink that keeps what they laid.
 *
 *   1. Which cords, and what a hit does: one stroke a hit, begun on it and over
 *      in the time a stroke takes, nothing in silence, on the other drum, or with
 *      Sound Drive at nothing.
 *   2. What a stroke is: the same thread at 30, 60 and 120 steps a second, thin,
 *      a point at both ends, richer where it went in, shorter and thinner for
 *      a softer drum; a bar of them pushes the liquid no one way; a full dish
 *      gets less dye and the same drag.
 *   2b. A hand that is drawing finishes: a kick on every beat is one thread a
 *      bar, brighter where each beat leaned on the needle, and the tip is slow.
 *   3. The needle held down by the look's own wave walks in silence, and not
 *      when its wave is still.
 *   4. Dye Fade: 0, or no lamp, is exactly 1; the law is e^-kt with k as the
 *      tubes and as the fade squared; any number of steps, the same dye.
 *
 *   5. What the needle does to the liquid (PLAN 62-1h, owed): see the long note
 *      above its lines. `--owed=along,width,same,wired` prints the four as owed while
 *      they are not built and fails the run once one of them passes, so the flag
 *      comes out with the fix.
 *
 * `--fault=<name>` puts one wrong thing in and must go red: `dots` (the thread
 * laid once a step whatever its length), `twice` (each hit strikes again half
 * way), `square` (no dip at either end), `oneway` (every stroke the same way),
 * `perframe` (the fade counts steps and not seconds), and three of the
 * control's solid: `stamps` (set down once a step, as the hands do today),
 * `backwards` (told the wrong way) and `comb` (laid in bands).
 */
import { readFileSync } from 'node:fs';
import { AreaHands, AREA_TARGETS, fluidSink, plateArea } from '../src/lib/areaCords.ts';
import * as handSolid from '../src/lib/handSolid.ts';
const { HAND_GRIP, handEdge, layFinger } = handSolid;
import { NEEDLE_DRAG, NEEDLE_S, newNeedle, strike, strokeOn, threadCells } from '../src/lib/needleStroke.ts';
import { bleachLeft, BLEACH_PER_S } from '../src/lib/blackLight.ts';
import { cordReading } from '../src/lib/sceneMap.ts';
import { HitSource } from '../src/lib/hitSource.ts';
import { setMasters } from '../src/lib/musicCords.ts';
import { PRESETS } from '../src/presets.ts';
import { lookSpeed } from '../src/lib/tempoPace.ts';
import { PRESET_AREAS } from '../src/lib/plateAreas.ts';

const FAULT = (process.argv.find(a => a.startsWith('--fault=')) ?? '').slice(8);
let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
};
const pct = (v) => `${(100 * v).toFixed(1)}%`;

const L = 192;
const QUIET = { bass: 0, mid: 0, treble: 0, volume: 0, energy: 0, timbre: 0, complexity: 0, features: { bands: new Array(8).fill(0) } };

/** Seconds between two hits that each find the hand free: a whole stroke, a second at rest, and up to the next whole second. */
const GAP = Math.ceil(NEEDLE_S + 1);

/**
 * `cord` alone for `hits` strikes of `drum` (or none), `gap` seconds apart, at `hz`
 * steps a second. `every`: more of the same drum inside each gap, that many seconds
 * apart. One entry a gap, the one before the first hit first:
 * the dye laid (its map, its total), the path of the needle, the liquid's
 * push, and when it first and last moved.
 */
function play(cord, look, { drum = 'kick', strength = 1, drive = look.settings.audioImpact, hits = 1, hz = 60, fill = 0, wave = 0, every = 0, gap = GAP } = {}) {
  const hands = new AreaHands(), ear = new HitSource(), plate = plateArea(5);
  const masters = setMasters({}, { audioImpact: drive, kickBloom: 1 }, { passage: 1 });
  const secs = Array.from({ length: hits + 1 }, () => ({ map: new Float64Array(L * L), sum: 0, path: [], mx: 0, my: 0, len: 0, first: null, last: null, runs: 0, down: false }));
  let onset = null, s = null, step = 0, moved = false;
  const sink = {
    heat() {}, blow() {},
    dye(x, y, amount) { const v = FAULT === 'dots' ? amount * hz / 60 : amount; s.map[Math.floor(y) * L + Math.floor(x)] += v; s.sum += v; },
    paddle(x, y, r, mx, my) {
      moved = true;
      if (FAULT === 'oneway') { mx = Math.abs(mx); my = Math.abs(my); }
      if (!s.down) s.runs++;
      s.down = true; s.path.push([x, y]); s.mx += mx; s.my += my; s.len += Math.hypot(mx, my);
      const at = (step % (gap * hz)) / hz; s.first ??= at; s.last = at;
    },
  };
  for (step = 0; step < gap * hz * (hits + 1); step++) {
    const time = 10 + step / hz, sec = Math.floor(step / (gap * hz)), into = step % (gap * hz);
    s = secs[sec];
    const on = into === 0 || (every > 0 && into % Math.round(every * hz) === 0) || (FAULT === 'twice' && into === Math.round(hz * (NEEDLE_S + 0.1)));
    if (drum && on && sec > 0) onset = { at: time, last: strength, strength };
    const none = { at: null };
    ear.update({ ...QUIET, onsets: { kick: (drum === 'kick' && onset) || none, snare: (drum === 'snare' && onset) || none, hats: none } }, time);
    const ctx = { sound: QUIET, shape: { value: () => wave }, room: null, film: null, hits: ear, roomImpact: 0, filmImpact: 0, soundImpact: 1, shapeImpact: 1, masters };
    hands.step([cord], PRESET_AREAS[look.id] ?? null, (m, band) => cordReading(ctx, m, 0, band), 1 / hz, plate, masters);
    moved = false;
    hands.lay(sink, L, 1 / hz, () => ({ r: 1, g: 1, b: 1 }), fill, { pace: 1, dice: () => 0.5, plate });
    if (!moved) s.down = false;
  }
  return secs;
}

// ── 1. The look's own cords ─────────────────────────────────────────
const look = PRESETS.find(p => p.id === 'glow-ink');
const cords = (look?.settings.sceneMappings ?? []).filter(m => m.setting === 'areaNeedle' && m.enabled !== false);
const kick = cords.find(m => m.feature === 'kickHit'), snare = cords.find(m => m.feature === 'snareHit'), held = cords.find(m => m.source === 'shape');
check('the patch bay offers a needle, and Glow Ink has one on the kick, one on the snare and one held down', AREA_TARGETS.some(t => t.key === 'areaNeedle') && !!kick && !!snare && !!held, `${cords.length} needle cords`);
if (!kick || !snare || !held) { console.log('\nnothing to measure'); process.exit(1); }

const HITS = 16;
for (const [name, cord, drum, other] of [['kick', kick, 'kick', 'snare'], ['snare', snare, 'snare', 'kick']]) {
  const [before, ...each] = play(cord, look, { drum, hits: HITS });
  check(`one stroke a ${name}, every ${name}`, each.every(h => h.runs === 1 && h.sum > 0), each.map(h => h.runs).join(' '));
  check(`  begun within 2 frames of it and out again in ${NEEDLE_S} s`, each.every(h => h.first <= 2.5 / 60 && h.last <= NEEDLE_S + 3 / 60), `${Math.max(...each.map(h => h.first * 1000)).toFixed(0)} ms, ${Math.max(...each.map(h => h.last * 1000)).toFixed(0)} ms`);
  const still = (h) => h.sum === 0 && h.path.length === 0;
  check('  nothing before it, in silence, on the other drum, or with Sound Drive at 0', still(before) && play(cord, look, { drum: null }).every(still) && play(cord, look, { drum: other }).every(still) && play(cord, look, { drum, drive: 0 }).every(h => h.sum === 0));
  const net = Math.hypot(each.reduce((a, h) => a + h.mx, 0), each.reduce((a, h) => a + h.my, 0)) / each.reduce((a, h) => a + h.len, 0);
  check(`  ${HITS} of them push the liquid no one way`, net < 0.12, `net ${pct(net)} of the way travelled`);
}

// ── 2. What a stroke is ─────────────────────────────────────────────
const at = (hz, more = {}) => play(kick, look, { hz, ...more })[1];
const a60 = at(60), a30 = at(30), a120 = at(120);
const off = (a, b) => { let d = 0; for (let i = 0; i < a.map.length; i++) d += Math.abs(a.map[i] - b.map[i]); return d / b.sum; };
check('the same dye at 30, 60 and 120 steps a second', Math.abs(a30.sum / a120.sum - 1) < 0.01 && Math.abs(a60.sum / a120.sum - 1) < 0.01, `${a30.sum.toFixed(2)}, ${a60.sum.toFixed(2)}, ${a120.sum.toFixed(2)}`);
check('and the same thread, cell by cell', off(a30, a120) < 0.02 && off(a60, a120) < 0.02, `${pct(off(a30, a120))} and ${pct(off(a60, a120))} of the dye in another cell`);

/** The dye along the stroke: the needle run again on its own, the map read beside each place it went. */
{
  const R = plateArea(5).r * L * (kick.size ?? 1), w = threadCells(R);
  // How wide: the cells it wet hard, over its length.
  const top = Math.max(...a120.map), wet = a120.map.reduce((n, v) => n + (v > 0.2 * top ? 1 : 0), 0);
  check('it is a thread: long, and a few cells wide', a120.len > 60 * w && wet / a120.len < 5, `${a120.len.toFixed(0)} cells long, ${(wet / a120.len).toFixed(1)} wide`);
  const nd = newNeedle(), along = [];
  strike(nd, 1, 1, L / 2, L / 2, R);
  while (strokeOn(nd, 1 / 960, L / 2, L / 2, R)) along.push(FAULT === 'square' ? Math.max(nd.dye, 0.1) : nd.dye);
  const peak = Math.max(...along), where = along.indexOf(peak) / along.length;
  check('it comes to a point at both ends, richest near where it went in', along[0] < 0.05 * peak && along.at(-1) < 0.05 * peak && where < 0.3, `ends ${pct(along[0] / peak)} and ${pct(along.at(-1) / peak)} of its richest, which is ${pct(where)} of the time in`);
}
const soft = at(60, { strength: 0.5 });
check('a softer drum draws a shorter and a thinner one', soft.len < 0.9 * a60.len && soft.sum / soft.len < 0.8 * a60.sum / a60.len && soft.sum > 0, `half as hard: ${pct(soft.len / a60.len)} as long, ${pct((soft.sum / soft.len) / (a60.sum / a60.len))} as rich`);
const full = at(60, { fill: 3 });
check('in a dish already full it is dry, and drags all the same', full.sum < 0.05 * a60.sum && Math.abs(full.len - a60.len) < 1e-9, `${pct(full.sum / a60.sum)} of the dye`);

// ── 2b. A busy hand ─────────────────────────────────────────────────
{
  /*
    What was reported (the owner, 2027-01-02, of Glow Ink and Embers): "actually
    they are very fast". A stroke took 0.42 s and every drum began one, so a kick
    on every beat at 120 was two new threads a second, each cut by the next.
  */
  const beats = play(kick, look, { hits: 8, every: 0.5, gap: 2 }).slice(1), one = play(kick, look, { hits: 8, gap: 2 }).slice(1);
  const far = (a) => a.reduce((n, h) => n + h.len, 0), ink = (a) => a.reduce((n, h) => n + h.sum, 0);
  // The thread's most, place for place against the same thread with no drum on it, wherever that is a fifth of its richest or more.
  const rich = Math.max(...one[0].map), lit = one[0].map.reduce((m, v, i) => (v > 0.2 * rich ? Math.max(m, beats[0].map[i] / v) : m), 0);
  check('a kick on every beat begins a thread a bar, not one each: the hand finishes what it is drawing', beats.every(h => h.runs === 1) && Math.abs(far(beats) / far(one) - 1) < 1e-6, `${beats.map(h => h.runs).join(' ')} in two seconds each, ${pct(far(beats) / far(one))} as far`);
  check('  and the beats it does not start on show along it: the needle is leaned on and lets more dye go there', lit > 1.5 && lit < 2.5 && ink(beats) < 1.5 * ink(one), `${lit.toFixed(2)} times as rich at a beat, ${pct(ink(beats) / ink(one))} of the dye of a kick alone in all`);
  // The tip at its fastest, in pictures across (the 16:9 picture is two thirds of the plate wide).
  const top = Math.max(...a60.path.slice(1).map(([x, y], i) => Math.hypot(x - a60.path[i][0], y - a60.path[i][1]) * 60)) / (L * 2 / 3);
  check('  and slowly: at its fastest the tip crosses less than 0.7 of the picture a second', top > 0.1 && top < 0.7, `${top.toFixed(2)} (2.5 before)`);
}

// ── 3. The one held down ────────────────────────────────────────────
{
  const run = (wave, hz = 60) => play(held, look, { drum: null, wave, hz, hits: 9 });
  const secs = 10 * GAP;
  const on = run(0.8), off0 = run(0);
  const dye = (r) => r.reduce((a, h) => a + h.sum, 0), len = (r) => r.reduce((a, h) => a + h.len, 0);
  check('the held needle draws in silence, by the look\'s own wave', dye(on) > 0 && on.every(h => h.runs === 1), `${len(on).toFixed(0)} cells in ${secs} seconds`);
  check('and stands still when the wave does', dye(off0) === 0 && len(off0) === 0);
  check('slowly: a drum\'s stroke is at least five times as fast', len(on) / secs < a60.len / NEEDLE_S / 5, `${(len(on) / secs).toFixed(1)} against ${(a60.len / NEEDLE_S).toFixed(0)} cells a second`);
  const slow = run(0.8, 30);
  check('and at 30 steps a second, the same', Math.abs(dye(slow) / dye(on) - 1) < 0.03, pct(dye(slow) / dye(on) - 1));
}

// ── 4. Dye Fade ─────────────────────────────────────────────────────
{
  check('Dye Fade at 0, or with no lamp, takes nothing: exactly 1', [{}, { uvLamp: 3 }, { uvFade: 1 }, { uvFade: 0, uvLamp: 1 }, { uvFade: 1, uvLamp: 0 }].every(s => bleachLeft(s, 1 / 60) === 1));
  const law = (s, t) => Math.exp(-BLEACH_PER_S * s.uvFade ** 2 * s.uvLamp * t);
  const after = (s, t, hz) => { let left = 1; for (let i = 0; i < t * hz; i++) left *= bleachLeft(s, FAULT === 'perframe' ? 1 / 60 : 1 / hz); return left; };
  const g = { uvFade: look.settings.uvFade, uvLamp: look.settings.uvLamp };
  const pace = lookSpeed(look.settings), first = lookSpeed({ ...look.settings, globalSpeed: 0.01321 });
  check('the look\'s own clock turns the dish at under half the speed it was "very fast" at', pace < 0.5 * first, `${pct(pace / first)} of it`);
  const reads = [30, 60, 120].map(hz => after(g, 4, hz));
  check('four seconds of Glow Ink\'s lamp leave the law\'s share, at any frame rate', reads.every(v => Math.abs(v - law(g, 4)) < 1e-9), `${reads.map(pct).join(', ')}, the law ${pct(law(g, 4))}`);
  const rate = (s) => -Math.log(after(s, 1, 60));
  check('twice the tubes bleach it twice as fast, and full Dye Fade is gone in seconds', Math.abs(rate({ ...g, uvLamp: 2 }) / rate(g) - 2) < 1e-6 && after({ uvFade: 1, uvLamp: 1 }, 3, 60) < 0.01 && after({ uvFade: 0.05, uvLamp: 1 }, 60, 60) > 0.7, `x${(rate({ ...g, uvLamp: 2 }) / rate(g)).toFixed(2)}`);
}

// ── 5. What the needle does to the liquid ───────────────────────────
/*
  Reported from the release film of Glow Ink in the Mac app: the strokes'
  edges stand in teeth, like a comb. The thread's dye is not the cause: it is
  laid as a line in pieces of a 120th of a second, and section 2 holds it the
  same cell by cell at any frame rate. What goes with it is. A needle is a
  solid in the layer, and the hands hand the solver that solid once a step:
  one disc where the needle ended the step, told it moved the whole step's
  way (`sink.paddle`, src/lib/areaCords.ts; `layFinger`, src/lib/handSolid.ts).
  A stroke begins at its fastest, and at its fastest the needle crosses more
  than its own width in a step. So the liquid is not drawn along the thread:
  it is struck in separate dots, 13 of them to a stroke at thirty steps a
  second, each thrown two and a half needle widths, and the liquid between
  the dots is left where it was. The thread laid over it is carried forward
  at the dots and not between them, which is a row of teeth, and the teeth
  stand at the frame rate's spacing, so the same drum draws a different
  stroke on a fast machine and a slow one.

  What a real needle does is simpler. It is over any one place for as long as
  it takes to cross it, and carries the liquid there with it for that long:
  about its own width, a little less off its middle line, the same all along
  the stroke and whatever the frame rate. These lines hold that, on the
  look's own kick cord through the real hands and the real sink (`fluidSink`)
  into a hand field laid by the solver's own functions, and read as the
  solver's step reads it (`hsPrep`, src/gpu/wgsl/thinGap.ts): a cell a solid
  fills by χ follows the solid's move, xy / z, by g / (1 + g) of it, g being
  HAND_GRIP·χ. Summed over the stroke's steps as a vector, that is how far
  and which way the hands told each cell of liquid to go:

    along  of the thread's spine (dye over half its richest), nine cells in
           ten are carried at least half a needle width the way the needle
           went there.
    width  no cell is told further than the needle is wide, give or take a
           quarter, in any direction; the spine's median goes between 0.6
           and 1.25 of that width along the stroke; and the solid is the
           needle's own width, not a wider one that would hide the dots.
    same   what each cell is told at 30 and at 60 steps a second is what it
           is told at 120, within a tenth, as vectors.
    wired  the solver lays the needle's solid through `layFingerAlong`
           (src/lib/handSolid.ts), the door this check's stand-in answers.

  The stand-in fluid has two doors. `fingerDrag` is today's, laid as
  FluidSimulation.fingerDrag lays a solid on a thin gap (whole cells, the
  hand's own move, the rest gap's edge). `fingerAlong(x0, y0, x1, y1, radius)`
  is the build's: one straight piece of a solid's path, in the plate's cells
  as the dye's door takes them (a cell's middle at +0.5), the radius rounded
  to whole cells as `fingerDrag` rounds it, laid by
  `layFingerAlong(out, L, x0, y0, x1, y1, r, edge)` exported from
  src/lib/handSolid.ts. Until that export exists the door throws, and `wired`
  reads the solver's source for the same call, so the stand-in cannot pass on
  a function the solver does not use.

  The control is the check's own. Its path is the needle's places as the
  hands gave them at 120 steps a second, before any rounding (the sink's
  `paddle`, or the build's `fingerAlong`), and a line of its own holds that
  path to the thread of dye, which reaches the fluid by another door. Each
  piece is laid as a solid along its length, a cell carried the chord of the
  needle's way inside its own disc about that cell. It must pass `along`,
  `width` and `same`, so the bars can be met; and three wrong builds of it
  must fail: `--fault=stamps` (one disc a step, as today), `--fault=backwards`
  (the right amounts, the wrong way) and `--fault=comb` (the solid laid on
  two fifths of the path, in bands three needle widths apart).

  The app lays its hands on 192 cells (GRID_SIZE, src/engine/frame/
  stepMusic.ts), where the thread is at its one-cell floor; 768 is here to
  hold the rule on a finer hand grid, where the needle is wider than that
  floor. The rest gap only: a lifted cover glass widens the solid's edge.

  This is the hand's half. That the teeth in the film are these dots is read
  from the code and these numbers, not from a solver run: the build's film on
  the show Mac (docs/plan/needs/62-1h-glow-ink-stroke-film.md) is what says
  the stroke's edges came out clean.
*/
const OWED_IDS = ['along', 'width', 'same', 'wired'];
const owed = new Set((process.argv.find(a => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!OWED_IDS.includes(id)) { console.error(`--owed=${id}: not one of ${OWED_IDS.join(', ')}`); process.exit(2); }
let waiting = 0;
/** `asBefore`: the miss is the one the line is owed for. Any other miss fails. */
const owedCheck = (id, name, ok, asBefore, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(`owed ${name} — ${detail}`);
};

/** What one step's hand field tells each cell, added to `T` (x, y a cell): the solver's own reading of it. */
function told(H, T) {
  for (let i = 0, n = T.length / 2; i < n; i++) {
    const z = H[i * 4 + 2];
    if (!(z > 0)) continue;
    const g = HAND_GRIP * Math.min(1, z), k = g / (1 + g) / z;
    T[i * 2] += H[i * 4] * k; T[i * 2 + 1] += H[i * 4 + 1] * k;
  }
}

/** One full kick's stroke through the real hands on a `size`-cell plate at `hz` steps a second: its dye, what each cell was told, the solid's radius and how many were laid. */
function stroke(size, hz) {
  const hands = new AreaHands(), ear = new HitSource(), plate = plateArea(5);
  const masters = setMasters({}, { audioImpact: look.settings.audioImpact, kickBloom: 1 }, { passage: 1 });
  const dye = new Float64Array(size * size), T = new Float64Array(size * size * 2), H = new Float32Array(size * size * 4);
  let r = 0, solids = 0;
  const path = [];
  const fluid = {
    addTemp() {},
    addDensity(x, y, amount) { dye[Math.floor(y) * size + Math.floor(x)] += amount; },
    fingerDrag(x, y, radius, _strength, _dx, _dy, _phase, moved) {
      r = Math.round(radius); solids++;
      layFinger(H, size, x, y, r, moved.x, moved.y, handEdge(size));
    },
    fingerAlong(x0, y0, x1, y1, radius) {
      if (typeof handSolid.layFingerAlong !== 'function') throw new Error('the hands called fingerAlong, and src/lib/handSolid.ts exports no layFingerAlong for it to lay through');
      r = Math.round(radius); solids++; path.push([x0, y0, x1, y1]);
      handSolid.layFingerAlong(H, size, x0, y0, x1, y1, r, handEdge(size));
    },
  };
  const sink = fluidSink(fluid, 1), paddle = sink.paddle;
  sink.paddle = (x, y, rr, mx, my) => { path.push([x - mx, y - my, x, y]); paddle(x, y, rr, mx, my); };
  let onset = null;
  for (let step = 0; step < hz * 2; step++) {
    const time = 10 + step / hz;
    if (step === hz) onset = { at: time, last: 1, strength: 1 };
    const none = { at: null };
    ear.update({ ...QUIET, onsets: { kick: onset || none, snare: none, hats: none } }, time);
    const ctx = { sound: QUIET, shape: { value: () => 0 }, room: null, film: null, hits: ear, roomImpact: 0, filmImpact: 0, soundImpact: 1, shapeImpact: 1, masters };
    hands.step([kick], PRESET_AREAS[look.id] ?? null, (m, band) => cordReading(ctx, m, 0, band), 1 / hz, plate, masters);
    H.fill(0);
    hands.lay(sink, size, 1 / hz, () => ({ r: 1, g: 1, b: 1 }), 0, { pace: 1, dice: () => 0.5, plate });
    told(H, T);
  }
  if (!solids) throw new Error(`no solid reached the stand-in fluid on ${size} cells at ${hz} steps a second: the hands lay the needle's solid through a door this check does not have`);
  return { dye, T, r, solids, path };
}

/** How wide the needle's solid is on a `size`-cell plate, in whole cells, worked out here and not taken from what was laid. */
const wideOn = (size) => 2 * Math.round(NEEDLE_DRAG * threadCells(plateArea(5).r * size * (kick.size ?? 1)));

/**
 * The control's solid along one straight piece: a cell (its middle at +0.5)
 * is carried for as long as the needle is over it, the chord of the piece
 * inside the needle's disc about that cell. Pieces of one step add their
 * chords; the solid's share is the most any piece covered the cell.
 */
function sweep(H, size, x0, y0, x1, y1, r, sign = 1) {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
  if (!(len > 1e-9)) return;
  const ux = dx / len, uy = dy / len, edge = handEdge(size);
  for (let ny = Math.max(1, Math.floor(Math.min(y0, y1) - r - 1)); ny <= Math.min(size - 2, Math.ceil(Math.max(y0, y1) + r)); ny++) {
    for (let nx = Math.max(1, Math.floor(Math.min(x0, x1) - r - 1)); nx <= Math.min(size - 2, Math.ceil(Math.max(x0, x1) + r)); nx++) {
      const px = nx + 0.5 - x0, py = ny + 0.5 - y0, t = px * ux + py * uy, d = Math.abs(py * ux - px * uy);
      if (d >= r) continue;
      const half = Math.sqrt(r * r - d * d), chord = Math.min(len, t + half) - Math.max(0, t - half);
      if (!(chord > 0)) continue;
      const tc = Math.max(0, Math.min(len, t)), chi = Math.max(0, Math.min(1, (r - Math.hypot(px - tc * ux, py - tc * uy)) / edge));
      if (chi <= 0) continue;
      const k = (nx + ny * size) * 4, was = H[k + 2] > 0 ? 1 / H[k + 2] : 0, z = Math.max(H[k + 2], chi);
      const cx = H[k] * was + sign * chord * ux, cy = H[k + 1] * was + sign * chord * uy;
      H[k] = z * cx; H[k + 1] = z * cy; H[k + 2] = z;
    }
  }
}

/** The control at `hz` steps a second: the path's pieces laid along their length, each step's share in one field. */
function control(size, hz, at, wide) {
  const T = new Float64Array(size * size * 2), H = new Float32Array(size * size * 4), r = wide / 2, bits = Math.round(at.length / Math.ceil(NEEDLE_S * hz - 1e-6));
  let gone = 0;
  for (let q = 0; q < at.length; q += bits) {
    H.fill(0);
    const to = Math.min(at.length, q + bits) - 1;
    if (FAULT === 'stamps') layFinger(H, size, Math.round(at[to][2]), Math.round(at[to][3]), r, at[to][2] - at[q][0], at[to][3] - at[q][1], handEdge(size));
    else for (let p = q; p <= to; p++) {
      // The comb: bands three needle widths apart, two fifths of each laid.
      const band = (gone % (3 * wide)) / (3 * wide);
      gone += Math.hypot(at[p][2] - at[p][0], at[p][3] - at[p][1]);
      if (FAULT === 'comb' && band > 0.4) continue;
      sweep(H, size, at[p][0], at[p][1], at[p][2], at[p][3], r, FAULT === 'backwards' ? -1 : 1);
    }
    told(H, T);
  }
  return { T, r, solids: at.length };
}

/** The way the needle went nearest a cell's middle: a unit vector, and how far off the path the cell is. */
function wayAt(path, x, y) {
  let best = Infinity, ux = 0, uy = 0;
  for (let p = 0; p < path.length; p++) {
    const ax = path[p][0], ay = path[p][1], dx = path[p][2] - ax, dy = path[p][3] - ay, l2 = dx * dx + dy * dy;
    if (!(l2 > 1e-12)) continue;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)), d = Math.hypot(x - ax - t * dx, y - ay - t * dy);
    if (d < best) { best = d; const l = Math.sqrt(l2); ux = dx / l; uy = dy / l; }
  }
  return { ux, uy, off: best };
}

/** Of what the cells were told: the share of the spine carried half a width the needle's way, the spine's median that way, and the furthest any cell was told any way, in needle widths. */
function carry(T, spine, wide) {
  const went = spine.map(c => (T[c.i * 2] * c.ux + T[c.i * 2 + 1] * c.uy) / wide).sort((a, b) => a - b);
  let far = 0;
  for (let i = 0; i < T.length; i += 2) far = Math.max(far, Math.hypot(T[i], T[i + 1]));
  return { on: went.filter(v => v >= 0.5).length / went.length, mid: went[went.length >> 1], far: far / wide };
}
/** How far two strokes part, cell by cell and as vectors, as a share of the second's. */
const parts = (a, b) => { let d = 0, t = 0; for (let i = 0; i < a.length; i += 2) { d += Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1]); t += Math.hypot(b[i], b[i + 1]); } return d / t; };

{
  const RATES = [30, 60, 120], SIZES = [192, 768];
  const ALONG = 0.9, FAR = 1.25, MID_LOW = 0.6, SAME = 0.1;
  const plates = SIZES.map(size => {
    const runs = RATES.map(hz => stroke(size, hz)), dye = runs[2].dye, at = runs[2].path, path = { at, wide: wideOn(size) };
    let peak = 0;
    for (const v of dye) if (v > peak) peak = v;
    const spine = [];
    for (let i = 0; i < dye.length; i++) if (dye[i] > 0.5 * peak) spine.push({ i, ...wayAt(path.at, (i % size) + 0.5, Math.floor(i / size) + 0.5) });
    // The thread is dry at its two ends (the needle's dip), so the middle four fifths of the places are the ones that must be on dye.
    const cut = Math.ceil(at.length / 10), mids = at.slice(cut, -cut).filter(([, , x, y]) => dye[Math.floor(y) * size + Math.floor(x)] > 0).length;
    return { size, path, runs, spine, stray: Math.max(...spine.map(c => c.off)), mids, of: at.length - 2 * cut };
  });
  check("the control's path is the thread the hands laid", plates.every(p => p.stray <= p.path.wide / 4 + 0.5 && p.mids === p.of && p.spine.length > 30),
    plates.map(p => `${p.size}: ${p.spine.length} spine cells, the furthest ${p.stray.toFixed(2)} cells off it (bar ${(p.path.wide / 4 + 0.5).toFixed(1)}), ${p.mids} of its middle ${p.of} places on dye`).join('; '));
  const read = (field) => plates.map(p => {
    const T = RATES.map((hz, k) => field(p, hz, k));
    return { p, c: T.map(t => carry(t.T, p.spine, p.path.wide)), off: T.map(t => parts(t.T, T[2].T)), r: T.map(t => t.r) };
  });
  const passes = (rows) => ({
    along: rows.every(w => w.c.every(c => c.on >= ALONG)),
    width: rows.every(w => w.c.every(c => c.far <= FAR && c.mid >= MID_LOW && c.mid <= FAR) && w.r.every(r => 2 * r === w.p.path.wide)),
    same: rows.every(w => w.off.every(v => v <= SAME)),
  });
  const say = (rows, f) => rows.map(w => `${w.p.size}: ${w.c.map((c, k) => f(c, w, k)).join(', ')}`).join('; ');
  const now = read((p, hz, k) => p.runs[k]), ok = passes(now), thirty = now.map(w => ({ c: w.c[0], off: w.off[0] }));
  const between = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
  console.log(`     (a stroke's solids at 30, 60 and 120 steps a second: ${plates[0].runs.map(a => a.solids).join(', ')}; the needle is ${plates.map(p => `${p.path.wide} cells wide on ${p.size}`).join(', ')}; 192 is the app's hand grid)`);
  owedCheck('along', 'the needle carries the liquid all along its thread, not in dots  [62-1h]', ok.along, thirty.every(t => between(t.c.on, 0.05, 0.6)),
    `spine carried half a width its way at 30, 60, 120 steps a second, on ${say(now, c => pct(c.on))}; bar ${pct(ALONG)}`);
  owedCheck('width', '  and no cell further than the needle is wide  [62-1h]', ok.width, thirty.every(t => between(t.c.far, 2, 5)) && now.every(w => w.r.every(r => 2 * r === w.p.path.wide)),
    `furthest told and the spine's median, in needle widths, on ${say(now, c => `${c.far.toFixed(2)} and ${c.mid.toFixed(2)}`)}; bars ${FAR} and ${MID_LOW} to ${FAR}; the solid ${now.map(w => 2 * w.r[0]).join(' and ')} cells wide`);
  owedCheck('same', '  the same at 30, 60 and 120 steps a second, cell by cell  [62-1h]', ok.same, thirty.every(t => between(t.off, 0.5, 2)),
    `30 and 60 part from 120 by, on ${now.map(w => `${w.p.size}: ${pct(w.off[0])}, ${pct(w.off[1])}`).join('; ')}; bar ${pct(SAME)}`);
  const solver = readFileSync(new URL('../../src/sim/fluidSimulation.ts', import.meta.url), 'utf8'), lays = /\blayFingerAlong\(/.test(solver), made = typeof handSolid.layFingerAlong === 'function';
  owedCheck('wired', '  and the solver lays it through layFingerAlong, as this check does  [62-1h]', lays && made, !lays && !made,
    `src/lib/handSolid.ts ${made ? 'exports' : 'does not export'} layFingerAlong; src/sim/fluidSimulation.ts ${lays ? 'calls' : 'does not call'} it`);
  const ctl = read((p, hz) => control(p.size, hz, p.path.at, p.path.wide)), cok = passes(ctl);
  check(`control: a solid laid along the stroke's own path passes all three${FAULT === 'stamps' ? ' (one disc a step: must fail)' : FAULT === 'backwards' ? ' (told the wrong way: must fail)' : FAULT === 'comb' ? ' (laid in bands: must fail)' : ''}`, cok.along && cok.width && cok.same,
    `carried ${say(ctl, c => pct(c.on))}; furthest ${say(ctl, c => c.far.toFixed(2))}; median ${say(ctl, c => c.mid.toFixed(2))}; parts ${ctl.map(w => `${w.p.size}: ${pct(w.off[0])}, ${pct(w.off[1])}`).join('; ')}`);
}

console.log(failed ? `\n${failed} failed${waiting ? `, ${waiting} owed` : ''}` : waiting ? `\nall good, ${waiting} owed` : '\nall good');
process.exit(failed ? 1 : 0);
