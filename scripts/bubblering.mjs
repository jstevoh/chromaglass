/**
 * The film a wide bubble leaves counts every bit of the liquid round it by how much of
 * the rim it takes up, a thin thread or a narrow clear gap included (PLAN 38h-16cf).
 *
 *   npm run bubblering
 *
 * A bubble pressed on both glasses leaves a film of the liquid that stood round it
 * (Bubble Tint). Its color at a point is Poisson's integral of the dye on a ring round
 * the bubble (npm run bubblethrough says why), and the plate took that ring at twelve
 * points, turned by a number of the bubble's own. Twelve points cannot see how wide
 * a thing is. A thread of blue a millimeter and a half across, on the ring of a 10 mm
 * bubble, is a sixty-sixth of the way round: missed by all twelve it left no trace, and
 * hit by one it counted for a twelfth, five times too much, and tinted a whole side of
 * the bubble. As the thread drifted past, the film switched between the two.
 *
 * So: a wash of one dye with one thin thing across the ring of each bubble, a thread of
 * another dye on some and a gap of clear water in the wash on the others, at angles
 * that step past the places the twelve points stood, 30 degrees apart. The film is read out of the picture
 * near the thread, across from it and in the middle, and held to the integral of the
 * ring, read out of the same picture 96 sectors round. The integral is done here in
 * JavaScript from the picture, so nothing the plate computes stands on both sides.
 */
import { openLab } from './lab.mjs';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const DISH = 200;
const TINT = 0.7;
/** The film Bubble Tint asks for at that, as a share of the gap (bubbletint holds it). */
const FILM = 0.42;
/** Where the film reads its ring: one and a half radii and 0.8 mm. */
const RING = { share: 1.5, mm: 0.8 };
const ANGLES = 96;
/** How wide the thread and the gap are, mm: two cells of the grid this draws on. */
const WIDE_MM = 1.5;
/** The angles they lie at, degrees, each on one bubble in three: over the 30 between two of the twelve points, so that some lie under one and some between. */
const AT = [0, 5, 10, 15, 20, 25];
/** How far the film may miss the integral, in natural-log density of the liquid beside it: bubblethrough's own bar. */
const OFF = 0.03;
/** Four bubbles to a dish, near enough the middle to be in one picture: a thread by one of each size, a gap by the other. */
const SPOTS = [{ mm: 10, u: 0.37, v: 0.37, thread: true }, { mm: 10, u: 0.63, v: 0.63, thread: false }, { mm: 5, u: 0.63, v: 0.37, thread: true }, { mm: 5, u: 0.37, v: 0.63, thread: false }];

const { page, close } = await openLab();
const read = await page.evaluate(async ({ SPOTS, AT, TINT, DISH, RING, ANGLES, WIDE_MM }) => {
  const SIZE = 576, ZOOM = 1.3, N = 256;
  const pxPerMm = (SIZE * ZOOM * 1.5) / DISH;
  const lin = (v) => Math.max((v / 255) ** 2.2, 1e-4);
  const shot = async (tint) => new Uint8ClampedArray(await lab.render(SIZE,
    { lampGround: 1, saturationBoost: 1, bubbleGlow: 0, bubbleTint: tint },
    { zoom: ZOOM, macroAmount: 0, view: true, cx: 0.5, cy: 0.5, bubbles: 0.8, keepPlate: true }));
  // The lamp alone: it is not even over the dish, and the ring is read some way from the film.
  await lab.create(N, N);
  await lab.step(1);
  const lamp = await shot(0);
  const out = [];
  for (let turn = 0; turn < 3; turn++) {
    await lab.create(N, N);
    const bubbles = SPOTS.map((s, k) => ({ ...s, phase: 0.4 + 0.8 * ((turn * 3 + k) % 8), at: ((AT[(2 * turn + (k & 1)) % AT.length] + 90 * k) * Math.PI) / 180 }));
    const cells = new Array(N * N * 4).fill(0);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N, v = (j + 0.5) / N;
      const b = bubbles.find((q) => (u < 0.5) === (q.u < 0.5) && (v < 0.5) === (q.v < 0.5));
      const x = (u - b.u) * DISH, y = (v - b.v) * DISH;
      const along = x * Math.cos(b.at) + y * Math.sin(b.at), across = y * Math.cos(b.at) - x * Math.sin(b.at);
      const share = along > 0 ? Math.min(1, Math.max(0, (WIDE_MM / 2 - Math.abs(across)) / (DISH / N) + 0.5)) : 0;
      const wash = [1.0, 0.3, 0.4], other = b.thread ? [2.2, 0.6, 3.0] : [0, 0, 0];
      for (let c = 0; c < 3; c++) cells[4 * (i + j * N) + c] = 0.3 * (wash[c] * (1 - share) + other[c] * share);
      cells[4 * (i + j * N) + 3] = 0.3 * (b.thread ? 1 : 1 - share);
    }
    lab.addDye(cells);
    lab.flush();
    await lab.step(1);
    lab.solver().setBubbles(new Float32Array(bubbles.flatMap((b) => [b.u, b.v, b.mm / DISH, 1])), bubbles.length,
      new Float32Array(bubbles.flatMap((b) => [0, 0, b.phase, 0])));
    await lab.step(2, { bubbleClear: 1 });
    const off = await shot(0), on = await shot(TINT);
    for (const b of bubbles) {
      const ringR = b.mm * RING.share + RING.mm;
      const ring = Array.from({ length: ANGLES }, () => [0, 0, 0, 0]);
      const film = [0, 1, 2].map(() => ({ log: [0, 0, 0], points: [] }));
      for (let py = 0; py < SIZE; py++) for (let px = 0; px < SIZE; px++) {
        // The picture counts y downward and the plate's v runs up.
        const x = (px + 0.5 - SIZE / 2) / pxPerMm - (b.u - 0.5) * DISH, y = -(py + 0.5 - SIZE / 2) / pxPerMm - (b.v - 0.5) * DISH;
        const r = Math.hypot(x, y), i = 4 * (py * SIZE + px);
        if (Math.abs(r - ringR) < 0.25) {
          const s = ring[Math.floor(((Math.atan2(y, x) / (2 * Math.PI) + 1) % 1) * ANGLES)];
          for (let c = 0; c < 3; c++) s[c] += Math.log(lin(on[i + c]) / lin(lamp[i + c]));
          s[3] += 1;
        }
        // Near the thread, in the middle, and across from it.
        [0.65, 0, -0.65].forEach((f, k) => {
          if (Math.hypot(x - f * b.mm * Math.cos(b.at), y - f * b.mm * Math.sin(b.at)) > 0.1 * b.mm) return;
          for (let c = 0; c < 3; c++) film[k].log[c] += Math.log(lin(on[i + c]) / lin(off[i + c]));
          film[k].points.push([x, y]);
        });
      }
      out.push({ mm: b.mm, thread: b.thread, at: b.at, ring: ring.map((s) => s.slice(0, 3).map((v) => v / s[3])),
        film: film.map((f) => ({ log: f.log.map((v) => v / f.points.length), points: f.points })) });
    }
  }
  return out;
}, { SPOTS, AT, TINT, DISH, RING, ANGLES, WIDE_MM });
await close();

