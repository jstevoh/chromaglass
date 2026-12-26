/**
 * A bubble by a drop's edge leaves the liquid beside it alone
 * (PLAN 38h-16cj, 38h-16ck).
 *
 * The films of Fizz 0.5 and 1 (2026-12-26) had bright blocky smears in white,
 * pink or orange beside bubbles, mostly by a colour edge. The plate filled the
 * band between a bubble's rim and the edge of the grid's hole from the liquid
 * past it, read from up to six texels out, and six texels from a bubble is
 * often another drop, whose colour was painted beside it. 38h-16cj made the
 * band go by the bubble's size, which cured the smallest. 38h-16ck took it
 * away: the hole is filled where the solver's fields are packed for the plate
 * (wgsl/airFill.ts), each amount over the liquid's share of its cell, so the
 * liquid outside a rim is read where it stands.
 *
 * In the lab, on Oil & Water's look and its real plate shader, a cyan oil body
 * in a yellow pool:
 *
 *   1. Bubbles round the body's edge, outside it and inside: 0.5, 0.7 and 1.0
 *      cells at 1.5, 2.5 and 4 cells from it, and 1.2, 1.6 and 2.5 cells at 1
 *      and 2.5. Each is drawn with the bubbles on and off over the same liquid,
 *      and outside its rim the two pictures should agree. What is measured is
 *      the area that differs by more than SMEAR_LV levels, in the bubble's own
 *      areas, and every bubble is held to its line, not their mean, which one
 *      bad smear among clean ones passes:
 *        - 0.5 and 0.7 cells: no more than with no fill (EDGE_MORE), and at most
 *          TINY_LEFT of what the band drew.
 *        - 1.0 cells: at most HALF_LEFT of what the band drew.
 *        - 1.2 cells and up: at most BIG_LEFT of it.
 *   2. The two pictures of line 1 read the same filled liquid, so a fill that
 *      invents a colour would pass it. So the bigger bubbles are also held
 *      against the same plate stepped the same with no bubble ever laid: over
 *      them all, at most REAL_LEFT of the area the band got wrong. Not none:
 *      a bubble pushes the drop's edge aside, and that is real.
 *   3. In the middle of its own oil body, a bubble of 0.7, 1.0, 1.2, 1.6 or
 *      2.5 cells has no ring past its rim, HALO_LV levels off the plain oil
 *      further out.
 *
 * Two controls must draw what was there: the band, as it was before 38h-16cj
 * (line 1's smears), and no fill (line 3's ring, at each size that leaves a
 * hole; at 0.7 cells there is none to see).
 *
 * Not covered: a bubble against another bubble, and a bubble moving fast
 * enough to leave its hole behind it.
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const SMALL = [0.5, 0.7, 1.0], OFFS = [1.5, 2.5, 4];
const BIG = [1.2, 1.6, 2.5], BIG_OFFS = [1, 2.5];
const N = 128, SIZE = 384, ZOOM = 3;
const SMEAR_LV = 25, SMEAR_AREA = 0.5, EDGE_MORE = 0.1, TINY_LEFT = 0.2, HALF_LEFT = 0.6, HALO_LV = 12;
const BIG_LEFT = 0.1, REAL_LEFT = 0.5;

// Each control is a set of [file, text, instead], every text found exactly once.
const control = (name, edits) => ({
  name,
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/](bubbleShape|airFill)\.ts$/ }, async (a) => {
      const { readFileSync } = await import('node:fs');
      let s = readFileSync(a.path, 'utf8');
      for (const [file, from, to] of edits) {
        if (!a.path.endsWith(file)) continue;
        const found = s.split(from).length - 1;
        if (found !== 1) throw new Error(`bubblebeside: the control ${name} found ${found} of 1 "${from.trim()}" in wgsl/${file}`);
        s = s.replace(from, to);
      }
      return { contents: s, loader: 'ts' };
    });
  },
});
// The mirrored read of 38h-19g, three texels wide at every size, in both the colour's column and the relief's.
const mirrored = (hole) => `  if (r >= h.rim) {
    let w = ${hole} * texel;
    if (r >= h.rim + w) { return none; }
    return vec3f(h.centre + off / max(r, 1e-6) * (h.rim + 2.0 * w - (r - h.rim)), 1.0);
  }
`;
const COLUMN_OUT = '  if (r >= h.rim) { return none; }\n  let reach', RELIEF_OUT = '  if (r >= h.rim) { return none; }\n  let at';
const WHOLE = control('whole-band', [
  ['bubbleShape.ts', COLUMN_OUT, `${mirrored('COLUMN_HOLE')}  let reach`],
  ['bubbleShape.ts', RELIEF_OUT, `${mirrored('RELIEF_HOLE')}  let at`],
]);
const FILL_LINE = '  if (n.x <= 1 || textureLoad(air, p, 0).a < 0.5) { return false; }\n';
const NONE = control('no-fill', [['airFill.ts', FILL_LINE, '  if (n.x > 0) { return false; }\n']]);

const measure = (page) => page.evaluate(async ({ N, SIZE, ZOOM, SMEAR_LV, SMALL, OFFS, BIG, BIG_OFFS }) => {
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
    if (!bubbles.length) { await lab.step(20, over); return; }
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

  const differ = (a, b, k) => Math.max(Math.abs(a[k] - b[k]), Math.abs(a[k + 1] - b[k + 1]), Math.abs(a[k + 2] - b[k + 2]));
  const BR = 0.3, REACH = 5 * cell;
  // Every size at every distance, on both sides of the edge, spread evenly round it (over ten cells apart).
  const beside = async (rs, offs) => {
    const by = [], all = offs.length * rs.length * 2;
    for (const off of offs) for (const R of rs) for (const side of [1, -1]) {
      const a = (by.length + 0.3) / all * 2 * Math.PI, d = BR + side * off / N;
      by.push({ x: 0.5 + Math.cos(a) * d, y: 0.5 + Math.sin(a) * d, R, off: side * off });
    }
    await plate([[0.5, 0.5, BR]], by.map((b) => [b.x, b.y, b.R]));
    for (const b of by) {
      const on = b.on = await draw(b.x, b.y, true), off = await draw(b.x, b.y, false);
      let bad = 0, lo = 255, hi = 0;
      b.own = 0;
      for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
        const r = Math.hypot(i + 0.5 - MID, j + 0.5 - MID), k = (i + j * SIZE) * 4;
        if (r > REACH) continue;
        const diff = differ(on, off, k);
        if (r > b.R * cell + 2) { if (diff > SMEAR_LV) bad++; lo = Math.min(lo, off[k]); hi = Math.max(hi, off[k]); }
        else if (r < b.R * cell) b.own = Math.max(b.own, diff);
      }
      b.v = bad / (Math.PI * (b.R * cell) ** 2); b.contrast = hi - lo;
    }
    return by;
  };
  const small = await beside(SMALL, OFFS), big = await beside(BIG, BIG_OFFS);
  // The bigger bubbles' places on the plate that never had one, in square cells.
  await plate([[0.5, 0.5, BR]], []);
  for (const b of big) {
    const never = await draw(b.x, b.y, false);
    let bad = 0;
    for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
      const r = Math.hypot(i + 0.5 - MID, j + 0.5 - MID);
      if (r > b.R * cell + 2 && r <= REACH && differ(b.on, never, (i + j * SIZE) * 4) > SMEAR_LV) bad++;
    }
    b.real = bad / cell ** 2;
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
  const tell = (l) => l.map(({ R, off, v, real }) => ({ R, off, v, real })), every = [...small, ...big];
  return { each: tell(small), big: tell(big), real: big.reduce((n, b) => n + b.real, 0), seen: Math.min(...seen),
    contrast: Math.min(...every.map((b) => b.contrast)), shown: Math.min(...every.map((b) => b.own)), sizes, halo };
}, { N, SIZE, ZOOM, SMEAR_LV, SMALL, OFFS, BIG, BIG_OFFS });

// The three labs side by side: each lays four plates and draws them eighty times over, about nine minutes one after another.
const lab3 = await Promise.all([[], [WHOLE], [NONE]].map(async (plugins) => {
  const l = await openLab({ plugins, tag: plugins[0]?.name });
  try { return { js: l.js, m: await measure(l.page) }; } finally { await l.close(); }
}));
for (const [k, plug] of [[1, WHOLE], [2, NONE]]) if (lab3[k].js === lab3[0].js) throw new Error(`bubblebeside: the control ${plug.name} built the same bundle as the plain lab (its edit matched nothing)`);
const [now, then, bare] = lab3.map((l) => l.m);

for (const [name, m] of [['the shader', now], ['the control (the band)', then], ['the control (no fill)', bare]]) {
  console.log(`   ${name}: rings ${m.halo.map((h, k) => `${m.sizes[k]} cells ${h.toFixed(1)}`).join(', ')} levels; the bigger bubbles ${m.real.toFixed(1)} square cells off the plate with none; edge ${m.contrast} levels, bubble ${m.shown}, ring bubbles ${m.seen}`);
  for (const R of [...SMALL, ...BIG]) console.log(`      ${R} cells: ${[...m.each, ...m.big].filter((e) => e.R === R).map((e) => `${e.off} ${e.v.toFixed(2)}${e.real === undefined ? '' : ` (${e.real.toFixed(1)})`}`).join(', ')}`);
}
check(`each bubble is drawn, by a colour edge (${now.shown} levels inside its rim, the liquid round it ${now.contrast} from side to side)`, now.shown > SMEAR_LV && now.contrast > 2 * SMEAR_LV);
const tiny = now.each.map((e, k) => ({ ...e, then: then.each[k].v, bare: bare.each[k].v }));
const small = tiny.filter((e) => e.R < 1);
const added = Math.max(...small.map((e) => e.v - e.bare)), kept = Math.max(...small.map((e) => e.v / e.then));
const left = Math.max(...tiny.filter((e) => e.R === 1).map((e) => e.v / e.then));
check(`nothing is painted beside a bubble under a cell (the most ${added.toFixed(2)} of its area over the control with no fill ≤ ${EDGE_MORE})`, added <= EDGE_MORE);
check(`and it smears at most ${TINY_LEFT} of what the band drew (the most ${kept.toFixed(2)})`, kept <= TINY_LEFT);
check(`a bubble of one cell smears at most ${HALF_LEFT} of what the band drew (the most ${left.toFixed(2)})`, left <= HALF_LEFT);
const wide = Math.max(...now.big.map((e, k) => e.v / then.big[k].v));
check(`a bubble of 1.2 cells and up smears at most ${BIG_LEFT} of what the band drew (the most ${wide.toFixed(2)})`, wide <= BIG_LEFT);
check(`and is nearer the plate that never had a bubble (${now.real.toFixed(1)} square cells off it ≤ ${REAL_LEFT} of the band's ${then.real.toFixed(1)})`, now.real <= REAL_LEFT * then.real);
check(`each ring bubble is drawn (${now.seen} levels inside its rim)`, now.seen > SMEAR_LV);
check(`no ring round a bubble of any size (the most ${Math.max(...now.halo).toFixed(1)} levels off the plain oil ≤ ${HALO_LV})`, Math.max(...now.halo) <= HALO_LV);
const least = Math.min(...[...then.each, ...then.big].map((e) => e.v));
check(`the control with the band smears beside every one (the least ${least.toFixed(2)} of its area > ${SMEAR_AREA})`, least > SMEAR_AREA);
const holed = bare.halo.filter((_, k) => bare.sizes[k] >= 1);
check(`the control with no fill leaves the grid's ring at every size that has a hole (the least ${Math.min(...holed).toFixed(1)} levels > ${HALO_LV})`, Math.min(...holed) > HALO_LV);

const failed = checks.filter((x) => !x.ok).length;
console.log(failed ? `\n${failed} FAIL` : `\nall ${checks.length} ok`);
process.exit(failed ? 1 : 0);
