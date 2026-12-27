// Scratch buffers so every pointer event resolves the projector lens warp
// through the same `lensToProjectorUniforms` path the GPU pass uses without
// allocating per move (PLAN 8-draw-d).
const PROJ_DIALS: ProjectorLensDials = {};
const PROJ_UNIFORMS = emptyProjectorLensUniforms();
const PROJ_INPUT: ProjectorLensInput = { lens: 'classic', dials: PROJ_DIALS, projectedShow: true, finishMode: 1 };

function projectorLensMapFor(st: VisualizerSettings, w: number, h: number): ProjectorLensMap | null {
  if (st.renderStyle === 'photo' || (st.camera ?? 0) > 0.001 || (st.tank ?? 0) > 0.001) return null;
  const ownLens = decodeOwnLens(st.lensOwn);
  const ownSpec = ownLensSpecFor(st.lensOwn);
  const lens = ownLens && ownSpec
    ? (ownLens.actsOn === 'projector' ? ownSpec : 'classic')
    : projectorLensIdAt(st.lensType);
  PROJ_INPUT.lens = lens;
  PROJ_INPUT.projectedShow = true;
  projectorDialsInto(PROJ_DIALS, st);
  lensToProjectorUniforms(PROJ_UNIFORMS, PROJ_INPUT, w, h);
  if (PROJ_UNIFORMS.enabled <= 0.5) return null;
  if (PROJ_UNIFORMS.mapping <= 0.5 && PROJ_UNIFORMS.k1 === 0 && PROJ_UNIFORMS.k2 === 0) return null;
  return PROJ_UNIFORMS;
}

/**
 * The plate's pointer and fingers: the mouse, the touches, the Spin tool's
 * hands, the closeup's Alt-drag and two-finger camera, and the cover glass's
 * pinch (PLAN 50c, 19ai-10: the frame loop's first piece out of React).
 *
 * Moved verbatim from the frame loop's `useEffect` in
 * `components/LiquidVisualizer.tsx` (the block that began "Mouse / touch
 * handlers", and the lines of its cleanup that took the listeners off and let
 * the fingers go). Nothing in it changed but its indentation: the refs it read
 * as the effect's closure it now reads from `refs`, destructured under the
 * same names, so every line below is the line that ran there, in the same
 * order, on the same events. The listeners are added in the same place in the
 * effect (after `resize`, before the first frame is asked for) and taken off
 * at the same point in its cleanup (`detach`), so a GPU loss that rebuilds the
 * effect lets go of the fingers exactly as it did.
 *
 * Why this piece first. It is the frame loop's one block with no GPU in it and
 * no frame state of its own: it writes the hands' boxes (`mousePosRef`,
 * `extraHandsRef`, the drop clock, the pinch) that the step reads, and reads
 * the camera and the settings. That makes it the engine's input edge, and the
 * shape later moves follow: a function that takes the canvas and the boxes it
 * touches, allocates nothing per frame, and returns what undoes it. It is also
 * the phone's whole touch path (`npm run phone` drives it), so the phone and
 * the desk are moved together.
 *
 * Split in two since 50d-5e-1, so the engine can run in a worker while the
 * events stay on the page. The page's half (`attachPagePointer`) hears the
 * events, counts the fingers into chords, runs the closeup's camera and the
 * cover glass's pinch, and places each hand on the plate through a
 * `PointerView`; the engine's half (`hands.ts`) keeps the hands' state from
 * the samples it is handed. `attachPointer` is the two joined by a call, the
 * page's own plate, so every line runs on the same event in the same order
 * as before the split; a worker's plate joins them by its port
 * (`components/plateWorker.ts`, `workerHost.ts`).
 */
