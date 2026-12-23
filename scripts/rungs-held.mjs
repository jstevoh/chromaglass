/**
 * A launch opens on the grid this GPU and look last held (PLAN 47p-7c-2s),
 * run by `npm run rungs` through `owedLines`, in a module of its own because
 * rungs.mjs and rungs-120.mjs are past 40 KB.
 *
 * What was reported: Chemical Clock tried 1024² for 3.5 to 4 s on every
 * launch of the owner's 120 Hz Mac before settling at 768², and every look
 * opened at the ladder's start (512²) and spent eight seconds or more
 * climbing to the grid it held the last time. The measured steps were
 * already kept between launches (`StepMemo`, saved per GPU and look by the
 * engine's feed, src/engine/governor.ts), but a measured step only prices a
 * rung for the climb; it did not say where to open.
 *
 * What the lines replay is two launches of the app on one machine, through
 * the engine's own feed (`makeGovernor`: its localStorage store, its keying
 * by GPU and look, its drop on a new solver build), not a governor built by
 * hand: a check that built the governor itself and called `openOnHeld`
 * could pass with the engine never calling it. The first launch is ten
 * minutes of each of the Mac's measured plates (scripts/rungs-measured.mjs
 * says where each number came from) on a fresh store; the second launch
 * builds a new feed on the store the first one left, as a relaunch reads
 * what the last session wrote, and plays the same plate with another seed.
 *
 * `performance.now` is held at the replay's clock while the feed builds its
 * governor (it stamps the governor's start and the launch with it), and
 * `localStorage` is a Map; both are put back at the end.
 *
 * The feed is imported when the lines run, not at the top: it reads
 * `PINNED_RUNG` from sim/stepping.ts, whose imports reach gpu/kit.ts, which
 * reads WebGPU's usage flags as it loads. Node has no WebGPU, so the flags
 * are given their values first (as bubblephysics.mjs does) and the import
 * waits for them; a top-level import would throw before any line of
 * `npm run rungs` ran.
 */
import { readFileSync } from 'node:fs';
import { feed, lavaQuiet, lavaRecording, lavaDear512, clockQuiet, clockRecording, clockBehind } from './rungs-measured.mjs';

const STORE_KEY = 'chromaglass-governor-steps';
const STEP_RATE = 60;

function mapStore() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
}

