/**
 * Where a hand lands once the Mac app's plate stops filling its box
 * (PLAN.md 13-native-1h-2c), read without a GPU: part of `npm run enginehop`
 * (its `--lane-only` half).
 *
 * With a projector up, the app draws the plate at the projector's size and
 * shows it in the laptop's plate box in its own shape, with bars where the
 * box is another shape. The page has always known how to land a finger on
 * such a picture (`drawnRect`, src/engine/pointer.ts), as long as the engine
 * tells it what is drawn. In a browser's worker the engine does; the Mac's
 * helper counted that line (`drawn`) and dropped it, and the camera's
 * (`shot`) with it, so on the native app the page took the whole box for the
 * picture and a camera that never moved.
 *
 * Two parts. The page's half is the real one: `makeWorkerPlate` opened on a
 * stand-in for the app's door, told the lines a helper says, asked where the
 * same points land; the finger map it sends the helper's lane is read off
 * the same door, because a lane left with the old map would put Swift's
 * moves where the page's downs no longer are. The helper's half is the rule
 * for how often the camera's line goes (`dawnplate-shot.ts`), played on a
 * camera that stands, turns and stops. That the helper really says both
 * lines is `npm run enginehelper -- --size-only`, on a real engine.
 */
import { makeWorkerPlate } from '../src/components/plateWorker.ts';
import { makeFingerLane } from '../src/engine/fingerLane.ts';
import { pointerOnPlate } from '../src/lib/pointerPlate.ts';
import { GRID_SIZE } from '../src/sim/constants.ts';
import { DEFAULT_SETTINGS } from '../src/types';
import { cellsApart, makeShotRule, SHOT_CELLS, SHOT_GAP_MS } from './dawnplate-shot.ts';

/** The laptop's plate box as the wall reading of 2026-12-24 measured it, in points, and a 4K projector's stage. */
const BOX = { x: 40, y: 60, width: 663, height: 342 };
const STAGE = { width: 3840, height: 2160 };
const REST = { type: 'shot', frame: 0, at: 0, cx: 0.5, cy: 0.5, zoom: 1, whip: 0, turns: [0, 0], layer1View: { zoom: 1, dx: 0, dy: 0 } };

/** How long the made page waits for a plate it opened to say `close`, ms. */
const CLOSE_WAIT_MS = 5000;

/** The page's globals `makeWorkerPlate` reads, stood in for until `run` and every plate it opened have finished, then put back as they were. */
async function onAPage(run) {
  const target = () => { const t = new EventTarget(); return t; };
  const rect = (x, y, width, height) => ({ x, y, left: x, top: y, width, height, right: x + width, bottom: y + height });
  const door = { sent: [], hear: null };
  /*
    `makeWorkerPlate`'s release waits a task (`setTimeout(stop, 0)` in
    `plateWorker.ts`, for React strict mode's double mount) before `stop`
    cancels its animation frame, clears its interval, posts `close` and deletes
    its window hooks. Taking the made page down as soon as `run` returned left
    `cancelAnimationFrame` undefined when `stop` fired on the next tick, so
    full `npm run enginehop` exited red (PLAN 19ak-77i). Wait on each opened
    plate's `close` message instead of a fixed sleep; resolving the promise
    resumes `finally` in a microtask, after `stop` has returned.
  */
  let open = 0, settled = null;
  const window = Object.assign(target(), {
    innerWidth: 1440, innerHeight: 830, devicePixelRatio: 2, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {},
    matchMedia: () => Object.assign(target(), { matches: false }),
    __cgMacEngine: {
      post(l) {
        const m = JSON.parse(l);
        door.sent.push(m);
        if (m.type === 'open') open++;
        else if (m.type === 'close' && open > 0 && --open === 0 && settled) { const done = settled; settled = null; done(); }
        return true;
      },
      listen(h) { door.hear = h; },
    },
  });
  const store = { getItem: () => null, setItem() {}, removeItem() {} };
  const stand = {
    window, document: Object.assign(target(), { visibilityState: 'visible', documentElement: { style: {} } }),
    location: { search: '', href: 'https://check/', hostname: 'check', pathname: '/' }, localStorage: store, sessionStorage: store,
    ResizeObserver: class { observe() {} disconnect() {} }, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, devicePixelRatio: 2, innerWidth: 1440, innerHeight: 830, matchMedia: window.matchMedia,
    DOMRect: class { constructor(x = 0, y = 0, w = 0, h = 0) { Object.assign(this, rect(x, y, w, h)); } },
  };
  const was = Object.fromEntries(Object.keys(stand).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const k in stand) Object.defineProperty(globalThis, k, { value: stand[k], configurable: true, writable: true });
  const canvas = Object.assign(target(), { clientWidth: BOX.width, clientHeight: BOX.height, style: {}, getBoundingClientRect: () => rect(BOX.x, BOX.y, BOX.width, BOX.height) });
  let out, stuck = 0;
  try {
    out = await run(canvas, door);
    /*
      Only when `run` returned: one that threw before it called `close` goes
      straight to `finally`, so its own error is the one read. The wait has an
      end because a plate nobody released never says `close`, and its readings
      interval keeps Node alive: the check then stood silent until something
      outside stopped it, and the `--lane-only` one has no timeout of its own.
      `stop` is due on the next tick, so five seconds is only ever a fault.
    */
    if (open > 0) {
      let late = 0;
      stuck = await new Promise((r) => { settled = () => r(0); late = setTimeout(() => r(open), CLOSE_WAIT_MS); });
      clearTimeout(late);
    }
  } finally {
    for (const k in was) { if (was[k]) Object.defineProperty(globalThis, k, was[k]); else delete globalThis[k]; }
  }
  if (stuck) throw new Error(`the made page was left with ${stuck} plate open: no \`close\` came in ${CLOSE_WAIT_MS / 1000} s (PLAN 19ak-77i)`);
  return out;
}

