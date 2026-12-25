/**
 * Whether the plate's own state is made once and outside React (PLAN 50d-5a).
 *
 *   npm run enginestate
 *
 * The frame loop's state (the fields' hands, the clocks, the music's memories,
 * the camera, the bubbles, the beads, the chemistry, the governor) was 165
 * `useRef`s in `components/LiquidVisualizer.tsx`. Two things were wrong with
 * that, and this check holds each:
 *
 *   1. A host without React could not make it. The page's worker (50d-5) and
 *      the Mac app's Dawn helper (13-native-6b-5) run the loop with no
 *      component to mount. Now `src/engine/state.ts` makes it with one call.
 *      The check bundles that file alone and requires that nothing from
 *      `react`, `src/components/`, `hooks/` or `app/` is in the bundle (the
 *      engine's contract, src/engine/README.md), then makes the state in
 *      plain Node (no `window`, no `document`, as in a worker) and requires
 *      every field a box with its first value set. The engine's mount
 *      (`src/engine/mount.ts`, 50d-5c), which such a host calls with that
 *      state, is bundled alone and held to the same: none of React's.
 *
 *   2. A `useRef`'s argument is evaluated on every render and dropped after
 *      the first, so each render of the component built some twenty fields
 *      and objects (a 192² chemistry field, two room lattices, the bubbles,
 *      the beads, the sound learner, …) only to throw them away. The
 *      component renders whenever React hands it a setting: ten times a
 *      second while a fader rides (App.tsx's `RIDE_VIEW_MS`), once per desk
 *      knob change. That garbage lands on the thread that draws the plate.
 *      The check renders the component the way React re-renders it and
 *      measures the bytes one re-render makes, the component as it is against
 *      the same component with the state put back as `useRef`s.
 *
 * How it renders without a browser. React's hooks call through one
 * dispatcher object (`H` in React 19's client internals). The check sets its
 * own, which keeps each hook's slot across renders the way React does on an
 * update: `useRef` and `useState` keep the first value and ignore later
 * arguments (but the caller has already evaluated them, which is the point),
 * `useMemo` and `useCallback` recompute on changed dependencies, effects are
 * counted and not run (there is no canvas). Then it calls the component's
 * render function: once to mount, then over and over with the same props,
 * which is the re-render a settings change causes before React diffs anything.
 * If React renames that internal the check fails loudly rather than measuring
 * nothing (the dispatcher must be called).
 *
 * The control ("the state as useRefs") is not an old file from git: it is
 * built from the files as they are, by putting `makeEngineState`'s body back
 * in the component in place of the line that takes it (`box(` back to
 * `useRef(`), so it stays the before of whatever the state grows into. It
 * must make many times the bytes the component makes, or the measurement
 * cannot see a construction in the render at all.
 *
 * Run with `--expose-gc` (the npm script does); a window is collected before
 * it starts and holds every render's result and every argument handed to a
 * hook inside it (the dropped `useRef` arguments are what it hunts), so
 * nothing it measures is freed inside it.
 */
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

// The npm script runs this bundled from node_modules/.cache, so the repository is the working folder, not this file's.
const ROOT = process.cwd();
const COMPONENT = join(ROOT, 'src/components/LiquidVisualizer.tsx');
const STATE = join(ROOT, 'src/engine/state.ts');
const MOUNT = join(ROOT, 'src/engine/mount.ts');
const CACHE = join(ROOT, 'node_modules/.cache/enginestate');
mkdirSync(CACHE, { recursive: true });

/** One re-render of the component may make at most this many bytes: its effects' closures, its JSX and its memo checks, measured 17.2 KB on 2026-12-12 against 801 KB with the state as useRefs, every hook argument held. */
const RENDER_BAR = 32 * 1024;
/** The state put back as useRefs must make at least this many times what the component makes now. */
const CONTROL_RATIO = 4;
const RENDERS = 40;

const checks = [];
const check = (name, ok, detail) => { checks.push({ ok }); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };

const esopts = {
  bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'error', metafile: true,
  loader: { '.wgsl': 'text', '.css': 'empty', '.svg': 'dataurl', '.png': 'dataurl', '.jpg': 'dataurl' },
  define: { 'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true', 'import.meta.env.MODE': '"production"', 'process.env.NODE_ENV': '"production"' },
};

