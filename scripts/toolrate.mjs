#!/usr/bin/env node
/**
 * Do the tools in the hand, Evolve and the music's air lay as much a second
 * at 120 steps a second as at sixty?
 *
 *   npm run toolrate        (node only: the real step parts on a counting plate)
 *
 * PLAN 46e-7. The frame loop's tools were written against sixty steps a
 * second and laid a fixed amount a step: the Spray's dozen drops and the
 * Splatter's five, the Streak's brush and the Pour's throw along the hand,
 * the held dropper's drop every tenth step, the gesture readout every fourth;
 * and Evolve rolled its dice (a drop or a breath, a thinning, a stroke) a
 * step and moved its stroke 1.6 cells a step, and the music's air a step. A
 * 120 Hz screen steps at 120 (46e-4), so every one of them came twice as
 * often a second. This drives the real parts, `makeStepHands` and
 * `makeStepEvolve` (src/engine/frame/), step by step for whole seconds at 60
 * and at 120 on a plate that only counts what it is handed (the colour, the
 * heat, the push, the drops and the liquid poured), off a thin gap and on
 * one, with no bottle and with one, and holds each count a second at 120 to
 * sixty's within 5 %. And the rest: the dish's roll for a music drop's air
 * (`musicAirRolls`, and that stepDish.ts rolls it with the step's seconds),
 * the dropper's clock (`everyDue`), the chemistry's and Evolve's Speed
 * (`speedShare`, `chemDtOf`, on the real solver), the finger's stir through
 * the real `fingerDrag`, and the old plate's Turbulence push (`perSecond`).
 *
 * A check-skeptic pass on the first version found five ways it passed blind
 * (a stand-in that handed the dropper a function for its height and laid no
 * colour, the stir read off `LiquidPhase` and not the finger, the air rolled
 * on a die of its own, no bottle, a `dt` at its ceiling). The plate now
 * throws on anything it does not hold, and each line was seen red with the
 * change it measures taken back.
 *
 * The plate is a stand-in, not the solver: what is measured is what the
 * frame loop hands the plate a second, which is what 46e-7 owed. Run against
 * main before 46e-7 the tool lines read 120/60 about 2 (each tool's own
 * number is printed), and the sixty column is the same on both builds.
 */
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';

const checks = [];
const check = (n, ok, d = '') => { checks.push(!!ok); console.log(` ${ok ? 'ok  ' : 'FAIL'} ${n}${d ? ' — ' + d : ''}`); };

