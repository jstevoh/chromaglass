/*
  The busy bubble field, for `npm run eargc` (PLAN 46j-4). eargc.mjs is past
  eighty kilobytes, so the field lives here, beside it, and the line itself (its
  bar and its controls) stays in eargc.mjs with the other 46j lines.

  Why a second field at all. eargc's first bubbles line steps twelve bubbles
  set far apart in a rigid swirl: no two touch, nothing drains, nothing merges,
  and a rigid rotation strains nothing, so the step's merge and crowding phases
  each run their pair loop and find no work. 46j-4 (#1713) cut the garbage in
  exactly the parts that line never reaches: the drainage table that times how
  long two touching bubbles have pressed their film (a Map of contact times
  that boxed every time as a heap number, and a Set of pair keys that boxed
  any key past 2^30, both now a flat typed-array table, `ContactDrain` in
  `src/lib/bubbleStep.ts`), and the liquid sampled under each ring of a pair in
  contact. A step on a show plate has bubbles touching and merging all the
  time, so a field that does is measured too.

  The field: twenty bubbles blown as four clusters of five at r 3 (the spawn
  scatters them up to three cells and gives each its own heavy-tailed size),
  in a swirl about the middle whose rate falls with distance from it (a
  sheared vortex, rather than eargc's rigid one, so the flow strains the
  bubbles as well as carrying them). The clusters press their bubbles together
  and the Stefan–Reynolds drainage runs on every pair in contact until its film
  gives, so pairs merge through the window rather than all at once. The field
  is made from a fixed seed (`makeRng`, not the plate's own stream): the sizes
  and scatter are the same in every window and on every machine, so the
  merges in the window are the same too, and the controls below cannot be
  passed one run and missed the next.

  Measured 2026-12-18 in `npm run eargc` on this seed, steps 240 to 480 (the
  window where the clusters' films first give): 20 bubbles at the start, 4
  merges in the window, 16 left; the step reads 0.3 B a bubble a step on
  #1713's code and 41.7 B on the code just before it (6f07a97^, bubbles.ts
  put back and bubbleStep.ts unused), on the same trajectory (the merges, the
  count and the largest stretch agree to the digit on both).

  A trap found on the way: the reading depends on V8 inlining the step's
  helpers, and the step's motion phase has more `hypot` calls than TurboFan's
  inlining budget takes, so one call is left out and boxes what it returns.
  Which one depends on the trajectory: run alone, this module's field read
  40 B a bubble a step, and the same field laid with `Math.hypot` instead of
  `Math.sqrt` (velocities differing in the last bit) read 1.0. In eargc, after
  the twelve-bubble line has warmed the step on the shared sampler, it reads
  0.3. The bar of 20 B holds #1713's tables; the budget is PLAN 46j-4b.
*/

/*
  The plate's sampler, as speciesPoll's samplePlateVelocity: the field at a
  point read into the caller's pair (or a pair of its own). Both of eargc's
  bubble lines make theirs here, so the step sees one function: measured
  2026-12-18, two samplers written out twice, one per line, made the step's
  call to it polymorphic once both lines had run, and the busy line read
  525 B a bubble a step instead of 40 (the step stopped inlining the sampler
  and boxed what it returned). Two closures made at one place share their
  feedback, and the step inlines either.
*/
export function plateSampler(N, vx, vy) {
  const pair = [0, 0];
  return (bx, by, out) => {
    const idx = Math.max(0, Math.min(N - 1, Math.round(bx))) + Math.max(0, Math.min(N - 1, Math.round(by))) * N;
    const o = out ?? pair;
    o[0] = vx[idx]; o[1] = vy[idx];
    return o;
  };
}

export const BUSY_BUBBLES = 20, BUSY_FROM = 240, BUSY_STEPS = 240;

/**
 * Measures the busy field: returns kbPerFrame's reading over the window
 * (`kb` is for the whole window, as one frame), with the work that was done in
 * it, so the caller can hold the line to its controls.
 */
export async function busyBubbles({ BubbleField, makeRng, N, kbPerFrame, leastOf3 }) {
  // The sheared swirl: angular rate W at the middle falling linearly to zero
  // 200 cells out (past the plate's corners), so neighbouring rings turn at
  // different rates.
  const W = 0.002, FALL = 0.005;
  const vx = new Float32Array(N * N), vy = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = x - N / 2, dy = y - N / 2, w = W * (1 - FALL * Math.sqrt(dx * dx + dy * dy));
    vx[x + y * N] = -w * dy; vy[x + y * N] = w * dx;
  }
  const sample = plateSampler(N, vx, vy);
  const make = () => {
    const fl = new BubbleField(N, makeRng(4, 'eargc'));
    for (let c = 0; c < 4; c++) fl.spawn(66 + (c % 2) * 60, 66 + Math.floor(c / 2) * 60, 3, 5, 3);
    return fl;
  };
  // Counted inside the loop, step by step: `events` is emptied at the start of
  // every step. Plain number reads and writes, so the counting itself makes no
  // garbage in the window it is measured in.
  let merges = 0, stretch2 = 0;
  const go = (fl, n) => {
    for (let i = 0; i < n; i++) {
      fl.step(1 / 60, sample, 0, 0);
      const ev = fl.events;
      for (let k = 0; k < ev.length; k++) if (ev[k].kind === 'merge') merges++;
      const bs = fl.bubbles;
      for (let k = 0; k < bs.length; k++) { const s2 = bs[k].sx * bs[k].sx + bs[k].sy * bs[k].sy; if (s2 > stretch2) stretch2 = s2; }
    }
  };
  // Warmed across merges: forty whole fields through the window and past it,
  // so the merge branch, the drainage table's growth and the crowding pushes
  // are all optimized before the window (cold code boxes its doubles; see the
  // first bubbles line).
  for (let k = 0; k < 40; k++) go(make(), BUSY_FROM + BUSY_STEPS + 60);
  return leastOf3(async () => {
    const field = make();
    go(field, BUSY_FROM);
    const n = field.bubbles.length, ids = field.bubbles.map((q) => q.id), x0 = field.bubbles.map((q) => q.x);
    merges = 0; stretch2 = 0;
    const r = await kbPerFrame([0], () => go(field, BUSY_STEPS));
    // Moved: every bubble that is still its own bubble at the end went more
    // than half a cell across (a merged one is kept as the larger id's partner).
    const kept = field.bubbles.filter((q) => ids.includes(q.id));
    const moved = kept.length > 0 && kept.every((q) => Math.abs(q.x - x0[ids.indexOf(q.id)]) > 0.5);
    return { ...r, n, left: field.bubbles.length, merges, stretch: Math.sqrt(stretch2), moved };
  });
}
