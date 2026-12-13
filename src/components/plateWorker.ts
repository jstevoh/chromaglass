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
 *     licence changing, the canvas's mouse and touch events (`dom`, the first
 *     cut `engine/workerLane.ts` names), and the readings the component's
 *     props hold in refs (the room's and the film's `scene`, the `tempo`),
 *     read twenty times a second and sent when they change. A fader's ride is
 *     the page's function: it is laid here on every page frame and what it
 *     changes goes as a `settings` with `source: 'ride'`.
 *   - `handle`: the plate's handle as the app calls it, each act a `command`
 *     and each question answered at once from what the worker last said (the
 *     pushed `reads`, or the last answer to an `ask` this sent the time
 *     before). A dissolve's plan is worked out here on a copy of the stage's
 *     rack clock, which follows the same acts, so `rack` answers at once and
 *     exactly. What a worker cannot do yet answers as the page's plate does
 *     before its canvas is up (no render, no governor, no film), one PLAN item
 *     each (50d-5e-1..5).
 *
 * The engine's voice back (`status`, `event`) goes to the component's own
 * `emit`, so the callbacks are called as they are on the page; the setters
 * the mount was lent (`failure`, `lost`) and the closeup's aim and pinch to
 * the component's callbacks.
 */
import { wireReading, wireScene, type Command, type EngineIn, type EarMsg, type AnswerValue, type Ask } from '../engine/messages';
import type { Emit, OpenCounts } from '../engine/inbox';
import type { LiquidVisualizerHandle, PlateSnapshot } from '../engine/handle';
import { pageGlobals } from '../engine/workerGlobals';
import type { ToWorker, FromWorker, WorkerOpen, WorkerReads, DomEvent, DomTouch, PageRect } from '../engine/workerLane';
import type { DeskState } from '../engine/messages';
import { settingsPatch } from '../engine/inbox';
import { rackClock, startRack, startDeckRack } from '../lib/focusDissolve';
import { showNow } from '../lib/showClock';
import type { GpuFailure } from '../gpu/device';
import type { SceneReading } from '../lib/sceneSense';
import type { TempoSource, TempoReading } from '../lib/tempo';
import type { VisualizerSettings } from '../types';

/** Whether this plate's engine runs in a worker: asked for, possible here, and the wall's. */
export function engineInWorker(draft: boolean): boolean {
  if (draft || typeof window === 'undefined' || typeof Worker === 'undefined') return false;
  if (!('transferControlToOffscreen' in HTMLCanvasElement.prototype)) return false;
  return new URLSearchParams(window.location.search).get('engine') === 'worker';
}

/** What the page reads, each time, of the props it keeps in refs. */
interface WorkerProps {
  settings: () => VisualizerSettings;
  ride: () => ((base: VisualizerSettings) => VisualizerSettings) | undefined;
  scene: () => SceneReading | null | undefined;
  film: () => SceneReading | null | undefined;
  tempo: () => TempoSource | null | undefined;
}

/** Where the worker's voice goes on the page. */
interface WorkerCalls {
  emit: Emit;
  failure: (f: GpuFailure | null) => void;
  lost: (lost: boolean) => void;
  aim: () => ((x: number, y: number) => void) | undefined;
  pinch: () => ((zoom: number) => void) | undefined;
}

const now = () => performance.now();
const rectOf = (el: Element): PageRect => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; };
const touches = (l: TouchList): DomTouch[] => Array.from(l, (t) => ({ identifier: t.identifier, clientX: t.clientX, clientY: t.clientY, force: t.force }));

