#!/usr/bin/env node
/*
  A mash-up of two looks is a liquid that could exist, and a re-roll of the
  colours moves nothing but colour (PLAN 10-mash).

  What was asked. The owner, 2027-01-01: "Mix parts of two looks, or re-roll
  just the colors. Our Randomize rolls everything at once." The mix is made
  of five groups that travel whole (lib/mashup.ts says why): a setting taken
  alone from the other look is how a ferrofluid maze loses its magnet.

  What this checks, with no device:

    1. Every setting a look owns travels with exactly one group, or is the
       stack, which stays. None is the room's, none is named twice, none is a
       setting that does not exist. A new setting is red here until sorted.
    2. Settings that need each other share a group. Two sources, neither of
       them lib/mashup.ts: the app's own help ("Needs Oil Tension"), read for
       every control whose need can be named, and a table below of the pairs
       the physics ties (the maze and its field, crossed polarisers and the
       stress between them, the sheets and the lamp they lie on).
    3. Every ordered pair of built-in looks, mixed with the dish and the
       colours from either side, and every way five groups can be split on a
       ring of pairs: each group is one parent's, whole; the room and the
       stack are the first look's; the result is settings the app would keep
       as they are.
    4. The dish is one look's: the plate is adopted by that look's id, and its
       pours, liquids, areas and opening picture read as that look's.
    5. The dyes are the colours' look's, written by hand where the dish is the
       other's, and at most as many as a look may hold.
       Then two made-up looks with a mark of their own in every setting, the
       room's too: the built-ins share 128 settings, where line 3 is blind.
    6. A plate that was never a look has no dyes to name: its colours go with
       its dish, and the mix says which it did.
    7. The control: a mix of single settings, one dish setting taken from the
       other look, is seen as not whole. Without it line 3 could pass on a
       test that compares nothing.
    8. One press: thousands of seeded rolls never take nothing, never take
       everything, always change something seen; a locked palette keeps the
       colours; the same seed rolls the same mix.
    9. A colour re-roll writes only settings of the colours group, dyes a
       look can hold and not the ones on the plate, and the same seed gives
       the same colours.
   10. In the source, what a device is needed to run: the plate is adopted by
       the dish's look before the handover, the colours are handed over
       across the fade, both go through the Undo, a locked palette is said
       and not rolled, and the desk and the phone have the two buttons.

  Owed, and named in --owed until built (10-mash-3): the two rolls from the
  phone remote and from a controller.

    npm run mashup -- --owed=remote,midi

  What is not measured here: how a mix looks. That needs a GPU and eyes
  (PLAN 10-mash-4).
*/
import { readFileSync } from 'node:fs';
import { PRESETS } from '../src/presets.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { COLOR_HARMONIES } from '../src/constants.ts';
import { sanitizePatch } from '../src/lib/sanitizeSettings.ts';
import { isRoomKey, targetLook } from '../src/lib/lookFade.ts';
import { STACK_KEYS } from '../src/lib/stackedLook.ts';
import { CONTROL_HELP } from '../src/lib/controlHelp.ts';
import { LEARNABLE_SETTINGS } from '../src/lib/midi.ts';
import { PANEL_LEARNABLE } from '../src/lib/panelLearnable.ts';
import { parseLookDyes, validLookBuild, MAX_LOOK_DYES } from '../src/lib/lookBuild.ts';
import { lookPartsShown } from '../src/lib/lookParts.ts';
import { makeRng } from '../src/lib/rng.ts';
import { MASH_GROUPS, MASH_KEYS, MASH_KEPT, MASH_GROUP_NAMES, mashGroupOf, mashLooks, rollMash, rollColours, mashSaid } from '../src/lib/mashup.ts';

