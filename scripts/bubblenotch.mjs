/**
 * A pocket of air pressed against an oil body keeps its round rim, and the
 * water between them keeps its colour (PLAN 38h-19b).
 *
 * The owner's Metal film of 38h-18 showed "jagged dark notches" on the
 * lamp looks where drops touched a bubble's rim. In the lab (Classic, an oil
 * body of radius 0.06 with a straw pocket of 0.05 grown into its side over
 * twenty steps and held thirty) the water lens between the body's face and
 * the pocket drew as a lamp-white strip edged by black horns, the pocket's
 * band missing along the contact. Neither the solver nor the bubble's own
 * optics made it: with Crisp Edges off the same plate drew the lens its
 * colour and the rim whole. Crisp Edges reads each pixel of the oil's tanh
 * band at the band's edge on its own side, a cell or two out; beside a
 * pocket the water's side of that is the grid's hole, so the lens read the
 * lamp. (The pocket's disc is looked up at the moved point too; with the
 * move held out of the air that left 7 dark pixels of 883 by the body and
 * its band within 1.25 px, so it is left as it is.)
 *
 * And after that fix, the owner's Metal film of 2026-12-11 still had small
 * dark spikes where Classic's drops meet a bubble's rim: the pocket's disc
 * is looked up at the crisp-moved point too, so a pixel just outside the
 * pocket whose oil read was moved toward the air drew the pocket's band.
 *
 * Measured on the real plate shader, at 1728 px a plate:
 *
 *   1. The lens is liquid, not the lamp: of the pixels one to eight pixels
 *      outside the pocket's rim on the body's side (within 40 degrees of the
 *      line to the body's centre), the share whose every channel passes
 *      WHITE_LV, which only the bare lamp reaches (the pool is magenta, its
 *      green near 70; the oil blue, its red near 15).
 *   2. No dark spikes: of the same pixels, no more than SPIKE_PX under
 *      BLACK_LV in every channel.
 *   3. The rim is whole round the contact: along each of 96 rays the
 *      darkest pixel between 0.6 of a cell inside the rim and 3 px outside;
 *      the rays facing the body (within 25 degrees) no more than RIM_LV
 *      lighter than the rays facing away (beyond 90), and those no lighter
 *      than FAR_LV (a rim missing all round would have no gap).
 *   4. The band in its place: its middle on the rays facing the body
 *      within PLACE_PX of the far rays'.
 *
 * Measured 2026-12-11: the shader 0.0% lamp-white, 0 dark pixels, the rim 0
 * levels lighter, 1.25 px off. Three controls must draw what was there: the
 * crisp read let into the air (layer0.ts) the strip, 46.9% lamp-white; the
 * pocket read at the crisp point (bubblesDrops.ts) the spikes, 7 dark
 * pixels; both together the notch as the film first showed it, the rim
 * facing the body 244 levels lighter (and 58.1% lamp-white).
 *
 * The spikes' control moved on 2026-12-25 (38h-16ae). Its bar did not. The
 * crisp read is held out of the air by the air's own field (layer0.ts), and
 * that field used to be a soft disc, much shallower at its rim than the
 * pocket it stood for: the hold let some reads through beside the rim, and
 * the pocket read at the crisp point drew 23 spikes there. The field now
 * holds the pocket's true depth, its rim is as steep as the glass makes it,
 * and the hold catches all but one of those reads by itself, so that control
 * no longer drew the fault it is there to draw. What the pocket's own read is
 * worth is seen with the hold out of the way: with the crisp read let into
 * the air, 179 spikes with the pocket read at the crisp point against 0 with
 * it read in its place, one line apart. Both sides are held, the first over
 * the bar the control always had and the second under the shader's own.
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const N = 128, SIZE = 384, ZOOM = 3, RAYS = 96;
const WHITE_LV = 200, WHITE_SHARE = 0.01, WHITE_CONTROL = 0.05, RIM_LV = 25, RIM_CONTROL_LV = 40;
const BLACK_LV = 40, SPIKE_PX = 2, SPIKE_CONTROL_PX = 4, FAR_LV = 40, PLACE_PX = 1.5;

const CROSS_LINE = '  fuv0 = mix(fuv0, rim0, clamp(crispAir * 4.0, 0.0, 1.0));\n';
const AIR_LINE = '  let fuvAir = rim0 - beadShift;\n';
// A lab with one edit or both taken back; esbuild loads a file through the first plugin that takes it, so one plugin a lab.
const control = (name, files) => ({
  name,
  setup(b) {
    b.onLoad({ filter: files }, async (a) => {
      const { readFileSync } = await import('node:fs');
      const s = readFileSync(a.path, 'utf8');
      const [line, to] = /layer0/.test(a.path) ? [CROSS_LINE, ''] : [AIR_LINE, '  let fuvAir = fuvBase - beadShift;\n'];
      const found = s.split(line).length - 1;
      if (found !== 1) throw new Error(`bubblenotch: the control found ${found} of 1 "${line.trim()}" in ${a.path}`);
      return { contents: s.replace(line, to), loader: 'ts' };
    });
  },
});
const CONTROL = control('crisp-into-air', /src[\\/]gpu[\\/]wgsl[\\/]plate[\\/]layer0\.ts$/);
const SPIKES = control('pocket-at-crisp', /src[\\/]gpu[\\/]wgsl[\\/]plate[\\/]bubblesDrops\.ts$/);
const NOTCH = control('both-back', /src[\\/]gpu[\\/]wgsl[\\/]plate[\\/](layer0|bubblesDrops)\.ts$/);

const measure = (page) => page.evaluate(async ({ N, SIZE, ZOOM, RAYS, WHITE, BLACK }) => {
  await lab.create(N, N);
  const s = { ...lab.look('classic').settings };
  if (!(s.crispEdges > 0.5)) throw new Error(`bubblenotch: Classic's Crisp Edges is ${s.crispEdges}, so the plate draws no crisp oil rim to test`);
  const DT = s.globalSpeed * 0.2;
  const over = { thinGap: 1, dt: DT, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag, platePressure: s.platePressure,
    oilTension: s.oilTension, oilBodies: s.oilBodies, filmHold: s.filmHold, diff: s.diffusionRate };
  // A magenta pool, a blue oil body of radius 0.06 left of the middle.
  const BX = 0.44, BY = 0.5, BR = 0.06;
  const water = new Array(N * N * 4).fill(0), oil = new Array(N * N * 4).fill(0);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + 0.5) / N, y = (j + 0.5) / N, k = (i + j * N) * 4;
    if (Math.hypot(x - 0.5, y - 0.5) > 0.45) continue;
    const inB = Math.hypot(x - BX, y - BY) < BR;
    const [d, a] = inB ? [oil, [1.2, 0.5, 0.15]] : [water, [0.25, 0.8, 0.6]];
    for (let c = 0; c < 3; c++) d[k + c] = 0.8 * a[c];
    d[k + 3] = 0.8;
  }
  lab.solver().addMix(BX, BY, BR, { oil: 1 });
  lab.addDye(water); lab.addOilDye(oil);
  lab.flush(DT); await lab.step(10, over, true);
  // The pocket, a straw's, grown into the body's side a cell and a half deep, then held.
  const R = 0.05, X = BX + BR + R - 0.012;
  const lay = (r) => lab.solver().setBubbles(new Float32Array([X, BY, r, 1]), 1, 0.25, new Float32Array([0, 0, 1.3, 0.5]));
  for (let k = 1; k <= 20; k++) { lay(R * k / 20); await lab.step(1, { ...over, bubbleClear: 1 }); }
  await lab.step(30, { ...over, bubbleClear: 1 });
  const cx = X - 0.02;
  const p = new Uint8ClampedArray(await lab.render(SIZE, s, { zoom: ZOOM, macroAmount: 0, view: true, cx, cy: BY, bubbles: 0.51 }));
  if (p.length !== SIZE * SIZE * 4) throw new Error('bubblenotch: the picture came back the wrong size');
  // Plate uv to pixels: SIZE * 1.5 * zoom px a plate, (cx, BY) at the frame's middle.
  const ppu = SIZE * 1.5 * ZOOM, cell = ppu / N;
  const px = (u) => SIZE / 2 + (u - cx) * ppu, py = (v) => SIZE / 2 - (v - BY) * ppu;
  const PX = px(X), PY = py(BY), RP = R * ppu;
  const at = (x, y) => { const i = Math.round(x), j = Math.round(y); const k = (i + j * SIZE) * 4; return [p[k], p[k + 1], p[k + 2]]; };
  const lum = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
  // 1. Lamp-white pixels just outside the rim, facing the body (the body lies at angle 180 degrees).
  let n = 0, white = 0, black = 0;
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
    const dx = i - PX, dy = j - PY, r = Math.hypot(dx, dy);
    if (r < RP + 1 || r > RP + 8) continue;
    if (-dx / r < Math.cos(40 * Math.PI / 180)) continue;
    n++;
    const c = at(i, j);
    if (Math.min(c[0], c[1], c[2]) > WHITE) white++;
    if (Math.max(c[0], c[1], c[2]) < BLACK) black++;
  }
  // 2. The rim's darkest along each ray.
  const near = [], far = [];
  for (let k = 0; k < RAYS; k++) {
    const a = (k / RAYS) * 2 * Math.PI, ux = Math.cos(a), uy = Math.sin(a);
    // The band's darkest, and where it lies: the middle of the run of pixels within 10 levels of it.
    let lo = 255;
    const run = [];
    for (let r = RP - 0.6 * cell; r <= RP + 3; r += 0.25) run.push([r, lum(at(PX + ux * r, PY + uy * r))]);
    for (const [, l] of run) lo = Math.min(lo, l);
    const dark = run.filter(([, l]) => l <= lo + 10).map(([r]) => r);
    const mid = (dark[0] + dark[dark.length - 1]) / 2 - RP;
    const facing = -ux;
    if (facing > Math.cos(25 * Math.PI / 180)) near.push([lo, mid]);
    else if (facing < 0) far.push([lo, mid]);
  }
  const midOf = (a) => { const m = a.map((x) => x[1]).sort((x, y) => x - y); return m[m.length >> 1]; };
  const farMid = midOf(far);
  if (globalThis.__dump) globalThis.__pic = Array.from(p);
  return { n, white, black, near: Math.max(...near.map((x) => x[0])), far: Math.max(...far.map((x) => x[0])),
    off: Math.max(...near.map((x) => Math.abs(x[1] - farMid))), farMid, nNear: near.length, nFar: far.length };
}, { N, SIZE, ZOOM, RAYS, WHITE: WHITE_LV, BLACK: BLACK_LV });

const plain = await openLab();
let now, then;
try { now = await measure(plain.page); } finally { await plain.close(); }
let spiked, notched;
for (const [plug, set] of [[CONTROL, (m) => { then = m; }], [SPIKES, (m) => { spiked = m; }], [NOTCH, (m) => { notched = m; }]]) {
  const c = await openLab({ plugins: [plug], tag: plug.name });
  try {
    if (c.js === plain.js) throw new Error(`bubblenotch: the control ${plug.name} built the same bundle as the plain lab (its edit matched nothing)`);
    set(await measure(c.page));
  } finally { await c.close(); }
}

for (const [name, m] of [['the shader', now], ['the control (the crisp read into the air)', then], ['the control (the pocket read at the crisp point)', spiked], ['the control (both taken back, the notch as it was)', notched]]) {
  console.log(`   ${name}: by the body ${m.white} of ${m.n} pixels lamp-white (${(100 * m.white / m.n).toFixed(1)}%), ${m.black} black; the rim's darkest, worst ray, ${m.near.toFixed(0)} facing the body (${m.nNear} rays), ${m.far.toFixed(0)} facing away (${m.nFar} rays); its band ${m.off.toFixed(2)} px off the far rays' (${m.farMid.toFixed(2)} px from the rim)`);
}
const share = (m) => m.white / m.n, gap = (m) => m.near - m.far;
check(`the water by an oil body is liquid, not the lamp (${(100 * share(now)).toFixed(1)}% lamp-white ≤ ${100 * WHITE_SHARE}%)`, now.n > 200 && share(now) <= WHITE_SHARE);
check(`no dark spikes off the rim by the body (${now.black} pixels under ${BLACK_LV} in every channel ≤ ${SPIKE_PX})`, now.black <= SPIKE_PX);
check(`the rim is dark all round (facing away ${now.far.toFixed(0)} ≤ ${FAR_LV}) and whole where the pocket meets the body (worst ray facing it ${gap(now).toFixed(0)} levels lighter ≤ ${RIM_LV})`,
  now.nNear >= 10 && now.nFar >= 40 && now.far <= FAR_LV && gap(now) <= RIM_LV);
check(`the rim is on its circle by the body (worst ray ${now.off.toFixed(2)} px off ≤ ${PLACE_PX})`, now.off <= PLACE_PX);
check(`the controls draw what was there: the crisp read into the air the strip (lamp-white ${(100 * share(then)).toFixed(1)}% > ${100 * WHITE_CONTROL}%), the pocket read at the crisp point as well the spikes (${notched.black} > ${SPIKE_CONTROL_PX}, where the pocket read in its place draws ${then.black} ≤ ${SPIKE_PX}), both together the notch (the rim facing the body ${gap(notched).toFixed(0)} levels lighter > ${RIM_CONTROL_LV})`,
  share(then) > WHITE_CONTROL && notched.black > SPIKE_CONTROL_PX && then.black <= SPIKE_PX && gap(notched) > RIM_CONTROL_LV);

const failed = checks.filter((c) => !c.ok).length;
console.log(failed ? `\n${failed} FAIL` : `\nall ${checks.length} ok`);
process.exit(failed ? 1 : 0);
