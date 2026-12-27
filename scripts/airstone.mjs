#!/usr/bin/env node
/**
 * Bubbles on the hats, from an air stone (PLAN 57-25; `npm run airstone`, node,
 * under half a minute).
 *
 * What was asked: the looks should answer the music in many ways and not only
 * by pressing the plate (the owner, 2026-12-26), and, the day before, that
 * bubbles are too distracting and there should be "fewer and quieter" of them.
 * So a stone in three dishes (lib/airStone.ts) lets a few small ones go on the
 * hats. This asks whether that is what it does: on its drum and at no other
 * time, from one place and one after another, each a ball that never touches
 * both glasses, a harder hat more of them and not larger ones, never a crowd,
 * and all of them gone back into the liquid soon after the hats stop.
 *
 * Every line plays the look's own cord through the real parts: a drum's onset
 * into the hit source (lib/hitSource.ts), the cord on the real hands
 * (lib/areaCords.ts), and the real `BubbleField` in the look's own liquid and
 * gap, on a dish that is still, one that is stirred and one that draws
 * everything into its middle, which is the worst case for joining. Where a
 * line could be passed by a stone that did nothing, or by the kind of bubble
 * this is not, that one is asked the same question and must fail it: a stone
 * of air that does not dissolve.
 *
 * What it does not see: how a bubble is drawn (`npm run bubblelook`,
 * `npm run bubblespecks`), which is a film's to say, and what the gas that
 * went back does to the liquid, which is nothing here (PLAN 57-25a).
 */
import { readFileSync } from 'node:fs';
import { AreaHands, AREA_TARGETS, plateArea } from '../src/lib/areaCords.ts';
import { co2Diffusivity, STONE_FACE, STONE_GAP_S, STONE_MOST, STONE_OWES, STONES } from '../src/lib/airStone.ts';
import { BubbleField } from '../src/lib/bubbles.ts';
import { cordReading } from '../src/lib/sceneMap.ts';
import { HitSource } from '../src/lib/hitSource.ts';
import { setMasters } from '../src/lib/musicCords.ts';
import { makeRng } from '../src/lib/rng.ts';
import { PRESETS } from '../src/presets.ts';
import { PRESET_AREAS } from '../src/lib/plateAreas.ts';
import { airRoom, halfGapCells, layLookAir } from '../src/sim/lookAir.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
};

const N = 192, HZ = 60, DT = 1 / HZ, UNITS = 0.05 * 190 * 60;
const QUIET = { bass: 0, mid: 0, treble: 0, volume: 0, energy: 0, timbre: 0, complexity: 0, features: { bands: new Array(8).fill(0) } };

// ── The dishes, in cells a second ────────────────────────────────────────
const still = () => [0, 0];
/** Turning and drawing in, about 5 mm/s half way out, so all of them meet in the middle. */
const gathering = (x, y) => { const dx = x - N / 2, dy = y - N / 2; return [-0.1 * dy - 0.05 * dx, 0.1 * dx - 0.05 * dy]; };
/** Four rolls turning against each other, some 5 mm/s along their sides, and still at the rim. */
const stirring = (x, y) => {
  const X = Math.PI * x / N, Y = Math.PI * y / N;
  return [6 * Math.sin(2 * X) * Math.cos(2 * Y), -6 * Math.cos(2 * X) * Math.sin(2 * Y)];
};
const DISHES = { still, stirring, gathering };

/**
 * `look`'s own cord for `secs` seconds on its own dish, a `drum` struck every
 * `every` seconds until `until`. `each(field, step)` is called after every step.
 */
