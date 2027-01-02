#!/usr/bin/env node
/**
 * Fading a look in by hand (PLAN 10-go-t): a bar between the look playing and
 * the look armed, on the desk, on the phone and on a MIDI fader.
 *
 *   npm run handfade   (node only, a few seconds)
 *
 * What it runs is the app's own: `useLookFades` with `useHandFade` inside it,
 * `useLucky`, the plate's acts (`makeActs`), the solver step that moves the dye
 * (`makeStepHandFade`) and the MIDI pickup (`SoftTakeover`), on the show clock.
 * React is a small stand-in, as in `luckyfades`. The fluid is one too: a dish
 * that keeps count of whose dye is in it, because thinning and adding are all
 * the hand does to the dye and a count is exact where a picture is not. What
 * the glass looks like is not measured here (docs/plan/needs/).
 *
 * What is held:
 *   1. Untouched, nothing happens: Go, Back and a roll with a look armed make
 *      no bar timer and never say `handBlend` to the plate. With
 *      HANDFADE_BASE=<a checkout without the bar> the same presses are played
 *      on both trees, and every setting at every frame and every word to the
 *      plate is compared.
 *   2. A fader takes the plate over with no jump over 2% of the travel.
 *   3. Back at the bottom the old look is whole: settings, dyes, bodies, cue.
 *   4. A bar resting on the middle does not flap.
 *   5. Go and Back finish it from where it is.
 *   6. Whatever else changes the look takes the plate from the bar cleanly: a
 *      look laid at once, New, Preview with a wall up, either way through.
 *   7. A bar only brushed (under `BRUSHED`) is nobody's: Go, Back and Shuffle
 *      do what they would have done.
 *   8. A pull begun before the last Go had finished is walked after, not jumped to.
 *   9. Two projectors, Decks on and the front one dark: the bar is shut.
 */
import { readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// The solver's own modules name the GPU's constants as they load. There is no GPU here and nothing of it is used.
for (const k of ['GPUTextureUsage', 'GPUBufferUsage', 'GPUShaderStage', 'GPUMapMode']) globalThis[k] ??= new Proxy({}, { get: () => 0 });

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const reactShim = `
let slots = [], cursor = 0, effects = [];
export function __resetHookRender() { cursor = 0; }
export function __clearHooks() { for (const s of slots) if (s && s.off) s.off(); slots = []; cursor = 0; effects = []; }
export function __flushEffects() { const p = effects; effects = []; for (const e of p) e(); }
export function useRef(init) { const i = cursor++; if (!(i in slots)) slots[i] = { current: init }; return slots[i]; }
export function useCallback(fn) { cursor++; return fn; }
export function useEffect(fn, deps) {
  const i = cursor++; const prev = slots[i];
  if (!prev || !deps || deps.length !== prev.deps?.length || deps.some((d, k) => !Object.is(d, prev.deps[k]))) {
    const slot = { deps, off: null }; slots[i] = slot;
    effects.push(() => { if (prev && prev.off) prev.off(); const off = fn(); slot.off = typeof off === 'function' ? off : null; });
  }
}
export const useLayoutEffect = useEffect;
export function useMemo(fn) { cursor++; return fn(); }
export function useState(init) {
  const i = cursor++;
  if (!(i in slots)) { const slot = slots[i] = { v: typeof init === 'function' ? init() : init }; slot.set = (u) => { slot.v = typeof u === 'function' ? u(slot.v) : u; }; }
  return [slots[i].v, slots[i].set];
}
export function useSyncExternalStore(_sub, getSnap) { return getSnap(); }
`;

async function load(from, hand) {
  const out = join(tmpdir(), `handfade-${process.pid}-${hand ? 'this' : 'base'}.mjs`);
  await build({
    stdin: {
      contents: `
        export { __resetHookRender, __clearHooks, __flushEffects } from 'react';
        export { useLucky } from './src/app/useLucky.ts';
        export { useWallLook } from './src/app/useWallLook.ts';
        export { targetLook } from './src/lib/lookFade.ts';
        export { useLookFades } from './src/app/useLookFades.ts';
        export { makeEngineState } from './src/engine/state.ts';
        export { makeInbox } from './src/engine/inbox.ts';
        export { makePlate } from './src/engine/plate.ts';
        export { makeActs } from './src/engine/acts.ts';
        export { forgetPicks } from './src/lib/lookPick.ts';
        export { LaterWrites } from './src/lib/lookFade.ts';
        export { PIN_RANGE } from './src/lib/deskPins.ts';
        export { RowFades } from './src/lib/mixFade.ts';
        export { SettingRide } from './src/lib/ride.ts';
        export { beginFixedClock, endFixedClock, tickFixedClock, showNow } from './src/lib/showClock.ts';
        export { setShowSeed } from './src/lib/rng.ts';
        export { callOffGo, goWaitNow } from './src/lib/goWait.ts';
        export { SoftTakeover } from './src/lib/midi.ts';
        export { PRESETS, findPreset } from './src/presets.ts';
        export { DEFAULT_SETTINGS, DEFAULT_LIQUID_TYPES } from './src/types.ts';
        export { DEFAULT_OUTPUT } from './src/lib/outputConfig.ts';
        ${hand ? `
        export { makeStepHandFade } from './src/engine/frame/stepHandFade.ts';
        export { HANDOFF_KEEP } from './src/sim/stepping.ts';
        export * as store from './src/lib/handFadeStore.ts';` : ''}
      `,
      resolveDir: from, loader: 'ts',
    },
    bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
    define: { 'import.meta.env': '{}' },
    plugins: [{
      name: 'react-shim',
      setup(b) {
        b.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'react-shim' }));
        b.onLoad({ filter: /.*/, namespace: 'react-shim' }, () => ({ contents: reactShim, loader: 'js' }));
      },
    }],
  });
  const mod = await import(out);
  rmSync(out, { force: true });
  return mod;
}

