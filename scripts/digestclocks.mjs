#!/usr/bin/env node
/**
 * Whether a clock that runs slow is in the numbers a frame is compared by (PLAN 46-0c-g).
 *
 *   npm run digestclocks
 *   npm run digestclocks -- --owed=moire,cut,motor,wander,shutters,lamps,rack,beat,flow     (while they are not built)
 *
 * A speed-up of the app's own frame loop is let in by `npm run samelookapp`, which draws the same
 * ten frames in both trees and holds two things side by side: the pictures, and the numbers each
 * frame was drawn from (`FrameDigest`, written by src/engine/frame/present.ts). The numbers are
 * there because a third of a second is too short to see a pace: a dish turning three percent slow
 * draws the same ten pictures to the eye and another show after a minute. So a clock the digest
 * leaves out can be broken by a speed-up and pass, and nine of the things that move a frame were
 * left out of it.
 *
 *   `moire`     the moiré's upper sheet           `cut`       the cut gels' moves
 *   `motor`     the lumia's motor                 `wander`    the show's own seconds
 *   `shutters`  each projector's vane             `lamps`     each projector's filament
 *   `rack`      each projector's focus dissolve   `beat`      how far through the beat it is
 *   `flow`      how far the closeup's cells slide with the liquid
 *
 * The frame's real hand-off runs here (`makePresent`), with the stage's real clocks and nobody
 * drawing: the renderer is an ear that writes down what it was handed. It runs ten frames at thirty
 * a second, as the guard's do, with every one of the nine moving. Then again with one of them three
 * percent slow, and the guard's own verdict (`follow`, scripts/followNumbers.mjs) is asked whether
 * the two runs are the same. It must say no. How the digest writes a clock down is its own affair:
 * a number, a list, or two clocks added together all do, as long as three percent shows.
 *
 * Of a pair, each projector's is slowed alone and both must show.
 *
 * Each clock is slowed from outside, where it is kept, so nothing here knows how it is written down.
 *
 * Round them, true today: every slow clock did reach the renderer, so a line cannot pass or fail on
 * a clock that was never slowed; the three clocks the digest has always carried are caught; the same
 * run twice is the same; and a run whose every clock is a rounding apart is the same too, which a
 * clock written down as a hash would not be, and an honest speed-up would then fail for nothing.
 * The digests are kept as they are handed over and read when the run is done, as the app's render
 * keeps them (src/hooks/useSongRender.ts): one that holds the clock's own array and not its numbers
 * reads the last frame's in all ten.
 *
 * `--owed=…` prints a line that is still red without failing the run, and fails it once that line
 * passes, so it comes out with the fix. It is owed only for today's miss, where the two runs' numbers
 * are all alike.
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { follow } from './followNumbers.mjs';

const IDS = ['moire', 'cut', 'motor', 'wander', 'shutters', 'lamps', 'rack', 'beat', 'flow'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed ${name} — ${detail}`);
};

// ── The frame's hand-off, built twice: as it is, and with the closeup's slide at another pace ──

/*
  The flow rate is not a clock anybody keeps: it is one constant while the closeup is in
  (`CELL_TRAVEL`, src/lib/detailFlow.ts), so the only place to slow it from is that line.
*/
const work = mkdtempSync(join(tmpdir(), 'digestclocks-'));
const TRAVEL = /export const CELL_TRAVEL = ([^;]+);/;
const engine = async (name, pace) => {
  const outfile = join(work, `${name}.mjs`);
  await build({
    stdin: {
      contents: `export { makePresent } from './src/engine/frame/present.ts';
        export { stageClocks, rackStage } from './src/lib/stageClocks.ts';
        export { beginFixedClock, tickFixedClock, endFixedClock } from './src/lib/showClock.ts';`,
      resolveDir: process.cwd(), loader: 'ts',
    },
    bundle: true, platform: 'node', format: 'esm', logLevel: 'warning', outfile, loader: { '.wasm': 'empty' },
    plugins: pace === 1 ? [] : [{
      name: 'another-pace',
      setup(b) {
        b.onLoad({ filter: /src[\\/]lib[\\/]detailFlow\.ts$/ }, ({ path }) => {
          const text = readFileSync(path, 'utf8');
          if (!TRAVEL.test(text)) throw new Error('CELL_TRAVEL is not where this check slows it from (src/lib/detailFlow.ts)');
          return { loader: 'ts', contents: text.replace(TRAVEL, `export const CELL_TRAVEL = ($1) * ${pace};`) };
        });
      },
    }],
  });
  return import(pathToFileURL(outfile).href);
};

globalThis.window ??= globalThis;
// The solver's modules, which the hand-off pulls in, read WebGPU's flag names as they load.
for (const k of ['GPUBufferUsage', 'GPUTextureUsage', 'GPUShaderStage', 'GPUMapMode', 'GPUColorWrite']) globalThis[k] ??= new Proxy({}, { get: () => 1 });
const SLOW = 0.97, ROUNDING = 1 + 1e-6;
const builds = { 1: await engine('asis', 1), [SLOW]: await engine('slow', SLOW), [ROUNDING]: await engine('rounded', ROUNDING) };

