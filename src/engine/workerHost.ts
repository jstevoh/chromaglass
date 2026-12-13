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
 *     top through the inbox's ride box, as the page's function is.
 *   - the handle's acts as `command`s, one `op` each (`runCommand`); its
 *     questions as `ask`s, answered by id (`answerAsk`), the three a page asks
 *     on every move pushed as `reads` instead (`workerLane.ts`).
 *   - the room's and the film's readings (`scene`) and the tempo (`tempo`)
 *     into the boxes the component lent from its props.
 *   - the canvas's events replayed on the canvas (`dom`), so the pointer
 *     runs here as it does on the page (the first cut `workerLane.ts` names).
 *
 * What the component's setters and callbacks did comes back as messages:
 * the engine's own (`status`, `event`) as `messages.ts` has them, the
 * setters and the closeup's hands on the host's lane. A rebuild (`glEpoch`,
 * a lost device or a new resolution) was React running the mount's effect
 * again: here it is the same unmount and mount, a task later, as React's
 * effect ran after the render that asked for it.
 *
 * What a worker cannot do yet is left out, each an item of PLAN 50d-5e: the
 * film and the poured video (a `<video>` lives on the page; their frames
 * come as transferred bitmaps, 50d-5e-2), a song render (`render` messages,
 * 50d-5c-2), the projector's and the checks' frame ask, and the pad's wall
 * point (`wallToPlate`, answered on the page as the point itself, as before
 * the canvas is up).
 */
import { makeEngineState } from './state';
import { makeInbox, type Emit } from './inbox';
import { makePlate } from './plate';
import { makeActs } from './acts';
import { mountEngine, type MountLends, type EngineHost } from './mount';
import { attachPointer } from './pointer';
import { attachDebug } from './debug';
import { fitLayers, layersWanted } from './layers';
import { sceneFromWire, type Ask, type AnswerValue, type Command } from './messages';
import type { PlateSnapshot } from './handle';
import type { PlateGesture } from './gesture';
import type { installPageGlobals } from './workerGlobals';
import type { ToWorker, FromWorker, WorkerOpen, DomEvent, PageRect } from './workerLane';
import { PatchBay } from '../lib/sceneMap';
import type { TempoSource } from '../lib/tempo';
import type { VisualizerSettings } from '../types';

type Post = (m: FromWorker, transfer?: Transferable[]) => void;

