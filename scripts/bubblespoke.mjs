/**
 * The liquid round a pocket by an oil body keeps its own lines across the
 * grid's hole, not spokes (PLAN 38h-19g).
 *
 * The owner's Metal film of 2026-12-11 (Oil & Water, a straw pocket blown
 * into an oil drop's side) had dark radial streaks round the pocket. The
 * plate filled the thin band between a bubble's rim and the edge of the
 * grid's hole (COLUMN_HOLE texels out, wgsl/bubbleShape.ts) from the liquid
 * past it, one point a ray, so the colour was constant along every ray
 * across it and whatever varied round that ring (beside an oil body, the
 * oil's dark edge with its texel-scale wander) was drawn as spokes. 38h-19g
 * mirrored the liquid past the edge into the band; since 38h-16ck the hole
 * is filled where the fields are packed (wgsl/airFill.ts) and the band is
 * read where it stands.
 *
 * In the lab, on Oil & Water's look and its real plate shader: a yellow pool,
 * an oil body of radius 0.075 with a little blue in it, a straw's pocket of
 * 0.05 grown into its side over twenty steps and held thirty, drawn at
 * 1728 px a plate. Along each of 360 rays, the band from four pixels outside
 * the rim to two inside the hole's edge, and the ring just past the edge:
 *
 *   1. Where the ring varies (the quarter of the rays whose ring changes most
 *      from one ray to the next, so the oil's edge), the band is not one
 *      colour along the ray: its mean spread along those rays is at least
 *      SPREAD_LV levels of luminance.
 *   2. No ring round the rim: on the rays with one liquid all the way, the
 *      band is within HALO_LV of that liquid, no lighter than the lightest
 *      past it on the same ray, out to two holes, and no darker than the
 *      darkest. One liquid is asked of the solver, not of the picture: the
 *      oil's share of the dye (3 x 3 cells) moves by at most ONE_LIQUID along
 *      the ray. Until 38h-16ck this was asked of every ray and only of
 *      lighter. A mirrored band can never be lighter than what it copies, so
 *      it held there; read where it stands, the pale inside of the drop meets
 *      the rim with the drop's own dark edge past it, 62.7 levels lighter and
 *      right. And the hole left unfilled is a dark ring, which lighter alone
 *      never saw: 80.7 levels under the oil beside it.
 *
 * Two controls must draw what was there: the band read at the hole's edge
 * as before (line 1's spokes), and read in place with no fill (line 2's ring).
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const N = 128, SIZE = 384, ZOOM = 3, RAYS = 360;
const SPREAD_LV = 15, SPREAD_CONTROL_LV = 6, HALO_LV = 12, ONE_LIQUID = 0.1, ONE_LEAST = 60;

// The controls: the band read at the hole's edge, one point a ray, as before 38h-19g; and read in place with the hole left unfilled.
const control = (name, edits) => ({
  name,
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/](bubbleShape|airFill)\.ts$/ }, async (a) => {
      const { readFileSync } = await import('node:fs');
      let s = readFileSync(a.path, 'utf8');
      for (const [file, from, to] of edits) {
        if (!a.path.endsWith(file)) continue;
        const found = s.split(from).length - 1;
        if (found !== 1) throw new Error(`bubblespoke: the control ${name} found ${found} of 1 "${from.trim()}" in wgsl/${file}`);
        s = s.replace(from, to);
      }
      return { contents: s, loader: 'ts' };
    });
  },
});
const OUT = '  if (r >= h.rim) { return none; }\n';
const atEdge = (hole) => `  if (r >= h.rim) {
    if (r >= h.rim + ${hole} * texel) { return none; }
    return vec3f(h.centre + off / max(r, 1e-6) * (h.rim + ${hole} * texel), 1.0);
  }
`;
const CONTROL = control('spokes', [
  ['bubbleShape.ts', `${OUT}  let reach`, `${atEdge('COLUMN_HOLE')}  let reach`],
  ['bubbleShape.ts', `${OUT}  let at`, `${atEdge('RELIEF_HOLE')}  let at`],
]);
const HALO = control('in-place', [
  ['airFill.ts', '  if (n.x <= 1 || textureLoad(air, p, 0).a < 0.5) { return false; }\n', '  if (n.x > 0) { return false; }\n'],
]);

const measure = (page) => page.evaluate(async ({ N, SIZE, ZOOM, RAYS, ONE_LIQUID }) => {
  await lab.create(N, N);
  const s = { ...lab.look('oil-and-water').settings };
  if (!(s.oilBodies > 0.5)) throw new Error(`bubblespoke: Oil & Water's oilBodies is ${s.oilBodies}, so there is no oil body to set a pocket beside`);
  const DT = s.globalSpeed * 0.2;
  const over = { thinGap: 1, dt: DT, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag, platePressure: s.platePressure,
    oilTension: s.oilTension, oilBodies: s.oilBodies, filmHold: s.filmHold, diff: s.diffusionRate };
  const BX = 0.44, BY = 0.5, BR = 0.075;
  const water = new Array(N * N * 4).fill(0), oil = new Array(N * N * 4).fill(0);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + 0.5) / N, y = (j + 0.5) / N, k = (i + j * N) * 4;
    if (Math.hypot(x - 0.5, y - 0.5) > 0.45) continue;
    const inB = Math.hypot(x - BX, y - BY) < BR;
    const [d, a] = inB ? [oil, [0.09, 0.09, 0.36]] : [water, [0.1, 0.4, 1.2]];
    for (let c = 0; c < 3; c++) d[k + c] = 0.8 * a[c];
    d[k + 3] = 0.8;
  }
  lab.solver().addMix(BX, BY, BR, { oil: 1 });
  lab.addDye(water); lab.addOilDye(oil);
  lab.flush(DT); await lab.step(10, over, true);
  const R = 0.05, X = BX + 0.06;
  const lay = (r) => lab.solver().setBubbles(new Float32Array([X, BY, r, 1]), 1, new Float32Array([0, 0, 1.3, 0.5]));
  for (let k = 1; k <= 20; k++) { lay(R * k / 20); await lab.step(1, { ...over, bubbleClear: 1 }); }
  await lab.step(30, { ...over, bubbleClear: 1 });
  const p = new Uint8ClampedArray(await lab.render(SIZE, s, { zoom: ZOOM, macroAmount: 0, view: true, cx: X, cy: BY, bubbles: 0.51 }));
  if (p.length !== SIZE * SIZE * 4) throw new Error('bubblespoke: the picture came back the wrong size');
  const ppu = SIZE * 1.5 * ZOOM, cell = ppu / N;
  const PX = SIZE / 2, PY = SIZE / 2, RP = R * ppu, HOLE = 3 * cell;
  const lum = (x, y) => { const k = (Math.round(x) + Math.round(y) * SIZE) * 4; return 0.299 * p[k] + 0.587 * p[k + 1] + 0.114 * p[k + 2]; };
  // The oil's share of the dye the solver holds at a pixel, over 3 x 3 cells.
  const dye = await lab.field('dye'), oilDye = await lab.field('oilDye');
  const share = (x, y) => {
    const i = Math.floor((X + (x - PX) / ppu) * N), j = Math.floor((BY + (y - PY) / ppu) * N);
    let o = 0, d = 0;
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const k = (i + p + (j + q) * N) * 4 + 3; o += oilDye[k]; d += dye[k]; }
    return o / Math.max(d, 1e-6);
  };
  const ring = [], spread = [];
  let lighter = -255, darker = -255, one = 0;
  for (let k = 0; k < RAYS; k++) {
    const a = (k / RAYS) * 2 * Math.PI, ux = Math.cos(a), uy = Math.sin(a);
    ring.push(lum(PX + ux * (RP + HOLE + 2), PY + uy * (RP + HOLE + 2)));
    let lo = 255, hi = 0;
    for (let r = RP + 4; r <= RP + HOLE - 2; r += 0.5) {
      const l = lum(PX + ux * r, PY + uy * r);
      lo = Math.min(lo, l); hi = Math.max(hi, l);
    }
    spread.push(hi - lo);
    const far = Math.min(RP + 2 * HOLE, SIZE / 2 - 2);
    let least = 1, most = 0;
    for (let r = RP + 4; r <= far; r += 1) { const f = share(PX + ux * r, PY + uy * r); least = Math.min(least, f); most = Math.max(most, f); }
    if (most - least > ONE_LIQUID) continue;
    one++;
    let pale = 0, dark = 255;
    for (let r = RP + HOLE + 2; r <= far; r += 1) { const l = lum(PX + ux * r, PY + uy * r); pale = Math.max(pale, l); dark = Math.min(dark, l); }
    lighter = Math.max(lighter, hi - pale); darker = Math.max(darker, dark - lo);
  }
  const turn = ring.map((l, k) => Math.abs(ring[(k + 1) % RAYS] - ring[(k + RAYS - 1) % RAYS]));
  const order = turn.map((t, k) => [t, k]).sort((x, y) => y[0] - x[0]).slice(0, RAYS >> 2);
  const mean = order.reduce((m, [, k]) => m + spread[k], 0) / order.length;
  return { mean, turnLeast: order[order.length - 1][0], lighter, darker, off: Math.max(lighter, darker), one, holePx: HOLE };
}, { N, SIZE, ZOOM, RAYS, ONE_LIQUID });

const plain = await openLab();
let now, then;
try { now = await measure(plain.page); } finally { await plain.close(); }
let held;
for (const [plug, set] of [[CONTROL, (m) => { then = m; }], [HALO, (m) => { held = m; }]]) {
  const c = await openLab({ plugins: [plug], tag: plug.name });
  try {
    if (c.js === plain.js) throw new Error(`bubblespoke: the control ${plug.name} built the same bundle as the plain lab (its edit matched nothing)`);
    set(await measure(c.page));
  } finally { await c.close(); }
}

for (const [name, m] of [['the shader', now], ['the control (the band read at the hole\'s edge)', then], ['the control (the band read in place)', held]]) {
  console.log(`   ${name}: along the rays where the ring turns most (from ${m.turnLeast.toFixed(1)} levels a ray), the band spreads ${m.mean.toFixed(1)} levels; on the ${m.one} rays of one liquid its lightest ${m.lighter.toFixed(1)} past that liquid's and its darkest ${m.darker.toFixed(1)} under (the band ${m.holePx.toFixed(1)} px)`);
}
check(`the band by the oil's edge keeps the liquid's own lines, not spokes (${now.mean.toFixed(1)} levels along the ray ≥ ${SPREAD_LV})`, now.turnLeast > 1 && now.mean >= SPREAD_LV);
check(`no ring in the band (on the ${now.one} rays of one liquid, ≥ ${ONE_LEAST}, at most ${now.off.toFixed(1)} levels from it ≤ ${HALO_LV})`, now.one >= ONE_LEAST && now.off <= HALO_LV);
check(`the controls draw what was there: the band read at the hole's edge the spokes (${then.mean.toFixed(1)} levels along the ray ≤ ${SPREAD_CONTROL_LV}), read in place the grid's ring (${held.off.toFixed(1)} levels off > ${HALO_LV})`,
  then.mean <= SPREAD_CONTROL_LV && held.off > HALO_LV);

const failed = checks.filter((x) => !x.ok).length;
console.log(failed ? `\n${failed} FAIL` : `\nall ${checks.length} ok`);
process.exit(failed ? 1 : 0);