let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const pct = (v) => `${(v * 100).toFixed(2)}%`;

const realSetTimeout = globalThis.setTimeout, realClearTimeout = globalThis.clearTimeout;

/** One desk and one plate, on `M`'s code. `direct`: the plate reads the fade past React, as in the app, or through the settings. */
function desk(M, { direct = true, fadeSeconds = 2, plates = 2, from = 'classic', room = {}, wall = false } = {}) {
  M.__clearHooks();
  M.endFixedClock();
  M.beginFixedClock(60);
  M.setShowSeed(7);
  M.forgetPicks(); // the app picks an opening look at random as it loads, and a mash will not pick that one again
  const timeouts = new Map();
  let tid = 1;
  globalThis.setTimeout = (fn, ms = 0) => { timeouts.set(tid, { fn, due: M.showNow() + Math.max(0, Number(ms) || 0) }); return tid++; };
  globalThis.clearTimeout = (id) => { timeouts.delete(id); };

  const s = { settings: { ...M.DEFAULT_SETTINGS, ...M.findPreset(from).settings, layerCount: plates, ...room }, pinned: from, cued: null, backLook: null, fading: 0, live: null, designing: false, rides: [], rowFading: {}, seeds: 0 };
  const settingsRef = { current: s.settings };
  const box = (v) => ({ current: v });
  const refs = { look: box(null), prev: box(null), seq: box(null), user: box([]), black: box(false), set: box({ name: 'Set', items: [] }) };
  const ride = new M.SettingRide();
  ride.readsFadeOverlay = direct;
  const rowFades = new M.RowFades(), laterWrites = new M.LaterWrites();
  const liquidTypes = M.DEFAULT_LIQUID_TYPES;
  const engine = M.makeEngineState();
  const inbox = M.makeInbox({
    settings: s.settings,
    desk: { selectedLiquid: liquidTypes[0], activeLayer: 0, activeTool: 'dropper', toolAmount: 1, isAutomated: false, isActive: true, output: M.DEFAULT_OUTPUT, soundBindings: [] },
    counts: { seeds: 0, clears: 0, drains: 0 },
  }, engine);
  const plate = M.makePlate(engine, inbox);
  const film = { startFilmCamera: async () => null, startFilmWindow: async () => null, stopFilm() {}, pourVideo() {}, stopPourVideo() {}, loadFilmUrl() {} };
  const acts = M.makeActs(engine, inbox, plate, { emit() {}, film });

  // Every word the app says to the plate, in order.
  const words = [];
  const told = new Proxy(acts, {
    get: (t, k) => (typeof t[k] === 'function' ? (...a) => { words.push([k, JSON.stringify(a)]); return t[k](...a); } : t[k]),
  });

  /*
    The dishes: how much of each look's dye is in each, in plates' worth. A
    plate starts full of the look playing. `bodies` is what the phase and the
    liquids were last laid for.
  */
  const dishes = Array.from({ length: plates }, () => ({ dye: { [from]: 1 }, cleared: 0, pours: 0 }));
  const bodies = [];
  let laying = null;
  const fluids = dishes.map((d) => ({
    thinDye(k) { for (const id in d.dye) d.dye[id] *= k; },
    captureSeed(lay) { lay(); return [laying]; },
    seedPreset(id, _n, dyes) { laying = id; return dyes ? dyes.slice() : [1, 4, 7]; },
    addSeedShare(seed, k) { d.dye[seed[0]] = (d.dye[seed[0]] ?? 0) + k; },
    clearChemistry() { d.cleared++; }, autoInject() { d.pours++; }, addTemp() {}, addDensity() {},
    addDye() {}, addVelocity() {}, markDirty() {},
    liquid: { clear() {}, headroom: () => 0 },
  }));
  const stepRefs = new Proxy({
    ...engine, isActiveRef: box(true), fluidsRef: box(fluids), drainFrameRef: box(0), noise2D: () => 0,
    layPhaseRef: box((id, amount) => { bodies.push([id, amount]); }), layAreaLiquids() {}, pourIntoArea(f) { f.autoInject(); },
  }, { get: (t, k) => { if (!(k in t)) throw new Error(`the hand's step reads ${String(k)}, which this harness does not give it`); return t[k]; } });
  const dyeStep = M.makeStepHandFade ? M.makeStepHandFade(stepRefs) : () => {};

  const upd = (c, u) => (typeof u === 'function' ? u(c) : u);
  const into = (key) => (u) => { s[key] = upd(s[key], u); };
  const setSettings = (u) => {
    s.settings = upd(s.settings, u);
    settingsRef.current = s.settings;
    inbox.settingsPropRef.current = s.settings; inbox.settingsRef.current = s.settings;
  };
  const adoptPreset = (id) => { s.pinned = id; told.adoptPreset(id); };
  const lookPhase = (x) => ({ phaseAmount: x.phaseAmount ?? 0, phaseScale: x.phaseScale ?? 1 });
  let fades, lucky, wallLook;
  const visualizerRef = box(told);
  const render = () => {
    M.__resetHookRender();
    ride.observe(s.settings); // as `App()` does at the top of a render: a finished overlay goes here
    fades = M.useLookFades({
      lookFadeRef: refs.look, lookTakesLevels() {}, flushRide() {}, evolveLetsGo() {}, ride, settingsRef, setSettings,
      setFading: into('fading'), rowFades, laterWrites, setLiveItemId: into('live'), setRideKeys: into('rides'), setCued: into('cued'),
      sequencerRef: refs.seq, previousLook: refs.prev, pinnedPresetId: s.pinned, adoptPreset, visualizerRef, lookPhase, cued: s.cued,
      fadeSeconds, userPresetsRef: refs.user, backLook: s.backLook, setBackLook: into('backLook'), setRowFading: into('rowFading'),
      blackoutRef: refs.black, setListRef: refs.set,
    });
    lucky = M.useLucky({
      settings: s.settings, liquidTypes, previousLook: refs.prev, pinnedPresetId: s.pinned, settingsRef, lookTakesLevels() {}, setSettings,
      setPinnedPresetId: into('pinned'), visualizerRef, setSeedCount: into('seeds'), fadeSettingsTo: fades.fadeSettingsTo,
      fadeSeconds, backFollowsFront: fades.backFollowsFront,
    });
    /*
      The wall and Preview (`useWallLook`), for the checks that ask. Both
      engines are the one stand-in plate: what is asked is what settings the
      wall is drawn with, which is this hook's and not an engine's.
    */
    if (wall) wallLook = M.useWallLook({
      isCasting: true, mirrorCount: 1, designing: s.designing, musicIntel: { overrides: null }, ride, wallRef: visualizerRef, visualizerRef, settingsRef,
      pinnedPresetId: s.pinned, activePresetId: s.pinned, presetSeq: 0, seedCount: 0, clearTrigger: 0, drainTrigger: 0, spinFlick: undefined, backLook: s.backLook, docId: null,
      setSeedCount() {}, setClearTrigger() {}, setDrainTrigger() {}, setSpinFlick() {}, setSettings, setPinnedPresetId: into('pinned'), setPresetSeq() {}, setBackLook: into('backLook'),
      setDocId() {}, setDocDirty() {}, adoptPreset, stageRef: box(null), paletteLock: null, lookPhase, markUrlRef: box(null), fadeSeconds, setToast() {}, startCast: async () => {},
      effectiveSettings: s.settings, deskLayout: {}, blackoutGainRef: box(1),
    });
    M.__flushEffects();
  };
  render();

  /** What the plate is drawn with now: the settings, or the fade laid over them. */
  const drawn = () => (direct && ride.fadeOverlay ? ride.fadeOverlay : s.settings);
  const d = {
    s, refs, ride, engine, words, dishes, bodies, drawn, render, acts: told, laterWrites, setSettings,
    get fades() { return fades; }, get lucky() { return lucky; },
    /** What the wall is drawn with. */
    onWall: () => wallLook.ridePlate.wall(wallLook.wallSettings), get walled() { return wallLook.walled; },
    /** A look laid at once, as App's `applyPreset` lays one (the library, the remote, a MIDI pad), in its order. */
    lay(id) {
      const look = M.findPreset(id).settings;
      setSettings((x) => M.targetLook(x, look)); s.pinned = id;
      told.applyPreset(id, undefined, lookPhase(M.targetLook(settingsRef.current, look)));
      fades.stackOnLay(id, look);
    },
    arm(id, extra = {}) { const p = M.findPreset(id); s.cued = { id, name: p.name, settings: p.settings, ...extra }; render(); },
    /** `ms` on, a frame at a time; `each` is called after every frame. */
    run(ms, each) {
      const end = M.showNow() + ms;
      while (M.showNow() < end) {
        M.tickFixedClock();
        for (const [id, t] of [...timeouts]) if (t.due <= M.showNow()) { timeouts.delete(id); t.fn(); }
        dyeStep();
        each?.();
      }
      render();
    },
  };
  return d;
}