function play(look, cord, { drum = 'hats', strength = 1, every = 0.5, drive = look.settings.audioImpact || 0.45, secs = 10, until = secs, dish = stirring, seed = 1, sound = QUIET, each, onLet, bubbles, field = new BubbleField(N, makeRng(seed)), feeds } = {}) {
  const hands = new AreaHands(), ear = new HitSource(), plate = plateArea(5);
  const masters = setMasters({}, { audioImpact: drive, kickBloom: 1 }, { passage: 1 });
  const s = { ...DEFAULT_SETTINGS, ...look.settings, ...(bubbles ?? {}) };
  field.gapCurve = s.gapCurvature ?? 0;
  const sink = { heat() {}, dye() {}, paddle() {}, stone(x, y, gas) { feeds?.push({ x, y, gas }); field.feedStone(x, y, gas); } };
  const vel = (x, y, out) => { const v = dish(x, y); out[0] = v[0] / UNITS; out[1] = v[1] / UNITS; };
  const seen = new Set(field.bubbles.map(b => b.id));
  let onset = null, hits = 0;
  for (let step = 0; step < secs * HZ; step++) {
    const time = 10 + step * DT;
    if (drum && time - 10 < until && Math.floor(step * DT / every + 1e-9) !== Math.floor((step - 1) * DT / every + 1e-9)) { onset = { at: time, last: strength, strength }; hits++; }
    const none = { at: null }, of = (d) => (drum === d && onset) || none;
    ear.update({ ...sound, onsets: { kick: of('kick'), snare: of('snare'), hats: of('hats') } }, time);
    const ctx = { sound, shape: null, room: null, film: null, hits: ear, roomImpact: 0, filmImpact: 0, soundImpact: 1, shapeImpact: 1, masters };
    hands.step([cord], PRESET_AREAS[look.id] ?? null, (m, band) => cordReading(ctx, m, 0, band), DT, plate, masters);
    hands.lay(sink, N, DT, () => ({ r: 1, g: 1, b: 1 }), 0, { pace: 1, dice: () => 0.5, plate });
    field.liquid(s);
    // The frame loop's own rule for a look with none of its own (engine/frame/stepDish.ts).
    if (!(s.bubbles > 0) && !(s.bubbleFizz > 0)) { if (field.anyKept) field.clearLooks(); else if (field.bubbles.length) field.clear(); }
    const was = new Map(field.bubbles.map(b => [b.id, b]));
    field.step(DT, vel, 0, 0);
    for (const b of field.bubbles) if (!was.has(b.id) && !seen.has(b.id)) { seen.add(b.id); onLet?.(b, step, hits); }
    each?.(field, step);
  }
  return { field, let: seen.size, hits };
}
const mm = (cells) => cells * 200 / N;

// ── 1. Which looks, and when ─────────────────────────────────────────────
const WANT = ['foam-cells', 'splodascope', 'clock-glass'];
const stones = PRESETS.flatMap(look => (look.settings.sceneMappings ?? []).filter(m => m.setting === 'areaStone' && m.enabled !== false).map(cord => ({ look, cord })));
const has = new Set(stones.map(s => s.look.id));
check('the patch bay offers an air stone, and just the looks that should have one do', AREA_TARGETS.some(t => t.key === 'areaStone') && [...has].sort().join() === [...WANT, 'bead-mandala'].sort().join(), `${[...has].join(', ')}; Bead Mandala is Splodascope behind a mirror, and Broken Signal, a clean plate made from it, has none`);

