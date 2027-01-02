#!/usr/bin/env node
/**
 * What a look does at the drop (PLAN 57-70, 57-70a Flood, 57-70b Stir;
 * src/lib/dropMoves.ts): the tracker, the two rides, and what each does to
 * Lava Pop's liquid in the real solver.
 *
 *   npm run dropmoves -- --owed=wiring
 *   npm run dropmoves -- --node          the arithmetic alone, no GPU
 *
 * What was asked for (the owner, 2026-12-27): the liquid's movement on Lava
 * Pop to speed up at the drop, and then a menu of different things a look
 * can do at the drop. The lines each move owes are the ten of
 * docs/plan/needs/57-71-drop-move-checks.md, and the number in front of a
 * line below is that file's. A later row (57-71 onward) adds its own lines
 * here under its own id.
 *
 * The song is made, not heard: 120 beats a minute, a build, a faint drop
 * (strength 0.4), a breakdown, a build, a full drop (strength 1), a
 * breakdown, and at the end a full drop into a groove that never breaks
 * down. Made, because the tracker's rules are about the song's shape and a
 * heard song's shape is `npm run shape`'s to prove.
 *
 * Two halves.
 *
 * The arithmetic (`-- --node` runs it alone): the tracker's level through
 * that song for a throw and a hold; the ride's numbers frame by frame; and
 * Flood's liquid run through the cover glass's own model (lib/cover.ts) on
 * Lava Pop's carrier, where the gap, the wetted area and the liquid lost off
 * the dish are exact.
 *
 * The solver (`scripts/nodelab.mjs`, Dawn on Vulkan; a cloud session runs it
 * on Mesa's software Vulkan): a made plate of dye discs and oil cells in
 * Lava Pop's liquid, rocked to and fro, stepped through a drop with each move
 * and through the same steps with none. Each move's measure is the mean
 * speed of the liquid inside the dish, read off the solver's own velocity
 * field. The plate is made, not the look's own opening pour, because the
 * measure is a ratio against the same plate left alone and a made plate is
 * the same every run.
 *
 * Owed. `wiring` is the part still to be built (57-70's settings, the
 * frame's call, the picker on the desk and the phone, Lava Pop's preset):
 * its lines print as owed while `dropMove` is not a setting, and are red the
 * day they pass with the id still listed (the convention of `airedge.mjs`).
 * The PR that builds it takes `wiring` out of `--owed` in
 * scripts/checks.json and never edits a line or a bar.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { labStack, openNodeLab } from './nodelab.mjs';
import {
  DROP_MOVES, DROP_MOVE_IDS, HOLD_BARS, FLOOD_ML, FLOOD_ML_S, STIR_DIAL, DROP_FAINTEST,
  dropLevel, dropMoveNew, dropMoveStep, dropStrength, throwShape,
} from '../src/lib/dropMoves.ts';
import { coverNew, coverAdd, coverStep, COVER_AREA, carrierTension, holdGap, weightPressure } from '../src/lib/cover.ts';
import { thicknessViscosity } from '../src/lib/turntable.ts';
import { stirOf } from '../src/lib/stir.ts';
import { PRESETS } from '../src/presets.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { PatchBay } from '../src/lib/sceneMap.ts';
import { makeDropMove } from '../src/engine/frame/dropMove.ts';
import { makeDrain } from '../src/engine/frame/drain.ts';

const NODE_ONLY = process.argv.includes('--node');
/** `--only=flood` runs the solver's half for that move alone (the arithmetic always runs whole): each move is minutes on software Vulkan. */
const only = process.argv.find((a) => a.startsWith('--only='));
const ONLY = (id) => !only || only.slice('--only='.length).split(',').includes(id);
/** A misspelt `--only=` would skip both moves and still end "all ok": it fails the run instead, as a misspelt `--owed=` does below. */
const onlyUnknown = only ? only.slice('--only='.length).split(',').filter((id) => !['flood', 'stir'].includes(id)) : [];
const IDS = ['wiring'];
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (onlyUnknown.length) check('every id in --only is a move this check runs through the solver', false, `unknown: ${onlyUnknown.join(', ') || '(empty)'} (known: flood, stir)`);
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
/** `mainState`: what the line is owed for is absent, the only state an owed line is excused in. */
const line = (id, name, ok, detail, mainState) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!mainState) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};
const f = (x, d = 2) => Number(x).toFixed(d);

/* ------------------------------------------------------------------ the song */

const BAR = 2, BEAT = BAR / 4;
/** Bars at which things happen. A faint drop, a full one, and a full one into a groove that never breaks down. */
const SONG = { build1: 2, faint: 4, break1: 8, build2: 10, full: 12, break2: 18, build3: 22, last: 24, end: 24 + HOLD_BARS + 4 };
const EVENTS = [
  { kind: 'build', at: SONG.build1 * BAR, strength: 0.5 }, { kind: 'drop', at: SONG.faint * BAR, strength: 0.4 },
  { kind: 'breakdown', at: SONG.break1 * BAR, strength: 0.6 }, { kind: 'build', at: SONG.build2 * BAR, strength: 0.8 },
  { kind: 'drop', at: SONG.full * BAR, strength: 1 }, { kind: 'breakdown', at: SONG.break2 * BAR, strength: 0.7 },
  { kind: 'build', at: SONG.build3 * BAR, strength: 0.8 }, { kind: 'drop', at: SONG.last * BAR, strength: 1 },
];
/** The song's shape at `t` seconds, as SongShape would report it. */
const shapeAt = (t) => {
  const b = t / BAR;
  const section = b < SONG.build1 ? 'quiet' : b < SONG.faint ? 'build' : b < SONG.break1 ? 'steady' : b < SONG.build2 ? 'breakdown'
    : b < SONG.full ? 'build' : b < SONG.break2 ? 'steady' : b < SONG.build3 ? 'breakdown' : b < SONG.last ? 'build' : 'steady';
  const lastDrop = b >= SONG.last ? SONG.last * BAR : b >= SONG.full ? SONG.full * BAR : b >= SONG.faint ? SONG.faint * BAR : null;
  return { section, lastDrop };
};
const LOOK = { ...DEFAULT_SETTINGS, ...PRESETS.find((p) => p.id === 'classic').settings };
const FPS = 60, DT = 1 / FPS;
/**
 * The ride through the whole song at 60 frames a second. `each(t, out, st)`
 * is called every frame; `over(t)` may change the move or the amount on the
 * way, as a hand on the picker would.
 */
