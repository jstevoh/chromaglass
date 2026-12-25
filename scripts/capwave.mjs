#!/usr/bin/env node
/**
 * An oil drop's edge waves die away at Classic's tension at the 1024² grid's
 * stiffness (S 241)
 * (PLAN 47p-7c-2w-d-3g): the spread along the edge that holds the oil's
 * capillary step (wgsl/fluid/capFace.ts, capSpreadFor) is as wide on a
 * slanted edge as on a level one.
 *
 *   npm run capwave
 *
 * What was there. The pull at each cell is spread along the edge by a
 * Gaussian of the width the step needs for its stiffness, S = MσΔt in cells³
 * a step: 30 on 512² at sixty a second, and as the grid's cube, 241 on
 * 1024² (S goes as N³). The spread was taken as two passes, along x and then
 * along y, each among the cells of one kind only, and the cells beside a
 * slanted band (no edge of their own) were skipped by the pass along y, so
 * on a slanted edge the spread was cut to the few cells of band in each
 * column. The Dawn plate's 1024² row (13-native-6a-2c) found Classic's
 * fastest carry face at 50 to 70 cells a step, flipping sign; one round
 * drop with nothing else on the plate does the same at S 241 (on Dawn:
 * waves about nine cells long, at multiples of four round the drop, one for
 * each slant of the grid, grew three to four times a step from noise, and
 * the fastest face went from 0.3 to 12 cells a step in eight steps), while
 * at S 30 the cut cost little.
 *
 * The law. Between two glasses an edge's wave of n round a drop of radius R
 * relaxes at λ = S·n(n² − 1)/R³ a step (Hele-Shaw, the pair's reduced
 * mobility in S: capFaces), and a real edge's short waves are gone within
 * the frame. The check runs the 1024² stiffness on the 512² grid, an eighth
 * of the cost: S goes as N³ and as the step's seconds, so 512² at 8/60 s a
 * step is S 241.39, the same as 1024² at sixty a second (measured on Dawn:
 * capFaces' S). Only the capillary step reads those seconds whole (other
 * passes hold the step to 0.1 s; nothing else on this plate moves). At
 * Classic's tension (Oil Tension 0.9, the lab's gap) a drop of R 120 laid
 * with a wave of 16 round, two cells high, must lose the wave (λ 0.57 a
 * step: under a tenth of it left after eight steps, the bar a quarter), no
 * other wave may grow past a tenth of a cell, and the fastest carry face must stay
 * under two cells a step in every step: the wave's own flow is a few tenths.
 * On Dawn the fix read the fastest face 0.34 falling to 0.05, the wave
 * 0.68 → 0.011 and no other wave past 0.05; the cut read 0.38 growing to
 * 10.5 a step, with waves of 14 and 18 round at 1.5 cells.
 *
 * That bar was half a cell, and hid a smaller fault: the Gaussian read out
 * to 2.5 widths lets a little of the short waves through, and 96 teeth round
 * this drop stood 0.22 of a cell high by the last step. Read as far as the
 * leak asks (capFace.ts, CAP_ENDS, PLAN 53-16s) the tallest is 0.02 (Dawn).
 * No run here puts 2.5 widths back, which would be a third lab and ten more
 * minutes: capbound's 5e holds that leak in node, and the control below still
 * has to break the half-cell bar it was written for.
 *
 * The control: the spread cut as it was (the pass along y reading only
 * cells of the cell's own kind) must fail on the same drop, so the check
 * sees the fault it guards. A lone drop's edge is all of the wide law; the
 * slowed law (threads and films) is summed along y by the same alongY, so
 * this drop covers the function both laws share but not the slow field's
 * own binding. The S is not read back from the GPU (passes.ts may not
 * grow): the control failing and the laid wave's rate (λ 0.57 only at
 * S near 241) are what say the stiffness arrived.
 *
 * About twenty minutes on software WebGPU (two labs of 24 steps at 512²),
 * seconds on Metal.
 */
import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const N = 512, R = 120, WAVE = 16, HIGH = 2, STEPS = 24;
// 8/60 s a step: S 241, the 1024² grid's stiffness at sixty a second (see above).
const T = { thinGap: 1, gapThickness: 0.45, gapSpring: 0, oilTension: 0.9, oilBodies: 0, diff: 0, magnetSeconds: 8 / 60 };

const cut = {
  name: 'capwave-cut', setup(b) {
    // The spread along y as it was before 2w-d-3g: only the cells of this cell's own kind.
    b.onLoad({ filter: /wgsl[\\/]fluid[\\/]capFace\.ts$/ }, (a) => {
      const src = readFileSync(a.path, 'utf8');
      const at = 'sum += exp(-0.5 * f32(j * j) / (s * s)) * c.xyz;';
      if (src.split(at).length !== 2) throw new Error('capwave control: the spread along y is not where the control expects it');
      // And the share of a step an edge answers by (stepGain, PLAN 53-16r) put out with it. The share is worked out for what
      // a step can hold, so at this check's long step it holds the cut spread too: the edge stays whole and the control
      // stops showing what the spread is for (measured on Metal: 7/7 before the share, 6/7 with it, this line the one lost).
      const share = 'let gain = stepGain(slowed, film.y / max(A.a.x, 1e-12));';
      if (src.split(share).length !== 2) throw new Error('capwave control: the edge\'s share of a step is not where the control expects it');
      return { contents: src.replace(share, 'let gain = 1.0;').replace(at, 'sum += select(0.0, exp(-0.5 * f32(j * j) / (s * s)), abs(c.w - kind) < 0.01) * c.xyz;'), loader: 'ts' };
    });
  },
};

