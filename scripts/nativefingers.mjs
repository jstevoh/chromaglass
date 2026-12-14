#!/usr/bin/env node
/**
 * The Mac's touch screen on the plate (PLAN 13-native-touch): the native app's fingers,
 * played to the plate as a phone's, and what a count of them does.
 *
 *   npm run nativefingers
 *
 * Measured on the touch-screen MacBook Pro (macOS 27.2, 2026-12-08): no web engine on
 * the Mac hands a page a touch, so the native app's gesture recognizer
 * (mac/Sources/ChromaGlassNative/Fingers.swift) sends the fingers that land on the
 * plate to the page as `{ phase, fingers: [{ id, x, y }] }`, and
 * src/engine/nativeFingers.ts plays them to the canvas as touch events, which the
 * plate's own touch path (src/engine/pointer.ts, the phone's) reads. This drives
 * that page half with no Mac and no browser: a stand-in bridge, a stand-in canvas
 * (a real EventTarget, so the plate's real listeners hear the events) and the real
 * `attachPointer` on it. Asked:
 *
 *   region    the page tells the app where its plate is, once, and again only when
 *             that changes
 *   wait      nothing reaches the plate until the fingers are counted (CHORD_MS after
 *             the first lands), and then they arrive as one touchstart, each where it
 *             is by then (moves in the wait are not lost)
 *   chords    one finger is the selected tool; two Finger, three Blow, four Press
 *             (the owner, 2026-12-08), lent to the hand while it is down and given
 *             back when it lifts, each lend and give-back a `desk` patch through the
 *             engine's real inbox (PLAN 50d-5b-4); every finger after the first is a
 *             hand of its own
 *   a lift    a quick tap (lifted inside the wait) is still counted and played
 *   late      a finger landing after the count joins as one more hand
 *   grab      five fingers do not paint: turning the hand turns the dish through the
 *             turntable's hand, sliding it tips the flat dish that way (the phone's
 *             tilt's box), and letting go sets it down level
 *   a slide   a hand slid without turning turns nothing
 *   taps      a finger landing on something drawn over the plate clicks it if it
 *             lifts where it landed, and not if it was dragged
 *   the mouse while fingers are down, and just after, the mouse WebKit makes of
 *             them is not a second hand (`fingersBusy`)
 *   elsewhere off the native app (no `fingers` on the bridge) nothing is asked of a bridge
 *   phone     a phone's or an iPad's own touch events (PLAN 13-native-touch-d): heard at
 *             the window's capture phase, passive, stopped there for a plate's touches
 *             only, counted into the same chords, replayed with the fingers' own stamps;
 *             on the closeup a pair is the camera and three are still Blow; a touch
 *             that began elsewhere is left alone; and the door closes with the last plate
 */
import { attachPointer, GRAB_TILT_FULL, GRAB_TILT_DEAD } from '../src/engine/pointer.ts';
import { takeFingers, fingersBusy, chordOf, CHORD_MS, MOUSE_HUSH_MS, fingerStats } from '../src/engine/nativeFingers.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { makeInbox } from '../src/engine/inbox.ts';
import { makeHandTilt, tipPlate, PHONE_X, PHONE_Y } from '../src/lib/handTilt.ts';

