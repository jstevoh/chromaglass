#!/usr/bin/env node
/**
 * The looks made for the kinds of visual we were thin on (PLAN 59-18).
 *
 *   npm run kindlooks        (node, a second)
 *
 * Each is a house look's dish with one machine in front of it (a mirror), or
 * the lamp's lumia on a bare glass (src/presetsKinds.ts). What can go
 * wrong with that, and nothing would say so: the house look is retuned and the
 * copy is not, a table that reads looks by id does not know the new one (so a
 * mandala of ferrofluid opens on the default dyes with no ferrofluid), the
 * mirror is lost to a later pass, or the frame starts to move on the beat,
 * which the owner asked never to see. What this asserts:
 *
 *   1. Every kind look is on the shelf, once, after its house look, and a
 *      saved show can find it (no retired look has its id).
 *   2. It is its house look but for the settings its row names: no other key
 *      differs, and none is missing.
 *   3. The plate under it is its house look's: the same dyes, pours, liquids,
 *      ferrofluid shape, areas and seed.
 *   4. A mandala is a mirror of whole folds the desk's own buttons go up to,
 *      turning slower than once in 45 s, and no kind look moves the frame with
 *      the music (Frame Sway 0, no cord on the mirror).
 *   5. No two mandalas share a liquid, and a random pick counts one as its
 *      house look's liquid, so it cannot follow it.
 *   6. Drifting Light is light on a bare black glass: the lumia
 *      at three quarters or more, no LED, no lamp ground, nothing pouring by itself, and its seed
 *      lays no dye.
 *   7. The phone and the desk list them with a still of their own on disk.
 *
 * Controls: a kind look with one key drifted fails 2, one with a mirror cord
 * fails 4, and Drifting Light with the plain seed fails 6.
 */
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { PRESETS, RETIRED_PRESETS, findPreset } from '../src/presets.ts';
import { DRIFTING_LIGHT, KIND_LOOKS } from '../src/presetsKinds.ts';
import { PRESET_CONTRACTS, PRESET_INJECT_STYLES, PRESET_LIQUIDS, phasePourShape, plainSeed, plateLook } from '../src/presetPlate.ts';
import { plateAreas } from '../src/lib/plateAreas.ts';
import { liquidOf } from '../src/lib/lookPick.ts';
import { PIN_RANGE } from '../src/lib/deskPins.ts';
import { lookStill, shippedLooks } from '../src/lib/lookStills.ts';