const M = await load(root, true);
const BASE = process.env.HANDFADE_BASE ? await load(process.env.HANDFADE_BASE, false) : null;
// Only once both are loaded: a pour looks for a check's hook on the window, and a module that finds one as it loads takes this for a page.
globalThis.window ??= {};
const { store, PRESETS, PIN_RANGE, HANDOFF_KEEP } = M;
const DIAL = Object.keys(M.DEFAULT_SETTINGS).filter((k) => typeof M.DEFAULT_SETTINGS[k] === 'number' && !PIN_RANGE.get(k)?.step
  && !['kaleidoscope', 'stockType', 'turingInk', 'layerCount', 'simResolution'].includes(k));
const off = (a, b, keys = Object.keys(a)) => keys.filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
const at = () => store.handFadeNow()?.at ?? null;
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const share = (dish, id) => (dish.dye[id] ?? 0) / sum(dish.dye);

/** The presses of an ordinary night, none of them on the bar. Every frame's settings and every word to the plate. */
function night(mod, direct) {
  const d = desk(mod, { direct });
  const frames = [];
  const each = () => frames.push(JSON.stringify([d.drawn(), d.s.settings, d.s.fading, d.s.pinned, d.s.live, d.s.cued?.id ?? null, d.s.backLook]));
  const play = (ms) => d.run(ms, each);
  const ids = mod.PRESETS.map((p) => p.id);
  d.arm(ids[3], { item: 'row-1' }); play(200); d.fades.goLook(); d.render(); play(2300);
  d.arm(ids[9], { item: 'row-2', fade: 1 }); play(100); d.fades.goLook(); d.render(); play(400);
  d.fades.goLookNow(ids[14]); d.render(); play(2300);
  d.fades.revertLook(); d.render(); play(900);
  d.arm('stack-ferro-garden'); d.fades.goLook(0); d.render(); play(500);
  d.fades.goLookNow(ids[20]); d.render(); play(2500);
  d.fades.backLookNow(ids[5]); d.render(); play(1000);
  d.arm(ids[30]); d.fades.goLook(3); d.render(); play(1200);
  d.lucky.roll('mash').run(); d.render(); play(2300);
  d.setSettings({ ...d.s.settings, goOn: 'bar' }); d.render();
  d.arm(ids[40]); d.fades.goLook(); d.render(); play(300); d.fades.revertLook(); d.render(); play(300);
  d.lucky.roll().run(); d.render(); play(2300);
  return { frames, words: d.words.map((w) => w.join(' ')) };
}

