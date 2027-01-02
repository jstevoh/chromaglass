#!/usr/bin/env node
/**
 * A fast flow runs down, and does not feed itself (PLAN 62-2f, 62-2g;
 * src/gpu/fluid/carryClose.ts; `npm run fastflow`).
 *
 * What was seen, on film: Embers lost half its light about forty seconds into
 * a loud passage with the song still loud, and from about then its liquid was
 * covered in a faint comb of the grid. Read off the plate, the flow had gone
 * from 4 to 130 cells a second and stayed there, and had washed the dye out.
 * What fed it was the liquid's own momentum: with Turbulence up, the carry's
 * change is closed on the dish by a solve, and the solve was left to catch up
 * over the steps after, so on a fast flow it laid old changes that no longer
 * opposed anything. carryClose.ts gives the reasoning and what replaced it.
 *
 * So this runs a flow as fast as that one and leaves it alone. Six whirls,
 * either way about, their edges at 300 cells a second, on the grid the solve
 * has furthest to reach over (256; at 128 the old lag was half as long and
 * the same flow ran down), at the look's own numbers for the liquid, with
 * Turbulence where the song held it. Only the stir drives it, so the glass's
 * drag should have it down in a second:
 *
 *   0. the lab ran the thin gap and the whirls went in as fast as asked;
 *   1. (62-2f) after 150 steps the flow is down to the stir's own speed;
 *   2. it only ever slowed: no reading is above the one before it;
 *   3. the dish has its dye;
 *   4. (62-2g) and no comb: how far a cell's dye is from its four
 *      neighbours' mean, which dye drawn out by a whirl is a little and a
 *      comb of the grid is altogether, and the same of the flow;
 *   5. the control: the same lab with the solve as it was (eight sweeps of
 *      one grid, warm from the step before) keeps running and combs its dye,
 *      so 1, 2 and 4 can fail.
 *
 *   npm run fastflow          (a cloud session needs mesa-vulkan-drivers; about 2 minutes)
 */
import { readFileSync } from 'node:fs';
import { labStack, openNodeLab } from './nodelab.mjs';

labStack();

const N = 256, SPEED = 300, STEPS = 150, EVERY = 15;
const LOOK = { thinGap: 1, visc: 1.5, nu: 0.00015, dt: 0.000576, advection: 0.45, damping: 0.988, platePressure: 0.2, vorticity: 0.05, turbScale: 1.35, gapThickness: 0, diff: 1e-5 };
const WHIRLS = [[0.42, 0.45, 1], [0.62, 0.56, -1], [0.5, 0.7, 1], [0.32, 0.62, -1], [0.63, 0.34, 1], [0.4, 0.28, -1]];

/** The control's build: each edit must be found once and each file loaded, or the control would be the shipped solve. */
const EDITS = {
  // A cycle that is four sweeps of the finest grid and no coarser one: two cycles are the eight there were.
  'src/gpu/fluid/carryClose.ts': ['this.cycle = [...down, small, ...up];', 'this.cycle = [0, 1, 2, 3].flatMap(() => down.slice(0, 2));'],
  // And the last step's answer kept to begin from.
  'src/gpu/wgsl/fluid/carryClose.ts': ['  P[k] = 0.0;\n  B[k] =', '  B[k] ='],
};
const edited = new Set();
const LAGGING = {
  name: 'lagging-carry',
  setup(b) {
    b.onLoad({ filter: /[\\/]carryClose\.ts$/ }, (a) => {
      const file = Object.keys(EDITS).find((f) => a.path.replaceAll('\\', '/').endsWith(f));
      const [at, to] = EDITS[file], s = readFileSync(a.path, 'utf8');
      if (s.split(at).length !== 2) throw new Error(`fastflow: the control found "${at}" ${s.split(at).length - 1} times in ${file}`);
      edited.add(file);
      return { contents: s.replace(at, to), loader: 'ts' };
    });
    b.onEnd(() => { if (edited.size !== 2) throw new Error(`fastflow: the control edited ${edited.size} of 2 files`); });
  },
};