const ride = (move, amount, each, over = null, from = 0, to = SONG.end * BAR) => {
  const st = dropMoveNew();
  const inp = { move, amount, time: 0, dt: DT, barSeconds: BAR, section: 'quiet', lastDrop: null, events: EVENTS, coverWeight: LOOK.coverWeight };
  for (let k = Math.round(from * FPS); k < Math.round(to * FPS); k++) {
    const t = k * DT, s = shapeAt(t);
    inp.time = t; inp.section = s.section; inp.lastDrop = s.lastDrop; inp.move = move; inp.amount = amount;
    if (over) over(t, inp);
    each(t, dropMoveStep(st, inp), st);
  }
};
/**
 * The same ride for a kind of move, straight through the tracker. Neither
 * of this PR's two rows is a throw (Stir was one until the solver read its
 * one-bar stroke at 1.13 times), and the rows 57-71 onward add are, so the
 * throw is held to its lines here whether or not a row uses it yet.
 */
const rideKind = (kind, each, from = 0, to = SONG.end * BAR) => {
  const st = dropMoveNew();
  const inp = { move: 'none', amount: 1, time: 0, dt: DT, barSeconds: BAR, section: 'quiet', lastDrop: null, events: EVENTS, coverWeight: LOOK.coverWeight };
  for (let k = Math.round(from * FPS); k < Math.round(to * FPS); k++) {
    const t = k * DT, s = shapeAt(t);
    inp.time = t; inp.section = s.section; inp.lastDrop = s.lastDrop;
    each(t, dropLevel(st, kind, inp));
  }
};
/** The level `bars` bars into the song, for a kind of move. */
const levels = (kind) => { const at = new Map(); rideKind(kind, (t, level) => at.set(Math.round(t * FPS), level)); return (bars) => at.get(Math.round(bars * BAR * FPS)); };

/* ------------------------------------------------------------- the tracker */

console.log('\nThe tracker: one level from the song\'s shape');
{
  check('the table has a row for every id, each a throw or a hold with a label and a hint',
    DROP_MOVE_IDS.length === Object.keys(DROP_MOVES).length && DROP_MOVE_IDS.every((id) => DROP_MOVES[id] && DROP_MOVES[id].label && DROP_MOVES[id].hint && ['throw', 'hold'].includes(DROP_MOVES[id].kind)) && DROP_MOVE_IDS[0] === 'none',
    DROP_MOVE_IDS.map((id) => `${id}: ${DROP_MOVES[id].kind}`).join(', '));
  check('Flood and Stir are holds: each lasts the passage', DROP_MOVES.flood.kind === 'hold' && DROP_MOVES.stir.kind === 'hold');

  const th = levels('throw'), ho = levels('hold');
  const onBeat = th(SONG.full + 1 / 8);
  check('a throw is up within an eighth of a bar of the full drop', onBeat > 0.85, `level ${f(onBeat)} an eighth of a bar after (bar: over 0.85)`);
  check('4 it lets go: a throw is under 0.1 two bars after its drop', th(SONG.full + 2) < 0.1 && th(SONG.full - 0.01) === 0, `level ${f(th(SONG.full + 2), 3)} two bars after, ${f(th(SONG.full - 0.01), 3)} just before`);
  let low = 1; for (let b = SONG.full + 0.25; b < SONG.break2; b += 0.125) low = Math.min(low, ho(b));
  check('4 a hold is over 0.8 from a beat after the full drop until the breakdown', low > 0.8, `lowest ${f(low)} between bar ${SONG.full + 0.25} and bar ${SONG.break2}`);
  check('4 it lets go: a hold is under 0.1 two bars after the breakdown', ho(SONG.break2 + 2) < 0.1, `level ${f(ho(SONG.break2 + 2), 3)} (it eases out over a bar: ${f(ho(SONG.break2 + 0.5))} half a bar after)`);
  const still = ho(SONG.last + HOLD_BARS - 0.5), gone = ho(SONG.last + HOLD_BARS + 2);
  check(`4 in a song that never breaks down a hold lets go by itself after ${HOLD_BARS} bars`, still > 0.8 && gone < 0.1, `level ${f(still)} half a bar before, ${f(gone, 3)} two bars after`);
  const faintT = th(SONG.faint + 1 / 16), faintH = ho(SONG.faint + 1);
  check('3 a faint drop makes a small move: strength 0.4 gives a level of 0.4', Math.abs(faintT - 0.4) < 0.03 && Math.abs(faintH - 0.4) < 0.01, `throw ${f(faintT)}, hold ${f(faintH)}`);
  check(`3 the faintest drop still makes ${DROP_FAINTEST} of the move, and a drop the list has lost counts as full`,
    dropStrength([{ kind: 'drop', at: 5, strength: 0.05 }], 5) === DROP_FAINTEST && dropStrength([], 5) === 1 && dropStrength(EVENTS, SONG.full * BAR) === 1,
    `strength 0.05 → ${dropStrength([{ kind: 'drop', at: 5, strength: 0.05 }], 5)}`);
  // A look switched to in the middle of the passage: the ride starts there.
  let jump = 0, last = 0, reached = 0, lateThrow = 0;
  ride('flood', 1, (t, o) => { jump = Math.max(jump, o.level - last); last = o.level; reached = Math.max(reached, o.level); }, null, (SONG.full + 2) * BAR, SONG.break2 * BAR);
  rideKind('throw', (t, level) => { lateThrow = Math.max(lateThrow, level); }, (SONG.full + 2) * BAR, SONG.break2 * BAR);
  check('a hold joined two bars into the passage comes up over a beat and does not jump; a throw joined late is not made late',
    jump <= DT / BEAT + 1e-9 && reached > 0.99 && lateThrow === 0, `largest step ${f(jump, 4)} a frame (a beat's rise is ${f(DT / BEAT, 4)}), reaches ${f(reached)}; late throw ${lateThrow}`);
  check('the throw\'s shape is 0 before, 1 at the end of its rise, 0 a bar later', throwShape(-0.1) === 0 && Math.abs(throwShape(1 / 16) - 1) < 1e-9 && throwShape(1.07) === 0);
}

/* ---------------------------------------------------------------- the ride */

