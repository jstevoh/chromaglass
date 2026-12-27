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
 * So the least scene that does it, in every way a wall can face: one round drop of oil (R 90) with four round pockets of
 * water (R 13) cut in it near its rim, each behind a wall eight cells thin, on 256² with the oil's tension raised 64 times,
 * which puts a whole edge's step at 1024²'s own stiffness at sixty a second (S goes as the grid cubed: S 3.77 times 64 is
 * 241). The walls face near x, near y and aslant: the share an edge gets is worked out from its normal's two parts, and a
 * wall along one axis would not see the other's lost. Real pockets there sit still, their edges and the drop's all circles.
 * The fourth is laid three-cornered, a cell high, and must come round: a plate with no pull at all would sit still too.
 * (The slowed law's width does not rise with the tension, and Film Hold is off, so neither is at 1024²'s here.)
 *
 *  1  the round pockets and the drop's own edge stay round, the pockets the size and in the place they were laid,
 *  2  the fastest face falls and stays down, and 3 the three-cornered one comes round.
 *  4  the control puts the plain spread back (every source counts the same, whichever way it faces): every wall must
 *     bend or burst, each way it faces, and the edges race.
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

const N = 256, DROP = 90, POCKET = 13, WALL = 8, STEPS = 28, HIGH = 1;
// Where each pocket's thin wall faces, in degrees, and which is laid three-cornered.
const FACES = [13, 103, 222, 312], BENT = 3;
const AT = FACES.map((d) => [Math.cos(d * Math.PI / 180), Math.sin(d * Math.PI / 180)].map((v) => v * (DROP - POCKET - WALL)));
const T = { thinGap: 1, gapThickness: 0.45, gapSpring: 0, oilTension: 0.9, oilBodies: 0, diff: 0, magnetSeconds: 1 / 60 };

