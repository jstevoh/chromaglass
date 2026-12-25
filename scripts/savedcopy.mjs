#!/usr/bin/env node
/*
  A saved copy opens and behaves like the built-in it came from (PLAN 59-53).

  What was reported. Asked whether a user could build our looks from scratch,
  and shown each built-in beside a saved copy of itself, the owner asked why
  everything saved was blurry. A saved look kept every dial and lost everything
  the code keyed by a built-in's id: it opened on five wide soft pools whatever
  the original opened on, held another amount of dye, and ran without the
  original's pump, melody line, ferrofluid pour or back plate. 59 of the 69
  looks open on a picture of their own.

  What this checks, for every built-in look, the copy made the way the app
  makes one (makeUserPreset, written to a file and read back) and registered
  the way an engine with no list of saved looks registers it (from the extras,
  under an id of its own):

    1. The opening plate is the same, cell for cell, in every array the lay
       writes, and it is held at the same dye level.
    2. The control: the same copy with no origin does NOT match, on the looks
       that open on their own picture. Without this a lay that had stopped
       depending on the look at all would pass line 1.
    3. The dish's areas, the melody's line, the pump's doses, the stack's back.
    4. In the source, that nothing keyed by a built-in's id is read with a raw
       one, and that every engine act that takes a saved look's extras records
       the origin before it lays. The frame and the lay need a device to run,
       so those sites are read, not run.

  The lay here is the CPU's, with no device: it goes through the same switch and
  the same `plateLook` the device's lay does. What a device draws from it is not
  measured here.
*/
import './gpunames.mjs';
import { readFileSync } from 'node:fs';
import { FluidSimulation } from '../src/sim/fluidSimulation.ts';
import { GRID_SIZE } from '../src/sim/constants.ts';
import { stepPump, LOOK_PUMPS } from '../src/sim/pump.ts';
import { setShowSeed } from '../src/lib/rng.ts';
import { PRESETS } from '../src/presets.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { PRESET_CONTRACTS, PRESET_INJECT_STYLES, PRESET_LIQUIDS, plateLook } from '../src/presetPlate.ts';
import { plateAreas, PRESET_AREAS } from '../src/lib/plateAreas.ts';
import { lookOrigin, registerSavedPresetOrigin } from '../src/lib/lookOrigin.ts';
import { makeUserPreset, serializePreset, parsePresetFile, extrasOf } from '../src/lib/userPresets.ts';
import { melodyLine, MELODY_LINES } from '../src/lib/melodyWalk.ts';
import { STACKED_LOOKS, stackBackFor } from '../src/presetsStacked.ts';

