#!/usr/bin/env node
/**
 * The looks made for the kinds of visual we were thin on (PLAN 59-18).
 *
 *   npm run kindlooks        (node, a second)
 *
 * Each is a house look's dish with one thing changed (a mirror in front of it,
 * or the air let loose in it), or light on a bare glass (the lamp's lumia, or
 * glitter under a raking lamp) (src/presetsKinds.ts). What can go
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
 *      ferrofluid shape, areas and seed. Fizz has dyes of its own, declared
 *      in OWN_DYES below, and everything else its house look's.
 *   4. A mandala is a mirror of whole folds the desk's own buttons go up to,
 *      turning slower than once in 45 s, and no kind look moves the frame with
 *      the music (Frame Sway 0, no cord on the mirror).
 *   5. No two of them share a liquid, and a random pick counts one as its
 *      house look's liquid, so it cannot follow it.
 *   6. Drifting Light is light on a bare black glass: the lumia
 *      at three quarters or more, no LED, no lamp ground, nothing pouring by itself, and its seed
 *      lays no dye.
 *   7. Spark Field is points and not clouds: every flake the dish holds, the
 *      side lamp on them, no dye, nothing pouring, and the lumia behind them
 *      faint enough to stay behind. The kick, the snare and the hats each
 *      have a cord on it, since no liquid is there to answer them.
 *   8. Fizz is loose bubbles: all the air the dial has, in a dish tipped
 *      enough for it to climb.
 *   9. The phone and the desk list them with a still of their own on disk.
 *
 * Controls: a kind look with one key drifted fails 2, one with a mirror cord
 * fails 4, Drifting Light with the plain seed fails 6, and Spark Field with
 * its side lamp out, or its glitter down to a dusting, fails 7.
 */
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { PRESETS, RETIRED_PRESETS, findPreset } from '../src/presets.ts';
import { DRIFTING_LIGHT, KIND_LOOKS, SPARK_FIELD } from '../src/presetsKinds.ts';
import { PRESET_CONTRACTS, PRESET_INJECT_STYLES, PRESET_LIQUIDS, phasePourShape, plainSeed, plateLook } from '../src/presetPlate.ts';
import { kickSqueeze } from '../src/lib/musicCords.ts';
import { plateAreas } from '../src/lib/plateAreas.ts';
import { liquidOf } from '../src/lib/lookPick.ts';
import { PIN_RANGE } from '../src/lib/deskPins.ts';
import { lookStill, shippedLooks } from '../src/lib/lookStills.ts';

