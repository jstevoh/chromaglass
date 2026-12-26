/**
 * A song render with the engine in its worker, and the governor's reading
 * beside it (PLAN 50d-5c-2, 50d-5e-3b).
 *
 * A song render holds the plate through five calls (`VisualizerRender`,
 * src/sim/frameTypes.ts): begin, a step a frame, digest, settle, end. On one
 * thread they are an object the renderer calls. Behind `?engine=worker` the
 * plate's `render()` answered null, so Render Song and the loop render found
 * no plate on a wall that was drawing, and `governor()` answered null because
 * the governor is a live object (getters over private state) that a message
 * cannot carry.
 *
 * Now the page holds the five calls as messages answered by id
 * (src/components/plateWorkerRender.ts), the engine takes them on a lane
 * that keeps its own thread's clock and seed (src/engine/renderLane.ts), and
 * the governor crosses as a plain reading (src/engine/governorReading.ts).
 * This runs those three for real: they and everything they import are
 * bundled once and loaded twice, a page and a worker that share no module,
 * as two threads do not. Between them is a pipe that clones what it carries
 * and moves what is transferred, as postMessage does. The plate at the
 * worker's end is a stand-in that writes down what it was called with and
 * what its thread's clock and seed were at that moment; a frame is an object
 * of a class, so a frame that was copied, not moved, arrives as a plain
 * object and is told apart.
 *
 * The first two lines are the controls. With nothing carried, the page's
 * fixed clock does not fix the worker's and the page's seed is not the
 * worker's: the fault a render across the seam would have had, and what says
 * the two realms are really apart. Were they one, the lines about the clock
 * and the seed would pass by themselves.
 *
 * What it cannot see: a real VideoFrame made from a worker's canvas and
 * transferred, a real encoder taking it, and the cost of a frame's round
 * trip. Those need a browser with a GPU: `npm run render-app -- --worker`,
 * on a Mac, reads the first two and prints how long each render took.
 *
 * Seen to fail, 2026-12-25, one change at a time and each put back after:
 * 51 of 51. In the lane (16): the seed not set, or not given back; the clock
 * not fixed, never ticked, ticked before the first frame, not given back;
 * the frame left out of the transfer list; a step drawn with no sound; the
 * plate ended before the clock was given back, or not ended; a refused begin
 * keeping the clock; a second begin forgetting the first seed; acts not run
 * in arrival order; a refused act refusing the next; begin answering what
 * was asked; the digest setting dropped. In the page's hold (13): no seed
 * sent; a call posted with no worker open; every answer claimed; an
 * answered id kept; a close that clears nothing, or rejects nothing; a
 * refusal resolved; no bands; the reading sent unwired; the picture
 * returned for the frame; an end that sends nothing; the digest asked as a
 * settle; begin answering what it asked. In the reading (5): rungs or the
 * rung shared with the governor, a reading left out, one fixed, one read
 * from another. In the wiring (12): each statement the last line reads.
 * The first run of the first 46 left one green (an answered id kept
 * pending), and the line about an answer that comes twice was written for
 * it. The other five are the skeptic's pass, each green before its fix here:
 * the lane's close giving nothing back (no line called it; one does now), a
 * settle answered before the plate had settled (the stand-in settled within
 * the call; it takes a turn of the loop now), the host's close and the
 * page's closed commented out (the wiring was read comments and all; it is
 * read without them now), and a frame listed twice to move, which a real
 * postMessage refuses (the pipe took it; its last line says so now). What
 * the wiring line still cannot see is a call left in dead code: a statement
 * behind `if (false)` reads as wired.
 *
 * Six more the same day, with the lines about a GPU lost in the middle of a
 * render (PLAN 50d-5e-3c), 6 of 6: the lane asking for the plate again at a
 * step (which is how it was, and drew "step with no render running" out of a
 * rebuilt plate), or at the settle (which passed, with half the song drawn);
 * the `end` sent to the plate the render began on instead of the one that is
 * up; a step with no render begun drawn instead of refused; a render drawn
 * on the plate the one before it began on; and a settle with no plate at all
 * answered as settled, which the skeptic's pass found no line for.
 *
 * Usage: npm run renderwire
 */
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';