let fails = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) fails++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── A stand-in page ────────────────────────────────────────────────
const RECT = { left: 100, top: 50, right: 900, bottom: 650, width: 800, height: 600, x: 100, y: 50 };
class Canvas extends EventTarget {
  width = 800; height = 600; played = [];
  getBoundingClientRect() { return RECT; }
  dispatchEvent(ev) {
    if (ev.type.startsWith('touch')) {
      this.played.push({ type: ev.type, changed: ev.changedTouches.map((t) => [t.identifier, t.clientX, t.clientY]), target: ev.targetTouches.map((t) => t.identifier), stamp: ev.timeStamp, ev });
    }
    return super.dispatchEvent(ev);
  }
}
const canvas = new Canvas();
const chip = { clicks: 0, click() { this.clicks++; } };
// A chip drawn over the plate's top-left corner.
const CHIP = { left: 100, top: 50, right: 200, bottom: 100 };
const inside = (r, x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
const regions = [];
let listener = null;
const win = new EventTarget();
Object.assign(win, {
  scrollX: 0, scrollY: 0, screenX: 0, screenY: 0,
  setInterval: (...a) => setInterval(...a), clearInterval: (t) => clearInterval(t),
  setTimeout: (...a) => setTimeout(...a), clearTimeout: (t) => clearTimeout(t),
  __CHROMAGLASS_NATIVE__: {
    fingers: {
      touch: true,
      region: (rects) => regions.push(JSON.stringify(rects)),
      onTouch: (fn) => { listener = fn; return () => { listener = null; }; },
    },
  },
});
globalThis.window = win;
globalThis.document = { elementFromPoint: (x, y) => (inside(CHIP, x, y) ? chip : inside(RECT, x, y) ? canvas : null), querySelector: () => null };

// ── The plate's boxes, as LiquidVisualizer makes them ──────────────
const box = (v) => ({ current: v });
const spun = [];
// The fifth field is the strength the hand turns the dish with (turntable.ts `down`'s scale).
const spinHand = { down: (id, dx, dy, at, scale) => spun.push(['down', id, dx, dy, scale]), move: (id, dx, dy, at, scale) => spun.push(['move', id, dx, dy, scale]), up: (id) => spun.push(['up', id]), clear: () => spun.push(['clear']) };
/*
  The engine's inbox, the real one: a chord's lent tool reaches the tool box
  through its door as a `desk` patch (PLAN 50d-5b-4), so the chord lines below
  read the box the inbox keeps, and `desks` counts the patches that came.
*/
const inboxFor = (tool) => makeInbox(
  { settings: { ...DEFAULT_SETTINGS }, desk: { activeLayer: 0, activeTool: tool, toolAmount: 1, isAutomated: false, isActive: true }, counts: { seeds: 0, clears: 0, drains: 0 } },
  { spinVelRef: box([]), renderingRef: box(null) },
);
const inbox = inboxFor('pour');
const desks = [];
const refs = {
  desk: (patch) => { desks.push(patch); inbox.take({ type: 'desk', at: 0, patch }); },
  stageRef: box(null), frameRef: box(null), macroShotRef: box({ cx: 0.5, cy: 0.5, zoom: 1, whip: 0 }),
  settingsRef: box({ ...DEFAULT_SETTINGS }), rotationAnglesRef: box([0, 0, 0]), layer1ViewRef: box({ zoom: 1, dx: 0, dy: 0 }),
  activeLayerRef: box(0), activeToolRef: inbox.activeToolRef, toolAmountRef: box(1), fluidsRef: box([]), spinHandsRef: box([spinHand]),
  onAimRef: box(undefined), onPinchZoomRef: box(undefined), externalTiltRef: box({ x: 0, y: 0, at: -1e9 }),
  isMouseDownRef: box(false), mousePosRef: box({ x: 0, y: 0 }), lastMousePosRef: box(null), strokeLastRef: box(null),
  dropClockRef: box(0), dropLaidRef: box(null), primaryTouchRef: box(null), extraHandsRef: box(new Map()),
  pinchRef: box(null), aimDragRef: box(null), aimProbeRef: box({ downs: 0, altDowns: 0, aims: 0, zoom: 1, hasAim: false }),
  drawnRectRef: box(null), plateAtRef: box(null), wallPointRef: box(null), spinHandOf: () => spinHand,
};
const pointer = attachPointer(canvas, refs);
const send = (phase, ...fingers) => listener({ phase, fingers: fingers.map(([id, x, y]) => ({ id, x, y })) });
const last = () => canvas.played[canvas.played.length - 1];
const reset = () => { canvas.played.length = 0; };

// ── region ──
check('region: the app is told where the plate is', regions.length === 1 && regions[0] === JSON.stringify([{ x: 100, y: 50, w: 800, h: 600 }]), regions.join(' '));
check('region: a listener is on the bridge', typeof listener === 'function');
await sleep(600);
check('region: not sent again while it has not moved', regions.length === 1, `${regions.length} sends`);

// ── one finger: the selected tool, after the wait ──
reset();
send('start', [1, 400, 300]);
check('wait: nothing played before the fingers are counted', canvas.played.length === 0);
send('move', [1, 410, 305]);
await sleep(CHORD_MS + 30);
check('wait: one touchstart once counted, where the finger is by then', canvas.played.length === 1 && last().type === 'touchstart' && JSON.stringify(last().changed) === '[[1,410,305]]', JSON.stringify(canvas.played));
check('chords: one finger keeps the selected tool', refs.activeToolRef.current === 'pour');
check('chords: the finger is the plate\'s pointer', refs.primaryTouchRef.current === 1 && refs.isMouseDownRef.current === true);
send('move', [1, 420, 310]);
check('a move after the count is played', last().type === 'touchmove' && JSON.stringify(last().changed) === '[[1,420,310]]');
check('the mouse: busy while a finger is down', fingersBusy());
const downsBefore = refs.aimProbeRef.current.downs;
canvas.dispatchEvent(Object.assign(new Event('mousedown'), { clientX: 400, clientY: 300, altKey: false }));
check('the mouse: WebKit\'s mousedown of a finger is not a second hand', refs.aimProbeRef.current.downs === downsBefore);
win.dispatchEvent(new Event('mouseup'));
check('the mouse: nor does its mouseup let go of the finger\'s stroke', refs.isMouseDownRef.current === true);
{
  const at = JSON.stringify(refs.mousePosRef.current);
  canvas.dispatchEvent(Object.assign(new Event('mousemove'), { clientX: 150, clientY: 80, altKey: false }));
  check('the mouse: nor does its mousemove move the finger\'s stroke', JSON.stringify(refs.mousePosRef.current) === at, `${at} then ${JSON.stringify(refs.mousePosRef.current)}`);
}
send('end', [1, 420, 310]);
check('one finger: lifted, played as touchend with no fingers left', last().type === 'touchend' && last().target.length === 0 && refs.isMouseDownRef.current === false);
check('the mouse: still hushed just after the lift', fingersBusy());
await sleep(MOUSE_HUSH_MS + 20);
check('the mouse: free again after the hush', !fingersBusy());

// ── two, three, four fingers ──
for (const [n, tool] of [[2, 'finger'], [3, 'blow'], [4, 'press']]) {
  reset();
  refs.activeToolRef.current = 'pour';
  const fs = Array.from({ length: n }, (_, i) => [10 * n + i, 300 + 60 * i, 300]);
  // Landing a few milliseconds apart, as a hand's do.
  for (const f of fs) { send('start', f); await sleep(8); }
  await sleep(CHORD_MS);
  const s = canvas.played.filter((e) => e.type === 'touchstart');
  check(`chords: ${n} fingers are one touchstart of ${n}`, s.length === 1 && s[0].changed.length === n && s[0].target.length === n, JSON.stringify(s.map((e) => e.changed.length)));
  check(`chords: ${n} fingers lend ${tool}`, refs.activeToolRef.current === tool, refs.activeToolRef.current);
  check(`chords: every finger after the first a hand of its own (${n})`, refs.extraHandsRef.current.size === n - 1, `${refs.extraHandsRef.current.size}`);
  send('end', ...fs);
  check(`chords: lifting gives the selected tool back (${n})`, refs.activeToolRef.current === 'pour', refs.activeToolRef.current);
  await sleep(MOUSE_HUSH_MS + 20);
}
check('chords: every lend and give-back came through the inbox as a desk patch (50d-5b-4)',
  desks.length >= 6 && desks.every((d) => Object.keys(d).join() === 'activeTool'), `${desks.length} desk patches: ${desks.map((d) => d.activeTool).join(' ')}`);
check('chords: the count\'s map', ['tool', 'finger', 'blow', 'press', 'grab', 'grab'].join() === [1, 2, 3, 4, 5, 6].map(chordOf).join());

// The desk picks another tool while a chord is down: the hand does not put the old one back over it.
reset();
send('start', [40, 300, 300], [41, 360, 300]);
await sleep(CHORD_MS + 20);
refs.activeToolRef.current = 'magnet';
send('end', [40, 300, 300], [41, 360, 300]);
check('chords: a tool picked meanwhile is kept', refs.activeToolRef.current === 'magnet', refs.activeToolRef.current);
refs.activeToolRef.current = 'pour';
await sleep(MOUSE_HUSH_MS + 20);

// ── a quick tap inside the wait ──
reset();
send('start', [50, 500, 400]);
send('end', [50, 500, 400]);
// A frame takes the pointer as a hand only while it is down at that frame (stepHands), so
// the lift is held to the next frame: down now, up a frame later.
check('a lift: a tap inside the wait is down at once, and still down until a frame has seen it', canvas.played.map((e) => e.type).join() === 'touchstart' && refs.isMouseDownRef.current === true, canvas.played.map((e) => e.type).join());
await sleep(30);
check('a lift: then lifted, start then end', canvas.played.map((e) => e.type).join() === 'touchstart,touchend' && refs.isMouseDownRef.current === false, canvas.played.map((e) => e.type).join());
await sleep(MOUSE_HUSH_MS + 20);

// ── a late finger ──
reset();
send('start', [60, 300, 300]);
await sleep(CHORD_MS + 20);
send('start', [61, 600, 300]);
check('late: a finger after the count joins as a hand', last().type === 'touchstart' && JSON.stringify(last().changed) === '[[61,600,300]]' && refs.extraHandsRef.current.has(61), JSON.stringify(last()));
check('late: and does not change the tool', refs.activeToolRef.current === 'pour');
send('end', [60, 300, 300], [61, 600, 300]);
await sleep(MOUSE_HUSH_MS + 20);

// ── five fingers: the grab ──
reset(); spun.length = 0;
refs.toolAmountRef.current = 0.25;   // Pour turned down: the grab's own strength must not follow it
const R = 80, cx = 500, cy = 350;
const hand = (turn, sx = 0, sy = 0) => Array.from({ length: 5 }, (_, i) => {
  const a = (i / 5) * Math.PI * 2 + turn;
  return [70 + i, cx + sx + R * Math.cos(a), cy + sy + R * Math.sin(a)];
});
send('start', ...hand(0));
check('grab: five fingers count at once, no wait', fingerStats.chords[fingerStats.chords.length - 1] === 'grab');
check('grab: five fingers do not paint', canvas.played.length === 0 && refs.isMouseDownRef.current === false);
check('grab: the turntable takes a hand, at a hand\'s own strength and not the selected tool\'s Amount', spun.some((s) => s[0] === 'down' && s[1] === 'grab' && s[4] === 1), JSON.stringify(spun.find((s) => s[1] === 'grab')));
const angleOf = (s) => Math.atan2(s[3], s[2]);
const firstAngle = angleOf(spun.find((s) => s[1] === 'grab'));
send('move', ...hand(0.5));
const turned = spun.filter((s) => s[0] === 'move' && s[1] === 'grab');
const dA = turned.length ? Math.atan2(Math.sin(angleOf(turned[turned.length - 1]) - firstAngle), Math.cos(angleOf(turned[turned.length - 1]) - firstAngle)) : 0;
// The hand turned +0.5 rad in screen angle (y down: clockwise as seen). The plate's
// y counts up (lib/pointerPlate.ts), so the same clockwise turn is -0.5 rad round the
// plate's middle: the turntable's hand must go the way the real hand went, as the mouse
// dragged round the same path would, not merely as far.
check('grab: turning the hand half a radian clockwise turns the turntable\'s hand half a radian clockwise', Math.abs(dA + 0.5) < 0.02, `${dA.toFixed(3)} rad in the plate's angle`);
const slid = 0.5 * GRAB_TILT_FULL * 600;   // half the full tip, to the right
send('move', ...hand(0.5, slid, 0));
const t = refs.externalTiltRef.current;
// Half the full slide past the dead zone's start: (0.15 - 0.03) / (0.3 - 0.03) = 0.444.
const wantRight = (0.5 * GRAB_TILT_FULL - GRAB_TILT_DEAD) / (GRAB_TILT_FULL - GRAB_TILT_DEAD);
check('grab: sliding right tips the dish right, by the dead zone and the full slide', Math.abs(t.x - wantRight) < 0.005 && Math.abs(t.y) < 0.01 && t.at > 0, `x ${t.x.toFixed(3)} (want ${wantRight.toFixed(3)}) y ${t.y.toFixed(3)}`);
const tipRight = t.x;   // the screen's tip for that slide, on an unturned dish
const turnedNow = spun.filter((s) => s[0] === 'move' && s[1] === 'grab');
const dSlide = angleOf(turnedNow[turnedNow.length - 1]) - angleOf(turned[turned.length - 1]);
check('a slide: a hand slid without turning turns nothing', Math.abs(Math.atan2(Math.sin(dSlide), Math.cos(dSlide))) < 0.01, `${dSlide.toFixed(4)} rad`);
send('move', ...hand(0.5, 12, 0));   // 12 px of 600: inside the dead zone
check('grab: a hand that barely slides tips nothing', refs.externalTiltRef.current.x === 0 && refs.externalTiltRef.current.y === 0, JSON.stringify(refs.externalTiltRef.current));
send('move', ...hand(0.5, 0, -slid * 2));
check('grab: sliding up tips the top edge down, fully', refs.externalTiltRef.current.y >= 0.99 && Math.abs(refs.externalTiltRef.current.x) < 0.01, `y ${refs.externalTiltRef.current.y}`);
send('end', ...hand(0.5, 0, -slid * 2));
check('grab: letting go sets the dish down level and lets the turntable go', refs.externalTiltRef.current.at < 0 && refs.externalTiltRef.current.x === 0 && spun.some((s) => s[0] === 'up' && s[1] === 'grab'));
await sleep(250);   // past two of the held tip's renewals: none may tip it again
{
  const e = refs.externalTiltRef.current;
  check('grab: and it stays level after the hand has gone', e.at < 0 && e.x === 0 && e.y === 0, JSON.stringify(e));
}
refs.toolAmountRef.current = 1;
check('grab: the tool was never lent', refs.activeToolRef.current === 'pour');
await sleep(MOUSE_HUSH_MS + 20);

// ── the grab on a turned dish: tipped as the stage sees it ──
// The phone's tip reaches the solver unturned (lib/handTilt.ts, 18a-13e); the hand is on
// the stage's glass, so the grab must turn its tip by the dish's angle as tipPlate turns the
// Tilt knobs'. The same slide on a dish turned a radian must reach the plate exactly as the
// knobs set to that screen tip would; and a dish that turns on under a still hand is
// followed within a tenth of a second.
const tipOf = (knobX, knobY, phoneX, phoneY, angle) => {
  const h = makeHandTilt(); h[0] = knobX; h[2] = knobY; h[PHONE_X] = phoneX; h[PHONE_Y] = phoneY;
  const p = { plateAngle: angle, tiltX: 0, tiltY: 0, rockX: 0, rockY: 0, extTiltX: 0, extTiltY: 0 };
  tipPlate(p, h, 0, 0); return [p.extTiltX, p.extTiltY];
};
reset(); spun.length = 0;
refs.rotationAnglesRef.current = [1, 0, 0];
send('start', ...hand(0));
send('move', ...hand(0, slid, 0));
{
  const e = refs.externalTiltRef.current;
  const [gx, gy] = tipOf(0, 0, e.x, e.y, 1), [kx, ky] = tipOf(tipRight, 0, 0, 0, 1);
  check('turned dish: the grab tips it as the Tilt knobs would at the same screen tip', Math.abs(gx - kx) < 1e-9 && Math.abs(gy - ky) < 1e-9 && Math.abs(kx) + Math.abs(ky) > 0.3, `grab ${gx.toFixed(3)},${gy.toFixed(3)} knobs ${kx.toFixed(3)},${ky.toFixed(3)}`);
  refs.rotationAnglesRef.current = [2, 0, 0];
  await sleep(150);
  const [hx, hy] = tipOf(0, 0, e.x, e.y, 2), [jx, jy] = tipOf(tipRight, 0, 0, 0, 2);
  check('turned dish: a dish turning on under a still hand is followed', Math.abs(hx - jx) < 1e-9 && Math.abs(hy - jy) < 1e-9, `grab ${hx.toFixed(3)},${hy.toFixed(3)} knobs ${jx.toFixed(3)},${jy.toFixed(3)}`);
  // And the other axis: slid up half way on the dish turned two radians.
  send('move', ...hand(0, 0, -slid));
  const [ux, uy] = tipOf(0, 0, e.x, e.y, 2), [vx, vy] = tipOf(0, wantRight, 0, 0, 2);
  check('turned dish: a slide up is turned as the knobs\' is too', Math.abs(ux - vx) < 1e-9 && Math.abs(uy - vy) < 1e-9 && Math.abs(vx) + Math.abs(vy) > 0.3, `grab ${ux.toFixed(3)},${uy.toFixed(3)} knobs ${vx.toFixed(3)},${vy.toFixed(3)}`);
}
send('end', ...hand(0, 0, -slid));
refs.rotationAnglesRef.current = [0, 0, 0];
await sleep(MOUSE_HUSH_MS + 20);

// ── a grab that loses a finger, or gains one ──
// A real hand: the thumb off to one side, not five points evenly round a circle, so its
// middle moves when one lifts. The turn and the tip must not jump: only the hand moving
// moves them.
reset(); spun.length = 0;
const realHand = (sx = 0) => [[90, 420 + sx, 420], [91, 450 + sx, 300], [92, 500 + sx, 285], [93, 550 + sx, 295], [94, 590 + sx, 330]];
send('start', ...realHand());
send('move', ...realHand(slid));
const grabAngle = () => { const m = spun.filter((x) => x[1] === 'grab' && x[0] !== 'up'); return angleOf(m[m.length - 1]); };
const a0 = grabAngle(), tip0 = { ...refs.externalTiltRef.current };
send('end', realHand(slid)[0]);   // the thumb alone
send('move', ...realHand(slid).slice(1));
const a1 = grabAngle(), tip1 = refs.externalTiltRef.current;
check('a grab: the thumb lifted alone turns nothing', Math.abs(Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0))) < 0.01, `${(a1 - a0).toFixed(3)} rad`);
check('a grab: nor tips the dish', Math.abs(tip1.x - tip0.x) < 1e-9 && Math.abs(tip1.y - tip0.y) < 1e-9, `${JSON.stringify(tip0)} then ${JSON.stringify(tip1)}`);
send('start', [95, 400 + slid, 380]);   // a finger put back down, somewhere else
send('move', ...realHand(slid).slice(1), [95, 400 + slid, 380]);
const a2 = grabAngle(), tip2 = refs.externalTiltRef.current;
check('a grab: a finger joining turns nothing and tips nothing', Math.abs(Math.atan2(Math.sin(a2 - a0), Math.cos(a2 - a0))) < 0.01 && Math.abs(tip2.x - tip0.x) < 1e-9, `${(a2 - a0).toFixed(3)} rad, x ${tip0.x} then ${tip2.x}`);
send('end', ...realHand(slid).slice(1), [95, 400 + slid, 380]);
refs.rotationAnglesRef.current = [0, 0, 0];
await sleep(MOUSE_HUSH_MS + 20);