console.log('\nThe ride: what the frame is handed');
{
  let any = 0; const zero = (o) => { any = Math.max(any, Math.abs(o.liquidMl), Math.abs(o.turbulenceScale), Math.abs(o.hand)); };
  ride('none', 1, (t, o) => zero(o));
  const none = any; any = 0;
  ride('flood', 0, (t, o) => zero(o)); ride('stir', 0, (t, o) => zero(o));
  check('1 off is today: with None every number handed over is exactly 0 through the whole song', none === 0, `largest ${none}`);
  check('8 the amount dial at 0 is None\'s plate: exactly 0 for Flood and for Stir', any === 0, `largest ${any}`);

  // `hand` keeps the hardest lift and `press` the hardest press, apart: a lowest value alone would read 0 for a ride that only ever pressed.
  const peak = (move, amount) => { let ml = 0, stir = 0, hand = 0, press = 0; ride(move, amount, (t, o) => { ml = Math.max(ml, o.liquidMl); stir = Math.max(stir, o.turbulenceScale); hand = Math.min(hand, o.hand); press = Math.max(press, o.hand); }); return { ml, stir, hand, press }; };
  const f1 = peak('flood', 1), f2 = peak('flood', 2), s1 = peak('stir', 1), s2 = peak('stir', 2);
  check(`Flood at amount 1 runs ${FLOOD_ML} mL in and no stir; Stir raises the stir dial by ${STIR_DIAL} and adds no liquid`,
    Math.abs(f1.ml - FLOOD_ML) < 1e-6 && f1.stir === 0 && Math.abs(s1.stir - STIR_DIAL) < 0.01 && s1.ml === 0 && s1.hand === 0 && s1.press === 0, `Flood ${f(f1.ml)} mL, Stir +${f(s1.stir, 3)}`);
  check('8 the amount dial at 2 is larger than at 1', f2.ml > f1.ml * 1.9 && s2.stir > s1.stir * 1.9, `Flood ${f(f1.ml)} → ${f(f2.ml)} mL, Stir +${f(s1.stir, 3)} → +${f(s2.stir, 3)}`);
  let most = 0; ride('stir', 2, (t, o) => { most = Math.max(most, o.turbulenceScale); }, (t, inp) => { inp.amount = 9; });
  check('the amount dial stops at 2 whatever it is asked: Stir never adds more than twice its own to the dial', Math.abs(most - 2 * STIR_DIAL) < 1e-9, `largest +${f(most, 3)} asked for 9 times`);
  check('the hand on the glass only ever lifts: no move presses', f1.hand < 0 && f2.hand < 0 && f1.hand >= -1 && [f1, f2, s1, s2].every((r) => r.press === 0), `hardest press ${Math.max(f1.press, f2.press, s1.press, s2.press)}; Flood's hand ${f(f1.hand, 4)} at amount 1 (the glass's own weight is ${f(weightPressure(LOOK.coverWeight) / 1000, 4)})`);

  /** The fastest the liquid changed, mL a second, and what was left at the end. */
  const rate = (amount, over) => { let last = 0, top = 0, end = 0; ride('flood', amount, (t, o) => { top = Math.max(top, Math.abs(o.liquidMl - last) / DT); last = o.liquidMl; end = o.liquidMl; }, over); return { top, end }; };
  const plain = rate(1), big = rate(2);
  const toNone = rate(1, (t, inp) => { if (t > (SONG.full + 2) * BAR && t < SONG.build3 * BAR) inp.move = 'none'; });
  const yank = rate(2, (t, inp) => { if (t > (SONG.full + 3) * BAR) inp.amount = 0; });
  const worst = Math.max(plain.top, big.top, toNone.top, yank.top);
  check(`10 Flood's liquid arrives and leaves at ${FLOOD_ML_S} mL a second at most: through the song, at amount 2, with the picker set to None mid-flood, with the amount pulled to 0`,
    worst <= FLOOD_ML_S + 1e-6 && plain.top > FLOOD_ML_S * 0.99, `fastest ${f(plain.top, 3)}, ${f(big.top, 3)}, ${f(toNone.top, 3)}, ${f(yank.top, 3)} mL/s`);
  check('and it all comes back off: exactly 0 mL over the look\'s own when each of those songs ends', plain.end === 0 && big.end === 0 && toNone.end === 0 && yank.end === 0, `${plain.end}, ${big.end}, ${toNone.end}, ${yank.end}`);
}

/* ------------------------------------------- Flood on the cover glass's model */

