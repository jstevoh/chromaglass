/**
 * The engine, hosted in its web worker (PLAN 50d-5e).
 *
 * Everything the plate's component does to run the engine on the page, done
 * here from messages instead of props: make the state, the inbox, the
 * plate's helpers and the handle's acts once (`makeEngineState`,
 * `makeInbox`, `makePlate`, `makeActs`, the same calls the component makes),
 * fit the layers to the look (`fitLayers`, the component's effect), and
 * mount the engine on the transferred canvas (`mountEngine`) with a host
 * whose parts are this worker's. Then every message the page sends goes
 * where the component's matching prop or call went:
 *
 *   - `settings`, `desk`, `ear` and the counters' presses to the inbox
 *     (`inbox.take`), as `usePlateInbox` hands them on the page; a `settings`
 *     that moves the layer count fits the layers after it, as the effect did.
 *     A fader's ride (`source: 'ride'`) is the page's `ride` applied there:
 *     the values it lays over the look, kept here and laid by the frame at its
 *     top through the inbox's ride box, as the page's function is. The page
 *     sends one from the fader's own write and when a held write comes due
 *     (`components/plateRide.ts`, 50d-5b-1), so this side only keeps the last.
 *   - the handle's acts as `command`s, one `op` each (`runCommand`); its
 *     questions as `ask`s, answered by id (`answerAsk`), the three a page asks
 *     on every move pushed as `reads` instead (`workerLane.ts`).
 *   - the room's and the film's readings (`scene`) and the tempo (`tempo`)
 *     into the boxes the component lent from its props.
 *   - the hands (`hands`): the pointer is on the page and places each hand
 *     on the plate with the last `shot` this sends every frame; the hands'
 *     state is kept here by the same `makeHands` the page's own plate uses
 *     (PLAN 50d-5e-1), and the cover glass a pinch presses comes as the
 *     engine's `cover` (50d-5e-1b).
 *
 * What the component's setters and callbacks did comes back as messages:
 * the engine's own (`status`, `event`) as `messages.ts` has them, the
 * setters and the closeup's hands on the host's lane. A rebuild (`glEpoch`,
 * a lost device or a new resolution) was React running the mount's effect
 * again: here it is the same unmount and mount, a task later, as React's
 * effect ran after the render that asked for it. After a lost device it
 * waits for one thing more, a new canvas from the page (`canvasAsk`, PLAN
 * 54r-4g; see `rebuild` below).
 *
 *   - the pictures (`picture`, and the `film` command that says which film is
 *     on): the film's and the poured video's frames, a poured still and the
 *     mark, each as a transferred bitmap, where the frame reads its pictures
 *     (`workerPictures.ts`, PLAN 50d-5e-2).
 *   - the projector's and the checks' frame ask (the lane's `draw`) to the
 *     run's `askFrame`, the one the page's plate puts on
 *     `window.__chromaglassFrame` (PLAN 50d-5e-3).
 *   - the ear's own port (the lane's `earPort`, PLAN 50d-5e-6): the ear's
 *     AudioWorklet posts its readings here as well as to the page, and the
 *     frame takes them as the host's `hear` (`workerEar.ts`), over the bands
 *     of the page's last `ear`.
 *   - the Record button's take (the lane's `take`, PLAN 50c-2m): the frame
 *     task that offers each drawn image to the take runs here, and the take
 *     and its capture track are the page's. The page says a take runs and at
 *     what rate; the images its rate keeps go back as `takeFrame`, and the
 *     page asks its track for each (`lib/takeFrame.ts`).
 *
 *   - a song render (PLAN 50d-5c-2, 5e-3b): the renderer's hold on the
 *     plate is `render` messages, each answered by its id (`renderBegun`,
 *     a `renderFrame` whose picture is transferred, `done`), taken one at a
 *     time in the order they were sent (`renderLane.ts`, which also keeps
 *     this thread's fixed clock and seed for the render). A frame's sound
 *     comes with its `step`; the ear's port is not read while one runs
 *     (`frame/fold.ts`). The run's digest is an ask like the rest.
 *   - the governor (PLAN 50d-5e-3b): the handle hands out the object on one
 *     thread; here its readings are copied out with the other answers pushed
 *     ten times a second (`governorReading.ts`).
 *
 * The pad's wall point (`wallToPlate`) is the page's pointer's, from the
 * `shot` (50d-5e-4). The Mac's door takes none of the render yet: its
 * helper's pictures are surfaces, not bitmaps, and its page answers null.
 */