async function run(plugins) {
  const { lab, close } = await openNodeLab({ plugins });
  await lab.create(N, N);
  await lab.step(1, LOOK);
  lab.dye(0.5, 0.5, 0.44, [1.0, 0.6, 0.2], 1.0);
  for (const [x, y, way] of WHIRLS) lab.whirl(x, y, 0.07, way * SPEED);
  lab.flush(LOOK.dt);
  const read = async () => {
    const v = await lab.field('vel'), d = await lab.field('dye');
    const dye = (i, j) => d[(i + j * N) * 4 + 3];
    let q = 0, c = 0, most = 0, s = 0, g = 0, m = 0, e = 0, h = 0;
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
      const r = Math.hypot((i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5), o = (i + j * N) * 4;
      if (r < 0.5) s += d[o + 3];
      if (r < 0.47) { const w = v[o] ** 2 + v[o + 1] ** 2; q += w; most = Math.max(most, w); c++; }
      if (r < 0.4) { g += (dye(i, j) - 0.25 * (dye(i - 1, j) + dye(i + 1, j) + dye(i, j - 1) + dye(i, j + 1))) ** 2; m += dye(i, j); e++;
        for (const k of [0, 1]) h += (v[o + k] - 0.25 * (v[o + k - 4] + v[o + k + 4] + v[o + k - 4 * N] + v[o + k + 4 * N])) ** 2; }
    }
    return { rms: Math.sqrt(q / c), most: Math.sqrt(most), dye: s, comb: 100 * Math.sqrt(g / e) / (m / e), flowComb: Math.sqrt(h / e) };
  };
  const at = [await read()];
  for (let k = 0; k < STEPS; k += EVERY) { await lab.step(EVERY, LOOK, k === 0); at.push(await read()); }
  const thin = lab.thinLive();
  close();
  return { at, thin, last: at[at.length - 1] };
}

let failed = 0;
const check = (name, ok, detail) => { if (!ok) failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name} — ${detail}`); };
const list = (r, k, d) => r.at.map((x) => x[k].toFixed(d)).join(' ');

const now = await run([]), was = await run([LAGGING]);
for (const [name, r] of [['now', now], ['control', was]]) {
  console.log(`  ${name}, every ${EVERY} steps: speed ${list(r, 'rms', 2)}\n    fastest ${list(r, 'most', 0)}\n    dye ${list(r, 'dye', 0)}\n    comb ${list(r, 'comb', 3)}\n    flow comb ${list(r, 'flowComb', 3)}`);
}
const comb = (r) => Math.max(...r.at.map((x) => x.comb));
const laid = now.at[1].rms;
check('0. both labs ran the thin gap, and the whirls were fast', now.thin && was.thin && laid > 20 && was.at[1].rms > 20, `${laid.toFixed(1)} and ${was.at[1].rms.toFixed(1)} cells a second rms after ${EVERY} steps (bar 20)`);
check('1. left alone, the flow runs down to the stir\'s own speed', now.last.rms < 2, `${now.last.rms.toFixed(2)} cells a second after ${STEPS} steps (bar 2)`);
const rose = now.at.slice(2).filter((x, k) => x.rms > now.at[k + 1].rms * 1.02).length;
check('2. and only ever slows', rose === 0, `${rose} of ${now.at.length - 2} readings above the one before`);
check('3. the dish keeps its dye', now.last.dye / now.at[0].dye > 0.99, `${(100 * now.last.dye / now.at[0].dye).toFixed(2)}% (bar 99%)`);
check('4. with no comb of the grid in it', comb(now) < 3 && now.last.flowComb < 0.05, `at most ${comb(now).toFixed(2)}% of the dye from one cell to the next (bar 3%); ${now.last.flowComb.toFixed(4)} cells a second of the flow at the end (bar 0.05)`);
check('5. control: with the solve left to catch up, it keeps running and combs its dye', was.last.rms > 20 && comb(was) > 3 && was.last.flowComb > 0.05, `${was.last.rms.toFixed(2)} cells a second; ${comb(was).toFixed(2)}%; ${was.last.flowComb.toFixed(2)}`);
console.log(failed ? `\nfastflow: ${failed} FAILED` : '\nfastflow: all ok');
process.exit(failed ? 1 : 0);
