#!/usr/bin/env node
/**
 * Randomise fades through the look fades and leaves nothing of an old back look
 * on plate 1 (PLAN.md 16a-stacks-d).
 *
 *   npm run luckyfades   (node only: runs the real useLucky, useLookFades,
 *                         makeEngineState/makeInbox/makePlate/makeActs,
 *                         BackLook and PatchBay on the fixed show clock)
 *
 * What was reported: Randomise (`useLucky`) called `setSettings(next)` straight
 * instead of going through `useLookFades`, so rolling off a stacked look
 * snapped the front look immediately and left the stack's back look held on
 * plate 1 (its solver settings, its dyes, its pending handover, and the
 * Mixer's back-look label).
 *
 * What this checks against the real app hooks and engine acts (no mocks of
 * `useLucky`, `useLookFades`, `BackLook`, or `makeActs().sendBack`):
 *
 *   1. Rolling off `stack-ferro-garden` after a Go (`sendLook`):
 *      - at t = 0: front settings do not snap; `backDyesRef` and
 *        `backHandoffRef` clear immediately so `setSeedCount`'s pours on
 *        plate 1 use the rolled look's dyes/styles instead of `moire-garden`;
`;
 *        React's `backLook` is marked `leaving: true` during the fade.
 *      - at t = 1 s (mid-fade of 2 s): front settings and plate 1's folded
 *        solver settings are both strictly between old and new.
 *      - at t = 2.1 s (after fade): front landed on the rolled look,
 *        `backLookRef` is inactive with `id === null`, `backDyesRef === null`,
 *        `backLook` is `null`, and `PatchBay.layer(1)` equals `layer(0)` on
 *        every `PER_LAYER` key (zero leaked keys).
 *   2. Rolling off `stack-lava-star` after a hard lay (`stackOnLay`): same.
 *   3. Rolling off a hand-sent back look (`backLookNow`): same.
 *   4. Rolling with a 0 s cut (`fadeSeconds = 0`): both plates land cleanly
 *      with nothing of `moire-garden` left.
 *   5. After rolling off a stack, a hand-sent back look is not dropped by a
 *      subsequent one-plate Go (no stale `stackBack`).
 *   6. Seed pours on plate 1 immediately after Randomise read the new front
 *      harmony, styles and liquids (not `moire-garden`'s).
 *   7. Phone (`PhoneStage`, `PhonePlay`), Desk (`DeskPanels`), Remote
 *      (`RemoteControl`, `useRemote`) and `App` all route Randomise through
 *      `luckyPlate` -> `triggerLucky`. Since the part rolls (PLAN 10-mash) the
 *      hook hands `luckyPlate` a plan, `roll(kind)`, and a press with no kind
 *      (a button's click carries its event there, not a kind) is Randomise:
 *      `roll()` is `{ title: 'Look randomised', run: triggerLucky }`. The run
 *      below is that plan's, so it is the function the buttons reach.
 */

import { readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = (p) => readFileSync(join(root, p), 'utf8');

const reactShim = `
let slots = [];
let cursor = 0;
let effects = [];
export function __resetHookRender() { cursor = 0; }
export function __clearHooks() { slots = []; cursor = 0; effects = []; }
export function __flushEffects() {
  const pending = effects;
  effects = [];
  for (const e of pending) e();
}
export function useRef(init) {
  const i = cursor++;
  if (!(i in slots)) slots[i] = { current: init };
  return slots[i];
}
export function useCallback(fn) { cursor++; return fn; }
export function useEffect(fn, deps) {
  const i = cursor++;
  const prev = slots[i];
  const changed = !prev || !deps || deps.length !== prev.deps?.length || deps.some((d, k) => !Object.is(d, prev.deps[k]));
  if (changed) {
    slots[i] = { deps };
    effects.push(() => { fn(); });
  }
}
export function useSyncExternalStore(_sub, getSnap) { return getSnap(); }
`;

const reactShimPlugin = {
  name: 'react-shim',
  setup(b) {
    b.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'react-shim' }));
    b.onLoad({ filter: /.*/, namespace: 'react-shim' }, () => ({ contents: reactShim, loader: 'js' }));
  },
};