import { makeEngineState } from './state';
import { makeInbox, type Emit } from './inbox';
import { makePlate } from './plate';
import { makeActs } from './acts';
import { mountEngine, type MountLends, type EngineHost } from './mount';
import { makeHands, type Hands } from './hands';
import { makeWorkerPictures, type SurfaceOpener } from './workerPictures';
import { makeWorkerEar } from './workerEar';
import { makeRenderLane } from './renderLane';
import { governorReading } from './governorReading';
import { attachDebug } from './debug';
import { isReportCall } from './reportParts';
import { fitLayers, layersWanted } from './layers';
import { pixelsFrom, sceneFromWire, type Ask, type AnswerValue, type Command } from './messages';
import type { PlateSnapshot } from './handle';
import type { PlateGesture } from './gesture';
import type { installPageGlobals } from './workerGlobals';
import type { ToWorker, FromWorker, WorkerOpen, PageRect } from './workerLane';
import { PatchBay } from '../lib/sceneMap';
import { askLogoReveal } from '../lib/logoReveal';
import { applyCartridgeAsk, carryCartridgeReport } from '../lib/cartridgeBridge';
import * as crashLog from '../lib/crashLog';
import { introCarry } from '../lib/intro';
import { TakeFrames, holdTakeFrames } from '../lib/takeFrame';
import { frameCopied, holdFrameCopies } from '../lib/copies/frameCopies';
import { RECOVERY_TRIES } from '../sim/stepping';
import type { TempoSource } from '../lib/tempo';
import type { VisualizerSettings } from '../types';

type Post = (m: FromWorker, transfer?: Transferable[]) => void;

/**
 * Runs the engine on `open`'s canvas; gives back what takes each later message.
 * `surface` is the Mac helper's alone: it opens the IOSurfaces the Mac app
 * decodes a film into (13-native-6b-3, `workerPictures.ts`); a web worker has
 * none and drops a film sent as a surface.
 */
