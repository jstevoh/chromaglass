#!/usr/bin/env node
/**
 * A puff of air on the beat (PLAN 57-20; `npm run airbeat`; `-- --node` for the
 * half that needs no GPU, about a second).
 *
 * What was asked: the looks should answer the music in many ways and not only
 * by pressing the plate (the owner, 2026-12-26). A cord can now blow across
 * the liquid (lib/areaBreath.ts), and three looks do it on the snare. This asks
 * whether that is a breath: on its drum and at no other time, in one place and
 * one way while it lasts, from somewhere else on the next, and dragging the
 * liquid under it without sliding the picture.
 *
 * The first half plays every built-in look's own Blow cord through the real
 * parts: a drum's onset into the hit source (lib/hitSource.ts), the cord on the
 * real hands (lib/areaCords.ts), and a sink that writes down each step of air.
 * The second lays those same steps, as recorded, on the real solver with a thin
 * gap (scripts/lab-entry.ts), beside the same plate with no air, so the
 * difference is the breath's and not the plate's own drift.
 *
 * What it does not see: how it looks, which is the film's to say, and that the
 * app's loop hands the breath to the solver, which is one call shared with the
 * Blow tool (`fluidSink`, read below from the source as well as run).
 */
import { AreaHands, AREA_TARGETS, fluidSink, plateArea } from '../src/lib/areaCords.ts';
import { DRAUGHT_TURN_S, PUFF_ORBIT } from '../src/lib/areaBreath.ts';
import { BLOW_STRENGTH } from '../src/lib/handCarry.ts';
import { cordReading } from '../src/lib/sceneMap.ts';
import { HitSource } from '../src/lib/hitSource.ts';
import { setMasters } from '../src/lib/musicCords.ts';
import { PRESETS } from '../src/presets.ts';
import { PRESET_AREAS } from '../src/lib/plateAreas.ts';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
};

const HZ = 60, L = 128, EVERY = 60, HITS = 8;
const QUIET = { bass: 0, mid: 0, treble: 0, volume: 0, energy: 0, timbre: 0, complexity: 0, features: { bands: new Array(8).fill(0) } };

/**
 * `cord` alone for `HITS` strikes of `drum` (or none), a second apart, at Sound
 * Drive `drive`. Returns each hit's steps of air, in order: a list of
 * { x, y, r, dx, dy, share } or null for a step with none; the steps before the
 * first hit are `before`.
 */
function play(cord, look, { drum = 'snare', strength = 1, drive = look.settings.audioImpact || 0.45, sound = QUIET, hits = HITS } = {}) {
  const hands = new AreaHands(), ear = new HitSource(), plate = plateArea(5);
  const masters = setMasters({}, { audioImpact: drive, kickBloom: 1 }, { passage: 1 });
  const out = Array.from({ length: hits + 1 }, () => []);
  let onset = null, air = null;
  const sink = { heat() {}, dye() {}, paddle() {}, blow(x, y, r, dx, dy, share) { if (air) throw new Error('two breaths from one straw in a step'); air = { x, y, r, dx, dy, share }; } };
  for (let step = 0; step < EVERY * (hits + 1); step++) {
    const time = 10 + step / HZ, hit = Math.floor(step / EVERY);
    if (drum && step % EVERY === 0 && hit > 0) onset = { at: time, last: strength, strength };
    const none = { at: null };
    ear.update({ ...sound, onsets: { kick: (drum === 'kick' && onset) || none, snare: (drum === 'snare' && onset) || none, hats: none } }, time);
    const ctx = { sound, shape: null, room: null, film: null, hits: ear, roomImpact: 0, filmImpact: 0, soundImpact: 1, shapeImpact: 1, masters };
    hands.step([cord], PRESET_AREAS[look.id] ?? null, (m, band) => cordReading(ctx, m, 0, band), 1 / HZ, plate, masters);
    air = null;
    hands.lay(sink, L, 1 / HZ, () => ({ r: 1, g: 1, b: 1 }), 0, { pace: 1, dice: () => 0.5, plate });
    out[hit].push(air);
  }
  return { before: out[0], hits: out.slice(1) };
}
const blown = (steps) => steps.filter(Boolean);