let failed = 0, passed = 0;
const check = (name, ok, detail = '') => { if (ok) passed++; else failed++; console.log(`${ok ? ' ok ' : ' FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const look = (id) => PRESETS.find((p) => p.id === id);
const ids = [...KIND_LOOKS.map((k) => k.id), DRIFTING_LIGHT.id, SPARK_FIELD.id];
const MANDALAS = KIND_LOOKS.filter((k) => k.settings.kaleidoscope);
const at = (id) => PRESETS.findIndex((p) => p.id === id);

const lost = ids.filter((id) => PRESETS.filter((p) => p.id === id).length !== 1 || RETIRED_PRESETS[id] !== undefined || findPreset(id)?.id !== id);
const before = KIND_LOOKS.filter((k) => !(at(k.id) > at(k.from) && at(k.from) >= 0)).map((k) => k.id);
check('1. every kind look is on the shelf once, after its house look', ids.length >= 7 && lost.length === 0 && before.length === 0, [...lost, ...before].join(', ') || ids.join(', '));

/** The house look's settings less the cords a row says it does without (`without`): its own on those settings, never one of the music's hands. */
const rowFrom = (k) => {
  const from = look(k.from).settings;
  return k.without ? { ...from, sceneMappings: from.sceneMappings.filter((m) => m.role || !k.without.includes(m.setting)) } : from;
};
/** The keys a look differs from its house look in, beyond the ones its row names. */
const drift = (k, settings) => {
  const from = rowFrom(k);
  return [...new Set([...Object.keys(from), ...Object.keys(settings)])]
    .filter((key) => !same(settings[key], key in k.settings ? k.settings[key] : k.still && key in unpoured(from) ? unpoured(from)[key] : from[key]));
};
/** What a row's `still` changes, said here apart from the look's own code: Kick Bloom 0 with both kick pours under it, no pour between beats, the press a gate on the kick, and the kick's stir for the mids' (in the place of its Plate Pressure). */
const unpoured = (from) => ({
  kickBloom: 0,
  sceneMappings: from.sceneMappings.filter((m) => !['stream', 'swell'].includes(m.role) && !(m.setting === 'turbulenceScale' && m.feature === 'mid' && !m.role))
    .map((m) => (m.role === 'pulse' ? { ...m, masters: [...new Set([...(m.masters ?? []), 'kickBloom'])] }
      : m.role === 'press' ? { ...kickSqueeze('bass', m.area !== undefined), ...(m.area !== undefined ? { area: m.area } : {}), size: m.size }
        : m.setting === 'platePressure' && m.feature === 'kickHit' ? { source: 'hits', feature: 'kickHit', setting: 'turbulenceScale', depth: 0.15 } : m)),
});
const drifted = KIND_LOOKS.map((k) => [k.id, drift(k, look(k.id).settings)]).filter(([, d]) => d.length);
check('2. each is its house look but for the settings its row names', drifted.length === 0, drifted.map(([id, d]) => `${id}: ${d.join(' ')}`).join('; ') || `${KIND_LOOKS.length} looks`);
check('2c. control: one key drifted is seen', drift(KIND_LOOKS[0], { ...look(KIND_LOOKS[0].id).settings, globalSpeed: 0.5 }).join() === 'globalSpeed');
/* A row that leaves a cord out (Lace Mandala, Saffron Lace's palm on the kick, PLAN 59-38c): the house look has it, and the look carrying it again would be drift. */
const sparing = KIND_LOOKS.filter((k) => k.without);
const palmBack = sparing.map((k) => {
  const own = look(k.from).settings.sceneMappings.filter((m) => !m.role && k.without.includes(m.setting));
  const s = look(k.id).settings;
  return { id: k.id, n: own.length, seen: drift(k, { ...s, sceneMappings: [...s.sceneMappings, ...own] }).join() };
});
check('2f. a row leaves out only a cord its house look has, and that cord back on the look is seen', sparing.length >= 1 && palmBack.every((r) => r.n > 0 && r.seen === 'sceneMappings'),
  palmBack.map((r) => `${r.id}: ${r.n} left out`).join(', '));

/*
  2d. On a look the music only presses, no cord can pour: every one on the pour is held by a dial at 0. Its first
  film lost its colours to those pours in eight seconds (PLAN 59-42). And the press is still there to be seen.
*/
{
  const open = (s) => s.sceneMappings.filter((m) => m.setting === 'areaPour' && !(m.masters ?? []).some((d) => s[d] === 0));
  const still = KIND_LOOKS.filter((k) => k.still), poured = still.filter((k) => open(look(k.id).settings).length).map((k) => k.id);
  const unpressed = still.filter((k) => !look(k.id).settings.sceneMappings.some((m) => m.role === 'press')).map((k) => k.id);
  check('2d. the music pours nothing on a look it only presses, and does press it', still.length >= 3 && !poured.length && !unpressed.length, [...poured, ...unpressed].join(', ') || still.map((k) => k.id).join(', '));
  check('2e. control: their house looks pour', still.every((k) => open(look(k.from).settings).length > 0), still.map((k) => `${k.from} ${open(look(k.from).settings).length}`).join(', '));
}

/** The looks that say their own dyes: any other whose dyes are not its house look's was missed by a table. */
const OWN_DYES = ['fizz'];
const plate = (id) => [OWN_DYES.includes(id) ? null : PRESET_CONTRACTS[id], PRESET_INJECT_STYLES[id], PRESET_LIQUIDS[id], phasePourShape(id), plateAreas(id)];
const bare = KIND_LOOKS.filter((k) => plateLook(k.id) !== k.from || !PRESET_CONTRACTS[k.id] || !same(plate(k.id), OWN_DYES.includes(k.id) ? [null, ...plate(k.from).slice(1)] : plate(k.from))
  || OWN_DYES.includes(k.id) === same(PRESET_CONTRACTS[k.id], PRESET_CONTRACTS[k.from])).map((k) => k.id);
check('3. the plate under each is its house look\'s: dyes, pours, liquids, ferrofluid, areas, seed', bare.length === 0, bare.join(', ') || KIND_LOOKS.map((k) => `${k.id} on ${k.from}`).join(', '));

const MIRROR = ['kaleidoscope', 'kaleidoSpin', 'kaleidoZoom', 'frameSway'];
const moves = (s) => (s.frameSway ?? DEFAULT_SETTINGS.frameSway ?? 0) !== 0 || (s.sceneMappings ?? []).some((m) => MIRROR.includes(m.setting));
const mostFolds = PIN_RANGE.get('kaleidoscope').max;
const badMirror = MANDALAS.filter((k) => {
  const s = look(k.id).settings, n = s.kaleidoscope;
  return !(Number.isInteger(n) && n >= 2 && n <= mostFolds) || !(Math.abs(s.kaleidoSpin) > 0 && 1 / Math.abs(s.kaleidoSpin) > 45);
}).map((k) => k.id);
const swayed = ids.filter((id) => moves(look(id).settings));
check('4. each mandala is a slow mirror of whole folds, and none moves the frame with the music', MANDALAS.length >= 4 && badMirror.length === 0 && swayed.length === 0,
  [...badMirror, ...swayed].join(', ') || MANDALAS.map((k) => `${k.id} ${k.settings.kaleidoscope} folds, a turn in ${Math.round(1 / Math.abs(k.settings.kaleidoSpin))} s`).join('; '));
check('4c. control: a cord on the mirror is seen', moves({ ...look(ids[0]).settings, sceneMappings: [{ source: 'hits', feature: 'kickHit', setting: 'kaleidoZoom', depth: 0.1 }] }));

const liquids = KIND_LOOKS.map((k) => liquidOf(k.id));
check('5. no two of them share a liquid, and a pick counts each as its house look\'s', new Set(liquids).size === liquids.length && KIND_LOOKS.every((k) => liquidOf(k.id) === liquidOf(k.from)), liquids.join(', '));

/** The dye a plain seed lays, in the units of its discs: count × area × depth. */
const seedDye = ([n, r, amt]) => n * r * r * amt;
const clean = (s, seed) => s.lumia >= 0.75 && !s.ledPlatform && s.lampGround === 0 && s.audioImpact === 0 && s.kickBloom === 0 && s.automateRate === 0
  && seedDye(seed) === 0;
const dl = look(DRIFTING_LIGHT.id).settings;
check('6. Drifting Light is the lumia on a bare black glass, and nothing pours by itself', clean(dl, plainSeed(DRIFTING_LIGHT.id)),
  `lumia ${dl.lumia}, seed ${seedDye(plainSeed(DRIFTING_LIGHT.id))} against a plain look's ${seedDye(plainSeed(''))}`);
check('6c. control: laid with the plain seed it is not', !clean(dl, plainSeed('')));

/** Points of light on black. The glitter's own floor: under a half the flakes are a dusting on a liquid, which is what every look before this had at most. */
const sparks = (s, seed) => s.glitter >= 0.9 && s.sideLight >= 0.5 && s.lumia <= 0.4 && s.lampGround === 0 && !s.ledPlatform
  && s.audioImpact === 0 && s.kickBloom === 0 && s.automateRate === 0 && seedDye(seed) === 0;
const sf = look(SPARK_FIELD.id).settings;
const heard = ['kickHit', 'snareHit', 'hatsHit'].filter((f) => sf.sceneMappings.some((m) => m.feature === f));
const glittered = PRESETS.filter((p) => p.id !== SPARK_FIELD.id && (p.settings.glitter ?? 0) >= 0.9).map((p) => p.id);
check('7. Spark Field is points of light on black, and the kick, snare and hats each move it', sparks(sf, plainSeed(SPARK_FIELD.id)) && heard.length === 3,
  `glitter ${sf.glitter}, side lamp ${sf.sideLight}, lumia ${sf.lumia}, ${heard.join(' ')}; other looks full of glitter: ${glittered.join(', ') || 'none'}`);
check('7c. control: with the side lamp out, or a dusting of glitter, it is not', !sparks({ ...sf, sideLight: 0 }, plainSeed(SPARK_FIELD.id)) && !sparks({ ...sf, glitter: 0.2 }, plainSeed(SPARK_FIELD.id)));

const fz = look('fizz').settings, dish = look('oil-and-water').settings;
check('8. Fizz is all the air the dial has, in a dish tipped for it to climb', fz.bubbles === PIN_RANGE.get('bubbles').max && fz.plateUpright > 0 && fz.plateUpright > (dish.plateUpright ?? 0),
  `bubbles ${fz.bubbles} against ${dish.bubbles} in Oil & Water, upright ${fz.plateUpright} against ${dish.plateUpright ?? 0}`);

const listed = new Map(shippedLooks().map((l) => [l.id, l]));
const still = (id) => `public/looks/${id}.webp`;
const hash = (f) => createHash('sha1').update(readFileSync(f)).digest('hex');
const unseen = ids.filter((id) => !listed.has(id) || !lookStill(id)?.endsWith(`/looks/${id}.webp`) || !existsSync(still(id)));
const copied = KIND_LOOKS.filter((k) => existsSync(still(k.id)) && hash(still(k.id)) === hash(still(k.from))).map((k) => k.id);
check('9. the phone\'s and the desk\'s one list has each, with a still of its own', unseen.length === 0 && copied.length === 0, [...unseen, ...copied].join(', ') || `${ids.length} stills`);

console.log(`\n${failed ? 'FAIL' : 'ok'}  ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