/** What the ring asks of the film at a spot, and what the film is there, as natural-log density of a whole gap. */
const spots = read.map((b) => b.film.map((f) => [0, 1, 2].map((c) => {
  let sum = 0;
  for (const [x, y] of f.points) {
    const q = Math.hypot(x, y) / (b.mm * RING.share + RING.mm), at = Math.atan2(y, x);
    b.ring.forEach((l, k) => {
      const a = ((k + 0.5) / ANGLES) * 2 * Math.PI;
      sum += l[c] * (1 - q * q) / (1 - 2 * q * Math.cos(at - a) + q * q) / ANGLES;
    });
  }
  return { got: -f.log[c] / FILM, want: -sum / f.points.length };
})));
const PLACES = ['by it', 'in the middle', 'across from it'], DYES = ['red', 'green', 'blue'];
const n3 = (v) => v.toFixed(3);
for (const thread of [true, false]) for (const mm of [10, 5]) {
  const what = thread ? 'a thread of another dye' : 'a clear gap';
  const mine = read.map((b, i) => ({ b, at: spots[i] })).filter(({ b }) => b.mm === mm && b.thread === thread);
  /*
    First that the thing is there to be missed: the ring asks for more change
    from one side of the bubble to the other than the bar lets the film be off
    by. In the dye the thing changes most: blue for the thread, red for the gap.
  */
  const dye = thread ? 2 : 0;
  const asked = Math.min(...mine.map(({ at }) => Math.abs(at[0][dye].want - at[2][dye].want)));
  check(`${mm} mm bubble, ${what} ${WIDE_MM} mm wide: the ring asks a difference across the film`, asked > OFF,
    `${n3(asked)} in ${DYES[dye]} at the least of ${mine.length} angles (needs > ${OFF})`);
  let worst = { off: -1 };
  for (const { b, at } of mine) at.forEach((dyes, k) => dyes.forEach(({ got, want }, c) => {
    // A not-a-number is as wrong as a film can be, and no comparison below would say so.
    const off = Number.isFinite(got - want) ? Math.abs(got - want) : Infinity;
    if (off > worst.off) worst = { off, got, want, where: `${PLACES[k]}, ${DYES[c]}, ${Math.round((b.at * 180) / Math.PI)} degrees` };
  }));
  check(`${mm} mm bubble, ${what} ${WIDE_MM} mm wide: the film is what the ring asks, wherever it lies`, worst.off < OFF,
    `at worst ${n3(worst.got)} where the ring asks ${n3(worst.want)} (${worst.where}), ${n3(worst.off)} off (bar ${OFF})`);
}

console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
