#!/usr/bin/env node
/**
 * Bass Drop on two plates (PLAN 59-40), following Soap Film (PLAN 59-22).
 *
 *   npm run bassdrop2        (node only)
 *
 * On main before 59-40, Bass Drop already sets `layerCount: 2`, yet its back
 * plate receives no cords at all: every hand cord targets the active front
 * plate (`layer` unset), so the back plate stays empty (`meanDensity 0`) and
 * never answers a kick or sweeps independently.
 *
 * This harness runs the app's own `routeHandCords`, `AreaHands.forLayer`,
 * `PatchBay`, `setMasters`, `cordReading`, `areaSink` and `FluidSimulation`
 * across a 3 s, 120 bpm kick song (6 kicks peaking at 0.9, `lfo1` at 0.8):
 *
 *   1. Bass Drop ships two plates with a back-plate kick pour cord, an LFO
 *      sweep cord on `cometSpeed`, and a calmer backdrop / larger scale.
 *   2. On two plates, both front and back answer the kicks (`backDrops >= 6`,
 *      `backEnd >= 0.005`, matching Soap Film's ~0.009 magnitude rather than
 *      starving to 0 or ~0.001).
 *   3. `lfo1` sweeps the back plate's `cometSpeed` while leaving the front
 *      plate unswept (`bay.out[1].cometSpeed === 0`), and `backgroundLoop`
 *      runs the back plate slower than the front (`back.dt < front.dt`).
 *   4. Turning Sound Drive (`audioImpact`) to 0 silences the back-plate pour.
 *   5. One-plate behaviour (`layerCount: 1`) is unchanged: `routeHandCords`,
 *      `PatchBay`, and a full 3 s `FluidSimulation` run match the cords with
 *      every `layer === 1` entry removed.
 */

import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';