let failed = 0;
const check = (name, ok, detail) => {
  if (!ok) failed += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} (${detail})`);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** Every promise made so far has run as far as it can: the pipe is microtasks only, so one turn of the loop drains it. */
const drained = () => new Promise((r) => setImmediate(r));
/** How a call ended: its value, or the words it was refused with. */
const ended = (p) => Promise.resolve(p).then((value) => ({ value }), (err) => ({ refused: String(err?.message ?? err) }));

const { outputFiles } = await build({
  stdin: {
    contents: `export { makeWorkerRender } from './src/components/plateWorkerRender';
      export { makeRenderLane } from './src/engine/renderLane';
      export { governorReading } from './src/engine/governorReading';
      export { QualityGovernor } from './src/lib/governor';
      export { showSeed, setShowSeed } from './src/lib/rng';
      export { beginFixedClock, endFixedClock, fixedClock, clockIsFixed } from './src/lib/showClock';`,
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'browser', write: false, logLevel: 'warning', define: { 'import.meta.env': '{}' },
});
const realm = (name) => import(`data:text/javascript;base64,${Buffer.from(`${outputFiles[0].text}\n// ${name}`).toString('base64')}`);
const worker = await realm('worker');
const page = await realm('page');

const PAGE_SEED = 777001;
const WORKER_SEED = 42;
page.setShowSeed(PAGE_SEED);
worker.setShowSeed(WORKER_SEED);

// ── The worker's end: a stand-in plate, the engine's lane, the host's two cases ──
class Frame {
  constructor(n, timestamp, duration) { this.n = n; this.timestamp = timestamp; this.duration = duration; this.displayWidth = 1920; this.displayHeight = 1080; }
}
const LAID = { grid: 768, lookId: 'look-laid', stepRate: 60 };
let log = [];
let made = [];
let gate = null;
let refuse = null;
const standIn = {
  begin: async (o) => {
    log.push({ what: 'begin', o, seed: worker.showSeed(), clock: worker.fixedClock() });
    if (gate) await gate;
    if (refuse === 'begin') throw new Error('no device to lay the look on');
    log.push({ what: 'begun' });
    return { ...LAID };
  },
  step: (audio, timestampUs, durationUs) => {
    if (refuse === 'step') throw new Error('the device was lost in the frame');
    const frame = new Frame(made.length, timestampUs, durationUs);
    log.push({ what: 'step', audio, clock: worker.fixedClock()?.frame ?? null });
    made.push(frame);
    return frame;
  },
  digest: () => ({ frame: made.length, dye: 0.25 }),
  // Settling takes a turn of the loop, as the plate's own takes frames: a lane that answered before it was done would answer with nothing in the log yet.
  settle: async () => { await drained(); log.push({ what: 'settle' }); },
  end: () => { log.push({ what: 'end', fixed: worker.clockIsFixed(), seed: worker.showSeed() }); },
};
let plate = standIn;
const lane = worker.makeRenderLane(() => plate);

/**
 * A message as postMessage carries it: a structured clone, with what is in
 * the transfer list moved (the same object at the far end) and the rest
 * copied. A frame left out of the list is cloned, and a clone of a class's
 * object is a plain one. What it does not model: the sender's frame going
 * dead once moved (a real VideoFrame is detached), which is the Mac's reading.
 */
const pipeFaults = [];
const carried = (m, transfer = []) => {
  // postMessage throws a DataCloneError on an object listed twice to move. Kept and read by a line at the end, so it is a FAIL with its words and not a stack.
  if (new Set(transfer).size !== transfer.length) pipeFaults.push(`${m.type}${m.id === undefined ? '' : ` ${m.id}`}: an object listed twice in the transfer list`);
  const at = new Map(transfer.map((t, i) => [t, i]));
  const plain = (v) => v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype;
  const out = (v) => (at.has(v) ? { moved: at.get(v) } : Array.isArray(v) ? v.map(out) : plain(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, out(x)])) : v);
  const back = (v) => (plain(v) && typeof v.moved === 'number' && Object.keys(v).length === 1 ? transfer[v.moved]
    : Array.isArray(v) ? v.map(back) : plain(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, back(x)])) : v);
  return back(structuredClone(out(m)));
};

let toWorkerCount = 0;
let lastToWorker = null;
/** The host's two cases, as src/engine/workerHost.ts has them (the last line reads that file to say they still are). */
const workerHears = (m) => {
  if (m.type === 'render') {
    lane.take(m.render).then((a) => toPage({ type: 'answer', id: m.id, value: a.value }, a.transfer),
      (err) => toPage({ type: 'answer', id: m.id, error: String(err) }));
  } else if (m.type === 'ask' && m.ask.what === 'digest') {
    Promise.resolve(plate?.digest() ?? null).then((digest) => toPage({ type: 'answer', id: m.id, value: { what: 'digest', digest } }));
  }
};
const toWorker = (m, transfer = []) => { toWorkerCount += 1; lastToWorker = carried(m, transfer); workerHears(lastToWorker); };

// ── The page's end: the hold, and the plate's `hear` for an answer ──
let holding = false;
let heldBack = [];
let notMine = [];
const pageHears = (m) => { if (!render.answer(m)) notMine.push(m); };
const toPage = (m, transfer = []) => { const c = carried(m, transfer); if (holding) heldBack.push(c); else pageHears(c); };
let ids = 1;
let open = true;
const render = page.makeWorkerRender(toWorker, () => ids++, () => open);
const hold = render.hold;

const ASKED = { fps: 30, width: 1920, height: 1080, stepRate: 120, grid: 512, lookId: 'look-asked', digest: true };
const sound = (n) => ({
  frequencyData: new Uint8Array(8), timeDomainData: new Uint8Array(8),
  volume: 0.5, bass: 0.6 + n / 100, mid: 0.3, treble: 0.2, energy: 0.4, spectralCentroid: 0.1, timbre: 0.7, complexity: 0.8, passage: 0.9,
  calibration: { gain: 2 },
  features: { beat: n % 2 === 0, levels: [n, -20, -30], onsets: { kick: { hit: n === 3, strength: 0.5 } }, spectrum: new Float32Array(16) },
});
const fresh = () => { log = []; made = []; gate = null; refuse = null; plate = standIn; };

// ── 1, 2. The controls: nothing carried, nothing crosses ──
page.beginFixedClock(30);
check('control: the page\'s fixed clock is not the worker\'s (two realms, as two threads)',
  page.clockIsFixed() && !worker.clockIsFixed(), `page fixed ${page.clockIsFixed()}, worker fixed ${worker.clockIsFixed()}`);
{
  fresh();
  await lane.take({ act: 'begin', ...ASKED });
  const laidFrom = log[0]?.seed;
  await lane.take({ act: 'end' });
  check('control: a begin that carries no seed lays from the worker\'s own, not the page\'s',
    laidFrom === WORKER_SEED && page.showSeed() === PAGE_SEED, `laid from ${laidFrom}; the page's is ${page.showSeed()}, the worker's ${WORKER_SEED}`);
}

// ── 3. begin, through the hold ──
fresh();
const laid = await hold.begin({ ...ASKED });
{
  const b = log[0];
  check('begin answers with what the plate laid (grid, look, step rate), not what was asked',
    same(laid, LAID), `asked grid ${ASKED.grid} at ${ASKED.stepRate}, answered ${JSON.stringify(laid)}`);
  check('the plate is begun with the render\'s seven settings as the page gave them',
    same(b?.o, ASKED), JSON.stringify(b?.o));
  check('the look is laid from the page\'s seed, set on the worker before the plate begins',
    b?.seed === PAGE_SEED, `seed at begin ${b?.seed}; the page's ${PAGE_SEED}`);
  check('the worker\'s clock is fixed at the render\'s rate before the plate begins, at frame 0',
    same(b?.clock, { fps: 30, frame: 0 }), JSON.stringify(b?.clock));
}

