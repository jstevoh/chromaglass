/**
 * The plate's engine in a web worker: the page's half (PLAN 50d-5e).
 *
 * Behind `?engine=worker` (and only where the canvas can be handed to a
 * worker and the plate is the wall's, not the desk's draft), the plate
 * component hands its canvas to the engine's worker (`engine/worker.ts`)
 * instead of mounting the engine on the page, and this is everything it then
 * does for the engine from the page:
 *
 *   - `send`: the messages `usePlateInbox` makes from the props, posted to
 *     the worker (held until the worker is open). An `ear` is turned into the
 *     wire's copy here (`wireReading`, the bands as numbers): on the page the
 *     inbox takes the ear's own reading by reference, which a port cannot.
 *   - `open`: transfers the canvas with the props as they are, the page's
 *     globals (`workerGlobals.ts`) and the canvas's box, and from then on
 *     keeps the worker told what only the page sees: the window's size
 *     (`resize`), the canvas's box (`rect`), the tab shown or covered, the
 *     licence changing, and the readings the component's
 *     props hold in refs (the room's and the film's `scene`, the `tempo`),
 *     read twenty times a second and sent when they change. A fader's ride is
 *     the page's object: it is laid on the page and what it changes goes as
 *     a `settings` with `source: 'ride'`, sent as each write is made
 *     (plateRide.ts).
 *   - `handle`: the plate's handle as the app calls it, each act a `command`
 *     and each question answered at once from what the worker last said (the
 *     pushed `reads`, or the last answer to an `ask` this sent the time
 *     before). A dissolve's plan is worked out here on a copy of the stage's
 *     rack clock, which follows the same acts, so `rack` answers at once and
 *     exactly. A song render's calls are `render` messages answered by
 *     id (`plateWorkerRender.ts`, PLAN 50d-5c-2) and the governor is the
 *     reading the worker last pushed (50d-5e-3b); the Mac's door answers
 *     both as a plate does before its canvas is up, its pictures being
 *     surfaces the page's encoder cannot take.
 *   - the pictures (PLAN 50d-5e-2, `plateWorkerPictures.ts`): the film and
 *     the poured video play on this page as they did and their frames go
 *     across as transferred bitmaps, each page frame; a poured still and the
 *     mark once.
 *   - the projector's and the checks' frame ask (`window.__chromaglassFrame`,
 *     PLAN 50d-5e-3), put on the window as the page's plate puts it there
 *     (`plateHost.ts`) and sent as the lane's `draw`, after the videos' new
 *     frames, so a projector drawing the show while this window is covered
 *     (and its own frames stopped) still sees the film move.
 *   - the pointer: the page's half of `engine/pointer.ts` on the canvas,
 *     the same code the page's own plate runs, placing each hand on the
 *     plate with the last `shot` the worker sent and sending the samples as
 *     `hands` (PLAN 50d-5e-1). The closeup's Alt-drag and two-finger camera
 *     call the component's `onAim` and `onPinchZoom` here, with no round
 *     trip; a chord's lent tool goes as a `desk` change, the cover glass's
 *     press as the engine's `cover` (50d-5e-1b). The pad's wall point
 *     (`wallToPlate`) and where the picture sits (`drawnRect`) are the
 *     pointer's maps, answered at once (50d-5e-4).
 *
 * The engine's voice back (`status`, `event`) goes to the component's own
 * `emit`, so the callbacks are called as they are on the page; the setters
 * the mount was lent (`failure`, `lost`) and the camera's landing (`aim`) to
 * the component's callbacks.
 */
import { ENGINE_WIRE_VERSION, wireEar, wireScene, type Command, type EngineIn, type EarMsg, type AnswerValue, type Ask } from '../engine/messages';
import { reportCalls, type ReportArg } from '../engine/reportParts';
import type { Emit, OpenCounts } from '../engine/inbox';
import type { LiquidVisualizerHandle, PlateSnapshot, FilmActs } from '../engine/handle';
import type { EngineState } from '../engine/state';
import { logoPixels, makePagePictures, POUR_PIXELS } from './plateWorkerPictures';
import { makeWorkerRender } from './plateWorkerRender';
import { macEngineDoor, macThread, type EngineThread } from './plateMac';
import { pageGlobals } from '../engine/workerGlobals';
import { makeMacEar, type MacEar } from '../engine/macEar';
import { isPageWord, watchPage } from './pageWords';
import type { ToWorker, FromWorker, WorkerOpen, WorkerReads, PageRect } from '../engine/workerLane';
import { attachPagePointer, type PagePointer, type PointerView, type PointerSink, type PointerBoxes } from '../engine/pointer';
import type { HandSample, ShotMsg } from '../engine/messages';
import type { DeskState } from '../engine/messages';
import { makeRideSender, type RideSender } from './plateRide';
import type { RideLay } from '../lib/ride';
import { rackClock, startRack, startDeckRack } from '../lib/focusDissolve';
import { showNow } from '../lib/showClock';
import { carryLogoReveal } from '../lib/logoReveal';
import { carryCartridge } from '../lib/cartridgeBridge';
import { workerEngineAsked } from '../lib/engineAddress';
import * as crashLog from '../lib/crashLog';
import { carryTakeFrames, keepTakeFrame } from '../lib/takeFrame';
import { carryFrameCopies, keepFrameCopies } from '../lib/copies/frameCopies';
import type { TellDevice } from '../engine/gpuState';
import type { EarPortMaker } from '../lib/tapClock';
import type { SceneReading } from '../lib/sceneSense';
import type { TempoSource, TempoReading } from '../lib/tempo';
import type { VisualizerSettings } from '../types';