export function runEngine(
  open: WorkerOpen,
  post: Post,
  globals: ReturnType<typeof installPageGlobals>,
  surface?: SurfaceOpener,
): (m: ToWorker) => void {
  const state = makeEngineState();
  const inbox = makeInbox({ settings: open.settings, desk: open.desk, counts: open.counts }, state);
  const plate = makePlate(state, inbox);
  state.patchRef.current = new PatchBay(open.settings);
  fitLayers(state, plate.noise2D, open.settings);

  const emit: Emit = (out) => post(out);
  // One crash log, the page's (PLAN 50c-2c): the engine's lines and frames go there, not to a ring of this copy's own.
  crashLog.carryTo((carry) => post({ type: 'crashLog', carry }));
  // The opening picture is the page's and this frame loop has no document: say the first frame (`lib/intro.ts`).
  introCarry(() => emit({ type: 'event', at: performance.now(), event: { event: 'plateFrame' } }));
  // What a cartridge's shader compiled to is the page's to show (`lib/cartridgeBridge.ts`, 34a-10b).
  carryCartridgeReport((r) => emit({ type: 'event', at: performance.now(), event: { event: 'cartridge', id: r.id, ok: r.ok, error: r.error } }));
  // The film's acts are the page's (`components/plateFilm.ts`): a worker has no `<video>` (50d-5e-2).
  const noFilm = {
    loadFilmFile: async () => {}, loadFilmUrl: async () => {}, startFilmWindow: async () => {},
    startFilmCamera: async () => ({ label: null, fellBack: false }), clearFilm: () => {}, filmVideoEl: () => null,
  };
  const acts = makeActs(state, inbox, plate, { emit, film: noFilm });
  const pictures = makeWorkerPictures(state, acts, surface);
  // The ear's own port (PLAN 50d-5e-6): the worklet's readings laid over the page's last `ear` (`workerEar.ts`).
  const ear = makeWorkerEar(inbox.heard);
  // A song render's acts, one at a time and answered by id (PLAN 50d-5c-2, `renderLane.ts`). The hold is asked for when
  // a render begins and kept by it: a remount makes a new one, and a render that outlives its plate is told so by the old one's error.
  const renderLane = makeRenderLane(() => acts.render());
  // The checks' read of the pour and the film (`npm run engineworker`, `lib/checkHooks.ts`), in this global as on the page's; and of the ear's port.
  if (new URLSearchParams((globalThis as unknown as { window: { location: URL } }).window.location.search).has('debug')) {
    /*
      With the Logo Reveal's run beside the pictures (PLAN 37x-12e): whether a
      reveal is waiting to pour or lying on the plate. A press made on the page
      has to arrive here to change it, which is what `npm run engineworker`
      reads after pressing.
    */
    (globalThis as unknown as { __cgVideo?: () => unknown }).__cgVideo = () => {
      const run = state.inkTitleRef.current.reveal;
      return { ...pictures.report(), reveal: run ? { pending: !!run.pending, phase: run.phase } : null };
    };
    (globalThis as unknown as { __cgEarPort?: () => unknown }).__cgEarPort = () => ear.state();
  }

  /*
    The canvas: the page's, transferred, with what the pointer and the frame
    read of the element on the page (its box and its shown size), which an
    `OffscreenCanvas` does not have, kept current by `rect`.
  */
  const target = open.target;
  if (target.kind !== 'canvas') throw new Error('the worker draws on a transferred canvas');
  let canvas = target.canvas as OffscreenCanvas;
  let rect: PageRect = open.rect;
  const dress = (c: OffscreenCanvas) => Object.defineProperties(c, {
    clientWidth: { get: () => rect.width },
    clientHeight: { get: () => rect.height },
    getBoundingClientRect: { value: () => new DOMRect(rect.left, rect.top, rect.width, rect.height) },
  });
  dress(canvas);

  // What the component lent from its props, made here (`MountLends`).
  const tempoRef: { current: TempoSource | null } = { current: null };
  let calls = open.calls;
  const lends: MountLends = {
    sceneRef: { current: null },
    filmSenseRef: { current: null },
    tempoRef,
    isDraftRef: { current: open.role === 'draft' },
    ridingRef: { current: { frames: 0, laid: 0, drawn: open.settings } },
    onAimRef: { current: undefined },
    onPinchZoomRef: { current: undefined },
    frameRef: { current: open.frame },
  };
  // The camera's landing calls the page's `onAim` (`frame/macro.ts`); the pinch is the page's pointer's own (50d-5e-1).
  const aim = (x: number, y: number) => post({ type: 'aim', x, y });
  const setCalls = () => { lends.onAimRef.current = calls.aim ? aim : undefined; };
  setCalls();

  const resizers = new Set<() => void>();
  let hands: Hands | null = null;
  let frameAsk: ((ts?: number) => void) | null = null;
  const host: EngineHost = {
    emit,
    // The page's screens hear of the device in the lane's own words; the plate built again is this worker's to do
    // (PLAN 50d-5c-1), after the call that asked returns, since it unmounts the engine that is asking.
    device: (word) => { if (word.type === 'rebuild') rebuild(); else post(word); },
    /*
      The frame's ear: the last `ear` that arrived (PLAN 50d-5d-3), with the
      worklet's own reading laid over it while its port is hearing (50d-5e-6).
    */
    hear: ear.hear,
    onResize: (resize) => { resizers.add(resize); return () => { resizers.delete(resize); }; },
    // The projector's and the checks' frame ask, which the page forwards as the lane's `draw` (50d-5e-3).
    provideFrame: (ask) => { frameAsk = ask; return () => { if (frameAsk === ask) frameAsk = null; }; },
    /*
      The engine's half of the pointer only (PLAN 50d-5e-1): the boxes the
      hands write, kept by `makeHands` from the page's samples. The page's
      half (the events, the camera, the maps) is on the page.
    */
    attachPointer: (_canvas, refs) => {
      hands = makeHands(refs);
      return { detach: () => { hands?.release(); hands = null; } };
    },
    attachDebug,
  };

  let unmount = mountEngine(canvas as unknown as HTMLCanvasElement, state, inbox, plate, lends, host);
  function remount() {
    unmount();
    unmount = mountEngine(canvas as unknown as HTMLCanvasElement, state, inbox, plate, lends, host);
  }
  /*
    The plate built again, on the same canvas for a new resolution and on a
    new one after a lost device (PLAN 54r-4g). When the browser's GPU process
    dies it takes a worker's WebGPU canvas with it: the device comes back,
    the liquid is laid on it and the plate says it recovered, but this thread
    is given no more animation frames for that canvas, so nothing was ever
    drawn on it again and the wall stayed black. A canvas on the page does not
    have this, and there is no telling from in here which kind of loss it was
    (a device destroyed on its own leaves the canvas well), so every loss asks:
    a new canvas costs the page one element, while the plate is dark anyway.
    The build waits for it in `case 'canvas'`. The Mac app's helper draws on
    the app's own surfaces and has no page canvas to be handed, so it builds
    again in place as before.
  */
  function rebuild() {
    if (state.glLostRef.current && !surface) post({ type: 'canvasAsk' });
    else setTimeout(remount, 0);
  }

  // A fader's ride (see the header): what it lays over the look, or nothing.
  let ridden: Partial<VisualizerSettings> = {};
  const ride = (base: VisualizerSettings) => ({ ...base, ...ridden });

  const snapshots = new Map<number, PlateSnapshot | null>();
  const runCommand = (c: Command, at?: number): AnswerValue | null => {
    switch (c.op) {
      case 'pour': acts.pour(c.gust); break;
      case 'applyPreset': acts.applyPreset(c.presetId, c.extras, c.phase); break;
      case 'adoptPreset': acts.adoptPreset(c.presetId, c.extras); break;
      case 'handoff': acts.handoff(c.seconds, c.phase); break;
      case 'handBlend': acts.handBlend(c.blend); break;
      case 'rack': return { what: 'rack', plan: acts.rack(c.seconds, c.back, c.two) };
      case 'deck': acts.deck(c.seconds, c.to); break;
      case 'pinBack': return { what: 'pinBack', pinned: acts.pinBack(c.presetId, c.name) };
      case 'sendBack': acts.sendBack(c.presetId, c.look, c.seconds, c.name, c.extras); break;
      case 'paletteWindow': acts.setPaletteWindow(c.size, c.lead); break;
      case 'injectStyle': acts.setInjectStyle(c.styles); break;
      case 'plateLiquids': acts.setPlateLiquids(c.ids); break;
      case 'harmony': acts.setHarmony(c.indices); break;
      case 'harmonyLock': acts.setHarmonyLock(c.indices, c.recolourSeconds); break;
      case 'evolvePalette': acts.evolvePalette(); break;
      case 'theme': acts.triggerTheme(c.theme, c.energy); break;
      case 'tilt': acts.setExternalTilt(c.x, c.y); break;
      case 'stepDyes': acts.stepDyes(); break;
      case 'pace': acts.pace(c.sample); break;
      case 'pourText': {
        // A bitmap in a web worker, its pixels in the Mac app's helper (13-native-6c-4);
        // pixels cut short on the way are no logo, and the words pour without it.
        const p = c.logo?.picture;
        const px = p?.kind === 'pixels' ? pixelsFrom(p) : null;
        const logo = c.logo && p?.kind === 'bitmap' ? { source: p.bitmap as ImageBitmap, aspect: c.logo.aspect }
          : c.logo && px ? { source: null, pixels: px, aspect: c.logo.aspect } : undefined;
        acts.pourText(c.rows, { colour: c.colour, logo });
        break;
      }
      case 'envelopes': acts.fireEnvelopes(c.velocity, c.from, at); break;
      case 'noteVoice': acts.noteVoice?.(c.event, c.target, at); break;
      case 'film': pictures.film(c.kind); break;
      case 'stopFilm': acts.stopPourVideo(); pictures.pour(null); break;
      case 'clearMark': acts.clearMark(); pictures.clearMark(); break;
      // The Logo Reveal's press, asked again here where the frame that takes it runs (lib/logoReveal.ts, "when the plate is not in this realm").
      case 'logoReveal': askLogoReveal(c.beats); break;
      // The page's ask of the cartridge slot, done here where the frame reads it (lib/cartridgeBridge.ts, "when the plate is not in this realm").
      case 'cartridge': applyCartridgeAsk(c.ask); break;
      case 'stage': acts.setStage(c.size); break;
      case 'snapshot':
        if (c.act === 'take') snapshots.set(c.snapshotId, acts.takeSnapshot?.() ?? null);
        else {
          const snap = snapshots.get(c.snapshotId);
          if (c.act === 'restore' && snap) acts.restoreSnapshot?.(snap);
          if (c.act === 'drop') { snap?.destroy(); snapshots.delete(c.snapshotId); }
        }
        break;
      // The counters' presses and the flick are the inbox's (`inbox.take`), taken before this.
      case 'seed': case 'clear': case 'drain': case 'spinFlick': break;
    }
    return null;
  };

  const debugOf = () => (globalThis as unknown as { chromaglassDebug?: () => Record<string, unknown> }).chromaglassDebug?.() ?? null;
  const answerAsk = (a: Ask): AnswerValue | Promise<AnswerValue> => {
    switch (a.what) {
      case 'kicks': return { what: 'kicks', kicks: acts.kicks() };
      case 'songShape': return { what: 'songShape', report: acts.songShape() };
      case 'macroCentre': return { what: 'macroCentre', centre: acts.macroCentre() };
      case 'layerReport': return { what: 'layerReport', layers: acts.layerReport() };
      case 'motionReport': return { what: 'motionReport', motion: acts.motionReport(), zones: acts.zonesReport() };
      case 'dyeRoom': return { what: 'dyeRoom', room: acts.dyeRoom() };
      case 'describePlate': return { what: 'describePlate', ...acts.describePlate() };
      case 'plateReading': return { what: 'plateReading', reading: acts.plateReading(a.voices) };
      // The render's own record of its run (`mount.ts`), null when none ran or `begin` did not ask for one.
      case 'digest': return Promise.resolve(acts.render()?.digest() ?? null).then((digest) => ({ what: 'digest', digest }));
      // The whole report for an empty key: the page's `chromaglassDebug()` asks for it each time it is called.
      case 'debug': { const d = debugOf(); return { what: 'debug', value: cloneable(a.key ? d?.[a.key] ?? null : d) }; }
      /*
        One of the report's functions, called here where the engine is (PLAN
        50c-2b). The key is checked against the named parts before anything is
        called, so a page can only call what `reportParts.ts` names a read or
        an act; one the report has not built yet (no renderer) answers null.
      */
      case 'debugCall': {
        if (!isReportCall(a.key)) throw new Error(`not one of the report's calls: ${String(a.key)}`);
        const fn = debugOf()?.[a.key];
        if (typeof fn !== 'function') return { what: 'debugCall', value: null };
        return { what: 'debugCall', value: cloneable((fn as (...args: unknown[]) => unknown)(...a.args) ?? null) };
      }
      /*
        The crash report's GPU and frame (PLAN 50c-2e): `start.ts` gives them
        to this thread's copy of the log, so the page's report asks for them
        here when it is made. Both answer later than the rest, the frame by a
        GPU read-back, so they go out when they resolve.
      */
      case 'reportGpu': return crashLog.reportGpu().then((gpu) => ({ what: 'reportGpu', gpu: cloneable(gpu) as Record<string, unknown> | null }));
      case 'reportGrab': return Promise.resolve(crashLog.grabPlateFrame()).then((shot) => ({
        what: 'reportGrab', frame: shot && shot.width && shot.height ? { picture: thinned(shot, a.maxWidth), painted: shot.painted } : null,
      }));
    }
  };

  // What the page asks on every move, pushed ten times a second (`workerLane.ts`).
  const reads = setInterval(() => {
    const g = state.governorRef.current;
    post({ type: 'reads', reads: { kicks: acts.kicks(), macroCentre: acts.macroCentre(), backFree: acts.backFree(), governor: g ? governorReading(g) : null } });
  }, 100);

  /*
    The shot, every frame (`messages.ts`, `ShotMsg`): what the page's pointer
    places a hand with, and the wall's point (PLAN 50d-5e-1, 5e-4). On its
    own animation frame beside the engine's, posted only when it moved, so a
    still plate sends nothing; a turning dish sends its turn each frame,
    which is the point: a hand on a dish turning at a turn a second is a
    sixtieth of a turn off on a shot one frame old, and three on one sent ten
    times a second. With it, when they change, the drawing buffer's size and
    the letterbox (`drawn`, the host's lane).

    And after a frame the wall asked for (`draw` below): a projector over the
    show's window stops this thread's animation frames while the wall goes on
    asking, and a hand from the phone would be placed by the camera and the
    dishes of the moment the window was covered (50d-5e-1e).
  */
  const { macroShotRef, rotationAnglesRef, layer1ViewRef, stageRef } = state;
  let shotFrame = 0, shotId = 0;
  let sent: { cx: number; cy: number; zoom: number; whip: number; dishSpread?: number; turns: number[]; dx: number; dy: number; vz: number } | null = null;
  let drawnW = -1, drawnH = -1, drawnBoxed = false;
  const tell = () => {
    const s = macroShotRef.current, turns = rotationAnglesRef.current, v = layer1ViewRef.current;
    let same = !!sent && sent.cx === s.cx && sent.cy === s.cy && sent.zoom === s.zoom && sent.whip === s.whip && sent.dishSpread === s.dishSpread
      && sent.dx === v.dx && sent.dy === v.dy && sent.vz === v.zoom && sent.turns.length === turns.length;
    if (same) for (let i = 0; i < turns.length; i++) if (sent!.turns[i] !== turns[i]) { same = false; break; }
    if (!same) {
      sent = { cx: s.cx, cy: s.cy, zoom: s.zoom, whip: s.whip, dishSpread: s.dishSpread, turns: turns.slice(), dx: v.dx, dy: v.dy, vz: v.zoom };
      post({ type: 'shot', frame: ++shotId, at: performance.now(), cx: s.cx, cy: s.cy, zoom: s.zoom, whip: s.whip, dishSpread: s.dishSpread, turns: sent.turns, layer1View: { zoom: v.zoom, dx: v.dx, dy: v.dy } });
    }
    const boxed = !!stageRef.current || !!lends.frameRef.current;
    if (canvas.width !== drawnW || canvas.height !== drawnH || boxed !== drawnBoxed) {
      drawnW = canvas.width; drawnH = canvas.height; drawnBoxed = boxed;
      post({ type: 'drawn', width: drawnW, height: drawnH, boxed });
    }
  };
  const shoot = () => { shotFrame = requestAnimationFrame(shoot); tell(); };
  shotFrame = requestAnimationFrame(shoot);

  return (m: ToWorker) => {
    switch (m.type) {
      case 'settings': {
        if (m.source === 'ride') {
          ridden = m.patch;
          let any = false;
          for (const _ in ridden) { any = true; break; }
          inbox.rideRef.current = any ? ride : undefined;
          inbox.take({ ...m, patch: {} });
          return;
        }
        const was = layersWanted(inbox.settingsPropRef.current);
        inbox.take(m);
        if (layersWanted(inbox.settingsPropRef.current) !== was) fitLayers(state, plate.noise2D, inbox.settingsPropRef.current);
        return;
      }
      case 'desk': inbox.take(m); return;
      case 'ear': ear.page(m); inbox.take(m); return;
      case 'command': {
        if (inbox.take(m)) return;
        try {
          const value = runCommand(m.command, m.at);
          if (m.id !== undefined) post({ type: 'answer', id: m.id, value: value ?? { what: 'done' } });
        } catch (err) {
          if (m.id !== undefined) post({ type: 'answer', id: m.id, error: String(err) });
          else throw err;
        }
        return;
      }
      case 'ask':
        try {
          const value = answerAsk(m.ask);
          if (value instanceof Promise) value.then((v) => post({ type: 'answer', id: m.id, value: v }), (err) => post({ type: 'answer', id: m.id, error: String(err) }));
          else post({ type: 'answer', id: m.id, value });
        } catch (err) { post({ type: 'answer', id: m.id, error: String(err) }); }
        return;
      // `at` is the page's clock, which this worker's `performance.now()` is shifted onto (workerGlobals.ts).
      case 'gesture': acts.applyGesture(m.gesture as PlateGesture, m.at); return;
      case 'scene': {
        const box = m.which === 'room' ? lends.sceneRef : lends.filmSenseRef;
        if (box) box.current = m.reading ? sceneFromWire(m.reading) : null;
        return;
      }
      case 'tempo': {
        // The page's tempo as the frame reads it (`tick.ts`: its `bpm` and `read`): its last reading, which says when its last beat fell.
        const r = m.reading;
        tempoRef.current = r ? ({ bpm: 60000 / r.period, read: () => r } as unknown as TempoSource) : null;
        return;
      }
      case 'resize':
        globals.resized(m.width, m.height, m.dpr);
        for (const r of resizers) r();
        return;
      case 'rect': rect = m.rect; return;
      // The page's answer to `canvasAsk` (see `rebuild`). This loop's own frame is asked for again too: the ask that was
      // waiting went to the canvas that gets none.
      case 'canvas':
        canvas = m.canvas;
        rect = m.rect;
        dress(canvas);
        drawnW = -1;
        cancelAnimationFrame(shotFrame);
        shotFrame = requestAnimationFrame(shoot);
        remount();
        return;
      case 'frame': lends.frameRef.current = m.frame; return;
      case 'calls': calls = m.calls; setCalls(); return;
      case 'hands': if (hands) for (const sample of m.samples) hands.take(sample); return;
      case 'tilt': { const ext = state.externalTiltRef.current; ext.x = m.x; ext.y = m.y; ext.at = m.at; return; }
      case 'cover': {
        const fluids = state.fluidsRef.current;
        if (m.layer === null) { for (const f of fluids) if (f) f.coverHand = 0; }
        else { const f = fluids[m.layer]; if (f) f.coverHand = m.hand; }
        return;
      }
      case 'picture': pictures.picture(m); return;
      case 'draw': frameAsk?.(m.ts); tell(); return;
      case 'earPort': ear.port(m.port); return;
      case 'handMark': ear.hand(m.at); return;
      case 'visibility': globals.visibility(m.visibility); return;
      case 'media': globals.media(m.media); return;
      case 'license': state.reladderRef.current(); state.resizeRef.current(); return;
      // The page's take (lib/takeFrame.ts, PLAN 50c-2m). A take is asked for a frame from the frame task, and the
      // frame task is here while the take and its capture track are the page's: until this word a worker's copy of
      // that module held no take, so the tap after each draw offered the image to nothing and a worker's film was
      // one frame (`npm run workertake`: 0 asks for 6 images drawn, 6 of 6 with the engine on the page). So the
      // take's half that judges is held here, at the page's frame rate, on the clock of the images as they are
      // drawn, and each image it keeps is a `takeFrame` the page asks its track with.
      case 'take': holdTakeFrames(m.fps ? new TakeFrames(m.fps, () => post({ type: 'takeFrame' })) : null); return;
      // The page's other copies of the wall (lib/copies, PLAN 50d-5e-8), broken here for the take's own reason.
      case 'copies': holdFrameCopies(m.wants, (stack) => post({ type: 'copyFrame', stack }, stack ? [stack] : [])); return;
      case 'copied': frameCopied(); return;
      case 'retry':
        // One direct try: the performer already waited out the ladder to reach
        // "The GPU stopped", so a dead GPU brings the page straight back instead
        // of hiding it behind another two minutes (PLAN 55-20a).
        state.recoveryTriesRef.current = RECOVERY_TRIES;
        state.gpuSupportedRef.current = null;
        state.glLostRef.current = true;
        post({ type: 'lost', lost: true });
        post({ type: 'failure', failure: null });
        rebuild();
        return;
      case 'close':
        clearInterval(reads);
        cancelAnimationFrame(shotFrame);
        holdTakeFrames(null); holdFrameCopies(null);
        unmount();
        pictures.close();
        ear.close();
        renderLane.close();
        close();
        return;
      /*
        A song render's act (PLAN 50d-5c-2). The lane takes them in the order
        they came and answers each when it is done, so the answer is posted
        from its promise and not from here; a frame's picture goes with its
        answer by transfer, never as a copy. An act that fails answers its id
        with the error, which the page's hold throws to the renderer, the
        same as the throw it gets from the plate on one thread.
      */
      case 'render':
        renderLane.take(m.render).then(
          (a) => post({ type: 'answer', id: m.id, value: a.value }, a.transfer),
          (err) => post({ type: 'answer', id: m.id, error: String(err) }),
        );
        return;
      // Not taken by a worker (the module's header): the first word and the clock's pings are the Mac door's.
      case 'hello': case 'clock': case 'open': return;
      // The Mac helper's (fingerLane.ts): here the pointer is the page's own and maps its fingers itself.
      case 'fingerMap': return;
      // The Mac app's (macFilm.ts): it plays the film in its own decoder; here the page sends the frames.
      case 'filmPlay': return;
    }
  };
}