console.log('\nFlood on the cover glass (lib/cover.ts), Lava Pop\'s carrier');
const NU = thicknessViscosity(LOOK.gapThickness), SIGMA = carrierTension(NU);
{
  /** Flood's song on the glass. `press`: a hand pressing as the liquid leaves, the fault the ride must not make. */
  const glass = (amount, from, to, press = 0) => {
    const s = coverNew(LOOK.liquidMl), k = { nu: NU, grams: LOOK.coverWeight, hand: 0 };
    for (let i = 0; i < 120; i++) coverStep(s, DT, k);
    const rest = s.h; let top = rest, air = 1, last = 0, lastMl = 0, gone = -1, soon = 0;
    ride('flood', amount, (t, o) => {
      coverAdd(s, (o.liquidMl - lastMl) * 1e-6);
      k.hand = o.hand + (o.liquidMl < lastMl ? press : 0);
      lastMl = o.liquidMl;
      const h = coverStep(s, DT, k);
      top = Math.max(top, h); air = Math.min(air, s.wet / COVER_AREA); last = h;
      // `gone`: the moment the last of the added liquid has left; `soon`: the gap two seconds after that.
      if (top > rest * 1.01 && o.liquidMl === 0 && gone < 0) gone = t;
      if (gone >= 0 && t <= gone + 2) soon = h;
    }, null, from, to);
    k.hand = 0; for (let i = 0; i < 240; i++) last = coverStep(s, DT, k);
    return { rest, top, air, last, gone, soon, off: s.off * 1e6, bead: s.bead * 1e6 };
  };
  const one = glass(1, (SONG.full - 1) * BAR, (SONG.break2 + 3) * BAR);
  const held = holdGap(SIGMA, weightPressure(LOOK.coverWeight));
  check('2 it happens: 13 mL lifts the glass from its rest gap to the gap its own weight holds, and the speed for a push goes as the gap squared',
    one.top > one.rest * 1.18 && Math.abs(one.top / held - 1) < 0.01, `${f(one.rest * 1000)} → ${f(one.top * 1000)} mm (the weight holds ${f(held * 1000)} mm): speed × ${f((one.top / one.rest) ** 2)}`);
  check('no air comes in under the glass and nothing runs off the dish', one.top > one.rest * 1.18 && one.air > 0.9999 && one.off < 1e-6, `wetted ${f(one.air, 4)} of the glass at the least, ${f(one.off, 3)} mL off the dish`);
  check('9 the pool is back within 2% two seconds after the last of the added liquid has gone', one.top > one.rest * 1.18 && one.gone > 0 && Math.abs(one.soon / one.rest - 1) < 0.02,
    `${f(one.soon * 1000, 3)} mm against ${f(one.rest * 1000, 3)} at rest; the liquid is gone ${f(one.gone - SONG.break2 * BAR)} s after the breakdown begins (${f(one.last * 1000, 3)} mm at the end)`);
  const two = glass(2, (SONG.full - 1) * BAR, (SONG.break2 + 4) * BAR);
  check('8 at amount 2 the pool is deeper than at 1, still with no air and nothing off the dish', two.top > one.top * 1.1 && two.air > 0.9999 && two.off < 1e-6 && Math.abs(two.last / two.rest - 1) < 0.02,
    `${f(two.top * 1000)} mm against ${f(one.top * 1000)}; wetted ${f(two.air, 4)}, ${f(two.off, 3)} mL off, back to ${f(two.last * 1000, 3)} mm`);
  // Eight drops in a row: a song of a bar's drop and a bar's breakdown, over and over.
  {
    const s = coverNew(LOOK.liquidMl), k = { nu: NU, grams: LOOK.coverWeight, hand: 0 };
    for (let i = 0; i < 120; i++) coverStep(s, DT, k);
    const rest = s.h, st = dropMoveNew(); let lastMl = 0, h = rest; const tops = new Array(8).fill(0);
    const inp = { move: 'flood', amount: 1, time: 0, dt: DT, barSeconds: BAR, section: 'steady', lastDrop: null, events: [], coverWeight: LOOK.coverWeight };
    for (let i = 0; i < 8 * 3 * BAR * FPS; i++) {
      const t = i * DT, n = Math.floor(t / (3 * BAR)), into = t - n * 3 * BAR;
      inp.time = t; inp.lastDrop = n * 3 * BAR; inp.section = into < BAR ? 'steady' : 'breakdown';
      const o = dropMoveStep(st, inp);
      coverAdd(s, (o.liquidMl - lastMl) * 1e-6); lastMl = o.liquidMl; k.hand = o.hand; h = coverStep(s, DT, k);
      tops[n] = Math.max(tops[n], h);
    }
    check('7 the dish does not fill: each of eight drops in a row deepens the pool, and after the eighth it is no more than a tenth deeper', tops.every((x) => x > rest * 1.15) && h / rest < 1.1 && h / rest > 0.98 && s.off < 1e-12,
      `${f(rest * 1000, 3)} → ${f(h * 1000, 3)} mm, ${f(s.off * 1e6, 3)} mL off the dish; deepest in each of the eight ${f(Math.min(...tops) * 1000)} to ${f(Math.max(...tops) * 1000)} mm`);
  }
  // The control: the measuring can see the fault the ride avoids.
  const pressed = glass(1, (SONG.full - 1) * BAR, (SONG.break2 + 3) * BAR, 0.05);
  check('control: the same flood pressed out by a hand loses liquid off the dish and ends shallower, and this check sees it', pressed.off > 1 && pressed.last < pressed.rest * 0.98,
    `${f(pressed.off, 1)} mL off the dish, the pool ends at ${f(pressed.last * 1000)} mm`);
}

/* ------------------------------------------------------------- the wiring */