const wrong = { quiet: [], kick: [], snare: [], drive: [], few: [], fast: [], place: [], apart: [], harder: [], bigger: [], wide: [], crowd: [], gone: [], stays: [] };
const rates = [], fast = [];
for (const { look, cord } of stones) {
  const id = look.id;
  if (play(look, cord, { drum: null }).let) wrong.quiet.push(id);
  if (play(look, cord, { drum: 'kick' }).let) wrong.kick.push(id);
  if (play(look, cord, { drum: 'snare' }).let) wrong.snare.push(id);
  if (play(look, cord, { drive: 0 }).let) wrong.drive.push(id);

  // Where and when each is let go, at the look's own Sound Drive.
  const lets = [], feeds = [];
  const run = play(look, cord, { secs: 3, feeds, onLet: (b, step) => lets.push({ x: b.x, y: b.y, r: b.r, step }) });
  const each = lets.length / run.hits;
  rates.push(each);
  if (!(each >= 0.8 && each <= 2.2)) wrong.few.push(id);
  const at = feeds[0], reach = Math.max(...lets.map(b => Math.hypot(b.x - at.x, b.y - at.y)));
  // One step of being carried is allowed on top of the stone's own face.
  if (!(mm(reach) <= STONE_FACE * 1e3 + 0.3) || feeds.some(f => f.x !== at.x || f.y !== at.y)) wrong.place.push(id);
  const steps = lets.map(b => b.step), gap = Math.min(...steps.slice(1).map((s, i) => s - steps[i]));
  if (!(gap * DT >= STONE_GAP_S - DT / 2)) wrong.apart.push(id);

  // A softer hat is fewer, and the same size.
  const softLets = [];
  play(look, cord, { secs: 3, strength: 0.6, onLet: (b) => softLets.push(b.r) });
  const mean = (a) => a.reduce((s, r) => s + r, 0) / a.length;
  if (!(softLets.length > 0 && softLets.length < 0.9 * lets.length)) wrong.harder.push(id);
  if (Math.abs(mean(softLets) / mean(lets.map(b => b.r)) - 1) > 0.15) wrong.bigger.push(id);
  // Two seconds of eighths and of sixteenths at 120: faster than a hit falls away, so a gate on it opens once for the lot.
  const runs = [0.25, 0.125].map(every => play(look, cord, { secs: 2, every, dish: still }).let);
  fast.push(...runs);
  if (!(runs[0] >= 4 && runs[1] >= runs[0])) wrong.fast.push(id);
  console.log(`     ${id}: ${each.toFixed(2)} a hat (${(softLets.length / run.hits).toFixed(2)} at 0.6 as hard), ${mm(2 * Math.min(...lets.map(b => b.r))).toFixed(2)} to ${mm(2 * Math.max(...lets.map(b => b.r))).toFixed(2)} mm across, ${mm(at.x - N / 2).toFixed(0)}, ${mm(at.y - N / 2).toFixed(0)} mm from the middle`);
}
const none = (k) => stones.length > 0 && wrong[k].length === 0;
const said = (...ks) => ks.map(k => (wrong[k].length ? `not so for ${[...new Set(wrong[k])].join(', ')}` : `${stones.length} of ${stones.length}`)).join('; ');
check('the hats let bubbles go, one or two each', none('few'), `${Math.min(...rates).toFixed(2)} to ${Math.max(...rates).toFixed(2)} a hat, wanted 0.8 to 2`);
check('none in silence, on the kick, on the snare, or with Sound Drive at nothing', none('quiet') && none('kick') && none('snare') && none('drive'), said('quiet', 'kick', 'snare', 'drive'));
check('and hats faster than a hit falls away are a stream, not one bubble for the run', none('fast'), `${Math.min(...fast)} to ${Math.max(...fast)} in two seconds of eighths or sixteenths, wanted 4 or more`);
check('all from one place, no wider than the stone', none('place'), said('place'));
check('one after another, never two at once', none('apart'), said('apart'));
check('a softer hat is fewer of them, not smaller ones', none('harder') && none('bigger'), said('harder', 'bigger'));

