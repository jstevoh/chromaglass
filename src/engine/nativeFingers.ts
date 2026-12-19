import { hypot } from '../lib/hypot.ts';
/**
 * Fingers on a Mac's own touch screen, handed to the plate by the native Mac app
 * (PLAN 13-native-touch; the owner asked 2026-12-08, on the MacBook Pro with the
 * touch screen).
 *
 * What was measured on that Mac (macOS 27.2, 2026-12-08, a probe page in Chrome 158,
 * Safari 27.2 and a bare WKWebView): no web engine on the Mac hands a page a single
 * touch. `navigator.maxTouchPoints` is 0, there is no `touchstart`, and a finger on
 * the glass arrives as the one mouse pointer, two fingers moving as a scroll and a
 * pinch as WebKit's gesture events. So a page cannot see the second finger, and
 * Electron's Chromium is the same engine as that Chrome: the touch screen can only
 * ever reach the plate through the native app.
 *
 * The app can see every finger. A gesture recognizer for direct touches on its web
 * view (mac/Sources/ChromaGlassNative/Fingers.swift) got up to six at once, each its
 * own, about 6 ms after the finger met the glass and then every 8 ms (the panel's
 * 120 Hz). It sends them here on the bridge's `fingers` channel, in the page's own
 * CSS pixels, top-left origin:
 *
 *   { phase: 'start' | 'move' | 'end' | 'cancel', fingers: [{ id, x, y }, ...] }
 *
 * and this file plays them to the plate as the phone's fingers: a `touchstart`,
 * `touchmove`, `touchend` or `touchcancel` on the canvas, carrying `changedTouches`
 * and `targetTouches` as a phone's browser would. The phone's touch path
 * (`pointer.ts`: the first finger the pointer, every other finger a hand of its own;
 * `coverPinch.ts`: two fingers on the closeup the camera, a pinch the cover glass)
 * then runs unchanged, line for line. That is the point: one set of hands in the
 * liquid, whether the glass is a phone's or the Mac's, so nothing the phone's checks
 * prove (`npm run phone`) has a second copy to drift from.
 *
 * Why not a PointerEvent with `pointerType: 'touch'`. The plate's fingers are read
 * from touch events, and a pointer path would be a second reading of the same hands.
 * The events made here are plain `Event`s with the touch lists on them, so a listener
 * written for a phone takes them as they are.
 *
 * Only the plate's fingers come this way. The app catches only touches that begin on
 * the plate's rectangle (this file tells it where that is, `region`), so a finger on
 * a desk button stays the click macOS makes of it. A touch that begins on the plate's
 * rectangle but over something drawn on top of it (a chip, a card) is not the plate's:
 * if it lifts where it landed it is clicked, as a tap; otherwise it is let go.
 *
 * How many fingers land says what they do (the owner, 2026-12-08), as a hand on a real
 * dish would: one finger is the selected tool; two are fingertips in the liquid (the
 * Finger tool); three blow on it (Blow); four are a flat hand pressing the cover
 * glass (Press); five grab the plate, so turning the hand turns the dish and sliding it
 * tilts the plate that way (`chordOf`). Fingers in a chord do not meet the glass at
 * once: one hand's land within a few tens of milliseconds of each other. So the count
 * is taken `CHORD_MS` after the first finger lands (sooner if a fifth lands or one
 * lifts), and until then nothing is played; the fingers' moves in that wait are kept,
 * not lost, as the touches' places when they are played. A finger that lands after the
 * count joins the chord as one more hand of it.
 *
 * And the mouse that macOS still makes. WebKit turns a finger the app caught into
 * mouse events too (pointerdown, then a pointercancel). While any of the app's fingers
 * is down, and for a moment after the last lifts, `fingersBusy()` is true and the
 * plate's mouse handlers ignore what comes (`pointer.ts`), so one finger is not also
 * a mouse drop.
 *
 * The phone and the iPad count the same way (PLAN 13-native-touch-d, the owner asked
 * 2026-12-08). Their browsers hand the page every finger already, so there is nothing
 * to catch: their touch events on a plate are stopped at the window's door
 * (`takeTouch`) and go through the same count, the same chords and the same replay, so
 * one set of rules decides what a hand on the glass is wherever the glass is. Before
 * this a phone's fingers were each a hand of the selected tool however many landed.
 * The same hush covers the mouse a phone's browser makes of a tap after its touchend.
 */