import { attachCoverPinch, pinchSpan, applyZoomPinch } from './coverPinch';
import { attachNativeFingers, fingersBusy, type Chord, type Grab } from './nativeFingers';
import type { Box } from './types';
import type { FluidSimulation } from '../sim/fluidSimulation';
import type { VisualizerSettings } from '../types';
import type { MacroShot } from '../lib/macroCamera';
import type { BlowDir } from '../lib/blowAim';
import type { SpinHand } from '../lib/turntable';
import { pointerOnPlate, type ProjectorLensMap } from '../lib/pointerPlate';
import { emptyProjectorLensUniforms, lensToProjectorUniforms, type ProjectorLensDials, type ProjectorLensInput } from '../lib/lens';
import { decodeOwnLens, ownLensSpecFor } from '../lib/lensFile';
import { projectorDialsInto, projectorLensIdAt } from '../lib/lensUi';
import { showNow, clockIsFixed } from '../lib/showClock';
import { dishSpreadOf, macroZoomOf, GRID_SIZE } from '../sim/constants';
import type { FingerMap } from './fingerLane';
import { type DropLaid, LAYING_TOOLS } from '../sim/tools';
import { makeHands, MOUSE_HAND, GRAB_HAND, ALL_HANDS } from './hands';
import type { HandSample, DeskState } from './messages';

/*
  A five-finger grab's tip of the flat dish, as fractions of the plate's shorter
  side the hand's middle has slid on each axis: under GRAB_TILT_DEAD it is a hand
  resting (level), at GRAB_TILT_FULL it is the phone's full tip (1, lib/handTilt.ts).
  The tip of the flat dish and not Gravity: past a thousandth of the way up the
  solver takes the plate for a sealed bottle standing on a lamp (Lava Lamp's
  picture), and a hand tipping a dish of liquid on the projector is the other one,
  the colour's weight down the tipped thin gap (Darcy's g·sinθ·Δρ·h²/12μ).
*/
export const GRAB_TILT_DEAD = 0.03;
export const GRAB_TILT_FULL = 0.3;

// As the component's own module-level helper (LiquidVisualizer.tsx).
const c01 = (v: number) => Math.max(0, Math.min(1, v));

/** A finger on the glass after the first: its own place, stroke, drop clock and drops laid. */
export interface FingerHand { x: number; y: number; stroke: { x: number; y: number } | null; clock: number; laid: DropLaid; magnetAt?: number; blowDir?: BlowDir }

/** Two fingers on the closeup moving the camera (the component's `pinchRef`). */
export interface CameraPinch {
  d0: number; mx0: number; my0: number; zoom0: number; aimX: number; aimY: number; sent: number;
  /** The latest span, sent on lift if the frame's throttle held it back. */
  last: { d: number; mx: number; my: number } | null;
  /** Whether the pair has moved together far enough to be a pan, not only a pinch. */
  panned: boolean;
}

/**
 * The boxes the pointer reads and writes, each the component's ref of the same
 * name (see that ref's comment there for what it holds), plus `spinHandOf`,
 * the component's lazily made Spin hand per layer.
 */
export interface PointerRefs {
  // Read: where the picture is and how it is seen.
  stageRef: Box<{ width: number; height: number } | null>;
  frameRef: Box<{ top: number; left: number; width: number; height: number } | null>;
  macroShotRef: Box<MacroShot>;
  settingsRef: Box<VisualizerSettings>;
  rotationAnglesRef: Box<number[]>;
  layer1ViewRef: Box<{ zoom: number; dx: number; dy: number }>;
  activeLayerRef: Box<number>;
  activeToolRef: Box<string>;
  toolAmountRef: Box<number>;
  fluidsRef: Box<FluidSimulation[]>;
  spinHandsRef: Box<SpinHand[]>;
  onAimRef: Box<((x: number, y: number) => void) | undefined>;
  onPinchZoomRef: Box<((zoom: number) => void) | undefined>;
  /** The hand's tip of the flat dish (lib/handTilt.ts): the remote phone's, and a five-finger grab's on the Mac's touch screen. */
  externalTiltRef?: Box<{ x: number; y: number; at: number }>;
  // Written: the hands the step reads.
  isMouseDownRef: Box<boolean>;
  mousePosRef: Box<{ x: number; y: number }>;
  lastMousePosRef: Box<{ x: number; y: number } | null>;
  strokeLastRef: Box<{ x: number; y: number } | null>;
  dropClockRef: Box<number>;
  dropLaidRef: Box<DropLaid>;
  primaryTouchRef: Box<number | null>;
  extraHandsRef: Box<Map<number, FingerHand>>;
  pinchRef: Box<CameraPinch | null>;
  aimDragRef: Box<{ x0: number; y0: number; moved: number; aimX: number; aimY: number; sent: number } | null>;
  aimProbeRef: Box<{ downs: number; altDowns: number; aims: number; zoom: number; hasAim: boolean }>;
  // Published: the pointer's maps, for the remote's pad and the desk.
  drawnRectRef: Box<(() => DOMRect) | null>;
  plateAtRef: Box<((clientX: number, clientY: number) => { x: number; y: number }) | null>;
  wallPointRef: Box<((u: number, v: number, layer: number, turned: boolean, reach?: boolean) => { x: number; y: number }) | null>;
  spinHandOf: (layer: number) => SpinHand;
  /*
    Sent: the engine's inbox's door for a desk change (`inbox.ts` `take`).
    A chord's lent tool (Spin under a held key) goes in by it as a `desk`
    patch, the same message a worker's page sends for it (PLAN 50d-5b-4),
    rather than the pointer writing `activeToolRef` past the inbox: one way
    in for the tool, whichever side of a port the pointer is on.
  */
  desk: (patch: Pick<DeskState, 'activeTool'>) => void;
}