// ── 1. The looks' own cords, on the real hands ──────────────────────
const WANT = ['comet', 'aurora-borealis', 'solar-flare'];
const straws = PRESETS.flatMap(look => (look.settings.sceneMappings ?? []).filter(m => m.setting === 'areaBlow' && m.enabled !== false).map(cord => ({ look, cord })));
const has = new Set(straws.map(s => s.look.id));
check('the patch bay offers it, and the looks that should blow do', AREA_TARGETS.some(t => t.key === 'areaBlow') && WANT.every(id => has.has(id)), [...has].join(', '));
const mirrored = PRESETS.filter(p => p.settings.kaleidoscope > 1).map(p => p.id);
check('no look behind a mirror does: it would show one puff many times, all blowing at the middle', mirrored.length >= 4 && !mirrored.some(id => has.has(id)), `${mirrored.length} mirrored looks`);

const wrong = { quiet: [], kick: [], drive: [], miss: [], moves: [], late: [], hangs: [], square: [] };
let near = Infinity, net = 0, longest = 0;
const played = new Map();
for (const { look, cord } of straws) {
  const id = look.id, run = play(cord, look), soft = play(cord, look, { strength: 0.6 });
  played.set(id, run);
  if (blown(play(cord, look, { drum: null }).hits.flat()).length || blown(run.before).length) wrong.quiet.push(id);
  if (blown(play(cord, look, { drum: 'kick' }).hits.flat()).length) wrong.kick.push(id);
  if (blown(play(cord, look, { drive: 0 }).hits.flat()).length) wrong.drive.push(id);
  let px = null, sum = [0, 0], all = 0;
  for (const steps of run.hits) {
    const air = blown(steps);
    if (!air.length) { wrong.miss.push(id); continue; }
    const top = Math.max(...air.map(a => a.share)), a0 = air[0];
    if (steps.findIndex(a => a?.share >= top - 1e-9) + 1 > 3 || !steps[0]) wrong.late.push(id);
    if (air.some(a => a.x !== a0.x || a.y !== a0.y || a.dx !== a0.dx || a.dy !== a0.dy)) wrong.moves.push(id);
    // Gone, to a hundredth of its top, before the next drum.
    const last = steps[steps.length - 1]; if (last && last.share > 0.01 * top) wrong.hangs.push(id);
    longest = Math.max(longest, steps.filter(a => a && a.share > 0.01 * top).length / HZ);
    if (px) near = Math.min(near, Math.hypot(a0.x - px.x, a0.y - px.y) / (PUFF_ORBIT * L / 2));
    px = a0;
    for (const a of air) { sum[0] += a.share * a.dx; sum[1] += a.share * a.dy; all += a.share; }
  }
  net = Math.max(net, Math.hypot(...sum) / all);
  const peak = (r) => Math.max(...blown(r.hits.flat()).map(a => a.share));
  // Speed goes with the cord, drag with its square: the same drum at 0.6 of the strength.
  if (!(peak(soft) < 0.75 * peak(run) && peak(soft) > 0)) wrong.square.push(id);
  const a0 = blown(run.hits[0])[0], out = (a0.x - L / 2) * a0.dx + (a0.y - L / 2) * a0.dy;
  console.log(`     ${id}: ${(14 * Math.sqrt(peak(run))).toFixed(1)} m/s at its hardest, ${(blown(run.hits[0]).length / HZ).toFixed(2)} s of air, straw ${(a0.r / L * 200).toFixed(0)} mm, blowing ${out < 0 ? 'in' : 'out'}`);
}
const none = (k) => straws.length > 0 && wrong[k].length === 0;
const said = (k) => (wrong[k].length ? `not so: ${[...new Set(wrong[k])].join(', ')}` : `${straws.length} of ${straws.length}`);
check('every snare is one puff', none('miss'), `${said('miss')}, ${HITS} snares each`);
check('no air in silence, on the kick, or with Sound Drive at nothing', none('quiet') && none('kick') && none('drive'), ['quiet', 'kick', 'drive'].map(said).join('; '));
check('a puff is up within three frames of the drum', none('late'), said('late'));
check('it stays where it landed and blows one way until it dies', none('moves'), said('moves'));
check('and it has died before a drum a second later', none('hangs'), `${said('hangs')}, the longest ${longest.toFixed(2)} s`);
check('the next one comes from somewhere else: never within half the straw\'s circle of the last', near > 0.5, `the nearest two in a row ${near.toFixed(2)} of its radius apart`);
check('a bar of them pushes the liquid no one way', straws.length > 0 && net < 0.35, `net ${(100 * net).toFixed(0)}% of what they push in all, at worst`);
check('a softer drum is a softer puff', none('square'), said('square'));