const out = join(tmpdir(), `luckyfades-${process.pid}.mjs`);
await build({
  stdin: {
    contents: `
      export { __resetHookRender, __clearHooks, __flushEffects } from 'react';
      export { useLucky } from './src/app/useLucky.ts';
      export { useLookFades } from './src/app/useLookFades.ts';
      export { makeEngineState } from './src/engine/state.ts';
      export { makeInbox } from './src/engine/inbox.ts';
      export { makePlate } from './src/engine/plate.ts';
      export { makeActs } from './src/engine/acts.ts';
      export { PatchBay, PER_LAYER } from './src/lib/sceneMap.ts';
      export { targetLook, RIG_KEYS, LaterWrites, ease } from './src/lib/lookFade.ts';
      export { PIN_RANGE } from './src/lib/deskPins.ts';
      export { RowFades } from './src/lib/mixFade.ts';
      export { SettingRide } from './src/lib/ride.ts';
      export { beginFixedClock, endFixedClock, tickFixedClock, showNow, clearShowInterval } from './src/lib/showClock.ts';
      export { setShowSeed } from './src/lib/rng.ts';
      export { onGoCallOff } from './src/lib/goWait.ts';
      export { PRESETS, findPreset } from './src/presets.ts';
      export { DEFAULT_SETTINGS, DEFAULT_LIQUID_TYPES } from './src/types.ts';
      export { DEFAULT_OUTPUT } from './src/lib/outputConfig.ts';
    `,
    resolveDir: root,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: out,
  logLevel: 'warning',
  // useLucky reads the look on the plate through src/app/shared.ts since the part rolls
  // (PLAN 10-mash), and that module asks the build whether this copy has an account screen.
  // Node has no build to ask, so the answer is an empty one, as scripts/fadertouch.mjs gives.
  define: { 'import.meta.env': '{}' },
  plugins: [reactShimPlugin],
});

const mod = await import(out);
rmSync(out, { force: true });

const {
  __resetHookRender, __clearHooks, __flushEffects,
  useLucky, useLookFades,
  makeEngineState, makeInbox, makePlate, makeActs,
  PatchBay, PER_LAYER, targetLook, RIG_KEYS, LaterWrites, ease, PIN_RANGE, RowFades, SettingRide,
  beginFixedClock, endFixedClock, tickFixedClock, showNow,
  setShowSeed, onGoCallOff, PRESETS, findPreset, DEFAULT_SETTINGS, DEFAULT_OUTPUT, DEFAULT_LIQUID_TYPES,
} = mod;

// Drive `setTimeout` / `clearTimeout` from `showNow()` so `backLeavingTimer`
// in `useLookFades` runs deterministically with `tickFixedClock()`.
let nextTid = 1;
const pendingTimeouts = new Map();
const realSetTimeout = globalThis.setTimeout;
const realClearTimeout = globalThis.clearTimeout;
globalThis.setTimeout = (fn, ms = 0) => {
  const id = nextTid++;
  pendingTimeouts.set(id, { fn, due: showNow() + Math.max(0, Number(ms) || 0) });
  return id;
};
globalThis.clearTimeout = (id) => { pendingTimeouts.delete(id); };
function pumpTimeouts() {
  const now = showNow();
  for (const [id, entry] of [...pendingTimeouts.entries()]) {
    if (entry.due <= now) {
      pendingTimeouts.delete(id);
      entry.fn();
    }
  }
}

let failed = 0;
let total = 0;
const check = (name, ok, detail = '') => {
  total++;
  if (!ok) failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const r = (v, n = 4) => Number(Number(v).toFixed(n));

const WHOLE_STEPS = new Set(['kaleidoscope', 'stockType', 'turingInk']);
const continuousKeys = (keys) => keys.filter((k) => !PIN_RANGE.get(k)?.step && !WHOLE_STEPS.has(k));
const numericKeys = (s) => Object.keys(DEFAULT_SETTINGS).filter(
  (k) => typeof s[k] === 'number' && !RIG_KEYS.has(k) && k !== 'simResolution',
);
const emptyCtx = {
  room: null, film: null, sound: null, roomImpact: 1, filmImpact: 1, soundImpact: 1, shapeImpact: 1, shape: null,
};

function makeHarness(seed, fadeSeconds = 2) {
  __clearHooks();
  pendingTimeouts.clear();
  endFixedClock();
  beginFixedClock(60);
  setShowSeed(seed);

  let settings = { ...DEFAULT_SETTINGS, ...findPreset('classic').settings };
  let pinnedPresetId = 'classic';
  let cued = null;
  let backLook = null;
  let seedCount = 0;
  let fading = 0;
  let liveItemId = null;
  let rideKeys = [];
  let rowFading = {};
  let lookTakesLevelsCalls = 0;
  let seedSnapshot = null;

  const settingsRef = { current: settings };
  const lookFadeRef = { current: null };
  const previousLook = { current: null };
  const sequencerRef = { current: null };
  const userPresetsRef = { current: [] };
  const blackoutRef = { current: false };
  const setListRef = { current: { name: 'Set', items: [] } };
  const ride = new SettingRide();
  const rowFades = new RowFades();
  const laterWrites = new LaterWrites();
  const liquidTypes = DEFAULT_LIQUID_TYPES;

  const engineState = makeEngineState();
  const inbox = makeInbox({
    settings,
    desk: {
      selectedLiquid: liquidTypes[0],
      activeLayer: 0,
      activeTool: 'dropper',
      toolAmount: 1,
      isAutomated: false,
      isActive: true,
      output: DEFAULT_OUTPUT,
      soundBindings: [],
    },
    counts: { seeds: 0, clears: 0, drains: 0 },
  }, engineState);
  const plate = makePlate(engineState, inbox);
  const acts = makeActs(engineState, inbox, plate, {
    emit: () => {},
    film: {
      startFilmCamera: async () => null,
      startFilmWindow: async () => null,
      stopFilm: () => {},
      pourVideo: () => {},
      stopPourVideo: () => {},
      loadFilmUrl: () => {},
    },
  });
  const visualizerRef = { current: acts };

  const applyUpdate = (cur, upd) => (typeof upd === 'function' ? upd(cur) : upd);
  const setSettings = (upd) => {
    settings = applyUpdate(settings, upd);
    settingsRef.current = settings;
    inbox.settingsPropRef.current = settings;
    inbox.settingsRef.current = settings;
  };
  const setPinnedPresetId = (upd) => { pinnedPresetId = applyUpdate(pinnedPresetId, upd); };
  const setCued = (upd) => { cued = applyUpdate(cued, upd); };
  const setBackLook = (upd) => { backLook = applyUpdate(backLook, upd); };
  const setFading = (upd) => { fading = applyUpdate(fading, upd); };
  const setLiveItemId = (upd) => { liveItemId = applyUpdate(liveItemId, upd); };
  const setRideKeys = (upd) => { rideKeys = applyUpdate(rideKeys, upd); };
  const setRowFading = (upd) => { rowFading = applyUpdate(rowFading, upd); };
  const setSeedCount = (upd) => {
    const prev = seedCount;
    seedCount = applyUpdate(seedCount, upd);
    if (seedCount > prev) {
      // Capture what `stepHandover`'s seed trigger reads on plate 1 the moment
      // `seedCount` bumps after `triggerLucky`.
      seedSnapshot = {
        backDyesId: engineState.backDyesRef.current?.id ?? null,
        backHandoffActive: !!engineState.backHandoffRef.current,
        harmony1SameAsFront: plate.harmonyOf(1) === engineState.harmonyRef.current,
        styles1SameAsFront: plate.stylesOf(1) === engineState.injectStyleRef.current,
        liquids1SameAsFront: plate.liquidsOf(1) === engineState.plateLiquidsRef.current,
      };
    }
  };
  const lookTakesLevels = () => { lookTakesLevelsCalls++; };
  const flushRide = () => {};
  const evolveLetsGo = () => {};
  const adoptPreset = (id) => {
    pinnedPresetId = id;
    acts.adoptPreset(id);
  };
  const lookPhase = (s) => ({ phaseAmount: s.phaseAmount ?? 0, phaseScale: s.phaseScale ?? 1 });

  let fades;
  let lucky;
  const render = () => {
    settingsRef.current = settings;
    inbox.settingsPropRef.current = settings;
    inbox.settingsRef.current = settings;
    __resetHookRender();
    fades = useLookFades({
      lookFadeRef, lookTakesLevels, flushRide, evolveLetsGo, ride, settingsRef, setSettings,
      setFading, rowFades, laterWrites, setLiveItemId, setRideKeys, setCued, sequencerRef,
      previousLook, pinnedPresetId, adoptPreset, visualizerRef, lookPhase, cued, fadeSeconds,
      userPresetsRef, backLook, setBackLook, setRowFading, blackoutRef, setListRef,
    });
    // Pass both the new fade callbacks and the old `setSettings` prop so this
    // harness runs cleanly against `origin/main`'s `useLucky` to show the fault.
    lucky = useLucky({
      settings, liquidTypes, previousLook, pinnedPresetId, settingsRef, lookTakesLevels, setSettings,
      setPinnedPresetId, visualizerRef, setSeedCount, fadeSettingsTo: fades.fadeSettingsTo,
      fadeSeconds, backFollowsFront: fades.backFollowsFront,
    });
    __flushEffects();
  };
  render();

  const advanceMs = (ms) => {
    const end = showNow() + ms;
    while (showNow() < end) {
      tickFixedClock();
      pumpTimeouts();
      settingsRef.current = settings;
      inbox.settingsRef.current = settings;
    }
    render();
  };

  const foldNow = () => {
    const bay = new PatchBay(settings);
    const back = engineState.backLookRef.current.base(settings, showNow());
    bay.fold(settings, emptyCtx, 2, showNow(), [], [null, back]);
    return { bay, back };
  };

  return {
    get settings() { return settings; },
    get pinnedPresetId() { return pinnedPresetId; },
    get backLook() { return backLook; },
    get fading() { return fading; },
    get seedCount() { return seedCount; },
    get seedSnapshot() { return seedSnapshot; },
    get lookTakesLevelsCalls() { return lookTakesLevelsCalls; },
    get previousLook() { return previousLook.current; },
    get backLookRef() { return engineState.backLookRef.current; },
    get liveLook() { return engineState.livePresetRef.current; },
    setSettings,
    get backDyesRef() { return engineState.backDyesRef.current; },
    get backHandoffRef() { return engineState.backHandoffRef.current; },
    get fades() { return fades; },
    get lucky() { return lucky; },
    render,
    setFadeSeconds(s) { fadeSeconds = s; render(); },
    hardLay(id) {
      const p = findPreset(id);
      const next = targetLook(settingsRef.current, p.settings);
      setSettings(next);
      setPinnedPresetId(id);
      acts.applyPreset(id, undefined, lookPhase(next));
      fades.stackOnLay(id, p.settings);
      render();
    },
    advanceMs,
    foldNow,
  };
}

function measureDiffs(from, to, keys) {
  return keys.filter((k) => Math.abs(to[k] - from[k]) > 1e-6);
}

function progressStats(from, mid, to, keys) {
  const diffs = measureDiffs(from, to, keys);
  let moved = 0;
  let midCount = 0;
  let sum = 0;
  const nonMid = [];
  for (const k of diffs) {
    const p = (mid[k] - from[k]) / (to[k] - from[k]);
    if (Math.abs(p) > 0.01) moved++;
    if (p > 0.05 && p < 0.95) midCount++;
    else nonMid.push(`${k}=${r(p, 2)}`);
    sum += p;
  }
  return { total: diffs.length, moved, midCount, mean: diffs.length ? sum / diffs.length : 0, nonMid };
}

function runStackScenario(label, setup, expectedBackId, seed, fadeSeconds = 2) {
  console.log(`\n ${label}`);
  const h = makeHarness(seed, fadeSeconds);
  setup(h);
  const beforeFront = { ...h.settings };
  const beforeBack = h.foldNow().back;
  const preBackOk = h.backLook?.id === expectedBackId
    && h.backLookRef.active
    && h.backLookRef.id === expectedBackId
    && h.backDyesRef?.id === expectedBackId
    && !!beforeBack;
  check(`starts with ${expectedBackId} held on plate 1`, preBackOk,
    `backLook=${h.backLook?.id ?? 'null'}, active=${h.backLookRef.active}, refId=${h.backLookRef.id ?? 'null'}, dyes=${h.backDyesRef?.id ?? 'null'}`);

  const beforeBackCopy = beforeBack ? { ...beforeBack } : beforeFront;
  const prevTakes = h.lookTakesLevelsCalls;

  const plan = h.lucky.roll();
  plan.run();
  h.render();
  const at0Front = { ...h.settings };
  const seedSnap = h.seedSnapshot;

  // Read mid-fade when fading > 0.
  let atMidFront = at0Front;
  let atMidLayer1 = h.foldNow().bay.layer(1);
  let leavingAtMid = h.backLook?.leaving === true;
  if (fadeSeconds > 0) {
    h.advanceMs(fadeSeconds * 500);
    atMidFront = { ...h.settings };
    atMidLayer1 = { ...h.foldNow().bay.layer(1) };
    leavingAtMid = h.backLook?.leaving === true;
  }

  // Finish the fade (extra 100 ms past fade end so the last 33 ms tick and timeout land).
  h.advanceMs(fadeSeconds > 0 ? fadeSeconds * 500 + 100 : 100);
  const endFront = { ...h.settings };
  const endFold = h.foldNow();

  const keys = continuousKeys(numericKeys(DEFAULT_SETTINGS));
  const frontDiffs = measureDiffs(beforeFront, endFront, keys);
  const solverKeys = continuousKeys([...PER_LAYER].filter((k) => typeof DEFAULT_SETTINGS[k] === 'number' && !RIG_KEYS.has(k)));
  const backDiffs = measureDiffs(beforeBackCopy, endFront, solverKeys);

  if (fadeSeconds > 0) {
    const p0 = progressStats(beforeFront, at0Front, endFront, frontDiffs);
    const pMid = progressStats(beforeFront, atMidFront, endFront, frontDiffs);
    const bMid = progressStats(beforeBackCopy, atMidLayer1, endFront, backDiffs);
    // BackLook blends from the old back look toward the live fading front look
    // using `ease(t)`. Checking against that exact curve catches keys whose
    // old back and old front sit on opposite sides of the rolled look (so the
    // live midpoint briefly passes beyond 100% or below 0% of back->end).
    const kMid = ease(0.5);
    const backCurveOk = backDiffs.filter((k) => {
      const span = Math.max(Math.abs(beforeBackCopy[k] - atMidFront[k]), Math.abs(beforeBackCopy[k] - endFront[k]), 1e-9);
      const expected = beforeBackCopy[k] + (atMidFront[k] - beforeBackCopy[k]) * kMid;
      return Math.abs(atMidLayer1[k] - expected) <= 0.03 * span;
    }).length;
    check('Randomise does not snap the front look at t=0',
      p0.total >= 5 && p0.moved === 0,
      `movedAt0=${p0.moved}/${p0.total} (mean progress ${r(p0.mean * 100, 1)}%)`);
    check('front look fades smoothly mid-fade',
      pMid.total >= 5 && pMid.midCount === pMid.total && pMid.mean > 0.25 && pMid.mean < 0.75,
      `mid=${pMid.midCount}/${pMid.total} in (5%,95%), mean ${r(pMid.mean * 100, 1)}%${pMid.nonMid.length ? ` (${pMid.nonMid.slice(0, 4).join(', ')})` : ''}`);
    check('plate 1 solver settings fade smoothly mid-fade and backLook stays leaving',
      bMid.total >= 3 && backCurveOk === bMid.total && bMid.moved === bMid.total && leavingAtMid,
      `backCurve=${backCurveOk}/${bMid.total}, moved=${bMid.moved}/${bMid.total}, mean ${r(bMid.mean * 100, 1)}%, leaving=${leavingAtMid}${bMid.nonMid.length ? ` (${bMid.nonMid.slice(0, 4).join(', ')})` : ''}`);
  }

  check('seed pours on plate 1 immediately after Randomise use the new front dyes, not the old back look',
    !!seedSnap && seedSnap.backDyesId === null && !seedSnap.backHandoffActive
    && seedSnap.harmony1SameAsFront && seedSnap.styles1SameAsFront && seedSnap.liquids1SameAsFront,
    `seedBackDyes=${seedSnap?.backDyesId ?? 'null'}, backHandoff=${seedSnap?.backHandoffActive}, harmony=${seedSnap?.harmony1SameAsFront}, styles=${seedSnap?.styles1SameAsFront}, liquids=${seedSnap?.liquids1SameAsFront}`);

  const leaked = solverKeys.filter((k) => Math.abs(endFold.bay.layer(1)[k] - endFold.bay.layer(0)[k]) > 1e-9);
  check('nothing of the old back look is left on plate 1 after the fade',
    !h.backLookRef.active && h.backLookRef.id === null && endFold.back === null
    && h.backDyesRef === null && h.backLook === null && leaked.length === 0,
    `active=${h.backLookRef.active}, refId=${h.backLookRef.id ?? 'null'}, backDyes=${h.backDyesRef?.id ?? 'null'}, backLook=${h.backLook?.id ?? 'null'}, leakedKeys=${leaked.length}/${solverKeys.length}${leaked.length ? ` (${leaked.slice(0, 4).join(', ')})` : ''}`);

  check('Revert target and take-stop still run',
    h.lookTakesLevelsCalls > prevTakes && h.previousLook !== null && h.pinnedPresetId === null,
    `lookTakesLevels=+${h.lookTakesLevelsCalls - prevTakes}, prevId=${h.previousLook?.id ?? 'null'}, pinned=${h.pinnedPresetId ?? 'null'}`);

  return h;
}

// 1. stack-ferro-garden via Go (sendLook), 2 s fade
const h1 = runStackScenario(
  'stack-ferro-garden via Go (2 s fade)',
  (h) => {
    const p = findPreset('stack-ferro-garden');
    h.fades.sendLook({ id: p.id, name: p.name, settings: p.settings }, 2);
    h.render();
    h.advanceMs(2100);
  },
  'moire-garden',
  101,
  2,
);

// 1b. After rolling off a stack, a subsequent hand-sent back look stays across a one-plate Go.
// Run immediately on h1 before another harness replaces the shared React hook slots.
console.log('\n Post-roll stackBack cleanup');
{
  h1.fades.backLookNow('moire-garden', 0);
  h1.render();
  const classic = findPreset('classic');
  h1.fades.sendLook({ id: classic.id, name: classic.name, settings: classic.settings }, 2);
  h1.render();
  h1.advanceMs(2100);
  check('no stale stackBack drops a later hand-sent back look on a one-plate Go',
    h1.backLook?.id === 'moire-garden' && h1.backLookRef.active && h1.backLookRef.id === 'moire-garden',
    `backLook=${h1.backLook?.id ?? 'null'}, active=${h1.backLookRef.active}, refId=${h1.backLookRef.id ?? 'null'}`);
}

// 2. stack-lava-star via hard lay (applyPreset + stackOnLay), 2 s fade
runStackScenario(
  'stack-lava-star via hard lay (2 s fade)',
  (h) => { h.hardLay('stack-lava-star'); },
  'moire-star',
  202,
  2,
);

// 3. Hand-sent back look on a two-plate dish, 2 s fade
runStackScenario(
  'hand-sent back look (2 s fade)',
  (h) => {
    h.fades.backLookNow('moire-garden', 0);
    h.render();
  },
  'moire-garden',
  303,
  2,
);

// 4. Cut (fadeSeconds = 0) on stack-ferro-garden
runStackScenario(
  'stack-ferro-garden cut (0 s fade)',
  (h) => { h.hardLay('stack-ferro-garden'); },
  'moire-garden',
  404,
  0,
);

// 6. Phone, Desk, Remote and App share the same luckyPlate -> triggerLucky path
console.log('\n Shared path (desktop, phone, remote)');
{
  const app = src('src/App.tsx');
  const handlers = src('src/app/useDeskHandlers.ts');
  const undo = src('src/app/usePlateUndo.ts');
  const hook = src('src/app/useLucky.ts');
  const plain = makeHarness(7).lucky.roll();   // no kind: the plan a Randomise button's press is given
  const phoneStage = src('src/components/phone/PhoneStage.tsx');
  const phonePlay = src('src/components/phone/PhonePlay.tsx');
  const desk = src('src/components/desk/DeskPanels.tsx');
  const remote = src('src/components/RemoteControl.tsx');
  const useRemote = src('src/app/useRemote.ts');
  const samePath = /onRandomise:\s*\(kind\?: unknown\) => latest\.current\.luckyPlate\(kind\)/.test(handlers)
    && /const plan = d\.roll\(kind === 'mash' \|\| kind === 'colours' \? kind : undefined\);/.test(undo)
    && /plan\.run \? runWithUndo\(plan\.title, plan\.meta, plan\.run\)/.test(undo)
    && /: \{ title: 'Look randomised', run: triggerLucky \};/.test(hook)
    && plain.title === 'Look randomised' && plain.meta === undefined && typeof plain.run === 'function'
    && /onRandomise=\{dh\.handlers\.onRandomise\}/.test(app)
    && /onLucky=\{dh\.handlers\.onRandomise\}/.test(app)
    && /onShuffle=\{dh\.handlers\.onRandomise\}/.test(app)
    && /testId="phone-lucky"/.test(phoneStage) && /p\.onLucky\(\)/.test(phoneStage)
    && /testId="play-shuffle"/.test(phonePlay) && /onPress=\{p\.onShuffle\}/.test(phonePlay)
    && /testId="randomise-button"/.test(desk) && /onClick=\{p\.onRandomise\}/.test(desk)
    && /testId="remote-lucky"/.test(remote) && /action\('lucky'\)/.test(remote)
    && /case 'lucky':\s*luckyPlate\(\);/.test(useRemote);
  check('phone, desk, remote and App all route Randomise through luckyPlate -> triggerLucky',
    samePath, `handlers/undo/app/phoneStage/phonePlay/desk/remote=${samePath}`);
}

/*
  7. Undo during the fade (PLAN 10-mash). The Undo puts whole settings back at
  once, and the fade's timer ran on under it: pressed 0.3 s after a roll, the
  new look's settings were back at the fade's last tick. Each roll is undone a
  third of a second in, as usePlateUndo does it (cut, then set), and read a
  second after the fade would have ended; the control leaves the cut out.
*/
console.log('\n Undo while the fade still runs');
{
  const undone = (kind, cut) => {
    const h = makeHarness(7);
    const before = { ...h.settings };
    h.lucky.roll(kind).run();
    h.render();
    h.advanceMs(330);
    if (cut) h.fades.cutFade(before);
    h.setSettings(before);
    h.advanceMs(3000);
    return { off: Object.keys(before).filter((k) => JSON.stringify(h.settings[k]) !== JSON.stringify(before[k])).length, fading: h.fading };
  };
  for (const [kind, name] of [[undefined, 'Randomise'], ['mash', 'Mash-up'], ['colours', 'Re-roll colours']]) {
    const now = undone(kind, true), without = undone(kind, false);
    check(`${name} undone a third of a second in stays undone`, now.off === 0 && now.fading === 0 && without.off > 0,
      `${now.off} settings off 3 s later; the control, with the fade left running, ${without.off}`);
  }
  check('the Undo stops the fade before it puts the settings back',
    /d\.cutFade\(snap\.settings\);\s*d\.setSettings\(snap\.settings\);/.test(src('src/app/usePlateUndo.ts'))
    && /goLookNow, cutFade, showToast/.test(src('src/App.tsx')));
}

/*
  8. Whose dish it is (PLAN 10-mash). A mash that takes the other look's liquid
  is that look's plate from then on: the engine is adopted by its id (its
  pours, liquids and areas are poured from here) and the look is pinned to it.
  One that leaves the liquid alone leaves both. Rolled on forty seeds, so both
  kinds come up.
*/
console.log('\n The plate a mash-up belongs to');
{
  let took = 0, left = 0;
  const wrong = [];
  for (let seed = 1; seed <= 40; seed++) {
    const h = makeHarness(seed);
    h.hardLay('classic');
    const plan = h.lucky.roll('mash');
    const other = PRESETS.find((p) => `Mashed with “${p.name}”` === plan.title);
    const liquid = /liquid/.test(plan.meta ?? '');
    plan.run();
    h.render();
    const want = liquid ? other?.id : 'classic';
    if (liquid) took++; else left++;
    if (!other || h.liveLook !== want || h.pinnedPresetId !== want) wrong.push(`seed ${seed}: ${plan.title}, ${plan.meta}: engine ${h.liveLook}, pinned ${h.pinnedPresetId}`);
  }
  check('the plate is the look\'s whose liquid it took', wrong.length === 0 && took >= 5 && left >= 5,
    wrong.length ? wrong.slice(0, 2).join('; ') : `${took} took the other look's liquid, ${left} kept their own`);
}

/*
  9. A Go that waits for the bar (PLAN 10-go) is called off by every roll, or
  its look would land on top of the roll up to sixteen bars later. Counted at
  the door the rolls knock on (lib/goWait.ts), which the hook's own render
  has taken, so it is taken over after the harness is up; making the plan
  alone must not knock, since a roll is only its run.
*/
console.log('\n A Go still waiting for the bar');
{
  const calls = [undefined, 'mash', 'colours'].map((kind) => {
    const h = makeHarness(7);
    let n = 0;
    onGoCallOff(() => { n++; });
    const plan = h.lucky.roll(kind);
    const planned = n;
    plan.run();
    return [planned, n];
  });
  onGoCallOff(null);
  check('Randomise, a mash-up and a colour re-roll each call it off, once, when they run',
    calls.every(([planned, ran]) => planned === 0 && ran === 1), calls.map((c) => c.join(' then ')).join(', '));
}

endFixedClock();
globalThis.setTimeout = realSetTimeout;
globalThis.clearTimeout = realClearTimeout;

console.log(`\n${total - failed}/${total} checks passed`);
process.exit(failed ? 1 : 0);