/** A finger as the app sends it: its own id for as long as it is down, where it is in CSS pixels. */
export interface NativeFinger { id: number; x: number; y: number }
export type FingerPhase = 'start' | 'move' | 'end' | 'cancel';
export interface FingerBatch {
  phase: FingerPhase; fingers: NativeFinger[];
  /** When the fingers did this, on `performance.now()`'s clock: a browser's touch event's own stamp. The app sends none. */
  at?: number;
}

/** What a count of fingers is: the selected tool, or a tool of the hand's own. */
export type Chord = 'tool' | 'finger' | 'blow' | 'press' | 'grab';
/** One finger the tool, two Finger, three Blow, four Press, five or more the plate grabbed (the owner, 2026-12-08). */
export function chordOf(n: number): Chord {
  return n <= 1 ? 'tool' : n === 2 ? 'finger' : n === 3 ? 'blow' : n === 4 ? 'press' : 'grab';
}

/**
 * A grabbing hand, for the plate's turn and tilt: how far the hand has turned since it
 * landed (radians, clockwise on the screen, the mean of each finger's turn about the
 * hand's middle, so a hand slid without turning turns nothing), how far its middle has
 * moved (CSS pixels), and the plate's rectangle to measure both against.
 */
export interface Grab { phase: 'start' | 'move' | 'end'; twist: number; dx: number; dy: number; rect: DOMRect }

/** What the plate does with a chord (`pointer.ts`). */
export interface FingerHooks {
  /** The count is in: called before the chord's first touchstart is played. */
  chord?: (c: Chord) => void;
  /** Every finger is off the glass: called after the last touchend. */
  release?: () => void;
  /** Five fingers: the hand's turn and slide, instead of touches. */
  grab?: (g: Grab) => void;
}

/** The bridge's member (mac/…/Resources/bridge.js; desktop/preload.cjs answers that there is none). */
interface FingersDoor {
  /** True only in the native app's bridge.js; Electron's preload has the same members, inert, and `false` here. */
  touch: boolean;
  region: (rects: { x: number; y: number; w: number; h: number }[]) => void;
  onTouch: (fn: (batch: FingerBatch) => void) => () => void;
}

/** A Touch as the plate's listeners read it. */
interface FingerTouch {
  identifier: number; clientX: number; clientY: number; pageX: number; pageY: number;
  screenX: number; screenY: number; target: EventTarget; radiusX: number; radiusY: number; force: number; rotationAngle: number;
}

/** How long after the first finger lands the fingers are counted, ms. One hand's fingers land within this of each other. */
export const CHORD_MS = 70;
/** How long after the last finger lifts the mouse WebKit made of it is still ignored, ms. */
export const MOUSE_HUSH_MS = 400;
/** A finger that began over something on top of the plate is a tap on it if it moved less than this, CSS px. */
export const TAP_SLOP_PX = 12;

const hooksOf = new Map<HTMLCanvasElement, FingerHooks>();
/** The fingers on a plate: which canvas each began on, and where it is now. */
const onPlate = new Map<number, { canvas: HTMLCanvasElement; x: number; y: number }>();
/** The fingers that began over something else inside the plate's rectangle. */
const elsewhere = new Map<number, { el: Element; x0: number; y0: number; far: boolean }>();
/** From the first finger on a plate to the last off it. */
let hand: {
  canvas: HTMLCanvasElement; chord: Chord | null; timer: ReturnType<typeof setTimeout> | null;
  /** When the first finger landed, by the browser's stamp (none from the app): the chord's touchstart carries it. */
  at0?: number;
  grab: { cx: number; cy: number; angles: Map<number, number>; last: number; dx: number; dy: number } | null;
} | null = null;
let lastLift = -Infinity;
let unlisten: (() => void) | null = null;
let regionTimer: ReturnType<typeof setInterval> | null = null;
let sentRegion = '';

