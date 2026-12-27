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
 *      in under half a second, nothing in silence, on the other drum, or with
 *      Sound Drive at nothing.
 *   2. What a stroke is: the same thread at 30, 60 and 120 steps a second, thin,
 *      a point at both ends, richer where it went in, shorter and thinner for
 *      a softer drum; a bar of them pushes the liquid no one way; a full dish
 *      gets less dye and the same drag.
 *   3. The needle held down by the look's own wave walks in silence, and not
 *      when its wave is still.
 *   4. Dye Fade: 0, or no lamp, is exactly 1; the law is e^-kt with k as the
 *      tubes and as the fade squared; any number of steps, the same dye.
 *
 * `--fault=<name>` puts one wrong thing in and must go red: `dots` (the thread
 * laid once a step whatever its length), `twice` (each hit strikes again half
 * way), `square` (no dip at either end), `oneway` (every stroke the same way),
 * `perframe` (the fade counts steps and not seconds).
 */
import { AreaHands, AREA_TARGETS, plateArea } from '../src/lib/areaCords.ts';
import { NEEDLE_S, newNeedle, strike, strokeOn, threadCells } from '../src/lib/needleStroke.ts';
import { bleachLeft, BLEACH_PER_S } from '../src/lib/blackLight.ts';
import { cordReading } from '../src/lib/sceneMap.ts';
import { HitSource } from '../src/lib/hitSource.ts';
import { setMasters } from '../src/lib/musicCords.ts';
import { PRESETS } from '../src/presets.ts';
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

/**
 * `cord` alone for `hits` strikes of `drum` (or none), a second apart, at `hz`
 * steps a second. One entry a second, the one before the first hit first:
 * the dye laid (its map, its total), the path of the needle, the liquid's
 * push, and when it first and last moved.
 */
function play(cord, look, { drum = 'kick', strength = 1, drive = look.settings.audioImpact, hits = 1, hz = 60, fill = 0, wave = 0 } = {}) {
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
      const at = (step % hz) / hz; s.first ??= at; s.last = at;
    },
  };
  for (step = 0; step < hz * (hits + 1); step++) {
    const time = 10 + step / hz, sec = Math.floor(step / hz);
    s = secs[sec];
    const on = step % hz === 0 || (FAULT === 'twice' && step % hz === Math.round(hz * 0.55));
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

// ── 3. The one held down ────────────────────────────────────────────
{
  const run = (wave, hz = 60) => play(held, look, { drum: null, wave, hz, hits: 9 });
  const on = run(0.8), off0 = run(0);
  const dye = (r) => r.reduce((a, h) => a + h.sum, 0), len = (r) => r.reduce((a, h) => a + h.len, 0);
  check('the held needle draws in silence, by the look\'s own wave', dye(on) > 0 && on.every(h => h.runs === 1), `${len(on).toFixed(0)} cells in ten seconds`);
  check('and stands still when the wave does', dye(off0) === 0 && len(off0) === 0);
  check('slowly: a drum\'s stroke is at least five times as fast', len(on) / 10 < a60.len / NEEDLE_S / 5, `${(len(on) / 10).toFixed(1)} against ${(a60.len / NEEDLE_S).toFixed(0)} cells a second`);
  const slow = run(0.8, 30);
  check('and at 30 steps a second, the same', Math.abs(dye(slow) / dye(on) - 1) < 0.03, pct(dye(slow) / dye(on) - 1));
}

// ── 4. Dye Fade ─────────────────────────────────────────────────────
{
  check('Dye Fade at 0, or with no lamp, takes nothing: exactly 1', [{}, { uvLamp: 3 }, { uvFade: 1 }, { uvFade: 0, uvLamp: 1 }, { uvFade: 1, uvLamp: 0 }].every(s => bleachLeft(s, 1 / 60) === 1));
  const law = (s, t) => Math.exp(-BLEACH_PER_S * s.uvFade ** 2 * s.uvLamp * t);
  const after = (s, t, hz) => { let left = 1; for (let i = 0; i < t * hz; i++) left *= bleachLeft(s, FAULT === 'perframe' ? 1 / 60 : 1 / hz); return left; };
  const g = { uvFade: look.settings.uvFade, uvLamp: look.settings.uvLamp };
  const reads = [30, 60, 120].map(hz => after(g, 4, hz));
  check('four seconds of Glow Ink\'s lamp leave the law\'s share, at any frame rate', reads.every(v => Math.abs(v - law(g, 4)) < 1e-9), `${reads.map(pct).join(', ')}, the law ${pct(law(g, 4))}`);
  const rate = (s) => -Math.log(after(s, 1, 60));
  check('twice the tubes bleach it twice as fast, and full Dye Fade is gone in seconds', Math.abs(rate({ ...g, uvLamp: 2 }) / rate(g) - 2) < 1e-6 && after({ uvFade: 1, uvLamp: 1 }, 3, 60) < 0.01 && after({ uvFade: 0.05, uvLamp: 1 }, 60, 60) > 0.7, `x${(rate({ ...g, uvLamp: 2 }) / rate(g)).toFixed(2)}`);
}

console.log(failed ? `\n${failed} failed` : '\nall good');
process.exit(failed ? 1 : 0);