{
  // A cord with no gate is a held breath, whose straw walks round once in DRAUGHT_TURN_S.
  const look = PRESETS.find(p => p.id === 'comet'), secs = DRAUGHT_TURN_S / 4;
  const held = { source: 'sound', feature: 'energy', setting: 'areaBlow', depth: 0.5 };
  const steps = blown(play(held, look, { drum: null, sound: { ...QUIET, energy: 0.8 }, hits: secs - 1 }).hits.flat().slice());
  const at = (a) => Math.atan2(a.y - L / 2, a.x - L / 2);
  const span = (((at(steps[steps.length - 1]) - at(steps[0])) + 2 * Math.PI) % (2 * Math.PI)), want = 2 * Math.PI * (steps.length - 1) / HZ / DRAUGHT_TURN_S;
  const along = Math.min(...steps.map(a => (-(a.y - L / 2) * a.dx + (a.x - L / 2) * a.dy) / Math.hypot(a.x - L / 2, a.y - L / 2)));
  check('with no gate it is one held breath, the straw walked slowly round and blowing along its walk', steps.length > 60 && Math.abs(span - want) < 0.02 && along > 0.99,
    `${(span * 180 / Math.PI).toFixed(0)}° in ${(steps.length / HZ).toFixed(1)} s, wanted ${(want * 180 / Math.PI).toFixed(0)}°`);
}
{
  // The app's own sink: the Blow tool's air and its hand on a ferrofluid, one of each, at the tool's own strength.
  const told = [];
  const f = { addTemp() {}, addDensity() {}, fingerDrag() {}, blowWind: (...a) => { told.push(['wind', ...a]); return 1; }, blowPhase: (...a) => { told.push(['phase', ...a]); } };
  fluidSink(f, 1.5).blow(50.4, 60.6, 6, 1, 0, 0.5);
  check('the app lays it as the Blow tool does, on the film and on a ferrofluid', JSON.stringify(told) === JSON.stringify([['phase', 50, 61, 4, BLOW_STRENGTH * 0.5, 1, 0], ['wind', 50, 61, 4, BLOW_STRENGTH * 0.5, 1, 0]]), JSON.stringify(told));
}