/** The counts a check reads (`window.__cgNativeFingers`, lib/checkHooks.ts). */
export type FingerStats = { batches: number; starts: number; moves: number; ends: number; taps: number; maxDown: number; chords: Chord[] };
export const fingerStats: FingerStats = { batches: 0, starts: 0, moves: 0, ends: 0, taps: 0, maxDown: 0, chords: [] as Chord[] };

function door(): FingersDoor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { __CHROMAGLASS_NATIVE__?: { fingers?: Partial<FingersDoor> } };
  const f = w.__CHROMAGLASS_NATIVE__?.fingers;
  // Electron's preload carries the same members, inert (the two bridges are held equal by
  // `npm run macshell`): `touch` says which one this is, so Electron's bridge is never asked
  // (its own touch events, on a touch-screen PC, come through the window's door like any browser's).
  return f && f.touch === true && typeof f.onTouch === 'function' && typeof f.region === 'function' ? (f as FingersDoor) : null;
}

/** True while the app's fingers are on the glass, and for a moment after: the plate's mouse is WebKit's echo of them. */
export function fingersBusy(now = performance.now()): boolean {
  return onPlate.size > 0 || elsewhere.size > 0 || now - lastLift < MOUSE_HUSH_MS;
}

function touchOf(id: number, x: number, y: number, target: EventTarget): FingerTouch {
  return {
    identifier: id, clientX: x, clientY: y, pageX: x + window.scrollX, pageY: y + window.scrollY,
    screenX: x + window.screenX, screenY: y + window.screenY, target, radiusX: 1, radiusY: 1, force: 1, rotationAngle: 0,
  };
}

/** Play one touch event on `canvas`, as a phone's browser would have. */
function play(type: 'touchstart' | 'touchmove' | 'touchend' | 'touchcancel', canvas: HTMLCanvasElement, changed: FingerTouch[], at?: number) {
  if (changed.length === 0) return;
  const target: FingerTouch[] = [];
  for (const [id, f] of onPlate) if (f.canvas === canvas) target.push(touchOf(id, f.x, f.y, canvas));
  const every: FingerTouch[] = [];
  for (const [id, f] of onPlate) every.push(touchOf(id, f.x, f.y, f.canvas));
  const ev = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperties(ev, {
    changedTouches: { value: changed }, targetTouches: { value: target }, touches: { value: every },
    altKey: { value: false }, ctrlKey: { value: false }, metaKey: { value: false }, shiftKey: { value: false },
  });
  /*
    The finger's own time, where the browser gave one. Play reads a drag from a hold
    by the touch events' stamps, not by when its handler ran (lib/playGesture.ts,
    `Finger.dragMs`: a page late drawing a frame runs the hold's timer before the
    moves queued behind it). A replayed event would otherwise carry the moment it
    was replayed, the count's 70 ms late for a landing.
  */
  if (at !== undefined && Number.isFinite(at)) Object.defineProperty(ev, 'timeStamp', { value: at });
  replayed.add(ev);
  canvas.dispatchEvent(ev);
}