// ── 4..7. Frames ──
const N = 5;
const got = [];
for (let n = 0; n < N; n++) got.push(await hold.step(sound(n), n * 33_333, 33_333));
{
  const steps = log.filter((l) => l.what === 'step');
  check(`${N} steps give ${N} frames, each the worker's own frame (moved, not copied), in order, with its times`,
    got.length === N && got.every((f, n) => f instanceof Frame && f === made[n] && f.n === n && f.timestamp === n * 33_333 && f.duration === 33_333),
    got.map((f) => `${f instanceof Frame ? 'frame' : 'copy'} ${f?.n}@${f?.timestamp}`).join(', '));
  check('the worker\'s clock stands at frame n when frame n is drawn',
    same(steps.map((s) => s.clock), [0, 1, 2, 3, 4]), `clock at each step ${JSON.stringify(steps.map((s) => s.clock))}`);
  const a = steps[3]?.audio;
  check('a frame hears its own sound: the eight bands, the passage, the reading with its onsets',
    !!a && a.bass === 0.63 && a.volume === 0.5 && a.mid === 0.3 && a.treble === 0.2 && a.energy === 0.4 && a.spectralCentroid === 0.1
      && a.timbre === 0.7 && a.complexity === 0.8 && a.passage === 0.9 && a.features?.beat === false && same(a.features?.levels, [3, -20, -30])
      && a.features?.onsets?.kick?.hit === true && same(steps.map((s) => s.audio?.bass), [0.6, 0.61, 0.62, 0.63, 0.64]),
    `frame 3 bass ${a?.bass}, kick ${a?.features?.onsets?.kick?.hit}, levels ${JSON.stringify(a?.features?.levels)}; bass by frame ${JSON.stringify(steps.map((s) => s.audio?.bass))}`);
  check('the sound crosses as an ear\'s does: no spectrum, no bytes, no calibration',
    !!a && a.features && !('spectrum' in a.features) && a.frequencyData.length === 0 && a.timeDomainData.length === 0 && a.calibration === null,
    `spectrum ${a?.features && 'spectrum' in a.features}, bytes ${a?.frequencyData?.length}, calibration ${JSON.stringify(a?.calibration)}`);
}
{
  await hold.step(null, N * 33_333, 33_333);
  const last = log.filter((l) => l.what === 'step').at(-1);
  check('a frame with no sound is drawn with none (null, not a reading of zeros)', last?.audio === null, `the plate was given ${JSON.stringify(last?.audio)}`);
}