async function run(opts) {
  const { page, close } = await openLab(opts);
  const errors = [];
  page.on('console', (q) => { if (/gpu error|device lost|validation/i.test(q.text())) errors.push(q.text().slice(0, 200)); });
  try {
    const r = await page.evaluate(async ({ N, R, WAVE, HIGH, STEPS, T }) => {
      await lab.create(N, N);
      await lab.step(1, T);
      lab.solver().layOil(() => 0);
      lab.solver().layOil((x, y, n) => {
        const dx = (x - 0.5) * n, dy = (y - 0.5) * n;
        const r = R + HIGH * Math.cos(WAVE * Math.atan2(dy, dx));
        return Math.max(0, Math.min(1, 0.5 + (r - Math.hypot(dx, dy)) / 2));
      });
      // The edge's radius on 720 rays (where the oil crosses a half), and each wave's height round it.
      const read = async () => {
        const mx = await lab.chemistry('mix'), n = mx.n, d = mx.data;
        const at = (x, y) => {
          const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, g = (a, b) => d[(a + b * n) * 4];
          return (g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy;
        };
        const J = 720, rad = [];
        for (let q = 0; q < J; q++) {
          const th = 2 * Math.PI * q / J, c = Math.cos(th), s = Math.sin(th);
          let prev = at(n / 2 + 0.5 * R * c, n / 2 + 0.5 * R * s), found = NaN;
          for (let t = 0.5 * R + 0.25; t < 1.5 * R; t += 0.25) {
            const v = at(n / 2 + t * c, n / 2 + t * s);
            if (prev >= 0.5 && v < 0.5) { found = t - 0.25 + 0.25 * (prev - 0.5) / (prev - v); break; }
            prev = v;
          }
          rad.push(found);
        }
        const height = (m) => {
          let a = 0, b = 0, k = 0;
          rad.forEach((r, q) => { if (Number.isFinite(r)) { const th = 2 * Math.PI * q / J; a += r * Math.cos(m * th); b += r * Math.sin(m * th); k++; } });
          return k ? 2 * Math.hypot(a, b) / k : NaN;
        };
        let other = 0, otherAt = 0;
        for (let m = 2; m <= 360; m++) if (m !== WAVE) { const h = height(m); if (h > other) { other = h; otherAt = m; } }
        return { wave: height(WAVE), other, otherAt, lost: rad.filter((r) => !Number.isFinite(r)).length };
      };
      const reads = [{ ...(await read()), fastest: 0 }];
      for (let s = 1; s <= STEPS; s++) {
        await lab.step(1, T);
        const c = await lab.carry();
        // A carry that never measured (null off a thin gap) must not read as a control that failed.
        if (!c || !Number.isFinite(c.courant)) throw new Error(`capwave: no carry reading at step ${s}`);
        reads.push({ ...(await read()), fastest: c.courant });
      }
      return reads;
    }, { N, R, WAVE, HIGH, STEPS, T });
    return { reads: r, errors };
  } finally {
    await close();
  }
}

const now = await run({});
const was = await run({ plugins: [cut], tag: 'capwave-cut' });
const show = (r) => r.reads.filter((_, i) => i % 4 === 0 || i === r.reads.length - 1)
  .map((x, i) => `${x.wave.toFixed(2)}/${x.other.toFixed(2)}@${x.otherAt}/${x.fastest.toFixed(2)}`).join(' ');
console.log(`   reads every 4 steps, the laid wave / the tallest other wave @ how many round / the fastest face (cells a step):`);
console.log(`   now: ${show(now)}`);
console.log(`   cut: ${show(was)}`);
const summary = (r) => ({
  wave8: r.reads[8].wave / r.reads[0].wave,
  waveMost: Math.max(...r.reads.slice(8).map((x) => x.wave)),
  other: Math.max(...r.reads.map((x) => x.other)),
  fastest: Math.max(...r.reads.slice(1).map((x) => x.fastest)),
  lost: Math.max(...r.reads.map((x) => x.lost)),
});
const a = summary(now), b = summary(was);
check(`the wave was laid: ${HIGH} cells high at the first read, in both runs (else 1 compares noise with noise)`,
  [now, was].every((r) => Math.abs(r.reads[0].wave - HIGH) < 0.2 * HIGH), `${now.reads[0].wave.toFixed(2)} and ${was.reads[0].wave.toFixed(2)} cells`);
check('no GPU pass failed validation (a pull that never ran would read as an edge that holds still)', now.errors.length + was.errors.length === 0,
  [...now.errors, ...was.errors].slice(0, 2).join(' | '));
check('the edge was read all round on every step (no ray lost the drop)', a.lost === 0 && b.lost === 0, `${a.lost} and ${b.lost} rays lost`);
check(`1. the laid wave (${WAVE} round, ${HIGH} cells high, R ${R}, S 241) dies away: under a quarter of it after eight steps, and it does not come back past a quarter cell`,
  a.wave8 < 0.25 && a.waveMost < 0.25, `${a.wave8.toFixed(3)} of it after eight steps, at most ${a.waveMost.toFixed(2)} cells after`);
check('2. no other wave grows past a tenth of a cell in 24 steps', a.other < 0.1, `the tallest ${a.other.toFixed(2)} cells`);
check('3. the fastest carry face stays under two cells a step in every step', a.fastest < 2, `${a.fastest.toFixed(2)} cells a step at most`);
check('4. the control: with the spread cut on slanted edges as before 2w-d-3g, 2 or 3 fails on the same drop',
  !(b.other < 0.5) || !(b.fastest < 2), `the tallest other wave ${b.other.toFixed(2)} cells, the fastest face ${b.fastest.toFixed(2)} cells a step`);
if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall ok');