/** Which attached plate a finger landing at (x, y) is on, if nothing is drawn over it there; else what is. */
function plateAt(x: number, y: number): { canvas: HTMLCanvasElement | null; over: Element | null } {
  const el = document.elementFromPoint(x, y);
  for (const c of hooksOf.keys()) if (el === c) return { canvas: c, over: null };
  return { canvas: null, over: el };
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
function middleOf(canvas: HTMLCanvasElement) {
  let cx = 0, cy = 0, n = 0;
  for (const f of onPlate.values()) if (f.canvas === canvas) { cx += f.x; cy += f.y; n++; }
  return n ? { cx: cx / n, cy: cy / n, n } : null;
}
function grabNow(phase: Grab['phase']) {
  if (!hand?.grab) return;
  const g = hand.grab;
  const m = middleOf(hand.canvas);
  let twist = 0, k = 0;
  if (m) {
    for (const [id, a0] of g.angles) {
      const f = onPlate.get(id);
      if (!f) continue;
      twist += wrap(Math.atan2(f.y - m.cy, f.x - m.cx) - a0); k++;
    }
  }
  // Fewer than two fingers left: no turn can be read, so the last one holds.
  const turn = k >= 2 ? twist / k : g.last;
  g.last = turn;
  if (m) { g.dx = m.cx - g.cx; g.dy = m.cy - g.cy; }
  hooksOf.get(hand.canvas)?.grab?.({ phase, twist: turn, dx: g.dx, dy: g.dy, rect: hand.canvas.getBoundingClientRect() });
}
/*
  A finger leaving the grab, or joining it, moves the hand's middle and the
  angles round it though the hand did not move: a thumb lifted alone swung the
  read turn 0.19 rad in one 8 ms batch (measured on a hand-shaped five), a kick
  to the dish. So when the fingers change, the turn and slide so far are kept
  and the fingers that remain are measured afresh from them.
*/
function rebaseGrab() {
  if (!hand?.grab) return;
  const g = hand.grab;
  const m = middleOf(hand.canvas);
  if (!m) return;
  g.cx = m.cx - g.dx; g.cy = m.cy - g.dy;
  g.angles = new Map();
  for (const [id, f] of onPlate) if (f.canvas === hand.canvas) g.angles.set(id, Math.atan2(f.y - m.cy, f.x - m.cx) - g.last);
}
/** The next frame, or near it where there are none (a check in Node). */
const nextFrame = (fn: () => void) => {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => fn());
  else setTimeout(fn, 17);
};

/** The count is in: say what the chord is, then play every finger down so far as one touchstart. */
function decide() {
  if (!hand || hand.chord) return;
  if (hand.timer !== null) { clearTimeout(hand.timer); hand.timer = null; }
  const canvas = hand.canvas;
  let n = 0;
  for (const f of onPlate.values()) if (f.canvas === canvas) n++;
  const chord = chordOf(n);
  hand.chord = chord;
  fingerStats.chords.push(chord);
  hooksOf.get(canvas)?.chord?.(chord);
  if (chord === 'grab') {
    const m = middleOf(canvas)!;
    const angles = new Map<number, number>();
    for (const [id, f] of onPlate) if (f.canvas === canvas) angles.set(id, Math.atan2(f.y - m.cy, f.x - m.cx));
    hand.grab = { cx: m.cx, cy: m.cy, angles, last: 0, dx: 0, dy: 0 };
    grabNow('start');
    return;
  }
  const changed: FingerTouch[] = [];
  for (const [id, f] of onPlate) if (f.canvas === canvas) changed.push(touchOf(id, f.x, f.y, canvas));
  play('touchstart', canvas, changed, hand.at0);
}

function letGoIfDone() {
  if (onPlate.size === 0 && elsewhere.size === 0) lastLift = performance.now();
  if (hand && ![...onPlate.values()].some(f => f.canvas === hand!.canvas)) {
    const h = hand;
    hand = null;
    if (h.timer !== null) clearTimeout(h.timer);
    if (h.chord) hooksOf.get(h.canvas)?.release?.();
  }
}

/**
 * One batch of fingers: from the app, or from the browser's own touch events on a
 * plate (`on`, the canvas they began on, so no hit test is asked). Exported for the
 * checks, which play batches without a Mac or a phone.
 */