/**
 * What the page's half of the pointer reads to place a hand on the plate
 * (PLAN 50d-5e-1). On the page these are the engine's own boxes, read live
 * (`viewOf`); in a worker they are the last `shot` the engine sent and the
 * page's own props (`components/plateWorker.ts`), since the boxes are on the
 * other side of the port.
 */
export interface PointerView {
  /** The closeup camera (`macroShotRef`): its centre and zoom, and the dishes as drawn. */
  shot: () => Pick<MacroShot, 'cx' | 'cy' | 'zoom' | 'dishSpread'>;
  /** A layer's turn (`rotationAnglesRef`). */
  turn: (layer: number) => number;
  layer1View: () => { zoom: number; dx: number; dy: number };
  settings: () => VisualizerSettings;
  layer: () => number;
  /** The tool in the hand, a chord's lent one included. */
  tool: () => string;
  /** The drawing buffer's size (the canvas's `width` and `height`). */
  size: () => { width: number; height: number };
  /** Whether the picture is letterboxed in the element: a stage attached or the desk's preview hole. */
  boxed: () => boolean;
  aim: () => ((x: number, y: number) => void) | undefined;
  pinchZoom: () => ((zoom: number) => void) | undefined;
}

/**
 * What the page's half of the pointer tells the engine. On the page each is
 * the write the pointer always made (`attachPointer`); in a worker, a message.
 */
export interface PointerSink {
  /** A hand's sample, for the engine's hands (`hands.ts`). */
  hand: (s: HandSample) => void;
  /** The tool the hands use: a chord's lent tool, and the tool from before it handed back. */
  lend: (tool: string) => void;
  /** The cover glass pressed on a layer, or let go on every layer (`null`, 0): `coverPinch.ts`. */
  cover: (layer: number | null, v: number) => void;
  /** A five-finger grab's tip of the flat dish (`externalTiltRef`), with its stamp on the show clock in seconds; absent where there is none. */
  tilt?: (x: number, y: number, at: number) => void;
}

/** The pointer's own state that never leaves the page: the closeup's two-finger camera, the Alt-drag, the aim's probe. */
export type PointerBoxes = Pick<PointerRefs, 'pinchRef' | 'aimDragRef' | 'aimProbeRef'>;

/** The page's half, attached: its maps (where the picture sits, a window point and a wall point on the plate) and its undoing. */
export interface PagePointer {
  detach: () => void;
  drawnRect: () => DOMRect;
  plateAt: (clientX: number, clientY: number) => { x: number; y: number };
  wallPoint: (u: number, v: number, layer: number, turned: boolean, reach?: boolean) => { x: number; y: number };
  /** What the Mac helper's finger lane maps Swift's fingers with, as `sample` maps the page's (13-native-6b-4, fingerLane.ts). */
  fingerMap: () => FingerMap;
}