/**
 * A report as the structured clone takes it: its functions (the checks'
 * levers) left out, the rest as it is, typed arrays included.
 *
 * Not JSON. The first cut pushed the whole report through JSON four times a
 * second, and the report holds the solvers' typed arrays (a 384² grid is
 * 147,456 numbers each), which JSON writes out one key at a time: on
 * software WebGPU that kept the worker busy from one push to the next, and a
 * worker that is never idle is never given an animation frame, so the plate
 * drew one frame and stopped (found by bisecting the mount, 2026-12-13). So
 * the report is asked for, not pushed, and copied as it is.
 */
/**
 * The report's frame as a `pixels` picture no wider than `maxWidth` (PLAN
 * 50c-2e): every `step`-th pixel of every `step`-th row, the step the
 * smallest whole number that fits. A crash screenshot is read for what is on
 * the plate, not for its grain, and the report shrinks it to that width
 * anyway (`crashLog.ts`, `screenshot`); thinning here keeps a 4K frame's
 * answer at a few megabytes of base64 instead of forty-four.
 */
function thinned(shot: { width: number; height: number; pixels: Uint8Array }, maxWidth: number): { kind: 'pixels'; width: number; height: number; rgba: string } {
  const step = Math.max(1, Math.ceil(shot.width / Math.max(1, maxWidth)));
  const w = Math.floor(shot.width / step), h = Math.floor(shot.height / step);
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const from = ((y * step) * shot.width + x * step) * 4, to = (y * w + x) * 4;
      out[to] = shot.pixels[from]; out[to + 1] = shot.pixels[from + 1]; out[to + 2] = shot.pixels[from + 2]; out[to + 3] = shot.pixels[from + 3];
    }
  }
  let bin = '';
  for (let i = 0; i < out.length; i += 0x2000) bin += String.fromCharCode(...out.subarray(i, i + 0x2000));
  return { kind: 'pixels', width: w, height: h, rgba: btoa(bin) };
}

function cloneable(x: unknown, seen = new WeakMap<object, unknown>()): unknown {
  if (typeof x === 'function') return undefined;
  if (x === null || typeof x !== 'object') return x;
  if (ArrayBuffer.isView(x) || x instanceof ArrayBuffer || x instanceof Date || x instanceof RegExp) return x;
  if (seen.has(x)) return seen.get(x);
  if (Array.isArray(x)) {
    const out: unknown[] = [];
    seen.set(x, out);
    for (const v of x) out.push(cloneable(v, seen));
    return out;
  }
  if (x instanceof Map) {
    const out = new Map();
    seen.set(x, out);
    for (const [k, v] of x) if (typeof v !== 'function' && typeof k !== 'function') out.set(cloneable(k, seen), cloneable(v, seen));
    return out;
  }
  if (x instanceof Set) {
    const out = new Set();
    seen.set(x, out);
    for (const v of x) if (typeof v !== 'function') out.add(cloneable(v, seen));
    return out;
  }
  const out: Record<string, unknown> = {};
  seen.set(x, out);
  for (const k of Object.keys(x)) {
    const v = (x as Record<string, unknown>)[k];
    if (typeof v !== 'function') out[k] = cloneable(v, seen);
  }
  return out;
}