// ── 8, 9. Answers by id ──
{
  holding = true;
  const frameAsked = ended(hold.step(sound(6), 6 * 33_333, 33_333));
  const digestAsked = ended(hold.digest());
  await drained();
  const inFlight = heldBack.length;
  const stray = { type: 'answer', id: 9_000_000, value: { what: 'done' } };
  const before = notMine.length;
  const answers = [...heldBack].reverse();
  for (const m of answers) pageHears(m);
  pageHears(stray);
  heldBack = [];
  holding = false;
  const [f, d] = await Promise.all([frameAsked, digestAsked]);
  check('a frame and a digest in flight together each get their own answer, delivered the other way round',
    inFlight === 2 && f.value instanceof Frame && f.value.n === 6 && d.value?.dye === 0.25 && typeof d.value.frame === 'number',
    `${inFlight} in flight; the step got ${f.value instanceof Frame ? `frame ${f.value.n}` : JSON.stringify(f)}, the digest ${JSON.stringify(d.value ?? d)}`);
  check('an answer to somebody else\'s ask is left for the plate, and none of the render\'s is',
    notMine.length === before + 1 && notMine.at(-1)?.id === stray.id, `${notMine.length - before} left for the plate, id ${notMine.at(-1)?.id}`);
  const once = notMine.length;
  for (const m of answers) pageHears(m);
  check('an answer that comes a second time is not taken twice: its id was let go when it was answered',
    notMine.length === once + answers.length, `${notMine.length - once} of ${answers.length} repeats left for the plate`);
}

// ── 10. settle ──
{
  const s = await ended(hold.settle());
  check('settle answers once the plate has settled', !s.refused && log.at(-1)?.what === 'settle', s.refused ?? `the plate's last call: ${log.at(-1)?.what}`);
}

// ── 11. A refused step ──
{
  refuse = 'step';
  const bad = await ended(hold.step(sound(7), 7 * 33_333, 33_333));
  refuse = null;
  const next = await ended(hold.step(sound(8), 8 * 33_333, 33_333));
  check('a step the engine refuses rejects with the engine\'s words, and the next call is its own',
    /the device was lost in the frame/.test(bad.refused ?? '') && next.value instanceof Frame,
    `refused: ${bad.refused}; next: ${next.value instanceof Frame ? `frame ${next.value.n}` : JSON.stringify(next)}`);
}

