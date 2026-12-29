#!/usr/bin/env node
/**
 * A drop of water held inside a drop of oil stays where it is, however near
 * the oil's own edge it lies (PLAN 38h-16cy-6).
 *
 *   npm run wallhold      (any adapter that computes: scripts/lab.mjs)
 *
 * Classic lays eighteen drops of water inside its oil and twelve were left at
 * five seconds (`npm run classicdish`). Nothing burst them. On a plate at
 * rest each walked to the nearest outside edge of the oil and went out
 * through the wall, because the spread that takes an edge's curvature along
 * that edge also heard the other edge of the wall, which bows the other way,
 * and the two cancelled: the drop was held by its whole tension on its far
 * side and by half of it on the wall's (the account of the facing, above
 * CAP_WIDTHS in src/gpu/wgsl/fluid/capFace.ts).
 *
 * The answer is known. With sharp edges a round drop in a round drop, off
 * its middle and nothing pushing, has one pressure all the way round each
 * edge, so nothing flows and neither moves: the drift is nought at any wall
 * thicker than a film's reach.
 *
 * The plate: nine still drops of oil on 384² with Classic's own liquids and
 * tension, level glass with no weight on it, each R 14.5 cells with a drop
 * of water of r 3.6 in it, three each with 10.9, 8 and 6 cells of oil left
 * between it and the open water. 10.9 is the water in the oil's very middle,
 * with no nearer side to walk to: the plate's own nought. The other six are
 * off it, every one toward another side, so no line rests on the grid's own
 * axes. Thirty steps, half a second. Read: how far the
 * water's middle has gone toward the wall, in cells, from the oil's own
 * middle (so a plate that drifts whole reads nought), and how much of the
 * water is left.
 *
 *   1. all nine drops of water are still there, and whole: WHOLE of what
 *      was laid at the least, so one that drains in its place is not held
 *   2. the three in the middle have not moved: a tenth of a cell at most,
 *      so what 3 and 4 read is the wall's doing and not the plate's
 *   3. behind 8 cells none has gone 0.2 of a cell toward it
 *   4. behind 6, none has gone 0.6
 *   5. the control, the facing taken out so every edge near is heard again:
 *      every drop is still held on a sound plate, and every one of 3 and 4
 *      is past its bar
 *
 * Every drop is asked and not the mean of three, since the nine sides are
 * there to find a facing that works on most of them. The bars of 3 and 4 are
 * each between the worst drop now and the best of the control's. What is left
 * of the drift is the grid's: the oil's blur reaches three cells in from
 * either side, so the middle of a six-cell wall is not whole oil. It goes
 * with the grid and not with the law, and the bars are this grid's.
 *
 * What it does not see: water off the middle of a bigger drop behind a wall
 * this thick (R 18: 0.01 to 0.12 of a cell, away from the wall, and as much
 * with every edge heard, so not the facing's), a drop pushed by a flow, and
 * Classic itself, which is `npm run classicdish`.
 */
import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

