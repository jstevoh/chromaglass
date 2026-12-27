/*
  A bubble's rim wears the liquid that touches it, not the next one along
  (PLAN 38h-16cm).

    npm run bubblerimdye
    npm run bubblerimdye -- --owed=near   (the red lines that wait for their fix)

  The colour of a bubble's rim is the liquid at its meniscus, lit through. The
  plate reads that liquid at `holeB` (src/gpu/wgsl/plate/bubblesDrops.ts), three
  texels past the rim whatever the bubble's size. The three texels were there to
  clear the hole a bubble leaves in the solver's grid, and since 38h-16ck there
  is no such hole: the fields are filled where they are packed (wgsl/airFill.ts),
  and the liquid can be read where it stands. Three texels of the 192 grid are
  3.1 mm of the dish. A bubble of 1.5 mm with another colour starting a
  millimetre from it is drawn with a rim that is wholly the other colour, while
  the liquid all round it is its own.

  The scene: Oil & Water's settings, one pool with no oil and no flow, all in
  one dye (A), all in another (B), or A with B from a straight edge on. Four
  bubbles, 0.9, 1.5, 3 and 5 mm in radius, stand clear of each other, each with
  its own edge the same way off to its right. The first is a ball that has nearly
  reached both glasses, the other three have. Drawn close up, 16 pixels to a
  millimetre, over the 40 degrees that face the edge, a pixel's share of B is
  how far its colour has gone from the all-A picture of the same bubble towards
  the all-B one: 0 is all A, 1 is all B, and what the bubble's shape does to the
  light is in all three pictures alike.

    1. The scene is the one the lines say: the liquid touching each rim (up to
       0.4 mm out) is A, the liquid 3.4 mm out is mostly or partly B (a bubble pushes the edge
       ahead of itself and softens it), and the rims of the
       all-A and the all-B bubble are told apart by enough levels to read. The three
       that touch both glasses have no dye in their middles, which is how the line
       knows there is a bubble at all: bare liquid would hold every line below.
    2. With the edge through each bubble's middle, the rim is B on B's side and
       A on A's. Holds today. A fix that gives a bubble one colour, its middle's
       or its surroundings' mean, loses this line.
    3. (near, owed) With the edge one cell (1.04 mm) past the rim, the rim is A:
       at most 0.15 of B in any of the four. Today up to 1.01.
    4. (near, owed) The same with the edge two cells past it. Today up to 0.94. The 5 mm
       bubble says little here (0.16 today): it pushes the edge ahead of itself.

  Why 0.15 and not none: the liquid round a bubble pipes light into its rim from
  a few gaps away (38h-16o), so the rim's last pixels do take a little of a near
  colour, and that is real. Read at the rim itself the worst of the four comes to 0.11, the
  ball's.

  Bubble Glow and Bubble Tint are off, as in the other checks of what a bubble's
  shape does: both lay the light of a wider ring over the rim.

  Not covered: any grid but 192 (a fix that reads inside the rim could pass here
  and meet the empty hole on a finer one, where the packing's two filled cells are
  half a millimetre: read at the rim or past it); an edge that is not straight up and
  down, so a read turned the wrong way in y; a bubble in or by oil, whose rim also takes its bend from the
  liquid at `holeB`; the closeup's camera, whose wall sees further out by its own
  lens; and where the light piped in starts its walk (`traceAt`), which begins at
  `holeB` too: moved to the rim or left where it is, every number here is the same
  to 0.01, so no line can ask for it.

  Software WebGPU, about a minute and a half.
*/
import { openLab } from './lab.mjs';

const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
let waiting = 0;
/** A line that waits for its fix: it may miss only the way it is known to (`known`), and once it holds it has to come out of --owed. */
const owedCheck = (id, name, ok, known, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  else if (!known) check(name, false, `${detail}; owed, but this is not the miss it is owed for`);
  else { waiting++; console.log(`  owed ${name} — ${detail}`); }
};