let failed = 0, passed = 0;
const check = (name, ok, detail = '') => {
  if (ok) passed++; else failed++;
  console.log(`${ok ? ' ok ' : ' FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const f4 = (x) => (Number.isFinite(x) ? x.toFixed(4) : 'n/a');
const f3 = (x) => (Number.isFinite(x) ? x.toFixed(3) : 'n/a');

globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };

const out = 'node_modules/.cache/bassdrop2-bundle.mjs';
await build({
  stdin: {
    contents: [
      "export { PRESETS } from './src/presets.ts';",
      "export { DEFAULT_SETTINGS } from './src/types.ts';",
      "export { AreaHands, routeHandCords, plateArea } from './src/lib/areaCords.ts';",
      "export { setMasters } from './src/lib/musicCords.ts';",
      "export { plateAreas } from './src/lib/plateAreas.ts';",
      "export { cordReading, PatchBay } from './src/lib/sceneMap.ts';",
      "export { FluidSimulation } from './src/sim/fluidSimulation.ts';",
      "export { GRID_SIZE } from './src/sim/constants.ts';",
      "export { areaSink } from './src/sim/tools.ts';",
      "export { PALETTE_RGB } from './src/constants.ts';",
      "export { PRESET_CONTRACTS } from './src/presetPlate.ts';",
      "export { lookTarget as dyeLookTarget } from './src/lib/dyeTarget.ts';",
      "export { setShowSeed, restartStreams } from './src/lib/rng.ts';",
    ].join('\n'),
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: out,
  logLevel: 'warning',
});

const M = await import(pathToFileURL(`${process.cwd()}/${out}`).href);

const bd = M.PRESETS.find((p) => p.id === 'bass-drop');
if (!bd) throw new Error('bass-drop preset missing');
const cords = bd.settings.sceneMappings ?? [];
const frontOnlyCords = cords.filter((m) => m.layer !== 1);
const backCords = cords.filter((m) => m.layer === 1);
const areas = M.plateAreas('bass-drop');
const contract = M.PRESET_CONTRACTS['bass-drop'] ?? [];
const plate = M.plateArea(contract.length || 6);

const sumDensity = (af) => {
  let s = 0;
  const d = af.density;
  for (let i = 0; i < d.length; i++) s += d[i];
  return s / (af.size * af.size);
};

function makeCtx(t) {
  const phase = t % 0.5;
  const kickHit = phase < 0.25 ? 0.9 * (1 - phase / 0.25) : 0;
  return {
    sound: {
      volume: 60, bass: 60, mid: 40, treble: 30, energy: 0.5, timbre: 40, complexity: 40,
      features: {
        level: 0.5, kick: kickHit, bass: 0.5, snare: 0, hats: 0, note: 0,
        tonalLow: 0, tonalMid: 0, tonalHigh: 0, bands: Array(8).fill(0.2),
      },
    },
    hits: { value: (f) => (f === 'kickHit' ? kickHit : 0) },
    shape: { value: (f) => (f === 'lfo1' ? 0.8 : 0) },
    room: null,
    film: null,
    roomImpact: 0,
    filmImpact: 0,
    soundImpact: 1,
    shapeImpact: 1,
  };
}

function runSong(sceneMappings, { plates = 2, audioImpact = bd.settings.audioImpact } = {}) {
  M.setShowSeed(1);
  M.restartStreams('look:bass-drop', 'plate.');
  const settings = { ...M.DEFAULT_SETTINGS, ...bd.settings, layerCount: plates, sceneMappings, audioImpact };
  const noise = () => 0;
  const sims = [];
  for (let li = 0; li < plates; li++) {
    const af = new M.FluidSimulation(M.GRID_SIZE, settings.diffusionRate, 0.0001, 0.01);
    af.layerIndex = li;
    if (li === 0) af.seedPreset('bass-drop', noise, null);
    sims.push(af);
  }
  const hands = new M.AreaHands();
  const masters = M.setMasters({}, settings, { passage: 1 });
  const layerCords = [];
  M.routeHandCords(sceneMappings, 0, false, plates, layerCords);
  const stats = sims.map(() => ({ acts: 0, drops: 0, dropAmt: 0, dyeAmt: 0, start: 0, end: 0, pressMax: 0 }));
  for (let li = 0; li < plates; li++) stats[li].start = sumDensity(sims[li]);
  const sinks = sims.map((af, li) => {
    const base = M.areaSink(af);
    return {
      ...base,
      dye: (x, y, amt, c) => {
        stats[li].dyeAmt += amt;
        base.dye(x, y, amt, c);
      },
      drop: (x, y, amount, c) => {
        stats[li].drops++;
        stats[li].dropAmt += amount;
        af.autoInject('drop', Math.round(x), Math.round(y), amount, c.r, c.g, c.b, Math.min(1, amount / 5));
      },
      dose: () => {},
    };
  });

  const dt = 1 / 60;
  const bay = new M.PatchBay(settings, plates);
  let lastCtx = null;
  for (let step = 0; step < 180; step++) {
    const t = step * dt;
    const ctx = makeCtx(t);
    lastCtx = ctx;
    const read = (m, b) => M.cordReading(ctx, m, t, b);
    for (let li = 0; li < plates; li++) {
      const list = layerCords[li];
      if (!list?.length) continue;
      const h = hands.forLayer(li, true);
      const acts = h.step(list, areas, read, dt, plate, masters);
      if (acts.length) {
        stats[li].acts += acts.length;
        const fill = sims[li].meanDensity / Math.max(0.06, M.dyeLookTarget(sims[li].seedMean, settings.dyeBudget ?? 0.85, sims[li].seedBudget));
        h.lay(sinks[li], M.GRID_SIZE, dt, (_a, k) => M.PALETTE_RGB[contract[k % contract.length]], fill, { plate });
        if (h.pressAt) stats[li].pressMax = Math.max(stats[li].pressMax, h.pressAt.depth);
      }
    }
  }
  bay.fold(settings, lastCtx, plates, 3);
  const dts = sims.map((af, li) => {
    af.step(bay.out[1 + li] ?? settings, 3, noise);
    return af.dt;
  });
  for (let li = 0; li < plates; li++) stats[li].end = sumDensity(sims[li]);
  return { stats, layerCords, bayOut: bay.out, dts, masters };
}

console.log('Bass Drop two plates (PLAN 59-40)');

// 1. Preset shape (following Soap Film 59-22)
const hasBackKick = backCords.some((m) => m.source === 'hits' && m.feature === 'kickHit' && m.setting === 'areaPour');
const hasBackSweep = backCords.some((m) => m.source === 'shape' && m.feature === 'lfo1' && m.setting === 'cometSpeed');
const bgLoop = bd.settings.backgroundLoop ?? M.DEFAULT_SETTINGS.backgroundLoop;
const scaleVar = bd.settings.layerScaleVariety ?? M.DEFAULT_SETTINGS.layerScaleVariety;
check(
  'Bass Drop ships two plates with a back-plate kick pour, an LFO sweep, calmer backdrop and wider scale variety',
  bd.settings.layerCount === 2 && hasBackKick && hasBackSweep && bgLoop > 0 && bgLoop < 0.5 && scaleVar >= 1,
  `layerCount ${bd.settings.layerCount}, backCords ${backCords.length} (kick=${hasBackKick}, sweep=${hasBackSweep}), backgroundLoop ${bgLoop}, layerScaleVariety ${scaleVar}`,
);

// 2. Both plates answer kicks (6 kicks over 3 s at 120 bpm)
const two = runSong(cords, { plates: 2 });
const f0 = two.stats[0], b1 = two.stats[1];
check(
  'front plate answers the kicks with dye added on top of its seed',
  f0.acts > 0 && f0.dropAmt + f0.dyeAmt > 0 && f0.end > f0.start,
  `frontCords ${two.layerCords[0].length}, acts ${f0.acts}, drops ${f0.drops} (${f3(f0.dropAmt)}), dyeAmt ${f3(f0.dyeAmt)}, mean ${f4(f0.start)} → ${f4(f0.end)}`,
);
check(
  'back plate answers the kicks (>= 6 drops, mean dye >= 0.005 after 3 s)',
  two.layerCords[1].length > 0 && b1.drops >= 6 && b1.end >= 0.005,
  `backCords ${two.layerCords[1].length}, acts ${b1.acts}, drops ${b1.drops} (${f3(b1.dropAmt)}), mean ${f4(b1.start)} → ${f4(b1.end)}`,
);

// 3. Independent sweep & backdrop pace
const frontComet = two.bayOut[1]?.cometSpeed ?? 0;
const backComet = two.bayOut[2]?.cometSpeed ?? 0;
check(
  'LFO 1 sweeps the back plate (cometSpeed > 0.1) while the front plate stays unswept (0)',
  backComet > 0.1 && frontComet === 0,
  `front cometSpeed ${f3(frontComet)}, back cometSpeed ${f3(backComet)}`,
);
check(
  'backgroundLoop runs the back plate slower than the front plate',
  two.dts[1] > 0 && two.dts[1] < two.dts[0],
  `front dt ${f4(two.dts[0])}, back dt ${f4(two.dts[1])} (ratio ${f3(two.dts[1] / two.dts[0])})`,
);

// 4. Sound Drive = 0 silences the back plate's kick pour
const muted = runSong(cords, { plates: 2, audioImpact: 0 });
check(
  'Sound Drive 0 silences the back plate kick pour',
  muted.stats[1].drops === 0 && muted.stats[1].dropAmt === 0 && muted.stats[1].end === 0,
  `back drops ${muted.stats[1].drops} (${f3(muted.stats[1].dropAmt)}), mean ${f4(muted.stats[1].end)}`,
);

// 5. One-plate behaviour unchanged
const oneFull = runSong(cords, { plates: 1 });
const oneBase = runSong(frontOnlyCords, { plates: 1 });
const sameRoute = oneFull.layerCords[0].length === oneBase.layerCords[0].length
  && oneFull.layerCords[0].every((m, i) => m === oneBase.layerCords[0][i]);
const oneKeys = Object.keys(oneBase.bayOut[1] ?? {});
const diffKeys = oneKeys.filter((k) => {
  const a = oneFull.bayOut[1]?.[k], b = oneBase.bayOut[1]?.[k];
  return typeof a === 'number' && typeof b === 'number' && a !== b;
});
const oneSimMatch = oneFull.stats[0].acts === oneBase.stats[0].acts
  && oneFull.stats[0].drops === oneBase.stats[0].drops
  && Math.abs(oneFull.stats[0].dropAmt - oneBase.stats[0].dropAmt) < 1e-12
  && Math.abs(oneFull.stats[0].dyeAmt - oneBase.stats[0].dyeAmt) < 1e-12
  && Math.abs(oneFull.stats[0].end - oneBase.stats[0].end) < 1e-12
  && Math.abs(oneFull.stats[0].pressMax - oneBase.stats[0].pressMax) < 1e-12;
check(
  'one-plate behaviour is unchanged (routing, PatchBay and 3 s FluidSimulation run)',
  sameRoute && diffKeys.length === 0 && oneSimMatch,
  `routed ${oneFull.layerCords[0].length}/${oneBase.layerCords[0].length}, bay diffs [${diffKeys.join(', ')}], drops ${oneFull.stats[0].drops}/${oneBase.stats[0].drops}, dye ${f3(oneFull.stats[0].dyeAmt)}/${f3(oneBase.stats[0].dyeAmt)}, mean ${f4(oneFull.stats[0].end)}/${f4(oneBase.stats[0].end)}`,
);

console.log(`\n${passed}/${passed + failed} checks passed`);
process.exit(failed ? 1 : 0);