// ── 12. end ──
{
  const stillFixed = worker.clockIsFixed();
  hold.end();
  await drained();
  const e = log.at(-1);
  check('end gives the worker its clock and its seed back before the plate ends, and leaves the page\'s alone',
    stillFixed && e?.what === 'end' && e.fixed === false && e.seed === WORKER_SEED && !worker.clockIsFixed() && worker.showSeed() === WORKER_SEED
      && page.showSeed() === PAGE_SEED && page.clockIsFixed(),
    `fixed before ${stillFixed}, at the plate's end ${e?.fixed}; the worker's seed ${worker.showSeed()}, the page's ${page.showSeed()}`);
  check('the plate is ended once', log.filter((l) => l.what === 'end').length === 1, `${log.filter((l) => l.what === 'end').length} end(s)`);
}

// ── 13. end behind a begin that has not answered ──
{
  fresh();
  let release;
  gate = new Promise((r) => { release = r; });
  const begun = ended(hold.begin({ ...ASKED }));
  hold.end();
  await drained();
  const early = log.map((l) => l.what).join(' ');
  release();
  await begun;
  await drained();
  const order = log.map((l) => l.what).join(' ');
  check('an end sent while begin is still laying waits for it, then gives the plate back',
    early === 'begin' && order === 'begin begun end' && !worker.clockIsFixed() && worker.showSeed() === WORKER_SEED,
    `while laying: "${early}"; after: "${order}"; worker fixed ${worker.clockIsFixed()}, seed ${worker.showSeed()}`);
}

// ── 14, 15. A begin that fails gives the clock and the seed back ──
{
  fresh();
  plate = null;
  const none = await ended(hold.begin({ ...ASKED }));
  check('a begin with no plate up is refused, with nothing left fixed',
    /the plate is not up/.test(none.refused ?? '') && !worker.clockIsFixed() && worker.showSeed() === WORKER_SEED,
    `${none.refused ?? JSON.stringify(none.value)}; worker fixed ${worker.clockIsFixed()}, seed ${worker.showSeed()}`);
  fresh();
  refuse = 'begin';
  const bad = await ended(hold.begin({ ...ASKED }));
  check('a begin the plate refuses rejects, and the worker\'s clock and seed are given back',
    /no device to lay the look on/.test(bad.refused ?? '') && !worker.clockIsFixed() && worker.showSeed() === WORKER_SEED,
    `${bad.refused ?? JSON.stringify(bad.value)}; worker fixed ${worker.clockIsFixed()}, seed ${worker.showSeed()}`);
}

// ── 16. A second begin with no end between ──
{
  fresh();
  await hold.begin({ ...ASKED });
  page.setShowSeed(PAGE_SEED + 1);
  await hold.begin({ ...ASKED, fps: 60 });
  const second = log.filter((l) => l.what === 'begin')[1];
  hold.end();
  await drained();
  page.setShowSeed(PAGE_SEED);
  check('a second begin lays from its own seed and rate, and the end still gives back the seed from before the first',
    second?.seed === PAGE_SEED + 1 && same(second?.clock, { fps: 60, frame: 0 }) && worker.showSeed() === WORKER_SEED && !worker.clockIsFixed(),
    `second laid from ${second?.seed} at ${JSON.stringify(second?.clock)}; after the end the worker's seed is ${worker.showSeed()}`);
}