console.log('\n— Nobody touches the bar —');
for (const direct of [true, false]) {
  const way = direct ? 'past React' : 'through the settings';
  const mine = night(M, direct);
  const said = mine.words.filter((w) => w.startsWith('handBlend')).length;
  check(`a night of Gos, Backs, stacks and rolls never speaks to the plate of a hand (${way})`, said === 0 && store.handFadeNow() === null && mine.words.length > 10,
    `${said} of ${mine.words.length} words, ${mine.frames.length} frames`);
  if (BASE) {
    const base = night(BASE, direct);
    const f = mine.frames.filter((x, i) => x !== base.frames[i]).length, w = mine.words.filter((x, i) => x !== base.words[i]).length;
    check(`and is the same night as without the bar (${way})`, f === 0 && w === 0 && mine.frames.length === base.frames.length && mine.words.length === base.words.length,
      `${f} of ${base.frames.length} frames differ, ${w} of ${base.words.length} words`);
  }
}
{
  const d = desk(M);
  check('with nothing armed the bar does not move', store.moveHand(0.5) === false && store.handFadeNow() === null);
  d.arm(PRESETS[3].id);
  check('a look armed is the one it offers', store.handArmedNow() === PRESETS[3].name);
  d.arm(PRESETS[3].id, { sequence: 'x' });
  check('a stage sequence has no halfway and is not offered', store.handArmedNow() === null && store.moveHand(0.5) === false);
}

/** The most the plate moved in one tick of the app's clock, as a share of the travel, by the bar and by the settings themselves. */
function jumps(d, fromS, toS) {
  const keys = DIAL.filter((k) => Math.abs(toS[k] - fromS[k]) > 1e-6 && k !== 'phaseAmount');
  let was = at() ?? 0, wasS = { ...d.drawn() }, bar = 0, dial = 0;
  return {
    each: () => {
      const a = at() ?? was, now = d.drawn();
      bar = Math.max(bar, Math.abs(a - was)); was = a;
      for (const k of keys) dial = Math.max(dial, Math.abs((now[k] - wasS[k]) / (toS[k] - fromS[k])));
      wasS = { ...now };
    },
    read: () => ({ bar, dial, keys: keys.length }),
  };
}