console.log('\nThe wiring (57-70): the settings, the frame, the picker, Lava Pop');
{
  const absent = !('dropMove' in DEFAULT_SETTINGS);
  line('wiring', 'the two settings exist and their defaults are today\'s picture: At the Drop None, amount 1', DEFAULT_SETTINGS.dropMove === 'none' && DEFAULT_SETTINGS.dropAmount === 1,
    `dropMove ${JSON.stringify(DEFAULT_SETTINGS.dropMove)}, dropAmount ${JSON.stringify(DEFAULT_SETTINGS.dropAmount)}`, absent);
  line('wiring', 'Lava Pop names a move', LOOK.dropMove !== undefined && LOOK.dropMove !== 'none' && LOOK.dropMove in DROP_MOVES, `Lava Pop's dropMove ${JSON.stringify(LOOK.dropMove)}`, absent);
  const walk = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : [])) : []);
  // Read with the comments taken out, and for a call or a whole word: a file that only talks about the move in its prose is not the wiring.
  const code = (p) => readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  const uses = (dir, ...res) => walk(dir).filter((p) => { const c = code(p); return res.every((re) => re.test(c)); });
  const CALL = /\bdropMoveStep\s*\(/;
  const frame = uses('src/engine', CALL).concat(uses('src/components', CALL), uses('src/app', CALL), uses('src/hooks', CALL));
  line('wiring', 'the frame rides it: dropMoveStep is called from the app', frame.length > 0, frame.length ? frame.join(', ') : 'no caller outside src/lib', absent);
  const PICK = [/\bdropMove\b/, /\bdropAmount\b/];
  const desk = uses('src/components/settings', ...PICK).concat(uses('src/components/desk', ...PICK)), phone = uses('src/components/phone', ...PICK);
  line('wiring', 'the At the Drop picker and its amount are on the desk and on the phone', desk.length > 0 && phone.length > 0,
    `desk: ${desk.join(', ') || 'none'}; phone: ${phone.join(', ') || 'none'}`, absent);

  // Item 1: each plate reads dropMove and dropAmount from its own look, not the front look through PatchBay.
  {
    const runPair = (frontLook, backLook) => {
      const dropMoveRef = { current: [] };
      const shape = { time: 0, section: 'quiet', lastDrop: null };
      const refs = {
        dropMoveRef,
        platesScratchRef: { current: [null, backLook] },
        songShapeRef: { current: { now: shape } },
        songEventsRef: { current: EVENTS },
        barGridRef: { current: { now: { period: BEAT, beats: 4 } } },
      };
      const dm = makeDropMove(refs);
      const bay = new PatchBay();
      const ctx = { room: null, film: null, sound: null, shape: null, hits: null, roomImpact: 0, filmImpact: 0, soundImpact: 1, shapeImpact: 1 };
      for (let k = 0; k < 60; k++) {
        shape.time = (SONG.full + 0.5) * BAR + k * DT;
        shape.section = 'steady';
        shape.lastDrop = SONG.full * BAR;
        bay.fold(frontLook, ctx, 2, shape.time * 1000, [], refs.platesScratchRef.current);
        dm.step(2, bay, DT);
      }
      return [dropMoveRef.current[0]?.out.turbulenceScale ?? 0, dropMoveRef.current[1]?.out.turbulenceScale ?? 0];
    };
    const stirLook = { ...LOOK, dropMove: 'stir', dropAmount: 1 };
    const noneLook = { ...LOOK, dropMove: 'none', dropAmount: 1 };
    const [fStir, bNone] = runPair(stirLook, noneLook);
    const [fNone, bStir] = runPair(noneLook, stirLook);
    check('each plate reads its own look for At the Drop: Stir on one plate leaves the other at 0',
      fStir > 0.1 && bNone === 0 && fNone === 0 && bStir > 0.1,
      `front Stir/back None → (${f(fStir, 3)}, ${f(bNone, 3)}); front None/back Stir → (${f(fNone, 3)}, ${f(bStir, 3)})`);
  }

  // Item 2: applied stir slews on a move change, on a look fade, and on leaving Stir.
  {
    const STIR_PER_S = STIR_DIAL / BEAT;
    const STIR_PER_FRAME = STIR_PER_S * DT;
    const st = dropMoveNew();
    const inp = { move: 'none', amount: 1, time: 0, dt: DT, barSeconds: BAR, section: 'steady', lastDrop: SONG.full * BAR, events: EVENTS, coverWeight: LOOK.coverWeight };
    // Hold at 1 under None.
    for (let k = 0; k < 90; k++) { inp.time = SONG.full * BAR + k * DT; dropMoveStep(st, inp); }
    const holdBefore = st.hold;
    // Switch to Stir mid-passage.
    inp.move = 'stir';
    let prev = st.out.turbulenceScale, firstOn = 0, maxRise = 0, reachedOn = 0;
    for (let k = 0; k < 120; k++) {
      inp.time += DT;
      const o = dropMoveStep(st, inp);
      if (k === 0) firstOn = o.turbulenceScale;
      maxRise = Math.max(maxRise, (o.turbulenceScale - prev) / DT);
      reachedOn = Math.max(reachedOn, o.turbulenceScale);
      prev = o.turbulenceScale;
    }
    // Leave Stir back to None mid-passage.
    inp.move = 'none';
    let firstOff = 0, maxDrop = 0, endOff = 0;
    for (let k = 0; k < 120; k++) {
      inp.time += DT;
      const o = dropMoveStep(st, inp);
      if (k === 0) firstOff = o.turbulenceScale;
      maxDrop = Math.max(maxDrop, (prev - o.turbulenceScale) / DT);
      prev = o.turbulenceScale;
      endOff = o.turbulenceScale;
    }
    // Look fade mid-passage: switches move at the halfway frame, in and back out.
    let maxFade = 0;
    for (let k = 0; k < 120; k++) {
      inp.time += DT;
      inp.move = k >= 30 && k < 90 ? 'stir' : 'none';
      const o = dropMoveStep(st, inp);
      maxFade = Math.max(maxFade, Math.abs(o.turbulenceScale - prev) / DT);
      prev = o.turbulenceScale;
    }
    check('applied stir slews on move change, look fade and leaving Stir: first frame stays under the per-frame limit',
      holdBefore > 0.99 && firstOn > 0 && firstOn <= STIR_PER_FRAME + 1e-9 && maxRise <= STIR_PER_S + 1e-6 && reachedOn > STIR_DIAL * 0.99
      && firstOff > 0 && firstOff >= STIR_DIAL - STIR_PER_FRAME - 1e-9 && maxDrop <= STIR_PER_S + 1e-6 && endOff === 0 && maxFade <= STIR_PER_S + 1e-6,
      `hold ${f(holdBefore, 2)}, firstOn ${f(firstOn, 4)} (limit ${f(STIR_PER_FRAME, 4)}), firstOff ${f(firstOff, 4)}, endOff ${endOff}, maxRise ${f(maxRise, 3)}/s, maxDrop ${f(maxDrop, 3)}/s, maxFade ${f(maxFade, 3)}/s`);
  }

  // Items 3 and 4: Undo snapshot round-trips dropMoveRef; Clear, Drain end and plate removal reset/trim it.
  {
    // Same WebGPU flag table idiom as scripts/enginestate.mjs so state/layers/acts load in plain Node without a GPU.
    globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
    globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
    globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
    globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
    const engineFile = join(process.cwd(), 'node_modules/.cache/dropmoves-engine.mjs');
    await build({
      stdin: {
        contents: [
          "export { fitLayers } from './src/engine/layers.ts';",
          "export { makeActs } from './src/engine/acts.ts';",
          "export { makeEngineState } from './src/engine/state.ts';",
        ].join('\n'),
        resolveDir: process.cwd(),
        loader: 'ts',
      },
      bundle: true, platform: 'node', format: 'esm', packages: 'external', logLevel: 'warning', outfile: engineFile,
    });
    const { fitLayers, makeActs, makeEngineState } = await import(pathToFileURL(engineFile).href);
    const hadWin = 'window' in globalThis;
    if (!hadWin) globalThis.window = {};
    try {
      const state = makeEngineState();
      const box = (current) => ({ current });
      const activeLayerRef = box(0), clearTriggerRef = box(0), lastClearTrigger = box(0);
      const drainTriggerRef = box(0), lastDrainTrigger = box(0);
      const settingsRef = box(LOOK), isActiveRef = box(true);
      const seedCountRef = box(0), lastSeedCount = box(0), audioDataRef = box(null);
      fitLayers(state, () => 0, { ...DEFAULT_SETTINGS, layerCount: 2 });
      const inbox = { activeLayerRef, settingsRef, isActiveRef, clearTriggerRef, drainTriggerRef, seedCountRef, lastClearTrigger, lastDrainTrigger, lastSeedCount, audioDataRef };
      const noop = () => {};
      const acts = makeActs(state, inbox, { clocks: {}, floodPour: noop, harmonyFromContract: () => [0, 1], harmonyOf: () => [0, 1], layPlateRef: box(noop), applyGestureAt: noop, actAt: (fn) => fn(), build: { fill: noop, take: () => ({}), retake: noop, partsOf: () => ({}) } }, { emit: noop, film: {} });
      const drain = makeDrain({ ...state, harmonyFromContract: () => [0, 1], activeLayerRef, drainTriggerRef, lastDrainTrigger, clearTriggerRef, lastClearTrigger });
      const floodTo = (idx, target) => {
        const st = (state.dropMoveRef.current[idx] ??= dropMoveNew());
        const inp = { move: 'flood', amount: 1, time: SONG.full * BAR, dt: DT, barSeconds: BAR, section: 'steady', lastDrop: SONG.full * BAR, events: EVENTS, coverWeight: LOOK.coverWeight };
        for (let k = 0; k < 240 && st.floodMl < target - 1e-6; k++) { inp.time += DT; dropMoveStep(st, inp); }
        return st;
      };
      // Item 3: Undo before a Flood restores 0 mL; Undo back to mid-Flood restores the flood.
      state.dropMoveRef.current[0] = dropMoveNew();
      state.dropMoveRef.current[1] = dropMoveNew();
      const snapBefore = acts.takeSnapshot();
      floodTo(0, FLOOD_ML);
      floodTo(1, FLOOD_ML);
      const snapDuring = acts.takeSnapshot();
      acts.restoreSnapshot(snapBefore);
      const preRestored = state.dropMoveRef.current[0]?.floodMl ?? -1;
      const inpNone = { move: 'none', amount: 1, time: SONG.full * BAR + 5, dt: DT, barSeconds: BAR, section: 'steady', lastDrop: SONG.full * BAR, events: EVENTS, coverWeight: LOOK.coverWeight };
      const preStepDelta = Math.abs(dropMoveStep(state.dropMoveRef.current[0], inpNone).liquidMl - preRestored);
      state.dropMoveRef.current[0] = dropMoveNew();
      acts.restoreSnapshot(snapDuring);
      const midRestored = state.dropMoveRef.current[0]?.floodMl ?? -1;
      snapBefore.destroy();
      snapDuring.destroy();
      check('Undo restores dropMove floodMl with the plate snapshot so the next step never jumps across a Flood',
        preRestored === 0 && preStepDelta <= FLOOD_ML_S * DT + 1e-6 && Math.abs(midRestored - FLOOD_ML) < 1e-6,
        `after pre-flood undo ${f(preRestored, 2)} mL (next Δ ${f(preStepDelta, 4)} mL); after mid-flood undo ${f(midRestored, 2)} mL`);

      // Item 4: Clear zeroes active plate only; Drain end zeroes all plates; removing a plate trims the array.
      floodTo(0, FLOOD_ML);
      floodTo(1, FLOOD_ML);
      activeLayerRef.current = 0;
      clearTriggerRef.current++;
      drain(LOOK, 1);
      const clear0 = state.dropMoveRef.current[0]?.floodMl ?? -1;
      const clear1 = state.dropMoveRef.current[1]?.floodMl ?? -1;
      floodTo(0, FLOOD_ML);
      drainTriggerRef.current++;
      for (let k = 0; k < 6; k++) drain(LOOK, 10);
      const drainLeft = state.dropMoveRef.current.map((s) => s.floodMl);
      fitLayers(state, () => 0, { ...DEFAULT_SETTINGS, layerCount: 1 });
      const trimmedLen = state.dropMoveRef.current.length;
      check('Clear, Drain end and plate removal reset and trim dropMoveRef',
        clear0 === 0 && clear1 > 10 && drainLeft.every((v) => v === 0) && trimmedLen === 1,
        `after Clear (${f(clear0, 2)}, ${f(clear1, 2)}) mL; after Drain [${drainLeft.map((v) => f(v, 2)).join(', ')}] mL; len after 2→1 plates: ${trimmedLen}`);
    } finally {
      if (!hadWin) delete globalThis.window;
    }
  }
}