// ── 2. A minute of sixteenths, the busiest hats there are ────────────────
/** The most there were, the widest one had over half the gap where it stood, and seconds from the last hat until none was left (null: some still were at the end). */
function minute(look, cord, dish, { co2 = true, seed = 1 } = {}) {
  let most = 0, share = 0, gone = null, lasts = 0, joined = 0, was = [];
  const UNTIL = 60, SECS = 400;
  play(look, cord, {
    every: 0.125, until: UNTIL, secs: SECS, dish, seed,
    each: (f, step) => {
      if (!co2) for (const b of f.bubbles) { b.co2 = undefined; b.straw = true; }
      most = Math.max(most, f.bubbles.length);
      // One that went while still well over the size a plate drops (0.3 cells) went into another.
      const now = new Set(f.bubbles.map(b => b.id));
      for (const b of was) if (b.r > 0.36 && !now.has(b.id)) joined++;
      was = f.bubbles.map(b => ({ id: b.id, r: b.r }));
      for (const b of f.bubbles) share = Math.max(share, b.r / halfGapCells(f, b.x, b.y));
      if (step * DT >= UNTIL && gone === null && !f.bubbles.length) gone = step * DT - UNTIL;
      // How long a ball as wide as the gap would last with nothing moving: the most any of these may.
      if (!step) lasts = (halfGapCells(f, N / 2, N / 2) * 0.2 / N) ** 2 / (2 * co2Diffusivity(f.liquidMu, false));
    },
  });
  return { most, share, gone, lasts, joined };
}
let widest = 0, crowd = 0, slowest = 0, moving = 0, lasts = Infinity, joins = Infinity;
for (const { look, cord } of stones) for (const [name, dish] of Object.entries(DISHES)) {
  const m = minute(look, cord, dish), id = `${look.id} ${name}`;
  widest = Math.max(widest, m.share); crowd = Math.max(crowd, m.most); slowest = Math.max(slowest, m.gone ?? Infinity);
  if (!(m.share > 0 && m.share < 1)) wrong.wide.push(id);
  if (!(m.most > 0 && m.most <= STONE_MOST)) wrong.crowd.push(id);
  lasts = Math.min(lasts, m.lasts);
  if (name === 'gathering') joins = Math.min(joins, m.joined);
  if (name === 'stirring') moving = Math.max(moving, m.gone ?? Infinity);
  if (!(m.gone !== null && m.gone < m.lasts)) wrong.gone.push(id);
  console.log(`     ${id}: at most ${m.most} at once, ${m.joined} joined, the widest ${(100 * m.share).toFixed(0)}% of the gap, the last gone ${m.gone === null ? 'never' : `${m.gone.toFixed(0)} s`} after the last hat`);
}
const control = stones[0] && minute(stones[0].look, stones[0].cord, gathering, { co2: false });
check('every one is still a ball after a minute of sixteenths: narrower than the gap, so no white disc', none('wide'), `the widest ${(100 * widest).toFixed(0)}% of the gap; a stone of air, which stays: ${(100 * control.share).toFixed(0)}%`);
check('and a stone of air would have made discs, so the line can fail', control?.share > 1, `${(100 * control.share).toFixed(0)}% of the gap`);
check('though where the liquid draws them together they do join, as bubbles there do', joins > 0, `${joins} or more joined in the minute`);
check('never a crowd', none('crowd') && crowd === STONE_MOST, `at most ${crowd}, ${STONE_MOST} allowed, and the busiest dish did ask for them all`);
check('when the hats stop they are gone from a moving dish in seconds', moving < 20, `the last gone after ${moving.toFixed(0)} s, wanted under 20`);
check('and from any dish before a ball as wide as the gap would be', none('gone'), `the last after ${slowest.toFixed(0)} s at most, of ${lasts.toFixed(0)}`);
check('where one of air stays', control?.gone === null, control?.gone === null ? 'still there five minutes on' : `gone after ${control?.gone} s`);