// The built-in look that moves the most dials from Classic, so the most is at stake.
const A = 'classic', fromA = { ...M.DEFAULT_SETTINGS, ...M.findPreset(A).settings };
const dialsMoved = (p) => DIAL.filter((k) => p.settings[k] !== undefined && p.settings[k] !== fromA[k]).length;
const B = PRESETS.filter((p) => p.id !== A && !p.id.startsWith('stack')).reduce((a, p) => (dialsMoved(p) > dialsMoved(a) ? p : a)).id;
console.log(`\n— Taking over (${A} to ${B}) —`);
{
  // A Go is part way; the operator's fader comes up from the bottom, picks it up, and rests where it picked it up.
  const worst = { bar: 0, dial: 0 };
  let picked = 0, keys = 0, early = 0;
  for (let start = 0.06; start < 0.95; start += 0.11) for (const offBy of [-0.025, -0.01, 0.012, 0.025, 'thrown']) {
    const d = desk(M);
    const before = { ...d.s.settings };
    const target = { ...before, ...M.findPreset(B).settings };
    const fader = new M.SoftTakeover();
    store.handFromFader('f', 0, fader); // it is standing at the bottom
    d.arm(B);
    store.moveHand(start); d.run(1500);
    const stood = at();
    // Short of it, it does nothing.
    const far = start * 0.4;
    if (store.handFromFader('f', far, fader) || at() !== stood) early++;
    const j = jumps(d, before, target);
    // Thrown: heard once short of the plate (`far`, above) and next well past it.
    const v = Math.round((offBy === 'thrown' ? Math.min(0.98, start + 0.4) : start + offBy) * 127) / 127;
    {
      if (store.handFromFader('f', v, fader)) picked++;
      d.run(offBy === 'thrown' ? 2200 : 600, j.each);
      const r = j.read(); keys = r.keys;
      worst.bar = Math.max(worst.bar, r.bar); worst.dial = Math.max(worst.dial, r.dial);
      if (Math.abs(at() - v) > 0.002) early++;
    }
    store.moveHand(0); d.run(900);
  }
  check('a fader picks the bar up where it is, with no step over 2% of the travel', picked > 20 && worst.bar <= 0.02 && worst.dial <= 0.02 && early === 0,
    `${picked} takeovers, from up to 3% away and thrown right across it; worst step ${pct(worst.bar)} of the bar, ${pct(worst.dial)} of any of ${keys} dials`);

  // A Go finishing the fade, grabbed.
  const d = desk(M), before = { ...d.s.settings }, target = { ...before, ...M.findPreset(B).settings };
  const fader = new M.SoftTakeover();
  store.handFromFader('g', 0, fader);
  d.arm(B); store.moveHand(0.2); d.run(800); d.fades.goLook(4); d.render(); d.run(1200);
  const stood = at();
  store.handFromFader('g', stood + 0.2, fader);
  const j = jumps(d, before, target);
  store.handFromFader('g', stood - 0.02, fader); d.run(600, j.each);
  const r = j.read();
  check('a fader that grabs it from a running Go stops it there, as gently', Math.abs(at() - (stood - 0.02)) < 0.003 && !store.handFadeNow().auto && r.bar <= 0.02 && r.dial <= 0.021,
    `grabbed at ${pct(stood)}, rests at ${pct(at())}, worst step ${pct(r.bar)}`);
}
{
  // A fader left half way by the song before, touched with a look armed.
  const d = desk(M), fader = new M.SoftTakeover();
  d.arm(B);
  const got = store.handFromFader('h', 0.5, fader);
  d.run(200);
  check('a fader standing half way brings nothing in when it is touched', got === false && store.handFadeNow() === null);
  for (const v of [0.4, 0.3, 0.2, 0.1, 0.02, 0]) store.handFromFader('h', v, fader);
  check('nor on its way to the bottom', store.handFadeNow() === null);
  for (let v = 1; v <= 127; v += 3) { store.handFromFader('h', v / 127, fader); d.run(16); }
  store.handFromFader('h', 1, fader); d.run(1200);
  check('from the bottom it brings the look all the way in', d.s.pinned === B && store.handFadeNow() === null && store.handForLed() === 1, `pinned ${d.s.pinned}, the light at ${store.handForLed()}`);
  d.arm(A);
  for (let v = 126; v >= 64; v -= 2) { store.handFromFader('h', v / 127, fader); d.run(16); }
  d.run(600);
  const half = at();
  for (let v = 62; v >= 0; v -= 2) { store.handFromFader('h', v / 127, fader); d.run(16); }
  d.run(1200);
  check('and the next look in on its way back down', Math.abs(half - 0.5) < 0.02 && d.s.pinned === A && store.handFadeNow() === null, `half way at ${pct(half)}, then ${d.s.pinned}`);
}

console.log('\n— Out and back —');
for (const direct of [true, false]) for (const top of [0.08, 0.45, 0.6, 0.97]) {
  const d = desk(M, { direct });
  d.engine.harmonyRef.current = [2, 5, 8];
  const before = { ...d.s.settings };
  const engineWas = () => JSON.stringify([d.engine.livePresetRef.current, d.engine.harmonyRef.current, d.engine.injectStyleRef.current, d.engine.plateLiquidsRef.current, d.engine.presetContractRef.current]);
  const was = engineWas();
  d.arm(B, { item: 'row-9' });
  store.moveHand(top); d.run(1800);
  const inB = share(d.dishes[0], B), full = sum(d.dishes[0].dye), moved = off(before, d.drawn()).length;
  store.moveHand(0); d.run(1800);
  const gone = off(before, d.s.settings), dye = d.dishes[0].dye;
  const ok = gone.length === 0 && off(before, d.drawn()).length === 0 && engineWas() === was && d.s.cued?.id === B && d.s.live === null && d.s.pinned === A
    && d.s.fading === 0 && d.engine.handFadeRef.current === null && share(d.dishes[0], A) >= 1 - HANDOFF_KEEP - 1e-6 && Math.abs(sum(dye) - 1) < 1e-6 && Math.abs(full - 1) < 1e-6
    && (top > 0.1 || share(d.dishes[0], B) === 0);
  check(`out to ${pct(top)} and back leaves the old look whole (${direct ? 'past React' : 'through the settings'})`, ok && moved > 5,
    `${moved} settings moved, ${gone.length} left off${gone.length ? ` (${gone.slice(0, 4)})` : ''}; the dish held ${pct(inB)} new dye at the top and ${pct(share(d.dishes[0], B))} after, ${full.toFixed(3)} then ${sum(dye).toFixed(3)} plates' worth; still armed ${d.s.cued?.id === B}`);
}

console.log('\n— Resting on the middle —');
{
  const d = desk(M, { plates: 1 });
  const C = PRESETS.find((p) => (p.settings.layerCount ?? 1) !== 1 && !p.id.startsWith('stack'))?.id ?? B;
  d.arm(C);
  store.moveHand(0.5); d.run(1000);
  let flips = 0, layers = d.drawn().layerCount;
  const words = d.words.length;
  const side = () => d.engine.handFadeRef.current.side;
  let was = side();
  // A hand that trembles by a MIDI step and a half either side of the middle, for ten seconds.
  for (let i = 0; i < 100; i++) {
    store.moveHand(0.5 + (i % 2 ? 1 : -1) * 1.5 / 127);
    d.run(100, () => { if (side() !== was) { flips++; was = side(); } if (d.drawn().layerCount !== layers) { flips++; layers = d.drawn().layerCount; } });
  }
  const cleared = d.dishes[0].cleared;
  check('a trembling hand on the middle changes nothing over', flips === 0 && cleared <= 1, `${flips} changes of side or plate count in ten seconds, the liquids cleared ${cleared} times, ${d.words.length - words} words to the plate`);
  store.moveHand(0.56); d.run(600);
  const up = side(), lc = d.drawn().layerCount;
  store.moveHand(0.44); d.run(600);
  check('past it the new look has what cannot be halfway, and behind it the old one', up === 1 && side() === 0 && lc === (M.findPreset(C).settings.layerCount ?? 1) && d.drawn().layerCount === 1, `${C}: ${lc} plates past the middle, ${d.drawn().layerCount} before it`);
  store.moveHand(0.5); d.run(600);
  const quiet = d.words.length;
  const ref = d.drawn(); d.run(3000);
  check('a hand at rest writes nothing', d.words.length === quiet && d.drawn() === ref, `${d.words.length - quiet} words in three seconds`);
}