let failed = 0;
const check = (ok, name, detail) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`);
  if (!ok) failed++;
};
// The lines still owed (the way of 50r, as heathole.mjs): what is not built yet prints `owed` and fails nothing, and a line that passes while owed is red until its word is taken off the list.
const OWED_KNOWN = ['remote', 'midi'];
const owed = new Set((process.argv.find(a => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!OWED_KNOWN.includes(id)) { console.error(`unknown --owed id "${id}" (known: ${OWED_KNOWN.join(', ')})`); process.exit(2); }
const owedCheck = (id, ok, name, detail) => {
  if (!owed.has(id)) return check(ok, name, detail);
  if (ok) return check(false, name, `it passes, so it is no longer owed: take "${id}" out of --owed`);
  console.log(`owed ${name}${detail ? `: ${detail}` : ''}`);
};
// The same value: most settings are numbers and a mix copies the rest by reference, so the text of a list is compared only where the two are not one.
const same = (a, b) => a === b || (typeof a === 'object' && a !== null && JSON.stringify(a) === JSON.stringify(b));
const few = (list, n = 6) => (list.length > n ? `${list.slice(0, n).join(', ')} and ${list.length - n} more` : list.join(', '));

const ALL = Object.keys(DEFAULT_SETTINGS);
const LOOK_KEYS = ALL.filter(k => !isRoomKey(k));

// ── 1. The partition ──
{
  const named = MASH_GROUPS.flatMap(g => MASH_KEYS[g]);
  const count = new Map();
  for (const k of [...named, ...MASH_KEPT]) count.set(k, (count.get(k) ?? 0) + 1);
  const twice = [...count].filter(([, n]) => n > 1).map(([k]) => k);
  const unsorted = LOOK_KEYS.filter(k => !count.has(k));
  const unknown = [...count.keys()].filter(k => !(k in DEFAULT_SETTINGS));
  const rooms = [...count.keys()].filter(k => k in DEFAULT_SETTINGS && isRoomKey(k));
  check(unsorted.length === 0, 'every setting a look owns travels with a group or is the stack', unsorted.length ? `unsorted: ${few(unsorted)}` :
    `${LOOK_KEYS.length} settings: ${MASH_GROUPS.map(g => `${MASH_GROUP_NAMES[g]} ${MASH_KEYS[g].length}`).join(', ')}, the stack ${MASH_KEPT.length}`);
  check(twice.length === 0, 'none is in two groups', few(twice));
  check(unknown.length === 0, 'none is a setting that does not exist', few(unknown));
  check(rooms.length === 0, 'none is the room\'s', few(rooms));
  check(MASH_GROUPS.every(g => MASH_KEYS[g].every(k => mashGroupOf(k) === g)) && MASH_KEPT.every(k => mashGroupOf(k) === undefined) && same([...MASH_KEPT], [...STACK_KEYS]),
    'a setting reads as the group that lists it, and the stack as none');
}

// ── 2. What needs each other travels together ──
{
  // The app's own words. "Needs Oil Tension", "Needs Film Stock and Grain above 0": the labels, as the learn tables spell them.
  const keyOfLabel = new Map();
  for (const row of [...LEARNABLE_SETTINGS, ...PANEL_LEARNABLE]) if (!keyOfLabel.has(row.label)) keyOfLabel.set(row.label, row.key);
  const needs = [];
  let unnamed = 0;
  for (const [key, text] of Object.entries(CONTROL_HELP)) {
    const m = /Needs ([^.:(]+)/.exec(text);
    if (!m || !(key in DEFAULT_SETTINGS)) continue;
    for (const label of m[1].replace(/ above 0/g, '').split(/ and /).map(s => s.trim())) {
      const other = keyOfLabel.get(label);
      if (other && other in DEFAULT_SETTINGS) needs.push([key, other]); else unnamed++;
    }
  }
  const apart = needs.filter(([a, b]) => !isRoomKey(a) && !isRoomKey(b) && mashGroupOf(a) !== mashGroupOf(b));
  check(needs.length >= 30 && apart.length === 0, 'a control travels with the control its help says it needs',
    apart.length ? few(apart.map(([a, b]) => `${a} (${mashGroupOf(a)}) needs ${b} (${mashGroupOf(b)})`)) : `${needs.length} needs read from the help, ${unnamed} whose label names no setting`);

  // The physics, pair by pair: each is a thing that is dark, dead or impossible without the other.
  const TIED = [
    ['ferroLabyrinth', 'magnetStrength', 'a maze has no fingers without its field'],
    ['magnetStrength', 'magnetHeight', 'the field is the magnet and how near it is'],
    ['oilWeight', 'oilTension', 'an oil that sinks is an oil'],
    ['waxGlow', 'oilTension', 'the wax that glows is the oil'],
    ['bzReaction', 'chemistry', 'a reaction and the chemistry it runs in'],
    ['turingPrint', 'chemistryPattern', 'the print is of the pattern'],
    ['bubbles', 'bubbleMelt', 'bubbles and how they go'],
    ['foamOptics', 'foamCoarsen', 'a foam\'s lenses are the foam'],
    ['tank', 'plateUpright', 'a tank stands'],
    ['soapFilm', 'soapFilmLamp', 'a soap film is seen by its own lamp'],
    ['vortexRings', 'vortexLight', 'rings and the light they are seen in'],
    ['glow', 'glowShear', 'the light in the water and what wakes it'],
    ['lookLiquids', 'lookAreas', 'the liquids and the pools they lie in'],
    ['lookPours', 'lookOpening', 'how it is poured and what it opens on'],
    ['phaseAmount', 'phaseScale', 'how much separates and at what size'],
    ['viscosity', 'gapThickness', 'the liquid and the gap it is squeezed in'],
    ['polariser', 'birefringence', 'crossed polarisers are black over plain water'],
    ['polariser', 'dishStress', 'and over an unstressed dish'],
    ['polariser', 'cellophaneLayers', 'and with no retarder between them'],
    ['moireAmount', 'lampGround', 'a sheet lies on the lamp'],
    ['moireAmount', 'ledPlatform', 'and not on the LED ring'],
    ['ledPlatform', 'ledMode', 'the ring and what it plays'],
    ['macroMode', 'macroZoom', 'both halves of the closeup'],
    ['macroMode', 'plateScale', 'and the scale it is a closeup of'],
    ['uvLamp', 'uvFade', 'a black light and how its glow fades'],
    ['rheinberg', 'rheinbergInner', 'a Rheinberg filter and its colours'],
    ['renderStyle', 'lightModel', 'the photograph and how it is lit'],
    ['audioMappings', 'lfo1Bars', 'a cord and the LFO it reads'],
    ['audioMappings', 'sceneMappings', 'the cords of sound and of the room'],
  ];
  /*
    The families: settings that are one control's several dials by their own
    name (`faradayHz2` is nothing without `faraday2`). The pairs above name
    the physics; these hold every member, so a dial moved alone to another
    group is named here. The reviewer's run that asked for them moved nine
    settings at once (faradayHz, heat, buoyancy, tankNozzle, liquidMl,
    lfo2Shape, env1Attack, spinRpm, soapFilmRate) and no line said so.
    Two vortex and two tank dials are a colour (`vortexHueA`, `tankHue`), and
    a film's dye has one: those go with the colours, by design.
  */
  const FAMILIES = [
    ['motion', /^faraday/], ['motion', /^spin/], ['motion', /^(rock|plateRock|plateTilt|tilt)/], ['motion', /^(comet|glassSmear)/],
    ['dish', /^tank(?!Hue)/], ['dish', /^vortex(?!Hue)/], ['dish', /^soapFilm/], ['dish', /^(magnet|ferro|maze)/], ['dish', /^(heat|buoyancy|solutalBuoyancy|doubleDiffusion)/],
    ['dish', /^(liquidMl|coverWeight|plateSpring|platePressure|plateCurve|gapThickness|thinGap)$/], ['dish', /^(oil(?!.*Hue)|filmHold)/], ['dish', /^bubble(?!Tint)|^bubbles$/],
    ['dish', /^foam/], ['dish', /^glow/], ['dish', /^phase/], ['dish', /^chemistry/], ['dish', /^clearFilm(?!DyeColor)/], ['dish', /^(physarum|dla|turing(?!Ink)|beads?)/],
    ['light', /^feedback/], ['light', /^tape/], ['light', /^slit/], ['light', /^cut(?!Hue)/], ['light', /^macro/], ['light', /^moire/], ['light', /^raster/], ['light', /^(polariser|analyser|quarterWave|birefringence|cellophane|dishStress)/],
    ['light', /^(lens|aperture|focus)/], ['light', /^(led(?!Color))/], ['light', /^stock/], ['light', /^rheinberg/], ['light', /^physicsLens/], ['light', /^kaleido/],
    ['music', /^lfo/], ['music', /^env\d/], ['music', /^(audio|scene|film|shape|sound)Impact$/],
    ['colours', /^paper/], ['colours', /^gel/],
  ];
  const astray = FAMILIES.flatMap(([g, re]) => LOOK_KEYS.filter(k => re.test(k) && mashGroupOf(k) !== g).map(k => `${k} (${mashGroupOf(k)}, its family is ${g})`));
  const empty = FAMILIES.filter(([, re]) => LOOK_KEYS.filter(k => re.test(k)).length < 2);
  const held = new Set(FAMILIES.flatMap(([, re]) => LOOK_KEYS.filter(k => re.test(k)))).size;
  check(astray.length === 0 && empty.length === 0, 'the dials of one control stay together', astray.length || empty.length ? few([...astray, ...empty.map(([, re]) => `${re} names fewer than two settings`)]) : `${FAMILIES.length} families, ${held} settings`);
  const split = TIED.filter(([a, b]) => !mashGroupOf(a) || mashGroupOf(a) !== mashGroupOf(b));
  check(split.length === 0, 'what the physics ties shares a group', split.length ? few(split.map(([a, b, why]) => `${a} / ${b} (${why})`)) : `${TIED.length} pairs`);
}

// ── 3 to 5. Every pair of looks, every split ──
const looks = PRESETS.map(p => ({ id: p.id, name: p.name, settings: targetLook(DEFAULT_SETTINGS, p.settings) }));
const SPLITS = [];
for (let bits = 1; bits < (1 << MASH_GROUPS.length) - 1; bits++) SPLITS.push(MASH_GROUPS.filter((g, i) => bits & (1 << i)));
// A group is whole when every one of its settings is the parent's it was said to come from.
const whole = (out, a, b, take) => {
  for (const g of MASH_GROUPS) {
    const from = (take.includes(g) ? b : a).settings;
    for (const k of MASH_KEYS[g]) { const x = out[k], y = from[k]; if (x !== y && k !== 'lookDyes' && !same(x, y)) return false; }
  }
  return true;
};
const partsOf = (id, s) => { const p = lookPartsShown(id, s); return JSON.stringify([p.pours, p.liquids, p.areas, p.opening]); };
{
  let mixes = 0, cleaned = 0;
  const bad = { whole: [], room: [], dish: [], dyes: [], clean: [], take: [] };
  const roomKeys = [...ALL.filter(isRoomKey), ...MASH_KEPT];
  const note = (list, a, b, take) => { if (list.length < 8) list.push(`${a.id} + ${b.id} [${take.join(' ')}]`); else list.push(''); };
  // What each look is by itself, read once: its parts and its dyes are the answers every mix is held to.
  const own = new Map(looks.map(l => [l, { parts: partsOf(l.id, l.settings), dyes: lookPartsShown(l.id, l.settings).dyes.slice(0, MAX_LOOK_DYES) }]));
  const met = new Map(SPLITS.map(t => [t.join(' '), 0]));
  const REST = ['motion', 'light', 'music'];
  const mix = (a, b, take) => {
    mixes++;
    met.set(take.join(' '), met.get(take.join(' ')) + 1);
    const m = mashLooks(a, b, take);
    const out = m.settings;
    if (!same(m.take, take)) note(bad.take, a, b, take);
    if (!whole(out, a, b, take)) note(bad.whole, a, b, take);
    for (const k of roomKeys) { const x = out[k], y = a.settings[k]; if (x !== y && !same(x, y)) { note(bad.room, a, b, take); break; } }
    const dish = take.includes('dish') ? b : a;
    const colours = take.includes('colours') ? b : a;
    if (m.dishId !== dish.id || partsOf(m.dishId, out) !== own.get(dish).parts) note(bad.dish, a, b, take);
    const want = own.get(colours).dyes;
    const got = lookPartsShown(m.dishId, out).dyes;
    const byHand = parseLookDyes(out.lookDyes);
    if (!same([...got], [...want]) || (colours !== dish && !same(byHand, [...want])) || (colours === dish && out.lookDyes !== dish.settings.lookDyes)) note(bad.dyes, a, b, take);
    // Cleaning reads every setting, which costs more than the mix: one mix in four is cleaned, and the rotation below puts every split among them.
    if (mixes % 4 === 0) {
      cleaned++;
      const kept = sanitizePatch(out);
      if (!ALL.every(k => same(kept[k], out[k]))) note(bad.clean, a, b, take);
    }
  };
  /*
    Every ordered pair of looks, four mixes each: the dish and the colours from
    either side, which is the whole of what the dye and dish rules can turn on,
    with the other three groups rotating through their eight ways from one pair
    to the next so each of the thirty splits meets well over a thousand pairs.
    Then thirty pairs in a ring (each look with the next), every split. All
    thirty splits on all pairs is 279,360 mixes and a minute of copying 484
    settings; it was run once, green, and says nothing these do not
    (2027-01-02), so the check that runs on every merge is the ten-second one.
  */
  let n = 0;
  for (const a of looks) for (const b of looks) {
    if (a === b) continue;
    n++;
    for (let dc = 0; dc < 4; dc++) {
      let rest = (n + dc * 3) % 8;
      if (dc === 0 && rest === 0) rest = 1 + (n % 7);
      if (dc === 3 && rest === 7) rest = n % 7;
      const take = MASH_GROUPS.filter(g => (g === 'dish' ? dc & 1 : g === 'colours' ? dc & 2 : rest & (1 << REST.indexOf(g))));
      mix(a, b, take);
    }
  }
  looks.forEach((a, i) => { if (i < 30) for (const take of SPLITS) mix(a, looks[(i + 1) % looks.length], take); });
  const fewest = Math.min(...met.values());
  check(fewest >= 500, 'every one of the thirty splits is mixed, many times', `the rarest ${fewest} times of ${mixes} mixes`);
  const said = (list) => (list.length ? `${list.length} mixes, first: ${few(list.filter(Boolean), 3)}` : `${mixes} mixes of ${looks.length} looks`);
  check(mixes > 0 && bad.take.length === 0, 'a mix of two looks takes the groups it was asked for', said(bad.take));
  check(bad.whole.length === 0, 'every group is one look\'s, whole', said(bad.whole));
  check(bad.room.length === 0, 'the room and the stack stay the first look\'s', said(bad.room));
  check(bad.clean.length === 0, 'a mix is settings the app keeps as they are', bad.clean.length ? said(bad.clean) : `${cleaned} cleaned`);
  check(bad.dish.length === 0, 'the dish is one look\'s: its id, pours, liquids, areas and opening picture', said(bad.dish));
  check(bad.dyes.length === 0, 'the dyes are the colours\' look\'s, written by hand where the dish is the other\'s', said(bad.dyes));
}

// ── 5b. Two looks that agree on nothing ──
{
  /*
    The built-ins share 128 of their settings (no look moves the tank's feed or
    a third LFO), and every one of them is laid on the same room, so for those
    keys the lines above compare a value with its equal: a mix that dropped
    them, or that carried the other look's room over, passed. Here each look
    holds a mark of its own in every setting, and every split is mixed.
  */
  const marked = (id, n) => ({ id, settings: Object.fromEntries(ALL.map(k => [k, k === 'lookDyes' ? (n ? '4,5,6' : '1,2,3') : `${k}/${n}`])) });
  const a = marked(looks[0].id, 0), b = marked(looks[1].id, 1);
  const alike = ALL.filter(k => same(a.settings[k], b.settings[k]));
  const wrong = new Set();
  for (const take of SPLITS) {
    const out = mashLooks(a, b, take).settings;
    const crossed = take.includes('dish') !== take.includes('colours');
    for (const k of ALL) {
      const g = mashGroupOf(k);
      const from = (g && take.includes(g) ? b : a).settings[k];
      if (k === 'lookDyes' && crossed ? out[k] !== (take.includes('colours') ? '4,5,6' : '1,2,3') : out[k] !== from) wrong.add(k);
    }
  }
  check(alike.length === 0 && wrong.size === 0, 'with every setting different, each comes from the look its group did, and the room and the stack never move',
    wrong.size || alike.length ? few([...alike, ...wrong]) : `${ALL.length} settings, ${SPLITS.length} splits`);
}

// ── 6. A plate that was never a look ──
{
  const b = looks.find(l => l.id === 'classic') ?? looks[0];
  const roll = { id: null, settings: { ...looks[1].settings, lookDyes: '' } };
  const keep = mashLooks(roll, b, ['dish', 'light']);
  const give = mashLooks(roll, b, ['colours']);
  const other = mashLooks(b, roll, ['colours', 'motion']);
  check(same(keep.take, ['dish', 'colours', 'light']) && keep.settings.lookDyes === b.settings.lookDyes && keep.dishId === b.id,
    'a plate with no dyes to name gives its colours up with its dish', `asked dish and light, took ${keep.take.join(', ')}`);
  check(same(give.take, ['colours']) && same(parseLookDyes(give.settings.lookDyes), [...lookPartsShown(b.id, b.settings).dyes].slice(0, MAX_LOOK_DYES)) && give.dishId === null,
    'and takes a look\'s dyes onto its own dish', `lookDyes "${give.settings.lookDyes}"`);
  check(same(other.take, ['motion']) && other.settings.lookDyes === b.settings.lookDyes,
    'and cannot give dyes it does not have', `asked colours and motion, took ${other.take.join(', ')}`);
  check(mashSaid(['dish', 'light']) === 'Its liquid and light' && mashSaid(['dish', 'colours', 'music']) === 'Its liquid, colours and music' && mashSaid(['motion']) === 'Its motion',
    'the toast says what was taken', `"${mashSaid(['dish', 'light'])}"`);
}

// ── 7. The control ──
{
  const a = looks[0];
  const b = looks.find(l => l.settings.viscosity !== a.settings.viscosity || l.settings.oilTension !== a.settings.oilTension);
  const key = b && (b.settings.oilTension !== a.settings.oilTension ? 'oilTension' : 'viscosity');
  const good = b ? mashLooks(a, b, ['light']).settings : null;
  const gene = good ? { ...good, [key]: b.settings[key] } : null;
  check(!!b && whole(good, a, b, ['light']) && !whole(gene, a, b, ['light']), 'the control: one dish setting taken alone from the other look is seen as not whole',
    b ? `${a.id} with ${b.id}'s ${key}` : 'no two looks differ in the dish');
}