// ── 3. The gas's own law, against numbers from outside this code ─────────
{
  // Carbon dioxide in paraffins near room temperature is measured at some 1 to 3e-9 m²/s; in water, 1.9e-9.
  const oil = co2Diffusivity(0.019, false), water = co2Diffusivity(1e-3, true);
  check('carbon dioxide spreads through the oil as fast as it is measured to', oil > 0.7e-9 && oil < 3e-9 && Math.abs(water - 1.9e-9) < 1e-11, `${(oil * 1e9).toFixed(2)}e-9 m²/s in 19 cP oil, ${(water * 1e9).toFixed(2)}e-9 in water`);

  // Epstein and Plesset, no flow: r² falls by 2·D·β a second, so a ball of r lasts r²/(2Dβ), β the 1.0 of a litre in a litre.
  const f = new BubbleField(N, makeRng(1)), look = stones[0].look, s = { ...DEFAULT_SETTINGS, ...look.settings };
  f.liquid(s);
  let life = null, r0 = null;
  f.feedStone(N / 2, N / 2, 0.5);
  for (let i = 0; i < 300 * HZ && life === null; i++) {
    f.step(DT, (x, y, o) => { o[0] = 0; o[1] = 0; }, 0, 0);
    if (r0 === null && f.bubbles.length) r0 = f.bubbles[0].r * 0.2 / N;
    if (r0 !== null && !f.bubbles.length) life = i * DT;
  }
  const law = r0 * r0 / (2 * co2Diffusivity(f.liquidMu, false) * 1.0), cut = 1 - (0.3 * 0.2 / N / r0) ** 2;
  check('in a still dish one lasts as long as Epstein and Plesset say', life !== null && Math.abs(life / (law * cut) - 1) < 0.25, `${life?.toFixed(1)} s for ${(2e3 * r0).toFixed(2)} mm across, the law ${(law * cut).toFixed(1)} s down to the smallest a plate keeps`);

  // One that has run into a bubble of air keeps the air.
  const g = new BubbleField(N, makeRng(1));
  g.liquid(s);
  g.feedStone(N / 2, N / 2, 0.5);
  for (let i = 0; i < 3 && !g.bubbles.length; i++) g.step(DT, (x, y, o) => { o[0] = 0; o[1] = 0; }, 0, 0);
  const b = g.bubbles[0], r = b.r = 0.7;
  b.co2 = 0.5; b.straw = true;
  for (let i = 0; i < 240 * HZ; i++) g.step(DT, (x, y, o) => { o[0] = 0; o[1] = 0; }, 0, 0);
  const left = g.bubbles[0];
  check('and one that is half air loses its half and keeps the air', !!left && Math.abs((left.r / r) ** 2 - 0.5) < 0.05 && !(left.co2 > 0.01), left ? `${(100 * (left.r / r) ** 2).toFixed(0)}% of it left after four minutes` : 'gone');
}