// ── The run ──

/** Every one of the nine moving: the closeup in, a vane going shut on each projector, a lamp going down and one coming up. */
const SETTINGS = {
  gelSpeed: 3, moireSpin: 6, lumiaSpeed: 4, cutGels: 1, cutKind: 'gels', cutSpeed: 1, kaleidoSpin: 0.5,
  projShutterA: 1, projShutterB: 0.6, projLampA: 0.2, projLampB: 1, lampMotion: 0.5, bubbles: 0, beads: 0,
};
const FRAMES = 10, FPS = 30, BEAT_MS = 500, RACK_S = 0.5;

/** `held`, and each step it takes only `pace` of itself: a clock that runs slow, whoever turns it. */
const paced = (held, paceOf) => new Proxy(held, {
  get: (t, k) => { const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; },
  set: (t, k, v) => { const pace = paceOf(k); t[k] = pace === 1 || typeof t[k] !== 'number' ? v : t[k] + (v - t[k]) * pace; return true; },
});

/**
 * The one clock whose line has another name than the clock itself: the old look of that name is retired, and
 * `npm run plate` holds that nothing in scripts/ quotes a retired look's id, so the line is called `motor`.
 */
const CALLED = { lumia: 'motor' };

/**
 * Ten frames with each clock at `pace[its name]` (1 where it is not named; `shutters.0` is projector A's alone,
 * `shutters.1` B's): the digests, and what the renderer was handed.
 */
function run(pace = {}) {
  const at = (id, side) => pace[side === undefined ? id : `${id}.${side}`] ?? pace[id] ?? 1;
  const { makePresent, stageClocks, rackStage, beginFixedClock, tickFixedClock, endFixedClock } = builds[at('flow')];
  const clocks = stageClocks();
  clocks.lamps.set([1, 0]);
  clocks.shutters = paced(clocks.shutters, (i) => at('shutters', i));
  clocks.lamps = paced(clocks.lamps, (i) => at('lamps', i));
  const box = (current) => ({ current });
  const wander = box(40), handed = [], digests = [];
  const fluid = { clockLeanNow: 0, dt: 1 / 60, stepCount: 0, meanDensity: 0.4, cellClock: 0, rng: { draws: 3 }, drops: { trickle: 0, q: new Float32Array(256) }, gpu: { N: 128 }, lastStep: null };
  const canvas = { width: 192, height: 192 };
  const present = makePresent({
    c01: (v) => Math.max(0, Math.min(1, v)), noise2D: (x, y) => Math.sin(x * 3 + y), canvas,
    clocks: paced(clocks, (k) => at(CALLED[k] ?? k)),
    gpu: { renderer: { drawFrame: (view) => { handed.push(view); return null; } }, stage: null, projector: null },
    fluidsRef: box([fluid]), harmonyRef: box([0.1, 0.4, 0.8]), rotationAnglesRef: box([0.2, 0]), spinVelRef: box([0, 0]),
    bubblesRef: box({ anyKept: false, hasStone: false, bubbles: [], packed: null, packedShape: null, pack: () => 0 }),
    beadsRef: box({ beads: [], moved: () => null }), rockRef: box({ x: 0, y: 0 }), coverRef: box({ vx: 0, vy: 0 }),
    paceNowRef: box({ dim: 1 }), magnetHandRef: box(null), magnetLookRef: box(null), markRef: box(null),
    isAutomatedRef: box(false), isActiveRef: box(true), isDraftRef: box(true),
    beatClockRef: box({ period: BEAT_MS / at('beat'), nextBeat: 0 }), kickRef: box({ kick: 0 }), kickCountRef: box(0),
    phraseRef: box({ drive: 0, gust: 0, drift: 0 }), macroCamRef: box({ time: 0 }), kaleidoPhaseRef: box(0),
    lampRef: box({ x: 0.5, y: 0.5, x2: 0.5, y2: 0.5 }), fxFrameRef: box(0), fxSeedRef: box(1), fxHoldRef: box(null),
    flashRef: box({ sampleTiles: () => 1, reset: () => {} }), flashGainRef: box(1), modRef: box({ value: () => 0 }),
    audioDataRef: box(null), tempoMulRef: box(1), loudnessRef: box(0), filmLevelRef: box(1), filmGainRef: box(1),
    bubbleDebugRef: box({ count: 0, strength: 0, amount: 0 }), outputCfgRef: box({}), filmRef: box(null),
    postForceRef: box(0), postTestRef: box(0), liquidRingRef: box({ fadeAt: -1 }), layer1ViewRef: box({ zoom: 1, dx: 0, dy: 0 }),
    wanderClockRef: wander,
  });
  beginFixedClock(FPS);
  rackStage(clocks, RACK_S, false, true, true);
  // A dissolve is slow by taking longer: its share goes out and comes back, so its steps cannot be scaled.
  clocks.rack.ms.forEach((ms, i) => { clocks.rack.ms[i] = ms / at('rack', i); });
  const shot = { cx: 0.5, cy: 0.5, zoom: 2 };
  for (let f = 1; f <= FRAMES; f++) {
    tickFixedClock();
    // The show's seconds are turned by the loop's first stage (src/engine/frame/tick.ts), before the hand-off.
    wander.current += at('wander') / FPS;
    fluid.stepCount += 2; fluid.cellClock += 2 / 60;
    const rendering = { frame: f, digestOn: true, digest: null };
    present(rendering, SETTINGS, null, 1 / FPS, f / FPS, 2, false, true, 1, shot);
    digests.push(rendering.digest);
    // What the renderer was handed is read as it is handed, which is when a renderer reads it.
    const v = handed.pop();
    handed.push({
      moire: v.moireTurn, cut: v.cutTurn, motor: v.lumiaSeconds - v.seconds, wander: v.seconds, shutters: [v.shutters[0], v.shutters[1]],
      lamps: [v.lamps[0], v.lamps[1]], rack: [v.rack[0], v.rack[1]], beat: v.audio.beatPhase, flow: v.flowRate,
      gel: v.gelAngle, kaleido: v.kaleidoPhase,
    });
  }
  endFixedClock();
  return { digests, handed };
}