/** Whether this plate's engine runs in a worker: asked for, possible here, and the wall's. */
export function engineInWorker(draft: boolean): boolean {
  if (typeof window === 'undefined') return false;
  /*
    The Preview's copy (the draft plate) never goes to a web worker: it is a
    second engine for the minutes a look is being built, and the worker is
    the wall's. On the Mac app's helper it is another matter (PLAN
    13-native-6c-2). There the page asks for no GPU at all (13-native-6c), so
    a draft left on the page was the one plate that still did, and it drew an
    opaque canvas over the app's Metal layer. Where the app gives the draft a
    door of its own (a second helper, `plateMac.ts`), the draft plays there,
    through the same worker plate as the wall; an app with only the wall's
    door leaves it on the page as before.
  */
  if (draft) return !!macEngineDoor(true);
  /*
    The Mac app's helper (PLAN 13-native-6b-7, `plateMac.ts`): a DEBUG build
    started to play the page on its Dawn helper gives the page a door, and
    the wall's plate then goes there whatever the address says, since that
    is all the app was started for. No canvas crosses, so the offscreen
    test below is not this path's.
  */
  if (macEngineDoor()) return true;
  return workerEngineAsked();
}

/** What the page reads, each time, of the props it keeps in refs. */
interface WorkerProps {
  settings: () => VisualizerSettings;
  ride: () => RideLay<VisualizerSettings> | undefined;
  scene: () => SceneReading | null | undefined;
  film: () => SceneReading | null | undefined;
  tempo: () => TempoSource | null | undefined;
  /** The ear's port lending (PLAN 50d-5e-6), asked once the worker is made. */
  earPorts: () => ((make: EarPortMaker) => () => void) | undefined;
}

/** Where the worker's voice goes on the page. */
interface WorkerCalls {
  emit: Emit;
  device: TellDevice;
  aim: () => ((x: number, y: number) => void) | undefined;
  pinch: () => ((zoom: number) => void) | undefined;
  /** The worker needs a new canvas to draw on: put a fresh element on the page and hand it to `renew` (PLAN 54r-4g). */
  canvas: () => void;
}

const now = () => performance.now();
type FrameWindow = { __chromaglassFrame?: (ts?: number) => void };
const rectOf = (el: Element): PageRect => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; };

/** The page's own film and pour, which play here for a worker's plate as for the page's (`plateWorkerPictures.ts`). */
interface WorkerFilm { acts: FilmActs; boxes: Pick<EngineState, 'filmRef' | 'videoPourRef'> }

/**
 * The page's side of one worker plate (see the header).
 *
 * `draft` is the Preview's copy on the Mac app's second helper (PLAN
 * 13-native-6c-2, `engineInWorker`): it opens on the draft's door with the
 * role `draft`, which the engine already knows (no beat in the crash log, no
 * mirror, no frame copies), and on the page it keeps out of what is the
 * wall's alone: the crash report's parts and the checks' `chromaglassDebug`.
 */