// ── taps on what is drawn over the plate ──
reset();
send('start', [80, 150, 70]);
// WebKit may click the chip too, from the mouse it sends for the finger: the plate's mouse is hushed meanwhile.
check('taps: the mouse is hushed while a finger is on a chip', fingersBusy());
send('end', [80, 150, 70]);
check('taps: and just after', fingersBusy());
check('taps: a finger lifted where it landed on a chip clicks it, and is not the plate\'s', chip.clicks === 1 && canvas.played.length === 0, `${chip.clicks} clicks`);
send('start', [81, 150, 70]);
send('move', [81, 190, 95]);
send('end', [81, 190, 95]);
check('taps: a finger dragged off it does not', chip.clicks === 1, `${chip.clicks} clicks`);

// ── the plate moves: the app is told once ──
RECT.left = 0; RECT.right = 800;
await sleep(600);
check('region: sent again when the plate moved', regions.length === 2 && regions[1] === JSON.stringify([{ x: 0, y: 50, w: 800, h: 600 }]), regions.slice(1).join(' '));

pointer.detach();
check('detach: the listener is taken off the bridge with the last plate', listener === null);

// ── elsewhere: Electron, whose bridge has the member, inert; and no bridge at all ──
{
  let calls = 0;
  win.__CHROMAGLASS_NATIVE__ = { fingers: { touch: false, region: () => { calls++; }, onTouch: () => { calls++; return () => {}; } } };
  delete win.__cgNativeFingers;
  const other = new Canvas();
  const p2 = attachPointer(other, { ...refs, primaryTouchRef: box(null), extraHandsRef: box(new Map()) });
  await sleep(600);
  check('elsewhere: in Electron (its bridge\'s inert fingers) the bridge is never asked', calls === 0, `${calls} calls`);
  p2.detach();
  delete win.__CHROMAGLASS_NATIVE__;
  const before = regions.length;
  const p3 = attachPointer(new Canvas(), { ...refs, primaryTouchRef: box(null), extraHandsRef: box(new Map()) });
  check('elsewhere: with no bridge no bridge is asked', listener === null && regions.length === before);
  p3.detach();
}