// ── 8. One press ──
{
  const N = 5000;
  const roll = (seed, opts) => { const r = makeRng(seed, 'check.mash'); return Array.from({ length: N }, () => rollMash(r.float, opts)); };
  const free = roll(7);
  const seen = ['dish', 'colours', 'light'];
  const share = MASH_GROUPS.map(g => `${MASH_GROUP_NAMES[g]} ${Math.round(100 * free.filter(t => t.includes(g)).length / N)}%`).join(', ');
  check(free.every(t => t.length > 0 && t.length < MASH_GROUPS.length && seen.some(g => t.includes(g))) && MASH_GROUPS.every(g => free.some(t => t.includes(g)) && free.some(t => !t.includes(g))),
    'a press takes something seen, never everything, and every group both ways', `${N} rolls: ${share}`);
  const locked = roll(7, { locked: true });
  check(locked.every(t => !t.includes('colours') && t.length > 0 && seen.some(g => t.includes(g))), 'a locked palette keeps the colours', `${N} rolls`);
  const blind = roll(7, { dyesKnown: false });
  check(blind.every(t => t.includes('colours') === t.includes('dish') && t.length > 0 && t.length < MASH_GROUPS.length), 'with no dyes to name, the colours go with the dish', `${N} rolls`);
  check(same(free, roll(7)) && !same(free, roll(8)), 'the same seed rolls the same mixes, another seed others');
}

