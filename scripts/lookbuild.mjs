#!/usr/bin/env node
/*
  A look can be built from a blank plate (PLAN 59-54).

  What was asked. The owner, 2026-12-24: "Users should be able to access
  everything for building their looks". A built-in look is its settings plus
  five things written under its id that no control reached: its dyes, its pour
  styles, its liquids, the dish's areas and the picture it opens on. They are
  settings now (lib/lookBuild.ts), with pickers on the sheet.

  What this checks, on the CPU's lay with no device:

    1. The pickers offer everything a built-in uses: every pour style, liquid,
       dye, band and area size in the tables can be said in the five strings.
    2. Empty strings are the look's own: the defaults are empty, they read as
       nothing, and a wrong string is dropped when settings are cleaned.
    3. Every built-in rebuilt from a blank look (no origin, an id of its own;
       its dyes, areas and opening picture given as a person would pick them)
       opens on the same plate, cell for cell, at the same dye level.
    4. The control: the same blank look with nothing picked does NOT, on the
       looks that open on a picture of their own. Without it a lay that ignored
       the look would pass line 3.
    5. Areas made by hand are laid as pools where they were put, and are where
       the look's music works; "none" takes a look's areas away; a named
       opening picture wins the lay and leaves the areas to the music.
    6. Hand-picked dyes are the dyes the picture is laid in.
    7. Clearing a part puts the look's own back, and no built-in table was
       written at any point above.
    8. The plate's own taking-up (engine/build.ts), on a stand-in for its
       state: a frame with nothing changed does nothing, a changed string
       refills the boxes, an emptied one falls back to the tables.
    9. In the source, the sites a device is needed to run: the lay records the
       parts before it draws its dice, the handover, the adopt and the back
       plate take them, the frame watches, and the app and the projector
       window hand them over with the look.
   10. A deck Go carries the parts with the look's dish (lib/deckDissolve.ts),
       so a Go to the back plate does not lay them over the front's settings.

  What a device draws from the lay, and the pickers themselves, are not
  measured here (`npm run panel` renders the sheet).
*/
import './gpunames.mjs';
import { readFileSync } from 'node:fs';
import { FluidSimulation } from '../src/sim/fluidSimulation.ts';
import { GRID_SIZE } from '../src/sim/constants.ts';
import { setShowSeed } from '../src/lib/rng.ts';
import { PRESETS } from '../src/presets.ts';
import { PALETTE } from '../src/constants.ts';
import { DEFAULT_SETTINGS, DEFAULT_LIQUID_TYPES } from '../src/types.ts';
import { sanitizePatch } from '../src/lib/sanitizeSettings.ts';
import { PRESET_CONTRACTS, PRESET_INJECT_STYLES, PRESET_LIQUIDS, plateLook } from '../src/presetPlate.ts';
import { plateAreas, layAngle, PRESET_AREAS } from '../src/lib/plateAreas.ts';
import { lookOrigin, lookOpening } from '../src/lib/lookOrigin.ts';
import {
  LOOK_BUILD_DEFAULTS, LOOK_BUILD_KEYS, POUR_STYLES, AREA_BANDS, PALETTE_SIZE, MAX_LOOK_DYES, MAX_LOOK_LIQUIDS, MAX_LOOK_AREAS,
  AREA_R_MIN, AREA_R_MAX, lookBuildOf, formatLookAreas, parseLookAreas, lookPhase, lookParts,
} from '../src/lib/lookBuild.ts';
import { registerLookBuild, makeBuild } from '../src/engine/build.ts';
import { dishOf, drawingOf } from '../src/lib/deckDissolve.ts';