// ── 4. The rest of the plate ─────────────────────────────────────────────
{
  // A look with Bubbles and Fizz at nothing keeps them, and its frame loop knows to.
  const foam = stones.find(s => s.look.id === 'foam-cells');
  let on = 0;
  play(foam.look, foam.cord, { secs: 5, each: (f) => { on = Math.max(on, f.stoneCount); } });
  const step = readFileSync('src/engine/frame/stepDish.ts', 'utf8'), draw = readFileSync('src/engine/frame/present.ts', 'utf8'), pal = readFileSync('src/engine/palette.ts', 'utf8');
  check('Foam Cells keeps them though its own Bubbles is at nothing', (foam.look.settings.bubbles ?? 0) === 0 && on > 0, `${on} on the plate at once`);
  check('and the app\'s own lines step, draw and feed them (read in the source, not run)', /bubbleAmt > 0 \|\| fizz > 0 \|\| bubbles\.anyKept/.test(step) && /hasStone\) \? 0\.3/.test(draw) && /anyKept \? bubblesRef\.current\.pack\(\)/.test(draw) && /stone: \(x, y, gas\) => bubblesRef\.current\.feedStone\(x, y, gas\)/.test(pal), 'stepDish.ts, present.ts, palette.ts');

  // The kick's own bubbles still have their room among them (sim/lookAir.ts): two minutes of kicks, the stone on eighths and off.
  const kicks = (look, cord, stone) => {
    const amount = { ...DEFAULT_SETTINGS, ...look.settings }.bubbles, dice = makeRng(3, 'airstone');
    let laid = 0;
    play(look, cord, {
      drum: stone ? 'hats' : null, every: 0.25, secs: 120,
      each: (f, step) => {
        if (step % (HZ / 2) || !airRoom(f, amount, 0)) return;
        const n = f.bubbles.length;
        layLookAir(f, dice, 40 + 112 * dice.float(), 40 + 112 * dice.float(), 0.9 * N / 192, 3 * N / 192, amount);
        laid += f.bubbles.length - n;
      },
    });
    return laid;
  };
  const pairs = stones.filter(({ look }) => ({ ...DEFAULT_SETTINGS, ...look.settings }).bubbles > 0).map(({ look, cord }) => [look.id, kicks(look, cord, false), kicks(look, cord, true)]);
  check('the kick lays its own air as if there were no stone', pairs.length > 0 && pairs.every(([, a, b]) => a > 0 && b >= 0.6 * a), pairs.map(([id, a, b]) => `${id} ${b} in two minutes, ${a} without`).join('; '));

  // A plate with no stone is the plate it was: not one roll of the dice.
  const run = (gas) => {
    const f = new BubbleField(N, makeRng(5));
    f.liquid({ ...DEFAULT_SETTINGS, ...foam.look.settings });
    for (let i = 0; i < 12; i++) f.spawn(60 + 6 * i, 90, 2);
    for (let i = 0; i < 10 * HZ; i++) { if (gas !== null && i % 30 === 0) f.feedStone(N / 2, N / 2, gas); f.step(DT, (x, y, o) => { const v = stirring(x, y); o[0] = v[0] / UNITS; o[1] = v[1] / UNITS; }, 0, 0); }
    return JSON.stringify(f.bubbles.map(b => [b.x, b.y, b.r]));
  };
  check('a plate whose stone is never fed is the same to the last bit, and one that is fed is not', run(null) === run(0) && run(null) !== run(0.5));

  // Saved with a hat half let go: the plate it is put back on lets go the rest, and still knows whose they are.
  const { look, cord } = foam, on_ = { ...DEFAULT_SETTINGS, ...look.settings }, rest = (x, y, o) => { o[0] = 0; o[1] = 0; };
  const a = new BubbleField(N, makeRng(1)), b = new BubbleField(N, makeRng(99));
  a.liquid(on_); b.liquid(on_);
  a.feedStone(N / 2, N / 2, 2);
  for (let i = 0; i < 6; i++) a.step(DT, rest, 0, 0);
  const saved = structuredClone(a.snapshot()), then = a.stoneCount;
  b.restore(saved);
  const back = b.stoneCount;
  for (const f of [a, b]) for (let i = 0; i < HZ; i++) f.step(DT, rest, 0, 0);
  check('a saved plate carries its stone and what it still owes', then > 0 && back === then && a.stoneCount > then && b.stoneCount === a.stoneCount, `${then} let go when it was saved, ${b.stoneCount} a second on, ${a.stoneCount} on the plate it was saved from`);

  // Fed for ever and from everywhere, it owes no more than it may.
  const f = new BubbleField(N, makeRng(1));
  f.liquid({ ...DEFAULT_SETTINGS, ...look.settings });
  for (let i = 0; i < 50; i++) f.feedStone(10 + 3 * i, 90, 9);
  const q = f.snapshot().stones;
  f.feedStone(NaN, 1, 1);
  check('a roll does not go on after it has ended, however hard it was', q.length === STONES && q.every(s => s.owed <= STONE_OWES) && f.snapshot().stones.length === STONES, `${q.length} stones, owing ${Math.max(...q.map(s => s.owed))} at most`);

  // A gate on a trembling level is not a string of hats: what it lets go is what one opening does.
  const tremble = { source: 'sound', feature: 'energy', setting: 'areaStone', depth: 0.5, mode: 'gate', threshold: 0.3, attack: foam.cord.attack, release: foam.cord.release };
  const shaky = { ...QUIET, energy: 0.6 };
  let shook = 0;
  play(look, tremble, { drum: null, sound: shaky, secs: 10, each: (_, i) => { shaky.energy = 0.6 + 0.04 * (i % 2 ? 1 : -1); }, onLet: () => shook++ });
  check('a gated level that trembles does not run it', shook <= 3, `${shook} in 10 s`);

  // With no gate the level holds the valve open.
  let n = 0;
  const held = { source: 'sound', feature: 'energy', setting: 'areaStone', depth: 0.5 };
  play(look, held, { drum: null, sound: { ...QUIET, energy: 0.8 }, secs: 5, onLet: () => n++ });
  check('with no gate the level holds its valve open', n >= 5 && n <= 5 * 4, `${n} in 5 s`);
}

console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
