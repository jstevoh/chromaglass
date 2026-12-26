/**
 * A small bubble by a drop's edge leaves the liquid beside it alone
 * (PLAN 38h-16cj).
 *
 * The films of Fizz 0.5 and 1 (2026-12-26) had small bright blocky smears in
 * white, pink or orange beside the smallest bubbles, mostly by a colour edge.
 * The plate fills the band between a bubble's rim and the edge of the grid's
 * hole from the liquid past it (pastHole, wgsl/bubbleShape.ts), and that band
 * was three texels wide, reading from up to six texels out, whatever the
 * bubble's size. Fizz lays bubbles under one texel in radius: they leave no
 * hole in the grid, and six texels from one is often another drop, whose
 * colour was painted beside the bubble. The band now goes by the bubble's own
 * size (holeShare).
 *
 * In the lab, on Oil & Water's look and its real plate shader, a cyan oil body
 * in a yellow pool:
 *
 *   1. Eighteen bubbles of 0.5, 0.7 and 1.0 cells round the body's edge, 1.5,
 *      2.5 and 4 cells from it, outside it and inside. Each is drawn with the
 *      bubbles on and off over the same liquid, and outside its rim the two
 *      pictures should agree. What is measured is the area that differs by more
 *      than SMEAR_LV levels, in the bubble's own areas, and every bubble is held
 *      to its line, not their mean, which one bad smear among clean ones passes:
 *        - 0.5 and 0.7 cells: no more than with no band at all (EDGE_MORE), since
 *          these are the bubbles the band had no business with, and at most
 *          TINY_LEFT of what the whole band drew.
 *          Up to 1.8 times a bubble's area is left there by the edge. The control
 *          with no band draws the same, so it is not the band's (what it is, is
 *          open, 38h-16cl). An earlier line held these to half their own area
 *          2.5 cells out and called the leftover the band's: it read 0.59 on both.
 *        - 1.0 cells: at most HALF_LEFT of what the whole band drew. This is a
 *          cut, not a cure: a bubble that size does leave a hole, so it keeps
 *          part of the band, and still paints up to three times its own area.
 *   2. The band is still there for the bubbles that need it: in the middle of
 *      its own oil body, a bubble of 0.7, 1.0, 1.2, 1.6 or 2.5 cells has no pale
 *      ring past its rim, HALO_LV levels over the plain oil further out.
 *
 * Two controls must draw what was there: the whole band at every size, as
 * before (line 1's smears), and no band at any (line 2's ring, at each size that
 * leaves a hole; at 0.7 cells there is none to see, which is why it needs no
 * band).
 *
 * Not covered, because it is not fixed: a bubble of 1.2 cells and up beside a
 * colour edge still paints the other side's colour in its band (the plan log of
 * 38h-16cj has the versions tried). Nor is the band of a bubble against another
 * bubble, which reads the same share and is not laid here.
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const SMALL = [0.5, 0.7, 1.0], OFFS = [1.5, 2.5, 4];
const N = 128, SIZE = 384, ZOOM = 3;
const SMEAR_LV = 25, SMEAR_AREA = 0.5, EDGE_MORE = 0.1, TINY_LEFT = 0.2, HALF_LEFT = 0.6, HALO_LV = 12;

const SHARE_LINE = '  return clamp((R * f32(textureDimensions(air0).x) - HOLE_NONE) / (HOLE_WHOLE - HOLE_NONE), 0.0, 1.0);\n';
const control = (name, to) => ({
  name,
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]bubbleShape\.ts$/ }, async (a) => {
      const { readFileSync } = await import('node:fs');
      const s = readFileSync(a.path, 'utf8');
      const found = s.split(SHARE_LINE).length - 1;
      if (found !== 1) throw new Error(`bubblebeside: the control found ${found} of 1 "${SHARE_LINE.trim()}" in wgsl/bubbleShape.ts`);
      return { contents: s.replace(SHARE_LINE, to), loader: 'ts' };
    });
  },
});
const WHOLE = control('whole-band', '  return 1.0;\n');
const NONE = control('no-band', '  return 0.0;\n');

const measure = (page) => page.evaluate(async ({ N, SIZE, ZOOM, SMEAR_LV, SMALL, OFFS }) => {
  const s = { ...lab.look('oil-and-water').settings };
  if (!(s.oilBodies > 0.5)) throw new Error(`bubblebeside: Oil & Water's oilBodies is ${s.oilBodies}, so there is no oil body to set a bubble beside`);
  const DT = s.globalSpeed * 0.2;
  const over = { thinGap: 1, dt: DT, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag, platePressure: s.platePressure,
    oilTension: s.oilTension, oilBodies: s.oilBodies, filmHold: s.filmHold, diff: s.diffusionRate };
  const cell = SIZE * 1.5 * ZOOM / N, MID = SIZE / 2;
  // A yellow pool, the oil bodies in it, and the bubbles ([x, y, cells]) grown to size over it.
  const plate = async (bodies, bubbles) => {
    await lab.create(N, N);
    const water = new Array(N * N * 4).fill(0), oil = new Array(N * N * 4).fill(0);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i + 0.5) / N, y = (j + 0.5) / N, k = (i + j * N) * 4;
      if (Math.hypot(x - 0.5, y - 0.5) > 0.45) continue;
      const inB = bodies.some(([bx, by, br]) => Math.hypot(x - bx, y - by) < br);
      const [d, a] = inB ? [oil, [0.09, 0.36, 0.36]] : [water, [0.1, 0.4, 1.2]];
      for (let c = 0; c < 3; c++) d[k + c] = 0.8 * a[c];
      d[k + 3] = 0.8;
    }
    for (const [x, y, r] of bodies) lab.solver().addMix(x, y, r, { oil: 1 });
    lab.addDye(water); lab.addOilDye(oil);
    lab.flush(DT); await lab.step(10, over, true);
    const lay = (f) => lab.solver().setBubbles(new Float32Array(bubbles.flatMap(([x, y, r]) => [x, y, r * f / N, 1])), bubbles.length,
      new Float32Array(bubbles.flatMap(() => [0, 0, 1.3, 0.5])));
    for (let k = 1; k <= 10; k++) { lay(k / 10); await lab.step(1, { ...over, bubbleClear: 1 }); }
    await lab.step(10, { ...over, bubbleClear: 1 });
  };
  const draw = async (x, y, on) => {
    const p = new Uint8ClampedArray(await lab.render(SIZE, s, { zoom: ZOOM, macroAmount: 0, view: true, cx: x, cy: y, bubbles: on ? 0.51 : 0 }));
    if (p.length !== SIZE * SIZE * 4) throw new Error('bubblebeside: the picture came back the wrong size');
    return p;
  };

  // Every size at every distance, on both sides of the edge, ten cells apart round it.
  const BR = 0.3, by = [], what = [];
  let turn = 0;
  for (const off of OFFS) for (const R of SMALL) for (const side of [1, -1]) {
    const a = (turn++ + 0.3) / (OFFS.length * SMALL.length * 2) * 2 * Math.PI, d = BR + side * off / N;
    by.push([0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, R]);
    what.push({ R, off: side * off });
  }
  await plate([[0.5, 0.5, BR]], by);
  const smear = [], contrast = [], shown = [];
  for (const [x, y, R] of by) {
    const on = await draw(x, y, true), off = await draw(x, y, false);
    let bad = 0, own = 0, lo = 255, hi = 0;
    const reach = 5 * cell;
    for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
      const r = Math.hypot(i + 0.5 - MID, j + 0.5 - MID), k = (i + j * SIZE) * 4;
      if (r > reach) continue;
      const diff = Math.max(Math.abs(on[k] - off[k]), Math.abs(on[k + 1] - off[k + 1]), Math.abs(on[k + 2] - off[k + 2]));
      if (r > R * cell + 2) { if (diff > SMEAR_LV) bad++; lo = Math.min(lo, off[k]); hi = Math.max(hi, off[k]); }
      else if (r < R * cell) own = Math.max(own, diff);
    }
    smear.push(bad / (Math.PI * (R * cell) ** 2)); contrast.push(hi - lo); shown.push(own);
  }

  const sizes = [0.7, 1.0, 1.2, 1.6, 2.5];
  const mids = sizes.map((r, k) => (k === 4 ? [0.5, 0.5, r] : [k % 2 ? 0.72 : 0.28, k > 1 ? 0.72 : 0.28, r]));
  await plate(mids.map(([x, y, r]) => [x, y, (r + 11) / N]), mids);
  const halo = [], seen = [];
  for (const [x, y, r] of mids) {
    const p = await draw(x, y, true), bareP = await draw(x, y, false);
    let own = 0;
    for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
      if (Math.hypot(i + 0.5 - MID, j + 0.5 - MID) >= r * cell) continue;
      const k = (i + j * SIZE) * 4;
      own = Math.max(own, Math.abs(p[k] - bareP[k]), Math.abs(p[k + 1] - bareP[k + 1]), Math.abs(p[k + 2] - bareP[k + 2]));
    }
    seen.push(own);
    const ring = (d) => {
      let m = 0;
      for (let q = 0; q < 72; q++) {
        const a = q / 72 * 2 * Math.PI, k = (Math.round(MID + Math.cos(a) * d) + Math.round(MID + Math.sin(a) * d) * SIZE) * 4;
        m += (0.299 * p[k] + 0.587 * p[k + 1] + 0.114 * p[k + 2]) / 72;
      }
      return m;
    };
    const plain = ring((r + 7) * cell);
    let most = 0;
    for (let d = r * cell + 2; d < (r + 4) * cell; d += 1) most = Math.max(most, Math.abs(ring(d) - plain));
    halo.push(most);
  }
  const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
  return { each: smear.map((v, k) => ({ ...what[k], v })), seen: Math.min(...seen), smear: mean(smear), smearMost: Math.max(...smear), contrast: Math.min(...contrast), shown: Math.min(...shown), sizes, halo };
}, { N, SIZE, ZOOM, SMEAR_LV, SMALL, OFFS });

const plain = await openLab();
let now, then, bare;
try { now = await measure(plain.page); } finally { await plain.close(); }
for (const [plug, set] of [[WHOLE, (m) => { then = m; }], [NONE, (m) => { bare = m; }]]) {
  const c = await openLab({ plugins: [plug], tag: plug.name });
  try {
    if (c.js === plain.js) throw new Error(`bubblebeside: the control ${plug.name} built the same bundle as the plain lab (its edit matched nothing)`);
    set(await measure(c.page));
  } finally { await c.close(); }
}

for (const [name, m] of [['the shader', now], ['the control (the whole band at every size)', then], ['the control (no band at any size)', bare]]) {
  console.log(`   ${name}: smears of ${m.smear.toFixed(2)} times the bubble's area (most ${m.smearMost.toFixed(2)}); rings ${m.halo.map((h, k) => `${m.sizes[k]} cells ${h.toFixed(1)}`).join(', ')} levels; edge ${m.contrast} levels, bubble ${m.shown}, ring bubbles ${m.seen}`);
  for (const R of SMALL) console.log(`      ${R} cells: ${m.each.filter((e) => e.R === R).map((e) => `${e.off} ${e.v.toFixed(2)}`).join(', ')}`);
}
check(`each small bubble is drawn, by a colour edge (${now.shown} levels inside its rim, the liquid round it ${now.contrast} from side to side)`, now.shown > SMEAR_LV && now.contrast > 2 * SMEAR_LV);
const tiny = now.each.map((e, k) => ({ ...e, then: then.each[k].v, bare: bare.each[k].v }));
const small = tiny.filter((e) => e.R < 1);
const added = Math.max(...small.map((e) => e.v - e.bare)), kept = Math.max(...small.map((e) => e.v / e.then));
const left = Math.max(...tiny.filter((e) => e.R === 1).map((e) => e.v / e.then));
check(`the band paints nothing beside a bubble under a cell (the most ${added.toFixed(2)} of its area over the control with no band ≤ ${EDGE_MORE})`, added <= EDGE_MORE);
check(`and it smears at most ${TINY_LEFT} of what the whole band drew (the most ${kept.toFixed(2)})`, kept <= TINY_LEFT);
check(`a bubble of one cell smears at most ${HALF_LEFT} of what the whole band drew (the most ${left.toFixed(2)})`, left <= HALF_LEFT);
check(`each ring bubble is drawn (${now.seen} levels inside its rim)`, now.seen > SMEAR_LV);
check(`no ring round a bubble of any size (the most ${Math.max(...now.halo).toFixed(1)} levels off the plain oil ≤ ${HALO_LV})`, Math.max(...now.halo) <= HALO_LV);
const least = Math.min(...then.each.map((e) => e.v));
check(`the control with the whole band smears beside every one (the least ${least.toFixed(2)} of its area > ${SMEAR_AREA})`, least > SMEAR_AREA);
const holed = bare.halo.filter((_, k) => bare.sizes[k] >= 1);
check(`the control with no band leaves the grid's ring at every size that has a hole (the least ${Math.min(...holed).toFixed(1)} levels > ${HALO_LV})`, Math.min(...holed) > HALO_LV);

const failed = checks.filter((x) => !x.ok).length;
console.log(failed ? `\n${failed} FAIL` : `\nall ${checks.length} ok`);
process.exit(failed ? 1 : 0);