const N = 192, DISH = 200, SIZE = 288, PX = 16;
const RADII = [0.9, 1.5, 3, 5], CELL = DISH / N;
const LEAST_LEVELS = 65, OWN = 0.15, TOUCHING = 0.1, EMPTY = 15;

const read = (page) => page.evaluate(async ({ N, DISH, SIZE, PX, RADII, CELL }) => {
  const s = { ...lab.look('oil-and-water').settings, rotationSpeed: 0, plateCurve: 0, oilBodies: 0, bubbleGlow: 0, bubbleTint: 0 };
  const dt = s.globalSpeed * 0.2, over = { thinGap: 1, dt, advection: s.advection, plateCurve: 0, depthDrag: s.depthDrag, platePressure: 0, oilTension: s.oilTension, oilBodies: 0, filmHold: s.filmHold, diff: 0 };
  const at = [[-35, -35], [35, -35], [-35, 35], [35, 35]], A = [0.1, 0.4, 1.2], B = [1.2, 0.35, 0.1];
  await lab.create(N, N);
  const solver = lab.solver();
  /** The four bubbles' pictures over a plate that is B from `edge(R)` mm right of each one's middle on. */
  const pictures = async (edge) => {
    // The plate before left its bubbles standing: take them off before anything is laid.
    solver.setBubbles(new Float32Array(4), 0, new Float32Array(4));
    await lab.step(1, over, true, false);
    solver.clear();
    const dye = new Array(N * N * 4).fill(0), SUB = 4;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      if (Math.hypot((i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5) > 0.46) continue;
      const k = 4 * (i + j * N), y = ((j + 0.5) / N - 0.5) * DISH;
      let b = 0;
      for (let u = 0; u < SUB; u++) {
        const x = ((i + (u + 0.5) / SUB) / N - 0.5) * DISH, q = (x > 0 ? 1 : 0) + (y > 0 ? 2 : 0);
        if (x - at[q][0] > edge(RADII[q])) b += 1 / SUB;
      }
      for (let c = 0; c < 3; c++) dye[k + c] = 0.6 * (A[c] * (1 - b) + B[c] * b);
      dye[k + 3] = 0.6;
    }
    lab.addDye(dye); lab.flush(dt); await lab.step(2, over, true);
    for (let g = 1; g <= 4; g++) {
      solver.setBubbles(new Float32Array(at.flatMap(([x, y], q) => [0.5 + x / DISH, 0.5 + y / DISH, RADII[q] / DISH * g / 4, 1])), at.length, new Float32Array(at.flatMap(() => [0, 0, 1.3, 0.5])));
      await lab.step(1, { ...over, bubbleClear: 1 });
    }
    const p = [];
    for (const [x, y] of at) p.push(new Uint8ClampedArray(await lab.render(SIZE, s, { zoom: PX * DISH / SIZE / 1.5, macroAmount: 0, view: true, cx: 0.5 + x / DISH, cy: 0.5 + y / DISH, bubbles: 0.51 })));
    return p;
  };
  const allA = await pictures(() => Infinity), allB = await pictures(() => -Infinity);
  /** B's share, and the levels between A and B it is read with, over the pixels `from` to `to` px from bubble q's middle within 20 degrees of `way` (1 right, -1 left). */
  const share = (p, q, from, to, way = 1) => {
    let up = 0, down = 0, n = 0;
    for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
      const x = (i + 0.5 - SIZE / 2) * way, y = j + 0.5 - SIZE / 2, r = Math.hypot(x, y);
      if (r < from || r > to || x < r * Math.cos(Math.PI / 9)) continue;
      const k = 4 * (i + j * SIZE); n++;
      for (let c = 0; c < 3; c++) { const g = allB[q][k + c] - allA[q][k + c]; up += (p[q][k + c] - allA[q][k + c]) * g; down += g * g; }
    }
    return [up / Math.max(down, 1e-9), Math.sqrt(down / Math.max(n, 1))];
  };
  const row = async (edge) => {
    const p = await pictures(edge);
    return RADII.map((R, q) => {
      // The rim without its last pixel, which is half the liquid outside.
      const rim = share(p, q, 0.75 * R * PX, R * PX - 1), back = share(p, q, 0.75 * R * PX, R * PX - 1, -1);
      return { R, rim: rim[0], levels: rim[1], back: back[0], air: share(p, q, 0, 0.3 * R * PX)[1], touching: share(p, q, R * PX + 1, (R + 0.4) * PX)[0], past: share(p, q, (R + 3.4) * PX, (R + 3.7) * PX)[0] };
    });
  };
  return { middle: await row(() => 0), one: await row((R) => R + CELL), two: await row((R) => R + 2 * CELL) };
}, { N, DISH, SIZE, PX, RADII, CELL });