/** The engine's boxes as the page's half reads them, live (the page's own plate). */
function viewOf(canvas: HTMLCanvasElement, r: PointerRefs): PointerView {
  return {
    shot: () => r.macroShotRef.current,
    turn: (layer) => r.rotationAnglesRef.current[layer] || 0,
    layer1View: () => r.layer1ViewRef.current,
    settings: () => r.settingsRef.current,
    layer: () => r.activeLayerRef.current,
    tool: () => r.activeToolRef.current,
    size: () => canvas,
    boxed: () => !!r.stageRef.current || !!r.frameRef.current,
    aim: () => r.onAimRef.current,
    pinchZoom: () => r.onPinchZoomRef.current,
  };
}

/**
 * Put the pointer and the fingers on `canvas`, the page's own plate: the
 * page's half (`attachPagePointer`) and the engine's (`makeHands`) joined by
 * a function call, each sample taken in the event's own handler, so every
 * box is written when and as it always was. Returns `detach`, which the frame
 * loop's cleanup calls where it took the listeners off before.
 */
export function attachPointer(canvas: HTMLCanvasElement, refs: PointerRefs): { detach: () => void } {
  const hands = makeHands(refs);
  const { fluidsRef, externalTiltRef } = refs;
  const page = attachPagePointer(canvas, viewOf(canvas, refs), {
    hand: hands.take,
    lend: (tool) => refs.desk({ activeTool: tool as DeskState['activeTool'] }),
    cover: (layer, v) => {
      if (layer === null) { for (const f of fluidsRef.current) if (f) f.coverHand = 0; return; }
      const f = fluidsRef.current[layer];
      if (f) f.coverHand = v;
    },
    tilt: externalTiltRef ? (x, y, at) => { const ext = externalTiltRef.current; ext.x = x; ext.y = y; ext.at = at; } : undefined,
  }, refs);
  refs.drawnRectRef.current = page.drawnRect;
  refs.plateAtRef.current = page.plateAt;
  refs.wallPointRef.current = page.wallPoint;
  return { detach: () => { page.detach(); hands.release(); } };
}

/**
 * The page's half of the pointer (PLAN 50d-5e-1): the canvas's mouse and
 * touch events, the fingers counted into chords, the closeup's Alt-drag and
 * two-finger camera (the page's own `onAim` and `onPinchZoom`), the cover
 * glass's pinch and a five-finger grab, each hand placed on the plate
 * through `view` and told to the engine through `sink`. The lines are the
 * pointer's as they were before the split; where one wrote a box the engine
 * keeps, it now hands `sink` the sample that writes it.
 */