export function takeFingers(batch: FingerBatch, on?: HTMLCanvasElement): void {
  fingerStats.batches++;
  const fingers = Array.isArray(batch?.fingers) ? batch.fingers.filter(f => f && Number.isFinite(f.x) && Number.isFinite(f.y)) : [];
  if (batch.phase === 'start') {
    const late: FingerTouch[] = [];
    for (const f of fingers) {
      if (onPlate.has(f.id) || elsewhere.has(f.id)) continue;
      const { canvas, over } = on ? { canvas: on, over: null } : plateAt(f.x, f.y);
      if (canvas && (!hand || hand.canvas === canvas)) {
        onPlate.set(f.id, { canvas, x: f.x, y: f.y });
        fingerStats.starts++;
        if (!hand) hand = { canvas, chord: null, timer: setTimeout(decide, CHORD_MS), grab: null, at0: batch.at };
        else if (hand.chord && hand.chord !== 'grab') late.push(touchOf(f.id, f.x, f.y, canvas));
      } else if (over && !canvas) {
        elsewhere.set(f.id, { el: over, x0: f.x, y0: f.y, far: false });
      }
    }
    fingerStats.maxDown = Math.max(fingerStats.maxDown, onPlate.size);
    if (hand?.chord === 'grab') rebaseGrab();
    if (hand && !hand.chord && onPlate.size >= 5) decide();
    if (hand && late.length) play('touchstart', hand.canvas, late, batch.at);
    return;
  }
  if (batch.phase === 'move') {
    const moved: FingerTouch[] = [];
    for (const f of fingers) {
      const p = onPlate.get(f.id);
      if (p) {
        p.x = f.x; p.y = f.y;
        fingerStats.moves++;
        if (hand?.chord && hand.chord !== 'grab' && p.canvas === hand.canvas) moved.push(touchOf(f.id, f.x, f.y, p.canvas));
        continue;
      }
      const e = elsewhere.get(f.id);
      if (e && hypot(f.x - e.x0, f.y - e.y0) > TAP_SLOP_PX) e.far = true;
    }
    if (hand?.chord === 'grab') grabNow('move');
    else if (hand?.chord) play('touchmove', hand.canvas, moved, batch.at);
    return;
  }
  /*
    end or cancel. A finger lifted inside the count's wait ends the wait: it was a tap
    of the chord it made. Its lift is held to the next frame: a frame takes the pointer
    as a hand only while it is down at that frame (stepHands), so a touchend played in
    the same moment as its touchstart laid nothing, and every tap quicker than the
    count's 70 ms was lost.
  */
  if (hand && !hand.chord && fingers.some(f => onPlate.get(f.id)?.canvas === hand!.canvas)) {
    decide();
    nextFrame(() => takeFingers(batch, on));
    return;
  }
  const lifted: FingerTouch[] = [];
  for (const f of fingers) {
    const p = onPlate.get(f.id);
    if (p) {
      onPlate.delete(f.id);
      fingerStats.ends++;
      if (hand && p.canvas === hand.canvas && hand.chord !== 'grab') lifted.push(touchOf(f.id, f.x, f.y, p.canvas));
      continue;
    }
    const e = elsewhere.get(f.id);
    if (e) {
      elsewhere.delete(f.id);
      if (batch.phase === 'end' && !e.far && typeof (e.el as HTMLElement).click === 'function') { fingerStats.taps++; (e.el as HTMLElement).click(); }
    }
  }
  if (hand?.chord === 'grab') { if (!middleOf(hand.canvas)) grabNow('end'); else rebaseGrab(); }
  else if (hand) play(batch.phase === 'end' ? 'touchend' : 'touchcancel', hand.canvas, lifted, batch.at);
  letGoIfDone();
}