console.log('\n— Go and Back finish it —');
for (const direct of [true, false]) {
  const d = desk(M, { direct });
  const before = { ...d.s.settings };
  d.arm(B, { item: 'row-4', rides: ['speed'] });
  store.moveHand(0.4); d.run(900);
  const from = at();
  d.fades.goLook(2); d.render();
  let low = 1, ticks = 0, done = null; const t0 = M.showNow(); let last = from;
  d.run(2400, () => { const a = at(); if (a === null) { done ??= M.showNow() - t0; return; } if (a < last - 1e-9) low = 0; if (a !== last) ticks++; last = a; });
  const clean = desk(M, { direct }); clean.arm(B, { item: 'row-4' }); clean.fades.goLook(0); clean.render(); clean.run(300);
  const landed = { ...d.s.settings };
  desk(M);
  check(`Go takes it from the hand to the top in what is left of the fade (${direct ? 'past React' : 'through the settings'})`, low === 1 && Math.abs(done - 2000 * (1 - from)) < 70 && d.s.pinned === B && d.s.live === 'row-4' && d.s.cued === null,
    `from ${pct(from)}, ${Math.round(done)} ms of a 2000 ms fade, ${ticks} ticks, never backwards`);
  const diff = off(clean.s.settings, landed);
  check('and lands where a Go would have', diff.length === 0 && d.refs.prev.current?.id === A && off(before, d.refs.prev.current.settings).length === 0, diff.length ? diff.slice(0, 5).join(', ') : `${Object.keys(landed).length} settings the same; Back is to ${d.refs.prev.current?.id}`);
}
{
  const d = desk(M);
  const before = { ...d.s.settings };
  d.arm(B); store.moveHand(0.7); d.run(1200);
  d.fades.revertLook(); d.render(); d.run(2600);
  check('Back takes it to the bottom, and the look is still armed', off(before, d.s.settings).length === 0 && d.s.pinned === A && d.s.cued?.id === B && store.handFadeNow() === null);
  store.moveHand(1); d.run(1500);
  const landed = d.s.pinned;
  d.fades.revertLook(); d.render(); d.run(2600);
  check('brought all the way in by hand, Back is to the look before', landed === B && d.s.pinned === A && off(before, d.s.settings).length === 0, `${landed}, then ${d.s.pinned}; ${off(before, d.s.settings).length} settings off`);
}
{
  const d = desk(M);
  d.arm(B); store.moveHand(1); d.run(2200);
  const dish = d.dishes[0];
  check('at the top the dish is the new look\'s, and the plate has let go', share(dish, B) >= 1 - HANDOFF_KEEP - 1e-6 && Math.abs(sum(dish.dye) - 1) < 1e-6 && d.engine.handFadeRef.current === null && d.engine.livePresetRef.current === B,
    `${pct(share(dish, B))} new dye, ${d.dishes.reduce((n, x) => n + x.pours, 0)} pours`);
}

console.log('\n— Something else takes the plate —');
{
  const others = {
    'a Go to another look': (d) => d.fades.goLookNow(PRESETS[20].id),
    Randomise: (d) => d.lucky.roll().run(),
    'a mash-up': (d) => d.lucky.roll('mash').run(),
    'the other side\'s call-off (Undo, a song, Shuffle)': () => M.callOffGo(),
  };
  for (const [name, act] of Object.entries(others)) for (const direct of [true, false]) {
    const d = desk(M, { direct });
    d.arm(B); store.moveHand(0.6); d.run(1000);
    const stood = { ...d.drawn() };
    act(d);
    const now = { ...d.drawn() };
    d.render();
    const keys = DIAL.filter((k) => Math.abs(now[k] - stood[k]) > 1e-3 * Math.max(1, Math.abs(stood[k])));
    const gone = store.handFadeNow() === null && d.engine.handFadeRef.current === null;
    d.run(2600);
    const held = { ...d.s.settings };
    d.run(1000);
    check(`${name} starts from where the hand had it, and the bar is gone (${direct ? 'past React' : 'through the settings'})`, gone && keys.length === 0 && off(held, d.s.settings).length === 0 && off(d.drawn(), d.s.settings).length === 0 && d.s.fading === 0,
      keys.length ? `jumped: ${keys.slice(0, 5)}` : `no dial moved at the press; settled ${d.s.pinned}`);
  }
}
{
  // A Go waiting for the bar, and a hand on the bar: the hand has it.
  const d = desk(M);
  d.setSettings({ ...d.s.settings, goOn: 'bars16' }); d.render();
  d.arm(B); d.fades.goLook(); d.render(); d.run(200);
  const waited = M.goWaitNow() !== null;
  store.moveHand(0.3); d.run(600);
  check('a hand takes a look that was waiting for the bar', waited && M.goWaitNow() === null && Math.abs(at() - 0.3) < 0.01, `waiting ${waited}, then ${pct(at() ?? 0)} in`);
  store.moveHand(0); d.run(800);
}
{
  // A dial turned by hand while the bar stands half way keeps what it was given.
  const d = desk(M);
  const k = DIAL.find((x) => M.findPreset(B).settings[x] !== undefined && M.findPreset(B).settings[x] !== d.s.settings[x]);
  d.arm(B); store.moveHand(0.5); d.run(900);
  d.laterWrites.mark([k], M.showNow()); d.setSettings((s) => ({ ...s, [k]: 0.123 })); d.run(600);
  const mid = d.drawn()[k];
  store.moveHand(1); d.run(1500);
  check('a dial turned while it stands half way stays where it was put', mid === 0.123 && d.s.settings[k] === 0.123, `${k}: ${mid} half way, ${d.s.settings[k]} at the top`);
}