// ── 9. Colours alone ──
{
  const colourKeys = new Set(MASH_KEYS.colours);
  const strays = [], stale = [], invalid = [], unclean = [];
  const r = makeRng(11, 'check.colours');
  const picked = new Set();
  for (const look of looks) for (let i = 0; i < 40; i++) {
    const now = lookPartsShown(look.id, look.settings).dyes;
    const c = rollColours(now, r.float, ['#10a0ff', '#ff4020']);
    picked.add(c.patch.lookDyes);
    if (!Object.keys(c.patch).every(k => colourKeys.has(k))) strays.push(look.id);
    if (!validLookBuild('lookDyes', c.patch.lookDyes) || !c.name) invalid.push(look.id);
    const dyes = parseLookDyes(c.patch.lookDyes) ?? [];
    if (dyes.length === now.length && dyes.every(d => now.includes(d))) stale.push(look.id);
    const kept = sanitizePatch(c.patch);
    if (!Object.keys(c.patch).every(k => kept[k] === c.patch[k]) || c.patch.paperA === c.patch.paperB) unclean.push(look.id);
  }
  check(strays.length === 0, 'a colour re-roll writes only settings of the colours group', strays.length ? few(strays) : `${looks.length * 40} rolls`);
  check(invalid.length === 0 && unclean.length === 0, 'its dyes are ones a look can hold, its papers two, and the app keeps them', few([...invalid, ...unclean]));
  check(stale.length === 0 && picked.size >= COLOR_HARMONIES.length - 1, 'never the dyes on the plate now, and every palette comes up', stale.length ? few(stale) : `${picked.size} of ${COLOR_HARMONIES.length} palettes`);
  const again = (seed) => { const g = makeRng(seed, 'check.colours'); return JSON.stringify(rollColours([0, 1, 2, 3], g.float, ['#10a0ff'])); };
  check(again(3) === again(3) && again(3) !== again(4), 'the same seed rolls the same colours');
  check(!('ledColor' in rollColours([0, 1], makeRng(1, 'check.colours').float).patch), 'with no bottles on the shelf the LED keeps its colour');
}

