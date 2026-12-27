/**
 * Does a hand land under itself while the music moves the dishes?
 * (npm run cordhand, PLAN.md 50d-5e-1e.)
 *
 * Dish Spread draws each layer in its own round dish, side by side. A cord
 * (the kick, a wave, a room's camera) may ride it like any other setting, and
 * then the plate is drawn by the corded value: the frame folds the cords into
 * its own copy of the settings (`fold.ts`) and hands that copy to the shader.
 * The pointer asks where a finger is on the plate by the same arithmetic the
 * shader draws with, but it reads the settings before the fold, so it answers
 * for dishes that are not where the wall shows them, and the colour lands
 * beside the finger by as much as the cord has moved the dish. The macro zoom
 * gathers the dishes back into one plate, so a cord on the zoom does the same
 * to a look whose dishes are spread.
 *
 * Every piece here is the app's own: the patch bay folds the cord, the macro
 * camera's frame step takes the folded settings, the uniform packer says what
 * the shader is given (the truth a hand is held against), and the pointer's
 * page half is attached to a canvas that is only a box. No GPU and no page.
 *
 *   `cord`    a kick on Dish Spread: the page's hand lands in both layers' dishes;
 *   `zoom`    a wave on Macro Zoom over spread dishes: the same;
 *   `finger`  the Mac app's finger lane, which maps Swift's touches itself from
 *             the page's `fingerMap` and the engine's shot: the same;
 *   `worker`  the plate in a worker, whose page knows only the last `shot`
 *             message: the same, and a message goes out when nothing but the
 *             dishes moved. The lines that post it are lifted out of
 *             `workerHost.ts` as they stand, since the rest of the host needs a
 *             worker, and a GPU, to be there;
 *   the Mac   whose helper tells its page no oftener than a hand would notice
 *             (`makeShotRule`, dawnplate-shot.ts): a rule that leaves the
 *             dishes out keeps the kick, and even the slider, from the page.
 *
 * What the hand is told goes by the `shot`, as the plan's item has it: the
 * camera's step writes the dishes the frame is drawn with into `macroShotRef`,
 * and every one of the four reads them there. That is asked here on purpose. A
 * page beside a worker, and the finger lane, have the shot and nothing else of
 * the engine's, so a hand that read the folded settings instead would be right
 * on one road of the four; such a fix stays red.
 *
 * Controls: with no cord every one of them lands exactly, on spread dishes and
 * on one plate; the cord really moves the dish the shader draws; and the
 * lifted lines still say nothing on a still plate.
 *
 * `--owed=…` prints a line that is still red without failing the run, and
 * fails it once that line passes, so it comes out with the fix.
 */
import { readFileSync } from 'node:fs';
import { transform } from 'esbuild';
globalThis.DOMRect ??= class { constructor(x = 0, y = 0, w = 0, h = 0) { Object.assign(this, { x, y, left: x, top: y, width: w, height: h, right: x + w, bottom: y + h }); } };
globalThis.window ??= { addEventListener() {}, removeEventListener() {}, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, location: { search: '' } };
for (const k of ['GPUBufferUsage', 'GPUTextureUsage', 'GPUShaderStage', 'GPUMapMode', 'GPUColorWrite']) globalThis[k] ??= new Proxy({}, { get: () => 1 });
const { DEFAULT_SETTINGS } = await import('../src/types.ts');
const { GRID_SIZE } = await import('../src/sim/constants.ts');
const { PatchBay } = await import('../src/lib/sceneMap.ts');
const { MacroCamera } = await import('../src/lib/macroCamera.ts');
const { pointerOnPlate } = await import('../src/lib/pointerPlate.ts');
const { makeMacro } = await import('../src/engine/frame/macro.ts');
const { attachPointer, attachPagePointer } = await import('../src/engine/pointer.ts');
const { makeFingerLane } = await import('../src/engine/fingerLane.ts');
const { makeShotRule } = await import('./dawnplate-shot.ts');
const { UniformPack } = await import('../src/gpu/uniforms.ts');
const { PLATE_LAYOUT } = await import('../src/gpu/wgsl/plateFields.ts');
const { fillPlateMoirePart } = await import('../src/gpu/plateUniformsParts.ts');