// ── 1. The state alone: no React, no components/, made with no DOM ─────────
{
  const r = await build({ ...esopts, entryPoints: [STATE] });
  const inputs = Object.keys(r.metafile.inputs);
  const bad = inputs.filter((p) => /(^|\/)node_modules\/react(-dom)?\//.test(p) || /(^|\/)src\/(components|hooks|app)\//.test(p));
  check('src/engine/state.ts bundles with nothing from react, src/components/, src/hooks/ or src/app/', inputs.length > 1 && !bad.length,
    bad.length ? bad.slice(0, 4).join(', ') : `${inputs.length} files`);
  // The engine's mount (src/engine/mount.ts, PLAN 50d-5c) is what a worker or the Mac helper will call with that
  // state: it takes the component's helpers as lends typed by the stages, so it too bundles with none of React's.
  const m = await build({ ...esopts, entryPoints: [MOUNT] });
  const mountInputs = Object.keys(m.metafile.inputs);
  const mountBad = mountInputs.filter((p) => /(^|\/)node_modules\/react(-dom)?\//.test(p) || /(^|\/)src\/(components|hooks|app)\//.test(p));
  check('src/engine/mount.ts bundles with nothing from react, src/components/, src/hooks/ or src/app/', mountInputs.length > 20 && !mountBad.length,
    mountBad.length ? mountBad.slice(0, 4).join(', ') : `${mountInputs.length} files`);
  /*
    The engine's web worker (PLAN 50d-5e). Its host (\`workerHost.ts\`) makes the
    state, the inbox, the plate, the acts and the mount as the component does,
    so it too bundles with none of React's. And its door (\`worker.ts\`) must
    load nothing of the engine before the page's globals are in place
    (\`workerGlobals.ts\` says why: modules read \`window\` as they load), so its
    only module imported as it loads is the globals; the host comes by a
    dynamic import. The control is the host's own bundle, which is the engine.
  */
  const h = await build({ ...esopts, entryPoints: [join(ROOT, 'src/engine/workerHost.ts')] });
  const hostInputs = Object.keys(h.metafile.inputs);
  const hostBad = hostInputs.filter((p) => /(^|\/)node_modules\/react(-dom)?\//.test(p) || /(^|\/)src\/(components|hooks|app)\//.test(p));
  check('src/engine/workerHost.ts (the worker\'s engine) bundles with nothing from react, src/components/, src/hooks/ or src/app/',
    hostInputs.length > 20 && hostInputs.some((p) => p.endsWith('src/engine/mount.ts')) && !hostBad.length,
    hostBad.length ? hostBad.slice(0, 4).join(', ') : `${hostInputs.length} files`);
  const door = readFileSync(join(ROOT, 'src/engine/worker.ts'), 'utf8');
  const loaded = [...door.matchAll(/^import\s+(?!type\b)[^;]*?from\s+'([^']+)'/gm)].map((x) => x[1]);
  const dynamic = [...door.matchAll(/import\('([^']+)'\)/g)].map((x) => x[1]);
  const globalsAlone = readFileSync(join(ROOT, 'src/engine/workerGlobals.ts'), 'utf8').match(/^import\s+(?!type\b)/m) === null;
  check('the worker\'s door loads only the page\'s globals as it loads, and the engine after them (worker.ts)',
    loaded.join(',') === './workerGlobals' && globalsAlone && dynamic.includes('./workerHost'),
    `loaded at once: ${loaded.join(', ') || 'nothing'}; the globals import nothing: ${globalsAlone}; loaded after: ${dynamic.join(', ') || 'nothing'}`);
  const file = join(CACHE, 'state.mjs');
  writeFileSync(file, r.outputFiles[0].text);
  const hadWindow = 'window' in globalThis || 'document' in globalThis;
  const { makeEngineState } = await import(file);
  const s = makeEngineState();
  const fields = Object.entries(s);
  const notBoxes = fields.filter(([, v]) => !v || typeof v !== 'object' || !('current' in v));
  const s2 = makeEngineState();
  // A field whose first value is a module's constant (a preset's dye table, the empty melody line) was shared by
  // every component's useRef too and is only ever replaced, never written into; what a call constructs (a class
  // instance, a typed array, a Map) must be its own.
  // Those four are named: grep finds no write into them, only replacements. Any other shared object fails, so a
  // mutable `box([])` that drifted to a module constant is caught even though it is a plain array.
  const SHARED_CONSTANTS = ['harmonyRef', 'presetContractRef', 'plateLiquidsRef', 'melodyLineRef'];
  const made = (v) => v !== null && typeof v === 'object' && (ArrayBuffer.isView(v) || ![Object.prototype, Array.prototype].includes(Object.getPrototypeOf(v)));
  const sharedAll = fields.filter(([k, v]) => v.current !== null && typeof v.current === 'object' && v.current === s2[k].current);
  const shared = sharedAll.filter(([k]) => !SHARED_CONSTANTS.includes(k));
  const constructed = fields.filter(([, v]) => made(v.current)).length;
  check('made in plain Node, as a worker or the Mac helper would (no window, no document)', !hadWindow && fields.length > 100 && !notBoxes.length,
    `${fields.length} boxes${notBoxes.length ? `, not boxes: ${notBoxes.map(([k]) => k).join(', ')}` : ''}`);
  // Two plates (the desk's and the wall's) must not share a field: each call makes its own.
  check('two calls make two states: no object is shared but the four module constants named here', constructed > 20 && !shared.length,
    `${constructed} constructed, ${shared.length ? 'shared: ' + shared.map(([k]) => k).join(', ') : 'none other shared'}; module constants shared as before: ${sharedAll.map(([k]) => k).join(', ') || 'none'}`);

  // The plate's own helpers (src/engine/plate.ts, PLAN 50d-5d): the palette walk, the gestures, the lays, made
  // once by the host beside the state and the inbox and handed to the mount. The mount takes them by type only,
  // so its bundle above does not hold them: they are bundled here, with the state, the inbox and the default
  // settings they are made from, held to the same contract, and made in this same plain Node. Then three reads
  // that they are wired to the state they were handed and not to some other: the palette a layer pours from is
  // that state's, a lay writes that state's live look, and the lay boxes hold the lays themselves.
  const PLATE_ENTRY = [
    "export { makeEngineState } from './src/engine/state.ts';",
    "export { makeInbox } from './src/engine/inbox.ts';",
    "export { makePlate } from './src/engine/plate.ts';",
    "export { makeActs } from './src/engine/acts.ts';",
    "export { wireOf } from './src/engine/macWire.ts';",
    "export { fitLayers } from './src/engine/layers.ts';",
    "export { DEFAULT_SETTINGS } from './src/types.ts';",
  ].join('\n');
  const p = await build({ ...esopts, stdin: { contents: PLATE_ENTRY, resolveDir: ROOT, loader: 'ts' } });
  const plateInputs = Object.keys(p.metafile.inputs);
  const plateBad = plateInputs.filter((q) => /(^|\/)node_modules\/react(-dom)?\//.test(q) || /(^|\/)src\/(components|hooks|app)\//.test(q));
  const hasHelpers = ['palette', 'gesture', 'lay', 'plate'].every((n) => plateInputs.some((q) => q.endsWith(`src/engine/${n}.ts`)));
  check('src/engine/plate.ts (the palette, gestures and lays) bundles with nothing from react, src/components/, src/hooks/ or src/app/',
    hasHelpers && !plateBad.length, plateBad.length ? plateBad.slice(0, 4).join(', ') : `${plateInputs.length} files`);
  const plateFile = join(CACHE, 'plate.mjs');
  writeFileSync(plateFile, p.outputFiles[0].text);
  /*
    The solvers' modules name WebGPU's flag tables as they load, which Node
    does not have: \`layers.ts\` builds plates (50d-5e), so the bundle carries
    them. The flags as the spec numbers them; no GPU is asked for here.
  */
  globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
  globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
  globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
  globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
  const P = await import(plateFile);
  const ps = P.makeEngineState();
  const inbox = P.makeInbox({
    settings: P.DEFAULT_SETTINGS, counts: { seeds: 0, clears: 0, drains: 0 },
    desk: { activeLayer: 0, selectedLiquid: 'water', activeTool: 'dropper', toolAmount: 1, isActive: true, isAutomated: false, output: null, soundBindings: [] },
  }, ps);
  const plate = P.makePlate(ps, inbox);
  const helpers = Object.keys(plate);
  const own = [7, 3, 5];
  ps.harmonyRef.current = own;
  const readsState = plate.harmonyOf(0) === own;
  plate.layPlate('classic');
  const laysState = ps.livePresetRef.current === 'classic' && ps.laidPresetRef.current === 'classic';
  const boxed = plate.layPlateRef.current === plate.layPlate && plate.layPhaseRef.current === plate.layPhase;
  check('the plate\'s helpers are made in plain Node from a state and an inbox, and read and write that state',
    !hadWindow && !('window' in globalThis) && helpers.length >= 25 && readsState && laysState && boxed,
    `${helpers.length} helpers; harmonyOf(0) is the state's palette: ${readsState}; layPlate('classic') sets its live look: ${laysState}; the lay boxes hold the lays: ${boxed}`);

  /*
    The counters an engine opens with (PLAN 50d-5b-3). Seed, Clear and Drain
    were props that count up, and the frame acts when a count passes the one
    it last acted on. A worker's engine is opened on a page that has been
    counting since it loaded: a show rebuilt after a lost GPU, or a plate
    remounted mid-set, opens with the desk at three clears, not none. If
    `open` carried no counts, the worker would count from 0 where the page
    counts from its props, and every report that sets the two side by side
    (`npm run draftwall` holds the wall's `clears` against what the desk
    handed) would read two numbers that never meet. The worker's `open`
    carries them (`WorkerOpen.counts`, 50d-5e); this holds that it does,
    end to end, rather than trusting the field's name:
      - an inbox opened at seeds 3, clears 5, drains 7 starts every box
        there, with nothing pending (each `last*` equal to its count: a
        mid-show open must not clear the plate it opened on);
      - one `clear` command then pends exactly one clear (6 against 5), as
        the frame reads it, and leaves seeds and drains alone;
      - the page passes the inbox's counts to the worker's open, the worker's
        open message carries them, and the worker's host opens its inbox
        with them (the three source lines, each found once).
    A line that only built the inbox at zeros (the one above) cannot tell a
    count carried from a count dropped: zero is what a dropped count reads.
  */
  const mid = P.makeInbox({
    settings: P.DEFAULT_SETTINGS, counts: { seeds: 3, clears: 5, drains: 7 },
    desk: { activeLayer: 0, selectedLiquid: 'water', activeTool: 'dropper', toolAmount: 1, isActive: true, isAutomated: false, output: null, soundBindings: [] },
  }, ps);
  const opened = [mid.seedCountRef.current, mid.clearTriggerRef.current, mid.drainTriggerRef.current,
    mid.lastSeedCount.current, mid.lastClearTrigger.current, mid.lastDrainTrigger.current].join(',');
  const tookClear = mid.take({ type: 'command', at: 1, source: 'desk', command: { op: 'clear' } });
  const afterClear = [mid.seedCountRef.current, mid.clearTriggerRef.current, mid.drainTriggerRef.current,
    mid.lastClearTrigger.current].join(',');
  // Comments stripped first, so a commented-out line does not count as wired (the check's review).
  const src = (f) => readFileSync(join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
  const once = (text, re) => (text.match(new RegExp(re.source, 'g')) ?? []).length === 1;
  const wired = {
    page: once(src('src/components/LiquidVisualizer.tsx'), /counts: \{ seeds: inbox\.seedCountRef\.current, clears: inbox\.clearTriggerRef\.current, drains: inbox\.drainTriggerRef\.current \}/),
    wire: once(src('src/components/plateWorker.ts'), /counts: at\.counts/),
    host: once(src('src/engine/workerHost.ts'), /makeInbox\(\{[^}]*counts: open\.counts/),
    inbox: once(src('src/components/plateInbox.ts'), /counts: \{ seeds: seedCount, clears: clearTrigger, drains: drainTrigger \}/),
  };
  check('an engine opened mid-show counts Seed, Clear and Drain from the page\'s counts, with nothing pending, and one clear pends one (50d-5b-3)',
    opened === '3,5,7,3,5,7' && tookClear === true && afterClear === '3,6,7,5' && wired.page && wired.wire && wired.host && wired.inbox,
    `opened at ${opened} (seeds, clears, drains, then the last acted on); after one clear ${afterClear} (seeds, clears, drains, last clear); `
      + `the page passes them ${wired.page}, the open carries them ${wired.wire}, the worker's host opens with them ${wired.host}, the page's inbox opens with them ${wired.inbox}`);

  /*
    The same open on the Mac's path (PLAN 50d-5b-5). The helper's engine is
    opened by the plain `OpenMsg` the Mac wire makes of the worker's open,
    and that line used to leave the counts behind: the helper counted from
    zero where the page stood at three seeds, five clears and seven drains,
    so its counters never met the page's, and a helper opened mid-show (the
    app reloads its page, or the owner switches the Metal path on after the
    show has run) counted differently from the page it plays for. This runs the real path as far as Node reaches: the worker's open as
    the page builds it goes through `wireOf` and JSON (the line the helper
    reads), and the helper's open (`openApp`) builds its inbox from that line.
    Three things are held:
      - the line carries the page's counts, and an inbox opened from the
        line sits exactly where the one opened from the worker's open sits,
        every count equal to its last-acted value (the inbox seeds both from
        the one reading, so nothing is pending whatever the counts are: what
        this holds is that the line CARRIES the page's 3, 5, 7, which only
        the control below distinguishes from the helper's own zeros);
      - the control: the line as the wire used to make it (the counts
        taken out of the real line, the helper's own zeros put in their place
        as openApp does) opens an inbox whose counts are 0,0,0, which is not
        the page's, so the equality above is a measurement and not zero
        meeting zero;
      - `openApp` takes the line's counts (the one source line, found once)
        and no longer builds the helper's open from literal zeros.
    The helper's engine itself needs Dawn, so that last is a read of the
    source, as the worker's three lines above are; the Swift host edits the
    line's dictionary in place (the target's ids) and keeps its other keys,
    so no native change is needed (DawnPlate.swift, `m["target"] = …`).
  */
  {
    const desk = { activeLayer: 0, selectedLiquid: 'water', activeTool: 'dropper', toolAmount: 1, isActive: true, isAutomated: false, output: null, soundBindings: [] };
    const pageOpen = {
      type: 'open', width: 512, height: 512, dpr: 2, target: { kind: 'canvas', canvas: null }, role: 'show',
      settings: P.DEFAULT_SETTINGS, desk, counts: { seeds: 3, clears: 5, drains: 7 },
      globals: null, rect: { left: 0, top: 0, width: 512, height: 512 }, frame: null, calls: { aim: false, pinch: false },
    };
    const wired = P.wireOf(pageOpen);
    const line = 'line' in wired ? JSON.parse(JSON.stringify(wired.line)) : null;
    const reading = (counts) => {
      const ib = P.makeInbox({ settings: P.DEFAULT_SETTINGS, desk, counts }, P.makeEngineState());
      const pending = [ib.seedCountRef.current - ib.lastSeedCount.current, ib.clearTriggerRef.current - ib.lastClearTrigger.current, ib.drainTriggerRef.current - ib.lastDrainTrigger.current];
      return `${[ib.seedCountRef.current, ib.clearTriggerRef.current, ib.drainTriggerRef.current].join(',')} pending ${pending.join(',')}`;
    };
    const fromWorker = reading(pageOpen.counts);
    const fromLine = line ? reading(line.counts ?? { seeds: 0, clears: 0, drains: 0 }) : 'no line';
    // The control goes through the wire too: the same line with its counts taken out, as the
    // wire made it before 50d-5b-5, read the way openApp reads a line (zeros when it has none).
    const { counts: _dropped, ...bare } = line ?? {};
    const oldLine = line ? reading(bare.counts ?? { seeds: 0, clears: 0, drains: 0 }) : 'no line';
    const lineHasCounts = !!line && JSON.stringify(line.counts) === JSON.stringify(pageOpen.counts);
    const app = src('scripts/dawnplate-app.ts');
    const takes = once(app, /counts: m\.counts \?\? \{ seeds: 0, clears: 0, drains: 0 \}/) && !/counts: \{ seeds: 0, clears: 0, drains: 0 \},/.test(app);
    check('a helper opened mid-show on the Mac wire opens with the page\'s counts, every one met by its last-acted value (50d-5b-5)',
      fromWorker === '3,5,7 pending 0,0,0' && fromLine === fromWorker && lineHasCounts && takes,
      `worker's open ${fromWorker}; the Mac wire's line ${fromLine} (its counts are the page's: ${lineHasCounts}); openApp takes the line's counts ${takes}`);
    check('control: the line without its counts (as the wire used to send it) opens the helper at zeros, not the page\'s counts',
      oldLine === '0,0,0 pending 0,0,0' && oldLine !== fromWorker, `old line ${oldLine} against the page's ${fromWorker}`);
  }

  /*
    The handle's acts (PLAN 50d-5d-1): `engine/acts.ts` was the component's
    `useImperativeHandle`, and the app's every ask of the plate (a Go, the
    palette's lock, Undo's snapshot, a stage for a render) is one of them. A
    worker answers those asks with no page, so the same object must be made
    in plain Node from the state, the inbox and the plate, with only the
    page's two parts lent (its voice and the film; the stage's class and the
    sound were lent too until 50d-5d-2), and each act must write the state it
    was made from. The film's six acts are the page's: what is lent is what
    is given out, not a copy. The stage is told to the page as a `staged`
    event through the voice.
  */
  const actsClean = plateInputs.filter((q) => q.endsWith('src/engine/acts.ts')).length === 1 && !plateBad.length;
  const said = [];
  const film = { loadFilmFile: async () => {}, loadFilmUrl: async () => {}, startFilmWindow: async () => {}, startFilmCamera: async () => {}, clearFilm: () => {}, filmVideoEl: () => null };
  const acts = P.makeActs(ps, inbox, plate, { emit: (m) => said.push(m), film });
  const names = Object.keys(acts);
  acts.adoptPreset('classic');
  const adopted = ps.livePresetRef.current === 'classic' && ps.presetContractRef.current !== null;
  acts.setHarmonyLock([1, 2], 0);
  const locked = ps.harmonyLockRef.current?.join() === '1,2' && ps.harmonyRef.current?.join() === '1,2';
  const lead = ps.paletteWindowRef.current.lead;
  acts.stepDyes();
  const stepped = ps.paletteWindowRef.current.lead === lead + 1;
  // Whether a back look can be pinned (50d-5e-5): a page's plate asks before it answers a pin, so the answer must
  // be the one pinBack itself gives, and must turn with the stage.
  const freeBefore = acts.backFree();
  acts.setStage({ width: 640.4, height: 360 });
  const freeStaged = acts.backFree();
  const free = freeBefore === true && freeStaged === false && acts.pinBack('classic', 'Classic') === false;
  const staged = said.filter((m) => m.type === 'event' && m.event?.event === 'staged').map((m) => m.event.staged);
  const stage = ps.stageRef.current?.width === 640 && staged.join() === 'true';
  acts.sendBack('classic', {}, 1);
  const refused = said.some((m) => m.type === 'event' && m.event?.event === 'backLookCleared');
  const lent = acts.loadFilmFile === film.loadFilmFile && acts.filmVideoEl === film.filmVideoEl;
  check('the handle\'s acts are made in plain Node from the same state, inbox and plate, and write that state',
    actsClean && names.length >= 45 && adopted && locked && stepped && stage && free && refused && lent,
    `${names.length} acts; adoptPreset sets the live look: ${adopted}; setHarmonyLock locks the palette: ${locked}; stepDyes moves the window: ${stepped}; setStage holds the stage and tells the page: ${stage}; the back can be pinned with no stage and not with one, as pinBack answers: ${free}; a back Go during a render is refused aloud: ${refused}; the film's acts are the page's own: ${lent}`);

  /*
    The sound handed over (PLAN 50d-5d-2): the box the page wrote the ear's
    reading into between frames, and lent to the mount and the acts, is the
    inbox's, and an `ear` message is the only way in. Three reads: an ear fills
    it with that reading's numbers (copied, so the ear refilling its reading
    afterwards does not reach the plate: the page sends the ear's own object),
    no ear (`bands: null`) empties it, and while a render holds the plate an
    ear is turned down, which was the page's own check. The control is the box
    before the first ear: empty, so a reading found after it came from the
    message.
  */
  const before = inbox.audioDataRef.current;
  const reading = { onsets: {}, time: 1 };
  const bands = { volume: 0.61, bass: 40, mid: 0.44, treble: 0.31, energy: 0.58, spectralCentroid: 2140, timbre: 0.36, complexity: 0.29, passage: 0.5 };
  const tookEar = inbox.take({ type: 'ear', at: 1, bands, reading });
  const got = inbox.audioDataRef.current;
  bands.volume = 0.99;
  const copied = got?.volume === 0.61 && got?.energy === 0.58 && got?.bass === 40 && got?.features === reading && got?.frequencyData?.length === 0;
  ps.renderingRef.current = { fps: 30, stepRate: 60, frame: 0, width: 64, height: 64, grid: 128, digestOn: false, digest: null };
  inbox.take({ type: 'ear', at: 2, bands: { ...bands, volume: 0.2 }, reading: null });
  const heldInRender = inbox.audioDataRef.current === got;
  /*
    The ear a worker's frame reads at its top (PLAN 50d-5d-3): with no ear of
    its own to ask, the frame reads \`inbox.heard()\`, the last \`ear\` that
    arrived. It is the newest even while a render holds the plate (the frame
    box keeps the render's own song, above), so the moment the render lets go
    the frame hears the room again, not the reading from before the render.
    The control is the frame's box itself, which a render holds back.
  */
  const lastHeard = inbox.heard();
  const newestInRender = lastHeard !== got && lastHeard?.volume === 0.2 && inbox.audioDataRef.current === got;
  ps.renderingRef.current = null;
  inbox.take({ type: 'ear', at: 3, bands: null, reading: null });
  const emptied = inbox.audioDataRef.current === null;
  const heardEmptied = inbox.heard() === null;
  check('the sound handed over is the inbox\'s: an ear message fills it (copied), no ear empties it, a render turns it down',
    before === null && tookEar === true && copied && heldInRender && emptied,
    `empty before the first ear: ${before === null}; the ear's numbers, copied: ${copied}; held through a render: ${heldInRender}; no ear empties it: ${emptied}`);
  check('a worker\'s frame hears the last ear that arrived (50d-5d-3): the newest, render or not, and none after no ear',
    newestInRender && heardEmptied,
    `the newest while a render held the frame's box: ${newestInRender}; emptied by no ear: ${heardEmptied}`);

  /*
    The plate's layers fitted to the look (\`engine/layers.ts\`, PLAN 50d-5e),
    which the component's effect did and a worker does from a \`settings\`
    message: a look of two builds the back plate, a look of one lets it go,
    and a fractional count from a fade is a whole one. Made here in plain Node
    on the state above, as the worker makes it with no React.
  */
  const lay = (n) => { P.fitLayers(ps, plate.noise2D, { ...P.DEFAULT_SETTINGS, layerCount: n }); return ps.fluidsRef.current.length; };
  // The first plate's seeding doses through \`doseLiquid\`, which reads a checks' flag on \`window\` (sim/tools.ts); the worker's globals give it one, so a bare one stands in here for this line only.
  const hadWin = 'window' in globalThis;
  if (!hadWin) globalThis.window = {};
  const seq = [lay(1), lay(2), lay(1.4), lay(1.6), lay(1)];
  if (!hadWin) delete globalThis.window;
  check('the layers fit the look outside React (layers.ts): one, two, a fade\'s 1.4 and 1.6 as whole plates, one again',
    seq.join(',') === '1,2,1,2,1', seq.join(' → '));
}

// ── 2. Bytes one re-render makes ───────────────────────────────────────────
const component = readFileSync(COMPONENT, 'utf8');
const stateText = readFileSync(STATE, 'utf8');
// The component takes the state whole (`state`, which the engine's mount is handed, 50d-5c) and then destructures it.
const take = component.match(/\n  const state = useState\(makeEngineState\)\[0\];\n  const \{\n[\s\S]*?\n  \} = state;\n/);
const bodyStart = stateText.indexOf('export function makeEngineState() {\n');
const bodyEnd = stateText.indexOf('\n  return {\n', bodyStart);
check('the component takes its state from one makeEngineState() on its first render', !!take && bodyStart > 0 && bodyEnd > bodyStart,
  take ? `${take[0].split(',').length - 1} names` : 'no `const state = useState(makeEngineState)[0]; const { … } = state;` in the component');
if (!take || bodyStart < 0) { report(); }
const body = stateText.slice(bodyStart + 'export function makeEngineState() {\n'.length, bodyEnd + 1).replace(/\bbox(?=[<(])/g, 'useRef');
// And the object it returns, as the control's `state` (the mount takes the state whole): the same names, now the useRefs above.
const returned = stateText.slice(bodyEnd + '\n  return '.length, stateText.indexOf('\n  };\n', bodyEnd) + '\n  };'.length);
// The control's imports: every import line of state.ts but its own box/types, re-pointed from src/engine to src/components.
// Both files sit one folder under src/, so the paths read the same; a name the component already imports is left out.
const localsOf = (l) => [...l.replace(/^import\s+(type\s+)?/, '').replace(/\s+from\s+.*$/, '').replace(/[{}]/g, '').split(',')].map((x) => x.trim().replace(/^type\s+/, '').split(/\s+as\s+/).pop()).filter(Boolean);
const componentImports = new Set((component.match(/^import [^;]*;$/gms) || []).flatMap(localsOf));
const stateImports = (stateText.match(/^import [^;]*;$/gm) || []).filter((l) => !/from '\.\/(types|state)'/.test(l)).flatMap((l) => {
  const typeOnly = /^import type /.test(l);
  const from = l.match(/from\s+('[^']+')/)[1];
  const specs = l.replace(/^import\s+(type\s+)?\{?/, '').replace(/\}?\s+from\s+.*$/, '').split(',').map((x) => x.trim()).filter(Boolean)
    .filter((x) => !componentImports.has(x.replace(/^type\s+/, '').split(/\s+as\s+/).pop()));
  return specs.length ? [`import ${typeOnly ? 'type ' : ''}{ ${specs.join(', ')} } from ${from};`] : [];
});
const asRefs = stateImports.join('\n') + '\n' + component.replace(take[0], '\n' + body + '  const state = ' + returned + '\n');

async function bundle(contents, name) {
  // The plate itself, not the exported `LiquidVisualizer`: since 13-native-6b-14i that is a wrapper that
  // remounts the plate when the Mac app takes it back, and one render of it makes a few hundred bytes whatever
  // the plate does. The name is kept so the lines below read as before; a renamed plate fails the bundle aloud.
  const entry = `export { LiquidPlate as LiquidVisualizer } from './__lv'; export * as React from 'react'; export { DEFAULT_SETTINGS } from '../types';`;
  const r = await build({
    ...esopts,
    stdin: { contents: entry, resolveDir: join(ROOT, 'src/components'), loader: 'ts' },
    plugins: [{ name: 'lv', setup(b) {
      b.onResolve({ filter: /^\.\/__lv$/ }, () => ({ path: join(ROOT, 'src/components', `__lv_${name}.tsx`), namespace: 'lv' }));
      b.onLoad({ filter: /.*/, namespace: 'lv' }, () => ({ contents, loader: 'tsx', resolveDir: join(ROOT, 'src/components') }));
    } }],
  });
  const file = join(CACHE, `${name}.mjs`);
  writeFileSync(file, r.outputFiles[0].text);
  return import(file);
}

/** A hooks dispatcher that keeps slots across renders as React's update path does. */
function dispatcher() {
  // `held` keeps every argument a hook is handed while the window is open: a dropped `useRef(new X())` is garbage
  // the moment the call returns, and a scavenge inside the window would free it before the window's end is read.
  const slots = []; let i = 0; let calls = 0; let effects = 0; let held = null;
  const hold = (...a) => { if (held) held.push(a); };
  const same = (a, b) => a && b && a.length === b.length && a.every((x, k) => Object.is(x, b[k]));
  const memo = (f, deps) => { const k = i++; const s = slots[k]; if (s && same(s.deps, deps)) return s.v; slots[k] = { v: f(), deps }; return slots[k].v; };
  const H = {
    useRef(v) { hold(v); calls++; const k = i++; if (!(k in slots)) slots[k] = { current: v }; return slots[k]; },
    useState(init) { hold(init); calls++; const k = i++; if (!(k in slots)) slots[k] = [typeof init === 'function' ? init() : init, () => {}]; return slots[k]; },
    useReducer(r, a, init) { calls++; const k = i++; if (!(k in slots)) slots[k] = [init ? init(a) : a, () => {}]; return slots[k]; },
    useMemo(f, deps) { hold(f, deps); calls++; return memo(f, deps); },
    useCallback(f, deps) { hold(f, deps); calls++; return memo(() => f, deps); },
    useEffect(f, deps) { hold(f, deps); calls++; i++; effects++; }, useLayoutEffect(f, deps) { hold(f, deps); calls++; i++; effects++; }, useInsertionEffect() { calls++; i++; },
    useImperativeHandle(r, f, deps) { hold(f, deps); calls++; i++; }, useDebugValue() {}, useId() { calls++; i++; return ':r0:'; },
    useContext(c) { calls++; return c._currentValue; }, useSyncExternalStore(_s, get) { calls++; i++; return get(); },
    useTransition() { calls++; i++; return [false, (f) => f()]; }, useDeferredValue(v) { calls++; i++; return v; },
  };
  return { H, start() { i = 0; effects = 0; }, hold(list) { held = list; }, get calls() { return calls; }, get effects() { return effects; } };
}

// The GPU modules read WebGPU's flag tables at load; Node has none and nothing here draws, so plain numbers stand in.
for (const [k, n] of [['GPUTextureUsage', 5], ['GPUBufferUsage', 10], ['GPUShaderStage', 3], ['GPUMapMode', 2], ['GPUColorWrite', 5]]) {
  if (!(k in globalThis)) globalThis[k] = new Proxy({}, { get: (_t, p) => (typeof p === 'string' ? 1 << (p.length % n) : undefined) });
}
async function measure(name, contents) {
  const mod = await bundle(contents, name);
  const internals = mod.React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
  const d = dispatcher();
  internals.H = d.H;
  const render = mod.LiquidVisualizer.render;
  const props = { audioData: null, hear: () => null, heardNews: () => () => {}, settings: mod.DEFAULT_SETTINGS, ride: { lay: () => {}, observe: () => {} }, selectedLiquid: 'dye', onEngineStatus: () => {} };
  d.start(); render(props, null); // mount
  for (let k = 0; k < 3; k++) { d.start(); render(props, null); } // warm the update path
  // Each render gets props as a settings change hands them: a new settings object (made before the window, so its
  // own bytes are not counted), so a memo or callback keyed on settings recomputes as it would.
  const each = Array.from({ length: RENDERS }, () => ({ ...props, settings: { ...mod.DEFAULT_SETTINGS } }));
  const keep = []; const held = [];
  const mem = () => { const m = process.memoryUsage(); return m.heapUsed + m.arrayBuffers; };
  globalThis.gc(); globalThis.gc();
  d.hold(held);
  const a = mem();
  for (let k = 0; k < RENDERS; k++) { d.start(); keep.push(render(each[k], null)); }
  const per = (mem() - a) / RENDERS;
  d.hold(null);
  internals.H = null;
  return { per, calls: d.calls, effects: d.effects };
}

const now = await measure('now', component);
const control = await measure('refs', asRefs);
check('the hooks went through the check\'s dispatcher (React\'s internals as the check expects)', now.calls > 50 && control.calls > now.calls,
  `${now.calls} calls now, ${control.calls} with the state as useRefs`);
// The floor: the JSX each render returns is kept, so a reading under 1 KB means the window measured nothing.
check(`one re-render of the plate's component makes at most ${RENDER_BAR / 1024} KB (and more than 1 KB, its JSX)`, now.per >= 1024 && now.per <= RENDER_BAR, `${(now.per / 1024).toFixed(1)} KB`);
check(`control: the same component with its state as useRefs makes ${CONTROL_RATIO}× that or more`, control.per >= CONTROL_RATIO * Math.max(now.per, 1024),
  `${(control.per / 1024).toFixed(1)} KB a render (${(control.per / Math.max(now.per, 1)).toFixed(1)}×); at ten renders a second while a fader rides, ${(control.per * 10 / 1048576).toFixed(1)} → ${(now.per * 10 / 1048576).toFixed(2)} MB a second`);
report();

function report() {
  const failed = checks.filter((c) => !c.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} enginestate checks pass`);
  process.exit(failed.length ? 1 : 0);
}