let failed = 0;
const check = (ok, name, detail) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`);
  if (!ok) failed++;
};
const tables = () => JSON.stringify([PRESET_CONTRACTS, PRESET_INJECT_STYLES, PRESET_LIQUIDS, PRESET_AREAS]);
const tablesAtStart = tables();

// ── 1. The pickers offer what the built-ins use ──
{
  const styles = new Set(Object.values(PRESET_INJECT_STYLES).flat());
  const missing = [...styles].filter(s => !POUR_STYLES.includes(s));
  check(styles.size > 0 && missing.length === 0 && POUR_STYLES.every(s => styles.has(s)), 'the pour styles offered are the ones the built-ins use',
    missing.length ? `not offered: ${missing.join(', ')}` : `${POUR_STYLES.join(', ')}`);
  check(PALETTE_SIZE === PALETTE.length, 'the dye picker covers the palette', `${PALETTE_SIZE} of ${PALETTE.length}`);
  const longest = Math.max(...Object.values(PRESET_CONTRACTS).map(c => c.length));
  check(longest <= MAX_LOOK_DYES, 'a look may hold as many dyes as the fullest built-in', `${longest} of ${MAX_LOOK_DYES}`);
  const liquids = new Set(DEFAULT_LIQUID_TYPES.map(l => l.id));
  const bags = Object.values(PRESET_LIQUIDS);
  const lost = bags.flat().filter(l => !liquids.has(l));
  const widest = Math.max(...bags.map(b => b.length));
  check(lost.length === 0 && widest <= MAX_LOOK_LIQUIDS, 'every built-in\'s liquids can be picked', lost.length ? `unknown: ${lost.join(', ')}` : `widest dish holds ${widest} of ${MAX_LOOK_LIQUIDS}`);
  const all = Object.values(PRESET_AREAS);
  const rs = all.flat().map(a => a.r);
  const most = Math.max(...all.map(a => a.length));
  check(most <= MAX_LOOK_AREAS && Math.min(...rs) >= AREA_R_MIN && Math.max(...rs) <= AREA_R_MAX && all.flat().every(a => AREA_BANDS.includes(a.band)),
    'every built-in\'s areas can be made by hand', `${most} areas at most of ${MAX_LOOK_AREAS}, radius ${Math.min(...rs)} to ${Math.max(...rs)} inside ${AREA_R_MIN} to ${AREA_R_MAX}`);
  const bent = Object.entries(PRESET_AREAS).filter(([, a]) => JSON.stringify(parseLookAreas(formatLookAreas(a))?.map(x => [x.x, x.y, x.r, x.liquid, x.band, x.dye, x.dyes]))
    !== JSON.stringify(a.map(x => [x.x, x.y, x.r, x.liquid, x.band, x.dye, x.dyes && x.dyes.length ? [...x.dyes] : [x.dye, x.dye + 1]])));
  // An area with no family written lays `dye` and the one after it (areaFamily), and is written so.
  const noFamily = Object.entries(PRESET_AREAS).filter(([, a]) => a.some(x => !x.dyes || !x.dyes.length)).map(([id]) => id);
  check(bent.length === 0, 'a built-in\'s areas survive being written as a setting and read back', bent.length ? bent.map(([id]) => id).join(', ') : `${all.length} dishes, ${noFamily.length} with an area that names no family`);
}

// ── 2. Empty is the look's own ──
{
  check(LOOK_BUILD_KEYS.every(k => DEFAULT_SETTINGS[k] === '' && LOOK_BUILD_DEFAULTS[k] === ''), 'the five settings default to empty');
  const b = lookBuildOf(DEFAULT_SETTINGS);
  check(Object.values(b).every(v => v === null), 'empty settings read as nothing picked', JSON.stringify(b));
  const good = { lookDyes: '2,7,12', lookPours: 'pour,drop', lookLiquids: 'water,water,soap', lookAreas: '0.26,0.34,0.15,glycerine,mid,1+3;0.7,0.6,0.1,soap,bass,0', lookOpening: 'galaxy' };
  const kept = sanitizePatch(good);
  check(LOOK_BUILD_KEYS.every(k => kept[k] === good[k]), 'cleaning keeps a well-made part', LOOK_BUILD_KEYS.filter(k => kept[k] !== good[k]).join(', '));
  const bad = { lookDyes: '2,99', lookPours: 'pour,ooze', lookLiquids: 'water,gin', lookAreas: '2,0.3,0.15,soap,mid,1', lookOpening: 'Not A Look!' };
  const dropped = sanitizePatch(bad);
  check(LOOK_BUILD_KEYS.every(k => !(k in dropped)), 'cleaning drops a part that says something no picker can', LOOK_BUILD_KEYS.filter(k => k in dropped).join(', '));
  const off = [['0.5,0.5,0.5,soap,mid,1', 'too wide'], ['0.02,0.02,0.1,soap,mid,1', 'off the dish'], ['0.5,0.5,0.1,soap,loud,1', 'no such band'], ['0.5,0.5,0.1,soap,mid,12', 'a dye past the look\'s']]
    .filter(([s]) => parseLookAreas(s) !== null);
  check(off.length === 0, 'an area off the dish, too wide, or naming what is not there is refused', off.map(o => o[1]).join(', '));
  const ph = lookPhase({ ...DEFAULT_SETTINGS, ...good, phaseAmount: 0.3 });
  check(ph.phaseAmount === 0.3 && ph.phaseScale === DEFAULT_SETTINGS.phaseScale && LOOK_BUILD_KEYS.every(k => ph[k] === good[k]) && lookPhase({}).phaseScale === DEFAULT_SETTINGS.phaseScale
    && JSON.stringify(lookParts({})) === JSON.stringify(LOOK_BUILD_DEFAULTS),
    'a look\'s phase carries its ferrofluid and its five parts');
}

// Every typed array the lay can write, on the plate and in its seed store (as scripts/savedcopy.mjs).
const arraysOf = (sim) => {
  const out = new Map();
  for (const [where, o] of [['', sim], ['seeds.', sim.seeds]]) {
    for (const [k, v] of Object.entries(o ?? {})) if (ArrayBuffer.isView(v)) out.set(where + k, v);
  }
  return out;
};
const lay = (id) => {
  setShowSeed(1);
  const sim = new FluidSimulation(GRID_SIZE, 0, 0, 0.1);
  const harmony = sim.seedPreset(id, () => 0);
  return { sim, harmony, arrays: arraysOf(sim), seedMean: sim.seedMean, seedBudget: sim.seedBudget };
};
const differs = (a, b) => {
  const names = new Set([...a.arrays.keys(), ...b.arrays.keys()]);
  for (const name of names) {
    const x = a.arrays.get(name), y = b.arrays.get(name);
    if (!x || !y || x.length !== y.length) return name;
    for (let i = 0; i < x.length; i++) if (!Object.is(x[i], y[i])) return name;
  }
  if (a.seedBudget !== b.seedBudget) return `seedBudget ${a.seedBudget} / ${b.seedBudget}`;
  if (a.seedMean !== b.seedMean) return `seedMean ${a.seedMean} / ${b.seedMean}`;
  return null;
};
/** A blank look under an id of its own, with the parts a person picked (as the engine records them before a lay). */
const built = (id, parts) => { registerLookBuild(id, lookBuildOf(parts)); return id; };

// ── 3 and 4. Every built-in rebuilt from a blank look ──
{
  const wrong = [], same = [];
  for (const p of PRESETS) {
    const original = lay(p.id);
    const blank = built(`user-blank-${p.id}`, {});
    if (!differs(original, lay(blank))) same.push(p.id);
    const contract = PRESET_CONTRACTS[p.id];
    const id = built(`user-built-${p.id}`, { lookDyes: contract ? contract.join(',') : '', lookOpening: p.id });
    const d = differs(original, lay(id));
    if (d) wrong.push(`${p.id} (${d})`);
    else if (lookOrigin(id) !== id || plateLook(id) !== plateLook(p.id)) wrong.push(`${p.id} (origin)`);
  }
  check(PRESETS.length > 60, 'the looks were read', `${PRESETS.length}`);
  check(wrong.length === 0, 'every built-in rebuilt from a blank look opens on its own plate, at its dye level',
    wrong.length ? `${wrong.length} differ: ${wrong.slice(0, 8).join(', ')}` : `${PRESETS.length} of ${PRESETS.length}`);
  check(PRESETS.length - same.length >= 45, 'the control: a blank look with nothing picked opens on another plate',
    `${PRESETS.length - same.length} of ${PRESETS.length}`);
}

// Mean dye inside a disc and outside every disc, in the plate's own cells.
const density = (sim) => sim.density;
const meanIn = (sim, areas) => {
  const S = sim.size, d = density(sim);
  const inside = areas.map(() => [0, 0]);
  let out = 0, outN = 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const v = d[x + y * S] ?? 0;
    let hit = false;
    areas.forEach((a, i) => { if ((x / S - a.x) ** 2 + (y / S - a.y) ** 2 <= a.r * a.r) { inside[i][0] += v; inside[i][1]++; hit = true; } });
    if (!hit) { out += v; outN++; }
  }
  return { inside: inside.map(([s, n]) => s / Math.max(1, n)), outside: out / Math.max(1, outN) };
};

// ── 5. Areas made by hand ──
{
  const made = '0.3,0.3,0.12,glycerine,mid,0+1;0.7,0.35,0.1,soap,bass,2;0.5,0.72,0.14,syrup,treble,1';
  const areas = parseLookAreas(made);
  const id = built('user-areas', { lookDyes: '2,7,12', lookAreas: made });
  const a = lay(id);
  const m = meanIn(a.sim, areas);
  const weakest = Math.min(...m.inside);
  check(Array.isArray(density(a.sim)) || ArrayBuffer.isView(density(a.sim)), 'the plate\'s dye was read');
  check(weakest > 0.05 && weakest > 4 * m.outside, 'hand-made areas are laid as pools where they were put',
    `mean dye in each ${m.inside.map(v => v.toFixed(3)).join(', ')}, outside them ${m.outside.toFixed(3)}`);
  const blank = lay(built('user-areas-blank', { lookDyes: '2,7,12' }));
  const mb = meanIn(blank.sim, areas);
  check(Math.min(...mb.inside) < 4 * mb.outside || differs(a, blank) !== null, 'the control: without them the dye is not gathered there',
    `in each ${mb.inside.map(v => v.toFixed(3)).join(', ')}, outside ${mb.outside.toFixed(3)}`);
  check(JSON.stringify(plateAreas(id)) === JSON.stringify(areas) && layAngle(id, 1.2) === 0, 'they are where the look\'s music works, and the dish is set square');

  const velvet = lay('velvet-underground');
  const named = built('user-areas-named', { lookDyes: PRESET_CONTRACTS['velvet-underground'].join(','), lookAreas: made, lookOpening: 'velvet-underground' });
  check(differs(velvet, lay(named)) === null && JSON.stringify(plateAreas(named)) === JSON.stringify(areas),
    'a named opening picture is laid as written, and the hand-made areas are kept for the music');
  const follow = built('user-opening-only', { lookOpening: 'velvet-underground' });
  check(plateAreas(follow) === PRESET_AREAS['velvet-underground'], 'a look that names a picture and makes no areas works in that picture\'s');
  const none = built('velvet-underground', { lookAreas: 'none' });
  check(plateAreas(none) === null && differs(velvet, lay(none)) !== null, '"none" takes a look\'s areas away');
  registerLookBuild('velvet-underground', lookBuildOf({}));
  // The looks whose seed lays its own areas (Jellyfish Bloom's bells, by number): made over or taken away, they still open.
  const own = ['jellyfish-bloom', 'milk-marble', 'chemical-clock'];
  const broke = own.filter((look) => {
    const before = lay(look);
    try {
      const gone = lay(built(look, { lookAreas: 'none' }));
      const two = lay(built(look, { lookAreas: '0.3,0.3,0.1,milk,mid,0;0.7,0.6,0.1,milk,bass,1' }));
      return differs(before, gone) !== null || differs(before, two) !== null;
    } catch (e) { return true; } finally { registerLookBuild(look, lookBuildOf({})); }
  });
  check(broke.length === 0, 'a look whose seed lays its own areas opens on its own picture whatever areas it is given', broke.join(', ') || own.join(', '));
  check(plateAreas('velvet-underground') === PRESET_AREAS['velvet-underground'] && differs(velvet, lay('velvet-underground')) === null,
    'and emptying the setting puts them back');
}

// ── 6. Hand-picked dyes ──
{
  const id = built('user-dyes', { lookDyes: '3,9', lookOpening: 'classic' });
  const a = lay(id);
  check(JSON.stringify(a.harmony) === '[3,9]' && differs(a, lay('classic')) !== null, 'hand-picked dyes are the dyes the picture is laid in', `laid in ${JSON.stringify(a.harmony)}`);
  const galaxy = lay(built('galaxy', { lookDyes: '3,9' }));
  registerLookBuild('galaxy', lookBuildOf({}));
  const back = lay('galaxy');
  check(JSON.stringify(galaxy.harmony) === '[3,9]' && JSON.stringify(back.harmony) === JSON.stringify(PRESET_CONTRACTS.galaxy ?? back.harmony) && differs(galaxy, back) !== null,
    'a built-in with its dyes turned lays in them, and in its own again once they are emptied');
  check(lookOpening('user-dyes') === 'classic' && lookOpening('galaxy') === 'galaxy', 'the picture a look names is read by id, and a built-in names itself');
}

// ── 7. Nothing was written into a built-in's tables ──
check(tables() === tablesAtStart, 'no built-in table was written');

// ── 8. The plate's taking-up, on a stand-in for its state ──
{
  const box = (v) => ({ current: v });
  const state = {
    presetContractRef: box(null), injectStyleRef: box(['x']), plateLiquidsRef: box(['x']), areasRef: box(null), areaBottlesRef: box(false),
    melodyLineRef: box(null), harmonyRef: box([0]), harmonyLockRef: box(null), livePresetRef: box('comet'),
  };
  const settingsRef = box({ ...DEFAULT_SETTINGS });
  let recoloured = 0;
  const build = makeBuild(state, { settingsRef }, (c) => { recoloured++; return [...c]; });
  build.watch();
  check(state.injectStyleRef.current[0] === 'x', 'the first frame only looks');
  settingsRef.current = { ...settingsRef.current, zoom: 2 };
  build.watch();
  check(state.injectStyleRef.current[0] === 'x' && recoloured === 0, 'a frame whose five strings did not change does nothing');
  settingsRef.current = { ...settingsRef.current, lookPours: 'spray', lookDyes: '4,5,6' };
  build.watch();
  check(JSON.stringify(state.injectStyleRef.current) === '["spray"]' && JSON.stringify(state.presetContractRef.current) === '[4,5,6]'
    && JSON.stringify(state.harmonyRef.current) === '[4,5,6]' && JSON.stringify(state.plateLiquidsRef.current) === JSON.stringify(PRESET_LIQUIDS.comet ?? [])
    && state.areaBottlesRef.current === true,
    'a changed string refills the boxes: the picked parts, and the look\'s own for the rest');
  state.harmonyLockRef.current = [1, 2];
  state.harmonyRef.current = [1, 2];
  settingsRef.current = { ...settingsRef.current, lookDyes: '7,8' };
  build.watch();
  check(JSON.stringify(state.harmonyRef.current) === '[1,2]' && JSON.stringify(state.presetContractRef.current) === '[7,8]', 'a pinned palette still decides the colour');
  state.harmonyLockRef.current = null;
  settingsRef.current = { ...settingsRef.current, lookPours: '', lookDyes: '' };
  build.watch();
  check(JSON.stringify(state.injectStyleRef.current) === JSON.stringify(PRESET_INJECT_STYLES.comet) && JSON.stringify(state.presetContractRef.current) === JSON.stringify(PRESET_CONTRACTS.comet ?? null),
    'an emptied string falls back to the look\'s tables');
  // A look with no dyes of its own (New, after a look whose dyes were picked): a fresh palette, not the old one kept.
  state.livePresetRef.current = 'default';
  settingsRef.current = { ...settingsRef.current, lookDyes: '4,5' };
  build.watch();
  const held = JSON.stringify(state.harmonyRef.current);
  settingsRef.current = { ...settingsRef.current, lookDyes: '' };
  build.watch();
  check(held === '[4,5]' && state.presetContractRef.current === null && JSON.stringify(state.harmonyRef.current) !== held && state.harmonyRef.current.length >= 2,
    'a look left with no dyes of its own takes a fresh palette', `${held} then ${JSON.stringify(state.harmonyRef.current)}`);
  state.livePresetRef.current = 'comet';
  // The faded change: the phase's parts are taken while the settings still hold the old look's.
  settingsRef.current = { ...settingsRef.current, lookPours: 'streak' };
  build.watch();
  state.livePresetRef.current = 'galaxy';
  build.retake('galaxy', build.partsOf(lookPhase({})), false);
  settingsRef.current = { ...settingsRef.current, zoom: 3 };
  build.watch();
  check(JSON.stringify(state.injectStyleRef.current) === JSON.stringify(PRESET_INJECT_STYLES.galaxy), 'during a fade the old look\'s parts are not put back under the new look');
  check(build.partsOf(undefined) === settingsRef.current && build.partsOf({ phaseAmount: 1 }) === settingsRef.current, 'a phase with no parts in it reads the settings the plate holds');
  registerLookBuild('comet', lookBuildOf({}));
  registerLookBuild('galaxy', lookBuildOf({}));
  check(tables() === tablesAtStart, 'and still no built-in table was written');
}

// ── 9. The sites a device is needed to run, read ──
{
  const src = (f) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, '$1');
  const layTs = src('src/engine/lay.ts');
  const took = layTs.indexOf('build.take(presetId, build.partsOf(phase))');
  check(took > 0 && took < layTs.indexOf('restartStreams(') && took < layTs.indexOf('.seedPreset('), 'the lay records the parts before its dice and its seed');
  check(/restartStreams\(`look:\$\{origin\}`/.test(layTs) && /const origin = lookOpening\(presetId\)/.test(layTs), 'the lay\'s dice are the named picture\'s');
  check(/build\.fill\(presetId, made\)/.test(layTs) && /made\.dyes \?\? PRESET_CONTRACTS\[presetId\]/.test(layTs), 'the lay fills the boxes from the parts');
  const acts = src('src/engine/acts.ts');
  const body = (act) => { const from = acts.indexOf(`\n    ${act}`); return from < 0 ? '' : acts.slice(from, acts.indexOf('\n    },', from)); };
  check(/build\.retake\(livePresetRef\.current, build\.partsOf\(phase\)/.test(body('handoff:')), 'a handover takes the incoming look\'s parts from its phase');
  check(/build\.fill\(presetId, build\.take\(presetId\)\)/.test(body('adoptPreset:')), 'an adopted look takes its parts');
  check(/registerLookBuild\(presetId, made\)/.test(body('sendBack:')) && /made\.dyes \?\?/.test(body('sendBack:')), 'the back plate\'s look takes its parts');
  check(/watchBuild\(\);/.test(src('src/engine/frame/fold.ts')) && /watchBuild: plate\.build\.watch/.test(src('src/engine/mount.ts')), 'the frame watches for a picker turned on a live plate');
  check(/import \{ lookPhase \} from '\.\/lib\/lookBuild'/.test(src('src/App.tsx')), 'the app hands a look\'s parts over with its phase');
  check(/adoptPreset\(id, plate && isUserPresetId\(id\) \? plate : undefined\)/.test(src('src/app/useWallLook.ts')), 'Send to wall hands the wall a saved look\'s parts only, never a built-in\'s to write into its tables');
  check(/applyPreset\(state\.presetId, state\.presetExtras \?\? undefined, lookParts\(state\.settings\)\)/.test(src('src/components/CastDisplay.tsx')), 'the projector window hands them over too');
}

// ── 10. A deck Go: the hand-picked parts go with the dish, not with the rest of the look ──
{
  const now = { ...DEFAULT_SETTINGS, lookDyes: '1,2', lookAreas: 'none' };
  const target = { ...DEFAULT_SETTINGS, lookDyes: '7,8', lookOpening: 'galaxy', zoom: 2 };
  const dish = dishOf(target, now), rest = drawingOf(target, now);
  check(dish.lookDyes === '7,8' && dish.lookOpening === 'galaxy' && dish.lookAreas === '' && rest.lookDyes === '1,2' && rest.lookAreas === 'none' && rest.lookOpening === '',
    'a deck Go carries the parts with the dish and leaves them out of the rest of the look');
}

if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall passed');