// A whole edge's stiffness on 1024², on 256²: the oil's σ times 64 at the faces, whose S goes as σ·N³ (Oil Tension itself stops at 1).
const stiff = {
  name: 'capwall-stiff', setup(b) {
    b.onLoad({ filter: /gpu[\\/]fluid[\\/]passes\.ts$/ }, (a) => {
      const src = readFileSync(a.path, 'utf8');
      const at = /(protected capFaces\([^\n]*a: number\[\]\): void \{\n)/g;
      if ((src.match(at) ?? []).length !== 1) throw new Error('capwall: capFaces is not where the raised tension expects it');
      return { contents: src.replace(at, '$1    a = [a[0] * 64, a[1], a[2], a[3]];\n'), loader: 'ts' };
    });
  },
};

const plain = {
  name: 'capwall-plain', setup(b) {
    // Every source counts two, whichever way its edge faces: the spread before 38h-16cy.
    b.onLoad({ filter: /wgsl[\\/]fluid[\\/]capFace\.ts$/ }, (a) => {
      let src = readFileSync(a.path, 'utf8');
      for (const [at, by] of [[/return vec2f\(dot\(pull, o\), dot\(weight, o\)\)[^\n]*;\n/g, 'return 2.0 * vec2f(pull.x, weight.x);\n']]) {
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
    const reads = await page.evaluate(async ({ N, DROP, POCKET, AT, BENT, HIGH, STEPS, T }) => {
      await lab.create(N, N);
      await lab.step(1, T);
      lab.solver().layOil(() => 0);
      const edge = (r, d) => Math.max(0, Math.min(1, 0.5 + (r - d) / 2));
      lab.solver().layOil((x, y, n) => {
        const X = (x - 0.5) * n, Y = (y - 0.5) * n;
        return AT.reduce((oil, [px, py], i) => {
          const r = POCKET + (i === BENT ? HIGH * Math.cos(3 * Math.atan2(Y - py, X - px)) : 0);
          return Math.min(oil, 1 - edge(r, Math.hypot(X - px, Y - py)));
        }, edge(DROP, Math.hypot(X, Y)));
      });
      // An edge's radius on 360 rays from a point inside it (the oil at a half), as its waves: 0 its size, 1 its place, then
      // the tallest of the rest. The pockets are left out of the drop's own by starting past them.
      const read = async () => {
        const mx = await lab.chemistry('mix'), n = mx.n, d = mx.data;
        const at = (x, y) => {
          const X = x - 0.5, Y = y - 0.5, i = Math.floor(X), j = Math.floor(Y), fx = X - i, fy = Y - j, g = (a, b) => d[(a + b * n) * 4];
          return (g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy;
        };
        const ring = (X, Y, from, to, up) => {
          const J = 360, rad = [], dt = 0.25;
          for (let q = 0; q < J; q++) {
            const th = 2 * Math.PI * q / J, c = Math.cos(th), s = Math.sin(th), v = (t) => up * (at(n / 2 + X + t * c, n / 2 + Y + t * s) - 0.5);
            let was = v(from), found = NaN;
            for (let t = from + dt; t < to; t += dt) { const is = v(t); if (was < 0 && is >= 0) { found = t + dt * is / (was - is); break; } was = is; }
            rad.push(found);
          }
          const some = rad.filter(Number.isFinite), wave = (m) => {
            let a = 0, b = 0;
            rad.forEach((r, q) => { if (Number.isFinite(r)) { const th = 2 * Math.PI * q / J; a += r * Math.cos(m * th); b += r * Math.sin(m * th); } });
            return 2 * Math.hypot(a, b) / J;
          };
          let tall = 0, round = 0;
          for (let m = 2; m <= 60; m++) { const h = wave(m); if (h > tall) { tall = h; round = m; } }
          return { size: some.reduce((a, b) => a + b, 0) / Math.max(some.length, 1), off: wave(1), three: wave(3), wave: tall, round, lost: J - some.length };
        };
        return { pockets: AT.map(([X, Y]) => ring(X, Y, 0, 1.6 * POCKET, 1)), drop: ring(0, 0, DROP - 5, DROP + 20, -1) };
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
    }, { N, DROP, POCKET, AT, BENT, HIGH, STEPS, T });
    return { reads, errors };
  } finally {
    await close();
  }
}

const [now, was] = await Promise.all([run({ plugins: [stiff], tag: 'capwall-now' }), run({ plugins: [stiff, plain], tag: 'capwall-plain' })]);
const every4 = (r, of) => r.reads.filter((_, i) => i % 4 === 0).map(of).join('  ');
const say = (x) => (x.lost ? `${x.lost} lost` : `${x.wave.toFixed(2)}@${x.round}`);
console.log(`   every 4 steps, each edge's tallest wave (cells @ how many round, or the rays of 360 that found no edge), and the fastest face (cells a step):`);
for (const [name, r] of [['now', now], ['plain', was]]) {
  FACES.forEach((d, i) => console.log(`   ${name.padEnd(5)} the wall facing ${String(d).padStart(3)}°${i === BENT ? ', bent' : '      '}  ${every4(r, (x) => say(x.pockets[i]))}`));
  console.log(`   ${name.padEnd(5)} the drop                    ${every4(r, (x) => say(x.drop))}`);
  console.log(`   ${name.padEnd(5)} the fastest face            ${every4(r, (x) => x.fastest.toFixed(2))}`);
}
const rounds = FACES.map((_, i) => i).filter((i) => i !== BENT);
const most = (r, of) => Math.max(...r.reads.map(of));
const from8 = (r) => Math.max(...r.reads.slice(8).map((x) => x.fastest));
const laid = now.reads[0];
check(`the pockets were laid where they should be behind walls of ${WALL} cells, one of them bent, in both runs`,
  [now, was].every(({ reads: [x] }) => x.drop.lost === 0 && x.drop.wave < 0.1 && x.pockets.every((p, i) => p.lost === 0 && p.off < 0.1 && Math.abs(p.size - POCKET) < 0.3 && (i === BENT ? Math.abs(p.three / HIGH - 1) < 0.2 : p.wave < 0.1))),
  `${rounds.map((i) => laid.pockets[i].wave.toFixed(3)).join(', ')} and ${laid.pockets[BENT].three.toFixed(2)} cells high`);
check('no GPU pass failed validation', now.errors.length + was.errors.length === 0, [...now.errors, ...was.errors].slice(0, 2).join(' | '));
const wave = Math.max(...rounds.map((i) => most(now, (x) => x.pockets[i].wave)), most(now, (x) => x.drop.wave));
const lost = Math.max(...FACES.map((_, i) => most(now, (x) => x.pockets[i].lost)), most(now, (x) => x.drop.lost));
const moved = Math.max(...FACES.map((_, i) => most(now, (x) => Math.max(x.pockets[i].off, Math.abs(x.pockets[i].size - laid.pockets[i].size)))));
check(`1. for ${STEPS} steps the round pockets and the drop stay round (no wave past 0.15 of a cell), and every pocket keeps its size and place (within half a cell)`,
  lost === 0 && wave < 0.15 && moved < 0.5, `${wave.toFixed(2)} at most, ${lost} rays lost, ${moved.toFixed(2)} moved`);
check('2. the plate settles: from step 8 on, the fastest face stays under 0.1 cells a step', from8(now) < 0.1, from8(now).toFixed(2));
const threes = now.reads.map((x) => x.pockets[BENT].three);
check('3. the bent one comes round behind its wall: its three corners are under a quarter of what was laid by step 12 and stay so', threes.slice(12).every((h) => h < 0.25 * threes[0]), `${[0, 4, 8, 12, STEPS].map((i) => threes[i].toFixed(2)).join(', ')} at steps 0, 4, 8, 12 and ${STEPS}`);
const broke = rounds.map((i) => ({ d: FACES[i], wave: most(was, (x) => x.pockets[i].wave), lost: most(was, (x) => x.pockets[i].lost) }));
check('4. the control: with the plain spread back every one of those walls bends or bursts (a wave past half a cell or a lost edge), and the edges race (past 0.5)',
  broke.every((b) => b.wave > 0.5 || b.lost > 0) && from8(was) > 0.5, `${broke.map((b) => `${b.d}°: ${b.wave.toFixed(2)} cells, ${b.lost} rays lost`).join('; ')}; ${from8(was).toFixed(2)} cells a step`);
if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall ok');