let failed = 0;
const check = (name, ok, detail) => { if (!ok) failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name} — ${detail}`); };
const N = 384, r = 3.6, STEPS = 30, WALLS = [10.9, 8, 6], R = 14.5, APART = 46;
const FAR = 0.1, NEAR = 0.2, THIN = 0.6, WHOLE = 0.7;
// Nine places, each wall three times and each toward its own side.
const PLACES = Array.from({ length: 9 }, (_, i) => {
  const wall = WALLS[i % 3], off = R - r - wall, turn = 0.4 + i * 0.7;
  return { wall, off, cx: N / 2 + ((i % 3) - 1) * APART + 0.5, cy: N / 2 + (Math.floor(i / 3) - 1) * APART + 0.5, ux: Math.cos(turn), uy: Math.sin(turn) };
});

const WAY = 'let way = select(g / max(length(g), 1e-9), vec2f(0.0), none)';
const deaf = {
  name: 'wallhold-every-edge', setup(b) {
    b.onLoad({ filter: /wgsl[\\/]fluid[\\/]capFace\.ts$/ }, (a) => {
      const src = readFileSync(a.path, 'utf8');
      if (src.split(WAY).length !== 2) throw new Error('wallhold control: the facing is not where the control expects it');
      // No way of its own hears every edge alike: the spread as it was. g is still read, so the kernel keeps its bindings.
      return { contents: src.replace(WAY, 'let way = 0.0 * g'), loader: 'ts' };
    });
  },
};

async function run(opts) {
  const { page, close } = await openLab(opts);
  try {
    const oil = await page.evaluate(async ({ N, R, r, STEPS, PLACES }) => {
      await lab.create(N, N);
      const s = lab.look('classic').settings;
      const over = {
        thinGap: 1, advection: s.advection, plateCurve: 0, coverGrams: 0, depthDrag: s.depthDrag, platePressure: s.platePressure,
        oilTension: s.oilTension, oilBodies: s.oilBodies, filmHold: s.filmHold, diff: 0,
      };
      for (const p of PLACES) lab.solver().addMix(p.cx / N, p.cy / N, R / N, { oil: 1 });
      for (const p of PLACES) lab.solver().addMix((p.cx + p.ux * p.off) / N, (p.cy + p.uy * p.off) / N, r / N, { oil: -1 });
      lab.flush();
      await lab.step(STEPS, over, true);
      const mix = await lab.chemistry('mix');
      return Array.from({ length: mix.n * mix.n }, (_, q) => +mix.data[q * 4].toFixed(4));
    }, { N, R, r, STEPS, PLACES });
    return PLACES.map((p) => ({ ...p, ...drift(oil, p) }));
  } finally { await close(); }
}

// How far a place's held water has gone toward its wall, from the oil drop's own middle. The open water is what is joined to
// the outside of the place's square; what is left under a half is held.
function drift(oil, p) {
  const at = (x, y) => oil[x + y * N], half = APART / 2 - 1;
  const x0 = Math.round(p.cx) - half, y0 = Math.round(p.cy) - half, x1 = x0 + 2 * half, y1 = y0 + 2 * half;
  const open = new Set(), stack = [];
  const visit = (x, y) => { if (x < x0 || y < y0 || x > x1 || y > y1 || at(x, y) >= 0.5 || open.has(x + y * N)) return; open.add(x + y * N); stack.push([x, y]); };
  for (let k = 0; k <= 2 * half; k++) { visit(x0 + k, y0); visit(x0 + k, y1); visit(x0, y0 + k); visit(x1, y0 + k); }
  while (stack.length) { const [x, y] = stack.pop(); visit(x + 1, y); visit(x - 1, y); visit(x, y + 1); visit(x, y - 1); }
  let body = 0, bx = 0, by = 0, water = 0, wx = 0, wy = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (open.has(x + y * N)) continue;
    body++; bx += x; by += y;
    if (at(x, y) < 0.5) { const w = 1 - at(x, y); water += w; wx += x * w; wy += y * w; }
  }
  return water ? { held: true, left: water / (Math.PI * r * r), gone: (wx / water - bx / body) * p.ux + (wy / water - by / body) * p.uy - p.off } : { held: false, left: 0, gone: Infinity };
}

const of = (rows, wall) => rows.filter((q) => q.wall === wall).map((q) => q.gone);
const say = (v) => v.map((x) => (Number.isFinite(x) ? x.toFixed(2) : 'gone')).join(', ');

const now = await run({ tag: 'wallhold' });
const least = (rows) => Math.min(...rows.map((q) => q.left));
check(`1. every drop of water laid in the oil is still held in it, ${WHOLE} of its water at the least`, now.every((q) => q.held && q.left >= WHOLE), `${now.filter((q) => q.held).length} of ${now.length}, the least ${least(now).toFixed(2)} of what was laid`);
const [far, near, thin] = WALLS.map((w) => of(now, w));
check(`2. in the middle of its oil, ${WALLS[0]} cells from every side, none has moved, a tenth of a cell at most`, far.every((g) => Math.abs(g) <= FAR), `${say(far)} cells`);
check(`3. behind ${WALLS[1]} cells none has gone ${NEAR} of a cell toward it`, near.every((g) => Math.abs(g) < NEAR), say(near));
check(`4. behind ${WALLS[2]} cells none has gone ${THIN}`, thin.every((g) => Math.abs(g) < THIN), say(thin));
const was = await run({ plugins: [deaf], tag: 'wallhold-every-edge' });
const [wasFar, wasNear, wasThin] = WALLS.map((w) => of(was, w));
check('5. the control: with every edge near heard alike, as it was, the drops are held yet and every one of 3 and 4 is past its bar',
  was.every((q) => q.held && q.left >= WHOLE) && wasNear.every((g) => g >= NEAR) && wasThin.every((g) => g >= THIN),
  `${say(wasFar)} behind ${WALLS[0]}; ${say(wasNear)} behind ${WALLS[1]}; ${say(wasThin)} behind ${WALLS[2]}; the least ${least(was).toFixed(2)} of the water left`);
console.log(failed ? `wallhold: ${failed} failed` : 'wallhold: 5/5');
process.exit(failed ? 1 : 0);