/** The page's side of one worker plate (see the header). */
export function makeWorkerPlate(props: WorkerProps, calls: WorkerCalls) {
  let worker: Worker | null = null;
  let held: ToWorker[] | null = [];
  const post = (m: ToWorker, transfer: Transferable[] = []) => {
    if (held) held.push(m);
    else worker?.postMessage(m, transfer);
  };

  /** A message `usePlateInbox` made, as the wire carries it. */
  const send = (m: EngineIn): boolean => {
    if (m.type === 'ear') {
      const b = m.bands;
      const ear: EarMsg = {
        type: 'ear', at: m.at,
        bands: b && { volume: b.volume, bass: b.bass, mid: b.mid, treble: b.treble, energy: b.energy, spectralCentroid: b.spectralCentroid, timbre: b.timbre, complexity: b.complexity, passage: b.passage },
        reading: m.reading && wireReading(m.reading as Parameters<typeof wireReading>[0]),
      };
      post(ear);
      return true;
    }
    post(m as ToWorker);
    return true;
  };

  // ── The handle's questions: the last answers, and the asks in flight ──
  let reads: WorkerReads = { kicks: 0, macroCentre: null, drawnRect: null };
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
  const command = (c: Command) => post({ type: 'command', at: now(), source: 'desk', command: c });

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
    render: () => null,
    governor: () => null,
    injectImage: () => notHere('a picture'),
    pourVideo: () => notHere('a poured video'),
    stopPourVideo: () => command({ op: 'stopFilm' }),
    pourText: (rows, opts) => {
      const logo = opts?.logo;
      if (!logo) { command({ op: 'pourText', rows, colour: opts?.colour }); return; }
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
    dyeRoom: () => asked({ what: 'dyeRoom' }, 'dyeRoom', (v) => (v as Extract<AnswerValue, { what: 'dyeRoom' }>).room, 1),
    describePlate: () => asked({ what: 'describePlate' }, 'describePlate', (v) => {
      const d = v as Extract<AnswerValue, { what: 'describePlate' }>;
      return { contract: d.contract, injectStyles: d.injectStyles, liquids: d.liquids };
    }, { contract: null, injectStyles: [], liquids: [] }),
    adoptPreset: (presetId, extras) => command({ op: 'adoptPreset', presetId, extras }),
    handoff: (seconds, phase) => command({ op: 'handoff', seconds, phase }),
    rack: (seconds, back, two) => {
      command({ op: 'rack', seconds, back, two });
      // As `rackStage` starts it (lib/stageClocks.ts); which projector leads never depends on the back's dyes.
      return startRack(rack, showNow(), seconds, !back || !two, !!back || !two);
    },
    deck: (seconds, to) => { command({ op: 'deck', seconds, to }); startDeckRack(rack, showNow(), seconds, to); },
    pinBack: (presetId, name) => { command({ op: 'pinBack', presetId, name }); return true; },
    sendBack: (presetId, look, seconds, name, extras) => command({ op: 'sendBack', presetId, look, seconds, name, extras }),
    setPaletteWindow: (size, lead) => command({ op: 'paletteWindow', size, lead }),
    setInjectStyle: (styles) => command({ op: 'injectStyle', styles }),
    setPlateLiquids: (ids) => command({ op: 'plateLiquids', ids }),
    setHarmony: (indices) => command({ op: 'harmony', indices }),
    setHarmonyLock: (indices, recolourSeconds) => command({ op: 'harmonyLock', indices, recolourSeconds }),
    evolvePalette: () => command({ op: 'evolvePalette' }),
    triggerTheme: (theme, energy) => command({ op: 'theme', theme, energy }),
    applyGesture: (g) => post({ type: 'gesture', at: now(), source: 'desk', gesture: g }),
    wallToPlate: (u, v) => { notHere('the wall\'s point on the plate'); return { x: u, y: v }; },
    setExternalTilt: (x, y) => command({ op: 'tilt', x, y }),
    drawnRect: () => { const r = reads.drawnRect; return r ? new DOMRect(r.left, r.top, r.width, r.height) : null; },
    plateReading: (voices) => asked({ what: 'plateReading', voices }, `plateReading:${voices}`, (v) => (v as Extract<AnswerValue, { what: 'plateReading' }>).reading, null),
    loadFilmFile: async () => notHere('the film'),
    loadFilmUrl: async () => notHere('the film'),
    startFilmCamera: async () => { notHere('the film'); return { label: null, fellBack: false }; },
    startFilmWindow: async () => notHere('the film'),
    clearFilm: () => {},
    loadMark: () => notHere('the mark'),
    clearMark: () => command({ op: 'clearMark' }),
    fireEnvelopes: (velocity, from) => command({ op: 'envelopes', velocity, from }),
    noteVoice: (event, target) => command({ op: 'noteVoice', event, target }),
    filmVideoEl: () => null,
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
        const key = waiting.get(m.id);
        waiting.delete(m.id);
        if (key && m.value) answers.set(key, m.value);
        if (m.error) notHere(`an answer (${key}: ${m.error})`);
        return;
      }
      case 'reads': reads = m.reads; return;
      case 'failure': calls.failure(m.failure); return;
      case 'lost': calls.lost(m.lost); return;
      case 'aim': calls.aim()?.(m.x, m.y); return;
      case 'pinch': calls.pinch()?.(m.zoom); return;
      case 'store':
        try {
          if (m.write.value === null) localStorage.removeItem(m.write.key);
          else localStorage.setItem(m.write.key, m.write.value);
        } catch { /* private browsing: the worker keeps its own copy */ }
        return;
      case 'fault': console.error(`[engine worker] ${m.kind}: ${m.message}`); return;
      case 'ready': case 'shot': case 'phase': case 'clockReply': return;
    }
  };

  /*
    A canvas goes to a worker once: `transferControlToOffscreen` refuses a
    second time. React's strict mode (on in development) unmounts and mounts
    every effect once more at once, so the close waits a task, and an open
    of the same canvas in that task takes the open worker back instead.
  */
  let live: { canvas: HTMLCanvasElement; closing: ReturnType<typeof setTimeout> | 0; release: () => void } | null = null;

  /** Hands the canvas to a new worker and keeps it told; gives back what closes it. */
  const open = (canvas: HTMLCanvasElement, at: { settings: VisualizerSettings; desk: DeskState; counts: OpenCounts; frame: WorkerOpen['frame']; aim: boolean; pinch: boolean }) => {
    if (live && live.canvas === canvas) {
      if (live.closing) clearTimeout(live.closing);
      live.closing = 0;
      return live.release;
    }
    const w = new Worker(new URL('../engine/worker.ts', import.meta.url), { type: 'module', name: 'ChromaGlass engine' });
    worker = w;
    w.onmessage = (e: MessageEvent<FromWorker>) => hear(e.data);
    w.onerror = (e) => console.error('[engine worker]', e.message);
    const offscreen = canvas.transferControlToOffscreen();
    const globals = pageGlobals();
    const msg: WorkerOpen = {
      type: 'open', width: canvas.clientWidth, height: canvas.clientHeight, dpr: devicePixelRatio,
      target: { kind: 'canvas', canvas: offscreen }, role: 'show',
      settings: at.settings, desk: at.desk, counts: at.counts, globals, rect: rectOf(canvas), frame: at.frame,
      calls: { aim: at.aim, pinch: at.pinch },
    };
    w.postMessage(msg, [offscreen]);
    const early = held ?? [];
    held = null;
    for (const m of early) post(m);

    // What only the page sees (see the header).
    const listeners: [EventTarget, string, EventListener][] = [];
    const on = (t: EventTarget, type: string, fn: EventListener) => { t.addEventListener(type, fn); listeners.push([t, type, fn]); };
    const dom = (onWindow: boolean) => (e: Event) => {
      const ev: DomEvent = { type: e.type, window: onWindow || undefined };
      if (e instanceof MouseEvent) Object.assign(ev, { clientX: e.clientX, clientY: e.clientY, button: e.button, buttons: e.buttons, altKey: e.altKey, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey });
      else if (typeof TouchEvent !== 'undefined' && e instanceof TouchEvent) Object.assign(ev, { altKey: e.altKey, touches: touches(e.touches), targetTouches: touches(e.targetTouches), changedTouches: touches(e.changedTouches) });
      post({ type: 'dom', event: ev });
    };
    for (const t of ['mousemove', 'mousedown', 'touchstart', 'touchend', 'touchcancel', 'touchmove']) on(canvas, t, dom(false));
    on(window, 'mouseup', dom(true));
    let lastRect = rectOf(canvas);
    const rect = () => {
      const r = rectOf(canvas);
      if (r.left === lastRect.left && r.top === lastRect.top && r.width === lastRect.width && r.height === lastRect.height) return;
      lastRect = r;
      post({ type: 'rect', rect: r });
    };
    on(window, 'resize', () => { post({ type: 'resize', width: innerWidth, height: innerHeight, dpr: devicePixelRatio }); rect(); });
    on(document, 'visibilitychange', () => post({ type: 'visibility', visibility: document.visibilityState }));
    for (const t of ['chromaglass:license-changed', 'cg-license-changed']) on(window, t, () => post({ type: 'license' }));
    const sized = new ResizeObserver(rect);
    sized.observe(canvas);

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

    // The fader's ride, laid on every page frame; what it changes goes as `source: 'ride'`.
    let ridden: Partial<VisualizerSettings> = {};
    let frame = 0;
    const rideFrame = () => {
      frame = requestAnimationFrame(rideFrame);
      const lay = props.ride();
      const base = props.settings();
      const over = lay ? settingsPatch(base, lay(base)) : {};
      if (Object.keys(settingsPatch(ridden as VisualizerSettings, over as VisualizerSettings)).length === 0) return;
      ridden = over;
      post({ type: 'settings', at: now(), source: 'ride', patch: over });
    };
    frame = requestAnimationFrame(rideFrame);

    // The checks' report: the last one the worker sent, and the next asked for (`workerLane.ts`).
    if (new URLSearchParams(location.search).has('debug')) {
      (window as unknown as { chromaglassDebug?: () => unknown }).chromaglassDebug = () =>
        asked({ what: 'debug', key: '' }, 'debug', (v) => (v as Extract<AnswerValue, { what: 'debug' }>).value, null);
    }

    const stop = () => {
      live = null;
      cancelAnimationFrame(frame);
      clearInterval(readings);
      sized.disconnect();
      for (const [t, type, fn] of listeners) t.removeEventListener(type, fn);
      w.postMessage({ type: 'close' } satisfies ToWorker);
      worker = null;
      held = [];
      delete (window as unknown as { chromaglassDebug?: unknown }).chromaglassDebug;
    };
    const opened = { canvas, closing: 0 as ReturnType<typeof setTimeout> | 0, release: () => { opened.closing = setTimeout(stop, 0); } };
    live = opened;
    return opened.release;
  };

  return {
    send, open, handle,
    /** Tells the worker the desk's preview hole moved, or the page's closeup callbacks came or went. */
    frame: (frame: WorkerOpen['frame']) => post({ type: 'frame', frame }),
    calls: (aim: boolean, pinch: boolean) => post({ type: 'calls', calls: { aim, pinch } }),
    retry: () => post({ type: 'retry' }),
  };
}