// ── A GPU lost in the middle of a render ──
{
  /*
    A mount as `src/engine/mount.ts` leaves its render hold: once its cleanup
    has run the hold is retired and every call says the GPU was lost, and a
    hold that never began a render says "step with no render running". The
    rebuild is a new mount with a new hold in the box, so which of the two
    the lane asks is what the owner reads on the failed render.
  */
  const mount = () => {
    const m = { retired: false, running: false, asked: [] };
    const lost = () => { if (m.retired) throw new Error('the GPU was lost during the render'); };
    m.hold = {
      begin: async () => { lost(); m.running = true; return { ...LAID }; },
      step: (audio, t, d) => {
        m.asked.push('step');
        lost();
        if (!m.running) throw new Error('step with no render running');
        const f = new Frame(made.length, t, d);
        made.push(f);
        return f;
      },
      digest: () => null,
      settle: async () => { m.asked.push('settle'); lost(); },
      end: () => { m.asked.push('end'); if (!m.retired) m.running = false; },
    };
    return m;
  };
  /** One render: begun, one frame drawn, the GPU lost, `then` left in the box; what the next settle, step and end came to. */
  const loseTheGpu = async (then) => {
    fresh();
    const first = mount();
    plate = first.hold;
    await hold.begin({ ...ASKED });
    const drew = (await ended(hold.step(sound(0), 0, 33_333))).value instanceof Frame;
    first.retired = true;
    plate = then?.hold ?? null;
    const settled = await ended(hold.settle());
    const stepped = await ended(hold.step(sound(1), 33_333, 33_333));
    hold.end();
    await drained();
    return { drew, settled, stepped, back: !worker.clockIsFixed() && worker.showSeed() === WORKER_SEED };
  };
  const says = (r) => /the GPU was lost during the render/.test(r.refused ?? '');
  const rebuilt = mount();
  const a = await loseTheGpu(rebuilt);
  check('a GPU lost mid-render and already rebuilt: the frame after it says the GPU was lost, and so does the settle',
    a.drew && says(a.settled) && says(a.stepped), `settle: ${a.settled.refused ?? 'settled, as if nothing had happened'}; step: ${a.stepped.refused ?? 'drew'}`);
  check('the rebuilt plate is asked for none of the lost render\'s frames, only its end, and the clock and seed are back',
    same(rebuilt.asked, ['end']) && a.back, `the rebuilt plate was asked for: ${rebuilt.asked.join(' ') || 'nothing'}; given back ${a.back}`);
  const after = await ended(hold.begin({ ...ASKED }));
  const drew = await ended(hold.step(sound(0), 0, 33_333));
  hold.end();
  await drained();
  check('the next render is the rebuilt plate\'s own: it begins there and draws there',
    !after.refused && drew.value instanceof Frame && same(rebuilt.asked, ['end', 'step', 'end']),
    `${after.refused ?? 'begun'}, ${drew.refused ?? 'drew'}; the rebuilt plate was asked for: ${rebuilt.asked.join(' ')}`);
  const b = await loseTheGpu(null);
  check('a GPU lost mid-render with nothing rebuilt yet says so too, and the clock and seed are back',
    b.drew && says(b.settled) && says(b.stepped) && b.back, `settle: ${b.settled.refused ?? 'settled'}; step: ${b.stepped.refused ?? 'drew'}; given back ${b.back}`);
  fresh();
  const none = await ended(hold.step(sound(0), 0, 33_333));
  check('a step with no render begun is still refused as that', /step with no render running/.test(none.refused ?? ''), none.refused ?? 'drew');
  fresh();
  plate = null;
  const idle = await ended(hold.settle());
  check('a settle with no render begun and no plate up is refused, not answered as settled', /nothing to settle/.test(idle.refused ?? ''), idle.refused ?? 'settled');
}

// ── The worker's own close, with a render still open ──
{
  fresh();
  await lane.take({ act: 'begin', ...ASKED, seed: PAGE_SEED });
  const heldThen = lane.held() && worker.clockIsFixed() && worker.showSeed() === PAGE_SEED;
  lane.close();
  check('a worker that closes in the middle of a render gives its clock and its seed back',
    heldThen && !lane.held() && !worker.clockIsFixed() && worker.showSeed() === WORKER_SEED,
    `held before the close ${heldThen}; after: held ${lane.held()}, fixed ${worker.clockIsFixed()}, seed ${worker.showSeed()}`);
}

// ── 17, 18. A plate that closes, a plate that is not open ──
{
  fresh();
  await hold.begin({ ...ASKED });
  holding = true;
  const waiting = ended(hold.step(sound(0), 0, 33_333));
  await drained();
  render.closed();
  // Raced against the loop's next turn, so a close that rejects nothing reads as a failed line, not a check that never ends.
  const w = await Promise.race([waiting, drained().then(() => ({ refused: 'nothing: the call is still waiting' }))]);
  const before = notMine.length;
  for (const m of heldBack) pageHears(m);
  heldBack = [];
  holding = false;
  check('a call still waiting when the plate closes is rejected, and its late answer is nobody\'s',
    /the plate closed during the render/.test(w.refused ?? '') && notMine.length === before + 1,
    `${w.refused ?? JSON.stringify(w.value)}; ${notMine.length - before} late answer(s) not taken`);
  hold.end();
  await drained();
  open = false;
  const sent = toWorkerCount;
  const usedIds = ids;
  const shut = await Promise.all([ended(hold.begin({ ...ASKED })), ended(hold.step(null, 0, 1)), ended(hold.digest()), ended(hold.settle())]);
  hold.end();
  await drained();
  open = true;
  check('with no worker open every call is refused at once: nothing posted, no id spent, nothing left waiting',
    shut.every((s) => /the plate is not up/.test(s.refused ?? '')) && toWorkerCount === sent && ids === usedIds,
    `${shut.filter((s) => s.refused).length} of 4 refused; ${toWorkerCount - sent} posted, ${ids - usedIds} ids spent`);
}