// ── 2. The same air on the real solver ──────────────────────────────
if (!process.argv.includes('--node')) {
  const { openLab } = await import('./lab.mjs');
  const { page, close } = await openLab();
  try {
    // Comet River's as it ships, and Solar Flare's turned to blow outward (a depth below nothing).
    for (const id of ['comet', 'solar-flare']) {
      const { look, cord } = straws.find(s => s.look.id === id), air = (id === 'comet' ? played.get(id) : play({ ...cord, depth: -cord.depth }, look, { hits: 1 })).hits[0];
      const on = air.filter(Boolean).length, a = air[0], out = (a.x - L / 2) * a.dx + (a.y - L / 2) * a.dy;
      check(`${id}: the straw blows ${id === 'comet' ? 'in' : 'out, its depth turned below nothing'}`, id === 'comet' ? out < 0 : out > 0);
      const m = await page.evaluate(async ({ id, air, on, L }) => {
        const look = lab.look(id).settings, DT = look.globalSpeed * 0.2;
        const over = { thinGap: 1, gapThickness: look.gapThickness ?? 0.45, dt: DT, advection: look.advection };
        // One plate and one drop under the straw's lee, `steps` blown or not.
        const run = async (blow) => {
          await lab.create(2 * L, L);
          const a = air[0], n = Math.hypot(a.dx, a.dy);
          lab.dye((a.x + a.dx / n * 2 * a.r) / L, (a.y + a.dy / n * 2 * a.r) / L, 0.05, [0.2, 0.5, 0.9], 1);
          lab.dye(1 - a.x / L, 1 - a.y / L, 0.05, [0.9, 0.5, 0.2], 1);
          lab.flush(DT);
          await lab.step(4, over);
          const peak = 6;
          let vel = null, ms = 0;
          for (let k = 0; k < on; k++) {
            const p = air[k];
            if (blow) { const t = performance.now(); lab.breath(p.x, p.y, p.r, p.dx, p.dy, p.share); lab.airDent(p.x, p.y, p.r, p.dx, p.dy, p.share); ms += performance.now() - t; }
            lab.glassStep(1 / 60);
            lab.flush(DT);
            await lab.step(1, over, true);
            if (k === peak) vel = await lab.field('vel');
          }
          for (let k = 0; k < 8; k++) { lab.glassStep(1 / 60); lab.flush(DT); await lab.step(1, over, true); }
          return { vel: Array.from(vel), after: Array.from(await lab.field('vel')), dye: Array.from(await lab.field('dye')), ms: ms / on };
        };
        const A = await run(true), B = await run(false), a = air[0];
        const disp = DT * look.advection * (2 * L - 2) / (2 * L), mmps = 1000 * disp * 0.2 / lab.stepSeconds;
        const mean = (v, x, y, r) => { let s = 0, n = 0; for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) if (Math.hypot(i + 0.5 - x, j + 0.5 - y) < r) { const k = (i + j * L) * 4; s += v[k] * a.dx + v[k + 1] * a.dy; n++; } return mmps * s / n; };
        const under = mean(A.vel, a.x, a.y, a.r) - mean(B.vel, a.x, a.y, a.r);
        const far = mean(A.vel, L - a.x, L - a.y, a.r) - mean(B.vel, L - a.x, L - a.y, a.r);
        const over1 = mean(A.after, a.x, a.y, a.r) - mean(B.after, a.x, a.y, a.r);
        const whole = mean(A.vel, L / 2, L / 2, L / 2) - mean(B.vel, L / 2, L / 2, L / 2);
        // Where each half's colour ends, blown less not: the drop in the lee, and the one across the dish.
        const at = (d, x, y) => { let t = 0, sx = 0, sy = 0; for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) if (Math.hypot(i + 0.5 - x, j + 0.5 - y) < 0.2 * L) { const v = d[(i + j * L) * 4 + 3]; t += v; sx += v * i; sy += v * j; } return { t, x: sx / t, y: sy / t }; };
        const moved = (x, y) => { const p = at(A.dye, x, y), q = at(B.dye, x, y); return ((p.x - q.x) * a.dx + (p.y - q.y) * a.dy) / L * 200; };
        const sum = (d) => { let t = 0; for (let k = 3; k < d.length; k += 4) t += d[k]; return t; };
        return { under, far, over1, whole, lee: moved(a.x + a.dx * 2 * a.r, a.y + a.dy * 2 * a.r), across: moved(L - a.x, L - a.y), dye: sum(A.dye) / sum(B.dye), ms: A.ms };
      }, { id, air, on, L });
      const f = (x, d = 2) => x.toFixed(d);
      console.log(`     ${id}, one snare: ${f(m.under)} mm/s under the straw, ${f(m.far)} across the dish, ${f(m.whole)} over the whole plate, ${f(m.over1, 3)} an eighth of a second after it stops; the drop in its lee moved ${f(m.lee)} mm, the one across the dish ${f(m.across, 3)}; ${f(m.ms)} ms of CPU a step`);
      check(`${id}: the liquid under the puff goes the way it blows`, a && m.under > 1 && m.lee > 0.3, `${f(m.under)} mm/s, its drop ${f(m.lee)} mm`);
      check(`${id}: across the dish it is still, and the plate as a whole goes nowhere`, Math.abs(m.far) < 0.1 * m.under && Math.abs(m.whole) < 0.1 * m.under && Math.abs(m.across) < 0.1 * m.lee, `${f(100 * m.far / m.under, 1)}% and ${f(100 * m.whole / m.under, 1)}% of the speed under it`);
      check(`${id}: it stops when the air does`, Math.abs(m.over1) < 0.05 * m.under, `${f(100 * m.over1 / m.under, 1)}% left`);
      check(`${id}: no colour is lost or made`, Math.abs(m.dye - 1) < 0.02, `${f(100 * (m.dye - 1))}%`);
    }
  } finally { await close(); }
}

console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