export async function linesHeld({ check, ladderAt }) {
  globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
  globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
  globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
  globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
  const { makeGovernor } = await import('../src/engine/governor');
  const { setGlobalAmbientMode } = await import('../src/lib/ambient');
  const { rungs: ladder, start } = ladderAt('local', 'strong', 1, { width: 1440, height: 900 });
  const grids = ladder.map((r) => `${r.grid}²@${r.dpr}`).join(' ');
  const opens512 = ladder[start]?.grid === 512 && ladder.some((r) => r.grid === 768 && r.dpr === 1) && ladder.some((r) => r.grid === 1024);

  const hadStore = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const realNow = performance.now;
  let clock = 0;
  performance.now = () => clock * 1000;
  const store = mapStore();
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });

  /** One launch of the app: the engine's feed built on the live store, its governor started fresh as `startWith` does. */
  const launch = ({ gpu = 'gpu A', look }) => {
    clock = 0;
    const refs = {
      governorRef: { current: null },
      stageRef: { current: { width: 1440, height: 900 } },
      gridCapRef: { current: Number.POSITIVE_INFINITY },
      tier: 'local',
      livePresetRef: { current: look },
    };
    const fed = makeGovernor(refs);
    fed.govern({ info: { renderer: gpu, gpuClass: 'strong' } }, true);
    return { fed, refs, g: refs.governorRef.current };
  };
  const stored = (gpu, look) => JSON.parse(store.getItem(STORE_KEY) ?? '{"entries":{}}').entries[`${gpu}\0${look}`];
  const heldText = (e) => (e?.held ? `${e.held.grid}²@${e.held.dpr}` : 'none');
  const sixty = (r) => r.g.stepRate >= STEP_RATE && r.moves.every((m) => m.stepRate >= STEP_RATE);
  const text = (r) => `${r.name}: opens ${r.opened}², ${r.atHalf}² at 0.5 s; ${r.moves.map((m) => `${m.at.toFixed(1)}s ${m.why} ${m.grid}²/${m.stepRate}`).join(' → ') || 'no moves'}; ends ${r.g.rung.grid}²/${r.g.stepRate}, ${r.on1024.toFixed(1)} s on 1024²`;

  try {
    // The engine's feed builds on the same ladder these lines read the Mac's plates on.
    const probe = launch({ gpu: 'probe', look: 'probe' });
    const sameLadder = probe.g.rungs.map((r) => `${r.grid}²@${r.dpr}`).join(' ') === grids;

    const plates = [lavaQuiet, lavaRecording, lavaDear512, clockQuiet, clockRecording, clockBehind];
    const firsts = [];
    const seconds = [];
    for (const [i, plate] of plates.entries()) {
      const look = `look ${i}`;
      const one = launch({ look });
      firsts.push({ name: plate.name, look, opened: one.g.rung.grid, ...feed({ plate: () => plate, seed: 1, given: one.g }), entry: stored('gpu A', look) });
      const two = launch({ look });
      seconds.push({ name: plate.name, opened: two.g.rung.grid, ...feed({ plate: () => plate, seed: 2, given: two.g }) });
    }

    check('47p-7c-2s: the engine\'s feed builds its governor on the ladder these lines read (the Mac\'s 1440×900 window, local, strong) and opens a fresh store at 512²',
      sameLadder && opens512 && probe.g.rung.grid === 512, `feed ${probe.g.rungs.map((r) => `${r.grid}²@${r.dpr}`).join(' ')}, opens ${probe.g.rung.grid}²; lines ${grids}`);

    check('47p-7c-2s: after a first launch of ten minutes, the stored memory for that GPU and look holds the 768² each of the Mac\'s plates settled on, not the 1024² the Clock tried',
      firsts.every((r) => r.g.rung.grid === 768 && r.entry?.held?.grid === 768 && r.entry.held.dpr === 1),
      firsts.map((r) => `${r.name}: ends ${r.g.rung.grid}², stored ${heldText(r.entry)}`).join('; '));

    // "Never takes 1024²" is only a claim on the plates whose first launch did take it (the Clock
    // recording and behind, 2r's lines); the others never try it, so the clause is required to have
    // something to say: at least one first launch spent time on 1024².
    const tried = firsts.filter((r) => r.on1024 > 0).map((r) => r.name);
    check('47p-7c-2s: a second launch of each plate opens on 768² (the grid drawn at 0.5 s), never goes under sixty steps and ends at 768², and the plates whose first launch tried 1024² never take it again (ten minutes, another seed)',
      opens512 && tried.length > 0 && seconds.every((r) => r.opened === 768 && r.atHalf === 768 && r.on1024 === 0 && !r.moves.some((m) => m.grid === 1024) && sixty(r) && r.g.rung.grid === 768),
      `first launches on 1024²: ${tried.join(', ') || 'none'}; ${seconds.map(text).join('; ')}`);

    // The memory is the GPU's and the look's: another GPU, or a look this GPU has not held, opens at the start.
    // Against a control on the same store at the same moment: this GPU on the Clock still opens on 768², so a 512² here is the key, not an empty store.
    const control = launch({ look: 'look 3' });
    const otherGpu = launch({ gpu: 'gpu B', look: 'look 3' });
    const otherLook = launch({ look: 'a look not played' });
    check('47p-7c-2s: another GPU playing the Clock, or this GPU on a look it has not held, opens at the ladder\'s 512² (this GPU on the Clock, the control, opens on 768²)',
      opens512 && control.g.rung.grid === 768 && otherGpu.g.rung.grid === 512 && otherLook.g.rung.grid === 512,
      `gpu A, the Clock: ${control.g.rung.grid}²; gpu B, the Clock: ${otherGpu.g.rung.grid}²; gpu A, a new look: ${otherLook.g.rung.grid}²`);

    // A look applied a moment after the renderer starts (acts.ts sets `livePresetRef` when the saved preset lands) is the one the launch is for.
    const late = launch({ look: 'classic' });
    clock = 2;
    late.refs.livePresetRef.current = 'look 3';
    late.fed.syncLook();
    const lateGrid = late.g.rung.grid;
    const midShow = launch({ look: 'classic' });
    clock = 30;
    midShow.refs.livePresetRef.current = 'look 3';
    midShow.fed.syncLook();
    // The other way round: a launch on a look with a held rung opens on it, and a look this GPU has
    // never held, applied 2 s later, must not inherit that grid: it opens at the ladder's start.
    const handed = launch({ look: 'look 0' });
    const handedOpened = handed.g.rung.grid;
    clock = 2;
    handed.refs.livePresetRef.current = 'a look not played';
    handed.fed.syncLook();
    // Mid-show the memory itself must be the new look's, not only the grid left alone.
    const clockMemo = stored('gpu A', 'look 3');
    const midMemo = midShow.g.memo();
    const swapped = midMemo.held?.grid === 768 && JSON.stringify(midMemo.stepAt) === JSON.stringify(clockMemo?.stepAt ?? null);
    check('47p-7c-2s: the Clock applied 2 s after the renderer starts still opens on its 768²; a look never held, applied 2 s after a launch on a held 768², goes back to 512²; applied 30 s into a show the Clock swaps in its memory and leaves the grid to the climb',
      lateGrid === 768 && handedOpened === 768 && handed.g.rung.grid === 512 && midShow.g.rung.grid === 512 && swapped,
      `2 s: ${lateGrid}²; held 768² then a new look at 2 s: ${handedOpened}² → ${handed.g.rung.grid}²; 30 s: ${midShow.g.rung.grid}², memory held ${midMemo.held ? `${midMemo.held.grid}²` : 'none'}, steps ${swapped ? 'the Clock\'s' : 'not the Clock\'s'}`);

    // A held rung that has grown dear (a heavier build of the look, a hotter GPU) is a wrong guess the governor corrects within seconds.
    const dear768 = { ...clockQuiet, name: 'the Clock with 768² now dear', grids: { ...clockQuiet.grids, 768: { step: 11, lag: 30, misses: 400 } } };
    // And the memory follows: two minutes on the 512² it fell back to, and that is what the next launch opens on.
    const kept = store.getItem(STORE_KEY);
    const wrong = launch({ look: 'look 3' });
    const corrected = { name: dear768.name, opened: wrong.g.rung.grid, ...feed({ plate: () => dear768, seed: 3, given: wrong.g, seconds: 120 }) };
    const after = launch({ look: 'look 3' });
    check('47p-7c-2s: a launch whose held 768² has grown dear opens there, steps down to 512² within 6 s, never under sixty steps, ends at 512², and the next launch opens on 512²',
      corrected.opened === 768 && corrected.moves[0]?.grid === 512 && corrected.moves[0].at <= 6 && sixty(corrected) && corrected.g.rung.grid === 512 && after.g.rung.grid === 512,
      `${text(corrected)}; stored ${heldText(stored('gpu A', 'look 3'))}, the next launch opens ${after.g.rung.grid}²`);

    // A new solver build drops what the old one measured, held rungs included: the new solver measures once. The control is the same store under this build.
    store.setItem(STORE_KEY, kept);
    const sameBuild = launch({ look: 'look 3' });
    store.setItem(STORE_KEY, JSON.stringify({ ...JSON.parse(kept), build: 'older-build' }));
    const rebuilt = launch({ look: 'look 3' });
    check('47p-7c-2s: after a solver build change the Clock opens at 512² again and the old build\'s memory is gone (under this build the same store opens it on 768²)',
      sameBuild.g.rung.grid === 768 && rebuilt.g.rung.grid === 512 && store.getItem(STORE_KEY) === null,
      `this build: ${sameBuild.g.rung.grid}²; an older build: ${rebuilt.g.rung.grid}², store ${store.getItem(STORE_KEY) === null ? 'dropped' : 'kept'}`);

    // ── Held rungs below the ladder's start (PLAN 47p-7c-2x) ──────────────────
    // The six plates above all settle on 768², above the 512² start, so the lines above passed while
    // `openOnHeld` searched only the rungs above start and the Air's second launch (12-18) opened the
    // Clock and Lava Lamp at 512² although their memos held 384² and 256². These plates are stand-ins
    // shaped like that reading, not measured per grid: 512² is over the budget for both (the Air read
    // 200 of 229 frames over 11 ms on the Clock at 512²), 384² fits the Clock, and only 256² fits Lava
    // Lamp. On this ladder (strong, 1440×900) the rungs below 512²@1 are 512²@0.75, 512²@0.5, 384²@0.5
    // and 256²@0.5, so "384²" and "256²" are 384²@0.5 and 256²@0.5. The memories are left by a first
    // launch through the engine's feed, as on the Air, not written by hand: a hand-written memo could
    // hold a rung the governor would never have kept.
    const dear = { step: 11, lag: 22, misses: 400 };
    const clockAir = { name: 'Chemical Clock, 512² over the Air\'s budget', draw: 1.22, grids: { 1024: { step: 40, lag: 100, misses: 900 }, 768: { step: 22, lag: 40, misses: 800 }, 512: dear, 384: { step: 3.4, lag: 5.5, misses: 0 }, 256: { step: 1.6, lag: 4.5, misses: 0 } } };
    const lavaAir = { name: 'Lava Lamp, 512² and 384² over the Air\'s budget', draw: 0.94, grids: { 1024: { step: 40, lag: 100, misses: 900 }, 768: { step: 22, lag: 40, misses: 800 }, 512: dear, 384: dear, 256: { step: 2.6, lag: 5, misses: 0 } } };
    const rungText = (g) => `${g.rung.grid}²@${g.rung.dpr}`;
    const at = (g, grid, dpr) => g.rung.grid === grid && g.rung.dpr === dpr;
    const below = [{ plate: clockAir, look: 'the Clock (Air)', grid: 384 }, { plate: lavaAir, look: 'Lava Lamp (Air)', grid: 256 }];
    for (const b of below) {
      const one = launch({ look: b.look });
      b.first = { name: b.plate.name, opened: one.g.rung.grid, ...feed({ plate: () => b.plate, seed: 4, given: one.g }) };
      b.entry = stored('gpu A', b.look);
      const two = launch({ look: b.look });
      b.opened = rungText(two.g);
      b.second = { name: b.plate.name, opened: two.g.rung.grid, ...feed({ plate: () => b.plate, seed: 5, given: two.g }) };
      // The look arrives 2 s after the renderer starts, on a launch that opened on 'classic'.
      const late = launch({ look: 'classic' });
      clock = 2;
      late.refs.livePresetRef.current = b.look;
      late.fed.syncLook();
      b.late = rungText(late.g);
    }
    const [clk, lava] = below;
    check('47p-7c-2x: a first launch through the engine\'s feed leaves the Clock\'s memory holding 384²@0.5 and Lava Lamp\'s 256²@0.5, the rungs below the 512² start these plates settle on',
      clk.entry?.held?.grid === 384 && clk.entry.held.dpr === 0.5 && lava.entry?.held?.grid === 256 && lava.entry.held.dpr === 0.5,
      below.map((b) => `${b.plate.name}: ends ${rungText(b.first.g)}, stored ${heldText(b.entry)}`).join('; '));
    check('47p-7c-2x: a second launch opens directly on the held rung below start, the Clock on 384²@0.5 and Lava Lamp on 256²@0.5, both on a fresh launch and when the look arrives 2 s after the renderer starts',
      clk.opened === '384²@0.5' && clk.late === '384²@0.5' && lava.opened === '256²@0.5' && lava.late === '256²@0.5',
      below.map((b) => `${b.plate.name}: fresh ${b.opened}, look at 2 s ${b.late}`).join('; '));
    check('47p-7c-2x: under the same load the second launch holds its rung for ten minutes with no move (the first launch walked down to it)',
      below.every((b) => b.second.moves.length === 0 && b.second.g.rung.grid === b.grid && b.first.moves.length > 0),
      below.map((b) => `${b.plate.name}: first ${b.first.moves.map((m) => `${m.at.toFixed(1)}s ${m.grid}²`).join(' → ') || 'no moves'}; second ${b.second.moves.length} moves, ends ${rungText(b.second.g)}`).join('; '));

    // A look never held, applied 2 s after a launch on the held 384², undoes to the ladder's start; the Clock
    // applied 30 s into a show swaps in its memory and leaves the grid at 512²@1.
    const handedBelow = launch({ look: clk.look });
    const handedBelowOpened = rungText(handedBelow.g);
    clock = 2;
    handedBelow.refs.livePresetRef.current = 'a look not played';
    handedBelow.fed.syncLook();
    const midBelow = launch({ look: 'classic' });
    clock = 30;
    midBelow.refs.livePresetRef.current = clk.look;
    midBelow.fed.syncLook();
    const midBelowMemo = midBelow.g.memo();
    check('47p-7c-2x: a look never held, applied 2 s after a launch on the held 384²@0.5, goes back to 512²@1; the Clock applied 30 s into a show swaps in its memory (held 384²) and leaves the grid at 512²@1',
      handedBelowOpened === '384²@0.5' && at(handedBelow.g, 512, 1) && at(midBelow.g, 512, 1) && midBelowMemo.held?.grid === 384,
      `held 384² then a new look at 2 s: ${handedBelowOpened} → ${rungText(handedBelow.g)}; 30 s: ${rungText(midBelow.g)}, memory held ${midBelowMemo.held ? `${midBelowMemo.held.grid}²@${midBelowMemo.held.dpr}` : 'none'}`);

    // A faster launch than the memory remembers (a cooler machine, a lighter build of the look): the
    // steps read far under what the memo kept, `MEMO_DRIFT` clears the stale memory, and the plate climbs
    // back to the ladder's start. The memory is put back after, for the lines below.
    //
    // The drawing here costs what it costs per pixel: `clockQuiet.draw` is the Mac's reading at the full
    // pixels, and `feed` hands the same number on every rung, so a plate opened at half the pixels was
    // read as drawing 1.22 ms there, priced at four times that back at full pixels and never climbed
    // past 512²@0.5 (a review found it ending there, the memory keeping 512²@0.5, below the start, and
    // the line green on "512² or above"). Scaled by the pixels' share, as a drawing is, the plate climbs
    // back to the start's own pixels, and the line asks for them, not the grid alone.
    const keptBelow = store.getItem(STORE_KEY);
    const fast = launch({ look: clk.look });
    const fastOpened = rungText(fast.g);
    const faster = { name: 'the Clock on a faster launch', opened: fast.g.rung.grid, ...feed({ plate: () => ({ ...clockQuiet, draw: clockQuiet.draw * fast.g.rung.dpr ** 2 }), seed: 6, given: fast.g, seconds: 120 }) };
    const backAt = faster.moves.find((m) => m.grid >= 512)?.at ?? Infinity;
    const fastHeld = fastEntry => !fastEntry?.held || (fastEntry.held.grid >= 512 && fastEntry.held.dpr === 1);
    const fastEntry = stored('gpu A', clk.look);
    check('47p-7c-2x: a faster launch opened on the held 384²@0.5 clears the stale memory (MEMO_DRIFT) and climbs back to 512² or above within 30 s and to the start\'s full pixels by the end, never under sixty steps, and the store holds no rung below the start',
      fastOpened === '384²@0.5' && backAt <= 30 && faster.g.rung.grid >= 512 && faster.g.rung.dpr === 1 && sixty(faster) && fastHeld(fastEntry),
      `${text(faster)}; back at 512² at ${backAt.toFixed(1)} s; stored ${heldText(fastEntry)}`);
    store.setItem(STORE_KEY, keptBelow);

    // What opening below start leaves alone: the ladder's start (renders open there), "stepped down"
    // (a launch that opened on its own memory has not found less room this session), the visualizer's
    // out-of-memory cap, an ambient plate, and a rung this session could not build.
    const held384 = launch({ look: clk.look });
    const capped = (() => {
      clock = 0;
      const refs = { governorRef: { current: null }, stageRef: { current: { width: 1440, height: 900 } }, gridCapRef: { current: 256 }, tier: 'local', livePresetRef: { current: clk.look } };
      const fed = makeGovernor(refs);
      fed.govern({ info: { renderer: 'gpu A', gpuClass: 'strong' } }, true);
      return refs.governorRef.current;
    })();
    setGlobalAmbientMode(true);
    let ambientLaunch;
    try { ambientLaunch = launch({ look: clk.look }); } finally { setGlobalAmbientMode(false); }
    // A rung that failed to allocate this session is never opened on again: the Clock opens on 384², the
    // solver will not build there (`failRung`, as the engine does on an out-of-memory, which steps to 256²),
    // and a look with the same held rung applied 2 s later must not put the plate back on the 384² that
    // failed. The step-down a failure makes is this plate's own verdict, not the memo's, so the look leaves
    // it where it is (at 256²) rather than undoing it to the start, as it undoes a memo's opening. The
    // control is the same look change with nothing failed, which does open on 384².
    const twin = 'the Clock (Air), a second key';
    const memoNow = JSON.parse(store.getItem(STORE_KEY));
    memoNow.entries[`gpu A\0${twin}`] = memoNow.entries[`gpu A\0${clk.look}`];
    store.setItem(STORE_KEY, JSON.stringify(memoNow));
    const failedLaunch = launch({ look: clk.look });
    clock = 1;
    const failedDown = failedLaunch.g.failRung(clock);
    clock = 2;
    failedLaunch.refs.livePresetRef.current = twin;
    failedLaunch.fed.syncLook();
    const twinControl = launch({ look: clk.look });
    clock = 2;
    twinControl.refs.livePresetRef.current = twin;
    twinControl.fed.syncLook();
    check('47p-7c-2x: opening on the held 384²@0.5 leaves the opening rung at 512² and "stepped down" false; a 256² cap still opens at or under 256²; an ambient plate refuses the held rung and opens at 512²@1; after the held 384² fails to build, a look change keeps the plate below it at 256²@0.5, never back on 384² (the same look change with nothing failed opens on 384²@0.5)',
      at(held384.g, 384, 0.5) && held384.g.openingRung.grid === 512 && held384.g.steppedDown === false && capped.rung.grid <= 256
        && at(ambientLaunch.g, 512, 1) && failedDown && at(failedLaunch.g, 256, 0.5) && at(twinControl.g, 384, 0.5),
      `opens ${rungText(held384.g)}, opening rung ${held384.g.openingRung.grid}², stepped down ${held384.g.steppedDown}; cap 256: ${rungText(capped)}; ambient: ${rungText(ambientLaunch.g)}; failed 384² then the twin look: ${rungText(failedLaunch.g)}; control: ${rungText(twinControl.g)}`);
    // The frame matches the governor to the live look before it picks the grid: a saved look that lands
    // before frame 1 must not have the solver allocate the default look's grid first and then rebuild on
    // the held one. The engine's frame cannot run in node (and `npm run rungs` runs a bundle from the
    // repository's root, so the path is the working folder's), so this reads the frame's source and holds the
    // order: the `syncLook()` call comes before the `gridFrame(` call in the frame body, and the call is
    // still there (a refactor that drops it, or moves it below the grid, is what turns this red). The call is
    // guarded by `governed`, which is `!rendering` and, since 13-native-film-1, also "the clock is not fixed"
    // (a stepped film freezes the governor so a take keeps one grid), so the guard's definition is held too:
    // a live frame still runs the call, and only a film or a render skips it.
    const loopSrc = readFileSync(`${process.cwd()}/src/engine/frame/loop.ts`, 'utf8');
    const guardAt = loopSrc.indexOf('const governed = !rendering && !clockIsFixed();');
    const syncFound = loopSrc.indexOf('if (governorRef.current && governed) syncLook();');
    const syncAt = guardAt >= 0 && guardAt < syncFound ? syncFound : -1;
    const gridAt = loopSrc.indexOf('const leadGpu = gridFrame(rendering');
    check('47p-7c-2x: the frame matches the governor to the live look (syncLook) before gridFrame picks the solver\'s grid (src/engine/frame/loop.ts)',
      syncAt >= 0 && gridAt >= 0 && syncAt < gridAt,
      `syncLook at character ${syncAt}, gridFrame at ${gridAt}`);
  } finally {
    performance.now = realNow;
    if (hadStore) Object.defineProperty(globalThis, 'localStorage', hadStore);
    else delete globalThis.localStorage;
  }
}
