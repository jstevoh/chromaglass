#!/usr/bin/env node
/*
 * capwall: a thin wall of oil keeps its tension (PLAN 38h-16cy).
 *
 * On the 1024² grid Classic tore itself into black and white noise within
 * seconds, with nothing laid on it and no music: the fastest face of its
 * oil's carry went from 2.6 cells a step to 45 in ten steps. The pull along
 * an oil edge is spread along the edge so the step can hold it, and that
 * spread was a plain Gaussian over the grid: it read every edge in its reach,
 * the one across a thin wall too. That edge faces the other way, so when the
 * wall bends its σκ falls by what this edge's rises, the average of the two is
 * nothing, and the wall bends on until it bursts. At 1024² the spread is 6.9
 * cells wide and Classic is full of walls thinner than that; at 512² it is 3.4.
 *
 * So the least scene that did it: one round pocket of water (R 13) cut in one
 * round drop of oil (R 45), its middle set off so that the wall between the two
 * edges is ten cells at its thinnest, on 256² with the oil's tension raised 64
 * times, which is 1024²'s own stiffness at sixty a second (S goes as the grid
 * cubed: S 3.77 times 64 is 241). A real pocket there sits still: both its
 * edges are circles and nothing pushes them.
 *
 *  1  the pocket stays round, and 2 the fastest face falls and stays down.
 *  3  the control puts the plain spread back (every source counts the same,
 *     whichever way it faces) and must burst the wall or race.
 *
 * About a minute on software WebGPU, both runs side by side; seconds on Metal.
 */
import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const N = 256, DROP = 45, POCKET = 13, OFF = [21.4, 4.9], STEPS = 28;
const WALL = DROP - POCKET - Math.hypot(...OFF);
const T = { thinGap: 1, gapThickness: 0.45, gapSpring: 0, oilTension: 0.9, oilBodies: 0, diff: 0, magnetSeconds: 1 / 60 };