for (const direct of [true, false]) {
  const d = desk(M, { direct });
  d.arm(B); store.moveHand(0.6); d.run(1000);
  d.lay(PRESETS[20].id);
  const first = { ...d.drawn() };
  d.render(); d.run(600);
  const clean = desk(M, { direct }); clean.lay(PRESETS[20].id); clean.render(); clean.run(600);
  const want = { ...clean.s.settings }, over = off(want, d.s.settings), flash = off(want, first);
  check(`a look laid at once is that look and none of the one in the hand (${direct ? 'past React' : 'through the settings'})`,
    over.length === 0 && flash.length === 0 && off(want, d.drawn()).length === 0 && store.handFadeNow() === null && d.engine.handFadeRef.current === null && d.s.fading === 0,
    `${over.length} of ${Object.keys(want).length} settings off, ${flash.length} in the first frame`);
}
{
  const d = desk(M);
  d.arm(B); store.moveHand(0.6); d.run(1000);
  // App's `newLook`: the call-off, and then the empty plate's settings.
  M.callOffGo(); d.setSettings({ ...M.DEFAULT_SETTINGS }); d.render(); d.run(600);
  const app = readFileSync(join(root, 'src/App.tsx'), 'utf8');
  check('New empties the plate under a parked bar', off(M.DEFAULT_SETTINGS, d.s.settings).length === 0 && off(M.DEFAULT_SETTINGS, d.drawn()).length === 0 && store.handFadeNow() === null
    && /const newLook = \(\) => \{\s*callOffGo\(\);/.test(app), `${off(M.DEFAULT_SETTINGS, d.s.settings).length} settings off`);
  const shutTo = app.match(/lookFadeRef\.current && !handFadeNow\(\)|!lookFadeRef\.current \|\| handFadeNow\(\)/g) ?? [];
  d.arm(B); store.moveHand(0.3); d.run(800);
  d.laterWrites.mark(['phaseAmount'], M.showNow()); d.setSettings((x) => ({ ...x, phaseAmount: 0.6 })); d.run(300);
  check('ferrofluid poured while the bar is parked is turned up and shows', shutTo.length === 2 && d.drawn().phaseAmount === 0.6, `${shutTo.length} of App's 2 doors open to it, Ferrofluid at ${d.drawn().phaseAmount}`);
  store.moveHand(0); d.run(800);
}
{
  // Into Preview with the bar half way on the wall's look, and out of it with the bar half way on the copy's.
  const d = desk(M, { wall: true });
  const moved = (a, b) => DIAL.filter((k) => Math.abs((a[k] ?? 0) - (b[k] ?? 0)) > 1e-3 * Math.max(1, Math.abs(a[k] ?? 0)));
  const pass = (on) => {
    const was = { ...d.onWall() }, seen = new Set();
    d.s.designing = on;
    for (let i = 0; i < 4; i++) { d.render(); for (const k of moved(was, d.onWall())) seen.add(k); }
    d.run(500); for (const k of moved(was, d.onWall())) seen.add(k);
    return seen.size;
  };
  d.arm(B); store.moveHand(0.55); d.run(1000);
  const half = moved(d.s.settings, d.onWall()).length;
  const going = pass(true), inside = d.walled, free = store.handFadeNow() === null;
  d.arm(PRESETS[20].id); store.moveHand(0.6); d.run(1000);
  const held = store.handFadeNow() !== null;
  const coming = pass(false);
  check('into Preview and out again with the bar part way, the wall does not move', half > 5 && inside && free && held && going === 0 && coming === 0 && !d.walled && store.handFadeNow() === null,
    `${half} dials part way; ${going} moved going in, ${coming} coming out`);
}

console.log('\n— A brush of the bar —');
{
  const C = PRESETS[20].id, STEP = 3 / 127;
  const d = desk(M);
  d.arm(B); store.moveHand(STEP); d.run(600);
  const free = store.handFadeNow() !== null && !store.handHolds() && store.useHandFadeName() === null;
  d.arm(C); d.fades.goLook(); d.render(); d.run(2600);
  const clean = desk(M); clean.arm(C); clean.fades.goLook(); clean.render(); clean.run(2600);
  check('Go sends the look that is armed, and not the one the bar was brushed for', free && d.s.pinned === C && store.handFadeNow() === null && off(clean.s.settings, d.s.settings).length === 0 && d.refs.prev.current?.id === A,
    `${d.s.pinned}; ${off(clean.s.settings, d.s.settings).length} settings off a plain Go's`);
}
{
  const C = PRESETS[20].id, d = desk(M), before = { ...d.s.settings };
  d.fades.goLookNow(C); d.render(); d.run(2600);
  d.arm(B); store.moveHand(0.02); d.run(600);
  d.fades.revertLook(); d.render(); d.run(2600);
  check('one Back is a Back, brushed or not', d.s.pinned === A && off(before, d.s.settings).length === 0 && store.handFadeNow() === null, `${C}, then ${d.s.pinned}; ${off(before, d.s.settings).length} settings off`);
}
{
  const C = PRESETS[20].id, d = desk(M);
  d.arm(B); store.moveHand(0.03); d.run(600);
  d.arm(C); d.run(300);
  const gone = store.handFadeNow() === null;
  store.moveHand(1); d.run(2200);
  check('another look armed after a brush is the one the bar brings in', gone && d.s.pinned === C, `pinned ${d.s.pinned}`);
}
{
  const d = desk(M);
  d.setSettings({ ...d.s.settings, goOn: 'bars16' }); d.render();
  d.arm(B); d.fades.goLook(); d.render(); d.run(100);
  store.moveHand(0.02); d.run(100);
  const waits = M.goWaitNow() !== null;
  d.run(3000);
  check('a brush does not call off a Go that is waiting for the music', waits && d.s.pinned === B && store.handFadeNow() === null, `still waiting ${waits}, then ${d.s.pinned}`);
}

console.log('\n— A pull begun too early —');
{
  const C = PRESETS[20].id;
  // Half a second of a Go is left, and the hand is already moving: 0.4 of the travel, a fiftieth every 50 ms.
  const early = (push) => {
    const d = desk(M);
    push(0);
    d.fades.goLookNow(C); d.render(); d.run(1500);
    d.arm(B);
    let j = null, refused = 0;
    for (let v = 0.02; v <= 0.401; v += 0.02) {
      push(v);
      if (!j && at() !== null) { d.render(); j = jumps(d, { ...d.s.settings }, M.targetLook(d.s.settings, M.findPreset(B).settings)); }
      if (!j) refused++;
      d.run(50, j?.each);
    }
    d.run(1200, j?.each);
    return { d, refused, r: j?.read() };
  };
  const finger = early((v) => store.moveHand(v)), was = at() ?? 0;
  check('a finger moving before the last Go has finished is walked after, with no step over 2%', finger.refused > 3 && finger.d.s.pinned === C && Math.abs(was - 0.4) < 0.005 && finger.r.bar <= 0.02 && finger.r.dial <= 0.02,
    `${finger.refused} moves refused, then at ${pct(was)}; worst step ${pct(finger.r?.bar ?? 1)} of the bar, ${pct(finger.r?.dial ?? 1)} of a dial`);
  store.moveHand(0); finger.d.run(800);
  // A fader has the pickup's own answer: it is out until it has been back to an end, and then it has the bar.
  const fader = new M.SoftTakeover(), { d } = early((v) => store.handFromFader('e', v, fader)), out = store.handFadeNow() === null;
  for (const v of [0.3, 0.2, 0.1, 0]) store.handFromFader('e', v, fader);
  for (let v = 0.02; v <= 0.301; v += 0.02) { store.handFromFader('e', v, fader); d.run(50); }
  d.run(600);
  check('a fader moving before then stays out of it until it has been back to the end', out && Math.abs((at() ?? 0) - 0.3) < 0.01, `nothing came in, then ${pct(at() ?? 0)} from the end`);
}

console.log('\n— Two projectors —');
{
  const two = { projDeck: 1, twoProjectors: 1, backBlend: 'light', lampGround: 0.5 };
  const at2 = (projCross) => { const d = desk(M, { room: { ...two, projCross } }); d.arm(B); return { went: store.moveHand(0.4), why: store.handShutNow(), d }; };
  const lit = at2(0); lit.d.run(300);
  const dark = at2(1);
  dark.d.fades.goLook(); dark.d.render(); dark.d.run(2600);
  check('with Decks on and the front plate dark the bar is shut and says why, and Go still works', lit.went && lit.why === null && !dark.went && !!dark.why && dark.d.s.pinned === B && dark.d.s.settings.projCross < 0.02,
    `lit: ${lit.went}; dark: ${dark.went}, "${dark.why}", then a Go to ${dark.d.s.pinned} with the crossfade at ${dark.d.s.settings.projCross}`);
}

console.log('\n— A look stacked on another —');
{
  const d = desk(M);
  d.arm('stack-ferro-garden'); store.moveHand(0.4); d.run(900);
  const before = d.s.backLook;
  store.moveHand(0.7); d.run(900);
  const past = d.s.backLook?.id;
  store.moveHand(0.2); d.run(2600);
  const back = d.s.backLook;
  store.moveHand(1); d.run(2600);
  check('its back look comes past the middle, goes behind it, and is there at the top', before === null && !!past && (back === null || back.leaving === true) && d.s.backLook?.id === past,
    `${before} at 40%, ${past} at 70%, ${back?.id ?? null} at 20%, ${d.s.backLook?.id} at the top`);
  d.fades.goLookNow(B); d.render(); d.run(2600);
  check('and a later Go lets it go, as after any stacked Go', d.s.backLook === null, `back look ${d.s.backLook?.id ?? null}`);
}

M.endFixedClock();
globalThis.setTimeout = realSetTimeout; globalThis.clearTimeout = realClearTimeout;
console.log(failed ? `\n ${failed} failed` : '\n all ok');
process.exit(failed ? 1 : 0);