// ── The verdicts ──

const base = run();
/** The one clock's numbers as the renderer was handed them, slow against as they are, by the same bar. */
const reached = (id, r) => follow(base.handed.map((h) => ({ [id]: h[id] })), r.handed.map((h) => ({ [id]: h[id] })), { enough: 1 });
const others = (id, r) => follow(base.handed.map(({ [id]: _, ...h }) => h), r.handed.map(({ [id]: _, ...h }) => h), { enough: 1 });

{
  const again = follow(base.digests, run().digests);
  check('the same run twice is the same', again.ok, again.text);
  const still = [...IDS, 'gel', 'kaleido'].filter((id) => id !== 'flow' && follow(base.handed.map((h) => ({ [id]: h[id] })), base.handed.map((h) => ({ [id]: h[id] })), { enough: 1 }).moving.length === 0);
  check('every clock moves in the run', still.length === 0 && base.handed.every((h) => h.flow > 0), still.length ? `standing still: ${still.join(', ')}` : `${IDS.length + 1} of them, and the closeup's slide is ${base.handed[0].flow.toFixed(3)}`);
  const all = run(Object.fromEntries([...IDS, 'gel'].map((id) => [id, ROUNDING])));
  const apart = IDS.filter((id) => JSON.stringify(all.handed.map((h) => h[id])) === JSON.stringify(base.handed.map((h) => h[id])));
  const v = follow(base.digests, all.digests);
  check('a run with every clock a rounding apart is the same', v.ok && apart.length === 0, apart.length ? `not a rounding apart at all: ${apart.join(', ')}` : v.text);
}
{
  const r = run({ gel: SLOW }), v = follow(base.digests, r.digests);
  check('a gel wheel three percent slow, which the digest has always carried, is caught by name', v.off.some((o) => o.k === 'gel') && !reached('gel', r).ok, v.text);
}

const PAIRS = ['shutters', 'lamps', 'rack'];
const SAID = {
  moire: "the moiré's sheet", cut: "the cut gels' moves", motor: "the lumia's motor", wander: "the show's own seconds", shutters: 'the shutters',
  lamps: "the lamps' filaments", rack: 'the focus dissolve', beat: 'the beat', flow: "the closeup's slide",
};
for (const id of IDS) {
  // A pair is slowed one at a time: a digest that carries projector A's vane says nothing of B's.
  const runs = (PAIRS.includes(id) ? [`${id}.0`, `${id}.1`] : [id]).map((k) => {
    const r = run({ [k]: SLOW });
    return { k, drawn: reached(id, r), rest: others(id, r), v: follow(base.digests, r.digests) };
  });
  const lost = runs.find(({ k, drawn, rest }) => drawn.off.length !== 1 || (k !== id && drawn.off[0].k !== k) || !rest.ok);
  check(`${SAID[id]} three percent slow reaches the renderer, and nothing else is slow`, !lost, lost ? `${lost.k}: ${lost.rest.ok ? lost.drawn.text : lost.rest.text}` : runs.map(({ drawn }) => drawn.text.replace(/^.*apart: /, '')).join('; '));
  const missed = runs.filter(({ v }) => v.off.length === 0);
  owing(id, `${SAID[id]} three percent slow is in the numbers the guard compares`, missed.length === 0, (missed[0] ?? runs[0]).v.text, runs.every(({ v }) => v.ok));
}

rmSync(work, { recursive: true, force: true });
console.log(`\n${passed} passed, ${failed} failed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