export function attachPagePointer(canvas: HTMLCanvasElement, view: PointerView, sink: PointerSink, boxes: PointerBoxes): PagePointer {
  const { pinchRef, aimDragRef, aimProbeRef } = boxes;
  // ── Mouse / touch handlers ─────────────────────────────────────
  // Where the picture actually sits in the element: the whole box, unless a
  // stage is attached and the canvas is letterboxed inside it.
  const drawnRect = (): DOMRect => {
    const box = canvas.getBoundingClientRect();
    const size = view.size();
    // `objectFit: contain` is set for a stage *and* for the desk's preview,
    // so both letterbox and both need the same correction. Only the stage
    // used to get it, which put the brush wherever the letterbox bars moved
    // it to — on a 1200x800 buffer shown in a 582x606 hole that is 109px of
    // vertical error and a 2x scale error.
    if (!view.boxed() || size.width === 0 || size.height === 0) return box;
    const s = Math.min(box.width / size.width, box.height / size.height);
    const w = size.width * s, h = size.height * s;
    return new DOMRect(box.left + (box.width - w) / 2, box.top + (box.height - h) / 2, w, h);
  };
  /*
    A point on the wall (the canvas, normalised, y up) as a point on the
    plate, through the same camera as this screen's own pointer: the
    remote's pad sends the wall's points (PLAN 8-draw-a), and the wall is
    the middle of a plate half again as wide, turned and magnified. A
    DOMRect the canvas's own size stands for the screen's box; only its
    proportions are read.
  */
  const wallPoint = (u: number, v: number, layer: number, turned: boolean, reach?: boolean) => {
    const size = view.size();
    const rect = new DOMRect(0, 0, Math.max(1, size.width), Math.max(1, size.height));
    const p = fluidPointAt(u * rect.width, (1 - v) * rect.height, rect, layer, turned, reach);
    return { x: p.x / GRID_SIZE, y: p.y / GRID_SIZE };
  };
  /*
    Where a pointer is, in the plate's cells, not rounded: the Spin tool
    reads a hand's angle round the middle from it, and a pointer rounded to
    a cell is an angle rounded to a sixtieth of a radian at a third of the
    plate out, which at sixty readings a second is a turn a second of noise.
  */
  const fluidPointAt = (clientX: number, clientY: number, rect: DOMRect, layer = view.layer(), turned = true, reach = false) => {
    const shot = view.shot(), st = view.settings();
    // The dishes the frame was drawn with, cords and all (50d-5e-1e); the setting only until there is a frame.
    const spread = shot.dishSpread ?? dishSpreadOf(st);
    return pointerOnPlate(clientX - rect.left, clientY - rect.top, rect.width, rect.height, layer, turned ? view.turn(layer) : 0,
      shot.cx, shot.cy, shot.zoom, spread, view.layer1View(), GRID_SIZE, reach, projectorLensMapFor(st, rect.width, rect.height));
  };
  /*
    The same map as `fluidPointAt`, for the Mac helper (13-native-6b-4): the
    picture's place in the window, the layer, the spread and the edge band.
    The helper reads the camera from its own engine, and the dishes as drawn
    with it, so only what the page alone knows goes; the spread here is what
    it falls back on before its first frame.
  */
  const fingerMap = (): FingerMap => {
    const r = drawnRect(), st = view.settings();
    return {
      left: r.left, top: r.top, width: r.width, height: r.height, layer: view.layer(),
      spread: view.shot().dishSpread ?? dishSpreadOf(st), reach: LAYING_TOOLS.has(view.tool()),
    };
  };
  const plateAt = (clientX: number, clientY: number) => {
    const p = fluidPointAt(clientX, clientY, drawnRect(), view.layer(), true, LAYING_TOOLS.has(view.tool()));
    return { x: p.x / GRID_SIZE, y: p.y / GRID_SIZE };
  };
  /*
    A hand's sample: where it is on the plate, unrounded, in the plate's uv
    (`hands.ts` takes its cell and the Spin tool its angle from it). A
    pouring hand in the screen's edge band reaches the dish past it
    (lib/pointerPlate.ts, PLAN 18a-18); the Spin tool is not a laying tool,
    so its hands read the plain point, as `spinHand` always did.
  */
  const sample = (id: number, phase: HandSample['phase'], clientX: number, clientY: number, reach = LAYING_TOOLS.has(view.tool())): HandSample => {
    const p = fluidPointAt(clientX, clientY, drawnRect(), view.layer(), true, reach);
    return { id, phase, x: p.x / GRID_SIZE, y: p.y / GRID_SIZE, at: performance.now() };
  };
  const getTransformedMousePos = (clientX: number, clientY: number, rect: DOMRect) => {
    const p = fluidPointAt(clientX, clientY, rect, view.layer(), true, LAYING_TOOLS.has(view.tool()));
    return { x: Math.floor(p.x), y: Math.floor(p.y) };
  };

  /*
    The closeup camera by hand. Alt (Option) and drag grabs the view and
    pans it, the way a map moves under a hand; Alt-click fixes the camera
    on the spot under the pointer. The tools do nothing meanwhile. Only
    while zoomed in: at 1x there is nothing to aim.
  */
  const aimAtPointer = (clientX: number, clientY: number) => {
    const p = getTransformedMousePos(clientX, clientY, drawnRect());
    aimProbeRef.current.aims++;
    view.aim()?.(Math.min(1, Math.max(0, (p.x + 0.5) / GRID_SIZE)), Math.min(1, Math.max(0, (p.y + 0.5) / GRID_SIZE)));
  };
  const panAim = (e: MouseEvent) => {
    const drag = aimDragRef.current!;
    drag.moved += Math.abs(e.movementX) + Math.abs(e.movementY);
    const rect = drawnRect();
    const angle = view.turn(view.layer());
    const scale = Math.max(rect.width, rect.height) * 1.5 * Math.max(0.0001, view.shot().zoom);
    const sx = e.movementX, sy = -e.movementY;   // the plate's uv counts up
    const du = (sx * Math.cos(-angle) - sy * Math.sin(-angle)) / scale;
    const dv = (sx * Math.sin(-angle) + sy * Math.cos(-angle)) / scale;
    drag.aimX = Math.min(1, Math.max(0, drag.aimX - du));
    drag.aimY = Math.min(1, Math.max(0, drag.aimY - dv));
    // At most once a frame: each is a settings write.
    const now = performance.now();
    if (now - drag.sent > 16) { drag.sent = now; view.aim()?.(drag.aimX, drag.aimY); }
  };

  const handleMouseMove = (e: MouseEvent) => {
    // The mouse a browser makes of a finger already handed over: WebKit's on the touch Mac, a phone's after a tap (nativeFingers.ts).
    if (fingersBusy()) return;
    if (aimDragRef.current) { panAim(e); return; }
    sink.hand(sample(MOUSE_HAND, 'move', e.clientX, e.clientY));
  };

  const handleMouseDown = (e: MouseEvent) => {
    if (fingersBusy()) return;
    const probe = aimProbeRef.current;
    const aim = view.aim();
    probe.downs++; if (e.altKey) probe.altDowns++;
    probe.zoom = view.shot().zoom; probe.hasAim = !!aim;
    if (e.altKey && view.shot().zoom > 1.005 && aim) {
      // Start from where the camera is looking now, whoever was moving it.
      const shot = view.shot();
      aimDragRef.current = { x0: e.clientX, y0: e.clientY, moved: 0, aimX: shot.cx, aimY: shot.cy, sent: 0 };
      e.preventDefault();
      return;
    }
    sink.hand(sample(MOUSE_HAND, 'down', e.clientX, e.clientY));
  };
  const handleMouseUp = (e: MouseEvent) => {
    // Not the let-go of a finger's stroke: the finger's own touchend is.
    if (fingersBusy()) return;
    const drag = aimDragRef.current;
    if (drag) {
      aimDragRef.current = null;
      if (drag.moved < 4) aimAtPointer(e.clientX, e.clientY);
      else view.aim()?.(drag.aimX, drag.aimY);
      return;
    }
    // No place: the hands read none on a let-go, and this listener is the window's, so no layout read on every click.
    sink.hand({ id: MOUSE_HAND, phase: 'up', x: 0, y: 0, at: performance.now() });
  };

  /*
    Fingers, each one a hand (`hands.ts` keeps them: the first finger down
    the pointer, every other finger a hand of its own, the oldest taking
    over the pointer when its finger lifts).

    Two fingers on the closeup are the camera instead (onPinchZoom): apart
    and together is the magnification, both moving is the aim, the way a map
    moves under two fingers. Only with the closeup in, and only where the app
    asked for it; everywhere else two fingers are two hands.

    The fingers on the glass, not on the page. `touches` counts every
    finger on the screen, so a thumb resting on the dock (a tool, the Amount
    slider) and one finger landing on the closeup read as a pinch, spanned
    down to the thumb, and the plate could not be painted until the thumb
    came off the dock. `targetTouches` is the fingers that began on the
    canvas.
  */
  const letGo = () => sink.hand({ id: ALL_HANDS, phase: 'cancel', x: 0, y: 0, at: performance.now() });
  const sendZoomPinch = (pinch: NonNullable<typeof pinchRef.current>, span: { d: number; mx: number; my: number }) =>
    applyZoomPinch(pinch, span, drawnRect(), view.turn(view.layer()), view.shot().zoom, view.pinchZoom(), view.aim());
  const handleTouchStart = (e: TouchEvent) => {
    if (pinchRef.current || coverPinch.active()) return;
    /*
      On the closeup by what the look asks for, not by where the camera
      has got to: the camera eases in over a second or so after the Zoom
      button, and gating on its zoom left the first pinch in that second
      painting two drops instead (npm run phone found it on a slow plate).
    */
    const asked = macroZoomOf(view.settings());
    /*
      A pair, not three or four: fingers are counted into chords before they reach
      here (nativeFingers.ts), and three landing together are Blow and four Press on
      the closeup too, as everywhere (the owner, 2026-12-08). A finger that joins a
      pair already pinching is the camera's (the early return above), as before.
    */
    if (e.targetTouches.length === 2 && view.pinchZoom() && asked > 1.05) {
      // The second finger of a pair on the closeup: the camera, not a brush.
      // Whatever the first finger had started is let go of, and a chord's lent
      // Finger handed back: the pair is the camera's, no tool's.
      letGo();
      if (lent && view.tool() === lent.tool) { sink.lend(lent.was); lent = null; }
      const span = pinchSpan(e);
      const shot = view.shot();
      pinchRef.current = { d0: Math.max(10, span.d), mx0: span.mx, my0: span.my, zoom0: asked, aimX: shot.cx, aimY: shot.cy, sent: 0, last: null, panned: false };
      return;
    }
    for (const t of Array.from(e.changedTouches)) sink.hand(sample(t.identifier, 'down', t.clientX, t.clientY));
  };
  const handleTouchEnd = (e: TouchEvent) => {
    const pinch = pinchRef.current;
    if (pinch) {
      if (e.targetTouches.length === 0) {
        // The last move a frame's throttle held back, so the camera ends
        // where the fingers did, as the Alt-drag's mouseup does.
        if (pinch.last) sendZoomPinch(pinch, pinch.last);
        pinchRef.current = null;
      }
      return;
    }
    const phase = e.type === 'touchcancel' ? 'cancel' : 'up';
    for (const t of Array.from(e.changedTouches)) sink.hand(sample(t.identifier, phase, t.clientX, t.clientY));
    if (e.targetTouches.length === 0) letGo();
  };
  const handleTouchMove = (e: TouchEvent) => {
    const pinch = pinchRef.current;
    if (pinch) {
      if (e.targetTouches.length < 2) return;
      pinch.last = pinchSpan(e);
      const now = performance.now();
      if (now - pinch.sent < 16) return;   // at most once a frame: each is a settings write
      pinch.sent = now;
      sendZoomPinch(pinch, pinch.last);
      return;
    }
    if (coverPinch.active()) return;
    for (const t of Array.from(e.changedTouches)) sink.hand(sample(t.identifier, 'move', t.clientX, t.clientY));
  };

  const coverPinch = attachCoverPinch({
    canvas,
    isCloseup: () => macroZoomOf(view.settings()) > 1.05,
    /*
      The tool from before a chord's lend: the count lends Finger to a pair before it
      plays the pair's touchstart, and the cover glass's pinch is Drop's (Play's
      tray), so read after the lend a spreading pair on Play never squeezed the glass
      and painted two streaks instead (found in review, `npm run nativefingers`).
    */
    getTool: () => (lent ? lent.was : view.tool()),
    cover: sink.cover,
    getLayer: () => view.layer(),
    onPinchEnter: letGo,
  });
  canvas.addEventListener('mousemove', handleMouseMove);
  canvas.addEventListener('mousedown', handleMouseDown);
  window.addEventListener('mouseup', handleMouseUp);
  canvas.addEventListener('touchstart', handleTouchStart);
  canvas.addEventListener('touchend', handleTouchEnd);
  canvas.addEventListener('touchcancel', handleTouchEnd);
  canvas.addEventListener('touchmove', handleTouchMove);
  /*
    Fingers counted into chords (nativeFingers.ts): the touch Mac's, sent by the
    native app, and a phone's or an iPad's own touch events, stopped at the window
    and counted first (PLAN 13-native-touch-d). Either way they arrive as touch
    events on this canvas, to the touch listeners above, and how many land together picks
    the tool they play (the owner, 2026-12-08): one the selected tool, two Finger,
    three Blow, four Press. The tool is lent to the hand for as long as it is on the
    glass and handed back when it lifts, unless the desk picked another meanwhile.
    Five fingers grab the plate itself: the hand's turn turns the dish through the
    Spin tool's own turntable hand (a hand on the rim, so the dish has its drag and
    inertia as under any hand), and its slide tips the flat dish that way, as the
    remote phone's tilt does (externalTiltRef, lib/handTilt.ts).
  */
  const CHORD_TOOL: Partial<Record<Chord, string>> = { finger: 'finger', blow: 'blow', press: 'press' };
  let lent: { tool: string; was: string } | null = null;
  let tiltHeld = 0;
  const handTilt = (g: Grab) => {
    const tilt = sink.tilt;
    if (!tilt || clockIsFixed()) return;
    window.clearInterval(tiltHeld); tiltHeld = 0;
    // Let go: the dish is set down level, as the phone's tilt ends (the tip's age past its hold, lib/handTilt.ts).
    if (g.phase === 'end') { tilt(0, 0, -1e9); return; }
    const span = Math.max(1, Math.min(g.rect.width, g.rect.height));
    const tip = (d: number) => {
      const f = d / span, m = Math.abs(f);
      return m < GRAB_TILT_DEAD ? 0 : Math.sign(f) * Math.min(1, (m - GRAB_TILT_DEAD) / (GRAB_TILT_FULL - GRAB_TILT_DEAD));
    };
    // The screen's signs, as handTilt's: slid right, the right edge dips; slid up (y down the page), the top edge dips.
    const sx = tip(g.dx), sy = tip(-g.dy);
    /*
      The hand is on the stage's glass, in screen axes: `tipPlate` turns
      `externalTiltRef` into each layer's dish frame every step alongside the
      Tilt knobs (PLAN 18a-13e), so this only renews the screen-axis reading
      every tenth of a second while held so the tip does not fade out after a
      second and a half (the tip's age).
    */
    const put = () => {
      tilt(sx, sy, showNow() * 0.001);
    };
    put();
    tiltHeld = window.setInterval(put, 100);
  };
  const handTurn = (g: Grab) => {
    if (g.phase === 'end') { sink.hand({ id: GRAB_HAND, phase: 'up', x: 0, y: 0, at: performance.now() }); return; }
    // A hand on the dish's rim, turned as the grabbing hand turns: the turntable reads its angle round the middle.
    const r = drawnRect();
    const R = 0.4 * Math.min(r.width, r.height);
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    sink.hand(sample(GRAB_HAND, g.phase === 'start' ? 'down' : 'move', cx + R * Math.cos(g.twist), cy + R * Math.sin(g.twist), false));
  };
  const giveBack = () => {
    if (lent && view.tool() === lent.tool) sink.lend(lent.was);
    lent = null;
  };
  let grabbed: Grab | null = null;
  const grab = (g: Grab) => {
    grabbed = g.phase === 'end' ? null : g;
    handTurn(g); handTilt(g);
  };
  const nativeFingers = attachNativeFingers(canvas, {
    chord: (c) => {
      const tool = CHORD_TOOL[c];
      if (!tool) return;
      lent = { tool, was: view.tool() };
      sink.lend(tool);
    },
    release: giveBack,
    grab,
  });

  /*
    A hand can be on the glass as the listeners come off: after a graphics
    crash the page gives the worker a new canvas under it (PLAN 54r-4g), and
    the fingers' lift then reaches nobody. The count forgets its hand without
    a word, so what the hand was lent is given back here. Left out, the desk
    stayed on Blow after three fingers were lifted, and the plate kept the
    turn and tip of a grab that had ended (`npm run nativefingers`).
  */
  const detach = () => {
    nativeFingers.detach();
    giveBack();
    if (grabbed) grab({ ...grabbed, phase: 'end' });
    window.clearInterval(tiltHeld);
    coverPinch.detach();
    canvas.removeEventListener('mousemove', handleMouseMove);
    canvas.removeEventListener('mousedown', handleMouseDown);
    window.removeEventListener('mouseup', handleMouseUp);
    canvas.removeEventListener('touchstart', handleTouchStart);
    canvas.removeEventListener('touchend', handleTouchEnd);
    canvas.removeEventListener('touchcancel', handleTouchEnd);
    canvas.removeEventListener('touchmove', handleTouchMove);
    pinchRef.current = null;
  };
  return { detach, drawnRect, plateAt, wallPoint, fingerMap };
}