// 1024²'s stiffness on 256²: the oil's σ and Film Hold's share of it times 64 at the faces, whose S goes as σ·N³ (Oil
// Tension itself stops at 1).
const stiff = {
  name: 'capwall-stiff', setup(b) {
    b.onLoad({ filter: /gpu[\\/]fluid[\\/]passes\.ts$/ }, (a) => {
      const src = readFileSync(a.path, 'utf8');
      const at = /(protected capFaces\([^\n]*a: number\[\]\): void \{\n)/g;
      if ((src.match(at) ?? []).length !== 1) throw new Error('capwall: capFaces is not where the raised tension expects it');
      return { contents: src.replace(at, '$1    a = [a[0] * 64, a[1], a[2] * 64, a[3]];\n'), loader: 'ts' };
    });
  },
};

const plain = {
  name: 'capwall-plain', setup(b) {
    // Every source counts two, whichever way its edge faces: the spread before 38h-16cy.
    b.onLoad({ filter: /wgsl[\\/]fluid[\\/]capFace\.ts$/ }, (a) => {
      let src = readFileSync(a.path, 'utf8');
      for (const [at, by] of [[/let o = vec4f\([^\n]*\);\n/g, 'let o = vec4f(2.0, 0.0, 0.0, 0.0);\n'], [/let oxy = [^\n]*;\n/g, 'let oxy = 0.0;\n']]) {
        if ((src.match(at) ?? []).length !== 1) throw new Error(`capwall control: ${at} is not in capFace once`);
        src = src.replace(at, by);
      }
      return { contents: src, loader: 'ts' };
    });
  },
};

async function run(opts) {
  const { page, close } = await openLab(opts);
  const errors = [];
  page.on('console', (q) => { if (/gpu error|device lost|validation/i.test(q.text())) errors.push(q.text().slice(0, 200)); });
  try {
    const reads = await page.evaluate(async ({ N, DROP, POCKET, OFF, STEPS, T }) => {
      await lab.create(N, N);
      await lab.step(1, T);
      lab.solver().layOil(() => 0);
      const edge = (r, d) => Math.max(0, Math.min(1, 0.5 + (r - d) / 2));
      lab.solver().layOil((x, y, n) => {
        const X = (x - 0.5) * n, Y = (y - 0.5) * n;
        return Math.min(edge(DROP, Math.hypot(X, Y)), 1 - edge(POCKET, Math.hypot(X - OFF[0], Y - OFF[1])));
      });
      // The pocket's radius on 360 rays from its own middle (where the oil comes back to a half), and the tallest wave on it.
      const read = async () => {
        const mx = await lab.chemistry('mix'), n = mx.n, d = mx.data;
        const at = (x, y) => {
          const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, g = (a, b) => d[(a + b * n) * 4];
          return (g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy;
        };
        const J = 360, rad = [];
        for (let q = 0; q < J; q++) {
          const th = 2 * Math.PI * q / J, c = Math.cos(th), s = Math.sin(th);
          let prev = at(n / 2 + OFF[0], n / 2 + OFF[1]), found = NaN;
          for (let t = 0.25; t < 1.6 * POCKET; t += 0.25) {
            const v = at(n / 2 + OFF[0] + t * c, n / 2 + OFF[1] + t * s);
            if (prev < 0.5 && v >= 0.5) { found = t - 0.25 + 0.25 * (0.5 - prev) / (v - prev); break; }
            prev = v;
          }
          rad.push(found);
        }
        let wave = 0, round = 0;
        for (let m = 2; m <= 60; m++) {
          let a = 0, b = 0;
          rad.forEach((r, q) => { if (Number.isFinite(r)) { const th = 2 * Math.PI * q / J; a += r * Math.cos(m * th); b += r * Math.sin(m * th); } });
          const h = 2 * Math.hypot(a, b) / J;
          if (h > wave) { wave = h; round = m; }
        }
        return { wave, round, lost: rad.filter((r) => !Number.isFinite(r)).length };
      };
      const out = [{ ...(await read()), fastest: 0 }];
      for (let s = 1; s <= STEPS; s++) {
        await lab.step(1, T);
        const c = await lab.carry();
        // A carry that never measured must not read as a plate that held still, nor as a control that failed.
        if (!c || !Number.isFinite(c.courant)) throw new Error(`capwall: no carry reading at step ${s}`);
        out.push({ ...(await read()), fastest: c.courant });
      }
      return out;
    }, { N, DROP, POCKET, OFF, STEPS, T });
    return { reads, errors };
  } finally {
    await close();
  }
}

const [now, was] = await Promise.all([run({ plugins: [stiff], tag: 'capwall-now' }), run({ plugins: [stiff, plain], tag: 'capwall-plain' })]);
const show = (r) => r.reads.filter((_, i) => i % 4 === 0).map((x) => `${x.lost ? `${x.lost} lost` : `${x.wave.toFixed(2)}@${x.round}`}/${x.fastest.toFixed(2)}`).join('  ');
console.log(`   the pocket's tallest wave (cells @ how many round, or rays that found no edge) / the fastest face (cells a step), every 4 steps:`);
console.log(`   now:   ${show(now)}`);
console.log(`   plain: ${show(was)}`);
const late = (r) => ({
  wave: Math.max(...r.reads.map((x) => x.wave)), lost: Math.max(...r.reads.map((x) => x.lost)),
  first: r.reads[1].fastest, fastest: Math.max(...r.reads.slice(8).map((x) => x.fastest)),
});
const a = late(now), b = late(was);
check(`the pocket was laid round behind a wall of ${WALL.toFixed(1)} cells, and its pull ran (a face moved in step one), in both runs`,
  [now, was].every((r) => r.reads[0].lost === 0 && r.reads[0].wave < 0.1 && r.reads[1].fastest > 0.01), `${now.reads[0].wave.toFixed(3)} cells, ${a.first.toFixed(2)} and ${b.first.toFixed(2)} cells a step`);
check('no GPU pass failed validation', now.errors.length + was.errors.length === 0, [...now.errors, ...was.errors].slice(0, 2).join(' | '));
check(`1. the pocket stays round for ${STEPS} steps: no wave on it past 0.15 of a cell`, a.lost === 0 && a.wave < 0.15, `${a.wave.toFixed(2)} at most, ${a.lost} rays lost`);
check('2. and nothing races: from step 8 on, the fastest face is under 0.2 cells a step', a.fastest < 0.2, a.fastest.toFixed(2));
check('3. the control: with the plain spread back the same wall bends and bursts (a wave past half a cell or a lost edge) and its edge races (past 0.5)',
  (b.wave > 0.5 || b.lost > 0) && b.fastest > 0.5, `${b.wave.toFixed(2)} cells, ${b.lost} rays lost, ${b.fastest.toFixed(2)} cells a step`);
if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall ok');