// ── 19. The hold's shape ──
{
  const own = Object.keys(hold).sort().join(' ');
  const copy = { ...hold, begin: hold.begin };
  check('the hold is one object with its five calls as its own, so a copy laid over it still has them',
    own === 'begin digest end settle step' && render.hold === hold && ['begin', 'step', 'digest', 'settle', 'end'].every((k) => typeof copy[k] === 'function'),
    `own keys: ${own}`);
}

// ── 20. What goes to the worker is plain ──
{
  fresh();
  await hold.begin({ ...ASKED });
  const begin = lastToWorker;
  await hold.step(sound(1), 0, 33_333);
  const step = lastToWorker;
  hold.end();
  await drained();
  check('begin and step go as `render` messages with an id and the seed, and survive JSON whole',
    begin?.type === 'render' && typeof begin.id === 'number' && begin.render.act === 'begin' && begin.render.seed === PAGE_SEED
      && step?.type === 'render' && step.render.act === 'step' && step.id !== begin.id && same(JSON.parse(JSON.stringify(step)), step),
    `begin id ${begin?.id} seed ${begin?.render?.seed}; step id ${step?.id}, ${JSON.stringify(step).length} B`);
}

// ── 21..23. The governor's reading ──
{
  const rungs = [{ grid: 1024, dpr: 2, width: 1024, height: 1024 }, { grid: 512, dpr: 1, width: 512, height: 512 }];
  const g = new worker.QualityGovernor(rungs, 0, 0);
  for (let i = 1; i <= 90; i++) g.sample(1 / 60, 9 + (i % 5), i * 16.7, false, 4, 2, 1);
  const FIELDS = ['rungs', 'rung', 'rungIndex', 'openingRung', 'ambient', 'failedCount', 'stepRate', 'steppedDown', 'postLevel',
    'frameMs', 'paceMs', 'workMs', 'stepMs', 'lagMs', 'drawMs', 'fedCount'];
  let live;
  try { live = structuredClone(g); } catch (err) { live = { refused: String(err) }; }
  const lost = FIELDS.filter((k) => !same(live[k], g[k]));
  check('control: the live governor does not cross a message (its readings are getters)',
    lost.length > 0, `${lost.length} of ${FIELDS.length} readings lost: ${lost.join(', ')}`);
  const crossed = structuredClone(worker.governorReading(g));
  const off = FIELDS.filter((k) => !same(crossed[k], g[k]));
  const extra = Object.keys(crossed).filter((k) => !FIELDS.includes(k));
  check(`the governor's reading crosses with all ${FIELDS.length} readings as the live governor has them, and nothing else`,
    off.length === 0 && extra.length === 0 && crossed.fedCount === 90 && crossed.frameMs > 0,
    off.length || extra.length ? `OFF: ${off.join(', ')} extra: ${extra.join(', ')}` : `fed ${crossed.fedCount}, frame ${crossed.frameMs.toFixed(2)} ms, work ${crossed.workMs.toFixed(2)} ms, rung ${crossed.rungIndex}, ${crossed.stepRate} steps/s`);
  const reading = worker.governorReading(g);
  g.setAmbient(true);
  for (let i = 91; i <= 100; i++) g.sample(1 / 60, 30, i * 16.7, false, 4, 2, 1);
  const later = worker.governorReading(g);
  check('a reading is the governor at that moment: it does not move when the governor does, and the next one has',
    reading.ambient === false && reading.fedCount === 90 && later.ambient === true && later.fedCount === 100
      && reading.rungs !== g.rungs && reading.rungs[0] !== g.rungs[0] && reading.rung !== g.rung,
    `then: ambient ${reading.ambient}, fed ${reading.fedCount}; now: ambient ${later.ambient}, fed ${later.fedCount}`);
}

