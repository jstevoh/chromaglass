#!/usr/bin/env node
/**
 * Do the tools in the hand, Evolve and the music's air lay as much a second
 * at 120 steps a second, and at thirty, as at sixty?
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
 * (`musicAirRolls`, a chance a slug of the bloom's, 46e-7c),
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
 *
 * PLAN 46e-7b: and thirty. A step there is two sixtieths, but what it laid
 * and pushed was held at one, so on main before 46e-7b every tool line read
 * 30/60 about 0.5 (the Spray's colour 0.506, the Pour's push 0.499), the
 * Speed that sizes Evolve's drop and the chemistry's deposit read twice
 * sixty's (Acid Trip 0.27 against 0.13), a finger's stir mixed 0.971 of
 * sixty's and the old plate's Turbulence pushed a sixtieth's a step. Every
 * line now holds thirty to sixty as it holds 120.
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
      "export { AreaHands, plateArea } from './src/lib/areaCords';",
      "export { cordReading } from './src/lib/sceneMap';",
      "export { DEFAULT_LIQUID_TYPES } from './src/bottles';",
      "export { makeDropQueue } from './src/lib/dropImpact';",
    ].join('\n'),
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'warning',
});
const M = await import(pathToFileURL(`${process.cwd()}/${out}`).href);
const { makeStepHands, makeStepEvolve, stepping, FluidSimulation, LiquidPhase, PRESETS, DEFAULT_SETTINGS, GRID_SIZE, freshLaid, stream, setShowSeed, musicAirRolls, AreaHands, plateArea, cordReading, DEFAULT_LIQUID_TYPES, makeDropQueue } = M;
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
  const n = { dye: 0, heat: 0, push: 0, pours: 0, volume: 0, liquid: 0, injects: 0, injected: 0, blows: 0, thins: 0, strokeCells: 0, discs: 0 };
  const plate = {
    size: N, dtSeconds: 1 / rate, dt: realDt(rate), thinGap: thin, boilHolds: [],
    // A drop asks the dish whose dye its liquid carries (ownDye, PLAN 12-tv-loops-5s); this dish is not
    // dyed apart, so each drop keeps the colour it was handed and only the rate is read here.
    seeds: { dyedApart: null },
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
    fingerDrag: (_x, _y, _r, _s, _dx, _dy, _p, moved) => { n.strokeCells += Math.hypot(moved.x, moved.y); n.discs++; },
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
    remoteHandsRef: box({ blows: new Map(), fingers: new Map(), pointer: new WeakMap(), stirs: new Map() }), extraHandsRef: box(new Map()),
    emit: (out) => { if (out.type === 'event' && out.event.event === 'manualGesture') gestures++; }, gestureFrameRef: box(0), dropClockRef: box(0), dropLaidRef: box(freshLaid()),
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
// The rates held to sixty's: 120 (46e-7) and thirty (46e-7b), the governor's other two (STEP_RATES).
const RATES = [120, 30];
const TOOLS = [
  { tool: 'spray', reads: ['dye', 'heat'], thin: ['pours', 'volume', 'dye', 'heat'] },
  { tool: 'splatter', reads: ['dye'], thin: ['pours', 'volume', 'dye'] },
  { tool: 'streak', reads: ['dye', 'push'], thin: ['pours', 'volume', 'dye', 'push'] },
  { tool: 'pour', reads: ['dye', 'heat', 'push'], thin: ['volume', 'dye', 'push'] },
];
for (const { tool, reads, thin } of TOOLS) {
  for (const onThin of [false, true]) {
    const keys = onThin ? thin : reads;
    const a = holdTool(tool, 60, onThin, SECONDS);
    for (const rate of RATES) {
      const b = holdTool(tool, rate, onThin, SECONDS);
      const off = keys.filter((k) => !within(b[k], a[k]));
      const idle = keys.filter((k) => !(a[k] > 0));
      check(`${tool} ${onThin ? 'on a thin gap' : 'off a thin gap'}: a second at ${rate} lays what a second at sixty does (within 5 %)`,
        off.length === 0 && idle.length === 0,
        keys.map((k) => `${k} ${(a[k] / SECONDS).toPrecision(4)}/s at 60, ${rate}/60 ${ratio(b[k], a[k]).toFixed(3)}`).join('; ') + (idle.length ? `; never laid: ${idle.join(', ')}` : ''));
    }
  }
}
{
  // A bottle in the hand: its liquid (`liquid.deposit`, amount × the seconds it stands for) a second, each tool, on a thin gap and off one.
  const water = DEFAULT_LIQUID_TYPES.find((l) => l.behaviour) ?? DEFAULT_LIQUID_TYPES[0];
  for (const rate of RATES) {
    const rows = [];
    for (const tool of ['spray', 'splatter', 'streak', 'pour', 'drop']) for (const onThin of [false, true]) {
      const set = tool === 'drop' ? { dropHeight: 1 } : {};
      const a = holdTool(tool, 60, onThin, SECONDS, set, water), b = holdTool(tool, rate, onThin, SECONDS, set, water);
      rows.push({ name: `${tool}${onThin ? ' thin' : ''}`, a: a.liquid, b: b.liquid });
    }
    const off = rows.filter((r) => !(r.a > 0) || !within(r.b, r.a));
    check(`a bottle's liquid (${water.name ?? water.id}) a second at ${rate} is sixty's, every tool on a thin gap and off one (within 5 %)`,
      off.length === 0, rows.map((r) => `${r.name} ${ratio(r.b, r.a).toFixed(3)}`).join(', '));
  }
}
{
  // The held dropper with Drop Height up: a drop every DROP_EVERY sixtieths, six a second.
  const a = holdTool('drop', 60, false, SECONDS, { dropHeight: 1 });
  for (const rate of RATES) {
    const b = holdTool('drop', rate, false, SECONDS, { dropHeight: 1 });
    check(`the held dropper lets go of as many drops a second at ${rate} as at sixty, with as much colour`,
      a.drops > 0 && a.dye > 0 && within(b.drops, a.drops) && within(b.dye, a.dye),
      `drops ${a.drops / SECONDS}/s at 60, ${b.drops / SECONDS}/s at ${rate}; colour on the plate ${(a.dye / SECONDS).toPrecision(4)}/s at 60, ${rate}/60 ${ratio(b.dye, a.dye).toFixed(3)}`);
    check(`the gesture readout reports as often a second at ${rate} as at sixty (~15 Hz)`,
      a.gestures > 0 && within(b.gestures, a.gestures), `${a.gestures / SECONDS}/s at 60, ${b.gestures / SECONDS}/s at ${rate}`);
  }
}

{
  /*
    The stir bar (PLAN 47f, 53-15). It lays no colour and no push: it lays
    a solid, a row of hand discs along the bar each moving at the bar's own
    rigid velocity in cells a step, and the solver holds the liquid under
    them to it. So what has to match across rates is the speed it lays in
    cells a second (the mean disc's |moved| times the rate), not a sum of
    discs: at thirty the tip moves five cells a step, over a disc's radius,
    so the bar is laid at two angles in that step (stepStirBar's sweep):
    twice the discs a step at half the steps, so about sixty's count of
    discs a second (763 against 780), each carrying sixty's speed. At 120
    each step lays one angle, so the count doubles (1560) while the speed
    each carries is sixty's. Held a second at 120 and at thirty, the speed is sixty's to
    5 %, and the bar ran at all (discs laid every second of it).
  */
  const speed = (p, rate) => (p.discs > 0 ? (p.strokeCells / p.discs) * rate : 0);
  const a = holdTool('stirbar', 60, true, SECONDS);
  for (const rate of RATES) {
    const b = holdTool('stirbar', rate, true, SECONDS);
    check(`the stir bar lays the same speed a second at ${rate} as at sixty (within 5 %)`,
      a.discs > 0 && within(speed(b, rate), speed(a, 60)),
      `${speed(a, 60).toFixed(2)} cells/s at 60, ${speed(b, rate).toFixed(2)} at ${rate}; discs ${(a.discs / SECONDS).toFixed(0)}/s at 60, ${(b.discs / SECONDS).toFixed(0)}/s at ${rate}`);
  }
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
  const a = evolve(60, T);
  const keys = ['injects', 'injected', 'blows', 'bubbles', 'thinned', 'stroked', 'strokeCells'];
  for (const rate of RATES) {
    const b = evolve(rate, T);
    const off = keys.filter((k) => !within(b[k], a[k]));
    check(`Evolve drops, breathes, blows bubbles, thins and strokes as much a second at ${rate} as at sixty (within 5 %, ${T} s each)`,
      off.length === 0 && keys.every((k) => a[k] > 0),
      keys.map((k) => `${k} ${(a[k] / T).toPrecision(3)}/s ${rate}/60 ${ratio(b[k], a[k]).toFixed(3)}`).join('; '));
  }
}
{
  /*
    The music's air (sim/musicAir.ts, the roll stepDish.ts makes), PLAN
    46e-7c: a chance a slug. The dish rolls on the steps a slug of dye fell
    (`stepMusic.ts` empties `musicDropsRef` at each step's start, the bloom
    cord's sink fills it), so the slugs a second are what is held: here the
    real hands (lib/areaCords.ts) play Classic's bloom cords, the kick's hit
    gated on a dropper, for two minutes of a 120 BPM band (the hit up for
    the first 50 ms of each half second) at 30, 60 and 120 steps a second,
    and each step a slug fell is rolled as the dish rolls it. 46e-7 held the
    roll to a chance a sixtieth, reading it as made every step: run that way
    the air a second read 0.51 of sixty's at 120 and 1.98 at thirty, the
    slugs a second the same at all three.
  */
  const cords = PRESETS.find((p) => p.id === 'classic').settings.sceneMappings.filter((m) => m.role === 'bloom');
  const masters = { audioImpact: 1, kickBloom: 1 };
  const T = 120;
  const air = (rate) => {
    setShowSeed(467);
    const d = stream('plate.music'), old = stream('plate.music.46e-7');
    const hands = new AreaHands();
    const plate = plateArea(5);
    const dice = stream('plate.music.lay');
    let fell = false, slugs = 0, released = 0, sixtieth = 0;
    const sink = { heat() {}, dye() {}, paddle() {}, dose() {}, drop(x, y, a, c, slug) { if (slug) fell = true; } };
    for (let k = 0; k < T * rate; k++) {
      const v = (k / rate) % 0.5 < 0.05 ? 0.8 : 0;
      const ctx = { sound: { features: {} }, shape: null, room: null, film: null, hits: { value: () => v }, roomImpact: 0, filmImpact: 0, soundImpact: 1, shapeImpact: 1, masters };
      fell = false;
      hands.step(cords, null, (m, band) => cordReading(ctx, m, 0, band), 1 / rate, plate, masters);
      hands.lay(sink, 192, 1 / rate, () => ({ r: 1, g: 1, b: 1 }), 0, { pace: 1, dice: () => dice.float(), plate });
      if (fell) { slugs++; if (musicAirRolls(d, 1, 1)) released++; if (old.float() < stepping.chanceIn(0.45, 1 / rate)) sixtieth++; }
    }
    return { slugs, released, sixtieth };
  };
  const a60 = air(60), a120 = air(120), a30 = air(30);
  // And the dish rolls it on the steps a slug fell, with no step's seconds, and the list holds only this step's: the lines are the dish's and the music's.
  const dish = readFileSync('src/engine/frame/stepDish.ts', 'utf8');
  const music = readFileSync('src/engine/frame/stepMusic.ts', 'utf8');
  const rolled = /room && hasDrops && musicAirRolls\(DICE\.music, bubbleAmt, drive\)/.test(dish) && /musicDropsRef\.current\.length = 0;/.test(music);
  const kicks = T * 2;
  // The control: 46e-7's chance a sixtieth on the same slugs, which this must see off at 120 and at thirty, or it could not see the fix.
  const blind = !(a120.sixtieth < a60.sixtieth * 0.7 && a30.sixtieth > a60.sixtieth * 1.4);
  check('the music\'s air: the bloom\'s slugs fall once a kick at 30, 60 and 120, and let go air as often a second at each (within 10 %), on the roll the dish makes',
    rolled && !blind && [a30, a60, a120].every((a) => a.slugs === kicks) && within(a120.released, a60.released, 0.1) && within(a30.released, a60.released, 0.1) && a60.released / a60.slugs > 0.35 && a60.released / a60.slugs < 0.55,
    `slugs ${a30.slugs}/${a60.slugs}/${a120.slugs} of ${kicks} kicks at 30/60/120; air ${(a30.released / T).toFixed(2)}/${(a60.released / T).toFixed(2)}/${(a120.released / T).toFixed(2)} a second (${(a60.released / a60.slugs).toFixed(3)} a slug at sixty, odds 0.45); a chance a sixtieth would read ${(a30.sixtieth / T).toFixed(2)}/${(a60.sixtieth / T).toFixed(2)}/${(a120.sixtieth / T).toFixed(2)}${blind ? ' (the control does not differ: blind)' : ''}${rolled ? '' : '; stepDish.ts does not roll musicAirRolls on hasDrops alone, or stepMusic.ts keeps the drops'}`);
}
{
  // everyDue at sixty is `clock % k === 0`, and at 120 the twentieth step is not lost to floating point.
  const { everyDue, SIM_STEP } = stepping;
  let mism = 0; for (let c = 0; c < 600; c++) for (const k of [1, 4, 10]) if (everyDue(c, k * SIM_STEP, 1 / 60) !== (c % k === 0)) mism++;
  const due120 = []; for (let c = 0; c < 61; c++) if (everyDue(c, 10 * SIM_STEP, 1 / 120)) due120.push(c);
  check('a clock of k sixtieths is every k-th step at sixty, and every 2k-th at 120', mism === 0 && due120.join() === '0,20,40,60',
    `at 120 a drop on steps ${due120.join(', ')}`);
  // And how many fall due a step (dueCount, 46e-7b): one or none at sixty and above as everyDue says, two sixtieths' throws a step at thirty, a drop every fifth step there.
  const { dueCount } = stepping;
  let agree = 0; for (let c = 0; c < 600; c++) for (const [k, st] of [[1, 1 / 60], [4, 1 / 60], [1, 1 / 120], [10, 1 / 120]]) if ((dueCount(c, k * SIM_STEP, st) > 0) !== everyDue(c, k * SIM_STEP, st) || dueCount(c, k * SIM_STEP, st) > 1) agree++;
  let throws30 = 0; for (let c = 0; c < 30; c++) throws30 += dueCount(c, SIM_STEP, 1 / 30);
  const drops30 = []; for (let c = 0; c < 31; c++) if (everyDue(c, 10 * SIM_STEP, 1 / 30)) drops30.push(c);
  check('a sixtieth\'s throw falls due twice a step at thirty (sixty a second), once or not at all at sixty and 120, and a drop of ten sixtieths every fifth step at thirty',
    agree === 0 && throws30 === 60 && drops30.join() === '0,5,10,15,20,25,30',
    `${throws30} throws in thirty's second; at 30 a drop on steps ${drops30.join(', ')}${agree ? `; ${agree} steps where dueCount and everyDue disagree` : ''}`);
}
{
  // The look's Speed (chemDt, evolveDt): a step's dt over its own share, the same at 120 as at sixty.
  const { speedShare, chemDtOf } = stepping;
  const noise = (x, y) => Math.sin(x * 1.7 + 0.3) * Math.cos(y * 1.3 - 0.8);
  const solved = (s, rate) => { const sim = new FluidSimulation(48, 0, 0, 0.1); sim.dtSeconds = 1 / rate; sim.step({ ...s, layerCount: 1 }, 0, noise); return sim; };
  const at = (s, rate) => { const sim = solved(s, rate); return speedShare(sim.dt, sim.dtSeconds) + chemDtOf(true, sim, 1); };
  const looks = [...PRESETS.slice(0, 12).map((p) => ({ ...DEFAULT_SETTINGS, ...(p.settings ?? p) })), { ...DEFAULT_SETTINGS, globalSpeed: 0.4 }];
  const off = looks.filter((s) => Math.abs(at(s, 120) - at(s, 60)) > 1e-9);
  check('the look\'s Speed that sizes an Evolve drop and the chemistry\'s deposit reads the same at 120 as at sixty',
    off.length === 0, `${looks.length} looks; e.g. ${at(looks[0], 60).toFixed(4)} at 60, ${at(looks[0], 120).toFixed(4)} at 120`);
  /*
    And at thirty (46e-7b), every look in the app and two Speeds of the
    default. Until 46e-7e the step's `dt` was held at sixty's 0.05 at
    thirty, so a look fast enough to reach it there (Speed 0.4 here) ran half
    as far a second and its Speed read half with it, and this line counted
    those looks and named them rather than hold them. Since 46e-7e the
    ceiling is the step's share (0.1 at thirty, `dtCeiling`), and every one
    is held, the fast one too: it must be over sixty's old ceiling at thirty,
    or the line no longer reads the case. The fastest must be fast enough to
    show a doubled Speed: on a slow look the drop's floor (0.08) and the
    chemistry's (0.05) hide one.
  */
  const all = [...PRESETS.map((p) => ({ name: p.name, s: { ...DEFAULT_SETTINGS, ...(p.settings ?? p) } })), { name: 'Speed 0.2', s: { ...DEFAULT_SETTINGS, globalSpeed: 0.2 } }, { name: 'Speed 0.4', s: { ...DEFAULT_SETTINGS, globalSpeed: 0.4 } }];
  const off30 = all.filter((l) => !Number.isFinite(at(l.s, 30)) || !Number.isFinite(at(l.s, 60)) || Math.abs(at(l.s, 30) - at(l.s, 60)) > 1e-9);
  const fast = all.reduce((m, l) => (at(l.s, 60) > at(m.s, 60) ? l : m), all[0]);
  const ceiling = all.filter((l) => solved(l.s, 30).dt > 0.05 + 1e-12);
  check('the look\'s Speed that sizes an Evolve drop and the chemistry\'s deposit reads the same at thirty as at sixty, every look, those past sixty\'s old ceiling at thirty too (46e-7e)',
    off30.length === 0 && at(fast.s, 60) > 0.3 && ceiling.some((l) => l.name === 'Speed 0.4'),
    `${all.length} looks, ${off30.length} off${off30.length ? ` (${off30.map((l) => l.name).join(', ')})` : ''}; the fastest, ${fast.name}, ${at(fast.s, 60).toFixed(4)} at 60, ${at(fast.s, 30).toFixed(4)} at 30; over 0.05 a step at thirty: ${ceiling.map((l) => l.name).join(', ') || 'none'}`);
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
  const still = spread(60, 0), a = spread(60, 6), b = spread(120, 12), c = spread(30, 3);
  /*
    Thirty within 5 %, as the tools: the stir pulls each cell toward the mean
    under the finger, and that mean is read again each step, so three steps
    of a tenth of a second land 3 % short of six (0.971 on main and on
    46e-7b alike) as twelve land 1.4 % over. The stir was a second's at
    thirty before 46e-7b too (LiquidPhase.stir takes the step's seconds):
    this row keeps it so, it did not find anything.
  */
  check('a tenth of a second of a finger\'s stir mixes as far at 120 as at sixty (within 2 %) and at thirty (within 5 %), and does mix',
    a < still * 0.95 && Math.abs((still - b) / (still - a) - 1) < 0.02 && Math.abs((still - c) / (still - a) - 1) < 0.05,
    `spread ${still.toFixed(3)} unstirred, ${a.toFixed(3)} after 60's six steps, ${b.toFixed(3)} after 120's twelve (mixed ${((still - b) / (still - a)).toFixed(3)} of sixty's), ${c.toFixed(3)} after thirty's three (${((still - c) / (still - a)).toFixed(3)})`);
}
{
  // The old plate's Turbulence: a velocity the step adds, which the old plate keeps for that step alone, so a speed, the same at every rate (46e-7b; it was halved at 120 by 46e-7, and `npm run pushrate` measured that rule's flow); on a thin gap a stream function, left alone.
  const noise = (x, y) => Math.sin(x * 1.7 + 0.3) * Math.cos(y * 1.3 - 0.8);
  const turb = (s, rate) => { const sim = new FluidSimulation(48, 0, 0, 0.1); sim.dtSeconds = 1 / rate; sim.step({ ...s, layerCount: 1 }, 0, noise); return sim.lastStep; };
  const old = { ...DEFAULT_SETTINGS, turbulenceScale: 0.5, thinGap: 0 };
  const p60 = turb(old, 60), p120 = turb(old, 120), p30 = turb(old, 30);
  const oldOk = p60.turbScale > 0 && p120.turbScale === p60.turbScale && p30.turbScale === p60.turbScale && !((p60.thinGap ?? 0) > 0.5);
  const thinLook = PRESETS.map((p) => ({ ...DEFAULT_SETTINGS, ...(p.settings ?? p) })).find((s) => (turb(s, 60).thinGap ?? 0) > 0.5 && turb(s, 60).turbScale > 0);
  const t60 = thinLook ? turb(thinLook, 60) : null, t120 = thinLook ? turb(thinLook, 120) : null, t30 = thinLook ? turb(thinLook, 30) : null;
  check('the old plate\'s Turbulence is the same speed a step at 120 and at thirty as at sixty, and a thin gap\'s stir is left as it is',
    oldOk && t60 && t60.turbScale === t120.turbScale && t60.turbScale === t30.turbScale,
    `old plate ${p60.turbScale.toFixed(4)} at 60, ${p120.turbScale.toFixed(4)} at 120, ${p30.turbScale.toFixed(4)} at 30; thin gap ${t60?.turbScale.toFixed(4)} at all three`);
}

const passed = checks.filter(Boolean).length;
console.log(`\n${passed}/${checks.length} checks passed`);
process.exit(passed === checks.length ? 0 : 1);