// The bottles' test hook reads `window` (sim/tools.ts, doseLiquid). And the show's seed: every run below starts the dice again from it (setShowSeed), so a run is the same run every time and 60 and 120 start from the same draws.
globalThis.window = { location: { search: '?seed=467' } };
globalThis.GPUTextureUsage = { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage = { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode = { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage = { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
const out = 'node_modules/.cache/toolrate.mjs';
await build({
  stdin: {
    contents: [
      "export { makeStepHands } from './src/engine/frame/stepHands';",
      "export { makeStepEvolve } from './src/engine/frame/stepEvolve';",
      "export * as stepping from './src/sim/stepping';",
      "export { FluidSimulation } from './src/sim/fluidSimulation';",
      "export { LiquidPhase } from './src/lib/liquidPhase';",
      "export { PRESETS } from './src/presets';",
      "export { DEFAULT_SETTINGS } from './src/types';",
      "export { GRID_SIZE } from './src/sim/constants';",
      "export { freshLaid } from './src/sim/tools';",
      "export { stream, setShowSeed } from './src/lib/rng';",
      "export { musicAirRolls } from './src/sim/musicAir';",
      "export { DEFAULT_LIQUID_TYPES } from './src/bottles';",
      "export { makeDropQueue } from './src/lib/dropImpact';",
    ].join('\n'),
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'warning',
});
const M = await import(pathToFileURL(`${process.cwd()}/${out}`).href);
const { makeStepHands, makeStepEvolve, stepping, FluidSimulation, LiquidPhase, PRESETS, DEFAULT_SETTINGS, GRID_SIZE, freshLaid, stream, setShowSeed, musicAirRolls, DEFAULT_LIQUID_TYPES, makeDropQueue } = M;
const N = GRID_SIZE;
const ratio = (a, b) => (b > 0 ? a / b : NaN);
const within = (a, b, tol = 0.05) => b > 0 && Math.abs(a / b - 1) <= tol;
const box = (v) => ({ current: v });

/**
 * A plate that counts what it is handed. Its `dt` is a real solver step's at
 * this rate (the look's own Speed, not a ceiling), so Evolve's drop is sized
 * as on a real plate. A method or field the tools reach for that is not here
 * throws (the hands' `markHand` and `bankHand` are the only no-ops), so a
 * path that starts reading something new fails loudly instead of being
 * handed a stand-in that lays nothing.
 */
function countingPlate(rate, thin) {
  const n = { dye: 0, heat: 0, push: 0, pours: 0, volume: 0, liquid: 0, injects: 0, injected: 0, blows: 0, thins: 0, strokeCells: 0 };
  const plate = {
    size: N, dtSeconds: 1 / rate, dt: realDt(rate), thinGap: thin, boilHolds: [],
    seedMean: null, meanDensity: 0, seedBudget: undefined, dropFingering: 0, dropHeight: 1, drops: makeDropQueue(), rng: stream('toolrate.plate'), n,
    gpu: thin ? { pour: (_x, _y, _r, share) => { n.pours++; n.volume += share; }, pourReady: () => true, coverMetres: undefined } : null,
    // The bottle's liquid a second: what `deposit` is handed times the seconds it stands for.
    liquid: { deposit: (_x, _y, _r, _what, amount = 1, seconds = 0) => { n.liquid += amount * seconds; } },
    addDensity: (_x, _y, a) => { n.dye += a; },
    addTemp: (_x, _y, h) => { n.heat += h; },
    addVelocity: (_x, _y, vx, vy) => { n.push += Math.hypot(vx, vy); },
    applySquish: () => {},
    markHand: () => {}, bankHand: () => {},
    autoInject: (_style, _x, _y, amount) => { n.injects++; n.injected += amount; },
    blowAir: () => { n.blows++; },
    thinPatch: () => { n.thins++; },
    fingerDrag: (_x, _y, _r, _s, _dx, _dy, _p, moved) => { n.strokeCells += Math.hypot(moved.x, moved.y); },
  };
  return new Proxy(plate, { get: (t, k) => { if (k in t || typeof k !== 'string') return t[k]; throw new Error(`counting plate: the tools reached for ${k}`); } });
}

/** A real solver step's dt at `rate` steps a second, on the default look. */
const dtAt = new Map();
function realDt(rate) {
  if (!dtAt.has(rate)) {
    const sim = new FluidSimulation(48, 0, 0, 0.1);
    sim.dtSeconds = 1 / rate;
    sim.step({ ...DEFAULT_SETTINGS, layerCount: 1 }, 0, (x, y) => Math.sin(x * 1.7 + 0.3) * Math.cos(y * 1.3 - 0.8));
    dtAt.set(rate, sim.dt);
  }
  return dtAt.get(rate);
}

const bubblesStub = () => ({ bubbles: [], spawned: 0, engulf() {}, blow() {}, spawn() { this.spawned++; }, clear() {}, clearLooks() {} });

/** Hold `tool` on the plate for `seconds` at `rate` steps a second, the hand going round a circle at a steady speed. */
function holdTool(tool, rate, thin, seconds, settings = {}, bottle = undefined) {
  setShowSeed(467);
  const plate = countingPlate(rate, thin);
  let gestures = 0;
  const mouse = { x: N / 2, y: N / 2 };
  const refs = {
    fluidsRef: box([plate]), drainFrameRef: box(0), bubblesRef: box(bubblesStub()), selectedLiquidRef: box(bottle),
    activeLayerRef: box(0), activeToolRef: box(tool), toolAmountRef: box(1), isMouseDownRef: box(true),
    mousePosRef: box(mouse), lastMousePosRef: box({ ...mouse }), strokeLastRef: box(null), blowDirRef: box(undefined),
    blowStepsRef: box({ straw: 0, wind: 0, carried: 0, strawFirst: 0, directed: 0, carries: 0, aired: 0 }),
    remoteHandsRef: box({ blows: new Map(), fingers: new Map(), pointer: new WeakMap() }), extraHandsRef: box(new Map()),
    onManualGestureRef: box(() => { gestures++; }), gestureFrameRef: box(0), dropClockRef: box(0), dropLaidRef: box(freshLaid()),
    magnetHandRef: box(null), remoteHoldsRef: box(new Map()), handPoursFerro: () => {},
  };
  const hands = makeStepHands(refs);
  const s = { ...DEFAULT_SETTINGS, ...settings };
  const steps = Math.round(seconds * rate);
  for (let k = 0; k < steps; k++) {
    // A hand going round at a fifth of the plate a second, so the stroke a step is a second's over the rate.
    const t = k / rate, a = t * 2 * Math.PI * 0.25;
    mouse.x = N / 2 + Math.cos(a) * N * 0.15; mouse.y = N / 2 + Math.sin(a) * N * 0.15;
    hands(0, 1 / rate, s);
  }
  return { ...plate.n, gestures, drops: refs.dropLaidRef.current.drops };
}

const SECONDS = 10;
const TOOLS = [
  { tool: 'spray', reads: ['dye', 'heat'], thin: ['pours', 'volume', 'dye', 'heat'] },
  { tool: 'splatter', reads: ['dye'], thin: ['pours', 'volume', 'dye'] },
  { tool: 'streak', reads: ['dye', 'push'], thin: ['pours', 'volume', 'dye', 'push'] },
  { tool: 'pour', reads: ['dye', 'heat', 'push'], thin: ['volume', 'dye', 'push'] },
];
for (const { tool, reads, thin } of TOOLS) {
  for (const onThin of [false, true]) {
    const keys = onThin ? thin : reads;
    const a = holdTool(tool, 60, onThin, SECONDS), b = holdTool(tool, 120, onThin, SECONDS);
    const off = keys.filter((k) => !within(b[k], a[k]));
    const idle = keys.filter((k) => !(a[k] > 0));
    check(`${tool} ${onThin ? 'on a thin gap' : 'off a thin gap'}: a second at 120 lays what a second at sixty does (within 5 %)`,
      off.length === 0 && idle.length === 0,
      keys.map((k) => `${k} ${(a[k] / SECONDS).toPrecision(4)}/s at 60, 120/60 ${ratio(b[k], a[k]).toFixed(3)}`).join('; ') + (idle.length ? `; never laid: ${idle.join(', ')}` : ''));
  }
}
{
  // A bottle in the hand: its liquid (`liquid.deposit`, amount × the seconds it stands for) a second, each tool, on a thin gap and off one.
  const water = DEFAULT_LIQUID_TYPES.find((l) => l.behaviour) ?? DEFAULT_LIQUID_TYPES[0];
  const rows = [];
  for (const tool of ['spray', 'splatter', 'streak', 'pour', 'drop']) for (const onThin of [false, true]) {
    const set = tool === 'drop' ? { dropHeight: 1 } : {};
    const a = holdTool(tool, 60, onThin, SECONDS, set, water), b = holdTool(tool, 120, onThin, SECONDS, set, water);
    rows.push({ name: `${tool}${onThin ? ' thin' : ''}`, a: a.liquid, b: b.liquid });
  }
  const off = rows.filter((r) => !(r.a > 0) || !within(r.b, r.a));
  check(`a bottle's liquid (${water.name ?? water.id}) a second at 120 is sixty's, every tool on a thin gap and off one (within 5 %)`,
    off.length === 0, rows.map((r) => `${r.name} ${ratio(r.b, r.a).toFixed(3)}`).join(', '));
}
{
  // The held dropper with Drop Height up: a drop every DROP_EVERY sixtieths, six a second.
  const a = holdTool('drop', 60, false, SECONDS, { dropHeight: 1 }), b = holdTool('drop', 120, false, SECONDS, { dropHeight: 1 });
  check('the held dropper lets go of as many drops a second at 120 as at sixty, with as much colour',
    a.drops > 0 && a.dye > 0 && within(b.drops, a.drops) && within(b.dye, a.dye),
    `drops ${a.drops / SECONDS}/s at 60, ${b.drops / SECONDS}/s at 120; colour on the plate ${(a.dye / SECONDS).toPrecision(4)}/s at 60, 120/60 ${ratio(b.dye, a.dye).toFixed(3)}`);
  check('the gesture readout reports as often a second at 120 as at sixty (~15 Hz)',
    a.gestures > 0 && within(b.gestures, a.gestures), `${a.gestures / SECONDS}/s at 60, ${b.gestures / SECONDS}/s at 120`);
}

/** Evolve at full rate for `seconds` at `rate` steps a second, on one counting plate. */
function evolve(rate, seconds) {
  setShowSeed(467);
  const plate = countingPlate(rate, true);
  const bubbles = bubblesStub();
  const events = { thinned: 0, stroked: 0, poured: 0, palettes: 0, kept: 0 };
  const harmony = [0, 1, 2];
  const refs = {
    fluidsRef: box([plate]), drainFrameRef: box(0), harmonyOf: () => harmony, stylesOf: () => ['drop'], liquidsOf: () => [],
    areasOf: () => null, areaColor: () => ({ r: 1, g: 1, b: 1 }), doseArea: () => {}, bubblesRef: box(bubbles),
    isAutomatedRef: box(true), isActiveRef: box(true), evolveLoudRef: box(0.5), songShapeRef: box({ now: { section: 'verse' } }),
    phraseRef: box({ gust: 0, drive: 1 }), lastFloodRef: box(-1e9), floodPour: () => {}, paceNowRef: box({ activity: 1 }),
    lastThinRef: box(-1e9), autoEventsRef: box(events), autoStrokeRef: box(null),
  };
  const step = makeStepEvolve(refs);
  const s = { ...DEFAULT_SETTINGS, automateRate: 3, bubbles: 1 };
  const steps = Math.round(seconds * rate);
  for (let k = 0; k < steps; k++) step(k / rate, s, 1 / rate);
  return { ...plate.n, stroked: events.stroked, thinned: events.thinned, bubbles: bubbles.spawned };
}
{
  // Long enough for the rarest of them, the stroke, to be counted in the hundreds.
  const T = 200000;
  const a = evolve(60, T), b = evolve(120, T);
  const keys = ['injects', 'injected', 'blows', 'bubbles', 'thinned', 'stroked', 'strokeCells'];
  const off = keys.filter((k) => !within(b[k], a[k]));
  check(`Evolve drops, breathes, blows bubbles, thins and strokes as much a second at 120 as at sixty (within 5 %, ${T} s each)`,
    off.length === 0 && keys.every((k) => a[k] > 0),
    keys.map((k) => `${k} ${(a[k] / T).toPrecision(3)}/s 120/60 ${ratio(b[k], a[k]).toFixed(3)}`).join('; '));
}
{
  // The music's air (sim/musicAir.ts, the roll stepDish.ts makes): ten minutes at full Bubbles and Drive, at 60 and 120.
  const roll = (rate) => { setShowSeed(467); const d = stream('plate.music'); let n = 0; for (let k = 0; k < 600 * rate; k++) if (musicAirRolls(d, 1, 1, 1 / rate)) n++; return n; };
  const r60 = roll(60), r120 = roll(120);
  // And the dish rolls it with the step's seconds: the line is the dish's, or this measures a function nothing calls.
  const dish = readFileSync('src/engine/frame/stepDish.ts', 'utf8');
  const rolled = /musicAirRolls\(DICE\.music, bubbleAmt, drive, simStepS\)/.test(dish);
  const { chanceIn } = stepping;
  check('the music\'s air lets go as often a second at 120 as at sixty (within 2 %), on the roll the dish makes, sixty\'s chance at sixty',
    rolled && r60 > 0 && within(r120, r60, 0.02) && chanceIn(0.45, 1 / 60) === 0.45,
    `${(r60 / 600).toFixed(2)}/s at 60, ${(r120 / 600).toFixed(2)}/s at 120${rolled ? '' : '; stepDish.ts does not roll musicAirRolls with simStepS'}`);
}
{
  // everyDue at sixty is `clock % k === 0`, and at 120 the twentieth step is not lost to floating point.
  const { everyDue, SIM_STEP } = stepping;
  let mism = 0; for (let c = 0; c < 600; c++) for (const k of [1, 4, 10]) if (everyDue(c, k * SIM_STEP, 1 / 60) !== (c % k === 0)) mism++;
  const due120 = []; for (let c = 0; c < 61; c++) if (everyDue(c, 10 * SIM_STEP, 1 / 120)) due120.push(c);
  check('a clock of k sixtieths is every k-th step at sixty, and every 2k-th at 120', mism === 0 && due120.join() === '0,20,40,60',
    `at 120 a drop on steps ${due120.join(', ')}`);
}
{
  // The look's Speed (chemDt, evolveDt): a step's dt over its own share, the same at 120 as at sixty.
  const { speedShare, chemDtOf } = stepping;
  const noise = (x, y) => Math.sin(x * 1.7 + 0.3) * Math.cos(y * 1.3 - 0.8);
  const at = (s, rate) => { const sim = new FluidSimulation(48, 0, 0, 0.1); sim.dtSeconds = 1 / rate; sim.step({ ...s, layerCount: 1 }, 0, noise); return speedShare(sim.dt, sim.dtSeconds) + chemDtOf(true, sim, 1); };
  const looks = [...PRESETS.slice(0, 12).map((p) => ({ ...DEFAULT_SETTINGS, ...(p.settings ?? p) })), { ...DEFAULT_SETTINGS, globalSpeed: 0.4 }];
  const off = looks.filter((s) => Math.abs(at(s, 120) - at(s, 60)) > 1e-9);
  check('the look\'s Speed that sizes an Evolve drop and the chemistry\'s deposit reads the same at 120 as at sixty',
    off.length === 0, `${looks.length} looks; e.g. ${at(looks[0], 60).toFixed(4)} at 60, ${at(looks[0], 120).toFixed(4)} at 120`);
}
{
  // The finger's stir through the real `fingerDrag` (off a thin gap, its own carries): a tenth of a second of a hand held across two liquids that refuse each other, at 60 and 120.
  const spread = (rate, steps) => {
    const sim = new FluidSimulation(48, 0, 0, 0.1);
    sim.dtSeconds = 1 / rate;
    sim.liquid.deposit(20, 24, 8, { weight: 1 }, 1); sim.liquid.deposit(28, 24, 8, { polarity: 0.6 }, 1);
    for (let k = 0; k < steps; k++) sim.fingerDrag(24, 24, 6, 0.07, 1, 0, true, { x: 0, y: 0 });
    let w = 0; const mid = sim.liquid.weight[24 + 24 * 48];
    for (let i = 0; i < sim.liquid.weight.length; i++) w += Math.abs(sim.liquid.weight[i] - mid);
    return w;
  };
  const still = spread(60, 0), a = spread(60, 6), b = spread(120, 12);
  check('a tenth of a second of a finger\'s stir mixes as far at 120 as at sixty (within 2 %), and does mix',
    a < still * 0.95 && Math.abs((still - b) / (still - a) - 1) < 0.02,
    `spread ${still.toFixed(3)} unstirred, ${a.toFixed(3)} after 60's six steps, ${b.toFixed(3)} after 120's twelve (mixed ${((still - b) / (still - a)).toFixed(3)} of sixty's)`);
}
{
  // The old plate's Turbulence: a push a step, half of it at 120; on a thin gap a stream function, left alone.
  const noise = (x, y) => Math.sin(x * 1.7 + 0.3) * Math.cos(y * 1.3 - 0.8);
  const turb = (s, rate) => { const sim = new FluidSimulation(48, 0, 0, 0.1); sim.dtSeconds = 1 / rate; sim.step({ ...s, layerCount: 1 }, 0, noise); return sim.lastStep; };
  const old = { ...DEFAULT_SETTINGS, turbulenceScale: 0.5, thinGap: 0 };
  const p60 = turb(old, 60), p120 = turb(old, 120);
  const oldOk = p60.turbScale > 0 && Math.abs(p120.turbScale * 2 - p60.turbScale) < 1e-9 && !((p60.thinGap ?? 0) > 0.5);
  const thinLook = PRESETS.map((p) => ({ ...DEFAULT_SETTINGS, ...(p.settings ?? p) })).find((s) => (turb(s, 60).thinGap ?? 0) > 0.5 && turb(s, 60).turbScale > 0);
  const t60 = thinLook ? turb(thinLook, 60) : null, t120 = thinLook ? turb(thinLook, 120) : null;
  check('the old plate\'s Turbulence pushes half as hard a step at 120, and a thin gap\'s stir is left as it is',
    oldOk && t60 && t60.turbScale === t120.turbScale,
    `old plate ${p60.turbScale.toFixed(4)} at 60, ${p120.turbScale.toFixed(4)} at 120; thin gap ${t60?.turbScale.toFixed(4)} at both`);
}

const passed = checks.filter(Boolean).length;
console.log(`\n${passed}/${checks.length} checks passed`);
process.exit(passed === checks.length ? 0 : 1);