// ── 24. The wiring, read from the files that carry it ──
{
  // Read with the comments taken out: a call that was commented out is not a call (the skeptic's pass, 2026-12-25: `// renderLane.close();` read as wired).
  const bare = (file) => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
  const host = bare('src/engine/workerHost.ts');
  const plateFile = bare('src/components/plateWorker.ts');
  const song = bare('src/hooks/useSongRender.ts');
  const loop = bare('src/app/loopRender.ts');
  const enc = bare('src/lib/render.ts');
  const count = (s, re) => (s.match(re) ?? []).length;
  const wiring = [
    ['workerHost.ts makes the lane over the engine\'s own hold', /const renderLane = makeRenderLane\(\(\) => acts\.render\(\)\);/.test(host)],
    ['workerHost.ts answers a render by its id, with the frame transferred', /case 'render':\s*renderLane\.take\(m\.render\)\.then\(\s*\(a\) => post\(\{ type: 'answer', id: m\.id, value: a\.value \}, a\.transfer\),/.test(host)],
    ['workerHost.ts answers a refused render by its id', /renderLane\.take\(m\.render\)\.then\([^;]*\(err\) => post\(\{ type: 'answer', id: m\.id, error: String\(err\) \}\),?\s*\);/.test(host)],
    ['workerHost.ts answers the digest ask from the render', /case 'digest': return Promise\.resolve\(acts\.render\(\)\?\.digest\(\) \?\? null\)\.then\(\(digest\) => \(\{ what: 'digest', digest \}\)\);/.test(host)],
    ['workerHost.ts gives the clock and the seed back when the plate closes', /renderLane\.close\(\);/.test(host)],
    ['workerHost.ts pushes the governor\'s reading with the reads', /governor: g \? governorReading\(g\) : null/.test(host)],
    ['plateWorker.ts makes the hold on the plate\'s own post and id counter', /const render = makeWorkerRender\(post, \(\) => nextId\+\+, \(\) => worker !== null && bitmapsCross\);/.test(plateFile)],
    ['plateWorker.ts offers a render\'s answer to the hold before its own asks', /case 'answer': \{\s*if \(render\.answer\(m\)\) return;\s*const once = awaiting\.get\(m\.id\);/.test(plateFile)],
    ['plateWorker.ts hands out the one hold, and none on the Mac\'s door', /render: \(\) => \(worker && bitmapsCross \? render\.hold : null\),/.test(plateFile)],
    ['plateWorker.ts answers governor() with the last reading pushed', /governor: \(\) => \(bitmapsCross \? reads\.governor : null\),/.test(plateFile)],
    ['plateWorker.ts rejects what is waiting when it closes', /done\(null\);\s*render\.closed\(\);/.test(plateFile)],
    ['useSongRender.ts awaits the frame and the digest', count(song, /\bplate\.step\(/g) === count(song, /await plate\.step\(/g) && count(song, /await plate\.step\(/g) > 0 && /\(await plate\.digest\(\)\)/.test(song) && count(song, /plate\.digest\(\)/g) === 1],
    ['loopRender.ts awaits every frame', count(loop, /\bplate\.step\(/g) === count(loop, /await plate\.step\(/g) && count(loop, /await plate\.step\(/g) === 5],
    ['render.ts awaits the frame it is handed', /const frame = await make\(timestampUs, durationUs\);/.test(enc)],
  ];
  const off = wiring.filter(([, ok]) => !ok).map(([name]) => name);
  check('the worker\'s host, the page\'s plate and the three renderers are wired so',
    off.length === 0, off.length ? `OFF: ${off.join('; ')}` : `${wiring.length} read in workerHost.ts, plateWorker.ts, useSongRender.ts, loopRender.ts and lib/render.ts`);
}
page.endFixedClock();

check('the pipe carried nothing a real postMessage would refuse (no object listed twice to move)', pipeFaults.length === 0,
  pipeFaults.length ? pipeFaults.slice(0, 3).join('; ') : `${toWorkerCount} messages to the worker and their answers`);

console.log(failed ? `\n${failed} renderwire check(s) FAILED` : '\nall renderwire checks pass');
process.exit(failed ? 1 : 0);
