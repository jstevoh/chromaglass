#!/usr/bin/env node
/**
 * Lava Pop's drops move from the first step, and nothing sets them all off at
 * once a moment later (PLAN 53-12d-4i).
 *
 *   npm run opensmooth
 *
 * What was there. A film of the opening on a laptop showed the drops of Lava
 * Pop standing nearly still for the first tenth of a second and then every
 * one of them moving in the same frame (0.051 → 0.365 of the film's motion in
 * one frame). The oil's surface tension at its faces (`capCurve`, `capSpread`,
 * `capFace`, wgsl/fluid/capFace.ts) was one of the parts that wait for their
 * kernels behind the show (fluid/behind.ts): the plate opened without it and
 * it came on whole in the step its last kernel was built. On Lava Pop nothing
 * else moves the liquid at the start (no music yet, a slow plate, drops laid
 * at rest), so the plate had no motion at all and then the most it ever has:
 * a drop laid out of round is furthest from round in its first step.
 *
 * What is measured. Lava Pop laid as the app lays it, at 256², and the speed
 * of the liquid under the oil's edges (the cells where the oil's share is
 * between 0.2 and 0.8, which is where the pull acts), root mean square, in
 * cells a step. Two runs of the same plate:
 *
 *   held   the show is still building behind the plate (`lab.behind(true)`,
 *          the state every opening starts in) until step 24, when it is done
 *   ready  every kernel is there from the first step
 *
 * 1. The held plate moves in its first step, at half the ready plate's speed
 *    or more. A plate that opens still and is set off later reads 0 here.
 * 2. Nothing that arrives at step 24 sets the edges off: the fastest of the
 *    six steps from there is no more than 1.3 times the fastest of the four
 *    before. With the pull arriving there the edges went from exactly 0 to
 *    0.10, and `ready` at that age is close to steady (0.047 to 0.048 over the
 *    four before, up to 0.055 over the six after, 1.16 times), so 1.3 leaves
 *    room for the parts that do still wait and none for a start.
 *
 * 3. The same first step at 512², the size the app opens at. There the pull is
 *    laid twice in a first step, once only for the vote on which cells are
 *    faces (`VOTE_S_LEAST`, fluid/passes.ts), and at 256² it is not: a kernel
 *    of that first lay still held back would show here and nowhere above.
 *    Whether the vote itself is right is `npm run edgesteps`'s to say.
 *
 * And the ways it could pass while measuring nothing: that there are edges to
 * read, that the ready plate moves, that in the held run something really was
 * waiting just before step 24 (Film Hold's drain among it, by name) and
 * nothing was in the ready one, and that every kernel waited for, and the
 * three of the pull, had been built by the last step. Without that last one a
 * `behind` that never let go, or a kernel that failed to build (which is
 * counted and left out of the step, with nothing on the console), would make
 * line 2 the reading of a plate nothing ever arrived on.
 *
 * That the kernels are asked for before the first step in the app, and not
 * built on the frame, is `npm run openingtime -- --bar`'s to say; this one
 * says what the plate does.
 */
import { openLab } from './lab.mjs';