const said = (row, key) => row.map((b) => `${b.R} mm ${b[key].toFixed(2)}`).join(', ');
const most = (row, key) => Math.max(...row.map((b) => b[key])), least = (row, key) => Math.min(...row.map((b) => b[key]));

for (const id of owed) if (id !== 'near') check(`--owed=${id} is a line of this check`, false, 'known: near');
let opened = null;
try {
  opened = await openLab({ tag: 'bubblerimdye' });
  const r = await read(opened.page);
  const near = [r.one, r.two], levels = Math.min(...[r.middle, ...near].map((l) => least(l, 'levels')));
  const staged = levels >= LEAST_LEVELS && near.every((l) => most(l, 'touching') <= TOUCHING) && least(r.one, 'past') > 0.7 && least(r.two, 'past') > 0.25
    && near.every((l) => most(l.slice(1), 'air') <= EMPTY);
  check('the liquid that touches each rim is its own colour, and the other one starts close by', staged,
    `touching ${near.map((l) => most(l, 'touching').toFixed(2)).join(' and ')} of the other at most ≤ ${TOUCHING}, 3.4 mm out ${near.map((l) => least(l, 'past').toFixed(2)).join(' and ')} at least > 0.7 and 0.25; the two rims ${levels.toFixed(0)} levels apart ≥ ${LEAST_LEVELS}, the middles of the three wide ones ${Math.max(...near.map((l) => most(l.slice(1), 'air'))).toFixed(1)} ≤ ${EMPTY}`);
  check('a bubble between two colours rims each side in its own', least(r.middle, 'rim') >= 1 - OWN && most(r.middle, 'back') <= OWN,
    `the other's share on its side ${said(r.middle, 'rim')} ≥ ${1 - OWN}, on this side ${said(r.middle, 'back')} ≤ ${OWN}`);
  owedCheck('near', 'a rim is the colour of the liquid touching it, another starting one cell away (38h-16cm)', staged && most(r.one, 'rim') <= OWN,
    staged && least(r.one, 'rim') > 0.5 && most(r.one, 'rim') > 0.8 && most(r.one, 'rim') < 1.1 && most(r.one, 'back') <= OWN, `the other's share ${said(r.one, 'rim')} ≤ ${OWN}`);
  owedCheck('near', 'and another starting two cells away', staged && most(r.two, 'rim') <= OWN,
    staged && least(r.two.slice(0, 3), 'rim') > 0.3 && most(r.two, 'rim') > 0.7 && most(r.two, 'rim') < 1.1 && most(r.two, 'back') <= OWN, `the other's share ${said(r.two, 'rim')} ≤ ${OWN}`);
} catch (e) {
  check('the lab ran', false, String(e?.message ?? e).slice(0, 300));
} finally {
  if (opened) await opened.close();
}
/** How many lines a whole run prints. A run that stops half way is not a pass. */
const ALL = 4;
const failed = checks.some((c) => !c.ok) || checks.length + waiting !== ALL;
if (checks.length + waiting !== ALL) console.log(`  FAIL ${checks.length + waiting} lines of ${ALL}`);
console.log(failed ? '\nbubblerimdye: FAILED' : `\nbubblerimdye: all ${ALL - waiting} hold${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