export async function pictureLines(line) {
  const settings = { ...DEFAULT_SETTINGS, dishSpread: 0, macroZoom: 1 };
  const nothing = () => {};
  await onAPage(async (canvas, door) => {
    const plate = makeWorkerPlate(
      { settings: () => settings, ride: () => null, scene: () => null, film: () => null, tempo: () => null, earPorts: () => null },
      { emit: () => null, failure: nothing, lost: nothing, aim: () => null, pinch: () => null }, { acts: {}, boxes: { filmRef: { current: null }, videoPourRef: { current: null } } });
    // The Finger, which lands under the hand: a bottle's tool reaches past the picture's edge on purpose (pointerPlate.ts), and would hide the fault in its own push.
    const close = plate.open(canvas, { settings, desk: { activeLayer: 0, activeTool: 'finger' }, counts: {}, frame: null, aim: false, pinch: false });
    const says = (m) => door.hear(JSON.stringify(m));
    const maps = () => door.sent.filter((m) => m.type === 'fingerMap').map((m) => m.map);
    // Where the page's own map (sent to the lane, made by the pointer that maps its touches) puts a point of the window, in cells.
    const cells = (map, p, shot) => pointerOnPlate(p.x - map.left, p.y - map.top, map.width, map.height, 0, shot.turns[0], shot.cx, shot.cy, shot.zoom, map.spread, shot.layer1View, GRID_SIZE, map.reach);
    const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

    // The picture as the app shows it: the stage's shape, whole, in the middle of the box.
    const s = Math.min(BOX.width / STAGE.width, BOX.height / STAGE.height), pw = STAGE.width * s, ph = STAGE.height * s;
    const pic = { left: BOX.x + (BOX.width - pw) / 2, top: BOX.y + (BOX.height - ph) / 2, width: pw, height: ph };
    const edge = { x: pic.left + 1, y: pic.top + ph / 2 }, corner = { x: pic.left + pw - 1, y: pic.top + 1 };
    const truth = (p, shot = REST) => pointerOnPlate(p.x - pic.left, p.y - pic.top, pw, ph, 0, shot.turns[0], shot.cx, shot.cy, shot.zoom, 0, shot.layer1View, GRID_SIZE, false);

    const n0 = maps().length, whole = maps().at(-1);
    says({ type: 'drawn', width: STAGE.width, height: STAGE.height, boxed: true });
    const staged = maps().at(-1), sentOne = maps().length === n0 + 1;
    const off = Math.max(apart(cells(staged, edge, REST), truth(edge)), apart(cells(staged, corner, REST), truth(corner)));
    const old = Math.max(apart(cells(whole, edge, REST), truth(edge)), apart(cells(whole, corner, REST), truth(corner)));
    line(n0 >= 1 && sentOne && off < 1e-6 && old > 3,
      `a stage told to the page moves the finger's map onto the picture at once, with no touch in between: ${maps().length - n0} new map (bar 1), ${staged.width.toFixed(0)} × ${staged.height.toFixed(0)} points in a box of ${BOX.width} × ${BOX.height}; the picture's edge and corner land ${off.toExponential(1)} cells off (bar 0), where the whole box's map lands them ${old.toFixed(1)} of ${GRID_SIZE} cells off (bar over 3)`);

    /*
      The phone's part of the same fault. The remote's pad sends points of
      the wall, and the page lays them on the plate by the drawn picture's
      proportions (`wallPoint`). With no picture told it took a square, so on
      the native app a thumb near the top of the pad landed nearly twice as
      far from the middle as the place it pointed at.
    */
    const wall = (u, v) => { const p = plate.handle.wallToPlate(u, v, 0, false, false); return { x: p.x * GRID_SIZE, y: p.y * GRID_SIZE }; };
    const top = wall(0.5, 0.95), want = pointerOnPlate(0.5 * 3840, 0.05 * 2160, 3840, 2160, 0, 0, 0.5, 0.5, 1, 0, REST.layer1View, GRID_SIZE, false);
    const square = pointerOnPlate(0.5, 0.05, 1, 1, 0, 0, 0.5, 0.5, 1, 0, REST.layer1View, GRID_SIZE, false);
    line(apart(top, want) < 1e-6 && apart(square, want) > 10,
      `the phone remote's pad lands on the wall's own picture: a thumb 5% from the top lands ${apart(top, want).toExponential(1)} cells off (bar 0); on the square the page took before, ${apart(square, want).toFixed(1)} cells off (bar over 10)`);

    // The camera: a closeup turned a quarter of a radian, told once. The page's own points follow it.
    const near = { ...REST, frame: 9, at: 9, cx: 0.4, cy: 0.62, zoom: 2.5, turns: [0.25, 0] };
    says(near);
    const seen = plate.handle.wallToPlate(0.9, 0.8, 0, true, false);
    const there = pointerOnPlate(0.9 * 3840, 0.2 * 2160, 3840, 2160, 0, 0.25, near.cx, near.cy, near.zoom, 0, near.layer1View, GRID_SIZE, false);
    const still = pointerOnPlate(0.9 * 3840, 0.2 * 2160, 3840, 2160, 0, 0, 0.5, 0.5, 1, 0, REST.layer1View, GRID_SIZE, false);
    const miss = apart({ x: seen.x * GRID_SIZE, y: seen.y * GRID_SIZE }, there);
    line(miss < 1e-6 && apart(still, there) > 10,
      `a camera told to the page moves where its points land: ${miss.toExponential(1)} cells off a closeup of 2.5 turned 0.25 rad (bar 0); on the camera at rest ${apart(still, there).toFixed(1)} cells off (bar over 10)`);

    // The stage lifted: the map goes back to the whole box, again with no touch.
    const n1 = maps().length;
    says({ type: 'drawn', width: 1326, height: 684, boxed: false });
    const back = maps().at(-1);
    line(maps().length === n1 + 1 && back.left === BOX.x && back.width === BOX.width && back.height === BOX.height,
      `the stage lifted sends the whole box's map again: ${maps().length - n1} new map (bar 1), ${back.width} × ${back.height} points at ${back.left}, ${back.top}`);

    // Swift's own finger, through the lane, on the map the stage sent: the down and the first move are one place.
    const lane = makeFingerLane(), clock = 6000;
    lane.map(staged);
    lane.swift({ type: 'fingers', phase: 'start', fingers: [{ id: 3, ...edge }] }, REST, clock);
    const at = truth(edge);
    const got = lane.page([{ id: 3, phase: 'down', x: at.x / GRID_SIZE, y: at.y / GRID_SIZE, at: clock }], clock);
    const jump = Math.max(...got.map((g) => Math.hypot(g.x * GRID_SIZE - at.x, g.y * GRID_SIZE - at.y)));
    line(got.length >= 1 && jump < 1e-6, `the page's down and the lane's first point are one place on a staged picture: ${jump.toExponential(1)} cells apart over ${got.length} samples (bar 0)`);
    close();
  });

  /*
    How often the camera's line goes. Played at the laptop's 120 frames a
    second for four seconds: a camera that stands says one line and no more;
    a dish turning at a slow 3 a minute says few enough and leaves the page
    never more than a small part of a cell behind once it stops; a fast one,
    at one turn a second, is held to the rate.
  */
  const play = (turnAt) => {
    const rule = makeShotRule();
    let said = 0, page = null, worst = 0;
    for (let i = 0; i < 480; i++) {
      const t = i * 1000 / 120, shot = { ...REST, frame: i, at: t, turns: [turnAt(t / 1000), 0] };
      if (rule(shot, t)) { said++; page = shot; }
      worst = Math.max(worst, cellsApart(page, shot));
    }
    // Then it stops: a quarter of a second standing.
    const end = { ...REST, turns: [turnAt(479 / 120), 0] };
    for (let i = 0; i < 30; i++) if (rule(end, 4000 + i * 1000 / 120)) { said++; page = end; }
    return { said, worst, left: cellsApart(page, end) };
  };
  const stand = play(() => 0.3), slow = play((t) => t * 2 * Math.PI * 3 / 60), fast = play((t) => t * 2 * Math.PI);
  const cap = Math.ceil(4250 / SHOT_GAP_MS) + 1;
  line(stand.said === 1 && stand.left === 0, `a camera that stands is told once in four seconds: ${stand.said} line (bar 1)`);
  line(slow.said > 20 && slow.said <= cap && slow.left <= SHOT_CELLS && slow.worst < 2,
    `a dish at 3 turns a minute: ${(slow.said / 4.25).toFixed(1)} lines a second (bar ${(1000 / SHOT_GAP_MS).toFixed(0)}), the page at most ${slow.worst.toFixed(2)} cells behind (bar 2) and ${slow.left.toFixed(2)} once it stops (bar ${SHOT_CELLS})`);
  line(fast.said <= cap && fast.left <= SHOT_CELLS,
    `a dish at a turn a second is held to the rate: ${(fast.said / 4.25).toFixed(1)} lines a second (bar ${(1000 / SHOT_GAP_MS).toFixed(0)}, 120 frames), ${fast.worst.toFixed(1)} cells behind while it spins and ${fast.left.toFixed(2)} once it stops (bar ${SHOT_CELLS})`);
}
