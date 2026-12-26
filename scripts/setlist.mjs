#!/usr/bin/env node
/**
 * The set list file (src/lib/setList.ts): what someone writes by hand or
 * exports from the desk reads back as the set they meant, a single saved look
 * or sequence file becomes one item, and a bad file says what is wrong with
 * it instead of half-loading.
 *
 *   npm run setlist
 */
import fs from 'node:fs';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { PRESETS } from '../src/presets.ts';
import { readSetListFile, writeSetListFile, moveItem } from '../src/lib/setList.ts';
import { parsePresetFile, serializePreset, PRESET_VERSION } from '../src/lib/userPresets.ts';

let failed = 0, passed = 0;
const check = (name, ok, detail = '') => { if (ok) passed++; else failed++; console.log(`${ok ? ' ok ' : ' FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };
const known = (k) => k in DEFAULT_SETTINGS;
const throws = (fn) => { try { fn(); return null; } catch (e) { return e.message; } };

{
  const r = readSetListFile(fs.readFileSync('docs/sets/example.chromaglass-setlist.json', 'utf8'), known);
  check('the example set reads, every item in it', r.list.items.length === 4 && r.warnings.length === 0,
    `${r.list.items.map((i) => i.ref).join(', ')}${r.warnings.length ? `; ${r.warnings.join('; ')}` : ''}`);
  check('naming looks that ship', r.list.items.filter((i) => i.type === 'preset').every((i) => PRESETS.some((p) => p.id === i.ref)),
    r.list.items.filter((i) => i.type === 'preset' && !PRESETS.some((p) => p.id === i.ref)).map((i) => i.ref).join(', ') || 'all found');
  const dark = r.list.items[1];
  check('an item carries its fade, song, controls and strip', dark.fade === 8 && dark.song?.title === 'Dark Star'
    && dark.controls?.globalSpeed === 0.03 && dark.rides?.length === 4 && r.list.items[2].fade === 0);
  const again = readSetListFile(writeSetListFile(r.list, [], []), known);
  check('exported and read again, it is the same set', JSON.stringify(again.list.items.map(({ id: _id, ...rest }) => rest)) === JSON.stringify(r.list.items.map(({ id: _id, ...rest }) => rest)));
}
{
  const r = readSetListFile(JSON.stringify({ format: 'chromaglass-setlist', version: 1, items: [
    { look: 'classic', controls: { dimmer: 0.2, globalSpeeed: 0.1, beatSqueeze: 'lots', plateRock: 0.4 }, rides: ['dimmer', 'nope'] },
    { fade: 3 },
  ] }), known);
  check('the room\'s own settings, misspelt and non-numeric controls are named, not taken',
    r.list.items.length === 1 && JSON.stringify(r.list.items[0].controls) === '{"plateRock":0.4}' && r.warnings.length >= 4,
    r.warnings.join('; '));
  check('an item naming no look is left out and said', r.warnings.some((w) => /names no look/.test(w)));
}
{
  const preset = { format: 'chromaglass-preset', version: 1, id: 'user-mine-1', name: 'Mine', createdAt: 0, settings: { ...DEFAULT_SETTINGS } };
  const r = readSetListFile(JSON.stringify(preset), known);
  check('a saved look file is one item, carrying the look', r.list.items.length === 1 && r.list.items[0].kind === 'saved' && r.presets.length === 1);
  const seq = { format: 'chromaglass-sequence', version: 1, sequence: { id: 'seq-x', name: 'X', loop: false, stages: [] } };
  const q = readSetListFile(JSON.stringify(seq), known);
  check('a sequence file is one item, carrying the sequence', q.list.items.length === 1 && q.list.items[0].kind === 'sequence' && q.sequences.length === 1);
  const bare = readSetListFile(JSON.stringify([{ look: 'classic' }, { saved: 'user-mine-1' }]), known);
  check('a bare list of items reads', bare.list.items.length === 2);
}
{
  check('not JSON says so', /not a JSON/.test(throws(() => readSetListFile('{nope', known)) ?? ''));
  check('something else entirely says so', /not a set list/.test(throws(() => readSetListFile('{"hello":1}', known)) ?? ''));
  check('a set with nothing usable says why', /Nothing in it|no items/.test(throws(() => readSetListFile('{"format":"chromaglass-setlist","items":[{"fade":1}]}', known)) ?? ''));
}
/*
  The show block (PLAN 37x-12e). Logo keep is the room's setting, not a look's
  (`RIG_KEYS` in lookFade.ts), so no look in a set could carry it and a show's
  files could not say "this show holds its logo until the next Go": the owner
  had to remember to switch it on at the venue. A set list file may now say it,
  in a block of its own beside the items, and the reader hands it back for the
  app to put in the room. Only what is written here crosses: a file with no
  block says nothing about the room (so every file made before today reads as
  it did), and a key the block may not carry, or a value that is not a switch,
  is left out and named in the warnings, never guessed at.
*/
{
  const file = (show) => JSON.stringify({ format: 'chromaglass-setlist', version: 1, name: 'S', items: [{ look: 'classic' }], ...(show === undefined ? {} : { show }) });
  const on = readSetListFile(file({ logoRevealKeep: true }), known);
  check('a show block that keeps the logo is read with the set, and warns of nothing',
    on.show?.logoRevealKeep === true && Object.keys(on.show).length === 1 && on.warnings.length === 0 && on.list.items.length === 1, JSON.stringify([on.show, on.warnings]));
  const off = readSetListFile(file({ logoRevealKeep: false }), known);
  check('one that lets the logo go says off, which is not the same as saying nothing', off.show?.logoRevealKeep === false, JSON.stringify(off.show));
  const none = readSetListFile(file(undefined), known);
  check('a file with no show block says nothing about the room', !('show' in none) && none.warnings.length === 0, JSON.stringify(Object.keys(none)));
  const odd = readSetListFile(file({ logoRevealKeep: 'yes', dimmer: 0.2 }), known);
  check('a value that is not a switch and a key the block may not carry are each left out and named',
    !('show' in odd) && odd.warnings.length === 2 && odd.warnings.some((w) => /logoRevealKeep/.test(w)) && odd.warnings.some((w) => /dimmer/.test(w)), JSON.stringify([odd.show, odd.warnings]));
  const part = readSetListFile(file({ logoRevealKeep: true, simResolution: 512 }), known);
  check('and the switch beside a stray key still crosses', part.show?.logoRevealKeep === true && Object.keys(part.show).length === 1 && part.warnings.length === 1 && /simResolution/.test(part.warnings[0]), JSON.stringify([part.show, part.warnings]));
  const flat = readSetListFile(file(7), known);
  check('a show block that is not a block is left out and said', !('show' in flat) && flat.warnings.length === 1 && /show/.test(flat.warnings[0]), JSON.stringify(flat.warnings));
  // The app's own export writes the list, not the room: a show's files are made with the block (by hand or by a
  // generator), and a list exported from the app says nothing about the room it was played in. Written as a
  // line so that carrying the room in every export becomes a decision someone makes, not a side effect.
  check('the app\'s own export carries no show block', !('show' in JSON.parse(writeSetListFile(on.list, [], []))));
  // The Set panel's own import (PLAN 37x-12e). The reader above is one half: the hook that takes a dropped file has to hand
  // the block to the room's settings, or a file that asks for Logo keep is read and nothing switches. The hook is React
  // wiring no Node check can press, so it is read as source, as the logo's other wiring is (logoreveal.mjs).
  {
    const hook = fs.readFileSync('src/app/useSetActions.ts', 'utf8'), app = fs.readFileSync('src/App.tsx', 'utf8');
    check('the Set panel\'s import hands a file\'s show block to the room\'s settings, and so does the assistant\'s door',
      /if \(read\.show\) updateSettings\(read\.show\);/.test(hook) && /room: \(show\) => updateSettings\(show\),/.test(hook)
      && /currentSong, rideKeys, settingsRef, updateSettings,/.test(app));
  }
}
/*
  Thin Gap on in every look (PLAN §18a, the owner's pick of 2026-10-03), the
  owner's saved looks included. A saved look keeps every setting, so one saved
  while it was off by default says `thinGap: 0` without anyone having chosen
  it, and would have kept the old plate's Press, which sends the liquid down
  the drain, in exactly the looks the owner plays. Each line below is one of
  the three ways a saved look can arrive, and the last is the one that must
  not be overridden: a look saved since, with Thin Gap turned off on purpose.
*/
{
  const base = { format: 'chromaglass-preset', id: 'user-mine-1', name: 'Mine', createdAt: '2026-10-03T20:00:00Z' };
  const read = (version, thinGap) => {
    const settings = { ...DEFAULT_SETTINGS };
    if (thinGap === undefined) delete settings.thinGap; else settings.thinGap = thinGap;
    return parsePresetFile(JSON.stringify({ ...base, version, settings }));
  };
  check('Thin Gap is on by default, and no look that ships turns it off',
    DEFAULT_SETTINGS.thinGap === 1 && PRESETS.every((p) => p.settings.thinGap === undefined || p.settings.thinGap > 0.5),
    `default ${DEFAULT_SETTINGS.thinGap}; ${PRESETS.filter((p) => p.settings.thinGap !== undefined && p.settings.thinGap <= 0.5).map((p) => p.id).join(', ') || 'none off'}`);
  const old = read(1, 0), older = read(1, undefined), since = read(2, 0), sinceOn = read(2, 1);
  check('a look saved while Thin Gap was off by default reads with it on, and one saved before it existed too',
    old.settings.thinGap === 1 && older.settings.thinGap === 1, `${old.settings.thinGap}, ${older.settings.thinGap}`);
  check('a look saved since with Thin Gap off keeps it off, and one with it on keeps it on',
    since.settings.thinGap === 0 && sinceOn.settings.thinGap === 1, `${since.settings.thinGap}, ${sinceOn.settings.thinGap}`);
  const again = parsePresetFile(serializePreset(old));
  check('and an old look read once is saved as the new version, so reading it again changes nothing',
    // "The new version" is whatever the reader writes now, not the 2 that Thin
    // Gap's fix introduced: 38v-1's music cords made it 4, and a literal here
    // would fail every later bump while the reading it guards is unchanged.
    old.version === PRESET_VERSION && again.version === PRESET_VERSION && again.settings.thinGap === 1
      && JSON.stringify(again.settings) === JSON.stringify(old.settings), `version ${old.version}/${again.version} of ${PRESET_VERSION}`);
  // And arriving inside a set list, which takes a saved look whole rather than through the file reader.
  const inSet = (version) => readSetListFile(JSON.stringify({ format: 'chromaglass-setlist', version: 1, items: [{ saved: base.id }],
    presets: [{ ...base, version, settings: { ...DEFAULT_SETTINGS, thinGap: 0 } }] }), known).presets[0];
  const setOld = inSet(1), setSince = inSet(2);
  check('and the same in a set list: an old look comes on, one saved since stays off, its id kept',
    setOld?.settings.thinGap === 1 && setSince?.settings.thinGap === 0 && setOld?.id === base.id,
    `${setOld?.settings.thinGap}, ${setSince?.settings.thinGap}, ${setOld?.id}`);
}
/*
  Bubble Glow and Bubble Tint open a show at 0.5 and 0.7 (PLAN 38h-16bk, the
  owner's pick from the film of 2026-12-26), and the same three arrivals as
  Thin Gap's above: saved at the old 0, saved before the dials existed, and
  saved since at 0 on purpose. The one with the dials turned up is the look
  that must come through untouched whatever its version.
*/
{
  const base = { format: 'chromaglass-preset', id: 'user-mine-2', name: 'Bubbly', createdAt: '2026-12-26T06:00:00Z' };
  const settingsAt = (glow, tint) => {
    const s = { ...DEFAULT_SETTINGS, bubbleGlow: glow, bubbleTint: tint };
    if (glow === undefined) delete s.bubbleGlow;
    if (tint === undefined) delete s.bubbleTint;
    return s;
  };
  const read = (version, glow, tint) => parsePresetFile(JSON.stringify({ ...base, version, settings: settingsAt(glow, tint) })).settings;
  const inSet = (version, glow, tint) => readSetListFile(JSON.stringify({ format: 'chromaglass-setlist', version: 1, items: [{ saved: base.id }],
    presets: [{ ...base, version, settings: settingsAt(glow, tint) }] }), known).presets[0].settings;
  const says = (s) => `${s.bubbleGlow}/${s.bubbleTint}`;
  check('a show opens with Bubble Glow at 0.5 and Bubble Tint at 0.7, and no look that ships sets either',
    says(DEFAULT_SETTINGS) === '0.5/0.7' && PRESETS.every((p) => p.settings.bubbleGlow === undefined && p.settings.bubbleTint === undefined),
    says(DEFAULT_SETTINGS));
  for (const [where, get] of [['a preset file', read], ['a set list', inSet]]) {
    const old = says(get(7, 0, 0)), older = says(get(7, undefined, undefined)), up = says(get(7, 0.25, 1)), one = says(get(7, 0.25, 0)), since = says(get(8, 0, 0));
    check(`in ${where}, a look saved while both opened at 0, or before they existed, opens with today's`,
      old === '0.5/0.7' && older === '0.5/0.7', `${old}, ${older}`);
    check(`in ${where}, a dial turned up keeps its value, and a 0 saved since stays 0`,
      up === '0.25/1' && one === '0.25/0.7' && since === '0/0', `${up}, ${one}, ${since}`);
  }
}
{
  const list = { name: 's', items: [{ id: 'a', kind: 'look', ref: 'x' }, { id: 'b', kind: 'look', ref: 'y' }, { id: 'c', kind: 'look', ref: 'z' }] };
  check('an item moves up and down, held to the list', moveItem(list, 'c', -1).items.map((i) => i.id).join('') === 'acb'
    && moveItem(list, 'a', -1) === list && moveItem(list, 'a', 5).items.map((i) => i.id).join('') === 'bca');
}

console.log(`\n${passed}/${passed + failed} checks passed`);
process.exit(failed ? 1 : 0);