const IDS = ['cord', 'zoom', 'finger', 'worker'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for, the hand placed by the dishes as they were before the cord. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed  ${name} — ${detail}`);
};

const box = (current) => ({ current });
const BOX = { left: 30, top: 50, width: 1200, height: 800 };
const canvas = { width: BOX.width, height: BOX.height, style: {}, addEventListener() {}, removeEventListener() {}, getBoundingClientRect: () => new DOMRect(BOX.left, BOX.top, BOX.width, BOX.height) };
/** Points of the picture, one in each dish, in the gap between them and by an edge. */
const POINTS = [[0.62, 0.45], [0.75, 0.6], [0.3, 0.55], [0.22, 0.4], [0.48, 0.2]].map(([u, v]) => [BOX.left + u * BOX.width, BOX.top + v * BOX.height]);
const TURNS = [0.7, -0.4], VIEW1 = { zoom: 1.1, dx: 0.02, dy: -0.01 };
const KICK = { source: 'hits', feature: 'kickHit', setting: 'dishSpread', depth: 0.5 };
const ZOOM = { source: 'hits', feature: 'kickHit', setting: 'macroZoom', depth: 0.1 };

// ── The worker's shot, lifted out of its host ──
const host = readFileSync('src/engine/workerHost.ts', 'utf8');
const from = host.indexOf('  const { macroShotRef, rotationAnglesRef, layer1ViewRef'), to = host.indexOf('  shotFrame = requestAnimationFrame(shoot);\n\n');
// And the line that draws a frame the wall asked for, which is all that runs with a projector over the window.
const ask = host.match(/case 'draw': (.*) return;/)?.[1];
const lifted = from > 0 && to > from ? (await transform(`${host.slice(from, to)}\nreturn { shoot, asked: (frameAsk, m) => { ${ask ?? ''} } };`.replace(/^/, 'export function make(state, lends, canvas, post, requestAnimationFrame) {') + '}', { loader: 'ts' })).code.replace(/export\s*\{[^}]*\};?/g, '').replace('export function', 'return function') : null;
const makeShoot = lifted && new Function(lifted)();

/**
 * One frame of a look with `cords`, `set` on the default settings, then every
 * hand put down on it. Each answer is the furthest a hand landed from where
 * the plate is drawn, in cells, with how far it would be were it placed by the
 * settings before the cords.
 */
function frame(set, cords) {
  const base = { ...DEFAULT_SETTINGS, ...set, sceneMappings: cords };
  const refs = {
    settingsRef: box(base), macroShotRef: box({ cx: 0.5, cy: 0.5, zoom: 1, whip: 0 }), rotationAnglesRef: box(TURNS), layer1ViewRef: box(VIEW1), stageRef: box(null), frameRef: box(null),
    fluidsRef: box([{ readDensity: new Float32Array(GRID_SIZE ** 2).fill(0.3), readVx: new Float32Array(GRID_SIZE ** 2), readVy: new Float32Array(GRID_SIZE ** 2) }]),
    drainFrameRef: box(0), activeLayerRef: box(0), isActiveRef: box(true), kickRef: box({ kick: 0 }), macroCamRef: box(new MacroCamera()), camBassRef: box(0), lastMacroOnRef: box(false),
    filmLevelRef: box(0), filmGainRef: box(1), onAimRef: box(undefined), onPinchZoomRef: box(undefined), filmHistRef: box(new Uint32Array(1024)), canvas,
    activeToolRef: box('pour'), toolAmountRef: box(1), spinHandsRef: box([]), isMouseDownRef: box(false), mousePosRef: box({ x: 0, y: 0 }), lastMousePosRef: box(null), strokeLastRef: box(null),
    dropClockRef: box(0), dropLaidRef: box({}), primaryTouchRef: box(null), extraHandsRef: box(new Map()), pinchRef: box(null), aimDragRef: box(null), aimProbeRef: box({ downs: 0, altDowns: 0, aims: 0, zoom: 1, hasAim: false }),
    drawnRectRef: box(null), plateAtRef: box(null), wallPointRef: box(null), spinHandOf: () => ({}), desk: () => {},
  };
  const page = attachPointer(canvas, refs), macro = makeMacro(refs), bay = new PatchBay(base), pack = new UniformPack(PLATE_LAYOUT);
  const posts = [], lends = { frameRef: box(null) };
  const { shoot, asked } = makeShoot?.(refs, lends, canvas, (m) => posts.push(m), () => 0) ?? {};
  /** One frame with the kick at `hit`: the fold, the camera, the shader's numbers, the worker's message. */
  const draw = (hit, tell = shoot) => {
    bay.fold(base, { room: null, film: null, shape: null, sound: { features: { bands: new Array(8).fill(0) } }, hits: { value: () => hit }, roomImpact: 0, filmImpact: 0, soundImpact: 1, shapeImpact: 0 }, 2, 0);
    const v = macro(bay.global, null, 1 / 60);
    fillPlateMoirePart(pack, bay.global, { macroAmount: v.macroAmount });
    tell?.();
    return pack.scalar('dishSpread');
  };
  // Until the camera has gone where it is going, so a frame before the kick and the kick's own differ by the dishes and the zoom alone.
  let before = 0;
  for (let i = 0; i < 120; i++) before = draw(0);
  const quiet = posts.filter((m) => m.type === 'shot').length, rest = posts.filter((m) => m.type === 'shot').at(-1);
  const restShot = refs.macroShotRef.current;
  const drawn = draw(1), said = posts.filter((m) => m.type === 'shot').length - quiet;
  const shot = refs.macroShotRef.current, last = posts.filter((m) => m.type === 'shot').at(-1);

  const at = (layer, spread, reach = true) => POINTS.map(([x, y]) => pointerOnPlate(x - BOX.left, y - BOX.top, BOX.width, BOX.height, layer, TURNS[layer], shot.cx, shot.cy, shot.zoom, spread, VIEW1, GRID_SIZE, reach));
  const far = (a, b) => Math.max(...a.map((p, i) => Math.hypot(p.x - b[i].x, p.y - b[i].y)));
  const measure = (place) => {
    const off = [], old = [];
    for (const layer of [0, 1]) {
      refs.activeLayerRef.current = layer;
      const got = place(layer);
      off.push(far(got, at(layer, drawn))); old.push(far(got, at(layer, before)));
    }
    return { off: Math.max(...off), old: Math.max(...old) };
  };
  const cells = (p) => ({ x: p.x * GRID_SIZE, y: p.y * GRID_SIZE });
  const hand = measure(() => POINTS.map(([x, y]) => cells(refs.plateAtRef.current(x, y))));
  // The wall's points (the phone's pad, a tablet) come by the same map, y up.
  const wall = measure((layer) => POINTS.map(([x, y]) => cells(refs.wallPointRef.current((x - BOX.left) / BOX.width, 1 - (y - BOX.top) / BOX.height, layer, true, true))));
  // The page's map for the finger lane goes on a down or a resize, so it is taken at rest and the kick comes after it.
  const apart = attachPagePointer(canvas, { shot: () => restShot, turn: (l) => TURNS[l], layer1View: () => VIEW1, settings: () => base, layer: () => refs.activeLayerRef.current, tool: () => 'pour', size: () => canvas, boxed: () => false, aim: () => undefined, pinchZoom: () => undefined }, { hand() {}, lend() {}, cover() {} }, refs);
  const finger = measure(() => {
    const clock = { now: 1000, origin: 1_700_000_005_000, pageOrigin: 1_700_000_000_000 }, s = { ...shot, turns: TURNS, layer1View: VIEW1 };
    return POINTS.map(([x, y]) => {
      const lane = makeFingerLane();
      lane.map(apart.fingerMap());
      lane.swift({ type: 'fingers', phase: 'start', fingers: [{ id: 2, x, y }] }, s, clock);
      return cells(lane.page([{ id: 2, phase: 'down', x: 0.5, y: 0.5, at: 5990 }], clock)[1] ?? { x: NaN, y: NaN });
    });
  });
  const far2 = last && attachPagePointer(canvas, { shot: () => last, turn: (l) => last.turns[l], layer1View: () => last.layer1View, settings: () => base, layer: () => refs.activeLayerRef.current, tool: () => 'pour', size: () => canvas, boxed: () => false, aim: () => undefined, pinchZoom: () => undefined }, { hand() {}, lend() {}, cover() {} }, refs);
  const worker = far2 ? measure(() => POINTS.map(([x, y]) => cells(far2.plateAt(x, y)))) : { off: NaN, old: NaN };
  // The Mac helper's rule: told the camera at rest, then asked again after its gap, with the same one and with the kick's.
  const rule = makeShotRule();
  const mac = rest && last ? { first: rule(rest, 0), still: rule({ ...rest }, 1000), kick: rule(last, 2000) } : null;
  // A frame the wall asks for, with no animation frame of the worker's own: the dishes back to rest, and the page told.
  const had = posts.length;
  asked?.(() => draw(0, () => {}), { ts: 0 });
  const byWall = posts.slice(had).filter((m) => m.type === 'shot');
  page.detach(); apart.detach(); far2?.detach();
  return { before, drawn, moved: Math.max(far(at(0, drawn), at(0, before)), far(at(1, drawn), at(1, before))), hand, wall, finger, worker, mac, covered: byWall.length === 1 && Math.abs(byWall[0].dishSpread - before) < 1e-6, quiet, said, zoom: shot.zoom };
}

/** Under half a cell: a hand's own dab is several cells wide. */
const NEAR = 0.5;
const n = (v) => `${v.toFixed(2)} cells`;
const still = [frame({ dishSpread: 0 }, []), frame({ dishSpread: 0.5 }, []), frame({ dishSpread: 0.5, macroZoom: 1.4 }, [])];
check('control: with no cord every hand lands on the plate as it is drawn, spread, whole or zoomed', still.every((s) => [s.hand, s.wall, s.finger, s.worker].every((h) => h.off < 0.01)),
  `furthest ${n(Math.max(...still.flatMap((s) => [s.hand.off, s.wall.off, s.finger.off, s.worker.off])))}`);
check('control: a still plate\'s worker sends one shot and no more', !!makeShoot && still.slice(0, 2).every((s) => s.quiet === 1 && s.said === 0), makeShoot ? still.map((s) => `${s.quiet} then ${s.said}`).join(', ') : 'the lines that post the shot are not where they were in workerHost.ts: lift them again');
const cord = frame({ dishSpread: 0.2 }, [KICK]), zoom = frame({ dishSpread: 0.6, macroZoom: 1.2 }, [ZOOM]);
check('control: the kick moves the dishes the shader draws, by more than a hand is wide', cord.moved > 10 && zoom.moved > 10,
  `Dish Spread ${cord.before.toFixed(2)} to ${cord.drawn.toFixed(2)}, ${n(cord.moved)}; Macro Zoom to ${zoom.zoom.toFixed(2)}, dishes ${zoom.before.toFixed(2)} to ${zoom.drawn.toFixed(2)}, ${n(zoom.moved)}`);
const asBefore = (...hs) => hs.every((h) => h.off > 10 && h.old < 0.01);
owing('cord', 'a kick on Dish Spread: the page\'s hand and the wall\'s land where the dish is drawn (50d-5e-1e)', cord.hand.off < NEAR && cord.wall.off < NEAR, `off by ${n(cord.hand.off)}, the wall's by ${n(cord.wall.off)}`, asBefore(cord.hand, cord.wall));
owing('zoom', 'a kick on Macro Zoom over spread dishes: the same (50d-5e-1e)', zoom.hand.off < NEAR && zoom.wall.off < NEAR, `off by ${n(zoom.hand.off)}, the wall's by ${n(zoom.wall.off)}`, asBefore(zoom.hand, zoom.wall));
owing('finger', 'the Mac app\'s own finger lane lands there too (50d-5e-1e)', cord.finger.off < NEAR && zoom.finger.off < NEAR, `off by ${n(cord.finger.off)} and ${n(zoom.finger.off)}`, asBefore(cord.finger, zoom.finger));
owing('worker', 'and a plate in a worker tells its page, though nothing but the dishes moved (50d-5e-1e)', cord.said === 1 && cord.worker.off < NEAR && zoom.worker.off < NEAR, `${cord.said} messages on the kick; off by ${n(cord.worker.off)} and ${n(zoom.worker.off)}`, cord.said === 0 && asBefore(cord.worker, zoom.worker));
check('and so does a frame the wall asked for, with the window covered (50d-5e-1e)', !!ask && cord.covered && zoom.covered, [cord, zoom].map((f) => (f.covered ? 'told' : 'not told')).join(', '));
check('and the Mac app\'s helper tells its page of the kick, and nothing of a camera at rest (50d-5e-1e)', [cord, zoom].every((f) => f.mac?.first && !f.mac.still && f.mac.kick),
  [cord, zoom].map((f) => (f.mac ? `at rest ${f.mac.still ? 'told again' : 'silent'}, the kick ${f.mac.kick ? 'told' : 'kept back'}` : 'no shot')).join('; '));

console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