// ── 10. In the source ──
{
  const src = (p) => readFileSync(`src/${p}`, 'utf8');
  const lucky = src('app/useLucky.ts');
  const mash = lucky.slice(lucky.indexOf('const mashPlan'), lucky.indexOf('const coloursPlan'));
  const colours = lucky.slice(lucky.indexOf('const coloursPlan'), lucky.indexOf('const roll ='));
  const at = (text, s) => text.indexOf(s);
  check(at(mash, 'adoptPreset(') > 0 && at(mash, 'adoptPreset(') < at(mash, '.handoff(') && at(mash, '.handoff(') < at(mash, 'fadeSettingsTo('),
    'the plate is adopted by the dish\'s look, then handed over, then faded');
  check(/if \(mash\.dishId && mash\.dishId !== lookId\) visualizerRef\.current\?\.adoptPreset\(mash\.dishId\);/.test(mash) && /setPinnedPresetId\(mash\.dishId\);/.test(mash),
    'and the look it is adopted by and pinned to is the dish\'s (npm run luckyfades runs it)');
  check(/lookPhase\(target\)/.test(mash) && /fadeSettingsTo\(target, fadeSeconds, false, \[\], true\)/.test(mash) && /keepWall\(/.test(mash), 'a mash hands its colours over across the fade and keeps the wall');
  check(/paletteLock != null/.test(colours) && at(colours, 'paletteLock != null') < at(colours, 'rollColours(') && /lookPhase\(target\)/.test(colours),
    'a locked palette is said and not rolled; an open one hands the new dyes over');
  check(/locked: paletteLock != null/.test(mash), 'a mash under a locked palette keeps the colours');
  const undo = src('app/usePlateUndo.ts');
  check(/plan\.run \? runWithUndo\(plan\.title, plan\.meta, plan\.run\)/.test(undo), 'every roll that changes the plate goes through the Undo');
  const desk = src('components/desk/PartRolls.tsx'), phone = src('components/phone/PhoneRolls.tsx');
  check(/onRoll\('mash'\)/.test(desk) && /onRoll\('colours'\)/.test(desk) && /<PartRolls onRoll=\{p\.onRandomise\}/.test(src('components/desk/DeskPanels.tsx')),
    'the desk has Mash-up and Re-roll colours under Randomise');
  check(/onRoll\('mash'\)/.test(phone) && /onRoll\('colours'\)/.test(phone) && /<PhoneRolls onRoll=\{p\.onShuffle\}/.test(src('components/phone/PhonePlay.tsx')),
    'and so has the phone, through the same handler');
  check(/onRandomise: \(kind\?: unknown\) => latest\.current\.luckyPlate\(kind\)/.test(src('app/useDeskHandlers.ts')) && /onShuffle=\{dh\.handlers\.onRandomise\}/.test(src('App.tsx')),
    'both reach the one roll, with its kind');
  const palette = src('app/useCommandPalette.ts');
  check(/id: 'mash',.*run: \(\) => luckyPlate\('mash'\)/.test(palette) && /id: 'recolour',.*run: \(\) => luckyPlate\('colours'\)/.test(palette) && /setShowRecordPanel, luckyPlate, hideOverlays/.test(src('App.tsx')),
    'and the command palette has a row for each');

  /*
    Owed (10-mash-3), for Antigravity to build against: the two rolls from the
    phone remote and from a controller. Randomise has both ('lucky' in
    lib/remoteProtocol.ts and lib/midi.ts); the part rolls have neither yet,
    because the remote's page and the MIDI table are files at their size
    ceiling, and growing them is a split first (npm run sizes). The words are
    the contract: the actions are named 'mash' and 'recolour', and each
    reaches the one roll with its kind, so the Undo and the mixing rules are
    the desk's.
  */
  const remote = src('lib/remoteProtocol.ts'), relay = src('app/useRemote.ts'), midi = src('lib/midi.ts');
  owedCheck('remote', /\| 'mash'/.test(remote) && /\| 'recolour'/.test(remote) && /case 'mash':\s+luckyPlate\('mash'\)/.test(relay) && /case 'recolour':\s+luckyPlate\('colours'\)/.test(relay),
    'the phone remote names the two rolls and sends each to the one roll', "no 'mash' or 'recolour' action in lib/remoteProtocol.ts and app/useRemote.ts");
  owedCheck('midi', /'mash': 'Mash-up'/.test(midi) && /'recolour': 'Re-roll colours'/.test(midi)
    && /case 'mash': luckyPlate\('mash'\)/.test(src('App.tsx')) && /case 'recolour': luckyPlate\('colours'\)/.test(src('App.tsx')),
    'a controller can learn the two rolls', "no 'mash' or 'recolour' action in lib/midi.ts and App's runAction");
}

console.log(failed ? `\n${failed} FAILED` : `\nall passed${owed.size ? ` (owed: ${[...owed].join(', ')})` : ''}`);
process.exit(failed ? 1 : 0);