let failed = 0, passed = 0;
const check = (name, ok, detail = '') => { if (ok) passed++; else failed++; console.log(`${ok ? ' ok ' : ' FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const look = (id) => PRESETS.find((p) => p.id === id);
const ids = [...KIND_LOOKS.map((k) => k.id), DRIFTING_LIGHT.id];
const at = (id) => PRESETS.findIndex((p) => p.id === id);

const lost = ids.filter((id) => PRESETS.filter((p) => p.id === id).length !== 1 || RETIRED_PRESETS[id] !== undefined || findPreset(id)?.id !== id);
const before = KIND_LOOKS.filter((k) => !(at(k.id) > at(k.from) && at(k.from) >= 0)).map((k) => k.id);
check('1. every kind look is on the shelf once, after its house look', ids.length >= 5 && lost.length === 0 && before.length === 0, [...lost, ...before].join(', ') || ids.join(', '));

/** The keys a look differs from its house look in, beyond the ones its row names. */
const drift = (k, settings) => {
  const from = look(k.from).settings;
  return [...new Set([...Object.keys(from), ...Object.keys(settings)])]
    .filter((key) => !same(settings[key], key in k.settings ? k.settings[key] : from[key]));
};
const drifted = KIND_LOOKS.map((k) => [k.id, drift(k, look(k.id).settings)]).filter(([, d]) => d.length);
check('2. each is its house look but for the settings its row names', drifted.length === 0, drifted.map(([id, d]) => `${id}: ${d.join(' ')}`).join('; ') || `${KIND_LOOKS.length} looks`);
check('2c. control: one key drifted is seen', drift(KIND_LOOKS[0], { ...look(KIND_LOOKS[0].id).settings, globalSpeed: 0.5 }).join() === 'globalSpeed');

const plate = (id) => [PRESET_CONTRACTS[id], PRESET_INJECT_STYLES[id], PRESET_LIQUIDS[id], phasePourShape(id), plateAreas(id)];
const bare = KIND_LOOKS.filter((k) => plateLook(k.id) !== k.from || !PRESET_CONTRACTS[k.id] || !same(plate(k.id), plate(k.from))).map((k) => k.id);
check('3. the plate under each is its house look\'s: dyes, pours, liquids, ferrofluid, areas, seed', bare.length === 0, bare.join(', ') || KIND_LOOKS.map((k) => `${k.id} on ${k.from}`).join(', '));

const MIRROR = ['kaleidoscope', 'kaleidoSpin', 'kaleidoZoom', 'frameSway'];
const moves = (s) => (s.frameSway ?? DEFAULT_SETTINGS.frameSway ?? 0) !== 0 || (s.sceneMappings ?? []).some((m) => MIRROR.includes(m.setting));
const mostFolds = PIN_RANGE.get('kaleidoscope').max;
const badMirror = KIND_LOOKS.filter((k) => {
  const s = look(k.id).settings, n = s.kaleidoscope;
  return !(Number.isInteger(n) && n >= 2 && n <= mostFolds) || !(Math.abs(s.kaleidoSpin) > 0 && 1 / Math.abs(s.kaleidoSpin) > 45);
}).map((k) => k.id);
const swayed = ids.filter((id) => moves(look(id).settings));
check('4. each mandala is a slow mirror of whole folds, and none moves the frame with the music', badMirror.length === 0 && swayed.length === 0,
  [...badMirror, ...swayed].join(', ') || KIND_LOOKS.map((k) => `${k.id} ${k.settings.kaleidoscope} folds, a turn in ${Math.round(1 / Math.abs(k.settings.kaleidoSpin))} s`).join('; '));
check('4c. control: a cord on the mirror is seen', moves({ ...look(ids[0]).settings, sceneMappings: [{ source: 'hits', feature: 'kickHit', setting: 'kaleidoZoom', depth: 0.1 }] }));

const liquids = KIND_LOOKS.map((k) => liquidOf(k.id));
check('5. no two mandalas share a liquid, and a pick counts each as its house look\'s', new Set(liquids).size === liquids.length && KIND_LOOKS.every((k) => liquidOf(k.id) === liquidOf(k.from)), liquids.join(', '));

/** The dye a plain seed lays, in the units of its discs: count × area × depth. */
const seedDye = ([n, r, amt]) => n * r * r * amt;
const clean = (s, seed) => s.lumia >= 0.75 && !s.ledPlatform && s.lampGround === 0 && s.audioImpact === 0 && s.kickBloom === 0 && s.automateRate === 0
  && seedDye(seed) === 0;
const dl = look(DRIFTING_LIGHT.id).settings;
check('6. Drifting Light is the lumia on a bare black glass, and nothing pours by itself', clean(dl, plainSeed(DRIFTING_LIGHT.id)),
  `lumia ${dl.lumia}, seed ${seedDye(plainSeed(DRIFTING_LIGHT.id))} against a plain look's ${seedDye(plainSeed(''))}`);
check('6c. control: laid with the plain seed it is not', !clean(dl, plainSeed('')));

const listed = new Map(shippedLooks().map((l) => [l.id, l]));
const still = (id) => `public/looks/${id}.webp`;
const hash = (f) => createHash('sha1').update(readFileSync(f)).digest('hex');
const unseen = ids.filter((id) => !listed.has(id) || !lookStill(id)?.endsWith(`/looks/${id}.webp`) || !existsSync(still(id)));
const copied = KIND_LOOKS.filter((k) => existsSync(still(k.id)) && hash(still(k.id)) === hash(still(k.from))).map((k) => k.id);
check('7. the phone\'s and the desk\'s one list has each, with a still of its own', unseen.length === 0 && copied.length === 0, [...unseen, ...copied].join(', ') || `${ids.length} stills`);

console.log(`\n${failed ? 'FAIL' : 'ok'}  ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