const N = 256, DONE = 24, LAST = 30, WIDE = 512, WIDE_LAST = 3;
// By the names the pipelines are kept under: the kernel and the format it writes.
const PULL = ['capCurve', 'capSpread', 'capFace'].map((name) => `${name}:rgba32float`), DRAIN = 'filmDrainStep:r32float';
/*
  Film Hold's four kernels are waited for as one part (`FILM_BUILDS`), and this
  plate runs three of them: `mixFilm` is the push at the cells, for the old
  plate and one sealed lying down, where a plate in a thin gap has that push at
  the oil's faces, inside `capCurve`. The lab builds a kernel when it is first
  run, so on this plate this one is named and never built, held or ready.
*/
const NOT_HERE = 'mixFilm:rgba16float';
const checks = [];
const check = (name, ok, detail) => {
  checks.push({ name, ok: !!ok });
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${name}${detail ? `\n         ${detail}` : ''}`);
};

async function run(held, N, LAST) {
  const { page, close } = await openLab({ tag: 'opensmooth' });
  const errors = [];
  page.on('console', (q) => { if (/gpu error|device lost|validation/i.test(q.text())) errors.push(q.text().slice(0, 200)); });
  const read = await page.evaluate(async ({ N, held, DONE, LAST, PULL, NOT_HERE }) => {
    await lab.create(N, N);
    const { settings: s, dyes } = lab.look('classic');
    const over = { thinGap: 1, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag, platePressure: s.platePressure,
      oilTension: s.oilTension, oilBodies: s.oilBodies, filmHold: s.filmHold, diff: s.diffusionRate };
    const solver = lab.solver();
    for (const b of lab.classicDiscs(11, dyes.length, N)) solver.addMix(b.x, b.y, b.r, { oil: b.oil });
    lab.behind(held);
    const speed = {}, cells = {};
    const unbuilt = (names) => names.filter((name) => name !== NOT_HERE && !solver.pipelines.compute.get(name)?.size);
    let waiting = [];
    for (let k = 0; k < LAST; k++) {
      if (k === DONE) {
        waiting = unbuilt([...solver.pipelines.waits]);
        lab.behind(false);
      }
      await lab.step(1, over, k === 0);
      if (k > 2 && k < DONE - 4) continue;
      const mix = await solver.readField('mix', 'gpu'), field = await lab.field('vel');
      const vel = field.data ?? field, vn = Math.round(Math.sqrt(vel.length / 4)), wide = vel.length / (vn * vn);
      let sum = 0, n = 0;
      for (let q = 0; q < N * N; q++) {
        if (mix[q * 4] < 0.2 || mix[q * 4] > 0.8) continue;
        const x = q % N, y = (q - x) / N;
        const at = (Math.floor(x * vn / N) + Math.floor(y * vn / N) * vn) * wide;
        sum += vel[at] ** 2 + vel[at + 1] ** 2;
        n++;
      }
      speed[k] = Math.sqrt(sum / n) * lab.stepDisplacement(N) * N;
      cells[k] = n;
    }
    return { speed, cells, waiting, never: unbuilt([...waiting, ...PULL]) };
  }, { N, held, DONE, LAST, PULL, NOT_HERE });
  await close();
  return { ...read, errors };
}

const held = await run(true, N, LAST), ready = await run(false, N, LAST);
const heldWide = await run(true, WIDE, WIDE_LAST), readyWide = await run(false, WIDE, WIDE_LAST);
const told = (r, from, to) => Object.entries(r.speed).filter(([k]) => k >= from && k < to).map(([k, v]) => `${k}: ${v.toFixed(4)}`).join('  ');
console.log(`\nspeed at the oil's edges, cells a step, by step`);
for (const [name, r] of [['held', held], ['ready', ready], [`held, ${WIDE}²`, heldWide], [`ready, ${WIDE}²`, readyWide]]) console.log(`  ${name.padEnd(12)} ${told(r, 0, LAST)}`);
console.log('');

const top = (r, from, to) => Math.max(...Object.entries(r.speed).filter(([k]) => k >= from && k < to).map(([, v]) => v));
const all = [held, ready, heldWide, readyWide];
check('0. the plate has oil edges to read and the ready one moves, at both sizes',
  Math.min(...all.flatMap((r) => Object.values(r.cells))) > 1000 && ready.speed[0] > 0.02 && readyWide.speed[0] > 0.02,
  `${held.cells[0]} edge cells at ${N}², ${heldWide.cells[0]} at ${WIDE}²; ready ${ready.speed[0].toFixed(4)} and ${readyWide.speed[0].toFixed(4)} at its first step`);
check('   in the held run Film Hold\'s drain and others were waiting just before the end of the build, and the ready run had every kernel',
  held.waiting.includes(DRAIN) && ready.waiting.length === 0,
  `held ${held.waiting.length} (${held.waiting.join(', ')}); ready ${ready.waiting.length}`);
check('   every kernel waited for was built by the last step, and the oil\'s pull was in every run',
  all.every((r) => r.never.length === 0), all.flatMap((r) => r.never).join(', '));
check('   and the GPU reported no error', all.every((r) => r.errors.length === 0), all.flatMap((r) => r.errors).slice(0, 2).join(' | '));
check('1. with the rest still building behind the show, the drops move in the first step at half the ready plate\'s speed or more',
  held.speed[0] >= 0.5 * ready.speed[0], `${held.speed[0].toFixed(4)} against ${ready.speed[0].toFixed(4)}`);
const before = top(held, DONE - 4, DONE), after = top(held, DONE, LAST);
check('2. and nothing that arrives later sets them all off: the fastest step after it is at most 1.3 times the fastest just before',
  before > 0 && after <= 1.3 * before, `${before.toFixed(4)} → ${after.toFixed(4)}`);
check(`3. and at ${WIDE}², where a first step lays the pull twice, the first step is at half the ready plate's speed or more too`,
  heldWide.speed[0] >= 0.5 * readyWide.speed[0], `${heldWide.speed[0].toFixed(4)} against ${readyWide.speed[0].toFixed(4)}`);

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