/** Runs the engine on `open`'s canvas; gives back what takes each later message. */
export function runEngine(open: WorkerOpen, post: Post, globals: ReturnType<typeof installPageGlobals>): (m: ToWorker) => void {
  const state = makeEngineState();
  const inbox = makeInbox({ settings: open.settings, desk: open.desk, counts: open.counts }, state);
  const plate = makePlate(state, inbox);
  state.patchRef.current = new PatchBay(open.settings);
  fitLayers(state, plate.noise2D, open.settings);

  const emit: Emit = (out) => post(out);
  // The film's acts are the page's (`components/plateFilm.ts`): a worker has no `<video>` (50d-5e-2).
  const noFilm = {
    loadFilmFile: async () => {}, loadFilmUrl: async () => {}, startFilmWindow: async () => {},
    startFilmCamera: async () => ({ label: null, fellBack: false }), clearFilm: () => {}, filmVideoEl: () => null,
  };
  const acts = makeActs(state, inbox, plate, { emit, film: noFilm });

  /*
    The canvas: the page's, transferred, with what the pointer and the frame
    read of the element on the page (its box and its shown size), which an
    `OffscreenCanvas` does not have, kept current by `rect`.
  */
  const target = open.target;
  if (target.kind !== 'canvas') throw new Error('the worker draws on a transferred canvas');
  const canvas = target.canvas as OffscreenCanvas;
  let rect: PageRect = open.rect;
  Object.defineProperties(canvas, {
    clientWidth: { get: () => rect.width },
    clientHeight: { get: () => rect.height },
    getBoundingClientRect: { value: () => new DOMRect(rect.left, rect.top, rect.width, rect.height) },
  });

  // What the component lent from its props and setters, made here (`MountLends`).
  const tempoRef: { current: TempoSource | null } = { current: null };
  let calls = open.calls;
  const lends: MountLends = {
    sceneRef: { current: null },
    filmSenseRef: { current: null },
    tempoRef,
    setGpuFailure: (failure) => post({ type: 'failure', failure }),
    setGlLost: (lost) => post({ type: 'lost', lost }),
    setGlEpoch: () => { setTimeout(remount, 0); },
    isDraftRef: { current: open.role === 'draft' },
    ridingRef: { current: { frames: 0, laid: 0, drawn: open.settings } },
    onAimRef: { current: undefined },
    onPinchZoomRef: { current: undefined },
    frameRef: { current: open.frame },
  };
  const aim = (x: number, y: number) => post({ type: 'aim', x, y });
  const pinch = (zoom: number) => post({ type: 'pinch', zoom });
  const setCalls = () => {
    lends.onAimRef.current = calls.aim ? aim : undefined;
    lends.onPinchZoomRef.current = calls.pinch ? pinch : undefined;
  };
  setCalls();

  const resizers = new Set<() => void>();
  const host: EngineHost = {
    emit,
    // No `hear`: the frame reads the last `ear` that arrived (PLAN 50d-5d-3).
    onResize: (resize) => { resizers.add(resize); return () => { resizers.delete(resize); }; },
    // The projector's and the checks' frame ask stays the page's own for now (50d-5e-3).
    provideFrame: () => () => {},
    attachPointer,
    attachDebug,
  };

  let unmount = mountEngine(canvas as unknown as HTMLCanvasElement, state, inbox, plate, lends, host);
  function remount() {
    unmount();
    unmount = mountEngine(canvas as unknown as HTMLCanvasElement, state, inbox, plate, lends, host);
  }

  // A fader's ride (see the header): what it lays over the look, or nothing.
  let ridden: Partial<VisualizerSettings> = {};
  const ride = (base: VisualizerSettings) => ({ ...base, ...ridden });

  const snapshots = new Map<number, PlateSnapshot | null>();
  const runCommand = (c: Command): AnswerValue | null => {
    switch (c.op) {
      case 'pour': acts.pour(c.gust); break;
      case 'applyPreset': acts.applyPreset(c.presetId, c.extras, c.phase); break;
      case 'adoptPreset': acts.adoptPreset(c.presetId, c.extras); break;
      case 'handoff': acts.handoff(c.seconds, c.phase); break;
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
        const logo = c.logo && c.logo.picture.kind === 'bitmap'
          ? { source: c.logo.picture.bitmap as ImageBitmap, aspect: c.logo.aspect } : undefined;
        acts.pourText(c.rows, { colour: c.colour, logo });
        break;
      }
      case 'envelopes': acts.fireEnvelopes(c.velocity, c.from); break;
      case 'noteVoice': acts.noteVoice?.(c.event, c.target); break;
      case 'stopFilm': acts.stopPourVideo(); break;
      case 'clearMark': acts.clearMark(); break;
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
  const answerAsk = (a: Ask): AnswerValue => {
    switch (a.what) {
      case 'kicks': return { what: 'kicks', kicks: acts.kicks() };
      case 'songShape': return { what: 'songShape', report: acts.songShape() };
      case 'macroCentre': return { what: 'macroCentre', centre: acts.macroCentre() };
      case 'layerReport': return { what: 'layerReport', layers: acts.layerReport() };
      case 'dyeRoom': return { what: 'dyeRoom', room: acts.dyeRoom() };
      case 'describePlate': return { what: 'describePlate', ...acts.describePlate() };
      case 'plateReading': return { what: 'plateReading', reading: acts.plateReading(a.voices) };
      case 'digest': return { what: 'digest', digest: null };
      // The whole report for an empty key: the page's `chromaglassDebug()` asks for it each time it is called.
      case 'debug': { const d = debugOf(); return { what: 'debug', value: cloneable(a.key ? d?.[a.key] ?? null : d) }; }
    }
  };

  // The canvas's events, replayed (`workerLane.ts`): the pointer's listeners are on the canvas and the window.
  const replay = (d: DomEvent) => {
    const ev = new Event(d.type, { cancelable: true });
    const { type: _type, window: onWindow, ...fields } = d;
    Object.assign(ev, fields);
    (onWindow ? globalThis : canvas).dispatchEvent(ev);
  };

  // What the page asks on every move, pushed ten times a second (`workerLane.ts`).
  const reads = setInterval(() => {
    const r = acts.drawnRect();
    post({ type: 'reads', reads: {
      kicks: acts.kicks(), macroCentre: acts.macroCentre(),
      drawnRect: r ? { left: r.left, top: r.top, width: r.width, height: r.height } : null,
    } });
  }, 100);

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
      case 'desk': case 'ear': inbox.take(m); return;
      case 'command': {
        if (inbox.take(m)) return;
        try {
          const value = runCommand(m.command);
          if (m.id !== undefined) post({ type: 'answer', id: m.id, value: value ?? { what: 'done' } });
        } catch (err) {
          if (m.id !== undefined) post({ type: 'answer', id: m.id, error: String(err) });
          else throw err;
        }
        return;
      }
      case 'ask':
        try { post({ type: 'answer', id: m.id, value: answerAsk(m.ask) }); }
        catch (err) { post({ type: 'answer', id: m.id, error: String(err) }); }
        return;
      case 'gesture': acts.applyGesture(m.gesture as PlateGesture); return;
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
      case 'frame': lends.frameRef.current = m.frame; return;
      case 'calls': calls = m.calls; setCalls(); return;
      case 'dom': replay(m.event); return;
      case 'visibility': globals.visibility(m.visibility); return;
      case 'license': state.reladderRef.current(); state.resizeRef.current(); return;
      case 'retry':
        state.recoveryTriesRef.current = 0;
        state.gpuSupportedRef.current = null;
        state.glLostRef.current = true;
        post({ type: 'lost', lost: true });
        post({ type: 'failure', failure: null });
        setTimeout(remount, 0);
        return;
      case 'close':
        clearInterval(reads);
        unmount();
        close();
        return;
      // Not taken by a worker yet (the module's header): pictures, renders, the hands as samples, the clock's pings.
      case 'hello': case 'picture': case 'render': case 'hands': case 'clock': case 'open': return;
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