let failed = 0;
const check = (ok, name, detail) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`);
  if (!ok) failed++;
};

// Every typed array the lay can write, on the plate and in its seed store.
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
  sim.seedPreset(id, () => 0);
  return { arrays: arraysOf(sim), seedMean: sim.seedMean, seedBudget: sim.seedBudget };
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

// A copy as the app saves one, then as a worker or the projector window hears of it.
const copyOf = (p, tag) => {
  const saved = makeUserPreset(p.name, '', { ...DEFAULT_SETTINGS, ...p.settings }, PRESET_CONTRACTS[p.id] ?? null,
    PRESET_INJECT_STYLES[p.id] ?? null, PRESET_LIQUIDS[p.id] ?? null, null, p.id);
  const extras = extrasOf(parsePresetFile(serializePreset(saved)));
  const id = `user-${tag}-${p.id}`;
  if (extras.contract) PRESET_CONTRACTS[id] = extras.contract;
  if (extras.injectStyles) PRESET_INJECT_STYLES[id] = extras.injectStyles;
  if (extras.liquids) PRESET_LIQUIDS[id] = extras.liquids;
  return { id, extras };
};

const wrong = [], same = [], levelOnly = [];
let areaLooks = 0;
const areaWrong = [];
for (const p of PRESETS) {
  const original = lay(p.id);

  const bare = copyOf(p, 'bare');
  registerSavedPresetOrigin(bare.id, null);
  const off = differs(original, lay(bare.id));
  if (!off) same.push(p.id);
  else if (off.startsWith('seed')) levelOnly.push(p.id);

  const copy = copyOf(p, 'copy');
  registerSavedPresetOrigin(copy.id, copy.extras.fromPreset);
  const d = differs(original, lay(copy.id));
  if (d) wrong.push(`${p.id} (${d})`);
  if (plateLook(copy.id) !== plateLook(p.id)) wrong.push(`${p.id} (plateLook)`);
  if (plateAreas(p.id)) areaLooks++;
  if (JSON.stringify(plateAreas(copy.id)) !== JSON.stringify(plateAreas(p.id))) areaWrong.push(p.id);
}

check(PRESETS.length > 60, 'the looks were read', `${PRESETS.length}`);
check(wrong.length === 0, 'every copy opens on its original\'s plate, at its dye level',
  wrong.length ? `${wrong.length} differ: ${wrong.slice(0, 8).join(', ')}` : `${PRESETS.length} of ${PRESETS.length}`);
check(PRESETS.length - same.length >= 45, 'the control: a copy with no origin opens on another plate',
  `without it ${PRESETS.length - same.length - levelOnly.length} of ${PRESETS.length} lay other cells and ${levelOnly.length} more hold another level`);
check(areaWrong.length === 0 && areaLooks >= Object.keys(PRESET_AREAS).length, 'a copy keeps the dish\'s areas',
  areaWrong.length ? areaWrong.join(', ') : `${areaLooks} looks with areas`);

const lineIds = Object.keys(MELODY_LINES);
const lineWrong = lineIds.filter((id) => {
  registerSavedPresetOrigin(`user-line-${id}`, id);
  return melodyLine(`user-line-${id}`) !== MELODY_LINES[id];
});
check(lineIds.length > 0 && lineWrong.length === 0, 'a copy keeps the melody\'s line', `${lineIds.length} looks have one`);

// The pump's doses, written into a stand-in plate that records what it is given.
const dosed = (look) => {
  const calls = [];
  const recorder = (path, fields) => new Proxy(Object.assign(() => {}, fields), {
    get: (t, k) => (k in t && k !== 'name' && k !== 'length' ? t[k] : recorder(`${path}.${String(k)}`, {})),
    apply: (_t, _this, args) => { calls.push([path, ...args.filter((a) => typeof a !== 'object')]); },
  });
  const plate = recorder('plate', { thinGap: true, gpu: {}, size: 256, dtSeconds: 1 / 60 });
  for (let s = 0; s < 600; s++) stepPump(plate, look, PRESET_CONTRACTS[lookOrigin(look)] ?? [0, 1, 2], 0.1);
  return JSON.stringify(calls);
};
for (const id of Object.keys(LOOK_PUMPS)) {
  registerSavedPresetOrigin(`user-pump-${id}`, id);
  const a = dosed(id), b = dosed(`user-pump-${id}`);
  check(a.length > 2 && a === b, `a copy of ${id} keeps its pump`, `${JSON.parse(a).length} calls in a minute, ${JSON.parse(b).length} from the copy`);
}

const stackWrong = STACKED_LOOKS.filter((s) => {
  const id = `user-stack-${s.id}`;
  registerSavedPresetOrigin(id, s.id);
  return stackBackFor(id, { layerCount: 2 }) !== s.back
    || stackBackFor(id, { layerCount: 1 }) !== undefined
    || stackBackFor(s.id, {}) !== s.back;
});
check(STACKED_LOOKS.length > 0 && stackWrong.length === 0, 'a copy of a stack keeps its back look while it has two plates', `${STACKED_LOOKS.length} stacks`);

// The sites a device is needed to run, read.
const src = (f) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, '$1');
const reads = [
  ['src/engine/lay.ts', /restartStreams\(`look:\$\{origin\}`/, 'the lay\'s dice'],
  ['src/engine/lay.ts', /LAYS_BACK\.has\(origin\)/, 'the lay\'s second plate'],
  ['src/engine/lay.ts', /phasePourShape\(lookOrigin\(presetId\)\)/, 'the ferrofluid\'s pour'],
  ['src/engine/layers.ts', /LAYS_BACK\.has\(lookOrigin\(/, 'a plate added later'],
];
for (const [file, want, what] of reads) check(want.test(src(file)), `${what} reads the origin`, file);
const acts = src('src/engine/acts.ts');
for (const act of ['applyPreset:', 'adoptPreset:', 'sendBack:']) {
  const from = acts.indexOf(`\n    ${act}`);
  const body = acts.slice(from, acts.indexOf('\n    },', from));
  const at = body.indexOf('registerSavedPresetOrigin(');
  const laid = body.search(/layPlateRef\.current|PRESET_CONTRACTS\[presetId\] \?\? null/);
  check(from > 0 && at >= 0 && (laid < 0 || at < laid), `${act.slice(0, -1)} records the origin before it uses the look`);
}
check(/applyPreset\(state\.presetId, state\.presetExtras/.test(src('src/components/CastDisplay.tsx')),
  'the projector window is handed a saved look\'s extras');

if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall passed');