// ── phone: a phone's or an iPad's own touch events (PLAN 13-native-touch-d) ──
/*
  No bridge: the browser hands the page its fingers itself. The stand-in window keeps
  what is added to it, so the door is asked as a browser would ask it: the window's
  capture listener first, and the event goes on to the plate's own listeners only if
  that listener let it.
*/
{
  delete win.__CHROMAGLASS_NATIVE__;
  const heard = [];
  const add = win.addEventListener.bind(win), remove = win.removeEventListener.bind(win);
  win.addEventListener = (type, fn, opts) => { if (type.startsWith('touch')) heard.push({ type, fn, opts }); add(type, fn, opts); };
  win.removeEventListener = (type, fn, opts) => { const i = heard.findIndex((h) => h.type === type && h.fn === fn); if (i >= 0) heard.splice(i, 1); remove(type, fn, opts); };
  const phone = new Canvas();
  const phoneInbox = inboxFor('magnet');
  const pr = { ...refs, desk: (patch) => phoneInbox.take({ type: 'desk', at: 0, patch }), activeToolRef: phoneInbox.activeToolRef, primaryTouchRef: box(null), extraHandsRef: box(new Map()), pinchRef: box(null), isMouseDownRef: box(false), externalTiltRef: box({ x: 0, y: 0, at: -1e9 }) };
  const pp = attachPointer(phone, pr);
  check('phone: the door is on the window, in the capture phase, passive, for all four touch events',
    ['touchstart', 'touchmove', 'touchend', 'touchcancel'].every((t) => heard.some((h) => h.type === t && h.opts?.capture === true && h.opts?.passive === true)), heard.map((h) => h.type).join());
  // A browser's touch event: through the window's capture listener first, then to its target if not stopped.
  let clock = 5000;
  const real = (type, target, ...touches) => {
    clock += 4;
    const ev = { type, target, timeStamp: clock, changedTouches: touches.map(([identifier, clientX, clientY]) => ({ identifier, clientX, clientY })), stopped: false, stopImmediatePropagation() { this.stopped = true; } };
    for (const h of heard.filter((x) => x.type === type)) h.fn(ev);
    return ev;
  };
  const playedOn = (c) => c.played.map((e) => e.type).join();

  // One finger: the selected tool, after the count, stamped when it landed.
  phone.played.length = 0;
  const first = real('touchstart', phone, [1, 400, 300]);
  check('phone: a touch on the plate is stopped at the door, not handed on as it came', first.stopped && phone.played.length === 0);
  real('touchmove', phone, [1, 412, 300]);
  await sleep(CHORD_MS + 30);
  {
    const s = phone.played[0];
    check('phone: one finger is one touchstart once counted, where it is by then', playedOn(phone) === 'touchstart' && JSON.stringify(s.changed) === '[[1,412,300]]', JSON.stringify(phone.played.map(({ ev, ...r }) => r)));
    check('phone: the replay carries the landing\'s own stamp, not the count\'s', s.stamp === first.timeStamp, `${s.stamp} vs ${first.timeStamp}`);
    check('phone: one finger keeps the selected tool', pr.activeToolRef.current === 'magnet' && pr.primaryTouchRef.current === 1);
    // The replay goes back through nothing: a replayed event at the door is let through untouched.
    const n0 = fingerStats.batches;
    for (const h of heard.filter((x) => x.type === 'touchstart')) h.fn(s.ev);
    check('phone: a replayed event is not taken again', fingerStats.batches === n0);
  }
  const mv = real('touchmove', phone, [1, 430, 300]);
  check('phone: a move after the count is played with its own stamp', phone.played.at(-1).type === 'touchmove' && phone.played.at(-1).stamp === mv.timeStamp);
  check('phone: the mouse a phone makes of the touch is hushed while it is down', fingersBusy());
  real('touchend', phone, [1, 430, 300]);
  check('phone: lifted, played as touchend', phone.played.at(-1).type === 'touchend' && pr.isMouseDownRef.current === false);
  await sleep(MOUSE_HUSH_MS + 20);

  // Two, three and four landing a few milliseconds apart, each in its own touchstart, as a phone sends them.
  for (const [n, tool] of [[2, 'finger'], [3, 'blow'], [4, 'press']]) {
    phone.played.length = 0;
    const fs = Array.from({ length: n }, (_, i) => [100 * n + i, 300 + 60 * i, 300]);
    for (const f of fs) { real('touchstart', phone, f); await sleep(6); }
    await sleep(CHORD_MS);
    const s = phone.played.filter((e) => e.type === 'touchstart');
    check(`phone: ${n} fingers are one touchstart of ${n}, lending ${tool}`, s.length === 1 && s[0].changed.length === n && pr.activeToolRef.current === tool && pr.extraHandsRef.current.size === n - 1,
      `${JSON.stringify(s.map((e) => e.changed.length))} ${pr.activeToolRef.current} ${pr.extraHandsRef.current.size} hands`);
    real('touchend', phone, ...fs);
    check(`phone: lifting gives the selected tool back (${n})`, pr.activeToolRef.current === 'magnet', pr.activeToolRef.current);
    await sleep(MOUSE_HUSH_MS + 20);
  }

  // A held finger joined later by a second: two hands of the selected tool, as before the chords.
  phone.played.length = 0;
  real('touchstart', phone, [30, 300, 300]);
  await sleep(CHORD_MS + 20);
  real('touchstart', phone, [31, 500, 300]);
  check('phone: a second finger after the count joins as a hand of the selected tool', pr.activeToolRef.current === 'magnet' && pr.extraHandsRef.current.has(31), `${pr.activeToolRef.current}`);
  real('touchend', phone, [30, 300, 300], [31, 500, 300]);
  await sleep(MOUSE_HUSH_MS + 20);

  // Five: the dish grabbed, nothing painted.
  phone.played.length = 0; spun.length = 0;
  real('touchstart', phone, ...hand(0));
  check('phone: five fingers grab the dish and paint nothing', phone.played.length === 0 && pr.isMouseDownRef.current === false && spun.some((x) => x[0] === 'down' && x[1] === 'grab'));
  real('touchmove', phone, ...hand(0, slid, 0));
  check('phone: and the slide tips it', pr.externalTiltRef.current.x > 0.3, JSON.stringify(pr.externalTiltRef.current));
  real('touchend', phone, ...hand(0, slid, 0));
  check('phone: let go, level', pr.externalTiltRef.current.at < 0 && spun.some((x) => x[0] === 'up' && x[1] === 'grab'));
  await sleep(MOUSE_HUSH_MS + 20);

  // The closeup: a pair is the camera, three are still Blow.
  pr.settingsRef = box({ ...DEFAULT_SETTINGS, macroZoom: 3, macroMode: true });
  pp.detach();
  const zooms = [];
  const pz = attachPointer(phone, { ...pr, onPinchZoomRef: box((z) => zooms.push(z)) });
  real('touchstart', phone, [40, 300, 300], [41, 400, 300]);
  await sleep(CHORD_MS + 20);
  check('phone: on the closeup a pair landing together is the camera', pr.pinchRef.current !== null && pr.extraHandsRef.current.size === 0, `pinch ${pr.pinchRef.current !== null}`);
  real('touchmove', phone, [40, 280, 300], [41, 440, 300]);
  check('phone: and spreading it zooms', zooms.length > 0 && zooms.at(-1) > 3, JSON.stringify(zooms));
  real('touchend', phone, [40, 280, 300], [41, 440, 300]);
  await sleep(MOUSE_HUSH_MS + 20);
  real('touchstart', phone, [50, 300, 300], [51, 360, 300], [52, 420, 300]);
  await sleep(CHORD_MS + 20);
  check('phone: on the closeup three are still Blow, three hands and no camera', pr.pinchRef.current === null && pr.activeToolRef.current === 'blow' && pr.extraHandsRef.current.size === 2,
    `pinch ${pr.pinchRef.current !== null}, ${pr.activeToolRef.current}, ${pr.extraHandsRef.current.size} hands`);
  real('touchend', phone, [50, 300, 300], [51, 360, 300], [52, 420, 300]);
  await sleep(MOUSE_HUSH_MS + 20);

  /*
    Play's pinch: a pair landing together is counted as Finger and lent it before its
    touchstart is played, but the cover glass's pinch is Drop's, so it must read the tool
    from before the lend. Read after it, a spreading pair on Play painted two streaks and
    never lifted the glass (found in review): coverHand stayed 0 with both hands down.
  */
  pz.detach();
  pr.settingsRef = box({ ...DEFAULT_SETTINGS });
  pr.activeToolRef.current = 'dropper';
  const glass = { coverHand: 0 };
  const playDoc = document.querySelector;
  document.querySelector = (sel) => (String(sel).includes('play-screen') ? {} : null);
  const pg = attachPointer(phone, { ...pr, fluidsRef: box([glass]) });
  real('touchstart', phone, [70, 300, 300], [71, 400, 300]);
  await sleep(CHORD_MS + 20);
  real('touchmove', phone, [70, 250, 300], [71, 450, 300]);
  check('phone: on Play a pair that spreads lifts the cover glass, and lets go of both hands', glass.coverHand < 0 && pr.extraHandsRef.current.size === 0 && pr.isMouseDownRef.current === false,
    `coverHand ${glass.coverHand}, ${pr.extraHandsRef.current.size} extra hands, down ${pr.isMouseDownRef.current}`);
  real('touchend', phone, [70, 250, 300], [71, 450, 300]);
  check('phone: and the glass is let go with the fingers, the tool given back', glass.coverHand === 0 && pr.activeToolRef.current === 'dropper', `coverHand ${glass.coverHand}, ${pr.activeToolRef.current}`);
  document.querySelector = playDoc;
  await sleep(MOUSE_HUSH_MS + 20);

  // A touch that began on something else is that thing's.
  const button = new EventTarget();
  const off = real('touchstart', button, [60, 10, 10]);
  real('touchend', button, [60, 10, 10]);
  check('phone: a touch that began off the plate is left alone', !off.stopped && !fingersBusy());

  pg.detach();
  check('phone: the door closes with the last plate', heard.length === 0, heard.map((h) => h.type).join());
}

console.log(fails ? `\n${fails} FAIL` : '\nall ok');
process.exit(fails ? 1 : 0);