/*
  A phone's, an iPad's or a touch-screen PC's own fingers (PLAN 13-native-touch-d;
  the owner asked 2026-12-08, "can the iphone/ipad take advantage of this control
  scheme as well?"). Those browsers hand the page every finger as a touch event, so
  nothing has to catch them for the page: the count has to sit in front of the
  plate's touch listeners instead. One listener on the window, in the capture phase,
  hears a touch on a plate before anything else on the page does (the plate's own
  listeners, the cover glass's pinch, Play's reading of the hand on the window),
  stops it there and hands its fingers to `takeFingers`, as the Mac app's are; what
  reaches those listeners is then the replay, counted and lent its tool, exactly as
  on the Mac. Why not count inside the plate's own handlers: Play reads the same
  touches on the window to pick its hand (lib/playGesture.ts), and the cover glass
  reads them for its pinch, so a count made in one handler would leave the other two
  reading the uncounted fingers; stopping the event once at the door gives all three
  the same hand, in the same order as before.

  Why the window's capture phase and not the canvas's own: at the canvas the
  plate's listeners and this one would be in the same phase at the same target,
  where the order capture-before-bubble is newer than some of the phones that open
  the site; the window's capture runs first in every engine. The listener is
  passive (it never cancels the touch: the canvas's `touch-action: none` is what
  keeps the page from scrolling under a finger), so it costs the page's scrolling
  nothing elsewhere. Only touches whose target is an attached plate are taken: the
  target of a touch is where it began, so a thumb on a tool button stays the
  button's, and a finger that began on the plate stays the plate's wherever it goes.
  A replayed event (`replayed`) is let through untouched.
*/
const replayed = new WeakSet<Event>();
const TOUCH_TYPES = ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const;
const PHASE_OF: Record<string, FingerPhase> = { touchstart: 'start', touchmove: 'move', touchend: 'end', touchcancel: 'cancel' };
/** Exported for the check, which hands it events without a browser. */
export function takeTouch(e: TouchEvent): void {
  if (replayed.has(e)) return;
  const canvas = e.target as HTMLCanvasElement;
  if (!hooksOf.has(canvas)) return;
  e.stopImmediatePropagation();
  const fingers: NativeFinger[] = [];
  for (const t of Array.from(e.changedTouches)) fingers.push({ id: t.identifier, x: t.clientX, y: t.clientY });
  takeFingers({ phase: PHASE_OF[e.type], fingers, at: e.timeStamp }, canvas);
}
let touchHeard = false;
function hearTouches(on: boolean) {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function' || on === touchHeard) return;
  touchHeard = on;
  for (const type of TOUCH_TYPES) {
    if (on) window.addEventListener(type, takeTouch as EventListener, { capture: true, passive: true });
    else window.removeEventListener(type, takeTouch as EventListener, { capture: true });
  }
}

/** Tell the app where the plates are, in CSS pixels, when that changes. */
function sendRegion() {
  const d = door();
  if (!d) return;
  const rects: { x: number; y: number; w: number; h: number }[] = [];
  for (const c of hooksOf.keys()) {
    const r = c.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) rects.push({ x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) });
  }
  const key = JSON.stringify(rects);
  if (key === sentRegion) return;
  sentRegion = key;
  d.region(rects);
}

/**
 * Let fingers reach `canvas` counted into chords, with what the plate does with a
 * chord: the native Mac app's (sent on its bridge) and the browser's own touch events
 * (a phone, an iPad, a touch-screen PC). Where neither comes (a desktop browser with
 * a mouse) nothing is ever played. Returns what undoes it.
 */
export function attachNativeFingers(canvas: HTMLCanvasElement, hooks: FingerHooks = {}): { detach: () => void } {
  if (typeof window === 'undefined') return { detach: () => {} };
  const d = door();
  hooksOf.set(canvas, hooks);
  hearTouches(true);
  if (d) {
    if (!unlisten) unlisten = d.onTouch(takeFingers);
    /*
      Where the plate is moves with the layout (a panel opened, the window resized, a
      desk changed), not only with the canvas's own size, so it is read twice a
      second and sent only when it changed: one getBoundingClientRect per plate, off
      the frame.
    */
    if (regionTimer === null) regionTimer = setInterval(sendRegion, 500);
    sendRegion();
  }
  window.__cgNativeFingers = () => ({ ...fingerStats, chords: [...fingerStats.chords] });
  return {
    detach: () => {
      hooksOf.delete(canvas);
      for (const [id, f] of onPlate) if (f.canvas === canvas) onPlate.delete(id);
      if (hand?.canvas === canvas) { if (hand.timer !== null) clearTimeout(hand.timer); hand = null; }
      if (hooksOf.size === 0) {
        hearTouches(false);
        unlisten?.(); unlisten = null;
        if (regionTimer !== null) clearInterval(regionTimer);
        regionTimer = null;
        sentRegion = '';
      }
      if (d) sendRegion();
    },
  };
}
