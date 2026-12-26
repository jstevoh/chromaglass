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
 * And the ways it could pass while measuring nothing: that there are edges to
 * read, that the ready plate moves, and that in the held run something really
 * was waiting (Film Hold's drain and the colour's spreading still do), since
 * a `behind` that held nothing would make both runs the same plate.
 *
 * That the kernels are asked for before the first step in the app, and not
 * built on the frame, is `npm run openingtime -- --bar`'s to say; this one
 * says what the plate does.
 */
import { openLab } from './lab.mjs';

const N = 256, DONE = 24, LAST = 30;
const checks = [];
const check = (name, ok, detail) => {
  checks.push({ name, ok: !!ok });
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${name}${detail ? `\n         ${detail}` : ''}`);
};

async function run(held) {
  const { page, close } = await openLab({ tag: 'opensmooth' });
  const errors = [];
  page.on('console', (q) => { if (/gpu error|device lost|validation/i.test(q.text())) errors.push(q.text().slice(0, 200)); });
  const read = await page.evaluate(async ({ N, held, DONE, LAST }) => {
    await lab.create(N, N);
    const { settings: s, dyes } = lab.look('classic');
    const over = { thinGap: 1, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag, platePressure: s.platePressure,
      oilTension: s.oilTension, oilBodies: s.oilBodies, filmHold: s.filmHold, diff: s.diffusionRate };
    const solver = lab.solver();
    for (const b of lab.classicDiscs(11, dyes.length, N)) solver.addMix(b.x, b.y, b.r, { oil: b.oil });
    lab.behind(held);
    const speed = {}, cells = {};
    let waiting = 0;
    for (let k = 0; k < LAST; k++) {
      if (k === DONE) {
        waiting = [...solver.pipelines.waits].filter((name) => !solver.pipelines.compute.get(name)?.size).length;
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
    return { speed, cells, waiting };
  }, { N, held, DONE, LAST });
  await close();
  return { ...read, errors };
}

const held = await run(true), ready = await run(false);
const told = (r, from, to) => Object.entries(r.speed).filter(([k]) => k >= from && k < to).map(([k, v]) => `${k}: ${v.toFixed(4)}`).join('  ');
console.log(`\nspeed at the oil's edges, cells a step, by step`);
for (const [name, r] of [['held', held], ['ready', ready]]) console.log(`  ${name.padEnd(6)} ${told(r, 0, LAST)}`);
console.log('');

const top = (r, from, to) => Math.max(...Object.entries(r.speed).filter(([k]) => k >= from && k < to).map(([, v]) => v));
check('0. the plate has oil edges to read, the ready one moves, and in the held run some parts really were waiting',
  Math.min(...Object.values(held.cells), ...Object.values(ready.cells)) > 1000 && ready.speed[0] > 0.02 && held.waiting > 0,
  `${held.cells[0]} edge cells; ready ${ready.speed[0].toFixed(4)} at its first step; ${held.waiting} kernels waited for`);
check('   and no GPU pass failed validation', held.errors.length + ready.errors.length === 0, [...held.errors, ...ready.errors].slice(0, 2).join(' | '));
check('1. with the rest still building behind the show, the drops move in the first step at half the ready plate\'s speed or more',
  held.speed[0] >= 0.5 * ready.speed[0], `${held.speed[0].toFixed(4)} against ${ready.speed[0].toFixed(4)}`);
const before = top(held, DONE - 4, DONE), after = top(held, DONE, LAST);
check('2. and nothing that arrives later sets them all off: the fastest step after it is at most 1.3 times the fastest just before',
  before > 0 && after <= 1.3 * before, `${before.toFixed(4)} → ${after.toFixed(4)}`);

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