/* -------------------------------------------------------------- the solver */

if (!NODE_ONLY) {
  console.log('\nIn the solver: a made plate of Lava Pop\'s liquid through a drop, against the same plate left alone');
  labStack();
  const { lab, close } = await openNodeLab();
  // Five steps a chunk, so a quarter of a bar (30 steps) is a whole number of chunks and every bar is read four times.
  const N = 192, L = 192, STEPS = BAR * FPS, CHUNK = 5;
  /**
   * The made plate is rocked to and fro, once every two bars, as the app
   * rocks Lava Pop: a dish held at one lean drifts its dye downhill for as
   * long as it is held, a faster pool drifts it faster, and line 5 then
   * reads the speed the move was asked for as the picture moving (2.1% of
   * the width on a plate held at 0.3). Rocked, the plate goes nowhere on
   * the whole and what line 5 sees is the move's own.
   */
  const rockAt = (t) => 0.3 * Math.cos(Math.PI * t / BAR);
  const sl = lab.look('classic').settings;
  const base = { thinGap: 1, advection: sl.advection, plateCurve: sl.plateCurve, depthDrag: sl.depthDrag, platePressure: sl.platePressure,
    oilTension: sl.oilTension, oilBodies: sl.oilBodies, filmHold: sl.filmHold, diff: sl.diffusionRate, gapThickness: sl.gapThickness ?? 0.45,
    dt: sl.globalSpeed * 0.2, rockX: rockAt(0), rockY: 0, magnetSeconds: DT };
  const lay = async () => {
    await lab.create(N, L);
    const sv = lab.solver();
    // Six discs on a spiral and the six opposite them through the middle, so the dye's centre starts at the plate's:
    // a pool that draws in about its middle then moves that centre nowhere, and line 5 reads only a sideways shift.
    for (let k = 0; k < 6; k++) {
      const a = k * 2.4, r = 0.3 * Math.sqrt((k + 0.5) / 6);
      for (const side of [1, -1]) {
        const x = 0.5 + side * r * Math.cos(a), y = 0.5 + side * r * Math.sin(a);
        lab.dyeDisc(x, y, 0.035, [0.9, 0.3, 0.2], 0.8);
        if (k % 2 === 0) sv.addMix(x + side * 0.05, y, 0.04, { oil: 1 });
      }
    }
    lab.flush(base.dt);
  };
  /** The plate now: the liquid's mean speed inside the dish, the dye's centre and radius, and the velocity field itself. */
  const read = async () => {
    const v = await lab.field('vel'), d = await lab.field('dye');
    const n = Math.round(Math.sqrt(v.length / 4)), m = Math.round(Math.sqrt(d.length / 4));
    let sp = 0, c = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n - 0.5, y = (j + 0.5) / n - 0.5; if (Math.hypot(x, y) > 0.42) continue;
      sp += Math.hypot(v[(i + j * n) * 4], v[(i + j * n) * 4 + 1]); c++;
    }
    let w = 0, cx = 0, cy = 0, w2 = 0;
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const a = d[(i + j * m) * 4 + 3]; w += a; w2 += a * a; cx += a * ((i + 0.5) / m - 0.5); cy += a * ((j + 0.5) / m - 0.5); }
    cx /= w; cy /= w; let r2 = 0;
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const x = (i + 0.5) / m - 0.5 - cx, y = (j + 0.5) / m - 0.5 - cy; r2 += d[(i + j * m) * 4 + 3] * (x * x + y * y); }
    return { mean: sp / c, cx, cy, rms: Math.sqrt(r2 / w), sharp: w2 / w, vel: v, n };
  };
  /**
   * One run: `bars` bars from the laid plate, a drop of `strength` at the
   * start of bar 1 and (for a hold) the breakdown at the start of bar
   * `breakBar`. Four readings a bar; the carry's Courant number every chunk.
   */
  const run = async (move, amount, strength, bars, breakBar = 99) => {
    await lay();
    const st = dropMoveNew(), events = [{ kind: 'drop', at: BAR, strength }];
    const inp = { move, amount, time: 0, dt: CHUNK * DT, barSeconds: BAR, section: 'steady', lastDrop: null, events, coverWeight: sl.coverWeight };
    const out = [];
    for (let b = 0; b < bars; b++) {
      const bar = { reads: [], courant: 0, top: 0, sub: 0, chunks: 0, gap: 0, level: 0 };
      for (let k = 0; k < STEPS; k += CHUNK) {
        const t = (b * STEPS + k) * DT;
        inp.time = t; inp.lastDrop = t >= BAR ? BAR : null; inp.section = t >= breakBar * BAR ? 'breakdown' : 'steady';
        const o = dropMoveStep(st, inp);
        await lab.step(CHUNK, { ...base, rockX: rockAt(t), liquidMl: sl.liquidMl + o.liquidMl, coverHand: o.hand, turbScale: stirOf((sl.turbulenceScale ?? 0) + o.turbulenceScale), turbDetail: 3 });
        const cy = await lab.carry();
        bar.courant += cy.courant; bar.top = Math.max(bar.top, cy.courant); bar.sub = Math.max(bar.sub, cy.n); bar.chunks++; bar.level = Math.max(bar.level, o.level);
        if ((k + CHUNK) % (STEPS / 4) === 0) bar.reads.push(await read());
      }
      bar.courant /= bar.chunks; bar.gap = lab.solver().coverMetres;
      bar.mean = bar.reads.reduce((a, r) => a + r.mean, 0) / bar.reads.length;
      out.push(bar);
    }
    return out;
  };
  /** The share of the speed a move added that is the pool turning as one piece: the best solid rotation fitted to (move − none), as the part of that difference's energy it explains. */
  const rigidShare = (a, b) => {
    const n = a.n; let lz = 0, rr = 0, e = 0;
    const at = (i, j) => [(i + 0.5) / n - 0.5, (j + 0.5) / n - 0.5];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const [x, y] = at(i, j); if (Math.hypot(x, y) > 0.42) continue; const q = (i + j * n) * 4, du = a.vel[q] - b.vel[q], dv = a.vel[q + 1] - b.vel[q + 1]; lz += x * dv - y * du; rr += x * x + y * y; e += du * du + dv * dv; }
    const om = lz / rr; let res = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const [x, y] = at(i, j); if (Math.hypot(x, y) > 0.42) continue; const q = (i + j * n) * 4, du = a.vel[q] - b.vel[q] + om * y, dv = a.vel[q + 1] - b.vel[q + 1] - om * x; res += du * du + dv * dv; }
    // Two fields that do not differ have no share to speak of, and 0 would pass the line below for a Stir that did nothing.
    if (!(e > 0) || !(rr > 0)) throw new Error('rigidShare: the two fields do not differ, so there is nothing to take a share of');
    return 1 - res / e;
  };
  const t0 = Date.now();
  /** Each run says when it is done: on software Vulkan the six take minutes, and a silent check reads as a hung one. */
  const timed = async (name, ...a) => { const r = await run(...a); console.log(`      ${name}: ${a[3]} bars, done at ${f((Date.now() - t0) / 1000, 0)} s`); return r; };
  const none = await timed('left alone', 'none', 1, 1, 6);
  const flood = ONLY('flood') ? await timed('Flood', 'flood', 1, 1, 6, 3) : null, floodFaint = flood && await timed('Flood, faint drop', 'flood', 1, 0.4, 3), floodTwo = flood && await timed('Flood, amount 2', 'flood', 2, 1, 4);
  const stir = ONLY('stir') ? await timed('Stir', 'stir', 1, 1, 5, 3) : null, stirFaint = stir && await timed('Stir, faint drop', 'stir', 1, 0.4, 3), stirTwo = stir && await timed('Stir, amount 2', 'stir', 2, 1, 3);
  close();
  const reads = (r) => r.flatMap((b) => b.reads);
  const N0 = reads(none);
  /** A run's gain in bar `b`: its mean speed there over the untouched plate's in the same bar. */
  const gain = (r, b) => r[b].mean / none[b].mean;
  const cost = (r, from, to) => { let c = 0, top = 0, sub = 0; for (let b = from; b <= to; b++) { c = Math.max(c, r[b].courant / none[b].courant); top = Math.max(top, r[b].top); sub = Math.max(sub, r[b].sub); } return { c, top, sub }; };
  /** Against the untouched plate, reading by reading: how far the dye's centre is from its centre, and the radius as a ratio. */
  const picture = (r) => { const R = reads(r); let far = 0, fast = 0, prev = 1; const ratio = []; R.forEach((q, i) => { far = Math.max(far, Math.hypot(q.cx - N0[i].cx, q.cy - N0[i].cy)); const x = q.rms / N0[i].rms; fast = Math.max(fast, Math.abs(x - prev) / (BAR / 4)); prev = x; ratio.push(x); }); return { far, fast, ratio, sharp: R[R.length - 1].sharp / N0[R.length - 1].sharp }; };
  console.log(`      (${f((Date.now() - t0) / 1000, 0)} s; untouched plate: mean speed ${none.map((b) => b.mean.toExponential(2)).join(', ')} a bar, Courant ${f(none[0].courant)}, ${none[0].sub} substep, gap ${f(none[4].gap * 1000)} mm)`);
  const pct = (xs) => xs.map((x) => f(x, 3)).join(' ');
  console.log(`      the untouched plate's own radius, four readings a bar: ${pct(N0.map((q) => q.rms))}`);
  console.log(`      and its centre across the plate, % of the width: ${N0.map((q) => f(q.cx * 100, 1)).join(' ')}`);
  if (flood) {
  console.log(' Flood');
  check('control: the same plate laid twice reads the same before the drop', Math.abs(gain(flood, 0) - 1) < 0.01, `bar 0: Flood's plate ${f(gain(flood, 0), 4)} of the untouched one`);
  const fp = picture(flood), fc = cost(flood, 1, 4);
  check('2 it happens: held, the pool runs at least 1.2 times faster than the same plate left alone', gain(flood, 2) >= 1.2,
    `× ${f(gain(flood, 2))} in the held bar (× ${f(gain(flood, 1))} in the bar it arrives over, × ${f(gain(flood, 3))} as it leaves, × ${f(gain(flood, 4))} and × ${f(gain(flood, 5))} the two bars after); gap ${f(flood[0].gap * 1000)} → ${f(flood[2].gap * 1000)} → ${f(flood[5].gap * 1000)} mm`);
  check('3 a big drop is bigger: the faint drop still adds over a twentieth, and the full drop\'s gain is at least 1.5 times its gain', gain(floodFaint, 2) > 1.05 && (gain(flood, 2) - 1) / (gain(floodFaint, 2) - 1) >= 1.5,
    `+${f(gain(flood, 2) - 1)} against +${f(gain(floodFaint, 2) - 1)} (gap ${f(floodFaint[2].gap * 1000)} mm at strength 0.4)`);
  check('4 it lets go: the bar after, the pool is back within a tenth of the untouched plate\'s speed', Math.abs(gain(flood, 4) - 1) < 0.1, `× ${f(gain(flood, 4))} (× ${f(gain(flood, 5))} the bar after that)`);
  check('5 the picture stays put: the dye\'s centre is never 1% of the plate\'s width from the untouched plate\'s', fp.far < 0.01, `${f(fp.far * 100, 2)}% at the most`);
  check('6 what it costs: no bar of the move costs more than twice the bar before', fc.c <= 2, `Courant × ${f(fc.c)} in its dearest bar (peak ${f(fc.top)} against ${f(none[0].top)}), ${fc.sub} substeps against ${none[0].sub}`);
  check('9 the pool\'s volume changes, so the picture\'s radius does: under 6% a second, and back within 2% of the untouched plate\'s after', fp.fast < 0.06 && Math.min(...fp.ratio) < 0.97 && Math.abs(fp.ratio[4 * 4 + 3] - 1) < 0.02,
    `fastest ${f(fp.fast * 100, 1)}% a second; radius × ${f(Math.min(...fp.ratio), 3)} at its smallest, × ${f(fp.ratio[4 * 4 + 3], 3)} a bar after the liquid has gone (× ${f(fp.ratio[fp.ratio.length - 1], 3)} the bar after that)`);
  // At 2 the liquid is twice as much at the same rate, so it arrives over bars 1 and 2 and bar 3 is the held one.
  const ft = picture(floodTwo);
  check('8 the amount dial at 2 is larger than at 1', gain(floodTwo, 3) > gain(flood, 2) * 1.2,
    `× ${f(gain(floodTwo, 3))} against × ${f(gain(flood, 2))} (gap ${f(floodTwo[3].gap * 1000)} mm); at 2 its dearest bar costs Courant × ${f(cost(floodTwo, 1, 3).c)}, peak ${f(cost(floodTwo, 1, 3).top)}, ${cost(floodTwo, 1, 3).sub} substeps; radius × ${f(Math.min(...ft.ratio), 3)} at its smallest, fastest ${f(ft.fast * 100, 1)}% a second`);
  console.log(`      radius against the untouched plate's, four readings a bar: ${pct(fp.ratio)}`);
  console.log(`      the dye's sharpness a bar after it lets go, against the untouched plate: × ${f(fp.sharp, 3)} (1 is cells as crisp as if nothing had been done)`);
  }

  if (stir) {
  console.log(' Stir');
  const sp = picture(stir), sc = cost(stir, 1, 3), turn = rigidShare(stir[2].reads[3], none[2].reads[3]);
  check('control: the same plate laid twice reads the same before the drop', Math.abs(gain(stir, 0) - 1) < 0.01, `bar 0: Stir's plate ${f(gain(stir, 0), 4)} of the untouched one`);
  check('2 it happens: held, the pool runs at least 1.5 times faster than the same plate left alone', gain(stir, 2) >= 1.5,
    `× ${f(gain(stir, 2))} in the held bar (× ${f(gain(stir, 1))} in the drop's own bar, × ${f(stir[1].reads[0].mean / none[1].reads[0].mean)} a quarter bar in, × ${f(gain(stir, 3))} as it lets go)`);
  check('3 a big drop is bigger: the faint drop still adds over a twentieth, and the full drop\'s gain is at least 1.5 times its gain', gain(stirFaint, 2) > 1.05 && (gain(stir, 2) - 1) / (gain(stirFaint, 2) - 1) >= 1.5, `+${f(gain(stir, 2) - 1)} against +${f(gain(stirFaint, 2) - 1, 3)}`);
  check('4 it lets go: the bar after, the pool is back within a tenth of the untouched plate\'s speed', Math.abs(gain(stir, 4) - 1) < 0.1, `× ${f(gain(stir, 4))}`);
  check('5 the picture stays put: the dye\'s centre is never 1% of the plate\'s width from the untouched plate\'s', sp.far < 0.01, `${f(sp.far * 100, 2)}% at the most`);
  check('5 and it is not the pool turning as one piece: a solid rotation explains under a tenth of the motion added', turn < 0.1, `${f(turn * 100, 1)}% at the end of the held bar`);
  check('6 what it costs: no bar of the move costs more than twice the bar before', sc.c <= 2, `Courant × ${f(sc.c)} in its dearest bar (peak ${f(sc.top)} against ${f(none[0].top)}), ${sc.sub} substeps against ${none[0].sub}`);
  check('8 the amount dial at 2 is larger than at 1', gain(stirTwo, 2) > gain(stir, 2) * 1.2, `× ${f(gain(stirTwo, 2))} against × ${f(gain(stir, 2))}; at 2 the held bar costs Courant × ${f(stirTwo[2].courant / none[2].courant)}, peak ${f(stirTwo[2].top)}, ${stirTwo[2].sub} substeps`);
  check('9 no liquid is added, so the picture\'s radius holds: within 2% of the untouched plate\'s throughout', sp.ratio.every((x) => Math.abs(x - 1) < 0.02), `× ${f(Math.min(...sp.ratio), 3)} to × ${f(Math.max(...sp.ratio), 3)}`);
  console.log(`      the dye's sharpness a bar after it lets go, against the untouched plate: × ${f(sp.sharp, 3)}; at amount 2, at the end of the held bar: × ${f(reads(stirTwo)[11].sharp / N0[11].sharp, 3)}`);
  }
}

console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