export function makeWorkerPlate(props: WorkerProps, calls: WorkerCalls, film: WorkerFilm, draft = false) {
  let worker: EngineThread | null = null;
  // Held with what each transfers (a bitmap held without its transfer would be copied across, and the page's left open).
  let held: [ToWorker, Transferable[]][] | null = [];
  /*
    Whether this plate's thread is the Mac app's door (13-native-6c-5). Under
    the door eight of the worker's words are the page's own (`pageWords.ts`)
    and never reach the helper: `resize` (the app sizes the helper's plate from the canvas's
    `rect`), `frame`, `calls` and `visibility` (the page's canvas's hole,
    callbacks and tab, none of which the helper plate has), `license` (the
    helper reads no page storage), `media`, `handMark` and `canvas` (the app's own
    surfaces are what the helper draws on). `macWire.ts` drops each one, so they did no
    harm, but every one was still built here, run through the door's JSON
    test and counted as kept, and the mount's `frame` and `calls` (held until
    the open, then flushed) left a "stays on the page" line in every show's
    console. Set before the held words are flushed, so those stop here too;
    `macWire`'s drop stays as the backstop for a word this list misses.
  */
  let door = false;
  const post = (m: ToWorker, transfer: Transferable[] = []) => {
    if (door && isPageWord(m)) return;
    if (held) held.push([m, transfer]);
    else worker?.postMessage(m, transfer);
  };

  /** An `ear` as the wire carries it (`messages.ts` `wireEar`, which keeps the tap's `heard`). */
  const postEar = (m: EarMsg) => post(wireEar(m));
  /** The ear's port read on the page, while the plate is the Mac app's helper's (macEar.ts). */
  let macEar: MacEar | null = null;

  /** A message `usePlateInbox` made, as the wire carries it. */
  const send = (m: EngineIn): boolean => {
    if (m.type === 'ear') {
      // On the Mac app's helper the ear's port is read here and goes as its own `ear` lines (macEar.ts, 13-native-6b-15); the page's ten a second go only while it is not live.
      if (macEar && !macEar.page(m)) return true;
      postEar(m);
      return true;
    }
    if (m.type === 'desk') {
      if (m.patch.activeLayer !== undefined) layerNow = m.patch.activeLayer;
      if (m.patch.activeTool !== undefined) toolNow = m.patch.activeTool;
      post(m as ToWorker);
      sendFingerMap();
      return true;
    }
    // The desk's settings go through the ride's sender, which keeps the overlay right on both sides of them (plateRide.ts, 50d-5b-1).
    if (m.type === 'settings' && riding) { riding.desk(() => post(m as ToWorker)); return true; }
    post(m as ToWorker);
    return true;
  };

  // ── The pointer's view of the plate (PLAN 50d-5e-1): the last shot, the buffer, the desk's layer and tool ──
  let shot: Pick<ShotMsg, 'cx' | 'cy' | 'zoom' | 'dishSpread' | 'turns' | 'layer1View'> = { cx: 0.5, cy: 0.5, zoom: 1, turns: [], layer1View: { zoom: 1, dx: 0, dy: 0 } };
  let drawn = { width: 0, height: 0, boxed: false };
  let layerNow = 0;
  let toolNow = 'dropper';
  /** Whether `layerNow` and `toolNow` follow the desk yet: from the first open on, `send` keeps them current. */
  let deskKnown = false;
  /** The fader's ride as it is sent (see `open` and plateRide.ts); what it last sent is laid over the props' settings for the pointer. */
  let riding: RideSender | null = null;
  let pointer: PagePointer | null = null;
  const view: PointerView = {
    shot: () => shot,
    turn: (layer) => shot.turns[layer] || 0,
    layer1View: () => shot.layer1View,
    settings: () => { const base = props.settings(); const ridden = riding?.ridden(); for (const _ in ridden) return { ...base, ...ridden }; return base; },
    layer: () => layerNow,
    tool: () => toolNow,
    size: () => drawn,
    boxed: () => drawn.boxed,
    aim: () => calls.aim(),
    pinchZoom: () => calls.pinch(),
  };
  /*
    The samples an event made, sent as one `hands` once the event's handler
    is done (a touch with three changed fingers is one message). Anything
    else the pointer says sends what is waiting first, so the worker hears
    the hands and the tool's lend in the order the pointer said them.
  */
  let samples: HandSample[] = [];
  /*
    The Mac helper's finger lane (13-native-6b-4, engine/fingerLane.ts) maps
    Swift's fingers with the page's map of its picture: sent on the helper's
    lane whenever it changes (the window, the desk's layer or tool, the
    picture's own shape when a projector's stage comes or goes) and before
    any down, so the lane has it when Swift's next finger lands. Only on the
    Mac (`macFingers`); a worker's pointer is this page's own.
  */
  let macFingers = false;
  let mapSent = '';
  const sendFingerMap = () => {
    if (!macFingers || !pointer) return;
    const map = pointer.fingerMap();
    const key = JSON.stringify(map);
    if (key === mapSent) return;
    mapSent = key;
    post({ type: 'fingerMap', map });
  };
  const flush = () => {
    if (!samples.length) return;
    const batch = samples;
    samples = [];
    if (batch.some((s) => s.phase === 'down')) sendFingerMap();
    post({ type: 'hands', samples: batch });
  };
  const sink: PointerSink = {
    hand: (s) => { if (samples.length === 0) queueMicrotask(flush); samples.push(s); },
    lend: (tool) => { flush(); toolNow = tool; post({ type: 'desk', at: now(), patch: { activeTool: tool as DeskState['activeTool'] } }); },
    cover: (layer, hand) => { flush(); post({ type: 'cover', layer, hand }); },
    // The grab's tip with its own stamp (the let-go's is long past, so the dish is set down at once): the `tilt` command stamps it now.
    tilt: (x, y, at) => { flush(); post({ type: 'tilt', x, y, at }); },
  };
  const boxes: PointerBoxes = {
    pinchRef: { current: null },
    aimDragRef: { current: null },
    aimProbeRef: { current: { downs: 0, altDowns: 0, aims: 0, zoom: 0, hasAim: false } },
  };

  // ── The handle's questions: the last answers, and the asks in flight ──
  let reads: WorkerReads = { kicks: 0, macroCentre: null, backFree: true, governor: null };
  const answers = new Map<string, AnswerValue>();
  const waiting = new Map<number, string>();
  let nextId = 1;
  const asked = <T>(a: Ask, key: string, of: (v: AnswerValue) => T, fallback: T): T => {
    if (![...waiting.values()].includes(key)) {
      const id = nextId++;
      waiting.set(id, key);
      post({ type: 'ask', id, ask: a });
    }
    const v = answers.get(key);
    return v ? of(v) : fallback;
  };
  /*
    An ask whose answer is awaited, not read from the last one (PLAN 50c-2e):
    the crash report's GPU and frame, asked once when the report is made and
    worth nothing a report late. Null after `patience`, or once the plate is
    closed, so a wedged or gone engine never holds the report. Two seconds is
    for what the thread can answer by itself; the frame waits its turn on the
    GPU and is given the report's own patience for it (55-20g).
  */
  const awaiting = new Map<number, (v: AnswerValue | null) => void>();
  const askNow = (a: Ask, patience = 2000): Promise<AnswerValue | null> => new Promise((resolve) => {
    if (!worker) { resolve(null); return; }
    const id = nextId++;
    const done = (v: AnswerValue | null) => { clearTimeout(late); awaiting.delete(id); resolve(v); };
    const late = setTimeout(() => done(null), patience);
    awaiting.set(id, done);
    post({ type: 'ask', id, ask: a });
  });
  const command = (c: Command, at?: number) => post({ type: 'command', at: at ?? now(), source: 'desk', command: c });
  /*
    Whether the open thread takes a bitmap (PLAN 13-native-6c, the wall). A
    worker does. The Mac app's Dawn helper does not: it is another process,
    and its wire dropped every bitmap and every frame ask this file posted,
    after the page had done the work of making them. `npm run metalpage`
    counted, with the app's door on the page and a film and a poured video
    playing: about 110 bitmaps made in three seconds and none carried, and the
    projector's frame ask left on the window for a plate the page does not
    draw. So with the helper as the thread the page makes no bitmap and posts
    no frame ask (`open` below), and says once what the Mac's plate goes
    without, where the wire's own "stays on the page" line used to say it.
  */
  let bitmapsCross = true;
  let withoutSaid = new Set<string>();
  const without = (what: string) => {
    if (withoutSaid.has(what)) return;
    withoutSaid = new Set(withoutSaid).add(what);
    console.info(`[engine mac] ${what} not made on the page: a bitmap cannot cross to the helper (PLAN 13-native-6c; pictures are the surface lane, 13-native-6b-3)`);
  };
  const pictures = makePagePictures(post, film.boxes, () => held === null, () => bitmapsCross, without);
  // A song render's calls and their answers by id (`plateWorkerRender.ts`); ids come from the one counter the asks use.
  const render = makeWorkerRender(post, () => nextId++, () => worker !== null && bitmapsCross);

  // The stage's rack clock, copied (see the header): the plan of a dissolve, at once.
  const rack = rackClock();
  let snapshotId = 1;
  let warned = new Set<string>();
  const notHere = (what: string) => {
    if (warned.has(what)) return;
    warned = new Set(warned).add(what);
    console.warn(`[engine worker] ${what} does not reach the worker's plate yet (PLAN 50d-5e)`);
  };

  const handle: LiquidVisualizerHandle = {
    render: () => (worker && bitmapsCross ? render.hold : null),
    governor: () => (bitmapsCross ? reads.governor : null),
    ...pictures.acts,
    pourText: (rows, opts) => {
      const logo = opts?.logo;
      if (!logo) { command({ op: 'pourText', rows, colour: opts?.colour }); return; }
      /*
        To the Mac app's helper the logo goes as its pixels (13-native-6c-4),
        as the mark does: a bitmap crossed that wire as JSON, which is `{}`.
        One that cannot be read (a picture from another origin) is told to
        `without`, and the words, which are words, pour without it.
      */
      if (!bitmapsCross) {
        const picture = logoPixels(logo, POUR_PIXELS);
        if (!picture) without('the poured words\' logo');
        command({ op: 'pourText', rows, colour: opts?.colour, logo: picture ? { picture, aspect: logo.aspect } : undefined });
        return;
      }
      // The logo's picture by reference, a transferred bitmap (`messages.ts`, `PictureRef`).
      void createImageBitmap(logo.source as ImageBitmapSource).then((bitmap) => post({
        type: 'command', at: now(), source: 'desk',
        command: { op: 'pourText', rows, colour: opts?.colour, logo: { picture: { kind: 'bitmap', bitmap, width: bitmap.width, height: bitmap.height }, aspect: logo.aspect } },
      }, [bitmap]));
    },
    kicks: () => reads.kicks,
    songShape: () => asked({ what: 'songShape' }, 'songShape', (v) => (v as Extract<AnswerValue, { what: 'songShape' }>).report as ReturnType<LiquidVisualizerHandle['songShape']>,
      { now: { energy: 0, section: 'none' }, bar: { beat: 0, bar: 0, phase: 0 }, events: [] } as unknown as ReturnType<LiquidVisualizerHandle['songShape']>),
    macroCentre: () => reads.macroCentre,
    stepDyes: () => command({ op: 'stepDyes' }),
    pace: (sample) => command({ op: 'pace', sample }),
    pour: (gust) => command({ op: 'pour', gust }),
    applyPreset: (presetId, extras, phase) => command({ op: 'applyPreset', presetId, extras, phase }),
    layerReport: () => asked({ what: 'layerReport' }, 'layerReport', (v) => (v as Extract<AnswerValue, { what: 'layerReport' }>).layers, []),
    motionReport: () => asked({ what: 'motionReport' }, 'motionReport', (v) => (v as Extract<AnswerValue, { what: 'motionReport' }>).motion, null),
    zonesReport: () => asked({ what: 'motionReport' }, 'motionReport', (v) => (v as Extract<AnswerValue, { what: 'motionReport' }>).zones ?? null, null),
    dyeRoom: () => asked({ what: 'dyeRoom' }, 'dyeRoom', (v) => (v as Extract<AnswerValue, { what: 'dyeRoom' }>).room, 1),
    describePlate: () => asked({ what: 'describePlate' }, 'describePlate', (v) => {
      const d = v as Extract<AnswerValue, { what: 'describePlate' }>;
      return { contract: d.contract, injectStyles: d.injectStyles, liquids: d.liquids, fromPreset: d.fromPreset };
    }, { contract: null, injectStyles: [], liquids: [], fromPreset: null }),
    adoptPreset: (presetId, extras) => command({ op: 'adoptPreset', presetId, extras }),
    handoff: (seconds, phase) => command({ op: 'handoff', seconds, phase }),
    handBlend: (blend) => command({ op: 'handBlend', blend }),
    rack: (seconds, back, two) => {
      command({ op: 'rack', seconds, back, two });
      // As `rackStage` starts it (lib/stageClocks.ts); which projector leads never depends on the back's dyes.
      return startRack(rack, showNow(), seconds, !back || !two, !!back || !two);
    },
    deck: (seconds, to) => { command({ op: 'deck', seconds, to }); startDeckRack(rack, showNow(), seconds, to); },
    // Answered here and now, as the page's own plate answers: the deck Go that asks goes on by it. The worker's
    // last word on it is at most a tenth of a second old; a pin sent makes it false until the next. The Mac's helper sends no such word, so there it stays yes.
    pinBack: (presetId, name) => {
      if (!reads.backFree) return false;
      command({ op: 'pinBack', presetId, name });
      if (!door) reads = { ...reads, backFree: false };
      return true;
    },
    backFree: () => reads.backFree,
    sendBack: (presetId, look, seconds, name, extras) => command({ op: 'sendBack', presetId, look, seconds, name, extras }),
    setPaletteWindow: (size, lead) => command({ op: 'paletteWindow', size, lead }),
    setInjectStyle: (styles) => command({ op: 'injectStyle', styles }),
    setPlateLiquids: (ids) => command({ op: 'plateLiquids', ids }),
    setHarmony: (indices) => command({ op: 'harmony', indices }),
    setHarmonyLock: (indices, recolourSeconds) => command({ op: 'harmonyLock', indices, recolourSeconds }),
    evolvePalette: () => command({ op: 'evolvePalette' }),
    triggerTheme: (theme, energy) => command({ op: 'theme', theme, energy }),
    applyGesture: (g, at) => post({ type: 'gesture', at: at ?? now(), source: 'desk', gesture: g }),
    // The pointer's map, from the last shot (PLAN 50d-5e-4); the point itself before the canvas is up, as on the page.
    wallToPlate: (u, v, layer, turned = true, reach) => pointer?.wallPoint(u, v, layer ?? layerNow, turned, reach) ?? { x: u, y: v },
    setExternalTilt: (x, y) => command({ op: 'tilt', x, y }),
    drawnRect: () => pointer?.drawnRect() ?? null,
    plateReading: (voices) => asked({ what: 'plateReading', voices }, `plateReading:${voices}`, (v) => (v as Extract<AnswerValue, { what: 'plateReading' }>).reading, null),
    // The film's six acts are the page's own, as for the page's plate; `pump` sends its frames.
    ...film.acts,
    fireEnvelopes: (velocity, from, at) => command({ op: 'envelopes', velocity, from }, at),
    noteVoice: (event, target) => command({ op: 'noteVoice', event, target }, event.at),
    setStage: (size) => command({ op: 'stage', size }),
    takeSnapshot: () => {
      const id = snapshotId++;
      command({ op: 'snapshot', act: 'take', snapshotId: id });
      const snap: PlateSnapshot & { workerSnapshot: number } = { workerSnapshot: id, destroy: () => command({ op: 'snapshot', act: 'drop', snapshotId: id }) };
      return snap;
    },
    restoreSnapshot: (snap) => {
      const id = (snap as PlateSnapshot & { workerSnapshot?: number }).workerSnapshot;
      if (id !== undefined) command({ op: 'snapshot', act: 'restore', snapshotId: id });
    },
  };

  const hear = (m: FromWorker) => {
    switch (m.type) {
      case 'status': case 'event': calls.emit(m); return;
      case 'answer': {
        if (render.answer(m)) return;
        const once = awaiting.get(m.id);
        if (once) { once(m.value ?? null); return; }
        const key = waiting.get(m.id);
        waiting.delete(m.id);
        if (key && m.value) answers.set(key, m.value);
        if (m.error) notHere(`an answer (${key}: ${m.error})`);
        return;
      }
      case 'reads': reads = m.reads; return;
      case 'failure': case 'lost': calls.device(m); return;
      case 'canvasAsk': if (live) calls.canvas(); return;
      case 'aim': calls.aim()?.(m.x, m.y); return;
      case 'shot': shot = m; return;
      case 'drawn': drawn = { width: m.width, height: m.height, boxed: m.boxed }; sendFingerMap(); return;
      case 'store':
        try {
          if (m.write.value === null) localStorage.removeItem(m.write.key);
          else localStorage.setItem(m.write.key, m.write.value);
        } catch { /* private browsing: the worker keeps its own copy */ }
        return;
      case 'crashLog': crashLog.carried(m.carry); return;
      case 'takeFrame': keepTakeFrame(); return;   // the worker kept an image for the take: ask the track for it, here where the track is (50c-2m)
      case 'copyFrame': if (live) keepFrameCopies(live.canvas, m.stack); else m.stack?.close(); post({ type: 'copied' }); return;   // a stack still on its way when the plate closed is let go here, or its pixels wait for the collector
      case 'fault': console.error(`[engine worker] ${m.kind}: ${m.message}`); return;
      case 'ready': case 'phase': case 'clockReply': return;
    }
  };

  /*
    A canvas goes to a worker once: `transferControlToOffscreen` refuses a
    second time. React's strict mode (on in development) unmounts and mounts
    every effect once more at once, so the close waits a task, and an open
    of the same canvas in that task takes the open worker back instead.
  */
  let live: { canvas: HTMLCanvasElement; closing: ReturnType<typeof setTimeout> | 0; release: () => void; renew: (next: HTMLCanvasElement) => void } | null = null;

  /** Hands the canvas to a new worker and keeps it told; gives back what closes it. */
  const open = (canvas: HTMLCanvasElement, at: { settings: VisualizerSettings; desk: DeskState; counts: OpenCounts; frame: WorkerOpen['frame']; aim: boolean; pinch: boolean }) => {
    if (live && live.canvas === canvas) {
      if (live.closing) clearTimeout(live.closing);
      live.closing = 0;
      return live.release;
    }
    /*
      On the Mac app's helper (13-native-6b-7) the thread is the app's door
      and the canvas stays the page's: the helper draws into the app's own
      surfaces, which the app names when it passes the `open` on, so the
      target goes with no ids here.
    */
    const mac = macEngineDoor(draft);
    let w: EngineThread;
    let macW: ReturnType<typeof macThread> | null = null;
    bitmapsCross = !mac;
    if (mac) w = macW = macThread(mac, hear);
    else {
      const real = new Worker(new URL('../engine/worker.ts', import.meta.url), { type: 'module', name: 'ChromaGlass engine' });
      real.onmessage = (e: MessageEvent<FromWorker>) => hear(e.data);
      real.onerror = (e) => console.error('[engine worker]', e.message);
      w = real;
    }
    worker = w;
    const offscreen = mac ? null : canvas.transferControlToOffscreen();
    const globals = pageGlobals();
    /*
      The desk as the page last told it. The component hands `open` its desk
      boxes, which in a worker no `take` updates after the first render, so a
      reopen (a rebuild) would put the worker and the pointer back on the
      first render's layer and tool; `send` has kept the current ones.
    */
    if (!deskKnown) { layerNow = at.desk.activeLayer; toolNow = at.desk.activeTool; deskKnown = true; }
    const desk: DeskState = { ...at.desk, activeLayer: layerNow, activeTool: toolNow as DeskState['activeTool'] };
    const msg: WorkerOpen = {
      type: 'open', width: canvas.clientWidth, height: canvas.clientHeight, dpr: devicePixelRatio,
      target: offscreen ? { kind: 'canvas', canvas: offscreen } : { kind: 'surfaces', ids: [] }, role: draft ? 'draft' : 'show',
      settings: at.settings, desk, counts: at.counts, globals, rect: rectOf(canvas), frame: at.frame,
      calls: { aim: at.aim, pinch: at.pinch },
    };
    w.postMessage(msg, offscreen ? [offscreen] : []);
    /*
      The page's clock, for the Mac helper (13-native-6b-4): the shape's own
      `hello`, whose origin lets the helper stamp a finger it maps on this
      page's clock and time each hop. A worker takes no hello.
    */
    if (mac) w.postMessage({ type: 'hello', port: 'page', version: ENGINE_WIRE_VERSION, origin: performance.timeOrigin } satisfies ToWorker);
    macFingers = !!mac;
    mapSent = '';
    /*
      The Mac app's helper takes the open's engine part only (macWire.ts), so
      the canvas's box goes after it as its own `rect` line: the app puts its
      Metal layer under that box and sizes the helper's surfaces from it
      (13-native-6b-14). Later boxes go as they change, below.
    */
    if (mac) w.postMessage({ type: 'rect', rect: msg.rect });
    door = !!mac;
    const early = held ?? [];
    held = null;
    for (const [m, transfer] of early) post(m, transfer);
    pictures.opened();
    /*
      The Record button's take (PLAN 50c-2m, lib/takeFrame.ts). The take and
      its capture track are this page's; the frame task that offers it each
      drawn image is the worker's, in the worker's own copy of that module,
      which held no take. So nothing asked the track, and a worker's film was
      one picture under its sound (`npm run workertake`: 0 asks for 6 images
      drawn). The take's rate goes to the worker, at once if one is already
      running, and each image the worker keeps comes back as `takeFrame`.
      The wall's plate on a real worker only: the Preview copy's frames
      never tap the take, and only a Chromium page asks a take's frames
      (`canAskFrames`), which the Mac app's page is not.
    */
    const uncarry = draft || mac ? null : carryTakeFrames((fps) => post({ type: 'take', fps }));
    const uncopy = draft || mac ? null : carryFrameCopies((wants) => post({ type: 'copies', wants }));   // the pad, the stream, a TV and NDI (50d-5e-8)
    /*
      The ear's own port (PLAN 50d-5e-6). The ear on the audio clock posts
      each reading to this page and, from here on, to the worker as well, on
      a channel this makes: the engine's end goes across on the lane, the
      worklet's end is lent to the worklet (asked again whenever the ear
      restarts). So a hit reaches the plate from the audio thread, not through
      this page's queue and its ear published ten times a second.
    */
    /*
      On the Mac app's helper (13-native-6b-15) the port cannot cross the
      lane, so this page keeps the engine's end and reads it (macEar.ts):
      each reading goes on as an `ear` line, sixty a second and on every hit.
    */
    const ear = mac ? makeMacEar(postEar) : null;
    macEar = ear;
    const unEar = props.earPorts()?.((heard) => {
      const ch = new MessageChannel();
      // The tap's heard clock goes with the port, so the Mac's lines say when the Mac heard each reading (54i-13a).
      if (ear) ear.port(ch.port2, heard);
      else post({ type: 'earPort', port: ch.port2 }, [ch.port2]);
      return ch.port1;
    });

    /*
      The Logo Reveal's press (PLAN 37x-12e). Every way in (the desk's button,
      the phone's, the remote's, a pad, a song show) asks the page's module
      (`askLogoReveal`, lib/logoReveal.ts), whose state the frame takes; with
      the frame in this thread that state was read by nobody, so the button
      did nothing on a worker's plate or the Mac app's. While this thread is
      open a press is carried to it as a command instead, and asked again
      there. `beats` (a song show's hold) is left out of a plain press, not
      sent undefined: the Mac's wire is JSON, which has no undefined.
    */
    const unReveal = carryLogoReveal((beats) => command(beats === undefined ? { op: 'logoReveal' } : { op: 'logoReveal', beats }));
    // The cartridge slot the same way (34a-10b): this thread is told what is playing as it opens, then every ask after.
    const unCartridge = carryCartridge((ask) => command({ op: 'cartridge', ask }));

    // What only the page sees (see the header).
    const listeners: [EventTarget, string, EventListener][] = [];
    const on = (t: EventTarget, type: string, fn: EventListener) => { t.addEventListener(type, fn); listeners.push([t, type, fn]); };
    // The pointer, the page's half (see the header).
    let mine = attachPagePointer(canvas, view, sink, boxes);
    pointer = mine;
    sendFingerMap();
    let lastRect = rectOf(canvas);
    const rect = () => {
      const r = rectOf(canvas);
      if (r.left === lastRect.left && r.top === lastRect.top && r.width === lastRect.width && r.height === lastRect.height) return;
      lastRect = r;
      post({ type: 'rect', rect: r });
      sendFingerMap();
    };
    // Under the door a window's size is only a new box (`rect`), and the tab and licence are the page's (see `door`).
    on(window, 'resize', () => { if (!mac) post({ type: 'resize', width: innerWidth, height: innerHeight, dpr: devicePixelRatio }); rect(); });
    const unwatch = mac ? null : watchPage(post);
    const sized = new ResizeObserver(rect);
    sized.observe(canvas);

    /*
      A new canvas for the same worker (PLAN 54r-4g). When the browser's GPU
      process dies, a WebGPU canvas a worker was handed never gets another
      frame: the worker's timers and messages carry on, its device comes back
      and its liquid with it, and `requestAnimationFrame` there is silent for
      good, so the plate stayed black (measured on a page with nothing else
      on it: 151 frames before the crash and none in the 11 s after). Drawing
      from a timer, resizing the canvas and unconfiguring it all left it
      black; a second canvas handed to the same worker drew at once. A canvas
      crosses only once, so the page makes a new element (the component's
      `key`), and what this side had on the old one moves here: the pointer,
      the box and its observer, and the page's copies, which read
      `live.canvas`. The worker, its held words and its liquid stay as they are.
    */
    const renew = (next: HTMLCanvasElement) => {
      const across = next.transferControlToOffscreen();
      sized.unobserve(canvas);
      mine.detach();
      canvas = opened.canvas = next;
      mine = pointer = attachPagePointer(next, view, sink, boxes);
      sized.observe(next);
      lastRect = rectOf(next);
      post({ type: 'canvas', canvas: across, rect: lastRect }, [across]);
    };

    // The props' readings, twenty times a second, sent when they change; the box checked with them.
    let scene: SceneReading | null | undefined, film: SceneReading | null | undefined;
    let tempo: TempoReading | null = null;
    const readings = setInterval(() => {
      rect();
      const s = props.scene(), f = props.film();
      if (s !== scene) { scene = s; post({ type: 'scene', at: now(), which: 'room', reading: s ? wireScene(s) : null }); }
      if (f !== film) { film = f; post({ type: 'scene', at: now(), which: 'film', reading: f ? wireScene(f) : null }); }
      const t = props.tempo()?.read(now()) ?? null;
      if (t?.seq !== tempo?.seq || t?.period !== tempo?.period || t?.beatAt !== tempo?.beatAt || t?.source !== tempo?.source) {
        tempo = t;
        post({ type: 'tempo', at: now(), reading: t && { ...t } });
      }
    }, 50);

    /*
      The fader's ride (PLAN 50d-5b-1). It is the page's object, so the page
      lays it and sends what it changes as `source: 'ride'`. The sender hears
      each write from the ride itself and posts inside that call, stamped
      where the fader moved; it used to wait here for the page's next frame
      (about 8 ms on average at 60 Hz, and for ever on a page whose frames
      have stopped). The frame still asks, for what moves the overlay without
      a write: the settings under it, a blackout's fade, a new ride function.
      A new engine starts with nothing laid, so each open makes a new sender.
    */
    riding?.close();
    const sender = riding = makeRideSender({ ride: props.ride, settings: props.settings, had: at.settings, post, now });
    // Laid once more after each show step of a stepped film from the Mac app
    // (plateMacStep.ts, 13-native-film-1c), so a look fade the step moved
    // reaches the helper before its frame.
    const layRide = () => { pictures.pump(); sender.frame(); };
    let frame = 0;
    const rideFrame = () => {
      frame = requestAnimationFrame(rideFrame);
      pictures.pump();
      sender.frame();
    };
    frame = requestAnimationFrame(rideFrame);
    if (macW) macW.afterStep = layRide;

    /*
      The projector's and the checks' frame ask (PLAN 50d-5e-3), as the page's
      plate offers it (`plateHost.ts`): the videos' new frames first, then the
      ask, so the frame it draws has the film's frame the page has now, as far
      as the bitmap is made in time (a task later; else the one before it).

      Not on the Mac app's helper (13-native-6c): the app's wall asks the
      helper's frames itself, so an ask from the page drew nothing (the wire
      dropped each `draw`), and a projector window or a check that found the
      ask on the window would take it for a plate that answers. Without it
      they find what a page with no plate of its own has: no ask.
    */
    const ask = mac ? null : (ts?: number) => { pictures.pump(); post({ type: 'draw', ts }); };
    if (ask) (window as unknown as FrameWindow).__chromaglassFrame = ask;

    /*
      The crash report's `debug` part (PLAN 50c-2c): the engine's report is
      the worker's, so the page's one log (`lib/crashLog.ts`, which takes the
      worker's lines in) builds its report with the worker's last answer, and
      asks for the next. Without it a report from a worker plate had no
      engine state at all: the worker's `provideReport` lands in its own copy.
    */
    if (!draft) crashLog.provideReport({
      debug: () => asked({ what: 'debug', key: '' }, 'debug', (v) => (v as Extract<AnswerValue, { what: 'debug' }>).value, null),
      /*
        Its GPU and its frame (PLAN 50c-2e), which `start.ts` gives the
        worker's copy of the log: asked for when the report is made, so the
        GPU's `lost` is the device's now, not a report ago. The frame comes as
        RGBA rows already thinned to the report's width (`workerHost.ts`); the
        saved looks' chips read the same door (`grabPlateFrame`).
      */
      gpu: () => askNow({ what: 'reportGpu' }).then((v) => (v?.what === 'reportGpu' ? v.gpu : null)),
      grab: () => askNow({ what: 'reportGrab', maxWidth: 960 }, crashLog.FRAME_PATIENCE_MS).then((v) => {
        if (v?.what !== 'reportGrab' || !v.frame) return null;
        const { picture, painted } = v.frame;
        const bin = atob(picture.rgba), pixels = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) pixels[i] = bin.charCodeAt(i);
        return { width: picture.width, height: picture.height, pixels, painted };
      }),
    });

    /*
      The Preview's copy offers its one read, as the page's own draft engine
      does (`engine/debug.ts`, PLAN 50d-5b-3): the clears it was opened at and
      has been handed, which `npm run draftwall` reads against the wall's.
      `chromaglassDebug` stays the wall's. Like every ask here it answers the
      last report and asks for the next, so the first call is null and a
      check polls.
    */
    const draftRead = () => {
      const d = asked({ what: 'debug', key: 'clears' }, 'debug:clears', (v) => (v as Extract<AnswerValue, { what: 'debug' }>).value, null);
      return typeof d === 'number' ? { clears: d } : null;
    };
    if (draft && new URLSearchParams(location.search).has('debug')) window.chromaglassDraftDebug = draftRead;

    // The checks' report: the last one the worker sent, and the next asked for (`workerLane.ts`).
    if (!draft && new URLSearchParams(location.search).has('debug')) {
      /*
        The worker's report, with the pointer's parts that are the page's now
        (PLAN 50d-5e-1): the maps a check lays a drag out with (`plateAt`,
        `wallToPlate`) and the Alt-drag's probe, which the worker never sees;
        and the crash log, which is the page's and holds the worker's lines
        too (50c-2c), with its methods, where the worker's copy had none.
      */
      /*
        The report's functions cross as `debugCall` asks (PLAN 50c-2b,
        `reportParts.ts`). A read answers like every ask here, the last answer
        for those arguments and the next one asked for, so the first call
        answers null and a check polls. An act is sent every time it is called,
        never folded into one in flight: `throwFrames(5)` twice is ten frames.
      */
      const reportFns: Record<string, (...args: ReportArg[]) => unknown> = {};
      for (const key of reportCalls('read')) {
        reportFns[key] = (...args) => asked({ what: 'debugCall', key, args }, `debugCall:${key}:${JSON.stringify(args)}`,
          (v) => (v as Extract<AnswerValue, { what: 'debugCall' }>).value, null);
      }
      for (const key of reportCalls('act')) {
        reportFns[key] = (...args) => { post({ type: 'ask', id: nextId++, ask: { what: 'debugCall', key, args } }); return undefined; };
      }
      (window as unknown as { chromaglassDebug?: () => unknown }).chromaglassDebug = () => {
        const d = asked({ what: 'debug', key: '' }, 'debug', (v) => (v as Extract<AnswerValue, { what: 'debug' }>).value, null);
        if (!d || typeof d !== 'object' || !pointer) return d;
        const p = pointer;
        return {
          ...(d as Record<string, unknown>), ...reportFns, crash: crashLog.crashApi, plateAt: p.plateAt, aimProbe: { ...boxes.aimProbeRef.current }, pinch: boxes.pinchRef.current !== null,
          wallToPlate: (u: number, v: number, layer = layerNow, turned = true, reach = false) => p.wallPoint(u, v, layer, turned, reach),
        };
      };
    }

    const stop = () => {
      live = null;
      unReveal();
      unCartridge();
      unEar?.();
      ear?.close();
      if (macEar === ear) macEar = null;
      flush();
      mine.detach();
      if (pointer === mine) pointer = null;
      cancelAnimationFrame(frame);
      sender.close();
      if (riding === sender) riding = null;
      if (macW) macW.afterStep = null;
      clearInterval(readings);
      sized.disconnect();
      for (const [t, type, fn] of listeners) t.removeEventListener(type, fn);
      uncopy?.();
      unwatch?.();
      uncarry?.();   // before the close: a take's word after it would be held for the next worker, which is told by its own open
      w.postMessage({ type: 'close' } satisfies ToWorker);
      worker = null;
      for (const done of [...awaiting.values()]) done(null);
      render.closed();
      held = [];
      door = false;
      pictures.closed();
      // Each plate takes away only its own: the wall's report is not the Preview copy's to delete, nor the copy's read a later copy's.
      if (!draft) delete (window as unknown as { chromaglassDebug?: unknown }).chromaglassDebug;
      else if (window.chromaglassDraftDebug === draftRead) delete window.chromaglassDraftDebug;
      if (ask) delete (window as unknown as FrameWindow).__chromaglassFrame;   // the helper's thread set none, and the one there may be another plate's
    };
    const opened = { canvas, closing: 0 as ReturnType<typeof setTimeout> | 0, release: () => { opened.closing = setTimeout(stop, 0); }, renew };
    live = opened;
    return opened.release;
  };

  return {
    send, open, handle,
    /** Tells the worker the desk's preview hole moved, or the page's closeup callbacks came or went. */
    frame: (frame: WorkerOpen['frame']) => post({ type: 'frame', frame }),
    calls: (aim: boolean, pinch: boolean) => post({ type: 'calls', calls: { aim, pinch } }),
    retry: () => post({ type: 'retry' }),
    /** Hands the worker `next` to draw on in the last canvas's place (PLAN 54r-4g, `renew` in `open`); nothing when no plate is open or it is this one already. */
    renew: (next: HTMLCanvasElement | null) => { if (next && live && live.canvas !== next) live.renew(next); },
  };
}

